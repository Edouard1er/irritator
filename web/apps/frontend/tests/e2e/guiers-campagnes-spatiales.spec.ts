import { expect, test, type Page } from '@playwright/test';
import type { CampaignPreview, CampaignRun } from '../../../../packages/contracts/guiers-campaign';
import { campaignPlacements } from '../../../../packages/contracts/guiers-campaign-placements';

const sizes = [[1366, 768], [1920, 1080], [2560, 1440]] as const;
const url = '/guiers-natif?campagne=1';
test.use({ actionTimeout: 10000 });
const zones = ['Nord', 'Centre', 'Sud'].map((name, index) => ({
  name: `Atelier ${name}`, quota: index === 0 ? 4 : 3,
  placements: campaignPlacements.geometries.filter(geometry => geometry.zoneName === name &&
    Math.abs(geometry.lengthKm - 2) < 1e-9).filter((geometry, i, rows) => rows.findIndex(row => row.siteId === geometry.siteId) === i).slice(0, 4),
}));

async function preview(page: Page) {
  const response = page.waitForResponse(row => row.url().endsWith('/guiers-campaign/preview'));
  await page.getByRole('button', { name: 'Valider et afficher l’aperçu', exact: true }).click();
  const result = await response;
  expect(result.ok(), result.ok() ? undefined : await result.text()).toBe(true);
  return await result.json() as CampaignPreview;
}

for (const [width, height] of sizes) {
  test(`Campagne individualisée · ${width} × ${height}`, async ({ page }, info) => {
    page.on('pageerror', error => console.error(error.stack ?? error.message));
    test.setTimeout(150000);
    await page.setViewportSize({ width, height });
    await page.goto(url);
    const field = (name: string) => page.getByLabel(name, { exact: true });
    const choice = (name: string) => page.getByLabel(new RegExp(`^${name}`));
    await choice('Choix des destinations').selectOption('spatial');
    await page.getByText('Définir les zones de pêche sur la carte', { exact: true }).click();
    for (const zone of zones) {
      await choice('Zone à éditer').selectOption('');
      await field('Nom de la zone').fill(zone.name);
      await choice('Composition').selectOption('placements');
      for (const geometry of zone.placements) {
        const placement = page.getByRole('button', { name: `Filet ${geometry.id} · ${geometry.zoneName}`, exact: true });
        await placement.focus();
        await placement.press('Enter');
        await expect(placement).toHaveAttribute('aria-pressed', 'true');
      }
      await page.getByRole('button', { name: 'Enregistrer la zone', exact: true }).click();
    }
    await page.getByText('Définir les zones de pêche sur la carte', { exact: true }).click();
    await choice('Répartition des pirogues').selectOption('weighted');
    for (const zone of zones) await field(zone.name).fill(String(zone.quota));
    await field('Nombre de pirogues').fill('10');
    await choice('Départs répartis entre les ports').selectOption(['X1', 'X2', 'X3']);
    await field('Vitesse de navigation (km/h)').fill('14');
    await page.getByRole('button', { name: 'Générer la flotte', exact: true }).click();
    const original = await preview(page);
    expect(original.quotas).toMatchObject({ 'zone-1': 4, 'zone-2': 3, 'zone-3': 3 });
    expect(new Set(original.assignments.map(row => row.geometryId)).size).toBeGreaterThan(4);
    await expect(page.locator('[data-planned-route]').first()).toBeVisible();
    await page.getByRole('button', { name: 'P003', exact: true }).first().click();
    const p3 = original.assignments.find(row => row.boatId === 'P003')!;
    const editor = page.getByRole('group', { name: 'Programme individuel' });
    await editor.getByLabel(/^Port de départ/).selectOption('X2');
    await editor.getByLabel(/^Port de retour/).selectOption('X3');
    const inspectedZone = zones[Number(p3.zoneId.slice(-1)) - 1]!;
    await editor.getByLabel(/^Zone de la pirogue/).selectOption(p3.zoneId);
    const placement = inspectedZone.placements.find(row => row.id !== p3.geometryId)!;
    await editor.getByLabel(/^Destination du cycle/).selectOption(placement.id);
    await field('Verrouiller le programme').check();
    await page.getByRole('button', { name: 'Régénérer la flotte', exact: true }).click();
    await page.getByRole('button', { name: 'Accepter la régénération', exact: true }).click();
    const verified = await preview(page);
    expect(verified.assignments.find(row => row.boatId === 'P003')?.geometryId).toBe(placement.id);
    expect(verified.program.boats.find(row => row.id === 'P003')).toMatchObject({ initialSite: 'X2' });
    expect(verified.program.boats.find(row => row.id === 'P003')!.trips.at(-1)?.returnSite).toBe('X3');
    await expect(page.getByRole('button', { name: 'Plein écran · Carte de la campagne', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Plein écran · Carte de la campagne', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: info.outputPath(`trajets-prevus-${width}x${height}.png`) });
    await page.evaluate(() => document.exitFullscreen());
    const received = page.waitForResponse(row => row.url().endsWith('/guiers-campaign/run'));
    await page.getByRole('button', { name: 'Lancer la campagne', exact: true }).click();
    const response = await received;
    expect(response.ok(), response.ok() ? undefined : await response.text()).toBe(true);
    const run = await response.json() as Extract<CampaignRun, { mode: 'fishing' }>;
    expect(run.nativeSha256).toBe(verified.native.sha256);
    expect(run.result.source).toBe('irritator-native');
    expect(new Set(run.result.boats.map(boat => boat.id)).size).toBe(10);
    expect(new Set(run.result.boats.map(boat => JSON.stringify(boat.trips.flatMap(trip => trip.segments.map(segment => segment.edgeId))))).size)
      .toBeGreaterThan(5);
    const result = page.getByRole('region', { name: 'Résultats de la campagne' });
    const map = result.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
    await expect(map.locator('[data-fishing-boat]')).toHaveCount(10);
    await result.getByLabel(/Jour de lecture de la campagne/).evaluate(input => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, .4);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const boat = map.locator('[data-fishing-boat="P003"]');
    await boat.focus();
    await boat.press('Enter');
    await expect(boat).toHaveAttribute('aria-pressed', 'true');
    await map.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`execution-native-${width}x${height}.png`) });
  });
}

