import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { makeCampaign, requestFor, selectZones } from './8c-r/programs.mjs';
import target from '../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };

const [binary, appFile, output, historicalOutput] = process.argv.slice(2).map(file => resolve(file));
assert.ok(output, 'Usage: node verify_guiers_8c_2.mjs RUNNER API_APP OUTPUT [ARCHIVE_8C_R]');
process.env.IRRITATOR_RUNNER = binary;
const url = pathToFileURL(appFile);
const compiled = new URL('../../../', url);
const { buildApp } = await import(url);
const { planCoupled } = await import(new URL('apps/api/src/services/guiers-coupled.js', compiled));
const { fishingCatalog } = await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { navigationGraph } = await import(new URL('apps/api/src/services/guiers-mobility.js', compiled));
const { makeFishingPreset } = await import(new URL('packages/contracts/guiers-fishing.js', compiled));
const base = { schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: 0.25 };
const program = makeFishingPreset(fishingCatalog, 'reference');
const { ecology } = planCoupled({ ...base, program }).nativeRequest;
assert.deepEqual([ecology.cells.length, ecology.edges.length, navigationGraph.nodes.length, navigationGraph.edges.length],
  [449, 679, 1468, 1480]);
const zones = selectZones(ecology.cells, ecology.edges, fishingCatalog, navigationGraph);
const app = buildApp();
const qualification = { engineSha256: createHash('sha256').update(await readFile(binary)).digest('hex'), horizons: {} };

async function memoryRequests() {
  const witnesses = {
    reference: { ...base, preset: 'reference' },
    S2: { ...base, preset: 'S2' },
    repeated: { ...base, preset: 'reference', repeatCycles: 3 },
    'ER3-90j': requestFor(makeCampaign(90, makeFishingPreset, fishingCatalog).find(trial => trial.id === 'ER3'), zones, 1),
  };
  for (const [configuration, enabled] of [['historique', false], ['transfert', true]]) {
    const dir = resolve(output, 'memoire', configuration);
    await mkdir(dir, { recursive: true });
    for (const [id, request] of Object.entries(witnesses)) {
      const input = planCoupled(enabled ? { ...request, nativeRecovery: true } : request).nativeRequest;
      await writeFile(resolve(dir, id + '-native-request.json'), JSON.stringify(input) + '\n');
    }
  }
}

async function post(request) {
  const started = performance.now();
  const response = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run', payload: request });
  return { status: response.statusCode, result: response.json(), bytes: Buffer.byteLength(response.payload),
    httpMs: performance.now() - started };
}

async function run(dir, name, request, expectedRejection) {
  const enabled = { ...request, nativeRecovery: true };
  const native = await post(enabled);
  await writeFile(resolve(dir, name + '.json'), JSON.stringify({ request: enabled, ...native }) + '\n');
  if (expectedRejection) {
    assert.equal(native.status, 422, name);
    assert.equal(native.result.error.code, expectedRejection, name);
    assert.ok(!native.result.recovery && !native.result.runId);
    return { rejection: native.result.error };
  }
  assert.equal(native.status, 200, `${name}: ${JSON.stringify(native.result.error)}`);
  const history = await post(request);
  assert.equal(history.status, 200, name);
  assert.ok(!Object.hasOwn(history.result, 'recovery'));
  const { result } = native;
  assert.equal(result.provenance.recovery, 'native-hsm-dated-qss3-transfer');
  for (const key of ['cells', 'edges', 'shares', 'series', 'parameters'])
    assert.deepEqual(result[key], history.result[key], `${name}/${key}`);
  for (const key of ['boats', 'nets', 'events', 'effort', 'reserves'])
    assert.deepEqual(result.activity[key], history.result.activity[key], `${name}/${key}`);
  assert.equal(new Set(result.recovery.transfers.map(row => row.id)).size, result.recovery.transfers.length);
  const { mass } = result.recovery.series;
  const { physicalSteps, messages, nativeMs, collectionMs } = result.diagnostics;
  const stats = { dates: result.series.dates.length, transfers: result.recovery.transfers.length,
    freeKg: result.series.mass.at(-3), capturedKg: result.series.mass.at(-2),
    retainedKg: mass.at(-3), recoveredKg: mass.at(-2), maximumLocalResidualKg: result.diagnostics.maximumLocalResidualKg,
    maximumResidualKg: Math.max(...mass.filter((_, i) => i % 3 === 2).map(Math.abs),
      ...result.recovery.operationBalances.map(row => Math.abs(row.before.residualKg))),
    ...result.recovery.diagnostics, extraSteps: physicalSteps - history.result.diagnostics.physicalSteps,
    extraMessages: messages - history.result.diagnostics.messages,
    nativeMs, historicalNativeMs: history.result.diagnostics.nativeMs, collectionMs,
    historicalCollectionMs: history.result.diagnostics.collectionMs,
    bytes: native.bytes, extraBytes: native.bytes - history.bytes, httpMs: native.httpMs };
  console.log(name, JSON.stringify(stats));
  return { stats, result };
}

