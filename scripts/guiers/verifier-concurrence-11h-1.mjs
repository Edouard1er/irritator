import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';

const [api = 'http://127.0.0.1:4421', evidence] = process.argv.slice(2);
const base = api + '/api/v2/guiers-ecology';
const resolutions = ['H-1000', 'H-500', 'H-250'];
const initialKg = 3493.759238;

async function read(path, input) {
  const response = await fetch(base + path, {
    ...(input ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) } : {}),
    signal: AbortSignal.timeout(230_000),
  });
  const body = await response.json();
  assert.ok(response.ok, `${path} · ${response.status} · ${JSON.stringify(body.error)}`);
  return body;
}

const status = async () => (await read('/status')).engine;
const catalog = await read('/references');
const before = await status();
async function run(id) {
  const reference = catalog.find(row => row.id === id);
  assert.ok(reference, id);
  const input = { schemaVersion: 1, endDay: 2, sampleStepDay: 1, betaKmPerDay: .05,
    reference: { id, graphSha256: reference.graphSha256, quantumDensityKgKm2: .00025,
      diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } },
    ecology: { profile: 'custom', biomassKg: initialKg, distribution: { mode: 'uniform' },
      capacity: { mode: 'density', value: 100 }, growthPerDay: .1, diffusionFactor: 1,
      mechanisms: { growth: true, diffusion: false, fishing: false } } };
  const started = performance.now();
  const result = await read('/run', input);
  const [biomass, catches] = result.series.mass.slice(-3);
  const production = result.series.productionTotalKg.at(-1);
  const residual = result.diagnostics.maximumMassResidualKg;
  assert.equal(result.configuration.reference.id, id);
  assert.deepEqual(result.configuration.ecology.mechanisms, input.ecology.mechanisms);
  assert.deepEqual(result.series.dates, [0, 1, 2]);
  assert.equal(catches, 0);
  assert.ok(biomass > initialKg && production > 0);
  assert.ok(Math.abs(biomass - production - initialKg) < 1e-6);
  assert.ok(residual < 1e-6, `${id} : ${residual}`);
  return { id, runId: result.runId, input, biomass, catches, production, residual,
    nativeMs: result.diagnostics.simulationMs, httpMs: performance.now() - started };
}

const successive = [];
for (const id of resolutions) successive.push(await run(id));
const samples = [];
let settled = false;
const batch = Promise.all(resolutions.map(run)).finally(() => { settled = true; });
const observations = (async () => {
  while (!settled) {
    samples.push(await status());
    await pause(10);
  }
})();
const [simultaneous] = await Promise.all([batch, observations]);
for (const [index, row] of simultaneous.entries()) {
  const reference = successive[index];
  assert.notEqual(row.runId, reference.runId);
  for (const key of ['biomass', 'catches', 'production', 'residual'])
    assert.equal(row[key], reference[key], `${row.id} · ${key}`);
}
const after = await status();
assert.equal(after.queued, before.queued);
assert.equal(after.occupied, before.occupied);
const peak = samples.reduce((best, point) => point.activeSimulations > best.activeSimulations ? point : best, before);
const report = { successive, simultaneous, peak, peakQueue: Math.max(...samples.map(point => point.queued), 0),
  minimumFreeBytes: Math.min(...samples.flatMap(point => point.memory ? [point.memory.availableBytes] : [])),
  before, after };
if (evidence) writeFileSync(evidence, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
