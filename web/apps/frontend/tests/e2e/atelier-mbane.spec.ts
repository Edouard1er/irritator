import { expect, test, type Page, type Response } from '@playwright/test';
import type { CampaignPreview } from '../../../../packages/contracts/guiers-campaign';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import type { InteractiveView } from '../../../../packages/contracts/guiers-interactive';
import { effortAt } from '../../../../packages/contracts/guiers-fishing';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import { segmentGeometry } from '../../../../packages/contracts/guiers-mobility';

const route = '/guiers-natif/atelier-mbane';
const dimensions = [[1366, 768], [1920, 1080], [2560, 1440]] as const;
const map = (page: Page) => page.getByRole('region', { name: 'Carte de l’atelier', exact: true });
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const result = async <T>(response: Response) => {
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as T;
};

async function open(page: Page) {
  await page.goto(route);
  await expect(map(page).locator('.geo-simulation-cells > path').first()).toBeVisible();
  await expect(map(page).locator('.geo-native-village').first()).toBeVisible();
}

async function cell(page: Page, cellId?: string) {
  const paths = map(page).locator('.geo-simulation-cells > path');
  const chosen = cellId ? paths.filter({ has: page.locator('title', { hasText: cellId }) }) :
    paths.filter({ has: page.locator('title', { hasText: /^C02[0-9]{2}$/ }) }).first();
  const target = await chosen.evaluate((element: SVGGeometryElement) => {
    const box = element.getBBox();
    for (const fx of [.5, .35, .65, .2, .8]) for (const fy of [.5, .35, .65, .2, .8]) {
      const point = new DOMPoint(box.x + fx * box.width, box.y + fy * box.height);
      if (!element.isPointInFill(point)) continue;
      const screen = point.matrixTransform(element.getScreenCTM()!);
      if (document.elementFromPoint(screen.x, screen.y) === element) return { x: screen.x, y: screen.y };
    }
    throw new Error('Cellule masquée par une couche ou hors du viewport.');
  });
  await page.mouse.click(target.x, target.y);
}

async function simulate(page: Page) {
  const run = page.waitForResponse('**/api/v2/guiers-ecology/run');
  await button(page, 'Simuler').click();
  const response = await result<EcologyResult>(await run);
  await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
  return response;
}

async function seek(page: Page, day: number) {
  await page.getByRole('slider', { name: 'Curseur temporel', exact: true }).evaluate((input: HTMLInputElement, date) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(date));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, day);
}

async function createPort(page: Page) {
  const editor = page.getByRole('region', { name: 'Ports d’embarquement et de débarquement' });
  await tab(page, 'Ports').click();
  await editor.getByRole('button', { name: 'Ajouter un port', exact: true }).click();
  await map(page).getByRole('group', { name: 'Placer le port sur la carte' }).press('Enter');
  await editor.getByLabel('Nom du port').fill('Accès témoin Mbane');
  await editor.getByLabel('Point d’accès expérimental').selectOption('X1');
  await editor.getByRole('button', { name: 'Adopter la position expérimentale X1' }).click();
  await editor.getByLabel('Statut du port').selectOption('confirmed');
  await editor.getByLabel('Provenance du port').selectOption('field');
  await editor.getByLabel('Note de provenance').fill('Fiche synthétique du test Playwright');
  await editor.getByRole('button', { name: 'Enregistrer le port' }).click();
  await expect(editor.getByText(/Accès nautique utilisable/)).toBeVisible();
  await expect(map(page).getByRole('button', { name: /Port · Accès témoin Mbane/ })).toBeVisible();
}

