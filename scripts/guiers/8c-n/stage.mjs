import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [source, build] = process.argv.slice(2);
function stage(file, edits) {
  let original = readFileSync(join(source, file), 'utf8').replaceAll('\r\n', '\n');
  for (const [anchor, replacement] of edits) {
    assert.equal(original.split(anchor).length, 2, file + ' · unexpected trace anchor: ' + anchor);
    original = original.replace(anchor, () => replacement);
  }
  writeFileSync(join(build, file), original);
}

stage('guiers-coupled.hpp', [['private:\n    struct checked_segment',
  'private:\n    friend class trace;\n    struct checked_segment']]);
const include = '#include "guiers-coupled.hpp"';
const initialize = '    if (ecology) ecology->start();';
stage('guiers-mobility.cpp', [
  [include, include + '\n#include "trace.hpp"'],
  ['number(input, "quantumDensity", 0.001, 0.1)', 'number(input, "quantumDensity", 1e-6, 0.1)'],
  [initialize, initialize + '\n    return guiers_coupled::trace(*ecology, net_ids).run();'],
]);
