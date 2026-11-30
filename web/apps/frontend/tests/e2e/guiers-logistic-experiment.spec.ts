import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RunRequest, RunResult } from '@contracts';
import type { GuiersExperimentPerimeter, GuiersGrid } from '../../../../packages/contracts/guiers-spatial';
import { clickWetCell, isSimulation, openExperiment } from './logistic-workshop';

const screenshots = process.env.GUIERS_SCREENSHOTS;
const api = 'http://127.0.0.1:3001/local/guiers';
const headers = { Origin: 'http://localhost:3000' };
const totalBiomass = (panel: Locator) => panel.locator('[data-total-biomass]');
const mapLocator = (panel: Locator) => panel.locator('[data-domain]');
const launch = (panel: Locator) => panel.getByRole('button', { name: 'Lancer la simulation native' });

async function capture(target: Locator, name: string) {
  if (screenshots) {
    await mkdir(screenshots, { recursive: true });
    const page = target.page();
    const viewport = page.viewportSize();
    const bounds = await target.boundingBox();
    const enlarge = viewport && bounds && bounds.height > viewport.height - 100;
    if (enlarge) await page.setViewportSize({ width: viewport.width, height: Math.ceil(bounds.height + 500) });
    try { await target.screenshot({ path: join(screenshots, name + '.png'), animations: 'disabled' }); }
    finally { if (enlarge) await page.setViewportSize(viewport); }
  }
}

async function nativeRun(page: Page, panel: Locator, grid: GuiersGrid, days: number, growth: number, capacity: number, button = launch(panel)) {
  const responses: Response[] = [];
  const collect = (response: Response) => {
    if (isSimulation(response.request())) responses.push(response);
  };
  page.on('response', collect);
  try {
    await button.click();
    await expect(panel.getByText('Simulation native terminée')).toBeVisible({ timeout: 60000 });
  } finally { page.off('response', collect); }
  expect(responses.length).toBeGreaterThan(1);
  const nativeCells = await Promise.all(responses.map(async response => {
    expect(response.status()).toBe(200);
    const request = response.request().postDataJSON() as RunRequest;
    const result = await response.json() as RunResult;
    expect(result.simulation).toMatchObject({ start: 0, end: days, finalTime: days });
    expect(result.diagnostics.observationPolicy).toBe('engine-resampled-sealed-deduplicated');
    return result.observations.map(series => {
      const id = series.component.slice(0, -2);
      const atoms = request.model.components;
      return {
        id, samples: series.samples, initial: atoms.find(atom => atom.id === id + '-N')!.parameters.X!,
        growth: atoms.find(atom => atom.id === id + '-r')!.parameters.value,
        coefficient: atoms.find(atom => atom.id === id + '-sum')!.parameters['coeff-1'],
      };
    });
  }));
  const all = nativeCells.flat();
  expect(all.map(cell => cell.id)).toEqual(grid.cells.map(cell => cell.id.replaceAll(':', '_')));
  for (const [index, cell] of all.entries()) {
    expect(cell.growth).toBe(growth);
    expect(cell.coefficient).toBeCloseTo(-1 / (capacity * grid.cells[index]!.waterAreaM2), 12);
    expect(cell.samples.map(sample => sample.time)).toEqual(Array.from({ length: days + 1 }, (_, day) => day));
    expect(cell.samples[0]!.value).toBeCloseTo(cell.initial, 9);
  }
  return { all, batches: responses.length };
}

