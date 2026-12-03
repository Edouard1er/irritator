import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bits, dyadic, hex, integerPolynomial, metrics, number, realRoots, refine, value } from './oracle.mjs';

const directory = new URL('./', import.meta.url);
const out = (file, data) =>
    writeFileSync(new URL(file, directory), JSON.stringify(data, null, 2) + '\n');
const seed = 0x137a2eb1;
let state = seed;
const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
};
const samples = [];
const add = (id, p, a, b, gap, mode = 's', last = Infinity, error = 0) =>
    samples.push({ id, mode, quantities: [p, a, b, gap, last, error] });
const min = Number.MIN_VALUE;
const max = Number.MAX_VALUE;
add('v2-counterexample', 3, .4375, 2 ** -600, 2 ** -100);
add('v2-counterexample-external', 3, .4375, 2 ** -600, 2 ** -100, 't');
add('c0132-rounded-jet', number(0x3f218a45c86b65a2n), number(0x3f5a32bb42473b91n),
    number(0x3f7e8486edf61961n), 33 * 2 ** -64);
add('c0234-rounded-jet', 0.002895284387063246, 0.029291145196001362, 0.30288487202877257,
    number(0x3f28cf3037a55095n) - (3.785792534651983 - 3.7856032544892586));
add('ordinary', 3, 1, 1, 3);
add('ordinary-keep-historical', 3, 1, 1, 3, 's', 1 - Number.EPSILON);
add('finite-incorrect-legacy', 3, 1, 1, 3, 's', 1.001);
add('near-lower-range', min, 0, 1, min);
add('towards-upper-range', min, 0, 0, max);
add('finite-very-large', min, 0, 0, 2 ** 900);
add('tiny-unrepresentable', max, max, max, min);
add('subnormal-root', min, 0, 2 ** 500, 7 * 2 ** -571);
add('subnormal-coefficients', min, 3 * min, 5 * min, 7 * min);
add('products-overflow', max, max, max, max);
add('products-underflow', min, min, min, min);
add('zero-signed', min, -0, -0, min);
add('wide-v2-bound', min, 2 ** -500, 2 ** -1000, 2 ** 800);
add('orientation-negative', -3, -1, -1, 3, 't');
add('nonfinite-input', 3, 1, NaN, 1, 't');
add('nonfinite-cubic', Infinity, 1, 1, 1, 't');
add('exact-contact', 3, 0, 1, 1, 't', Infinity, 1);
add('outside-band', 3, 0, 1, 1, 't', Infinity, 1.25);
add('stationary', 0, 0, 0, 1, 't');
add('linear', 0, -0, 2, 1, 't');
add('quadratic', 0, -1, 0, 1, 't');
add('zero-sigma-confluence', 3, 1, 1, 3, 't', 0);
add('multiple-positive', 3, -3, 3, 1, 't');
add('double-and-simple', 3, -1, -1, 1, 't');
add('almost-double-1', 3, -1, -1, 1 - Number.EPSILON, 't');
add('almost-double-2', 3, -1, -1, 1 + Number.EPSILON, 't');
add('three-real-roots-positive', 3, -7, 14, 8, 't');
add('mixed-sign-early-root', 3, -4, 1, 2, 't');
add('mixed-negative-cubic', -3, 4, -1, 2, 't');
add('almost-linear-cubic', min, 0, 2, 1, 't');
add('misleading-normalization', max, 2 ** 500, max, min, 't');
add('coefficient-mu-underflow', 3, min, min, 1, 't');

const pick = () => {
    const exponent = random() % 2047;
    const fraction = (BigInt(random() & 0xfffff) << 32n) | BigInt(random());
    return number((BigInt(exponent) << 52n) + fraction) || min;
};
for (let i = 0; i < 6144; i++) {
    const p = pick();
    const a = i % 7 ? pick() : 0;
    const b = i % 11 ? pick() : 0;
    const gap = pick();
    add('binary-scales-' + i, p, a, b, gap);
    if (i % 16 === 0 && a <= max / 2 && a * 2 / 2 === a)
        add('native-scales-' + i, p, a, b, gap, 't');
}
for (let i = 0; i < 4096; i++) {
    const s = 2 ** ((random() % 641) - 320) * (1 + random() / 2 ** 32);
    const p = 2 ** ((random() % 81) - 40);
    const gap = ((p * s / 3 + p) * s + p) * s;
    add('constructed-root-' + i, p, p, p, gap, 's', s);
}
for (let i = 0; i < 160; i++) {
    const roots = [-(1 + random() % 7), 1 + random() % 5, 1 + random() % 7];
    const [x, y, z] = roots;
    add('known-mixed-roots-' + i, 3, -(x + y + z), x*y + y*z + z*x,
        Math.abs(x*y*z), 't', Infinity, 0);
}

