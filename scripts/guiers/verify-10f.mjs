import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const [api = 'http://127.0.0.1:3001', binary = 'build-graphe-10e-1/runner-final/irritator-runner.exe', ...ids] = process.argv.slice(2);
const evidence = resolve(process.env.GUIERS_10F_EVIDENCE ?? 'build-graphe-10f');
const build = pathToFileURL(resolve(process.env.GUIERS_10F_API_BUILD ?? 'web/build-graphe-10f-api') + '/');
const { planWorkshop } = await import(new URL('apps/api/src/services/guiers-workshop.js', build));
const { workshopVariants, workshopNativeBudgetMs } = await import(new URL('packages/contracts/guiers-workshop.js', build));
const read = async file => JSON.parse(await readFile(file, 'utf8'));
const save = (name, value) => writeFile(resolve(evidence, name + '.json'), JSON.stringify(value) + '\n');
await mkdir(evidence, { recursive: true });

const status = await fetch(api + '/api/v2/guiers-atelier/status');
assert.equal(status.status, 200);
const sha256 = createHash('sha256').update(await readFile(binary)).digest('hex');
assert.equal((await status.json()).runner.sha256, sha256);

function direct(request) {
  const cli = spawnSync(resolve(binary), ['--guiers-coupled'], {
    input: JSON.stringify(request), encoding: 'utf8', timeout: 35_000, maxBuffer: 32 * 1024 ** 2, windowsHide: true,
  });
  if (cli.error) throw cli.error;
  assert.equal(cli.status, 0, cli.stderr || cli.stdout.slice(0, 600));
  return JSON.parse(cli.stdout);
}

const probes = [
  { schemaVersion: 1, variant: 'collectif-P3' },
  { schemaVersion: 1, variant: 'collectif', accounts: [] },
  { schemaVersion: 1, variant: 'selection', alpha: .5 },
  { schemaVersion: 1, variant: 'zone-P2', program: { routes: ['invalid'] } },
  { schemaVersion: 1, variant: 'zone-P2', growthPerDay: 1 },
];
const rejected = await Promise.all(probes.map(async payload => {
  const response = await fetch(api + '/api/v2/guiers-atelier/run', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(response.status, 400);
  const { error } = await response.json();
  assert.equal(error.code, 'INVALID_MODEL');
  return { payload, error };
}));
await save('configurations-refusees', rejected);

const matrix = [];
for (const { id, reference } of workshopVariants) {
  const request = { schemaVersion: 1, variant: id };
  const expected = planWorkshop(request);
  const file = 'build-graphe-' + reference;
  let historical;
  if (reference) {
    historical = id === 'programme' ? (await read(file + '-bilan.json')).witnessRequest : await read(file + '-requete.json');
    assert.ok(isDeepStrictEqual(expected.nativeRequest, historical), id + ' · requête historique différente');
  }
  matrix.push({ id, reference, historicalInputs: historical ? 'identical' : 'exploratory' });
}
await save('identite-entrees', matrix);
if (ids.includes('--inputs-only')) process.exit(0);

const summaryFile = resolve(evidence, 'concordance-web-native.json');
const summary = ids.length ? await read(summaryFile).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
}) : [];
function record(entry) {
  const previous = summary.findIndex(row => row.id === entry.id);
  if (previous === -1) summary.push(entry);
  else summary[previous] = entry;
  return save('concordance-web-native', summary);
}
for (const { id, reference } of workshopVariants.filter(v => !ids.length || ids.includes(v.id))) {
  const request = { schemaVersion: 1, variant: id };
  const expected = planWorkshop(request);
  const started = performance.now();
  const response = await fetch(api + '/api/v2/guiers-atelier/run', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
    signal: AbortSignal.timeout(55_000),
  });
  const result = await response.json();
  const httpMs = performance.now() - started;
  await save(id + '-web', result);
  if (response.status === 504 && id === 'collectif') {
    await record({ id, reference, sha256, status: response.status, httpMs, error: result.error });
    console.log(id, '· budget atteint');
    continue;
  }
  assert.equal(response.status, 200, JSON.stringify(result.error));
  assert.equal(result.runner.sha256, sha256);
  assert.deepEqual(result.inputs.plan, expected.nativeRequest);
  const native = direct(expected.nativeRequest);
  await save(id + '-direct', native);
  assert.ok(result.timing.nativeMs <= workshopNativeBudgetMs);
  for (const column of ['dates', 'cells', 'shares', 'flux', 'mass'])
    assert.deepEqual(result.physical.series[column], native.coupled[column], id + ' / ' + column);
  assert.deepEqual(result.trace.emissions, native.emissions);
  assert.deepEqual(result.trace.netEmissions, native.netEmissions);
  assert.deepEqual(result.economy, native.nativeEconomy);
  assert.deepEqual(result.departure, native.nativeDeparture);
  assert.deepEqual(result.choice?.decisions, native.nativeSpatialChoice?.decisions);
  assert.deepEqual(result.choice?.knowledge, native.nativeSpatialChoice?.knowledge);
  const fields = ['boatStock', 'netStock', 'mass'];
  for (const field of fields) assert.deepEqual(result.physical.recovery.series[field], native.coupled.recovery[field]);
  assert.deepEqual(result.physical.recovery.transfers.map(row => [row.day, result.physical.activity.nets.findIndex(net => net.id === row.netId), row.quantityKg]),
    native.coupled.recovery.transfers);

  if (reference && id !== 'programme') {
    const past = await read('build-graphe-' + reference + '-natif.json');
    const historical = past.data ?? past;
    assert.deepEqual(native.nativeSpatialChoice.decisions, historical.nativeSpatialChoice.decisions);
    assert.deepEqual(native.nativeEconomy, historical.nativeEconomy);
    for (const field of ['dates', 'cells', 'shares', 'flux', 'mass']) assert.deepEqual(native.coupled[field], historical.coupled[field]);
  }
  if (id === 'selection') {
    assert.deepEqual(result.choice.decisions.map(row => row.selected), ['B', 'B', 'A']);
    assert.deepEqual(result.choice.decisions.map(row => row.modelSelection.activeModel), ['M0', 'M0', 'M2']);
  }
  await record({ id, reference, sha256, status: response.status, engineMs: result.timing.nativeMs, directMs: native.nativeMs,
    serviceMs: result.timing.serviceMs, httpMs });
  console.log(id, '· concordance ·', result.timing.nativeMs.toFixed(0), 'ms moteur');
}
