import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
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

async function openWorkshopExample(page: Page, family: string, id: string) {
  await open(page);
  await tab(page, 'Scénarios enregistrés').click();
  const library = page.getByRole('region', { name: 'Bibliothèque de l’atelier' });
  await library.locator('summary').filter({ hasText: `${family} (` }).click();
  const archive = page.waitForResponse(`**/api/v2/guiers-campaign/mbane-examples/${id}`);
  await button(page, `Ouvrir ${id}`).click();
  await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible();
  return (await result<{ scenario: { biomass?: { result: EcologyResult } } }>(await archive)).scenario;
}

function nativeRequests(page: Page) {
  const native: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (request.method() === 'POST' && /\/api\/v2\/guiers-(?:ecology|campaign|fishing)\/run$/.test(pathname)) native.push(pathname);
  });
  return native;
}

async function chartDays(chart: Locator, horizon: number) {
  const path = await chart.locator('path[stroke-width="2"]').getAttribute('d');
  return [...path!.matchAll(/[MLH]([\d.e+-]+)/g)].map(([, x]) => (Number(x) - 5) * horizon / 270);
}

test('CORB01 à CORB06 · la biomasse de la cellule suit la lecture', async ({ page }, info) => {
  const native = nativeRequests(page);
  const archive = await openWorkshopExample(page, 'Le lac', 'L01');
  const stored = archive.biomass!.result;
  const horizon = stored.activity.endDay;
  const detail = page.getByRole('region', { name: 'Fiche cellule' });
  const chart = detail.getByRole('img', { name: 'Biomasse de la cellule en fonction du temps' });
  const chooseCell = async (id: string) => {
    await map(page).getByLabel('Identifiant de cellule').fill(id);
    await button(page, 'Sélectionner la cellule').click();
    await expect(detail.getByRole('heading')).toHaveText(`Cellule ${id}`);
  };
  const check = async (day: number) => {
    const expected = stored.series.dates.filter(date => date <= day);
    await expect.poll(async () => (await chartDays(chart, horizon)).map(date => Math.round(date * 1e7) / 1e7))
      .toEqual(expected);
    await expect(chart.locator('circle')).toHaveCount(1);
  };
  await button(page, 'Couches de la carte').click();
  await chooseCell(stored.cells[0]!.id);
  await check(0);
  await seek(page, 7.5);
  await check(7.5);
  await detail.screenshot({ path: info.outputPath('L10_Courbe_biomasse_progressive.png') });
  await seek(page, 2);
  await check(2);
  await chooseCell(stored.cells[1]!.id);
  await check(2);
  await button(page, 'Aller à la fin').click();
  await check(horizon);
  await detail.getByRole('button', { name: 'Tout le lac' }).click();
  await expect(detail).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Biomasse du lac en fonction du temps' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Curseur temporel' })).toHaveValue(String(horizon));
  expect(native).toEqual([]);
});

