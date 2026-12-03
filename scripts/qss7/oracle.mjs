// Exact dyadic coefficients and polynomial signs. A Sturm chain gives the
// number of distinct real roots in any interval with dyadic endpoints.
const buffer = new DataView(new ArrayBuffer(8));
export const maxBits = 0x7fefffffffffffffn;
export function bits(value) {
    buffer.setFloat64(0, value);
    return buffer.getBigUint64(0);
}
export function number(raw) {
    buffer.setBigUint64(0, raw);
    return buffer.getFloat64(0);
}
export const hex = value => bits(value).toString(16).padStart(16, '0');
export function dyadic(value) {
    const raw = bits(value);
    const exponent = Number((raw >> 52n) & 2047n);
    if (exponent === 2047) throw new RangeError('nonfinite coefficient');
    const mantissa = (raw & 0xfffffffffffffn) + (exponent ? 1n << 52n : 0n);
    return [raw >> 63n ? -mantissa : mantissa, exponent ? exponent - 1075 : -1074];
}
export function integerPolynomial(coefficients, multipliers = []) {
    const terms = coefficients.map(dyadic);
    const exponent = Math.min(...terms.filter(([n]) => n !== 0n).map(([, e]) => e));
    return trim(terms.map(([n, e], i) =>
        n === 0n ? 0n : (n * (multipliers[i] ?? 1n)) << BigInt(e - exponent)));
}
const trim = p => {
    while (p.at(-1) === 0n) p.pop();
    return p;
};
const abs = v => v < 0n ? -v : v;
const sign = v => v < 0n ? -1 : v > 0n ? 1 : 0;
const gcd = (a, b) => b === 0n ? abs(a) : gcd(b, a % b);
const primitive = p => {
    const divisor = p.reduce(gcd, 0n);
    return divisor === 0n ? p : p.map(x => x / divisor);
};
const derivative = p => p.slice(1).map((v, i) => v * BigInt(i + 1));
function remainder(p, divisor) {
    let r = p.slice();
    const leading = divisor.at(-1);
    while (r.length >= divisor.length) {
        const shift = r.length - divisor.length;
        const factor = r.at(-1) * BigInt(sign(leading));
        r = r.map(x => x * abs(leading));
        divisor.forEach((v, i) => { r[i + shift] -= factor * v; });
        r = primitive(trim(r));
    }
    return r;
}
function divide(p, divisor) {
    const r = p.slice();
    const quotient = Array(p.length - divisor.length + 1).fill(0n);
    const leading = divisor.at(-1);
    while (r.length >= divisor.length) {
        const shift = r.length - divisor.length;
        if (r.at(-1) % leading) throw new Error('nonintegral square-free quotient');
        const factor = r.at(-1) / leading;
        quotient[shift] = factor;
        divisor.forEach((v, i) => { r[i + shift] -= factor * v; });
        trim(r);
    }
    if (r.length) throw new Error('nonexact square-free quotient');
    return quotient;
}
function chain(p) {
    const polynomials = [p, primitive(derivative(p))];
    while (polynomials.at(-1).length > 1) {
        const r = remainder(polynomials.at(-2), polynomials.at(-1));
        if (!r.length) return chain(divide(primitive(p), polynomials.at(-1)));
        polynomials.push(r.map(x => -x));
    }
    return polynomials;
}
export function value(p, [n, e]) {
    if (!p.length) return 0n;
    if (e >= 0) {
        const x = n << BigInt(e);
        return p.reduceRight((v, a) => v * x + a, 0n);
    }
    let total = p.at(-1);
    for (let i = p.length - 2; i >= 0; i--)
        total = total * n + (p[i] << BigInt(-e * (p.length - 1 - i)));
    return total;
}
function variations(sequence) {
    let previous = 0;
    let count = 0;
    for (const current of sequence.filter(Boolean)) {
        if (previous && previous !== current) count++;
        previous = current;
    }
    return count;
}
function positiveCounter(p) {
    if (p.length <= 1) return { total: 0, at: () => 0 };
    if (p[0] < 0n && p.slice(1).every(x => x >= 0n))
        return { total: 1, at: x => Number(value(p, x) >= 0n), exact: x => value(p, x) === 0n };
    const sturm = chain(p);
    const start = variations(sturm.map(q => sign(q[0])));
    return {
        total: start - variations(sturm.map(q => sign(q.at(-1)))),
        at: x => start - variations(sturm.map(q => sign(value(q, x)))),
        exact: x => value(p, x) === 0n,
    };
}
function bracket(counter, index) {
    const reached = raw => counter.at(dyadic(number(raw))) >= index;
    if (!reached(maxBits)) return { range: 'above', lower: maxBits, upper: null };
    let low = 0n;
    let high = maxBits;
    while (high - low > 1n) {
        const middle = (low + high) >> 1n;
        if (reached(middle)) high = middle;
        else low = middle;
    }
    let range = 'inside';
    if (high === 1n) {
        const [n, e] = dyadic(number(high));
        // For simple and repeated roots, isolate relative to the exact endpoint.
        range = counter.exact([n, e]) ? 'border' : 'below';
    }
    return { range, lower: low, upper: high };
}
export function realRoots(original) {
    let p = original.slice();
    let zeros = 0;
    while (p.length > 1 && p[0] === 0n) { zeros++; p.shift(); }
    const positive = positiveCounter(p);
    const negative = positiveCounter(p.map((v, i) => i % 2 ? -v : v));
    const roots = counter => Array.from({ length: counter.total }, (_, i) => {
        const index = i + 1;
        return { ...bracket(counter, index), counter, index };
    });
    return { positive: roots(positive), negative: roots(negative), zeros,
        identicallyZero: !p.length };
}
export function refine(root, precision) {
    if (root.upper === null) return null;
    const [left, le] = dyadic(number(root.lower));
    const [right, re] = dyadic(number(root.upper));
    const exponent = Math.min(le, re) - precision;
    let lo = left << BigInt(le - exponent);
    let hi = right << BigInt(re - exponent);
    while (hi - lo > 1n) {
        const mid = (lo + hi) >> 1n;
        if (root.counter.at([mid, exponent]) >= root.index) hi = mid;
        else lo = mid;
    }
    return [lo, hi, exponent];
}
export function metrics(p, root, candidate, precision = 96) {
    const refined = refine(root, precision);
    if (!refined || !Number.isFinite(candidate)) return null;
    const [lo, hi, exponent] = refined;
    const [n, e] = dyadic(candidate);
    const common = Math.min(exponent, e);
    const midpoint = (lo + hi) << BigInt(exponent - common);
    const delta = abs((n << BigInt(e - common + 1)) - midpoint);
    const magnitude = delta.toString(2).length;
    const shift = Math.max(0, magnitude - 53);
    const mantissa = Number(delta >> BigInt(shift)) / 2 ** (magnitude - shift - 1);
    const exponentOfError = common + magnitude - 2;
    const absolute = exponentOfError < -1074
        ? (mantissa * 2 ** (exponentOfError + 1074)) * Number.MIN_VALUE
        : mantissa * 2 ** exponentOfError;
    const relative = ratio(delta, midpoint);
    const scale = p.map(abs);
    const normalizedResidual = ratio(abs(value(p, [n, e])), value(scale, [n, e]));
    const raw = bits(candidate);
    const ulpOffset = raw - root.upper;
    return {
        absolute, relative, normalizedResidual,
        absoluteDyadic: [delta.toString(), common - 1],
        ulpFromUpper: abs(ulpOffset) <= BigInt(Number.MAX_SAFE_INTEGER)
            ? Number(ulpOffset) : ulpOffset.toString(),
        insideBracket: raw >= root.lower && raw <= root.upper,
    };
}
function ratio(n, d) {
    if (!n) return 0;
    if (!d) return null;
    const ln = n.toString(2).length;
    const ld = d.toString(2).length;
    const sn = Math.max(0, ln - 53);
    const sd = Math.max(0, ld - 53);
    return Number(n >> BigInt(sn)) / Number(d >> BigInt(sd)) * 2 ** (sn - sd);
}
