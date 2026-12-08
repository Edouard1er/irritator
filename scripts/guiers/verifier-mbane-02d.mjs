import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { assignCampaignPorts, assignCampaignZone } from '../../web/packages/contracts/guiers-campaign.ts';
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import { request, scenario } from './verifier-11d-1.mjs';

const [api, evidence] = process.argv.slice(2);
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(response => response.json());
const zones = spatial.zones.map(({ id, name, polygon }) => ({ id, name, polygon }));
const modes = ['common', 'random', 'personalized'];
const cases = [];
const matrix = [];
const checks = { D03: false, D04: false, D12: false, D13: [] };

function make(count = 10, cycles = 1, { reference = 'H-1000', endDay = 14, ...options } = {}) {
  const input = scenario(count, cycles, { endDay, sampleStepDay: 3, stayAtSite: true, immersion: 12, hauls: [], ...options });
  Object.assign(input.configuration, { zones, strategy: { mode: 'manual' } });
  Object.assign(input.target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  input.target.reference = { id: reference, graphSha256: references.find(row => row.id === reference).graphSha256,
    quantumDensityKgKm2: .001, diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } };
  input.configuration.boats = input.configuration.boats.map((boat, index) => ({
    ...boat, startSite: spatial.ports[index % 5].id, returnSite: spatial.ports[(index + 1) % 5].id,
    zoneId: zones[index % 5].id, speedKmh: 24,
    cycles: boat.cycles.map((cycle, i) => ({ ...cycle, sessionId: `S${i + 1}` })),
  }));
  return input;
}

async function preview(input) {
  const prepared = await request(api, 'guiers-campaign/preview', input);
  assert.equal(prepared.status, 200, JSON.stringify(prepared.json.error));
  return prepared.json;
}

async function run(label, input, plan = undefined) {
  plan ??= await preview(input);
  const executed = await request(api, 'guiers-campaign/run', { token: plan.token });
  assert.equal(executed.status, 200, JSON.stringify(executed.json.error));
  const { result, runnerSha256, nativeSha256 } = executed.json;
  assert.equal(nativeSha256, plan.native.sha256);
  assert.ok(result.diagnostics.maximumMassResidualKg < 1e-8);
  const summary = { label, input, runId: result.runId, runnerSha256, nativeSha256, assignments: plan.assignments,
    outputBytes: executed.outputBytes, elapsedMs: executed.headersMs,
    capturedKg: result.series.mass.at(-2), recovery: result.recovery.series.mass.slice(-3), populations: result.cells.length,
    residualKg: result.diagnostics.maximumMassResidualKg, routes: result.activity.boats };
  cases.push(summary);
  return { result, plan, summary };
}

function assignment(input, boarding, landing, zone, seed = 42) {
  const portRule = (mode, start, roleSeed) => mode === 'common' ? { mode, site: spatial.ports[start].id } :
    mode === 'random' ? { mode, candidates: spatial.ports.slice(start, start + 5).map(port => port.id), seed: roleSeed } : { mode };
  const zoneRule = zone === 'common' ? { mode: zone, zoneId: zones[0].id } :
    zone === 'random' ? { mode: zone, candidates: zones.slice(0, 5).map(row => row.id), seed } : { mode: zone };
  const rules = { boarding: portRule(boarding, 0, 43), landing: portRule(landing, 5, 44) };
  Object.assign(input.configuration, { portAssignments: rules, zoneAssignment: zoneRule });
  input.configuration.boats = input.configuration.boats.map(boat => assignCampaignZone(assignCampaignPorts(boat, rules), zoneRule));
  return input;
}

for (const boarding of modes) for (const zone of modes) for (const landing of modes) {
  const input = assignment(make(3), boarding, landing, zone);
  const planned = await preview(input);
  for (const boat of input.configuration.boats) {
    const actual = planned.program.boats.find(row => row.id === boat.id);
    assert.equal(actual.initialSite, boat.startSite);
    assert.equal(actual.trips.at(-1).returnSite, boat.returnSite);
    assert.equal(planned.assignments.find(row => row.boatId === boat.id).zoneId, boat.zoneId);
  }
  matrix.push({ boarding, zone, landing, nativeSha256: planned.native.sha256 });
}
assert.equal(matrix.length, 27);
await run('D01', assignment(make(), 'common', 'common', 'common'));
await run('D02/D04', assignment(make(), 'personalized', 'personalized', 'personalized'));
checks.D04 = true;
const diversified = assignment(make(20), 'random', 'random', 'random');
const repeated = assignment(make(20), 'random', 'random', 'random');
assert.deepEqual(diversified, repeated);
const changed = assignment(make(20), 'random', 'random', 'random', 43);
for (const [i, boat] of changed.configuration.boats.entries()) {
  const { zoneId, ...other } = diversified.configuration.boats[i];
  const { zoneId: change, ...rest } = boat;
  assert.deepEqual(other, rest);
}
assert.notDeepEqual(changed.configuration.boats.map(row => row.zoneId), diversified.configuration.boats.map(row => row.zoneId));
checks.D03 = true;
await run('D03', diversified);

