import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dyadic, hex, number, bits } from './oracle.mjs';

const abs = n => n < 0n ? -n : n;
const length = n => abs(n).toString(2).length;
const align = (n, e, base) => n << BigInt(e - base);
const negate = ([n, e]) => [-n, e];
const sum = (...terms) => {
    const e = Math.min(...terms.map(([, exponent]) => exponent));
    return [terms.reduce((n, [m, f]) => n + align(m, f, e), 0n), e];
};
const minus = (lhs, rhs) => sum(lhs, negate(rhs));
const times = ([n, e], [m, f]) => [n * m, e + f];
const multiple = ([n, e], factor) => [n * factor, e];
const magnitude = ([n, e]) => [abs(n), e];
const ratio = ([n, e], [m, f]) => {
    if (!m) return null;
    if (!n) return 0;
    const ns = Math.max(0, length(n) - 53), ms = Math.max(0, length(m) - 53);
    return Math.sign(Number(n)) * Math.sign(Number(m)) *
        (Number(abs(n) >> BigInt(ns)) / Number(abs(m) >> BigInt(ms))) * 2 ** (e - f + ns - ms);
};

// Independent binary64 encoding from the exact significand. No floating
// addition, subtraction or conversion enters the rounding decision.
function round([n, e]) {
    if (!n) return 0;
    const sign = n < 0n ? 1n << 63n : 0n;
    n = abs(n);
    const unit = Math.max(-1074, e + length(n) - 53);
    const shift = unit - e;
    let m = n << BigInt(Math.max(0, -shift));
    if (shift > 0) {
        m = n >> BigInt(shift);
        const remainder = n - (m << BigInt(shift));
        const midpoint = 1n << BigInt(shift - 1);
        if (remainder > midpoint || (remainder === midpoint && (m & 1n))) ++m;
    }
    if (!m) return number(sign);
    const exponent = unit + length(m) - 1;
    if (exponent > 1023) return number(sign | 0x7ff0000000000000n);
    if (exponent < -1022) return number(sign | m);
    const mantissa = m >> BigInt(length(m) - 53);
    return number(sign | (BigInt(exponent + 1023) << 52n) | (mantissa & 0xfffffffffffffn));
}

function fromC(text) {
    if (['inf', '+inf', '-inf'].includes(text)) return text === '-inf' ? -Infinity : Infinity;
    const match = /^(-?)0x([\da-f]+)\.([\da-f]+)p([+-]?\d+)$/i.exec(text);
    assert(match, text);
    const [, sign, integer, fraction, exponent] = match;
    return round([BigInt(`0x${integer}${fraction}`) * (sign ? -1n : 1n),
        Number(exponent) - 4 * fraction.length]);
}

const jsonDyadic = ([n, e]) => [n.toString(), e];
const same = (actual, expected, description) => assert.equal(hex(actual), hex(expected), description);
const power = ([n, e], degree) => [n ** BigInt(degree), e * degree];
const term = (coefficient, s, degree, factor = 1n) => multiple(times(dyadic(coefficient), power(s, degree)), factor);
const crossing3 = (s, p, a, b) => sum(term(p, s, 3), term(a, s, 2, 3n), term(b, s, 1, 3n));

function jet(s, {x, u, mu, p, q, mq, pq}) {
    return {
        // X is in sixths to keep the exact cubic and quadratic coefficients.
        X: [sum(term(x, s, 0, 6n), term(u, s, 1, 6n), term(mu, s, 2, 3n), term(p, s, 3, 2n)), 6n],
        u: [sum(term(u, s, 0), term(mu, s, 1), term(p, s, 2)), 1n],
        mu: [sum(term(mu, s, 0), term(p, s, 1, 2n)), 1n],
        q: [sum(term(q, s, 0), term(mq, s, 1), term(pq, s, 2)), 1n],
        mq: [sum(term(mq, s, 0), term(pq, s, 1, 2n)), 1n],
        pq: [dyadic(pq), 1n],
    };
}

