import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { CampaignDocument, CampaignRun } from '../../../../packages/contracts/guiers-campaign';

const atelier = '/guiers-natif/atelier-mbane';

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`05H · génération et projection ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(atelier + '?demo=05');
    const summary = page.getByRole('region', { name: 'Bilan de génération' });
    await expect(summary).toContainText('Pirogues opérationnelles20');
    await page.getByRole('button', { name: 'Configurer la flotte' }).press('Enter');
    await expect(page.getByLabel('Mode de sélection')).toHaveValue('proximity');
    await page.getByRole('button', { name: 'Générer la flotte' }).click();
    await expect(page.getByText('20 pirogues générées.')).toBeVisible();
    await expect(summary).toContainText('Séances réalisables40');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await summary.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`bilan-${width}.png`) });
    const map = page.getByRole('region', { name: 'Carte de l’atelier' });
    await map.getByRole('button', { name: 'Plein écran · Carte de l’atelier', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(map.getByText('Bleu · itinéraires nautiques')).toBeVisible();
    await expect(map.locator('.geo-native-port text').first()).toBeVisible();
    await page.screenshot({ path: info.outputPath(`projection-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('05H · une flotte partielle conserve les pirogues et les diagnostics dans l’export', async ({ page }, info) => {
  await page.goto(atelier);
  await page.getByRole('tab', { name: 'Scénarios enregistrés' }).click();
  await page.getByRole('button', { name: 'Ouvrir MB-C05-R05', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Bilan de génération' });
  await expect(summary).toContainText('Pirogues maintenues au port3');
  const fleet = page.getByRole('region', { name: 'Flotte de pêche' });
  await fleet.getByRole('button', { name: 'P001', exact: true }).press('Enter');
  await expect(page.getByText('Accès nautique indisponible · P001')).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter configuration', exact: true }).click()]);
  const path = info.outputPath('flotte-partielle.json');
  await download.saveAs(path);
  const document = JSON.parse(await readFile(path, 'utf8')) as CampaignDocument;
  expect(document.resolution?.plan.boats.filter(row => row.state === 'access')).toHaveLength(3);
  await page.locator('#mbane-campaign-file').setInputFiles(path);
  await expect(page.getByText('Configuration de campagne importée.')).toBeVisible();
  const [response] = await Promise.all([page.waitForResponse('**/api/v2/guiers-campaign/run'),
    page.getByRole('button', { name: 'Lancer la campagne', exact: true }).click()]);
  expect(response.ok()).toBeTruthy();
  const data = await response.json() as CampaignRun;
  expect(data.mode).toBe('ecology');
  if (data.mode === 'ecology') {
    expect(data.result.activity.boats).toHaveLength(20);
    expect(data.result.activity.boats.filter(boat => !boat.trips.length)).toHaveLength(3);
  }
});

test('05G · capacité par défaut et conservation d’une valeur personnalisée', async ({ page }) => {
  await page.goto(atelier);
  await page.getByRole('button', { name: 'Paramètres de biomasse', exact: true }).click();
  const capacity = page.getByLabel('Capacité K (kg/km²)', { exact: true });
  await expect(capacity).toHaveValue('800');
  await capacity.fill('650');
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-500');
  await expect(capacity).toHaveValue('650');
  await page.getByRole('tab', { name: 'Activités de pêche' }).click();
  await page.getByRole('tab', { name: 'Le lac' }).click();
  await page.getByRole('button', { name: 'Paramètres de biomasse', exact: true }).click();
  await expect(capacity).toHaveValue('650');
});
