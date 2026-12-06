import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { FishingCatalog } from '../../../../packages/contracts/guiers-fishing';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';

async function capture(page: Page, directory: string, name: string) {
  await page.screenshot({ path: resolve(directory, name + '.png'), fullPage: true, animations: 'disabled' });
}

async function clickCell(page: Page, id: string) {
  const path = page.locator(`svg [data-feature="${id}"]`);
  await path.scrollIntoViewIfNeeded();
  const point = await path.evaluate(element => {
    const path = element as SVGGeometryElement;
    const rectangle = path.getBBox();
    const matrix = path.getScreenCTM()!;
    for (let row = 1; row < 20; row++) for (let column = 1; column < 20; column++) {
      const local = new DOMPoint(rectangle.x + rectangle.width * column / 20, rectangle.y + rectangle.height * row / 20);
      if (!path.isPointInFill(local)) continue;
      const point = local.matrixTransform(matrix);
      if (document.elementFromPoint(point.x, point.y) === path) return { x: point.x, y: point.y };
    }
    return null;
  });
  expect(point, 'Une position visible dans ' + id).not.toBeNull();
  await page.mouse.click(point!.x, point!.y);
}

async function seek(page: Page, day: number) {
  await page.getByRole('slider', { name: 'Temps simulé', exact: true }).fill(String(day));
}

test('réserves, refus préalables et comparaison sur le résultat natif', async ({ page }, info) => {
  const directory = resolve(process.env.IRRITATOR_GUIERS_RESERVE_CAPTURES ?? info.outputPath('captures'));
  test.setTimeout(90000);
  page.setDefaultTimeout(15000);
  await mkdir(directory, { recursive: true });
  await page.goto('/guiers-natif');
  await page.getByLabel('Diffusion et pêche couplées').check();
  const catalog = await (await page.request.get('/api/v2/guiers-fishing/catalog')).json() as FishingCatalog;
  const navigation = await (await page.request.get('/api/v2/guiers-mobility/graph')).json() as NavigationGraph;
  const g1 = catalog.geometries.find(net => net.id === 'G1')!;
  const site = navigation.sites.find(site => site.id === g1.siteId)!;
  const destination = navigation.nodes.find(node => node.id === site.nodeId)!.cellId!;
  const portion = g1.portions.find(part => part.cellId && part.cellId !== destination && part.lengthKm > 0)!.cellId!;
  const graphic = (id: string) => page.locator(`[data-reserve-cell="${id}"]`);
  const manage = page.getByText('Gestion des réserves', { exact: false }).first();
  const layer = page.getByRole('checkbox', { name: 'Réserves', exact: true });
  const run = page.getByRole('button', { name: 'Simuler le couplage' });
  const rejection = page.getByRole('alert').filter({ hasText: 'Nouvelle demande rejetée' });
  let posts = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/api/v2/guiers-coupled/run')) posts++;
  });

  await manage.click();
  await page.getByRole('button', { name: 'Créer une réserve' }).click();
  await page.getByRole('textbox', { name: 'Nom de la réserve' }).fill('Protection du secteur Z1');
  await clickCell(page, destination);
  await clickCell(page, portion);
  await expect(page.getByText('2 population(s) sélectionnée(s)', { exact: true })).toBeVisible();
  await expect(graphic(destination)).toHaveAttribute('data-reserve-selected', 'true');
  await capture(page, directory, '01-selection-et-creation');
  await page.getByRole('button', { name: 'Valider la réserve' }).click();
  await expect(graphic(destination)).toHaveAttribute('data-reserve-state', 'active');
  await capture(page, directory, '02-reserve-permanente');
  expect(posts).toBe(0);

  await layer.uncheck();
  await expect(graphic(destination)).toHaveCount(0);
  await run.click();
  await expect(rejection).toContainText('Destination de pêche interdite');
  await expect(rejection).toContainText('Interdit — Réserve active');
  await layer.check();
  await capture(page, directory, '03-destination-interdite');
  expect(posts).toBe(1);

  await page.getByRole('button', { name: 'Modifier', exact: true }).click();
  await clickCell(page, destination);
  await expect(page.getByText('1 population(s) sélectionnée(s)', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Valider la réserve' }).click();
  await run.click();
  await expect(rejection).toContainText('Opération sur le filet complet refusée');
  await expect(page.getByLabel('Restrictions de la dernière demande')).toContainText('1 pose refusée');
  await capture(page, directory, '04-pose-refusee');

  await page.getByRole('button', { name: 'Modifier', exact: true }).click();
  await page.getByRole('combobox', { name: 'Fermeture', exact: true }).selectOption('temporary');
  await page.getByRole('button', { name: '60 jours', exact: true }).click();
  await expect(page.getByLabel('Durée (jours)')).toHaveValue('60');
  await page.getByLabel('Début (jour simulé)').fill('0.75');
  await page.getByLabel('Durée (jours)').fill('0.75');
  await page.getByRole('button', { name: 'Valider la réserve' }).click();
  await page.getByRole('combobox', { name: 'Scénario', exact: true }).selectOption('manual');
  await page.getByRole('combobox', { name: 'Secteur de pêche', exact: true }).selectOption('G2');
  await page.getByRole('button', { name: 'Comparer avec et sans réserve' }).click();
  const comparison = page.getByLabel('Comparaison des scénarios de pêche');
  await expect(comparison.getByRole('row')).toHaveCount(3);
  const balances = page.getByRole('region', { name: 'Bilans appariés des réserves' });
  await expect(balances.getByRole('row')).toHaveCount(3);
  await expect(balances.getByText('Sans fermeture')).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await balances.getByRole('button', { name: 'Exporter la comparaison (JSON)' }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('guiers-comparaison-reserves.json');
  await capture(page, directory, '05-comparaison-avec-et-sans-reserve');
  await comparison.getByRole('button', { name: /avec réserve/ }).click();
  await page.getByRole('combobox', { name: 'Cellule', exact: true }).selectOption(portion);
  await expect(graphic(portion)).toHaveAttribute('data-reserve-state', 'scheduled');
  await capture(page, directory, '06-temporaire-avant-fermeture');
  await seek(page, 0.75);
  await expect(graphic(portion)).toHaveAttribute('data-reserve-state', 'active');
  await expect(balances.getByText('Active', { exact: true })).toBeVisible();
  await expect(page.getByText('Fermeture · Protection du secteur Z1', { exact: false }).first()).toBeVisible();
  await capture(page, directory, '07-temporaire-active-carte-rouge');
  await page.getByLabel('Flux de biomasse').check();
  await expect(page.locator('[data-exchange]').first()).toBeAttached();
  await capture(page, directory, '08-reserve-et-flux');
  await seek(page, 1.5);
  await expect(graphic(portion)).toHaveAttribute('data-reserve-state', 'expired');
  await expect(balances.getByText('Réouverte', { exact: true })).toBeVisible();
  await capture(page, directory, '09-temporaire-apres-reouverture');

  const requests = posts;
  await layer.uncheck();
  await expect(graphic(portion)).toHaveCount(0);
  await expect(comparison.getByRole('row')).toHaveCount(3);
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await layer.check();
  await expect(graphic(portion)).toHaveAttribute('data-reserve-state', 'expired');
  await page.getByRole('checkbox', { name: 'Aperçu de la prochaine configuration' }).check();
  await expect(graphic(portion)).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Aperçu de la prochaine configuration' }).uncheck();
  await expect(graphic(portion)).toHaveAttribute('data-reserve-state', 'expired');
  expect(posts).toBe(requests);
});
