import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assignCampaignPorts, defaultFleetTemplate, generateCampaignFleet } from '../../web/packages/contracts/guiers-campaign.ts';
import { randomWeights } from '../../web/packages/contracts/guiers-ecology.ts';
import { serializeMbaneScenario } from '../../web/packages/contracts/mbane-scenario-file.ts';
import economicDefaults from '../../web/packages/contracts/guiers-economy-example.json' with { type: 'json' };
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import { request } from './verifier-11d-1.mjs';

const [api, runner, compiled, output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Usage : qualifier-atelier-mbane.mjs API RUNNER CONTRATS DOSSIER [filtres]');
const loadContract = name => import(pathToFileURL(resolve(compiled, name + '.js')));
const { evaluateEconomy } = await loadContract('guiers-economy');
const { economicTraceFromCoupled, economicMassBalance } = await loadContract('guiers-economy-trace');
const sha = data => createHash('sha256').update(data).digest('hex');
const runnerSha256 = sha(readFileSync(runner));
const data = path => fetch(api + '/api/v2/' + path).then(response => {
  assert.ok(response.ok, path + ' · HTTP ' + response.status);
  return response.json();
});
const references = await data('guiers-ecology/references');
const { catalog, network } = await data('guiers-campaign/catalog');
const edges = new Set(network.edges.map(edge => edge.id));
const evidence = join(output, 'preuves');
mkdirSync(evidence, { recursive: true });
const write = (path, value) => writeFileSync(path, JSON.stringify(value));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const notesPath = join(output, 'qualification.json');
const notes = existsSync(notesPath) ? read(notesPath) : {};
const groups = { L: 'A_LE_LAC', P: 'B_ACTIVITES_DE_PECHE', D: 'C_DECISIONS_DES_PECHEURS',
  R: 'D_RESERVES', T: 'E_PORTS', E: 'F_REVENUS', I: 'G_SIMULATION_INTERACTIVE' };
const tabs = { L: 'Biomasse du lac', P: 'Activités de pêche', D: 'Activités de pêche', R: 'Réserves', T: 'Ports',
  E: 'Revenus', I: 'Simulation interactive' };
const enabled = id => !selected.length || selected.some(prefix => id.startsWith(prefix));
const note = (id, row) => {
  notes[id] = row;
  write(notesPath, notes);
  console.log(JSON.stringify({ id, ...row, days: undefined, accounts: undefined, operations: undefined }));
};
const sum = values => values.reduce((a, b) => a + b, 0);
function near(a, b, tolerance = 1e-7) {
  assert.ok(Math.abs(a - b) <= tolerance, a + ' ≠ ' + b);
}
function ok(response) {
  if (response.status !== 200) {
    const { campaignValidation, ...details } = response.json.error ?? {};
    throw Object.assign(new Error(JSON.stringify(details)), { details, status: response.status, campaignValidation });
  }
  return response.json;
}
function settings(name, description = '', overrides = {}) {
  return { name, description, author: 'Atelier à Mbane', resolution: 'H-1000', epoch: '2026-12-08', horizon: 30,
    distribution: 'uniform', seed: 42, zone: [], biomass: 100000, capacityMode: 'density', capacity: 800,
    growth: .1, diffusion: .05, quantum: .001, step: 1, beta: .05, price: 1500, tripCost: 1000, ...overrides };
}
function target(s, fishing) {
  const reference = references.find(row => row.id === s.resolution);
  const sorted = [...s.zone].sort();
  const distribution = s.distribution === 'zone' ? { mode: 'manual', weights: Object.fromEntries(
    randomWeights(s.seed, sorted.length).map((weight, index) => [sorted[index], weight])) } :
    s.distribution === 'random' ? { mode: 'random', seed: s.seed } : { mode: 'uniform' };
  return { reference: { id: s.resolution, graphSha256: reference.graphSha256, quantumDensityKgKm2: s.quantum,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: s.diffusion } }, sampleStepDay: s.step, betaKmPerDay: s.beta,
    ecology: { profile: 'custom', biomassKg: s.biomass, distribution, capacity: { mode: s.capacityMode, value: s.capacity },
      growthPerDay: s.growth, diffusionFactor: 1, mechanisms: { growth: true, diffusion: true, fishing } } };
}
const common = site => ({ mode: 'common', site });
const personalized = { mode: 'personalized' };
const random = (candidates, seed) => ({ mode: 'random', candidates, seed });
const portAssignments = { boarding: common('PORT08'), landing: common('') };
const fixed = { mode: 'manual' };
const A = 'ZP08';
const B = 'ZP09';
const placement = zone => zone + '-F2K';
function campaign(s, count, changes = {}) {
  const template = { ...defaultFleetTemplate, boatCount: count, activeCount: count, ownerCount: count,
    speedKmh: 6, equipmentCount: 1, lengthKm: 2, meshMm: 50, immersionHours: 24, haulHours: [12],
    count: s.horizon === 30 ? 15 : 2, cyclesPerSession: 1, firstHour: 6, intervalHours: 48,
    frequency: 'regular', startSites: ['PORT08'], returnSite: 'PORT08', portAssignments, zoneAssignment: personalized,
    ...changes };
  const { actors, boats } = generateCampaignFleet(template);
  const configuration = { schemaVersion: 1, id: 'atelier-mbane', name: s.name, provenance: 'Atelier à Mbane',
    epoch: s.epoch, endDay: s.horizon, graphId: catalog.graphId, domainSha256: catalog.domainSha256,
    ecologicalGeometrySha256: catalog.ecologicalGeometrySha256, actors, boats, blockedEdges: [],
    zones: spatial.zones.map(({ id, name, polygon }) => ({ id, name, polygon })), strategy: fixed,
    ports: [], portAssignments: template.portAssignments, zoneAssignment: template.zoneAssignment,
    adaptive: { mode: 'proximity', fixedBoatIds: [] } };
  for (const boat of boats) {
    boat.zoneId = A;
    boat.cycles.forEach(cycle => { cycle.geometryId = placement(A); });
  }
  return { settings: s, template, input: { configuration, target: { mode: 'ecology', ...target(s, true) } } };
}
function assign(boat, zone, first = 0) {
  for (const cycle of boat.cycles.slice(first)) Object.assign(cycle, { zoneId: zone, geometryId: placement(zone) });
}
function record(id, s, extra = {}) {
  return { schemaVersion: 1, id, updatedAt: s.epoch + 'T12:00:00.000Z', status: 'Simulé', tab: tabs[id[0]],
    settings: s, template: defaultFleetTemplate, strategy: fixed, ports: [], reserves: [], interactiveFishing: true, ...extra };
}
function saveScenario(row) {
  const name = row.settings.name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/_+$/, '');
  const family = groups[row.id[0]];
  const directory = join(output, '01_SCENARIOS', family);
  mkdirSync(directory, { recursive: true });
  const filename = row.id + '_' + name + '.mbane.json';
  const bytes = serializeMbaneScenario(row);
  writeFileSync(join(directory, filename), bytes);
  return { file: family + '/' + filename, sha256: sha(bytes), bytes: Buffer.byteLength(bytes),
    name: row.settings.name, question: row.settings.description, reference: row.settings.resolution };
}
function mass(r, date, column) { return r.series.mass[3 * r.series.dates.indexOf(date) + column]; }
function cellMass(r, date, index) {
  const stride = r.series.cells.length / (r.series.dates.length * r.cells.length);
  return r.series.cells[(r.series.dates.indexOf(date) * r.cells.length + index) * stride];
}
function checkBalance(r, initial) {
  assert.ok(r.diagnostics.maximumMassResidualKg < 1e-7);
  assert.ok(r.diagnostics.maximumLocalResidualKg < 1e-7);
  assert.ok(r.diagnostics.minimumBiomassKg >= 0);
  const days = r.series.dates.filter(Number.isInteger);
  return days.map(day => {
    near(mass(r, day, 0) + mass(r, day, 1) - r.series.productionTotalKg[r.series.dates.indexOf(day)], initial);
    return { day, freeKg: mass(r, day, 0), captureKg: mass(r, day, 1) };
  });
}
async function ecology(id, s, check, keep = true) {
  if (!enabled(id)) return;
  const input = { schemaVersion: 1, endDay: s.horizon, ...target(s, false) };
  write(join(evidence, id + '-entree.json'), input);
  try {
    const reply = await request(api, 'guiers-ecology/run', input);
    const r = ok(reply);
    const days = checkBalance(r, s.biomass);
    near(mass(r, 0, 0), s.biomass);
    near(mass(r, s.horizon, 1), 0);
    const extra = check?.(r) ?? {};
    const file = keep ? saveScenario(record(id, s, { biomass: { kind: 'biomass', result: r, runnerSha256 } })) : {};
    note(id, { ...file, status: 'natif', runId: r.runId, runnerSha256, initialSha256: r.initialState.sha256,
      elapsedMs: reply.headersMs, outputBytes: reply.outputBytes, physicalSteps: r.diagnostics.physicalSteps,
      residualKg: r.diagnostics.maximumMassResidualKg, ...extra, days });
    return r;
  } catch (error) { note(id, { status: 'refus', error: error.message, details: error.details }); }
}
const last = array => array.at(-1);
const rate = s => ({ ...economicDefaults, fishPrice: { ...economicDefaults.fishPrice, value: s.price, range: undefined },
  tripCost: { ...economicDefaults.tripCost, value: s.tripCost, range: undefined },
  propulsion: { ...economicDefaults.propulsion, value: 'unpowered' } });
