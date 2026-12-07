import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CoupledResult } from '../../../../packages/contracts/guiers-coupled';
import type { GuiersPort } from '../../../../packages/contracts/guiers-ports';

const asset = '/geography/guiers-sig-villages-presentation-corrige.json';
const mapName = 'Carte des cellules aquatiques du lac de Guiers';
const editorName = 'Ports d’embarquement et de débarquement';
const mainMap = (page: Page) => page.getByRole('region', { name: 'Restitution cartographique' });
const editor = (page: Page) => page.getByRole('region', { name: editorName });
const numberOfRequests = async (page: Page) => page.evaluate(path =>
  performance.getEntriesByType('resource').filter(item => item.name.endsWith(path)).length, asset);

async function openEditor(page: Page) {
  const region = editor(page);
  const summary = region.getByText(editorName, { exact: true });
  if (!await region.getByRole('button', { name: 'Ajouter un port' }).isVisible()) await summary.click();
  return region;
}

async function createCandidate(page: Page, name: string, mouse: boolean) {
  const region = await openEditor(page);
  await region.getByRole('button', { name: 'Ajouter un port' }).click();
  const map = page.getByRole('group', { name: 'Placer le port sur la carte' });
  if (mouse) await map.click({ position: { x: 320, y: 190 } });
  else { await map.press('ArrowRight'); await map.press('Enter'); }
  await region.getByLabel('Nom du port').fill(name);
  await region.getByLabel('Village associé').selectOption({ label: 'Mbane' });
  await region.getByRole('button', { name: 'Enregistrer le port' }).click();
  await expect(region.getByRole('article', { name: 'Fiche du port' })).toContainText(`${name} · Candidat`);
  return region;
}