for (const [width, height] of dimensions) {
  test(`CORR01 à CORR10 · graphiques, sélection et lecture · ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const native = nativeRequests(page);
    await openWorkshopExample(page, 'Activités de pêche', 'P06');
    await button(page, 'Carte uniquement').click();
    await tab(page, 'Revenus').click();
    const revenues = page.getByRole('region', { name: 'Revenus de la pêche' });
    const table = revenues.getByRole('table');
    const detail = revenues.getByRole('region', { name: 'Détail des revenus' });
    const barCharts = ['Revenu brut', 'Revenu après coût', 'Débarquements', 'Comparaison des revenus et des coûts']
      .map(name => revenues.getByRole('figure', { name, exact: true }));
    const [gross, net, landed, comparison] = barCharts as [Locator, Locator, Locator, Locator];
    const netHistory = detail.getByRole('img', { name: 'Revenu après coût cumulé en fonction du temps' });
    const landedHistory = detail.getByRole('img', { name: 'Débarqué cumulé en fonction du temps' });
    const entry = (chart: Locator, subject: string) => chart.getByRole('button', { name: new RegExp(`^${subject} ·`) });
    const account = (id: string) => table.getByRole('row', { name: new RegExp(`^${id} `) });
    const amounts = (locator: Locator) => locator.locator('data').evaluateAll(data =>
      data.map(value => Number((value as HTMLDataElement).value)));
    const verifyBars = async (id: string, subject: string) => {
      const [, kg, brut, costs, margin] = await amounts(account(id));
      expect(await amounts(entry(gross, subject))).toEqual([brut]);
      expect(await amounts(entry(net, subject))).toEqual([margin]);
      expect(await amounts(entry(landed, subject))).toEqual([kg]);
      expect(await amounts(entry(comparison, subject))).toEqual([brut, costs, margin]);
    };
    const capture = async (locator: Locator, file: string) => {
      if (width === 1920) await locator.screenshot({ path: info.outputPath(file + '.png') });
    };
    const expectTimeline = async (day: number) => {
      for (const curve of [netHistory, landedHistory]) {
        await expect.poll(async () => (await chartDays(curve, 5)).at(-1)).toBeCloseTo(day, 8);
        const days = await chartDays(curve, 5);
        expect(days[0]).toBe(0);
        expect(days.every(date => date <= day + 1e-8)).toBe(true);
      }
    };
    await button(page, 'Aller à la fin').click();
    await verifyBars('P001', 'Pirogue P001');
    await capture(gross, 'E05_Graphique_revenu_brut_par_pirogue');
    await capture(net, 'E06_Graphique_revenu_net_par_pirogue');
    await account('P001').getByRole('cell').last().click();
    await expect(detail.getByRole('heading')).toHaveText('Pirogue P001');
    const [, kg, brut, costs, margin] = await amounts(account('P001'));
    expect(await amounts(detail.locator('dl'))).toEqual([
      ...(await amounts(account('P001'))), Number(await account('P001').getByRole('cell').nth(1).textContent()),
    ]);
    expect(brut).toBeCloseTo(kg! * 1500, 8);
    expect(margin).toBeCloseTo(brut! - costs!, 8);
    await expectTimeline(5);
    const full = await chartDays(netHistory, 5);
    expect(full.length).toBeGreaterThan(3);
    await capture(detail, 'E08_Detail_pirogue_selectionnee');
    await seek(page, 2);
    await expectTimeline(2);
    expect(await chartDays(netHistory, 5)).toEqual([...full.filter(day => day < 2), 2]);
    await capture(detail, 'E09_Courbe_revenu_progressive_pirogue');
    await seek(page, .5);
    await expectTimeline(.5);
    await verifyBars('P001', 'Pirogue P001');
    expect((await amounts(entry(net, 'Pirogue P001')))[0]).toBeLessThan(0);
    await button(page, 'Revenir au début').click();
    await expectTimeline(0);
    expect(await chartDays(netHistory, 5)).toEqual([0]);
    await button(page, 'Graphiques suivants').click();
    await entry(gross, 'Pirogue P011').press('Enter');
    await expect(detail.getByRole('heading')).toHaveText('Pirogue P011');
    await revenues.getByLabel('Afficher les cumuls').selectOption('owner');
    await expect(detail).toBeHidden();
    await button(page, 'Aller à la fin').click();
    await verifyBars('U001', 'Pêcheur U001');
    await capture(landed, 'E07_Graphique_debarque_par_pecheur');
    await entry(landed, 'Pêcheur U001').click();
    await expect(detail.getByRole('heading')).toHaveText('Pêcheur U001');
    await expectTimeline(5);
    await seek(page, 2);
    await expectTimeline(2);
    await capture(detail, 'E10_Courbe_revenu_progressive_pecheur');
    await seek(page, 0);
    await expectTimeline(0);
    await expect(entry(comparison, 'Pêcheur U001')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await tab(page, 'Activités de pêche').click();
    await expect(button(page, 'Afficher les panneaux')).toBeVisible();
    expect(native).toEqual([]);
  });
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
    await tab(page, 'Le lac').press('ArrowRight');
    await expect(tab(page, 'Activités de pêche')).toBeFocused();
    await tab(page, 'Activités de pêche').press('Home');
    const svg = map(page).getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
    const shore = svg.locator('.geo-simulation-shore');
    await expect(svg.locator('..')).toHaveCSS('background-color', 'rgb(237, 241, 241)');
    await expect(svg.locator('.geo-simulation-water')).toHaveCSS('fill', 'rgba(100, 180, 120, 0.15)');
    await expect(shore).toHaveCSS('stroke', 'rgb(20, 138, 46)');
    await expect(shore).toHaveCSS('stroke-opacity', '1');
    await expect(shore).toHaveCSS('vector-effect', 'non-scaling-stroke');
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
    await expect(shore).toHaveCSS('stroke-width', '3px');
    await expect(map(page).getByLabel('Curseur temporel', { exact: true })).toBeInViewport();
    await expect(map(page).locator('.geo-native-port text').first()).toBeVisible();
    await page.screenshot({ path: info.outputPath(`projection-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('02A · relance après Fin, changement de grille et archive conservée', async ({ page }, info) => {
  await open(page);
  await page.getByLabel('Nom du scénario').fill('02A H-1000 original');
  await page.getByLabel('Horizon (j)').fill('20');
  await button(page, 'Paramètres de biomasse').click();
  const step = page.getByRole('combobox', { name: /Pas d’observation/ });
  await expect(step.locator('option')).toHaveText(['1 j', '3 j', '7 j', '15 j', '30 j']);
  await step.selectOption('7');
  const original = await simulate(page);
  expect(original.series.dates).toEqual([0, 7, 14, 20]);
  await button(page, 'Aller à la fin').click();
  await expect(page.getByRole('slider', { name: 'Curseur temporel', exact: true })).toHaveValue('20');
  await button(page, 'Enregistrer').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-500');
  await expect(page.getByText('Le résultat précédent correspond à une ancienne configuration.')).toBeVisible();
  await page.getByLabel('Nom du scénario').fill('02A H-500 variante');
  await page.getByLabel('Horizon (j)').fill('2');
  await step.selectOption('30');
  const variant = await simulate(page);
  expect(variant.series.dates).toEqual([0, 2]);
  expect(variant.cells.length).toBeGreaterThan(original.cells.length);
  await button(page, 'Aller à la fin').click();
  await button(page, 'Enregistrer').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('02a-relance-h500.png') });
  await button(page, 'Charger').click();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill('02A H-1000 original');
  await button(page, 'Ouvrir').click();
  await expect(page.getByRole('combobox', { name: 'Résolution', exact: true })).toHaveValue('H-1000');
  await button(page, 'Aller à la fin').click();
  await expect(page.getByRole('slider', { name: 'Curseur temporel', exact: true })).toHaveValue('20');
});

