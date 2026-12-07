import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { qualifyNative } from './verifier-11g.mjs';
import { request } from './verifier-11d-1.mjs';

const [runner, api, evidence] = process.argv.slice(2);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const runnerSha256 = digest(readFileSync(runner));
const referenceRoot = process.env.GUIERS_REFERENTIALS_DIR;
const resolutions = ['H-500', 'H-250', 'H-100', 'H-50'];

if (!api) {
  for (const id of resolutions) {
    const folder = join(referenceRoot, id);
    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
    assert.equal(manifest.id, id);
    for (const [name, fingerprint] of Object.entries(manifest.files))
      assert.equal(digest(readFileSync(join(folder, name))), fingerprint, `${id}/${name}`);
  }
  console.log(JSON.stringify({ runnerSha256, native: await qualifyNative(runner), resolutions }));
} else {
  const response = await fetch(`${api}/api/v2/guiers-ecology/references`);
  assert.ok(response.ok);
  const catalog = await response.json();
  const runs = [];
  for (const id of ['H-1000', 'H-500', 'H-250', 'H-100']) {
    const { graphSha256, populationCount, areaKm2 } = catalog.find(row => row.id === id);
    const started = performance.now();
    const density = 10;
    const biomassKg = density * areaKm2;
    const target = { schemaVersion: 1, betaKmPerDay: 0, sampleStepDay: 1, endDay: 1,
      reference: { id, graphSha256, diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 },
        quantumDensityKgKm2: .00025 },
      ecology: { profile: 'custom', biomassKg, distribution: { mode: 'uniform' }, capacity: { mode: 'density', value: 100 },
        mechanisms: { growth: true, diffusion: false, fishing: false }, growthPerDay: .1, diffusionFactor: 1 } };
    const outcome = await request(api, 'guiers-ecology/run', target);
    if (outcome.status !== 200) {
      const failure = { id, status: outcome.status, response: outcome.json, elapsedMs: performance.now() - started };
      runs.push(failure);
      console.log(JSON.stringify(failure));
      continue;
    }
    const { cells, series, diagnostics, runId } = outcome.json;
    assert.equal(cells.length, populationCount);
    const exact = 100 / (1 + (100 / density - 1) * Math.exp(-.1));
    const finalDensities = cells.map((_, i) => series.cells[(cells.length + i) * 6 + 1]);
    const maxDensityError = finalDensities.reduce((max, value) => Math.max(max, Math.abs(value - exact)), 0);
    const rmsDensityError = Math.sqrt(finalDensities.reduce((sum, value) => sum + (value - exact) ** 2, 0) / cells.length);
    const maxStockError = finalDensities.reduce((max, value, i) =>
      Math.max(max, Math.abs(value - exact) * cells[i].areaKm2), 0);
    assert.ok(maxDensityError <= .01 && rmsDensityError <= .003 && maxStockError <= .01,
      `${id} · erreurs ${maxDensityError}, ${rmsDensityError}, ${maxStockError}`);
    assert.ok(diagnostics.minimumBiomassKg >= 0);
    const row = { id, runId, populationCount, elapsedMs: performance.now() - started,
      outputBytes: outcome.outputBytes, maxDensityError, rmsDensityError, maxStockError, diagnostics };
    runs.push(row);
    console.log(JSON.stringify(row));
  }
  writeFileSync(evidence, JSON.stringify({ runnerSha256, runs }, null, 2));
  assert.ok(runs.some(run => run.id === 'H-1000' && run.runId), 'Le témoin historique doit réussir');
  assert.ok(runs.some(run => run.id !== 'H-1000' && run.runId), 'Au moins un témoin fin doit réussir');
}
