export async function run(h) {
  const { page, history, library, base, archiveApi, scenario, open, frame, inventory, field, buttons, region,
    summary, check, visible, expect, write, get, clock, postFromUI, archive, download } = h;
  const campaigns = history + '?campagne=1';
  const pressure = history + '?pression=1';
  const ecologyName = 'Configuration écologique du lac';
  const planName = 'Aperçu du programme de campagne';
  const resultName = 'Résultats de la campagne';
  const fill = (name, value, scope = page) => field(name, scope).fill(String(value));
  if (!h.routes.size || [...h.routes].some(id => ['S10', 'S11', 'S12', 'S13'].includes(id))) {
    const { sessions } = await get(archiveApi);
    const workshop = sessions.find(row => row.title === 'Atelier Mbane — Démonstrations');
    if (workshop) {
      await open(library);
      await field('Session courante').selectOption(workshop.id);
    }
  }

  async function enter(mode = 'ecology') {
    await open(mode === 'pressure' ? pressure : campaigns);
    if (mode === 'fishing') {
      await visible(field('Nom de la campagne'));
      return page;
    }
    if (mode !== 'pressure') {
      await buttons(ecologyName).click();
      await check('Pêcherie', true, region(ecologyName));
      await check('Diffusion', true, region(ecologyName));
      await summary('Campagne de pêche personnalisée', region(ecologyName)).click();
    }
    const scope = region(ecologyName);
    await visible(field('Nom de la campagne', scope));
    return scope;
  }

  async function configure(scope, params) {
    const { title, boats = 1, active = boats, cycles = 1, immersion = 24, haul = '12', stay = false,
      geometry = 'G1', length = 2, end = 7, strategy = 'fixed' } = params;
    await fill('Nom de la campagne', title, scope);
    await fill('Horizon de la campagne (j)', end, scope);
    await fill('Nombre de pirogues', boats, scope);
    await fill('Pirogues actives', active, scope);
    await fill('Cycles par pirogue active', cycles, scope);
    await field('Départs répartis entre les ports', scope).selectOption('X1');
    await fill('Vitesse de navigation (km/h)', 10, scope);
    await fill('Longueur du filet (km)', length, scope);
    await fill('Immersion (h)', immersion, scope);
    await fill('Relèves (h après pose, séparées par ;)', haul, scope);
    await check('Rester sur le site jusqu’au retrait', stay, scope);
    await field('Choix des destinations', scope).selectOption(strategy);
    if (strategy === 'fixed') await field('Géométrie commune', scope).selectOption(geometry);
    await buttons('Générer la flotte', scope).click();
    return { title, boats, active, cycles, immersion, haul, stay, geometry, length, end, strategy, departure: 'X1', speed: 10 };
  }

  async function prepare(row, scope, label, params) {
    const preview = await postFromUI('/api/v2/guiers-campaign/preview', () => buttons('Valider et afficher l’aperçu', scope).click(), 20000);
    await write('configurations', `${row.id}-${label}.json`, preview.data.document);
    await write('configurations', `${row.id}-${label}-rejeu.json`, preview.payload);
    const plan = region(planName);
    await visible(plan);
    await frame(row.id, `${label}-apercu`, 'Programme validé, carte et calendrier', plan);
    return { plan, preview, params };
  }

  async function campaign(row, label, params, options = {}) {
    const started = clock();
    const scope = await enter(options.mode);
    if (!row.steps.length) await frame(row.id, '01-avant', 'Panneau de campagne avant saisie', field('Nom de la campagne', scope));
    const config = await configure(scope, params);
    const configMs = clock() - started;
    row.steps.push(`${config.title} · « Nombre de pirogues » ${config.boats} · « Pirogues actives » ${config.active} · « Cycles par pirogue active » ${config.cycles} · « Immersion (h) » ${config.immersion} · « Relèves (h après pose, séparées par ;) » ${config.haul || 'vide'} · départ X1 · vitesse 10 km/h · filet ${config.length} km · ${config.strategy === 'fixed' ? config.geometry : config.strategy} · horizon ${config.end} j.`);
    await frame(row.id, label + '-configuration', 'Paramètres du modèle collectif et génération', field('Immersion (h)', scope));
    const { plan, preview } = await prepare(row, scope, label, config);
    const observation = { config, configMs, validationMs: preview.elapsedMs, preview: preview.data.summary, target: preview.payload.target };
    if (options.linked) {
      const preparedId = process.env[`MBANE_RUN_${row.id}`];
      if (preparedId) await open(`${library}?run=${preparedId}`);
      else {
      await Promise.all([
        page.waitForURL(url => url.pathname === library && url.searchParams.has('run'), { timeout: 30000 }),
        buttons('Exécuter et archiver', scope).click(),
      ]);
      }
      const id = new URL(page.url()).searchParams.get('run');
      observation.id = id;
      try { Object.assign(observation, await archive(id)); }
      catch (error) { observation.failure = String(error.message); }
      row.results.push(observation);
      if (preparedId) {
        const current = await get(`${archiveApi}/runs/${id}`);
        observation.calculationAndArchiveMs = current.manifest.finishedAt ?
          Date.parse(current.manifest.finishedAt) - Date.parse(current.manifest.createdAt) : undefined;
        observation.reopened = true;
      }
      const reader = region('Lecteur de résultats archivés');
      if (!observation.failure) {
        await visible(reader, 25000);
        const slider = reader.getByRole('slider', { name: 'Date simulée' });
        await slider.press('End');
        await frame(row.id, label + '-archive', 'Résultat enregistré · dernière date du lecteur', reader);
        row.controls = await inventory();
      } else await frame(row.id, label + '-refus', 'Diagnostic de l’exécution archivée');
      return;
    }
    const result = await postFromUI('/api/v2/guiers-campaign/run', () => buttons('Lancer la campagne', scope).click());
    const render = clock();
    const panel = region(resultName);
    await visible(panel);
    const payload = result.data;
    const native = payload.result ?? payload;
    const series = native.series;
    observation.elapsedMs = result.elapsedMs;
    observation.displayMs = clock() - render;
    observation.nativeKeys = Object.keys(native);
    const slider = panel.getByRole('slider').first();
    await slider.press('Home');
    observation.initialMetrics = await panel.locator('dl').first().innerText();
    await slider.press('End');
    observation.metrics = await panel.locator('dl').first().innerText();
    observation.nativeId = native.runId;
    observation.transfers = native.recovery?.transfers?.map(({ boatId, day, kind, quantityKg }) => ({ boatId, day, kind, quantityKg }));
    observation.observationDays = series?.dates;
    if (await summary('Captures par pirogue et par propriétaire', panel).isVisible()) {
      await summary('Captures par pirogue et par propriétaire', panel).click();
      observation.individual = await panel.locator('table').last().innerText();
    }
    if (options.eventFrames) {
      await slider.press('Home');
      await frame(row.id, label + '-debut', 'Jour de lecture initial, résultats et programme', panel);
      if (await plan.getByRole('table', { name: 'Calendrier de la flotte' }).isVisible()) {
        observation.calendar = await plan.getByRole('table', { name: 'Calendrier de la flotte' }).innerText();
        await frame(row.id, label + '-calendrier', 'Calendrier des poses, relèves et retraits', plan.getByRole('table', { name: 'Calendrier de la flotte' }));
      }
      await slider.press('End');
    }
    row.results.push(observation);
    await frame(row.id, label + '-resultat', 'Indicateurs et captures cumulés à l’horizon', panel);
    row.controls = await inventory();
  }
  async function variants(row, values, invoke) {
    const failures = [];
    for (const [label, params, options] of values) {
      try { await invoke(row, label, params, options); }
      catch (error) {
        failures.push(label);
        row.results.push({ label, diagnostic: String(error.message).slice(0, 950) });
      }
    }
    if (failures.length) throw new Error('Variantes bloquées · ' + failures.join(', '));
  }
  await scenario('S06', 'sortie-peche', row => campaign(row, 'sortie', { title: 'S06 — Une sortie' }, { eventFrames: true }));
  await scenario('S07', 'releves-quatre-jours', row => campaign(row, '96h', { title: 'S07 — Trois relèves puis retrait', immersion: 96, haul: '24 ; 48 ; 72' }, { eventFrames: true }));
  await scenario('S08', 'cycles', row => variants(row, [
    ['navettes', { title: 'S08 — Navettes', cycles: 3 }, { eventFrames: true }],
    ['sur-place', { title: 'S08 — Sur le site', cycles: 3, stay: true }, { eventFrames: true }],
  ], campaign));
  await scenario('S09', 'flotte', async row => {
    const scope = await enter();
    for (const boats of [10, 25, 50, 100, 200, 306]) {
      await configure(scope, { title: 'S09 — Flotte de ' + boats, boats, cycles: 3 });
      await expect(scope.getByRole('button', { name: 'P001', exact: true })).toBeVisible();
      row.results.push({ boats, generated: true });
      await frame(row.id, 'flotte-' + boats, `Modèle collectif après « Générer la flotte » · ${boats} pirogues`, field('Nombre de pirogues', scope));
    }
    await fill('Rechercher une pirogue', 'P306', scope);
    await buttons('P306', scope).click();
    await expect(scope.getByRole('group', { name: 'Programme individuel' })).toBeVisible();
    await field('Destination du cycle', scope).selectOption('G2');
    await frame(row.id, 'edition-P306', 'Recherche et programme individuel de P306', field('Destination du cycle', scope));
    row.steps.push('« Nombre de pirogues » puis « Générer la flotte » pour 10, 25, 50, 100, 200 et 306. Chercher P306 dans « Rechercher une pirogue », ouvrir P306 puis choisir G2 dans « Destination du cycle ». Voir S27 pour lire les résultats archivés.');
    row.controls = await inventory();
  });
  const fleet = { boats: 10, cycles: 3, stay: true };
  const archived = { linked: true };
  await scenario('S10', 'concentration', row => campaign(row, '10-G1', { ...fleet, title: 'S10 — Concentration de la pêche' }, archived));
  await scenario('S11', 'flotte-active', row => campaign(row, '5-actives', { ...fleet, active: 5, title: 'S11 — Réduction de la flotte active' }, archived));
  await scenario('S12', 'redistribution', async row => {
    const scope = await enter();
    row.results.push({ modes: await field('Choix des destinations', scope).locator('option').allTextContents() });
    await campaign(row, '10-equilibrees', { ...fleet, strategy: 'balanced', title: 'S12 — Redistribution des activités' }, archived);
  });
  await scenario('S13', 'efforts', row => variants(row, [10, 25, 50, 100].map(boats => [
    'flotte-' + boats, { ...fleet, boats, title: 'S13 — ' + boats + ' pirogues' }, archived,
  ]), campaign));
  await scenario('S14', 'immersions', row => variants(row, [12, 24, 48, 96].map(immersion => [
    immersion + 'h', { title: 'S14 — Immersion ' + immersion + ' h', immersion, haul: '' }, { eventFrames: true },
  ]), campaign));
  await scenario('S15', 'longueurs', row => variants(row, [
    ['2km', { title: 'S15 — G1 2 km sur site', stay: true }],
    ['1km', { title: 'S15 — G3 1 km sur site', geometry: 'G3', length: 1, stay: true }],
  ], campaign));

  async function reserve(row, { all = true, strict = false, coefficient = 50, start = 0, duration = 2,
    corners = ['C0198', 'C0200'] } = {}) {
    const scope = await enter('pressure');
    await summary(/^Gestion des réserves/, scope).click();
    await buttons('Créer une réserve', scope).click();
    await fill('Nom de la réserve', row.id + ' · fermeture de démonstration', scope);
    if (all) await buttons('Sélectionner tout le lac', scope).click();
    else {
      await buttons('Sélectionner par rectangle', scope).click();
      const map = scope.getByRole('group', { name: 'Carte des cellules aquatiques du lac de Guiers' }).first();
      await map.locator(`[data-feature="${corners[0]}"]`).click({ force: true });
      await map.locator(`[data-feature="${corners[1]}"]`).click({ force: true });
    }
    await field('Fermeture', scope).selectOption('temporary');
    await fill('Début (jour simulé)', start, scope);
    await fill('Durée (jours)', duration, scope);
    const policies = await field('Politique', scope).locator('option').allTextContents();
    row.results.push({ all, strict, coefficient, start, duration, policies, corners: all ? undefined : corners });
    if (!strict) {
      await field('Régime d’application', scope).selectOption('residual-pressure');
      await fill('Pression de pêche maintenue dans la réserve (%)', coefficient, scope);
    }
    await frame(row.id, '01-parametres-reserve', 'Paramètres de la règle avant validation', field('Régime d’application', scope));
    await buttons('Valider la réserve', scope).click();
    row.steps.push(`Ouvrir « Gestion des réserves », « Créer une réserve », choisir ${all ? '« Sélectionner tout le lac »' : '« Sélectionner par rectangle » et les populations ' + corners.join(' et ')}, saisir le nom et « Fermeture » à « Durée définie », début J${start}, durée ${duration} j, puis « Valider la réserve ».`);
    await frame(row.id, '02-reserve-validee', 'Réserve affichée après validation', summary(/^Gestion des réserves/, scope));
    return scope;
  }
  await scenario('S16', 'reserve-stricte', async row => {
    const scope = await reserve(row, { all: false, strict: true });
    row.controls = await inventory();
    try {
      await prepare(row, scope, 'programme', {});
      row.results.push({ preview: await region(planName).innerText() });
    } catch (error) { row.results.push({ diagnostic: String(error.message).slice(0, 950) }); }
    const editor = summary(/^Gestion des réserves/, scope).locator('..');
    await buttons('Modifier', editor).click();
    await buttons('Sélectionner tout le lac', editor).click();
    await buttons('Valider la réserve', editor).click();
    try { await prepare(row, scope, 'fermeture-generale', {}); }
    catch (error) {
      row.results.push({ diagnostic: String(error.message).slice(0, 950) });
      const alert = scope.getByRole('alert').filter({ hasText: /admissible|interdit|réserve/ }).last();
      if (await alert.isVisible()) await frame(row.id, '04-conflit', 'Conflit du programme avec la fermeture stricte', alert);
    }
    await fill('Premier départ (h depuis la date de référence)', 72, scope);
    await buttons('Générer la flotte', scope).click();
    await prepare(row, scope, 'depart-differe', {});
    row.steps.push('Modifier la réserve, utiliser « Sélectionner tout le lac », puis valider et examiner le refus de la campagne. Saisir 72 dans « Premier départ (h depuis la date de référence) », générer la flotte et revalider l’aperçu.');
  });
  await scenario('S17', 'fermeture-temporaire', async row => {
    const scope = await reserve(row, { all: false, start: 1, duration: 2, corners: ['C0134', 'C0105'] });
    await prepare(row, scope, 'temporaire', {});
    const outcome = await postFromUI('/api/v2/guiers-campaign/run', () => buttons('Lancer la campagne', scope).click());
    const panel = region(resultName);
    await visible(panel);
    const slider = panel.getByRole('slider');
    for (const [label, day] of [['avant', 0], ['pendant', 2], ['apres', 4]]) {
      await slider.fill(String(day));
      row.results.push({ day, metrics: await panel.locator('dl').first().innerText(), elapsedMs: outcome.elapsedMs });
      await frame(row.id, label, `Résultats de la campagne à J${day}`, panel);
    }
  });
  for (const [id, slug, coefficient] of [['S18', 'pressions', 50], ['S19', 'lac-entier', 0]]) {
    await scenario(id, slug, async row => {
      const scope = await reserve(row, { coefficient, start: 0, duration: 7 });
      const { plan } = await prepare(row, scope, 'regle', {});
      const pending = clock();
      await buttons('Comparer les pressions de pêche', plan).click();
      const comparison = region('Comparaison des pressions de pêche');
      await visible(comparison.getByRole('rowheader', { name: '100 %', exact: true }), 150000);
      row.results.push({ elapsedMs: clock() - pending, table: await comparison.getByRole('table').innerText() });
      row.steps.push('« Valider et afficher l’aperçu », puis « Comparer les pressions de pêche ». Lire en ligne « Sans réserve », 0 %, 25 %, 50 %, 75 % et 100 %.');
      await frame(row.id, '04-comparaison', 'Comparaison des pressions, avec diagnostics si une variante est refusée', comparison.getByRole('table'));
      await download(buttons('Exporter les indicateurs comparés', comparison), 'resultats', id + '-indicateurs.json');
      row.controls = await inventory();
    });
  }
}
