import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [out = 'build-qss7-v5', t0 = 'build-qss7-v4/p2-e3/source'] = process.argv.slice(2);
const t1 = `${out}/t1/source`;
function patch(base) {
    return ['core.hpp', 'error.hpp'].map(file => {
        const path = `lib/include/irritator/${file}`;
        const before = base ? `${base}/${path}` : path;
        const after = `${t1}/${path}`;
        const result = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--no-color',
            '--', before, after], {encoding:'utf8'});
        assert.equal(result.status, 1, result.error?.message ?? result.stderr);
        return result.stdout.replaceAll(`a/${before}`, `a/${path}`).replaceAll(`b/${after}`, `b/${path}`);
    }).join('');
}
writeFileSync(`${out}/qss7-v5-t1.patch`, patch());
writeFileSync(`${out}/qss7-v5-t1-from-p2-e3.patch`, patch(t0));
