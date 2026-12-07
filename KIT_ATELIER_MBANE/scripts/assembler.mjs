import { access, copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { topics, limitations } from './parcours.mjs';

const kit = resolve(import.meta.dirname, '..');
const repo = process.env.IRRITATOR_ROOT ?? resolve(kit, '..');
const base = 'http://127.0.0.1:4430';
const logs = 'build-atelier-11h-1';
const names = {
  '01-accueil-niveau1': ['Accueil · niveau 1', 'Ouvrir la racine ou « Niveau 1 — Atelier actuel ». Éditeur DEVS et prise en main.'],
  '02-accueil-niveau2': ['Accueil · niveau 2', 'Depuis l’accueil, « Niveau 2 — Lac de Guiers ». Parcours territorial et modélisation.'],
  '03-graphe': ['Graphe', 'Depuis l’accueil, « Graphe ». Laboratoire de modèles et séries.'],
  '04-carte-historique': ['Carte de diffusion', 'Depuis l’accueil, « Carte de diffusion ». Cartographie H, paramètres, diffusion, navigation, pêche, réserves et économie.'],
  '05-atelier-decisions': ['Atelier pêche et décisions', 'Depuis la carte, « Atelier pêche et décisions », ou URL directe. Profils réflexifs, variantes, restitution et archives autonomes.'],
  '06-resolution': ['Résolution écologique', 'URL avec `resolution=H-500` ou lien vers les résolutions s’il est présent. Choisir maillage, mécanismes, carte et comparateur.'],
  '07-campagne': ['Campagne de pêche personnalisée', 'Depuis la carte, ouvrir le panneau de pêche et « Campagne de pêche personnalisée ». URL directe `campagne=1`.'],
  '08-ecologie': ['Configuration écologique du lac', 'Depuis la carte, « Configuration écologique du lac ». Stock initial, répartition, unités, croissance, diffusion, pêche.'],
  '09-pression': ['Réserves et pressions', 'Depuis la configuration écologique, ouvrir « Gestion des réserves ». L’URL `pression=1` ouvre le parcours écologique avec pêche.'],
  '10-interactif': ['Simulation interactive et instantanés', 'Depuis la bibliothèque, « Simulation interactive et archives des interventions ». URL directe `interactive=1`.'],
  '11-bibliotheque': ['Bibliothèque des expériences', 'Depuis le parcours Guiers, ouvrir « Bibliothèque des expériences », ou saisir l’URL. Catalogue, sessions, exécutions, exports et comparaisons.'],
  '13-carte-autonome-10d': ['Carte autonome 10D', 'Dans « Atelier pêche et décisions », déplier « Cartes autonomes des expériences historiques » et ouvrir « Changement de représentation · 10D ».'],
};
const groups = ['cartes', 'cartes-rejeu', 'pratiques', 'decisions', 'session', 'archives', 'reprise', 'finalisation', 'complements', 'derniers-controles', 'reflexif'];
const rows = {};
const pages = {};
const tries = {};
const external = new Set();
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const exists = path => access(path).then(() => true).catch(() => false);
const resultPath = file => resolve(kit, 'resultats', file);
const render = (file, content) => writeFile(resolve(kit, file), content.trimEnd() + '\n', 'utf8');
const number = val => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 }).format(val);
const clean = value => String(value ?? '').replaceAll('|', '\\|').replace(/\s*\r?\n\s*/g, ' ↵ ');
const seconds = ms => ms === undefined ? '—' : `${number(ms / 1000)} s`;
const shotLink = file => `[${file.split('/').at(-1)}](${file})`;
const rank = { bloqué: 0, partiel: 1, exécuté: 2 };

for (const group of groups) {
  const file = resultPath(group + '.json');
  if (!await exists(file)) continue;
  const data = await read(file);
  Object.assign(pages, data.pages);
  for (const url of data.external) external.add(url);
  for (const [id, row] of Object.entries(data.scenarios)) {
    (tries[id] ??= []).push({ group, status: row.state, error: row.error });
    if (!rows[id] || rank[row.state] >= rank[rows[id].state]) rows[id] = { ...row, evidence: group + '.json' };
  }
}
const standalone = resolve(repo, logs, 'mbane-10f/archive-10d.png');
if (await exists(standalone)) {
  const file = 'captures/pages/PAGE-13-carte-autonome-10d.png';
  const url = base + '/guiers-atelier-archives/carte-10d.html';
  await copyFile(standalone, resolve(kit, file));
  pages['13-carte-autonome-10d'] = { url, shot: { file, url, description: 'Carte autonome 10D ouverte avec les appels à l’API bloqués' },
    controls: { items: [] } };
}

