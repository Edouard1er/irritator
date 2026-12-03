import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dyadic, integerPolynomial, metrics, number, realRoots, value } from './oracle.mjs';

const out = resolve(process.argv[2] ?? 'build-qss7-v5');
const v4 = resolve(process.argv[3] ?? 'build-qss7-v4');
const json = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

const roots = json(resolve(v4, 'roots-precise.json')).evaluated;
const classifications = json(resolve(v4, 'factorial-roots.json'));
const input = roots.map(row => [row.mode, ...row.bits].join(' ')).join('\n') + '\n';
const replay = name => {
    const child = spawnSync(name, {input, encoding:'utf8', maxBuffer:4 << 20});
    assert.equal(child.status, 0, child.error?.message ?? child.stderr);
    return child.stdout.trim().split(/\r?\n/);
};
const t0 = replay(resolve(v4, 'roots-e3.exe'));
const t1 = replay(resolve(out, 'roots-t1.exe'));
assert.equal(t0.length, 10820);
assert.equal(t1.length, t0.length);
const decode = raw => number(BigInt(`0x${raw}`));
const rootDifferences = t1.flatMap((row, i) => {
    if (row === t0[i]) return [];
    const {id, mode, bits} = roots[i];
    const v4Category = classifications.cases[i].category;
    const [p, a, b, quantum, , error] = bits.map(decode);
    const sign = Math.sign(p);
    const gap = quantum - sign * error;
    const poly = integerPolynomial([-gap, sign*b, sign*a, Math.abs(p)], [3n,3n,3n,1n]);
    const [root] = realRoots(poly).positive;
    const sigma = decode(t0[i].split(' ')[1]);
    const result = metrics(poly, root, sigma);
    const normalized = result.normalizedResidual;
    const residualG = 2 * normalized / (1 - Math.sign(Number(value(poly, dyadic(sigma)))) * normalized);
    assert.equal(mode, 't');
    assert.equal(v4Category, 'restored');
    assert.equal(row.split(' ')[0], '1');
    assert(result.insideBracket && sigma < 2 ** -1022 && residualG > 32 * Number.EPSILON,
        'Unexplained change in v4 root campaign');
    return [{index:i, id, mode, input:bits, v4Category, t0:t0[i], t1:row,
        relativeRootError:result.relative, residualG, adjacent:true}];
});
const consumption = json(resolve(out, 'consumption-oracle.json'));
const previousConsumption = json(resolve(v4, 'consumption-oracle.json'));
assert.equal(consumption.cases, 1535);
assert.deepEqual(consumption, previousConsumption, 'Consumption classifications changed');

const traces = json(resolve(out, 'traces/summary.json'));
const priorTraces = json(resolve(v4, 'traces/summary.json'));
for (const [i, trace] of traces.entries()) {
    const fields = ['events','messages','qssStates','physicalSteps','positivity','maxMicrosteps'];
    assert(trace.sameTrace, 'Control transition interfered with the physical trace');
    for (const field of fields) assert.deepEqual(trace[field], priorTraces[i][field], `T0 trace ${field}`);
}

const parity = {};
for (const scenario of ['pure','logistic']) for (const dt of ['1','0.1']) {
    const key = `native-${scenario}-${dt}`;
    const candidate = json(resolve(out, `t1/native/${key}.json`));
    const previous = json(resolve(v4, `p2-e3/native/${key}.json`));
    const baseline = json(resolve(v4, `p0/native/${key}.json`));
    const instrumented = json(resolve(out, `t0-audit/native/${key}.json`));
    const trace = json(resolve(out, `traces/port-${scenario}-${dt}.json`));
    for (const other of [previous, instrumented, trace])
        assert.deepEqual(candidate.observations, other.observations, key);
    const counters = ['physicalSteps','physicalTransitions','controlSteps','controlTransitions','replies'];
    for (const counter of counters) assert.equal(candidate.observationProvenance[counter],
        previous.observationProvenance[counter], `${key} ${counter}`);
    const httpPath = resolve(out, `t1/http-replay/${key}.json`);
    if (existsSync(httpPath)) {
        const http = json(httpPath);
        for (const field of ['observations','observationSources','observationProvenance','configuration',
            'steps','couplingCount','nativeModelCount','densityGains','nativeInstances'])
            assert.deepEqual(http[field], candidate[field], `${key} ${field}`);
    }
    let samples = 0, differingFromP0 = 0;
    for (const [channel, series] of Object.entries(candidate.observations)) {
        samples += series.length;
        for (let i = 0; i < series.length; ++i)
            if (!Object.is(series[i], baseline.observations[channel][i])) ++differingFromP0;
    }
    parity[key] = {samples, differingFromP0, identicalToT0:true, identicalToInstrumented:true,
        httpCompared:existsSync(httpPath), ...Object.fromEntries(counters.map(key => [key, candidate.observationProvenance[key]]))};
}
const data = {roots: t0.length, rootCategories:classifications.stats, rootDifferences,
    consumption: {cases:consumption.cases, historicalAnomalies:consumption.anomalies.length}, traces, parity};
writeFileSync(resolve(out, 'verification.json'), JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify({roots:data.roots, rootDifferences, consumption:data.consumption, parity}, null, 2));
