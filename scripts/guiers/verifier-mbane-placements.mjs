import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [compiled, evidence, output, ...selected] = process.argv.slice(2);
assert.ok(output, 'Usage : verifier-mbane-placements.mjs API_COMPILEE ENTREES_HISTORIQUES SORTIE [cas]');
const api = process.env.GUIERS_PLACEMENT_API;
const verify = process.env.GUIERS_PLACEMENT_VERIFY === '1' || Boolean(api);
const budget = { PROCESS_MEMORY_BYTES: 1610612736, NATIVE_BYTES: 33554432, OBSERVATION_VALUES: 8000000,
  NAVIGATION_MODELS: 900000, NAVIGATION_STAGES: 850000, BOATS: 1100, NETS: 4000, OPERATIONS: 12000,
  CONTRIBUTIONS: 120000, PREPARED_BOATS: 1500, PREPARED_CYCLES: 12000, PREPARED_EQUIPMENT: 4000,
  END_DAY: 365, ECOLOGY_END_DAY: 365, ADAPTIVE_PLACEMENTS: 60000 };
for (const [name, value] of Object.entries(budget)) process.env[`GUIERS_${name}`] ??= String(value);
const root = resolve(import.meta.dirname, '../..');
process.env.GUIERS_HISTORICAL_MAP ??= resolve(root, 'web/apps/frontend/public/geography/guiers-native-parts.geojson');
const { prepareCampaign } = await import(pathToFileURL(resolve(compiled, 'apps/api/src/services/guiers-campaign.js')));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const examples = name => read(resolve(evidence, `${name}-entree.json`));
const { geometries } = read(resolve(root, 'web/packages/contracts/guiers-campaign-geometries.json'));
const ports = ['PORT06', 'PORT08', 'PORT09', 'PORT10'];
const zones = ['centre', 'nord', 'sud'].map(id => ({ id, name: id, placementIds: geometries
  .filter(row => row.zoneId === id && Math.abs(row.lengthKm - 2) < 1e-6).map(row => row.id) }));
const temporary = examples('REC07').configuration.reserves;
const expected = { '10x30': [10, 150], '20x100': [20, 1000], '40x120': [40, 960] };
const historicalCases = [...Array.from({ length: 14 }, (_, index) => `REC${String(index + 1).padStart(2, '0')}`), 'P11'];
const cases = historicalCases.map(name => [name, examples(name)]);
for (const [historical, name] of [['REC03', '10x30'], ['REC13', '20x100'], ['P11', '40x120']]) {
  const input = examples(historical);
  const { configuration } = input;
  configuration.name = `Qualification des placements ${name}`;
  input.target = { mode: 'fishing' };
  configuration.zones = zones;
  configuration.zoneAssignment = { mode: 'random', candidates: zones.map(row => row.id), seed: 591 };
  configuration.portAssignments = { boarding: { mode: 'random', candidates: ports, seed: 83 },
    landing: { mode: 'random', candidates: ports, seed: 101 } };
  configuration.reserves = { ...temporary, reserves: [temporary.reserves[0],
    { ...temporary.reserves[0], id: 'RP', name: 'Réserve permanente', startDay: 0, endDay: null,
      geometry: { type: 'Polygon', coordinates: [[[-15.869, 15.898], [-15.859, 15.898],
        [-15.859, 15.906], [-15.869, 15.906], [-15.869, 15.898]]] } }] };
  for (const boat of configuration.boats) {
    delete boat.zoneId;
    delete boat.cycles[0].geometryId;
  }
  cases.push([name, input]);
}

