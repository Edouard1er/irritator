import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const kit = resolve(import.meta.dirname, '..');
const repo = process.env.IRRITATOR_ROOT ?? resolve(kit, '..');
const require = createRequire(resolve(repo, 'web/apps/frontend/package.json'));
const { chromium, expect } = require('@playwright/test');
const base = process.env.MBANE_WEB ?? 'http://127.0.0.1:4430';
const engine = process.env.MBANE_API ?? 'http://127.0.0.1:4431';
const history = '/guiers-natif';
const library = `${history}/experiences`;
const archiveApi = '/api/v2/guiers-experiments';
const interactive = `${history}?interactive=1`;
const routes = new Set(process.argv.slice(2));
const evidence = { base, engine, external: [], errors: [], scenarios: {}, pages: {} };
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true, serviceWorkers: 'block' });
await context.route('**/*', route => {
  const url = new URL(route.request().url());
  if (url.origin === base || url.origin === engine || !['http:', 'https:'].includes(url.protocol)) return route.continue();
  evidence.external.push(url.origin + url.pathname);
  return route.abort();
});
const page = await context.newPage();
page.setDefaultTimeout(7500);
expect.configure({ timeout: 7500 });
page.on('pageerror', error => evidence.errors.push({ url: page.url(), message: error.message }));
const buttons = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' }).first();
const field = (name, scope = page) => {
  if (typeof name !== 'string') return scope.getByLabel(name).first();
  const exact = scope.getByLabel(name, { exact: true });
  return exact.or(scope.getByLabel(name).and(scope.locator('select'))).first();
};
const region = name => page.getByRole('region', { name, exact: true }).first();
const summary = (name, scope = page) => scope.locator('summary').filter({ hasText: name }).first();
const check = (name, value = true, scope = page) => field(name, scope).setChecked(value);
const visible = (locator, timeout = 12000) => locator.waitFor({ state: 'visible', timeout });
const write = (folder, file, value) => writeFile(resolve(kit, folder, file), JSON.stringify(value, null, 2) + '\n');
const clock = () => Math.round(performance.now());
const entries = [];
let current;

async function checkpoint() {
  const name = process.env.MBANE_GROUP ?? 'collecte';
  await write('resultats', `${name}.json`, evidence);
}

async function frame(id, suffix, description, anchor) {
  const folder = current?.id === id ? current.folder : 'pages';
  const dir = resolve(kit, 'captures', folder);
  await mkdir(dir, { recursive: true });
  if (anchor) await anchor.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await page.screenshot({ path: resolve(dir, `${id}-${suffix}.png`), timeout: 12000, animations: 'disabled' });
  const item = { file: `captures/${folder}/${id}-${suffix}.png`, description, url: page.url() };
  if (current) current.captures.push(item);
  return item;
}

async function open(path) {
  await page.goto(path.startsWith('http') ? path : `${base}${path}`, { waitUntil: 'domcontentloaded' });
  await visible(page.locator('.level-navigation'));
}

async function scenario(id, slug, run) {
  if (routes.size && !routes.has(id)) return;
  current = evidence.scenarios[id] = { id, folder: `${id}-${slug}`, steps: [], captures: [], results: [] };
  const start = clock();
  try { await run(current); current.state = 'exécuté'; }
  catch (error) {
    current.state = current.steps.length || current.results.length || current.captures.length ? 'partiel' : 'bloqué';
    current.error = String(error.message).slice(0, 1400);
    console.error(id, current.error);
    if (page.url() !== 'about:blank') await frame(id, 'incident', 'État affiché à l’arrêt du parcours').catch(() => {});
  } finally {
    current.totalMs = clock() - start;
    console.log(id, current.state, current.totalMs + ' ms');
    current = undefined;
    await checkpoint();
  }
}

async function postFromUI(path, click, timeout = 150000) {
  const request = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === path, { timeout });
  const start = clock();
  const [response] = await Promise.all([request, click()]);
  const data = await response.json();
  if (!response.ok()) throw new Error(`${path} · HTTP ${response.status()} · ${JSON.stringify(data).slice(0, 850)}`);
  return { data, elapsedMs: clock() - start, payload: response.request().postDataJSON(), url: response.url() };
}

