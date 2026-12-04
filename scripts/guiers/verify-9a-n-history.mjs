import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'build-graphe-9a-n');
const read = (base, file) => JSON.parse(readFileSync(resolve(base, file + '.json'), 'utf8'));

function scientific(value) {
  if (Array.isArray(value)) return value.map(scientific);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== 'runId' && key !== 'engineSha256' && !/(?:Ms|bytes)$/i.test(key))
    .map(([key, row]) => [key, scientific(row)]));
  return value;
}

const actual = read(out, 'replay-7c/daily-http');
const historical = read('build-graphe-9a/non-regression', 'replay-7c/daily-http');
const values = Object.values(actual.observations).reduce((count, series) => count + series.length, 0);
assert.equal(values, 159277);
assert.deepEqual(actual.observations, historical.observations);
assert.deepEqual(actual.configuration, historical.configuration);
assert.deepEqual(actual.observationProvenance, historical.observationProvenance);
assert.deepEqual(read(out, 'replay-7c/qualification').trace,
  read('build-graphe-9a/non-regression', 'replay-7c/qualification').trace);

const horizons = {};
for (const day of [7, 30, 60, 90]) {
  const trial = read(out, `replay-8c-r-final/${day}/qualification`);
  const witness = read('build-graphe-8c-r', `${day}/qualification`);
  assert.equal(trial.qualified, true);
  assert.deepEqual(scientific(trial.evidence), scientific(witness.evidence), '8C-R ' + day);
  const cases = Object.values(trial.evidence);
  horizons[day] = { cases: cases.length, qualified: cases.filter(row => row.httpStatus === 200).length };
}
const qualified = Object.values(horizons).reduce((count, row) => count + row.qualified, 0);
const cases = Object.values(horizons).reduce((count, row) => count + row.cases, 0);
assert.deepEqual([qualified, cases - qualified], [57, 7]);
writeFileSync(resolve(out, 'egalite-scientifique.json'), JSON.stringify({ values, qualified,
  rejected: cases - qualified, horizons }, null, 2) + '\n');
