import { deadline, evaluate, inspect, integral } from './polynomials.mjs';
import { reference } from '../verify_experiment_8c.mjs';

function intervalValues(states, day) {
  return Object.fromEntries(Object.values(states).map(state => [state.name, evaluate(state.jet, day - state.origin)]));
}

export function analyzeTrace(config, rows, events) {
  const { cells, shares, edges } = config.ecology;
  const states = Object.fromEntries(rows[0].states.map(row => [row.name, row]));
  const ranges = {}, firstNegative = {}, allDeadlines = [];
  const flux = edges.map(() => 0);
  const minCaptureDerivative = shares.map(() => 0);
  let maxCaptureDerivativeError = 0, maxBalanceDerivative = 0;
  const points = [];
  let previous = 0, transitions = 0, messages = 0, sameDate = 0, maxSameDate = 0;
  let referenceError, firstStock, firstDensity, firstRate, intervals = 0;
  const scales = cells.map(row => row.initialBiomassKg);
  for (let k = 0; k < cells.length; k++) {
    for (const { from, to, conductance } of edges) if (conductance > 0)
      scales[from] = scales[to] = Math.max(scales[from], scales[to]);
  }
  function review(left, right) {
    if (!(right > left)) return;
    intervals++;
    for (const state of Object.values(states)) {
      const { name, origin, jet } = state;
      const observed = inspect(jet, left - origin, right - origin);
      if (!observed.finite) throw new Error('Non-finite jet: ' + name);
      ranges[name] ??= { min: Infinity, max: -Infinity };
      ranges[name].min = Math.min(ranges[name].min, observed.minimum);
      ranges[name].max = Math.max(ranges[name].max, observed.maximum);
      if (observed.firstNegative === null || name in firstNegative) continue;
      firstNegative[name] = { day: origin + observed.firstNegative, left, right, minimum: observed.minimum, state };
      if (name.startsWith('rho')) firstDensity ??= firstNegative[name];
      if (name.startsWith('H')) firstRate ??= firstNegative[name];
      if (name.startsWith('B')) firstStock ??= firstNegative[name];
    }
    const before = intervalValues(states, left);
    const after = intervalValues(states, right);
    const shifted = ({ origin, jet }) => {
      const s = left - origin;
      const [, b, c, d] = jet;
      return [evaluate(jet, s), evaluate([b, 2 * c, 3 * d], s), c + 3 * d * s, d];
    };
    const derivative = state => {
      const [, b, c, d] = shifted(state);
      return [b, 2 * c, 3 * d, 0];
    };
    const combine = (a, b, sign) => a.map((value, i) => value + sign * b[i]);
    const magnitude = coefficients => {
      const range = inspect(coefficients, 0, right - left);
      return Math.max(Math.abs(range.minimum), Math.abs(range.maximum));
    };
    const balances = cells.map((_, i) => derivative(states['B' + i]));
    for (const [i, { cell }] of shares.entries()) {
      const delayed = derivative(states['C' + i]);
      minCaptureDerivative[i] = Math.min(minCaptureDerivative[i], inspect(delayed, 0, right - left).minimum);
      maxCaptureDerivativeError = Math.max(maxCaptureDerivativeError, magnitude(combine(delayed, shifted(states['H' + i]), -1)));
      balances[cell] = combine(balances[cell], delayed, 1);
    }
    points.push({ date: left, after: before, diffusion: [...flux] });
    for (const [i, { from, to }] of edges.entries()) {
      const polynomial = shifted(states['F' + i]);
      flux[i] += integral(polynomial, right - left);
      balances[from] = combine(balances[from], polynomial, 1);
      balances[to] = combine(balances[to], polynomial, -1);
    }
    maxBalanceDerivative = Math.max(maxBalanceDerivative, ...balances.map(magnitude));
    points.push({ date: right, before: after, diffusion: [...flux] });
  }
  for (const row of rows.slice(1)) {
    if (row.date < previous) throw new Error('Native date moved backwards');
    review(previous, row.date);
    sameDate = row.date === previous ? sameDate + 1 : 1;
    maxSameDate = Math.max(maxSameDate, sameDate);
    previous = row.date;
    if (row.referenceError && !referenceError)
      referenceError = { day: row.date, step: row.step, ...row.referenceError };
    if (!row.step) break;
    transitions += row.transitions;
    messages += row.messages.length;
    for (const state of row.states) {
      states[state.name] = state;
      if (state.name.startsWith('B')) {
        const check = deadline(state);
        if (check) allDeadlines.push({ name: state.name, step: row.step, ...check });
      }
    }
  }
  if (rows.at(-1).status === 'finished')
    points.push({ date: config.endDay, after: intervalValues(states, config.endDay), diffusion: [...flux] });
  const expected = reference(config.ecology, events, points.map(point => point.date));
  const errors = { biomass: 0, densityPhysical: 0, densityServed: 0, catch: 0, biomassRelative: 0,
    densityServedRelative: 0, local: 0, mass: 0, maxLocalScaled: 0, maxErrorRatio: 0 };
  const initialMass = cells.reduce((sum, row) => sum + row.initialBiomassKg, 0);
  const last = shares.map(() => 0);
  const minimumIncrements = shares.map(() => 0);
  for (const [j, point] of points.entries()) {
    const values = point.after ?? point.before;
    const target = expected[j];
    let total = 0;
    const local = Array.from({ length: cells.length }, () => 0);
    function trajectory(actual, exact, scale, key, relativeKey) {
      const deviation = Math.abs(actual - exact);
      errors[key] = Math.max(errors[key], deviation);
      if (relativeKey && exact > 1e-4 * scale) errors[relativeKey] = Math.max(errors[relativeKey], deviation / exact);
      const tolerance = 1e-5 * scale + (exact >= 1e-4 * scale ? 1e-3 * exact : 0);
      errors.maxErrorRatio = Math.max(errors.maxErrorRatio, tolerance ? deviation / tolerance : deviation === 0 ? 0 : Infinity);
    }
    for (const [i, cell] of cells.entries()) {
      const b = values['B' + i];
      total += b;
      local[i] += b - cell.initialBiomassKg;
      trajectory(b, target[i], scales[i], 'biomass', 'biomassRelative');
      trajectory(b / cell.areaKm2, target[i] / cell.areaKm2, scales[i] / cell.areaKm2, 'densityPhysical');
      trajectory(values['rho' + i], target[i] / cell.areaKm2, scales[i] / cell.areaKm2, 'densityServed', 'densityServedRelative');
    }
    for (const [i, row] of shares.entries()) {
      const c = values['C' + i];
      trajectory(c, target[cells.length + i], scales[row.cell], 'catch');
      local[row.cell] += c;
      total += c;
      minimumIncrements[i] = Math.min(minimumIncrements[i], c - last[i]);
      last[i] = c;
    }
    for (const [i, { from, to }] of edges.entries()) {
      local[from] += point.diffusion[i];
      local[to] -= point.diffusion[i];
    }
    errors.mass = Math.max(errors.mass, Math.abs(total - initialMass));
    for (const [i, residual] of local.entries()) {
      errors.local = Math.max(errors.local, Math.abs(residual));
      errors.maxLocalScaled = Math.max(errors.maxLocalScaled, scales[i] ? Math.abs(residual) / scales[i] :
        residual === 0 ? 0 : Infinity);
    }
  }
  const significant = Object.entries(ranges).filter(([name, range]) => {
    const kind = name.replace(/\d+$/, ''), index = Number(name.match(/\d+$/)[0]);
    const scale = kind === 'B' ? scales[index] : kind === 'rho' ? scales[index] / cells[index].areaKm2
      : kind === 'H' ? scales[shares[index].cell] / cells[shares[index].cell].areaKm2 * shares[index].beta * shares[index].lengthKm
        : null;
    return scale !== null && range.min < -64 * Number.EPSILON * scale;
  }).map(([name]) => name);
  const initialPhysicalViolation = [firstDensity, firstRate, firstStock].filter(Boolean).sort((a, b) => a.day - b.day)[0];
  const firstDay = firstDensity?.left;
  return { status: referenceError ? 'rejected' : rows.at(-1).status, traceStatus: rows.at(-1).status,
    referenceError, ranges, firstNegative, firstDensity, firstRate, firstStock,
    initialPhysicalViolation, significant, errors, minimumIncrements, minCaptureDerivative,
    maxCaptureDerivativeError, maxBalanceDerivative, intervals, transitions, messages, maxSameDate,
    microsteps: rows.length - 2, models: rows[0].topology.length, connections: rows[0].connections + config.trips.length,
    deadlinesAtFirstNegativeJet: firstDay === undefined ? [] : allDeadlines.filter(row => row.origin === firstDay),
    maximumDeadlineResidual: Math.max(0, ...allDeadlines.map(row => row.bandResidual)),
    maximumRelativeDeadlineError: Math.max(0, ...allDeadlines.map(row => row.relativeDurationError ?? 0)),
    missingDeadlineRoots: allDeadlines.filter(row => !row.roots.length).length,
    absorbedDeadlines: allDeadlines.filter(row => row.consumedDuration === 0).length };
}
