import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import type { FishingRequest, FishingResult } from '../../../../packages/contracts/guiers-fishing';

test('restitue les opérations natives, l’effort par cellule et les scénarios de Mbane', async ({ page }, info) => {
  const postUrls: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/run')) postUrls.push(request.url());
  });
  const began = Date.now();
  await page.goto('/guiers-natif');
  await page.getByRole('checkbox', { name: 'Activités de pêche et filets' }).check();
  const panel = page.getByRole('region', { name: 'Activités et filets' });
  const simulate = panel.getByRole('button', { name: 'Simuler la pêche', exact: true });
  const map = page.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  await expect(simulate).toBeEnabled();
  const assetsMs = Date.now() - began;
  const launch = Date.now();
  const started = page.waitForResponse('**/api/v2/guiers-fishing/run');
  await simulate.click();
  const response = await started;
  expect(response.status()).toBe(200);
  const bytes = (await response.body()).byteLength;
  const run = await response.json() as FishingResult;
  expect(run.source).toBe('irritator-native');
  expect(run.events.map(event => event.kind)).toEqual(['deploy', 'haul', 'remove']);
  const net = map.locator('[data-fishing-net=F001]');
  const boat = map.locator('[data-fishing-boat=P001]');
  const reader = page.getByRole('region', { name: 'Lecteur de pêche' });
  const slider = reader.getByRole('slider', { name: 'Instant de pêche' });
  const reading = page.getByRole('region', { name: 'Fiche de filet' });
  const [pose, haul, removal] = run.events;
  const firstTrip = run.boats[0]!.trips[0]!;
  await expect(reader).toBeVisible();
  const simulationMs = Date.now() - launch;
  async function seek(day: number) {
    return slider.evaluate(async (input: HTMLInputElement, seek) => {
      const start = performance.now();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(seek));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return performance.now() - start;
    }, day);
  }

  const frameMs = await seek((firstTrip.startDay + pose!.day) / 2);
  await expect(boat).toHaveAttribute('data-phase', 'outbound');
  await expect(net).toHaveCount(0);
  await map.screenshot({ path: info.outputPath('01-pirogue-vers-le-filet.png') });

  await seek(pose!.day);
  await expect(net).toHaveAttribute('data-net-phase', 'active');
  await expect(reader.locator('[data-fishing-totals]')).toContainText('1 filet actif');
  await map.screenshot({ path: info.outputPath('02-filet-actif.png') });

  await seek((firstTrip.finishDay + run.boats[0]!.trips[1]!.startDay) / 2);
  await expect(boat).toHaveAttribute('data-phase', 'finished');
  await expect(net).toBeVisible();
  await map.screenshot({ path: info.outputPath('03-pirogue-absente.png') });

  await reading.getByText('Détails scientifiques du filet', { exact: true }).click();
  await reading.locator('[data-fishing-event=haul]').getByRole('button').click();
  await expect.poll(async () => Math.abs(Number(await slider.inputValue()) - haul!.day)).toBeLessThan(1e-12);
  await expect(net).toHaveAttribute('data-net-phase', 'retained');
  await expect(reading).toContainText('Maintenu après relève');
  await page.screenshot({ path: info.outputPath('04-releve.png'), fullPage: true });

  const cellId = run.geometries[0]!.portions.find(portion => portion.cellId)!.cellId!;
  await reading.getByRole('button', { name: cellId, exact: true }).click();
  await page.getByText('Pêche dans la cellule ' + cellId, { exact: true }).click();
  await expect(page.getByText('Historique de l’effort', { exact: true })).toBeVisible();
  const mode = page.getByLabel('Couleur des cellules', { exact: true });
  await mode.selectOption('activeKm');
  const cell = map.locator('[data-feature=' + cellId + ']');
  await expect(cell).toBeVisible();
  await page.screenshot({ path: info.outputPath('05-carte-effort.png'), fullPage: true });
  await reading.screenshot({ path: info.outputPath('06-fiche-filet.png') });

  // The range control serializes its value. Use the event control to seek the exact native boundary.
  await reading.locator('[data-fishing-event=remove]').getByRole('button').click();
  await expect.poll(async () => Math.abs(Number(await slider.inputValue()) - removal!.day)).toBeLessThan(1e-12);
  await expect(net).toHaveCount(0);
  await expect(reading).toContainText('Retiré');
  await expect(reader.locator('[data-fishing-totals]')).toContainText('48,00 km·h cumulés');
  await mode.selectOption('cumulativeKmHours');
  await expect(page.getByText(/Effort cumulé.*indisponible/)).toBeVisible();
  expect(postUrls).toHaveLength(1);

  const redistributed = page.waitForResponse(response => {
    if (!response.url().endsWith('/api/v2/guiers-fishing/run') || response.status() !== 200) return false;
    const request = response.request().postDataJSON() as FishingRequest;
    return request.nets.some(net => net.geometryId === 'G2');
  });
  await panel.getByRole('button', { name: 'Comparer S0, S1 et S2' }).click();
  const table = page.getByRole('table', { name: 'Effort à la fin de chaque scénario' });
  await expect(table.getByRole('row', { name: /S0/ })).toContainText('480');
  await expect(table.getByRole('row', { name: /S1/ })).toContainText('240');
  await expect(table.getByRole('row', { name: /S2/ }).getByRole('cell')).toHaveText(['10', '240,00', '240,00', '480,00']);
  await table.screenshot({ path: info.outputPath('07-comparaison.png') });
  await table.getByRole('button', { name: /S2/ }).click();
  await page.getByRole('button', { name: 'Recentrer le lac' }).click();
  const s2 = await (await redistributed).json() as FishingResult;
  const lastDeployment = Math.max(...s2.events.filter(event => event.kind === 'deploy').map(event => event.day));
  const firstRemoval = Math.min(...s2.events.filter(event => event.kind === 'remove').map(event => event.day));
  expect(lastDeployment).toBeLessThan(firstRemoval);
  await seek((lastDeployment + firstRemoval) / 2);
  await expect(map.locator('[data-fishing-boat]')).toHaveCount(10);
  await expect(map.locator('[data-fishing-net]')).toHaveCount(10);
  await map.screenshot({ path: info.outputPath('08-plusieurs-filets.png') });
  expect(postUrls).toHaveLength(4);

  await page.getByRole('checkbox', { name: 'Activités de pêche et filets' }).uncheck();
  await expect(map.locator('[data-fishing-boat]')).toHaveCount(0);
  await expect(map.locator('[data-feature]')).toHaveCount(449);
  await writeFile(info.outputPath('browser-metrics.json'), JSON.stringify({ assetsMs, simulationMs, bytes, frameMs }, null, 2));
});
