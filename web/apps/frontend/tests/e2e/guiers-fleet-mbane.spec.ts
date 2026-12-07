import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CampaignPreview, CampaignRun } from '../../../../packages/contracts/guiers-campaign';
import { netAt } from '../../../../packages/contracts/guiers-fishing';

const campaign = '/guiers-natif?campagne=1';
const readerUrl = '/guiers-natif/experiences?run=';
const mapName = 'Carte des cellules aquatiques du lac de Guiers';
const archiveMapName = 'Carte du lac de Guiers et pirogues archivées';
const resultName = 'Résultats de la campagne';
const mode = 'Affichage des pirogues';
const viewports = [[1366, 768], [1920, 1080], [2560, 1440]] as const;
test.use({ actionTimeout: 12_000 });

async function configure(page: Page, count: number, {
  active = count, ports = ['X1'], strategy = 'fixed', cycles = 1,
} = {}) {
  const field = (label: string) => page.getByLabel(label, { exact: true });
  await page.goto(campaign);
  await field('Nombre de pirogues').fill(String(count));
  await field('Pirogues actives').fill(String(active));
  await field('Cycles par pirogue active').fill(String(cycles));
  await page.getByLabel(/Départs répartis entre les ports/).selectOption(ports);
  await field('Vitesse de navigation (km/h)').fill('10');
  await field('Rester sur le site jusqu’au retrait').check();
  await page.getByLabel(/Choix des destinations/).selectOption(strategy);
  await page.getByRole('button', { name: 'Générer la flotte', exact: true }).click();
}

async function run(page: Page) {
  const previewResponse = page.waitForResponse(response => response.url().endsWith('/guiers-campaign/preview'));
  await page.getByRole('button', { name: 'Valider et afficher l’aperçu', exact: true }).click();
  const preview = await previewResponse;
  expect(preview.ok(), preview.ok() ? undefined : await preview.text()).toBe(true);
  const plan = await preview.json() as CampaignPreview;
  await expect(page.getByLabel(/Limiter le calendrier et la carte à P/)).not.toBeChecked();
  const runResponse = page.waitForResponse(response => response.url().endsWith('/guiers-campaign/run'), { timeout: 120_000 });
  await page.getByRole('button', { name: 'Lancer la campagne', exact: true }).click();
  const response = await runResponse;
  expect(response.ok(), response.ok() ? undefined : await response.text()).toBe(true);
  const result = await response.json() as Extract<CampaignRun, { mode: 'fishing' }>;
  expect(result.nativeSha256).toBe(plan.native.sha256);
  expect(result.result.source).toBe('irritator-native');
  const panel = page.getByRole('region', { name: resultName });
  const map = panel.getByRole('group', { name: mapName });
  await expect(map).toBeVisible();
  return { plan, result: result.result, panel, map, markers: map.locator('[data-fishing-boat]') };
}

async function seek(panel: Locator, day: number) {
  await panel.getByRole('slider', { name: /Jour de lecture de la campagne/ }).evaluate((input, day) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, day);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, day);
}

const points = (markers: Locator, attr: string) => markers.evaluateAll((items, attr) =>
  [...new Set(items.map(item => item.getAttribute(attr)))], attr);
async function counter(panel: Locator, label: string, value: number) {
  await expect(panel.locator('dt').filter({ hasText: new RegExp('^' + label + '$') }).locator('xpath=following-sibling::dd[1]'))
    .toHaveText(String(value));
}

