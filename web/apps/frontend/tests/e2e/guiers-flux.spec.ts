import { expect, test } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { fluxStyle } from '../../lib/graph-lab/guiers-flux';
import type { GenericGraphResult, GenericGraphV2 } from '../../../../packages/contracts/graph-generic';

test('restitue les 679 flux natifs sur la carte et synchronise les inspections', async ({ page }, info) => {
  const endpoint = '**/api/v2/graph-generic/run';
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('/api/v2/graph-generic/run')) requests.push(request.url());
  });
  const start = Date.now();
  await page.goto('/guiers-natif');
  const collect = page.getByRole('checkbox', { name: 'Collecter les flux de biomasse' });
  const layer = page.getByRole('checkbox', { name: 'Flux de biomasse', exact: true });
  const map = page.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const layerPaths = map.locator('[data-exchange]');
  const slider = page.getByRole('slider', { name: 'Temps simulé' });
  const exchange = page.getByLabel('Identifiant d’interface');
  const threshold = page.getByRole('spinbutton', { name: 'Seuil visuel (kg/j)' });
  const mask = page.getByRole('checkbox', { name: 'Masquer les flux nuls ou sous le seuil' });
  await expect(map.locator('[data-feature]')).toHaveCount(449);
  await expect(collect).toBeEnabled();
  const loadMs = Date.now() - start;
  await expect(layer).toBeDisabled();
  await collect.check();
  expect(requests).toHaveLength(0);
  const click = Date.now();
  const responsePromise = page.waitForResponse(endpoint);
  await page.getByRole('button', { name: 'Simuler', exact: true }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const body = await response.body();
  const result = JSON.parse(body.toString()) as GenericGraphResult<GenericGraphV2>;
  if (process.env.IRRITATOR_7C_HTTP_WITNESS) {
    const witness = JSON.parse(await readFile(process.env.IRRITATOR_7C_HTTP_WITNESS, 'utf8'));
    expect(result.observations).toEqual(witness.observations);
    expect(result.observationSources).toEqual(witness.observationSources);
  }
  const receivedMs = Date.now() - click;
  await expect(slider).toHaveAttribute('max', '100');
  await expect(layer).toBeChecked();
  await expect(layerPaths.first()).toBeVisible();
  const visibleMs = Date.now() - click;
  await page.screenshot({ path: info.outputPath('01-flux-tout-le-lac.png'), fullPage: true });

  async function paintAfter(action: 'click' | 'day') {
    return page.evaluate(async mode => {
      const control = mode === 'click'
        ? [...document.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].find(input => input.parentElement?.textContent?.trim() === 'Flux de biomasse')
        : document.querySelector<HTMLInputElement>('input[type=range][aria-label="Temps simulé"]');
      if (!control) throw Error('Commande de restitution introuvable');
      const before = performance.now();
      if (mode === 'click') control.click();
      else {
        const next = [...document.querySelectorAll('button')].find(button => button.textContent === 'Date suivante');
        if (!next) throw Error('Bouton Date suivante introuvable');
        next.click();
      }
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return performance.now() - before;
    }, action);
  }

  await layer.uncheck();
  await expect(layerPaths).toHaveCount(0);
  const activationMs = await paintAfter('click');
  await expect(layer).toBeChecked();
  await mask.uncheck();
  await expect(layerPaths).toHaveCount(679);
  const geometry = map.locator('[data-exchange="E0056"]');
  const receivedMax = Math.max(...result.configuration.edges.map(({ id }) =>
    Math.max(...result.observations[`root/${id}/flux`]!.map(Math.abs))));
  const legendScale = page.getByText('Échelle fixe ·', { exact: false });
  const fixed = await legendScale.innerText();
  const geometryPath = await geometry.getAttribute('d');
  const originalWidth = Number(await geometry.getAttribute('stroke-width'));
  expect(originalWidth).toBeCloseTo(fluxStyle(result.observations['root/E0056/flux']![0], receivedMax).width, 12);
  await expect(geometry).toHaveAttribute('data-direction', '-1');
  await expect(geometry).toHaveAttribute('marker-mid', /-exchange--1/);
  const zero = result.configuration.edges.find(({ id }) => result.observations[`root/${id}/flux`]![0] === 0)!;
  await expect(map.locator(`[data-exchange="${zero.id}"]`)).not.toHaveAttribute('marker-mid');
  async function checkDirections(day: number) {
    const observed = await layerPaths.evaluateAll(paths => Object.fromEntries(paths.map(path =>
      [path.getAttribute('data-exchange'), Number(path.getAttribute('data-direction'))])));
    expect(observed).toEqual(Object.fromEntries(result.configuration.edges.map(({ id }) =>
      [id, Math.sign(result.observations[`root/${id}/flux`]![day]!) || 0])));
  }
  await checkDirections(0);
  await slider.focus();
  await slider.press('End');
  await checkDirections(100);
  await expect(geometry).toHaveAttribute('data-direction', '1');
  await expect(geometry).toHaveAttribute('d', geometryPath!);
  await expect(legendScale).toHaveText(fixed);
  expect(Number(await geometry.getAttribute('stroke-width'))).toBeLessThan(originalWidth);
  await slider.press('Home');
  const frameMs = await paintAfter('day');
  await expect(slider).toHaveAttribute('aria-valuetext', '1,0 jours');

  const hit = await layerPaths.evaluateAll(paths => {
    for (const path of paths as SVGPathElement[]) {
      const matrix = path.getScreenCTM();
      if (!matrix || !path.getAttribute('marker-mid')) continue;
      const point = path.getPointAtLength(path.getTotalLength() * 0.28).matrixTransform(matrix);
      if (document.elementFromPoint(point.x, point.y) === path)
        return { x: point.x, y: point.y, id: path.getAttribute('data-exchange') };
    }
    return null;
  });
  expect(hit).not.toBeNull();
  await page.mouse.click(hit!.x, hit!.y);
  await expect(exchange).toHaveValue(hit!.id!);
  await exchange.selectOption('E0056');
  const interfaceReading = page.getByRole('region', { name: 'Inspection d’une interface' });
  await expect(interfaceReading.getByRole('heading')).toHaveText('Interface E0056');
  await expect(interfaceReading.getByRole('img', { name: /Trajectoire/ }).locator('circle title')).toContainText('Jour 1,0');
  await interfaceReading.getByText('Détails scientifiques de l’interface').click();
  await expect(interfaceReading.getByText('root/E0056/obs_flux')).toBeVisible();
  await expect(interfaceReading.getByText('Inversions détectées sur la grille')).toBeVisible();
  await page.screenshot({ path: info.outputPath('02-flux-inspection-e0056.png'), fullPage: true });

  await interfaceReading.getByRole('button', { name: 'C0040' }).click();
  await expect(page.getByRole('heading', { name: 'Cellule C0040' })).toBeVisible();
  await page.getByLabel('Interfaces affichées').selectOption('cell');
  const incidents = result.configuration.edges.filter(edge => edge.sourceId === 'C0040' || edge.targetId === 'C0040');
  await expect(layerPaths).toHaveCount(incidents.length);
  await expect(page.getByLabel('Interfaces incidentes').getByRole('button')).toHaveCount(incidents.length);
  await expect(page.getByRole('img', { name: /Flux net/ }).locator('circle title')).toContainText('Jour 1,0');
  await expect(page.getByRole('img', { name: /Flux entrant/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /Flux sortant/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('03-flux-incidents-c0040.png'), fullPage: true });

  await threshold.fill('1');
  await mask.check();
  await expect(layerPaths).toHaveCount(0);
  await expect(page.getByRole('img', { name: /Flux net/ })).toBeVisible();
  await page.getByRole('button', { name: 'Biomasse', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Légende cartographique' })).toContainText('Biomasse (kg)');
  await page.getByRole('button', { name: 'Densité', exact: true }).click();
  expect(requests).toHaveLength(1);

  // Incomplete replies are rejected and the previously loaded native run remains available.
  const missing = structuredClone(result);
  delete missing.observations['root/E0056/flux'];
  await page.route(endpoint, route => route.fulfill({ status: 200, json: missing }), { times: 1 });
  await page.getByRole('button', { name: 'Simuler', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Simulation indisponible');
  await expect(slider).toHaveAttribute('aria-valuetext', '1,0 jours');
  await exchange.selectOption('E0056');
  await expect(interfaceReading.getByRole('heading')).toHaveText('Interface E0056');
  expect(requests).toHaveLength(2);
  await writeFile(info.outputPath('browser-flux-metrics.json'), JSON.stringify({
    loadMs, receivedMs, visibleMs, activationMs, frameMs, bytes: body.length, requests: requests.length,
  }, null, 2));
});
