import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { CampaignRun } from '../../../../packages/contracts/guiers-campaign';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import type { InteractiveView } from '../../../../packages/contracts/guiers-interactive';

const route = '/guiers-natif/atelier-mbane?demo=atelier';
const root = resolve(process.cwd(), '../../../KIT_ATELIER_MBANE/01_SCENARIOS');
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const map = (page: Page) => page.getByRole('region', { name: 'Carte de l’atelier' });
const library = (page: Page) => page.getByRole('region', { name: 'Bibliothèque de l’atelier' });
const family = { L: 'Le lac', P: 'Activités de pêche', D: 'Décisions des pêcheurs', R: 'Réserves',
  T: 'Ports', E: 'Revenus', I: 'Simulation interactive' };

async function open(page: Page, id: string, name?: string, timeout = 15_000) {
  await tab(page, 'Scénarios enregistrés').click();
  const section = library(page).locator('details').filter({
    hasText: new RegExp('^' + family[id[0] as keyof typeof family] + ' \\('),
  });
  if (await section.getAttribute('open') === null) await section.locator('summary').click();
  await button(page, 'Ouvrir ' + id).click();
  await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible({ timeout });
  if (name) await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true');
}

async function seek(page: Page, day: number) {
  await page.getByRole('slider', { name: 'Curseur temporel', exact: true }).evaluate((input: HTMLInputElement, date) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(date));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, day);
}

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`Bibliothèque, clavier et projection · ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(route);
    await expect(tab(page, 'Scénarios enregistrés')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab')).toHaveCount(7);
    await expect(library(page).locator('summary')).toHaveCount(7);
    const widthOk = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await widthOk()).toBeLessThanOrEqual(1);
    await page.reload();
    await expect(library(page)).toBeInViewport({ ratio: .9 });
    if (width === 1920) {
      await page.screenshot({ path: info.outputPath('A01_Accueil_Sept_onglets.png') });
      await library(page).locator('summary').first().press('Enter');
      await expect(button(page, 'Ouvrir L01')).toBeVisible();
      await library(page).scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath('S01_Liste_scenarios.png') });
    }
    await open(page, 'L01', 'Le lac');
    await expect(map(page).locator('.geo-native-village text').first()).toBeVisible();
    await expect(map(page).locator('.geo-native-port text').first()).toBeVisible();
    await tab(page, 'Le lac').press('ArrowRight');
    await expect(tab(page, 'Activités de pêche')).toBeFocused();
    await tab(page, 'Activités de pêche').press('Home');
    await expect(tab(page, 'Le lac')).toBeFocused();
    await button(page, 'Paramètres de biomasse').press('Enter');
    await expect(page.getByLabel('Capacité K (kg/km²)')).toHaveValue('800');
    await button(page, 'Paramètres de biomasse').press('Enter');
    await map(page).getByRole('button', { name: 'Plein écran · Carte de l’atelier' }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await expect(map(page).getByLabel('Curseur temporel')).toBeVisible();
    await page.screenshot({ path: info.outputPath(`Projection_${width}x${height}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    expect(await widthOk()).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test('Le lac, trois distributions et lecture locale après un calcul témoin', async ({ page }, info) => {
  const shot = (file: string) => page.screenshot({ path: info.outputPath(file + '.png') });
  await page.goto(route);
  await open(page, 'L03', 'Le lac');
  await button(page, 'Paramètres de biomasse').click();
  await expect(page.getByLabel('Distribution initiale')).toHaveValue('zone');
  await button(page, 'Sélectionner sur la carte').click();
  await expect(page.getByText('Cliquez sur les cellules de la zone initiale.', { exact: false })).toBeVisible();
  await shot('L03_Selection_zone_initiale');
  await open(page, 'L01', 'Le lac');
  await button(page, 'Paramètres de biomasse').click();
  await expect(page.getByLabel('Distribution initiale')).toHaveValue('uniform');
  await shot('L01_Configuration_initiale');
  await page.getByLabel('Distribution initiale').selectOption('random');
  await expect(page.getByLabel('Graine du tirage')).toHaveValue('42');
  await shot('L02_Choix_distribution');
  await page.getByLabel('Distribution initiale').selectOption('uniform');
  await button(page, 'Paramètres de biomasse').click();
  const response = page.waitForResponse('**/api/v2/guiers-ecology/run');
  await button(page, 'Simuler').click();
  await shot('L04_Lancement_simulation');
  expect((await response).ok()).toBe(true);
  await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
  await shot('L05_Simulation_chargee');
  await button(page, 'Aller à la fin').click();
  await expect(map(page).getByLabel('Curseur temporel')).toHaveValue('30');
  await shot('L06_Resultats_globaux');
  await button(page, 'Couches de la carte').click();
  await map(page).getByLabel('Identifiant de cellule').fill('C0200');
  await button(page, 'Sélectionner la cellule').click();
  const cell = page.getByRole('region', { name: 'Fiche cellule' });
  await expect(cell.getByRole('heading', { name: 'Cellule C0200' })).toBeVisible();
  await shot('L07_Details_cellule_et_courbe');
  await cell.getByRole('button', { name: 'Tout le lac' }).click();
  await expect(map(page).getByLabel('Curseur temporel')).toHaveValue('30');
  await button(page, 'Couches de la carte').click();
  await shot('L08_Retour_tout_le_lac');
  await seek(page, 7);
  await shot('L09_Lecteur_temporel');
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-500');
  await expect(page.getByText(/H-500 ·/).first()).toBeVisible();
});

