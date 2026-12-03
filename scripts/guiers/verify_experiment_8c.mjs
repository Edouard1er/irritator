import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const [runner, out] = process.argv.slice(2);
const tolerance = { stock: 0.01, density: 0.01, rmsDensity: 0.003, catch: 0.01, flux: 0.001 };
const cell = (area = 1, initial = 20 * area) => ({ areaKm2: area, initialBiomassKg: initial });
const share = (net, cell, lengthKm, beta = 0.05) => ({ net, cell, lengthKm, beta });
const edge = (from, to, conductance) => ({ from, to, conductance });
const trip = (net, operation, startDay) => ({ net, operation, startDay, stages: [], arrivalStage: 0, speedKmh: 6 });
const fixture = (cells, shares, trips, edges = [], endDay = 1, sampleStepDay = 0.05) => ({
  schemaVersion: 1, endDay, trips, netCount: Math.max(-1, ...shares.map(row => row.net), ...trips.map(row => row.net)) + 1,
  ecology: { cells, shares, edges, sampleStepDay, quantumDensity: 0.001 },
});

// Exact propagator of the finite-dimensional linear ODE to floating-point
// precision. On each constant-effort interval exp(h A) is evaluated as
// exp(-h λ) sum_m (h λ)^m (I+A/λ)^m/m!. The latter matrix is column
// stochastic, including the absorbing catch states, so all terms stay positive.
export function reference({ cells, shares, edges }, events, dates) {
  const active = new Set();
  const n = cells.length;
  let state = Float64Array.from([...cells.map(row => row.initialBiomassKg), ...shares.map(() => 0)]);
  let previous = 0;
  let cursor = 0;
  function advance(end) {
    const duration = end - previous;
    previous = end;
    if (!duration) return;
    const transfers = cells.map(() => []);
    for (const { from, to, conductance } of edges) {
      transfers[from].push([to, conductance / cells[from].areaKm2]);
      transfers[to].push([from, conductance / cells[to].areaKm2]);
    }
    for (const [i, { net, cell, beta, lengthKm }] of shares.entries()) {
      if (active.has(net)) transfers[cell].push([n + i, beta * lengthKm / cells[cell].areaKm2]);
    }
    const out = transfers.map(rows => rows.reduce((sum, [, rate]) => sum + rate, 0));
    const lambda = Math.max(...out);
    if (!lambda) return;
    const parts = Math.ceil(lambda * duration);
    const mean = lambda * duration / parts;
    for (let j = 0; j < parts; j++) {
      let probability = Math.exp(-mean);
      let term = state;
      const result = Float64Array.from(term, value => probability * value);
      for (let m = 1; m <= 22; m++) {
        const next = new Float64Array(term.length);
        for (let i = 0; i < n; i++) {
          next[i] += term[i] * (1 - out[i] / lambda);
          for (const [target, rate] of transfers[i]) next[target] += term[i] * (rate / lambda);
        }
        for (let i = n; i < term.length; i++) next[i] += term[i];
        term = next;
        probability *= mean / m;
        for (let i = 0; i < term.length; i++) result[i] += probability * term[i];
      }
      state = result;
    }
  }
  return dates.map(date => {
    while (cursor < events.length && events[cursor][0] <= date) {
      const [day, net, op] = events[cursor++];
      advance(day);
      if (op === 0) active.add(net);
      if (op === 2) active.delete(net);
    }
    advance(date);
    return state;
  });
}

