import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { conservative } from '../8c-n/conservative.mjs';
import { events, fixtures, witness } from '../8c-n/fixtures.mjs';
import { reference } from '../verify_experiment_8c.mjs';
import { run } from './runner.mjs';

const [candidate, historical, target, mode = 'all'] = process.argv.slice(2);
assert.ok(target, 'Usage: verify.mjs NATIVE P0 OUTPUT [J|all]');
const out = resolve(target);
mkdirSync(out, { recursive: true });
const save = (name, value) => writeFileSync(join(out, `${name}.json`), JSON.stringify(value, null, 2) + '\n');
const sum = values => values.reduce((total, value) => total + value, 0);

function activity(ops, date, includeEqual) {
  const active = new Set();
  for (const [time, net, kind] of ops) {
    if (time > date || (!includeEqual && time === date)) break;
    if (kind === 0) active.add(net);
    if (kind === 2) active.delete(net);
  }
  return active;
}

function oracle(config, ops, dates) {
  if (!config.diffusionEvent) return reference(config.ecology, ops, dates);
  const { day, factor } = config.diffusionEvent;
  const split = dates.findIndex(date => date > day);
  if (split < 0) return reference(config.ecology, ops, dates);
  const left = reference(config.ecology, ops, [...dates.slice(0, split), day]);
  const boundary = left.pop();
  const ecology = { ...config.ecology,
    cells: config.ecology.cells.map((row, i) => ({ ...row, initialBiomassKg: boundary[i] })),
    edges: config.ecology.edges.map(edge => ({ ...edge, conductance: factor * edge.conductance })) };
  const rightOps = [...Array.from(activity(ops, day, true), net => [0, net, 0]),
    ...ops.filter(([t]) => t > day).map(([t, net, op]) => [t - day, net, op])];
  const n = ecology.cells.length;
  const right = reference(ecology, rightOps, dates.slice(split).map(t => t - day));
  return left.concat(right.map(row => row.map((value, i) => i < n ? value : value + boundary[i])));
}

