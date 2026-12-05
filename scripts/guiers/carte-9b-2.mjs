import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const modelSelection = process.argv.includes('--10d');
const interactions = process.argv.includes('--10c');
const persistence = modelSelection || interactions || process.argv.includes('--10b-p');
const redistribution = persistence || process.argv.includes('--10b');
const comparison = redistribution || process.argv.includes('--10a');
const anticipation = comparison || process.argv.includes('--anticipation');
const learning = anticipation || process.argv.includes('--learning');
const increment = modelSelection ? '10d' : interactions ? '10c' : persistence ? '10b-p' : redistribution ? '10b' : comparison ? '10a' :
  anticipation ? '9b-4' : learning ? '9b-3' : '9b-2';
const out = resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'build-graphe-' + increment);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const root = file => read(new URL('../../' + file, import.meta.url));
const results = resolve(out, interactions || modelSelection ? 'lac' : 'lac-' + increment);
const trials = modelSelection ? Object.keys(read(resolve(results, 'qualification-P2.json')).trials) : interactions
  ? ['simultane', 'decale', 'P3'].flatMap(kind => {
    const path = resolve(results, 'qualification-' + kind + '.json');
    return kind === 'P3' && !existsSync(path) ? [] : read(path).ids;
  })
  : comparison
  ? ['P2', 'P3'].flatMap(policy => Object.keys(read(resolve(results, 'qualification-' + policy + '.json')).trials))
  : [...new Set([...Object.keys(read(resolve(results, 'qualification.json'))),
    ...(anticipation ? [] : ['fermeture-temporaire'])])];
const reports = Object.fromEntries(trials.map(id => {
  if (interactions) {
    const { actors, effort, paired, free, endDay } = read(resolve(results, id + '-indicateurs.json'));
    const choices = Object.values(actors).flatMap(actor => actor.choices)
      .sort((a, b) => a.day - b.day || a.accountId.localeCompare(b.accountId));
    return [id, { actors, effort, paired, free, endDay, choices }];
  }
  const { choices, learning, free, witnessRequest } = read(resolve(results, id + '-bilan.json'));
  const indicators = persistence ? read(resolve(results, id + '-indicateurs.json')) : {};
  return [id, { choices, learning, memory: indicators.memory, modelSelection: indicators.modelSelection,
    ...(anticipation ? { free } : {}), endDay: witnessRequest.endDay }];
}));
const lake = root('web/apps/frontend/public/geography/lac-de-guiers.hydrolakes.geojson').features[0].geometry.coordinates;
const { geometries } = root('web/packages/contracts/guiers-fishing-geometries.json');
const { sites } = root('web/packages/contracts/guiers-navigation.json');
const zones = geometries.filter(g => ['G1', 'G2'].includes(g.id)).map(g => ({
  id: g.zoneId, line: g.coordinates, site: sites.find(s => s.id === g.siteId).coordinates,
}));
const data = JSON.stringify({ reports, lake, zones, base: sites.find(s => s.id === 'X1').coordinates }).replaceAll('<', '\\u003c');