test('Le port créé sur la carte entre dans le programme de campagne', async ({ page }, info) => {
  await page.goto(url);
  const name = 'Ports d’embarquement et de débarquement';
  const ports = page.getByRole('region', { name });
  const add = ports.getByRole('button', { name: 'Ajouter un port' });
  if (!await add.isVisible()) await ports.getByText(name, { exact: true }).click();
  await add.click();
  const map = page.getByRole('group', { name: 'Placer le port sur la carte' });
  await map.press('ArrowRight');
  await map.press('Enter');
  await ports.getByLabel('Nom du port').fill('Accès synthétique de recette');
  await ports.getByLabel('Point d’accès expérimental').selectOption('X1');
  await expect(ports.getByText(/Raccordement géométrique non validé/)).toBeVisible();
  await ports.getByRole('button', { name: 'Adopter la position expérimentale X1' }).click();
  await ports.getByLabel('Statut du port').selectOption('confirmed');
  await ports.getByLabel('Provenance du port').selectOption('field');
  await ports.getByLabel('Note de provenance').fill('Donnée synthétique de qualification, contexte navigateur isolé');
  await ports.getByRole('button', { name: 'Enregistrer le port' }).click();
  const departures = page.getByLabel(/Départs répartis entre les ports/);
  const [id] = await departures.selectOption({ label: 'Accès synthétique de recette' });
  expect(id).toMatch(/^P-/);
  await page.getByRole('button', { name: 'Générer la flotte', exact: true }).click();
  const checked = await preview(page);
  expect(checked.document.configuration.ports?.[0]).toMatchObject({ id, accessSiteId: 'X1' });
  expect(checked.program.boats[0]?.initialSite).toBe('X1');
  await ports.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('port-personnalise-1920x1080.png') });
  page.once('dialog', dialog => dialog.accept());
  await ports.getByRole('button', { name: 'Supprimer le port' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Ports modifiés ou supprimés/ })).toContainText('P001');
  expect((await preview(page)).native.sha256).toBe(checked.native.sha256);
});
