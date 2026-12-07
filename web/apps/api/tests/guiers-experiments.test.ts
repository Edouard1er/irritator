import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { buildApp } from '../src/app.js';
import { readConfig } from '../src/config/index.js';
import { ExperimentStore, sha256 } from '../src/services/guiers-experiment-store.js';
import { ExperimentJobs } from '../src/services/guiers-experiment-jobs.js';
import { packBoat } from '../src/services/guiers-experiment-results.js';
import { prepareCampaign } from '../src/services/guiers-campaign.js';
import { navigationGraph } from '../src/services/guiers-mobility.js';
import { fishingCatalog } from '../src/services/guiers-fishing.js';
import { ProcessEngine } from '../src/services/engine.js';
import { defaultFleetTemplate, generateCampaignFleet, type CampaignConfiguration, type CampaignTarget } from '../../../packages/contracts/guiers-campaign.js';
import { experimentApi, experimentMediaType, restoreBoat, type ExperimentManifest } from '../../../packages/contracts/guiers-experiments.js';
import type { FishingResult } from '../../../packages/contracts/guiers-fishing.js';

const geometry = fishingCatalog.geometries.find(row => row.id === 'G1')!;
const configuration: CampaignConfiguration = {
  schemaVersion: 1, id: 'F001', name: 'Témoin de conservation', provenance: 'Recette 11F', epoch: '2026-12-07',
  endDay: 7, graphId: navigationGraph.id, domainSha256: navigationGraph.domainSha256,
  ecologicalGeometrySha256: navigationGraph.ecologicalGeometrySha256, blockedEdges: [],
  strategy: { mode: 'fixed', geometryId: geometry.id },
  ...generateCampaignFleet(defaultFleetTemplate),
};
const fishing: CampaignTarget = { mode: 'fishing' };
const fixtures = () => mkdtempSync(join(process.env.GUIERS_TEST_TEMP ?? tmpdir(), 'guiers-11f-'));
const stripDiagnostics = (result: FishingResult) => {
  const { runId: _id, diagnostics: _diagnostics, ...physical } = result;
  return physical;
};

