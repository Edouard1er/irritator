import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { request } from './verifier-11d-1.mjs';

const [api, library, working, ...only] = process.argv.slice(2);
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const index = read(join(library, 'index.json'));
const budgetsResponse = await fetch(api + '/api/v2/guiers-campaign/budgets');
assert.equal(budgetsResponse.status, 200);
const { preparation } = await budgetsResponse.json();
const proofPath = join(working, 'rejeux.json');
const checks = new Map();
if (only.length && existsSync(proofPath)) for (const row of read(proofPath)) checks.set(row.id, row);
function ok(reply) {
  assert.equal(reply.status, 200, JSON.stringify(reply.json.error));
  return reply.json;
}
function science(a, b) {
  assert.equal(a.initialState.sha256, b.initialState.sha256);
  assert.deepEqual(a.series, b.series);
  if (a.recovery) assert.deepEqual(a.recovery.transfers, b.recovery.transfers);
}
async function interactive(path, data, status) {
  const response = await fetch(api + '/api/v2/guiers-experiments/interactive' + path, {
    method: 'POST', headers: { 'x-guiers-workshop': 'interactive-v1', 'content-type': 'application/json' },
    body: JSON.stringify(data), signal: AbortSignal.timeout(210000),
  });
  const json = await response.json();
  assert.equal(response.status, status, JSON.stringify(json.error));
  return json;
}
for (const entry of index) {
  const { id } = entry;
  if (only.length && !only.includes(id)) continue;
  const start = performance.now();
  let proof;
  try {
    const { scenario } = read(join(library, entry.file));
    if (scenario.interactiveArchive) {
      const { interactiveId, interactiveSequence, interactiveArchive } = scenario;
      await interactive('/import', interactiveArchive, 201);
      const view = await interactive('/' + interactiveId + '/replay', { sequence: interactiveSequence }, 201);
      const final = interactiveArchive.entries.find(step => step.reply.sequence === interactiveSequence);
      try {
        assert.deepEqual(view.last.frame, final.reply.frame);
      } finally {
        if (view.live) await interactive('/' + view.archive.id + '/commands', { type: 'finish', expectedSequence: view.last.sequence }, 200);
      }
      proof = { runId: view.archive.id, archive: interactiveId, sequence: interactiveSequence };
    } else if (scenario.biomass) {
      const input = read(join(working, 'preuves', id + '-entree.json'));
      const response = await request(api, 'guiers-ecology/run', input);
      const model = ok(response);
      science(model, scenario.biomass.result);
      proof = { runId: model.runId, original: scenario.biomass.result.runId, physicalSteps: model.diagnostics.physicalSteps };
    } else {
      const original = scenario.result;
      const previous = ok(await request(api, 'guiers-campaign/import', scenario.campaignDocument));
      const source = id.startsWith('E') ? 'P01' : id === 'I03' ? 'R06' : id;
      const { target } = read(join(working, 'preuves', source + '-entree.json'));
      const inputs = { configuration: previous.configuration, target };
      const withPrevious = { ...inputs, previous };
      const view = ok(await request(api, 'guiers-campaign/preview',
        Buffer.byteLength(JSON.stringify(withPrevious)) <= preparation.bytes ? withPrevious : inputs));
      assert.equal(view.native.sha256, original.nativeSha256);
      const response = await request(api, 'guiers-campaign/run', { token: view.token });
      const model = ok(response);
      science(model.result, original.result);
      proof = { runId: model.result.runId, original: original.result.runId, nativeSha256: model.nativeSha256,
        physicalSteps: model.result.diagnostics.physicalSteps };
    }
    checks.set(id, { id, status: 'ok', ...proof, elapsedMs: performance.now() - start });
  } catch (error) {
    checks.set(id, { id, status: 'refus', error: error.stack.split('\n').slice(0, 4).join('\n'), elapsedMs: performance.now() - start });
  }
  console.log(JSON.stringify(checks.get(id)));
  writeFileSync(proofPath, JSON.stringify([...checks.values()], null, 2));
}
if ([...checks.values()].some(row => row.status !== 'ok')) process.exitCode = 1;
