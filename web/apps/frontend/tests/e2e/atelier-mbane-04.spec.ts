import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { CampaignDocument, CampaignRun } from '../../../../packages/contracts/guiers-campaign';

const workshop = '/guiers-natif/atelier-mbane';
const demo = workshop + '?demo=04';
const sizes = [[1366, 768], [1920, 1080], [2560, 1440]] as const;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const calendar = (page: Page) => page.getByRole('region', { name: 'Calendrier de campagne' });
const validation = (page: Page) => page.locator('#mbane-validation');

async function openValidation(page: Page) {
  const summary = button(page, 'Bilan de validation');
  if (await summary.getAttribute('aria-expanded') === 'false') await summary.click();
}
const program = (page: Page) => page.getByRole('group', { name: 'Programme individuel' });
const relays = (page: Page) => program(page).getByLabel('Relèves du cycle (h après pose)', { exact: true });
const correct = (page: Page) => button(page, 'Appliquer · Décaler la relève à l’heure admissible');
const applyMessage = 'Correction appliquée · aperçu validé. La campagne peut être lancée.';

async function verifyDemo(page: Page) {
  await page.goto(demo);
  await expect(validation(page)).toContainText('Planification à corriger');
  await expect(validation(page)).toContainText('Première relève trop rapprochée de la pose');
  await expect(button(page, 'Lancer la campagne')).toBeDisabled();
}

for (const [width, height] of sizes) {
  test(`04E · diagnostic, navigation et calendrier à ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await verifyDemo(page);
    await expect(calendar(page).locator('[data-kind="overlap"]').last()).toBeVisible();
    await button(page, 'Calendrier de campagne').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`ambiguite-${width}.png`) });
    await button(page, 'Ouvrir P002 C002').press('Enter');
    await expect(program(page).getByLabel('Cycle à éditer').locator('option:checked')).toHaveText('C002');
    await expect(relays(page)).toBeInViewport();
    await expect(relays(page)).toHaveAttribute('aria-invalid', 'true');
    await correct(page).click();
    await expect(page.getByText(applyMessage)).toBeVisible();
    await openValidation(page);
    await expect(validation(page)).toContainText('6 cycles planifiés');
    await calendar(page).getByLabel('Vue du calendrier').selectOption('P002');
    await expect(calendar(page).getByRole('table')).toHaveCount(2);
    await expect(calendar(page).getByRole('columnheader', { name: 'Départ requis' }).first()).toBeVisible();
    await expect(calendar(page).getByRole('rowheader', { name: 'Relève' }).first()).toBeVisible();
    await button(page, 'Calendrier de campagne').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`calendrier-${width}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(errors).toEqual([]);
  });
}

test('04A, 04F · validation aux champs et préservation des programmes individuels et verrouillés', async ({ page }, info) => {
  await verifyDemo(page);
  await button(page, 'Ouvrir P002 C002').click();
  await relays(page).fill('12 ; 6');
  await expect(relays(page)).toHaveAccessibleDescription(/strictement croissantes/);
  await relays(page).fill('8');
  await program(page).getByLabel('Verrouiller le programme').check();
  await button(page, 'Configurer la flotte').click();
  const template = page.getByRole('group', { name: 'Modèle collectif' });
  await template.getByLabel('Pirogues actives').fill('4');
  await expect(template.getByLabel('Pirogues actives')).toHaveAttribute('aria-invalid', 'true');
  await template.getByLabel('Pirogues actives').fill('3');
  await template.getByLabel('Longueur du filet (km)').fill('3');
  await expect(template.getByLabel('Longueur du filet (km)')).toHaveAccessibleDescription(/Aucune destination collective/);
  await template.getByLabel('Longueur du filet (km)').fill('2');
  await template.getByLabel('Immersion (h)', { exact: true }).fill('27');
  await expect(page.getByText(/Le modèle collectif a changé/)).toBeVisible();
  await button(page, 'Générer la flotte').click();
  await expect(page.getByText('3 pirogues générées.')).toBeVisible();
  await button(page, 'Aperçu').click();
  await openValidation(page);
  await expect(validation(page)).toContainText('Programme admissible');
  const download = page.waitForEvent('download');
  await button(page, 'Exporter configuration').click();
  const path = info.outputPath('modele-et-programmes.json');
  await (await download).saveAs(path);
  const document: CampaignDocument = JSON.parse(await readFile(path, 'utf8'));
  const modified = document.configuration.boats.find(row => row.id === 'P002')!;
  expect(modified.locked).toBe(true);
  expect(modified.cycles[1]?.haulHours).toEqual([8]);
  expect(modified.cycles[0]?.immersionHours).toBe(24);
  expect(document.configuration.boats[0]?.cycles[0]?.immersionHours).toBe(27);
});

test('04-T12 et 04-T13 · correction, exécution native, fichier et scénario sauvegardé', async ({ page }, info) => {
  test.setTimeout(120_000);
  await verifyDemo(page);
  await correct(page).click();
  await expect(page.getByText(applyMessage)).toBeVisible();
  const run = async () => {
    const native = page.waitForResponse('**/api/v2/guiers-campaign/run');
    await button(page, 'Lancer la campagne').click();
    const response = await native;
    expect(response.status()).toBe(200);
    const result = await response.json() as CampaignRun;
    await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
    return result;
  };
  const first = await run();
  await button(page, 'Enregistrer la campagne').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await button(page, 'Exporter configuration').click();
  const path = info.outputPath('campagne-04-corrigee.json');
  await (await downloading).saveAs(path);
  await page.goto(workshop);
  await button(page, 'Charger').click();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill('configuration assistée');
  await button(page, 'Ouvrir').click();
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/configuration assistée/);
  await page.locator('#mbane-campaign-file').setInputFiles(path);
  await expect(page.getByText('Configuration de campagne importée.')).toBeVisible();
  const repeated = await run();
  expect(repeated.nativeSha256).toBe(first.nativeSha256);
  expect(repeated.campaignSha256).toBe(first.campaignSha256);
});
