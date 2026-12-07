import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const kit = resolve(import.meta.dirname, '..');
const repo = process.env.IRRITATOR_ROOT ?? resolve(kit, '..');
const base = process.env.MBANE_WEB ?? 'http://127.0.0.1:4430';
const backend = process.env.MBANE_API ?? 'http://127.0.0.1:4431';
const delivery = resolve(repo, 'build-atelier-11h-1');
const sessions = resolve(delivery, 'sessions');
const runner = resolve(delivery, 'runner-final/irritator-runner.exe');
const parse = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
const runDir = await parse(resolve(sessions, 'port-' + new URL(base).port + '.json'));
const ready = await parse(resolve(sessions, runDir.session + '.ready.json'));
const sha = createHash('sha256').update(await readFile(runner)).digest('hex');
const witness = await parse(resolve(ready.journaux, 'campagne-temoin.json'));
const frontend = await fetch(base + '/guiers-natif');
const json = async (path, { service = backend, headers } = {}) => {
  const response = await fetch(service + path, { headers, signal: AbortSignal.timeout(18000) });
  assert(response.ok, path + ' HTTP ' + response.status);
  return response.json();
};
const health = await json('/api/v1/health');
const workshop = await json('/api/v2/guiers-atelier/status');
const state = await json('/api/v2/guiers-ecology/status');
const interactive = await json('/api/v2/guiers-experiments/interactive/live', { headers: { 'x-guiers-workshop': 'interactive-v1' } });
assert.equal(frontend.status, 200);
assert.equal(health.runner.available, true);
assert.equal(workshop.runner.sha256, sha);
assert.equal(witness.runnerSha256, sha);
assert.equal(state.engine.occupied, 0);
assert.equal(interactive.sessions.length, 0);
const catalog = await json('/api/v2/guiers-experiments');
const workshopSession = catalog.sessions.find(x => x.title === 'Atelier Mbane — Démonstrations');
assert(workshopSession, 'Session Mbane absente');
const valuable = ['23811555-105a-4434-be63-7e7fdf67fa2e', 'b96c04eb-5bfb-4916-8570-9980888ecdfb',
  '88bc09c6-cf2e-4634-b3d5-526c29f148e8', 'c4713bfe-82d7-4520-8f53-4300c315e146',
  '5470ab65-87e8-4683-b387-dc722a46e7a1', '7e62dbab-e436-4805-a1f3-fbd66e15d6ff'];
const archives = [];
for (const id of valuable) {
  const item = catalog.executions.find(x => x.id === id);
  assert.equal(item?.status, 'completed', 'Archive absente · ' + id);
  const verified = await json('/api/v2/guiers-experiments/runs/' + id + '/verify');
  assert.equal(verified.status, 'verified');
  archives.push({ id, title: item.metadata.title, objects: verified.objects,
    url: `${base}/guiers-natif/experiences?run=${id}` });
}

const require = createRequire(resolve(repo, 'web/apps/frontend/package.json'));
const { chromium, expect } = require('@playwright/test');
const profile = resolve(delivery, 'mbane-chrome');
await mkdir(profile, { recursive: true });
const browserOptions = { channel: 'chrome', viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block' };
const blocked = new Set();
async function initialiseChrome() {
  const context = await chromium.launchPersistentContext(profile, browserOptions);
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === base || url.origin === backend || !['http:', 'https:'].includes(url.protocol)) return route.continue();
    blocked.add(url.origin + url.pathname);
    return route.abort();
  });
  return context;
}
let context = await initialiseChrome();
const library = `${base}/guiers-natif/experiences`;
try {
  const page = context.pages()[0] ?? await context.newPage();
  await page.goto(library);
  await page.getByLabel('Session courante').selectOption(workshopSession.id);
  await page.getByText(/^Notes, hypothèses et annotations/).first().click();
  await page.getByText('Essayer cinq départs dans chaque secteur.', { exact: true }).waitFor();
} finally { await context.close(); }
context = await initialiseChrome();
let control, chromeUserAgent;
try {
  const page = context.pages()[0] ?? await context.newPage();
  await page.goto(library);
  await expect(page.getByLabel('Session courante')).toHaveValue(workshopSession.id);
  await page.getByText(/^Notes, hypothèses et annotations/).first().click();
  await page.getByText('Essayer cinq départs dans chaque secteur.', { exact: true }).waitFor();
  await page.goto(base + '/guiers-natif?resolution=H-1000');
  const button = page.getByRole('button', { name: 'Lancer la simulation', exact: true });
  await page.getByLabel('Diffusion', { exact: true }).uncheck();
  await page.getByLabel('Horizon (j)').fill('1');
  const start = performance.now();
  const response = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/guiers-ecology/run'));
  await button.click();
  const nativeResponse = await response;
  assert(nativeResponse.ok(), 'Témoin natif HTTP ' + nativeResponse.status());
  const result = await nativeResponse.json();
  const table = page.getByRole('region', { name: 'Comparateur multirésolution' }).getByRole('rowheader', { name: 'H-1000' });
  await table.waitFor();
  await table.scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(kit, 'captures/pages/PAGE-12-controle-natif-final.png'), animations: 'disabled' });
  chromeUserAgent = await page.evaluate(() => navigator.userAgent);
  control = { id: result.result?.runId ?? result.runId, elapsedMs: Math.round(performance.now() - start),
    indicators: await table.locator('..').innerText(), url: page.url() };
} finally { await context.close(); }

const evidence = { date: new Date().toISOString(), branch: execFileSync('git', ['branch', '--show-current'], { cwd: repo, encoding: 'utf8' }).trim(),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(),
  buildId: (await readFile(resolve(ready.journaux, 'apps/frontend/.next/BUILD_ID'), 'utf8')).trim(),
  web: base, api: backend, frontendHttp: frontend.status, health: health.status, node: health.nodeVersion, runner, runnerSha256: sha,
  workingTreeBuilt: 'Arbre existant de la branche atelier01, avec modifications préexistantes.',
  logs: ready.journaux, data: resolve(delivery, 'mbane-donnees'), serviceId: runDir.session,
  engine: state.engine, interactiveLive: interactive.sessions.length, browser: chromeUserAgent,
  preparedSessions: catalog.sessions.filter(x => x.id === workshopSession.id).map(x => ({ id: x.id, title: x.title })),
  witness: witness.runs.map(({ id, manifest }) => ({ id, summary: manifest.summary })), control, archives,
  sessionRetrouveeApresFermetureChrome: true, externalRequestsBlocked: [...blocked], profile };
await writeFile(resolve(kit, 'resultats/controle-livraison.json'), JSON.stringify(evidence, null, 2) + '\n');
console.log('Frontend et API disponibles, runner et six archives vérifiés, Chrome préparé, témoin natif réalisé.');
