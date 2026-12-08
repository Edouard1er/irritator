import assert from 'node:assert/strict';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assignCampaignPorts, assignCampaignZone, defaultFleetTemplate, generateCampaignFleet } from '../../web/packages/contracts/guiers-campaign.ts';
import { randomWeights } from '../../web/packages/contracts/guiers-ecology.ts';
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import shore from '../../web/packages/contracts/guiers-mbane-shore-access.json' with { type: 'json' };
import { request, scenario } from './verifier-11d-1.mjs';

const [api, directory, focus] = process.argv.slice(2);
const qualification = [];
mkdirSync(directory, { recursive: true });
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(response => response.json());
const zones = spatial.zones.map(({ id, name, polygon }) => ({ id, name, polygon }));
const zone = 'ZP08';
const geometry = spatial.geometries.find(row => row.id === zone + '-F2K');
const same = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected}`);

function campaign(count, resolution = 'H-1000') {
  const input = scenario(count, 1, { endDay: 7, stayAtSite: true, sampleStepDay: .25 });
  const reference = references.find(row => row.id === resolution);
  Object.assign(input.target, { reference: { id: resolution, graphSha256: reference.graphSha256,
    quantumDensityKgKm2: .001, diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } } });
  Object.assign(input.target.ecology, { profile: 'custom', biomassKg: 100000, distribution: { mode: 'uniform' } });
  const rule = { mode: 'random', candidates: [zone], seed: 42 };
  Object.assign(input.configuration, { zones, zoneAssignment: rule, strategy: { mode: 'manual' } });
  const template = { ...defaultFleetTemplate, boatCount: count, ownerCount: count, activeCount: count,
    speedKmh: 24, cyclesPerSession: 1, stayAtSite: true };
  Object.assign(input.configuration, generateCampaignFleet(template));
  input.configuration.boats = input.configuration.boats.map(boat => assignCampaignZone({
    ...boat, speedKmh: 24, cycles: boat.cycles.map(cycle => ({ ...cycle, sessionId: 'S1', geometryId: geometry.id })),
  }, rule));
  return input;
}

function saveScenario(id, name, configuration, target, row, summary) {
  const { ecology, reference } = target;
  const { actors, boats, blockedEdges, zones, portAssignments, zoneAssignment } = configuration ?? {};
  const count = boats?.length ?? 0;
  const packet = { format: 'irritator-atelier-mbane', scenario: {
    schemaVersion: 1, id, status: 'Archivé', interactiveFishing: Boolean(configuration), updatedAt: new Date().toISOString(),
    tab: configuration?.reserves ? 'Réserves' : configuration ? 'Activités de pêche' : 'Biomasse du lac',
    settings: { name: id + ' · ' + name, description: 'Qualification native du correctif 03',
      author: 'Qualification Irritator', resolution: reference.id, epoch: configuration?.epoch ?? '2026-12-08',
      horizon: configuration?.endDay ?? target.endDay, distribution: 'uniform', seed: 42, zone: [], biomass: ecology.biomassKg,
      capacityMode: ecology.capacity.mode, capacity: ecology.capacity.value, growth: ecology.growthPerDay,
      diffusion: reference.diffusion.diffusivityKm2PerDay, quantum: reference.quantumDensityKgKm2, step: target.sampleStepDay,
      beta: target.betaKmPerDay, price: 1500, tripCost: 1000 },
    template: { ...defaultFleetTemplate, boatCount: count || 3, ownerCount: count || 3, activeCount: count || 3, speedKmh: 24,
      count: 1, cyclesPerSession: 1, stayAtSite: true, portAssignments, zoneAssignment },
    strategy: configuration?.strategy ?? { mode: 'fixed', geometryId: 'G1' },
    ...(configuration ? { fleet: { actors, boats, blockedEdges, zones }, result: row } : { biomass: row }),
    ports: configuration?.ports ?? [], reserves: configuration?.reserves?.reserves ?? [],
  } };
  writeFileSync(join(directory, id + '.mbane.json'), JSON.stringify(packet));
  qualification.push({ ...summary, id, name, boats: count, reference: reference.id, runId: row.result.runId });
}

async function execute(id, input) {
  const planned = await request(api, 'guiers-campaign/preview', input);
  assert.equal(planned.status, 200, JSON.stringify(planned.json.error));
  const executed = await request(api, 'guiers-campaign/run', { token: planned.json.token });
  assert.equal(executed.status, 200, JSON.stringify(executed.json.error));
  const { result, nativeSha256, runnerSha256 } = executed.json;
  assert.equal(nativeSha256, planned.json.native.sha256);
  const { series, diagnostics, recovery, activity, shares } = result;
  assert.ok(diagnostics.maximumMassResidualKg < 1e-7);
  assert.ok(diagnostics.maximumLocalResidualKg < 1e-7);
  const [free, caught] = series.mass.slice(-3);
  const [retained, recovered] = recovery.series.mass.slice(-3);
  same(free + retained + recovered - (series.productionTotalKg?.at(-1) ?? 0), input.target.ecology.biomassKg, 1e-7);
  same(retained, 0);
  same(caught, recovered);
  assert.ok(diagnostics.minimumBiomassKg >= 0);
  assert.equal(recovery.transfers.length, planned.json.resources.haul + planned.json.resources.remove);
  assert.ok(recovery.transfers.every(transfer => transfer.quantityKg >= 0));
  const nominal = activity.nets.reduce((sum, net) => sum + net.cumulativeKmHours, 0);
  same(nominal, planned.json.resources.plannedEffortKmHours);
  const effective = activity.pressure?.total.effectiveKmHours ?? nominal;
  const summary = { id, runId: result.runId, nativeSha256, runnerSha256, nominal, effective, caught,
    residualKg: diagnostics.maximumMassResidualKg, outputBytes: executed.outputBytes, headersMs: executed.headersMs };
  writeFileSync(join(directory, id + '.json'), JSON.stringify({ input, preview: planned.json, summary }));
  console.log(id, JSON.stringify(summary));
  return { result, planned: planned.json, plans: planned.json.assignments, summary, shares,
    archived: { kind: 'fishing', result, campaignSha256: executed.json.campaignSha256, nativeSha256,
      runnerSha256, assignments: planned.json.assignments } };
}

async function coexistence() {
  const common = campaign(10);
  const trial = await execute('MB-C03-03', common);
  assert.equal(new Set(trial.plans.map(plan => plan.nativeNetId)).size, 10);
  assert.equal(new Set(trial.plans.map(plan => plan.boatId)).size, 10);
  for (const plan of trial.plans) {
    assert.equal(plan.zoneId, zone);
    assert.deepEqual(plan.operations, trial.plans[0].operations.map((operation, i) =>
      ({ ...operation, tripId: plan.operations[i].tripId })));
  }
  assert.equal(trial.plans[0].operations[0].departureDay, .25);
  const { shares, series, activity } = trial.result;
  const cell = shares[0].cell;
  const contributors = shares.map((share, index) => ({ ...share, index })).filter(share => share.cell === cell);
  assert.equal(new Set(contributors.map(share => share.net)).size, 10);
  const frame = series.dates.findIndex(day => activity.nets[0].immersions.some(period => period.fromDay <= day && day < period.toDay));
  assert.ok(frame >= 0);
  const effort = contributors.reduce((sum, share) => sum + series.shares[3 * (frame * shares.length + share.index)], 0);
  same(effort, contributors.reduce((sum, share) => sum + share.lengthKm, 0));

  const restricted = structuredClone(common);
  const [[x1, y1], [x2, y2]] = [geometry.coordinates[0], geometry.coordinates.at(-1)];
  const [w, s, e, n] = [Math.min(x1, x2) - .0002, Math.min(y1, y2) - .0002, Math.max(x1, x2) + .0002, Math.max(y1, y2) + .0002];
  const reserve = { id: 'Reserve-C03', name: 'Réserve du témoin', cellIds: [], geometry: {
    type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]],
  }, startDay: 0, endDay: null, enabled: true, policy: 'fishing', pattern: 'diagonal',
    provenance: 'Qualification 03A', status: 'experimental', application: { mode: 'strict' } };
  restricted.configuration.reserves = { schemaVersion: 3, partsSha256: spatial.ecologicalGeometrySha256, reserves: [reserve] };
  const denial = await request(api, 'guiers-campaign/preview', restricted);
  assert.equal(denial.status, 422);
  writeFileSync(join(directory, 'reserve-stricte.json'), JSON.stringify({ input: restricted, result: denial.json }));
  reserve.application = { mode: 'residual-pressure', coefficient: .5 };
  const partial = await execute('MB-C03-06', restricted);
  same(partial.summary.nominal, trial.summary.nominal);
  same(partial.summary.effective, trial.summary.nominal / 2);
  const closedDuringImmersion = structuredClone(restricted);
  const temporary = closedDuringImmersion.configuration.reserves.reserves[0];
  temporary.application = { mode: 'strict' };
  temporary.startDay = trial.plans[0].operations[0].operationDay + .1;
  temporary.endDay = temporary.startDay + .1;
  const closure = await execute('A06-fermeture-temporaire', closedDuringImmersion);
  const inside = closure.result.activity.pressure.reserves[temporary.id];
  same(inside.nominalKmHours, 10 * 2 * 24 * .1);
  same(inside.effectiveKmHours, 0);
  same(closure.summary.effective, trial.summary.nominal - inside.nominalKmHours);
  saveScenario('MB-C03-03', 'Dix pirogues au même port et dans la même zone', common.configuration, common.target, trial.archived, trial.summary);
  saveScenario('MB-C03-06', 'Dix pirogues et pression résiduelle à 50 %', restricted.configuration, restricted.target, partial.archived, partial.summary);

  const incompatible = structuredClone(common);
  incompatible.configuration.boats[0].cycles.push({ ...incompatible.configuration.boats[0].cycles[0], id: 'C2', departure: { startHour: 6 } });
  const conflict = await request(api, 'guiers-campaign/preview', incompatible);
  assert.equal(conflict.status, 422);
  assert.match(conflict.json.error.message, /cycle précédent/);

  const mixed = campaign(20);
  const portRule = { mode: 'random', candidates: spatial.ports.slice(0, 3).map(port => port.id), seed: 42 };
  const portAssignments = { boarding: portRule, landing: { mode: 'common', site: 'X1' } };
  const zoneAssignment = { mode: 'random', candidates: [zone, 'ZP09', 'ZP10'], seed: 42 };
  Object.assign(mixed.configuration, { portAssignments, zoneAssignment,
    boats: mixed.configuration.boats.map(boat => {
      const assigned = assignCampaignZone(assignCampaignPorts(boat, portAssignments), zoneAssignment);
      return { ...assigned, cycles: assigned.cycles.map(cycle => ({ ...cycle, geometryId: assigned.zoneId + '-F2K' })) };
    }),
  });
  const varied = await execute('MB-C03-04', mixed);
  assert.equal(varied.result.activity.boats.length, 20);
  assert.equal(new Set(varied.result.activity.boats.map(boat => boat.initialSite)).size, 3);
  assert.equal(new Set(varied.plans.map(plan => plan.zoneId)).size, 3);
  saveScenario('MB-C03-04', 'Vingt pirogues, plusieurs ports et zones', mixed.configuration, mixed.target, varied.archived, varied.summary);
}

async function biomass() {
  for (const [id, resolution] of [['MB-C03-01', 'H-1000'], ['MB-C03-02', 'H-500']]) {
    const source = campaign(1, resolution).target;
    const input = { schemaVersion: 1, endDay: 7, sampleStepDay: 1, betaKmPerDay: source.betaKmPerDay,
      reference: source.reference, ecology: { ...source.ecology, mechanisms: { ...source.ecology.mechanisms, fishing: false } } };
    const run = async (label, body) => {
      const reply = await request(api, 'guiers-ecology/run', body);
      assert.equal(reply.status, 200, JSON.stringify(reply.json.error));
      const value = reply.json;
      same(value.initialState.initialKg, 100000);
      same(value.cells.reduce((sum, cell) => sum + cell.initialBiomassKg, 0), 100000, 1e-7);
      same(value.series.mass[0], 100000, 1e-7);
      assert.equal(value.activity.boats.length, 0);
      assert.ok(value.diagnostics.maximumMassResidualKg < 1e-7 && value.diagnostics.minimumBiomassKg >= 0);
      assert.ok(value.initialState.capacityKg < value.initialState.initialKg && value.series.productionTotalKg.at(-1) < 0);
      const summary = { runId: value.runId, initialKg: value.initialState.initialKg, capacityKg: value.initialState.capacityKg,
        finalKg: value.series.mass.at(-3), sha256: value.initialState.sha256, residualKg: value.diagnostics.maximumMassResidualKg,
        outputBytes: reply.outputBytes, headersMs: reply.headersMs };
      writeFileSync(join(directory, label + '.json'), JSON.stringify({ input: body, summary }));
      console.log(label, JSON.stringify(summary));
      return { value, summary };
    };
    const uniform = await run(id, input);
    const area = uniform.value.cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
    uniform.value.cells.forEach(cell => same(cell.initialBiomassKg, 100000 * cell.areaKm2 / area));
    saveScenario(id, 'Biomasse sans pêche · ' + resolution, undefined, input, { kind: 'biomass', result: uniform.value }, uniform.summary);
    const random = structuredClone(input);
    random.ecology.distribution = { mode: 'random', seed: 42 };
    const first = await run(id + '-aleatoire', random);
    const repeat = await run(id + '-aleatoire-rejeu', random);
    assert.equal(first.summary.sha256, repeat.summary.sha256);
    assert.notEqual(first.summary.sha256, uniform.summary.sha256);
    const selected = uniform.value.cells.slice(0, 3);
    const weights = randomWeights(42, selected.length);
    const localized = structuredClone(input);
    localized.ecology.distribution = { mode: 'manual', weights: Object.fromEntries(selected.map((cell, i) => [cell.id, weights[i]])) };
    if (resolution === 'H-500') {
      const limited = await request(api, 'guiers-ecology/run', localized);
      if (limited.status !== 200) {
        assert.equal(limited.status, 422);
        assert.equal(limited.json.error.code, 'NUMERICAL_DOMAIN');
        writeFileSync(join(directory, id + '-localisee-limite.json'), JSON.stringify({ input: localized, response: limited.json }));
        console.log(id + '-localisee-limite', limited.json.error.message);
      }
      localized.endDay = .5;
      localized.sampleStepDay = .25;
    }
    const local = await run(id + '-localisee', localized);
    assert.deepEqual(local.value.cells.filter(cell => cell.initialBiomassKg > 0).map(cell => cell.id), selected.map(cell => cell.id));
  }
}

async function customPorts() {
  const points = [shore.sites[8], shore.sites[48], shore.sites[88]];
  const ports = ['boarding', 'landing', 'both'].map((type, i) => ({
    id: 'P-00000000-0000-4000-8000-00000000000' + (i + 1), name: ['Départ de rive', 'Retour de rive', 'Port mixte de rive'][i],
    type, status: 'experimental', source: 'workshop', evidence: 'Témoin géographique MB-C03-05',
    coordinates: points[i].shore, accessSiteId: points[i].id, precisionM: null, village: null,
    createdAt: '2026-12-08T00:00:00.000Z', updatedAt: '2026-12-08T00:00:00.000Z',
  }));
  const rules = { boarding: { mode: 'common', site: ports[0].id }, landing: { mode: 'common', site: ports[1].id } };
  const input = campaign(10);
  input.configuration.ports = ports;
  input.configuration.portAssignments = rules;
  input.configuration.boats = input.configuration.boats.map(boat => assignCampaignPorts(boat, rules));
  input.configuration.boats[0].cycles[0].boardingSite = ports[2].id;
  const trial = await execute('MB-C03-05', input);
  for (const boat of trial.result.activity.boats) {
    assert.equal(boat.initialSite, points[0].id);
    assert.equal(boat.trips[0].events[0].nodeId, points[0].nodeId);
    assert.equal(boat.trips.at(-1).events.at(-1).nodeId, points[1].nodeId);
    assert.equal(boat.trips.at(-1).landing, true);
  }
  assert.ok(trial.plans[0].operations[0].route.some(edge => edge.edgeId === points[2].approachEdgeId));
  saveScenario('MB-C03-05', 'Trois ports personnalisés et une zone commune', input.configuration, input.target, trial.archived, trial.summary);
  const fine = structuredClone(input);
  fine.target.reference = campaign(1, 'H-500').target.reference;
  const fineTrial = await execute('D12-H-500', fine);
  assert.equal(fineTrial.result.activity.boats[0].initialSite, points[0].id);
  const exported = await request(api, 'guiers-campaign/export', input.configuration);
  assert.equal(exported.status, 200, JSON.stringify(exported.json.error));
  const imported = await request(api, 'guiers-campaign/import', exported.json);
  assert.equal(imported.status, 200, JSON.stringify(imported.json.error));
  assert.deepEqual(imported.json.configuration.ports, ports);
  writeFileSync(join(directory, 'MB-C03-08-export.json'), JSON.stringify(exported.json));
  const persisted = { ...input, configuration: imported.json.configuration };
  const replay = await execute('MB-C03-08', persisted);
  assert.equal(replay.summary.nativeSha256, trial.summary.nativeSha256);
  same(replay.summary.caught, trial.summary.caught);
  saveScenario('MB-C03-08', 'Rejeu du scénario exporté avec ports personnalisés', persisted.configuration, input.target, replay.archived, replay.summary);

  const random = structuredClone(input);
  const randomRules = { boarding: { mode: 'random', seed: 42, candidates: [ports[0].id, ports[2].id] },
    landing: { mode: 'random', seed: 43, candidates: [ports[1].id, ports[2].id] } };
  random.configuration.portAssignments = randomRules;
  random.configuration.boats = random.configuration.boats.map(boat => assignCampaignPorts(boat, randomRules));
  const picked = await execute('D05-ports-aleatoires', random);
  assert.deepEqual(new Set(picked.result.activity.boats.map(boat => boat.initialSite)), new Set([points[0].id, points[2].id]));
  assert.deepEqual(new Set(picked.result.activity.boats.map(boat => boat.trips.at(-1).returnSite)), new Set([points[1].id, points[2].id]));

  for (const [label, alter] of [
    ['suppression', config => { config.ports.shift(); }],
    ['position-invalide', config => { config.ports[0].coordinates = [0, 0]; }],
    ['usage-incompatible', config => { config.ports[0].type = 'landing'; }],
  ]) {
    const invalid = structuredClone(input);
    alter(invalid.configuration);
    const response = await request(api, 'guiers-campaign/preview', invalid);
    assert.equal(response.status, 400, JSON.stringify(response.json));
    writeFileSync(join(directory, label + '.json'), JSON.stringify({ input: invalid, response: response.json }));
  }
}

if (focus === 'A') await coexistence();
else if (focus === 'D') await customPorts();
else if (focus === 'E') await biomass();
else {
  await biomass();
  await coexistence();
  await customPorts();
  qualification.sort((a, b) => a.id.localeCompare(b.id));
  const manifest = join(directory, 'manifest.json');
  writeFileSync(manifest + '.tmp', JSON.stringify(qualification, null, 2));
  renameSync(manifest + '.tmp', manifest);
}
