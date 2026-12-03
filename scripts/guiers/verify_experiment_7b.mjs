import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [replay, previous, source] = process.argv.slice(2);
assert(replay && previous && source,
  'Usage: node verify_experiment_7b.mjs <réponses 7B> <réponses HTTP 7A-FINAL> <source graph-guiers-1000m>');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const load = (folder, step) => json(join(folder, `native-pure-${step}.json`));
const geography = new URL('../../web/apps/frontend/public/geography/guiers-native-parts.geojson', import.meta.url);
assert.deepEqual(readFileSync(geography), readFileSync(join(source, 'geo_water_parts.geojson')));

const [header, ...rows] = readFileSync(join(source, 'reference_pure.csv'), 'utf8')
  .replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => line.split(','));
assert.equal(rows.length, 101);
rows.forEach((row, day) => assert.equal(Number(row[0]), day));

function compareObservations(coarse, fine, ratio) {
  assert.equal(Object.keys(coarse).length, 898);
  assert.equal(Object.keys(fine).length, 898);
  let count = 0;
  for (const [path, values] of Object.entries(coarse)) {
    const other = fine[path];
    assert.equal(other?.length, (values.length - 1) * ratio + 1, path);
    for (const [i, value] of values.entries()) {
      if (!Object.is(value, other[i * ratio])) assert.equal(value, other[i * ratio], `${path} · index ${i}`);
      ++count;
    }
  }
  return count;
}

function verify(result, reference, step) {
  for (const key of ['configuration', 'observationProvenance', 'nativeInstances', 'observationSources',
    'densityGains', 'nativeModelCount', 'couplingCount', 'engineVersion', 'steps']) {
    assert.deepEqual(result[key], reference[key], key);
  }
  const equalTo7aFinal = compareObservations(result.observations, reference.observations, 1);
  const stride = Math.round(1 / step);
  const dates = 100 * stride + 1;
  assert.equal(equalTo7aFinal, 2 * 449 * dates);
  assert.deepEqual([result.beginDay, result.endDay, result.sampleStepDay, result.observationStepDay, result.frameCount],
    [0, 100, step, step, dates]);

  const populations = result.configuration.populations.map(cell => {
    const instance = result.nativeInstances[cell.id];
    const biomass = result.observations[instance + '/B'];
    const density = result.observations[instance + '/density'];
    const csvColumn = header.indexOf('C' + Number(cell.id.slice(1)));
    assert(csvColumn > 0 && biomass.length === dates && density.length === dates, cell.id);
    return { ...cell, instance, biomass, density, csvColumn };
  });
  assert.equal(new Set(populations.map(cell => cell.id)).size, 449);
  assert.equal(result.configuration.edges.length, 679);
  const areaKm2 = populations.reduce((sum, cell) => sum + cell.areaKm2, 0);
  assert(Math.abs(areaKm2 - 220.122207973) < 1e-9);

  let maxDensityError = 0, peakWeightedRmsDensity = 0, maxBiomassError = 0;
  let maxDensityMismatch = 0, initialMassKg = 0, maxMassDriftKg = 0, finalMassKg = 0;
  let minBiomass = Infinity, minDensity = Infinity;
  for (let t = 0; t < dates; ++t) {
    const bdf = t % stride === 0 ? rows[t / stride] : undefined;
    let mass = 0, weightedSquaredError = 0;
    for (const { biomass, density, areaKm2: area, csvColumn, id } of populations) {
      const b = biomass[t];
      const d = density[t];
      assert(Number.isFinite(b) && Number.isFinite(d) && b >= 0 && d >= 0, `${id} · index ${t}`);
      minBiomass = Math.min(minBiomass, b);
      minDensity = Math.min(minDensity, d);
      mass += b;
      maxDensityMismatch = Math.max(maxDensityMismatch, Math.abs(d - b / area));
      if (bdf) {
        const bdfMass = Number(bdf[csvColumn]);
        assert(Number.isFinite(bdfMass), id);
        const error = d - bdfMass / area;
        maxBiomassError = Math.max(maxBiomassError, Math.abs(b - bdfMass));
        maxDensityError = Math.max(maxDensityError, Math.abs(error));
        weightedSquaredError += area * error ** 2;
      }
    }
    peakWeightedRmsDensity = Math.max(peakWeightedRmsDensity, Math.sqrt(weightedSquaredError / areaKm2));
    if (t === 0) initialMassKg = mass;
    maxMassDriftKg = Math.max(maxMassDriftKg, Math.abs(mass - initialMassKg));
    if (t === dates - 1) finalMassKg = mass;
  }
  const maxRelativeMassDrift = maxMassDriftKg / initialMassKg;
  assert(maxDensityError <= 0.10 && peakWeightedRmsDensity <= 0.01 && maxBiomassError <= 0.10);
  assert(maxDensityMismatch <= 0.10 && maxRelativeMassDrift <= 1e-6);
  const cells = Object.fromEntries(['C0083', 'C0132', 'C0234'].map(id => {
    const { biomass, density, areaKm2, instance } = populations.find(cell => cell.id === id);
    return [id, { instance, areaKm2, biomass0: biomass[0], density0: density[0],
      biomass100: biomass.at(-1), density100: density.at(-1) }];
  }));
  return { dates, equalTo7aFinal, areaKm2, initialMassKg, finalMassKg, maxDensityError,
    peakWeightedRmsDensity, maxBiomassError, maxDensityMismatch, maxMassDriftKg, maxRelativeMassDrift,
    minBiomass, minDensity, cells };
}

const daily = load(replay, 1);
const fine = load(replay, 0.1);
const report = {
  daily: verify(daily, load(previous, 1), 1),
  fine: verify(fine, load(previous, 0.1), 0.1),
  equalAcrossGrids: compareObservations(daily.observations, fine.observations, 10),
};
assert.equal(report.equalAcrossGrids, 90_698);
console.log(JSON.stringify(report, null, 2));
