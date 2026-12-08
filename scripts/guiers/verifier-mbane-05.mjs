import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { prepareEcology, randomWeights } from '../../web/packages/contracts/guiers-ecology.ts';
import { assignCampaignPorts, assignCampaignZone, defaultFleetTemplate, generateCampaignFleet } from '../../web/packages/contracts/guiers-campaign.ts';
import economyParameters from '../../web/packages/contracts/guiers-economy-example.json' with { type: 'json' };
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import { request, scenario } from './verifier-11d-1.mjs';

const [runner, api, directory, compiledContracts] = process.argv.slice(2);
if (!directory) throw new Error('Usage: verifier-mbane-05.mjs RUNNER URL_API DOSSIER');
mkdirSync(directory, { recursive: true });
const runnerSha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(row => row.json());
const { network, catalog } = await fetch(api + '/api/v2/guiers-campaign/catalog').then(row => row.json());
const edges = new Map(network.edges.map(edge => [edge.id, edge]));
const sites = new Map(network.sites.map(site => [site.id, site]));
const geometries = new Map(catalog.geometries.map(row => [row.id, row]));
const manifest = [];
const measurements = [];
const save = (name, value) => {
  const path = join(directory, name + '.json');
  const temporary = path + '.' + process.pid + '.tmp';
  writeFileSync(temporary, JSON.stringify(value));
  renameSync(temporary, path);
};
const roundTrip = async (input, path = 'preview') => request(api, 'guiers-campaign/' + path, input);
const ok = response => {
  assert.equal(response.status, 200, JSON.stringify(response.json.error));
  return response.json;
};
const operational = plan => plan.boats.filter(boat => boat.sessions.some(session => session.state !== 'cancelled')).length;
const near = (a, b, epsilon = 1e-7) => assert.ok(Math.abs(a - b) <= epsilon, a + ' ≠ ' + b);

const settings = { name: 'Mbane 05', description: '', author: '', resolution: 'H-1000', epoch: '2026-12-08', horizon: 5,
  distribution: 'uniform', seed: 42, zone: [], biomass: 100_000, capacityMode: 'density', capacity: 800,
  growth: .1, diffusion: .05, quantum: .001, step: 1, beta: .05, price: 1500, tripCost: 1000 };
function experiment(count = 20, seed = 42, resolution = 'H-1000') {
  const { configuration, target } = scenario(count, 2, { endDay: settings.horizon });
  const reference = references.find(row => row.id === resolution);
  target.reference = { id: resolution, graphSha256: reference.graphSha256, quantumDensityKgKm2: .001,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } };
  Object.assign(target.ecology, { profile: 'custom', biomassKg: settings.biomass, distribution: { mode: 'uniform' },
    capacity: { mode: 'density', value: settings.capacity } });
  const template = { ...defaultFleetTemplate, boatCount: count, activeCount: count, ownerCount: count, speedKmh: 6,
    lengthKm: 2, immersionHours: 24, haulHours: [12], count: 2, cyclesPerSession: 1, frequency: 'regular',
    firstHour: 6, intervalHours: 48, startSites: ['PORT01'], returnSite: 'PORT01',
    portAssignments: {
      boarding: { mode: 'random', candidates: ['PORT01', 'PORT02', 'PORT03'], seed: seed + 1 },
      landing: { mode: 'random', candidates: ['PORT01', 'PORT02', 'PORT03'], seed: seed + 2 },
    },
    zoneAssignment: { mode: 'random', candidates: ['ZP06', 'ZP07', 'ZP08', 'ZP09'], seed } };
  const fleet = generateCampaignFleet(template);
  Object.assign(configuration, fleet, { id: 'mbane-05', epoch: settings.epoch, portAssignments: template.portAssignments,
    zoneAssignment: template.zoneAssignment, adaptive: { mode: 'proximity' },
    zones: spatial.zones.map(({ id, name, polygon }) => ({ id, name, polygon })),
    strategy: { mode: 'spatial', distribution: 'random', seed, unit: 'percent', weights: {} } });
  return { input: { configuration, target }, template };
}

