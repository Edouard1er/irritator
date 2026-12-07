export async function run(h) {
  const { page, interactive, archiveApi, base, scenario, frame, open, visible, field, buttons, region, summary,
    expect, clock, write, postFromUI, download } = h;
  const api = archiveApi + '/interactive';
  const controls = () => region('Commandes du moteur');
  const snapshots = () => region('Instantanés');
  const status = () => controls().getByRole('status').first();
  const ids = new Set();
  const headers = { 'x-guiers-workshop': 'interactive-v1' };
  let active;
  const record = (row, name, view, elapsedMs) => {
    active = view.archive.id;
    ids.add(active);
    row.results.push({ action: name, id: active, url: `${base}${interactive}&session=${active}`,
      day: view.last?.simulatedDay, horizon: view.last?.horizonDay, elapsedMs, state: view.archive.state,
      lineage: view.archive.lineage, live: view.live, biomassKg: view.last?.frame?.mass?.[0],
      catchesKg: view.last?.frame?.mass?.[1], recoveredKg: view.last?.frame?.recovery?.[1],
      nominalKmHours: view.last?.frame?.nominalKmHours, effectiveKmHours: view.last?.frame?.effectiveKmHours,
      boats: view.configuration?.boatIds?.length, sequence: view.last?.sequence, calculationMs: view.last?.calculationMs,
      diagnostic: view.last?.diagnostic, replyStatus: view.last?.status });
  };
  async function initialize(row, days = 7, pirogues = 1) {
    await open(interactive);
    await field('Pirogues de démonstration').fill(String(pirogues));
    await field('Horizon initial (j)').fill(String(days));
    await frame(row.id, '01-initialisation', 'Préparation de la simulation interactive', buttons('Initialiser'));
    const outcome = await postFromUI(api, () => buttons('Initialiser').click());
    record(row, 'Initialiser', outcome.data, outcome.elapsedMs);
    await write('configurations', row.id + '-initialisation.json', outcome.payload);
    await visible(controls());
  }
  async function command(row, name, target) {
    if (target !== undefined) await field(name === 'Prolonger' ? 'Nouvel horizon (j)' : 'Date cible (j)').fill(String(target));
    const outcome = await postFromUI(`${api}/${active}/commands`, () => buttons(name).click(), 25000);
    const view = outcome.data;
    if (view.archive) record(row, name, view, outcome.elapsedMs);
    return view;
  }
  async function finish(row) {
    await command(row, 'Terminer');
    await expect(status()).toHaveText('Terminée et archivée');
    await frame(row.id, '99-terminee', 'Session terminée, observations conservées', controls());
  }
  async function apply(row, text, suffix) {
    await command(row, 'Examiner les conflits');
    await expect(page.getByText('Décision compatible à cette date.')).toBeVisible();
    await page.locator('textarea').first().fill(text);
    await command(row, 'Appliquer la décision');
    await expect(page.getByText('Intervention appliquée et archivée.')).toBeVisible();
    await frame(row.id, suffix, 'Décision validée par le moteur et archivée', buttons('Appliquer la décision'));
  }
  async function save(row) {
    await buttons('Sauvegarder un instantané', snapshots()).click();
    await visible(page.getByText(/Instantané sauvegardé à J/));
    const value = await field('Instantané disponible', snapshots()).inputValue();
    if (!value) throw new Error('Aucun instantané sélectionné après sauvegarde.');
    row.results.push({ action: 'Sauvegarder un instantané', id: value, source: active });
    await frame(row.id, '03-instantane', 'Instantané sauvegardé, identifiant et restauration', snapshots());
    return value;
  }
  async function restore(row, label, owner) {
    const start = clock();
    const pending = page.waitForResponse(r => r.request().method() === 'POST' &&
      new URL(r.url()).pathname.startsWith(`${api}/snapshots/`) &&
      new URL(r.url()).pathname.endsWith('/restore'), { timeout: 30000 });
    await buttons(label, snapshots()).click();
    const result = await pending;
    const view = await result.json();
    if (!result.ok()) throw new Error(JSON.stringify(view));
    record(row, label, view, clock() - start);
    await visible(controls());
    return view;
  }
  const close = async () => {
    for (const id of ids) {
      const reply = await page.request.get(`${base}${api}/${id}`, { headers });
      if (!reply.ok()) continue;
      const view = await reply.json();
      if (view.live && view.last) {
        const response = await page.request.post(`${base}${api}/${id}/commands`, {
          headers, data: { type: 'cancel', expectedSequence: view.last.sequence },
        });
        if (!response.ok()) h.evidence.errors.push({ id, message: 'Libération de la place native · HTTP ' + response.status() });
      }
    }
    ids.clear();
  };
  const perform = (id, name, fn) => scenario(id, name, async row => {
    try { await fn(row); row.controls = await h.inventory(); } finally { await close(); }
  });

  await perform('S20', 'suspendre', async row => {
    await initialize(row);
    await command(row, 'Avancer jusqu’à la date', .75);
    await expect(status()).toHaveText('Calcul suspendu');
    await frame(row.id, '02-date-cible', 'Date acquittée par le moteur à J0,75', controls());
    await command(row, 'Suspendre le calcul');
    await frame(row.id, '03-pause-native', 'Suspension demandée, moteur à la date courante', controls());
    await command(row, 'Reprendre', 1.5);
    row.steps.push('« Initialiser », entrer 0,75 dans « Date cible (j) », cliquer « Avancer jusqu’à la date ». Utiliser « Suspendre le calcul » et lire « Date simulée acquittée ». Saisir 1,5 et cliquer « Reprendre ».');
    await finish(row);
  });
  await perform('S21', 'modifier-regle', async row => {
    await initialize(row);
    await command(row, 'Avancer jusqu’à la date', .75);
    await buttons('Tout le lac').click();
    await field('Régime').selectOption('strict');
    await command(row, 'Examiner les conflits');
    await frame(row.id, '02-conflits', 'Examen de la fermeture stricte au cours du cycle', buttons('Examiner les conflits'));
    await field('Régime').selectOption('pressure');
    await field('Pression (%)').fill('50');
    await apply(row, 'Exemple fictif · maintenir 50 % de pression.', '03-pression-appliquee');
    await command(row, 'Reprendre', 2);
    await frame(row.id, '04-chronologie', 'Chronologie des interventions et dates acquittées', region('Chronologie et décisions').getByRole('heading'));
    row.steps.push('À J0,75, « Tout le lac », « Régime » strict puis « Examiner les conflits ». Sélectionner ensuite la pression résiduelle, renseigner 50 et une « Proposition et justification », valider et cliquer « Appliquer la décision ». Lire « Chronologie » après reprise.');
    await finish(row);
    await download(buttons('Exporter le journal et les observations'), 'resultats', 'S21-journal.json');
  });
  await perform('S22', 'activites-futures', async row => {
    await initialize(row, 7, 2);
    await command(row, 'Avancer jusqu’à la date', .75);
    await field('Activité future').selectOption('suspendBoat');
    await field('Identifiants des pirogues').fill('P001');
    await apply(row, 'Exemple fictif · suspendre les futures activités de P001.', '02-suspendre-P001');
    await field('Activité future').selectOption('resumeBoat');
    await field('Identifiants des pirogues').fill('P001');
    await apply(row, 'Exemple fictif · réactiver P001.', '03-reactiver-P001');
    await field('Identifiants des pirogues').clear();
    await summary('Modifier le calendrier d’un cycle futur').click();
    const cycle = field('Cycle');
    const first = await cycle.locator('option').nth(1).getAttribute('value');
    await cycle.selectOption(first);
    await field('Nouveau départ (j)').fill(String(Number(first.split('/')[1]) + 1 / 24));
    await apply(row, 'Exemple fictif · décaler le départ d’une heure.', '04-decaler-cycle');
    row.steps.push('Dans « Activité future », sélectionner « Suspendre des pirogues », puis « Réactiver des pirogues ». Entrer P001 et valider chaque décision séparément. Déplier « Modifier le calendrier d’un cycle futur » et sélectionner un cycle pour décaler un départ.');
    await finish(row);
  });
  await perform('S23', 'prolonger', async row => {
    await initialize(row, 2);
    await command(row, 'Avancer jusqu’à la date', 2);
    await frame(row.id, '02-horizon-2j', 'Situation au premier horizon de deux jours', controls());
    for (const day of [7, 14]) {
      await command(row, 'Prolonger', day);
      await command(row, 'Reprendre', day);
      await frame(row.id, `horizon-${day}j`, `Date acquittée après continuation vers J${day}`, controls());
    }
    row.steps.push('Initialiser à 2 j, avancer à J2. Régler « Nouvel horizon (j) » à 7, cliquer « Prolonger », régler la cible à J7 puis « Reprendre ». Répéter à J14. Consulter « Chronologie ».');
    await finish(row);
  });
  await perform('S24', 'instantane', async row => {
    await initialize(row);
    await command(row, 'Avancer jusqu’à la date', .75);
    await save(row);
    const owner = active;
    await buttons('Fermer le processus sauvegardé', snapshots()).click();
    await expect(status()).toHaveText('Processus perdu');
    await frame(row.id, '04-processus-ferme', 'Arrêt du processus sauvegardé', controls());
    const restored = await restore(row, 'Reprendre la session interrompue', owner);
    if (restored.last?.simulatedDay !== .75 || restored.archive.lineage?.kind !== 'native-snapshot') throw new Error('Filiation ou date de reprise inattendue.');
    await frame(row.id, '05-processus-restaure', 'Nouveau processus rétabli à J0,75', controls());
    await command(row, 'Reprendre', 2);
    row.steps.push('À J0,75, « Sauvegarder un instantané », « Fermer le processus sauvegardé » puis « Reprendre la session interrompue ». Vérifier la reprise à J0,75, entrer 2 comme date cible et « Reprendre ».');
    await finish(row);
  });
  await perform('S25', 'variantes-instantane', async row => {
    await initialize(row);
    await command(row, 'Avancer jusqu’à la date', .75);
    const snapshot = await save(row);
    const owner = active;
    await buttons('Fermer le processus sauvegardé', snapshots()).click();
    await expect(status()).toHaveText('Processus perdu');
    const variants = [];
    for (const [name, action] of [['A', 'aucune'], ['B', 'pression'], ['C', 'suspension']]) {
      await open(`${interactive}&session=${owner}`);
      await field('Instantané disponible').selectOption(snapshot);
      await restore(row, 'Créer une variante depuis cet instantané', owner);
      variants.push(active);
      if (action === 'pression') {
        await buttons('Tout le lac').click();
        await field('Pression (%)').fill('50');
        await apply(row, 'Variante B · pression 50 %.', 'B-decision');
      }
      if (action === 'suspension') {
        await field('Identifiants des pirogues').fill('P001');
        await apply(row, 'Variante C · suspendre P001.', 'C-decision');
      }
      await command(row, 'Reprendre', 3);
      await command(row, 'Terminer');
      await frame(row.id, name + '-resultat', `Variante ${name} après le même instantané`, controls());
    }
    await field('Comparer avec').selectOption(variants[0]);
    await frame(row.id, '04-trajectoires', 'Lecture comparée des trajectoires', field('Comparer avec'));
    row.steps.push('Enregistrer un instantané à J0,75. Pour chaque proposition, rouvrir la session source, sélectionner le même instantané, cliquer « Créer une variante depuis cet instantané », appliquer la décision et continuer. Utiliser « Comparer avec ».');
  });
}
