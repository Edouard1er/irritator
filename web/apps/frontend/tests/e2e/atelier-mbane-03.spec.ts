import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { CampaignRun } from '../../../../packages/contracts/guiers-campaign';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import type { MbaneScenario } from '../../components/graph-lab/mbane-scenario';

const route = '/guiers-natif/atelier-mbane';
const desktop = [[1366, 768], [1920, 1080], [2560, 1440]] as const;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const lake = (page: Page) => tab(page, 'Le lac');

async function open(page: Page) {
  await page.goto(route);
  await expect(page.locator('.geo-simulation-cells > path').first()).toBeVisible();
  await expect(page.locator('.geo-native-village').first()).toBeVisible();
}

test('03B · visibilité des typhas et identité de l’état scientifique', async ({ page }, info) => {
  await open(page);
  await button(page, 'Couches de la carte').click();
  const typha = page.getByRole('checkbox', { name: 'Typha théorique' });
  await expect(typha).not.toBeChecked();
  const simulate = async () => {
    const response = page.waitForResponse('**/api/v2/guiers-ecology/run');
    await button(page, 'Simuler').click();
    const result: EcologyResult = await (await response).json();
    await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
    return result;
  };
  const without = await simulate();
  await typha.check();
  await expect(page.locator('.geo-native-typha-fill').first()).toBeVisible();
  await tab(page, 'Ports').click();
  await lake(page).click();
  await expect(typha).toBeChecked();
  const withTypha = await simulate();
  await expect(typha).toBeChecked();
  expect(withTypha.initialState.sha256).toBe(without.initialState.sha256);
  expect(withTypha.series.mass).toEqual(without.series.mass);
  await page.screenshot({ path: info.outputPath('typhas.png') });
  await button(page, 'Nouveau scénario').click();
  await expect(typha).not.toBeChecked();
});

