import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export async function run(h) {
  const { kit, page, context, base, history, library, archiveApi, scenario, open, frame, inventory,
    field, buttons, region, summary, visible, expect, archive, get, clock, postFromUI, download } = h;
  const workshopTitle = 'Atelier Mbane — Démonstrations';
  const link = name => page.getByRole('link', { name, exact: true }).first();
  async function annotate(kind, body, scope) {
    const note = field('Texte de l’annotation', scope);
    if (!await note.isVisible()) await summary(/^Notes, hypothèses et annotations/, scope).click();
    await field('Nature', scope).selectOption(kind === 'result' ? 'observation' : 'reported');
    await field('Sujet', scope).selectOption(kind);
    await note.fill(body);
    await buttons('Ajouter l’annotation', scope).click();
    await visible(scope.getByText(body, { exact: true }));
  }

  await scenario('S27', 'grandes-archives', async row => {
    const entries = JSON.parse(await readFile(resolve(kit, 'resultats/archives-reprises.json'), 'utf8'));
    for (const entry of entries) {
      if (!entry.id) { row.results.push(entry); continue; }
      try {
      const time = clock();
      await open(`${library}?run=${entry.id}`);
      const reader = region('Lecteur de résultats archivés');
      await visible(reader, 20000);
      const slider = reader.getByRole('slider', { name: 'Date simulée' });
      await slider.press('End');
      const readerMs = clock() - time;
      const map = await get(`${archiveApi}/runs/${entry.id}/map`);
      const boat = map.fleet.boats.at(-1).id;
      await field('Rechercher une pirogue', reader).fill(boat);
      const chosen = reader.getByRole('combobox', { name: 'Pirogue', exact: true });
      const index = map.fleet.boats.length - 1;
      await expect(chosen.locator(`option[value="${index}"]`)).toHaveText(boat);
      await chosen.selectOption(String(index));
      await expect(chosen).toHaveValue(String(index));
      const card = reader.getByLabel('Fiche de la pirogue');
      await expect(card).toContainText(boat, { timeout: 14000 });
      await summary('Dates de navigation et émissions du moteur', card).click();
      await frame(row.id, `flotte-${entry.summary.boats}-fiche`, `Dernière date et fiche de ${boat}`, card);
      const speed = field(/Vitesse/, reader);
      if (await speed.count() && await speed.isVisible()) {
        const opts = await speed.locator('option').allTextContents();
        if (opts.length > 1) await speed.selectOption({ index: 1 });
      }
      const play = buttons(/^(Lire|Lecture)$/, reader);
      if (await play.isVisible()) {
        await slider.press('Home');
        await play.click();
        const pause = buttons(/^Pause$/, reader);
        if (await pause.isVisible()) await pause.click();
        await slider.press('End');
      }
      await buttons('Plein écran', reader).click();
      await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
      await frame(row.id, `flotte-${entry.summary.boats}-plein-ecran`, `Projection du lecteur · ${entry.summary.boats} pirogues`);
      await page.evaluate(() => document.exitFullscreen());
      row.results.push({ ...entry, url: page.url(), inspectedBoat: boat, readerMs });
      row.steps.push(`Ouvrir ${page.url()}, déplacer « Date simulée » à la fin, chercher ${boat}, choisir « Pirogue », déplier « Dates de navigation et émissions du moteur », cliquer « Plein écran ».`);
      row.controls = await inventory();
      } catch (error) {
        row.results.push({ ...entry, url: page.url(), diagnostic: String(error.message).slice(0, 700) });
        await frame(row.id, `flotte-${entry.summary.boats}-incident`, 'Archive ouverte, diagnostic de la commande de lecture');
      }
    }
    if (!row.results.some(r => r.url) || row.results.some(r => r.diagnostic)) throw new Error('Certaines commandes de lecture ou archives étaient indisponibles.');
  });
  await scenario('S28', 'propositions', async row => {
    await open(library);
    const sessions = region('Sessions d’atelier');
    const catalog = await get(archiveApi);
    let session = catalog.sessions.find(item => item.title === workshopTitle);
    if (!session) {
      await summary('Créer une session', sessions).click();
      await field('Titre de la session', sessions).fill(workshopTitle);
      await field('Lieu', sessions).fill('Mbane');
      await field('Objectif', sessions).fill('Démonstrations et exemples fictifs de discussion collective.');
      await frame(row.id, '01-session-formulaire', 'Formulaire de création de session fictive', field('Titre de la session', sessions));
      session = (await postFromUI(`${archiveApi}/sessions`, () => buttons('Créer la session', sessions).click())).data;
    }
    await field('Session courante', sessions).selectOption(session.id);
    row.results.push({ id: session.id, title: session.title, url: page.url() });
    row.steps.push('Dans « Sessions d’atelier », déplier « Créer une session », remplir « Titre de la session », « Lieu » et « Objectif », puis « Créer la session ». Sélectionner cette session dans « Session courante ».');
    await summary(/^Notes, hypothèses et annotations/, sessions).click();
    const kinds = await field('Sujet', sessions).locator('option').evaluateAll(list => list.map(e => [e.value, e.text]));
    const samples = {
      question: 'Comment choisir une zone au début d’une sortie ?',
      proposal: 'Essayer cinq départs dans chaque secteur.',
      result: 'Une personne signale que la distance peut modifier le choix.',
      disagreement: 'Le groupe propose deux façons différentes de répartir les départs.',
      decision: 'Comparer une répartition en deux groupes avec la sortie habituelle.',
      open: 'Quel autre scénario pourrait-on essayer ?',
    };
    const existing = await get(archiveApi);
    const notes = existing.sessions.find(item => item.id === session.id).annotations;
    for (const [key, label] of kinds) {
      if (samples[key] && !notes.some(note => note.text === samples[key])) await annotate(key, samples[key], sessions);
      row.results.push({ sujet: label, example: samples[key] });
    }
    await frame(row.id, '02-annotations-anonymes', 'Annotations fictives dans la session Mbane', field('Texte de l’annotation', sessions));
    await page.reload();
    await expect(field('Session courante', sessions)).toHaveValue(session.id);
    await summary(/^Notes, hypothèses et annotations/, sessions).click();
    for (const value of Object.values(samples)) {
      if (await sessions.getByText(value, { exact: true }).count()) row.results.push({ retrouvé: value });
    }
    await frame(row.id, '03-session-reouverte', 'Session et annotations retrouvées après rechargement', sessions.locator('h2'));
    row.steps.push('Déplier « Notes, hypothèses et annotations ». Sélectionner « Nature » et « Sujet », remplir « Texte de l’annotation » puis « Ajouter l’annotation ». Réouvrir la page et retrouver les notes de la session.');
    row.controls = await inventory();
  });
  await scenario('S29', 'sauvegarder-partager', async row => {
    await open(library);
    const { executions, sessions } = await get(archiveApi);
    const session = sessions.find(item => item.title === workshopTitle);
    if (session) await field('Session courante').selectOption(session.id);
    const selected = [...new Map(executions.filter(item => /^S1[012] /.test(item.metadata.title) && item.status === 'completed')
      .reverse().map(item => [item.metadata.title.slice(0, 3), item])).values()];
    if (selected.length >= 2) {
      for (const { metadata } of selected.slice(0, 3)) await field(`Comparer ${metadata.title}`).check();
      const count = Math.min(3, selected.length);
      const made = await postFromUI(`${archiveApi}/comparisons`, () => buttons(`Comparer la sélection (${count})`).click());
      await visible(page.getByText('Comparaison enregistrée.'));
      await frame(row.id, '01-comparaison-enregistree', 'Comparaison sauvegardée dans le catalogue', page.getByRole('heading', { name: /Comparaison/ }).last());
      row.results.push({ comparisonId: made.data.id, executions: made.data.executions });
      await download(link('Exporter la comparaison en CSV'), 'resultats', 'S29-comparaison.csv');
    }
    const run = selected.find(item => /^S10 /.test(item.metadata.title)) ?? selected[0] ??
      executions.filter(r => r.status === 'completed' && r.summary.boats < 306).sort((a, b) => a.bytes - b.bytes)[0];
    if (!run) throw new Error('Aucune exécution disponible dans le catalogue de démonstration.');
    await open(`${library}?run=${run.id}`);
    await visible(link('Configuration'));
    const configuration = await download(link('Configuration'), 'configurations', 'S29-configuration-exportee.json');
    await frame(row.id, '02-liens-export', 'Configuration, intégrité et exports', link('Configuration'));
    const csv = page.getByRole('link', { name: /CSV/ }).first();
    if (await csv.isVisible()) await download(csv, 'resultats', 'S29-observations.csv');
    const archiveFile = await download(link('Exporter sans annotations privées'), 'resultats', 'S29-reimport.guiers-experiment');
    await field('Importer une archive').setInputFiles(archiveFile);
    await visible(page.getByText('Archive validée et importée.'), 120000);
    const importedId = new URL(page.url()).searchParams.get('run');
    await frame(row.id, '03-archive-reimportee', 'Archive réimportée et accessible après validation', region('Lecteur de résultats archivés'));
    row.results.push({ original: run.id, imported: importedId, configuration: configuration.split(/[\\/]/).at(-1), url: `${base}${library}?run=${run.id}` });
    await buttons('Dupliquer la configuration').click();
    await expect(page.getByRole('heading', { name: /copie.*Brouillon/ })).toBeVisible();
    await frame(row.id, '04-brouillon-duplique', 'Brouillon dupliqué et accès au formulaire', field('Configuration et paramètres d’exécution (JSON)'));
    const old = executions.find(item => item.id === '391bd5fe-e918-4b17-92a2-25b8894c858a' && item.sessionId === session?.id);
    if (old) {
      await open(`${library}?run=${old.id}`);
      const execution = page.locator('article').filter({ has: link('Configuration') }).last();
      await summary(/^Notes, hypothèses et annotations/, execution).click();
      await field('Titre', execution).fill('S29 — Démonstration de renommage · ancien essai S10 en navettes');
      await buttons('Enregistrer les métadonnées', execution).click();
      await visible(page.getByRole('heading', { name: /S29 — Démonstration de renommage/ }));
      await frame(row.id, '05-execution-renommee', 'Exécution de démonstration renommée', field('Titre', execution));
      row.results.push({ renamed: old.id, title: 'S29 — Démonstration de renommage · ancien essai S10 en navettes' });
    }
    row.steps.push('Dans la bibliothèque, ouvrir une exécution. Utiliser « Configuration », « Exporter sans annotations privées », puis « Importer une archive ». Utiliser « Dupliquer la configuration » pour obtenir un brouillon. Sur une exécution, déplier « Notes, hypothèses et annotations », renseigner « Titre » puis « Enregistrer les métadonnées ».');
    row.controls = await inventory();
  });
  await scenario('S30', 'strategies', async row => {
    await open(history + '?atelier=1');
    await visible(page.getByRole('heading', { name: 'Atelier pêche et décisions' }));
    const profileOptions = await field('Profil').locator('option').evaluateAll(options => options.map(o => ({ value: o.value, label: o.text })));
    const profiles = profileOptions.map(x => x.label);
    row.results.push({ profiles });
    await frame(row.id, '01-profils', 'Choix des profils de décision', field('Profil'));
    const launched = buttons('Lancer la simulation');
    try {
      const result = await postFromUI('/api/v2/guiers-atelier/run', () => launched.click(), 65000);
      row.results.push({ elapsedMs: result.elapsedMs, decisions: result.data.choice?.decisions?.length });
      await frame(row.id, '02-decision-native', 'Résultat du profil de décision courant', launched);
    } catch (error) {
      row.results.push({ diagnostic: String(error.message) });
      await frame(row.id, '02-diagnostic-calcul', 'Diagnostic natif affiché dans le parcours réflexif', launched);
    }
    for (const value of ['zone', 'memoire', 'anticipation']) {
      const profile = profileOptions.find(option => option.value === value);
      if (!profile) continue;
      await field('Profil').selectOption(value);
      try {
        const result = await postFromUI('/api/v2/guiers-atelier/run', () => launched.click(), 65000);
        const choice = result.data.choice;
        row.results.push({ profile: profile.label, variant: result.payload.variant, elapsedMs: result.elapsedMs,
          decisions: choice?.decisions?.length, choices: choice?.decisions?.slice(0, 8) });
        await h.write('configurations', `S30-${value}.json`, result.payload);
        const panel = page.locator('[data-choice]').first();
        await frame(row.id, `profil-${value}`, `Résultat de simulation du profil ${profile.label}`,
          await panel.isVisible() ? panel : launched);
      } catch (error) {
        row.results.push({ profile: profile.label, diagnostic: String(error.message) });
        await frame(row.id, `diagnostic-${value}`, `Diagnostic du profil ${profile.label}`, launched);
      }
    }
    await field('Profil').selectOption('collectif');
    await buttons('Afficher le résultat historique 10C').click();
    await visible(page.getByText(/Résultat archivé · Runner historique 10C/));
    await field('Fiche du pêcheur').selectOption('1');
    await frame(row.id, '03-fiche-P002', 'Résultat historique 10C, fiche de P002', field('Fiche du pêcheur'));
    row.steps.push('Ouvrir « Atelier pêche et décisions ». Explorer « Profil » et « Variante ». Dans « Deux pêcheurs », cliquer « Afficher le résultat historique 10C », puis choisir P002 dans « Fiche du pêcheur ».');
    row.controls = await inventory();
    if (!row.results.some(item => item.decisions !== undefined)) throw new Error('Archive et fiche consultées. Calcul réflexif direct refusé, diagnostic conservé.');
  });
  await scenario('S31', 'economie', async row => {
    await open(history);
    await buttons('Économie de la pêche').click();
    await buttons('Comparer S0, S1 et S2').click();
    const economy = region('Économie de la pêche');
    const comparison = region('Comparaison économique');
    await field('Afficher les résultats', comparison).selectOption('perActive');
    await frame(row.id, '01-compte-par-actif', 'Comparaison par pirogue active', comparison.getByRole('table').first());
    await economy.getByTestId('guiers-economy-parameters').click();
    await field(/Prix du poisson/, economy).fill('3000');
    await buttons('Appliquer les hypothèses', economy).click();
    row.results.push({ table: await comparison.getByRole('table').innerText() });
    await frame(row.id, '02-prix-modifie', 'Prix hypothétique et comparaison économique', field(/Prix du poisson/, economy));
    row.steps.push('Ouvrir « Économie de la pêche », cliquer « Comparer S0, S1 et S2 ». Dans « Afficher les résultats », sélectionner la présentation par pirogue active. Dans les paramètres, saisir 3000 dans « Prix du poisson » et cliquer « Appliquer les hypothèses ».');
    row.controls = await inventory();
  });
}