function scope([x, y], dx = .00008, dy = dx) {
  return [[x - dx, y - dy], [x + dx, y - dy], [x + dx, y + dy], [x - dx, y + dy], [x - dx, y - dy]];
}

function rule(id, polygon, { policy = 'fishing', startDay = 0, endDay = null, coefficient } = {}) {
  return { id, name: id, cellIds: [], geometry: { type: 'Polygon', coordinates: [polygon] }, startDay, endDay,
    enabled: true, policy, pattern: 'diagonal', status: 'experimental', provenance: 'Qualification 05',
    application: coefficient === undefined ? { mode: 'strict' } : { mode: 'residual-pressure', coefficient } };
}

function rules(trial, ...reserves) {
  const next = structuredClone(trial);
  next.input.configuration.reserves = { schemaVersion: 3, partsSha256: catalog.ecologicalGeometrySha256, reserves };
  return next;
}

async function preview(trial) {
  const response = await roundTrip(trial.input);
  const view = ok(response);
  assert.equal(view.assignmentAlgorithm, 'guiers-adaptive-v1');
  assert.ok(view.program.boats.length === trial.input.configuration.boats.length);
  return { view, ms: response.headersMs };
}

async function run(id, name, trial, planned, check) {
  const { view, ms } = planned ?? await preview(trial);
  const response = await roundTrip({ token: view.token }, 'run');
  const execution = ok(response);
  assert.equal(execution.runnerSha256, runnerSha256);
  assert.equal(execution.nativeSha256, view.native.sha256);
  assert.equal(execution.campaignSha256, view.document.sha256);
  const { result } = execution;
  const { series, activity, diagnostics } = result;
  const plan = view.document.resolution.plan;
  assert.equal(activity.boats.length, view.program.boats.length);
  assert.ok(diagnostics.maximumMassResidualKg < 1e-7);
  assert.ok(diagnostics.maximumLocalResidualKg < 1e-7);
  const [free, caught] = series.mass.slice(-3);
  const production = series.productionTotalKg?.at(-1) ?? 0;
  near(free + caught - production, settings.biomass);
  for (const boat of activity.boats) for (const trip of boat.trips) for (const segment of trip.segments)
    assert.ok(edges.has(segment.edgeId), segment.edgeId);
  for (const boat of plan.boats.filter(boat => !boat.sessions.some(row => row.state !== 'cancelled')))
    assert.ok(!activity.boats.find(row => row.id === boat.boatId).trips.length);
  check?.(plan, result);
  const reference = trial.input.target.reference.id;
  const record = { id, name, boats: operational(plan), reference, runId: result.runId };
  const { configuration } = view.document;
  const row = { schemaVersion: 1, id, updatedAt: new Date().toISOString(), status: 'Simulé', tab: 'Activités de pêche',
    settings: { ...settings, name, resolution: reference, horizon: configuration.endDay },
    template: trial.template, strategy: configuration.strategy,
    fleet: { actors: configuration.actors, boats: configuration.boats, blockedEdges: configuration.blockedEdges,
      zones: configuration.zones, adaptive: configuration.adaptive, editedBoatIds: configuration.adaptive.fixedBoatIds ?? [] },
    ports: configuration.ports ?? [], reserves: configuration.reserves?.reserves ?? [], interactiveFishing: true,
    campaignDocument: view.document, result: { kind: 'fishing', ...execution, assignments: view.assignments, campaignDocument: view.document } };
  const summary = { ...record, cycles: view.assignments.length, capturedKg: caught, freeKg: free,
    detours: plan.boats.filter(boat => boat.detour).length, combinations: plan.combinations, placements: plan.placements,
    distanceKm: plan.distanceKm, navigationHours: plan.navigationHours, biomassResidualKg: diagnostics.maximumMassResidualKg,
    previewMs: ms, nativeHttpMs: response.headersMs, nativeSha256: execution.nativeSha256, runnerSha256 };
  save(id + '.mbane', { format: 'irritator-atelier-mbane', scenario: row });
  console.log(JSON.stringify(summary));
  if (/^MB-C05-R0[1-8]$/.test(id)) {
    manifest.push(record);
    if (manifest.length === 8) save('manifest', manifest);
  }
  measurements.push(summary);
  save('qualification', measurements);
  return { view, execution };
}