function accounting(r, fingerprint, s, day, navigationDetail = 'segment') {
  const trace = economicTraceFromCoupled(r, fingerprint, 'completed', r.runId, 'campaign-ports', navigationDetail);
  const value = evaluateEconomy(trace, rate(s), day);
  const nativeDepartures = trace.events.filter(event => event.kind === 'departure' && event.day <= day);
  const landed = value.transactions.filter(row => row.type === 'landing');
  const accounts = value.accounts.map(row => {
    const landedKg = sum(landed.filter(item => item.boatId === row.boatId).map(item => item.after.ashoreKg - item.before.ashoreKg));
    near(row.revenue, landedKg * s.price);
    near(row.variable, nativeDepartures.filter(event => event.boatId === row.boatId).length * s.tripCost);
    return { boatId: row.boatId, ownerId: row.ownerId, trips: row.trips, distanceKm: row.distanceKm,
      navigationHours: row.navigationHours, landedKg, aboardKg: row.aboardKg, gross: row.revenue,
      cost: row.variable, margin: row.revenue - row.variable };
  });
  const maxResidualKg = Math.max(...economicMassBalance(value, { ...r.series, recovery: r.recovery.series }, s.biomass)
    .map(row => Math.abs(row.extendedResidualKg)));
  assert.ok(maxResidualKg < 1e-7);
  return { accounts, maxResidualKg, ...Object.fromEntries(['trips', 'distanceKm', 'navigationHours', 'landedKg', 'aboardKg',
    'gross', 'cost', 'margin'].map(key => [key, sum(accounts.map(row => row[key]))])) };
}
async function fishing(id, trial, check, prepared, checkPreview, saveId = id) {
  if (!enabled(id)) return;
  const { settings: s, template, input } = trial;
  const { configuration } = input;
  write(join(evidence, id + '-entree.json'), input);
  let generation;
  let nativeExecution;
  try {
    const preview = prepared ?? await request(api, 'guiers-campaign/preview', input);
    const view = ok(preview);
    const plan = view.document.resolution.plan;
    generation = { cycles: view.assignments.length, resources: view.resources, theoretical: plan.boats.map(boat => boat.theoreticalDepartures ?? null),
      cancelled: plan.boats.reduce((total, boat) => total + boat.sessions.filter(row => row.state === 'cancelled').length, 0) };
    Object.assign(generation, await checkPreview?.(view));
    const imported = ok(await request(api, 'guiers-campaign/import', view.document));
    assert.equal(imported.sha256, view.document.sha256);
    const run = await request(api, 'guiers-campaign/run', { token: view.token });
    const execution = ok(run);
    assert.equal(execution.runnerSha256, runnerSha256);
    assert.equal(execution.nativeSha256, view.native.sha256);
    const r = execution.result;
    nativeExecution = { runId: r.runId, elapsedMs: run.headersMs, outputBytes: run.outputBytes,
      events: r.activity.events.length, nets: r.activity.nets.length, physicalSteps: r.diagnostics.physicalSteps };
    const days = checkBalance(r, s.biomass);
    for (const boat of r.activity.boats) for (const trip of boat.trips) for (const segment of trip.segments)
      assert.ok(edges.has(segment.edgeId), segment.edgeId);
    const economicDetail = configuration.boats.some(boat => boat.recurrence) ? 'leg' : 'segment';
    const economy = accounting(r, execution.nativeSha256, s, s.horizon, economicDetail);
    const extra = check?.(r, view, economy) ?? {};
    const row = record(saveId, s, { template, strategy: configuration.strategy,
      fleet: { actors: configuration.actors, boats: configuration.boats, blockedEdges: configuration.blockedEdges,
        zones: configuration.zones, adaptive: configuration.adaptive, editedBoatIds: configuration.adaptive.fixedBoatIds },
      ports: configuration.ports ?? [], reserves: configuration.reserves?.reserves ?? [], campaignDocument: view.document,
      result: { kind: 'fishing', ...execution, campaignDocument: view.document, assignments: view.assignments } });
    const boats = plan.boats.filter(boat => boat.sessions.some(session => session.state !== 'cancelled')).length;
    note(id, { ...saveScenario(row), status: 'natif', boats, identities: r.activity.boats.length, runId: r.runId, runnerSha256,
      nativeSha256: execution.nativeSha256, initialSha256: r.initialState.sha256,
      cycles: view.assignments.length, nominalCycles: view.assignments.length + sum(plan.boats.map(boat => boat.cancelledCycleIds.length)),
      nominalKmHours: plan.requestedEffortKmHours, generation, nativeExecution,
      immersedKmHours: sum(r.activity.nets.map(net => net.cumulativeKmHours)),
      effectiveKmHours: r.activity.pressure?.total.effectiveKmHours ?? sum(r.activity.nets.map(net => net.cumulativeKmHours)),
      pressure: r.activity.pressure?.reserves, states: plan.boats.map(boat => boat.state),
      finalKg: last(days).freeKg, capturedKg: last(days).captureKg, previewMs: preview.headersMs,
      elapsedMs: run.headersMs, outputBytes: run.outputBytes, physicalSteps: r.diagnostics.physicalSteps,
      residualKg: r.diagnostics.maximumMassResidualKg,
      ...economy, ...extra, days });
    return { row, r, view, economy };
  } catch (error) { note(id, { status: 'refus', generation, nativeExecution, error: error.message, details: error.details }); }
}

