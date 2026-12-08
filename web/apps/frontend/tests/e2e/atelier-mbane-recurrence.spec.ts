import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const route = '/guiers-natif/atelier-mbane?demo=atelier';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const map = (page: Page) => page.getByRole('region', { name: 'Carte de l’atelier' });
const slider = (page: Page) => map(page).getByRole('slider', { name: 'Curseur temporel', exact: true });

async function open(page: Page, id: string) {
  await tab(page, 'Scénarios enregistrés').click();
  const opener = button(page, `Ouvrir ${id}`);
  const family = page.getByRole('region', { name: 'Bibliothèque de l’atelier' }).locator('details').filter({
    has: page.locator('summary').filter({ hasText: id.startsWith('P') ? /^Activités de pêche \(/ : /^Réserves \(/ }),
  });
  if (await family.getAttribute('open') === null) await family.locator('summary').click();
  await opener.click();
  await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible();
}

async function fit(page: Page, width: number, height: number) {
  const svg = map(page).locator('svg.geo-map-svg, .geo-map > svg').first();
  await expect(svg).toBeInViewport({ ratio: .99 });
  await expect(slider(page)).toBeInViewport({ ratio: .99 });
  expect((await svg.boundingBox())?.height).toBeGreaterThan(height * .43);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
}

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`ERGO04, ERGO14–15 · carte et projection ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto(route);
    await open(page, 'P01');
    await button(page, 'Carte uniquement').press('Enter');
    await fit(page, width, height);
    await expect(map(page).locator('.geo-native-village text').first()).toBeVisible();
    await expect(map(page).locator('.geo-native-port text').first()).toBeVisible();
    await expect(page.getByText('Capture cumulée', { exact: false }).filter({ visible: true }).first()).toBeVisible();
    await map(page).getByRole('button', { name: 'Plein écran · Carte de l’atelier', exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute('aria-label'))).toBe('Carte de l’atelier');
    await fit(page, width, height);
    if (width === 1920) await page.screenshot({ path: info.outputPath('P20_Projection_plein_ecran.png') });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  });
}

test('ERGO01–13, ERGO16–17 · panneaux, lecture, sélection et persistance', async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  await page.goto(route);
  await open(page, 'P01');
  const executed = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  expect((await executed).ok()).toBe(true);
  await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
  await expect(slider(page)).toBeInViewport();
  const panelButtons = page.locator('[id^=mbane-] > h2 > button[aria-expanded]');
  await button(page, 'Tout développer').click();
  expect(await panelButtons.count()).toBeGreaterThanOrEqual(7);
  for (const panel of await panelButtons.all()) {
    await expect(panel).toHaveAttribute('aria-expanded', 'true');
    await panel.press('Space');
    await expect(panel).toHaveAttribute('aria-expanded', 'false');
    await panel.press('Enter');
    await expect(panel).toHaveAttribute('aria-expanded', 'true');
  }
  const model = button(page, 'Configuration collective de la flotte');
  await model.scrollIntoViewIfNeeded();
  await shot('P13_Activites_peche_panneaux_developpes');
  await button(page, 'Tout replier').click();
  for (const panel of await panelButtons.all()) await expect(panel).toHaveAttribute('aria-expanded', 'false');
  await model.scrollIntoViewIfNeeded();
  await shot('P14_Activites_peche_panneaux_replies');
  await button(page, 'Calendrier de campagne').click();
  await button(page, 'Carte uniquement').hover();
  await shot('P15_Bouton_carte_uniquement');
  const native: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && /guiers-(campaign|experiments\/interactive)/.test(request.url())) native.push(request.url());
  });
  await button(page, 'Carte uniquement').click();
  await expect(model).toBeHidden();
  await shot('P16_Mode_carte_uniquement');
  await map(page).getByRole('button', { name: 'Lecture', exact: true }).click();
  await expect.poll(() => slider(page).inputValue()).not.toBe('0');
  await button(page, 'Afficher les panneaux').click();
  await button(page, 'Carte uniquement').click();
  await expect(map(page).getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await shot('P17_Lecture_simulation_carte_uniquement');
  await map(page).getByRole('button', { name: 'Pause', exact: true }).click();
  const before = await slider(page).inputValue();
  await map(page).getByRole('button', { name: 'Agrandir le fond géographique' }).click();
  const svg = map(page).locator('.geo-map > svg');
  const zoom = await svg.getAttribute('viewBox');
  await map(page).locator('[data-fishing-boat="P001"]').first().press('Enter');
  await expect(page.getByRole('region', { name: 'Fiche pirogue' })).toBeVisible();
  await shot('P18_Selection_pirogue_carte_uniquement');
  await button(page, 'Afficher les panneaux').click();
  await expect(model).toHaveAttribute('aria-expanded', 'false');
  await expect(button(page, 'Calendrier de campagne')).toHaveAttribute('aria-expanded', 'true');
  await expect(svg).toHaveAttribute('viewBox', zoom!);
  await expect(slider(page)).toHaveValue(before);
  await expect(page.getByRole('region', { name: 'Fiche pirogue' })).toBeVisible();
  await model.scrollIntoViewIfNeeded();
  await shot('P19_Restauration_panneaux');
  await button(page, 'Carte uniquement').click();
  await button(page, 'Couches de la carte').click();
  await map(page).getByLabel('Pirogues', { exact: true }).uncheck();
  await expect(map(page).locator('[data-fishing-boat]')).toHaveCount(0);
  await map(page).getByLabel('Pirogues', { exact: true }).check();
  await map(page).getByLabel('Identifiant de cellule').fill('C0200');
  await button(page, 'Sélectionner la cellule').click();
  await expect(page.getByRole('region', { name: 'Fiche cellule' })).toBeVisible();
  await button(page, 'Tout le lac').click();
  expect(native).toEqual([]);
  await tab(page, 'Le lac').click();
  await tab(page, 'Activités de pêche').click();
  await expect(button(page, 'Afficher les panneaux')).toBeVisible();
  await page.reload();
  await open(page, 'R08');
  await tab(page, 'Activités de pêche').click();
  await expect(button(page, 'Afficher les panneaux')).toBeVisible();
  await page.getByRole('button', { name: /séances annulées/ }).click();
  await expect(button(page, 'Bilan de validation')).toBeFocused();
  await expect(button(page, 'Bilan de validation')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('region', { name: 'Bilan de génération' })).toBeVisible();
  await expect(model).toHaveAttribute('aria-expanded', 'false');
});

test('ERGO18 · conserver une session native interactive pendant la bascule', async ({ page }) => {
  await page.goto(route);
  await expect(tab(page, 'Simulation interactive')).toBeVisible();
  await tab(page, 'Simulation interactive').click();
  await page.getByLabel('Inclure la flotte et ses réserves').uncheck();
  await button(page, 'Lancer la simulation').click();
  const interactiveSlider = page.getByRole('slider', { name: 'Curseur temporel interactif' });
  await expect(interactiveSlider).toBeVisible();
  await button(page, 'Carte uniquement').click();
  await expect(interactiveSlider).toBeInViewport();
  await button(page, 'Pause').click();
  await expect(button(page, 'Reprendre')).toBeEnabled();
  const before = await interactiveSlider.inputValue();
  await button(page, 'Afficher les panneaux').click();
  await expect(interactiveSlider).toHaveValue(before);
  await button(page, 'Clore la session').click();
  await expect(page.getByText(/Session clôturée/)).toBeVisible();
});

test('REC09 et REC12 · prolonger, exporter et réimporter depuis l’atelier', async ({ page }, info) => {
  await page.goto('/guiers-natif/atelier-mbane');
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await expect(page.getByLabel('Répéter jusqu’à la fin de la simulation')).toBeChecked();
  await expect(page.getByText(/4 départs théoriques par pirogue/)).toBeVisible();
  await button(page, 'Générer la flotte').click();
  await expect(page.getByText('3 pirogues générées.')).toBeVisible();
  const reply = page.waitForResponse('**/api/v2/guiers-campaign/preview');
  await page.getByLabel('Horizon (j)').fill('30');
  await page.getByLabel('Horizon (j)').press('Tab');
  const { document, resources } = await (await reply).json();
  expect(document.configuration.endDay).toBe(30);
  expect(resources.cycles).toBeGreaterThan(30);
  await expect(page.getByText(/15 départs théoriques par pirogue/)).toBeVisible();
  await button(page, 'Enregistrer').click();
  const exported = page.waitForEvent('download');
  await button(page, 'Exporter').click();
  const file = info.outputPath('programme-recurrent.mbane.json');
  await (await exported).saveAs(file);
  const { scenario } = JSON.parse(await readFile(file, 'utf8'));
  expect(scenario.template.duration).toBe('horizon');
  expect(scenario.fleet.boats[0].recurrence.intervalHours).toBe(48);
  await page.locator('input[type=file]').first().setInputFiles(file);
  await expect(page.getByText('Scénario chargé.')).toBeVisible();
  await expect(page.getByLabel('Horizon (j)')).toHaveValue('30');
});

test('Les grandes flottes de 100 et 120 jours sont disponibles dans la bibliothèque', async ({ page }) => {
  test.setTimeout(120_000);
  const library = resolve(process.cwd(), '../../../KIT_ATELIER_MBANE/01_SCENARIOS');
  const index = JSON.parse(await readFile(resolve(library, 'index.json'), 'utf8')) as { id: string; file: string }[];
  expect(index).toHaveLength(36);
  await page.goto(route);
  const generation = page.getByRole('region', { name: 'Bilan de génération', exact: true });
  for (const [id, horizon, boats, sessions] of [['P10', '100', 20, 1000], ['P11', '120', 40, 960]] as const) {
    await open(page, id);
    await expect(page.getByLabel('Horizon (j)')).toHaveValue(horizon);
    await expect(generation).toContainText(`Pirogues opérationnelles${boats}`);
    await expect(generation).toContainText(`Séances retenues${sessions}`);
    await button(page, 'Carte uniquement').click();
    await expect(slider(page)).toHaveAttribute('max', horizon);
    await button(page, 'Afficher les panneaux').click();
    const file = index.find(row => row.id === id)!.file;
    await page.locator('input[type=file]').first().setInputFiles(resolve(library, file));
    await expect(page.getByText('Scénario chargé.')).toBeVisible();
    await expect(generation).toContainText(`Séances retenues${sessions}`);
  }
  await tab(page, 'Revenus').click();
  await button(page, 'Aller à la fin').click();
  const accounts = page.getByRole('region', { name: 'Revenus de la pêche' });
  await expect(accounts.getByRole('rowheader', { name: 'P040', exact: true })).toBeVisible();
  await expect(accounts.getByRole('row').filter({ hasText: 'Flotte' })).toContainText('2880');
});
