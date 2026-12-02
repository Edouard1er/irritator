import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [proofDirectory, gainDirectory, fixDirectory] = process.argv.slice(2);
assert(proofDirectory && gainDirectory && fixDirectory,
  'Usage: node compare.mjs <HTTP and browser proof> <6D-GAIN-OBS results> <6D-OBS-FIX candidate proof>');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const topology = read(new URL('../../../web/apps/frontend/lib/graph-lab/topology-6d.json', import.meta.url));

function compare(run, reference, sourcePath) {
  const counts = { series: 0, values: 0, biomassValues: 0, signOnly: 0, signByOutput: {} };
  assert.equal(Object.keys(reference).length, 82);
  for (const [logical, samples] of Object.entries(run.observations)) {
    const expected = reference[sourcePath(logical)];
    assert.equal(samples.length, expected.length, logical);
    const output = logical.split('/').at(-1);
    counts.series++;
    counts.values += samples.length;
    if (output === 'B') counts.biomassValues += samples.length;
    for (let i = 0; i < samples.length; i++) {
      if (samples[i] !== expected[i])
        assert.fail(`${logical} at ${i / 10} j: ${samples[i]} vs ${expected[i]}`);
      if (!Object.is(samples[i], expected[i])) {
        counts.signOnly++;
        counts.signByOutput[output] = (counts.signByOutput[output] ?? 0) + 1;
      }
    }
  }
  return counts;
}

function crossings(samples) {
  const results = [];
  let previous;
  for (const [index, value] of samples.entries()) {
    if (Math.abs(value) <= 1e-8) continue;
    if (previous && Math.sign(previous.value) !== Math.sign(value)) {
      const { index: left, value: leftValue } = previous;
      results.push({ fromDay: left / 10, toDay: index / 10, before: leftValue, after: value,
        estimatedDay: (left - leftValue * (index - left) / (value - leftValue)) / 10 });
    }
    previous = { index, value };
  }
  return results;
}

function diagnostics(run) {
  const get = (id, output, frame) => run.observations[`root/${id}/${output}`][frame];
  const residuals = { density: 0, derivative: 0, flux: 0, diffusionSum: 0, massFromInitial: 0 };
  let finalMass;
  for (let i = 0; i < run.frameCount; i++) {
    let mass = 0;
    let totalDiffusion = 0;
    for (const { id, areaKm2 } of topology.nodes) {
      const b = get(id, 'B', i);
      const diffusion = get(id, 'diffusion', i);
      mass += b;
      totalDiffusion += diffusion;
      residuals.density = Math.max(residuals.density, Math.abs(get(id, 'density', i) - b / areaKm2));
      residuals.derivative = Math.max(residuals.derivative,
        Math.abs(get(id, 'derivative', i) - get(id, 'growth', i) - diffusion));
    }
    for (const { id } of topology.edges)
      residuals.flux = Math.max(residuals.flux, Math.abs(get(id, 'flux', i) + get(id, 'reverse', i)));
    residuals.diffusionSum = Math.max(residuals.diffusionSum, Math.abs(totalDiffusion));
    residuals.massFromInitial = Math.max(residuals.massFromInitial, Math.abs(mass - 140));
    finalMass = mass;
  }
  const flux = crossings(run.observations['root/E1_3/flux']);
  const reverse = crossings(run.observations['root/E1_3/reverse']);
  assert.deepEqual(flux.map(value => value.estimatedDay), reverse.map(value => value.estimatedDay));
  return { residuals, finalMass, reversals: { flux: flux[0], reverse: reverse[0], second: flux[1], count: flux.length } };
}

const proof = resolve(proofDirectory);
const results = {};
for (const [scenario, frames] of [['pure', 10001], ['logistic', 3001]]) {
  const browser = read(join(proof, `${scenario}-web.json`));
  const http = read(join(proof, `${scenario}-http.json`));
  const gain = read(join(gainDirectory, `replace-${scenario}.json`));
  const fix = read(join(fixDirectory, `${scenario}-web.json`));
  const references = {};
  for (const [transport, run] of Object.entries({ browser, http })) {
    assert.equal(run.frameCount, frames);
    assert.equal(run.nativeVariant, 'graph-6d-gain-observation');
    assert.equal(run.nativeModelCount, 232);
    assert.equal(run.observationSources['root/E1_3/flux'], 'root/E1_3/obs_flux');
    const againstGain = compare(run, gain.observations, path => run.observationSources[path]);
    const againstFix = compare(run, fix.observations, path => path);
    for (const result of [againstGain, againstFix]) {
      assert.equal(result.series, 82);
      assert.equal(result.values, frames * 82);
      assert.equal(result.biomassValues, frames * 8);
    }
    references[transport] = { againstGain, againstFix };
  }
  const transportParity = compare(browser, http.observations, path => path);
  assert.equal(transportParity.signOnly, 0);
  results[scenario] = { references, transportParity, ...diagnostics(browser) };
}
writeFileSync(join(proof, 'comparisons.json'), JSON.stringify(results, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(results, null, 2));
