import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const [runner, apiModule, campaign, output] = process.argv.slice(2).map(path => resolve(path));
await mkdir(output);
process.env.IRRITATOR_RUNNER = runner;
delete process.env.IRRITATOR_GUIERS_7A_BIS;
const { buildApp } = await import(pathToFileURL(apiModule).href);
const app = buildApp();
const measurements = {};
try {
  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  async function post(version, body) {
    const start = performance.now();
    const response = await fetch(`${base}/api/v${version}/graph-generic/run`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body,
    });
    const data = Buffer.from(await response.arrayBuffer());
    return { data, parsed: JSON.parse(data), status: response.status, bytes: data.length,
      serverTiming: response.headers.get('server-timing'), wallMs: performance.now() - start };
  }

  const payload = await readFile(join(campaign, 'logistic-qrho-0.001', 'grid-0.1', 'request.json'));
  const request = JSON.parse(payload);
  measurements.rejections = {};
  for (const [name, version, body, status, code] of [
    ['historicalBudget', 2, payload, 422, 'COMPUTATION_LIMIT'],
    ['browserBudget', 2, JSON.stringify({ ...request, simulation: { ...request.simulation, maxSteps: 1_000_000 } }), 400, 'INVALID_MODEL'],
    ['legacyBody', 1, payload, 413, 'BODY_TOO_LARGE'],
    ['nativeGrid', 2, JSON.stringify({ ...request, observationProfile: 'spatial-flux', simulation: { ...request.simulation, sampleStepDay: 1 } }), 400, 'INVALID_MODEL'],
  ]) {
    const response = await post(version, body);
    assert.equal(response.status, status);
    assert.equal(response.parsed.error.code, code);
    assert.equal(response.parsed.observations, undefined);
    measurements.rejections[name] = { status, ...response.parsed.error };
  }

  process.env.IRRITATOR_GUIERS_7A_BIS = '1';
  for (const scenario of ['pure', 'logistic']) {
    for (const grid of ['0.1', '1']) {
      const tag = `${scenario}-qrho-0.001`;
      const directory = join(campaign, tag, `grid-${grid}`);
      const [input, native] = await Promise.all([
        readFile(join(directory, 'request.json')),
        readFile(join(directory, 'stdout.json'), 'utf8').then(JSON.parse),
      ]);
      const { data, parsed, ...measurement } = await post(2, input);
      assert.equal(measurement.status, 200, JSON.stringify(parsed.error));
      for (const key of ['configuration', 'observationSources', 'nativeInstances', 'steps', 'observations']) {
        assert.deepEqual(parsed[key], native[key], key);
      }
      assert.equal(parsed.endDay, 100);
      assert.equal(parsed.source, 'irritator-native');
      assert.ok(data.length < 24 * 1024 * 1024);
      const name = `${tag}-grid-${grid}`;
      await writeFile(join(output, `${name}.json`), data, { flag: 'wx' });
      measurements[name] = { ...measurement, values: parsed.frameCount * Object.keys(parsed.observations).length };
    }
  }
} finally {
  await app.close();
}
await writeFile(join(output, 'metrics.json'), JSON.stringify(measurements, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(measurements, null, 2));
