import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { test, expect, type Page } from '@playwright/test';

const endpoint = '/api/v1/graph-generic/run';
const proof = process.env.IRRITATOR_GENERIC_PROOF;
const mode = (page: Page) => page.getByRole('group', { name: 'Mode du graphe personnalisé' });
const simulate = (page: Page) => page.getByRole('button', { name: 'Simuler', exact: true });
const heading = (page: Page) => page.getByRole('heading', { name: 'Graphe personnalisé', exact: true });
const openGeneric = (page: Page) => page.getByRole('button', { name: 'Graphe personnalisé', exact: true }).click();

async function run(page: Page, url = endpoint) {
  const response = page.waitForResponse(response => new URL(response.url()).pathname === url);
  const started = performance.now();
  await simulate(page).click();
  const native = await response;
  expect(native.status()).toBe(200);
  const body = await native.body();
  const validation = JSON.parse(body.toString('utf8'));
  await expect(page.getByRole('slider', { name: 'Temps simulé' })).toBeVisible();
  await expect(page.getByRole('main').locator('footer')).toContainText(validation.runId);
  const displayMs = performance.now() - started;
  const resource = await page.evaluate(url => {
    const entry = performance.getEntriesByName(url, 'resource').at(-1) as PerformanceResourceTiming | undefined;
    return entry && { ttfbMs: entry.responseStart - entry.requestStart, transferMs: entry.responseEnd - entry.responseStart };
  }, native.url());
  return { validation, displayMs, bytes: body.length, ...resource };
}

test('attend que le choix du graphe soit interactif avant de proposer le clic', async ({ page }) => {
  const scripts = Promise.withResolvers<void>();
  await page.route(/\/_next\/static\/.*\.js(?:\?.*)?$/, async route => {
    await scripts.promise;
    await route.continue();
  });
  await page.goto('/graphe', { waitUntil: 'commit' });
  const generic = page.getByRole('button', { name: 'Graphe personnalisé', exact: true });
  try {
    await expect(generic).toBeDisabled();
  } finally {
    scripts.resolve();
  }
  await generic.click();
  await expect(heading(page)).toBeVisible();
});

test('édite les populations et connexions, déplace une population et réimporte le JSON', async ({ page }) => {
  await page.goto('/graphe');
  await openGeneric(page);
  await expect(heading(page)).toBeVisible();
  await page.getByRole('button', { name: 'Ajouter une population' }).click();
  const inspector = page.getByRole('complementary', { name: 'Paramètres de la sélection' });
  await expect(inspector).toContainText('Population P1');
  const svg = page.getByRole('group', { name: '3 cellules et 1 arêtes' });
  const selected = svg.getByRole('button', { name: 'Sélectionner P1' });
  const initialX = Number(await inspector.getByLabel('P1 X', { exact: true }).inputValue());
  const node = await selected.locator('circle').last().boundingBox();
  expect(node).toBeTruthy();
  await page.mouse.move(node!.x + node!.width / 2, node!.y + node!.height / 2);
  await page.mouse.down();
  await page.mouse.move(node!.x + node!.width / 2 + 50, node!.y + node!.height / 2 + 20, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number(await inspector.getByLabel('P1 X', { exact: true }).inputValue())).toBeGreaterThan(initialX);
  await page.getByLabel('Seconde population').selectOption('P1');
  await page.getByRole('button', { name: 'Ajouter la connexion' }).click();
  await expect(inspector).toContainText('Connexion L2');
  await page.getByRole('main').getByText('Édition tabulaire', { exact: true }).click();
  await page.getByRole('table', { name: 'Connexions' }).getByLabel('L2 G (km²/j)').fill('0');
  await expect(inspector.getByLabel('L2 G (km²/j)')).toHaveValue('0');
  const prepared = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter JSON' }).click();
  const exported = await prepared;
  const content = await readFile((await exported.path())!);
  const graph = JSON.parse(content.toString('utf8'));
  expect(graph.edges[1]).toEqual({ id: 'L2', sourceId: 'A', targetId: 'P1', conductanceKm2PerDay: 0 });

  await page.getByRole('button', { name: 'Sélectionner P1' }).click();
  await page.getByRole('button', { name: 'Supprimer la population' }).click();
  await expect(page.getByRole('group', { name: 'Confirmer la suppression' })).toContainText('1 connexion');
  await page.getByRole('button', { name: 'Confirmer la suppression' }).click();
  await expect(page.getByRole('group', { name: '2 cellules et 1 arêtes' })).toBeVisible();
  await page.getByLabel('Importer JSON').setInputFiles({ name: 'graphe.json', mimeType: 'application/json', buffer: content });
  await expect(page.getByRole('status')).toContainText('Graphe importé');
  await expect(page.getByRole('group', { name: '3 cellules et 2 arêtes' })).toBeVisible();
  await page.getByRole('button', { name: 'Sélectionner L2' }).click();
  await expect(inspector.getByLabel('L2 G (km²/j)')).toHaveValue('0');
  await page.getByRole('button', { name: 'Supprimer la connexion' }).click();
  await expect(page.getByRole('group', { name: '3 cellules et 1 arêtes' })).toBeVisible();
  await inspector.getByLabel('A A (km²)', { exact: true }).fill('0');
  await expect(simulate(page)).toBeDisabled();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('A · A');
});

