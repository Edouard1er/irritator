// The original .mbane.json sessions are signed by a different executable.
// Produce separate local sessions through the production API and native runner.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, data, kit, read, runner, sha } from './common.mjs';

process.env.GUIERS_EXPERIMENTS_DIR = join(build, 'qualification-interactive');
const { buildApp } = await import('../../web/dist/apps/api/src/app.js');
const app = buildApp();
const directory = join(data, 'interactive');
mkdirSync(directory, { recursive: true });

async function call(path, payload) {
  const response = await app.inject({
    method: payload ? 'POST' : 'GET', url: '/api/v2/guiers-experiments/interactive' + path,
    headers: { host: '127.0.0.1:4421', 'x-guiers-workshop': 'interactive-v1' }, payload,
  });
  assert.ok([200, 201].includes(response.statusCode), response.body.slice(0, 400));
  return response.json();
}

async function generate(id, file) {
  const document = JSON.parse(read(join(kit, file)));
  const s = document.scenario;
  const source = s.interactiveArchive;
  const { input, entries } = source;
  const intervention = entries.find(step => step.intervention).intervention;
  let view = await call('', { configuration: input.document.configuration, target: input.target,
    manualHorizon: input.manualHorizon, horizonDay: input.horizonDay, title: s.settings.name });
  assert.equal(view.archive.nativeSha256, source.archive.nativeSha256);
  assert.equal(view.archive.runnerSha256, sha(runner));
  const path = '/' + view.archive.id;
  const command = async (type, options = {}) => {
    view = await call(path + '/commands', { type, expectedSequence: view.last.sequence, ...options });
    assert.equal(view.last.status, 'accepted', view.last.diagnostic);
  };
  const advance = async day => {
    await command('advanceUntil', { day });
    assert.equal(view.last.simulatedDay, day);
    const original = entries.find(step => step.reply.simulatedDay === day).reply.frame.mass;
    assert.equal(view.last.frame.mass.length, original.length);
    original.forEach((value, i) => assert.ok(Math.abs(value - view.last.frame.mass[i]) < 1e-8, id + ' bilan J' + day));
  };
  await advance(2);
  await advance(4);
  await command('pause');
  const { actions, annotation, provenance } = intervention;
  await command('validateIntervention', { actions });
  await command('applyIntervention', { actions, annotation, provenance });
  await advance(7);
  const sequence = view.last.sequence;
  const final = view.last.frame;
  await command('finish');
  const archive = await call(path + '/export');
  const replay = await call(path + '/replay', { sequence });
  assert.deepEqual(replay.last.frame, final);
  await call('/' + replay.archive.id + '/commands', { type: 'finish', expectedSequence: replay.last.sequence });
  Object.assign(s, { interactiveId: view.archive.id, interactiveSequence: sequence, interactiveArchive: archive,
    campaignDocument: archive.input.document, updatedAt: view.archive.updatedAt });
  writeFileSync(join(directory, id + '.mbane.json'), JSON.stringify(document));
  console.log(id, view.archive.id, 'rejeu natif vérifié', final.mass);
}

try {
  const index = JSON.parse(read(join(kit, 'index.json')));
  for (const id of ['I01', 'I02']) await generate(id, index.find(row => row.id === id).file);
} finally {
  await app.close();
}