const baseline = experiment();
const first = await run('MB-C05-R01', 'Vingt pirogues · ports et zones aléatoires', baseline, undefined, plan => {
  assert.equal(operational(plan), 20);
  assert.equal(plan.assignments.length, 40);
});
const firstBoat = first.view.document.resolution.plan.boats.find(row => row.detour === false);
const firstAssignment = first.view.assignments.find(row => row.boatId === firstBoat.boatId);
const net = geometries.get(firstAssignment.geometryId);
const mid = net.coordinates[Math.floor(net.coordinates.length / 2)];
const strict = rule('Peche', scope(mid, .0003));
await run('MB-C05-R02', 'Réserve stricte de pêche', rules(baseline, strict), undefined, plan => assert.equal(operational(plan), 20));

const origin = firstBoat.retained.startSite;
const isolated = rule('Port-isole', scope(sites.get(origin).coordinates), { policy: 'fishing-and-navigation', coefficient: 1 });
await run('MB-C05-R03', 'Réaffectation autour d’un port fermé', rules(baseline, isolated), undefined,
  plan => assert.equal(operational(plan), 20));

const detourTrial = experiment(4);
detourTrial.input.configuration.strategy = { mode: 'fixed', geometryId: 'G1' };
detourTrial.input.configuration.zoneAssignment = { mode: 'personalized' };
detourTrial.input.configuration.boats.forEach(boat => {
  Object.assign(boat, { locked: true, startSite: 'X1', returnSite: 'X1' });
  boat.cycles.forEach(cycle => { cycle.geometryId = 'G1'; });
});
const initial = await preview(detourTrial);
const route = initial.view.assignments[0].operations[0].route;
let detoured = false;
let passage;
for (const leg of route.slice(1, -1)) {
  const points = edges.get(leg.edgeId).coordinates;
  const i = Math.floor((points.length - 1) / 2);
  const center = points[i].map((coordinate, index) => (coordinate + points[i + 1][index]) / 2);
  passage = rule('Passage', scope(center), { policy: 'fishing-and-navigation', coefficient: 1 });
  const trial = rules(detourTrial, passage);
  const planned = await preview(trial);
  if (!planned.view.document.resolution.plan.boats.every(row => row.detour)) continue;
  await run('MB-C05-R04', 'Itinéraires de contournement', trial, planned);
  detoured = true;
  break;
}
assert.ok(detoured, 'Témoin de contournement sur le graphe qualifié requis.');

const timing = structuredClone(detourTrial);
timing.input.configuration.boats = timing.input.configuration.boats.slice(0, 1);
timing.input.configuration.boats[0].speedKmh = 2.3;
assert.equal((await preview(timing)).view.assignments.length, 2);
const tooLong = await preview(rules(timing, passage));
assert.ok(tooLong.view.document.resolution.plan.boats[0].diagnostics.some(row => row.code === 'HAUL_TOO_SOON'));
assert.equal(tooLong.view.assignments.length, 0);
const fallback = rules(timing, passage);
const { configuration: alternative } = fallback.input;
alternative.portAssignments = {
  boarding: { mode: 'random', seed: 14, candidates: ['X1', 'X2'] },
  landing: { mode: 'common', site: '' },
};
alternative.boats[0].locked = false;
const viable = await preview(fallback);
assert.equal(viable.view.assignments.length, 2);
assert.equal(viable.view.program.boats[0].initialSite, 'X2');
await run('05-H03', 'Détour trop long, port candidat plus proche', fallback, viable);

