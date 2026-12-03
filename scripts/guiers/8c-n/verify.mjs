import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { compare, reference } from '../verify_experiment_8c.mjs';
import { conservative, courant } from './conservative.mjs';
import { events, fixtures, witness } from './fixtures.mjs';
import { analyzeTrace } from './trace-analysis.mjs';
import { deadline, evaluate, inspect } from './polynomials.mjs';
import { exactBandRoots, scalarFeedback } from './scalar.mjs';

const [runner, probe, directory, archive] = process.argv.slice(2).map(file => resolve(file));
assert.ok(directory, 'Usage: node verify.mjs RUNNER TRACE OUTPUT [J-depletion.json]');
mkdirSync(directory, { recursive: true });
const save = (name, value) => writeFileSync(resolve(directory, name + '.json'), JSON.stringify(value, null, 2) + '\n');
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const run = (binary, args, input) => {
  const start = performance.now();
  const result = spawnSync(binary, args, { input: JSON.stringify(input), encoding: 'utf8', maxBuffer: 64 * 1024 ** 2 });
  if (result.error) throw result.error;
  return { ...result, wallMs: performance.now() - start, bytes: Buffer.byteLength(result.stdout) };
};

const j = archive ? JSON.parse(readFileSync(archive, 'utf8')) : witness;
assert.deepEqual(j, witness);
const baseline = run(runner, ['--guiers-coupled'], j.config);
assert.equal(baseline.status, 2);
assert.deepEqual(JSON.parse(baseline.stdout), j.value);
save('N0-rejeu', { ...j, source: archive ?? 'copie versionnée de J-depletion.json',
  runner: { sha256: sha(runner), wallMs: baseline.wallMs, bytes: baseline.bytes, exitCode: baseline.status } });

function nativeTrace(name, config, eventList) {
  const result = run(probe, [], config);
  assert.ok(result.stdout, result.stderr);
  const rows = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line));
  writeFileSync(resolve(directory, name + '.jsonl'), result.stdout);
  const resultTrace = analyzeTrace(config, rows, eventList);
  return { resultTrace: { ...resultTrace, wallMs: result.wallMs, bytes: result.bytes, exitCode: result.status }, rows };
}

const jRun = nativeTrace('N0-native', j.config, events(j.config));
assert.equal(jRun.resultTrace.referenceError.message, j.value.error.message);
const { firstDensity, firstRate, firstStock } = jRun.resultTrace;
const { origin, jet } = firstDensity.state;
const closingRows = jRun.rows.filter(row => row.date === origin || row.date === firstDensity.right);
const densityId = jRun.rows[0].topology.find(row => row.name === 'rho0').id;
const firstPropagation = closingRows.find(row => row.date === origin && row.messages?.some(msg => msg.source === densityId));
const firstDensityDeadline = jRun.resultTrace.deadlinesAtFirstNegativeJet.at(-1);
const bAtOrigin = closingRows.flatMap(row => row.states ?? []).filter(state => state.name === 'B0' && state.origin === origin).at(-1);
const cAtOrigin = closingRows.flatMap(row => row.states ?? []).filter(state => state.name === 'C0' && state.origin === origin).at(-1);
const captureAtCrossing = evaluate(cAtOrigin.jet, firstDensity.day - origin);
const captureBeforeDetection = evaluate(cAtOrigin.jet, firstDensity.right - origin);
const deadlines = jRun.rows.flatMap(row => (row.states ?? []).filter(state => state.name === 'B0').flatMap(state => {
  const check = deadline(state);
  return check ? [{ step: row.step, state, check }] : [];
}));
const worstRoot = deadlines.reduce((previous, row) => row.check.bandResidual > previous.check.bandResidual ? row : previous);
worstRoot.exactRoots = exactBandRoots(worstRoot.state);
{
  const { jet: [x, u, muOverTwo], quantized: [q, mq, pq], derivative: [, , pu], quantum } = worstRoot.state;
  const a = 3 * (muOverTwo - pq) / pu;
  const b = 3 * (u - mq) / pu;
  const c = 3 * (x - q - quantum) / pu + 6 * quantum / pu;
  const v = b - a * a / 3;
  const i1 = -(c - b * a / 3 + 2 * a * a * a / 27) / 2;
  const i2 = i1 * i1 + v * v * v / 27;
  const difference = i1 - Math.sqrt(i2);
  worstRoot.cardanoNegativeBand = { a, b, c, v, i1, i2, difference,
    duration: Math.cbrt(i1 + Math.sqrt(i2)) + Math.cbrt(difference) - a / 3 };
}
assert.ok(firstDensity.day < jRun.resultTrace.referenceError.day);
assert.equal(firstDensity.day, firstRate.day);
assert.ok(firstDensityDeadline.bandResidual < 1e-10 && firstDensityDeadline.relativeDurationError < 1e-10);
save('N0-diagnostic', { ...jRun.resultTrace, firstPropagation, closingRows, worstRoot,
  crossingValue: evaluate(jet, firstDensity.day - origin),
  stockAtCrossing: evaluate(bAtOrigin.jet, firstDensity.day - origin),
  captureAtCrossing, captureBeforeDetection, dropAfterCrossing: captureAtCrossing - captureBeforeDetection,
  exactRootsAtFirstNegativeJet: exactBandRoots(bAtOrigin) });

