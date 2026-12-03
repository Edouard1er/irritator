import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

export const courant = 0.04;
const maxSteps = 500_000;
const total = values => values.reduce((sum, x) => sum + x, 0);

// Standalone SSPRK(3,3). The solver sits outside the Irritator coordinator.
// Observations interpolate completed advances without changing the calendar.
export function conservative(config, operations, dates, reserves = [], everyStep = false, stepCourant = courant) {
  const began = performance.now();
  const { cells, shares, edges } = config.ecology;
  const n = cells.length, nf = shares.length, ne = edges.length;
  let stock = Float64Array.from(cells, row => row.initialBiomassKg);
  let captures = new Float64Array(nf);
  let integrated = new Float64Array(ne);
  const initial = total(stock);
  const scale = [...stock];
  const active = new Set();
  const area = Float64Array.from(cells, row => row.areaKm2);
  const outward = edges.map(({ from, to, conductance }) => [conductance / area[from], conductance / area[to]]);
  const harvest = shares.map(({ cell, lengthKm, beta }) => beta * lengthKm / area[cell]);
  const samples = [], steps = [];
  const metrics = { steps: 0, transfers: 0, guards: 0, quantumChanges: 0, collectionMs: 0,
    minStock: Math.min(...stock), minDensity: Math.min(...stock.map((value, i) => value / area[i])),
    minRate: nf ? Infinity : null, minCaptureIncrement: nf ? 0 : null,
    mass: 0, local: 0, maxLocalScaled: 0, maxCourant: 0 };
  for (let iteration = 0; iteration < n; iteration++) {
    let changed = false;
    for (const { from, to, conductance } of edges) {
      if (!conductance || scale[from] === scale[to]) continue;
      scale[from] = scale[to] = Math.max(scale[from], scale[to]);
      changed = true;
    }
    if (!changed) break;
  }
  const boundaries = [...new Set([...operations.map(row => row[0]), ...reserves.flatMap(r => [r.start, r.end]),
    config.endDay])].filter(date => date >= 0 && date <= config.endDay).sort((a, b) => a - b);
  let date = 0, operation = 0, sample = 0;
  let hmax = Infinity, enabled = [], loss = new Float64Array(n);

  function update(day) {
    while (operations[operation]?.[0] === day) {
      const [, net, kind] = operations[operation++];
      if (kind === 0) {
        assert.ok(!active.has(net), 'Deployment while active');
        active.add(net);
      } else {
        assert.ok(active.has(net), 'Recovery while inactive');
        if (kind === 2) active.delete(net);
      }
    }
    enabled = shares.map(row => active.has(row.net));
    for (const [j, { cell, lengthKm }] of shares.entries())
      if (enabled[j] && lengthKm > 0 && reserves.some(row => row.cell === cell && row.start <= day && day < row.end))
        throw new Error('ACTIVE_RESERVE at ' + day + ' for share ' + j);
    loss = new Float64Array(n);
    for (const [j, { from, to }] of edges.entries()) {
      loss[from] += outward[j][0];
      loss[to] += outward[j][1];
    }
    for (const [j, { cell }] of shares.entries()) if (enabled[j]) loss[cell] += harvest[j];
    const lambda = Math.max(...loss);
    hmax = lambda === 0 ? Infinity : stepCourant / lambda;
  }

  function euler(values, h) {
    const result = values.map((value, i) => value * (1 - h * loss[i]));
    for (const [j, { from, to }] of edges.entries()) {
      result[from] += h * outward[j][1] * values[to];
      result[to] += h * outward[j][0] * values[from];
    }
    assert.ok(result.every(value => Number.isFinite(value) && value >= 0), 'Invalid Euler stage');
    return result;
  }

  function balance(values, caught, flux) {
    const local = values.map((value, i) => value - cells[i].initialBiomassKg);
    for (const [j, { cell }] of shares.entries()) local[cell] += caught[j];
    for (const [j, { from, to }] of edges.entries()) {
      local[from] += flux[j];
      local[to] -= flux[j];
    }
    metrics.mass = Math.max(metrics.mass, Math.abs(total(values) + total(caught) - initial));
    for (const [i, value] of local.entries()) {
      metrics.local = Math.max(metrics.local, Math.abs(value));
      metrics.maxLocalScaled = Math.max(metrics.maxLocalScaled, scale[i] ? Math.abs(value) / scale[i] :
        value === 0 ? 0 : Infinity);
    }
  }

  function observe(day, values, caught, flux) {
    const start = performance.now();
    samples.push({ day, stock: [...values], density: Array.from(values, (value, i) => value / area[i]),
      captures: [...caught], diffusion: [...flux],
      effort: shares.map(({ lengthKm }, i) => enabled[i] ? lengthKm : 0),
      rates: shares.map(({ cell }, i) => enabled[i] ? harvest[i] * values[cell] : 0) });
    metrics.collectionMs += performance.now() - start;
  }

  update(0);
  while (dates[sample] === 0) observe(dates[sample++], stock, captures, integrated);
  for (const boundary of boundaries) {
    while (date < boundary) {
      if (metrics.steps >= maxSteps) return { status: 'COMPUTATION_LIMIT', day: date, metrics };
      const next = boundary - date <= hmax ? boundary : date + hmax;
      if (next <= date) return { status: 'ABSORBED_DURATION', day: date, metrics };
      const h = next - date;
      metrics.maxCourant = Math.max(metrics.maxCourant, h * Math.max(...loss));
      const first = euler(stock, h);
      const second = euler(first, h).map((value, i) => 0.75 * stock[i] + 0.25 * value);
      const updated = euler(second, h).map((value, i) => (stock[i] + 2 * value) / 3);
      const mean = stock.map((value, i) => (value + first[i] + 4 * second[i]) / 6);
      const rate = shares.map(({ cell }, j) => enabled[j] ? harvest[j] * mean[cell] : 0);
      const flux = edges.map(({ from, to }, j) => outward[j][0] * mean[from] - outward[j][1] * mean[to]);
      const caught = captures.map((value, j) => value + h * rate[j]);
      const cumulativeFlux = integrated.map((value, j) => value + h * flux[j]);
      assert.ok(Number.isFinite(metrics.maxCourant) && metrics.maxCourant <= 1);
      assert.ok(rate.every(value => Number.isFinite(value) && value >= 0));
      assert.ok(updated.every(value => Number.isFinite(value) && value >= 0));
      assert.ok(caught.every((value, j) => Number.isFinite(value) && value >= captures[j]));
      metrics.steps++;
      metrics.transfers += 3 * (2 * ne + enabled.filter(Boolean).length);
      metrics.minStock = Math.min(metrics.minStock, ...updated);
      metrics.minDensity = Math.min(metrics.minDensity, ...updated.map((value, i) => value / area[i]));
      if (nf) {
        metrics.minRate = Math.min(metrics.minRate, ...rate);
        metrics.minCaptureIncrement = Math.min(metrics.minCaptureIncrement, ...caught.map((value, j) => value - captures[j]));
      }
      balance(updated, caught, cumulativeFlux);
      if (everyStep) steps.push({ start: date, end: next, stock: [...updated], rate, flux, enabled: [...enabled],
        captures: [...caught], diffusion: [...cumulativeFlux] });
      while (dates[sample] < next) {
        const observed = dates[sample++];
        const f = (observed - date) / h;
        const blend = (a, b) => a.map((value, i) => (1 - f) * value + f * b[i]);
        observe(observed, blend(stock, updated), blend(captures, caught), blend(integrated, cumulativeFlux));
      }
      [date, stock, captures, integrated] = [next, updated, caught, cumulativeFlux];
      if (date !== boundary) while (dates[sample] === date) observe(dates[sample++], stock, captures, integrated);
    }
    update(boundary);
    while (dates[sample] === date) observe(dates[sample++], stock, captures, integrated);
  }
  assert.equal(sample, dates.length, 'Missing observation');
  return { status: 'finished', metrics: { ...metrics, wallMs: performance.now() - began,
    heapUsedBytes: process.memoryUsage().heapUsed, finalBiomass: total(stock), finalCatch: total(captures) },
    samples, steps, scale };
}
