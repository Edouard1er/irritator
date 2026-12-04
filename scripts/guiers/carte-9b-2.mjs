import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'build-graphe-9b-2');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const root = file => read(new URL('../../' + file, import.meta.url));
const results = resolve(out, 'lac-9b-2');
const trials = [...Object.keys(read(resolve(results, 'qualification.json'))), 'fermeture-temporaire'];
const decisions = Object.fromEntries(trials.map(id => [id, read(resolve(results, id + '-bilan.json')).choices]));
const lake = root('web/apps/frontend/public/geography/lac-de-guiers.hydrolakes.geojson').features[0].geometry.coordinates;
const { geometries } = root('web/packages/contracts/guiers-fishing-geometries.json');
const { sites } = root('web/packages/contracts/guiers-navigation.json');
const zones = geometries.filter(g => ['G1', 'G2'].includes(g.id)).map(g => ({
  id: g.zoneId, line: g.coordinates, site: sites.find(s => s.id === g.siteId).coordinates,
}));
const data = JSON.stringify({ decisions, lake, zones, base: sites.find(s => s.id === 'X1').coordinates }).replaceAll('<', '\\u003c');

writeFileSync(resolve(out, 'carte-9b-2.html'), `<!doctype html>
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
  label { display: grid; gap: .3rem; font-weight: 600 }
  select { font: inherit; padding: .45rem; border: 1px solid #809297; background: white; border-radius: .4rem }
  .view { display: grid; grid-template-columns: minmax(14rem, 1fr) minmax(0, 1.65fr); gap: 1.5rem }
  .panel, figure { padding: 1.15rem; margin: 0; border-radius: .8rem; background: white; border: 1px solid #d8e4e1 }
  canvas { width: 100%; height: auto; display: block }
  figcaption { color: #4a5e63; font-size: .9rem }
  table { width: 100%; border-collapse: collapse; font-size: .9rem }
  th, td { padding: .45rem .35rem; text-align: left; border-bottom: 1px solid #d8e4e1 }
  dl { display: grid; grid-template-columns: 1fr auto; gap: .35rem .7rem }
  dd { margin: 0; font-variant-numeric: tabular-nums }
  @media (max-width: 48rem) { .view { grid-template-columns: 1fr } }
</style>
<main>
  <h1>Choix des zones de pêche au lac de Guiers</h1>
  <p>Campagnes du banc natif 9B.2. Les poissons espérés et les gains attendus sont des hypothèses expérimentales.</p>
  <div class="filters">
    <label>Campagne <select id="trial"></select></label>
    <label>Pirogue et date <select id="decision"></select></label>
  </div>
  <div class="view">
    <figure>
      <canvas id="map" width="420" height="510" aria-label="Carte du lac avec la base et les deux zones candidates"></canvas>
      <figcaption>Le bleu-vert indique la zone choisie. Le brun indique une zone candidate.</figcaption>
    </figure>
    <section class="panel" aria-live="polite">
      <h2 id="choice"></h2>
      <p id="why"></p>
      <table><thead><tr><th scope="col">Estimation du cycle</th><th scope="col">A · Z1</th><th scope="col">B · Z2</th></tr></thead>
        <tbody id="forecasts"></tbody></table>
      <h3>Résultats obtenus</h3>
      <dl id="realized"></dl>
    </section>
  </div>
</main>
<script type="application/json" id="data">${data}</script>
<script>
const get = id => document.getElementById(id);
const { decisions, lake, zones, base } = JSON.parse(get('data').textContent);
const trial = get('trial'), decision = get('decision'), map = get('map');
const context = map.getContext('2d');
const rules = { P0: 'Zone habituelle', P1: 'Moins de kilomètres', P2: 'Plus de poissons espérés', P3: 'Meilleur gain attendu' };
const reasons = { ...rules, 'habit-unavailable': 'La zone habituelle est indisponible ou trop coûteuse',
  'gain-not-positive': 'Le gain attendu des sorties accessibles ne dépasse pas zéro',
  'no-admissible-zone': 'Aucune zone n’est accessible à cette date' };
const formatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const measure = (n, unit) => formatter.format(n) + ' ' + unit;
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
function draw(row) {
  context.clearRect(0, 0, map.width, map.height);
  context.beginPath();
  for (const ring of lake) { path(ring); context.closePath(); }
  context.fillStyle = '#dcebee';
  context.fill('evenodd');
  context.strokeStyle = '#7da2ae';
  context.lineWidth = 1;
  context.stroke();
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
function availability(a) {
  if (!a.institutionalAllowed) return 'Zone fermée';
  if (!a.boatAvailable) return 'Pirogue indisponible';
  if (!a.netAvailable) return 'Filet indisponible';
  if (!a.financiallyAllowed) return 'Argent insuffisant';
  return 'Accessible';
}
function render() {
  const row = decisions[trial.value][Number(decision.value)];
  draw(row);
  const chosen = row.alternatives.find(a => a.label === row.selected);
  get('choice').textContent = chosen ? 'Zone choisie · ' + chosen.label + ' (' + chosen.zone + ')' : 'Maintien à la base';
  get('why').textContent = reasons[row.reason] + ' · Argent disponible ' + measure(row.cashBefore, 'FCFA');
  const entries = [
    ['Accès', availability],
    ['Distance prévue', a => measure(a.distanceKm, 'km')],
    ['Navigation prévue', a => measure(a.navigationHours, 'h')],
    ['Poissons espérés', a => measure(a.expectedKg, 'kg')],
    ['Dépenses prévues', a => measure(a.estimatedCost, 'FCFA')],
    ['Gain attendu', a => measure(a.expectedGain, 'FCFA')],
  ];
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
    ['Poissons ramenés', measure(actual.recovered, 'kg')],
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
}
function pickTrial() {
  decision.replaceChildren(...decisions[trial.value].map((row, index) =>
    new Option(row.accountId.replace(/^compte\\//, '') + ' · J' + formatter.format(row.day), index)));
  render();
}
for (const id of Object.keys(decisions)) {
  const [boats, rule] = id.split('-');
  const label = id === 'fermeture-temporaire' ? '1 pirogue · Fermeture temporaire de Z2' :
    boats + (boats === '1' ? ' pirogue' : ' pirogues') + ' · ' + rules[rule];
  trial.add(new Option(label, id));
}
trial.addEventListener('change', pickTrial);
decision.addEventListener('change', render);
pickTrial();
</script>
`, 'utf8');
