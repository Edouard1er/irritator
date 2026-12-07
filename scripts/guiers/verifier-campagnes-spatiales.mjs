import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import catalog from '../../web/packages/contracts/guiers-campaign-geometries.json' with { type: 'json' };
import graph from '../../web/packages/contracts/guiers-navigation.json' with { type: 'json' };
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';
import { localJson } from './verifier-11g.mjs';

const [runner, api, output] = process.argv.slice(2);
assert.ok(runner && api && output, 'Syntaxe : runner URL_API preuve.json');
const runnerSha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
const sites = new Map([...graph.sites, ...catalog.sites].map(site => [site.id, site]));
const groups = Object.groupBy(catalog.geometries, geometry => geometry.zoneId);
const geometries = new Map(catalog.geometries.map(geometry => [geometry.id, geometry]));
const port = { id: 'P-23125668-e928-4cc3-a367-60a4a1202bf8', name: 'Accès témoin X2',
  type: 'both', status: 'confirmed', source: 'field', evidence: 'Donnée de recette isolée',
  village: null, coordinates: sites.get('X2').coordinates, precisionM: null, accessSiteId: 'X2',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const zones = Object.entries(groups).map(([id, geometries]) => {
  const coordinates = geometries.flatMap(geometry => geometry.coordinates);
  const xs = coordinates.map(point => point[0]), ys = coordinates.map(point => point[1]);
  const west = Math.min(...xs) - .0005, east = Math.max(...xs) + .0005;
  const south = Math.min(...ys) - .0005, north = Math.max(...ys) + .0005;
  return { id, name: `Zone de recette ${id}`, polygon: [[west, south], [east, south], [east, north], [west, north], [west, south]] };
});

function input(count = 10, weights = { nord: 4, centre: 3, sud: 3 }, cycles = 2) {
  const value = scenario(count, cycles, { endDay: 7 });
  Object.assign(value.configuration, {
    id: `spatial-${count}`, name: `Flotte spatiale · ${count} pirogues`, provenance: 'Recette isolée Mbane',
    zones, ports: [port], strategy: { mode: 'spatial', distribution: 'weighted', unit: 'count', seed: 2026, weights },
  });
  for (const [index, boat] of value.configuration.boats.entries()) {
    boat.id = `P${String(index + 1).padStart(3, '0')}`;
    boat.startSite = ['X1', port.id, 'X3'][index % 3];
    boat.returnSite = boat.startSite;
    boat.speedKmh = 14 + index % 4;
    boat.cycles[0].departure.startHour = 6 + (index % 7) / 4;
    for (const [offset, cycle] of boat.cycles.entries()) {
      cycle.haulHours = [];
      if (offset > 0) cycle.departure = { startHour: 60 + (index % 7) / 4 };
    }
  }
  return value;
}

const evidence = {};
function save() {
  writeFileSync(output, JSON.stringify({ runnerSha256, ...evidence }, null, 2) + '\n');
}
async function prepare(config, expected = 200) {
  const response = await request(api, 'guiers-campaign/preview', config);
  assert.equal(response.status, expected, JSON.stringify(response.json.error));
  return response.json;
}
async function execute(label, value) {
  const preview = await prepare(value);
  const response = await request(api, 'guiers-campaign/run', { token: preview.token });
  assert.equal(response.status, 200, JSON.stringify(response.json.error));
  assert.equal(response.json.runnerSha256, runnerSha256);
  const science = checkCampaign(preview, response.json);
  const { result } = response.json;
  const activity = response.json.mode === 'fishing' ? result : result.activity;
  const distinct = new Set(activity.boats.filter(boat => boat.trips.length).map(boat => JSON.stringify(
    boat.trips.map(trip => [trip.origin, trip.destination, trip.returnSite, trip.segments.map(segment => segment.edgeId)])))).size;
  const individual = Object.fromEntries(activity.boats.map(boat => [boat.id, {
    kilometres: boat.distanceKm, navigationHours: boat.navigationHours,
    capturesKg: result.recovery?.transfers.filter(row => row.boatId === boat.id).reduce((total, row) => total + row.quantityKg, 0),
  }]));
  const byZone = Object.groupBy(preview.assignments, row => row.zoneId);
  const zones = Object.fromEntries(Object.entries(byZone).map(([id, rows]) => {
    const netIds = new Set(rows.map(row => row.nativeNetId));
    const effortKmHours = activity.nets.filter(net => netIds.has(net.id)).reduce((total, net) => total + net.cumulativeKmHours, 0);
    return [id, { boats: new Set(rows.map(row => row.boatId)).size, effortKmHours,
      capturesKg: result.recovery?.transfers.filter(row => netIds.has(row.netId)).reduce((total, row) => total + row.quantityKg, 0) }];
  }));
  const populations = result.series && result.cells && result.cells.map((cell, index) => {
    const stride = result.cells.length * 6;
    const final = result.series.cells.length - stride + index * 6;
    return { id: cell.id, initialKg: result.series.cells[index * 6], finalKg: result.series.cells[final],
      finalDensityKgKm2: result.series.cells[final + 1] };
  });
  evidence[label] = { input: value, nativeSha256: preview.native.sha256, quotas: preview.quotas, distinct, zones, science, individual,
    populations,
    effectiveKmHours: activity.pressure?.total.effectiveKmHours ?? science.effort, resources: preview.resources,
    sizes: { request: response.inputBytes, response: response.outputBytes } };
  save();
  console.log(`${label} · ${preview.resources.activeBoats} actives · ${distinct} itinéraires distincts · ${science.effort} km·h`);
  return { preview, result, activity };
}

async function get(path) {
  const response = await fetch(`${api}/api/v2/${path}`, { signal: AbortSignal.timeout(30000) });
  assert.ok(response.ok, `${path} · HTTP ${response.status}`);
  return response.json();
}

await execute('F01', input(1, { centre: 1 }, 1));
const two = await execute('F02', input(2, { centre: 1, nord: 1 }, 1));
assert.notEqual(two.activity.boats[0].initialSite, two.activity.boats[1].initialSite);
const concentrated = await execute('A', input(10, { nord: 10 }));
await execute('F06', input(10, { sud: 10 }));
const distributed = input();
const b = await execute('B', distributed);
assert.equal(evidence.B.distinct, 10);
assert.deepEqual(evidence.B.quotas, { centre: 3, nord: 4, sud: 3 });
assert.deepEqual(Object.fromEntries(Object.entries(evidence.B.zones).map(([key, row]) => [key, row.boats])), evidence.B.quotas);
assert.ok(b.preview.assignments.every(row => row.operations[0].route.length));
assert.ok(Math.abs(evidence.A.science.effort - evidence.B.science.effort) < 1e-8);
const reduced = input(10, { centre: 2, nord: 2, sud: 1 });
reduced.configuration.boats.slice(5).forEach(boat => { boat.active = false; });
await execute('C', reduced);
assert.ok(Math.abs(evidence.C.science.effort - evidence.B.science.effort / 2) < 1e-8);

const northCells = [...new Set(concentrated.preview.assignments.flatMap(row => geometries.get(row.geometryId).portions.map(part => part.cellId)))];
const closure = { schemaVersion: 2, partsSha256: graph.ecologicalGeometrySha256, reserves: [{
  id: 'fermeture-nord', name: 'Fermeture stricte de recette', startDay: 0, endDay: 7, cellIds: northCells,
  policy: 'fishing', pattern: 'diagonal', provenance: 'Recette', status: 'experimental', application: { mode: 'strict' },
}] };
const blocked = structuredClone(distributed);
blocked.configuration.reserves = closure;
const first = b.preview.assignments.find(row => northCells.includes(geometries.get(row.geometryId).portions.at(-1).cellId));
const affected = blocked.configuration.boats.find(boat => boat.id === first.boatId);
affected.cycles[0].geometryId = first.geometryId;
const rejected = await prepare(blocked, 422);
assert.ok(rejected.error);
const displaced = input(10, { centre: 3, sud: 7 });
displaced.configuration.reserves = closure;
await execute('D-deplacement', displaced);
const suspended = input(10, { centre: 3, sud: 3 });
suspended.configuration.reserves = closure;
const northernBoats = new Set(b.preview.assignments.filter(row => row.zoneId === 'nord').map(row => row.boatId));
suspended.configuration.boats.filter(boat => northernBoats.has(boat.id)).forEach(boat => { boat.active = false; });
await execute('D-suspension', suspended);

const edited = structuredClone(distributed);
const p003 = edited.configuration.boats.find(boat => boat.id === 'P003');
const originalRows = b.preview.assignments.filter(row => row.boatId === p003.id);
p003.startSite = port.id;
p003.returnSite = 'X3';
p003.locked = true;
p003.zoneId = originalRows[0].zoneId;
p003.cycles[0].waitingSite = 'X1';
p003.cycles[1].boardingSite = 'X2';
const [choice, original] = [groups[p003.zoneId], originalRows[0].geometryId];
p003.cycles[0].geometryId = choice.find(geometry => geometry.id !== original && Math.abs(geometry.lengthKm - 2) < 1e-9).id;
const e = await execute('E-G', edited);
const before = b.preview.program.boats.filter(boat => boat.id !== 'P003');
assert.deepEqual(e.preview.program.boats.filter(boat => boat.id !== 'P003'), before);
const boat = e.preview.program.boats.find(row => row.id === 'P003');
assert.equal(boat.initialSite, 'X2');
assert.equal(boat.trips[0].returnSite, 'X1');
assert.equal(boat.trips[1].origin, 'X1');
assert.equal(boat.trips[1].returnSite, 'X3');
assert.equal(boat.trips[2].origin, 'X3');
assert.equal(boat.trips[2].boardingSite, 'X2');
const regrouped = structuredClone(edited);
for (const boat of regrouped.configuration.boats) if (!boat.locked) boat.generation = 1;
const regen = await prepare(regrouped);
assert.deepEqual(regen.program.boats.find(row => row.id === 'P003'), boat);
assert.ok(regen.assignments.some((row, i) => row.boatId !== 'P003' && row.geometryId !== e.preview.assignments[i].geometryId));
const identical = await prepare(distributed);
assert.equal(identical.native.sha256, b.preview.native.sha256);
const random = structuredClone(distributed);
Object.assign(random.configuration.strategy, { distribution: 'random', weights: {} });
const random1 = await execute('F03', random);
random.configuration.strategy.seed++;
assert.notEqual((await prepare(random)).native.sha256, random1.preview.native.sha256);

const archived = await request(api, 'guiers-experiments/runs', { ...edited, title: 'Mbane · flotte spatiale, dix pirogues' });
assert.equal(archived.status, 202, JSON.stringify(archived.json.error));
const archiveId = archived.json.manifest.id;
const began = performance.now();
let entry;
do {
  await pause(300);
  entry = (await get(`guiers-experiments/runs/${archiveId}`)).manifest;
} while (['prepared', 'running'].includes(entry.status) && performance.now() - began < 180000);
assert.equal(entry.status, 'completed', JSON.stringify(entry.diagnostic));
const map = await get(`guiers-experiments/runs/${archiveId}/map`);
assert.equal(map.ports[0].name, port.name);
assert.equal(map.fleet.boats.length, 10);
assert.equal((await get(`guiers-experiments/runs/${archiveId}/verify`)).status, 'verified');
evidence.archive = { id: archiveId, saveMs: performance.now() - began,
  objectBytes: Object.values(entry.objects).reduce((total, object) => total + object.bytes, 0) };
save();

const interactive = structuredClone(distributed);
interactive.configuration.boats.forEach(boat => {
  boat.cycles[0].zoneId = 'sud';
  boat.cycles[1].zoneId = 'nord';
});
const i = await execute('F-temoin', interactive);
let view = await localJson(api, '', { token: i.preview.token });
const command = async (type, parameters = {}) => {
  view = await localJson(api, `/${view.archive.id}/commands`, { type, expectedSequence: view.last.sequence, ...parameters });
  return view.last;
};
const uninterrupted = await command('advanceUntil', { day: 7 });
const batchMass = i.result.series.mass.slice(-3);
assert.ok(batchMass.every((kg, index) => Math.abs(kg - uninterrupted.frame.mass[index]) < 1e-8));
assert.ok(Math.abs(uninterrupted.frame.nominalKmHours - evidence['F-temoin'].science.effort) < 1e-8);
evidence.F37 = { nativeSha256: i.preview.native.sha256, batchMass, interactiveMass: uninterrupted.frame.mass };
await command('finish');
view = await localJson(api, '', { token: i.preview.token });
async function checkpoint(label, day) {
  await command('advanceUntil', { day });
  const { frame, sequence } = await command('pause');
  const began = performance.now();
  const snapshot = await localJson(api, `/${view.archive.id}/snapshots`, { expectedSequence: sequence });
  const saveMs = performance.now() - began;
  const restoring = performance.now();
  const restored = await localJson(api, `/snapshots/${snapshot.id}/restore`, { mode: 'branch' });
  assert.deepEqual(restored.last.frame, frame);
  const restoreMs = performance.now() - restoring;
  await command('finish');
  view = restored;
  evidence[label] = { id: snapshot.id, session: view.archive.id, day, saveMs, restoreMs, immersed: frame.immersedNets.length };
  save();
}
const firstTrip = i.preview.native.payload.trips[0];
await checkpoint('F32', firstTrip.startDay + firstTrip.stages[0].lengthM / firstTrip.speedKmh / 48000);
await checkpoint('F33', .75);
assert.equal(evidence.F33.immersed, 10);
const cells = i.preview.native.payload.ecology.shares.filter(row => row.net === 0).map(row => row.cell);
const closureRejected = await command('validateIntervention', { actions: [{ kind: 'strict', cells }] });
assert.equal(closureRejected.status, 'rejected');
const past = await command('advanceUntil', { day: 2 });
const actions = [0, 2].map(net => ({
  kind: 'redistributeCycle', net: net + 1, destinationNet: net,
  fromDay: past.futureCycles.find(row => row[0] === net + 1)[1],
}));
assert.equal((await command('validateIntervention', { actions })).status, 'accepted');
const after = await command('applyIntervention', { actions, provenance: 'Qualification isolée de la flotte',
  annotation: { kind: 'reported', subject: 'proposal', private: false, text: 'Deux cycles futurs sont réaffectés vers le sud.' } });
assert.equal(after.status, 'accepted', after.diagnostic);
assert.equal(after.frame.physicalTrace, past.frame.physicalTrace);
assert.deepEqual(after.frame.mass, past.frame.mass);
assert.deepEqual(after.frame.recovery, past.frame.recovery);
assert.equal(after.futureCycles.filter(row => row[4]).length, 2);
await checkpoint('F34', 2);
const final = await command('advanceUntil', { day: 7 });
assert.ok(Math.abs(final.frame.recovery[2]) < 1e-8);
evidence.F = { id: view.archive.id, actions, pastMassKg: past.frame.mass, finalMassKg: final.frame.mass,
  recovery: final.frame.recovery, effortKmHours: final.frame.nominalKmHours };
await command('finish');
save();

for (const count of [100, 200]) {
  const scale = input(count, { centre: Math.ceil(count / 3), nord: Math.floor(count / 3),
    sud: count - Math.ceil(count / 3) - Math.floor(count / 3) }, 1);
  scale.target = { mode: 'fishing' };
  try { await execute(`echelle-${count}`, scale); }
  catch (error) { evidence[`echelle-${count}`] = { input: scale, error: String(error) }; save(); }
}
console.log(`Archive de démonstration : ${archiveId}`);