function evaluate(input) {
    const {origin, sigma, p, a, b, g, quantum} = input;
    const s = dyadic(sigma), o = dyadic(origin);
    const deadline = round(sum(o, s));
    if (!Number.isFinite(deadline)) return {deadline: hex(deadline), classification: 'nonfinite-date'};
    const h = minus(dyadic(deadline), o);
    const delta = minus(h, s);
    const timeRatio = ratio(h, s);
    const roundedElapsed = round(h);
    const target = multiple(dyadic(g), 3n);
    const residualS = minus(crossing3(s, Math.abs(p), a, b), target);
    const residualH = minus(crossing3(h, Math.abs(p), a, b), target);
    const rootResidualG = ratio(magnitude(residualS), target);
    const residualG = ratio(magnitude(residualH), target);
    const residualQ = ratio(magnitude(residualH), multiple(dyadic(quantum), 3n));
    const fs = sum(residualS, target);
    const fh = sum(residualH, target);
    const actualDistortion = ratio(magnitude(minus(fh, fs)), fs);
    const cubeBound = timeRatio === null || timeRatio < .5 || timeRatio > 2
        ? null : Math.abs(timeRatio - 1) * (timeRatio * timeRatio + timeRatio + 1);
    if (s[0] && h[0] > 0n) {
        // Exact comparison of |F(h)-F(s)|/F(s) to |h³-s³|/s³.
        assert(minus(times(magnitude(minus(fh, fs)), power(s, 3)),
            times(fs, magnitude(minus(power(h, 3), power(s, 3)))))[0] <= 0n, 'cubic bound');
    }
    const left = jet(s, input), right = jet(h, input);
    const differences = Object.fromEntries(Object.keys(left).map(key => {
        const [l, divisor] = left[key];
        const [r] = right[key];
        const diff = minus(r, l);
        return [key, {relativeTime: jsonDyadic(l), calendarTime: jsonDyadic(r),
            difference: jsonDyadic(diff), divisor: Number(divisor),
            absoluteDifference: ratio(magnitude(diff), [divisor, 0])}];
    }));
    const classification = !sigma ? 'legacy-zero' : h[0] <= 0n ? 'absorbed' :
        rootResidualG > 32 * Number.EPSILON || residualG > 1 / 16 || residualQ > 1 / 1024
            ? 'crossing-distortion' : 'crossing-admissible';
    return {deadline: hex(deadline), elapsed: hex(roundedElapsed), exactElapsed: jsonDyadic(h),
        delta: jsonDyadic(delta), durationRelativeError: ratio(magnitude(delta), s), timeRatio,
        residualS: jsonDyadic(residualS), residualH: jsonDyadic(residualH), residualDivisor: 3,
        rootResidualG, residualG, residualQ, actualDistortion, cubeBound, jet: differences, classification};
}

const out = resolve(process.argv[2] ?? 'build-qss7-v5');
const keys = ['origin','sigma','nativeDeadline','nativeElapsed','ulp','x','u','mu','p','q','mq','pq','g','quantum','a','b'];
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
const stat = values => {
    const sorted = values.toSorted((a, b) => a - b);
    return Object.fromEntries([['min', 0], ['median', .5], ['p95', .95], ['max', 1]]
        .map(([name, percentile]) => [name, sorted[Math.ceil((sorted.length - 1) * percentile)] ?? null]));
};
const audit = {};
const raw = {};
for (const scenario of ['pure-1','pure-0.1','logistic-1','logistic-0.1']) {
    const log = read(resolve(out, `t0-audit/native/native-${scenario}.stderr.txt`));
    const cells = Object.fromEntries(log.filter(x => x.startsWith('CELL ')).map(row => {
        const [, ptr, name] = row.split(' ');
        const slash = name.indexOf('/');
        assert(slash > 0, row);
        return [ptr, [name.slice(0, slash), name.slice(slash)]];
    }));
    const cases = log.filter(x => x.startsWith('CAL ')).map((row, index) => {
        const [, ptr, kind, status, ns, ...values] = row.split(' ');
        assert.equal(values.length, keys.length);
        const input = Object.fromEntries(keys.map((name, i) => [name, fromC(values[i])]));
        const data = evaluate(input);
        assert.equal(data.deadline, hex(input.nativeDeadline));
        assert.equal(data.elapsed, hex(input.nativeElapsed));
        assert.equal(data.classification, 'crossing-admissible', row);
        assert.equal(+status, 0, row);
        assert(cells[ptr], row);
        return {index, cell: cells[ptr][0], path: cells[ptr][1], kind, nativeStatus: +status,
            elapsedCheckNs: +ns, input: Object.fromEntries(keys.map(key => [key, hex(input[key])])), ...data};
    });
    assert.equal(cases.length, scenario.startsWith('pure') ? 0 : 164);
    raw[scenario] = cases;
    audit[scenario] = {
        checks: cases.length,
        uniqueCells: new Set(cases.map(c => c.cell)).size,
        accepted: cases.filter(c => c.nativeStatus === 0).length,
        restored: cases.filter(c => c.kind === 'restored').length,
        checkNs: stat(cases.map(c => c.elapsedCheckNs)),
        timeRelative: stat(cases.map(c => c.durationRelativeError)),
        rootResidualG: stat(cases.map(c => c.rootResidualG)),
        residualG: stat(cases.map(c => c.residualG)), residualQ: stat(cases.map(c => c.residualQ)),
        cubicBound: stat(cases.map(c => c.cubeBound)),
        jetDifference: Object.fromEntries(['X','u','mu','q','mq','pq'].map(key => [key,
            stat(cases.map(c => c.jet[key].absoluteDifference))])),
        named: cases.filter(c => ['C0132','C0234'].includes(c.cell)).map(c => ({
            index: c.index, cell: c.cell, path: c.path, ...c.input, timeRatio: c.timeRatio,
            rootResidualG: c.rootResidualG, residualG: c.residualG, residualQ: c.residualQ,
        })),
    };
}
const stable = rows => rows.map(({elapsedCheckNs, ...row}) => row);
assert.deepEqual(stable(raw['logistic-1']), stable(raw['logistic-0.1']));
writeFileSync(resolve(out, 'restorations-v5.json'), JSON.stringify(raw, null, 2) + '\n');
const tsvKeys = ['cell','path','kind','nativeStatus', ...keys];
const tsv = stable(raw['logistic-1']).map(row => tsvKeys.map(key => row[key] ?? row.input[key]).join('\t'));
writeFileSync(resolve(out, 'restorations-v5.tsv'), [tsvKeys.join('\t'), ...tsv].join('\n') + '\n');