writeFileSync(resolve(out, 'carte-' + increment + '.html'), `<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Choix des zones de pêche · Lac de Guiers</title>
<style>
  * { box-sizing: border-box }
  body { margin: 0; color: #1a2d30; background: #f5f7f4; font: 1rem/1.5 system-ui, sans-serif }
  main { max-width: 70rem; padding: 1.5rem; margin: auto }
  h1 { font-size: clamp(1.6rem, 3vw, 2.3rem); line-height: 1.2 }
  .filters { display: flex; flex-wrap: wrap; gap: .8rem 1.5rem; margin-bottom: 1.5rem }
  label { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 100%; gap: .3rem; font-weight: 600 }
  select { font: inherit; min-width: 0; max-width: 100%; padding: .45rem; border: 1px solid #809297; background: white; border-radius: .4rem }
  .view { display: grid; grid-template-columns: minmax(14rem, 1fr) minmax(0, 1.65fr); gap: 1.5rem }
  .panel, figure { padding: 1.15rem; margin: 0; border-radius: .8rem; background: white; border: 1px solid #d8e4e1 }
  canvas { width: 100%; height: auto; display: block }
  figcaption { color: #4a5e63; font-size: .9rem }
  section + figure { margin-top: 1rem }
  #memoryChart { max-width: 52rem }
  #programs { margin-top: 1.2rem }
  #anticipationChart { margin: .8rem 0 }
  #experience p { margin: .35rem 0 }
  #science { overflow-wrap: anywhere }
  table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: .9rem }
  th, td { padding: .45rem .35rem; text-align: left; border-bottom: 1px solid #d8e4e1; overflow-wrap: anywhere }
  thead th:first-child { width: 38% }
  dl { display: grid; grid-template-columns: 1fr auto; gap: .35rem .7rem }
  dd { margin: 0; font-variant-numeric: tabular-nums }
  @media (max-width: 48rem) { .view { grid-template-columns: 1fr } }
</style>
<main>
  <h1>Choix des zones de pêche au lac de Guiers</h1>
  <p>${modelSelection ? 'Suivez les sorties d’un pêcheur et comparez ce qu’il espérait ramener à sa pêche.' :
    interactions ? 'Les deux pêcheurs peuvent penser trouver beaucoup de poissons au même endroit. S’ils y pêchent tous les deux, il peut rester moins de poissons pour chacun.' :
    learning ? 'Suivez les sorties et l’évolution des poissons espérés pour chaque pirogue.' :
    'Campagnes du banc natif 9B.2. Les poissons espérés et les gains attendus sont des hypothèses expérimentales.'}</p>
  <div class="filters">
    <label>Campagne <select id="trial"></select></label>
    <label>Pirogue et date <select id="decision"></select></label>
    ${learning ? '<label>Mode <select id="mode"><option value="fisher">Pêcheur</option><option value="scientist">Scientifique</option></select></label>' : ''}
  </div>
  <div class="view">
    <figure>
      <canvas id="map" width="420" height="510" aria-label="Carte du lac avec la base et les deux zones candidates"></canvas>
      ${interactions ? '<label>Jour sur la carte <input id="mapDay" type="range" min="0" step="any"></label><p id="mapStatus" aria-live="polite"></p><figcaption>Les traits épais montrent les filets à l’eau et les pointillés indiquent les zones accessibles. Les symboles associent les pirogues à leur filet ou à leur base.</figcaption>' :
        '<figcaption>Le bleu-vert indique la zone choisie. Le brun indique une zone candidate.</figcaption>'}
    </figure>
    <section class="panel" aria-live="polite">
      <h2 id="choice"></h2>
      <p id="why"></p>
      <table><thead><tr><th scope="col">Estimation du cycle</th><th scope="col">A · Z1</th><th scope="col">B · Z2</th></tr></thead>
        <tbody id="forecasts"></tbody></table>
      ${anticipation ? '<section id="programs" hidden><h3>' + (comparison ? 'Sorties envisagées' : 'Si je pêche ici') +
        '</h3>' + (comparison ? '<p id="prospectiveModel"></p><p id="selectedProgram"></p>' : '') +
        (redistribution ? '<p id="movement" hidden></p>' : '') +
        '<p id="horizon"></p><table><thead><tr><th>Programme</th><th>Capture par cycle</th><th>Gain attendu</th></tr></thead><tbody id="candidates"></tbody></table><canvas id="anticipationChart" width="520" height="240" aria-label="Captures anticipées par cycle et capture effectivement ramenée au premier cycle"></canvas><p id="forecastError"></p>' +
        (redistribution ? '<details id="exchangeScience" hidden><summary>Hypothèses et bilans des stocks internes</summary><p id="exchangeParameters"></p><ul id="exchangeBalances"></ul></details>' : '') + '</section>' : ''}
      <h3>Résultats obtenus</h3>
      <dl id="realized"></dl>
      ${modelSelection ? '<section id="representations" hidden><h3>Comment j’imagine la pêche</h3><p id="activeModel"></p><p id="selectionReason"></p><table><thead><tr><th scope="col">Ce que je pense</th><th scope="col">Poissons espérés</th></tr></thead><tbody id="modelPredictions"></tbody></table><details id="modelScores" hidden><summary>Erreurs et scores</summary><p id="selectionParameters"></p><table><thead><tr><th>Modèle</th><th>Erreur absolue</th><th>Moyenne avant</th><th>Moyenne après</th></tr></thead><tbody id="modelErrors"></tbody></table><p id="selectionDates"></p></details></section>' : ''}
      ${learning ? '<section id="experience"><h3>Mon expérience</h3><div id="experienceLines"></div><p id="next"></p></section><section id="science" hidden><h3>Actualisation</h3><p id="formula"></p><p id="nativeUpdate"></p></section>' : ''}
    </section>
  </div>
  ${interactions ? '<section class="panel" id="fleetView"><h2>Comparer les pirogues</h2><p>Pour chaque pirogue, estimations à sa dernière occasion et résultat à son retour.</p><table><thead><tr id="fleetAccounts"></tr></thead><tbody id="fleet"></tbody></table><p id="paired" hidden></p></section>' : ''}
  ${learning ? '<figure id="history" hidden><canvas id="memoryChart" width="780" height="250" aria-label="Évolution des estimations par zone, en kilogrammes et par jour"></canvas><figcaption id="legend"></figcaption></figure>' : ''}
  ${anticipation ? '<figure id="biomass" hidden><canvas id="freeChart" width="780" height="240" aria-label="Biomasse libre du lac en kilogrammes par jour"></canvas><figcaption>' +
    (persistence ? 'Lac simulé · Biomasse libre (kg).' : 'Biomasse libre observée dans le lac (kg).') + '</figcaption></figure>' : ''}
</main>
<script type="application/json" id="data">${data}</script>
<script>
const get = id => document.getElementById(id);
const { reports, lake, zones, base } = JSON.parse(get('data').textContent);
const trial = get('trial'), decision = get('decision'), map = get('map');
const context = map.getContext('2d');
const rules = { P0: 'Zone habituelle', P1: 'Moins de kilomètres', P2: 'Plus de poissons espérés', P3: 'Meilleur gain attendu' };
const reasons = { ...rules, 'habit-unavailable': 'La zone habituelle est indisponible ou trop coûteuse',
  'gain-not-positive': 'Le gain attendu des sorties accessibles ne dépasse pas zéro',
  'no-admissible-zone': 'Aucune zone n’est accessible à cette date',
  'anticipation-base': 'La comparaison des programmes conduit à rester à la base',
  'anticipation-fallback': 'Une simulation a échoué, la pirogue reste à la base' };
const formatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const measure = (n, unit) => formatter.format(n) + ' ' + unit;
const scientific = () => get('mode')?.value === 'scientist';
const interactions = ${interactions};
const modelSelection = ${modelSelection};
const weight = n => scientific() ? String(n) + ' kg' : measure(n, 'kg');
const choiceName = row => row.selected === 'stay' ? 'Maintien à la base' : 'Zone ' + row.selected;
const xScale = Math.cos(16 * Math.PI / 180);
const points = lake.flat();
const west = Math.min(...points.map(p => p[0])), north = Math.max(...points.map(p => p[1]));
const east = Math.max(...points.map(p => p[0])), south = Math.min(...points.map(p => p[1]));
const scale = Math.min((map.width - 90) / ((east - west) * xScale), (map.height - 45) / (north - south));
const left = (map.width - (east - west) * xScale * scale) / 2;
const project = ([lon, lat]) => [left + (lon - west) * xScale * scale, 24 + (north - lat) * scale];
function path(line) {
  context.moveTo(...project(line[0]));
  for (const p of line.slice(1)) context.lineTo(...project(p));
}
function marker(position, label, color) {
  const [x, y] = project(position);
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, 5, 0, 2 * Math.PI);
  context.fill();
  context.font = 'bold 14px system-ui';
  context.fillText(label, x + 9, y - 7);
}
function draw(row, report) {
  context.clearRect(0, 0, map.width, map.height);
  context.beginPath();
  for (const ring of lake) { path(ring); context.closePath(); }
  context.fillStyle = '#dcebee';
  context.fill('evenodd');
  context.strokeStyle = '#7da2ae';
  context.lineWidth = 1;
  context.stroke();
  if (interactions) {
    drawActors(report, row);
    return;
  }
  marker(base, 'Base X1', '#263d48');
  row.alternatives.forEach(a => {
    const zone = zones.find(z => z.id === a.zone);
    const color = a.label === row.selected ? '#087963' : '#8b542e';
    context.beginPath();
    path(zone.line);
    context.strokeStyle = color;
    context.lineWidth = a.label === row.selected ? 5 : 3;
    context.stroke();
    marker(zone.site, a.label + ' · ' + zone.id, color);
  });
}
function drawActors(report, row) {
  const day = Number(get('mapDay').value);
  const colors = ['#087963', '#894021'];
  const active = report.effort.intervals.filter(i => i.start <= day && i.end > day);
  const [baseX, baseY] = project(base);
  context.fillStyle = '#263d48';
  context.beginPath();
  context.arc(baseX, baseY, 5, 0, 2 * Math.PI);
  context.fill();
  context.textAlign = 'right';
  context.font = 'bold 15px system-ui';
  context.fillText('Base X1', baseX - 12, baseY + 5);
  context.textAlign = 'left';
  for (const zone of zones) {
    const [x, y] = project(zone.site);
    context.fillText(zone.id, x - 30, y - 9);
  }
  Object.entries(report.actors).forEach(([id, actor], i) => {
    const immersed = active.find(a => a.accountId === id);
    const previous = report.choices.findLast(d => d.accountId === id && d.day <= row.day);
    for (const [zone, line] of Object.entries(actor.geometries)) {
      const a = previous?.alternatives.find(alt => alt.zone === zone);
      const available = !a || availability(a) === 'Accessible';
      const fishing = immersed?.zone === zone;
      const selected = a && previous.selected === a.label;
      context.beginPath();
      path(line);
      context.strokeStyle = available ? colors[i] : '#839093';
      context.globalAlpha = fishing || selected ? 1 : .55;
      context.lineWidth = fishing ? (i === 0 ? 8 : 4) : selected ? 4 : 2;
      context.setLineDash(fishing ? [] : [3, 3]);
      context.stroke();
      context.setLineDash([]);
      context.globalAlpha = 1;
    }
    const [x, y] = project(immersed ? actor.geometries[immersed.zone].at(-1) : base);
    context.beginPath();
    const dx = 38;
    const dy = i * 20 + 12;
    context.moveTo(x + dx - 9, y + dy + 2);
    context.lineTo(x + dx + 10, y + dy + 2);
    context.lineTo(x + dx + 5, y + dy + 8);
    context.lineTo(x + dx - 5, y + dy + 8);
    context.closePath();
    context.fillStyle = colors[i];
    context.fill();
    context.font = 'bold 15px system-ui';
    context.fillText(id.replace('compte/', ''), x + dx + 15, y + dy + 8);
  });
  const zonesText = zones.map(zone => {
    const ids = active.filter(a => a.zone === zone.id).map(a => a.accountId.replace('compte/', ''));
    return zone.id + ' · ' + (ids.length ? ids.join(', ') : 'aucun filet à l’eau');
  });
  get('mapStatus').textContent = 'J' + formatter.format(day) + ' · ' + zonesText.join(' | ');
}
function renderFleet(report, row) {
  const ids = Object.keys(report.actors);
  const latest = ids.map(id => report.choices.findLast(d => d.accountId === id && d.day <= row.day));
  const header = (label, scope) => {
    const th = document.createElement('th');
    th.scope = scope;
    th.textContent = label;
    return th;
  };
  get('fleetAccounts').replaceChildren(header('À la dernière occasion', 'col'),
    ...ids.map(id => header(id.replace('compte/', ''), 'col')));
  const metrics = [
    ['Zone choisie', d => d.alternatives.find(a => a.label === d.selected)?.zone ?? 'Base'],
    ['Espéré en Z1', d => measure(d.alternatives.find(a => a.zone === 'Z1').expectedKg, 'kg')],
    ['Espéré en Z2', d => measure(d.alternatives.find(a => a.zone === 'Z2').expectedKg, 'kg')],
    ['Poissons ramenés', d => measure(d.realized.recovered, 'kg')],
    ['Argent dépensé', d => measure(d.realized.expenses, 'FCFA')],
    ['Argent obtenu', d => measure(d.realized.received, 'FCFA')],
  ];
  get('fleet').replaceChildren(...metrics.map(([label, value]) => {
    const tr = document.createElement('tr');
    tr.append(header(label, 'row'));
    for (const last of latest) tr.insertCell().textContent = last ? value(last) : '—';
    return tr;
  }));
  const paired = get('paired');
  paired.hidden = !scientific();
  paired.textContent = 'Effet sur les captures à programme fixé, ensemble moins seul · ' +
    Object.entries(report.paired).map(([id, effect]) => id.replace('compte/', '') + ' ' +
      measure(effect.effectKg, 'kg')).join(' · ') + '. Temps de pêche en même temps ' +
    measure(report.effort.concurrentDays * 24, 'h') + '.';
}
function availability(a) {
  if (!a.institutionalAllowed) return 'Zone fermée';
  if (!a.boatAvailable) return 'Pirogue indisponible';
  if (!a.netAvailable) return 'Filet indisponible';
  if (!a.financiallyAllowed) return 'Argent insuffisant';
  return 'Accessible';
}
function render() {
  const report = reports[trial.value];
  const index = Number(decision.value);
  const row = report.choices[index];
  draw(row, report);
  if (interactions) renderFleet(report, row);
  const chosen = row.alternatives.find(a => a.label === row.selected);
  get('choice').textContent = chosen ? 'Zone choisie · ' + chosen.label + ' (' + chosen.zone + ')' : 'Maintien à la base';
  const rule = row.anticipation && chosen
    ? (row.anticipation.rule === 'capture' ? 'Plus de poissons anticipés' : 'Meilleur gain anticipé')
    : reasons[row.reason];
  get('why').textContent = rule + ' · Argent disponible ' + measure(row.cashBefore, 'FCFA');
  const entries = [
    ['Accès', availability],
    ['Distance prévue', a => measure(a.distanceKm, 'km')],
    ['Navigation prévue', a => measure(a.navigationHours, 'h')],
    ['Poissons espérés', a => weight(a.expectedKg)],
    ['Dépenses prévues', a => measure(a.estimatedCost, 'FCFA')],
    ['Gain attendu', a => measure(a.expectedGain, 'FCFA')],
  ];
  if (scientific()) entries.push(['Origine de l’estimation', a =>
    (a.estimateOrigin === 'persistent' ? 'Représentation du pêcheur' : a.estimateOrigin === 'learned' ? 'Apprise' : 'Déclarée') +
    (a.estimateProvenance ? ' · ' + a.estimateProvenance : '')]);
  get('forecasts').replaceChildren(...entries.map(([label, display]) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    tr.append(th);
    for (const alternative of row.alternatives) tr.insertCell().textContent = display(alternative);
    return tr;
  }));
  const actual = row.realized;
  get('realized').replaceChildren(...[
    ['Poissons ramenés', weight(actual.recovered)],
    ['Poissons vendus', measure(actual.sold, 'kg')],
    ['Argent obtenu', measure(actual.received, 'FCFA')],
    ['Dépenses', measure(actual.expenses, 'FCFA')],
    ['Gain de la pêche', measure(actual.received - actual.expenses, 'FCFA')],
    ['Argent restant', measure(row.cashAfter, 'FCFA')],
  ].flatMap(([term, value]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = term;
    dd.textContent = value;
    return [dt, dd];
  }));
  if (get('mode')) renderExperience(report, row, index);
  if (modelSelection) renderModelSelection(report, row);
  if (get('programs')) renderAnticipation(report, row);
  if ((interactions || modelSelection) && !scientific()) get('programs').hidden = true;
}
function renderModelSelection(report, row) {
  const descriptions = {
    M0: 'Je pense qu’il restera autant de poissons.',
    M1: 'Je pense qu’il y aura moins de poissons après mes sorties.',
    M2: 'Je pense que les poissons peuvent revenir d’une autre zone.',
  };
  const reasons = {
    initial: 'C’est l’idée que j’utilise au départ.',
    'insufficient-observations': 'J’attends d’avoir deux retours de pêche pour comparer mes idées.',
    'current-within-tolerance': 'Je garde mon idée. Aucune autre ne correspond mieux à mes retours précédents.',
    'lower-mae': 'J’ai changé d’idée. Celle-ci correspond mieux à ce que j’ai ramené les fois précédentes.',
  };
  const trace = row.modelSelection;
  const model = trace?.activeModel ?? row.anticipation.model;
  get('representations').hidden = false;
  get('activeModel').textContent = 'Mon idée à ce rendez-vous · ' + descriptions[model];
  get('selectionReason').textContent = trace ? reasons[trace.reason] : 'Je garde cette idée pendant toute la campagne.';
  const shown = trace?.representations ?? [{ model, predictionKg: row.alternatives.find(a => a.label === row.selected)?.expectedKg ?? null }];
  const formatWeight = value => value === null ? '—' : weight(value);
  const makeRow = (label, values, active = false) => {
    const tr = document.createElement('tr'), th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    if (active) tr.setAttribute('aria-current', 'true');
    tr.append(th);
    for (const value of values) tr.insertCell().textContent = formatWeight(value);
    return tr;
  };
  get('modelPredictions').replaceChildren(...shown.map(m => makeRow(descriptions[m.model], [m.predictionKg], m.model === model)));
  get('modelScores').hidden = !trace || !scientific();
  if (!trace) return;
  const metrics = report.modelSelection;
  const eta = trace.representations[1].zones.map(z => z.zone + ' ' + z.eta).join(' / ');
  get('selectionParameters').textContent = 'α = ' + metrics.alpha + ' · γ = ' + metrics.redistribution.gamma + ' · η ' + eta +
    ' · Retours communs avant / après ' + trace.observationCountBefore + ' / ' + trace.observationCountAfter +
    ' · Tolérance des scores ' + metrics.scoreToleranceKg + ' kg';
  get('modelErrors').replaceChildren(...shown.map(m => makeRow(m.model,
    [m.absoluteErrorKg, m.maeBeforeKg, m.maeAfterKg], m.model === model)));
  const cycle = trace.cycle;
  get('selectionDates').textContent = cycle ? 'Prévisions à J' + cycle.predictionDay + ' au micro-pas ' + cycle.predictionMicrostep +
    ' · Départ au micro-pas ' + cycle.departureMicrostep + ' · Retour prévu à J' + cycle.plannedReturnDay : '';
}
function renderAnticipation(report, row) {
  const forecast = row.anticipation;
  get('programs').hidden = !forecast;
  get('biomass').hidden = !scientific();
  if (scientific()) {
    const points = report.free;
    drawSeries(get('freeChart'), [{ points, color: '${persistence ? '#284c88' : '#087963'}', label: 'Biomasse libre' }],
      'Jour', 'kg', Math.max(...points.map(p => p[0])), false);
  }
  if (!forecast) return;
  const name = candidate => {
    if (!forecast.model && candidate.program === 'stay') return 'Base';
    const actions = candidate.program.includes('-') ? candidate.program.split('-') :
      Array(forecast.horizon).fill(candidate.program);
    return actions.map(action => action === 'stay' ? 'Base' : action).join('–');
  };
  get('horizon').textContent = forecast.horizon === 2
    ? forecast.programSet === 'mixed'
      ? 'Je compare deux sorties et je décide à nouveau au prochain rendez-vous.'
      : 'Si je continue dans la même zone, voici comment mes captures pourraient évoluer sur deux cycles.'
    : 'Voici ce que je pense pouvoir ramener en un cycle.';
  if (forecast.model) {
    const selected = forecast.candidates.find(candidate => candidate.program === forecast.selectedProgram);
    const belief = forecast.model === 'M0'
      ? 'Je pense retrouver autant de poissons à chaque sortie.'
      : forecast.model === 'M2'
        ? 'Je pense que les poissons peuvent revenir dans cette zone en venant d’une autre partie du lac.'
        : 'Je pense qu’il restera moins de poissons si je continue au même endroit.';
    get('prospectiveModel').textContent = scientific() ? forecast.model + ' · ' + belief : belief;
    get('selectedProgram').textContent = selected
      ? 'Programme retenu · ' + name(selected)
      : 'La comparaison a échoué. Je reste à la base.';
    if (get('movement')) renderRedistribution(forecast, selected, name);
  }
  get('candidates').replaceChildren(...forecast.candidates.map(candidate => {
    const tr = document.createElement('tr');
    const label = document.createElement('th');
    label.scope = 'row';
    const selected = candidate.program === forecast.selectedProgram;
    label.textContent = name(candidate) + (selected ? ' · retenu' : '');
    if (selected) tr.setAttribute('aria-current', 'true');
    tr.append(label);
    tr.insertCell().textContent = candidate.status === 'success'
      ? candidate.cycles.map(c => weight(c.captureKg)).join(' → ') + (candidate.admissible ? '' : ' · indisponible')
      : 'Simulation indisponible';
    tr.insertCell().textContent = candidate.status === 'success' ? measure(candidate.gain, 'FCFA') : '—';
    return tr;
  }));
  const colors = { A: '#087963', B: '#8b542e', stay: '#697577' };
  const series = forecast.candidates.filter(c => c.status === 'success' &&
    (forecast.programSet !== 'mixed' || c.program === forecast.selectedProgram)).map(candidate => ({
    points: candidate.cycles.map(c => [c.internalTime, c.captureKg]), color: colors[candidate.program.split('-')[0]],
    label: name(candidate),
  }));
  if (forecast.realizedKg !== null)
    series.push({ points: [[1, forecast.realizedKg]], color: '#203d63', label: 'Ramené', actual: true });
  drawSeries(get('anticipationChart'), series, 'Cycle', 'kg', forecast.horizon, true);
  get('forecastError').textContent = forecast.firstCycleErrorKg === null ? '' :
    'Premier cycle · ramené moins anticipé ' + weight(forecast.firstCycleErrorKg);
  get('forecastError').hidden = ${redistribution} && !scientific();
}
function renderRedistribution(forecast, selected, name) {
  const assumption = forecast.redistribution;
  const first = selected?.cycles[0].exchange?.transferToFirstZoneKg;
  const zones = forecast.initial.map(z => z.zone);
  get('movement').hidden = first === undefined;
  get('movement').textContent = first > 0 ? 'Déplacement supposé de ' + zones[1] + ' vers ' + zones[0] :
    first < 0 ? 'Déplacement supposé de ' + zones[0] + ' vers ' + zones[1] :
      'Le programme suppose un échange net nul entre les zones.';
  get('exchangeScience').hidden = !assumption || !scientific();
  if (!assumption || !scientific()) return;
  const initial = forecast.initial.map(z => z.zone + ' ' + weight(z.stockKg) + ' (η = ' + z.eta + ')');
  get('exchangeParameters').textContent = 'γ = ' + assumption.gamma + ' · ' + assumption.provenance +
    ' · Capacités effectives comparables · Stocks synthétiques au départ ' + initial.join(' / ');
  const total = pair => pair[0] + pair[1];
  get('exchangeBalances').replaceChildren(...forecast.candidates.filter(c => c.status === 'success').map(c => {
    const li = document.createElement('li'), cycle = c.cycles[0], last = c.cycles.at(-1);
    const format = pair => pair.map((kg, i) => zones[i] + ' ' + weight(kg)).join(' / ');
    const exchange = cycle.exchange;
    li.textContent = name(c) + ' · Après prélèvement ' + format(cycle.stockKg) +
      (exchange ? ' · Transfert vers ' + zones[0] + ' ' + weight(exchange.transferToFirstZoneKg) +
        ' · Après échange ' + format(exchange.stockAfterKg) +
        ' · Écart de masse de l’échange ' + weight(total(exchange.stockAfterKg) - total(cycle.stockKg)) : '') +
      ' · Stocks finaux et captures ' + weight(total(last.stockKg) + c.captureKg);
    return li;
  }));
}
function drawSeries(canvas, series, xLabel, yLabel, end, fromZero) {
  const ctx = canvas.getContext('2d');
  const all = series.flatMap(s => s.points.map(p => p[1]));
  const low = fromZero ? 0 : Math.min(...all);
  const high = Math.max(...all, low + 1);
  const x = t => 65 + t / Math.max(1, end) * (canvas.width - 142);
  const y = v => 164 - (v - low) / (high - low) * 130;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '15px system-ui';
  ctx.fillStyle = '#1a2d30';
  ctx.fillText(yLabel, 10, 21);
  ctx.fillText(xLabel, canvas.width - 65, 185);
  for (const value of [low, (low + high) / 2, high]) {
    ctx.fillText(formatter.format(value), 3, y(value) + 5);
    ctx.strokeStyle = '#c4d0d0';
    ctx.beginPath(); ctx.moveTo(x(0), y(value)); ctx.lineTo(x(end), y(value)); ctx.stroke();
  }
  for (const value of (fromZero ? Array.from({ length: end }, (_, i) => i + 1) : [0, end / 2, end]))
    ctx.fillText(formatter.format(value), x(value) - 5, 185);
  series.forEach(({ points, color, label, actual }, i) => {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    points.forEach(([t, value], p) => p ? ctx.lineTo(x(t), y(value)) : ctx.moveTo(x(t), y(value)));
    ctx.stroke();
    for (const [t, value] of points) {
      if (actual) ctx.fillRect(x(t) - 5, y(value) - 5, 10, 10);
      else { ctx.beginPath(); ctx.arc(x(t), y(value), 4, 0, 2 * Math.PI); ctx.fill(); }
    }
    ctx.fillText(label, 30 + i * 110, 220);
  });
}
function renderExperience(report, row, index) {
  const update = report.learning?.updates.find(e => e.opportunityId === row.id);
  const chosen = row.alternatives.find(a => a.label === row.selected);
  const next = report.choices.slice(index + 1).find(d => d.accountId === row.accountId);
  const state = row.persistentState;
  const lines = row.modelSelection ? [] : state ? describeExperience(row, next, chosen, state) : update ? [
    'Je pensais ramener ' + weight(update.previousKg) + '.',
    'J’ai ramené ' + weight(update.observedKg) + '.',
    'La prochaine fois dans cette zone, je pense ramener ' + weight(update.updatedKg) + '.',
  ] : chosen ? [
    'Je pensais ramener ' + weight(chosen.expectedKg) + '.',
    'J’ai ramené ' + weight(row.realized.recovered) + '.',
    'Mon estimation pour cette zone reste de ' + weight(chosen.expectedKg) + '.',
  ] : ['Je suis resté à la base. Mes estimations restent les mêmes.'];
  get('experienceLines').replaceChildren(...lines.map(line => {
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  }));
  get('next').textContent = next ? 'Décision suivante à J' + formatter.format(next.day) + ' · ' + choiceName(next) +
    ' · ' + reasons[next.reason] : 'Dernière occasion de cette campagne.';
  get('science').hidden = !scientific() || !!row.modelSelection;
  const alpha = interactions ? row.anticipation.prospectiveState.alpha : report.memory?.alpha;
  get('formula').textContent = state ? 'S initial = Q / η. Capture espérée = η × S. Après une pêche achevée, ' +
    (alpha ? 'S corrigé = (1 − α) × S + α × Q ramenée / η, avec α = ' +
      alpha + '. Cette correction modifie la connaissance du pêcheur. ' :
      'α = 0. Le stock interne évolue sans correction par les retours. ') +
    'La prise modélisée est soustraite du stock interne. ' + (row.anticipation.redistribution
      ? 'Entre deux occasions, F = γ × (S B − S A), avec γ = ' + row.anticipation.redistribution.gamma + '.'
      : 'M1 conserve la quantité restante dans chaque zone.')
    : report.learning
    ? 'Q nouvelle = (1 − α) × Q précédente + α × Q ramenée. α = ' + report.learning.alpha + '.'
    : 'Mode fixe. Les estimations déclarées restent constantes dans cette campagne.';
  get('nativeUpdate').textContent = state ? describeBalance(row, state) : update ?
    'Erreur (ramené − espéré) ' + weight(update.errorKg) + ' · Jour natif ' + update.day +
    ' · Micro-pas observation ' + update.observationMicrostep + ', écriture ' + update.updateMicrostep +
    ' · Cycles observés dans la zone ' + update.observationCount : '';
  get('history').hidden = !scientific();
  if (scientific()) drawHistory(report, row.accountId);
}
function describeExperience(row, next, chosen, state) {
  const estimates = alternatives => alternatives.map(a => 'Zone ' + a.label + ' (' + a.zone + ') ' + weight(a.expectedKg)).join(' · ');
  const { exchange, correction, stockAfterActionKg, stockAtReadKg, settlement } = state;
  const movement = !exchange || exchange.transferToFirstZoneKg === 0 ? '' :
    ' Entre ces deux rendez-vous, je suppose que des poissons sont passés de la zone ' +
    (exchange.transferToFirstZoneKg > 0 ? 'B vers A.' : 'A vers B.');
  const event = settlement === 'completed' ? 'Je pense qu’il reste moins de poissons après cette sortie.' :
    settlement === 'technical-fallback' ? 'La simulation a échoué. Je garde mes estimations.' :
    settlement === 'in-progress' ? 'Ma sortie est en cours.' : 'Je suis resté à la base.';
  const latest = next?.alternatives ?? row.alternatives.map((a, i) => ({ ...a,
    expectedKg: (stockAfterActionKg ?? stockAtReadKg)[i] * row.anticipation.initial[i].eta }));
  const returned = settlement === 'completed' ? weight(row.anticipation.realizedKg) :
    chosen ? 'Retour en cours.' : 'Je n’ai pas pris la pirogue.';
  return [
    'Ce que je pensais trouver avant de pêcher. ' + estimates(row.alternatives),
    'Ce que je pense qu’il est arrivé aux poissons depuis ma dernière sortie. ' + event + movement,
    'Ce que j’ai réellement ramené. ' + returned,
    'Ce que je pense trouver maintenant. ' + estimates(latest) +
      (correction ? ' J’ai révisé mon estimation à partir de ce que j’ai ramené.' : ''),
  ];
}
function describeBalance(row, state) {
  const total = values => values[0] + values[1];
  const show = values => values.map(weight).join(' / ');
  const { stockAtReadKg, stockAfterActionKg, internalCatchKg, correction, exchange } = state;
  return 'Stocks internes A / B lus ' + show(stockAtReadKg) + ' · η ' +
    row.anticipation.initial.map(a => a.eta + ' (' + a.etaProvenance + ')').join(' / ') +
    (correction ? ' · Correction en ' + correction.zone + ' de ' + weight(correction.stockBeforeKg) +
      ' à ' + weight(correction.stockCorrectedKg) + ' · Variation de croyance ' + weight(correction.deltaKg) : '') +
    (stockAfterActionKg ? ' · Prélèvement interne ' + weight(internalCatchKg) +
      ' · Stocks après action ' + show(stockAfterActionKg) + ' · Résidu de propagation ' +
      weight(total(stockAtReadKg) + (correction?.deltaKg ?? 0) - total(stockAfterActionKg) - internalCatchKg) : '') +
    (exchange ? ' · Transfert signé vers A ' + weight(exchange.transferToFirstZoneKg) +
      ' · Stocks après échange ' + show(exchange.stockAfterKg) + ' · Résidu de redistribution ' +
      weight(total(stockAfterActionKg) - total(exchange.stockAfterKg)) : '');
}
function drawHistory(report, account) {
  const canvas = get('memoryChart'), ctx = canvas.getContext('2d');
  const rows = report.choices.filter(d => d.accountId === account);
  const updates = (report.learning?.updates ?? []).filter(e => e.accountId === account);
  const end = report.endDay;
  const top = Math.max(1, ...rows.flatMap(d => d.alternatives.map(a => a.expectedKg)), ...updates.map(e => e.updatedKg));
  const x = day => 50 + day / end * 690, y = kg => 207 - kg / top * 177;
  const colors = ['#087963', '#8b542e'];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1a2d30';
  ctx.font = '16px system-ui';
  ctx.fillText('kg', 10, 22);
  for (const day of [...Array.from({ length: Math.ceil(end / 2) }, (_, i) => 2 * i), end]) {
    ctx.fillText('J' + formatter.format(day), x(day) - 9, 236);
  }
  ctx.strokeStyle = '#b6c9cb';
  ctx.lineWidth = 1;
  for (const value of [0, top / 2, top]) {
    ctx.fillText(formatter.format(value), 7, y(value) + 5);
    ctx.beginPath();
    ctx.moveTo(x(0), y(value));
    ctx.lineTo(x(end), y(value));
    ctx.stroke();
  }
  rows[0].alternatives.forEach((a, i) => {
    let kg = a.expectedKg;
    ctx.beginPath();
    ctx.moveTo(x(0), y(kg));
    const changes = rows[0].persistentState || rows[0].modelSelection ? rows.map(row =>
      ({ day: row.day, updatedKg: row.alternatives.find(z => z.zone === a.zone).expectedKg })) :
      updates.filter(e => e.zone === a.zone);
    for (const update of changes) {
      ctx.lineTo(x(update.day), y(kg));
      kg = update.updatedKg;
      ctx.lineTo(x(update.day), y(kg));
    }
    ctx.lineTo(x(end), y(kg));
    ctx.strokeStyle = colors[i];
    ctx.setLineDash(i ? [9, 5] : []);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
  });
  get('legend').textContent = (rows[0].persistentState || rows[0].modelSelection ? 'Connaissances du pêcheur · ' : 'Estimation de ') +
    account + ' · Zone A en vert · Zone B en brun pointillé.';
}
function pickTrial() {
  decision.replaceChildren(...reports[trial.value].choices.map((row, index) =>
    new Option(row.accountId.replace(/^compte\\//, '') + ' · J' + formatter.format(row.day), index)));
  pickDecision();
}
function pickDecision() {
  if (interactions) {
    const report = reports[trial.value], row = report.choices[Number(decision.value)];
    const first = report.effort.intervals.find(i => i.accountId === row.accountId && i.start >= row.day);
    const day = get('mapDay');
    day.max = report.endDay;
    day.value = row.selected === 'stay' ? row.day : (first ? (first.start + first.end) / 2 : row.day);
  }
  render();
}
for (const id of Object.keys(reports)) {
  const [boats, rule] = id.split('-');
  const [, budget, policy, mode, rate] = id.split('-');
  const modes = { '0': 'Estimation inchangée', '0,5': 'Adaptatif', '1': 'Dernier retour' };
  const rulesShort = { P2: 'Poissons', P3: 'Gain' };
  const campaignNames = { fixe: 'Estimations fixes', adaptatif: 'Avec apprentissage',
    'fixe-h1': 'Anticipation à 1 cycle', 'fixe-h2': 'Anticipation à 2 cycles',
    'adaptatif-h1': 'Anticipation à 1 cycle et apprentissage', 'adaptatif-h2': 'Anticipation à 2 cycles et apprentissage' };
  const [rule10a, knowledge10a, model10a, horizon10a, set10a] = id.split('-');
  const persistentModes = { reconstruction: 'Reconstruction', persistance: 'Persistance', assimilation: 'Persistance et observations' };
  const label = ${persistence} ? [rulesShort[rule10a], knowledge10a, persistentModes[model10a]].join(' · ') :
    ${comparison} ? [rulesShort[rule10a], knowledge10a === 'fixe' ? 'Fixe' : 'Adaptatif',
    model10a ? model10a + ' · ' + (horizon10a === 'h1' ? '1 cycle' : '2 cycles') + ' · ' +
      (set10a === 'mixed' ? 'Mixtes' : 'Répétés')
      : 'Sans simulation prospective'].join(' · ') :
    ${anticipation} ? campaignNames[id] : id === 'fermeture-temporaire' ? '1 pirogue · Fermeture temporaire de ${learning ? 'Z1' : 'Z2'}' :
    boats + (boats === '1' ? ' pirogue' : ' pirogues') + ' · ' + (${learning}
      ? [rulesShort[policy], mode === 'fixe' ? 'Fixe' : modes[rate],
        ...(budget === 'contraint' ? ['Budget limité'] : [])].join(' · ')
      : rules[rule]);
  const names = { A: 'Une pirogue', B: 'Même modèle', C: 'Deux modèles',
    D: 'Estimations différentes', E: 'Retours de pêche' };
  const timing = { simultane: 'Simultané', decale: 'Décalé',
    P3: 'Choix selon le gain' };
  const modelLabel = { adaptatif: 'Choix du modèle au fil des retours', 'M0-fixe': 'M0 · Capture constante',
    'M1-fixe': 'M1 · Épuisement local', 'M2-fixe': 'M2 · Redistribution' };
  trial.add(new Option(modelSelection ? modelLabel[id] : interactions ? [names[boats], timing[rule], id.split('-').slice(2).join(' ')]
    .filter(Boolean).join(' · ') : label, id));
}
trial.addEventListener('change', pickTrial);
decision.addEventListener('change', pickDecision);
get('mapDay')?.addEventListener('input', () => {
  const report = reports[trial.value];
  draw(report.choices[Number(decision.value)], report);
});
get('mode')?.addEventListener('change', render);
if (modelSelection) trial.value = 'adaptatif';
else if (interactions) trial.value = 'B-simultane-M1';
else if (${persistence}) trial.value = 'P3-M2-persistance';
else if (${comparison}) trial.value = ${JSON.stringify(redistribution ? 'P2-adaptatif-M2-h2-mixed' : 'P2-adaptatif-M1-h2-mixed')};
else if (${anticipation}) trial.value = 'adaptatif-h2';
else if (${learning}) trial.value = '1-suffisant-P2-alpha-0,5';
pickTrial();
</script>
`, 'utf8');
