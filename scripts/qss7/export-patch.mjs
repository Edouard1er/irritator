import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [work = 'build-qss7-v4', variant = 'p2-e3'] = process.argv.slice(2);
const patch = ['core.hpp', 'error.hpp'].map(file => {
    const path = `lib/include/irritator/${file}`;
    const original = `${work}/p0/source/${path}`;
    const experiment = `${work}/${variant}/source/${path}`;
    const git = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--no-color', '--', original, experiment],
        {encoding:'utf8'});
    assert.equal(git.status, 1, git.error?.message ?? git.stderr);
    return git.stdout.replaceAll(original, path).replaceAll(experiment, path);
}).join('');
writeFileSync(`${work}/qss7-${variant}.patch`, patch);