function check(config, native) {
  const { endDay, ecology: { cells, shares, edges } } = config;
  const result = native.value;
  assert.equal(native.code, 0, native.diagnostic || result?.status);
  assert.equal(result.status, 'finished');
  assert.equal(result.finalDate, endDay);
  const { intervals, metrics, coupled } = result;
  const ops = events(config);
  assert.deepEqual(result.netEmissions, ops, 'Actual native HSM operations');
  assert.equal(metrics.inputMessages, ops.length + Number(!!config.diffusionEvent));
  assert.equal(metrics.outputMessages, intervals.length * (1 + shares.length + edges.length));
  assert.equal(metrics.outputMessages, metrics.sinkMessages);
  assert.equal(metrics.outputMessages, metrics.auditedPackets);
  assert.equal(metrics.steps, intervals.length);
  assert.ok(metrics.calls <= 500_000 && metrics.maxCallsAtDate <= 2_000 && metrics.wallMs <= 60_000);
  assert.ok(metrics.maxCourant <= config.courant && metrics.minStep > 0);
  for (const value of [metrics.minStock, metrics.minMeanDensity, ...(shares.length ? [metrics.minServedRate] : [])])
    assert.ok(Number.isFinite(value) && value >= 0);
  const n = cells.length;
  const initial = cells.map(cell => cell.initialBiomassKg);
  const scale = [...initial];
  for (let pass = 0; pass < n; ++pass)
    for (const { from, to, conductance } of edges)
      if (conductance > 0) scale[from] = scale[to] = Math.max(scale[from], scale[to]);
  const errors = { stock: 0, density: 0, capture: 0, meanDensity: 0, rate: 0, flow: 0, acceptedRatio: 0,
    servedRateEndpointRatio: 0, tinyStockRelative: 0 };
  const tolerance = (s, ref) => 1e-5 * s + (ref >= 1e-4 * s ? 1e-3 * ref : 0);
  function difference(kind, actual, expected, s = null) {
    assert.ok(Number.isFinite(actual) && Number.isFinite(expected));
    const e = Math.abs(actual - expected);
    errors[kind] = Math.max(errors[kind], e);
    if (s !== null) errors.acceptedRatio = Math.max(errors.acceptedRatio, e === 0 ? 0 : e / tolerance(s, expected));
    return e;
  }
  const dates = [...new Set([0, ...coupled.dates, ...intervals.flatMap(({ start, end }) => [start, start + (end - start) / 2, end])])].sort((a, b) => a - b);
  const oracleValues = oracle(config, ops, dates);
  const oracleRows = new Map(dates.map((date, i) => [date, oracleValues[i]]));
  function states(values, caught, ref) {
    for (const [i, cell] of cells.entries()) {
      assert.ok(values[i] >= 0);
      const error = difference('stock', values[i], ref[i], scale[i]);
      difference('density', values[i] / cell.areaKm2, ref[i] / cell.areaKm2, scale[i] / cell.areaKm2);
      if (scale[i] && initial[i] > 0 && initial[i] < scale[i] * 1e-6 && ref[i] > 0)
        errors.tinyStockRelative = Math.max(errors.tinyStockRelative, error / ref[i]);
    }
    for (const [i, sh] of shares.entries()) difference('capture', caught[i], ref[n + i], scale[sh.cell]);
  }
  function rates(ref, active, signal) {
    for (const [i, sh] of shares.entries()) {
      const k = active.has(sh.net) ? sh.beta * sh.lengthKm / cells[sh.cell].areaKm2 : 0;
      assert.ok(signal[i] >= 0);
      difference('rate', signal[i], k * ref[sh.cell], k * scale[sh.cell]);
    }
  }
  let cursor = 0, stock = initial, caught = shares.map(() => 0);
  for (const row of intervals) {
    assert.equal(row.start, cursor);
    assert.ok(row.end > row.start && row.end <= row.plannedDate);
    if (config.diffusionEvent) assert.ok(!(row.start < config.diffusionEvent.day && config.diffusionEvent.day < row.end));
    assert.ok(!ops.some(([date]) => row.start < date && date < row.end), 'A step crossed an effort change');
    const atStart = oracleRows.get(row.start), atEnd = oracleRows.get(row.end);
    const mid = row.start + (row.end - row.start) / 2;
    const middle = oracleRows.get(mid);
    const active = activity(ops, row.start, true);
    const endRate = [];
    for (const [i, sh] of shares.entries()) {
      const k = active.has(sh.net) ? sh.beta * sh.lengthKm / cells[sh.cell].areaKm2 : 0;
      assert.ok(row.catch[i] >= caught[i]);
      endRate.push(k * row.stock[sh.cell]);
      for (const endpoint of [atStart, atEnd]) {
        const expected = k * endpoint[sh.cell];
        const error = Math.abs(row.rate[i] - expected);
        errors.servedRateEndpointRatio = Math.max(errors.servedRateEndpointRatio,
          error === 0 ? 0 : error / tolerance(k * scale[sh.cell], expected));
      }
    }
    states(row.stock, row.catch, atEnd);
    rates(atEnd, active, endRate);
    rates(middle, active, row.rate);
    for (const [i, { areaKm2 }] of cells.entries()) {
      assert.ok(row.meanStock[i] >= 0);
      difference('meanDensity', row.meanStock[i] / areaKm2, middle[i] / areaKm2, scale[i] / areaKm2);
    }
    for (const [i, { from, to, conductance }] of edges.entries()) {
      const expected = row.diffusionFactor * conductance * (middle[from] / cells[from].areaKm2 - middle[to] / cells[to].areaKm2);
      difference('flow', row.flow[i], expected);
    }
    [cursor, stock, caught] = [row.end, row.stock, row.catch];
  }
  assert.equal(cursor, endDay);
  for (const [j, date] of coupled.dates.entries()) {
    assert.ok(j === 0 || date > coupled.dates[j - 1]);
    const row = oracleRows.get(date);
    const observedStock = initial.map((_, i) => coupled.cells[6 * (j * n + i)]);
    const at = (i, field) => coupled.shares[3 * (j * shares.length + i) + field];
    states(observedStock, shares.map((_, i) => at(i, 2)), row);
    const active = activity(ops, date, true);
    shares.forEach(({ net, lengthKm }, i) => assert.equal(at(i, 0), active.has(net) ? lengthKm : 0));
    rates(row, active, shares.map((_, i) => at(i, 1)));
  }
  const initialTotal = sum(initial);
  assert.ok(metrics.ownScaledStepResidual <= 1e-11 && metrics.ownLocalScaledResidual <= 1e-11 && metrics.componentScaledResidual <= 1e-11);
  assert.ok(metrics.localResidual <= 1e-9 + 1e-11 * initialTotal && metrics.massResidual <= 1e-11 * initialTotal);
  const final = { stock, caught, uniformization: [...oracleRows.get(endDay)] };
  return { errors, final, trajectory: errors.acceptedRatio <= 1 };
}

