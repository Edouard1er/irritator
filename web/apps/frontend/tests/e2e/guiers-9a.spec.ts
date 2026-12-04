import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('compare les comptes hors API et conserve les poissons de l’archive', async ({ page, baseURL }, info) => {
  const external: string[] = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL && !url.pathname.startsWith('/api/')) return route.continue();
    external.push(url.href);
    return route.abort();
  });
  await page.goto('/guiers-natif', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Économie de la pêche', exact: true }).click();
  await page.getByRole('button', { name: 'Comparer S0, S1 et S2', exact: true }).click();
  const economy = page.getByRole('region', { name: 'Économie de la pêche', exact: true });
  const comparison = economy.getByRole('region', { name: 'Comparaison économique' });
  await expect(comparison.locator('tbody tr')).toHaveCount(3);
  await comparison.getByLabel('Afficher les résultats').selectOption('perActive');
  await expect(comparison.locator('tbody tr').nth(1).getByRole('rowheader')).toContainText('n = 5');
  const playback = page.getByRole('region', { name: 'Lecture temporelle' });
  await playback.getByRole('slider').press('End');
  const physical = page.getByRole('region', { name: 'Comparaison des expériences' }).locator('tbody tr').first();
  const recovered = await physical.locator('td').nth(3).locator('data').getAttribute('value');
  const revenue = comparison.locator('tbody tr').first().locator('td').nth(5).locator('data');
  const original = Number(await revenue.getAttribute('value'));
  expect(original).toBeGreaterThan(0);
  await economy.getByText('Modifier les hypothèses économiques', { exact: true }).click();
  await economy.getByLabel('Prix du poisson').fill('3000');
  await economy.getByRole('button', { name: 'Appliquer les hypothèses' }).click();
  await expect(revenue).toHaveAttribute('value', String(original * 2));
  await expect(physical.locator('td').nth(3).locator('data')).toHaveAttribute('value', recovered!);
  await economy.getByText('Modifier les hypothèses économiques', { exact: true }).click();
  await comparison.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('01-comparaison-pecheur.png') });

  await page.getByRole('button', { name: 'Scientifique', exact: true }).click();
  const science = economy.getByRole('region', { name: 'Comptabilité scientifique' });
  await science.getByText(/^Registre des transactions/).click();
  await expect(science.getByRole('table').locator('tbody tr')).toHaveCount(50);
  await science.getByText(/^Registre des transactions/).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('02-registre-scientifique.png') });
  const pending = page.waitForEvent('download');
  await science.getByRole('button', { name: 'Exporter l’évaluation et le registre (JSON)' }).click();
  const exported = JSON.parse(await readFile((await (await pending).path())!, 'utf8'));
  expect(exported.mode).toBe('archive-replay');
  expect(exported.parameters.fishPrice.value).toBe(3000);
  expect(exported.physical.sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(exported.transactions.some((row: { type: string }) => row.type === 'receipt')).toBe(true);
  expect(exported.mass.at(-1).redistributionResidualKg).toBeCloseTo(0, 10);

  await economy.getByText('Modifier les hypothèses économiques', { exact: true }).click();
  const parameters = page.waitForEvent('download');
  await economy.getByRole('button', { name: 'Exporter les paramètres (JSON)' }).click();
  const file = await readFile((await (await parameters).path())!);
  await economy.getByLabel('Importer des paramètres').setInputFiles({ name: 'atelier-9a.json', mimeType: 'application/json', buffer: file });
  await expect(revenue).toHaveAttribute('value', String(original * 2));
  expect(external).toEqual([]);
});

test('évalue la simulation historique à partir de ses transferts 8C.2', async ({ page }) => {
  let simulations = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/api/v2/guiers-coupled/run')) simulations++;
  });
  await page.goto('/guiers-natif', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Diffusion et pêche couplées').check();
  await page.getByRole('button', { name: 'Simuler le couplage', exact: true }).click();
  await page.getByText('Économie de cette simulation', { exact: true }).click();
  const panel = page.getByRole('region', { name: 'Économie de la pêche', exact: true });
  await expect(panel.getByText('Exécution native 8C.2', { exact: false })).toBeVisible();
  await page.getByRole('region', { name: 'Lecture de la simulation couplée' }).getByRole('slider').press('End');
  const recovered = panel.getByText('Poissons ramenés', { exact: true }).locator('xpath=following-sibling::dd[1]/data');
  const sold = panel.getByText('Poissons vendus', { exact: true }).locator('xpath=following-sibling::dd[1]/data');
  const amount = await recovered.getAttribute('value');
  expect(Number(amount)).toBeGreaterThan(0);
  await expect(sold).toHaveAttribute('value', amount!);
  expect(simulations).toBe(1);
});
