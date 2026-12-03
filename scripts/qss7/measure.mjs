import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const repeats = Number(process.argv[3] ?? 10);
assert(Number.isInteger(repeats) && repeats >= 0);
const base = resolve(work, '..');
const defaults = {
    p0: resolve(work, 'p0/runner/irritator-runner.exe'),
    p1: resolve(base, 'build-qss7-v3/runner/irritator-runner.exe'),
    'p2-e0': resolve(work, 'p2-e0/runner/irritator-runner.exe'),
    'p2-e3': resolve(work, 'p2-e3/runner/irritator-runner.exe'),
};
const namedRunners = process.argv.slice(4);
const runners = namedRunners.length ? Object.fromEntries(namedRunners.map(entry => {
    const separator = entry.indexOf('=');
    assert(separator > 0, `Expected name=runner, got ${entry}`);
    return [entry.slice(0, separator), resolve(entry.slice(separator + 1))];
})) : defaults;
const inputs = Object.fromEntries(['pure', 'logistic'].flatMap(scenario => ['1', '0.1'].map(dt => [
    `native-${scenario}-${dt}`, readFileSync(resolve(base,
        `build-graphe-7a-bis/campaign/${scenario}-qrho-0.001/grid-${dt}/request.json`)),
])));
const timing = ['generationMs','loadMs','initializationMs','simulationMs','collectionMs','serializationMs','processWallMs'];
const data = [];
const variants = Object.keys(runners);
const env = {...process.env, IRRITATOR_GUIERS_7A_BIS:'1', IRRITATOR_SPATIAL_NATIVE_OBSERVATION:'1'};
for (let repeat = 0; repeat <= repeats; ++repeat) {
    const scenarios = Object.keys(inputs);
    if (repeat % 2) scenarios.reverse();
    for (const [scenarioIndex, key] of scenarios.entries()) {
        const offset = (repeat + scenarioIndex) % variants.length;
        const rotated = variants.slice(offset).concat(variants.slice(0, offset));
        for (const variant of rotated) {
            const start = performance.now();
            const child = spawnSync(runners[variant], ['--graph-generic'], {
                input: inputs[key], env, maxBuffer: 40 << 20, timeout: 180000,
            });
            const processWallMs = performance.now() - start;
            if (repeat === 0) {
                const dest = namedRunners.length ? resolve(work, 'benchmark-warmup', variant)
                    : resolve(work, variant, 'native');
                mkdirSync(dest, {recursive:true});
                writeFileSync(resolve(dest, key + '.json'), child.stdout ?? '');
                writeFileSync(resolve(dest, key + '.stderr.txt'), child.stderr ?? '');
            }
            assert.equal(child.status, 0, `${variant} ${key}: ${child.error?.message ?? child.stderr}`);
            const result = JSON.parse(child.stdout);
            assert.equal(result.status, 'completed', `${variant} ${key}`);
            const parts = Object.fromEntries(timing.slice(0,-1).map(metric => [metric, result[metric]]));
            const {physicalSteps, physicalTransitions, controlTransitions} = result.observationProvenance;
            data.push({repeat, variant, key, ...parts, processWallMs, physicalSteps, physicalTransitions, controlTransitions});
        }
    }
    writeFileSync(resolve(work, 'performance-raw.json'), JSON.stringify(data, null, 2) + '\n');
    console.log(`Tour ${repeat}/${repeats}`);
}
const median = a => {
    const sorted = [...a].sort((x,y) => x-y);
    const middle = sorted.length >> 1;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const statistics = {};
for (const variant of variants) for (const key of Object.keys(inputs)) {
    const rows = data.filter(row => row.variant === variant && row.key === key && row.repeat > 0);
    if (!rows.length) continue;
    statistics[`${variant}/${key}`] = Object.fromEntries(timing.filter(metric => rows.every(row => Number.isFinite(row[metric])))
        .map(metric => {
            const a = rows.map(row => row[metric]);
            const m = median(a);
            return [metric, {n:a.length, median:m, min:Math.min(...a), max:Math.max(...a),
                mad:median(a.map(x => Math.abs(x-m)))}];
        }));
}
writeFileSync(resolve(work, 'performance.json'), JSON.stringify(statistics, null, 2) + '\n');