function datesFor(config, eventList, extra = []) {
  const step = config.ecology.sampleStepDay;
  return [...new Set([0, config.endDay, ...eventList.map(row => row[0]), ...extra,
    ...Array.from({ length: Math.ceil(config.endDay / step) }, (_, i) => i * step)])]
    .filter(day => day >= 0 && day <= config.endDay).sort((a, b) => a - b);
}

function compareCandidate(config, ops, result) {
  const { cells, shares, edges } = config.ecology;
  const n = cells.length;
  const { samples, steps, scale, metrics } = result;
  const errors = { biomass: 0, density: 0, rmsDensity: 0, catch: 0, catchShare: 0, rate: 0, flux: 0, maxErrorRatio: 0 };
  function numeric(actual, expected, key, local) {
    const error = Math.abs(actual - expected);
    errors[key] = Math.max(errors[key], error);
    if (local !== undefined) {
      const tolerance = 1e-5 * local + (expected >= 1e-4 * local ? 1e-3 * expected : 0);
      errors.maxErrorRatio = Math.max(errors.maxErrorRatio, tolerance ? error / tolerance : error === 0 ? 0 : Infinity);
    }
    return error;
  }
  function checkStockAndCatch(stock, catches, expected) {
    let weighted = 0;
    for (const [i, { areaKm2: a }] of cells.entries()) {
      numeric(stock[i], expected[i], 'biomass', scale[i]);
      const densityError = numeric(stock[i] / a, expected[i] / a, 'density', scale[i] / a);
      weighted += a * densityError ** 2;
    }
    errors.rmsDensity = Math.max(errors.rmsDensity, Math.sqrt(weighted / cells.reduce((sum, row) => sum + row.areaKm2, 0)));
    const nets = new Map();
    for (const [i, row] of shares.entries()) {
      numeric(catches[i], expected[n + i], 'catchShare', scale[row.cell]);
      nets.set(row.net, (nets.get(row.net) ?? 0) + catches[i] - expected[n + i]);
    }
    errors.catch = Math.max(errors.catch, ...Array.from(nets.values(), Math.abs),
      Math.abs([...nets.values()].reduce((sum, value) => sum + value, 0)));
  }
  const sampleOracle = reference(config.ecology, ops, samples.map(row => row.day));
  for (const [i, row] of samples.entries()) {
    const expected = sampleOracle[i];
    checkStockAndCatch(row.stock, row.captures, expected);
    for (const [j, { cell, beta }] of shares.entries())
      numeric(row.rates[j], row.effort[j] * beta * expected[cell] / cells[cell].areaKm2,
        'rate', row.effort[j] * beta * scale[cell] / cells[cell].areaKm2);
    for (const { from, to, conductance } of edges)
      numeric(conductance * (row.density[from] - row.density[to]),
        conductance * (expected[from] / cells[from].areaKm2 - expected[to] / cells[to].areaKm2), 'flux');
  }
  const intervalOracle = reference(config.ecology, ops, steps.flatMap(row => [row.start + (row.end - row.start) / 2, row.end]));
  for (const [i, row] of steps.entries()) {
    checkStockAndCatch(row.stock, row.captures, intervalOracle[2 * i + 1]);
    const midpoint = intervalOracle[2 * i];
    for (const [j, { cell, lengthKm, beta }] of shares.entries()) {
      const intensity = row.enabled[j] ? beta * lengthKm / cells[cell].areaKm2 : 0;
      numeric(row.rate[j], intensity * midpoint[cell], 'rate', intensity * scale[cell]);
    }
  }
  const initial = cells.reduce((sum, x) => sum + x.initialBiomassKg, 0);
  return { ...errors, passesLocal: metrics.maxLocalScaled <= 1e-11 && metrics.mass <= 1e-11 * initial &&
      errors.maxErrorRatio <= 1 && (metrics.minRate === null || metrics.minRate >= 0),
    passesHistorical: errors.density <= 0.01 && errors.rmsDensity <= 0.003 && errors.biomass <= 0.01 &&
      errors.catch <= 0.01 && errors.flux <= 0.001 && metrics.mass <= 1e-9 + 1e-11 * initial };
}

