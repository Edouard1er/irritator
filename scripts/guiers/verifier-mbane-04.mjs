import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyCampaignSuggestion } from '../../web/packages/contracts/guiers-campaign.ts';
import catalog from '../../web/packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };
import navigation from '../../web/packages/contracts/guiers-navigation.json' with { type: 'json' };
import reference from '../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';

const [api, directory] = process.argv.slice(2);
if (!api || !directory) throw new Error('Usage: verifier-mbane-04.mjs URL_API DOSSIER_PREUVES');
mkdirSync(directory, { recursive: true });
const base = () => ({ ...scenario(3, 2), assistance: 'complete' });
const site = id => navigation.sites.find(row => row.id === id).nodeId;
const same = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
const cases = [];

function save(id, input, response, checks = {}) {
  writeFileSync(join(directory, id + '.json'), JSON.stringify({ input, response, checks }));
  console.log(id, JSON.stringify({ httpStatus: response.status, elapsedMs: response.headersMs, outputBytes: response.outputBytes, ...checks }));
}

async function preview(id, input, code) {
  const response = await request(api, 'guiers-campaign/preview', input);
  save(id, input, response, code ? { codes: response.json.error?.campaignValidation?.conflicts.map(row => row.code) } :
    { cycles: response.json.resources?.cycles, nativeSha256: response.json.native?.sha256 });
  if (!code) {
    assert.equal(response.status, 200, response.json.error?.message);
    return response.json;
  }
  assert.ok([400, 422].includes(response.status), JSON.stringify(response.json.error));
  const report = response.json.error.campaignValidation;
  const found = report.conflicts.find(row => row.code === code);
  assert.ok(found, JSON.stringify(response.json.error));
  return { found, report };
}

async function run(id, input, planned) {
  const response = await request(api, 'guiers-campaign/run', { token: planned.token });
  assert.equal(response.status, 200, JSON.stringify(response.json.error));
  const checks = checkCampaign(planned, response.json);
  const { runId } = response.json.result;
  cases.push({ label: id, runId, input, assignments: planned.assignments, routes: response.json.result.activity.boats });
  save(id, input, { ...response, json: { runId, runnerSha256: response.json.runnerSha256, nativeSha256: response.json.nativeSha256,
    campaignSha256: response.json.campaignSha256 } }, { effort: checks.effort, residualKg: checks.residual, caughtKg: checks.caught });
  return response.json;
}

// Measure actual itinerary lengths once. The two distance cases then share the same
// boat speed, ports, operations and immersion. Only the selected placement differs.
const distances = {};
for (const geometryId of ['G1', 'G2']) {
  const calibration = { ...scenario(1, 1, { hauls: [], immersion: 48, strategy: { mode: 'fixed', geometryId } }),
    target: { mode: 'fishing' }, assistance: 'complete' };
  const { assignments } = await preview('distance-' + geometryId, calibration);
  distances[geometryId] = assignments[0].operations[0].distanceKm;
}
const [near, far] = Object.keys(distances).sort((a, b) => distances[a] - distances[b]);
assert.ok(distances[far] > distances[near]);
const speed = (distances[near] + distances[far]) / 24;
const close = base();
close.configuration.strategy = { mode: 'fixed', geometryId: near };
close.configuration.boats.forEach(boat => { boat.speedKmh = speed; });
const good = await preview('04-T01-proche', close);
assert.equal(good.resources.cycles, 6);
assert.equal(good.resources.plannedEffortKmHours, 288);
for (const row of good.assignments) {
  const [pose, haul, remove] = row.operations;
  same((haul.operationDay - pose.operationDay) * 24, 12);
  same((remove.operationDay - pose.operationDay) * 24, 24);
  assert.ok(pose.navigation.returnKm > 0 && haul.navigation.outboundKm > 0);
}
const distant = structuredClone(close);
distant.configuration.strategy.geometryId = far;
const refused = await preview('04-T02-lointain', distant, 'HAUL_TOO_SOON');
assert.equal(refused.found.geometryId, far);
assert.ok(refused.found.required > refused.found.requested && refused.found.difference > 0);
assert.ok(refused.found.timing.departureDay < refused.found.timing.navigation.availableDay);
const staying = structuredClone(distant);
staying.configuration.boats.forEach(boat => boat.cycles.forEach(cycle => { cycle.stayAtSite = true; }));
const onSite = await preview('04-T03-attente-au-filet', staying);
assert.ok(onSite.assignments.every(({ operations: [pose, haul, remove] }) =>
  pose.navigation.returnKm === 0 && haul.distanceKm === 0 && remove.navigation.returnKm > 0));

