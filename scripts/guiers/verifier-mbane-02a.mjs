import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { request, scenario } from './verifier-11d-1.mjs';

const [runner, api, evidence] = process.argv.slice(2);
const sha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(response => response.json());
const cases = [];
const biologyRuns = new Map();
for (const [referenceId, horizon, step, expected] of [
  ['H-1000', 20, 1, Array.from({ length: 21 }, (_, i) => i)],
  ['H-1000', 2.5, 1, [0, 1, 2, 2.5]],
  ['H-1000', 6, 3, [0, 3, 6]],
  ['H-1000', 20, 3, [0, 3, 6, 9, 12, 15, 18, 20]],
  ['H-1000', 14, 7, [0, 7, 14]],
  ['H-1000', 20, 7, [0, 7, 14, 20]],
  ['H-1000', 30, 15, [0, 15, 30]],
  ['H-1000', 20, 15, [0, 15, 20]],
  ['H-1000', 30, 30, [0, 30]],
  ['H-1000', 31, 30, [0, 30, 31]],
  ['H-1000', 20, 30, [0, 20]],
  ['H-500', 2, 0.25, Array.from({ length: 9 }, (_, i) => i / 4)],
  ['H-500', 2, 3, [0, 2]],
]) {
  const { graphSha256 } = references.find(row => row.id === referenceId);
  const input = {
    schemaVersion: 1, endDay: horizon, sampleStepDay: step, betaKmPerDay: 0.05,
    reference: { id: referenceId, graphSha256, diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: 0.05 },
      quantumDensityKgKm2: 0.001 },
    ecology: { ...scenario(1, 1).target.ecology, profile: 'custom', distribution: { mode: 'uniform' },
      mechanisms: { growth: true, diffusion: true, fishing: false } },
  };
  const response = await request(api, 'guiers-ecology/run', input);
  assert.equal(response.status, 200, JSON.stringify(response.json));
  const { runId, diagnostics, series } = response.json;
  assert.deepEqual(series.dates, expected);
  assert.ok(diagnostics.maximumMassResidualKg < 1e-8);
  const comparisonKey = referenceId + '/' + horizon;
  const previous = biologyRuns.get(comparisonKey);
  if (previous) {
    const final = array => array.slice(-3);
    assert.ok(final(series.mass).every((value, i) => Math.abs(value - final(previous.mass)[i]) < 1e-8));
  } else biologyRuns.set(comparisonKey, series);
  cases.push({ input, runId, dates: series.dates, outputBytes: response.outputBytes,
    elapsedMs: response.headersMs, residualKg: diagnostics.maximumMassResidualKg });
}

const fishing = [];
let baseline;
for (const sampleStepDay of [0.25, 1, 3, 7, 15, 30]) {
  const input = scenario(1, 2, { endDay: 20, sampleStepDay });
  const preview = await request(api, 'guiers-campaign/preview', input);
  assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
  const response = await request(api, 'guiers-campaign/run', { token: preview.json.token });
  assert.equal(response.status, 200, JSON.stringify(response.json.error));
  assert.equal(response.json.runnerSha256, sha256);
  const { result } = response.json;
  const { activity, diagnostics, recovery, runId, series } = result;
  assert.equal(series.dates[0], 0);
  assert.equal(series.dates.at(-1), 20);
  assert.ok(activity.events.some(row => row.kind === 'deploy'));
  assert.ok(recovery.transfers.every(row => series.dates.includes(row.day)));
  assert.ok(diagnostics.maximumMassResidualKg < 1e-8);
  baseline ??= result;
  assert.deepEqual(activity.events, baseline.activity.events);
  assert.deepEqual(activity.boats, baseline.activity.boats);
  const transfers = ({ recovery }) => recovery.transfers.map(({ day, operationId, kind, boatId, netId }) =>
    [day, operationId, kind, boatId, netId]);
  assert.deepEqual(transfers(result), transfers(baseline));
  for (const [index, transfer] of recovery.transfers.entries())
    assert.ok(Math.abs(transfer.quantityKg - baseline.recovery.transfers[index].quantityKg) < 1e-8);
  const finalMassDeltaKg = Math.max(...series.mass.slice(-3).map((value, i) => Math.abs(value - baseline.series.mass.at(i - 3))));
  assert.ok(finalMassDeltaKg < 1e-8, `Pas ${sampleStepDay} j, écart ${finalMassDeltaKg} kg`);
  fishing.push({ input, runId, outputBytes: response.outputBytes, elapsedMs: response.headersMs, finalMassDeltaKg,
    dates: series.dates, eventCount: activity.events.length, transferCount: recovery.transfers.length,
    residualKg: diagnostics.maximumMassResidualKg });
}
writeFileSync(evidence, JSON.stringify({ sha256, cases, fishing }, null, 2));
console.log(`02A · ${cases.length} simulations de biomasse, ${fishing.length} campagnes de pêche · ${evidence}`);
