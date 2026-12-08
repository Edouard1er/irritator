import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { request, scenario } from './verifier-11d-1.mjs';

const [runner, api, evidence] = process.argv.slice(2);
const runnerSha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');

if (!api) {
  const verifier = fileURLToPath(new URL('verifier-11h-1.mjs', import.meta.url));
  execFileSync(process.execPath, [verifier, runner], { stdio: 'inherit', windowsHide: true });
} else {
  const prefix = api + '/api/v2/guiers-ecology';
  const references = await fetch(prefix + '/references').then(response => response.json());
  const reference = references.find(row => row.id === 'H-500');
  assert.ok(reference, 'Le référentiel H-500 est requis.');
  const path = prefix + '/references/' + reference.id + '/' + reference.graphSha256;
  const [topology, map] = await Promise.all(['/topology', '/map'].map(async suffix => {
    const response = await fetch(path + suffix);
    assert.equal(response.status, 200);
    return response.json();
  }));
  assert.equal(topology.edges.length, reference.interfaceCount);
  assert.deepEqual(topology.cells.map(cell => cell.id), map.features.map(feature => feature.id));
  const configuration = {
    id: reference.id, graphSha256: reference.graphSha256, quantumDensityKgKm2: .001,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 },
  };
  const input = scenario(3, 2);
  Object.assign(input.target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  input.target.reference = configuration;
  const { ecology, betaKmPerDay, sampleStepDay } = input.target;
  const biology = await request(api, 'guiers-ecology/run', { schemaVersion: 1, endDay: 1, betaKmPerDay,
    sampleStepDay, reference: configuration, ecology: { ...ecology, mechanisms: { ...ecology.mechanisms, fishing: false } } });
  assert.equal(biology.status, 200, JSON.stringify(biology.json.error));
  assert.equal(biology.json.cells.length, reference.populationCount);
  assert.equal(biology.json.series.dates.at(-1), 1);
  assert.equal(biology.json.activity.boats.length, 0);
  const preview = await request(api, 'guiers-campaign/preview', input);
  assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
  const campaign = await request(api, 'guiers-campaign/run', { token: preview.json.token });
  assert.equal(campaign.status, 200, JSON.stringify(campaign.json.error));
  assert.equal(campaign.json.runnerSha256, runnerSha256);
  assert.equal(campaign.json.nativeSha256, preview.json.native.sha256);
  assert.equal(campaign.json.result.activity.boats.length, 3);
  assert.equal(preview.json.resources.cycles, 6);
  const { result } = campaign.json;
  const maxResidualKg = Math.max(...result.series.mass.filter((_, i) => i % 3 === 2).map(Math.abs));
  assert.ok(maxResidualKg < 1e-8);
  const runs = [{ id: biology.json.runId, type: 'biomasse' }, { id: result.runId, type: 'campagne' }];
  const summary = { runnerSha256, reference: reference.id, populations: reference.populationCount, runs,
    boats: result.activity.boats.length, cycles: preview.json.resources.cycles, maxResidualKg };
  writeFileSync(evidence, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
}
