import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { scenario, request, checkCampaign } from './verifier-11d-1.mjs';
import { localJson } from './verifier-11g.mjs';

const [api, out, mode = 'fleet', mesh = 'H-500', ...counts] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const references = await (await fetch(api + '/api/v2/guiers-ecology/references')).json();
const reference = references.find(row => row.id === mesh);
assert.ok(reference, mesh);
const proofPath = join(out, `${mesh}-${mode}.jsonl`);
const proof = value => {
  appendFileSync(proofPath, JSON.stringify(value) + '\n');
  console.log(JSON.stringify(value));
};
function input(count, cycles, endDay) {
  const value = scenario(count, cycles, { endDay });
  value.configuration.name = `11H · ${mesh} · ${count} pirogues · ${cycles} cycles`;
  value.configuration.provenance = 'Témoin reproductible du passage à l’échelle 11H';
  Object.assign(value.target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  value.target.reference = { id: reference.id, graphSha256: reference.graphSha256, quantumDensityKgKm2: .00025,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } };
  return value;
}
if (mode === 'snapshot') {
  const count = Number(counts[0] ?? 1);
  const value = input(count, 3, 7);
  let view = await localJson(api, '', { ...value, horizonDay: 7 });
  const sourceId = view.archive.id;
  async function command(type, parameters = {}) {
    view = await localJson(api, `/${view.archive.id}/commands`, { type, expectedSequence: view.last.sequence, ...parameters });
    assert.equal(view.last.status, 'accepted', view.last.diagnostic);
    return view.last;
  }
  await command('advanceUntil', { day: .75 });
  const oldFrame = await command('applyIntervention', { actions: [{ kind: 'diffusionFactor', index: 0, value: .75 }],
    provenance: 'Témoin 11H',
    annotation: { kind: 'reported', subject: 'proposal', private: false, text: 'Diffusion expérimentale multipliée par 0,75.' } });
  const savedAt = performance.now();
  const { id: snapshotId } = await localJson(api, `/${sourceId}/snapshots`, { expectedSequence: oldFrame.sequence });
  const saveMs = performance.now() - savedAt;
  const interrupted = await localJson(api, `/${sourceId}/interrupt`, { snapshotId });
  assert.equal(interrupted.live, false);
  const restoreAt = performance.now();
  view = await localJson(api, `/snapshots/${snapshotId}/restore`, { mode: 'resume' });
  const restoreMs = performance.now() - restoreAt;
  const restoredId = view.archive.id;
  assert.deepEqual(view.last.frame, oldFrame.frame);
  assert.equal(view.last.nextNativeDay, oldFrame.nextNativeDay);
  const final = await command('advanceUntil', { day: 1 });
  await command('finish');
  proof({ mesh, count, sourceId, snapshotId, restoredId, restoreMs, saveMs,
    finalDay: final.simulatedDay, finalMass: final.frame.mass, finalRecovery: final.frame.recovery });
} else if (mode === 'growth' || mode === 'viablab') {
  const documentary = mode === 'viablab';
  const values = counts.map(Number);
  for (const value of values) {
    const endDay = documentary ? 1 : value;
    const biomassKg = documentary ? value : 10 * reference.areaKm2;
    const growthPerDay = documentary ? .9 / 365 : .1;
    const capacity = documentary ? { mode: 'total', value: 10_560_000 } : { mode: 'density', value: 100 };
    const configuration = { schemaVersion: 1, betaKmPerDay: 0, sampleStepDay: 1, endDay,
      reference: { id: mesh, graphSha256: reference.graphSha256, quantumDensityKgKm2: documentary ? .001 : .00025,
        diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } },
      ecology: { profile: documentary ? 'viablab' : 'custom', biomassKg, distribution: { mode: 'uniform' },
        capacity, growthPerDay, diffusionFactor: 1, ...(documentary ? { minimumBiomassThresholdKg: 1_000_000 } : {}),
        mechanisms: { growth: true, diffusion: false, fishing: false } },
    };
    const response = await request(api, 'guiers-ecology/run', configuration);
    if (response.status !== 200) {
      proof({ mesh, endDay, biomassKg, status: response.status, response: response.json });
      continue;
    }
    const totalCapacity = documentary ? capacity.value : capacity.value * reference.areaKm2;
    const analytical = totalCapacity / (1 + (totalCapacity / biomassKg - 1) * Math.exp(-growthPerDay * endDay));
    const { diagnostics, series, cells } = response.json;
    const density = analytical / reference.areaKm2;
    const frame = series.cells.slice(-6 * cells.length);
    const errors = cells.map((cell, i) => ({ density: Math.abs(frame[6 * i + 1] - density),
      stock: Math.abs(frame[6 * i] - cell.areaKm2 * density) }));
    const maxDensityError = errors.reduce((max, row) => Math.max(max, row.density), 0);
    const maxStockError = errors.reduce((max, row) => Math.max(max, row.stock), 0);
    const rmsDensityError = Math.sqrt(errors.reduce((sum, row) => sum + row.density ** 2, 0) / errors.length);
    proof({ mesh, endDay, biomassKg, growthPerDay, totalCapacity, analytical, finalKg: series.mass.at(-3),
      maxDensityError, maxStockError, rmsDensityError, responseBytes: response.outputBytes, diagnostics,
      qualified: maxDensityError <= .01 && maxStockError <= .01 && rmsDensityError <= .003 &&
        diagnostics.minimumBiomassKg >= 0 });
  }
} else {
  for (const count of (counts.length ? counts.map(Number) : [100])) {
    const value = input(count, 3, 7);
    writeFileSync(join(out, `${mesh}-${count}-request.json`), JSON.stringify(value));
    const began = performance.now();
    try {
      const prepared = await request(api, 'guiers-campaign/preview', value);
      if (prepared.status !== 200) {
        proof({ mesh, count, stage: 'preparation', status: prepared.status, response: prepared.json });
        continue;
      }
      const preview = prepared.json;
      writeFileSync(join(out, `${mesh}-${count}-native.json`), JSON.stringify(preview.native.payload));
      if (mode === 'preview') {
        proof({ mesh, count, status: prepared.status, inputSha256: preview.native.sha256, resources: preview.resources });
        continue;
      }
      if (mode === 'archive') {
        const created = await request(api, 'guiers-experiments/runs', { token: preview.token, title: value.configuration.name });
        if (created.status !== 202) {
          proof({ mesh, count, stage: 'archive', status: created.status, response: created.json });
          continue;
        }
        const runId = created.json.manifest.id;
        proof({ mesh, count, stage: 'accepted', runId, inputSha256: preview.native.sha256 });
        let archived = created.json;
        const deadline = performance.now() + archived.manifest.provenance.budgets.timeoutMs + 60_000;
        while (['prepared', 'running'].includes(archived.manifest.status) && performance.now() < deadline) {
          await delay(2000);
          archived = await (await fetch(`${api}/api/v2/guiers-experiments/runs/${runId}`)).json();
        }
        proof({ mesh, count, runId, elapsedMs: performance.now() - began, manifest: archived.manifest,
          resources: preview.resources });
        continue;
      }
      const measured = await request(api, 'guiers-campaign/run', { token: preview.token });
      if (measured.status !== 200) {
        proof({ mesh, count, stage: 'run', status: measured.status, response: measured.json, resources: preview.resources,
          elapsedMs: performance.now() - began });
        continue;
      }
      const result = checkCampaign(preview, measured.json);
      proof({ mesh, count, cycles: 3, horizon: 7, resources: preview.resources, result,
        responseBytes: measured.outputBytes, elapsedMs: performance.now() - began });
    } catch (error) {
      proof({ mesh, count, error: String(error), elapsedMs: performance.now() - began });
    }
  }
}