function run(name, cases) {
    const input = cases.map(s => [s.mode, ...s.quantities.map(hex)].join(' ')).join('\n') + '\n';
    const exec = spawnSync(fileURLToPath(new URL(name, directory)), {
        input, encoding: 'utf8', timeout: 120_000, maxBuffer: 4 * 1024 * 1024,
    });
    assert.equal(exec.status, 0, exec.error?.message ?? exec.stderr);
    const rows = exec.stdout.trim().split(/\r?\n/);
    assert.equal(rows.length, cases.length);
    return Object.fromEntries(cases.map(({id}, i) => {
        const [status, raw] = rows[i].split(' ');
        return [id, { status: Number(status), raw, result: number(BigInt('0x' + raw)) }];
    }));
}
const runtime = process.argv[2] ?? 'roots-probe.exe';
const label = process.argv[3] ?? 'precise';
const candidate = run(runtime, samples);
const reference = run('roots-base.exe', samples.filter(c => c.mode === 't'));
const evaluated = [];
const failures = [];
const unchangedOutsideScope = [];
const ambiguity = [];
let stability = 0;
for (const [i, sample] of samples.entries()) {
    const {id, mode, quantities} = sample;
    const [p, a, b, gap, last, error] = quantities;
    const {status, raw, result} = candidate[id];
    const row = { id, mode, bits: quantities.map(hex), status, resultBits: raw,
        baselineBits: reference[id]?.raw };
    const direction = p < 0 ? -1 : 1;
    const target = gap - direction * error;
    const domain = [p, a, b, gap, target].every(Number.isFinite) && p !== 0 &&
        a * direction >= 0 && b * direction >= 0 &&
        Math.abs(error) < gap && last !== 0 && Number.isFinite(a * 2);
    if (mode === 's' || domain) {
        const coefficients = integerPolynomial([-target, direction*b, direction*a, Math.abs(p)],
            [3n, 3n, 3n, 1n]);
        const [root] = realRoots(coefficients).positive;
        assert(root, id);
        row.range = root.range;
        row.lower = root.lower.toString(16);
        row.upper = root.upper?.toString(16);
        row.metrics = metrics(coefficients, root, result);
        if (i % 97 === 0 || i < 40) {
            const narrow = refine(root, 96);
            const wide = refine(root, 256);
            if (narrow && wide) {
                const scale = BigInt(narrow[2] - wide[2]);
                assert((narrow[0] << scale) <= wide[0] && (narrow[1] << scale) >= wide[1], id);
                stability++;
            }
        }
        const admissible = row.metrics &&
            (row.metrics.insideBracket || row.metrics.relative <= 32 * Number.EPSILON);
        let passes = false;
        if (status === 0) {
            passes = root.range === 'inside' && result > 0 && admissible;
        } else if (mode === 's' && status === 3) {
            // A range boundary may be undecidable inside the sign envelope.
            const endpoint = dyadic(root.lower <= 1n ? min : max);
            const evaluated = value(coefficients, endpoint);
            const magnitude = value(coefficients.map(c => c < 0n ? -c : c), endpoint);
            passes = ((evaluated < 0n ? -evaluated : evaluated) << 48n) <= magnitude;
            ambiguity.push(row);
        } else {
            passes = (mode === 't' && ['below', 'above', 'border'].includes(root.range)) ||
                (status === 1 && root.range === 'below') || (status === 2 && root.range === 'above');
        }
        if (!passes) failures.push(row);
    } else {
        if (quantities.slice(0, 4).every(Number.isFinite)) {
            const serial = root => ({lower: root.lower.toString(16),
                upper: root.upper?.toString(16), range: root.range});
            row.boundaries = [error-gap, error+gap].map(c => {
                const roots = realRoots(integerPolynomial([c,b,a,p], [3n,3n,3n,1n]));
                return { positive: roots.positive.map(serial), negative: roots.negative.map(serial),
                    zeros: roots.zeros, identicallyZero: roots.identicallyZero };
            });
        }
        unchangedOutsideScope.push(row);
        if (reference[id]?.raw !== raw || reference[id]?.status !== status) failures.push(row);
    }
    evaluated.push(row);
}
const statistics = { seed, label, samples: samples.length, failures: failures.length,
    unchangedOutsideScope: unchangedOutsideScope.length, precisionStability: stability,
    ambiguity: ambiguity.length, relativeMaximum: Math.max(...evaluated
        .filter(x => x.range === 'inside' && x.status === 0 &&
            x.metrics && !x.metrics.insideBracket).map(x => x.metrics.relative)),
    statuses: Object.groupBy(evaluated, r => r.mode + ':' + r.status),
};
statistics.statuses = Object.fromEntries(Object.entries(statistics.statuses)
    .map(([key, group]) => [key, group.length]));
out('roots-' + label + '.json', { statistics, evaluated });
out('failures-' + label + '.json', failures);
console.log(statistics);
if (failures.length) process.exitCode = 1;
