import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const env = {...process.env, IRRITATOR_GUIERS_7A_BIS:'1', IRRITATOR_SPATIAL_NATIVE_OBSERVATION:'1'};
const fields = ['historical','historicalCubic','robust','searches','replaced','restored','diagnostics','scaled',
    'legacySamples','legacyNs','robustSamples','robustNs','verificationSamples','verificationNs'];
const rows = {};
for (const scenario of ['pure','logistic']) for (const dt of ['1','0.1']) {
    const file = resolve(work, `../build-graphe-7a-bis/campaign/${scenario}-qrho-0.001/grid-${dt}/request.json`);
    for (const variant of ['p0','p1','p2-e0','p2-e3']) {
        const exe = resolve(work, 'profile', variant, 'irritator-runner.exe');
        const child = spawnSync(exe, ['--graph-generic'], {input:readFileSync(file), env, maxBuffer: 40 << 20});
        assert.equal(child.status, 0, `${variant}/${scenario}/${dt}: ${child.error?.message ?? child.stderr}`);
        const key = `native-${scenario}-${dt}`;
        const normal = JSON.parse(readFileSync(resolve(work, variant, 'native', key + '.json')));
        const probed = JSON.parse(child.stdout);
        assert.deepEqual(probed.observations, normal.observations, `${variant}/${key}`);
        const line = child.stderr.toString().split(/\r?\n/).find(row => row.startsWith('QSS7 profile '));
        assert(line, child.stderr.toString());
        const counters = line.slice('QSS7 profile '.length).split(' ').map(Number);
        assert.equal(counters.length, fields.length);
        rows[`${variant}/${key}`] = Object.fromEntries(fields.map((name, i) => [name, counters[i]]));
    }
}
writeFileSync(resolve(work, 'profile.json'), JSON.stringify(rows, null, 2) + '\n');
