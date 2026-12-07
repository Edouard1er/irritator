import { expect, test } from '@playwright/test';
import type { InteractiveView } from '../../../../packages/contracts/guiers-interactive';

const path = '/guiers-natif?interactive=1';
const api = '/api/v2/guiers-experiments/interactive';
const desktop = [[1366, 768], [1920, 1080], [2560, 1440]] as const;

for (const [width, height] of desktop) test(`11G simulation native · bureau ${width} × ${height}`, async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'Simulation interactive', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' })).toBeVisible();
  const init = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === api);
  await page.getByLabel('Horizon initial (j)').fill('2');
  await page.getByRole('button', { name: 'Initialiser', exact: true }).click();
  const initialized = await init;
  expect(initialized.status(), await initialized.text()).toBe(201);
  const { archive: { id } } = await initialized.json() as InteractiveView;
  let branchId: string | undefined;
  try {
    await page.getByRole('button', { name: 'Avancer jusqu’à la date' }).focus();
    await page.keyboard.press('Enter');
    const controls = page.getByRole('region', { name: 'Commandes du moteur' });
    await expect(controls.getByRole('status')).toHaveText('Calcul suspendu');
    const simulatedDay = controls.getByText('Date simulée acquittée', { exact: true }).locator('..').locator('dd');
    await expect(simulatedDay).toHaveText('J 0,75');
    await page.getByRole('button', { name: 'Suspendre le calcul' }).click();
    await expect(page.getByRole('button', { name: 'Examiner les conflits' })).toBeDisabled();
    const map = page.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
    await expect(map.getByRole('button', { name: /Village/ }).first()).toBeVisible();
    await page.getByLabel('Maille H').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.getByText('1 mailles', { exact: true })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Densité issue du stock' }).check();
    await expect(page.getByLabel('Légende de densité')).toBeVisible();
    await page.getByText('Observations scientifiques', { exact: true }).click();
    await expect(page.getByText('Signal quantifié au gain', { exact: true })).toBeVisible();
    await expect(page.getByText('Écart état − signal', { exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Flux natif (kg/j)', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Flux issu du stock (kg/j)', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Tout le lac' }).click();
    await page.getByLabel('Régime').selectOption('strict');
    await page.getByRole('button', { name: 'Examiner les conflits' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'cycle engagé' })).toBeVisible();
    await page.getByLabel('Régime').selectOption('pressure');
    await page.getByRole('button', { name: 'Examiner les conflits' }).click();
    await expect(page.getByText('Décision compatible à cette date.')).toBeVisible();
    await page.getByLabel('Proposition et justification').fill('Témoin projecteur · pression résiduelle pendant l’immersion.');
    await page.getByRole('button', { name: 'Appliquer la décision' }).click();
    await expect(page.getByText('Intervention appliquée et archivée.')).toBeVisible();
    await page.getByRole('button', { name: 'Plein écran · Carte interactive' }).click();
    await expect(page.getByRole('button', { name: 'Quitter le plein écran · Carte interactive' })).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath(`carte-interactive-${width}x${height}.png`) });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Plein écran · Carte interactive' })).toBeFocused();
    await page.getByRole('button', { name: 'Prolonger', exact: true }).click();
    await expect(controls.getByText('J 14', { exact: true })).toBeVisible();
    await page.getByLabel('Date cible (j)').fill('2');
    await page.getByRole('button', { name: 'Reprendre', exact: true }).click();
    await expect(simulatedDay).toHaveText('J 2');
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
    await expect(controls.getByRole('status')).toHaveText('Terminée et archivée');
    await page.reload();
    await expect(controls.getByRole('status')).toHaveText('Terminée et archivée');
    const branch = page.waitForResponse(response => new URL(response.url()).pathname === `${api}/${id}/replay`);
    await page.getByRole('button', { name: 'Créer une variante par rejeu' }).click();
    const replayed = await branch;
    expect(replayed.status(), await replayed.text()).toBe(201);
    branchId = (await replayed.json() as InteractiveView).archive.id;
    await expect(page.getByText('Passé commun vérifié par rejeu.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`atelier-interactif-${width}x${height}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Annuler la session' }).click();
    await expect(controls.getByRole('status')).toHaveText('Annulée');
  } finally {
    const headers = { 'x-guiers-workshop': 'interactive-v1' };
    for (const sessionId of [branchId, id]) {
      if (!sessionId) continue;
      const info = await page.request.get(`${api}/${sessionId}`, { headers });
      if (!info.ok()) continue;
      const view = await info.json() as InteractiveView;
      if (view.live && view.last) await page.request.post(`${api}/${sessionId}/commands`,
        { headers, data: { type: 'cancel', expectedSequence: view.last.sequence } });
    }
  }
});