// Closed form for the unchanging two-cell matrix with a single net.
function twoCellReference(config, time) {
  const { cells: [a, b], shares: [net], edges: [edge] } = config.ecology;
  const forward = edge.conductance / a.areaKm2;
  const back = edge.conductance / b.areaKm2;
  const u = -forward - net.beta * net.lengthKm / a.areaKm2;
  const v = -back;
  const middle = (u + v) / 2, d = (u - v) / 2;
  const split = Math.hypot(d, Math.sqrt(forward * back));
  const lower = Math.exp(time * (middle - split));
  const gap = -Math.exp(time * (middle + split)) * Math.expm1(-2 * split * time) / (2 * split);
  return [(lower + gap * (d + split)) * a.initialBiomassKg + gap * back * b.initialBiomassKg,
    gap * forward * a.initialBiomassKg + (lower + gap * (-d + split)) * b.initialBiomassKg];
}

const crossing = 0.9191699145192552;
const previous = fixtures(crossing);
const extend = (config, endDay) => ({ ...structuredClone(config), endDay });
const cases = {
  'N2-A-J': witness.config,
  ...Object.fromEntries([3, 7, 30, 65].map(day => [`N2-B-J${day}`, extend(witness.config, day)])),
  'N2-C-zero': previous.N2.config,
  'N2-D-recharge': previous.N4.config,
  'N2-E-two-nets': previous.N5.config,
  'N2-E-reversed': { ...previous.N5.config, trips: previous.N5.config.trips.toReversed(),
    ecology: { ...previous.N5.config.ecology, shares: previous.N5.config.ecology.shares.toReversed() } },
  'N2-F-diffusion-harvest': previous.N9.config,
  'N2-G-historical-crossing': previous.N7.config,
  'N2-H-ulp': previous.N11.config,
};
const tiny = structuredClone(previous.N4.config);
tiny.ecology.cells[0].initialBiomassKg = 1e-14;
tiny.ecology.cells[1].initialBiomassKg = 10;
tiny.ecology.edges[0].conductance = 1e-23;
cases['N2-D-own-scale'] = tiny;

function confluence(c) {
  const config = structuredClone(previous.N4.config);
  const { cells, edges, shares } = config.ecology;
  const lambda = (shares[0].beta * shares[0].lengthKm) / cells[0].areaKm2 + edges[0].conductance / cells[0].areaKm2;
  const h = c / lambda;
  const relieve = h / 2;
  const nominal = relieve + h;
  const due = (nominal - relieve) * lambda > c ? nominal - Number.EPSILON * 2 ** Math.floor(Math.log2(nominal)) : nominal;
  const ulp = Number.EPSILON * 2 ** Math.floor(Math.log2(due));
  config.netCount = 2;
  config.ecology.shares.push({ ...shares[0], net: 1 });
  config.trips.push({ ...config.trips[0], startDay: 0, stages: [{ waitDay: relieve }], arrivalStage: 1, operation: 1 },
    { ...config.trips[0], startDay: 0, stages: [{ waitDay: due }], arrivalStage: 1, operation: 2 },
    { ...config.trips[0], startDay: 0, stages: [{ lengthM: (due + ulp) * 144000 }], arrivalStage: 1, net: 1 });
  config.diffusionEvent = { day: due, factor: 0.5 };
  return config;
}
cases['N2-G-deadline'] = confluence;