test('02B · capture de la période et retour au lac à date et zoom constants', async ({ page }, info) => {
  await open(page);
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await page.getByRole('combobox', { name: /Pas d’observation/ }).selectOption('30');
  await button(page, 'Générer la flotte').click();
  await button(page, 'Configurer la flotte').click();
  const finished = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  const { result: native } = await result<{ result: EcologyResult }>(await finished);
  const lake = page.getByRole('region', { name: 'Bilan du lac' });
  await expect(lake.getByText('Capture de la période', { exact: true }).locator('..').locator('dd')).toHaveText('0,00 kg');
  await button(page, 'Aller à la fin').click();
  const recorded = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(native.series.mass.at(-2)!);
  await expect(lake.getByText('Capture de la période', { exact: true }).locator('..').locator('dd')).toHaveText(recorded + ' kg');
  await expect(lake.getByText('Intervalle d’observation').locator('..').locator('dd')).toHaveText('J0,00 à J7,00');
  await lake.getByText('Diagnostics scientifiques').click();
  await expect(lake.getByText('Résidu du bilan')).toBeVisible();
  const svg = map(page).getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  await svg.press('ArrowDown');
  const view = await svg.getAttribute('viewBox');
  await button(page, 'Couches de la carte').click();
  const selection = map(page).getByLabel('Identifiant de cellule');
  const id = native.cells[native.shares[0]!.cell]!.id;
  await selection.fill(id);
  for (let i = 0; i < 2; i++) {
    await button(page, 'Sélectionner la cellule').click();
    const detail = page.getByRole('region', { name: 'Fiche cellule' });
    await expect(detail.getByRole('heading', { name: 'Cellule ' + id })).toBeVisible();
    await expect(detail.getByText('Capture de la période')).toBeVisible();
    await expect(detail.getByRole('img', { name: /Biomasse de la cellule/ })).toBeVisible();
    await detail.getByRole('button', { name: 'Tout le lac' }).click();
    await expect(lake.getByRole('img', { name: /Biomasse du lac/ })).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Curseur temporel', exact: true })).toHaveValue('7');
    await expect(svg).toHaveAttribute('viewBox', view!);
  }
  await button(page, 'Couches de la carte').click();
  await page.screenshot({ path: info.outputPath('02b-bilan-et-capture.png') });
});

