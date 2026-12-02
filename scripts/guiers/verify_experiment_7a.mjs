import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const [root, apiModule, outputDirectory] = process.argv.slice(2);
const proof = resolve(root);
const evidenceDirectory = outputDirectory ? resolve(outputDirectory) : proof;
if (outputDirectory) await mkdir(evidenceDirectory);
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = async file => createHash('sha256').update(await readFile(file)).digest('hex');
const short = name => join(proof, 'court', name + '-1d-spatial-QB-0.001');

async function compareCli(name, native) {
  const title = name[0].toUpperCase() + name.slice(1);
  const run = 'Guiers' + title + '-0-0000';
  const cli = join(proof, 'cli', 'results-' + title, run);
  const gui = join(proof, 'gui', 'profile', 'irritator-0.1', 'components', run);
  const archive = await hash(cli + '.irb');
  const manifest = await hash(cli + '.manifest.jsonl');
  assert.equal(await hash(gui + '.irb'), archive);
  assert.equal(await hash(gui + '.manifest.jsonl'), manifest);
  const mapping = await json(join(short(name) + '-export', 'observations-map.json'));
  const channels = new Map(Object.entries(mapping).map(([path, { id, path: source }]) => {
    assert.equal(source, native.observationSources[path]);
    return [String(id), { path, samples: [], index: 0, previous: NaN }];
  }));
  const step = native.sampleStepDay;
  const epsilon = 1e-6;
  function fillBefore(series, time) {
    while (series.index < native.frameCount && Number.isFinite(series.previous) && series.index * step < time - epsilon)
      series.samples[series.index++] = series.previous;
  }
  for await (const row of createInterface({ input: createReadStream(cli + '.csv'), crlfDelay: Infinity })) {
    if (row.startsWith('t,') || row.length === 0) continue;
    const [timestamp, id, , value] = row.split(',');
    const time = Number(timestamp);
    const series = channels.get(id);
    assert.ok(series);
    fillBefore(series, time);
    series.previous = Number(value);
    const i = Math.round(time / step);
    if (i < native.frameCount && Math.abs(time - i * step) <= epsilon) {
      series.samples[i] = series.previous;
      series.index = Math.max(series.index, i + 1);
    }
  }
  const parity = { archiveSha256: archive, manifestSha256: manifest, series: channels.size, entries: 0,
    exactlyEqual: 0, nonRoundoffEntries: 0, biomassMaxKg: 0, densityMaxKgKm2: 0, massMaxKg: 0 };
  const massDelta = Array(native.frameCount).fill(0);
  for (const series of channels.values()) {
    fillBefore(series, native.endDay + 2 * epsilon);
    assert.equal(series.samples.length, native.frameCount);
    assert.ok(series.samples.every(Number.isFinite));
    const biomass = series.path.endsWith('/B');
    const key = biomass ? 'biomassMaxKg' : 'densityMaxKgKm2';
    for (let i = 0; i < native.frameCount; i++) {
      const difference = series.samples[i] - native.observations[series.path][i];
      const magnitude = Math.abs(difference);
      parity.entries++;
      parity.exactlyEqual += Number(difference === 0);
      parity.nonRoundoffEntries += Number(magnitude > 1e-10);
      if (biomass) massDelta[i] += difference;
      if (magnitude > parity[key]) {
        parity[key] = magnitude;
        parity[key + 'Location'] = { series: series.path, day: i * step };
      }
    }
  }
  parity.massMaxKg = Math.max(...massDelta.map(Math.abs));
  return parity;
}

const { buildApp } = await import(pathToFileURL(resolve(apiModule)).href);
process.env.IRRITATOR_RUNNER = join(proof, 'runner', 'irritator-runner.exe');
const app = buildApp();
const parity = {};
const http = {};
try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  async function post(version, body) {
    const start = performance.now();
    const response = await fetch(base + '/api/v' + version + '/graph-generic/run', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body,
    });
    const data = Buffer.from(await response.arrayBuffer());
    return { status: response.status, serverTiming: response.headers.get('server-timing'),
      wallMs: performance.now() - start, bytes: data.length, parsed: JSON.parse(data), data };
  }
  for (const name of ['pure', 'logistic']) {
    const dir = short(name);
    const native = await json(join(dir, 'stdout.json'));
    parity[name] = await compareCli(name, native);
    const payload = await readFile(join(dir, 'request.json'));
    const { parsed, data, ...measurement } = await post(2, payload);
    assert.equal(measurement.status, 200, JSON.stringify(parsed.error));
    assert.equal(parsed.source, 'irritator-native');
    assert.deepEqual(parsed.observationSources, native.observationSources);
    assert.deepEqual(parsed.observations, native.observations);
    await writeFile(join(evidenceDirectory, 'http-' + name + '-1d-spatial.json'), data, { flag: 'wx' });
    http[name] = { ...measurement, inputBytes: payload.length, responseValues: parsed.frameCount * Object.keys(parsed.observations).length };
  }
  const payload = await readFile(join(proof, 'data', 'guiers-pure.json'));
  const legacy = await post(1, payload);
  assert.equal(legacy.status, 413);
  assert.equal(legacy.parsed.error.code, 'BODY_TOO_LARGE');
  const tooManyCandidates = JSON.parse(payload);
  tooManyCandidates.observationProfile = 'spatial-flux';
  const rejected = await post(2, JSON.stringify(tooManyCandidates));
  assert.equal(rejected.status, 400);
  assert.match(rejected.parsed.error.message, /collecte native/);
  http.rejections = { v1: legacy.parsed.error, candidates: rejected.parsed.error };

  const { parsed, data, ...measurement } = await post(2, payload);
  assert.equal(measurement.status, 200, JSON.stringify(parsed.error));
  const native = await json(join(proof, 'long', 'pure-100d-spatial-QB-0.001', 'stdout.json'));
  assert.deepEqual(parsed.observations, native.observations);
  assert.deepEqual(parsed.observationSources, native.observationSources);
  await writeFile(join(evidenceDirectory, 'http-pure-100d-spatial.json'), data, { flag: 'wx' });
  http.pure100 = { ...measurement, inputBytes: payload.length, responseValues: parsed.frameCount * Object.keys(parsed.observations).length };
  const logistic = await post(2, await readFile(join(proof, 'data', 'guiers-logistic.json')));
  assert.equal(logistic.status, 422);
  assert.equal(logistic.parsed.error.code, 'COMPUTATION_LIMIT');
  assert.equal(logistic.parsed.observations, undefined);
  http.rejections.logistic100 = { status: logistic.status, ...logistic.parsed.error };
} finally {
  await app.close();
}
const evidence = { parity, http };
await writeFile(join(evidenceDirectory, 'interop-http.json'), JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(evidence, null, 2));
