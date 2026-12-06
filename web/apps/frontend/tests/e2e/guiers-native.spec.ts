import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const endpoint = '**/api/v2/graph-generic/run';

test('affiche et anime les deux grilles réellement collectées dans le lac de Guiers', async ({ page }, info) => {
  test.setTimeout(90_000);
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  const base = new URL(info.project.use.baseURL!);
  await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());

  await page.goto('/graphe');
  await page.getByRole('link', { name: 'Carte de diffusion' }).click();
  const map = page.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const cells = map.locator('path[data-feature]');
  const slider = page.getByRole('slider', { name: 'Temps simulé' });
  const cellId = page.getByRole('searchbox', { name: 'Identifiant de cellule' });
  const legend = page.getByRole('region', { name: 'Légende cartographique' });
  const stats = page.getByLabel('Indicateurs globaux');
  const simulate = page.getByRole('button', { name: 'Simuler', exact: true });
  const grid = page.getByLabel('Pas d’observation écologique (jours)');
  const requestCount = () => requests.filter(url => url.endsWith('/api/v2/graph-generic/run')).length;
  async function locate(id: string) {
    await cellId.fill(id);
    await page.getByRole('button', { name: 'Localiser' }).click();
    await expect(page.getByRole('heading', { name: 'Cellule ' + id })).toBeVisible();
  }

  await expect(cells).toHaveCount(449);
  await expect(page.getByRole('link', { name: 'Carte de diffusion' })).toHaveAttribute('aria-current', 'page');
  await expect(requestCount()).toBe(0);
  await expect(stats).toContainText('220,12 km²');
  await page.screenshot({ path: info.outputPath('01-geographie.png') });

  await page.getByRole('button', { name: 'Agrandir le fond géographique' }).click();
  await expect(map).not.toHaveAttribute('viewBox', '0 0 600 500');
  await page.getByRole('button', { name: 'Déplacer vers le nord' }).click();
  await page.getByRole('button', { name: 'Recentrer le lac' }).click();
  await expect(map).toHaveAttribute('viewBox', '0 0 600 500');
  await page.getByRole('checkbox', { name: 'Limites des cellules' }).uncheck();
  await expect(map.locator('.geo-simulation-boundaries')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Limites des cellules' }).check();
  await map.locator('[data-feature="C0000"]').click();
  await expect(page.getByRole('heading', { name: 'Cellule C0000' })).toBeVisible();
  await cellId.fill('c9999');
  await cellId.press('Enter');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('introuvable');
  await locate('C0083');
  await expect(map).not.toHaveAttribute('viewBox', '0 0 600 500');
  await page.getByRole('button', { name: 'Recentrer le lac' }).click();

  const metrics = [];
  for (const step of [1, 0.1]) {
    await grid.selectOption(String(step));
    expect(requestCount()).toBe(step === 1 ? 0 : 1);
    if (step === 0.1) await expect(slider).toHaveAttribute('max', '100');
    const lastIndex = step === 1 ? 100 : 1000;
    const start = Date.now();
    const responsePromise = page.waitForResponse(endpoint);
    await simulate.click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    const bytes = await response.body();
    const received = Date.now();
    await expect(slider).toHaveAttribute('max', String(lastIndex));
    await expect(slider).toHaveAttribute('aria-valuetext', '0,0 jours');
    await expect(slider).toBeVisible();
    metrics.push({ step, bytes: bytes.length, receiveMs: received - start,
      indexedAndVisibleMs: Date.now() - start, serverTiming: response.headers()['server-timing'] });
    await writeFile(info.outputPath(`native-pure-${step}.json`), bytes);

    if (step === 1) {
      const geometry = map.locator('[data-feature="C0083"]');
      await geometry.evaluate(node => node.setAttribute('data-check-reuse', 'original'));
      const originalPath = await geometry.getAttribute('d');
      const originalLegend = await legend.innerText();
      await page.getByLabel('Vitesse de lecture').selectOption('20');
      await expect(page.getByLabel('Vitesse de lecture')).toHaveValue('20');
      await page.getByRole('button', { name: 'Lecture', exact: true }).click();
      await expect(slider).not.toHaveAttribute('aria-valuetext', '0,0 jours');
      await page.getByRole('button', { name: 'Biomasse', exact: true }).click();
      await expect(legend).toContainText('Biomasse (kg)');
      await page.getByRole('button', { name: 'Pause', exact: true }).click();
      await page.getByRole('button', { name: 'Densité', exact: true }).click();
      await expect(legend).toHaveText(originalLegend, { useInnerText: true });
      await expect(geometry).toHaveAttribute('data-check-reuse', 'original');
      await expect(geometry).toHaveAttribute('d', originalPath!);
      await expect(page.getByRole('heading', { name: 'Cellule C0083' })).toBeVisible();
      await page.screenshot({ path: info.outputPath('02-densite-et-cellule-c0083.png'), fullPage: true });
    }

    await slider.focus();
    await slider.press('End');
    await expect(slider).toHaveAttribute('aria-valuetext', '100,0 jours');
    await page.getByRole('button', { name: 'Date précédente' }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', step === 1 ? '99,0 jours' : '99,9 jours');
    await page.getByRole('button', { name: 'Date suivante' }).click();
    const charts = page.getByRole('img', { name: /Trajectoire/ });
    await expect(charts).toHaveCount(2);
    await expect(charts.nth(1).locator('circle title')).toContainText('Jour 100,0');
    await expect(stats).toContainText('3\u202f493,76 kg');
    await expect(requestCount()).toBe(step === 1 ? 1 : 2);
  }

  await locate('C0132');
  await locate('C0234');
  await page.getByRole('button', { name: 'Recentrer le lac' }).click();
  await page.getByRole('button', { name: 'Biomasse', exact: true }).click();
  await page.getByText('Détails scientifiques de la cellule').click();
  await expect(page.getByText('root/C0234/density', { exact: true })).toBeVisible();
  await page.getByText('Provenance et qualification scientifique').click();
  await expect(page.getByText('Configuration qualifiée en 7A-FINAL')).toBeVisible();
  await expect(page.getByText('0,10 j · 1001 dates collectées')).toBeVisible();
  await page.screenshot({ path: info.outputPath('03-biomasse-et-provenance-jour-100.png'), fullPage: true });
  await page.getByRole('button', { name: 'Revenir au début' }).click();
  await expect(slider).toHaveAttribute('aria-valuetext', '0,0 jours');
  expect(requestCount()).toBe(2);
  expect(requests.every(url => new URL(url).origin === base.origin)).toBe(true);
  await writeFile(info.outputPath('browser-metrics.json'), JSON.stringify(metrics, null, 2) + '\n');

  await page.getByRole('button', { name: /Niveau 2/ }).click();
  await expect(page.getByRole('button', { name: /Niveau 2/ })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: /Niveau 1/ }).click();
  await expect(page.getByRole('button', { name: /Niveau 1/ })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Graphe', exact: true }).click();
  await expect(page).toHaveURL(/\/graphe$/);
});

test('signale une erreur serveur, une réponse incomplète et une annulation', async ({ page }) => {
  await page.goto('/guiers-natif');
  const launch = page.getByRole('button', { name: 'Simuler', exact: true });
  const alert = page.getByRole('main').getByRole('alert');
  await page.route(endpoint, route => route.fulfill({
    status: 503, json: { error: { code: 'ENGINE_UNAVAILABLE', message: 'Runner indisponible.' } },
  }), { times: 1 });
  await launch.click();
  await expect(alert).toContainText('ENGINE_UNAVAILABLE');

  await page.route(endpoint, route => route.fulfill({
    json: { observationProvenance: {}, configuration: {}, beginDay: 0, endDay: 100,
      sampleStepDay: 1, observationStepDay: 1, frameCount: 101, observations: {} },
  }), { times: 1 });
  await launch.click();
  await expect(alert).toContainText('Liste des populations absente du modèle');
  await expect(page.getByRole('slider', { name: 'Temps simulé' })).toHaveCount(0);

  let release!: () => void;
  const suspended = new Promise<void>(resolve => { release = resolve; });
  await page.route(endpoint, async route => {
    await suspended;
    await route.abort();
  }, { times: 1 });
  await launch.click();
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  release();
  await expect(page.getByRole('status')).toHaveText('Simulation annulée.');
  await expect(launch).toBeEnabled();
  await expect(alert).toHaveCount(0);
  await expect(page.locator('[data-feature]')).toHaveCount(449);
});
