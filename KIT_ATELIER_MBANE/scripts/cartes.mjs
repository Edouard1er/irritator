import { createHash } from 'node:crypto';

export async function run(h) {
  const { page, history, library, interactive, evidence, routes, inspect, inventory, scenario, open, frame, field, buttons, region,
    summary, check, visible, expect, clock, postFromUI, write, download, get, kit } = h;
  const mapPanel = () => region('Restitution cartographique');
  const historicalMap = () => mapPanel().getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' });
  const ecology = () => region('Configuration écologique du lac');
  const ecologyOpen = async () => {
    await open(history);
    await buttons('Configuration écologique du lac').click();
    await visible(ecology());
  };
  if (!routes.size || routes.has('PAGES')) {
    for (const args of [
      ['01-accueil-niveau1', '/'],
      ['02-accueil-niveau2', '/', () => buttons('Niveau 2 — Lac de Guiers').click()],
      ['03-graphe', '/graphe'],
      ['04-carte-historique', history, () => visible(historicalMap().locator('.geo-native-village').first())],
      ['05-atelier-decisions', history + '?atelier=1'],
      ['06-resolution', history + '?resolution=H-500', () => visible(page.locator('canvas').first())],
      ['07-campagne', history + '?campagne=1', () => visible(field('Nombre de pirogues'))],
      ['08-ecologie', history, async () => { await buttons('Configuration écologique du lac').click(); await visible(ecology()); }],
      ['09-pression', history + '?pression=1', () => summary(/^Gestion des réserves/, ecology()).click()],
      ['10-interactif', interactive],
      ['11-bibliotheque', library],
    ]) {
      try { await inspect(...args); } catch (error) { evidence.errors.push({ url: page.url(), message: String(error.message).slice(0, 400) }); }
    }
  }
  await scenario('S01', 'carte', async row => {
    await open(history);
    const map = historicalMap();
    await expect(map.locator('.geo-native-village')).toHaveCount(12);
    row.results.push({ villages: await map.locator('.geo-native-village text').allTextContents(), populationPaths: await map.locator('[data-feature]').count() });
    await frame(row.id, '01-carte-et-legende', 'Carte de diffusion, couches et légende', map);
    const original = await map.getAttribute('viewBox');
    await map.press('+');
    await map.press('ArrowLeft');
    await expect(map).not.toHaveAttribute('viewBox', original);
    row.steps.push('Donner le focus à la carte, utiliser + et Flèche gauche. Recentrer avec « Recentrer le lac ».');
    await frame(row.id, '02-deplacement', 'Déplacement de la carte au clavier', map);
    await buttons('Recentrer le lac', mapPanel()).click();
    await check('Noms des villages', false, mapPanel());
    await expect(map.locator('.geo-native-village text')).toHaveCount(0);
    await check('Noms des villages', true, mapPanel());
    await check('Zones de Typha', false, mapPanel());
    await check('Zones de Typha', true, mapPanel());
    row.steps.push('Décochez puis cochez « Noms des villages » et « Zones de Typha ».');
    await map.getByRole('button', { name: /Village · Mbane/ }).click({ force: true });
    await frame(row.id, '03-mbane', 'Sélection du village indicatif de Mbane', map);
    await buttons('Plein écran · Carte').click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    row.steps.push('Cliquer « Plein écran · Carte », puis « Quitter le plein écran · Carte ».');
    await frame(row.id, '04-projection', 'Carte en plein écran Chrome');
    await page.evaluate(() => document.exitFullscreen());
    const cell = map.locator('[data-feature="C0000"]');
    await cell.click({ force: true });
    await frame(row.id, '05-population', 'Sélection de C0000', map);
    row.controls = await inventory();
  });
  await scenario('S02', 'resolutions', async row => {
    await open(history + '?resolution=H-1000');
    for (const metres of [1000, 500, 250, 100, 50]) {
      const name = 'H-' + metres;
      const start = clock();
      const selector = field('Résolution du modèle écologique');
      await visible(page.locator('canvas').first());
      await selector.selectOption(name);
      await expect(selector).toHaveValue(name);
      await expect(buttons('Lancer la simulation')).toBeEnabled({ timeout: 25000 });
      row.results.push({ resolution: name, mapReadyMs: clock() - start, pageWidth: await page.evaluate(() => document.documentElement.scrollWidth) });
      await frame(row.id, String(metres), `Carte prête · ${name} · affichage seul`, page.locator('canvas').first());
    }
    row.steps.push('Dans « Résolution du modèle écologique », sélectionner H-1000, H-500, H-250, H-100 et H-50. Attendre « Lancer la simulation » actif à chaque changement.');
    row.controls = await inventory();
  });
  await scenario('S03', 'villages-ports', async row => {
    await open(history);
    await visible(historicalMap().locator('.geo-native-village').first());
    const ports = region('Ports d’embarquement et de débarquement');
    if (!await buttons('Ajouter un port', ports).isVisible()) await summary('Ports d’embarquement et de débarquement', ports).click();
    await frame(row.id, '01-ports', 'Panneau des ports avant ajout', ports.locator('summary'));
    await buttons('Ajouter un port', ports).click();
    const placement = page.getByRole('group', { name: 'Placer le port sur la carte' });
    await placement.press('ArrowRight');
    await placement.press('Enter');
    await field('Nom du port', ports).fill('Port candidat · démo Mbane');
    await field('Village associé', ports).selectOption({ label: 'Mbane' });
    await frame(row.id, '02-configuration', 'Position et village associé', field('Nom du port', ports));
    await buttons('Enregistrer le port', ports).click();
    const card = ports.getByRole('article', { name: 'Fiche du port' });
    await expect(card).toContainText('Candidat');
    await buttons('Modifier le port', card).click();
    await field('Type de port', ports).selectOption('landing');
    await buttons('Déplacer le port sur la carte', ports).click();
    await placement.press('ArrowDown');
    await placement.press('Enter');
    await buttons('Enregistrer le port', ports).click();
    await frame(row.id, '03-fiche-candidat', 'Fiche du port candidat modifié', card);
    const exported = await download(buttons('Exporter les ports', ports), 'configurations', 'S03-ports-demonstration.json');
    await page.reload();
    await expect(historicalMap().locator('.geo-native-port')).toHaveCount(1);
    row.steps.push('Déplier « Ports d’embarquement et de débarquement », cliquer « Ajouter un port », placer avec flèches et Entrée, saisir « Nom du port », choisir Mbane et cliquer « Enregistrer le port ».','Utiliser « Modifier le port », passer « Type de port » à débarquement et cliquer « Déplacer le port sur la carte » puis « Enregistrer le port ».','« Exporter les ports » fournit le JSON. Après rechargement, le candidat réapparaît.');
    row.results.push({ port: await historicalMap().locator('.geo-native-port text').allTextContents(), exported: exported.split(/[\\/]/).at(-1) });
    if (!await buttons('Ajouter un port', ports).isVisible()) await summary('Ports d’embarquement et de débarquement', ports).click();
    await field('Importer un fichier de ports', ports).setInputFiles(exported);
    await frame(row.id, '04-import', 'Port visible après import dans la démonstration', ports.locator('summary'));
    const packet = await get('/geography/guiers-sig-villages-presentation-corrige.json');
    const layers = JSON.parse(packet.payload);
    layers.layers.villages[0].properties.name = 'Village de démonstration · illustration';
    const payload = JSON.stringify(layers);
    const document = { ...packet, payload, sha256: createHash('sha256').update(payload).digest('hex') };
    await write('configurations', 'S03-couches-SIG-demonstration.json', document);
    await summary('Importer les couches locales', mapPanel()).click();
    await field('Paquet SIG pour le référentiel H', mapPanel()).setInputFiles({
      name: 'S03-couches-SIG-demonstration.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(document)),
    });
    await buttons('Activer le paquet SIG', mapPanel()).click();
    await expect(historicalMap().getByRole('button', { name: /Village de démonstration · illustration/ })).toBeAttached();
    await frame(row.id, '05-couche-SIG-importee', 'Couche SIG de démonstration activée sur la carte', historicalMap());
    await buttons('Revenir aux couches de présentation par défaut', mapPanel()).click();
    row.steps.push('Pour une couche de villages préparée hors du formulaire, déplier « Importer les couches locales », sélectionner le « Paquet SIG pour le référentiel H », cliquer « Activer le paquet SIG ». Revenir ensuite aux couches de présentation par défaut.');
    row.controls = await inventory();
  });
  await scenario('S04', 'distributions', async row => {
    await ecologyOpen();
    const panel = ecology();
    const distribution = field('Distribution spatiale', panel);
    const options = await distribution.locator('option').evaluateAll(list => list.map(o => [o.value, o.text]));
    const biomasse = field('Biomasse initiale totale', panel);
    const original = await biomasse.inputValue();
    row.results.push({ options, biomass: original });
    await frame(row.id, '01-etat-initial', 'Panneau de configuration écologique', distribution);
    for (const [value, label] of options) {
      if (!value) continue;
      await distribution.selectOption(value);
      if (value === 'manual') {
        await buttons('Modifier les poids sur la carte', panel).click();
        await field('Population aquatique', panel).selectOption('C0198');
        const weight = field('Poids relatif', panel);
        if (await weight.isVisible()) await weight.fill('5');
        await buttons('Appliquer le poids', panel).click();
        await buttons('Valider les poids et répartir la biomasse', panel).click();
      }
      await expect(biomasse).toHaveValue(original);
      await frame(row.id, 'distribution-' + value, label, panel.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' }).first());
    }
    await biomasse.fill('4000');
    await expect(biomasse).toHaveValue('4000');
    await frame(row.id, '06-biomasse-totale', 'Biomasse totale modifiée', biomasse);
    row.steps.push('Conserver « Biomasse initiale totale » pour comparer les cartes. Modifier « Distribution spatiale ».','En mode manuel, « Modifier les poids sur la carte », choisir C0198 via « Population aquatique », « Appliquer le poids », puis « Valider les poids et répartir la biomasse ».');
    row.controls = await inventory();
  });
  async function resolutionRun(row, reference, tag, growth, diffusion, horizon) {
    const began = clock();
    await open(history + '?resolution=' + reference);
    await expect(buttons('Lancer la simulation')).toBeEnabled({ timeout: 25000 });
    await check('Croissance', growth);
    await check('Diffusion', diffusion);
    await check('Pêche témoin', false);
    await field('Horizon (j)').fill(String(horizon));
    const form = buttons('Lancer la simulation');
    row.steps.push(`${reference} · « Horizon (j) » ${horizon} · « Croissance » ${growth ? 'cochée' : 'décochée'} · « Diffusion » ${diffusion ? 'cochée' : 'décochée'} · « Pêche témoin » décochée · « Lancer la simulation ».`);
    await frame(row.id, tag + '-configuration', 'Configuration prête avant calcul', form);
    const urlPattern = page.waitForResponse(r => r.request().method() === 'POST' && /guiers-ecology/.test(r.url()), { timeout: 120000 });
    const tick = clock();
    await form.click();
    const response = await urlPattern;
    const data = await response.json();
    if (!response.ok()) {
      row.results.push({ reference, tag, status: response.status(), diagnostic: data.error, elapsedMs: clock() - tick });
      return;
    }
    const calculate = clock() - tick;
    const table = region('Comparateur multirésolution');
    await visible(table.getByRole('rowheader', { name: reference, exact: true }).first());
    const tableLine = await table.getByRole('rowheader', { name: reference, exact: true }).first().locator('..').innerText();
    await write('configurations', `${row.id}-${tag}.json`, response.request().postDataJSON());
    const native = data.result ?? data;
    row.results.push({ reference, tag, elapsedMs: calculate, setupMs: tick - began, displayMs: clock() - tick - calculate, table: tableLine,
      nativeId: native.runId, resultKeys: Object.keys(native), timing: data.timing ?? data.elapsedMs, simulatedDays: native.series?.dates });
    await frame(row.id, tag + '-resultat', 'Résultat natif et comparateur', table.getByRole('rowheader', { name: reference, exact: true }).first());
  }
  await scenario('S05', 'ecologie', async row => {
    for (const [tag, growth, diffusion] of [['croissance', true, false], ['diffusion', false, true], ['couple', true, true]]) {
      await resolutionRun(row, 'H-1000', tag, growth, diffusion, 7);
    }
    if (row.results.some(value => value.status)) throw new Error('Au moins un profil a été refusé. Voir les diagnostics dans la collecte.');
    const dates = field('Date (j)');
    if (await dates.isVisible()) {
      await dates.selectOption({ index: 0 });
      await frame(row.id, 'lecture-j0', 'Retour à la date initiale', page.locator('canvas').first());
      await dates.press('End');
      await frame(row.id, 'lecture-fin', 'Carte à la dernière date', page.locator('canvas').first());
    }
    row.controls = await inventory();
  });
  await scenario('S26', 'comparaison-resolutions', async row => {
    await open(history + '?resolution=H-1000#comparaison');
    for (const reference of ['H-1000', 'H-500', 'H-250']) {
      const form = buttons('Lancer la simulation');
      await field('Résolution du modèle écologique').selectOption(reference);
      await expect(form).toBeEnabled({ timeout: 25000 });
      await field('Horizon (j)').fill('2');
      await check('Diffusion', false);
      const started = clock();
      const response = page.waitForResponse(r => r.request().method() === 'POST' && /guiers-ecology/.test(r.url()));
      await form.click();
      const reply = await response;
      const data = await reply.json();
      if (!reply.ok()) throw new Error(JSON.stringify(data));
      const compare = region('Comparateur multirésolution');
      const heading = compare.getByRole('rowheader', { name: reference, exact: true }).first();
      await visible(heading);
      row.results.push({ reference, elapsedMs: clock() - started, table: await heading.locator('..').innerText() });
      await write('configurations', `S26-${reference}.json`, reply.request().postDataJSON());
      await frame(row.id, reference, `Comparateur après le calcul sur ${reference}`, heading);
    }
    row.steps.push('Ouvrir le comparateur multirésolution, choisir une maille, régler « Horizon (j) » à 2, décocher « Diffusion » et cliquer « Lancer la simulation ». Les lignes précédentes restent visibles sur la page.');
  });
}
