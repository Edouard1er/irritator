import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { CoupledResult } from '../../../../packages/contracts/guiers-coupled';

const endpoint = '/api/v2/guiers-coupled/run';

test('Guiers 8B-UI préserve les valeurs et les commandes dans les deux modes plein écran', async ({ page }, info) => {
  const shots = process.env.IRRITATOR_GUIERS_UI_CAPTURES ?? info.outputPath('captures');
  await mkdir(shots, { recursive: true });
  let runs = 0;
  const replies: Promise<CoupledResult>[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().includes('/api/')) runs++;
  });
  page.on('response', response => {
    if (response.ok() && response.url().endsWith(endpoint)) replies.push(response.json());
  });
  await page.goto('/guiers-natif', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Diffusion et pêche couplées').check();
  await page.getByRole('button', { name: 'Comparer S0, S1 et S2' }).click();

  const table = page.getByRole('region', { name: 'Comparaison des scénarios de pêche' });
  await expect(table).toBeVisible();
  const results = await Promise.all(replies);
  expect(results).toHaveLength(3);
  for (const [i, capture] of ['4,08', '2,25', '11,37'].entries()) {
    const result = results[i]!;
    const row = table.getByRole('row').filter({ hasText: new RegExp(`S${i} ·`) });
    const cells = row.getByRole('cell');
    await expect(cells.nth(0)).toHaveText(capture);
    await expect(cells.nth(0).locator('data')).toHaveAttribute('value', String(result.series.mass.at(-2)));
    await expect(cells.nth(2)).toHaveText(i === 1 ? '240,00' : '480,00');
    await expect(cells.nth(3)).toHaveText(i === 1 ? '5' : '10');
    const reference = process.env.IRRITATOR_GUIERS_8C_REFERENCE;
    if (reference) {
      const baseline: CoupledResult = JSON.parse(await readFile(join(reference, `S${i}.json`), 'utf8'));
      for (const key of ['series', 'parameters', 'cells', 'edges', 'shares', 'configuration'] as const) {
        expect(result[key]).toEqual(baseline[key]);
      }
      for (const key of ['effort', 'boats', 'nets', 'events', 'geometries'] as const) {
        expect(result.activity[key]).toEqual(baseline.activity[key]);
      }
    }
  }

  const map = page.getByRole('region', { name: 'Carte du couplage' });
  const svg = map.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const legend = map.getByRole('region', { name: 'Légende cartographique' });
  const scale = await legend.innerText();
  const reader = page.getByRole('region', { name: 'Lecture de la simulation couplée' });
  const slider = reader.getByRole('slider');
  const mapFull = page.getByRole('button', { name: 'Plein écran · Carte', exact: true });
  const workspaceFull = page.getByRole('button', { name: 'Plein écran · Espace de simulation', exact: true });
  const originalView = await svg.getAttribute('viewBox');
  const colors = await svg.locator('.geo-simulation-cells path').evaluateAll(cells => [...new Set(cells.map(cell => cell.getAttribute('fill')))]);
  expect(colors).toContain('#a70f1b');
  expect(colors).toContain('#fff1f0');
  await map.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(shots, '01-densite-rouge.png') });

  const flux = map.getByRole('checkbox', { name: 'Flux de biomasse' });
  await flux.check();
  await expect(svg.locator('[marker-mid]').first()).toBeVisible();
  await map.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(shots, '02-densite-et-flux.png') });
  await flux.uncheck();

  await slider.fill('0.4');
  await expect(map.locator('[data-fishing-net]').first()).toBeVisible();
  await expect(map.locator('[data-fishing-boat]').first()).toBeVisible();
  await map.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(shots, '03-pirogues-et-filets.png') });
  const inspector = page.getByRole('complementary', { name: 'Inspection du couplage' });
  const cell = inspector.getByRole('combobox', { name: 'Cellule', exact: true });
  await cell.selectOption('C0134');
  await flux.check();
  const selectedView = await svg.getAttribute('viewBox');
  expect(selectedView).not.toBe(originalView);
  const width = (await svg.boundingBox())!.width;

  await mapFull.click();
  const exitMap = page.getByRole('button', { name: 'Quitter le plein écran · Carte', exact: true });
  await expect(exitMap).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => !!document.fullscreenElement?.querySelector('svg[viewBox]'))).toBe(true);
  await expect(workspaceFull).toBeDisabled();
  await expect.poll(async () => (await svg.boundingBox())!.width).toBeGreaterThan(width);
  await expect(legend).toBeInViewport();
  await expect(reader.getByText('Expérimental · non calibré · croissance désactivée')).toBeVisible();
  await expect(svg).toHaveAttribute('viewBox', selectedView!);
  await expect(slider).toHaveValue('0.4');
  await expect(cell).toHaveValue('C0134');
  await expect(flux).toBeChecked();
  await reader.getByRole('combobox', { name: 'Vitesse de lecture' }).selectOption('2');
  await reader.getByRole('button', { name: 'Lire le couplage' }).click();
  await expect(slider).not.toHaveValue('0.4');
  await reader.getByRole('button', { name: 'Pause', exact: true }).click();
  await slider.fill('0.4');
  await reader.getByRole('combobox', { name: 'Scénario affiché' }).selectOption('S2');
  await expect(slider).toHaveValue('0.4');
  await expect(cell).toHaveValue('C0134');
  await expect(legend).toHaveText(scale, { useInnerText: true });
  await map.getByRole('button', { name: 'Recentrer le lac' }).click();
  await expect(svg).toHaveAttribute('viewBox', originalView!);
  await page.screenshot({ path: join(shots, '04-carte-plein-ecran.png') });
  await page.keyboard.press('Escape');
  await expect(mapFull).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
  await expect(slider).toHaveValue('0.4');
  await expect(flux).toBeChecked();
  await expect(cell).toHaveValue('C0134');

  await page.getByRole('button', { name: 'Mode atelier' }).click();
  await expect(page.getByLabel('Capturabilité expérimentale')).toBeHidden();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.width, height: 1800 });
  await workspaceFull.click();
  const exitWorkspace = page.getByRole('button', { name: 'Quitter le plein écran · Espace de simulation', exact: true });
  await expect(exitWorkspace).toHaveAttribute('aria-pressed', 'true');
  await expect(mapFull).toBeDisabled();
  await expect(table).toBeVisible();
  await expect(page.getByRole('term').filter({ hasText: 'Biomasse restante' })).toBeVisible();
  await table.getByRole('button', { name: 'S1 · Réduction' }).click();
  await expect(reader.getByRole('combobox', { name: 'Scénario affiché' })).toHaveValue('S1');
  await expect(slider).toHaveValue('0.4');
  await expect(legend).toHaveText(scale, { useInnerText: true });
  await page.screenshot({ path: join(shots, '05-espace-plein-ecran.png') });
  await exitWorkspace.click();
  await expect(workspaceFull).toHaveAttribute('aria-pressed', 'false');
  await page.setViewportSize(viewport);

  await table.getByRole('button', { name: 'S2 · Redistribution' }).click();
  await reader.getByRole('button', { name: 'Aller à la fin', exact: true }).click();
  await expect(reader).toContainText('11,37 kg');
  await table.screenshot({ path: join(shots, '06-comparaison-mbane.png') });
  await expect(page.getByRole('button', { name: 'Mode atelier' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Simulation expérimentale et non calibrée.')).toBeVisible();
  await page.locator('dl[aria-label="Indicateurs de la simulation couplée"]')
    .screenshot({ path: join(shots, '07-indicateurs-format-francais.png') });
  await page.getByText('Détails scientifiques et provenance', { exact: true }).click();
  const science = page.locator('details').filter({ has: page.getByText('Détails scientifiques et provenance', { exact: true }) });
  await expect(science).toContainText('1,00 × 10⁻³');
  await expect(science).toContainText('SHA-256');
  await science.screenshot({ path: join(shots, '08-details-scientifiques.png') });
  const variable = map.getByRole('combobox', { name: 'Variable cartographiée' });
  await variable.selectOption('effort');
  await expect(legend).toContainText('Effort local (km de filet actif)');
  await variable.selectOption('capture');
  await expect(legend).toContainText('Captures cumulées (kg)');
  expect(runs).toBe(3);
});

test('Guiers 8B-UI signale le refus du plein écran et le rejet numérique sans effacer le dernier calcul', async ({ page }) => {
  await page.goto('/guiers-natif', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Diffusion et pêche couplées').check();
  const run = page.getByRole('button', { name: 'Simuler le couplage' });
  await run.click();
  const reader = page.getByRole('region', { name: 'Lecture de la simulation couplée' });
  await expect(reader).toBeVisible();
  await reader.getByRole('slider').fill('0.4');
  const alert = page.getByRole('main').getByRole('alert').filter({ hasText: 'Le plein écran est indisponible.' });
  await page.evaluate(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('Refus')); });
  await page.getByRole('button', { name: 'Plein écran · Carte', exact: true }).click();
  await expect(alert).toBeVisible();
  await page.evaluate(() => { Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined }); });
  await page.getByRole('button', { name: 'Plein écran · Carte', exact: true }).click();
  await expect(alert).toBeVisible();

  await page.route('**/api/v2/guiers-coupled/run', route => route.fulfill({
    status: 422, json: { error: { code: 'NUMERICAL_DOMAIN', message: 'Densité minimale −0.00055648069454583093.' } },
  }));
  await run.click();
  const rejection = page.getByRole('alert').filter({ hasText: 'NUMERICAL_DOMAIN' });
  await expect(rejection).toContainText('Nouvelle demande rejetée');
  await expect(rejection).toContainText('épuisement');
  await expect(rejection).toContainText('Le dernier résultat valide reste affiché');
  await expect(reader.getByRole('slider')).toHaveValue('0.4');
});
