import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const compiled = resolve(root, 'web/build-guiers-7d-2-ui-api');
const sources = resolve(root, 'build-graphe-7d-2-f');
const evidence = resolve(root, 'build-graphe-7d-2-ui');
const publicDir = resolve(root, 'web/apps/frontend/public/build-guiers-7d-2-ui');
const catalogPath = resolve(root, 'web/packages/contracts/guiers-archive-catalog.json');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const catalog = await read(catalogPath);
const load = path => import(pathToFileURL(resolve(compiled, path)));
const { archiveUnits, archiveProfile, archiveQuantum, validateArchive } = await load('packages/contracts/guiers-archive.js');
const { planFishing, readFishingResult } = await load('apps/api/src/services/guiers-fishing.js');
const readSource = path => read(resolve(sources, path));
const reference = await read(resolve(root, 'web/apps/frontend/public/geography/guiers-native-pure.json'));
const target = await read(resolve(root, 'web/packages/contracts/guiers-native-reference.json'));
const qualification = await readSource('lac-raffine/qualification.json');
const fingerprints = await readSource('P1-7D.2-F/empreintes.json');
const ledger = await readSource('programmes-raffines.json');
const comparison = await readSource('lac-raffine/comparaisons.json');
assert.equal(qualification.profile, archiveProfile);
assert.equal(fingerprints.runner, qualification.runnerSha256);
assert.deepEqual([catalog.engineSha256, catalog.runnerSha256, catalog.partsSha256],
  [fingerprints.engine, fingerprints.runner, target.partsSha256]);

async function loadSource(entry, file, key) {
  const bytes = await readFile(resolve(sources, file));
  const digest = sha(bytes);
  assert.equal(digest, entry[key], file + ' · empreinte source');
  return JSON.parse(bytes);
}

const manifest = [];
const bundles = [];
const requests = new Map();
for (const entry of catalog.experiments) {
  if (entry.status === 'unqualified') {
    manifest.push(entry);
    continue;
  }
  const prefix = entry.source;
  const assessment = await loadSource(entry, prefix + '/result.json', 'assessmentSha256');
  const seed = prefix === archiveProfile;
  if (!seed) assert.deepEqual(assessment, qualification.results[entry.id]);
  assert.equal(entry.status, assessment.strict ? 'strict' : assessment.ecological ? 'ecological' : 'rejected');
  const request = await loadSource(entry, prefix + '/native-request.json', 'requestSha256');
  const native = await loadSource(entry, prefix + '/native.json', 'nativeSha256');
  if (seed) assert.deepEqual([entry.requestSha256, entry.nativeSha256], [fingerprints.request, fingerprints.nativeResponse]);
  const trial = seed ? null : await loadSource(entry, 'lac-entrees-raffinees/' + entry.id + '.json', 'trialSha256');
  if (trial) assert.deepEqual(trial.request, request);
  const program = seed || trial.options.withoutFishing ? null : trial.program;
  requests.set(entry.id, { request, program });
  const growthPerDay = [...new Set(request.ecology.cells.map(row => row.growthPerDay))].sort((a, b) => a - b);
  const capacityDensityKgKm2 = [...new Set(request.ecology.cells.map(row => row.capacityDensityKgKm2))].sort((a, b) => a - b);
  const { cells, edges, recovery, shares } = request.ecology;
  const metadata = {
    profile: archiveProfile, quantumDensityKgKm2: archiveQuantum, domain: 'H',
    populations: cells.length, interfaces: edges.length, sampleStepDay: request.ecology.sampleStepDay,
    growthPerDay, capacityDensityKgKm2, betaKmPerDay: [...new Set(shares.map(share => share.beta))],
    program, configuredBoats: recovery.boatCount, activeBoats: ledger.programs[entry.id]?.activeBoats ?? (seed ? 0 : null),
    reserves: program?.reserves ?? null, dates: native.coupled?.dates ?? [],
    report: 'GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md',
  };
  if (entry.status === 'rejected') {
    manifest.push({ ...entry, ...metadata, error: assessment.error ?? assessment.errors });
    continue;
  }
  let activity = null;
  if (program) {
    const plan = planFishing(program);
    const { ecology, profile, ...travel } = request;
    assert.deepEqual(plan.nativeRequest, travel, entry.id + ' · programme de mobilité');
    const { diagnostics, ...datedActivity } = readFishingResult(native, plan);
    activity = { ...datedActivity, runId: entry.id };
  }
  const bundle = {
    schemaVersion: 1, id: entry.id, domain: 'H', partsSha256: catalog.partsSha256,
    units: archiveUnits, request, native, assessment, program, activity, activeBoats: metadata.activeBoats,
  };
  validateArchive(bundle, entry, catalog.engineSha256, catalog.partsSha256, reference);
  const bytes = JSON.stringify(bundle);
  assert.equal(sha(bytes), entry.bundleSha256, entry.id + ' · empreinte du paquet');
  bundles.push([entry.id + '.json', bytes]);
  manifest.push({ ...entry, ...metadata });
}
for (const entry of catalog.experiments.filter(row => row.pair && ['strict','ecological'].includes(row.status))) {
  const matched = requests.get(entry.pair);
  const current = requests.get(entry.id);
  const { reserves: left, ...p1 } = current.program;
  const { reserves: right, ...p2 } = matched.program;
  const { observationDays: a, ...e1 } = current.request.ecology;
  const { observationDays: b, ...e2 } = matched.request.ecology;
  assert.deepEqual({ ...current.request, ecology: e1 }, { ...matched.request, ecology: e2 });
  assert.deepEqual(p1, p2);
  assert.ok(Boolean(left) !== Boolean(right));
  const proof = comparison.sameProgramWithAndWithoutReserve;
  assert.ok(proof[entry.id] || proof[entry.pair]);
}
async function publish(directory, name, text) {
  const path = resolve(directory, name);
  const temporary = path + '.' + process.pid + '.tmp';
  await writeFile(temporary, text);
  await rename(temporary, path);
}
await mkdir(publicDir, { recursive: true });
await mkdir(evidence, { recursive: true });
for (const [name, bytes] of bundles) await publish(publicDir, name, bytes);
await publish(publicDir, 'qualification.md', await readFile(resolve(root, 'GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md')));
await publish(evidence, 'manifeste.json', JSON.stringify({
  schemaVersion: 1, profile: archiveProfile, engineSha256: catalog.engineSha256,
  runnerSha256: catalog.runnerSha256, partsSha256: catalog.partsSha256, units: archiveUnits, experiments: manifest,
  pairedGrowth: comparison.pairedGrowth,
}, null, 2));
console.log(`${bundles.length} expériences vérifiées et préparées dans ${publicDir}.`);
