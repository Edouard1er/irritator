import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const repeats = Number(process.argv[3] ?? 10);
assert(Number.isInteger(repeats) && repeats > 0);
process.env.IRRITATOR_RUNNER = process.argv[4] ? resolve(process.argv[4]) :
    resolve(work, 'p2-e3/runner/irritator-runner.exe');
process.env.IRRITATOR_GUIERS_7A_BIS = '1';
process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1';
const api = resolve(work, '../build-qss7-v3/api/apps/api/src/app.js');
const {buildApp} = await import(pathToFileURL(api).href);
const app = buildApp();
const rows = [];
const cases = await Promise.all(['pure','logistic'].flatMap(scenario => ['1','0.1'].map(async dt => {
    const path = resolve(work, `../build-graphe-7a-bis/campaign/${scenario}-qrho-0.001/grid-${dt}/request.json`);
    return [`${scenario}/${dt}`, await readFile(path)];
})));
const median = values => {
    const x = [...values].sort((a,b) => a-b);
    return (x[Math.floor((x.length - 1) / 2)] + x[Math.floor(x.length / 2)]) / 2;
};
try {
    const base = await app.listen({host:'127.0.0.1',port:0});
    for (let repeat = 0; repeat <= repeats; ++repeat) {
        for (const [key, body] of repeat % 2 ? [...cases].reverse() : cases) {
            const start = performance.now();
            const response = await fetch(`${base}/api/v2/graph-generic/run`, {
                method:'POST', headers:{'content-type':'application/json'}, body,
            });
            const received = await response.arrayBuffer();
            const httpMs = performance.now() - start;
            assert.equal(response.status, 200, Buffer.from(received).toString().slice(0,300));
            const {simulationMs, collectionMs, serializationMs} = JSON.parse(Buffer.from(received));
            const serverJsonMs = Number(/json;dur=([\d.]+)/.exec(response.headers.get('server-timing'))?.[1]);
            rows.push({key, repeat, httpMs, simulationMs, collectionMs, serializationMs, serverJsonMs,
                bytes:received.byteLength});
        }
        const statistics = {};
        for (const [key] of cases) {
            const found = rows.filter(row => row.key === key && row.repeat > 0);
            if (!found.length) continue;
            statistics[key] = Object.fromEntries(['httpMs','serverJsonMs','serializationMs'].map(metric => {
                const values = found.map(row => row[metric]);
                const m = median(values);
                return [metric, {n:values.length, median:m, min:Math.min(...values), max:Math.max(...values),
                    mad:median(values.map(x => Math.abs(x-m)))}];
            }));
        }
        await writeFile(resolve(work, 'performance-http.json'), JSON.stringify({statistics, rows}, null, 2) + '\n');
        console.log(`Tour HTTP ${repeat}/${repeats}`);
    }
} finally {
    await app.close();
}
