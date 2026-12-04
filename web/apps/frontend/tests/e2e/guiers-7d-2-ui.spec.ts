import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { ArchiveNative } from '../../../../packages/contracts/guiers-archive';

const sources = resolve(import.meta.dirname, '../../../../../build-graphe-7d-2-f');

async function open(page: Page) {
  await page.goto('/guiers-natif', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Diffusion dans le lac de Guiers', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Expériences avec renouvellement des poissons', exact: true }).click();
  await expect(page.getByText('Résultat d’une expérience simulée et qualifiée')).toBeVisible();
}

async function native(id: string): Promise<ArchiveNative> {
  return JSON.parse(await readFile(resolve(sources, 'lac-raffine', id, 'native.json'), 'utf8'));
}

test('les comparaisons de flotte partagent le jour, les échelles et les valeurs natives', async ({ page }, info) => {
  await open(page);
  await page.getByRole('button', { name: 'Comparer S0, S1 et S2', exact: true }).click();
  const table = page.getByRole('region', { name: 'Comparaison des expériences' });
  await expect(table).toBeVisible();
  const playback = page.getByRole('region', { name: 'Lecture temporelle' });
  await playback.getByRole('slider').focus();
  await page.keyboard.press('End');
  await expect(table.getByRole('heading')).toHaveText('Comparaison à J7');
  for (const [i, boats] of [10, 5, 10].entries()) {
    const row = table.locator('tbody tr').nth(i);
    await expect(row.locator('td').nth(0)).toHaveText(boats + ' / 10');
    const { coupled } = await native('H-S' + i);
    await expect(row.locator('td').nth(1).locator('data')).toHaveAttribute('value', String(coupled.mass.at(-3)));
    await expect(row.locator('td').nth(2).locator('data')).toHaveAttribute('value', String(coupled.mass.at(-2)));
    await expect(row.locator('td').nth(3).locator('data')).toHaveAttribute('value', String(coupled.recovery.mass.at(-2)));
    await expect(row.locator('td').nth(5).locator('data')).toHaveAttribute('value', String(coupled.productionTotalKg.at(-1)));
  }
  await table.getByRole('button', { name: 'S2 — Redistribution' }).click();
  await expect(table.getByRole('heading')).toHaveText('Comparaison à J7');
  await expect(page.getByText('Échelle commune à tous les scénarios et toutes les dates')).toBeVisible();
  await page.screenshot({ path: info.outputPath('01-comparaison-S0-S2.png'), fullPage: true });
  await page.getByLabel('Couche cartographique').selectOption('production');
  await expect(page.getByText('Production nette cumulée (kg)', { exact: true }).last()).toBeVisible();
  await page.getByLabel('Couche cartographique').selectOption('effort');
  await page.getByLabel('Flux diffusifs').check();
  await page.getByRole('button', { name: 'Scientifique', exact: true }).click();
  await page.getByLabel('Population', { exact: true }).selectOption('C0370');
  const coupled = (await native('H-S2')).coupled;
  const request = JSON.parse(await readFile(resolve(sources, 'lac-raffine/H-S2/native-request.json'), 'utf8'));
  const population = request.ecology.cells.findIndex((cell: { id: string }) => cell.id === 'C0370');
  const offset = (coupled.dates.length - 1) * 449 + population;
  const fiche = page.getByRole('region', { name: 'Fiche de population' });
  await expect(fiche.getByText(coupled.cells[6 * offset + 1] + ' kg/km²', { exact: true })).toBeVisible();
  await expect(fiche.getByText(coupled.productionKg[offset] + ' kg', { exact: true })).toBeVisible();
  await page.getByLabel('Interface', { exact: true }).selectOption('E0572');
  const edge = request.ecology.edges.findIndex((item: { id: string }) => item.id === 'E0572');
  await expect(page.getByText('Flux ' + coupled.flux[(coupled.dates.length - 1) * 679 + edge] + ' kg/j',
    { exact: false })).toBeVisible();
  await page.getByText('Comparer avec et sans renouvellement', { exact: true }).click();
  await expect(page.getByText('Le banc P1-7D.2-F ne fournit aucune paire', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Revenir au parcours historique' }).click();
  await expect(page.getByRole('button', { name: 'Simuler', exact: true })).toBeEnabled();
});

test('les opérations sautent aux dates natives et les réserves changent aux bornes', async ({ page }, info) => {
  await open(page);
  await page.getByLabel('Expérience archivée').selectOption('H-reference');
  await page.getByText('Opérations et fermetures', { exact: true }).click();
  const log = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Opérations et fermetures' }) });
  const source = await native('H-reference');
  for (const [i, [label, phase]] of ([['Relève', 'Maintenu après relève'], ['Retrait', 'Retiré']] as const).entries()) {
    const [day] = source.coupled.recovery.transfers[i]!;
    await log.getByRole('button', { name: new RegExp('^' + label) }).click();
    await expect(page.locator('[data-current-day]')).toHaveAttribute('data-current-day', String(day));
    await expect(page.locator('[data-current-net-phase]')).toContainText(phase);
    const frame = source.coupled.dates.indexOf(day);
    await expect(page.getByText('Poissons récupérés', { exact: true }).locator('xpath=following-sibling::dd[1]/data'))
      .toHaveAttribute('value', String(source.coupled.recovery.mass[frame * 3 + 1]));
    await page.screenshot({ path: info.outputPath('0' + (i + 2) + '-' + label + '.png'), fullPage: true });
  }
  await page.getByLabel('Expérience archivée').selectOption('H-reouverture');
  await page.getByText('Opérations et fermetures', { exact: true }).click();
  await expect(page.locator('[data-reserve-status]')).toHaveAttribute('data-reserve-status', 'scheduled');
  await log.getByRole('button', { name: /^Fermeture/ }).click();
  await expect(page.locator('[data-reserve-status]')).toHaveAttribute('data-reserve-status', 'active');
  await expect(page.locator('[data-reserve-cell][data-reserve-state=active]')).toBeVisible();
  await page.screenshot({ path: info.outputPath('04-reserve-fermee.png'), fullPage: true });
  await log.getByRole('button', { name: /^Réouverture/ }).click();
  await expect(page.locator('[data-reserve-status]')).toHaveAttribute('data-reserve-status', 'expired');
  await page.getByRole('button', { name: 'Comparer avec et sans réserve' }).click();
  await expect(page.getByRole('region', { name: 'Comparaison des expériences' }).locator('tbody tr')).toHaveCount(2);
});

test('la restitution et le réimport fonctionnent avec le seul site local', async ({ page, baseURL }, info) => {
  const origin = new URL(baseURL!).origin;
  const external: string[] = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue();
    external.push(url.href);
    return route.abort();
  });
  await open(page);
  await page.getByLabel('Expérience archivée').selectOption('H-ER3-60');
  await expect(page.getByText('Qualification écologique · 60 jours')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Lecture temporelle' })).toBeVisible();
  await expect(page.locator('option[value="H-ER3-90"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Comparer avec et sans réserve' }).click();
  await expect(page.getByRole('region', { name: 'Comparaison des expériences' }).locator('tbody tr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Scientifique', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Provenance et bilan scientifiques' })).toContainText('P1-7D.2-F');
  await expect(page.getByRole('region', { name: 'Provenance et bilan scientifiques' })).toContainText('0,00025 kg/km²');
  await page.getByText('Courbes de l’expérience', { exact: true }).click();
  await expect(page.getByRole('img', { name: 'Poissons récupérés à bord en fonction du temps' })).toBeVisible();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter l’expérience (JSON)' }).click();
  const download = await downloadEvent;
  const exported = info.outputPath(download.suggestedFilename());
  await download.saveAs(exported);
  const data = JSON.parse(await readFile(exported, 'utf8'));
  expect(data.native).toEqual(await native('H-ER3-60'));
  await page.getByText('Importer une expérience préparée', { exact: true }).click();
  const input = page.getByLabel('Paquet local au format JSON');
  await input.setInputFiles({ name: 'corrompu.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByRole('alert').filter({ hasText: 'Empreinte inconnue' })).toBeVisible();
  await input.setInputFiles(exported);
  await expect(page.getByRole('alert').filter({ hasText: 'Empreinte inconnue' })).toHaveCount(0);
  const full = page.getByRole('button', { name: /Carte.*plein écran|plein écran.*Carte/i });
  await full.click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.screenshot({ path: info.outputPath('05-carte-plein-ecran.png') });
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  expect(external).toEqual([]);
});
