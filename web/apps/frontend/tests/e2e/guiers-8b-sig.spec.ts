import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { CoupledResult } from '../../../../packages/contracts/guiers-coupled';

const fixture = process.env.IRRITATOR_GUIERS_SIG_FIXTURE ??
  resolve('../../../local-sig-guiers/8b-sig-synthetic/native-sig-synthetic.json');
const endpoint = '/api/v2/guiers-coupled/run';

type Fixture = {
  target: { partsSha256: string };
  layers: { villages: { id: string; properties: { sourceId: string } }[]; tipha_theoric?: unknown };
  sources: Partial<Record<'villages' | 'tipha_theoric', Record<string, unknown>>>;
  typha: { populations: { id: string; theoreticalTyphaFraction: number }[] } | null;
  villages: { id: string }[];
  authorization: { mode: string; localUseProof: string | null; presentationProof: string | null };
};

function wrap(original: string, transform: (payload: Fixture) => void) {
  const outer = JSON.parse(original);
  const payload = JSON.parse(outer.payload);
  transform(payload);
  outer.payload = JSON.stringify(payload);
  outer.sha256 = createHash('sha256').update(outer.payload).digest('hex');
  return { name: 'fixture-sig.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(outer)) };
}

async function showImport(page: Page) {
  await page.getByText('Importer les couches locales', { exact: true }).click();
  return page.getByLabel('Paquet SIG pour H natif');
}

test.beforeEach(() => test.skip(!existsSync(fixture), 'Générer le paquet synthétique avec scripts/guiers/build_native_sig.py.'));

test('8B-SIG importe H+, inspecte les couches et préserve le couplage dans les deux pleins écrans', async ({ page }, info) => {
  test.setTimeout(120000);
  const shots = process.env.IRRITATOR_GUIERS_SIG_CAPTURES ?? info.outputPath('captures');
  await mkdir(shots, { recursive: true });
  const raw = await readFile(fixture, 'utf8');
  const fixturePayload: Fixture = JSON.parse(JSON.parse(raw).payload);
  const coveredId = fixturePayload.typha!.populations.find(p => p.theoreticalTyphaFraction > 0.5)!.id;
  const posts: string[] = [];
  const responses: Promise<CoupledResult>[] = [];
  page.on('request', request => {
    if (request.method() === 'POST') posts.push(request.url());
  });
  page.on('response', response => {
    if (response.ok() && response.url().endsWith(endpoint)) responses.push(response.json());
  });

  await page.goto('/guiers-natif');
  for (const name of ['native-sig-local.json', 'native-sig-synthetic.json', 'candidate-local-v2.json']) {
    expect((await page.request.get(`/geography/${name}`)).status()).toBe(404);
  }
  await expect(page.getByText('Couches complémentaires non chargées.')).toBeVisible();
  const file = await showImport(page);
  await file.setInputFiles(wrap(raw, p => { p.target.partsSha256 = '0'.repeat(64); }));
  await expect(page.getByRole('region', { name: 'Référentiel SIG complémentaire' }).getByRole('alert'))
    .toContainText('Référentiel H natif');
  await expect(page.getByRole('checkbox', { name: 'Villages', exact: true })).toBeDisabled();
  await file.setInputFiles(fixture);
  await expect(page.getByText('Aperçu avant activation')).toBeVisible();
  await expect(page.locator('[data-simulation-geography]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Activer le paquet SIG' }).click();
  const pure = page.getByRole('region', { name: 'Restitution cartographique' });
  await expect(pure.locator('.geo-native-village')).toHaveCount(3);
  await expect(pure.locator('.geo-native-typha-outline')).toHaveCount(3);
  await pure.getByRole('button', { name: /Village · Rive témoin/ }).first().locator('circle').click();
  const village = page.getByRole('article', { name: 'Fiche du village' });
  await expect(village).toContainText('Point source hors du contour aquatique');
  await expect(village).toContainText('Accès nautique non documenté');
  await village.getByText('Coordonnées et attributs du village').click();
  await expect(village.getByText('Population inconnue.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Rechercher un village' }).fill('Rivé-Témoin');
  await expect(page.getByRole('combobox', { name: 'Village', exact: true }).getByRole('option', { name: /Rive témoin/ }))
    .toHaveCount(2);
  await village.getByRole('button', { name: 'Recentrer sur ce village' }).click();
  await pure.locator('xpath=..').screenshot({ path: join(shots, '01-synthetique-village-et-fiche.png') });
  expect(posts).toHaveLength(0);

  await page.getByRole('checkbox', { name: 'Diffusion et pêche couplées' }).check();
  await page.getByRole('button', { name: 'Comparer S0, S1 et S2' }).click();
  const map = page.getByRole('region', { name: 'Carte du couplage' });
  const svg = map.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const reader = page.getByRole('region', { name: 'Lecture de la simulation couplée' });
  await expect(reader).toBeVisible();
  expect(posts).toHaveLength(3);
  const results = await Promise.all(responses);
  expect(results).toHaveLength(3);
  const baselineDir = process.env.IRRITATOR_GUIERS_8C_REFERENCE;
  for (const [i, expected] of [
    [4.084742272242521, 3489.6744958005506],
    [2.2547666103609205, 3491.504471462432],
    [11.36775521877852, 3482.3914828540137],
  ].entries()) {
    const actual = results[i]!;
    expect([actual.series.mass.at(-2), actual.series.mass.at(-3)]).toEqual(expected);
    if (baselineDir) {
      const baseline: CoupledResult = JSON.parse(await readFile(join(baselineDir, `S${i}.json`), 'utf8'));
      expect(actual.series).toEqual(baseline.series);
      for (const key of ['effort', 'boats', 'nets', 'events', 'geometries'] as const) {
        expect(actual.activity[key]).toEqual(baseline.activity[key]);
      }
    }
  }

  const slider = reader.getByRole('slider');
  const villages = map.getByRole('checkbox', { name: 'Villages', exact: true });
  const typha = map.getByRole('checkbox', { name: 'Zones de Typha', exact: true });
  const names = map.getByRole('checkbox', { name: 'Noms des villages' });
  await expect(svg.locator('.geo-native-village text').first()).toBeVisible();
  await names.uncheck();
  await expect(svg.locator('.geo-native-village text')).toHaveCount(0);
  await names.check();
  await slider.fill('0.4');
  await map.getByRole('button', { name: 'Recentrer le lac' }).click();
  await expect(svg.locator('.geo-simulation-cells [fill="#a70f1b"]')).not.toHaveCount(0);
  await expect(svg.locator('[data-fishing-net]').first()).toBeVisible();
  await expect(svg.locator('[data-fishing-boat]').first()).toBeVisible();
  await map.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(shots, '02-synthetique-densite-pirogues-filets.png') });

  const inspect = page.getByRole('complementary', { name: 'Inspection du couplage' });
  await svg.getByRole('button', { name: /Typha théorique ·/ }).first().press('Enter');
  await expect(inspect.getByRole('article', { name: 'Fiche du polygone de Typha' })).toContainText('Dans H');
  const cell = inspect.getByRole('combobox', { name: 'Cellule', exact: true });
  await cell.selectOption(coveredId);
  const coverage = inspect.getByRole('region', { name: 'Couverture théorique du Typha' });
  await expect(coverage).toContainText('Surface couverte');
  await expect(coverage.getByText('Provenance géographique')).toBeVisible();
  await page.screenshot({ path: join(shots, '03-synthetique-inspection-typha-et-cellule.png') });
  const keepView = await svg.getAttribute('viewBox');
  const firstArea = svg.locator('.geo-native-typha-outline').first();
  const rendered = await firstArea.getAttribute('d');
  await villages.uncheck();
  await expect(svg.locator('.geo-native-village')).toHaveCount(0);
  await expect(firstArea).toHaveAttribute('d', rendered!);
  await typha.uncheck();
  await expect(firstArea).toHaveCount(0);
  await expect(coverage).toContainText('Surface couverte');
  await expect(svg).toHaveAttribute('viewBox', keepView!);
  await villages.check();
  await typha.check();

  await page.getByRole('button', { name: 'Plein écran · Carte', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quitter le plein écran · Carte', exact: true })).toBeVisible();
  await expect(svg).toHaveAttribute('viewBox', keepView!);
  await expect(cell).toHaveValue(coveredId);
  await reader.getByRole('combobox', { name: 'Scénario affiché' }).selectOption('S2');
  await expect(slider).toHaveValue('0.4');
  await expect(firstArea).toHaveAttribute('d', rendered!);
  await map.getByRole('button', { name: 'Recentrer le lac' }).click();
  await page.screenshot({ path: join(shots, '04-synthetique-carte-plein-ecran.png') });
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  await page.getByRole('button', { name: 'Mode atelier' }).click();
  await expect(map.getByText(/Données synthétiques/)).toBeVisible();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ ...viewport, height: 1800 });
  await page.getByRole('button', { name: 'Plein écran · Espace de simulation', exact: true }).click();
  const exit = page.getByRole('button', { name: 'Quitter le plein écran · Espace de simulation', exact: true });
  await expect(exit).toBeVisible();
  await expect(slider).toHaveValue('0.4');
  await expect(villages).toBeChecked();
  await expect(typha).toBeChecked();
  await page.screenshot({ path: join(shots, '05-synthetique-espace-plein-ecran-atelier.png') });
  await exit.click();
  await page.setViewportSize(viewport);
  await page.getByRole('button', { name: 'Mode atelier' }).click();
  await showImport(page);
  await page.getByRole('button', { name: 'Retirer le paquet de la session' }).click();
  await expect(svg.locator('[data-simulation-geography]')).toHaveCount(0);
  await expect(coverage).toContainText('Couverture inconnue');
  await expect(slider).toHaveValue('0.4');
  expect(posts).toHaveLength(3);
});