for (const [width, height] of desktop) {
  test(`03C · calcul et récupération à ${width} × ${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await open(page);
    let release!: () => void;
    const wait = new Promise<void>(resolve => { release = resolve; });
    let executions = 0;
    await page.route('**/api/v2/guiers-ecology/run', async route => {
      executions++;
      await wait;
      await route.continue();
    });
    await button(page, 'Paramètres de biomasse').click();
    const biomass = page.getByLabel('Biomasse initiale (kg)', { exact: true });
    await biomass.fill('6500');
    await button(page, 'Simuler').evaluate((button: HTMLButtonElement) => { button.click(); button.click(); button.click(); });
    const progress = page.getByRole('status').filter({ hasText: 'Exécution native et récupération de la réponse' });
    await expect(progress).toBeInViewport();
    await expect(biomass).toBeDisabled();
    await page.screenshot({ path: info.outputPath(`chargement-${width}.png`) });
    await button(page, 'Couches de la carte').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    release();
    await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
    await expect(progress).toHaveCount(0);
    await expect(biomass).toBeEnabled();
    await expect(biomass).toHaveValue('6500');
    expect(executions).toBe(1);
  });
}

test('03C · MB-C03-07 et récupération après une erreur de validation', async ({ page }, info) => {
  await open(page);
  await page.getByLabel('Nom du scénario').fill('');
  await button(page, 'Simuler').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Validation de la configuration' })).toBeVisible();
  await page.getByLabel('Nom du scénario').fill('MB-C03-07');
  await page.route('**/api/v2/guiers-ecology/run', route => route.abort('failed'), { times: 1 });
  await button(page, 'Simuler').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Connexion à l’API impossible' })).toBeVisible();
  await expect(page.getByLabel('Nom du scénario')).toHaveValue('MB-C03-07');
  await expect(button(page, 'Simuler')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('MB-C03-07-erreur.png') });
  await button(page, 'Simuler').click();
  await expect(page.getByText('Simulation de biomasse terminée.')).toBeVisible();
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Générer la flotte').click();
  await page.route('**/api/v2/guiers-campaign/run', route => route.fulfill({ status: 503, json: {
    error: { code: 'ENGINE_UNAVAILABLE', message: 'Interruption contrôlée du service natif' },
  } }), { times: 1 });
  await button(page, 'Lancer la campagne').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Exécution native indisponible' })).toBeVisible();
  await expect(button(page, 'Lancer la campagne')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('MB-C03-07-campagne.png') });
  await button(page, 'Lancer la campagne').click();
  await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
});

test('03D · création, usages, renommage et suppression des ports de rive', async ({ page }, info) => {
  await open(page);
  const editor = page.getByRole('region', { name: 'Ports d’embarquement et de débarquement' });
  async function add(name: string, usage: string, choice?: number) {
    await editor.getByRole('button', { name: 'Ajouter un port' }).click();
    await page.getByRole('group', { name: 'Placer le port sur la carte' }).press('Enter');
    await editor.getByLabel('Nom du port').fill(name);
    await editor.getByLabel('Type de port').selectOption(usage);
    if (choice !== undefined) {
      const access = editor.getByLabel('Point d’accès expérimental');
      const id = await access.locator('option[value^="RIVE"]').nth(choice).getAttribute('value');
      await access.selectOption(id!);
      await editor.getByRole('button', { name: 'Adopter cette position de rive' }).click();
    }
    await editor.getByRole('button', { name: 'Enregistrer le port' }).click();
    await expect(editor.getByText(choice === undefined ? /Aucun accès associé/ : /Accès nautique utilisable/)).toBeVisible();
    return editor.getByRole('combobox', { name: 'Port', exact: true }).inputValue();
  }
  await tab(page, 'Ports').click();
  const boardingId = await add('Départ 03D', 'boarding', 0);
  const landingId = await add('Retour 03D', 'landing', 1);
  const bothId = await add('Mixte 03D', 'both', 2);
  const invalidId = await add('Non raccordé 03D', 'both');
  await expect(page.getByRole('button', { name: /Port · Mixte 03D/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('ports-03d.png') });
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  const departure = page.getByLabel('Port de départ commun');
  const landing = page.getByLabel('Port de débarquement commun');
  const option = (select: typeof departure, id: string) => select.locator(`option[value="${id}"]`);
  await expect(option(departure, boardingId)).toHaveText('Départ 03D');
  await expect(option(landing, boardingId)).toHaveCount(0);
  await expect(option(departure, landingId)).toHaveCount(0);
  await expect(option(landing, landingId)).toHaveText('Retour 03D');
  await expect(option(departure, bothId)).toHaveText('Mixte 03D');
  await expect(option(landing, bothId)).toHaveText('Mixte 03D');
  await expect(option(departure, invalidId)).toHaveCount(0);
  await departure.selectOption(boardingId);
  await landing.selectOption(landingId);
  await button(page, 'Générer la flotte').click();
  await button(page, 'Aperçu').click();
  await expect(page.getByText(/Aperçu validé/)).toBeVisible();
  await tab(page, 'Ports').click();
  await editor.getByRole('combobox', { name: 'Port', exact: true }).selectOption(boardingId);
  await editor.getByRole('button', { name: 'Modifier le port' }).click();
  await editor.getByLabel('Nom du port').fill('Départ renommé 03D');
  await editor.getByRole('button', { name: 'Enregistrer le port' }).click();
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await expect(option(departure, boardingId)).toHaveText('Départ renommé 03D');
  await expect(departure).toHaveValue(boardingId);
  await tab(page, 'Ports').click();
  page.once('dialog', dialog => dialog.accept());
  await editor.getByRole('button', { name: 'Supprimer le port' }).click();
  await tab(page, 'Activités de pêche').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Ports supprimés ou indisponibles' })).toBeVisible();
  await button(page, 'Configurer la flotte').click();
  await expect(option(departure, boardingId)).toHaveAttribute('disabled', '');
  await expect(departure).toHaveValue(boardingId);
});

test('03A, 03C · coexistence inspectable et restitution des campagnes natives', async ({ page }, info) => {
  await open(page);
  await tab(page, 'Scénarios enregistrés').click();
  await expect(page.getByRole('button', { name: /^Ouvrir MB-C03-/ })).toHaveCount(7);
  await button(page, 'Ouvrir MB-C03-03').click();
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/^MB-C03-03/);
  const markers = page.locator('[data-fishing-boat]');
  await expect(markers).toHaveCount(10);
  expect(new Set(await markers.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-physical-position')))).size).toBe(1);
  await button(page, 'Plein écran · Carte de l’atelier').click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  const first = page.getByRole('button', { name: 'Pirogue de pêche P001', exact: true });
  const last = page.getByRole('button', { name: 'Pirogue de pêche P010', exact: true });
  await first.press('Enter');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await last.locator('circle').click();
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('coexistence.png') });
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
  await tab(page, 'Scénarios enregistrés').click();
  await button(page, 'Ouvrir MB-C03-06').click();
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/^MB-C03-06/);
  await tab(page, 'Activités de pêche').click();
  const completed = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  await expect(page.getByRole('status').filter({ hasText: 'Campagne de pêche avec réserves' })).toBeVisible();
  const execution = await completed;
  expect(execution.ok(), execution.ok() ? undefined : await execution.text()).toBeTruthy();
  await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
});

test('03E et 03F · biomasse initiale, noms accessibles et anciens scénarios', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Le lac');
  await expect(lake(page)).toHaveAttribute('aria-selected', 'true');
  const resolution = page.getByRole('combobox', { name: 'Résolution', exact: true });
  await button(page, 'Paramètres de biomasse').click();
  await expect(page.getByRole('group', { name: 'Initialisation et paramètres', exact: true })).toBeVisible();
  const biomass = page.getByLabel('Biomasse initiale (kg)', { exact: true });
  await expect(biomass).toHaveValue('100000');
  await page.getByLabel('Capacité K (kg/km²)', { exact: true }).fill('100');
  await expect(page.getByText(/La biomasse initiale dépasse la capacité de charge du lac/)).toBeVisible();
  await biomass.fill('12345');
  await resolution.selectOption('H-500');
  await tab(page, 'Activités de pêche').click();
  await button(page, 'Configurer la flotte').click();
  await expect(page.getByLabel('Taille de maille (mm)', { exact: true })).toBeVisible();
  await lake(page).press('Enter');
  await button(page, 'Paramètres de biomasse').click();
  await expect(biomass).toHaveValue('12345');
  await tab(page, 'Scénarios enregistrés').click();
  await button(page, 'Ouvrir MB-C02-01').click();
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/^MB-C02-01/);
  await lake(page).click();
  await button(page, 'Paramètres de biomasse').click();
  await expect(biomass).not.toHaveValue('100000');
  await expect(page.getByText('Biomasse dans le lac', { exact: true })).toBeVisible();
});

test('03D · enregistrement, export, réimport et rejeu des ports de démonstration', async ({ page }, info) => {
  await page.goto(route + '?demo=03');
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/^MB-C03-05/);
  await page.screenshot({ path: info.outputPath('demonstration.png') });
  await button(page, 'Enregistrer la campagne').click();
  await expect(page.getByText('Scénario enregistré dans ce navigateur.')).toBeVisible();
  const complete = page.waitForEvent('download');
  await button(page, 'Exporter').click();
  const path = (await (await complete).path())!;
  const original = JSON.parse(await readFile(path, 'utf8')).scenario as MbaneScenario;
  expect(original.ports).toHaveLength(3);
  expect(original.ports.every(port => port.accessSiteId?.startsWith('RIVE'))).toBe(true);
  await button(page, 'Nouveau scénario').click();
  const input = page.locator('main input[type=file][hidden]').first();
  await input.setInputFiles({ name: 'MB-C03-05.mbane.json', mimeType: 'application/json', buffer: await readFile(path) });
  await expect(page.getByLabel('Nom du scénario')).toHaveValue(/^MB-C03-05/);
  const response = page.waitForResponse('**/api/v2/guiers-campaign/run');
  await button(page, 'Lancer la campagne').click();
  const execution = await response;
  expect(execution.ok(), execution.ok() ? undefined : await execution.text()).toBeTruthy();
  const replay: CampaignRun = await execution.json();
  expect(replay.nativeSha256).toBe(original.result?.nativeSha256);
  await expect(page.getByText('Campagne de pêche terminée.')).toBeVisible();
});

test('03C · restitution native archivée après dépassement du budget HTTP', async ({ page }) => {
  await open(page);
  await page.getByLabel('Nom du scénario').fill('03C · restitution archivée');
  await page.getByLabel('Horizon (j)').fill('1');
  await page.route('**/api/v2/guiers-ecology/run', route => route.fulfill({ status: 422, json: {
    error: { code: 'OUTPUT_LIMIT', message: 'HTTP · budget opérationnel (octets de réponse écologique)' },
  } }), { times: 1 });
  await button(page, 'Simuler').click();
  const archiveLink = page.getByRole('link', { name: 'Ouvrir le résultat archivé' });
  await expect(archiveLink).toBeVisible({ timeout: 30000 });
  const id = new URL((await archiveLink.getAttribute('href'))!, page.url()).searchParams.get('run');
  const archive = await page.request.get(`/api/v2/guiers-experiments/runs/${id}/verify`);
  expect((await archive.json()).status).toBe('verified');
  await expect(button(page, 'Simuler')).toBeEnabled();
});