const sensitivity = [];
for (const quantum of [1e-2, 1e-3, 1e-4, 1e-5, 1e-6]) {
  for (const endDay of [1, 3, 30]) {
    const config = structuredClone(j.config);
    config.endDay = endDay;
    config.ecology.quantumDensity = quantum;
    const name = 'quantum-' + quantum + '-' + endDay;
    const { resultTrace } = nativeTrace(name, config, events(config));
    let official = null;
    if (quantum >= 0.001) {
      const call = run(runner, ['--guiers-coupled'], config);
      const value = JSON.parse(call.stdout);
      official = { exitCode: call.status, error: value.error, wallMs: call.wallMs, bytes: call.bytes };
      if (!value.error) official.trajectory = compare(config.ecology, value);
    }
    sensitivity.push({ quantum, biomassQuantum: quantum * config.ecology.cells[0].areaKm2,
      endDay, official, ...resultTrace });
  }
}
save('sensibilite', sensitivity);

const results = {};
const k = j.config.ecology.shares[0].beta * j.config.ecology.shares[0].lengthKm / j.config.ecology.cells[0].areaKm2;
const scalarCandidates = {
  fixedExactRoots: scalarFeedback(3, k, 20, () => 1e-3),
  relativeWithFloor: scalarFeedback(30, k, 20, density => Math.min(1e-3, Math.max(1e-6, 0.01 * density))),
  relative: scalarFeedback(30, k, 20, density => 0.01 * density),
  relativeExtended: scalarFeedback(90, k, 20, density => 0.01 * density),
};
assert.ok(scalarCandidates.fixedExactRoots.firstNegative < 1);
for (const result of Object.values(scalarCandidates)) {
  const errors = { stockDensity: 0, servedDensity: 0, servedRelative: 0, maxErrorRatio: 0 };
  for (const row of result.rows) {
    for (const s of [0, row.next - row.time]) {
      const exact = 20 * Math.exp(-k * (row.time + s));
      const bError = Math.abs(evaluate(row.stock, s) - exact);
      const servingError = Math.abs(evaluate(row.published, s) - exact);
      errors.stockDensity = Math.max(errors.stockDensity, bError);
      errors.servedDensity = Math.max(errors.servedDensity, servingError);
      const tolerance = 2e-4 + (exact >= 0.002 ? 0.001 * exact : 0);
      errors.maxErrorRatio = Math.max(errors.maxErrorRatio, bError / tolerance, servingError / tolerance);
      if (exact > 0.002) errors.servedRelative = Math.max(errors.servedRelative, servingError / exact);
    }
  }
  result.errors = errors;
}
save('P2-quantum', scalarCandidates);
const frozenDensity = evaluate(bAtOrigin.jet, firstDensity.day - origin) / j.config.ecology.cells[0].areaKm2;
const guardCounterexample = { stock: [0.1, -0.5, 0.05, 0], density: [0.5, -0.1, 0, 0], quantum: 1 };
save('P3-garde', {
  J: { date: firstDensity.day, frozenDensity, exactDensityAt3: 20 * Math.exp(-3 * k) },
  stockCrossesBeforeDensity: { ...guardCounterexample,
    crossing: inspect(guardCounterexample.stock, 0, 1).firstNegative, firstDensityZero: 5 },
});