test('8B-SIG conserve la projection privée et affiche une couche disponible seule', async ({ page }) => {
  const raw = await readFile(fixture, 'utf8');
  await page.goto('/guiers-natif');
  await page.getByRole('checkbox', { name: 'Diffusion et pêche couplées' }).check();
  const file = await showImport(page);
  await file.setInputFiles(wrap(raw, p => {
    delete p.layers.tipha_theoric;
    delete p.sources.tipha_theoric;
    p.typha = null;
    const version = '1'.repeat(40);
    const proof = 'Référence fictive de qualification Chrome';
    const id = 'viabFishSng:villages';
    p.authorization = { mode: 'local', localUseProof: proof, presentationProof: null };
    p.sources.villages = {
      id, url: 'https://github.com/ElCep/viabFishSng', attribution: 'Source fictive Chrome', version,
      files: Object.fromEntries(['shp', 'shx', 'dbf', 'prj'].map(ext => [`villages.${ext}`, '2'.repeat(64)])),
      acquiredAt: '2026-12-03', observationDate: null, license: null, rights: 'local_study_reviewed',
      rightsEvidence: proof, declaredCrs: 'EPSG:4326', metadataCrs: null, readCrs: 'EPSG:4326', encoding: 'utf-8',
      transformation: 'Test synthétique', technical: 'checked_by_pipeline', empirical: 'unconfirmed',
      institutional: 'unconfirmed', permittedUse: 'Test privé',
    };
    for (const [i, feature] of p.layers.villages.entries()) {
      feature.properties.sourceId = id;
      feature.id = p.villages[i]!.id = `villages:${version}:00${i + 1}`;
    }
  }));
  await page.getByRole('button', { name: 'Activer le paquet SIG' }).click();
  await expect(page.locator('.geo-native-village')).toHaveCount(3);
  await expect(page.getByRole('checkbox', { name: 'Zones de Typha' })).toBeDisabled();
  await page.getByRole('button', { name: 'Plein écran · Carte', exact: true }).click();
  const exit = page.getByRole('button', { name: 'Quitter le plein écran · Carte', exact: true });
  await expect(exit).toBeVisible();
  await expect(page.getByText('Présentation des couches locales non autorisée pour ce paquet.')).toBeVisible();
  await expect(page.locator('.geo-native-village')).toHaveCount(0);
  await exit.click();
  await expect(page.locator('.geo-native-village')).toHaveCount(3);
  await page.getByRole('button', { name: 'Mode atelier' }).click();
  await expect(page.getByText('Présentation des couches locales non autorisée pour ce paquet.')).toBeVisible();
  await expect(page.locator('.geo-native-village')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mode atelier' }).click();
  await expect(page.locator('.geo-native-village')).toHaveCount(3);
});
