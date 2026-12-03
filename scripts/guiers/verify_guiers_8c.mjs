import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { compare } from './verify_experiment_8c.mjs';

const [runner, appFile, out] = process.argv.slice(2).map(file => resolve(file));
assert.ok(out, 'Usage: node verify_guiers_8c.mjs RUNNER API_APP OUTPUT');
process.env.IRRITATOR_RUNNER = runner;
const { buildApp } = await import(pathToFileURL(appFile));
const compiled = new URL('../../../', pathToFileURL(appFile));
const { planCoupled, readCoupledResult } = await import(new URL('apps/api/src/services/guiers-coupled.js', compiled));
const { readConfig } = await import(new URL('apps/api/src/config/index.js', compiled));
const { fishingCatalog } = await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { coupledNetCapture } = await import(new URL('packages/contracts/guiers-coupled.js', compiled));
const { effortAt, makeFishingPreset } = await import(new URL('packages/contracts/guiers-fishing.js', compiled));
await mkdir(out, { recursive: true });

const app = buildApp();
const metrics = {};
const runs = {};
const base = { schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: 0.25 };
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + ' != ' + b);
const expectedEffort = { reference: 48, S0: 480, S1: 240, S2: 480, repeated: 144, zero: 0, 'S2-fine': 480 };