for (const [width, height] of dimensions) {
  test(`02C · catalogue cartographique · ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await tab(page, 'Activités de pêche').click();
    await button(page, 'Couches de la carte').click();
    await map(page).getByLabel('Zones de pêche', { exact: true }).check();
    const zones = map(page).getByRole('combobox', { name: /Zone sur la carte/ });
    await expect(zones.locator('option')).toHaveCount(21);
    await expect(map(page).locator('[data-fishing-zone]')).toHaveCount(20);
    await expect(map(page).getByRole('button', { name: 'Port · Mbane · PORT01', exact: true })).toBeVisible();
    await zones.selectOption('ZP01');
    await expect(map(page).locator('[data-fishing-zone="ZP01"]')).toHaveAttribute('data-selected', 'true');
    await button(page, 'Couches de la carte').click();
    await map(page).getByRole('button', { name: 'Plein écran · Carte de l’atelier', exact: true }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await page.screenshot({ path: info.outputPath(`02c-catalogue-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('02D · zone par pirogue, deux cycles par séance et un seul débarquement', async ({ page }, info) => {
  await open(page);
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await page.getByLabel('Répéter jusqu’à la fin de la simulation').uncheck();
  await page.getByLabel('Séances par pirogue active', { exact: true }).fill('1');
  await page.getByLabel('Cycles par séance', { exact: true }).fill('2');
  await page.getByLabel('Vitesse de navigation (km/h)', { exact: true }).fill('24');
  await page.getByLabel('Rester sur le site jusqu’au retrait', { exact: true }).check();
  await page.getByRole('combobox', { name: /Mode des zones de pêche/ }).selectOption('common');
  await page.getByRole('combobox', { name: /Zone de pêche commune/ }).selectOption('ZP08');
  await button(page, 'Générer la flotte').click();
  await page.getByRole('combobox', { name: /Mode des zones de pêche/ }).selectOption('personalized');
  await page.getByLabel('Zone de pêche de P002', { exact: true }).selectOption('ZP13');
  await button(page, 'Configurer la flotte').click();
  const made = page.waitForResponse('**/api/v2/guiers-campaign/preview');
  await button(page, 'Aperçu').click();
  const preview = await result<CampaignPreview>(await made);
  expect(preview.resources).toMatchObject({ boats: 3, cycles: 6 });
  expect(preview.assignments.filter(row => row.boatId === 'P002').map(row => [row.sessionId, row.zoneId, row.finalLanding]))
    .toEqual([['S001', 'ZP13', false], ['S001', 'ZP13', true]]);
  const done = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  const { result: native } = await result<{ result: EcologyResult }>(await done);
  expect(native.activity.boats.every(boat => boat.trips.filter(trip => trip.landing).length === 1)).toBe(true);
  await button(page, 'Aller à la fin').click();
  await button(page, 'P002').click();
  const detail = page.getByRole('region', { name: 'Fiche pirogue' });
  await expect(detail.getByText('Débarquements à la date lue', { exact: true })).toBeVisible();
  await detail.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('02d-seance-pirogue.png') });
});

