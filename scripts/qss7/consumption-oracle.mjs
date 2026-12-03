import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dyadic, hex, integerPolynomial, maxBits, metrics, number, realRoots } from './oracle.mjs';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const samples = [];
const add = (category, s, x, b, a, p, q = 0, mq = 0, pq = 0, dQ = 1) =>
    samples.push({category, input: [s, x, b, a, p, q, mq, pq, dQ]});
for (let k = -511; k <= 540; ++k) {
    const s = 2 ** k;
    const p = 1.5 * 2 ** (1 - 2*k);
    add(`cubic-range`, s, 0, 0, 0, p, 0, 0, 0, s);
    if (k % 16 === 0) add('signed-cubic-range', s, 0, 0, 0, -p, 0, 0, 0, s);
}
const wide = 2 ** 400;
const min = Number.MIN_VALUE;
add('opposite-large-terms', wide, 1, 2 ** 700, -(2 ** 701) / wide, 0, 1, 2 ** 700, -(2 ** 700) / wide);
add('near-cancellation', wide, 1, 2 ** 700, -(2 ** 301) * (1 - Number.EPSILON), 0);
add('genuine-overflow', wide, 0, 0, 0, 1);
add('tiny-cubic', 2 ** -200, 0, 0, 0, min);
add('subnormal-horner-divisor', 2 ** 350, 0, 0, 0, min);
add('zero-duration', 0, 1, 2, 3, Number.MAX_VALUE, 2, 3, Number.MAX_VALUE);
for (let k = -510; k <= 510; k += 10) {
    const s = 2 ** k, coefficient = 2 ** (-k);
    for (const sign of [-1, 1]) {
        add('external-quantized', s, 0, coefficient, -sign * coefficient,
            0, sign, coefficient, -sign * coefficient);
        add('underflow-and-signs', s, sign, 0, coefficient * min, -sign * coefficient * min,
            0, coefficient * min, coefficient * min);
    }
}

const input = samples.map(({input}) => input.map(hex).join(' ')).join('\n') + '\n';
const child = spawnSync(resolve(work, 'consumption-probe.exe'), {input, encoding: 'utf8', maxBuffer: 8 << 20});
assert.equal(child.status, 0, child.error?.message ?? child.stderr);
const outputs = child.stdout.trim().split(/\r?\n/);
assert.equal(outputs.length, samples.length);

const abs = n => n < 0n ? -n : n;
const align = (n, e, base) => n << BigInt(e - base);
function exact(s, terms, denominator = 1n) {
    const [ns, es] = dyadic(s);
    const scaled = terms.map(([coefficient, degree, factor = 1n]) => {
        const [n, e] = dyadic(coefficient);
        return [n * ns ** BigInt(degree) * factor, e + degree * es];
    }).filter(([n]) => n !== 0n);
    const e = Math.min(0, ...scaled.map(([,exponent]) => exponent));
    const values = scaled.map(([n, exponent]) => align(n, exponent, e));
    const n = values.reduce((a, b) => a + b, 0n);
    const sum = values.reduce((a, b) => a + abs(b), 0n);
    const diff = (m, f) => {
        const base = Math.min(e, f);
        return [align(n, e, base) - align(m * denominator, f, base), base];
    };
    function bracket() {
        if (n === 0n) return ['0', '0'];
        const gap = raw => {
            const [m, f] = dyadic(number(raw));
            return diff(n < 0n ? -m : m, f)[0] * (n < 0n ? -1n : 1n);
        };
        let low = 0n, high = maxBits;
        const end = gap(high);
        if (end >= 0n) return [high.toString(16), end === 0n ? high.toString(16) : 'inf'];
        while (high - low > 1n) {
            const mid = (high + low) >> 1n;
            const d = gap(mid);
            if (!d) return [mid.toString(16), mid.toString(16)];
            if (d > 0n) low = mid;
            else high = mid;
        }
        return [low.toString(16), high.toString(16)];
    }
    function check(v) {
        if (Number.isNaN(v)) return 'nan';
        const overflow = diff((n < 0n ? -1n : 1n) * ((1n << 54n) - 1n), 970)[0];
        const mustOverflow = n < 0n ? overflow <= 0n : overflow >= 0n;
        if (!Number.isFinite(v)) return mustOverflow && Math.sign(v) === (n < 0n ? -1 : 1) ? 'overflow' : 'spurious-overflow';
        if (mustOverflow) return 'missed-overflow';
        const [m, f] = dyadic(v);
        const [error, scale] = diff(m, f);
        if (!error) return 'exact';
        const [nearestLow] = bracket();
        if (!v && nearestLow !== '0') return 'lost-to-zero';
        if (sum === 0n) return 'bad';
        const enclosure = align(denominator, -1075, Math.min(-1075, scale));
        const delta = align(abs(error), scale, Math.min(-1075, scale));
        if (delta <= enclosure || (abs(error) << 46n) <= align(sum, e, scale)) return 'bounded';
        return 'bad';
    }
    return { check, bracket, sign: n < 0n ? -1 : n > 0n ? 1 : 0 };
}

