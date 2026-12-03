import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hex } from './oracle.mjs';

const work = resolve(process.argv[2] ?? 'build-qss7-v4');
const seed = 0x7956ba11;
let state = seed;
function random() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
}
const input = Array.from({length: 512}, () => [0.125 + 2 * random(),
    ...Array.from({length: 4}, () => 4 * random() - 2), 0, 0, 0, 1]);
const child = spawnSync(resolve(work, 'consumption-probe.exe'), {encoding:'utf8',
    input:input.map(row => row.map(hex).join(' ')).join('\n') + '\n'});
assert.equal(child.status, 0, child.stderr);
const rows = child.stdout.trim().split(/\r?\n/);
assert.equal(rows.length, input.length);
const diff = [0,0,0];
const witness = [];
for (const [i, row] of rows.entries()) {
    const historical = row.split(' ').slice(2,5);
    const horner = row.split(' ').slice(5,8);
    for (let j = 0; j < diff.length; ++j) if (historical[j] !== horner[j]) ++diff[j];
    if (historical[0] !== horner[0] && witness.length < 5)
        witness.push({input:input[i].map(hex), E0:historical, E1:horner});
}
const report = {seed, cases:input.length, differences:{X:diff[0], u:diff[1], mu:diff[2]}, witness};
writeFileSync(resolve(work, 'horner-ordinary.json'), JSON.stringify(report, null, 2) + '\n');
console.log(report.differences);