for (const distribution of ['balanced', 'weighted']) {
  const input = make(10);
  input.configuration.zones = zones.slice(0, 3);
  input.configuration.strategy = { mode: 'spatial', seed: 42, distribution, weights:
    distribution === 'weighted' ? { ZP01: 60, ZP02: 30, ZP03: 10 } : {}, unit: 'percent' };
  input.configuration.boats.forEach(boat => delete boat.zoneId);
  const planned = await preview(input);
  assert.deepEqual(Object.values(planned.quotas).sort((a, b) => b - a), distribution === 'weighted' ? [6, 3, 1] : [4, 3, 3]);
  checks.D13.push({ distribution, quotas: planned.quotas });
}

const series = make(10, 3);
for (const boat of series.configuration.boats) {
  boat.cycles.forEach((cycle, i) => {
    cycle.zoneId = zones[i].id;
    cycle.boardingSite = spatial.ports[(i + 4) % 5].id;
    cycle.landingSite = spatial.ports[(i + 3) % 5].id;
  });
}
const coarse = await run('D05/D06/D07/D11', series);
assert.equal(coarse.plan.assignments.length, 30);
assert.equal(new Set(coarse.plan.assignments.map(row => row.sessionId)).size, 3);
assert.ok(coarse.plan.program.boats.every(boat => boat.trips.filter(trip => trip.landing).length === 3));
assert.ok(coarse.plan.program.boats.every(boat => boat.trips.some(trip => trip.boardingSite !== undefined)));
const fine = await run('D14', { ...series, target: { ...series.target, reference: make(10, 3, { reference: 'H-500' }).target.reference } });
assert.deepEqual(fine.result.activity.boats, coarse.result.activity.boats);
const exported = await request(api, 'guiers-campaign/export', series.configuration);
assert.equal(exported.status, 200, JSON.stringify(exported.json.error));
const imported = await request(api, 'guiers-campaign/import', exported.json);
assert.equal(imported.status, 200, JSON.stringify(imported.json.error));
const replay = await run('D12', { ...series, configuration: imported.json.configuration });
assert.equal(replay.summary.nativeSha256, coarse.summary.nativeSha256);
checks.D12 = true;

const revisit = make(1, 2, { immersion: 48 });
const boat = revisit.configuration.boats[0];
boat.cycles.forEach(cycle => Object.assign(cycle, { sessionId: 'S1', stayAtSite: false }));
const reopened = await run('D08/D09', revisit);
const activity = reopened.result.activity.boats[0];
assert.equal(activity.trips.filter(trip => trip.landing).length, 1);
assert.equal(activity.trips.filter(trip => trip.operation === 'deploy').length, 2);
assert.equal(activity.trips[1].operation, 'remove');
assert.equal(activity.trips[1].roundTrip, false);
assert.equal(activity.trips[2].origin, activity.trips[1].destination);
assert.ok(reopened.result.recovery.transfers.every(transfer => transfer.quantityKg > 0));
assert.ok(reopened.result.activity.nets.every(net => net.immersionHours > 0));

const long = make(1, 1, { immersion: 24 });
const nominal = await preview(long);
const assignmentRow = nominal.assignments[0];
const deployment = assignmentRow.operations[0];
const removal = assignmentRow.operations.at(-1);
for (const [phase, endDay, deployed] of [
  ['navigation-aller', (deployment.departureDay + deployment.operationDay) / 2, false],
  ['immersion', (deployment.operationDay + removal.operationDay) / 2, true],
  ['navigation-retour', (removal.operationDay + removal.finishDay) / 2, true],
]) {
  const trial = structuredClone(long);
  trial.configuration.endDay = endDay;
  const truncated = await run(`D10 · ${phase}`, trial);
  const events = truncated.result.activity.events;
  assert.equal(events.some(row => row.kind === 'deploy'), deployed);
  assert.ok(truncated.result.activity.boats[0].trips.every(trip =>
    !trip.landing || trip.completed === false && trip.events.every(row => row.kind !== 'finish')));
  if (phase === 'immersion') assert.equal(truncated.result.activity.nets[0].immersions[0].toDay, null);
}

writeFileSync(evidence, JSON.stringify({ matrix, checks, cases }, null, 2));
console.log(`02D · ${matrix.length} combinaisons d’affectation, ${cases.length} campagnes natives · ${evidence}`);
