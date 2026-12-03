import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { integerPolynomial, metrics, number, realRoots } from './oracle.mjs';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const p1 = JSON.parse(readFileSync(resolve(work, 'roots-precise.json')));
const outputs = ['e0', 'e3'].map(variant => {
    const input = p1.evaluated.map(c => [c.mode, ...c.bits].join(' ')).join('\n') + '\n';
    const child = spawnSync(resolve(work, `roots-${variant}.exe`), {input, encoding: 'utf8', maxBuffer: 4 << 20});
    assert.equal(child.status, 0, child.error?.message ?? child.stderr);
    return child.stdout.trim().split(/\r?\n/);
});
const read = token => number(BigInt('0x' + token));
const stats = {s: {}, t: {}};
const cases = [];
for (const [i, row] of p1.evaluated.entries()) {
    const [status, raw] = outputs[0][i].split(' ');
    const [status3, raw3] = outputs[1][i].split(' ');
    const [p, a, b, dQ, last, error] = row.bits.map(read);
    const result = read(raw);
    const initial = row.mode === 's' ? last : read(row.baselineBits);
    const domain = row.range !== undefined;
    let category = 'new-failure';
    let measured;
    if (domain) {
        const direction = p < 0 ? -1 : 1;
        const gap = dQ - direction * error;
        const poly = integerPolynomial([-gap, direction*b, direction*a, Math.abs(p)], [3n,3n,3n,1n]);
        const [root] = realRoots(poly).positive;
        measured = metrics(poly, root, result);
        const good = measured && (measured.insideBracket || measured.relative <= 32 * Number.EPSILON);
        if (initial > 0 && Number.isFinite(initial)) {
            if (Object.is(initial, result) && +status === 0)
                category = good && root.range === 'inside' ? 'positive-preserved' : 'finite-anomaly-preserved';
        } else if (+status === 0 && good && root.range === 'inside') {
            category = 'restored';
        } else if (+status !== 0 && (+row.status === 3 || root.range !== 'inside')) {
            category = 'expected-diagnostic';
        }
    } else if (row.baselineBits === raw && +status === 0) {
        category = 'out-of-domain';
    }
    let e3Category = 'same';
    if (raw !== raw3 || status !== status3) {
        const deadline = read(raw);
        const x = error + b * deadline + a * deadline * deadline + p * deadline * deadline * deadline / 3;
        // The machine-readable result retains these cases for exact follow-up.
        e3Category = +status === 0 && +status3 !== 0 && domain ? 'evaluation-diagnostic' : 'changed';
        if (e3Category === 'evaluation-diagnostic' && Number.isFinite(x))
            e3Category = 'evaluation-diagnostic-review';
    }
    const group = stats[row.mode];
    group[category] = (group[category] ?? 0) + 1;
    if (e3Category !== 'same') group[e3Category] = (group[e3Category] ?? 0) + 1;
    cases.push({id: row.id, category, e3Category, p1: row.resultBits, p0: row.baselineBits,
        e0: raw, e3: raw3, status: +status, status3: +status3, measured});
}
assert.equal(cases.length, 10820);
writeFileSync(resolve(work, 'factorial-roots.json'), JSON.stringify({stats, cases}, null, 2) + '\n');
console.log(stats);