for (const [name, fixture] of Object.entries(fixtures(firstDensity.day))) {
  const { config, reserves = [] } = fixture;
  if (name === 'N9') {
    const calibration = { ...config, trips: config.trips.slice(0, 1) };
    const { rows } = nativeTrace('N9-calendrier', calibration, events(calibration));
    const stock = rows[0].topology.find(row => row.name === 'B0').id;
    const publication = rows.find(row => row.date >= 0.89 && row.messages?.some(message => message.source === stock));
    assert.ok(publication);
    fixture.coincidenceDay = publication.date;
    config.trips.slice(1).forEach(trip => { trip.startDay = publication.date; });
  }
  const ops = events(config);
  const dates = datesFor(config, ops, reserves.flatMap(row => [row.start, row.end]));
  const { resultTrace: native, rows } = name === 'N0' ? jRun : nativeTrace(name + '-native', config, ops);
  const p4 = conservative(config, ops, dates, reserves, true);
  assert.equal(p4.status, 'finished', name);
  const errors = compareCandidate(config, ops, p4);
  const bytes = Buffer.byteLength(JSON.stringify(p4.samples));
  results[name] = { ...fixture, native, p4: { status: p4.status, ...p4.metrics, ...errors, bytes } };
  if (!errors.passesLocal) {
    const fine = conservative(config, ops, dates, reserves, true, courant / 2);
    assert.equal(fine.status, 'finished');
    results[name].p4Refined = { ...fine.metrics, ...compareCandidate(config, ops, fine), courant: courant / 2 };
    save(name + '-conservatif-affine', { dates, samples: fine.samples, steps: fine.steps });
  }
  save(name + '-conservatif', { dates, samples: p4.samples, steps: p4.steps });
  if (name === 'N2') assert.ok(p4.samples.every(x => x.stock[0] === 0 && x.captures[0] === 0 && x.rates[0] === 0));
  if (name === 'N4') assert.ok(p4.samples.at(-1).rates[0] > 0 && p4.metrics.finalCatch > 0);
  if (name === 'N5') assert.ok(p4.samples.at(-1).captures.every(x => x > 0));
  if (name === 'N6') assert.ok(p4.steps.some(row => row.flux[0] < 0 && row.flux[1] > 0));
  if (name === 'N8') {
    assert.ok(p4.samples.filter(row => row.day >= 0.8 && row.day < 1.1).every(row => row.rates[0] === 0));
    assert.ok(p4.samples.find(row => row.day === 1.1).rates[0] > 0);
    const incompatible = ops.filter(row => row[0] < 0.8);
    assert.throws(() => conservative(config, incompatible, [], reserves), /ACTIVE_RESERVE/);
    results[name].rejectedReserveProgram = 'ACTIVE_RESERVE';
  }
  if (name === 'N10') assert.ok(p4.samples.every(row => row.captures[1] === 0 && row.captures[2] === 0 &&
    row.rates[1] === 0 && row.effort[2] === 0));
  if (name === 'N0' || name === 'N8') {
    const grid = datesFor({ ...config, ecology: { ...config.ecology, sampleStepDay: 0.125 } }, ops, dates);
    const more = conservative(config, ops, grid, reserves);
    assert.equal(p4.metrics.steps, more.metrics.steps);
    for (const row of p4.samples) assert.deepEqual(row, more.samples.find(other => other.day === row.day));
    results[name].observationParity = { dates: dates.length, densifiedDates: grid.length };
  }
  if (name === 'N9') {
    const atChange = rows.filter(row => row.date === fixture.coincidenceDay);
    results[name].simultaneousNative = { microsteps: atChange.length, messages: atChange.flatMap(row => row.messages ?? []) };
    const ids = new Map(rows[0].topology.map(row => [row.name, row.id]));
    assert.ok(results[name].simultaneousNative.messages.some(row => row.source === ids.get('B0')));
    assert.ok(results[name].simultaneousNative.messages.some(row => row.source === ids.get('F0')));
    assert.ok(results[name].simultaneousNative.messages.some(row => rows[0].nets.includes(row.source)));
  }
  if (name === 'N11') {
    const calendar = run(probe, ['--calendar'], null);
    assert.equal(calendar.status, 0, calendar.stderr);
    const witnesses = calendar.stdout.trim().split('\n').map(JSON.parse);
    assert.ok(witnesses.some(row => row.duration > 0 && row.consumed > 0 && row.date < 1));
    assert.ok(witnesses.some(row => row.duration > 0 && row.consumed === 0));
    results[name].calendarWitnesses = witnesses;
  }
}
save('fixtures', results);

