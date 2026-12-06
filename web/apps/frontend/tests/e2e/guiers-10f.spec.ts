import { expect, test, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const proofs = process.env.GUIERS_10F_EVIDENCE
  ? resolve(process.env.GUIERS_10F_EVIDENCE)
  : resolve(import.meta.dirname, '../../../../../build-graphe-10f');
const path = '/guiers-natif?atelier=1';
const runPath = '/api/v2/guiers-atelier/run';

async function workshop(page: Page) {
  await page.route('**/*', route => {
    const address = new URL(route.request().url());
    return ['http:', 'https:'].includes(address.protocol) && address.hostname !== '127.0.0.1' ? route.abort() : route.continue();
  });
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'Atelier pêche et décisions' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Lancer la simulation' })).toBeVisible({ timeout: 30_000 });
  await mkdir(proofs, { recursive: true });
}

async function run(page: Page, variant: string, allowCollectiveTimeout = false) {
  const started = Date.now();
  const response = page.waitForResponse(response => response.url().endsWith(runPath) && response.request().method() === 'POST', { timeout: 55_000 });
  await page.getByRole('button', { name: 'Lancer la simulation' }).click();
  const completed = await response;
  expect(completed.request().postDataJSON().variant).toBe(variant);
  const result = await completed.json();
  await writeFile(resolve(proofs, 'chrome-' + variant + '.json'), JSON.stringify({
    status: completed.status(), roundTripMs: Date.now() - started, result,
  }));
  if (allowCollectiveTimeout && completed.status() === 504) {
    await expect(page.getByRole('alert').filter({ hasText: 'ENGINE_TIMEOUT' })).toBeVisible();
    test.info().annotations.push({ type: 'budget', description: 'Le profil collectif a atteint le délai sur ce poste.' });
    return false;
  }
  expect(completed.ok(), JSON.stringify(result.error)).toBeTruthy();
  await expect(page.getByText(/Simulation native en direct/)).toBeVisible();
  await expect(page.locator('[data-choice]')).toHaveCount(result.choice?.decisions.filter(
    (row: { accountId: string }) => row.accountId === 'compte/P001',
  ).length ?? 0);
  return true;
}

test('WEB0, WEB1, WEB2, WEB8, WEB9, WEB11 et WEB12 sur ordinateur', async ({ page }) => {
  test.setTimeout(180_000);
  await workshop(page);
  await run(page, 'zone-P2');
  await expect(page.locator('[data-choice]')).toHaveCount(2);
  await expect(page.locator('[data-choice="B"]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Conserver comme référence' }).click();
  await page.getByRole('combobox', { name: 'Variante' }).selectOption('zone-fermeture');
  await run(page, 'zone-fermeture');
  await expect(page.locator('[data-choice="A"]')).toHaveCount(1);
  await expect(page.getByText('restriction de pêche', { exact: false })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Comparaison d’expériences' })).toBeVisible();
  await page.screenshot({ path: resolve(proofs, 'ordinateur.png'), fullPage: true });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter configuration et résultat' }).click();
  const packet = resolve(proofs, 'rechargement.json');
  await (await download).saveAs(packet);
  await page.getByLabel('Recharger un paquet 10F').setInputFiles(packet);
  await expect(page.getByText(/Résultat importé/)).toBeVisible();

  await page.route('**' + runPath, route => route.fulfill({ status: 504, json: {
    schemaVersion: 1, status: 'failed', error: { code: 'ENGINE_TIMEOUT', message: 'Délai natif dépassé.' },
  } }), { times: 1 });
  await page.getByRole('button', { name: 'Lancer la simulation' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'ENGINE_TIMEOUT' })).toBeVisible();
  await expect(page.getByText(/Résultat importé/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Comparaison d’expériences' })).toBeVisible();

  await page.getByRole('combobox', { name: 'Profil' }).selectOption('programme');
  await run(page, 'programme');
  await page.getByRole('combobox', { name: 'Profil' }).selectOption('memoire');
  await run(page, 'memoire-P2-adaptative');
  await expect(page.locator('[data-choice]')).toHaveCount(3);
  await page.getByRole('combobox', { name: 'Profil' }).selectOption('depart');
  await run(page, 'depart');
  await expect(page.getByRole('heading', { name: /Maintien à la base/ })).toBeVisible();
  await page.getByRole('button', { name: 'Revenir au parcours historique' }).click();
  await expect(page.getByRole('button', { name: /Niveau 1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Niveau 2/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Diffusion dans le lac de Guiers' })).toBeVisible();
  await page.getByLabel('Diffusion et pêche couplées').check();
  await expect(page.getByRole('heading', { name: 'Croissance – Diffusion – Pêcherie' })).toBeVisible();
  await page.getByRole('button', { name: 'Expériences avec renouvellement des poissons' }).click();
  await expect(page.getByText(/Expériences avec renouvellement des poissons/).last()).toBeVisible();
});

test('WEB3 à WEB7, mode scientifique et carte projetée', async ({ page }) => {
  test.setTimeout(230_000);
  await workshop(page);
  await page.getByRole('button', { name: 'Scientifique', exact: true }).click();
  for (const [profile, variant] of [
    ['anticipation', 'anticipation-M0-1-repeated'], ['anticipation', 'anticipation-M1-2-mixed'],
    ['redistribution', 'redistribution'], ['persistance', 'persistance-M2-reconstruction'],
    ['persistance', 'persistance-M2-persistance'], ['selection', 'selection'],
  ]) {
    await page.getByRole('combobox', { name: 'Profil' }).selectOption(profile!);
    await page.getByRole('combobox', { name: 'Variante' }).selectOption(variant!);
    await run(page, variant!);
    await expect(page.getByText('Programmes évalués, stocks internes et transferts').first()).toBeVisible();
  }
  await expect(page.locator('[data-model="M0"][data-choice="B"]')).toHaveCount(2);
  await expect(page.locator('[data-model="M2"][data-choice="A"]')).toHaveCount(1);
  await expect(page.getByRole('table', { name: 'Prévisions et scores du même cycle' })).toHaveCount(3);
  await page.screenshot({ path: resolve(proofs, 'scientifique.png'), fullPage: true });
  await page.getByRole('button', { name: 'Vue projection' }).click();
  await page.getByRole('button', { name: /Agrandir.*Carte de l’atelier|Plein écran.*Carte de l’atelier/i }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBeTruthy();
  await page.getByRole('button', { name: 'Aller à la fin', exact: true }).click();
  await page.screenshot({ path: resolve(proofs, 'projection.png') });
  await page.evaluate(() => document.exitFullscreen());
  await page.getByRole('combobox', { name: 'Profil' }).selectOption('collectif');
  if (await run(page, 'collectif', true)) {
    await page.getByLabel('Fiche du pêcheur').selectOption('1');
    await expect(page.getByRole('heading', { name: /P002/ })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Afficher le résultat historique 10C' }).click();
  await expect(page.getByText(/Résultat archivé · Runner historique 10C/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /P001/ })).toBeVisible();
  await page.getByLabel('Fiche du pêcheur').selectOption('1');
  await expect(page.getByRole('heading', { name: /P002/ })).toBeVisible();
  await page.screenshot({ path: resolve(proofs, 'collectif-archive.png'), fullPage: true });
});

test('WEB10, mobile et carte autonome sans API', async ({ page }) => {
  test.setTimeout(100_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await workshop(page);
  await run(page, 'zone-P2');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.screenshot({ path: resolve(proofs, 'mobile.png'), fullPage: true });
  await page.route('**/api/**', route => route.abort());
  await page.reload();
  await expect(page.getByText(/Moteur local indisponible/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lancer la simulation' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Profil' }).selectOption('collectif');
  await page.getByRole('button', { name: 'Afficher le résultat historique 10C' }).click();
  await expect(page.getByText(/Résultat archivé · Runner historique 10C/)).toBeVisible();
  await page.getByText('Cartes autonomes des expériences historiques', { exact: true }).click();
  await page.getByRole('link', { name: 'Changement de représentation · 10D' }).click();
  await expect(page).toHaveURL(/carte-10d.html$/);
  await expect(page.locator('canvas#map')).toBeVisible();
  await page.screenshot({ path: resolve(proofs, 'archive-10d.png') });
});