test('F01–F07, F11–F12, F14–F16 · catalogue TCP, restart, intégrité, rejeu et objets partagés', async () => {
  const directory = fixtures();
  const destination = fixtures();
  const previous = process.env.GUIERS_EXPERIMENTS_DIR;
  const config = readConfig();
  let service = buildApp(config);
  const open = async (path: string) => {
    process.env.GUIERS_EXPERIMENTS_DIR = path;
    service = buildApp(config);
    return await service.listen({ port: 0, host: '127.0.0.1' });
  };
  let url = '';
  const request = async (path: string, data?: unknown, method = data === undefined ? 'GET' : 'POST') => {
    const response = await fetch(url + experimentApi + path, { method,
      ...(data === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }) });
    if (response.status === 204) return;
    const result = await response.json();
    assert.ok(response.ok, JSON.stringify(result.error));
    return result;
  };
  const wait = async (id: string) => {
    for (let i = 0; i < 400; i++) {
      const row = await request('/runs/' + id);
      if (!['prepared', 'running'].includes(row.manifest.status)) return row;
      await setTimeout(50);
    }
    throw new Error(`Archive ${id} sans statut final.`);
  };
  try {
    url = await open(directory);
    const workshop = await request('/sessions', { title: 'Atelier', autoSave: true });
    const draft = await request('/scenarios', { configuration, target: fishing, sessionId: workshop.id });
    await service.close();
    url = await open(directory);
    assert.equal((await request('/scenarios/' + draft.id)).document.sha256, draft.documentSha256);
    const duplicate = await request(`/scenarios/${draft.id}/duplicate`, {});
    const changed = await request('/scenarios', { configuration: { ...configuration, endDay: 8 }, target: fishing, parentScenarioId: duplicate.id });
    assert.notEqual(changed.documentSha256, draft.documentSha256);
    const entry = await request('/runs', { scenarioId: draft.id });
    const archived = await wait(entry.manifest.id);
    assert.equal(archived.manifest.status, 'completed', JSON.stringify(archived.manifest.diagnostic));
    const path = '/runs/' + entry.manifest.id;
    assert.equal((await request(path + '/verify')).manifestSha256, archived.manifestSha256);
    const historic = new ProcessEngine(config);
    try {
      const direct = await historic.runGuiersCampaign(prepareCampaign({ configuration, target: fishing }));
      assert.equal(direct.mode, 'fishing');
      if (direct.mode !== 'fishing') throw new Error('Parcours inattendu.');
      const boat = (await request(path + '/boats/0')).boat as FishingResult['boats'][number];
      assert.deepEqual(boat, direct.result.boats[0]);
      const reconstructed = (await request(path + '/events?from=0&to=7')).events;
      assert.deepEqual(reconstructed, direct.result.events);
      const routes = {};
      assert.deepEqual(restoreBoat(packBoat(boat, routes), routes), direct.result.boats[0]);
      assert.deepEqual(stripDiagnostics(direct.result), stripDiagnostics({ ...direct.result, boats: [boat], events: reconstructed }));
    } finally { await historic.close(); }
    await request(path + '/metadata', { annotations: [
      { kind: 'reported', subject: 'proposal', private: true, text: 'Observation privée' },
      { kind: 'observation', subject: 'result', private: false, text: 'Note partageable' },
    ] }, 'PATCH');
    const exported = await fetch(url + experimentApi + path + '/export');
    assert.equal(exported.status, 200);
    const packet = Buffer.from(await exported.arrayBuffer());
    const head = JSON.parse(packet.subarray(0, packet.indexOf(10)).toString('utf8'));
    assert.deepEqual(head.metadata.annotations.map((row: { text: string }) => row.text), ['Note partageable']);
    const repeated = await request(path + '/replay', { mode: 'exact' });
    const repeatedResult = await wait(repeated.manifest.id);
    assert.equal(repeatedResult.manifest.status, 'completed', JSON.stringify(repeatedResult.manifest.diagnostic));
    assert.equal(repeatedResult.manifest.replay.scientificEqual, true);
    await request(path, undefined, 'DELETE');
    assert.equal((await request(`/runs/${repeated.manifest.id}/verify`)).status, 'verified');
    await service.close();
    url = await open(destination);
    const importPacket = (bytes: Buffer) => fetch(url + experimentApi + '/import', {
      method: 'POST', headers: { 'content-type': experimentMediaType }, body: new Uint8Array(bytes),
    });
    const corrupted = Buffer.from(packet);
    corrupted[corrupted.length - 1] = corrupted.at(-1)! ^ 1;
    assert.equal((await importPacket(corrupted)).status, 422);
    assert.equal((await request('')).executions.length, 0);
    const missing = structuredClone(head);
    delete missing.manifest.objects.routes;
    missing.manifestSha256 = sha256(JSON.stringify(missing.manifest));
    assert.equal((await importPacket(Buffer.concat([Buffer.from(JSON.stringify(missing) + '\n'), packet.subarray(packet.indexOf(10) + 1)]))).status, 422);
    const imported = await importPacket(packet);
    assert.equal(imported.status, 201, await imported.text());
    assert.equal((await request(path + '/verify')).manifestSha256, archived.manifestSha256);
    await service.close();
    url = await open(destination);
    assert.equal((await request(path)).manifestSha256, archived.manifestSha256);
    const object = resolve(destination, 'objects', archived.manifest.objects.routes.sha256);
    const bytes = readFileSync(object);
    writeFileSync(object, Buffer.concat([bytes, Buffer.from(' ')]));
    assert.equal((await fetch(url + experimentApi + path + '/verify')).status, 422);
    rmSync(object);
    assert.equal((await fetch(url + experimentApi + path + '/verify')).status, 422);
  } finally {
    await service.close();
    if (previous === undefined) delete process.env.GUIERS_EXPERIMENTS_DIR;
    else process.env.GUIERS_EXPERIMENTS_DIR = previous;
    rmSync(directory, { recursive: true, force: true });
    rmSync(destination, { recursive: true, force: true });
  }
});

test('F08 et F09 · statut réel en cas d’annulation et d’échec de publication', async () => {
  const directory = fixtures();
  class InterruptedStore extends ExperimentStore {
    override saveRun(manifest: ExperimentManifest) {
      if (manifest.status === 'completed') throw Object.assign(new Error('Écriture interrompue pour la recette'), { code: 'ENOSPC' });
      return super.saveRun(manifest);
    }
  }
  const store = new InterruptedStore(directory);
  const engine = new ProcessEngine(readConfig());
  const jobs = new ExperimentJobs(store, engine, () => {});
  const prepared = prepareCampaign({ configuration, target: fishing });
  try {
    let entry = jobs.start({ prepared });
    jobs.cancel(entry.manifest.id);
    await jobs.close();
    assert.equal(jobs.entry(entry.manifest.id).manifest.status, 'cancelled');
    entry = jobs.start({ prepared });
    while (jobs.progress(entry.manifest.id)) await setTimeout(25);
    const failed = jobs.entry(entry.manifest.id).manifest;
    assert.equal(failed.status, 'failed');
    assert.equal(failed.completeness, 'configuration');
    assert.match(failed.diagnostic?.message ?? '', /Calcul natif réussi.*Échec d’archivage/);
    assert.equal(failed.objects.science, undefined);
  } finally {
    await jobs.close();
    await engine.close();
    store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
