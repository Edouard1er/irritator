import { expect, test } from '@playwright/test';

for (const [width, height, boats] of [[1366, 768, 200], [1920, 1080, 100], [2560, 1440, 306]] as const) {
  test(`11D.1 bureau ${width} × ${height} · ${boats} pirogues et trois cycles`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const configuredBudget = page.waitForResponse(response => response.url().endsWith('/guiers-campaign/budgets') && response.ok());
    await page.goto('/guiers-natif?campagne=1');
    await configuredBudget;
    await page.getByRole('button', { name: 'Configuration écologique du lac', exact: true }).click();
    const ecology = page.getByRole('region', { name: 'Configuration écologique du lac', exact: true });
    await ecology.getByLabel('Croissance biologique', { exact: true }).check();
    await ecology.getByLabel('Diffusion', { exact: true }).check();
    await ecology.getByLabel('Pêcherie', { exact: true }).check();
    const summary = ecology.getByText('Campagne de pêche personnalisée', { exact: true });
    const fleetSize = ecology.getByLabel('Nombre de pirogues', { exact: true });
    if (!await fleetSize.isVisible()) await summary.click();
    await fleetSize.fill(String(boats));
    await ecology.getByLabel('Cycles par pirogue active', { exact: true }).fill('3');
    await ecology.getByRole('group', { name: 'Modèle collectif' }).locator('select')
      .filter({ has: page.locator('option[value="fixed"]') }).selectOption('fixed', { timeout: 8000 });
    await ecology.getByRole('button', { name: 'Générer la flotte' }).click();
    await ecology.getByRole('button', { name: 'Valider et afficher l’aperçu' }).click();
    const preview = ecology.getByRole('region', { name: 'Aperçu du programme de campagne' });
    await expect(preview).toBeVisible({ timeout: 40_000 });
    await expect(preview.getByText('Instances natives', { exact: true }).locator('..')).toContainText(String(boats * 3));
    await expect(preview.getByRole('button', { name: 'Page suivante' })).toBeVisible();
    await preview.getByLabel('Rechercher un équipement').fill(`F${boats}`);
    await expect(preview.getByRole('table', { name: 'Calendrier de la flotte' }).getByRole('row')).toHaveCount(10);
    await expect(preview.getByRole('rowheader', { name: `P${boats}`, exact: true })).toHaveCount(9);
    await ecology.getByLabel('Rechercher une pirogue').fill(`P${boats}`);
    await ecology.getByRole('button', { name: `P${boats}`, exact: true }).press('Enter');
    await expect(ecology.getByRole('group', { name: 'Programme individuel' })).toBeVisible();

    if (boats === 100) {
      const launch = ecology.getByRole('button', { name: 'Lancer la campagne native' });
      await launch.click();
      const result = ecology.getByRole('region', { name: 'Résultats natifs de la campagne' });
      await expect(result).toBeVisible({ timeout: 45_000 });
      await expect(result.getByText('Production nette cumulée')).toBeVisible();
      const slider = result.getByRole('slider');
      const reading = await slider.evaluate(async element => {
        const start = performance.now();
        const input = element as HTMLInputElement;
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        for (let i = 0; i < 12; i++) {
          set.call(input, String(Number(input.max) * i / 12));
          input.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        }
        return performance.now() - start;
      });
      const session = await page.context().newCDPSession(page);
      await session.send('Performance.enable');
      const { metrics } = await session.send('Performance.getMetrics');
      await info.attach('lecture', { contentType: 'application/json', body: JSON.stringify({ durationMs: reading,
        heap: metrics.find(item => item.name === 'JSHeapUsedSize')?.value }) });
      const dispatched = page.waitForRequest(request => request.url().endsWith('/guiers-campaign/run'));
      await launch.click();
      await dispatched;
      await ecology.getByRole('button', { name: 'Annuler la requête de campagne' }).click();
      await expect(launch).toBeEnabled();
      await expect(result).toBeVisible();
    }

    await preview.getByRole('button', { name: 'Plein écran · Carte de la campagne' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(preview.locator('.geo-native-village')).toHaveCount(12);
    await page.screenshot({ path: info.outputPath(`11d-1-${width}x${height}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}