test('02F · réserve polygonale, fraude et résultat sur H-500', async ({ page }, info) => {
  await open(page);
  await tab(page, 'Réserves').click();
  await button(page, 'Créer une réserve').click();
  await page.getByLabel('Nom de la réserve', { exact: true }).fill('Réserve témoin ZP08');
  await page.getByRole('combobox', { name: /Périmètre d’une zone de pêche/ }).selectOption('ZP08');
  await page.getByRole('combobox', { name: /Régime d’application/ }).selectOption('residual-pressure');
  for (const rate of [0, 25, 50, 75, 100, 25]) {
    await button(page, rate + ' %').click();
    await expect(page.getByRole('spinbutton', { name: /Pression de pêche maintenue/ })).toHaveValue(String(rate));
  }
  await button(page, 'Valider la réserve').click();
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-500');
  await expect(map(page).locator('[data-reserve-polygon]')).toHaveCount(1);
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await page.getByLabel('Vitesse de navigation (km/h)', { exact: true }).fill('24');
  await page.getByLabel('Rester sur le site jusqu’au retrait', { exact: true }).check();
  await page.getByRole('combobox', { name: /Mode des zones de pêche/ }).selectOption('common');
  await page.getByRole('combobox', { name: /Zone de pêche commune/ }).selectOption('ZP08');
  await button(page, 'Générer la flotte').click();
  const done = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  const { result: native } = await result<{ result: EcologyResult }>(await done);
  const reserveId = Object.keys(native.activity.pressure!.reserves)[0]!;
  const effort = native.activity.pressure!.reserves[reserveId]!;
  expect(effort.nominalKmHours).toBeGreaterThan(0);
  expect(effort.effectiveKmHours / effort.nominalKmHours).toBeCloseTo(.25, 10);
  await button(page, 'Aller à la fin').click();
  await tab(page, 'Réserves').click();
  await expect(page.getByText('Pression résiduelle mesurée', { exact: true }).locator('..').locator('dd')).toHaveText('25,00 %');
  await page.screenshot({ path: info.outputPath('02f-reserve-h500.png') });
});

test('02 · les douze scénarios natifs sont accessibles et le témoin peut être rejoué', async ({ page }, info) => {
  await page.goto(route + '?demo=02');
  await expect(tab(page, 'Activités de pêche')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('region', { name: 'Flotte de pêche' }).getByRole('heading')).toHaveText('Flotte de pêche · 20');
  await page.screenshot({ path: info.outputPath('02-demonstration-vingt-pirogues.png') });
  await tab(page, 'Scénarios enregistrés').click();
  const catalogue = page.getByRole('region', { name: 'Campagnes de qualification' });
  await expect(catalogue.getByRole('button', { name: /^Ouvrir MB-C02-/ })).toHaveCount(12);
  await button(page, 'Ouvrir MB-C02-02').click();
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/^MB-C02-02/);
  await button(page, 'Aller à la fin').click();
  await expect(page.getByRole('region', { name: 'Bilan du lac' }).getByText('Captures cumulées')).toBeVisible();
  const done = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  const { result: native } = await result<{ result: EcologyResult }>(await done);
  expect(native.activity.boats).toHaveLength(20);
});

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
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-500');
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
  await expect(page.getByRole('combobox', { name: 'Résolution', exact: true })).toHaveValue('H-500');
  const replayed = await simulate(page);
  expect(replayed.initialState.sha256).toBe(fine.initialState.sha256);
  expect(replayed.series.mass).toEqual(fine.series.mass);
  const download = page.waitForEvent('download');
  await button(page, 'Exporter').click();
  const exported = await download;
  expect(exported.suggestedFilename()).toMatch(/\.mbane\.json$/);
  await page.locator('input[type="file"]').setInputFiles((await exported.path())!);
  await expect(page.getByText('Scénario chargé.', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-250');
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
  await page.getByLabel('Port de départ commun').selectOption({ label: 'Accès témoin Mbane' });
  await page.getByLabel('Répéter jusqu’à la fin de la simulation').uncheck();
  await page.getByLabel('Séances par pirogue active', { exact: true }).fill('2');
  await page.getByLabel('Nombre de pêcheurs', { exact: true }).fill('1');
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
  const owner = table.getByRole('row', { name: /^U001 / });
  await expect(owner).toBeVisible();
  const ownerValues = await owner.locator('data').evaluateAll(cells => cells.map(cell => (cell as HTMLDataElement).value));
  const fleetValues = await fleetRow.locator('data').evaluateAll(cells => cells.map(cell => (cell as HTMLDataElement).value));
  expect(ownerValues).toEqual(fleetValues);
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
  await page.getByRole('combobox', { name: 'Résolution', exact: true }).selectOption('H-500');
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
