import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { expect, test } from '@playwright/test';

const endpoint = '/api/v1/graph6d/run';
const smokeCases = [
  { id: 'pure', horizon: '1000', filename: 'WeightedPure.pirt', initialDerivative: '-21,000 kg/j', endMass: '140,00 kg' },
  { id: 'logistic', horizon: '300', filename: 'Weighted.pirt', initialDerivative: '-26,600 kg/j', endMass: '1 400,00 kg' },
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
    expect(response.request().postDataJSON()).toEqual({ scenario: scenario.id });
    await expect(time).toHaveAttribute('max', scenario.horizon);
    const readyMs = performance.now() - started;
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
    await time.fill(scenario.horizon);
    const totals = page.getByRole('definition').filter({ hasText: scenario.endMass });
    await expect(totals).toHaveCount(1);
    await expect(page.locator('[data-direction]')).toHaveCount(0);

    const proof = process.env.IRRITATOR_GRAPH6D_PROOF;
    if (proof) {
      const body = await response.body();
      const { observations, ...metadata } = JSON.parse(body.toString('utf8'));
      await writeFile(join(proof, `${scenario.id}-web.json`), body);
      await writeFile(join(proof, `${scenario.id}-browser.json`), JSON.stringify({
        ...metadata, seriesCount: Object.keys(observations).length,
        statusCode: response.status(), bytes: body.length, clickToReadyMs: readyMs,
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