async function post(operation, body) {
  const response = await fetch(`${api}/api/v2/guiers-campaign/${operation}`, { method: 'POST',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const reply = await response.json();
  assert.equal(response.status, 200, JSON.stringify(reply.error));
  return reply;
}

mkdirSync(output, { recursive: true });
for (const [name, input] of cases) {
  if (selected.length && !selected.includes(name)) continue;
  writeFileSync(resolve(output, `${name}-entree.json`), JSON.stringify(input));
  global.gc?.();
  const start = performance.now();
  const rss = process.memoryUsage.rss();
  let row;
  try {
    const { preview } = prepareCampaign(input);
    const { native, document } = preview;
    const { boats, assignments, placements, combinations, searchLimited } = document.resolution.plan;
    const op = assignments.map(assignment => [assignment.boatId, assignment.sessionId, assignment.operations[0].departureDay]);
    row = { status: 'validé', placements, combinations, searchLimited, nativeSha256: native.sha256,
      assignmentsSha256: createHash('sha256').update(JSON.stringify(assignments)).digest('hex'),
      operational: new Set(op.map(([id]) => id)).size, planned: new Set(op.map(([id, session]) => `${id}/${session}`)).size,
      unsearched: boats.flatMap(boat => boat.sessions).filter(session => session.searchLimited).length,
      searchedFleet: boats.filter(boat => boat.examined > 0).length, beforeClosure: op.filter(([, , day]) => day < 3).length,
      afterReopening: op.filter(([, , day]) => day >= 7).length,
      boardingPorts: new Set(assignments.map(row => row.operations[0].navigation.boarding)).size,
      landingPorts: new Set(assignments.map(row => row.operations.at(-1).navigation.arrivalSite)).size,
      conflicts: boats.flatMap(boat => boat.diagnostics).filter(item => item.searchBudget).slice(0, 3) };
  } catch (error) {
    const partial = error.validation?.assignments ?? [];
    const placements = /(?:^|\D)(\d+) placements examinés sur /.exec(error.message)?.[1];
    row = { status: error.code, message: error.message, ...(placements && { placements: Number(placements) }),
      partialBoats: new Set(partial.map(item => item.boatId)).size,
      partialSessions: new Set(partial.map(item => `${item.boatId}/${item.sessionId}`)).size };
  }
  const result = { name, ...row, ms: +(performance.now() - start).toFixed(1), rssBefore: rss,
    rssAfter: process.memoryUsage.rss(), processMaxRssKiB: process.resourceUsage().maxRSS };
  writeFileSync(resolve(output, `${name}.json`), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (verify) assert.equal(row.status, 'validé', name);
  if (verify && name === 'REC07') {
    assert.equal(row.beforeClosure, 2);
    assert.equal(row.afterReopening, 2);
    assert.equal(row.planned, 4);
  }
  if (verify && expected[name]) {
    assert.deepEqual([row.operational, row.planned], expected[name], name);
    assert.equal(row.searchLimited, false, name);
    assert.ok(row.boardingPorts > 1 && row.landingPorts > 1, name);
    assert.ok(row.beforeClosure && row.afterReopening, name);
  }
  if (api && expected[name]) {
    const preview = await post('preview', input);
    assert.equal(preview.native.sha256, row.nativeSha256);
    const began = performance.now();
    const run = await post('run', { token: preview.token });
    assert.equal(run.nativeSha256, preview.native.sha256);
    assert.equal(run.campaignSha256, preview.document.sha256);
    assert.equal(run.result.source, 'irritator-native');
    assert.equal(run.result.nets.length, row.planned);
    assert.equal(run.result.boats.filter(boat => boat.trips.length).length, row.operational);
    assert.ok(run.result.nets.every(net => net.immersions.every(period => period.toDay !== null)));
    const effort = run.result.nets.reduce((sum, net) => sum + net.cumulativeKmHours, 0);
    assert.ok(Math.abs(effort - preview.resources.plannedEffortKmHours) < 1e-7);
    const native = { name, id: run.result.runId, nativeSha256: run.nativeSha256, runnerSha256: run.runnerSha256,
      effortKmHours: effort, nativeMs: run.result.diagnostics.nativeMs, requestMs: performance.now() - began };
    writeFileSync(resolve(output, `${name}-natif.json`), JSON.stringify(native, null, 2) + '\n');
    console.log(JSON.stringify(native));
  }
}