for (const [width, height] of dimensions) {
  test(`Projection Mbane · ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(page.getByRole('link', { name: 'Atelier à Mbane', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('tab')).toHaveCount(7);
    await expect(map(page).locator('svg[tabindex="0"]').first()).toBeInViewport({ ratio: .85 });
    await expect(map(page).locator('.geo-native-village text').first()).toBeVisible();
    await expect(map(page).locator('.geo-native-port text').first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'Bilan du lac' }).getByText('Biomasse dans le lac')).toBeVisible();
    await tab(page, 'Biomasse du lac').press('ArrowRight');
    await expect(tab(page, 'Activités de pêche')).toBeFocused();
    await tab(page, 'Activités de pêche').press('Home');
    const svg = map(page).getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
    const box = await svg.getAttribute('viewBox');
    await svg.press('ArrowDown');
    await expect(svg).not.toHaveAttribute('viewBox', box!);
    await button(page, 'Recentrer le lac').click();
    await expect(svg).toHaveAttribute('viewBox', box!);
    await button(page, 'Paramètres de biomasse').click();
    await expect(page.getByLabel('Diffusivité (km²/j)')).toBeVisible();
    await button(page, 'Paramètres de biomasse').click();
    await map(page).getByRole('button', { name: 'Plein écran · Carte de l’atelier', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await expect(svg).toBeInViewport({ ratio: .95 });
    await expect(map(page).getByLabel('Curseur temporel', { exact: true })).toBeInViewport();
    await expect(map(page).locator('.geo-native-port text').first()).toBeVisible();
    await page.screenshot({ path: info.outputPath(`projection-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('A et G · trois distributions natives, H-500, cellule, bibliothèque et rejeu', async ({ page }) => {
  await open(page);
  await page.getByLabel('Nom du scénario').fill('Biomasse H-500 témoin');
  await page.getByLabel('Horizon (j)').fill('1');
  const uniform = await simulate(page);
  expect(uniform.activity.boats).toHaveLength(0);
  expect(uniform.cells.every(row => row.initialBiomassKg > 0)).toBe(true);
  await button(page, 'Paramètres de biomasse').click();
  await page.getByLabel('Distribution initiale').selectOption('random');
  const random = await simulate(page);
  expect(random.initialState.sha256).not.toBe(uniform.initialState.sha256);
  await page.getByLabel('Distribution initiale').selectOption('zone');
  await button(page, 'Paramètres de biomasse').click();
  await cell(page);
  await expect(page.getByRole('region', { name: 'Fiche cellule' })).toBeVisible();
  const localized = await simulate(page);
  expect(localized.cells.filter(row => row.initialBiomassKg > 0)).toHaveLength(1);
  await expect(page.getByRole('img', { name: 'Biomasse de la cellule en fonction du temps' })).toBeVisible();
  await page.getByLabel('Résolution écologique').selectOption('H-500');
  await button(page, 'Paramètres de biomasse').click();
  await page.getByLabel('Distribution initiale').selectOption('uniform');
  await button(page, 'Paramètres de biomasse').click();
  const fine = await simulate(page);
  expect(fine.cells.length).toBeGreaterThan(uniform.cells.length);
  await button(page, 'Enregistrer').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  await page.reload();
  await button(page, 'Charger').click();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill('H-500 témoin');
  await button(page, 'Ouvrir').click();
  await expect(page.getByLabel('Résolution écologique')).toHaveValue('H-500');
  const replayed = await simulate(page);
  expect(replayed.initialState.sha256).toBe(fine.initialState.sha256);
  expect(replayed.series.mass).toEqual(fine.series.mass);
  const download = page.waitForEvent('download');
  await button(page, 'Exporter').click();
  const exported = await download;
  expect(exported.suggestedFilename()).toMatch(/\.mbane\.json$/);
  await page.locator('input[type="file"]').setInputFiles((await exported.path())!);
  await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible();
  await page.getByLabel('Résolution écologique').selectOption('H-250');
  const finer = await simulate(page);
  expect(finer.cells.length).toBeGreaterThan(fine.cells.length);
});

test('B à E · port partagé, flotte, réserve à 25 % et revenus débarqués', async ({ page, request }) => {
  await open(page);
  await createPort(page);
  const catalog = await (await request.get('/api/v2/guiers-fishing/catalog')).json();
  const netCells: string[] = [...new Set<string>(catalog.geometries.find((row: { id: string }) => row.id === 'G1')
    .portions.map((row: { cellId: string }) => row.cellId))];
  await tab(page, 'Réserves').click();
  await button(page, 'Créer une réserve').click();
  await page.getByLabel('Nom de la réserve').fill('Réserve témoin');
  await page.getByLabel('Régime d’application').selectOption('residual-pressure');
  await button(page, '25 %').click();
  await button(page, 'Sélectionner tout le lac').click();
  await button(page, 'Valider la réserve').click();
  await expect(map(page).locator('[data-reserve-application="experimental"]').first()).toBeVisible();
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await page.getByLabel('Départs répartis entre les ports').selectOption({ label: 'Accès témoin Mbane' });
  await button(page, 'Générer la flotte').click();
  await button(page, 'Configurer la flotte').click();
  const planned = page.waitForResponse('**/api/v2/guiers-campaign/preview');
  await button(page, 'Aperçu').click();
  const preview = await result<CampaignPreview>(await planned);
  expect(preview.resources).toMatchObject({ boats: 3, cycles: 6 });
  expect(preview.document.configuration.ports?.[0]?.name).toBe('Accès témoin Mbane');
  expect(preview.program.reserves?.reserves[0]).toMatchObject({
    name: 'Réserve témoin', application: { mode: 'residual-pressure', coefficient: .25 },
  });
  expect(netCells.every(id => preview.program.reserves?.reserves[0]?.cellIds.includes(id))).toBe(true);
  const run = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  const execution = await result<{ result: EcologyResult }>(await run);
  await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
  const graph: NavigationGraph = await (await request.get('/api/v2/guiers-mobility/graph')).json();
  const edges = new Map(graph.edges.map(edge => [edge.id, edge]));
  const trips = execution.result.activity.boats.flatMap(boat => boat.trips);
  for (const segment of trips.flatMap(trip => trip.segments)) {
    const edge = edges.get(segment.edgeId);
    expect(edge?.portions.length).toBeGreaterThan(0);
    expect(edge?.portions.every(row => row.cellId !== null)).toBe(true);
  }
  const moving = trips[0]!.segments[0]!;
  await seek(page, (moving.fromDay + moving.toDay) / 2);
  await expect(map(page).locator('[data-boat-location="navigation"]')).toHaveCount(3);
  const position = segmentGeometry(edges.get(moving.edgeId)!, moving, .5).at(-1)!;
  const coordinates = (await map(page).locator('[data-boat-location="navigation"]').first()
    .getAttribute('data-physical-position'))!.split(',').map(Number);
  expect(coordinates[0]).toBeCloseTo(position[0], 7);
  expect(coordinates[1]).toBeCloseTo(position[1], 7);
  await seek(page, 1);
  await expect(map(page).locator('[data-net-count]').first()).toBeVisible();
  await button(page, 'Aller à la fin').click();
  const pressure = execution.result.activity.pressure!;
  const nominal = effortAt(execution.result.activity.effort.lake, execution.result.activity.endDay).cumulativeKmHours;
  expect(pressure.lake.at(-1)!.cumulativeKmHours / nominal).toBeCloseTo(.25, 8);
  await tab(page, 'Revenus').click();
  const table = page.getByRole('table', { name: 'Comptes à la date lue sur la carte' });
  await expect(table.getByRole('rowheader', { name: 'P001' })).toBeVisible();
  const fleetRow = table.getByRole('row', { name: /^Flotte/ });
  const landed = (await fleetRow.getByRole('cell').nth(3).innerText()).replace(',', '.');
  expect(Number(landed)).toBeGreaterThan(0);
  await page.getByLabel('Afficher les cumuls').selectOption('owner');
  await expect(table.getByRole('rowheader', { name: 'U001' })).toBeVisible();
});

test('F et G · pause, intervention, reprise et conservation de la session native', async ({ page }) => {
  await open(page);
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Générer la flotte').click();
  await tab(page, 'Simulation interactive').click();
  const observing = page.waitForResponse(response => response.url().endsWith('/interactive') && response.request().method() === 'POST');
  await button(page, 'Lancer la simulation').click();
  const initialized = await result<InteractiveView>(await observing);
  expect(initialized.configuration.boatIds).toHaveLength(3);
  await expect(map(page).getByRole('slider', { name: 'Curseur temporel interactif' })).not.toBeDisabled();
  await button(page, 'Pause').click();
  await expect(page.getByText('En pause', { exact: true })).toBeVisible();
  await page.getByLabel('Pirogue concernée').selectOption('P001');
  const applying = page.waitForResponse(response => response.url().endsWith('/commands') &&
    response.request().postDataJSON().type === 'applyIntervention');
  await button(page, 'Appliquer l’intervention').click();
  const applied = await result<InteractiveView>(await applying);
  expect(applied.last?.status).toBe('accepted');
  expect(applied.history.at(-1)?.intervention?.actions).toContainEqual({ kind: 'suspendBoat', boat: 0 });
  const advancing = page.waitForResponse(response => response.url().endsWith('/commands') &&
    response.request().postDataJSON().type === 'advanceUntil');
  await button(page, 'Reprendre').click();
  const advanced = await result<InteractiveView>(await advancing);
  expect(advanced.last!.simulatedDay).toBeGreaterThan(applied.last!.simulatedDay);
  await button(page, 'Pause').click();
  await expect(page.getByText('En pause', { exact: true })).toBeVisible();
  await button(page, 'Enregistrer').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  await page.reload();
  await button(page, 'Charger').click();
  await button(page, 'Ouvrir').click();
  await expect(tab(page, 'Simulation interactive')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('En pause', { exact: true })).toBeVisible();
  await button(page, 'Clore la session').click();
  await expect(page.getByText(/Session clôturée/)).toBeVisible();
});

test('F · biomasse interactive sans flotte sur H-500', async ({ page }) => {
  await open(page);
  await page.getByLabel('Résolution écologique').selectOption('H-500');
  await page.getByLabel('Horizon (j)').fill('1');
  await tab(page, 'Simulation interactive').click();
  await page.getByLabel('Inclure la flotte et ses réserves').uncheck();
  const observing = page.waitForResponse(response => response.url().endsWith('/interactive') && response.request().method() === 'POST');
  await button(page, 'Lancer la simulation').click();
  const initialized = await result<InteractiveView>(await observing);
  expect(initialized.configuration.boatIds).toHaveLength(0);
  expect(initialized.configuration.cellIds.length).toBeGreaterThan(449);
  await button(page, 'Pause').click();
  await expect(page.getByText('En pause', { exact: true })).toBeVisible();
  await button(page, 'Clore la session').click();
  await expect(page.getByText(/Session clôturée/)).toBeVisible();
});
