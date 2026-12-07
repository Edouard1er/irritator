import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import type { CoupledResult } from '../../../../packages/contracts/guiers-coupled';

test('8C.2 montre les transferts instantanés et exporte la trace native', async ({ page }, info) => {
  const shots = process.env.IRRITATOR_GUIERS_RECOVERY_CAPTURES ?? info.outputPath('captures');
  await mkdir(shots, { recursive: true });
  const endpoint = '/api/v2/guiers-coupled/run';
  let runs = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith(endpoint)) runs++;
  });
  await page.goto('/guiers-natif', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Diffusion et pêche couplées').check();
  const run = page.getByRole('button', { name: 'Simuler le couplage', exact: true });
  await expect(run).toBeEnabled();
  const reply = page.waitForResponse(response => response.url().endsWith(endpoint) && response.request().method() === 'POST');
  await run.click();
  const result: CoupledResult = await (await reply).json();
  expect(result.provenance.recovery).toBe('native-hsm-dated-qss3-transfer');
  const [haul, removal] = result.recovery!.transfers;
  expect(haul?.kind).toBe('haul');
  expect(removal?.kind).toBe('remove');
  const reader = page.getByRole('region', { name: 'Lecture de la simulation couplée' });
  const net = page.getByRole('region', { name: 'Fiche de filet' });
  const boat = page.getByRole('region', { name: 'Fiche de pirogue de pêche' });
  const timeline = reader.getByRole('slider');
  await expect(boat.getByText('Poissons récupérés à bord', { exact: false }).locator('data')).toHaveAttribute('value', '0');
  await net.getByText('Inventaire et récupérations du filet', { exact: true }).click();
  await net.getByRole('button', { name: /^Relève/ }).click();
  await expect(timeline).toHaveAttribute('value', String(haul!.day));
  await expect(net.locator('[data-current-net-phase]')).toContainText('Maintenu après relève');
  await expect(reader.getByText('récupérés', { exact: false })).toBeVisible();
  await expect(boat.getByText('Poissons récupérés à bord', { exact: false }).locator('data'))
    .toHaveAttribute('value', String(haul!.beneficiaryAfterKg));
  await expect(net.getByText('Poissons dans le filet', { exact: true })
    .locator('xpath=following-sibling::dd[1]').locator('data')).toHaveAttribute('value', '0');
  await page.screenshot({ path: resolve(shots, '01-releve.png'), fullPage: true });
  await net.getByRole('button', { name: /^Retrait/ }).click();
  await expect(timeline).toHaveAttribute('value', String(removal!.day));
  await expect(net.locator('[data-current-net-phase]')).toContainText('Retiré');
  await page.getByText('Courbes des stocks et export scientifique', { exact: true }).click();
  await expect(page.getByRole('img', { name: 'Biomasse récupérée en fonction du temps' })).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter les stocks et transferts (JSON)' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('guiers-transferts-captures.json');
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  const exported: CoupledResult = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  expect(exported.recovery).toEqual(result.recovery);
  await page.screenshot({ path: resolve(shots, '02-retrait-et-courbes.png'), fullPage: true });
  expect(runs).toBe(1);
});