async function stockCapture(regex, original, id, renamed, description) {
  const folder = resolve(repo, logs, 'mbane-stock');
  if (!await exists(folder) || !rows[id]) return;
  const path = (await readdir(folder)).find(item => regex.test(item));
  if (!path || !await exists(resolve(folder, path, original))) return;
  const output = `captures/${rows[id].folder}/${id}-${renamed}.png`;
  await mkdir(resolve(kit, 'captures', rows[id].folder), { recursive: true });
  await copyFile(resolve(folder, path, original), resolve(kit, output));
  rows[id].captures.push({ file: output, description, url: base + '/guiers-natif' });
}
await stockCapture(/11B-bureau-1366/, '11b-projection-1366x768.png', 'S01', 'projection-1366x768', 'Projection 11B sur écran portable et vidéoprojecteur');
await stockCapture(/11B-bureau-2560/, '11b-projection-2560x1440.png', 'S01', 'projection-2560x1440', 'Projection 11B en grande résolution');
await stockCapture(/11C-bureau-1920/, '11c-projection-1920x1080.png', 'S05', 'lecture-ecologique-1920x1080', 'Lecteur écologique du parcours historique, test 11C avec pêche');
for (const [file, label] of [
  ['01-pirogue-vers-le-filet.png', 'Navigation vers le filet'],
  ['02-filet-actif.png', 'Filet actif à la pose'],
  ['03-pirogue-absente.png', 'Filet immergé pendant l’absence de la pirogue'],
  ['04-releve.png', 'État « Maintenu après relève » dans le lecteur'],
  ['06-fiche-filet.png', 'Fiche du filet et accès aux opérations'],
]) await stockCapture(/guiers-fishing-restitue/, file, 'S06', 'lecteur-historique-' + file.slice(0, -4), label + ' · témoin historique distinct de la campagne S06');
await stockCapture(/guiers-9a-compare/, '02-registre-scientifique.png', 'S31', 'registre-scientifique', 'Détail du registre d’économie, parcours scientifique');

const measures = [];
const scanReport = suite => {
  for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) measures.push({
    title: spec.title, status: test.status, durationMs: test.results[0]?.duration,
    diagnostic: test.results[0]?.error?.message?.replace(/\x1b\[[0-9;]*m/g, '').slice(0, 850),
  });
  for (const child of suite.suites ?? []) scanReport(child);
};
for (const report of ['mbane-playwright.json', 'mbane-playwright-final.json']) {
  const stockReport = resolve(repo, logs, report);
  if (await exists(stockReport)) for (const suite of (await read(stockReport)).suites) scanReport(suite);
}
await render('resultats/qualification-bureau.json', JSON.stringify({ tests: measures, requestsExternesBloquees: [...external] }, null, 2));