for (const [width, height] of viewports) {
  test(`Mbane A · 10 pirogues au même point · ${width} × ${height}`, async ({ page }, info) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await configure(page, 10);
    const { panel, plan, map, markers, result } = await run(page);
    expect(new Set(result.boats.map(boat => boat.id)).size).toBe(10);
    expect(new Set(result.nets.map(net => net.events[0]?.nativeId)).size).toBe(10);
    expect(new Set(result.boats.flatMap(boat => boat.trips.flatMap(trip => trip.events.map(event => event.nativeId)))).size)
      .toBeGreaterThan(10);
    expect(result.boats.every(boat => boat.trips.length === 3)).toBe(true);
    for (const boat of plan.document.configuration.boats) {
      expect(boat.startSite).toBe('X1');
      expect(boat.speedKmh).toBe(10);
      expect(boat.equipment).toHaveLength(1);
      expect(boat.cycles[0]?.departure).toEqual({ startHour: 6 });
    }
    await expect(panel.getByLabel(mode)).toHaveValue('separated');
    await expect(markers).toHaveCount(10);
    expect((await points(markers, 'data-physical-position')).length).toBe(1);
    expect((await points(markers, 'transform')).length).toBe(10);
    await counter(panel, 'Pirogues au total', 10);
    await counter(panel, 'Pirogues au port', 10);
    await counter(panel, 'Pirogues actives à la date', 0);
    await expect(map.locator('.geo-native-village').first()).toBeVisible();
    await panel.getByRole('button', { name: 'Plein écran · Carte des résultats de la campagne', exact: true }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const circleBoxes = await markers.locator('circle').evaluateAll(nodes => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y, width, height];
    }));
    expect(circleBoxes.every(([x, y, w, h]) => x! >= 0 && y! >= 0 && x! + w! <= width && y! + h! <= height)).toBe(true);
    await page.screenshot({ path: info.outputPath(`S10-dix-pirogues-${width}x${height}.png`) });
    await panel.getByRole('button', { name: 'Quitter le plein écran · Carte des résultats de la campagne', exact: true }).click();
    for (let i = 1; i <= 10; i++) {
      const id = 'P' + String(i).padStart(3, '0');
      const marker = map.getByRole('button', { name: 'Pirogue de pêche ' + id });
      if (i % 2) await marker.press('Enter');
      else await marker.locator('circle').click();
      await expect(panel.getByLabel('Pirogue à examiner')).toHaveValue(id);
    }
    await page.getByLabel(/Limiter le calendrier et la carte à P001/).check();
    await expect(markers).toHaveCount(1);
    await page.getByLabel(/Limiter le calendrier et la carte à P001/).uncheck();
    await expect(markers).toHaveCount(10);
    await panel.getByLabel(mode).selectOption('individual');
    expect((await points(markers, 'transform')).length).toBe(1);
    await panel.getByLabel(mode).selectOption('separated');
    const fishing = result.nets[0]!;
    const [deploy, haul, removal] = fishing.events;
    const [out, , back] = result.boats[0]!.trips;
    const first = out!.segments[0]!;
    const last = back!.segments.at(-1)!;
    const stages = [out!.startDay, (first.fromDay + first.toDay) / 2, deploy!.day, (deploy!.day + haul!.day) / 2,
      haul!.day, removal!.day, (last.fromDay + last.toDay) / 2, back!.finishDay, result.endDay];
    for (const day of stages) {
      if (day === haul!.day) {
        await seek(panel, day - 1e-6);
        await panel.getByRole('button', { name: 'Date suivante', exact: true }).click();
      } else await seek(panel, day);
      await expect(markers).toHaveCount(10);
      expect((await points(markers, 'transform')).length).toBe(10);
      const immersed = result.nets.filter(net => netAt(net, day, 0).active).length;
      const removed = result.nets.filter(net => netAt(net, day, 0).phase === 'removed').length;
      const underway = result.boats.filter(boat => boat.trips.some(trip => trip.segments.some(segment =>
        segment.fromDay <= day && day < segment.toDay))).length;
      await counter(panel, 'Filets immergés', immersed);
      await counter(panel, 'Filets retirés', removed);
      await counter(panel, 'Pirogues en navigation', underway);
      if (width === 1920 && day === stages[1]) await map.screenshot({ path: info.outputPath('S10-navigation-apres.png') });
      if (day === haul!.day) {
        const pile = map.getByRole('button', { name: '10 filets superposés' });
        await pile.press('Space');
        const gear = panel.getByLabel('Examiner un filet du groupe');
        await expect(gear.locator('option')).toHaveCount(11);
        await gear.selectOption('F010');
        await expect(panel.getByLabel('Filet à examiner')).toHaveValue('F010');
        await expect(gear.locator('option[value=F010]')).toHaveText(/En cours de relève/);
        if (width === 1920) await map.screenshot({ path: info.outputPath('S10-dix-filets-apres.png') });
      }
    }
  });
}