const fishingOnly = rules(detourTrial, { ...passage, policy: 'fishing', application: { mode: 'strict' } });
const through = await preview(fishingOnly);
assert.deepEqual(through.view.program.nets, initial.view.program.nets);
assert.deepEqual(through.view.assignments.map(row => row.operations), initial.view.assignments.map(row => row.operations));
await run('05-H11', 'Traversée d’une réserve de pêche', fishingOnly, through);
const netPerimeter = scope(geometries.get('G1').coordinates[1], .001);
const overlap = rules(detourTrial, rule('Protection-stricte', netPerimeter),
  rule('Pression-residuelle', netPerimeter, { coefficient: 1 }));
await run('05-H10', 'Superposition d’une réserve stricte et d’une réserve expérimentale', overlap, undefined, (plan, result) => {
  assert.equal(operational(plan), 0);
  assert.equal(result.activity.events.length, 0);
});

const partial = rules(baseline, isolated);
partial.input.configuration.boats.slice(0, 3).forEach(boat => {
  Object.assign(boat, { locked: true, startSite: origin, returnSite: origin, zoneId: firstAssignment.zoneId });
  boat.cycles.forEach(cycle => { cycle.geometryId = firstAssignment.geometryId; });
});
const fifth = await run('MB-C05-R05', 'Flotte partiellement opérationnelle', partial, undefined, plan => {
  assert.equal(operational(plan), 17);
  assert.equal(plan.boats.filter(row => row.state === 'access').length, 3,
    JSON.stringify(plan.boats.filter(row => row.state !== 'operational' && row.state !== 'alternative').map(row => [row.boatId, row.state])));
});
if (compiledContracts) {
  const { evaluateEconomy } = await import(pathToFileURL(join(compiledContracts, 'guiers-economy.js')));
  const { economicTraceFromCoupled, economicMassBalance } = await import(pathToFileURL(join(compiledContracts, 'guiers-economy-trace.js')));
  const { result, nativeSha256 } = fifth.execution;
  const trace = economicTraceFromCoupled(result, nativeSha256, 'completed', result.runId, 'campaign-ports');
  const evaluation = evaluateEconomy(trace, economyParameters);
  const prevented = evaluation.accounts.filter(row => !result.activity.boats.find(boat => boat.id === row.boatId).trips.length);
  assert.equal(prevented.length, 3);
  for (const account of prevented) for (const field of ['distanceKm', 'navigationHours', 'trips', 'aboardKg', 'revenue', 'variable'])
    assert.equal(account[field], 0, account.boatId + ' ' + field);
  const balance = economicMassBalance(evaluation, { ...result.series, recovery: result.recovery.series }, settings.biomass);
  const maxResidualKg = Math.max(...balance.map(row => Math.abs(row.extendedResidualKg)));
  assert.ok(maxResidualKg < 1e-7);
  save('qualification-economique', { prevented, maxResidualKg });
}
const all = structuredClone(partial);
all.input.configuration.boats.forEach(boat => {
  Object.assign(boat, { locked: true, startSite: origin, returnSite: origin, zoneId: firstAssignment.zoneId });
  boat.cycles.forEach(cycle => { cycle.geometryId = firstAssignment.geometryId; });
});
await run('MB-C05-R06', 'Flotte entièrement immobilisée', all, undefined, (plan, result) => {
  assert.equal(operational(plan), 0);
  assert.equal(result.activity.events.length, 0);
  assert.equal(result.series.mass[1], 0);
  assert.equal(result.series.mass.at(-2), 0);
  const area = result.cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
  const expected = 800 * area / (1 + (800 * area / 100_000 - 1) * Math.exp(-.1 * settings.horizon));
  near(result.series.mass.at(-3), expected, 10);
});
const reopened = structuredClone(partial);
delete reopened.input.configuration.reserves;
reopened.input.previous = fifth.view.document;
await run('MB-C05-R07', 'Réactivation après suppression de la réserve', reopened, undefined, plan => {
  assert.equal(operational(plan), 20);
  const physical = ({ boatId, cycleId, geometryId, operations }) => ({ boatId, cycleId, geometryId, operations });
  assert.deepEqual(plan.assignments.filter(row => fifth.view.assignments.some(old => old.boatId === row.boatId)).map(physical),
    fifth.view.assignments.map(physical));
});
const temporary = rules(detourTrial, rule('Fermeture', scope(sites.get('X1').coordinates),
  { policy: 'fishing-and-navigation', startDay: 2, endDay: 4 }));