function native(request) {
  const plan = planCoupled(request);
  const result = spawnSync(runner, ['--guiers-coupled'], {
    input: JSON.stringify(plan.nativeRequest), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  assert.equal(result.status, 0, result.stdout || result.stderr);
  return { ecology: plan.nativeRequest.ecology, request: plan.nativeRequest, raw: JSON.parse(result.stdout) };
}

try {
  const empty = makeFishingPreset(fishingCatalog, 'reference');
  empty.boats.forEach(boat => { boat.trips = []; });
  for (const [name, request] of Object.entries({
    reference: { ...base, preset: 'reference' },
    S0: { ...base, preset: 'S0' },
    S1: { ...base, preset: 'S1' },
    S2: { ...base, preset: 'S2' },
    repeated: { ...base, preset: 'reference', repeatCycles: 3 },
    zero: { ...base, program: empty },
    'S2-fine': { ...base, preset: 'S2', sampleStepDay: 0.1 },
  })) {
    const begin = performance.now();
    const response = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run', payload: request });
    const httpMs = performance.now() - begin;
    assert.equal(response.statusCode, 200, response.payload.slice(0, 1000));
    const value = response.json();
    runs[name] = value;
    const { ecology, request: nativeRequest, raw } = native(request);
    if (name === 'S2') {
      const damaged = structuredClone(raw);
      damaged.coupled.shares.pop();
      assert.throws(() => readCoupledResult(damaged, planCoupled(request)), /incomplet ou incohérent/);
      const falseEffort = structuredClone(raw);
      falseEffort.coupled.shares[0] = 4;
      assert.throws(() => readCoupledResult(falseEffort, planCoupled(request)), /incomplet ou incohérent/);
    }
    for (const key of ['dates', 'cells', 'flux', 'shares', 'mass']) assert.deepEqual(value.series[key], raw.coupled[key]);
    const effort = effortAt(value.activity.effort.lake, value.activity.endDay).cumulativeKmHours;
    close(effort, expectedEffort[name], 1e-9);
    const errors = compare(ecology, raw);
    assert.ok(errors.trajectoryQualified, name + ' · ' + JSON.stringify(errors));
    const last = value.series.dates.length - 1;
    const net = Object.fromEntries(value.activity.nets.map((net, i) => [net.id, coupledNetCapture(value, last, i)]));
    const boat = Object.fromEntries(value.activity.boats.map(boat => [boat.id, value.activity.nets
      .filter(item => item.boatId === boat.id).reduce((sum, item) => sum + net[item.id], 0)]));
    const zone = {};
    for (const id of ['Z1', 'Z2']) {
      const portions = new Set(fishingCatalog.geometries.filter(item => item.zoneId === id)
        .flatMap(item => item.portions.map(part => part.cellId)));
      const stock = value.cells.reduce((sum, cell, i) => portions.has(cell.id)
        ? sum + value.series.cells[6 * (last * value.cells.length + i)] : sum, 0);
      zone[id] = { stock, effort: effortAt(value.activity.effort.zones[id] ?? [], value.activity.endDay).cumulativeKmHours,
        catch: value.activity.nets.filter(net => value.activity.geometries.find(g => g.id === net.geometryId).zoneId === id)
          .reduce((sum, item) => sum + net[item.id], 0) };
    }
    const [free, caught] = value.series.mass.slice(-3);
    const area = value.cells.reduce((total, cell) => total + cell.areaKm2, 0);
    const variance = value.cells.reduce((sum, cell, i) =>
      sum + cell.areaKm2 * (value.series.cells[6 * (last * value.cells.length + i) + 1] -
        free / area) ** 2, 0) / area;
    metrics[name] = { ...errors, ...value.diagnostics, free, caught, net, boat, zone, effort,
      variance, httpMs, bytes: Buffer.byteLength(response.payload) };
    await writeFile(join(out, name + '.json'), JSON.stringify(value));
    if (name === 'reference' || name === 'S2' || name === 'repeated')
      await writeFile(join(out, name + '-native-request.json'), JSON.stringify(nativeRequest));
  }
  for (const [i, date] of runs.S2.series.dates.entries()) {
    const j = runs['S2-fine'].series.dates.indexOf(date);
    if (j === -1) continue;
    for (const [key, stride] of [['cells', 6 * 449], ['flux', 679], ['shares', 3 * runs.S2.shares.length], ['mass', 3]]) {
      // Integrated diffusion and residuals use exactly the same emission stream.
      assert.deepEqual(runs.S2.series[key].slice(i * stride, (i + 1) * stride),
        runs['S2-fine'].series[key].slice(j * stride, (j + 1) * stride));
    }
  }
  const zero = runs.zero;
  const pure = JSON.parse(await readFile(resolve('web/apps/frontend/public/geography/guiers-native-pure.json'), 'utf8'));
  pure.observationProfile = 'spatial-flux';
  process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1';
  const baseline = spawnSync(runner, ['--graph-generic'], { input: JSON.stringify(pure), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  assert.equal(baseline.status, 0);
  const historical = JSON.parse(baseline.stdout);
  const variables = new Map(Object.entries(historical.observations));
  const equivalent = { dates: 0, biomass: 0, density: 0, flux: 0 };
  for (const [frame, day] of zero.series.dates.entries()) {
    if (!Number.isInteger(day)) continue;
    equivalent.dates++;
    zero.cells.forEach(({ id }, i) => {
      const offset = (frame * zero.cells.length + i) * 6;
      equivalent.biomass = Math.max(equivalent.biomass, Math.abs(zero.series.cells[offset] - variables.get('root/' + id + '/B')[day]));
      equivalent.density = Math.max(equivalent.density, Math.abs(zero.series.cells[offset + 1] - variables.get('root/' + id + '/density')[day]));
    });
    zero.edges.forEach(({ id }, i) => {
      equivalent.flux = Math.max(equivalent.flux, Math.abs(zero.series.flux[frame * zero.edges.length + i] -
        variables.get('root/' + id + '/flux')[day]));
    });
  }
  assert.ok(equivalent.biomass <= 0.01 && equivalent.density <= 0.01 && equivalent.flux <= 0.001);
  metrics.zero.historicalDiffusionEquivalence = equivalent;

  const bad = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run',
    payload: { ...base, preset: 'S0', betaKmPerDay: -1 } });
  assert.equal(bad.statusCode, 400);
  const oversized = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run',
    payload: { ...base, preset: 'S0', padding: 'x'.repeat(32768) } });
  assert.equal(oversized.statusCode, 413);
  const endDay = 0.1 * 3;
  const roundedEnd = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run',
    payload: { ...base, sampleStepDay: 0.1, program: { ...empty, endDay } } });
  assert.equal(roundedEnd.statusCode, 200);
  assert.deepEqual(roundedEnd.json().series.dates, [0, 0.1, 0.2, endDay]);
  const timed = buildApp({ ...readConfig(), timeoutMs: 10 });
  try {
    const timeout = await timed.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run',
      payload: { ...base, preset: 'S2' } });
    assert.equal(timeout.statusCode, 504);
    metrics.http = { invalid: bad.statusCode, oversized: oversized.statusCode,
      roundedEnd: roundedEnd.statusCode, timeout: timeout.statusCode };
  } finally {
    await timed.close();
  }
  await writeFile(join(out, 'qualification.json'), JSON.stringify(metrics, null, 2));
} finally {
  await app.close();
}
