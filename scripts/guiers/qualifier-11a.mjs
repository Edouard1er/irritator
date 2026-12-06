import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const origin = process.argv[2] ?? 'http://127.0.0.1:4400';
const output = resolve(process.argv[3] ?? 'build-atelier-11a/preuves/qualification-native.json');
const history = resolve(process.argv[4] ?? 'build-graphe-8c-2/lac');
const evidence = { origin, grids: [], historical: [], rejected: [] };

async function request(path, body, status = 200) {
  const began = performance.now();
  const response = await fetch(new URL(path, origin), {
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(65_000),
  });
  const raw = await response.text();
  assert.equal(response.status, status, raw.length < 4_000 ? raw : path);
  return { result: JSON.parse(raw), httpMs: performance.now() - began, bytes: Buffer.byteLength(raw) };
}

const coupled = '/api/v2/guiers-coupled/run';
const defaults = { schemaVersion: 1, nativeRecovery: true, betaKmPerDay: 0.05, sampleStepDay: 0.25 };
function measures(result) {
  const last = result.activity.effort.lake.at(-1);
  return { initialKg: result.series.mass[0], freeKg: result.series.mass.at(-3),
    capturedKg: result.series.mass.at(-2), recoveredKg: result.recovery.series.mass.at(-2),
    retainedKg: result.recovery.series.mass.at(-3), residualKg: result.diagnostics.maximumMassResidualKg,
    localResidualKg: result.diagnostics.maximumLocalResidualKg,
    effortKmHours: last ? 24 * (last.cumulativeKmDays + last.afterKm * (result.activity.endDay - last.day)) : 0 };
}
const read = async path => JSON.parse(await readFile(path, 'utf8'));

function compareDates(fine, run) {
  const blocks = { cells: [fine.series.cells, run.series.cells, fine.cells.length * 6],
    flux: [fine.series.flux, run.series.flux, fine.edges.length],
    shares: [fine.series.shares, run.series.shares, fine.shares.length * 3],
    mass: [fine.series.mass, run.series.mass, 3],
    nets: [fine.recovery.series.netStock, run.recovery.series.netStock, fine.activity.nets.length],
    boats: [fine.recovery.series.boatStock, run.recovery.series.boatStock, fine.recovery.beneficiaries.length],
    recovery: [fine.recovery.series.mass, run.recovery.series.mass, 3] };
  const shared = run.series.dates.flatMap((day, i) => {
    // Compare only exactly shared dates, including the event dates from the native calendar.
    const j = fine.series.dates.findIndex(candidate => candidate === day);
    return j < 0 ? [] : [[j, i]];
  });
  const maxima = Object.fromEntries(Object.entries(blocks).map(([name, [left, right, width]]) => {
    let difference = 0;
    for (const [a, b] of shared) for (let col = 0; col < width; col++)
      difference = Math.max(difference, Math.abs(left[a * width + col] - right[b * width + col]));
    return [name, difference];
  }));
  return { commonDates: shared.length, maxima };
}

try {
  const homepage = await fetch(new URL('/guiers-natif', origin), { signal: AbortSignal.timeout(20_000) });
  assert.equal(homepage.status, 200);
  await homepage.arrayBuffer();
  evidence.runner = (await request('/api/v2/guiers-atelier/status')).result.runner;
  const runs = new Map();
  for (const step of [0.1, 0.25, 0.5, 1]) {
    const { result, httpMs, bytes } = await request(coupled, { ...defaults, sampleStepDay: step, preset: 'reference' });
    assert.equal(result.activity.endDay, 7);
    assert.equal(result.series.dates[0], 0);
    assert.equal(result.series.dates.at(-1), 7);
    const required = [...result.activity.events, ...result.recovery.transfers];
    assert.ok(required.every(({ day }) => result.series.dates.includes(day)));
    assert.equal(result.parameters.growthPerDay, 0);
    assert.ok(result.series.dates.includes(4 * step));
    const baseline = runs.get(0.25) ?? runs.get(0.1) ?? result;
    const compared = compareDates(baseline, result);
    assert.deepEqual(result.recovery.transfers, baseline.recovery.transfers);
    assert.deepEqual(result.activity.events, baseline.activity.events);
    assert.deepEqual(result.activity.effort, baseline.activity.effort);
    const figures = measures(result);
    const conservationToleranceKg = 1e-9 + 1e-11 * figures.initialKg;
    evidence.grids.push({ step, count: result.series.dates.length, ...compared, ...figures,
      conservationToleranceKg, events: result.activity.events.map(({ kind, day }) => ({ kind, day })),
      transfers: result.recovery.transfers, httpMs, bytes, nativeMs: result.diagnostics.nativeMs });
    assert.ok(figures.residualKg <= conservationToleranceKg);
    assert.ok(Object.values(compared.maxima).every(value => value === 0), 'Les observations communes doivent correspondre exactement sur le témoin.');
    runs.set(step, result);
  }
  for (const [file, label] of [['ER0', 'Témoin ER0'], ['ER8-reduction', 'Réduction ER8'], ['ER8-redistribution', 'Redistribution ER8']]) {
    const saved = await read(resolve(history, '7', `${file}.json`));
    const { result, httpMs } = await request(coupled, saved.request);
    assert.deepEqual(result.series.dates, saved.result.series.dates);
    assert.deepEqual(result.activity.events, saved.result.activity.events);
    assert.deepEqual(result.activity.effort, saved.result.activity.effort);
    assert.deepEqual(result.recovery.transfers, saved.result.recovery.transfers);
    assert.deepEqual(result.activity.nets, saved.result.activity.nets);
    const compared = compareDates(saved.result, result);
    assert.ok(Object.values(compared.maxima).every(value => value === 0));
    evidence.historical.push({ label, file, ...compared, ...measures(result), nativeMs: result.diagnostics.nativeMs, httpMs });
  }
  const s0 = (await read(resolve(history, '7/ER0.json'))).request.program;
  const rejections = [[{ ...s0, endDay: 101 }, 'Horizon hors plage'], [{ ...s0, endDay: 0.5 }, 'Opérations hors horizon']];
  for (const [program, label] of rejections) {
    const { result } = await request(coupled, { ...defaults, program }, 400);
    evidence.rejected.push({ label, result });
  }
  evidence.passed = true;
} catch (error) {
  evidence.passed = false;
  evidence.error = error.message;
  throw error;
} finally {
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(evidence, null, 2) + '\n');
  console.log(output);
}
