import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';

const [runner, api = 'http://127.0.0.1:4421', evidence] = process.argv.slice(2);
assert.ok(runner && evidence, 'Indiquer le runner et le chemin du rapport JSON.');
const runnerSha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
const base = api + '/api/v2';
async function get(path) {
  const response = await fetch(base + '/' + path, { signal: AbortSignal.timeout(30_000) });
  assert.ok(response.ok, `${path} : HTTP ${response.status}`);
  return response.json();
}
const input = scenario(10, 1, { stayAtSite: true, endDay: 7 });
Object.assign(input.configuration, {
  id: 'mbane-flotte-dix', name: 'Mbane · 10 pirogues identiques',
  provenance: 'Scénario A de qualification de la visualisation de la flotte',
});
input.configuration.boats.forEach((boat, index) => {
  const suffix = String(index + 1).padStart(3, '0');
  boat.id = 'P' + suffix;
  boat.speedKmh = 10;
  boat.equipment[0].id = 'F' + suffix;
  boat.cycles[0].equipmentId = 'F' + suffix;
});
const plan = await request(api, 'guiers-campaign/preview', input);
assert.equal(plan.status, 200, JSON.stringify(plan.json.error));
const run = await request(api, 'guiers-campaign/run', { token: plan.json.token });
assert.equal(run.status, 200, JSON.stringify(run.json.error));
assert.equal(run.json.runnerSha256, runnerSha256);
const conservation = checkCampaign(plan.json, run.json);
const { activity, recovery } = run.json.result;
assert.equal(activity.boats.length, 10);
assert.equal(new Set(activity.boats.map(boat => boat.id)).size, 10);
assert.equal(new Set(activity.nets.map(net => net.events[0].nativeId)).size, 10);
assert.equal(new Set(recovery.transfers.map(row => row.boatId)).size, 10);
assert.equal(recovery.transfers.length, 20);
const captures = Object.fromEntries(activity.boats.map(({ id }) => [id, recovery.transfers
  .filter(row => row.boatId === id).reduce((stock, row) => stock + row.quantityKg, 0)]));
assert.ok(Math.abs(Object.values(captures).reduce((sum, mass) => sum + mass, 0) - conservation.caught) < 1e-8);
const archived = await request(api, 'guiers-experiments/runs', { token: plan.json.token, title: input.configuration.name });
assert.equal(archived.status, 202, JSON.stringify(archived.json.error));
const id = archived.json.manifest.id;
let { manifest } = archived.json;
const deadline = Date.now() + 180_000;
while (['prepared', 'running'].includes(manifest.status) && Date.now() < deadline) {
  await pause(750);
  ({ manifest } = await get(`guiers-experiments/runs/${id}`));
}
assert.equal(manifest.status, 'completed', JSON.stringify(manifest.diagnostic));
assert.equal(manifest.provenance.nativeSha256, plan.json.native.sha256);
assert.equal(manifest.provenance.runnerSha256, runnerSha256);
assert.equal(manifest.summary.boats, 10);
const map = await get(`guiers-experiments/runs/${id}/map`);
assert.equal(map.fleet.boats.length, 10);
assert.equal(map.nets.length, 10);
const verified = await get(`guiers-experiments/runs/${id}/verify`);
assert.equal(verified.status, 'verified');
const output = { id, runnerSha256, nativeSha256: plan.json.native.sha256, input, resources: plan.json.resources,
  timingsMs: { preview: plan.receivedMs, run: run.receivedMs }, conservation, captures, verified };
writeFileSync(evidence, JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify({ id, captures, conservation, verified }));