await run('MB-C05-R08', 'Deux séances avec fermeture temporaire', temporary, undefined, plan => {
  assert.equal(operational(plan), 4);
  assert.equal(plan.assignments.length, 4);
  assert.ok(plan.boats.every(row => row.cancelledCycleIds.length === 1));
});

const imported = ok(await roundTrip(fifth.view.document, 'import'));
assert.deepEqual(imported.resolution.plan, fifth.view.document.resolution.plan);
const replay = await preview({ ...partial, input: { ...partial.input, configuration: imported.configuration, previous: imported } });
assert.equal(replay.view.native.sha256, fifth.view.native.sha256);
await run('05-H18-H500', 'Flotte aléatoire H-500', experiment(20, 42, 'H-500'));

const interruption = structuredClone(detourTrial);
interruption.input.configuration.boats = interruption.input.configuration.boats.slice(0, 1);
const deploy = initial.view.assignments[0].operations[0].operationDay;
const closeAfterDeploy = rule('Fermeture-apres-pose', netPerimeter, { startDay: deploy + .2 });
await run('05-H14-interruption', 'Fermeture après la pose et filet conservé', rules(interruption, closeAfterDeploy), undefined,
  (plan, result) => {
    assert.ok(plan.boats[0].sessions.some(row => row.state === 'in-progress'));
    assert.equal(result.activity.nets.length, 1);
    assert.equal(result.activity.nets[0].immersions[0].toDay, null);
  });

const quotaFixture = experiment(2);
const { configuration: q } = quotaFixture.input;
q.portAssignments = { boarding: { mode: 'common', site: 'X1' }, landing: { mode: 'common', site: '' } };
q.zoneAssignment = { mode: 'random', candidates: ['Q1', 'Q2'], seed: 42 };
q.zones = [{ id: 'Q1', name: 'Proche', placementIds: ['ZP14-F2K'] }, { id: 'Q2', name: 'Lointaine', placementIds: ['G1'] }];
q.strategy = { mode: 'spatial', distribution: 'weighted', unit: 'count', weights: { Q1: 1, Q2: 1 }, seed: 42 };
q.boats[1].speedKmh = 1;
const matched = await preview(quotaFixture);
assert.equal(matched.view.document.resolution.plan.quota, undefined);
assert.deepEqual(matched.view.document.resolution.plan.boats.map(row => row.retained.zoneId), ['Q2', 'Q1']);
q.boats[0].speedKmh = 1;
const unmet = await preview(quotaFixture);
const mismatch = unmet.view.document.resolution.plan.quota;
assert.equal(mismatch.accepted, false);
assert.equal((await roundTrip({ token: unmet.view.token }, 'run')).status, 422);
q.adaptive.acceptQuotaShortfall = mismatch.sha256;
const acknowledged = await preview(quotaFixture);
assert.equal(acknowledged.view.document.resolution.plan.quota.accepted, true);
q.boats[0].cycles[0].immersionHours = 25;
const changed = await preview(quotaFixture);
assert.equal(changed.view.document.resolution.plan.quota.accepted, false);

