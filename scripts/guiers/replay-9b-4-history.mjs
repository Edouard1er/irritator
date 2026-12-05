import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { spatialBench } from './verify-9b-2.mjs';

const out = resolve(process.argv[2] ?? 'build-graphe-9b-4');
const { launch, save } = spatialBench(out);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const historical = {
  '9b-2': ['fixtures-9b-2', 'lac-9b-2'],
  '9b-3': ['fixtures-9b-3', 'lac-9b-3'],
  '9b-4': ['fixtures-9b-4', 'lac-9b-4'],
};
const versions = process.argv[3] ? [process.argv[3]] : ['9b-2', '9b-3'];
function choiceWithoutTimings(choice) {
  if (!choice?.anticipation) return choice;
  const { provenance, experiments } = choice.anticipation;
  return { ...choice, anticipation: { provenance, experiments } };
}
for (const version of versions) {
  const checked = [];
  for (const set of historical[version]) {
    const directory = resolve('build-graphe-' + version, set);
    for (const file of readdirSync(directory).filter(name => name.endsWith('-natif.json'))) {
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
  if (version === '9b-2') assert.equal(checked.length, 33);
  save('concordance-' + version, { checked });
}