test('La flotte, le calendrier et les événements natifs à des dates infrajournalières', async ({ page }, info) => {
  const shot = (file: string) => page.screenshot({ path: info.outputPath(file + '.png') });
  await page.goto(route);
  await open(page, 'P06', 'Activités de pêche');
  await button(page, 'Configurer la flotte').click();
  await shot('P01_Configuration_flotte');
  await expect(page.getByLabel('Mode des zones de pêche')).toHaveValue('random');
  await page.getByLabel('Mode des zones de pêche').scrollIntoViewIfNeeded();
  await shot('P03_Choix_zones_peche');
  await page.getByLabel('Mode de départ').scrollIntoViewIfNeeded();
  await shot('P02_Choix_ports_aleatoires');
  await button(page, 'Générer la flotte').click();
  await expect(page.getByText('20 pirogues générées.')).toBeVisible();
  const balance = page.getByRole('region', { name: 'Bilan de génération' });
  await balance.scrollIntoViewIfNeeded();
  await shot('P04_Generation_flotte_valide');
  await open(page, 'P01', 'Activités de pêche');
  const overview = page.waitForResponse('**/api/v2/guiers-campaign/preview');
  await button(page, 'Aperçu').click();
  expect((await overview).ok()).toBe(true);
  const fleet = page.getByRole('region', { name: 'Flotte de pêche' });
  await fleet.scrollIntoViewIfNeeded();
  await shot('P05_Tableau_pirogues');
  await fleet.getByRole('button', { name: 'P001', exact: true }).click();
  await expect(page.getByText('Modifier le programme de P001')).toBeVisible();
  await page.getByText('Modifier le programme de P001').click();
  await page.getByText('Modifier le programme de P001').scrollIntoViewIfNeeded();
  await shot('P06_Programme_individuel');
  await page.getByText('Modifier le programme de P001').click();
  await page.getByRole('region', { name: 'Calendrier de campagne' }).scrollIntoViewIfNeeded();
  await shot('P07_Apercu_calendrier');
  const execution = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  await shot('P08_Lancement_campagne');
  const run = await execution;
  expect(run.ok()).toBe(true);
  const native = await run.json() as CampaignRun;
  if (native.mode !== 'ecology') throw new Error('Couplage écologique attendu.');
  await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
  const segment = native.result.activity.boats[0]!.trips[0]!.segments[0]!;
  await seek(page, (segment.fromDay + segment.toDay) / 2);
  await expect(map(page).locator('[data-boat-location="navigation"]')).toHaveCount(1);
  await shot('P09_Pirogues_en_navigation');
  await seek(page, 1);
  await expect(map(page).locator('[data-net-count]').first()).toBeVisible();
  await shot('P10_Filets_actifs');
  await fleet.getByRole('button', { name: 'P001', exact: true }).click();
  await map(page).scrollIntoViewIfNeeded();
  await shot('P11_Details_pirogue');
  await open(page, 'R08', 'Réserves');
  await tab(page, 'Activités de pêche').click();
  await expect(balance).toContainText('Pirogues opérationnelles17');
  await expect(balance).toContainText('Pirogues empêchées3');
  await balance.scrollIntoViewIfNeeded();
  await shot('P12_Pirogues_empechees');
});