const examples = {
  S01: [['Carte de diffusion', 'H historique, villages et zones de Typha cochés'], ['Population', 'C0000']],
  S02: [['Résolution du modèle écologique', 'H-1000, H-500, H-250, H-100, H-50']],
  S03: [['Nom du port', 'Port candidat · démo Mbane'], ['Village associé', 'Mbane'], ['Type de port', 'Débarquement']],
  S04: [['Distribution spatiale', 'Densité uniforme, Concentration au nord, Poids définis manuellement'], ['Biomasse initiale totale', '3 493,759238 kg pour comparer les cartes'], ['Population aquatique', 'C0198'], ['Poids relatif', '5'], ['Biomasse initiale totale', '4 000 kg pour la variation du total']],
  S05: [['Résolution du modèle écologique', 'H-1000'], ['Horizon (j)', 7], ['Pêche témoin', 'Décochée'], ['Croissance / Diffusion', 'Activée / désactivée, désactivée / activée, puis activée / activée']],
  S22: [['Identifiants des pirogues', 'P001 pour suspendre et réactiver'], ['Activité future', 'Suspendre des pirogues, puis Réactiver des pirogues'], ['Nouveau départ (j)', 'Départ affiché + 1/24 de jour si le cycle est compatible']],
  S23: [['Horizon initial (j)', '2'], ['Nouvel horizon (j)', '7 puis 14'], ['Date cible (j)', '2, puis 7 et 14']],
  S24: [['Date cible (j)', '0,75 à la sauvegarde puis 2 après reprise']],
  S25: [['Date cible (j)', '0,75 puis 3'], ['Pression (%)', '50 pour B'], ['Identifiants des pirogues', 'P001 pour C']],
  S26: [['Résolution du modèle écologique', 'H-1000, H-500, H-250'], ['Horizon (j)', 2], ['Diffusion', 'Décochée']],
  S27: [['Date simulée', 'Dernière date du résultat'], ['Rechercher une pirogue', 'P99 ou P999 selon la liste du lecteur']],
  S28: [['Titre de la session', 'Atelier Mbane — Démonstrations'], ['Lieu', 'Mbane'], ['Nature', 'Parole rapportée ou Observation du chercheur'], ['Sujet', 'Question, Proposition, Observation du résultat, Désaccord, Décision, Question ouverte']],
  S30: [['Profil', 'Deux pêcheurs pour l’archive 10C'], ['Fiche du pêcheur', 'P002']],
  S31: [['Afficher les résultats', 'Par pirogue active'], ['Prix du poisson · FCFA/kg', 3000]],
};
const extraSteps = {
  S01: ['Depuis l’accueil, cliquer « Carte de diffusion ». Les points X1 à X4 sont des accès expérimentaux des parcours de pêche. Ouvrir S03 pour afficher un port candidat.'],
  S04: ['Cliquer « Configuration écologique du lac ». Pour la version nord, sélectionner « Concentration au nord ». Pour la version uniforme, sélectionner « Densité uniforme ».'],
  S06: ['Pour suivre la navigation et les opérations sur la carte historique, cocher « Activités de pêche et filets », cliquer « Simuler la pêche », puis utiliser « Instant de pêche ». Dans « Fiche de filet », ouvrir « Détails scientifiques du filet » pour accéder aux boutons de saut aux opérations. Les images « lecteur historique » proviennent de ce témoin distinct.'],
  S07: ['Dans « Calendrier de la flotte », lire les rangées « Relève » à +24 h, +48 h et +72 h puis « Retrait » à +96 h. Les transferts par opération sont répertoriés dans les résultats.'],
  S08: ['« Rester sur le site jusqu’au retrait » est cochée dans le second essai. Dans le calendrier, contrôler le même filet physique F001 et les identifiants d’instance par cycle.'],
  S29: ['Pour un CSV global, cliquer « Bilan global CSV ». Pour une comparaison terminée, cliquer « Exporter la comparaison en CSV ».'],
};
const saveRules = {
  S01: 'Retrouver la carte à la même URL. Pour un port, utiliser le JSON de S03.',
  S02: 'Revenir à une carte en ouvrant la même URL avec la résolution choisie. Les captures conservent les cinq affichages.',
  S03: '« Enregistrer le port » conserve la fiche dans le navigateur. « Exporter les ports » crée un fichier de transfert.',
  S04: 'Les captures et les valeurs du formulaire conservent les exemples démontrés.',
  S05: 'Les trois requêtes et les indicateurs observés sont joints. Les résultats du comparateur en direct restent dans l’onglet.',
  S26: 'Garder les JSON de configuration et l’image du comparateur. Pour des archives, utiliser « Identifiants d’archives » puis « Comparer les archives ». ',
  S28: 'Les notes sont sauvegardées dans la session locale, séparément des exports publics des exécutions.',
  S29: 'Conserver le JSON, le CSV et le paquet d’archive de démonstration. Pour une sauvegarde du catalogue entier, voir le dépannage.',
  S30: 'Le parcours dispose de « Exporter configuration et résultat » et « Recharger un paquet 10F ». Le résultat historique 10C est embarqué dans la livraison.',
  S31: 'En mode scientifique, « Exporter l’évaluation et le registre (JSON) ». Le formulaire dispose de « Exporter les paramètres (JSON) ». ',
};
const campaignIds = new Set(Array.from({ length: 10 }, (_, i) => 'S' + String(i + 6).padStart(2, '0')));
const range = values => {
  const numbers = values.filter(value => Number.isFinite(value));
  if (!numbers.length) return '—';
  const low = Math.min(...numbers);
  const high = Math.max(...numbers);
  return low === high ? seconds(low) : seconds(low) + ' à ' + seconds(high);
};

function idsFor(row) {
  return [...new Map((row.results ?? []).filter(value => value.id && value.url).map(value => [value.id, value])).values()];
}
function configuration(id, row) {
  const input = [...(examples[id] ?? [])];
  const results = row.results ?? [];
  const configs = results.filter(x => x.config).map(x => x.config);
  if (configs.length) {
    for (const [key, label] of [
      ['title', 'Nom de la campagne'], ['boats', 'Nombre de pirogues'], ['active', 'Pirogues actives'],
      ['cycles', 'Cycles par pirogue active'], ['immersion', 'Immersion (h)'], ['haul', 'Relèves (h après pose, séparées par ;)'],
      ['length', 'Longueur du filet (km)'], ['speed', 'Vitesse de navigation (km/h)'], ['geometry', 'Géométrie commune'],
      ['end', 'Horizon de la campagne (j)'], ['stay', 'Rester sur le site jusqu’au retrait'],
    ]) {
      const values = [...new Set(configs.filter(x => key !== 'geometry' || x.strategy === 'fixed').map(x => x[key]))];
      if (values.length) input.push([label, values.map(x => x === true ? 'Cochée' : x === false ? 'Décochée' : x === '' ? 'Vide' : x).join(' / ')]);
    }
    input.push(['Départs répartis entre les ports', 'X1 · Point expérimental 1']);
    input.push(['Choix des destinations', configs[0].strategy === 'fixed' ? 'Destination fixe' : 'Répartition équilibrée']);
  }
  const reserve = results.find(x => 'all' in x);
  if (reserve) input.push(['Fermeture', 'Durée définie'], ['Début (jour simulé)', reserve.start], ['Durée (jours)', reserve.duration],
    ['Régime d’application', reserve.strict ? 'Régime strict' : 'Pression de pêche résiduelle'],
    ...(!reserve.strict ? [['Pression de pêche maintenue dans la réserve (%)', reserve.coefficient]] : []));
  if (id >= 'S20' && id <= 'S25') {
    const initial = results.find(x => x.action === 'Initialiser');
    if (initial && !input.some(([label]) => label === 'Horizon initial (j)')) input.push(['Horizon initial (j)', initial.horizon]);
    if (initial?.boats) input.push(['Pirogues de démonstration', initial.boats]);
  }
  if (!input.length) return 'Ouvrir le panneau indiqué et suivre les paramètres de la manipulation observée.';
  return ['| Champ exact dans l’interface | Valeur à renseigner |', '| --- | --- |', ...input.map(([a, b]) => `| ${clean(a)} | ${clean(b)} |`)].join('\n');
}

