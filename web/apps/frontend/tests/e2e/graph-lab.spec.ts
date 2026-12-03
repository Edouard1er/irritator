import { expect, test } from '@playwright/test';

test('ouvre Graphe dans sa propre route et garde les niveaux dans leur état', async ({ page }) => {
  const fixtureRequests: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('/graphe/experience6d.json')) fixtureRequests.push(request.url());
  });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Niveaux de l’atelier' });
  const one = nav.getByRole('button', { name: 'Niveau 1 — Atelier actuel' });
  const two = nav.getByRole('button', { name: 'Niveau 2 — Lac de Guiers' });
  const graph = nav.getByRole('link', { name: 'Graphe', exact: true });
  const map = nav.getByRole('link', { name: 'Carte de diffusion', exact: true });
  await expect(nav.locator(':scope > *')).toHaveText([
    'Niveau 1 — Atelier actuel', 'Niveau 2 — Lac de Guiers', 'Graphe', 'Carte de diffusion',
  ]);
  await expect(one).toHaveAttribute('aria-current', 'page');
  await page.locator('#level-one').getByLabel('Nom du modèle').fill('niveau1-graphe');
  await two.click();
  const levelTwo = page.locator('#level-two');
  await expect(levelTwo).toBeVisible();
  await levelTwo.getByRole('group', { name: 'Lecture de l’atelier' }).getByRole('button', { name: 'Scientifique', exact: true }).click();
  const scientific = levelTwo.getByRole('button', { name: 'Éditeur scientifique', exact: true });
  await scientific.click();
  await expect(scientific).toHaveAttribute('aria-pressed', 'true');
  expect(fixtureRequests).toHaveLength(0);

  await graph.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/graphe$/);
  await expect(graph).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Expérience 6D · Diffusion pondérée' })).toBeVisible();
  await expect(page.locator('#level-two')).toBeHidden();
  expect(fixtureRequests).toHaveLength(0);
  await page.getByRole('button', { name: 'Comparer à la référence ODE' }).click();
  await expect(page.getByRole('heading', { name: 'Cellule C0' })).toBeVisible();
  expect(fixtureRequests.length).toBeGreaterThan(0);
  await page.goBack();
  await expect(two).toHaveAttribute('aria-current', 'page');
  await expect(scientific).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(graph).toHaveAttribute('aria-current', 'page');
  await map.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/guiers-natif$/);
  await expect(map).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(graph).toHaveAttribute('aria-current', 'page');
  await one.click();
  await expect(page.locator('#level-one').getByLabel('Nom du modèle')).toHaveValue('niveau1-graphe');
});

test('lit, sélectionne, retrouve les flux et change de scénario', async ({ page }) => {
  await page.goto('/graphe');
  const reference = page.getByRole('button', { name: 'Comparer à la référence ODE' });
  await reference.click();
  const time = page.getByRole('slider', { name: 'Temps simulé' });
  const network = page.getByRole('group', { name: '8 cellules et 13 arêtes' });
  const c0 = network.getByRole('button', { name: 'Sélectionner C0' });
  const c2 = network.getByRole('button', { name: 'Sélectionner C2' });
  const inspector = page.getByRole('complementary', { name: /Cellule C/ });
  const e02 = network.locator('[data-exchange="E0_2"]');
  await expect(network.getByRole('button')).toHaveCount(8);
  await expect(network.locator('[data-exchange]')).toHaveCount(13);
  await expect(e02.locator('[data-direction]')).toHaveAttribute('data-direction', 'forward');
  await expect(inspector).toContainText('-11,200 kg/j');
  await c2.focus();
  await page.keyboard.press('Space');
  await expect(c2).toHaveAttribute('aria-pressed', 'true');
  await expect(inspector).toContainText('+11,200 kg/j');
  await expect(time).toHaveValue('0');

  await time.fill('1000');
  await expect(network.locator('[data-direction]')).toHaveCount(0);
  await expect(inspector).toContainText('15,00 kg');
  await page.getByText('Courbes globales', { exact: true }).click();
  await expect(page.getByRole('img', { name: 'Trajectoire de biomasse totale (kg)' })).toBeVisible();
  await page.getByRole('button', { name: '6D-2 · Croissance + diffusion' }).click();
  await expect(time).toHaveValue('0');
  await expect(time).toHaveAttribute('max', '300');
  await c0.click();
  await expect(inspector).toContainText('-26,600 kg/j');
  const reversing = network.locator('[data-exchange="E1_3"] [data-direction]');
  await time.fill('0.1');
  await expect(reversing).toHaveAttribute('data-direction', 'reverse');
  await time.fill('20');
  await expect(reversing).toHaveAttribute('data-direction', 'forward');

  await page.getByLabel('Vitesse de lecture').selectOption('50');
  await page.getByRole('button', { name: 'Lecture' }).click();
  await expect.poll(async () => Number(await time.inputValue())).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Lecture' })).toBeVisible();
  await time.fill('300');
  await expect(time).toHaveValue('300');
  await page.getByRole('button', { name: 'Revenir au début' }).click();
  await expect(time).toHaveValue('0');

  await page.getByRole('checkbox', { name: 'Flux animés' }).uncheck();
  await expect(network.locator('[data-direction]')).toHaveCount(0);
  await expect(network.locator('[data-exchange]')).toHaveCount(13);
  await page.reload();
  await expect(time).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Simuler', exact: true })).toBeEnabled();
  await reference.click();
  await expect(time).toHaveAttribute('max', '1000');
});

test('garde les flèches statiques et tient dans un écran mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/graphe');
  await page.getByRole('button', { name: 'Comparer à la référence ODE' }).click();
  const initial = page.locator('[data-exchange="E0_2"] [data-direction]');
  await expect(initial.locator('path')).toBeVisible();
  for (const particle of await initial.locator('circle').all()) await expect(particle).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Flux', exact: true })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Niveau 2 — Lac de Guiers' }).click();
  await expect(page.locator('#level-two')).toBeVisible();
});

test('signale une référence indisponible puis permet de réessayer', async ({ page }) => {
  await page.route('**/graphe/experience6d.json', route => route.fulfill({ status: 503 }));
  await page.goto('/graphe');
  await page.getByRole('button', { name: 'Comparer à la référence ODE' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Impossible de charger les références ODE');
  await expect(page.getByRole('slider', { name: 'Temps simulé' })).toHaveCount(0);
  await page.unroute('**/graphe/experience6d.json');
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('heading', { name: 'Cellule C0' })).toBeVisible();
});