test('Réserves, port de rive et comptes à la date lue', async ({ page }, info) => {
  const shot = (file: string) => page.screenshot({ path: info.outputPath(file + '.png') });
  await page.goto(route);
  await open(page, 'R07', 'Réserves');
  await expect(map(page).locator('[data-detour="true"]').first()).toBeVisible();
  await expect(map(page).getByText('Tirets violets · itinéraires alternatifs')).toBeVisible();
  await map(page).getByRole('button', { name: 'Plein écran · Carte de l’atelier' }).click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await shot('R07_Itineraire_contournement');
  const svg = map(page).getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const pan = await svg.locator('[data-reserve-polygon="Passage"]').evaluate((shape: SVGGeometryElement) => {
    const box = shape.getBBox();
    const view = shape.ownerSVGElement!.viewBox.baseVal;
    return { x: Math.round((box.x + box.width / 2 - view.x - view.width / 2) / 15),
      y: Math.round((box.y + box.height / 2 - view.y - view.height / 2) / 15) };
  });
  for (let i = 0; i < Math.abs(pan.x); ++i) await svg.press(pan.x < 0 ? 'ArrowLeft' : 'ArrowRight');
  for (let i = 0; i < Math.abs(pan.y); ++i) await svg.press(pan.y < 0 ? 'ArrowUp' : 'ArrowDown');
  for (let i = 0; i < 7; ++i) await button(page, 'Agrandir le fond géographique').click();
  await expect(svg.locator('[data-reserve-polygon="Passage"]')).toBeInViewport();
  await shot('R07_Itineraire_contournement_detail');
  await button(page, 'Recentrer le lac').click();
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await open(page, 'R03', 'Réserves');
  await button(page, 'Aller à la fin').click();
  await expect(page.getByLabel('Pression de pêche', { exact: true })).toBeVisible();
  await shot('R08_Resultats_reserve');
  await button(page, 'Créer une réserve').click();
  await page.getByLabel('Nom de la réserve').fill('Périmètre proposé en atelier');
  await shot('R01_Creation_reserve');
  await page.getByLabel('Périmètre d’une zone de pêche').selectOption('ZP08');
  await shot('R02_Selection_perimetre');
  await expect(page.getByLabel('Régime d’application')).toHaveValue('strict');
  await shot('R03_Configuration_reserve_stricte');
  await page.getByLabel('Régime d’application').selectOption('residual-pressure');
  await button(page, '50 %').click();
  await shot('R04_Configuration_fraude');
  await page.getByRole('combobox', { name: 'Fermeture', exact: true }).selectOption('temporary');
  await page.getByLabel('Début (jour simulé)').fill('7');
  await page.getByLabel('Durée (jours)').fill('14');
  await shot('R05_Reserve_temporaire');
  await page.getByLabel('Politique').selectOption('fishing-and-navigation');
  await shot('R06_Interdiction_navigation');
  await button(page, 'Annuler l’édition').click();
  await open(page, 'T01', 'Ports');
  await expect(map(page).getByRole('button', { name: /Port · Accès expérimental de rive 01/ })).toBeVisible();
  await shot('T04_Port_valide');
  const editor = page.getByRole('region', { name: 'Ports d’embarquement et de débarquement' });
  await editor.getByRole('button', { name: 'Ajouter un port', exact: true }).click();
  await map(page).getByRole('group', { name: 'Placer le port sur la carte' }).press('Enter');
  await editor.getByLabel('Nom du port').fill('Point proposé en atelier');
  await shot('T01_Creation_port');
  const access = editor.getByRole('combobox', { name: 'Point d’accès expérimental' });
  const nearest = await access.locator('option[value^="RIVE"]').first().getAttribute('value');
  expect(nearest).toBeTruthy();
  await access.selectOption(nearest!);
  await shot('T03_Choix_raccordement');
  await button(page, 'Adopter cette position de rive').click();
  await shot('T02_Position_sur_rive');
  await button(page, 'Annuler l’édition du port').click();
  await open(page, 'T01', 'Ports');
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await expect(page.getByLabel('Port de départ commun').locator('option:checked')).toHaveText('Accès expérimental de rive 01');
  await page.getByLabel('Port de départ commun').scrollIntoViewIfNeeded();
  await shot('T05_Port_disponible_dans_flotte');
  await open(page, 'E01', 'Revenus');
  await button(page, 'Aller à la fin').click();
  await page.getByLabel('Prix du poisson (FCFA/kg)').scrollIntoViewIfNeeded();
  await expect(page.getByLabel('Prix du poisson (FCFA/kg)')).toHaveValue('1500');
  await shot('E01_Parametres_economiques');
  const table = page.getByRole('table', { name: 'Comptes à la date lue sur la carte' });
  await expect(table.getByRole('row', { name: /^Flotte/ })).toBeVisible();
  await shot('E02_Revenus_flotte');
  await table.getByRole('rowheader', { name: 'P001' }).scrollIntoViewIfNeeded();
  await shot('E03_Revenus_pirogue');
  await page.getByLabel('Afficher les cumuls').selectOption('owner');
  await expect(table.getByRole('rowheader', { name: 'U001' })).toBeVisible();
  await shot('E04_Revenus_pecheur');
});

