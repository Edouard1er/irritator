export function evaluate(coefficients, s) {
  return coefficients.reduceRight((value, coefficient) => value * s + coefficient, 0);
}

export function integral([a, b, c, d], s) {
  return s * evaluate([a, b / 2, c / 3, d / 4], s);
}

function criticalPoints([, b, c, d]) {
  if (!d) return c ? [-b / (2 * c)] : [];
  const discriminant = c * c - 3 * d * b;
  if (discriminant < 0) return [];
  const q = -c - (c < 0 ? -1 : 1) * Math.sqrt(discriminant);
  return q ? [q / (3 * d), b / q] : [0];
}

export function inspect(coefficients, left, right) {
  if (!coefficients.every(Number.isFinite)) return { finite: false };
  const points = [left, ...criticalPoints(coefficients).filter(x => left < x && x < right)
    .sort((a, b) => a - b), right];
  const values = points.map(s => evaluate(coefficients, s));
  if (!values.every(Number.isFinite)) return { finite: false };
  const roots = [];
  let firstNegative = values[0] < 0 ? left : null;
  for (let i = 1; i < points.length; i++) {
    const a = values[i - 1], b = values[i];
    let root = null;
    if (!a) root = points[i - 1];
    else if (!b) root = points[i];
    else if ((a < 0) !== (b < 0)) {
      let lo = points[i - 1], hi = points[i];
      for (let j = 0; j < 100; j++) {
        const mid = lo + (hi - lo) / 2;
        if (mid === lo || mid === hi) break;
        const v = evaluate(coefficients, mid);
        if ((v < 0) === (a < 0)) lo = mid;
        else hi = mid;
      }
      root = lo + (hi - lo) / 2;
    }
    if (root !== null && roots.at(-1) !== root) roots.push(root);
    if (b < 0 && firstNegative === null) firstNegative = root;
  }
  return { finite: true, minimum: Math.min(...values), maximum: Math.max(...values), firstNegative, roots };
}

export function deadline(state) {
  const { jet: [x, u, mu, pu], quantized: [q, mq, pq], quantum, sigma, origin, deadline: date } = state;
  if (!(sigma > 0 && Number.isFinite(date))) return null;
  const error = [(x - q) / quantum, (u - mq) / quantum, (mu - pq) / quantum, pu / quantum];
  // QSS3 starts inside the band. Search through twice the published duration
  // and partition the cubic by its critical points before solving each band.
  const roots = [-1, 1].flatMap(side => inspect([error[0] - side, ...error.slice(1)], 0, 2 * sigma)
    .roots.map(duration => ({ side, duration }))).sort((a, b) => a.duration - b.duration);
  const expected = roots[0];
  return { origin, date, sigma, consumedDuration: date - origin, error, roots,
    relativeDurationError: expected ? Math.abs(sigma / expected.duration - 1) : null,
    bandResidual: Math.abs(Math.abs(evaluate(error, sigma)) - 1),
    consumedBandResidual: Math.abs(Math.abs(evaluate(error, date - origin)) - 1) };
}
