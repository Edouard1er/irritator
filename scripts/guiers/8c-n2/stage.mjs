import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [root, out, git] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const base = {
  'lib/include/irritator/core.hpp': 'a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4',
  'lib/include/irritator/io.hpp': '7f2709bf2799ad8745a7245554b0fda7fd29b52d143e16115e6a22bd7c4d81ca',
  'lib/include/irritator/helpers.hpp': '4f3cebddc445de738dd744fc8758d577fa210a9c62fdd77595cc45fe20dfcf52',
  'lib/src/json.cpp': '6627280ef44a071407e898a692285bf7dd323fa8bac7cd33dde9f73a9ec656ea',
  'lib/src/io.cpp': 'b6a0b81da8326274bcce3e459c31c0c680e9799ea776602be887fff5b20665a6',
  'lib/src/parameter.cpp': '3acf90a7d1dd9f583305905d15829f70aa09f0982f689ac6419229a75e6f671b',
};

function put(file, value) {
  const destination = join(out, file);
  const data = Buffer.from(value);
  if (existsSync(destination) && readFileSync(destination).equals(data)) return;
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, data);
}

const scratch = join(out, 'patch-input');
for (const [file, hash] of Object.entries(base)) {
  assert.equal(sha(join(root, file)), hash, `Unexpected base: ${file}`);
  mkdirSync(dirname(join(scratch, file)), { recursive: true });
  copyFileSync(join(root, file), join(scratch, file));
}
const patch = join(here, 'engine.patch');
execFileSync(git, ['-c', 'core.whitespace=-blank-at-eof,-blank-at-eol', 'apply', '--no-index', patch], {
  cwd: scratch, env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(scratch) }, stdio: 'inherit',
});
cpSync(join(root, 'lib'), join(out, 'lib'), { recursive: true, filter(source) {
  const file = source.slice(root.length + 1).replaceAll('\\', '/');
  if (!file || file === 'lib/CMakeLists.txt' || Object.hasOwn(base, file)) return file === 'lib';
  const target = join(out, file);
  return !existsSync(target) || !/\.[a-z]+$/i.test(file) || sha(source) !== sha(target);
} });
for (const file of Object.keys(base)) put(file, readFileSync(join(scratch, file)));
put('lib/include/irritator/n2-atom.hpp', readFileSync(join(here, 'atom.hpp')));
const lib = readFileSync(join(root, 'lib/CMakeLists.txt'), 'utf8');
put('lib/CMakeLists.txt', lib.replace('${CMAKE_SOURCE_DIR}/external/fmt/src/format.cc', `${root.replaceAll('\\', '/')}/external/fmt/src/format.cc`) +
  '\nset_property(SOURCE ${private_irritator_sources} APPEND PROPERTY OBJECT_DEPENDS\n' +
  '  "${CMAKE_CURRENT_SOURCE_DIR}/include/irritator/n2-atom.hpp")\n');

const mobility = join(root, 'web/engine/runner/guiers-mobility.cpp');
const source = readFileSync(mobility, 'utf8').replaceAll('\r\n', '\n');
const boundary = '    std::optional<guiers_coupled::graph> ecology;';
assert.equal(source.split(boundary).length, 2);
const extra = '#include "guiers-coupled.hpp"';
assert.equal(source.split(extra).length, 2);
const reserve = 'const auto added_models = config.model_budget();';
assert.equal(source.split(reserve).length, 2);
put('guiers-mobility.cpp', source.split(boundary)[0].replace(extra, `${extra}\n#include "harness.hpp"`)
  .replace(reserve, 'const auto added_models = 6 + 3 * nets;') +
  '    return run_n2(sim, config, request, end, net_ids, watches, net_watches, fleet.size(), started);\n}\n');
put('fingerprints.json', JSON.stringify({ base, patch: sha(patch), atom: sha(join(here, 'atom.hpp')),
  staged: Object.fromEntries(Object.keys(base).map(file => [file, sha(join(out, file))])),
  mobility: { base: sha(mobility), staged: sha(join(out, 'guiers-mobility.cpp')) },
  prototype: Object.fromEntries(['atom.cpp', 'state.hpp', 'main.cpp', 'harness.hpp', 'stage.mjs', 'CMakeLists.txt']
    .map(file => [file, sha(join(here, file))])) }, null, 2) + '\n');
