import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { request, scenario } from './verifier-11d-1.mjs';

const [runner, api, evidence] = process.argv.slice(2);
const runnerSha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');

async function get(path) {
  const response = await fetch(api + '/api/v2/' + path);
  assert.ok(response.ok, `${path} : HTTP ${response.status}`);
  return response.json();
}

if (!api) {
  const previous = fileURLToPath(new URL('verifier-11h.mjs', import.meta.url));
  execFileSync(process.execPath, [previous, runner], { stdio: 'inherit', windowsHide: true });
} else {
  const { graphSha256 } = (await get('guiers-ecology/references')).find(row => row.id === 'H-250');
  const input = scenario(100, 3);
  input.configuration.name = '11H.1 · H-250 · 100 pirogues · 3 cycles';
  input.configuration.provenance = 'Rejeu du témoin 11H sur le runner 11H.1';
  Object.assign(input.target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  input.target.reference = { id: 'H-250', graphSha256, quantumDensityKgKm2: .00025,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } };
  const preview = await request(api, 'guiers-campaign/preview', input);
  assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
  const created = await request(api, 'guiers-experiments/runs', { token: preview.json.token, title: input.configuration.name });
  assert.equal(created.status, 202, JSON.stringify(created.json.error));
  const { id } = created.json.manifest;
  let { manifest } = created.json;
  const deadline = performance.now() + (manifest.provenance.budgets.timeoutMs ?? 180_000) + 30_000;
  while (['prepared', 'running'].includes(manifest.status) && performance.now() < deadline) {
    await pause(1000);
    ({ manifest } = await get(`guiers-experiments/runs/${id}`));
  }
  writeFileSync(evidence, JSON.stringify({ runnerSha256, runs: [{ id, manifest }] }, null, 2));
  assert.equal(manifest.status, 'completed', JSON.stringify(manifest));
  assert.equal(manifest.provenance.runnerSha256, runnerSha256);
  assert.equal(manifest.provenance.nativeSha256, preview.json.native.sha256);
  assert.ok(Math.abs(manifest.summary.nominalKmHours - 14_400) < 1e-7);
  assert.ok(Math.abs(manifest.summary.effectiveKmHours - 14_400) < 1e-7);
  assert.ok(manifest.summary.maxResidualKg < 1e-8);
  console.log(JSON.stringify({ id, runnerSha256, summary: manifest.summary }));
}
