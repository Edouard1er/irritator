import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { expect, test } from '@playwright/test';

const endpoint = '/api/v2/graph6d/run';
const topology = JSON.parse(readFileSync(new URL('../../lib/graph-lab/topology-6d.json', import.meta.url), 'utf8')) as {
  nodes: { id: string; initialBiomassKg: number; areaKm2: number; capacityDensityKgKm2: number }[];
  edges: { id: string; conductanceKm2PerDay: number }[];
};
const smokeCases = [
  { id: 'pure', horizon: '1000', filename: 'WeightedPure.pirt', initialDerivative: '-21,000 kg/j', endMass: '140,00 kg',
    densityDay: '1.8', densityIndex: 18, densityCell: 'C0', density: 108.146086080, densityText: '108,15 kg/km²',
    beforeTurn: '20', afterTurn: '27' },
  { id: 'logistic', horizon: '300', filename: 'Weighted.pirt', initialDerivative: '-26,600 kg/j', endMass: '1 400,00 kg',
    densityDay: '15.4', densityIndex: 154, densityCell: 'C1', density: 27.805653265, densityText: '27,81 kg/km²',
    beforeTurn: '15', afterTurn: '19' },
] as const;

for (const scenario of smokeCases) {
  test(`simule ${scenario.id} avec Irritator et anime ses observations`, async ({ page }) => {
    let odeRequests = 0;
    page.on('request', request => {
      if (request.url().endsWith('/graphe/experience6d.json')) odeRequests++;
    });
    await page.goto('/graphe');
    if (scenario.id === 'logistic') await page.getByRole('button', { name: /6D-2/ }).click();
    const time = page.getByRole('slider', { name: 'Temps simulé' });
    await expect(time).toHaveCount(0);
    const runResponse = page.waitForResponse(response => new URL(response.url()).pathname === endpoint);
    const started = performance.now();
    await page.getByRole('button', { name: 'Simuler', exact: true }).click();
    const response = await runResponse;
    expect(response.status()).toBe(200);
    const configuration = {
      schemaVersion: 2, scenario: scenario.id,
      simulation: { endDay: Number(scenario.horizon), quantumKg: 0.001, sampleStepDay: 0.1 },
      populations: topology.nodes.map(({ id, initialBiomassKg, areaKm2, capacityDensityKgKm2 }) =>
        ({ id, initialBiomassKg, areaKm2, growthPerDay: scenario.id === 'pure' ? 0 : 0.1, capacityDensityKgKm2 })),
      edges: topology.edges.map(({ id, conductanceKm2PerDay }) => ({ id, conductanceKm2PerDay })),
    };
    expect(response.request().postDataJSON()).toEqual(configuration);
    await expect(time).toHaveAttribute('max', scenario.horizon);
    const readyMs = performance.now() - started;
    const body = await response.body();
    const { observations, observationSources, ...metadata } = JSON.parse(body.toString('utf8'));
    expect(metadata.configuration).toEqual(configuration);
    expect(metadata.nativeVariant).toBe('graph-6d-gain-observation');
    expect(metadata.nativeModelCount).toBe(232);
    expect(Object.keys(observations)).toHaveLength(82);
    expect(observationSources).toMatchObject({
      'root/C0/growth': 'root/C0/obs_growth',
      'root/C0/derivative': 'root/C0/obs_derivative',
      'root/E1_3/flux': 'root/E1_3/obs_flux',
      'root/E1_3/reverse': 'root/E1_3/reverse',
    });
    expect(observations[`root/${scenario.densityCell}/density`][scenario.densityIndex]).toBeCloseTo(scenario.density, 8);
    await expect(page.locator('footer').filter({ hasText: scenario.filename })).toContainText('Flux et diffusion cellulaire observés.');
    const inspector = page.getByRole('complementary', { name: 'Cellule C0' });
    await expect(inspector).toContainText(scenario.initialDerivative);
    const flow = page.locator('[data-exchange="E0_2"] [data-direction]');
    await expect(flow).toHaveAttribute('data-direction', 'forward');
    await expect(inspector).toContainText('-11,200 kg/j');
    expect(odeRequests).toBe(0);

    await page.getByLabel('Vitesse de lecture').selectOption('50');
    const particle = flow.locator('circle').first();
    const before = await particle.getAttribute('cx');
    await page.getByRole('button', { name: 'Lecture' }).click();
    await expect.poll(async () => Number(await time.inputValue())).toBeGreaterThan(0);
    await expect(particle).not.toHaveAttribute('cx', before!);
    await page.getByRole('button', { name: 'Pause' }).click();
    await time.fill(scenario.densityDay);
    if (scenario.densityCell !== 'C0') await page.getByRole('button', { name: `Sélectionner ${scenario.densityCell}` }).click();
    await expect(page.getByRole('complementary', { name: `Cellule ${scenario.densityCell}` })).toContainText(scenario.densityText);
    const reversingFlow = page.locator('[data-exchange="E1_3"] [data-direction]');
    await time.fill(scenario.beforeTurn);
    await expect(reversingFlow).toHaveAttribute('data-direction', 'reverse');
    await time.fill(scenario.afterTurn);
    await expect(reversingFlow).toHaveAttribute('data-direction', 'forward');
    await time.fill(scenario.horizon);
    const totals = page.getByRole('definition').filter({ hasText: scenario.endMass });
    await expect(totals).toHaveCount(1);
    await expect(page.locator('[data-direction]')).toHaveCount(0);

    const proof = process.env.IRRITATOR_GRAPH6D_PROOF;
    if (proof) {
      const transfer = await page.evaluate(url => {
        const resource = performance.getEntriesByName(url, 'resource').at(-1) as PerformanceResourceTiming;
        return { downloadMs: resource.responseEnd - resource.responseStart, waitForFirstByteMs: resource.responseStart - resource.requestStart,
          encodedBodySize: resource.encodedBodySize };
      }, response.url());
      await writeFile(join(proof, `${scenario.id}-web.json`), body);
      await writeFile(join(proof, `${scenario.id}-browser.json`), JSON.stringify({
        ...metadata, seriesCount: Object.keys(observations).length,
        statusCode: response.status(), bytes: body.length, clickToReadyMs: readyMs,
        ...transfer, serverTiming: await response.headerValue('server-timing'),
      }, null, 2));
      await time.fill(scenario.id === 'pure' ? '1' : '45');
      await page.getByRole('button', { name: 'Sélectionner C3' }).click();
      await page.getByText('Courbes globales', { exact: true }).click();
      await page.screenshot({ path: join(proof, `desktop-${scenario.id}-qss3.png`), fullPage: true });
      if (scenario.id === 'logistic') {
        await page.setViewportSize({ width: 390, height: 844 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
        await page.screenshot({ path: join(proof, 'mobile-logistic-qss3.png'), fullPage: true });
      }
      await page.getByRole('button', { name: 'Sélectionner C0' }).click();
    }

    await page.getByRole('button', { name: 'Comparer à la référence ODE' }).click();
    await expect(page.locator('footer').filter({ hasText: 'DOP853' })).toBeVisible();
    await page.getByRole('button', { name: 'Irritator natif', exact: true }).click();
    await expect(page.locator('footer').filter({ hasText: scenario.filename })).toBeVisible();
  });
}

test('affiche un échec natif sans lancer la comparaison et permet de relancer', async ({ page }) => {
  await page.route('**/graphe/experience6d.json', () => { throw new Error('Unexpected ODE request'); });
  await page.route('**' + endpoint, route => route.fulfill({ status: 504, json: { error: { code: 'ENGINE_TIMEOUT' } } }));
  await page.goto('/graphe');
  const simulate = page.getByRole('button', { name: 'Simuler', exact: true });
  await simulate.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('a dépassé le délai');
  await expect(page.getByRole('slider', { name: 'Temps simulé' })).toHaveCount(0);
  await expect(simulate).toBeEnabled();
  await page.unroute('**' + endpoint);
  await simulate.click();
  await expect(page.getByRole('slider', { name: 'Temps simulé' })).toHaveAttribute('max', '1000');
});

test('simule une surface et une conductance personnalisées séparément et signale une surface invalide', async ({ page }) => {
  await page.goto('/graphe');
  const simulate = page.getByRole('button', { name: 'Simuler', exact: true });
  const graph = page.getByRole('group', { name: '8 cellules et 13 arêtes' });
  const area = page.getByRole('spinbutton', { name: 'C0 A (km²)' });
  const alert = page.getByRole('main').getByRole('alert');
  const run = async () => {
    const pending = page.waitForResponse(item => new URL(item.url()).pathname === endpoint);
    await simulate.click();
    const response = await pending;
    expect(response.status()).toBe(200);
    return response.json();
  };
  await area.fill('2');
  const surface = await run();
  expect(surface.frameCount).toBe(10001);
  expect(surface.densityGains.C0).toBe(0.5);
  expect(surface.observations['root/C0/density'][0]).toBe(70);
  await expect(page.getByRole('complementary', { name: 'Cellule C0' })).toContainText('70,00 kg/km²');

  await page.getByRole('button', { name: 'Configuration', exact: true }).click();
  await page.getByRole('button', { name: 'Restaurer les paramètres du scénario' }).click();
  await graph.getByRole('button', { name: 'Sélectionner E0_2' }).click();
  await page.getByRole('spinbutton', { name: 'E0_2 G (km²/j)' }).fill('0.04');
  const conductance = await run();
  expect(conductance.frameCount).toBe(10001);
  expect(conductance.densityGains.C0).toBe(1);
  expect(conductance.observations['root/E0_2/flux'][0]).toBeCloseTo(5.6, 12);
  await expect(page.getByRole('complementary', { name: 'Arête E0_2' })).toContainText('5,600 kg/j');

  await page.getByRole('button', { name: 'Configuration', exact: true }).click();
  await graph.getByRole('button', { name: 'Sélectionner C0' }).click();
  await area.fill('0');
  await expect(alert).toContainText('C0 · A');
  await expect(simulate).toBeDisabled();
  const invalid = await page.evaluate(async ({ endpoint, configuration }) => {
    configuration.populations[0].areaKm2 = 0;
    const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(configuration) });
    return { status: response.status, body: await response.json() };
  }, { endpoint, configuration: conductance.configuration });
  expect(invalid.status).toBe(400);
  expect(invalid.body.error.code).toBe('INVALID_MODEL');
  expect(invalid.body.error.message).toContain('C0 · A');
});