const matrix = [];
function add(label, origin, sigma, p, a, b, g, quantum = g) {
    matrix.push({label, origin, sigma, p, a, b, g, quantum, x:quantum-g, u:b, mu:2*a, q:0, mq:0, pq:0});
}
const min = Number.MIN_VALUE, max = Number.MAX_VALUE;
for (const origin of [0, min, 2 ** -1022, 2 ** -348, 2 ** -9, 1, 2 ** 53]) {
    const ulp = number(bits(origin) + 1n) - origin;
    for (const parity of [0n, 1n]) {
        const t = number(bits(origin) + parity);
        for (const factor of [0, .25, .5 - Number.EPSILON / 2, .5,
            .5 + Number.EPSILON / 2, .75, 1, 1.25, 1.5, 2, 3, 1024, 4096]) {
            const s = factor * ulp;
            if (factor !== 0 && s === 0) continue;
            add(`linear ${hex(t)} ×${factor}`, t, s, 0, 0, 1, s || min);
        }
    }
}
for (const t of [2 ** -348, 2 ** -9, 1, 2 ** 53]) {
    const prev = number(bits(t) - 1n);
    const s = t - prev;
    add('exponent boundary', prev, s, 0, 0, 1, s);
}
add('calendar counterexample', 2 ** -348, .75 * 2 ** -400, 3 * 2 ** 800, 0, 0, 27 / 64 * 2 ** -400);
add('historical absorption at 2^-9', 2 ** -9, 2 ** -63, 0, 0, 1, 2 ** -63);
add('historical tie at 2^53', 2 ** 53, 1, 0, 0, 1, 1);
add('largest finite', number(bits(max) - 1n), 2 ** 971, 0, 0, 1, 2 ** 971);
add('largest absorbed', max, 2 ** 969, 0, 0, 1, 2 ** 969);
add('overflow tie', max, 2 ** 970, 0, 0, 1, 2 ** 970);
add('overflow', max, 2 ** 971, 0, 0, 1, 2 ** 971);
add('inexact subtraction', -(2 ** -61), 2 ** -9, 0, 0, 1, 2 ** -9);
add('quadratic exact', 2 ** -9, 2 ** -57, 0, 1, 0, 2 ** -114);
add('quadratic distortion', 2 ** -9, .75 * 2 ** -61, 0, 1, 0, 9 / 16 * 2 ** -122);
const gapForJet = (127 / 4) ** 3 * 2 ** -400;
add('quantum budget binds', 2 ** -348, (127 / 4) * 2 ** -400, 3 * 2 ** 800, 0, 0, gapForJet);
add('jet budget binds', 2 ** -348, (127 / 4) * 2 ** -400, 3 * 2 ** 800, 0, 0, gapForJet, 64 * gapForJet);
add('admissible non-identical durations', 2 ** -9, 4096.25 * 2 ** -61, 0, 0, 1, 4096.25 * 2 ** -61);
for (const k of [-400, 400]) add(`extreme ${k}`, 0, 2 ** k, 3 * 2 ** (-2*k), 0, 0, 2 ** k);

function replay(name, args = [], input) {
    const child = spawnSync(resolve(out, `${name}.exe`), args, {input, encoding:'utf8'});
    assert.equal(child.status, 0, child.error?.message ?? `${child.stderr}\n${child.stdout}`);
    return child.stdout.trim().split(/\r?\n/);
}
const t1 = replay('calendar-t1');
const t0 = replay('calendar-t0');
const [, dateCode, distortionCode] = t1[0].split(' ').map(Number);
const matrixRows = replay('calendar-t1', ['matrix'], matrix.map(row =>
    ['origin','sigma','p','a','b','g','quantum'].map(key => hex(row[key])).join(' ')).join('\n') + '\n');
