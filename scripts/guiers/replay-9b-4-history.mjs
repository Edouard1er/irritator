import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { spatialBench } from './verify-9b-2.mjs';

const out = resolve(process.argv[2] ?? 'build-graphe-9b-4');
const { launch, save } = spatialBench(out, { timeout: 90_000, retries: 1 });
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const historical = {
  '9b-2': ['fixtures-9b-2', 'lac-9b-2'],
  '9b-3': ['fixtures-9b-3', 'lac-9b-3'],
  '9b-4': ['fixtures-9b-4', 'lac-9b-4'],
  '10a': ['fixtures-10a', 'lac-10a'],
  '10b': ['fixtures-10b', 'lac-10b'],
  '10b-p': ['fixtures-10b-p', 'lac-10b-p', 'contrefactuels-10b-p'],
  '10c': ['fixtures', 'lac'],
};
const expectedCounts = { '9b-2': 33, '9b-3': 36, '9b-4': 20, '10a': 55, '10b': 44, '10b-p': 60, '10c': 39 };
const versions = process.argv[3] ? [process.argv[3]] : ['9b-2', '9b-3'];
function choiceWithoutTimings(choice) {
  if (!choice?.anticipation) return choice;
  const { constructionMs, initializationBagsMs, executionBagsMs, aggregationMs, selectionMs,
    ...anticipation } = choice.anticipation;
  if (!choice.prospectiveState) return { ...choice, anticipation };
  const { initializationMs, propagationAndReadMs, ...prospectiveState } = choice.prospectiveState;
  return { ...choice, anticipation, prospectiveState };
}
for (const version of versions) {
  const checked = [];
  for (const set of historical[version]) {
    const directory = resolve('build-graphe-' + version, set);
    for (const file of readdirSync(directory).filter(name => name.endsWith('-natif.json') ||
      (version === '10b' && name.startsWith('RED10-rejet-') && name.endsWith('.json')))) {
      const { request, status, data: expected } = read(resolve(directory, file));
      const actual = launch(request);
      assert.equal(actual.status, status, file);
      for (const field of ['error', 'emissions', 'netEmissions'])
        assert.deepEqual(actual.data[field], expected[field], file + '/' + field);
      assert.deepEqual(choiceWithoutTimings(actual.data.nativeSpatialChoice),
        choiceWithoutTimings(expected.nativeSpatialChoice), file + '/nativeSpatialChoice');
      if (!status) {
        for (const field of ['dates', 'cells', 'shares', 'flux', 'mass', 'recovery'])
          assert.deepEqual(actual.data.coupled[field], expected.coupled[field], file + '/coupled/' + field);
        for (const field of ['accounts', 'transactions', 'conditionalOperations', 'observations'])
          assert.deepEqual(actual.data.nativeEconomy[field], expected.nativeEconomy[field], file + '/nativeEconomy/' + field);
      }
      checked.push(set + '/' + file);
      console.log(version, checked.length, file);
    }
  }
  assert.equal(checked.length, expectedCounts[version]);
  save('concordance-' + version, { checked });
}