export function compare(config, raw, events = raw.netEmissions) {
  const { cells, shares, edges } = config;
  const observations = raw.coupled;
  const { dates } = observations;
  assert.ok(dates.every((date, i) => i === 0 || date > dates[i - 1]));
  const states = reference(config, events, dates);
  const metrics = { stock: 0, density: 0, rmsDensity: 0, catch: 0, flux: 0, mass: 0, local: 0, coherence: 0 };
  const active = new Set();
  const previous = shares.map(() => 0);
  let cursor = 0;
  const area = cells.reduce((sum, row) => sum + row.areaKm2, 0);
  for (const [j, day] of dates.entries()) {
    const state = states[j];
    while (cursor < events.length && events[cursor][0] <= day) {
      const [, net, op] = events[cursor++];
      if (op === 0) active.add(net);
      if (op === 2) active.delete(net);
    }
    const effort = cells.map(() => 0);
    const rates = cells.map(() => 0);
    const byNet = new Map();
    for (const [i, row] of shares.entries()) {
      const [length, rate, cumulative] = observations.shares.slice(3 * (j * shares.length + i), 3 * (j * shares.length + i + 1));
      const actualEffort = active.has(row.net) ? row.lengthKm : 0;
      assert.ok(Math.abs(length - actualEffort) <= 1e-9);
      assert.ok(rate >= -1e-12 && cumulative >= previous[i] - 1e-12);
      const density = observations.cells[6 * (j * cells.length + row.cell) + 1];
      assert.ok(Math.abs(rate - row.beta * actualEffort * density) <= 1e-9);
      previous[i] = cumulative;
      effort[row.cell] += actualEffort;
      rates[row.cell] += rate;
      const error = cumulative - state[cells.length + i];
      byNet.set(row.net, (byNet.get(row.net) ?? 0) + error);
    }
    const errors = [...byNet.values()];
    metrics.catch = Math.max(metrics.catch, ...errors.map(Math.abs), Math.abs(errors.reduce((a, b) => a + b, 0)));
    let squaredDensity = 0;
    for (const [i, row] of cells.entries()) {
      const [stock, density, length, rate, , residual] = observations.cells.slice(6 * (j * cells.length + i), 6 * (j * cells.length + i + 1));
      const densityError = density - state[i] / row.areaKm2;
      assert.ok(Math.abs(length - effort[i]) <= 1e-9 && Math.abs(rate - rates[i]) <= 1e-9);
      assert.ok(stock >= -1e-12 && density >= -1e-12);
      metrics.stock = Math.max(metrics.stock, Math.abs(stock - state[i]));
      metrics.density = Math.max(metrics.density, Math.abs(densityError));
      squaredDensity += row.areaKm2 * densityError ** 2;
      metrics.coherence = Math.max(metrics.coherence, Math.abs(density - stock / row.areaKm2));
      metrics.local = Math.max(metrics.local, Math.abs(residual));
      assert.ok(Math.abs(residual) <= 1e-9 + 1e-11 * row.initialBiomassKg);
    }
    metrics.rmsDensity = Math.max(metrics.rmsDensity, Math.sqrt(squaredDensity / area));
    for (const [i, row] of edges.entries()) {
      const expected = row.conductance * (state[row.from] / cells[row.from].areaKm2 - state[row.to] / cells[row.to].areaKm2);
      metrics.flux = Math.max(metrics.flux, Math.abs(observations.flux[j * edges.length + i] - expected));
    }
    metrics.mass = Math.max(metrics.mass, Math.abs(observations.mass[3 * j + 2]));
  }
  const mass = cells.reduce((sum, row) => sum + row.initialBiomassKg, 0);
  assert.ok(metrics.mass <= 1e-9 + 1e-11 * mass);
  return { ...metrics, trajectoryQualified: Object.entries(tolerance).every(([key, bound]) => metrics[key] <= bound) };
}