const report = {counts: {}, anomalies: [], witnesses: []};
for (const [i, {category, input}] of samples.entries()) {
    const [s, x, b, a, p, q, mq, pq, dQ] = input;
    const [extStatus, intStatus, ...raw] = outputs[i].split(' ');
    const values = raw.map(token => number(BigInt('0x' + token)));
    const value = exact(s, [[x,0,6n],[b,1,6n],[a,2,3n],[p,3,2n]], 6n);
    const slope = exact(s, [[b,0],[a,1],[p,2]]);
    const curve = exact(s, [[a,0],[p,1,2n]]);
    const half = exact(s, [[a,0],[p,1,2n]], 2n);
    const references = [value, slope, curve, value, slope, curve, value, slope, curve, half,
        value, slope, curve, value, exact(s, [[q,0],[mq,1],[pq,2]]),
        exact(s, [[mq,0],[pq,1,2n]]), value, slope, curve, half, null,
        exact(s, [[p,3]], 3n), exact(s, [[a,2]], 2n)];
    const names = ['E0.X', 'E0.u', 'E0.mu', 'E1.X', 'E1.u', 'E1.mu', 'E2.X', 'E2.u', 'E2.mu', 'E2.pq',
        'E3.observe.X','E3.observe.u','E3.observe.mu','E3.external.X','E3.external.q','E3.external.mq',
        'E3.internal.X','E3.internal.u','E3.internal.mu','E3.internal.pq','E3.internal.sigma','E2.cubic','E2.quadratic'];
    const checks = Object.fromEntries(names.map((key, j) => {
        let result;
        if (j >= 16 && j <= 20 && +intStatus) result = 'diagnostic';
        else if (j === 20 && p !== 0) {
            const poly = integerPolynomial([-dQ, 0, 0, Math.abs(p)], [3n,3n,3n,1n]);
            const [root] = realRoots(poly).positive;
            const error = metrics(poly, root, values[j]);
            result = error?.insideBracket || error?.relative <= 32 * Number.EPSILON ? 'bounded' : 'bad';
        } else if (j === 20) result = values[j] === Infinity ? 'passive' : 'bad';
        else result = references[j].check(values[j]);
        const counts = report.counts[key] ??= {};
        counts[result] = (counts[result] ?? 0) + 1;
        return [key, result];
    }));
    const protect = ['nan','spurious-overflow','missed-overflow','lost-to-zero','bad'];
    const anomaly = Object.entries(checks).some(([key, result]) => key.startsWith('E3') && protect.includes(result));
    if (anomaly || category !== 'cubic-range' && i >= 1117 || category === 'cubic-range' && (s === wide || s === 1 / wide)) {
        const data = {category, input: input.map(hex), outputs: raw, extStatus, intStatus, checks,
            brackets: references.map(f => f ? {magnitude: f.bracket(), sign: f.sign} : null)};
        if (anomaly) report.anomalies.push(data);
        if (category === 'cubic-range' || !['underflow-and-signs','external-quantized'].includes(category))
            report.witnesses.push(data);
    }
}
report.cases = samples.length;
writeFileSync(resolve(work, 'consumption-oracle.json'), JSON.stringify(report, null, 2) + '\n');
console.log({cases: report.cases, counts: report.counts, anomalies: report.anomalies.length});