for (const [name, hours] of [['ordre', [12, 6]], ['doublon', [12, 12]], ['retrait', [25]], ['pose', [0]]]) {
  const invalid = structuredClone(close);
  invalid.configuration.boats[0].cycles[0].haulHours = hours;
  const refusal = await preview('04-T04-' + name, invalid, 'INVALID_CYCLE');
  assert.equal(refusal.found.operation, 'haul');
}
const invalidStart = base();
invalidStart.configuration.boats[0].cycles[0].departure = { startHour: -1 };
await preview('04-T04-depart-invalide', invalidStart, 'INVALID_DEPARTURE');
const consecutive = base();
consecutive.configuration.boats[0].cycles[0].haulHours = [8, 9];
const tooClose = await preview('04-T04-relèves-rapprochees', consecutive, 'HAULS_TOO_CLOSE');
assert.equal(tooClose.found.operationIndex, 2);
assert.ok(tooClose.report.suggestions.some(row => row.kind === 'haul'));
const immersion = base();
immersion.configuration.boats[0].cycles[0].haulHours = [22];
const removeTooSoon = await preview('04-T04-retrait-rapproche', immersion, 'REMOVE_TOO_SOON');
assert.ok(removeTooSoon.report.suggestions.some(row => row.kind === 'immersion' && row.cycles[0].changes.immersionHours > 24));

const overlap = base();
overlap.configuration.boats.forEach(boat => { boat.cycles[1].departure = { startHour: 10 }; });
const shortInterval = await preview('04-T05-intervalle', overlap, 'CYCLE_OVERLAP');
const old = shortInterval.report.assignments[0].operations;
same(shortInterval.found.required, old.at(-1).finishDay);
assert.ok(shortInterval.report.suggestions.some(row => row.kind === 'rest'));
assert.ok(shortInterval.report.suggestions.some(row => row.kind === 'interval'));

const shorter = base();
shorter.configuration.endDay = 1;
const shortHorizon = await preview('04-T06-horizon', shorter, 'HORIZON_TOO_SHORT');
assert.equal(shortHorizon.found.required, shortHorizon.found.timing.finishDay);
const horizon = shortHorizon.report.suggestions.find(row => row.kind === 'horizon');
assert.ok(horizon && horizon.endDay > shorter.configuration.endDay);
const expanded = { ...shorter, configuration: applyCampaignSuggestion(shorter.configuration, horizon) };
const expandedPlan = await preview('04-T06-horizon-revalide', expanded);
same(horizon.endDay, Math.max(...expandedPlan.assignments.map(row => row.operations.at(-1).finishDay)), 1 / 86400);

const ports = { ...scenario(1, 1), assistance: 'complete' };
const [boat] = ports.configuration.boats;
boat.speedKmh = 20;
Object.assign(boat.cycles[0], { boardingSite: 'X3', waitingSite: 'X1', landingSite: 'X4' });
const portPlan = await preview('04-T07-ports-distincts', ports);
const [pose, haul, remove] = portPlan.assignments[0].operations;
assert.deepEqual([pose.navigation.origin, pose.navigation.boarding, pose.navigation.arrivalSite, remove.navigation.arrivalSite],
  ['X1', 'X3', 'X1', 'X4']);
assert.ok(pose.navigation.repositionKm > 0 && haul.navigation.outboundKm > 0);
assert.notEqual(remove.navigation.returnKm, remove.navigation.outboundKm);
for (const row of [pose, haul, remove]) {
  same((row.operationDay - row.departureDay) * 24 * boat.speedKmh, row.navigation.repositionKm + row.navigation.outboundKm);
  same((row.finishDay - row.operationDay) * 24 * boat.speedKmh, row.navigation.returnKm);
}
const nativePorts = await run('04-T07-natif', ports, portPlan);
const journeys = nativePorts.result.activity.boats[0].trips;
assert.equal(journeys[0].events[0].nodeId, site('X1'));
assert.equal(journeys[0].events.at(-1).nodeId, site('X1'));
assert.equal(journeys.at(-1).events.at(-1).nodeId, site('X4'));
assert.ok(journeys[0].events.some(row => row.nodeId === site('X3')));