function run(name, config, allowRejection = false) {
  const start = performance.now();
  const result = spawnSync(resolve(runner), ['--guiers-coupled'], {
    input: JSON.stringify(config), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  const wallMs = performance.now() - start;
  const value = JSON.parse(result.stdout);
  writeFileSync(resolve(out, name + '.json'), JSON.stringify({ config, value }));
  if (result.status !== 0) {
    if (!allowRejection) throw new Error(name + ' · ' + JSON.stringify(value));
    assert.equal(value.error?.code, 'NUMERICAL_DOMAIN');
    return { rejected: value.error.message };
  }
  const events = config.trips.map(({ startDay, net, operation }) => [startDay, net, operation])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  assert.deepEqual(value.netEmissions.map(row => row.slice(0, 3)), events);
  for (const [day] of events) assert.ok(value.coupled.dates.includes(day));
  const metrics = compare(config.ecology, value, events);
  const { models, connections, physicalSteps, transitions, messages, collectionMs, mass } = value.coupled;
  const summary = { ...metrics, models, connections, physicalSteps, transitions, messages, collectionMs,
    wallMs, bytes: Buffer.byteLength(result.stdout), finalBiomass: mass.at(-3), finalCatch: mass.at(-2) };
  return { summary, value };
}

if (runner && out && process.argv[1]?.endsWith('verify_experiment_8c.mjs')) {
  mkdirSync(resolve(out), { recursive: true });
  const a = fixture([cell()], [], []);
  const b = fixture([cell()], [share(0, 0, 2)], [trip(0, 0, 0)]);
  const firstDeadline = b.ecology.quantumDensity / 3;
  const fixtures = {
    A: a, B: b,
    C: fixture([cell()], b.ecology.shares, [trip(0, 0, 0.2), trip(0, 2, 0.7)]),
    D: fixture([cell()], b.ecology.shares, [trip(0, 0, 0), trip(0, 1, 0.4), trip(0, 2, 0.8)]),
    E: fixture([cell()], [share(0, 0, 0.8, 0.07), share(1, 0, 1.2, 0.09)], [trip(0, 0, 0), trip(1, 0, 0)]),
    F: fixture([cell(), cell(1, 8)], b.ecology.shares, b.trips, [edge(0, 1, 0.04)]),
    G: fixture([cell(), cell(), cell()], [share(0, 0, 0.8), share(0, 1, 0.7), share(0, 2, 0.5)], b.trips),
    H: fixture([cell(0.25), cell(0.75)], [share(0, 0, 0.5), share(0, 1, 1.5)], b.trips, [edge(0, 1, 0.04)]),
    I: fixture([cell()], [share(0, 0, 2), share(1, 0, 1), share(2, 0, 0.5), share(3, 0, 0.5)],
      [trip(0, 0, 0), trip(1, 0, 0), trip(0, 1, firstDeadline), trip(1, 2, firstDeadline),
        trip(2, 0, firstDeadline), trip(3, 0, firstDeadline)]),
    'J-beta-zero': fixture([cell()], [share(0, 0, 2, 0)], b.trips),
    'J-effort-zero': fixture([cell()], b.ecology.shares, []),
    'J-stock-zero': fixture([cell(1, 0)], b.ecology.shares, b.trips),
    'J-end-grid-rounding': fixture([cell()], [], [], [], 0.1 * 3, 0.1),
    'J-rapid': fixture([cell(0.01)], [share(0, 0, 0.2, 0.5)], [
      trip(0, 0, 0), trip(0, 2, 0.01), trip(0, 0, 0.02), trip(0, 2, 0.03),
    ]),
    'J-depletion': fixture([cell(0.000004256699646)], [share(0, 0, 0.001, 0.05)], b.trips),
  };
  const results = {};
  for (const [name, config] of Object.entries(fixtures)) {
    const result = run(name, config, name === 'J-depletion');
    results[name] = result.summary ?? result;
    if (name === 'B') {
      assert.ok(Math.abs(result.summary.finalBiomass - 20 * Math.exp(-0.1)) < 0.001);
      assert.ok(Math.abs(result.summary.finalCatch - (20 - 20 * Math.exp(-0.1))) < 0.001);
    }
    if (name === 'C') {
      const { dates, mass } = result.value.coupled;
      assert.equal(mass[dates.indexOf(0.2) * 3], 20);
      assert.equal(mass[dates.indexOf(0.7) * 3], result.summary.finalBiomass);
      assert.ok(Math.abs(result.summary.finalBiomass - 20 * Math.exp(-0.05)) < 0.001);
    }
    if (name === 'D') {
      const { dates, shares } = result.value.coupled;
      const at = day => shares[3 * dates.indexOf(day) + 2];
      assert.equal(shares[3 * dates.indexOf(0.4)], 2);
      assert.equal(shares[3 * dates.indexOf(0.8)], 0);
      const first = at(0.4);
      const second = at(0.8) - first;
      assert.ok(first > 0 && second > 0 && at(0.8) === first + second);
      assert.equal(at(1), at(0.8));
    }
    if (name === 'H') {
      assert.ok(Math.abs(result.summary.finalBiomass - results.B.finalBiomass) < 0.001);
      assert.ok(Math.abs(result.value.coupled.cells[3] - 0.5) <= 1e-12);
      assert.ok(Math.abs(result.value.coupled.cells[9] - 1.5) <= 1e-12);
    }
    if (result.summary && !result.summary.trajectoryQualified)
      process.stderr.write(name + ' · erreur de trajectoire au-delà du critère\n');
    console.log(name, results[name]);
  }
  const coarse = structuredClone(fixtures.F);
  coarse.ecology.quantumDensity = 0.01;
  results['F-quantum-0.01'] = run('F-quantum-0.01', coarse).summary;
  assert.ok(results.F.density < results['F-quantum-0.01'].density);
  writeFileSync(resolve(out, 'qualification.json'), JSON.stringify(results, null, 2));
  if (Object.keys(fixtures).some(name => results[name].trajectoryQualified === false)) process.exitCode = 1;
}
