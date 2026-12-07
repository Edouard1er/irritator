import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { prefix, workshopHeaders } from './verifier-11g.mjs';
import { scenario } from './verifier-11d-1.mjs';

const [compiledApi, runner, results] = process.argv.slice(2).map(value => resolve(value));
const configOf = file => pathToFileURL(resolve(compiledApi, 'apps/api/src', file)).href;
process.env.GUIERS_INTERACTIVE_LOCAL = '1';
process.env.GUIERS_PROCESS_MEMORY_BYTES ??= '1610612736';
process.env.GUIERS_NATIVE_BYTES ??= '33554432';
process.env.GUIERS_RESPONSE_BYTES ??= '167772160';
process.env.GUIERS_BOATS ??= '1100';
process.env.GUIERS_NETS ??= '4000';
process.env.GUIERS_OPERATIONS ??= '12000';
process.env.GUIERS_CONTRIBUTIONS ??= '12000';
process.env.GUIERS_NAVIGATION_MODELS ??= '900000';
process.env.GUIERS_NAVIGATION_STAGES ??= '850000';
process.env.GUIERS_PREPARED_CYCLES ??= '12000';
process.env.GUIERS_ECOLOGY_END_DAY ??= '30';
process.env.IRRITATOR_RUNNER = runner;
process.env.ENGINE_MAX_CONCURRENT = '1';
mkdirSync(results, { recursive: true });
const { buildApp } = await import(configOf('app.js'));
const { readConfig } = await import(configOf('config/index.js'));
const { ProcessEngine } = await import(configOf('services/engine.js'));
const children = new Set();

function start(folder = mkdtempSync(resolve(results, 'catalogue-'))) {
  process.env.GUIERS_EXPERIMENTS_DIR = folder;
  const config = readConfig();
  const engine = new ProcessEngine(config, (exe, args) => {
    const child = spawn(exe, args, { windowsHide: true });
    if (args[0] === '--guiers-interactive') {
      children.add(child);
      child.once('close', () => children.delete(child));
    }
    return child;
  });
  return { app: buildApp(config, engine), folder };
}

async function json(app, suffix, payload, expected = 200) {
  const response = await app.inject({ method: payload === undefined ? 'GET' : 'POST', url: prefix + suffix,
    headers: workshopHeaders, ...(payload === undefined ? {} : { payload }) });
  assert.equal(response.statusCode, expected, response.body.slice(0, 4096));
  return response.json();
}

const call = (app, { archive, last }, type, data) => json(app, `/${archive.id}/commands`,
  { type, expectedSequence: last.sequence, ...data });
const create = (app, boats) => json(app, '', scenario(boats, 3), 201);
const inspect = (app, view) => json(app, '/' + view.archive.id);

async function waitForRunning(app, view) {
  for (let i = 0; i < 200; i++) {
    const row = await inspect(app, view);
    if (row.archive.state === 'running') return;
    await setTimeout(5);
  }
  throw new Error('Segment de calcul non observé.');
}

function workingSet(pid) {
  if (process.platform !== 'win32') return null;
  return JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-Command',
    `Get-Process -Id ${pid} | Select-Object WorkingSet64,PeakWorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress`],
  { encoding: 'utf8', windowsHide: true }));
}

const { app, folder } = start();
try {
  assert.equal((await app.inject({ url: prefix })).statusCode, 403);
  assert.equal((await app.inject({ url: prefix, headers: { ...workshopHeaders, origin: 'https://example.org' } })).statusCode, 403);
  let view = await create(app, 100);
  const report = { witnesses: ['G11', 'G14', 'G15', 'G16'], folder, rssApi: [process.memoryUsage().rss] };
  const [child] = children;
  assert.ok(child.pid);
  view = await call(app, view, 'advanceUntil', { day: .75 });
  report.memorySuspended = workingSet(child.pid);
  report.rssApi.push(process.memoryUsage().rss);
  const before = view.last;
  const idleMs = Number(process.env.GUIERS_11G_IDLE_WITNESS_MS ?? 2000);
  await setTimeout(idleMs);
  const idle = await inspect(app, view);
  assert.deepEqual(idle.last, before);
  assert.equal(idle.live, true);
  report.idleMs = idleMs;
  report.memoryAfterIdle = workingSet(child.pid);
  child.kill();
  await new Promise(resolve => child.once('close', resolve));
  view = await inspect(app, view);
  assert.equal(view.archive.state, 'interrupted');
  assert.equal(view.live, false);
  assert.deepEqual(view.last.frame, before.frame);
  const exported = await json(app, `/${view.archive.id}/export`);
  const second = start();
  try {
    const imported = await json(second.app, '/import', exported, 201);
    assert.equal(imported.archive.state, 'interrupted');
    assert.deepEqual(imported.last.frame, view.last.frame);
    const sham = structuredClone(exported);
    sham.entries.at(-1).reply.frame.mass[0] += 1;
    await json(second.app, '/import', sham, 422);
    const variants = [];
    for (const coefficient of [.25, .75]) {
      const replay = await json(second.app, `/${imported.archive.id}/replay`, {}, 201);
      assert.deepEqual(replay.last.frame, before.frame);
      assert.deepEqual(replay.history.map(row => row.scientificSha256), imported.history.map(row => row.scientificSha256));
      const decision = await call(second.app, replay, 'applyIntervention', {
        provenance: 'Qualification G11', annotation: { kind: 'reported', subject: 'proposal',
          text: `Comparer ${coefficient * 100} % de pression résiduelle.`, private: false },
        actions: [{ kind: 'pressure', coefficient, cells: replay.configuration.cellIds.map((_, index) => index) }],
      });
      const result = await call(second.app, decision, 'advanceUntil', { day: 1.15 });
      assert.equal((await call(second.app, result, 'cancel')).archive.state, 'cancelled');
      assert.equal(children.size, 0);
      variants.push({ id: replay.archive.id, commonPastSha256: replay.archive.lineage.commonPastSha256,
        coefficient, catchKg: result.last.frame.mass[1] });
    }
    assert.equal(variants[0].commonPastSha256, variants[1].commonPastSha256);
    assert.ok(variants[0].catchKg < variants[1].catchKg);
    assert.deepEqual((await inspect(second.app, imported)).last.frame, before.frame);
    report.distinctStoreImport = { id: imported.archive.id, directory: second.folder, variants };
  } finally { await second.app.close(); }
  const active = await create(app, 306);
  const pending = call(app, active, 'advanceUntil', { day: 7 });
  await waitForRunning(app, active);
  await call(app, active, 'pause');
  const paused = await pending;
  assert.equal(paused.archive.state, 'suspended');
  assert.ok(paused.last.simulatedDay < 7);
  assert.ok(paused.last.nextNativeDay > paused.last.simulatedDay);
  const resuming = call(app, paused, 'advanceUntil', { day: 7 });
  await waitForRunning(app, paused);
  const cancelled = await call(app, paused, 'cancel');
  assert.equal(cancelled.archive.state, 'cancelled');
  assert.equal((await resuming).archive.state, 'cancelled');
  assert.equal(children.size, 0);
  report.pauseAndCancelDuringCalculation = { day: paused.last.simulatedDay, nextNativeDay: paused.last.nextNativeDay,
    observations: cancelled.history.length, activeProcesses: children.size };
  console.log(JSON.stringify(report, null, 2));
} finally { await app.close(); }
