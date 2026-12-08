import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type Response } from '@playwright/test';
import type { CampaignDocument, CampaignPreview, CampaignRun } from '../../../../packages/contracts/guiers-campaign';
import type { MbaneScenario } from '../../components/graph-lab/mbane-scenario';

const route = '/guiers-natif/atelier-mbane';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const fleet = (page: Page) => page.getByRole('region', { name: 'Flotte de pêche', exact: true });
const action = async <T>(page: Page, label: string, endpoint: string) => {
  const reply = page.waitForResponse(`**/api/v2/guiers-campaign/${endpoint}`);
  await button(page, label).click();
  return read<T>(await reply);
};
async function read<T>(reply: Response) {
  expect(reply.ok(), (await reply.text()).slice(0, 800)).toBeTruthy();
  return await reply.json() as T;
}

async function configure(page: Page) {
  await page.goto(route);
  await expect(page.locator('.geo-native-village text').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Activités de pêche', exact: true }).click();
  await button(page, 'Configurer la flotte').click();
}

async function mixed(page: Page) {
  await page.getByLabel('Nombre de pirogues', { exact: true }).fill('10');
  await page.getByLabel('Vitesse de navigation (km/h)', { exact: true }).fill('16');
  await page.getByRole('combobox', { name: 'Mode de départ', exact: true }).selectOption('random');
  const departures = page.getByRole('group', { name: 'Points de départ', exact: true });
  await departures.getByText(/^Ports candidats · \d+$/).click();
  for (const box of await departures.getByRole('checkbox', { name: /^(X4|PORT\d+) ·/ }).all()) await box.uncheck();
  await page.getByRole('combobox', { name: 'Mode de débarquement', exact: true }).selectOption('personalized');
  await button(page, 'Générer la flotte').click();
  await expect(fleet(page).getByRole('heading')).toHaveText('Flotte de pêche · 10');
  await expect(page.getByLabel('Débarquement de P001', { exact: true })).toBeVisible();
  await page.getByLabel('Débarquement de P001', { exact: true }).selectOption('X3');
  await page.getByLabel('Débarquement de P002', { exact: true }).selectOption('X4');
}

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`Affectations et projection · ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await configure(page);
    await mixed(page);
    const mode = page.getByRole('combobox', { name: 'Mode de départ', exact: true });
    await mode.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Graine de départ', { exact: true })).toBeFocused();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(`configuration-${width}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const table = fleet(page).getByRole('table');
    expect(await table.evaluate(node => node.parentElement!.scrollWidth - node.parentElement!.clientWidth)).toBeLessThanOrEqual(1);
    expect(await table.getByRole('cell').first().evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize)))
      .toBeGreaterThanOrEqual(14);
    await table.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`flotte-${width}.png`) });
    await button(page, 'Configurer la flotte').click();
    await button(page, 'P001').click();
    const preview = await action<CampaignPreview>(page, 'Aperçu', 'preview');
    expect(preview.document.configuration.portAssignments?.boarding).toEqual({
      mode: 'random', candidates: ['X1', 'X2', 'X3'], seed: 42,
    });
    expect(new Set(preview.program.boats.map(boat => boat.initialSite)).size).toBe(3);
    expect(preview.program.boats[0]!.trips.filter(trip => trip.operation === 'remove').map(trip => trip.returnSite)).toEqual(['X3', 'X3']);
    expect(preview.program.boats[1]!.trips.filter(trip => trip.operation === 'remove').map(trip => trip.returnSite)).toEqual(['X4', 'X4']);
    const map = page.getByRole('region', { name: 'Carte de l’atelier', exact: true });
    await expect(map.locator('[data-nautical-edge]').first()).toBeVisible();
    await expect(map.locator('.geo-native-village text').first()).toBeVisible();
    await expect(map.locator('.geo-native-port text').first()).toBeVisible();
    await map.getByRole('button', { name: 'Plein écran · Carte de l’atelier', exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await expect(map.locator('svg[tabindex="0"]').first()).toBeInViewport({ ratio: .95 });
    await page.screenshot({ path: info.outputPath(`projection-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
  });
}

test('Ports personnalisés, verrouillage, régénération sélective, export et rejeu réel', async ({ page }, info) => {
  test.setTimeout(120_000);
  await configure(page);
  await page.getByLabel('Nom du scénario', { exact: true }).fill('Correctif ports · campagne témoin');
  await mixed(page);
  await button(page, 'P001').click();
  await page.getByText('Modifier le programme de P001', { exact: true }).click();
  await page.getByLabel('Verrouiller le programme', { exact: true }).check();
  await page.getByLabel('Graine de départ', { exact: true }).fill('43');
  await button(page, 'P002').click();
  const before = await action<CampaignPreview>(page, 'Aperçu', 'preview');
  await page.getByRole('combobox', { name: 'Mode de départ', exact: true }).selectOption('common');
  await page.getByLabel('Port de départ commun', { exact: true }).selectOption('X4');
  await button(page, 'Appliquer à la pirogue choisie').click();
  const selective = await action<CampaignPreview>(page, 'Aperçu', 'preview');
  const previous = before.document.configuration.boats;
  expect(selective.document.configuration.boats).toEqual(previous.map(boat => boat.id === 'P002' ? { ...boat, startSite: 'X4' } : boat));
  await page.getByRole('combobox', { name: 'Mode de départ', exact: true }).selectOption('personalized');
  await expect(page.getByLabel('Départ de P001', { exact: true })).toBeDisabled();
  await expect(page.getByLabel('Débarquement de P001', { exact: true })).toBeDisabled();
  await page.getByLabel('Départ de P002', { exact: true }).selectOption('X2');
  await page.getByLabel('Départ de P003', { exact: true }).selectOption('X3');
  await button(page, 'Configurer la flotte').click();
  const preview = await action<CampaignPreview>(page, 'Aperçu', 'preview');
  expect(preview.resources).toMatchObject({ boats: 10, cycles: 20 });
  expect(preview.program.boats[1]!.initialSite).toBe('X2');
  expect(preview.program.boats[2]!.initialSite).toBe('X3');
  const run = await action<CampaignRun>(page, 'Lancer la campagne', 'run');
  if (run.mode !== 'ecology') throw new Error('Résultat écologique attendu.');
  await expect(page.getByText('Campagne de pêche terminée.', { exact: true })).toBeVisible();
  expect(run.nativeSha256).toBe(preview.native.sha256);
  expect(run.result.activity!.boats.map(boat => [boat.id, boat.initialSite])).toEqual(
    preview.program.boats.map(boat => [boat.id, boat.initialSite]));
  await button(page, 'P002').click();
  await button(page, 'Aller à la fin').click();
  const boat = page.getByRole('region', { name: 'Fiche pirogue', exact: true });
  await expect(boat.getByText('Débarquements à la date lue', { exact: true })).toBeVisible();
  await expect(boat.getByText(/J[0-9].*Point expérimental 4/).first()).toBeVisible();
  await boat.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('debarquements-1920.png') });
  await button(page, 'Enregistrer la campagne').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();

  const configurationDownload = page.waitForEvent('download');
  await button(page, 'Exporter configuration').click();
  const configurationFile = (await (await configurationDownload).path())!;
  const document = JSON.parse(await readFile(configurationFile, 'utf8')) as CampaignDocument;
  expect(document).toEqual(preview.document);
  const download = page.waitForEvent('download');
  await button(page, 'Exporter').click();
  const exported = await download;
  const exportPath = (await exported.path())!;
  const { scenario } = JSON.parse(await readFile(exportPath, 'utf8')) as { scenario: MbaneScenario };
  expect(scenario.template.portAssignments).toEqual(document.configuration.portAssignments);
  expect(scenario.fleet!.boats).toEqual(document.configuration.boats);
  expect(scenario.result!.nativeSha256).toBe(preview.native.sha256);

  await page.reload();
  await button(page, 'Charger').click();
  await button(page, 'Ouvrir').click();
  await expect(page.getByLabel('Départ de P002', { exact: true })).toHaveValue('X2');
  await page.locator('input[type="file"]').first().setInputFiles({ name: exported.suggestedFilename(),
    mimeType: 'application/json', buffer: await readFile(exportPath) });
  await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Débarquement de P002', { exact: true })).toHaveValue('X4');
  const replay = await action<CampaignRun>(page, 'Lancer la campagne', 'run');
  if (replay.mode !== 'ecology') throw new Error('Résultat écologique attendu.');
  expect(replay.nativeSha256).toBe(run.nativeSha256);
  expect(replay.result.activity!.boats).toEqual(run.result.activity!.boats);
  await page.locator('input[type="file"]').last().setInputFiles({ name: 'campagne-mbane.json',
    mimeType: 'application/json', buffer: await readFile(configurationFile) });
  await expect(page.getByText('Configuration de campagne importée.', { exact: true })).toBeVisible();
  expect((await action<CampaignPreview>(page, 'Aperçu', 'preview')).native.sha256).toBe(run.nativeSha256);
});

test('Un tirage sans port candidat est signalé avant la génération', async ({ page }) => {
  await configure(page);
  await page.getByRole('combobox', { name: 'Mode de départ', exact: true }).selectOption('random');
  const group = page.getByRole('group', { name: 'Points de départ', exact: true });
  await group.getByText(/^Ports candidats · \d+$/).click();
  for (const checkbox of await group.getByRole('checkbox').all()) await checkbox.uncheck();
  await button(page, 'Générer la flotte').click();
  await expect(page.getByRole('tabpanel').getByRole('alert')).toHaveText(/sélectionnez au moins un port candidat/);
  await expect(button(page, 'Aperçu')).toBeDisabled();
});