test('I01, session native portable et intervention après lecture d’une date passée', async ({ page, request }, info) => {
  test.setTimeout(120_000);
  const shot = (file: string) => page.screenshot({ path: info.outputPath(file + '.png') });
  await page.goto(route);
  await open(page, 'I01', 'Simulation interactive');
  await expect(button(page, 'Rejouer depuis l’observation')).toBeEnabled();
  await shot('I07_Resultats_apres_intervention');
  const rows = JSON.parse(await readFile(resolve(root, 'index.json'), 'utf8'));
  expect(rows.some((row: { id: string }) => row.id === 'I02')).toBeTruthy();
  await button(page, 'Nouveau scénario').click();
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Générer la flotte').click();
  await tab(page, 'Simulation interactive').click();
  await shot('I01_Configuration_session');
  const init = page.waitForResponse(response => response.url().endsWith('/interactive') && response.request().method() === 'POST');
  await button(page, 'Lancer la simulation').click();
  const response = await init;
  expect(response.status(), await response.text()).toBe(201);
  const initialized = await response.json() as InteractiveView;
  const session = '/api/v2/guiers-experiments/interactive/' + initialized.archive.id;
  try {
    await shot('I02_Demarrer_session');
    await expect(page.getByRole('slider', { name: 'Curseur temporel interactif' })).not.toBeDisabled();
    await button(page, 'Pause').click();
    await expect(page.getByText('En pause', { exact: true })).toBeVisible();
    await shot('I03_Mettre_en_pause');
    await tab(page, 'Revenus').click();
  await expect(page.getByText('Lancez une campagne de pêche pour afficher les comptes.')).toBeVisible();
    await tab(page, 'Simulation interactive').click();
    await button(page, 'Début').click();
    await page.getByLabel('Pirogue concernée').selectOption('P001');
    await expect(button(page, 'Appliquer l’intervention')).toBeDisabled();
    await button(page, 'Dernière date calculée').click();
    await expect(button(page, 'Appliquer l’intervention')).toBeEnabled();
    await shot('I04_Choisir_intervention');
    const result = page.waitForResponse(response => response.url().endsWith('/commands') &&
      response.request().postDataJSON().type === 'applyIntervention');
    await button(page, 'Appliquer l’intervention').click();
    const view = await (await result).json() as InteractiveView;
    expect(view.last?.status).toBe('accepted');
    await expect(page.getByText('Intervention validée, appliquée et consignée dans la session.')).toBeVisible();
    await shot('I05_Appliquer_intervention');
    await button(page, 'Reprendre').click();
    await shot('I06_Reprendre_simulation');
    await button(page, 'Pause').click();
    await button(page, 'Clore la session').click();
    await expect(page.getByText(/Session clôturée/)).toBeVisible();
  } finally {
    const headers = { 'x-guiers-workshop': 'interactive-v1' };
    const read = await request.get(session, { headers });
    if (read.ok()) {
      const view = await read.json() as InteractiveView;
      if (view.live) await request.post(session + '/commands', { headers, data: { type: 'cancel', expectedSequence: view.last?.sequence } });
    }
  }
});