function ring(w, s, e, n) { return [[w, s], [e, s], [e, n], [w, n], [w, s]]; }
function perimeter(points, margin = .0002) {
  const x = points.map(point => point[0]), y = points.map(point => point[1]);
  return ring(Math.min(...x) - margin, Math.min(...y) - margin, Math.max(...x) + margin, Math.max(...y) + margin);
}
function rule(id, points, { coefficient, policy = 'fishing', startDay = 0, endDay = null, enabled = true, name = id } = {}) {
  return { id, name, enabled, cellIds: [], geometry: { type: 'Polygon', coordinates: [points] },
    startDay, endDay, policy, pattern: 'diagonal', status: 'experimental', provenance: 'Atelier à Mbane',
    application: coefficient === undefined ? { mode: 'strict' } : { mode: 'residual-pressure', coefficient } };
}
function reserves(trial, ...rules) {
  trial.input.configuration.reserves = { schemaVersion: 3, partsSha256: catalog.ecologicalGeometrySha256, reserves: rules };
  return trial;
}
const geometry = id => spatial.geometries.find(row => row.id === id).coordinates;
const configure = (name, question, options) => settings(name, question, options);

await ecology('L01', configure('Croissance naturelle sans pêche', 'Que devient la biomasse si la pêche s’arrête ?'), logistic);
await ecology('L05', configure('Croissance naturelle sur le maillage fin', 'Le changement de grille modifie-t-il le cas uniforme ?', { resolution: 'H-500' }), logistic);
function logistic(r) {
  const capacity = r.initialState.capacityKg;
  const density = mass(r, 0, 0) / sum(r.cells.map(cell => cell.areaKm2));
  for (const cell of r.cells) near(cell.initialBiomassKg / cell.areaKm2, density);
  return { capacity, analytic: [0, 7, 15, 30].map(day => {
    const expected = capacity / (1 + (capacity / 100000 - 1) * Math.exp(-.1 * day));
    near(mass(r, day, 0), expected, 2);
    return { day, expected, native: mass(r, day, 0), errorKg: mass(r, day, 0) - expected };
  }) };
}
const l02 = configure('Poissons répartis inégalement', 'Toutes les parties du lac ont-elles la même densité ?', { distribution: 'random' });
await ecology('L02', l02, r => ({ distinctInitialDensities: new Set(r.cells.map(c => c.initialBiomassKg / c.areaKm2)).size }));
await ecology('L02-reproduction', l02, r => {
  assert.equal(r.initialState.sha256, notes.L02?.initialSha256);
  return { matchesL02: true };
}, false);

let comparisonSectors;
if (enabled('L03') || enabled('L04') || ['D01', 'D02', 'D03'].some(enabled)) {
  const reference = references.find(row => row.id === 'H-1000');
  const stem = 'guiers-ecology/references/H-1000/' + reference.graphSha256;
  const map = await data(stem + '/map');
  const topology = await data(stem + '/topology');
  const coordinates = feature => feature.geometry.coordinates.flat(feature.geometry.type === 'Polygon' ? 1 : 2);
  const center = feature => {
    const points = coordinates(feature);
    return [sum(points.map(p => p[0])) / points.length, sum(points.map(p => p[1])) / points.length];
  };
  function sector(zone, radius) {
    const point = spatial.zones.find(row => row.id === zone).polygon;
    const anchor = [sum(point.map(p => p[0])) / point.length, sum(point.map(p => p[1])) / point.length];
    const features = map.features.filter(feature => {
      const [x, y] = center(feature);
      return Math.hypot(x - anchor[0], y - anchor[1]) <= radius;
    });
    const cells = features.map(feature => feature.id ?? feature.properties.node_id);
    return { anchor, cells, areaKm2: sum(topology.cells.filter(cell => cells.includes(cell.id)).map(cell => cell.areaKm2)),
      geometry: { type: 'FeatureCollection', features } };
  }
  const local = sector(A, .055);
  const zoneA = sector(A, .012);
  let zoneB = sector(B, .012);
  const disjoint = zoneB.geometry.features.filter(feature => !zoneA.cells.includes(feature.id ?? feature.properties.node_id));
  zoneB = { ...zoneB, cells: disjoint.map(feature => feature.id ?? feature.properties.node_id),
    geometry: { type: 'FeatureCollection', features: disjoint } };
  comparisonSectors = { A: zoneA.cells, B: zoneB.cells };
  for (const [name, zone] of [['initialisation', local], ['A', zoneA], ['B', zoneB]])
    write(join(evidence, 'secteur-' + name + '.geojson'), zone.geometry);
  assert.ok(local.areaKm2 > 10 && zoneA.cells.length && zoneB.cells.length);
  const localSettings = { distribution: 'zone', zone: local.cells, biomass: Math.min(10000, Math.floor(local.areaKm2 * 300)) };
  for (const [id, diffusion, name] of [['L03', 0, 'Poissons concentrés sans déplacement'],
    ['L04-reference', .05, 'Témoin de diffusion au coefficient de référence'],
    ['L04', .005, 'Poissons concentrés avec diffusion']]) {
    await ecology(id, configure(name, 'Comment évoluent les poissons au-delà du secteur initial ?', { ...localSettings, diffusion }), r => {
      const localIds = new Set(local.cells);
      const index = r.cells.map((cell, i) => localIds.has(cell.id) ? i : -1).filter(i => i >= 0);
      const outside = r.cells.flatMap((cell, i) => localIds.has(cell.id) ? [] : [i]);
      const distribution = [0, 7, 15, 30].map(day => ({ day, localKg: sum(index.map(i => cellMass(r, day, i))),
        outsideKg: sum(outside.map(i => cellMass(r, day, i))) }));
      near(distribution[0].outsideKg, 0);
      if (diffusion) assert.ok(last(distribution).outsideKg > 0);
      else for (const entry of distribution) near(entry.outsideKg, 0);
      return { initialKg: localSettings.biomass, areaKm2: local.areaKm2, cells: local.cells.length, distribution };
    }, id !== 'L04-reference');
  }
}
for (const step of [1, 3, 7, 15, 30]) {
  await ecology('PAS-' + step, configure('Pas ' + step, '', { step }), r => {
    const expected = Array.from({ length: Math.floor(30 / step) + 1 }, (_, i) => i * step);
    if (last(expected) !== 30) expected.push(30);
    assert.deepEqual(r.series.dates, expected);
    return { observations: r.series.dates };
  }, false);
}