function campaignMetrics(values, id) {
  const rows = values.filter(x => x.summary || x.metrics || x.target?.ecology);
  if (!rows.length) return '';
  return ['| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...rows.map(x => {
      const m = Object.fromEntries((x.metrics ?? '').split('\n').flatMap((s, i, array) => i % 2 === 0 && array[i + 1] ? [[s, array[i + 1]]] : []));
      const ini = x.target?.ecology?.biomassKg;
      const summary = x.summary ?? {};
      const boatCount = x.config?.boats ?? summary.boats;
      const active = x.config?.active;
      const captures = summary.catchesKg;
      const metric = (key, alt) => m[key]?.replace(/ (kg|km·h)$/, '') ?? (alt === undefined ? '—' : number(alt));
      return `| ${clean(x.config?.title ?? x.title ?? (x.day === undefined ? 'Exécution' : 'J' + x.day))} | ${ini === undefined ? metric('Biomasse initiale') : number(ini)} | ${metric('Biomasse libre', summary.biomassKg)} | ${active ?? '—'} / ${boatCount ?? '—'} | ${summary.cycles ?? (x.config ? active * x.config.cycles : m['Cycles terminés'] ?? '—')} | ${metric('Captures cumulées', captures)} | ${metric('Effort nominal cumulé', summary.nominalKmHours)} / ${metric('Effort effectif cumulé', summary.effectiveKmHours)} | ${seconds(x.elapsedMs ?? x.calculationAndArchiveMs)} |`;
    })].join('\n');
}