assert.equal(matrixRows.length, matrix.length);
const matrixProof = matrix.map((input, i) => {
    const [status, rawDate, rawElapsed, rawHistory] = matrixRows[i].split(' ');
    const native = token => number(BigInt(`0x${token}`));
    const result = evaluate(input);
    if (input.label === 'jet budget binds') {
        assert.equal(result.classification, 'crossing-admissible');
        const slope = result.jet.u;
        const operands = [slope.difference, slope.calendarTime].map(([n,e]) => [BigInt(n), e]);
        assert(ratio(magnitude(operands[0]), magnitude(operands[1])) > 1/1024);
        result.classification = 'jet-distortion';
    }
    assert.equal(hex(native(rawDate)), result.deadline, input.label);
    if (result.elapsed) assert.equal(hex(native(rawElapsed)), result.elapsed, input.label);
    if (!input.sigma) same(native(rawHistory), input.origin, 'historical microstep');
    assert.equal(+status, result.classification === 'crossing-admissible' ? 0 :
        ['crossing-distortion','jet-distortion'].includes(result.classification) ? distortionCode : dateCode,
    input.label);
    return {label: input.label, input: Object.fromEntries(Object.entries(input).slice(1).map(([k,v]) => [k,hex(v)])),
        status: +status, calendarHistory: hex(native(rawHistory)), ...result};
});

const witness = matrixProof.find(row => row.label === 'calendar counterexample');
assert.equal(witness.timeRatio, 4/3);
assert(Math.abs(witness.actualDistortion - (64/27 - 1)) < 4 * Number.EPSILON);
function vector(line) { return line.split(' ').slice(1).map(fromC); }
function covers(actual, [numerator, denominator], epsilon = 32 * Number.EPSILON) {
    const error = minus(multiple(dyadic(actual), denominator), numerator);
    return Math.abs(ratio(error, numerator) ?? Number(error[0] !== 0n)) <= epsilon;
}
const scheduled = vector(t0[2]);
const left = vector(t0[3]), emitted = vector(t0[4]), consumed = vector(t0[5]);
const coefs = {x:scheduled[0], q:scheduled[1], u:scheduled[2], mu:scheduled[3], p:scheduled[4], mq:scheduled[5], pq:scheduled[6]};
const bySigma = jet(dyadic(scheduled[7]), coefs);
const byDate = jet(minus(dyadic(scheduled[9]), dyadic(scheduled[8])), coefs);
const half = ([n, d]) => [n, d * 2n];
for (const [i, key] of ['X','u','mu'].entries()) {
    assert(covers(left[i], byDate[key]));
    assert(covers(emitted[i], i === 2 ? half(bySigma[key]) : bySigma[key]));
    assert(covers(consumed[[0,2,3][i]], bySigma[key]));
}
same(consumed[0], consumed[1], 'quantized reset');
same(vector(t0[6])[1], consumed[0], 'closed date observes consumed state');
const byStatus = Object.groupBy(matrixProof, row => row.classification);
const fixtures = {};
for (const line of read(resolve(out, 'witness-t1.log'))) {
    const [label, phase, status, ...state] = line.split(' ');
    if (!['C0132', 'C0234'].includes(label) || phase !== 'external') continue;
    assert.equal(+status, 0);
    const [x, q, u, mu, p, mq, pq, quantum, sigma, origin, nativeDeadline] = state.map(fromC);
    const a = round(minus([dyadic(mu)[0], dyadic(mu)[1] - 1], dyadic(pq)));
    const b = round(minus(dyadic(u), dyadic(mq)));
    const g = round(minus(dyadic(quantum), dyadic(round(minus(dyadic(x), dyadic(q))))));
    const result = evaluate({x, q, u, mu, p, mq, pq, quantum, sigma, origin, a, b, g});
    assert.equal(result.deadline, hex(nativeDeadline));
    assert.equal(result.classification, 'crossing-admissible');
    fixtures[label] = {sigma: hex(sigma), g: hex(g), quantum: hex(quantum), ...result};
}
assert.equal(Object.keys(fixtures).length, 2);
const summary = {audit, matrix: Object.fromEntries(Object.entries(byStatus).map(([k,rows]) => [k,rows.length])),
    witness: {relative: hex(scheduled[7]), date: hex(scheduled[9]), left: left.map(hex),
        emitted: emitted.map(hex), consumed: consumed.map(hex), exactCrossing: witness}, fixtures, t0, t1};
writeFileSync(resolve(out, 'calendar-matrix.json'), JSON.stringify(matrixProof, null, 2) + '\n');
writeFileSync(resolve(out, 'calendar-oracle.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify({audit, matrix: summary.matrix, witness: summary.witness}, null, 2));