test('configure le graphe, conserve les brouillons et protège les résultats précédents', async ({ page }) => {
  await page.goto('/graphe');
  const graph = page.getByRole('group', { name: '8 cellules et 13 arêtes' });
  const configuration = page.getByRole('button', { name: 'Configuration', exact: true });
  const simulate = page.getByRole('button', { name: 'Simuler', exact: true });
  const reference = page.getByRole('button', { name: 'Comparer à la référence ODE' });
  const alert = page.getByRole('main').getByRole('alert');
  const pure = page.getByRole('button', { name: /6D-1/ });
  const logistic = page.getByRole('button', { name: /6D-2/ });
  const inspector = page.getByRole('complementary', { name: 'Paramètres de C0' });
  const area = inspector.getByRole('spinbutton', { name: 'C0 A (km²)' });
  await expect(inspector.getByRole('spinbutton', { name: 'C0 r (j⁻¹)' })).toBeDisabled();
  await area.fill('0');
  await expect(alert).toContainText('C0 · A');
  await expect(simulate).toBeDisabled();
  await area.fill('2');
  await expect(inspector).toContainText('70 kg/km²');
  await expect(inspector).toContainText('200 kg');
  await expect(inspector).toContainText('0,5 km⁻²');
  await expect(reference).toBeDisabled();

  await logistic.click();
  await expect(area).toHaveValue('1');
  await inspector.getByRole('spinbutton', { name: 'C0 r (j⁻¹)' }).fill('0.2');
  await pure.click();
  await expect(area).toHaveValue('2');
  await logistic.click();
  await expect(inspector.getByRole('spinbutton', { name: 'C0 r (j⁻¹)' })).toHaveValue('0.2');
  await pure.click();

  await page.getByText('Édition tabulaire', { exact: true }).click();
  const exchanges = page.getByRole('table', { name: 'Échanges' });
  await exchanges.getByRole('spinbutton', { name: 'E0_2 G (km²/j)' }).fill('0.04');
  await page.getByText('Édition tabulaire', { exact: true }).click();
  await graph.getByRole('button', { name: 'Sélectionner E0_2' }).press('Enter');
  await expect(page.getByRole('complementary', { name: 'Paramètres de E0_2' })).toContainText('2,8 kg/j');
  await page.getByRole('spinbutton', { name: 'Horizon (j)' }).fill('40');
  await page.getByRole('spinbutton', { name: 'Quantum global (kg)' }).fill('0.002');
  await page.getByLabel('Pas de restitution (j)').selectOption('0.5');
  await graph.getByRole('button', { name: 'Sélectionner C0' }).click();
  const proof = process.env.IRRITATOR_GRAPH6D_PROOF;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  if (proof) await page.screenshot({ path: join(proof, 'configuration.png'), fullPage: true });

  const response = page.waitForResponse(item => new URL(item.url()).pathname === endpoint);
  await simulate.click();
  const native = await response;
  expect(native.status()).toBe(200);
  const run = await native.json();
  expect(run.densityGains.C0).toBe(0.5);
  expect(run.observations['root/C0/density'][0]).toBe(70);
  expect(run.frameCount).toBe(81);
  const time = page.getByRole('slider', { name: 'Temps simulé' });
  await expect(time).toHaveAttribute('max', '40');
  await expect(time).toHaveAttribute('step', '0.5');
  await expect(page.getByRole('complementary', { name: 'Cellule C0' })).toContainText('70,00 kg/km²');
  await graph.getByRole('button', { name: 'Sélectionner E0_2' }).press('Space');
  await expect(page.getByRole('complementary', { name: 'Arête E0_2' })).toContainText('0,04 km²/j');
  await expect(page.getByRole('complementary', { name: 'Arête E0_2' })).toContainText('2,800 kg/j');
  await time.fill('8.5');
  await page.getByText('Courbes globales', { exact: true }).click();
  if (proof) await page.screenshot({ path: join(proof, 'resultats.png'), fullPage: true });

  await configuration.click();
  await graph.getByRole('button', { name: 'Sélectionner C0' }).click();
  await area.fill('3');
  await expect(page.getByText(/configuration antérieure/)).toBeVisible();
  await page.route('**' + endpoint, route => route.fulfill({ status: 504, json: { error: { code: 'ENGINE_TIMEOUT' } } }));
  await simulate.click();
  await expect(alert).toContainText('a dépassé le délai');
  await expect(time).toHaveAttribute('max', '40');
  await expect(page.getByRole('complementary', { name: 'Cellule C0' })).toContainText('2,00 km²');
  await expect(page.getByText(/configuration antérieure/)).toBeVisible();
  await configuration.click();
  await page.getByRole('button', { name: 'Restaurer les paramètres du scénario' }).click();
  await expect(area).toHaveValue('1');
  await expect(page.getByRole('spinbutton', { name: 'Horizon (j)' })).toHaveValue('1000');
  await expect(reference).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText('Édition tabulaire', { exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