function resultText(id, row) {
  const results = row.results ?? [];
  const out = [];
  if (row.state !== 'exécuté') out.push(row.state === 'partiel' ? 'Parcours partiel. Les preuves disponibles figurent ci-dessous.' : 'Parcours bloqué à l’étape indiquée.');
  if (row.error) out.push('Diagnostic de collecte ' + clean(row.error).slice(0, 460) + '.');
  if (id === 'S01') for (const x of results) out.push(`${x.populationPaths} éléments de population affichés. Villages visibles ${x.villages.join(', ')}.`);
  if (id === 'S02') out.push('| Résolution | Carte utilisable | Largeur de page |\n| --- | ---: | ---: |\n' +
    results.map(r => `| ${r.resolution} | ${seconds(r.mapReadyMs)} | ${r.pageWidth} px |`).join('\n'));
  if (id === 'S03') for (const x of results) out.push(`Port de démonstration exporté dans [${x.exported}](configurations/${x.exported}).`);
  if (id === 'S04') for (const x of results) out.push(`Réglages observés ${x.options.map(([, label]) => label).join(', ')}. Stock gardé à ${number(Number(x.biomass))} kg lors du changement de répartition.`);
  if (id === 'S09') out.push('Flottes générées ' + results.filter(x => x.generated).map(x => x.boats).join(', ') + '.');
  if (id === 'S12' && results.find(x => x.modes)) out.push('Modes observés ' + results.find(x => x.modes).modes.join(', ') + '.');
  if (id === 'S05' || id === 'S26') {
    out.push(['| Mode / maille | Profil diffusif | Horizon (j) | Quantum | Initial (kg) | Final (kg) | Capturé (kg) | Produit (kg) | Résidu (kg) | Calcul natif (ms) | Aller-retour mesuré |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...results.filter(x => x.table).map(x => '| ' + [x.tag ? x.tag + ' · ' + x.reference : x.reference, ...x.table.split('\t').slice(1), seconds(x.elapsedMs)].map(clean).join(' | ') + ' |')].join('\n'));
  }
  const metrics = campaignMetrics(results, id);
  if (metrics) out.push(metrics);
  if (id === 'S13') {
    out.push('| Pirogues actives | Captures totales (kg) | Captures / active (kg, quotient calculé) |\n| ---: | ---: | ---: |\n' +
      results.filter(x => x.summary).map(x => `| ${x.config.active} | ${number(x.summary.catchesKg)} | ${number(x.summary.catchesKg / x.config.active)} |`).join('\n'));
  }
  for (const x of results.filter(x => x.transfers?.length && ['S06', 'S07', 'S08'].includes(id))) {
    out.push(['| Opération | Pirogue | Jour simulé | Poissons transférés (kg) |', '| --- | --- | ---: | ---: |',
      ...x.transfers.map(t => `| ${t.kind === 'haul' ? 'Relève' : 'Retrait'} | ${t.boatId} | ${number(t.day)} | ${number(t.quantityKg)} |`)].join('\n'));
  }
  if (id === 'S18' || id === 'S19' || id === 'S31') for (const x of results.filter(x => x.table)) {
    const values = x.table.split('\n').map(line => line.split('\t'));
    out.push([values[0], values[0].map(() => '---'), ...values.slice(1)].map(line => '| ' + line.map(clean).join(' | ') + ' |').join('\n'));
  }
  if (id >= 'S20' && id <= 'S25') {
    out.push(['| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |',
      '| --- | ---: | ---: | ---: | ---: | ---: |',
      ...results.filter(x => x.day !== undefined).map(x => `| ${clean(x.action + (x.diagnostic ? ' · ' + x.diagnostic : ''))} | ${number(x.day)} | ${number(x.horizon)} | ${number(x.biomassKg)} | ${number(x.catchesKg)} | ${x.calculationMs ?? '—'} |`)].join('\n'));
  }
  for (const x of results.filter(x => x.diagnostic && !x.action)) out.push('Diagnostic observé ' + clean(x.diagnostic).slice(0, 500) + '.');
  if (id === 'S27') for (const x of results.filter(x => x.inspectedBoat)) out.push(`${x.summary.boats} pirogues · fiche ${x.inspectedBoat} · lecteur ouvert en ${seconds(x.readerMs)} · ${x.verification.objects} objets vérifiés.`);
  if (id === 'S27') out.push('Certains libellés de villages et d’accès expérimentaux se chevauchent dans la carte du lecteur. La fiche et le curseur restent accessibles en plein écran.');
  if (id === 'S28') for (const x of results.filter(x => x.retrouvé)) out.push('Note retrouvée « ' + x.retrouvé + ' ».');
  if (id === 'S29') for (const x of results) {
    if (x.comparisonId) out.push('Comparaison enregistrée sous `' + x.comparisonId + '` pour ' + x.executions.length + ' exécutions.');
    if (x.imported) out.push('Archive réimportée sous `' + x.imported + '`. Voir les exports CSV dans `resultats/`.');
    if (x.renamed) out.push('Exécution `' + x.renamed + '` renommée « ' + x.title + ' ».');
  }
  if (id === 'S30') {
    const profiles = results.find(x => x.profiles)?.profiles;
    if (profiles) out.push('Profils affichés ' + profiles.join(', ') + '.');
    for (const x of results.filter(x => x.decisions !== undefined)) out.push(`${x.profile ?? 'Profil courant'}${x.variant ? ' · ' + x.variant : ''} · ${x.decisions} décisions restituées en ${seconds(x.elapsedMs)}.`);
  }
  for (const x of idsFor(row)) out.push(`[Consulter ${x.id}](${x.url})` + (x.summary?.horizonDays ? ` · ${x.summary.horizonDays} jours` : '') + '.');
  const nativeIds = [...new Set(results.map(x => x.nativeId).filter(Boolean))];
  if (nativeIds.length) out.push('Identifiants de calcul direct ' + nativeIds.map(id => '`' + id + '`').join(', ') + '.');
  if (row.evidence) out.push(`[Mesures et preuves structurées](resultats/${row.evidence}).`);
  return out.filter(Boolean).join('\n\n') || 'Aucune preuve d’exécution dans la collecte.';
}

const scenarios = topics.map(([title, path, minutes, question, objective, show, ...questions], i) => {
  const id = 'S' + String(i + 1).padStart(2, '0');
  const row = rows[id] ?? { state: 'non exécuté', results: [], captures: [], steps: [] };
  return { title, path, minutes, question, objective, show, questions, id, row };
});

function guidance({ id, row, title, path, minutes, question, objective, show, questions }) {
  const actions = [...(extraSteps[id] ?? []), ...row.steps.map(step => id === 'S30' ? step.replace('« Collectif »', '« Deux pêcheurs »') : step)];
  if (campaignIds.has(id) && id !== 'S09') {
    actions.unshift('Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique.');
    actions.push('Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ».');
    actions.push(id >= 'S10' && id <= 'S13' ? 'Cliquer « Exécuter et archiver ». La bibliothèque ouvre le résultat à la fin de l’exécution.' :
      'Cliquer « Lancer la campagne ». Utiliser « Jour de lecture de la campagne » et ouvrir « Captures par pirogue et par propriétaire ».');
  }
  return [
    `### ${id} — ${title}`,
    '#### Question à poser aux pêcheurs', question,
    '#### Objectif', objective,
    '#### Page à ouvrir', `[Ouvrir la page](${base + path}) · \`${base + path}\``,
    '#### Configuration à renseigner', configuration(id, row),
    '#### Étapes de manipulation', actions.map((step, i) => {
      const categories = [
        [/export|sauvegard|archiv|enregistr|import/i, /export|archive|journal|reimport|instantane|session|registre|archive/i],
        [/conflit|valid|générer/i, /apercu|conflit|validee|decision|flotte/i],
        [/pause|suspend|reprendre/i, /pause|suspend|restaur|chronologie|date-cible/i],
        [/lancer|lire|lecture|comparer|résultat/i, /resultat|comparaison|lecture|fiche|archive/i],
        [/plein écran/i, /plein-ecran|projection/i],
      ];
      const category = categories.find(([pattern]) => pattern.test(step));
      const shot = (category && row.captures.find(shot => category[1].test(shot.file.split('/').at(-1)))) ??
        row.captures.find(shot => !shot.file.endsWith('incident.png'));
      return `${i + 1}. ${step}${shot ? ' À l’écran, ' + shot.description.charAt(0).toLowerCase() + shot.description.slice(1) + '. ' + shotLink(shot.file) : ''}`;
    }).join('\n') || 'Consulter le diagnostic de collecte.',
    row.captures.length ? ['| Repère | Écran attendu et capture |', '| ---: | --- |', ...row.captures.map((s, i) =>
      `| ${i + 1} | ${clean(s.description)} · ${shotLink(s.file)} |`)].join('\n') : '',
    '#### Résultats réellement obtenus', resultText(id, row), limitations[id] || '',
    '#### Ce qu’il faut montrer aux pêcheurs', show,
    '#### Questions à poser après la simulation', questions.map(s => '- ' + s).join('\n'),
    '#### Sauvegarde', saveRules[id] ?? (id >= 'S20' && id <= 'S25'
      ? 'Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.'
      : 'Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.'),
    '#### Durée pratique', `Prévoir ${minutes} min avec discussion. Rejeu automatisé total mesuré ${seconds(row.totalMs)}.`,
    '| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |\n| ---: | ---: | ---: |\n| ' +
      [range(row.results.map(x => x.configMs ?? x.setupMs)),
       range(row.results.map(x => x.calculationAndArchiveMs ?? x.elapsedMs)),
       range(row.results.map(x => x.displayMs ?? x.readerMs))].join(' | ') + ' |',
  ].filter(Boolean).join('\n\n');
}

const overview = ['| Écran | URL observée | Accès et objectif | Capture générale |', '| --- | --- | --- | --- |',
  ...Object.entries(pages).map(([key, value]) => `| ${names[key]?.[0] ?? key} | [Ouvrir](${value.url}) | ${names[key]?.[1] ?? ''} | ${shotLink(value.shot.file)} |`),
].join('\n');
const internalRoutes = 'Les URL `?resolution=H-1000`, `?resolution=H-500`, `?resolution=H-250`, `?resolution=H-100` et `?resolution=H-50` ouvrent la carte multirésolution. Ajouter `#comparaison` pour atteindre le tableau, ou `&comparaison=ID1,ID2#comparaison` après avoir identifié les archives. Une exécution archivée se rouvre par `/guiers-natif/experiences?run=ID`. Une session interactive se rouvre par `/guiers-natif?interactive=1&session=ID`. Les liens relevés figurent auprès des scénarios.';
const workshops = `
| Parcours | Ordre et temps | À préparer | À faire en direct |
| --- | --- | --- | --- |
| 30 minutes | S01 5 min · S04 5 min · S06 5 min · S10/S11 7 min · S18 5 min · S28 3 min | Ouvrir S10 et S11, garder la comparaison des pressions et la session Mbane disponibles. | Repérer les lieux, changer la répartition, lire une sortie, recueillir une proposition. |
| 1 heure | S01/S02 8 min · S04/S05 10 min · S06/S07 10 min · S10/S11/S12 12 min · S20/S21 12 min · S28/S29 8 min | Précharger les trois campagnes et les captures de la relève. Garder un instantané prêt à rouvrir si la mémoire disponible baisse. | Comparer les secteurs et appliquer une proposition de pression en cours de calcul. |
| 2 heures | S01/S02/S03 14 min · S04/S05 13 min · S06/S07/S08 18 min · S09/S10/S11/S12/S13 22 min · S16/S17/S18/S19 20 min · S20–S25 21 min · S27/S28/S29 12 min | Préparer les comparaisons, les grandes archives et la session de notes. Choisir selon les pratiques discutées. | Repérer les secteurs, expliquer le calendrier, discuter une règle, essayer une variante et sauvegarder la proposition. |

Pour le parcours court, demander où se trouvent les lieux familiers, ce qui change quand les pirogues se répartissent et quelle règle le groupe voudrait essayer. Sur une heure, ajouter la question du moment de la relève. Sur deux heures, demander aux participants de décrire leurs choix de départ et ce qu’ils voudraient observer avant de retenir une règle.
`;
const matrix = ['| Scénario | Exécuté | Captures disponibles | Résultat disponible | Limitation éventuelle |',
  '| --- | --- | ---: | --- | --- |', ...scenarios.map(({ id, title, row }) =>
    `| ${id} · ${title} | ${row.state} | ${row.captures.length} | ${row.results.length ? 'Oui' : '—'} | ${clean(row.state === 'exécuté' ? limitations[id] ?? '—' : row.error?.split('\n')[0] ?? '—').slice(0, 230)} |`)].join('\n');

await render('GUIDE_SOURCE_ATELIER_MBANE.md', `# Guide source pour l’atelier participatif de Mbane

Collecte réalisée sous Windows dans Chrome Desktop, principalement à 1920 × 1080. Branche \`atelier01\`, révision \`c3dfe97e\` (11H1.1.1) et état de travail préexistant compilé dans une session de service Mbane. Voir le [contrôle de livraison](resultats/controle-livraison.json) pour l’empreinte, les journaux et la disponibilité.

L’atelier précédent occupe 4420 et 4421. Les démonstrations Mbane utilisent le frontend **4430** et l’API **4431**, avec un dossier de données distinct. Ouvrir la [Carte de diffusion](${base}/guiers-natif) et la [Bibliothèque des expériences](${base}/guiers-natif/experiences). Dans « Session courante », choisir « Atelier Mbane — Démonstrations ». Les campagnes préparées s’ouvrent directement par leurs liens.

## Démarrage

Depuis \`D:\\these\\irritator\`, lancer \`./KIT_ATELIER_MBANE/scripts/atelier-mbane.ps1 -Action Demarrer\` si les services sont arrêtés. Le [dépannage](DEPANNAGE_ATELIER.md) détaille les commandes de disponibilité, de vérification, d’arrêt et de redémarrage. Les grandes archives restent dans le stockage de travail local.

## Pages, URL et commandes

${overview}

${internalRoutes}

Voir l’[inventaire des commandes](INVENTAIRE_INTERFACE.md), l’[index des images](INDEX_CAPTURES.md), les [résultats](RESULTATS_SCENARIOS.md) et les [questions participatives](QUESTIONS_ATELIER_MBANE.md).

## Scénarios préparés

${scenarios.map(guidance).join('\n\n')}

## Parcours de 30 minutes, 1 heure et 2 heures

${workshops}

## Sauvegarde et préparation hors connexion

Voir le [dépannage de l’atelier](DEPANNAGE_ATELIER.md) et le dossier \`configurations/\`. Les ressources cartographiques, la simulation native, les archives et les instantanés de démonstration utilisent les services locaux. Le contrôle des navigateurs et des requêtes est dans [qualification-bureau.json](resultats/qualification-bureau.json). Préparer une copie du stockage Mbane en plus du ZIP si l’atelier se tient sur un autre poste.

## Rejouer la collecte

Avec les services Mbane actifs et Chrome installé, depuis la racine du projet, lancer \`./build-guiers-tools/node.exe KIT_ATELIER_MBANE/scripts/collecte.mjs S01 S02 S03 S04\`. Remplacer les identifiants pour rejouer d’autres scénarios. La collecte crée ses expériences dans le stockage Mbane. Pour les grandes archives, \`preparer-archives.mjs\` recopie seulement les trois témoins documentés depuis l’API locale précédente. \`assembler.mjs\` reconstruit les documents à partir des relevés en JSON. Le ZIP contient les scripts, les requêtes utilisées et une archive compacte de réimport, ainsi que les résumés des grandes archives.

## Tableau de vérification

${matrix}`);

await render('RESULTATS_SCENARIOS.md', `# Résultats observés

Les temps de calcul natifs sont indiqués quand l’application les publie. Les autres durées proviennent des échanges avec le service local, de l’archivage ou de l’affichage. Les captures affichées sont des quantités de poissons, les liens PNG sont des preuves visuelles. Les fichiers JSON conservent les valeurs et diagnostics récoltés.

${matrix}

${scenarios.map(({ id, title, row }) => `## ${id} — ${title}\n\n${resultText(id, row)}\n\n${row.captures.map(s => shotLink(s.file)).join(' · ')}`).join('\n\n')}`);

const action = row => ({
  'button': 'Lancer l’action indiquée', 'summary': 'Ouvrir ou replier le panneau', 'select': 'Choisir une option',
  'input / checkbox': 'Cocher ou décocher', 'input / radio': 'Activer ce mode', 'input / range': 'Déplacer le curseur',
  'input / file': 'Sélectionner un fichier local', 'input / number': 'Saisir une valeur numérique',
  'input / text': 'Saisir le texte', 'input / search': 'Rechercher', 'textarea': 'Renseigner le texte',
  'input / date': 'Renseigner la date', 'fieldset': 'Accéder au groupe de paramètres',
  'a': 'Ouvrir le lien ou télécharger le fichier', 'h1': 'Identifier la page', 'h2': 'Repérer la section',
  'h3': 'Repérer le panneau', 'div': 'Lire le message affiché', 'p': 'Lire le message affiché',
})[row.type] ?? 'Consulter le contrôle affiché';
function controlTable(items) {
  return ['| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |', '| --- | --- | --- | --- | --- | --- |',
    ...items.map((item, i) => `| ${i + 1} | ${clean(item.label)} | ${item.type} | ${action(item)} | ${clean(item.place)} | ${item.disabled ? 'Désactivé à cette étape. ' : ''}${Array.isArray(item.value) ? clean(item.value.join(' · ')) : clean(item.value ?? '')} |`)].join('\n');
}
await render('INVENTAIRE_INTERFACE.md', `# Inventaire des commandes observées

${overview}

${internalRoutes}

Les tableaux proviennent des commandes affichées dans Chrome et des panneaux ouverts au cours de la collecte. Les fichiers JSON conservent aussi l’état désactivé observé. Une liste dynamique peut dépasser les premières options relevées.

${Object.entries(pages).map(([key, value]) => `## ${names[key]?.[0] ?? key}\n\n${value.controls.items.length ? controlTable(value.controls.items) : 'Carte d’archive autonome. Voir la capture du test hors API.'}`).join('\n\n')}

## Contrôles après configuration ou calcul

${scenarios.filter(s => s.row.controls?.items).map(({ id, title, row }) =>
  `### ${id} — ${title}\n\n${controlTable(row.controls.items.filter(item => !['h1', 'h2', 'h3'].includes(item.type)))}`).join('\n\n')}

## Commandes clavier et conditions de déclenchement

| Emplacement | Commande | Effet |
| --- | --- | --- |
| Carte focalisée | Flèches, +, −, Home ou « Recentrer le lac » | Déplacer, zoomer ou recentrer selon le parcours. |
| Plein écran | Échap ou « Quitter le plein écran · Carte » | Revenir à la page et retrouver les commandes. |
| Carte de placement | Flèches et Entrée, Échap | Déplacer puis valider, ou interrompre la saisie. |
| Bouton focalisé | Entrée | Activer la commande. |
| Lecteur d’archive focalisé | Flèches gauche/droite et Espace | Avancer ou reculer d’une observation, suspendre ou reprendre la lecture. |
| « Date simulée » | Home / End | Atteindre le début ou la dernière date. |
| « Lancer la campagne » ou « Exécuter et archiver » | Aperçu valide et configuration courante | Une modification exige « Valider et afficher l’aperçu ». |
| « Examiner les conflits » | Session initialisée et choix d’une action | Affiche le verdict du moteur. |
| « Appliquer la décision » | Validation compatible et justification renseignée | Inscrit l’intervention dans « Chronologie ». |
| « Comparer la sélection » | Au moins deux résultats complets | Enregistre une comparaison dans le catalogue. |

Les diagnostics réellement capturés figurent dans [Résultats des scénarios](RESULTATS_SCENARIOS.md) et le [dépannage](DEPANNAGE_ATELIER.md).`);

await render('QUESTIONS_ATELIER_MBANE.md', `# Questions pour l’atelier de Mbane

Laisser chaque personne décrire sa pratique avant de faire varier un réglage. Demander des lieux, moments et gestes concrets et garder une trace séparée des propositions qui diffèrent.

${scenarios.map(({ id, title, question, questions }) => `## ${id} — ${title}\n\n- ${[question, ...questions].join('\n- ')}`).join('\n\n')}

## Choisir la durée de l’atelier

${workshops}`);

const used = new Set();
const index = ['# Index des captures', '', '| Parcours | Image | Étape ou contenu | Page observée |', '| --- | --- | --- | --- |'];
for (const page of Object.values(pages)) {
  used.add(page.shot.file);
  index.push(`| Inventaire | ${shotLink(page.shot.file)} | ${clean(page.shot.description)} | [Page](${page.url}) |`);
}
for (const { id, row } of scenarios) for (const shot of row.captures) {
  used.add(shot.file);
  index.push(`| ${id} | ${shotLink(shot.file)} | ${clean(shot.description)} | [Page](${shot.url}) |`);
}
const finalShot = 'captures/pages/PAGE-12-controle-natif-final.png';
if (await exists(resolve(kit, finalShot))) {
  used.add(finalShot);
  index.push(`| Contrôle final | ${shotLink(finalShot)} | Témoin natif après réouverture de Chrome | [Page](${base}/guiers-natif?resolution=H-1000) |`);
}
for (const shot of used) if (!await exists(resolve(kit, shot))) throw new Error('Image référencée absente · ' + shot);
const extras = (await readdir(resolve(kit, 'captures'), { recursive: true }))
  .filter(file => file.endsWith('.png')).map(file => 'captures/' + file.replaceAll('\\', '/')).filter(file => !used.has(file));
if (extras.length) {
  index.push('', '## Rejeux et diagnostics supplémentaires', '', 'Les images ci-dessous documentent des essais intermédiaires ou complètent le parcours principal.', '');
  for (const file of extras) index.push('- ' + shotLink(file));
}
await render('INDEX_CAPTURES.md', index.join('\n'));
await render('resultats/tableau-verification.md', '# Tableau de vérification\n\n' + matrix);
await render('resultats/rejeux-et-diagnostics.json', JSON.stringify(tries, null, 2));
console.log(`${scenarios.length} scénarios · ${used.size} captures indexées · ${extras.length} captures de rejeu`);
