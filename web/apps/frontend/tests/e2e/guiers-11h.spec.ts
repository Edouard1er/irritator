import { expect, test } from '@playwright/test';

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`11H · bureau ${width}×${height} · carte, projection et comparaison`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/guiers-natif?resolution=H-500');
    const selector = page.getByLabel('Résolution du modèle écologique');
    const map = page.locator('canvas');
    const simulate = page.getByRole('button', { name: 'Lancer la simulation' });
    await expect(selector).toHaveValue('H-500');
    await expect(simulate).toBeEnabled();
    await expect(page.getByRole('heading', { name: 'Expérience', exact: true })).toBeVisible();
    expect(await page.locator('body').innerText()).not.toMatch(/\b(?:natifs?|natives?)\b/i);
    await page.getByRole('button', { name: 'Agrandir la carte' }).click();
    await map.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Home');
    await page.getByRole('button', { name: 'Plein écran' }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await page.getByRole('checkbox', { name: 'Diffusion', exact: true }).uncheck();
    await page.getByLabel('Horizon (j)').fill('1');
    await simulate.click();
    const comparison = page.getByRole('region', { name: 'Comparateur multirésolution' });
    await expect(comparison.getByRole('rowheader', { name: 'H-500' })).toBeVisible();
    await selector.selectOption('H-1000');
    await expect(simulate).toBeEnabled();
    await simulate.click();
    await expect(comparison.getByRole('rowheader', { name: 'H-1000' })).toBeVisible();
    await expect(comparison.getByRole('rowheader', { name: 'H-500' })).toBeVisible();
    const loadStart = Date.now();
    await selector.selectOption('H-100');
    await expect(simulate).toBeEnabled();
    const mapMs = Date.now() - loadStart;
    await expect(map).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath(`guiers-11h-${width}x${height}.png`), fullPage: true });
    await info.attach('chargement H-100', { body: String(mapMs), contentType: 'text/plain' });
  });
}
