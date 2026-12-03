import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const read = path => JSON.parse(readFileSync(resolve(work, path), 'utf8').replace(/^\uFEFF/, ''));
const parity = [];
for (const scenario of ['pure','logistic']) for (const dt of ['1','0.1']) {
    const key = `native-${scenario}-${dt}`;
    const candidate = read(`p2-e3/native/${key}.json`);
    const rootOnly = read(`p2-e0/native/${key}.json`);
    const instrumented = read(`traces/port-${scenario}-${dt}.json`);
    assert.deepEqual(candidate.observations, rootOnly.observations, `factorial ${key}`);
    assert.deepEqual(candidate.observations, instrumented.observations, `trace ${key}`);
    const observations = Object.values(candidate.observations).reduce((sum, row) => sum + row.length, 0);
    assert.equal(candidate.observationProvenance.physicalSteps, instrumented.physicalSteps, key);
    const httpFile = `p2-e3/http-replay/${key}.json`;
    const http = existsSync(resolve(work, httpFile)) ? read(httpFile) : null;
    if (http) {
        for (const field of ['observations', 'observationSources', 'observationProvenance', 'configuration',
            'steps', 'couplingCount', 'nativeModelCount', 'densityGains', 'nativeInstances'])
            assert.deepEqual(http[field], candidate[field], `${key}/${field}`);
    }
    parity.push({key, observations, physicalSteps: instrumented.physicalSteps, equal: true, httpCompared: http !== null});
}
writeFileSync(resolve(work, 'parity.json'), JSON.stringify(parity, null, 2) + '\n');
console.log(parity);
