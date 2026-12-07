import { expect, test, type Page } from '@playwright/test';

const settings = (page: Page) => page.getByRole('region', { name: 'Configuration écologique du lac', exact: true });

async function openEcology(page: Page) {
  await page.goto('/guiers-natif');
  await page.getByRole('button', { name: 'Configuration écologique du lac', exact: true }).click();
  return settings(page);
}

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`11C bureau ${width} × ${height} · simulation et projection hors connexion`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const external: string[] = [];
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (['127.0.0.1', 'localhost'].includes(url.hostname)) return route.continue();
      external.push(url.href);
      return route.abort();
    });
    const panel = await openEcology(page);
    const map = panel.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
    await expect(map.locator('.geo-native-village')).toHaveCount(12);
    await expect(panel.getByText('Aperçu de l’état initial préparé')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await panel.getByLabel('Diffusion', { exact: true }).check();
    await panel.getByLabel('Pêcherie', { exact: true }).check();
    await panel.getByLabel('Programme de pêche').selectOption('S0');
    await panel.getByRole('button', { name: 'Simuler l’écologie' }).click();
    const playback = panel.getByRole('region', { name: 'Lecture écologique native' });
    await expect(playback).toBeVisible();
    await playback.press('End');
    await expect(playback.getByLabel('Temps simulé')).toHaveValue('7');
    await expect(panel.getByRole('definition').filter({ hasText: 'Indisponible' })).toHaveCount(0);
    await expect(panel.getByText('Croissance nette cumulée', { exact: true })).toBeVisible();
    await expect(panel.getByText(/Croissance biologique ✓ · Diffusion ✓ · Pêcherie ✓/)).toBeVisible();
    await panel.getByRole('button', { name: 'Mode atelier' }).click();
    await panel.getByRole('button', { name: 'Plein écran · Carte écologique' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(map.locator('.geo-native-village text').first()).toBeVisible();
    await expect(map).toBeInViewport({ ratio: 0.8 });
    const mapBounds = await map.boundingBox();
    const legendBounds = await panel.getByRole('region', { name: 'Légende cartographique' }).boundingBox();
    expect(mapBounds!.height).toBeGreaterThanOrEqual(260);
    expect(mapBounds!.y + mapBounds!.height).toBeLessThanOrEqual(legendBounds!.y + 1);
    await expect(panel.getByText('Croissance nette cumulée', { exact: true })).toBeInViewport();
    await page.screenshot({ path: info.outputPath(`11c-projection-${width}x${height}.png`) });
    await panel.getByRole('button', { name: 'Quitter le plein écran · Carte écologique' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    expect(external).toEqual([]);
  });
}

test('11C · profils, unités, graine, sélection manuelle et maintien du résultat', async ({ page }, info) => {
  const panel = await openEcology(page);
  await panel.getByLabel('Unité de biomasse').selectOption('t');
  await expect(panel.getByLabel('Biomasse initiale totale')).toHaveValue(/^3\.493759/);
  await panel.getByLabel('Unité de croissance').selectOption('year');
  await expect(panel.getByLabel('Taux de croissance', { exact: true })).toHaveValue('36.5');
  await panel.getByLabel('Distribution spatiale').selectOption('random');
  const fingerprint = panel.getByText('Répartition aléatoire reproductible · empreinte SHA-256');
  await fingerprint.click();
  const digest = fingerprint.locator('..').locator('code');
  await expect(digest).toHaveText(/^[a-f0-9]{64}$/);
  const before = await digest.textContent();
  await panel.getByLabel('Graine aléatoire').fill('42');
  await expect(digest).not.toHaveText(before!);
  await panel.getByLabel('Graine aléatoire').fill('1');
  await expect(digest).toHaveText(before!);
  await panel.getByLabel('Distribution spatiale').selectOption('manual');
  await panel.getByRole('button', { name: 'Modifier les poids sur la carte' }).click();
  await panel.getByLabel('Population aquatique').selectOption('C0198');
  await expect(panel.getByText('1 population sélectionnée (en bleu).')).toBeVisible();
  await panel.getByRole('button', { name: 'Sélectionner tout le lac' }).click();
  await panel.getByRole('button', { name: 'Appliquer le poids' }).click();
  await panel.getByRole('button', { name: 'Valider les poids et répartir la biomasse' }).click();
  await page.screenshot({ path: info.outputPath('11c-etat-initial-manuel.png'), fullPage: true });
  await panel.getByRole('button', { name: 'Simuler l’écologie' }).click();
  const playback = panel.getByRole('region', { name: 'Lecture écologique native' });
  await expect(playback).toBeVisible();
  await panel.getByLabel('Profil écologique').selectOption('viablab');
  await expect(panel.getByLabel('Biomasse initiale totale')).toHaveValue('');
  await expect(panel.getByRole('button', { name: 'Simuler l’écologie' })).toBeDisabled();
  await panel.getByLabel('Biomasse initiale totale').fill('1000');
  await panel.getByRole('button', { name: 'Simuler l’écologie' }).click();
  await expect(panel.getByRole('alert')).toContainText('Le dernier résultat valide reste disponible');
  await expect(playback).toBeVisible();
});