const p01 = await fishing('P01', campaign(configure('Une pirogue, une séance', 'Où sont les poissons entre la pose et le débarquement ?'), 1, { count: 1 }),
  (r, view) => {
    assert.deepEqual(r.activity.events.map(row => row.kind), ['deploy', 'haul', 'remove']);
    return { operations: r.activity.events };
  });
for (const [id, split, name] of [['P02', false, 'Dix pirogues dans la même zone'], ['P03', true, 'Dix pirogues en deux zones']]) {
  const trial = campaign(configure(name, 'Quel effet a la concentration des filets ?'), 10, { duration: 'horizon' });
  if (split) trial.input.configuration.boats.slice(5).forEach(boat => assign(boat, B));
  await fishing(id, trial, (r, view) => {
    assert.equal(view.assignments.length, 150);
    assert.equal(new Set(r.activity.boats.map(boat => boat.id)).size, 10);
    return { realisedPlacements: [...new Set(view.assignments.map(row => row.geometryId))] };
  });
}
for (const [id, stayAtSite, name] of [['P04', true, 'Attendre auprès du filet'], ['P05', false, 'Retourner au port entre les relèves']]) {
  await fishing(id, campaign(configure(name, 'Combien de trajets et de sorties sont réellement comptés ?', { horizon: 5 }),
    1, { stayAtSite }));
}
function many(name, question, mode = 'proximity', overrides = {}) {
  const trial = campaign(configure(name, question, { horizon: 5, ...overrides }), 20, {
    duration: 'horizon',
    portAssignments: { boarding: random(['PORT01', 'PORT02', 'PORT03'], 43), landing: random(['PORT01', 'PORT02', 'PORT03'], 44) },
    zoneAssignment: random(['ZP06', 'ZP07', 'ZP08', 'ZP09'], 42),
  });
  const config = trial.input.configuration;
  config.adaptive.mode = mode;
  config.strategy = { mode: 'spatial', distribution: 'random', seed: 42, unit: 'percent', weights: {} };
  config.boats.forEach(boat => {
    delete boat.zoneId;
    boat.cycles.forEach(cycle => { delete cycle.geometryId; });
  });
  return trial;
}
if (enabled('P06')) {
  const trial = many('Vingt pirogues et des affectations aléatoires', 'La proximité change-t-elle les trajets proposés ?');
  const planned = await request(api, 'guiers-campaign/preview', trial.input);
  const alternative = structuredClone(trial);
  alternative.input.configuration.adaptive.mode = 'random';
  const [randomPreview, repeat] = [await request(api, 'guiers-campaign/preview', alternative.input),
    await request(api, 'guiers-campaign/preview', trial.input)];
  assert.equal(ok(repeat).native.sha256, ok(planned).native.sha256);
  await fishing('P06', trial, (_r, view) => {
    assert.equal(view.assignments.length, 40);
    assert.ok(ok(randomPreview).resources.distanceKm > view.resources.distanceKm);
    return { randomDistanceKm: ok(randomPreview).resources.distanceKm, proximityDistanceKm: view.resources.distanceKm };
  }, repeat);
}

function decisionReadings(r, view, economy) {
  const date = 14;
  const { activity, series, recovery } = r;
  const chronological = (a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) || a[2].localeCompare(b[2]);
  const operationsBefore = activity.events.filter(event => event.day <= date)
    .map(({ day, boatId, siteId, geometryId, kind }) => [day, boatId, siteId, geometryId, kind]).sort(chronological);
  const assignmentBefore = view.assignments.filter(row => row.operations[0].departureDay <= date)
    .map(({ boatId, cycleId, geometryId, operations }) => ({ boatId, cycleId, geometryId,
      operations: operations.map(({ tripId: _id, ...physical }) => physical) }));
  const transfersBefore = recovery.transfers.filter(row => row.day <= date)
    .map(({ day, boatId, kind, quantityKg }) => [day, boatId, kind, quantityKg]).sort(chronological);
  assert.ok(activity.nets.every(net => net.immersions.every(i => i.fromDay > date || i.toDay <= date)));
  assert.ok(activity.boats.every(boat => boat.trips.every(trip => trip.startDay > date || trip.finishDay <= date)));
  const before = accounting(r, view.native.sha256, settings('Comparaison'), date);
  near(before.aboardKg, 0);
  const cohort = {};
  for (const row of recovery.transfers) {
    const key = Math.floor(row.day / 2) * 2;
    cohort[key] = (cohort[key] ?? 0) + row.quantityKg;
  }
  const seriesZones = series.dates.filter(Number.isInteger).map(day => ({ day,
    ...Object.fromEntries(Object.entries(comparisonSectors).map(([key, ids]) => {
      const selectedIds = new Set(ids);
      return [key, sum(r.cells.flatMap((cell, index) => selectedIds.has(cell.id) ? [cellMass(r, day, index)] : []))];
    })) }));
  const howMany = view.assignments.filter(row => row.operations[0].operationDay > date);
  const individual = economy.accounts.map(account => {
    const previous = before.accounts.find(row => row.boatId === account.boatId);
    return { boatId: account.boatId, ...Object.fromEntries(['trips', 'landedKg', 'gross', 'cost', 'margin', 'distanceKm']
      .map(key => [key, account[key] - previous[key]])) };
  });
  const shared = { assignments: assignmentBefore, operations: operationsBefore, transfers: transfersBefore,
    stocks: seriesZones.filter(row => row.day <= date).map(row => [row.day, row.A, row.B, mass(r, row.day, 0), mass(r, row.day, 1)]),
    before };
  const path = join(evidence, 'D-histoire-commune.json');
  if (view.document.configuration.name.startsWith('Maintenir les dix')) write(path, shared);
  else if (existsSync(path)) {
    const base = read(path);
    assert.deepEqual(shared.operations, base.operations);
    assert.deepEqual(shared.assignments, base.assignments);
    assert.equal(shared.transfers.length, base.transfers.length);
    for (let i = 0; i < shared.transfers.length; i++) {
      assert.deepEqual(shared.transfers[i].slice(0, 3), base.transfers[i].slice(0, 3));
      near(shared.transfers[i][3], base.transfers[i][3]);
    }
    shared.stocks.forEach((row, i) => row.forEach((value, j) => near(value, base.stocks[i][j])));
    for (const key of ['landedKg', 'gross', 'cost', 'margin']) near(before[key], base.before[key], 1e-5);
  } else throw new Error('Exécutez D01 avant ses variantes.');
  const postCaptureKg = mass(r, 30, 1) - mass(r, date, 1);
  return { decisionDay: date, beforeCaptureKg: mass(r, date, 1), beforeFreeKg: mass(r, date, 0),
    postCaptureKg, postSessions: howMany.length, postBoats: new Set(howMany.map(row => row.boatId)).size,
    postCaptureKgPerSession: postCaptureKg / howMany.length, cohort,
    zoneAtDecision: seriesZones.find(row => row.day === date), zoneAtEnd: last(seriesZones), seriesZones, individual };
}
for (const [id, name] of [['D01', 'Maintenir les dix pirogues'],
  ['D02', 'Laisser cinq pirogues au port'], ['D03', 'Déplacer cinq pirogues vers le secteur B']]) {
  const trial = campaign(configure(name, 'Quelle décision prendre quand les captures diminuent ?'), 10, { count: 8 });
  const boats = trial.input.configuration.boats;
  boats.forEach(boat => { boat.locked = true; assign(boat, A); });
  boats.forEach((boat, index) => {
    if (id === 'D02' && index >= 5) boat.cycles = boat.cycles.slice(0, 7);
    else boat.recurrence = { frequency: 'regular', intervalHours: 48, destinations: 'stable', missed: 'cancel' };
  });
  if (id === 'D03') boats.slice(5).forEach(boat => assign(boat, B, 7));
  await fishing(id, trial, (r, view, economy) => {
    assert.equal(view.assignments.length, id === 'D02' ? 110 : 150);
    assert.equal(r.activity.boats.length, 10);
    if (id === 'D03') assert.equal(view.assignments.filter(row => row.geometryId === placement(B)).length, 40);
    const result = decisionReadings(r, view, economy);
    if (id === 'D02') assert.ok(result.individual.slice(5).every(account => account.trips === 0 && account.cost === 0));
    return result;
  });
}