try {
  await mkdir(output, { recursive: true });
  const one = await run(output, 'reference', { ...base, preset: 'reference' });
  assert.deepEqual(one.result.recovery.transfers.map(row => row.kind), ['haul', 'remove']);
  qualification.reference = one.stats;
  const disabled = await post({ ...base, preset: 'reference', nativeRecovery: false });
  assert.equal(disabled.status, 200);
  assert.ok(!Object.hasOwn(disabled.result, 'recovery') && !Object.hasOwn(disabled.result.configuration, 'nativeRecovery'));
  assert.equal(disabled.result.provenance.recovery, 'attribution-at-operation-from-native-cumulative');
  assert.deepEqual(disabled.result.series, one.result.series);
  const malformed = await post({ ...base, preset: 'reference', nativeRecovery: 'true' });
  assert.equal(malformed.status, 400);
  qualification.threeCycles = (await run(output, 'reference-trois-cycles',
    { ...base, preset: 'reference', repeatCycles: 3 })).stats;
  assert.equal(qualification.threeCycles.transfers, 6);
  const twice = makeFishingPreset(fishingCatalog, 'reference', { startHour: 6, immersionHours: 4, haulHour: 0 });
  const original = twice.boats[0].trips.slice();
  twice.boats[0].trips.push(...original.map(trip => ({ ...trip, id: trip.id + '-reouverture',
    timing: 'startDay' in trip.timing ? { startDay: trip.timing.startDay + 2 } : trip.timing })));
  const temporaryBase = await run(output, 'reserve-reference', { ...base, program: twice });
  const [, removal, redeploy] = temporaryBase.result.activity.events;
  const cellId = fishingCatalog.geometries.find(row => row.id === 'G1').portions[0].cellId;
  const restriction = { id: 'C2-J', name: 'Réserve temporaire témoin', startDay: removal.day, endDay: redeploy.day,
    cellIds: [cellId], policy: 'fishing', pattern: 'diagonal', provenance: 'HydroLAKES H', status: 'experimental' };
  const reserves = { schemaVersion: 1, partsSha256: target.partsSha256, reserves: [restriction] };
  const reserved = { ...base, program: { ...twice, reserves } };
  const temporary = await run(output, 'C2-J-retrait-et-reouverture', reserved);
  assert.deepEqual(temporary.result.recovery.transfers, temporaryBase.result.recovery.transfers);
  const days = temporary.result.series.dates;
  const stocks = temporary.result.recovery.series.boatStock;
  assert.equal(stocks[days.indexOf(removal.day)], stocks[days.indexOf(redeploy.day)]);
  qualification.temporary = temporary.stats;
  qualification.strictRejection = await run(output, 'C2-K-refus-politique-B', { ...reserved,
    program: { ...twice, reserves: { ...reserves, reserves: [{ ...restriction, policy: 'fishing-and-navigation' }] } } },
  'ACTIVE_RESERVE');
  qualification.haulRejection = await run(output, 'C2-K-releve-interdite', { ...base, program: { ...program,
    reserves: { ...reserves, reserves: [{ ...restriction, startDay: one.result.recovery.transfers[0].day,
      endDay: null }] } } }, 'ACTIVE_RESERVE');
  await memoryRequests();
  for (const horizon of [7, 30, 60, 90]) {
    const dir = resolve(output, String(horizon));
    await mkdir(dir, { recursive: true });
    const cases = makeCampaign(horizon, makeFishingPreset, fishingCatalog);
    const results = {};
    for (const trial of cases) {
      const request = requestFor(trial, zones, horizon === 7 ? 0.25 : 1);
      const { stats, rejection, result } = await run(dir, trial.id, request, trial.reject);
      if (historicalOutput && result) {
        const witness = JSON.parse(await readFile(resolve(historicalOutput, String(horizon), trial.id + '.json'), 'utf8'));
        assert.deepEqual(result.series, witness.result.series, `${horizon} j / ${trial.id} / archive 8C-R`);
        assert.deepEqual(result.activity.events, witness.result.activity.events);
        assert.deepEqual(result.activity.effort, witness.result.activity.effort);
        stats.archived8CRIdentical = true;
      }
      results[trial.id] = stats ?? { rejection };
    }
    qualification.horizons[horizon] = results;
    await writeFile(resolve(output, 'qualification.json'), JSON.stringify(qualification, null, 2) + '\n');
  }
} finally {
  await app.close();
}