test('joue les quatre modèles natifs, mesure le rendu et fige la configuration de chaque résultat', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/graphe');
  await openGeneric(page);
  const performanceByPreset = {};
  for (const [preset, expected] of [['cross', 43], ['pair', 16], ['historical', 82], ['grid', 255]] as const) {
    await mode(page).getByRole('button', { name: 'Configuration' }).click();
    await page.getByLabel('Modèle', { exact: true }).selectOption(preset);
    await page.getByRole('button', { name: 'Charger le modèle' }).click();
    if (proof && preset === 'cross') {
      await page.getByRole('button', { name: 'Sélectionner C0' }).click();
      await page.screenshot({ path: resolve(proof, 'configuration.png'), fullPage: true });
    }
    const { validation, ...times } = await run(page);
    expect(validation.solver).toBe('QSS3');
    expect(Object.keys(validation.observations)).toHaveLength(expected);
    Object.assign(performanceByPreset, { [preset]: times });
    if (preset === 'grid') {
      await page.getByRole('button', { name: 'Sélectionner C22' }).click();
      await page.getByRole('slider', { name: 'Temps simulé' }).fill('35');
      await page.getByRole('main').getByText('Courbes globales', { exact: true }).click();
      if (proof) await page.screenshot({ path: resolve(proof, 'resultats.png'), fullPage: true });
    }
  }
  await expect(page.getByRole('group', { name: '25 cellules et 40 arêtes' })).toBeVisible();
  await mode(page).getByRole('button', { name: 'Configuration' }).click();
  await page.getByRole('button', { name: 'Sélectionner C22' }).click();
  await page.getByRole('complementary', { name: 'Paramètres de la sélection' }).getByLabel('C22 A (km²)').fill('2');
  await expect(page.getByRole('status')).toContainText('calcul précédent');
  await mode(page).getByRole('button', { name: 'Résultats' }).click();
  await expect(page.getByRole('complementary', { name: 'Cellule C22' })).toContainText('1,00 km²');
  expect(errors).toEqual([]);
  if (proof) await writeFile(resolve(proof, 'browser-metrics.json'), JSON.stringify(performanceByPreset, null, 2));
});

test('conserve le résultat 6D et récupère après annulation et échec du graphe personnalisé', async ({ page }) => {
  await page.goto('/graphe');
  await page.getByLabel('Horizon (j)', { exact: true }).fill('2');
  await run(page, '/api/v2/graph6d/run');
  await openGeneric(page);
  await mode(page).getByRole('button', { name: 'Configuration' }).click();
  await page.getByLabel('Observations').selectOption('biomass');
  await run(page);
  await expect(page.getByRole('heading', { name: 'Biomasse observée' })).toBeVisible();
  // Hold the browser response to exercise cancel even if the real run would finish quickly.
  let resume: () => void = () => {};
  const hold = new Promise<void>(resolve => { resume = resolve; });
  await page.route('**' + endpoint, async route => {
    await hold;
    await route.abort().catch(() => {});
  }, { times: 1 });
  await simulate(page).click();
  await page.getByRole('button', { name: 'Annuler la simulation' }).click();
  resume();
  await expect(page.getByRole('status')).toContainText('Simulation annulée');
  await expect(page.getByRole('heading', { name: 'Biomasse observée' })).toBeVisible();
  await page.route('**' + endpoint, route => route.fulfill({
    status: 504, json: { error: { code: 'ENGINE_TIMEOUT' } },
  }), { times: 1 });
  await simulate(page).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('délai autorisé');
  await run(page);
  await page.getByRole('button', { name: 'Expérience 6D', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Temps simulé' })).toHaveAttribute('max', '2');
  await expect(page.getByRole('heading', { name: 'Expérience 6D · Diffusion pondérée' })).toBeVisible();
  await openGeneric(page);
  await expect(page.getByRole('heading', { name: 'Biomasse observée' })).toBeVisible();
});

test('l’API refuse une référence de connexion inconnue', async ({ page, request }) => {
  await page.goto('/graphe');
  await openGeneric(page);
  const response = page.waitForResponse(response => new URL(response.url()).pathname === endpoint);
  await simulate(page).click();
  const valid = (await response).request().postDataJSON();
  valid.edges[0].targetId = 'Inconnue';
  const invalid = await request.post(endpoint, { data: valid });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).error.code).toBe('INVALID_MODEL');
});