async function expectReadableMap(map: Locator) {
  const names = map.locator('.geo-native-village text');
  await expect(names.first()).toBeVisible();
  const label = await names.first().evaluate(text => {
    const element = text as SVGGraphicsElement;
    const style = getComputedStyle(element);
    return { size: Number.parseFloat(style.fontSize) * element.getScreenCTM()!.d,
      paintOrder: style.paintOrder, stroke: style.stroke };
  });
  expect(label.size).toBeGreaterThanOrEqual(10);
  expect(label.paintOrder).toContain('stroke');
  expect(label.stroke).toBe('rgb(255, 255, 255)');
}

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]] as const) {
  test(`11B bureau ${width} × ${height} · carte, clavier et projection sans Internet`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const external: string[] = [];
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (['127.0.0.1', 'localhost'].includes(url.hostname)) return route.continue();
      external.push(url.href);
      return route.abort();
    });
    await page.goto('/guiers-natif');
    const region = mainMap(page);
    const map = region.getByRole('group', { name: mapName });
    await expect(map.locator('.geo-native-village')).toHaveCount(12);
    await expect(region.getByText(/Villages de présentation — positions indicatives/)).toBeVisible();
    await expect(region.getByText('Typha théorique', { exact: true })).toBeVisible();
    await expectReadableMap(map);
    await expect(page.getByLabel('Horizon de simulation (jours)')).toBeEnabled();
    await expect(page.getByLabel('Pas d’observation écologique (jours)')).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const view = await map.getAttribute('viewBox');
    await map.press('ArrowLeft');
    await expect(map).not.toHaveAttribute('viewBox', view!);
    await region.getByRole('button', { name: 'Recentrer le lac' }).click();
    await expect(map).toHaveAttribute('viewBox', view!);
    await createCandidate(page, `Port d’essai ${width}`, false);
    await expect(map.locator('.geo-native-port text').first()).toBeVisible();
    await region.getByLabel('Noms des ports').uncheck();
    await expect(map.locator('.geo-native-port text')).toHaveCount(0);
    await region.getByLabel('Noms des ports').check();
    await region.getByText(editorName, { exact: true }).click();
    if (width === 1920) {
      await page.getByLabel('Horizon de simulation (jours)').fill('1');
      await page.getByRole('button', { name: 'Simuler', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Commandes de lecture', exact: true })).toBeVisible();
      await region.getByRole('button', { name: 'Biomasse', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Plein écran · Carte', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expectReadableMap(map);
    await expect(map.locator('.geo-native-port text').first()).toBeVisible();
    await expect(map).toBeInViewport({ ratio: 0.95 });
    await expect(region.getByText('Typha théorique', { exact: true })).toBeInViewport();
    await expect(region.getByText('Ports candidats ou expérimentaux', { exact: true })).toBeInViewport();
    await page.screenshot({ path: info.outputPath(`11b-projection-${width}x${height}.png`) });
    await page.getByRole('button', { name: 'Quitter le plein écran · Carte', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    if (width === 1920) {
      const response = await page.request.get(asset);
      const bytes = await response.body();
      expect(bytes.length).toBe(48144);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe('b0489757f85cd47d66b3b1b6d1fd63554d0a8151c2d8dfd6f5a08b89c7757f9e');
      const packet = JSON.parse(String(bytes));
      expect(createHash('sha256').update(packet.payload).digest('hex')).toBe('061fc7c1393d96f385834cc08bb3d9788a4bdd0921e87b3dbd3da0b261e66895');
      await page.getByRole('button', { name: 'Expériences avec renouvellement des poissons' }).click();
      await expect(page.getByRole('group', { name: mapName }).locator('.geo-native-village')).toHaveCount(12);
      await page.getByRole('button', { name: 'Atelier pêche et décisions' }).click();
      await page.getByRole('button', { name: 'Vue projection' }).click();
      await expect(page.getByRole('group', { name: mapName }).locator('.geo-native-village')).toHaveCount(12);
      await page.screenshot({ path: info.outputPath('11b-atelier-peche-decisions.png') });
    }
    expect(external).toEqual([]);
  });
}

test('11B · masquage, retrait et retour des couches, import manuel prioritaire', async ({ page }) => {
  await page.goto('/guiers-natif');
  const region = mainMap(page);
  await expect(region.locator('.geo-native-village')).toHaveCount(12);
  await region.getByLabel('Noms des villages').uncheck();
  await expect(region.locator('.geo-native-village text')).toHaveCount(0);
  await expect(region.locator('.geo-native-village')).toHaveCount(12);
  await region.getByLabel('Villages', { exact: true }).uncheck();
  await region.getByLabel('Noms des villages').check();
  await expect(region.locator('.geo-native-village')).toHaveCount(0);
  await region.getByLabel('Villages', { exact: true }).check();
  await expect(region.locator('.geo-native-village text').first()).toBeVisible();
  await region.getByRole('checkbox', { name: 'Zones de Typha', exact: true }).uncheck();
  await expect(region.locator('.geo-native-typha-outline')).toHaveCount(0);
  await region.getByRole('checkbox', { name: 'Zones de Typha', exact: true }).check();
  await expect(region.locator('.geo-native-typha-outline')).toHaveCount(3);
  const packet = await (await page.request.get(asset)).json();
  const presentation = JSON.parse(packet.payload);
  presentation.layers.villages[0].properties.name = 'Village de recette importé';
  const payload = JSON.stringify(presentation);
  const modified = { ...packet, payload, sha256: createHash('sha256').update(payload).digest('hex') };
  await region.getByText('Importer les couches locales', { exact: true }).click();
  const input = region.getByLabel('Paquet SIG pour le référentiel H');
  await input.setInputFiles({ name: 'sig-manuel.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(modified)) });
  await region.getByRole('button', { name: 'Activer le paquet SIG' }).click();
  await expect(region.getByRole('button', { name: 'Village · Village de recette importé' })).toBeAttached();
  await page.getByLabel('Diffusion et pêche couplées').check();
  await expect(page.getByRole('button', { name: 'Village · Village de recette importé' })).toBeAttached();
  await page.getByLabel('Diffusion et pêche couplées').uncheck();
  await region.getByText('Importer les couches locales', { exact: true }).click();
  await region.getByRole('button', { name: 'Retirer le paquet de la session' }).click();
  await expect(region.locator('.geo-native-village')).toHaveCount(0);
  expect(await numberOfRequests(page)).toBe(1);
  await region.getByRole('button', { name: 'Revenir aux couches de présentation par défaut' }).click();
  await expect(region.locator('.geo-native-village')).toHaveCount(12);
  await expect(region.getByText(/Villages de présentation/)).toBeVisible();
  expect(await numberOfRequests(page)).toBe(1);
});

for (const response of [{ status: 404 }, { status: 200, body: '{}' }]) {
  test(`11B · paquet absent ou altéré (${response.status}), simulation disponible`, async ({ page }) => {
    await page.route(`**${asset}`, route => route.fulfill(response));
    await page.goto('/guiers-natif');
    await expect(mainMap(page).getByRole('alert')).toContainText('Les simulations restent accessibles');
    await page.getByLabel('Horizon de simulation (jours)').fill('1');
    const pending = page.waitForResponse('**/api/v2/graph-generic/run');
    await page.getByRole('button', { name: 'Simuler', exact: true }).click();
    const native = await pending;
    expect(native.ok(), await native.text()).toBe(true);
    expect(await native.json()).toMatchObject({ endDay: 1, source: 'irritator-native' });
  });
}

test('11B · collecte, réserve, déplacement, export et stockage des ports', async ({ page }, info) => {
  await page.goto('/guiers-natif');
  const region = mainMap(page);
  await expect(region.locator('.geo-native-village')).toHaveCount(12);
  await region.getByText('Gestion des réserves', { exact: false }).click();
  await region.getByRole('button', { name: 'Créer une réserve' }).click();
  const ports = await createCandidate(page, 'Collecte à Mbane', true);
  await expect(region.getByText('0 population(s) sélectionnée(s)', { exact: true })).toBeVisible();
  const map = region.getByRole('group', { name: mapName });
  await region.getByRole('checkbox', { name: 'Villages', exact: true }).uncheck();
  const cell = map.locator('[data-feature="C0000"]');
  await cell.click({ timeout: 6000 });
  await expect(region.getByText('1 population(s) sélectionnée(s)', { exact: true })).toBeVisible();
  const port = ports.getByRole('article', { name: 'Fiche du port' });
  await expect(port).toContainText('Village associé · Mbane');
  await expect(port).toContainText('Aucun accès associé');
  await ports.getByLabel('Rechercher un port').fill('Mbane');
  await port.getByRole('button', { name: 'Recentrer sur ce port' }).click();
  await port.getByRole('button', { name: 'Modifier le port' }).click();
  await ports.getByLabel('Nom du port').fill('Débarquement de recette');
  await ports.getByLabel('Type de port').selectOption('landing');
  const coordinates = ports.locator('output');
  const before = await coordinates.textContent();
  await ports.getByRole('button', { name: 'Déplacer le port sur la carte' }).click();
  const placement = region.getByRole('group', { name: 'Placer le port sur la carte' });
  await placement.press('ArrowDown');
  await placement.press('Enter');
  await expect(coordinates).not.toHaveText(before!);
  await ports.getByRole('button', { name: 'Enregistrer le port' }).click();
  await expect(port).toContainText('Débarquement de recette');
  await region.screenshot({ path: info.outputPath('11b-collecte-port-candidat.png') });
  const promised = page.waitForEvent('download');
  await ports.getByRole('button', { name: 'Exporter les ports' }).click();
  const download = await promised;
  const file = info.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  const packet = JSON.parse(await readFile(file, 'utf8'));
  expect(packet).toMatchObject({ kind: 'irritator.guiers.ports', version: 1, displayCrs: 'EPSG:4326' });
  expect((packet.ports as GuiersPort[]).map(item => item.status)).toEqual(['candidate']);
  await ports.getByRole('button', { name: 'Ajouter un port' }).click();
  await region.getByRole('group', { name: 'Placer le port sur la carte' }).press('Escape');
  await expect(ports.getByRole('form', { name: 'Édition du port' })).toHaveCount(0);
  await page.reload();
  await expect(map.locator('.geo-native-port')).toHaveCount(1);
  await openEditor(page);
  await ports.getByRole('combobox', { name: 'Port', exact: true }).selectOption({ label: 'Débarquement de recette' });
  page.once('dialog', dialog => dialog.accept());
  await port.getByRole('button', { name: 'Supprimer le port' }).click();
  await expect(map.locator('.geo-native-port')).toHaveCount(0);
  const upload = ports.getByLabel('Importer un fichier de ports');
  await upload.setInputFiles(file);
  await expect(map.locator('.geo-native-port')).toHaveCount(1);
  for (const [invalid, message] of [[{ ...packet, ports: [packet.ports[0], packet.ports[0]] }, 'Identifiants de ports dupliqués'],
    [{ ...packet, ports: [{ ...packet.ports[0], coordinates: [0, 99] }] }, 'Coordonnées WGS84 du port invalides']] as const) {
    await upload.setInputFiles({ name: 'ports-invalides.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalid)) });
    await expect(ports.getByRole('alert')).toContainText(message);
    await expect(map.locator('.geo-native-port')).toHaveCount(1);
  }
});

test('11B · port confirmé coïncidant avec X1, requêtes natives mobilité et pêche', async ({ page }) => {
  await page.goto('/guiers-natif');
  await expect(mainMap(page).locator('.geo-native-village')).toHaveCount(12);
  const editor = await createCandidate(page, 'Site témoin 11B', false);
  await page.getByLabel('Pirogues et déplacements').check();
  const origin = page.getByRole('combobox', { name: 'Départ expérimental ou port' });
  await expect(origin.getByRole('option', { name: /Site témoin 11B/ })).toHaveAttribute('disabled', '');
  await editor.getByRole('button', { name: 'Modifier le port' }).click();
  await editor.getByLabel('Point d’accès expérimental').selectOption('X1');
  await expect(editor.getByText(/Raccordement géométrique non validé/)).toBeVisible();
  await editor.getByRole('button', { name: 'Adopter la position expérimentale X1' }).click();
  await expect(editor.getByText(/Confirmation de terrain requise/)).toBeVisible();
  await editor.getByLabel('Statut du port').selectOption('confirmed');
  await editor.getByLabel('Provenance du port').selectOption('field');
  await editor.getByLabel('Note de provenance').fill('Témoin synthétique de qualification 11B');
  await editor.getByRole('button', { name: 'Enregistrer le port' }).click();
  await expect(editor.getByText(/Accès nautique utilisable/)).toBeVisible();
  await origin.selectOption({ label: 'Site témoin 11B' });
  const moving = page.waitForResponse('**/api/v2/guiers-mobility/run');
  await page.getByRole('button', { name: 'Simuler les déplacements' }).click();
  const mobility = await moving;
  expect(mobility.ok(), await mobility.text()).toBe(true);
  expect(mobility.request().postDataJSON().boats[0].origin).toBe('X1');
  expect(await mobility.json()).toMatchObject({ source: 'irritator-native', boats: [{ origin: 'X1', destination: 'X2' }] });
  await page.getByLabel('Activités de pêche et filets').check();
  await page.getByRole('combobox', { name: 'Point de départ et de retour' }).selectOption({ label: 'Site témoin 11B' });
  const fishing = page.waitForResponse('**/api/v2/guiers-fishing/run');
  await page.getByRole('button', { name: 'Simuler la pêche', exact: true }).click();
  const activity = await fishing;
  expect(activity.ok(), await activity.text()).toBe(true);
  expect(activity.request().postDataJSON().boats[0].trips[0].origin).toBe('X1');
  expect(await activity.json()).toMatchObject({ source: 'irritator-native' });
});

test('11B · les couches et un port candidat laissent le programme et les séries du couplage identiques', async ({ page }) => {
  await page.goto('/guiers-natif');
  await expect(mainMap(page).locator('.geo-native-village')).toHaveCount(12);
  await createCandidate(page, 'Témoin de non-interférence', false);
  await page.getByLabel('Diffusion et pêche couplées').check();
  const map = page.getByRole('region', { name: 'Carte du couplage' });
  const run = page.getByRole('button', { name: 'Simuler le couplage' });
  async function simulate() {
    const pending = page.waitForResponse('**/api/v2/guiers-coupled/run');
    await run.click();
    const response = await pending;
    expect(response.ok(), await response.text()).toBe(true);
    return { request: response.request().postDataJSON(), result: await response.json() as CoupledResult };
  }
  const displayed = await simulate();
  await map.getByLabel('Villages', { exact: true }).uncheck();
  await map.getByRole('checkbox', { name: 'Zones de Typha', exact: true }).uncheck();
  await map.getByLabel('Ports', { exact: true }).uncheck();
  const hidden = await simulate();
  expect(hidden.request).toEqual(displayed.request);
  expect(hidden.result.series).toEqual(displayed.result.series);
  function observedActivity({ diagnostics, ...activity }: CoupledResult['activity']) {
    const { nativeModels, nativeSteps, nativeEmissions } = diagnostics;
    return { ...activity, nativeModels, nativeSteps, nativeEmissions };
  }
  expect(observedActivity(hidden.result.activity)).toEqual(observedActivity(displayed.result.activity));
  expect(hidden.result.recovery).toEqual(displayed.result.recovery);
});