test('le parcours principal utilise le périmètre tronqué et les cellules natives à 1 000 m et 500 m', async ({ page, request }) => {
  test.skip(!process.env.GUIERS_RECIPE, 'Démarrer avec le lanceur Guiers et définir GUIERS_RECIPE.');
  test.setTimeout(155000);
  const reference = await request.get(api + '/perimeter/reference', { headers });
  expect(reference.ok(), await reference.text()).toBe(true);
  const perimeter = await reference.json() as GuiersExperimentPerimeter;
  expect(perimeter.provenance.southNorthingM).toBe(1767012.9478467978);
  expect(perimeter.provenance.removedKm2).toBeCloseTo(35.597278, 6);
  expect((await request.get(api + '/perimeter/reference', { headers: { Origin: 'http://example.org' } })).status()).toBe(404);
  expect((await request.get(api + '/perimeter/graph?configuration=HP&resolution=1000&sha=bad', { headers })).status()).toBe(400);
  const panel = await openExperiment(page);
  const configuration = panel.getByLabel('Référentiel actif');
  const resolution = panel.getByLabel('Résolution métrique');
  const map = mapLocator(panel);
  const water = map.locator('.geo-water');
  await expect(configuration).toHaveValue('HP');
  await expect(resolution).toHaveValue('1000');
  await expect(panel.locator('[data-active-cells]')).toHaveAttribute('data-active-cells', '288');
  await expect(panel.locator('[data-area-m2]')).toContainText(/184,52493\s*km²/);
  await expect(panel.locator('[data-water-parts]')).toHaveAttribute('data-water-parts', '311');
  await expect(panel.locator('[data-water-edges]')).toHaveAttribute('data-water-edges', '499');
  await expect(map.locator('[data-feature]')).toHaveCount(288);
  await expect(map.locator('.geo-sig-removed')).toHaveCount(0);
  const initial1km = Number(await totalBiomass(panel).getAttribute('data-total-biomass'));
  expect(initial1km).toBeCloseTo(92262.465, 3);
  await capture(panel, '01-perimetre-1000m-densite-uniforme');

  await panel.getByLabel('Coupe sud').check();
  await expect(map.locator('.geo-sig-removed')).toHaveCount(1);
  await expect(map.locator('.geo-sig-cut')).toHaveCount(1);
  await capture(map, '02-coupe-sud');
  await panel.getByLabel('Coupe sud').uncheck();
  const view = await map.locator('svg').getAttribute('viewBox');
  await map.getByRole('button', { name: 'Agrandir le fond géographique' }).click();
  await expect(map.locator('svg')).not.toHaveAttribute('viewBox', view!);
  await map.getByRole('button', { name: 'Recentrer le lac' }).click();
  await expect(map.locator('svg')).toHaveAttribute('viewBox', view!);
  const outline = await water.getAttribute('d');

  const full = perimeter.grids[1000].cells.find(cell => cell.waterFraction === 1)!;
  const partial = perimeter.grids[1000].cells.find(cell => cell.waterFraction > 0.4 && cell.waterFraction < 0.6)!;
  await clickWetCell(page, map.locator('[data-feature="' + full.id + '"]'));
  const picker = panel.getByLabel('Cellule active');
  await expect(picker).toHaveValue(full.id);
  const local = panel.locator('[data-local-biomass]');
  expect(Number(await local.getAttribute('data-local-biomass'))).toBeCloseTo(full.waterAreaM2 * 0.0005, 9);
  await picker.selectOption(partial.id);
  expect(Number(await local.getAttribute('data-local-biomass'))).toBeCloseTo(partial.waterAreaM2 * 0.0005, 9);
  await panel.getByLabel('Distribution initiale').selectOption('biomass');
  const equallyAssigned = Number(await local.getAttribute('data-local-biomass'));
  await picker.selectOption(full.id);
  expect(Number(await local.getAttribute('data-local-biomass'))).toBeCloseTo(equallyAssigned, 9);
  await panel.getByLabel('Distribution initiale').selectOption('ratio');
  expect(Number(await local.getAttribute('data-local-biomass'))).toBeCloseTo(full.waterAreaM2 * 0.0005, 9);
  await panel.getByLabel('Distribution initiale').selectOption('density');

  await panel.getByLabel('Horizon de simulation (jours)').fill('8');
  await panel.getByLabel('Taux de croissance (j⁻¹)').fill('0.05');
  const uniform = await nativeRun(page, panel, perimeter.grids[1000], 8, 0.05, 0.001);
  const end1km = uniform.all.reduce((sum, cell) => sum + cell.samples.at(-1)!.value, 0);
  expect(Number(await totalBiomass(panel).getAttribute('data-total-biomass'))).toBeCloseTo(end1km, 8);
  await expect(panel.getByLabel('Trajectoire de biomasse locale')).toBeVisible();
  await panel.getByRole('button', { name: 'Remettre au jour 0' }).click();
  await expect(panel.locator('[data-day]')).toHaveAttribute('data-day', '0');
  await panel.getByRole('button', { name: 'Lire', exact: true }).click();
  await expect(panel.locator('[data-day]')).not.toHaveAttribute('data-day', '0');
  await panel.getByRole('button', { name: 'Pause', exact: true }).click();
  const paused = await panel.locator('[data-day]').getAttribute('data-day');
  await expect(panel.locator('[data-day]')).toHaveAttribute('data-day', paused!);
  await capture(panel.getByRole('region', { name: 'Carte de biomasse' }), '03-lecture-native-1000m');

  await resolution.selectOption('500');
  await expect(panel.getByLabel('Jour de simulation', { exact: true })).toBeDisabled();
  await expect(panel.getByLabel('Trajectoire de biomasse totale')).toHaveCount(0);
  await expect(picker).toHaveValue('');
  await expect(panel.locator('[data-active-cells]')).toHaveAttribute('data-active-cells', '967');
  await expect(panel.locator('[data-water-parts]')).toHaveAttribute('data-water-parts', '996');
  await expect(panel.locator('[data-water-edges]')).toHaveAttribute('data-water-edges', '1728');
  await expect(map.locator('[data-feature]')).toHaveCount(967);
  await expect(water).toHaveAttribute('d', outline!);
  await panel.getByLabel('Parties aquatiques', { exact: true }).check();
  await panel.getByLabel('Voisinage', { exact: true }).check();
  await capture(map, '04-maillage-et-graphe-500m');
  await panel.getByLabel('Parties aquatiques', { exact: true }).uncheck();
  await panel.getByLabel('Voisinage', { exact: true }).uncheck();
  await panel.getByLabel('Distribution initiale').selectOption('sigmoid');
  await panel.getByLabel('Densité initiale moyenne (kg/km²)').fill('360');
  await panel.getByLabel('Capacité de charge (kg/km²)').fill('1200');
  const initial500 = Number(await totalBiomass(panel).getAttribute('data-total-biomass'));
  expect(initial500).toBeCloseTo(perimeter.grids[500].areaM2 * 0.00036, 6);
  const gradient = await nativeRun(page, panel, perimeter.grids[500], 8, 0.05, 0.0012);
  const ratios = gradient.all.map((cell, index) => cell.initial / perimeter.grids[500].cells[index]!.waterAreaM2);
  expect(Math.max(...ratios) - Math.min(...ratios)).toBeGreaterThan(0.0001);
  const end500 = gradient.all.reduce((sum, cell) => sum + cell.samples.at(-1)!.value, 0);
  expect(Number(await totalBiomass(panel).getAttribute('data-total-biomass'))).toBeCloseTo(end500, 8);
  await picker.selectOption(perimeter.grids[500].cells[300]!.id);
  expect(Number(await local.getAttribute('data-local-biomass'))).toBeCloseTo(gradient.all[300]!.samples.at(-1)!.value, 9);
  const baseline = await nativeRun(page, panel, perimeter.grids[500], 8, 0.05, 0.0012,
    panel.getByRole('button', { name: 'Comparer à la densité uniforme' }));
  const comparison = Number(await panel.locator('[data-comparison-total]').getAttribute('data-comparison-total'));
  expect(comparison).toBeCloseTo(baseline.all.reduce((sum, cell) => sum + cell.samples.at(-1)!.value, 0), 8);
  expect(comparison).toBeGreaterThan(end500);
  await capture(panel, '05-gradient-500m-resultats-natifs');

  await panel.getByText('Modèle natif DEVS/QSS3', { exact: true }).click();
  const download = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Exporter les lots DEVS' }).click();
  const exported = await download;
  const model = JSON.parse(await readFile((await exported.path())!, 'utf8'));
  expect(model.identity).toBe(await map.getAttribute('data-domain'));
  expect(model.batches.flatMap((batch: { members: { cellId: string }[] }) => batch.members.map(cell => cell.cellId)))
    .toEqual(perimeter.grids[500].cells.map(cell => cell.id));
  await panel.getByRole('button', { name: 'Réinitialiser la simulation' }).click();
  await expect(panel.getByLabel('Trajectoire de biomasse totale')).toHaveCount(0);
  await configuration.selectOption('H');
  await expect(panel.locator('[data-active-cells]')).toHaveAttribute('data-active-cells', '1283');
  await expect(water).not.toHaveAttribute('d', outline!);
  await configuration.selectOption('HP');
  await expect(panel.getByLabel('Trajectoire de biomasse totale')).toHaveCount(0);
  if (screenshots) await writeFile(join(screenshots, 'mesures.json'), JSON.stringify({
    areaM2: perimeter.grids[1000].areaM2,
    uniform1000: { initialKg: initial1km, finalKg: end1km, batches: uniform.batches },
    gradient500: { initialKg: initial500, finalKg: end500, batches: gradient.batches, uniformFinalKg: comparison },
  }, null, 2));
});

