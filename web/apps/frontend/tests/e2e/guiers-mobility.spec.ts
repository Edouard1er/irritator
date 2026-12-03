import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import type { MobilityResult } from '../../../../packages/contracts/guiers-mobility';

test('lit une sortie native et conserve les couches écologiques', async ({ page }, info) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/run')) requests.push(request.url());
  });
  const started = Date.now();
  await page.goto('/guiers-natif');
  const toggle = page.getByRole('checkbox', { name: 'Pirogues et déplacements', exact: true });
  const map = page.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const graphResponse = page.waitForResponse('**/api/v2/guiers-mobility/graph');
  await toggle.check();
  const asset = await graphResponse;
  expect(asset.status()).toBe(200);
  const graphBytes = (await asset.body()).byteLength;
  const network = page.getByRole('checkbox', { name: 'Graphe de navigation', exact: true });
  await network.check();
  await expect(map.locator('[data-navigation-network]')).toBeVisible();
  const loadMs = Date.now() - started;
  await page.screenshot({ path: info.outputPath('01-graphe.png'), fullPage: true });
  await network.uncheck();

  const simulate = page.getByRole('button', { name: 'Simuler les déplacements' });
  const singleStart = Date.now();
  const nativeResponse = page.waitForResponse('**/api/v2/guiers-mobility/run');
  await simulate.click();
  const response = await nativeResponse;
  expect(response.status()).toBe(200);
  const body = await response.body();
  const run = JSON.parse(body.toString()) as MobilityResult;
  expect(run.source).toBe('irritator-native');
  expect(run.boats).toHaveLength(1);
  const boat = map.locator('[data-boat=P01]');
  const reader = page.getByRole('region', { name: 'Lecteur de mobilité' });
  const reading = page.getByRole('region', { name: 'Fiche de mobilité' });
  await expect(boat).toHaveAttribute('data-phase', 'outbound');
  await expect(reader).toContainText('0 h 00');
  const startPosition = await boat.getAttribute('transform');
  const singleMs = Date.now() - singleStart;
  await page.screenshot({ path: info.outputPath('02-depart.png'), fullPage: true });

  const slider = reader.getByRole('slider', { name: 'Instant de mobilité' });
  const outbound = run.boats[0]!.segments.filter(segment =>
    segment.toDay <= run.boats[0]!.events.find(event => event.kind === 'arrival')!.day);
  const middleSegment = outbound[Math.floor(outbound.length / 2)]!;
  const middle = (middleSegment.fromDay + middleSegment.toDay) / 2;
  const frameMs = await slider.evaluate(async (input: HTMLInputElement, day) => {
    const start = performance.now();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(day));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    return performance.now() - start;
  }, middle);
  await expect(boat).not.toHaveAttribute('transform', startPosition!);
  await expect(reading).toContainText('Position interpolée');
  await expect(map.locator('[data-mobility-travelled]')).toHaveAttribute('d', /^M/);
  await page.screenshot({ path: info.outputPath('03-en-navigation.png'), fullPage: true });

  await reader.getByRole('button', { name: 'Événement suivant' }).click();
  await expect.poll(async () => Math.abs(Number(await slider.inputValue()) - middleSegment.toDay)).toBeLessThan(1e-12);
  await reader.getByRole('button', { name: 'Événement précédent' }).click();
  await expect.poll(async () => Math.abs(Number(await slider.inputValue()) - middleSegment.fromDay)).toBeLessThan(1e-12);
  await reader.getByLabel('Vitesse de lecture').selectOption('120');
  await reader.getByRole('button', { name: 'Lire les déplacements' }).click();
  await expect(reader.getByRole('button', { name: 'Pause mobilité' })).toBeVisible();
  await reader.getByRole('button', { name: 'Pause mobilité' }).click();
  await reader.getByRole('button', { name: 'Retour au départ' }).click();
  await expect(boat).toHaveAttribute('transform', startPosition!);
  expect(requests).toHaveLength(1);

  await reading.getByText('Détails scientifiques', { exact: true }).click();
  await reading.getByText(/Chronologie des événements/).click();
  await reading.locator('li').filter({ hasText: 'Arrivée ·' }).getByRole('button').click();
  await expect(boat).toHaveAttribute('data-phase', 'waiting');
  await expect(reading).toContainText('Attente à destination');
  await page.screenshot({ path: info.outputPath('04-destination.png'), fullPage: true });
  await reading.getByText(/Itinéraire et cellules traversées/).click();
  await expect(reading.getByText(/C\d{4}/).first()).toBeVisible();
  await reading.screenshot({ path: info.outputPath('06-fiche-mobilite.png') });

  await page.getByRole('checkbox', { name: 'Plusieurs pirogues' }).check();
  await simulate.click();
  await expect(map.locator('[data-boat]')).toHaveCount(3);
  await reader.getByRole('combobox', { name: 'Pirogue', exact: true }).selectOption('P03');
  await expect(reading.getByRole('heading', { name: 'Pirogue P03' })).toBeVisible();
  await map.getByRole('button', { name: /^Pirogue P02/ }).locator('path').click();
  await expect(reading.getByRole('heading', { name: 'Pirogue P02' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('05-plusieurs-pirogues.png'), fullPage: true });

  await page.getByRole('checkbox', { name: 'Collecter les flux de biomasse' }).check();
  await page.getByRole('button', { name: 'Simuler', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Flux de biomasse', exact: true })).toBeChecked();
  await expect(map.locator('[data-exchange]').first()).toBeVisible();
  await expect(map.locator('[data-feature]')).toHaveCount(449);
  await page.getByRole('button', { name: 'Biomasse', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Biomasse', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Densité', exact: true }).click();
  await expect(reader).toContainText('Écologie au jour 0 · calculs indépendants.');
  await page.screenshot({ path: info.outputPath('07-couches-ecologiques.png'), fullPage: true });
  await toggle.uncheck();
  await expect(map.locator('[data-boat]')).toHaveCount(0);
  await expect(map.locator('[data-exchange]').first()).toBeVisible();
  expect(requests).toHaveLength(3);
  await writeFile(info.outputPath('browser-metrics.json'), JSON.stringify({
    loadMs, graphBytes, singleMs, responseBytes: body.byteLength, frameMs, ...run.diagnostics,
  }, null, 2));
});
