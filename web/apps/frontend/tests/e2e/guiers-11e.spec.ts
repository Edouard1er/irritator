import { expect, test } from '@playwright/test';

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`11E bureau ${width} × ${height} · réserve, pression et comparaison native`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/guiers-natif?pression=1');
    const ecology = page.getByRole('region', { name: 'Configuration écologique du lac', exact: true });
    await expect(ecology.getByLabel('Pêcherie', { exact: true })).toBeChecked();
    const reserveSummary = ecology.locator('summary').filter({ hasText: /^Gestion des réserves/ });
    await reserveSummary.click();
    await ecology.getByRole('button', { name: 'Créer une réserve' }).click();
    await ecology.getByLabel('Nom de la réserve').fill('Réserve de projection');
    await ecology.getByRole('button', { name: 'Sélectionner tout le lac' }).click();
    await ecology.getByLabel('Régime d’application').selectOption('residual-pressure');
    const coefficient = ecology.getByLabel('Pression de pêche maintenue dans la réserve (%)');
    await expect(coefficient).toHaveValue('25');
    await coefficient.fill('37.5');
    await ecology.getByRole('button', { name: '50 %', exact: true }).press('Enter');
    await expect(coefficient).toHaveValue('50');
    await ecology.getByRole('button', { name: 'Valider la réserve' }).click();
    await expect(ecology.locator('[data-reserve-state="active"][data-reserve-application="experimental"]').first()).toBeVisible();
    await ecology.getByLabel('Rechercher une pirogue').fill('P001');
    await expect(ecology.getByRole('button', { name: 'P001', exact: true })).toBeVisible();
    await ecology.getByRole('button', { name: 'Valider et afficher l’aperçu' }).click();
    const preview = ecology.getByRole('region', { name: 'Aperçu du programme de campagne' });
    await expect(preview.getByText(/incompatibles avec la réglementation/)).toBeVisible();
    await ecology.getByRole('button', { name: 'Lancer la campagne native' }).click();
    const result = ecology.getByRole('region', { name: 'Résultats natifs de la campagne' });
    await expect(result.getByText('Effort effectif cumulé', { exact: true })).toBeVisible();
    await result.getByRole('slider').press('Home');
    await result.getByRole('slider').press('End');
    await preview.getByRole('button', { name: 'Comparer les pressions de pêche' }).click();
    const comparison = ecology.getByRole('region', { name: 'Comparaison native des pressions de pêche' });
    await expect(comparison.getByRole('rowheader', { name: '100 %', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(comparison.getByRole('row', { name: /^0 %/ })).toContainText('Indisponible');
    await comparison.getByRole('heading').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`11e-comparaison-${width}x${height}.png`) });
    await preview.getByRole('button', { name: 'Plein écran · Carte de la campagne' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(preview.locator('.geo-native-village')).toHaveCount(12);
    await page.screenshot({ path: info.outputPath(`11e-projection-${width}x${height}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    const reserves = reserveSummary.locator('..');
    await reserves.getByRole('button', { name: 'Modifier', exact: true }).click();
    await coefficient.fill('75');
    await ecology.getByRole('button', { name: 'Valider la réserve' }).click();
    await expect(ecology.getByRole('button', { name: 'Lancer la campagne native' })).toBeDisabled();
    await expect(comparison.getByText(/aperçu précédent/)).toBeVisible();
    await expect(result).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test('11E bureau · annuler une comparaison conserve la variante déjà validée', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/guiers-natif?pression=1');
  const ecology = page.getByRole('region', { name: 'Configuration écologique du lac', exact: true });
  await ecology.locator('summary').filter({ hasText: /^Gestion des réserves/ }).click();
  await ecology.getByRole('button', { name: 'Créer une réserve' }).click();
  await ecology.getByLabel('Nom de la réserve').fill('Réserve de comparaison');
  await ecology.getByRole('button', { name: 'Sélectionner tout le lac' }).click();
  await ecology.getByLabel('Régime d’application').selectOption('residual-pressure');
  await ecology.getByRole('button', { name: 'Valider la réserve' }).click();
  await ecology.getByRole('button', { name: 'Valider et afficher l’aperçu' }).click();
  const compare = ecology.getByRole('button', { name: 'Comparer les pressions de pêche' });
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/guiers-campaign/compare-pressure', async route => {
    if (route.request().postDataJSON().coefficient !== 0) return route.continue();
    await pending;
    await route.abort();
  });
  await compare.click();
  try {
    await expect(ecology.getByRole('rowheader', { name: 'Sans réserve', exact: true })).toBeVisible();
    await ecology.getByRole('button', { name: 'Annuler la requête de campagne' }).click();
    await expect(compare).toBeEnabled();
    await expect(ecology.getByRole('rowheader', { name: 'Sans réserve', exact: true })).toBeVisible();
    await expect(ecology.getByRole('rowheader', { name: '0 %', exact: true })).toHaveCount(0);
  } finally { release(); }
});