const reservedArea = perimeter(geometry(placement(A)));
const reserveQuestion = 'Que deviennent la biomasse, les pirogues et leurs revenus pendant une fermeture ?';
function reserveTrial(name, overrides = {}, count = 20) {
  const trial = campaign(configure(name, reserveQuestion, { horizon: 5, ...overrides }), count,
    { duration: 'horizon', zoneAssignment: { mode: 'random', candidates: [A, B], seed: 42 } });
  trial.input.configuration.boats.forEach((boat, index) => {
    const zone = index % 2 ? B : A;
    const port = index % 2 ? 'PORT09' : 'PORT08';
    boat.startSite = port; boat.returnSite = port; boat.zoneId = zone;
    assign(boat, zone);
  });
  const portRules = { boarding: personalized, landing: personalized };
  trial.template.portAssignments = portRules;
  trial.input.configuration.portAssignments = portRules;
  return trial;
}
let reserveBaseline;
for (const [id, name, options] of [
  ['R00', 'Pêche sans restriction', { enabled: false }],
  ['R01', 'Réserve stricte de pêche', {}],
  ['R02', 'Réserve avec pression résiduelle de 25 %', { coefficient: .25 }],
  ['R03', 'Réserve avec pression résiduelle de 50 %', { coefficient: .5 }],
  ['R04', 'Réserve avec pression résiduelle de 75 %', { coefficient: .75 }],
  ['R05', 'Réserve avec pression résiduelle de 100 %', { coefficient: 1 }],
]) {
  const trial = reserves(reserveTrial(name), rule('Reserve-experimentale', reservedArea, { ...options, name: 'Réserve expérimentale' }));
  const result = await fishing(id, trial, (r, view) => {
    const plan = view.document.resolution.plan;
    const changed = plan.boats.filter(boat => boat.state === 'alternative').length;
    if (id === 'R00' || options.coefficient !== undefined) assert.equal(view.assignments.length, 40);
    if (id === 'R01') assert.ok(view.assignments.every(row => row.geometryId !== placement(A)));
    if (options.coefficient !== undefined) {
      const portion = r.activity.pressure.reserves['Reserve-experimentale'];
      assert.ok(portion.nominalKmHours > 0 && portion.nominalKmHours < r.activity.pressure.total.nominalKmHours);
      near(portion.effectiveKmHours, options.coefficient * portion.nominalKmHours);
      near(r.activity.pressure.total.effectiveKmHours - portion.effectiveKmHours,
        r.activity.pressure.total.nominalKmHours - portion.nominalKmHours);
      if (reserveBaseline) assert.deepEqual(r.activity.boats, reserveBaseline.activity.boats);
      if (reserveBaseline && options.coefficient === 1) near(mass(r, 5, 1), mass(reserveBaseline, 5, 1));
    }
    return { changed, zonesRetained: [...new Set(view.assignments.map(row => row.zoneId))],
      portsRetained: [...new Set(plan.boats.map(row => row.retained.startSite))] };
  });
  if (id === 'R00') reserveBaseline = result?.r;
}

const r06 = reserveTrial('Fermeture temporaire puis réouverture', { horizon: 30 }, 2);
r06.input.configuration.boats[0].locked = true;
await fishing('R06', reserves(r06, rule('Fermeture-J7-J21', reservedArea, { name: 'Fermeture de J7 à J21', startDay: 7, endDay: 21 })), (r, view) => {
  const boat = r.activity.boats[0].id;
  const inA = r.activity.events.filter(event => event.boatId === boat && event.geometryId === placement(A) && event.kind === 'deploy');
  assert.ok(inA.some(event => event.day < 7) && inA.some(event => event.day >= 21));
  assert.ok(inA.every(event => event.day < 7 || event.day >= 21));
  return { deploymentDaysInA: inA.map(event => event.day), cancelled: view.document.resolution.plan.boats[0].cancelledCycleIds };
});

const historic = 'build-atelier-mbane/correctif-05/scenarios';
function historicTrial(id, name, question, overrides = {}) {
  const old = read(join(historic, id + '.mbane.json')).scenario;
  const s = configure(name, question, { ...old.settings, name, description: question, ...overrides });
  const configuration = { ...old.campaignDocument.configuration, name };
  const template = { ...old.template, meshMm: 50,
    portAssignments: configuration.portAssignments, zoneAssignment: configuration.zoneAssignment };
  configuration.boats.forEach(boat => boat.equipment.forEach(net => { net.meshMm = 50; }));
  return { settings: s, template, input: { configuration, target: { mode: 'ecology', ...target(s, true) } } };
}
await fishing('R01-alternatives', historicTrial('MB-C05-R02', 'Alternatives avec une réserve stricte', reserveQuestion),
  (_r, view) => {
    assert.equal(view.assignments.length, 40);
    const alternativeBoats = view.document.resolution.plan.boats.filter(boat => boat.alternative).length;
    assert.ok(alternativeBoats > 0);
    return { alternativeBoats };
  });