const historicalJ = run(historical, ['--guiers-coupled'], witness.config);
assert.equal(historicalJ.code, 2);
assert.deepEqual(historicalJ.value, witness.value);
save('P0-J', historicalJ);
const summary = {};
let qualified = true;
for (const [name, source] of Object.entries(cases)) {
  if (mode === 'J' && name !== 'N2-A-J') continue;
  for (const courant of [0.04, 0.02]) {
    const fixture = typeof source === 'function' ? source(courant) : source;
    const config = { ...fixture, courant, traceIntervals: true, transferPorts: true };
    const label = `${name}-${courant}`;
    const native = run(candidate, [], config);
    save(`${label}-input`, config);
    save(`${label}-native`, native);
    const row = { status: native.value?.status ?? 'runner-failure', metrics: native.value?.metrics, bytes: native.bytes };
    if (name.endsWith('J65')) {
      const { cells: [cell], shares: [share] } = config.ecology;
      row.subnormalDiagnostic = { actual: native.value?.intervals.at(-1)?.stock[0],
        reference: cell.initialBiomassKg * Math.exp(-share.beta * share.lengthKm * config.endDay / cell.areaKm2) };
    }
    try {
      Object.assign(row, check(config, native));
      if (name.startsWith('N2-A') || name.startsWith('N2-B')) {
        const { cells: [cell], shares: [share] } = config.ecology;
        const k = share.beta * share.lengthKm / cell.areaKm2;
        const expected = cell.initialBiomassKg * Math.exp(-k * config.endDay);
        const p4 = conservative(config, events(config), native.value.coupled.dates, [], false, courant);
        const p4VsNative = Math.max(...p4.samples.map((sample, i) => Math.abs(sample.stock[0] - native.value.coupled.cells[6 * i])));
        row.exponential = { expected, relative: expected > 0 ? Math.abs(row.final.stock[0] / expected - 1) : null,
          oracleRelative: expected > 0 ? Math.abs(row.final.uniformization[0] / expected - 1) : null,
          capture: -cell.initialBiomassKg * Math.expm1(-k * config.endDay),
          p4: { status: p4.status, stock: p4.samples?.at(-1).stock[0], captured: p4.samples?.at(-1).captures[0], p4VsNative,
            metrics: p4.metrics } };
        if (config.endDay <= 30) assert.ok(row.exponential.relative <= 1e-3);
        if (config.endDay === 65) row.subnormalDiagnostic = { actual: row.final.stock[0], reference: expected };
      }
      if (name === 'N2-C-zero') {
        assert.ok(native.value.intervals.every(interval => [...interval.stock, ...interval.rate, ...interval.catch].every(v => v === 0)));
      }
      if (name === 'N2-D-recharge') {
        assert.equal(native.value.coupled.shares[1], 0);
        const first = native.value.intervals.find(interval => interval.rate[0] > 0);
        assert.ok(first);
        row.firstRefeedingInterval = [first.start, first.end, first.rate[0]];
        const exact = twoCellReference(config, config.endDay);
        assert.ok(exact.every((value, i) => Math.abs(value - row.final.uniformization[i]) < 1e-12 * value));
        row.matrixReference = { exact, localIntegratedFlux: exact[0] + config.ecology.cells[1].initialBiomassKg - sum(exact),
          catch: config.ecology.cells[1].initialBiomassKg - sum(exact) };
      }
      if (name === 'N2-D-own-scale') assert.ok(row.errors.tinyStockRelative <= 1e-3);
      if (name === 'N2-E-reversed') {
        const direct = summary[`N2-E-two-nets-${courant}`];
        assert.deepEqual(row.final.stock, direct.final.stock);
        assert.deepEqual(row.final.caught.toReversed(), direct.final.caught);
      }
      if (name === 'N2-G-deadline') {
        assert.ok(row.metrics.positiveConfluences > 0 && row.metrics.cuts > 0);
        assert.ok(native.value.intervals.some(row => row.end === config.diffusionEvent.day && row.end === row.plannedDate));
        assert.ok(native.value.emissions.some(([, , stage]) => stage === 1));
      }
      if (name === 'N2-H-ulp') {
        assert.equal(row.metrics.minStep, Number.EPSILON / 2);
        assert.ok(native.value.intervals.some(x => x.start === 0.5 && x.end === 0.5 + Number.EPSILON / 2));
      }
    } catch (e) {
      row.failure = e.message;
      row.trajectory = false;
    }
    summary[label] = row;
    if (courant === 0.02 && !row.trajectory && !name.endsWith('J65')) qualified = false;
    save('qualification', summary);
    console.log(label, row.status, row.trajectory, row.errors?.acceptedRatio, row.failure ?? '');
  }
}
if (mode !== 'J') {
  const calendar = run(candidate, ['--calendar']);
  save('N2-H-calendar', calendar);
  qualified &&= calendar.code === 0;
}
if (!qualified) process.exitCode = 1;
