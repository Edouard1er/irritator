import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { request, scenario } from './verifier-11d-1.mjs';

const [api, compiledApi, evidence] = process.argv.slice(2);
const { coupledBalanceColumns, coupledObservationInterval, coupledShareCapture, regularObservationDates } =
  await import(pathToFileURL(resolve(compiledApi, 'packages/contracts/guiers-coupled.js')));
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(response => response.json());
const witnesses = [];
for (const id of ['H-1000', 'H-500']) for (const step of [1, 3, 7, 15, 30]) {
  const input = scenario(3, 2, { endDay: 8.5, sampleStepDay: step });
  Object.assign(input.target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  input.target.reference = { id, graphSha256: references.find(row => row.id === id).graphSha256,
    quantumDensityKgKm2: 0.001, diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: 0.05 } };
  const preview = await request(api, 'guiers-campaign/preview', input);
  assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
  const response = await request(api, 'guiers-campaign/run', { token: preview.json.token });
  assert.equal(response.status, 200, JSON.stringify(response.json.error));
  const { series, shares, cells, runId, diagnostics } = response.json.result;
  const dates = regularObservationDates(8.5, step);
  let sum = 0;
  const intervals = dates.map(date => {
    const { from, to, fromFrame, toFrame } = coupledObservationInterval(series.dates, dates, date);
    assert.equal(series.dates[fromFrame], from);
    assert.equal(series.dates[toFrame], to);
    const at = frame => series.mass[frame * coupledBalanceColumns.length + 1];
    const capture = at(toFrame) - at(fromFrame);
    const byCell = new Map();
    shares.forEach(({ cell }, index) => {
      const local = frame => coupledShareCapture(series.shares, shares.length, frame, index);
      byCell.set(cell, (byCell.get(cell) ?? 0) + (local(toFrame) - local(fromFrame)));
    });
    const totalLocal = [...byCell.values()].reduce((total, value) => total + value, 0);
    assert.ok(Math.abs(totalLocal - capture) < 1e-8);
    sum += capture;
    return { from, to, capture, totalLocal,
      cells: [...byCell].map(([index, kg]) => ({ id: cells[index].id, kg })) };
  });
  assert.equal(intervals[0].capture, 0);
  const captured = series.mass.at(-2);
  assert.ok(captured > 0 && Math.abs(sum - captured) < 1e-8);
  assert.ok(diagnostics.maximumMassResidualKg < 1e-8);
  witnesses.push({ input, runId, captured, sum, intervals, residualKg: diagnostics.maximumMassResidualKg,
    runnerSha256: response.json.runnerSha256 });
}
writeFileSync(evidence, JSON.stringify(witnesses, null, 2));
console.log(`02B · ${witnesses.length} campagnes natives · ${evidence}`);