const r07 = historicTrial('MB-C05-R04', 'Contourner une réserve nautique', 'Peut-on traverser une réserve sans y pêcher ?');
r07.input.configuration.portAssignments = {
  boarding: random(['X1', 'X2'], 42), landing: common(''),
};
r07.template.portAssignments = r07.input.configuration.portAssignments;
r07.input.configuration.adaptive.mode = 'random';
r07.input.configuration.boats.forEach(boat => { boat.locked = false; });
const r07Without = structuredClone(r07);
delete r07Without.input.configuration.reserves;
const r07Baseline = await fishing('R07-sans-fermeture', r07Without);
await fishing('R07', r07, (_r, view) => {
  const plan = view.document.resolution.plan;
  const detours = plan.boats.filter(row => row.detour);
  assert.ok(detours.length > 0);
  assert.equal(view.assignments.length, 8);
  const routedBoat = detours[0].boatId;
  const baselineBoat = r07Baseline?.view.document.resolution.plan.boats.find(row => row.boatId === routedBoat);
  assert.equal(baselineBoat?.retained.startSite, detours[0].retained.startSite);
  return { detours: detours.length, routedBoat, distanceWithoutKm: notes['R07-sans-fermeture']?.distanceKm };
});
const prevented = ['MB-C05-R05', 'MB-C05-R06'].map((source, i) => {
  const label = i ? 'Toutes les pirogues restent au port' : 'Trois pirogues restent au port';
  return historicTrial(source, label, 'Que deviennent les pêcheurs dont le port est fermé ?');
});
for (const [i, trial] of prevented.entries()) {
  await fishing(i ? 'R08-immobilisation-totale' : 'R08', trial, (r, _view, economy) => {
    const idle = r.activity.boats.filter(boat => !boat.trips.length);
    assert.equal(idle.length, i ? 20 : 3);
    for (const boat of idle) {
      const account = economy.accounts.find(row => row.boatId === boat.id);
      for (const key of ['trips', 'distanceKm', 'landedKg', 'gross', 'cost']) near(account[key], 0);
    }
    return { idle: idle.map(boat => boat.id) };
  });
}
const interruption = historicTrial('05-H14-interruption', 'Fermeture pendant une immersion', reserveQuestion);
await fishing('R06-filet-immerge', interruption, (r, view) => {
  assert.ok(view.document.resolution.plan.boats.some(boat => boat.sessions.some(row => row.state === 'in-progress')));
  assert.equal(r.activity.nets[0].immersions[0].toDay, null);
  return { transfers: r.recovery.transfers.length, retainedKg: r.recovery.series.mass.at(-3) };
});

const port = network.sites.find(site => site.id === 'RIVE001');
const workshopPort = { id: 'P-23125668-e928-4cc3-a367-60a4a1202bf8', name: 'Accès expérimental de rive 01', type: 'both',
  coordinates: port.shore, accessSiteId: port.id, status: 'experimental', source: 'experimental',
  evidence: 'Raccordement géométrique au graphe. Accès à vérifier sur le terrain.', village: null, precisionM: null,
  createdAt: '2026-12-08T00:00:00.000Z', updatedAt: '2026-12-08T00:00:00.000Z' };
const t01 = campaign(configure('Créer un port de pêche expérimental', 'Quel point de rive utiliseriez-vous ?', { horizon: 5 }), 1, {
  count: 1, startSites: [workshopPort.id], returnSite: workshopPort.id, portAssignments: { boarding: common(workshopPort.id), landing: common('') },
  stayAtSite: true,
});
t01.input.configuration.ports = [workshopPort];
t01.input.configuration.boats.forEach(boat => {
  boat.locked = true;
  delete boat.zoneId;
  boat.cycles.forEach(cycle => { cycle.geometryId = 'G1'; });
});
await fishing('T01', t01, (r, view) => {
  assert.equal(view.assignments.length, 1);
  assert.equal(r.activity.boats[0].initialSite, port.id);
  return { port: workshopPort.id, nativeAccess: port.id };
});
const t02 = campaign(configure('Embarquer et débarquer dans deux ports différents', 'Que coûte le déplacement entre villages ?', { horizon: 5 }), 2, {
  portAssignments: { boarding: personalized, landing: personalized },
});
t02.input.configuration.boats.forEach((boat, index) => {
  const [boarding, landing] = index ? ['PORT09', 'PORT08'] : ['PORT08', 'PORT09'];
  Object.assign(boat, { locked: true, startSite: boarding, returnSite: landing });
  for (const cycle of boat.cycles) Object.assign(cycle, { boardingSite: boarding, landingSite: landing, waitingSite: landing });
});
await fishing('T02', t02, (r, view) => {
  assert.equal(view.assignments.length, 4);
  const plannedPorts = view.assignments.map(({ boatId, cycleId, operations }) => {
    const nativeBoat = r.activity.boats.find(boat => boat.id === boatId);
    const departure = operations[0].navigation;
    const landing = last(operations).navigation.arrivalSite;
    assert.equal(nativeBoat.trips.find(trip => trip.tripId === operations[0].tripId).origin, departure.origin);
    assert.equal(nativeBoat.trips.find(trip => trip.tripId === last(operations).tripId).returnSite, landing);
    if (cycleId === 'C002') {
      assert.ok(departure.repositionKm > 0);
      assert.equal(departure.origin, landing);
    }
    return { boatId, cycleId, origin: departure.origin, boarding: departure.boarding, landing,
      repositionKm: departure.repositionKm };
  });
  return { plannedPorts };
});

for (const [id, name, price, tripCost] of [['E01', 'Revenus et coûts de la campagne', 1500, 1000],
  ['E02', 'Prix du poisson à 2 300 FCFA par kg', 2300, 1000], ['E03', 'Sortie à 2 500 FCFA', 1500, 2500]]) {
  if (!enabled(id)) continue;
  const source = p01?.row ?? (notes.P01?.file && read(join(output, '01_SCENARIOS', notes.P01.file)).scenario);
  if (!source) throw new Error('Exécutez P01 avant les variantes comptables.');
  const s = { ...source.settings, name, price, tripCost, description: 'À partir de quelle quantité débarquée une sortie rapporte-t-elle ?' };
  const { result: r, nativeSha256 } = source.result;
  const value = accounting(r, nativeSha256, s, s.horizon);
  note(id, { ...saveScenario({ ...source, id, tab: 'Revenus', settings: s }), status: 'comptable', source: 'P01',
    runId: r.runId, nativeSha256, runnerSha256, price, tripCost, ...value, breakEvenKgPerTrip: tripCost / price });
}