const concurrent = await preview('04-T08-coexistence', base());
const starts = concurrent.assignments.filter(row => row.cycleId === 'C1');
assert.equal(new Set(starts.map(row => row.operations[0].departureDay)).size, 1);
assert.equal(new Set(starts.map(row => row.geometryId)).size, 1);
assert.equal(new Set(starts.map(row => row.boatId)).size, 3);

const choice = structuredClone(close);
choice.configuration.strategy = { mode: 'random', seed: 42, candidates: [near, far, 'G3'] };
const choices = await preview('04-T09-candidats', choice);
assert.ok(choices.assignments.every(row => row.geometryId === near && row.candidates.includes(near)));
assert.ok(choices.conflicts.some(row => row.geometryId === far && row.code === 'HAUL_TOO_SOON'));
assert.ok(choices.conflicts.some(row => row.geometryId === 'G3' && row.code === 'NET_LENGTH'));
const isolated = { ...scenario(1, 1), assistance: 'complete' };
isolated.configuration.blockedEdges = navigation.edges.map(edge => edge.id);
await preview('04-T09-destination-inaccessible', isolated, 'DESTINATION_UNREACHABLE');

const weighted = base();
weighted.configuration.strategy = { mode: 'weighted', unit: 'percent', weights: { G1: 50, G2: 50 } };
weighted.configuration.boats.forEach(boat => boat.cycles.forEach(cycle => { cycle.stayAtSite = true; }));
const repartition = await preview('04-T10-six-cycles', weighted);
assert.deepEqual(repartition.quotas, { G1: 3, G2: 3 });
for (const [key, count] of Object.entries(repartition.quotas))
  assert.equal(repartition.assignments.filter(row => row.geometryId === key).length, count);
weighted.configuration.strategy.weights.G2 = 45;
await preview('04-T10-quotas-invalides', weighted, 'SPATIAL_QUOTA');

const legacy = base();
legacy.configuration.boats.forEach((boat, i) => {
  boat.id = `P00${i + 1}`;
  boat.cycles.forEach((cycle, j) => { cycle.id = `C00${j + 1}`; });
});
legacy.configuration.boats[1].cycles[1].haulHours = [1];
const individual = await preview('04-T11-individuel', legacy, 'HAUL_TOO_SOON');
assert.equal(individual.found.boatId, 'P002');
assert.equal(individual.found.cycleId, 'C002');
assert.equal(individual.found.operation, 'haul');
same((individual.found.requested - individual.found.previousOperations[0].operationDay) * 24, 1);

const suggested = individual.report.suggestions.find(row => row.kind === 'haul');
assert.ok(suggested);
const corrected = { ...legacy, configuration: applyCampaignSuggestion(legacy.configuration, suggested) };
const correction = await preview('04-T12-correction', corrected);
const executed = await run('04-T12-execution', corrected, correction);
assert.equal(executed.result.activity.events.length, 18);
const exported = await request(api, 'guiers-campaign/export', corrected.configuration);
assert.equal(exported.status, 200);
const imported = await request(api, 'guiers-campaign/import', JSON.parse(JSON.stringify(exported.json)));
assert.equal(imported.status, 200);
assert.deepEqual(imported.json, exported.json);
const replayInput = { ...corrected, configuration: imported.json.configuration };
const restored = await preview('04-T13-reimport', replayInput);
assert.equal(restored.native.sha256, correction.native.sha256);
const replay = await run('04-T13-rejeu', replayInput, restored);
assert.deepEqual(replay.result.series.mass, executed.result.series.mass);

const limited = { ...scenario(1, 1), assistance: 'complete' };
const cellIds = catalog.geometries[0].portions.map(row => row.cellId).filter(Boolean);
limited.configuration.reserves = { schemaVersion: 1, partsSha256: reference.partsSha256, reserves: [{
  id: 'R04', name: 'Réserve témoin 04', provenance: 'Recette Mbane', status: 'experimental',
  cellIds: [...new Set(cellIds)], startDay: 0, endDay: null, pattern: 'diagonal', policy: 'fishing',
}] };
const reserve = await preview('04-T14-reserve', limited, 'RESERVE');
assert.equal(reserve.found.restriction.reserves[0].id, 'R04');
assert.equal(ports.configuration.strategy.geometryId, 'G1');
assert.ok(nativePorts.result.recovery.transfers.some(row => row.kind === 'remove' && row.boatId === 'P1' && row.quantityKg > 0));
writeFileSync(join(directory, 'routes-natives.json'), JSON.stringify({ cases }));
