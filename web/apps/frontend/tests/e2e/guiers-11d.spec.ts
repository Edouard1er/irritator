import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const summary = 'Campagne de pêche personnalisée';
const planName = 'Aperçu du programme de campagne';
const results = (page: Page) => page.getByRole('region', { name: 'Résultats natifs de la campagne' });

async function validate(page: Page) {
  await page.getByRole('button', { name: 'Valider et afficher l’aperçu' }).click();
  const preview = page.getByRole('region', { name: planName });
  await expect(preview).toBeVisible();
  return preview;
}

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`11D bureau ${width} × ${height} · génération, édition, résultat et projection`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const external: string[] = [];
    const pageErrors: Error[] = [];
    page.on('pageerror', error => pageErrors.push(error));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (['127.0.0.1', 'localhost'].includes(url.hostname)) return route.continue();
      external.push(url.href);
      return route.abort();
    });
    await page.goto('/guiers-natif?campagne=1');
    await expect(page.getByText(summary, { exact: true })).toBeVisible();
    await page.getByLabel('Nombre de pirogues', { exact: true }).fill('5');
    await page.getByLabel('Pirogues actives', { exact: true }).fill('2');
    await page.getByLabel('Cycles par pirogue active', { exact: true }).fill('3');
    await page.getByLabel('Rester sur le site jusqu’au retrait').check();
    await page.getByRole('button', { name: 'Générer la flotte' }).click();
    await page.getByLabel('Rechercher une pirogue').fill('P002');
    const selected = page.getByRole('button', { name: 'P002', exact: true });
    await selected.press('Enter');
    await expect(page.getByRole('group', { name: 'Programme individuel' })).toBeVisible();
    await page.getByLabel('Destination du cycle').selectOption('G2');
    await page.getByLabel('Choix des destinations').selectOption('random');
    await page.getByLabel('Graine spatiale').fill('75');
    const preview = await validate(page);
    const calendar = preview.getByRole('table', { name: 'Calendrier de la flotte' });
    await expect(calendar.getByRole('row')).toHaveCount(19);
    await expect(preview.getByText('288 km·h', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Lancer la campagne native' }).click();
    await expect(results(page).getByText('288 km·h', { exact: true })).toBeVisible();
    await expect(calendar.getByText('Opération native', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await results(page).getByRole('heading').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`11d-resultat-${width}x${height}.png`) });
    const map = preview.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
    await expect(map.locator('.geo-native-village')).toHaveCount(12);
    const before = await map.getAttribute('viewBox');
    await map.press('ArrowRight');
    await expect(map).not.toHaveAttribute('viewBox', before!);
    await preview.getByRole('button', { name: 'Plein écran · Carte de la campagne' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(map).toBeInViewport({ ratio: 0.85 });
    const destination = map.locator('text').filter({ hasText: /^G2 · Secteur nord$/ });
    await expect(destination).toBeVisible();
    const fontPixels = await destination.evaluate(text => Number.parseFloat(getComputedStyle(text).fontSize) *
      (text as SVGGraphicsElement).getScreenCTM()!.d);
    expect(fontPixels).toBeGreaterThanOrEqual(10);
    await page.screenshot({ path: info.outputPath(`11d-projection-${width}x${height}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    expect(external).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test('11D · export et import vérifiés, campagne commune aux parcours couplé et écologique', async ({ page }, info) => {
  await page.goto('/guiers-natif?campagne=1');
  await page.getByLabel('Nom de la campagne').fill('Campagne transférée');
  await validate(page);
  const capture = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter la configuration' }).click();
  const configFile = info.outputPath('campagne.json');
  await (await capture).saveAs(configFile);
  const configuration = JSON.parse(await readFile(configFile, 'utf8'));
  expect(configuration.format).toBe('guiers-campaign');
  const nativeCapture = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le programme natif' }).click();
  const nativeFile = info.outputPath('programme-natif.json');
  await (await nativeCapture).saveAs(nativeFile);
  const native = JSON.parse(await readFile(nativeFile, 'utf8'));
  expect(native.campaignSha256).toBe(configuration.sha256);
  expect(native.payload.trips).toHaveLength(3);
  await page.getByLabel('Nom de la campagne').fill('Brouillon');
  await expect(page.getByRole('button', { name: 'Lancer la campagne native' })).toBeDisabled();
  await page.getByLabel('Importer une campagne').setInputFiles(configFile);
  await expect(page.getByLabel('Nom de la campagne')).toHaveValue('Campagne transférée');
  await page.getByLabel('Diffusion et pêche couplées').check();
  await page.getByText(summary, { exact: true }).click();
  await validate(page);
  await page.getByRole('button', { name: 'Lancer la campagne native' }).click();
  await expect(results(page)).toContainText('Diffusion et pêcherie · sans croissance');
  await page.getByRole('button', { name: 'Configuration écologique du lac', exact: true }).click();
  const ecology = page.getByRole('region', { name: 'Configuration écologique du lac', exact: true });
  await ecology.getByLabel('Pêcherie', { exact: true }).check();
  await ecology.getByText(summary, { exact: true }).click();
  await expect(ecology.getByLabel('Nom de la campagne')).toHaveValue('Campagne transférée');
  await validate(page);
  await page.getByRole('button', { name: 'Lancer la campagne native' }).click();
  await expect(results(page)).toContainText('Production nette cumulée');
  await expect(ecology.getByRole('region', { name: 'Lecture écologique native' })).toBeVisible();
});
