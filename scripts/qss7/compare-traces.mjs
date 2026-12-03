import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { integerPolynomial, metrics, realRoots } from './oracle.mjs';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
function binary64(s) {
    if (s === 'inf' || s === '-inf') return s === 'inf' ? Infinity : -Infinity;
    if (s.includes('nan')) return NaN;
    const match = /^(-?)0x([\da-f]+)(?:\.([\da-f]+))?p([+-]?\d+)$/i.exec(s);
    assert(match, s);
    const [, sign, whole, fract = '', exponent] = match;
    const fraction = Number.parseInt(whole + fract, 16) * 2 ** (-4 * fract.length);
    return (sign ? -fraction : fraction) * 2 ** Number(exponent);
}
const state = fields => Object.fromEntries(['X', 'q', 'u', 'mu', 'pu', 'mq', 'pq', 'dQ',
    'sigma', 'origin', 'deadline'].map((key, i) => [key, fields[i]]));
function trace(path) {
    const rows = [], paths = new Map();
    for (const record of readFileSync(path, 'utf8').split(/\r?\n/)) {
        const [kind, ...f] = record.split(' ');
        if (kind === 'P') {
            const first = f[0].indexOf('/');
            paths.set(f[0].slice(0, first), f[0].slice(first + 1));
        } else if (kind === 'T') {
            const [date, id, type, last, scheduled] = f;
            rows.push({date, id, path: paths.get(id), type, last, scheduled});
        } else if (kind === 'B') {
            Object.assign(rows.at(-1), {transition: f[0], before: state(f.slice(1)), messages: []});
        } else if (kind === 'M') {
            rows.at(-1).messages.push({port: +f[0], jet: f.slice(1)});
        } else if (kind === 'R') {
            const [historical, selected, ...fields] = f;
            rows.at(-1).root = {historical, selected, ...state(fields)};
        } else if (kind === 'A') {
            rows.at(-1).after = state(f);
        }
    }
    return rows;
}

function rootCheck({X, q, u, mu, pu, mq, pq, dQ, historical, selected}) {
    const [x, quantized, b0, a0, cubic, bq, aq, quantum] =
        [X, q, u, mu, pu, mq, pq, dQ].map(binary64);
    const direction = Math.sign(cubic);
    const a = direction * (a0 / 2 - aq), b = direction * (b0 - bq);
    const gap = quantum - direction * (x - quantized);
    assert(a >= 0 && b >= 0 && gap > 0 && Math.abs(x - quantized) < quantum);
    const polynomial = integerPolynomial([-gap, b, a, Math.abs(cubic)], [3n, 3n, 3n, 1n]);
    const [root] = realRoots(polynomial).positive;
    return {coefficients: {p: Math.abs(cubic), a, b, gap},
        bracket: {lowerBits: root.lower.toString(16), upperBits: root.upper.toString(16)},
        historical: metrics(polynomial, root, binary64(historical)),
        corrected: metrics(polynomial, root, binary64(selected))};
}

const comparison = {};
for (const scenario of ['pure', 'logistic']) {
    const [baseline, v3] = ['trace-p0', 'trace-p1'].map(v => trace(resolve(work, v, `${scenario}.trace`)));
    assert(baseline.length && v3.length);
    const first = baseline.findIndex((row, i) => JSON.stringify(row) !== JSON.stringify(v3[i]));
    assert(first >= 0 && v3[first].root, `${scenario}: no traced correction`);
    const a = baseline[first], b = v3[first];
    const {root: root0, after: after0, ...pre0} = a;
    const {root: root1, after: after1, ...pre1} = b;
    assert.deepEqual(pre0, pre1);
    assert.equal(root0.historical, root1.historical);
    assert.notEqual(root0.selected, root1.selected);
    assert(pre0.path?.endsWith('/B'), pre0.path);
    const scheduling = baseline.findIndex((row, i) => i > first &&
        (row.date !== v3[i]?.date || row.id !== v3[i]?.id));
    const order = baseline.findIndex((row, i) => i > first && row.id !== v3[i]?.id);
    const messages = baseline.findIndex((row, i) => i > first && row.id === v3[i]?.id &&
        JSON.stringify(row.messages) !== JSON.stringify(v3[i]?.messages));
    const sample = [a, b].map(row => row.after.deadline);
    const reason = Number.isFinite(binary64(root0.historical)) && binary64(root0.historical) > 0
        ? 'finite-positive-replaced' : 'deadline-restored';
    const ordinal = index => index < 0 ? null : index + 1;
    const pair = index => index < 0 ? null : {historical: baseline[index], v3: v3[index]};
    comparison[scenario] = {ordinals: {firstDifference: first + 1,
        firstDatedTransitionChange: ordinal(scheduling), firstDifferentAtom: ordinal(order),
        firstDifferentMessagesOnSameAtom: ordinal(messages)},
        reason, before: pre0, historical: {root: root0, after: after0}, v3: {root: root1, after: after1},
        oracle: rootCheck(root1), absoluteDateChanged: sample[0] !== sample[1],
        subsequent: pair(scheduling), changedAtom: pair(order), changedMessages: pair(messages)};
    console.log(scenario, comparison[scenario].ordinals, reason, pre0.path, pre0.date, sample);
}
writeFileSync(resolve(work, '6d-first-divergences.json'), JSON.stringify(comparison, null, 2) + '\n');