const ecologyChecks = [];
for (const resolution of ['H-1000', 'H-500']) {
  const target = experiment(1, 42, resolution).input.target;
  const body = { schemaVersion: 1, endDay: 7, reference: target.reference,
    betaKmPerDay: target.betaKmPerDay, sampleStepDay: 1,
    ecology: { ...target.ecology, mechanisms: { ...target.ecology.mechanisms, fishing: false } } };
  const calculate = data => request(api, 'guiers-ecology/run', data);
  const uniform = ok(await calculate(body));
  const area = uniform.cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
  near(uniform.initialState.capacityKg, area * 800);
  const local = prepareEcology(body.ecology, uniform.cells.map(cell => ({ ...cell, position: { y: 0 } })),
    references.find(reference => reference.id === resolution));
  for (const cell of local.cells) near(cell.capacityKg, 800 * cell.areaKm2);
  const capacity = uniform.initialState.capacityKg;
  const analytic = capacity / (1 + (capacity / 100_000 - 1) * Math.exp(-.1 * body.endDay));
  const final = uniform.series.mass.at(-3);
  near(final, analytic, 10);
  assert.ok(final > 100_000);
  assert.ok(uniform.diagnostics.minimumBiomassKg >= 0);
  assert.ok(uniform.diagnostics.maximumMassResidualKg < 1e-7);
  const random = structuredClone(body);
  random.ecology.distribution = { mode: 'random', seed: 42 };
  const a = ok(await calculate(random));
  const b = ok(await calculate(random));
  assert.equal(a.initialState.sha256, b.initialState.sha256);
  near(a.series.mass[0], 100_000);
  ecologyChecks.push({ resolution, capacity, area, analytic, final, deviationKg: final - analytic,
    residualKg: uniform.diagnostics.maximumMassResidualKg, randomSha256: a.initialState.sha256 });
  if (resolution === 'H-500') {
    const weights = randomWeights(42, 3);
    body.ecology.distribution = { mode: 'manual', weights: Object.fromEntries(
      uniform.cells.slice(0, 3).map((cell, i) => [cell.id, weights[i]])) };
    for (const capacityDensity of [100, 800]) {
      body.ecology.capacity.value = capacityDensity;
      const response = await calculate(body);
      if (response.status !== 200) assert.equal(response.json.error.code, 'NUMERICAL_DOMAIN');
      ecologyChecks.push({ resolution, capacityDensity, localized: true, status: response.status,
        error: response.json.error, final: response.json.series?.mass.at(-3) });
    }
  }
}
save('qualification-ecologique', ecologyChecks);

for (const count of [3, 10, 20, 50, 100]) {
  const trial = experiment(count);
  const before = (await fetch(api + '/api/v1/health').then(row => row.json())).runner.available;
  assert.equal(before, true);
  const a = await preview(trial);
  const b = await preview(trial);
  assert.equal(a.view.native.sha256, b.view.native.sha256);
  assert.deepEqual(a.view.document.resolution, b.view.document.resolution);
  const plan = a.view.document.resolution.plan;
  measurements.push({ count, ms: a.ms, routingMs: a.view.resources.routingMs, combinations: plan.combinations,
    placements: plan.placements, rejected: plan.rejectedPlacements, operational: operational(plan), searchLimited: plan.searchLimited,
    causes: plan.boats.filter(row => !row.sessions.some(session => session.state !== 'cancelled')).map(row => row.state) });
}
for (const seed of [42, 73, 117]) {
  const trial = experiment(20, seed);
  const legacy = structuredClone(trial.input);
  delete legacy.configuration.adaptive;
  const { portAssignments, zoneAssignment } = legacy.configuration;
  legacy.configuration.boats = legacy.configuration.boats.map(boat => assignCampaignZone(assignCampaignPorts(boat, portAssignments), zoneAssignment));
  const historical = await roundTrip(legacy);
  const proximity = await preview(trial);
  trial.input.configuration.adaptive.mode = 'random';
  const random = await preview(trial);
  measurements.push({ seed, historical: { status: historical.status, error: historical.json.error?.message,
    distanceKm: historical.json.resources?.distanceKm, ms: historical.headersMs },
  proximity: { distanceKm: proximity.view.resources.distanceKm, ms: proximity.ms },
  random: { distanceKm: random.view.resources.distanceKm, ms: random.ms } });
}
save('qualification', measurements);