test('S01–S03 · sauvegarde, duplication, export, import dans un profil propre et rejeu', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const shot = (file: string) => page.screenshot({ path: info.outputPath(file + '.png') });
  await page.goto(route);
  await open(page, 'L01', 'Le lac');
  await shot('S02_Ouvrir_scenario');
  await button(page, 'Enregistrer').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  await shot('S03_Enregistrer_scenario');
  await page.reload();
  const saved = page.getByRole('region', { name: 'Bibliothèque des scénarios Mbane' });
  const original = saved.getByRole('row', { name: /Croissance naturelle sans pêche/ });
  await expect(original).toBeVisible();
  await original.getByRole('button', { name: 'Dupliquer', exact: true }).click();
  const copy = saved.getByRole('row', { name: /copie/ });
  await expect(copy).toBeVisible();
  await saved.scrollIntoViewIfNeeded();
  await shot('S04_Dupliquer_scenario');
  await copy.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  await button(page, 'Paramètres de biomasse').click();
  await page.getByLabel('Pas d’observation (j)').selectOption('7');
  const variant = page.waitForResponse('**/api/v2/guiers-ecology/run');
  await button(page, 'Simuler').click();
  expect((await variant).ok()).toBe(true);
  await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
  await open(page, 'L01', 'Le lac');
  await button(page, 'Paramètres de biomasse').click();
  await expect(page.getByLabel('Pas d’observation (j)')).toHaveValue('1');
  // Export a fresh native run so the exact replay check below compares the
  // same executable. The portable check separately measures archive deltas.
  const localRun = page.waitForResponse('**/api/v2/guiers-ecology/run');
  await button(page, 'Simuler').click();
  const local = await localRun;
  expect(local.ok()).toBe(true);
  const localResult = await local.json() as EcologyResult;
  await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
  const exporting = page.waitForEvent('download');
  await button(page, 'Exporter').click();
  const exported = info.outputPath('S03-Croissance-native.mbane.json');
  await (await exporting).saveAs(exported);
  await shot('S05_Exporter_scenario');
  const savedDoc = JSON.parse(await readFile(exported, 'utf8'));
  expect(savedDoc.scenario.biomass.result.runId).toBe(localResult.runId);
  const clean = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: { width: 1920, height: 1080 } });
  try {
    const other = await clean.newPage();
    await other.goto(route);
    await expect(library(other)).toBeVisible();
    await other.locator('input[type=file][accept=".json,application/json"]').first().setInputFiles(exported);
    await expect(other.getByText('Scénario chargé.')).toBeVisible();
    await other.screenshot({ path: info.outputPath('S06_Importer_scenario.png') });
    const replay = other.waitForResponse('**/api/v2/guiers-ecology/run');
    await button(other, 'Simuler').click();
    const replayed = await replay;
    expect(replayed.ok()).toBe(true);
    const r = await replayed.json() as EcologyResult;
    expect(r.initialState.sha256).toBe(savedDoc.scenario.biomass.result.initialState.sha256);
    expect(r.series.mass).toEqual(savedDoc.scenario.biomass.result.series.mass);
    await expect(other.getByText('Simulation de biomasse terminée.')).toBeVisible();
    await other.screenshot({ path: info.outputPath('S07_Rejouer_scenario.png') });
  } finally { await clean.close(); }
});

// Isolate the three largest files so their decoded results and IndexedDB
// copies do not accumulate in the same renderer. No change to HTTP budgets.
const large = ['P08', 'P10', 'P11'];
for (const group of [...large, 'autres']) test('Import des fichiers de référence et résultats · ' + group, async ({ page }) => {
  test.setTimeout(group === 'autres' ? 600_000 : 240_000);
  const rows = JSON.parse(await readFile(resolve(root, 'index.json'), 'utf8')) as { id: string; file: string }[];
  expect(rows).toHaveLength(36);
  expect(rows.map(row => row.id)).toEqual(expect.arrayContaining(['P07', 'P08', 'P09', 'P10', 'P11']));
  await page.goto(route);
  await expect(library(page).locator('summary')).toHaveCount(7);
  for (const row of rows.filter(row => group === 'autres' ? !large.includes(row.id) : row.id === group)) {
    await test.step(row.id, async () => {
      await open(page, row.id, undefined, 90_000);
      const imported = page.locator('input[type=file][accept=".json,application/json"]').first();
      await imported.setInputFiles(resolve(root, row.file));
      await expect(button(page, 'Importer')).toBeEnabled({ timeout: 90_000 });
      await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible({ timeout: 90_000 });
      await expect(page.getByText('Simulé', { exact: true }).first()).toBeVisible();
    });
  }
});