async function inspect(name, path, prepare) {
  const began = clock();
  await open(path);
  if (prepare) await prepare();
  const shot = await frame('PAGE', name, `Vue générale · ${name}`);
  const controls = await inventory();
  evidence.pages[name] = { url: page.url(), shot, controls, loadMs: clock() - began };
  await checkpoint();
}

async function inventory() {
  return page.evaluate(() => {
    const title = el => el?.getAttribute('aria-label') || el?.getAttribute('title') || el?.textContent?.replace(/\s+/g, ' ').trim() || '';
    const labels = new Set();
    const items = [...document.querySelectorAll('button, input, select, textarea, summary, a[href], [role=tab], h1, h2, h3, fieldset, [role=alert]')].flatMap(el => {
      const rect = el.getBoundingClientRect();
      if (el.closest('[hidden], [inert]') || rect.width === 0 || rect.height === 0) return [];
      const label = el.getAttribute('aria-label') || (el.labels?.length ? [...el.labels].map(node => [...node.childNodes].filter(n => n.nodeType === 3 || n.nodeName === 'SPAN').map(n => n.textContent).join(' ').trim()).join(' ') : '') ||
        (el.tagName === 'FIELDSET' ? title(el.querySelector('legend')) : title(el));
      const area = el.closest('section, article, fieldset, nav');
      const item = { label, type: el.tagName.toLowerCase() + (el.tagName === 'INPUT' ? ` / ${el.type}` : ''),
        place: area?.getAttribute('aria-label') || title(area?.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > legend')) || 'Page',
        value: el.tagName === 'SELECT' ? [...el.options].map(o => o.text.trim()).slice(0, 10) : el.tagName === 'A' ? el.getAttribute('href') : undefined,
        disabled: el.disabled || el.getAttribute('aria-disabled') === 'true' };
      const key = `${item.label}/${item.type}/${item.place}/${item.disabled}`;
      if (!item.label || item.label.length > 300 || labels.has(key)) return [];
      labels.add(key);
      return [item];
    });
    return { items, scrollWidth: document.documentElement.scrollWidth, width: innerWidth };
  });
}

async function download(button, folder, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const target = resolve(kit, folder, name ?? file.suggestedFilename());
  await file.saveAs(target);
  return target;
}

async function get(path, service = base) {
  const response = await fetch(`${service}${path}`);
  if (!response.ok) throw new Error(`${path} · HTTP ${response.status} · ${(await response.text()).slice(0, 400)}`);
  return response.json();
}

async function archive(id) {
  const first = clock();
  for (;;) {
    const row = await get(`${archiveApi}/runs/${id}`);
    const { manifest } = row;
    if (manifest.status === 'completed') {
      return { id, url: `${base}${library}?run=${id}`, summary: manifest.summary, timings: manifest.timings,
        scientific: manifest.provenance.ecologicalReference?.id, calculationAndArchiveMs: clock() - first,
        nativeSha256: manifest.provenance.nativeSha256, runnerSha256: manifest.provenance.runnerSha256 };
    }
    if (['failed', 'cancelled', 'interrupted'].includes(manifest.status)) throw new Error(`${id} ${manifest.status} ${JSON.stringify(manifest.diagnostic)}`);
    if (clock() - first > 200000) throw new Error(`${id} · archivage hors délai`);
    await new Promise(done => setTimeout(done, 700));
  }
}

const shared = { kit, repo, base, history, library, archiveApi, interactive, engine, evidence, entries, page, context, expect,
  routes, scenario, frame, open, inspect, inventory, buttons, field, region, summary, check, visible, write, clock, postFromUI,
  download, get, archive, checkpoint };
try {
  evidence.browser = browser.version();
  for (const [module, ids] of [
    ['cartes', ['PAGES', 'S01', 'S02', 'S03', 'S04', 'S05', 'S26']],
    ['campagnes', Array.from({ length: 14 }, (_, i) => `S${String(i + 6).padStart(2, '0')}`)],
    ['decisions', ['S20', 'S21', 'S22', 'S23', 'S24', 'S25']],
    ['bibliotheque', ['S27', 'S28', 'S29', 'S30', 'S31']],
  ]) {
    if (!routes.size || ids.some(id => routes.has(id))) await (await import(`./${module}.mjs`)).run(shared);
  }
} finally {
  await checkpoint();
  await browser.close();
}