test('seul le profil de recette expose les couches fictives dans l’expérience', async ({ page }) => {
  test.skip(process.env.GUIERS_RECIPE !== 'synthetic', 'Sélectionner le profil de recette synthétique.');
  const panel = await openExperiment(page);
  const configuration = panel.getByLabel('Référentiel actif');
  await expect(configuration).toHaveValue('HP');
  await configuration.selectOption('E');
  await expect(panel.getByText(/Jeu de test logiciel/)).toBeVisible();
  await configuration.selectOption('H_PLUS');
  await expect(panel.locator('[data-active-cells]')).toHaveAttribute('data-active-cells', '405');
  await configuration.selectOption('HP_PLUS');
  await expect(panel.locator('[data-active-cells]')).toHaveAttribute('data-active-cells', '148');
  await panel.getByLabel('Villages candidats', { exact: true }).check();
  await expect(mapLocator(panel).locator('.geo-sig-village')).not.toHaveCount(0);
  await panel.getByLabel('Réserves candidates', { exact: true }).check();
  await expect(mapLocator(panel).locator('.geo-sig-reserve')).not.toHaveCount(0);
  await panel.getByLabel('Typha théorique', { exact: true }).check();
  await expect(mapLocator(panel).locator('.geo-sig-typha')).not.toHaveCount(0);
  await panel.getByLabel('Horizon de simulation (jours)').fill('2');
  await panel.getByLabel('Distribution initiale').selectOption('linear');
  const native = page.waitForResponse(response => response.url() === api + '/run' && response.request().method() === 'POST');
  await launch(panel).click();
  expect((await native).ok()).toBe(true);
  await expect(panel.getByText('Simulation native terminée')).toBeVisible();
  await capture(panel, '06-profil-de-test-couches');
  await panel.getByLabel('Densité initiale moyenne (kg/km²)').fill('0');
  await launch(panel).click();
  await expect(panel.getByText('Simulation native terminée')).toBeVisible();
  await expect(totalBiomass(panel)).toHaveAttribute('data-total-biomass', '0');
});
