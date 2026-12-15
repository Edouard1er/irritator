import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { api, build, runner, sha, url } from './common.mjs';
import { request } from '../guiers/verifier-11d-1.mjs';
import { isolatedInput, withRunner } from '../guiers/verifier-11g.mjs';

const runnerSha256 = sha(runner);
const header = readFileSync(runner).subarray(0, 4);
if (process.platform === 'linux') {
  assert.equal(header.toString('hex'), '7f454c46');
  await withRunner(runner, isolatedInput(), 14, async (_send, rows, pid) => {
    assert.equal(rows[0].status, 'accepted');
    const limits = readFileSync('/proc/' + pid + '/limits', 'utf8');
    const bytes = Number(limits.match(/^Max address space\s+(\d+)/m)?.[1]);
    assert.ok(bytes > 0 && bytes <= Number(process.env.GUIERS_PROCESS_MEMORY_BYTES));
    console.log('RLIMIT_AS', bytes);
  });
} else assert.equal(header.toString('ascii', 0, 2), 'MZ');
const results = [];
async function get(path) {
  const response = await fetch(api + '/api/v2/' + path);
  assert.equal(response.status, 200, path);
  return response.json();
}
async function post(path, body) {
  const { status, json } = await request(api, path, body);
  assert.equal(status, 200, JSON.stringify(json.error));
  return json;
}
assert.ok((await fetch(url)).ok);
const examples = 'guiers-campaign/mbane-examples';
assert.equal(new Set((await get(examples)).map(row => row.id)).size, 63);
const refs = await get('guiers-ecology/references');
assert.deepEqual(refs.map(row => row.id).sort(), ['H-100','H-1000','H-250','H-50','H-500']);
for (const ref of refs) {
  const path = 'guiers-ecology/references/' + ref.id + '/' + ref.graphSha256;
  const map = await get(path + '/map');
  assert.equal(map.features.length, ref.populationCount);
  console.log(ref.id, ref.populationCount, ref.interfaceCount, ref.areaKm2, ref.graphSha256);
}

async function replay(id) {
  const { scenario } = await get(examples + '/' + id);
  const { settings: s, campaignDocument, biomass } = scenario;
  const reference = refs.find(row => row.id === s.resolution);
  const target = {
    reference: { id: s.resolution, graphSha256: reference.graphSha256, quantumDensityKgKm2: s.quantum,
      diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: s.diffusion } },
    sampleStepDay: s.step, betaKmPerDay: s.beta,
    ecology: { profile: 'custom', biomassKg: s.biomass, distribution: s.distribution === 'random' ?
      { mode: 'random', seed: s.seed } : { mode: 'uniform' }, capacity: { mode: s.capacityMode, value: s.capacity },
      growthPerDay: s.growth, diffusionFactor: 1, mechanisms: { growth: true, diffusion: true, fishing: !biomass } },
  };
  const expected = (biomass ?? scenario.result).result;
  let actual, nativeSha256;
  if (biomass) {
    actual = await post('guiers-ecology/run', { schemaVersion: 1, endDay: s.horizon, ...target });
  } else {
    const previous = await post('guiers-campaign/import', campaignDocument);
    const preview = await post('guiers-campaign/preview', { configuration: previous.configuration,
      target: { mode: 'ecology', ...target }, previous });
    assert.equal(preview.native.sha256, scenario.result.nativeSha256);
    if (id === 'R01') {
      assert.ok(previous.configuration.reserves.reserves.some(r => r.id === 'Reserve-experimentale'));
      assert.ok(preview.assignments.length && preview.assignments.every(row => row.geometryId !== 'ZP08-F2K'));
    }
    if (id === 'P07') assert.equal(preview.assignments.length, 150);
    const run = await post('guiers-campaign/run', { token: preview.token });
    assert.equal(run.runnerSha256, runnerSha256);
    assert.equal(run.nativeSha256, preview.native.sha256);
    nativeSha256 = run.nativeSha256;
    actual = run.result;
  }
  assert.notEqual(actual.runId, expected.runId);
  assert.equal(actual.initialState.sha256, expected.initialState.sha256);
  assert.equal(actual.series.dates.at(-1), s.horizon);
  assert.deepEqual(actual.series.dates, expected.series.dates);
  assert.equal(actual.activity.boats.length, expected.activity.boats.length);
  const { maximumMassResidualKg, maximumLocalResidualKg, minimumBiomassKg } = actual.diagnostics;
  assert.ok(maximumMassResidualKg < 1e-8 && maximumLocalResidualKg < 1e-8 && minimumBiomassKg >= 0);
  const maxDelta = {};
  let values = 0;
  // Two quantized trajectories, each with a density quantum q. Flux
  // depends on both endpoint densities. These bounds are specific to
  // these H-1000 scenarios, not a change to the API's conservation tests.
  const q = s.quantum;
  assert.equal(q, 0.001);
  assert.equal(s.resolution, 'H-1000');
  assert.equal(s.diffusion, 0.05);
  for (const [key, referenceValues] of Object.entries(expected.series)) {
    const series = actual.series[key];
    assert.equal(series.length, referenceValues.length);
    maxDelta[key] = 0;
    for (let i = 0; i < series.length; i++) {
      const delta = Math.abs(series[i] - referenceValues[i]);
      const bounds = { dates: 0, shares: 1e-7, mass: i % 3 === 2 ? 1e-8 : 1e-4,
        productionTotalKg: 1e-4, productionKg: 1e-4, edgeIntegralsKg: 1e-4,
        flux: 4 * q * s.diffusion, cells: [2 * q, 2 * q, 0, 1e-7, 1e-4, 1e-8][i % 6] };
      assert.ok(delta <= bounds[key],
        id + ' ' + key + '[' + i + '] ' + series[i] + ' vs ' + referenceValues[i]);
      maxDelta[key] = Math.max(delta, maxDelta[key]);
      values++;
    }
  }
  const row = { id, runId: actual.runId, nativeSha256, boats: actual.activity.boats.length,
    days: s.horizon, values, maxDelta, maximumMassResidualKg, maximumLocalResidualKg,
    finalKg: actual.series.mass.slice(-3, -1) };
  console.log(row);
  results.push(row);
}
for (const id of ['L02','P02','P07','R01']) await replay(id);
writeFileSync(join(build, 'science.json'), JSON.stringify({ platform: process.platform, runnerSha256, results }, null, 2));