const sampled = [0, 0.6, 1, 3, 30, 90];
const [a] = j.config.ecology.cells;
const oracle = reference(j.config.ecology, events(j.config), sampled);
const scalar = sampled.map((day, i) => {
  const expected = a.initialBiomassKg * Math.exp(-k * day);
  const expectedCatch = -a.initialBiomassKg * Math.expm1(-k * day);
  return { day, expected, expectedCatch, uniformized: [...oracle[i]],
    stockRelative: expected > 1e-290 ? Math.abs(oracle[i][0] / expected - 1) : null };
});
const mechanics = fixtures(firstDensity.day);
const stepped = mechanics.N8.config, steppedOps = events(stepped), sampledSteps = [0, 0.8, 1, 1.1, 1.15, 1.2, 1.5];
const steppedOracle = reference(stepped.ecology, steppedOps, sampledSteps);
const piecewise = sampledSteps.map((day, i) => {
  const immersion = Math.min(0.8, day) + Math.max(0, Math.min(1.2, day) - 1.1);
  return { day, exact: a.initialBiomassKg * Math.exp(-k * immersion), uniformized: steppedOracle[i][0] };
});
const n4 = mechanics.N4.config, e4 = n4.ecology, ops4 = events(n4);
const a0 = e4.cells[0].areaKm2, a1 = e4.cells[1].areaKm2, g = e4.edges[0].conductance;
const d0 = -(g / a0 + k), d1 = -g / a1, b01 = g / a1, b10 = g / a0;
const average = (d0 + d1) / 2, separation = Math.hypot((d0 - d1) / 2, Math.sqrt(b01 * b10));
const matrixDates = [0, 0.01, 0.2, 1, 3, 30];
const uniformized = reference(e4, ops4, matrixDates);
const matrix = matrixDates.map((day, i) => {
  const first = Math.exp((average + separation) * day);
  const second = Math.exp((average - separation) * day);
  const identity = (first + second) / 2;
  const centered = (first - second) / (2 * separation);
  const stock1 = e4.cells[1].initialBiomassKg;
  const stock = [centered * b01 * stock1, (identity + centered * (d1 - average)) * stock1];
  const values = [...stock, stock1 - stock[0] - stock[1]];
  return { day, matrix: values, uniformized: [...uniformized[i]],
    maximumAbsoluteError: Math.max(...values.map((x, j) => Math.abs(x - uniformized[i][j]))) };
});
assert.ok(scalar.every(row => row.stockRelative === null || row.stockRelative < 1e-10));
assert.ok(piecewise.every(row => Math.abs(row.uniformized / row.exact - 1) < 1e-10));
assert.ok(matrix.every(row => row.maximumAbsoluteError < 1e-15));
const extreme = mechanics.N10.config;
const stressTime = [0, 0.01, 90];
const stress = reference(extreme.ecology, events(extreme), stressTime);
// At 90 days the exact binary64 stock underflows. Repeated uniformization can
// hit a subnormal plateau; preserve both raw values for diagnosis.
const stressReference = stressTime.map((day, i) => ({ day, expected: extreme.ecology.cells[0].initialBiomassKg *
  Math.exp(-12500 * day), uniformized: stress[i][0] }));
save('oracles', { scalar, piecewise, matrix, stressReference });

save('profils', { P0: { runnerSha256: sha(runner), coreSha256: jRun.rows[0].coreSha256, qualification: 'historique' },
  P1: { probeSha256: sha(probe), coreSha256: jRun.rows[0].coreSha256, qualification: 'sensibilité',
    densityQuanta: [1e-2, 1e-3, 1e-4, 1e-5, 1e-6], guards: 0 },
  P4: { sourceSha256: sha(new URL('./conservative.mjs', import.meta.url)), courant, guards: 0, quanta: [],
    qualification: 'candidat externe expérimental' } });
console.log(JSON.stringify({ firstDensity: firstDensity.day, firstRate: firstRate.day, firstStock: firstStock?.day,
  detection: jRun.resultTrace.referenceError.day, p4: Object.fromEntries(Object.entries(results).map(([name, x]) =>
    [name, { passesLocal: x.p4.passesLocal, errorRatio: x.p4.maxErrorRatio, steps: x.p4.steps, native: x.native.referenceError?.code }])) }, null, 2));