async function interactive(path, body, code = 200) {
  const reply = await fetch(api + '/api/v2/guiers-experiments/interactive' + path, {
    method: body ? 'POST' : 'GET', headers: { 'x-guiers-workshop': 'interactive-v1',
      ...(body && { 'content-type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(210000),
  });
  const json = await reply.json();
  assert.equal(reply.status, code, JSON.stringify(json.error));
  return json;
}

const recurring = (name, horizon, count, changes = {}) => campaign(configure(name,
  'Comment évoluent la biomasse et les captures quand les départs se poursuivent ?', { horizon }), count,
{ duration: 'horizon', ...changes });
const verifySchedule = (view, perBoat, minimumLastDay) => {
  assert.equal(view.assignments.length, perBoat * view.document.configuration.boats.length);
  assert.ok(view.assignments.at(-1).operations[0].departureDay >= minimumLastDay);
  return { lastDepartureDay: view.assignments.at(-1).operations[0].departureDay };
};
await fishing('REC01', campaign(configure('Deux séances fixes', '', { horizon: 100 }), 1, { count: 2 }), undefined, undefined,
  view => verifySchedule(view, 2, 2.25), 'P01');
await fishing('REC02', recurring('Pêche régulière pendant sept jours', 7, 1), undefined, undefined,
  view => {
    assert.equal(view.document.resolution.plan.boats[0].theoreticalDepartures, 4);
    assert.equal(view.document.resolution.plan.boats[0].cancelledCycleIds.length, 1);
    return verifySchedule(view, 3, 4.25);
  }, 'P01');
await fishing('REC03', recurring('Pêche régulière pendant 30 jours', 30, 10), undefined, undefined,
  view => verifySchedule(view, 15, 28.25), 'P07');
await fishing('REC04', recurring('Pêche régulière pendant 100 jours', 100, 10), undefined, undefined,
  view => verifySchedule(view, 50, 98.25), 'P08');
await fishing('REC05', recurring('Pêche quatre fois par semaine', 30, 10, { frequency: 'weekly', weeklyHours: [6, 48, 90, 132] }),
  undefined, undefined, view => {
    const days = view.assignments.filter(row => row.boatId === 'P001').map(row => row.operations[0].departureDay);
    assert.deepEqual(days.slice(0, 4), [1, 2.75, 4.5, 6.25]);
    assert.equal(view.document.resolution.plan.boats[0].theoreticalDepartures, 17);
    assert.equal(days.length, 16);
    assert.equal(days.at(-1), 27.25);
    return { days };
  }, 'P09');
await fishing('REC06', recurring('Retour effectif suivi de 24 h de repos', 7, 1, { frequency: 'rest', restHours: 24 }),
  undefined, undefined, ({ assignments }) => {
    assert.ok(assignments.length >= 3);
    for (let i = 1; i < assignments.length; i++)
      near(assignments[i].operations[0].departureDay, assignments[i - 1].operations.at(-1).finishDay + 1);
    return { lastDepartureDay: assignments.at(-1).operations[0].departureDay };
  }, 'P01');
const temporary = reserves(recurring('Reprise après fermeture temporaire', 12, 1),
  rule('Fermeture-rec', reservedArea, { startDay: 3, endDay: 7 }));
await fishing('REC07', temporary, undefined, undefined, view => {
  const days = view.assignments.map(row => row.operations[0].departureDay);
  assert.ok(days.some(day => day < 3) && days.some(day => day >= 7));
  assert.ok(days.every(day => day < 3 || day >= 7));
  assert.ok(view.document.resolution.plan.boats[0].cancelledCycleIds.length >= 2);
  return { days };
}, 'P01');
const detourTrial = historicTrial('05-H03', 'Port alternatif en calendrier récurrent', reserveQuestion, { horizon: 7 });
detourTrial.input.configuration.endDay = 7;
const detourPorts = detourTrial.input.configuration.portAssignments;
while (assignCampaignPorts(detourTrial.input.configuration.boats[0], detourPorts).startSite !== 'X1') detourPorts.boarding.seed++;
detourTrial.input.configuration.boats.forEach(boat => {
  boat.cycles = boat.cycles.slice(0, 1);
  boat.recurrence = { frequency: 'regular', intervalHours: 48, destinations: 'stable', missed: 'cancel' };
});
await fishing('REC08', detourTrial, undefined, undefined, view => {
  assert.ok(view.assignments.length >= 3);
  assert.ok(view.document.resolution.plan.boats.some(boat => boat.alternative || boat.detour));
}, 'P01');
const extend = recurring('Prolonger puis réduire l’horizon', 100, 1);
await fishing('REC09', extend, undefined, undefined, async view => {
  const input = structuredClone(extend.input);
  input.configuration.endDay = 7;
  const short = ok(await request(api, 'guiers-campaign/preview', input));
  input.configuration.endDay = 30;
  const middle = ok(await request(api, 'guiers-campaign/preview', { ...input, previous: view.document }));
  assert.equal(short.assignments.length, 3);
  assert.equal(middle.assignments.length, 15);
  assert.deepEqual(view.assignments.slice(0, 3), short.assignments);
  assert.deepEqual(view.assignments.slice(0, 15), middle.assignments);
  return verifySchedule(view, 50, 98.25);
}, 'P01');
const lockedTrial = recurring('Programmes individuels conservés', 7, 3);
const [lockedBoat, editedBoat] = lockedTrial.input.configuration.boats;
lockedBoat.locked = true;
delete lockedBoat.recurrence;
delete editedBoat.recurrence;
editedBoat.cycles[0].departure.startHour = 54;
lockedTrial.input.configuration.adaptive.fixedBoatIds = [editedBoat.id];
await fishing('REC10', lockedTrial, undefined, undefined, view => {
  assert.deepEqual(view.assignments.map(row => row.boatId), ['P001', 'P002', 'P003', 'P003', 'P003']);
  assert.equal(view.assignments[1].requestedDeparture.startHour, 54);
}, 'P01');
const atHorizon = recurring('Séance encore en cours à l’horizon', 1, 1);
atHorizon.input.configuration.adaptive.allowIncomplete = true;
await fishing('REC11', atHorizon, result => {
  assert.equal(result.activity.endDay, 1);
  assert.equal(result.activity.nets[0].immersions.at(-1).toDay, null);
}, undefined, view => {
  assert.equal(view.document.resolution.plan.boats[0].sessions[0].state, 'in-progress');
}, 'P01');
const replayTrial = recurring('Export et rejeu du calendrier récurrent', 7, 1);
await fishing('REC12', replayTrial, undefined, undefined, async view => {
  const exported = ok(await request(api, 'guiers-campaign/export', replayTrial.input.configuration));
  const imported = ok(await request(api, 'guiers-campaign/import', JSON.parse(JSON.stringify(exported))));
  const replay = ok(await request(api, 'guiers-campaign/preview', { configuration: imported.configuration, target: replayTrial.input.target }));
  assert.equal(replay.native.sha256, view.native.sha256);
  const executed = ok(await request(api, 'guiers-campaign/run', { token: replay.token }));
  checkBalance(executed.result, replayTrial.settings.biomass);
  return { replayId: executed.result.runId, replaySha256: replay.native.sha256 };
}, 'P01');
await fishing('REC13', recurring('Vingt pirogues pendant cent jours', 100, 20), undefined, undefined,
  view => verifySchedule(view, 50, 98.25), 'P10');
if (enabled('P10')) {
  const witness = notes.REC13;
  assert.equal(witness?.status, 'natif', 'Qualifiez REC13 avant de publier P10.');
  const { scenario } = read(join(output, '01_SCENARIOS', witness.file));
  assert.equal(scenario.result.nativeSha256, witness.nativeSha256);
  const source = read(join(evidence, 'REC13-entree.json'));
  write(join(evidence, 'P10-entree.json'), source);
  note('P10', { ...witness, ...saveScenario({ ...scenario, id: 'P10' }) });
}
const largeFleet = recurring('Quarante pirogues pendant 120 jours', 120, 40, { intervalHours: 120 });
largeFleet.settings.step = 3;
largeFleet.input.target.sampleStepDay = 3;
await fishing('P11', largeFleet, undefined, undefined, view => verifySchedule(view, 24, 115.25));
if (enabled('REC14')) {
  const trial = recurring('Intervenir sur les séances futures', 7, 2);
  write(join(evidence, 'REC14-entree.json'), trial.input);
  let preview;
  let view;
  const command = async (type, parameters = {}) => {
    view = await interactive('/' + view.archive.id + '/commands', { type, expectedSequence: view.last.sequence, ...parameters });
    assert.equal(view.last.status, 'accepted', view.last.diagnostic);
    return view.last;
  };
  try {
    preview = ok(await request(api, 'guiers-campaign/preview', trial.input));
    view = await interactive('', { token: preview.token, horizonDay: 7, manualHorizon: true, title: trial.settings.name }, 201);
    const sessionId = view.archive.id;
    await command('advanceUntil', { day: 2 });
    const before = await command('pause');
    const actions = [{ kind: 'suspendBoat', boat: 0 }];
    await command('validateIntervention', { actions });
    const applied = await command('applyIntervention', { actions, provenance: 'Atelier à Mbane',
      annotation: { kind: 'reported', subject: 'proposal', text: 'Suspendre les prochaines séances de P001.', private: false, day: 2 } });
    near(applied.frame.mass[1], before.frame.mass[1]);
    assert.ok(applied.futureCycles.filter(row => !row[4]).length < before.futureCycles.filter(row => !row[4]).length);
    const after = await command('advanceUntil', { day: 7 });
    near(after.simulatedDay, 7);
    await command('finish');
    note('REC14', { status: 'interactif', generation: { cycles: preview.assignments.length, resources: preview.resources }, sessionId,
      nativeSha256: preview.native.sha256, beforeKg: before.frame.mass[1], finalKg: after.frame.mass[1] });
  } catch (error) {
    if (view?.live) await command('cancel').catch(() => {});
    note('REC14', { status: 'refus', error: error.message, generation: preview && { cycles: preview.assignments.length } });
  }
}
for (const [id, name, count] of [['I01', 'Observer la baisse et suspendre une pirogue', 10],
  ['I02', 'Suspendre un départ futur sans effacer les captures', 3]]) {
  if (!enabled(id)) continue;
  const s = configure(name, 'À quelle date et pour qui faut-il réduire l’effort ?', { horizon: 7 });
  const trial = campaign(s, count, { count: 3 });
  const { input, template } = trial;
  write(join(evidence, id + '-entree.json'), input);
  let view;
  try {
    const preview = ok(await request(api, 'guiers-campaign/preview', input));
    const start = performance.now();
    view = await interactive('', { token: preview.token, horizonDay: s.horizon, manualHorizon: true, title: s.name }, 201);
    const sessionId = view.archive.id;
    const command = async (type, parameters = {}) => {
      view = await interactive('/' + sessionId + '/commands', { type, expectedSequence: view.last.sequence, ...parameters });
      assert.equal(view.last.status, 'accepted', view.last.diagnostic);
      return view.last;
    };
    await command('advanceUntil', { day: 2 });
    await command('advanceUntil', { day: 4 });
    const before = await command('pause');
    const decision = [{ kind: 'suspendBoat', boat: 0 }];
    const future = before.futureCycles.filter(row => !row[4]).length;
    const validation = await command('validateIntervention', { actions: decision });
    near(validation.simulatedDay, 4);
    const applied = await command('applyIntervention', { actions: decision, provenance: 'Atelier à Mbane',
      annotation: { kind: 'reported', subject: 'proposal', text: 'Suspendre les cycles futurs de P001.', private: false, day: 4 } });
    near(applied.simulatedDay, 4);
    near(applied.frame.mass[1], before.frame.mass[1]);
    assert.ok(applied.futureCycles.filter(row => !row[4]).length < future);
    const after = await command('advanceUntil', { day: 7 });
    near(after.simulatedDay, 7);
    const readSequence = after.sequence;
    await command('finish');
    const archive = await interactive('/' + sessionId + '/export');
    const steps = archive.archive.timeline;
    const catchAt = day => steps.find(row => row.type === 'advanceUntil' && row.day === day).catchKg;
    const catchEarlyKg = catchAt(2);
    const catchSecondKg = catchAt(4) - catchEarlyKg;
    if (id === 'I01') assert.ok(catchSecondKg < catchEarlyKg);
    const { actors, boats, blockedEdges, zones, adaptive, strategy } = input.configuration;
    const base = record(id, s, { status: 'Validé', template, strategy, fleet: { actors, boats, blockedEdges, zones, adaptive } });
    write(join(evidence, id + '-configuration-initiale.mbane.json'), JSON.parse(serializeMbaneScenario(base)));
    const replay = await interactive('/' + sessionId + '/replay', { sequence: readSequence }, 201);
    near(replay.last.frame.mass[1], after.frame.mass[1]);
    await interactive('/' + replay.archive.id + '/commands', { type: 'finish', expectedSequence: replay.last.sequence });
    const metadata = { nativeSha256: view.archive.nativeSha256, sessionId, replayId: replay.archive.id, decisionDay: 4,
      actions: decision, catchEarlyKg, catchSecondKg, beforeCaptureKg: before.frame.mass[1],
      afterCaptureKg: after.frame.mass[1], futureBefore: future, futureAfter: applied.futureCycles.filter(row => !row[4]).length };
    write(join(evidence, id + '-interventions.json'), { ...metadata,
      timeline: steps, observations: steps.map(row => ({ ...row, day: row.day })), decisionState: { before: before.frame.mass, after: applied.frame.mass } });
    note(id, { ...saveScenario({ ...base, status: 'Simulé', campaignDocument: preview.document, interactiveId: sessionId,
      interactiveSequence: readSequence, interactiveArchive: archive }), ...metadata,
      status: 'interactif', runId: sessionId, runnerSha256, elapsedMs: performance.now() - start });
  } catch (error) {
    if (view?.live) await interactive('/' + view.archive.id + '/commands',
      { type: 'cancel', expectedSequence: view.last.sequence }).catch(() => {});
    note(id, { status: 'refus', error: error.message });
  }
}
if (enabled('I03')) {
  const attempted = await interactive('', { ...r06.input, manualHorizon: true }, 422);
  assert.match(attempted.error.message, /réserves géométriques/);
  write(join(evidence, 'I03-refus-interactif.json'), { input: r06.input, reply: attempted });
  const fallback = notes.R06;
  if (fallback?.file) {
    const source = read(join(output, '01_SCENARIOS', fallback.file)).scenario;
    const s = { ...source.settings, name: 'Règle temporaire en mode campagne',
      description: 'À quelle date fermer puis rouvrir une zone ?' };
    note('I03', { ...saveScenario({ ...source, id: 'I03', settings: s }), status: 'campagne-seulement',
      source: 'R06', runId: fallback.runId, nativeSha256: fallback.nativeSha256, runnerSha256,
      interactiveRefusal: attempted.error.message });
  } else note('I03', { status: 'refus', error: attempted.error.message });
}

const recurringCases = Array.from({ length: 14 }, (_, index) => `REC${String(index + 1).padStart(2, '0')}`);
if ([...recurringCases, 'P10', 'P11'].filter(enabled).some(id => !['natif', 'interactif'].includes(notes[id]?.status)))
  process.exitCode = 1;
