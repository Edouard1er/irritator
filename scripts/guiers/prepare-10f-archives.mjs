import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = new URL('../../', import.meta.url);
const { values } = parseArgs({ options: {
  output: { type: 'string' },
  'api-build': { type: 'string' },
} });
if (!values.output) throw new Error('Indiquer --output <nouveau dossier> pour une régénération explicite.');
const target = pathToFileURL(resolve(values.output) + '/');
const build = new URL('apps/api/src/services/guiers-workshop.js', values['api-build']
  ? pathToFileURL(resolve(values['api-build']) + '/')
  : new URL('web/build-graphe-10f-api/', root));
const historical = new URL('build-graphe-10c/lac/C-decale-M1-M2', root).href;
const [historicalRequest, historicalResult, executable] = await Promise.all([
  readFile(new URL(historical + '-requete.json')),
  readFile(new URL(historical + '-natif.json')),
  readFile(new URL('build-graphe-10c/runner/irritator-runner.exe', root)),
]);
const { planWorkshop, readWorkshopNative } = await import(build.href);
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

// Refuser tout dossier existant, y compris la publication historique.
await mkdir(target);
const included = [];
for (const id of ['9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p', '10c', '10d']) {
  const name = 'carte-' + id + '.html';
  try {
    await copyFile(new URL('build-graphe-' + id + '/' + name, root), new URL(name, target));
    included.push(id);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.warn('Carte historique absente · ' + id);
  }
}
await writeFile(new URL('collectif-10c.json', target),
  JSON.stringify({ schemaVersion: 1, kind: 'irritator-guiers-10f', sha256, data: payload }), { flag: 'wx' });
await writeFile(new URL('index.json', target), JSON.stringify({ maps: included, collective: true }) + '\n', { flag: 'wx' });
console.log(`Paquet collectif et ${included.length} cartes dans ${values.output}`);
