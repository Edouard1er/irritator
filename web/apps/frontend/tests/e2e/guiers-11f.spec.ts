import { expect, test } from '@playwright/test';
import { experimentApi, experimentMediaType } from '../../../../packages/contracts/guiers-experiments';

const path = '/guiers-natif/experiences';
const witness = process.env.GUIERS_11F_TEST_RUN;
const large = process.env.GUIERS_11F_TEST_LARGE;

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`11F bureau ${width} × ${height} · lecture, recherche et inspection individuelle`, async ({ page, request }, info) => {
    test.skip(!witness, 'La recette doit disposer du témoin 11F déjà archivé.');
    const id = large && width === 1920 ? large : witness;
    const archive = await request.get(`${experimentApi}/runs/${id}/map`);
    expect(archive.ok()).toBe(true);
    const boat: string = (await archive.json()).fleet.boats.at(-1).id;
    const errors: string[] = [];
    const requests: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.hostname === '127.0.0.1' ? route.continue() : route.abort();
    });
    await page.setViewportSize({ width, height });
    await page.goto(`${path}?run=${id}`);
    await expect(page.getByRole('heading', { name: 'Bibliothèque des expériences' })).toBeVisible();
    await expect(page.getByText('Résultat archivé', { exact: true })).toBeVisible();
    const reader = page.getByRole('region', { name: 'Lecteur de résultats archivés' });
    const map = reader.getByRole('group', { name: 'Carte du lac de Guiers et pirogues archivées' });
    await expect(map.locator('path').first()).toBeVisible();
    await expect(map.getByText('Témèye Toucouleur', { exact: true })).toBeVisible();
    await expect(map.getByText(/\(X1\)/)).toBeVisible();
    await expect(reader.getByText('Biomasse libre', { exact: true })).toBeVisible();
    const slider = reader.getByRole('slider', { name: 'Date simulée' });
    await slider.press('End');
    await expect(reader.getByText('Jour 7 / 7', { exact: true })).toBeVisible();
    await reader.focus();
    await reader.press('ArrowLeft');
    await expect(reader.getByText('Jour 7 / 7', { exact: true })).toHaveCount(0);
    await expect.poll(() => requests.some(text => text.includes('/boats/'))).toBe(false);
    await reader.getByLabel('Rechercher une pirogue').fill(boat);
    await reader.getByRole('combobox', { name: 'Pirogue', exact: true }).selectOption({ label: boat });
    await expect(reader.getByLabel('Fiche de la pirogue')).toContainText(boat);
    await reader.getByText('Dates de navigation et émissions du moteur', { exact: true }).click();
    await expect(reader.getByText(/N\d+-O1 · deploy/).first()).toBeVisible();
    await reader.getByRole('button', { name: 'Plein écran' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await page.screenshot({ path: info.outputPath(`11f-lecteur-${width}x${height}.png`) });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const { metrics } = await cdp.send('Performance.getMetrics');
    await info.attach('Chromium - mémoire du tas et DOM', { contentType: 'application/json',
      body: Buffer.from(JSON.stringify(metrics.filter(metric => ['JSHeapUsedSize', 'JSHeapTotalSize', 'Nodes'].includes(metric.name)))) });
    await reader.getByRole('button', { name: 'Plein écran' }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(requests.filter(value => value.startsWith('POST ') && value.includes('/run'))).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('11F bureau 1920 × 1080 · notes privées, export, import et duplication', async ({ page, request }) => {
  test.skip(!witness, 'La recette doit disposer du témoin 11F déjà archivé.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`${path}?run=${witness}`);
  await page.getByText(/Notes, hypothèses et annotations/).click();
  const note = `Proposition de qualification Desktop, confidentielle ${Date.now()}`;
  await page.getByLabel('Texte de l’annotation').fill(note);
  await page.getByRole('button', { name: 'Ajouter l’annotation' }).click();
  await expect(page.getByText(note, { exact: true })).toBeVisible();
  const response = await request.get(`${experimentApi}/runs/${witness}/export`);
  expect(response.ok()).toBe(true);
  const archive = await response.body();
  expect(archive.subarray(0, archive.indexOf(10)).toString()).not.toContain('Proposition de qualification Desktop');
  expect(archive.length).toBeGreaterThan(10 * 1024 * 1024);
  await page.getByLabel('Importer une archive').setInputFiles({ name: 'temoin.guiers-experiment', mimeType: experimentMediaType, buffer: archive });
  await expect(page.getByText('Archive validée et importée.')).toBeVisible();
  await page.getByRole('button', { name: 'Dupliquer la configuration' }).click();
  await expect(page.getByRole('heading', { name: /copie.*Brouillon/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Configuration et paramètres d’exécution (JSON)' })).toHaveValue(/b100-c3/);
  await page.getByLabel('Rechercher', { exact: true }).fill('n’existe pas');
  await expect(page.getByText('Aucune exécution correspondante.')).toBeVisible();
});
