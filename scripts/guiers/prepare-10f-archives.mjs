import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const target = new URL('web/apps/frontend/public/guiers-atelier-archives/', root);
await mkdir(target, { recursive: true });
const included = [];
for (const id of ['9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p', '10c', '10d']) {
  const name = 'carte-' + id + '.html';
  const destination = new URL(name, target);
  try {
    await copyFile(new URL('build-graphe-' + id + '/' + name, root), destination);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await readFile(destination);
    included.push(id);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.warn('Carte historique absente · ' + id);
  }
}
const collectiveFile = new URL('collectif-10c.json', target);
const build = new URL('web/build-graphe-10f-api/apps/api/src/services/guiers-workshop.js', root);
const historical = new URL('build-graphe-10c/lac/C-decale-M1-M2', root).href;
const archived = await Promise.all([
  readFile(build),
  readFile(new URL(historical + '-requete.json')),
  readFile(new URL(historical + '-natif.json')),
  readFile(new URL('build-graphe-10c/runner/irritator-runner.exe', root)),
]).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (archived) {
  const { planWorkshop, readWorkshopNative } = await import(build.href);
  const [, historicalRequest, historicalResult, executable] = archived;
  const request = { schemaVersion: 1, variant: 'collectif' };
  const plan = planWorkshop(request);
  assert.deepEqual(plan.nativeRequest, JSON.parse(historicalRequest));
  const { data: native } = JSON.parse(historicalResult);
  const result = readWorkshopNative(native, plan);
  const payload = {
    request,
    result: { schemaVersion: 1, request, source: 'archive', ...result,
      runner: { sha256: createHash('sha256').update(executable).digest('hex') },
      physical: { ...result.physical, runId: 'archive-10c-C-decale-M1-M2' },
      inputs: { accounts: plan.accounts, trips: plan.trips, choice: plan.choice, plan: plan.nativeRequest },
      timing: { nativeMs: native.nativeMs },
    },
  };
  const sha256 = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  await writeFile(collectiveFile, JSON.stringify({ schemaVersion: 1, kind: 'irritator-guiers-10f', sha256, data: payload }));
}
const collective = await readFile(collectiveFile).then(() => true, error => {
  if (error.code !== 'ENOENT') throw error;
  return false;
});
await writeFile(new URL('index.json', target), JSON.stringify({ maps: included, collective }) + '\n');
