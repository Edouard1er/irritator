import { expect, test } from '@playwright/test';
import type { InteractiveView } from '../../../../packages/contracts/guiers-interactive';

const api = '/api/v2/guiers-experiments/interactive';
const desktop = [[1366, 768], [1920, 1080], [2560, 1440]] as const;

for (const [width, height] of desktop) {
  test(`11G.2 · instantané et reprise · ${width} × ${height}`, async ({ page }, info) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await page.goto('/guiers-natif?interactive=1');
    const snapshots = page.getByRole('region', { name: 'Instantanés natifs' });
    const controls = page.getByRole('region', { name: 'Commandes du moteur' });
    const ids: string[] = [];
    try {
      const initialized = page.waitForResponse(response => response.request().method() === 'POST' &&
        new URL(response.url()).pathname === api);
      await page.getByRole('button', { name: 'Initialiser', exact: true }).click();
      const response = await initialized;
      expect(response.status(), await response.text()).toBe(201);
      ids.push((await response.json() as InteractiveView).archive.id);
      await page.getByRole('button', { name: 'Avancer jusqu’à la date' }).click();
      await expect(controls.getByText('J 0,75', { exact: true }).first()).toBeVisible();
      const save = snapshots.getByRole('button', { name: 'Sauvegarder un instantané' });
      await save.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Instantané sauvegardé à J 0,75.')).toBeVisible();
      await snapshots.getByText('Identité et intégrité de l’instantané').click();
      await expect(snapshots.getByText('Empreinte identique', { exact: true })).toBeVisible();
      await snapshots.getByRole('button', { name: 'Fermer le processus sauvegardé' }).click();
      await expect(controls.getByRole('status')).toHaveText('Processus perdu');
      const restored = page.waitForResponse(result => result.request().method() === 'POST' &&
        /\/snapshots\/[^/]+\/restore$/.test(new URL(result.url()).pathname));
      await snapshots.getByRole('button', { name: 'Reprendre la session interrompue' }).click();
      const restoration = await restored;
      expect(restoration.status(), await restoration.text()).toBe(201);
      const view = await restoration.json() as InteractiveView;
      ids.push(view.archive.id);
      expect(view.archive.lineage?.kind).toBe('native-snapshot');
      expect(view.last?.simulatedDay).toBe(.75);
      await expect(controls.getByText(/Reprise native à J 0,75/)).toBeVisible();
      await page.getByLabel('Date cible (j)').fill('2');
      await page.getByRole('button', { name: 'Reprendre', exact: true }).click();
      await expect(controls.getByText('J 2', { exact: true }).first()).toBeVisible();
      await page.getByText('Modifier le calendrier d’un cycle futur').click();
      const cycle = page.getByRole('combobox', { name: 'Cycle', exact: true });
      const first = await cycle.evaluate((select: HTMLSelectElement) => select.options.item(1)?.value);
      expect(first).toBeTruthy();
      await cycle.selectOption(first!);
      const newStart = Number(first!.split('/')[1]) + 1 / 24;
      await page.getByRole('spinbutton', { name: 'Nouveau départ (j)', exact: true }).fill(String(newStart));
      await page.getByRole('button', { name: 'Examiner les conflits' }).click();
      await expect(page.getByText('Décision compatible à cette date.')).toBeVisible();
      await page.getByLabel('Proposition et justification').fill('Décaler un cycle de la campagne reprise.');
      await page.getByRole('button', { name: 'Appliquer la décision' }).click();
      await expect(page.getByText('Intervention appliquée et archivée.')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`instantane-${width}x${height}.png`), fullPage: true });
    } finally {
      const headers = { 'x-guiers-workshop': 'interactive-v1' };
      for (const id of ids.reverse()) {
        const current = await page.request.get(`${api}/${id}`, { headers });
        if (!current.ok()) continue;
        const view = await current.json() as InteractiveView;
        if (view.live && view.last) await page.request.post(`${api}/${id}/commands`, {
          headers, data: { type: 'cancel', expectedSequence: view.last.sequence },
        });
      }
    }
  });
}
