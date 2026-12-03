import { integerPolynomial, metrics, number, realRoots } from '../../qss7/oracle.mjs';
import { evaluate, inspect } from './polynomials.mjs';

export function exactBandRoots(state) {
  const [x, u, v] = state.jet;
  const [q, q1, q2] = state.quantized;
  return [-1, 1].flatMap(side => {
    const polynomial = integerPolynomial([x - q - side * state.quantum, u - q1, v - q2, state.derivative[2]],
      [3n, 3n, 3n, 1n]);
    return realRoots(polynomial).positive.map(root => ({
      side, lower: number(root.lower), upper: number(root.upper), ...metrics(polynomial, root, state.sigma),
    }));
  }).sort((a, b) => a.lower - b.lower);
}

// Scalar QSS3 feedback with independent Sturm roots. Rebuild q from the
// left-hand Taylor jet at publication, then close the same-date feedback.
export function scalarFeedback(end, k, initial, policy) {
  let time = 0, published = [initial, 0, 0];
  const rows = [];
  let firstNegative = null, minStock = initial, minQuantized = initial, changes = 0;
  let previousQuantum;
  while (time < end && rows.length < 500_000) {
    const [x, q1, q2] = published;
    const [u, mu, pu] = published.map(value => -k * value);
    const stock = [x, u, mu / 2, pu / 3];
    const quantum = policy(x);
    if (!(quantum > 0 && Number.isFinite(quantum))) {
      return { status: 'INVALID_QUANTUM', time, rows, firstNegative, minStock, minQuantized, changes };
    }
    if (previousQuantum !== undefined && quantum !== previousQuantum) changes++;
    previousQuantum = quantum;
    const roots = exactBandRoots({ jet: stock, quantized: published, quantum, derivative: [u, mu, pu], sigma: 0 });
    const duration = roots[0]?.upper ?? Infinity;
    const next = Math.min(end, time + duration);
    if (!(next > time)) return { status: 'ABSORBED_DURATION', time, rows, firstNegative, minStock, minQuantized, changes };
    const h = next - time;
    const rangeQ = inspect([...published, 0], 0, h);
    if (rangeQ.firstNegative !== null) firstNegative ??= time + rangeQ.firstNegative;
    minQuantized = Math.min(minQuantized, rangeQ.minimum);
    minStock = Math.min(minStock, inspect(stock, 0, h).minimum);
    rows.push({ time, next, quantum, published, stock, leftCaptureDensity: initial - x });
    published = [evaluate(stock, h), evaluate([u, mu, pu], h), mu / 2 + pu * h];
    time = next;
  }
  return { status: time === end ? 'finished' : 'COMPUTATION_LIMIT', time, rows, firstNegative, minStock,
    minQuantized, changes, finalDensity: published[0] };
}