test('Mbane B à E · destinations, départs, ports et flotte partiellement active', async ({ page }, info) => {
  test.setTimeout(180_000);
  await configure(page, 10, { strategy: 'balanced' });
  const divided = await run(page);
  expect(divided.plan.quotas).toEqual({ G1: 5, G2: 5 });
  await divided.panel.getByLabel(mode).selectOption('grouped');
  const afterArrival = Math.max(...divided.result.events.filter(event => event.kind === 'deploy').map(event => event.day)) + .001;
  await seek(divided.panel, afterArrival);
  await expect(divided.map.locator('[data-boat-count="5"]')).toHaveCount(2);
  await counter(divided.panel, 'Pirogues sur les sites de pêche', 10);
  await divided.map.getByRole('button', { name: '5 pirogues regroupées' }).first().press('Enter');
  await expect(divided.panel.getByLabel('Examiner une pirogue du groupe').locator('option')).toHaveCount(6);
  await divided.map.screenshot({ path: info.outputPath('S12-deux-groupes-de-cinq.png') });

  await configure(page, 10);
  await page.getByLabel('Configuration individuelle', { exact: true }).check();
  for (const id of ['P006', 'P007', 'P008', 'P009', 'P010']) {
    await page.getByRole('button', { name: id, exact: true }).click();
    const editor = page.getByRole('group', { name: 'Programme individuel' });
    await editor.getByLabel('Date et heure du départ (UTC)').fill('2026-01-01T18:00');
    await editor.getByLabel('Vitesse de la pirogue (km/h)').fill('8');
    await editor.getByLabel('Immersion du cycle (h)').fill('18');
  }
  const staggered = await run(page);
  expect(new Set(staggered.result.boats.map(boat => boat.trips[0]?.startDay)).size).toBe(2);
  expect(staggered.result.boats.slice(5).every(boat => boat.trips[0]?.speedKmh === 8)).toBe(true);
  await seek(staggered.panel, .26);
  await counter(staggered.panel, 'Pirogues en navigation', 5);
  await counter(staggered.panel, 'Pirogues au port', 5);

  await configure(page, 10, { ports: ['X1', 'X3'] });
  const distributed = await run(page);
  expect(new Set(distributed.result.boats.map(boat => boat.initialSite))).toEqual(new Set(['X1', 'X3']));
  expect((await points(distributed.markers, 'data-physical-position')).length).toBe(2);

  await configure(page, 10, { active: 5, cycles: 2 });
  const partial = await run(page);
  expect(partial.result.boats.filter(boat => boat.trips.length === 0)).toHaveLength(5);
  expect(partial.result.nets).toHaveLength(10);
  await expect(partial.panel.getByLabel('Filet à examiner').locator('option')).toHaveCount(11);
  await seek(partial.panel, .55);
  await counter(partial.panel, 'Pirogues actives à la date', 5);
  await counter(partial.panel, 'Pirogues au port', 5);
  await expect(partial.markers).toHaveCount(10);
  await partial.map.screenshot({ path: info.outputPath('S11-cinq-actives-et-cinq-au-repos.png') });
  await page.getByRole('slider', { name: 'Instant de pêche', exact: true }).press('End');
  await counter(page.getByRole('region', { name: 'Restitution cartographique' }), 'Filets retirés', 5);
});

test('Mbane F · campagnes de 100 et 306 et archive existante de 1000', async ({ page }, info) => {
  test.setTimeout(180_000);
  for (const count of [100, 306]) {
    await configure(page, count);
    const { panel, map, result } = await run(page);
    expect(result.boats).toHaveLength(count);
    await expect(panel.getByLabel(mode)).toHaveValue('grouped');
    const group = map.getByRole('button', { name: count + ' pirogues regroupées' });
    await expect(group).toBeVisible();
    await group.press('Enter');
    const member = panel.getByLabel('Examiner une pirogue du groupe');
    await expect(member.locator('option')).toHaveCount(count + 1);
    await member.selectOption('P' + count);
    await map.screenshot({ path: info.outputPath(`S13-flotte-${count}-regroupee.png`) });
  }
  const id = process.env.GUIERS_ARCHIVE_1000 ?? '7e62dbab-e436-4805-a1f3-fbd66e15d6ff';
  await page.goto(readerUrl + id);
  const reader = page.getByRole('region', { name: 'Lecteur de résultats archivés' });
  const map = reader.getByRole('group', { name: archiveMapName });
  await counter(reader, 'Pirogues au total', 1000);
  const cluster = map.getByRole('button', { name: '1000 pirogues regroupées' });
  await expect(cluster).toBeVisible();
  await cluster.press('Enter');
  const member = reader.getByLabel('Examiner une pirogue du groupe');
  await expect(member.locator('option')).toHaveCount(1001);
  const id999 = await member.locator('option').nth(999).getAttribute('value');
  await member.selectOption(id999!);
  await expect(reader.getByLabel('Fiche de la pirogue')).toContainText(id999!);
  await map.screenshot({ path: info.outputPath('S27-mille-pirogues-regroupees.png') });
});

test('Mbane · carte interactive et lecture de deux observations', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.goto('/guiers-natif?interactive=1');
  await page.getByLabel('Pirogues de démonstration').fill('10');
  await page.getByRole('button', { name: 'Initialiser', exact: true }).click();
  const map = page.getByRole('group', { name: mapName });
  try {
    await expect(map.locator('[data-fishing-boat]')).toHaveCount(10);
    await page.getByLabel('Date cible (j)').fill('0.26');
    await page.getByRole('button', { name: 'Avancer jusqu’à la date', exact: true }).click();
    await expect(map.locator('[data-boat-location=navigation]')).toHaveCount(10);
    await map.screenshot({ path: info.outputPath('S20-navigation-interactive.png') });
  } finally {
    const finish = page.getByRole('button', { name: 'Terminer', exact: true });
    if (await finish.isEnabled()) await finish.click();
  }
});
