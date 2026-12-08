import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(new URL('../../web/apps/frontend/package.json', import.meta.url));
const { chromium } = require('playwright');
const [working, output, api = 'http://127.0.0.1:4421'] = process.argv.slice(2);
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const q = read(join(working, 'qualification.json'));
const results = join(working, '01_SCENARIOS');
const scenario = id => read(join(results, q[id].file)).scenario;
const colour = ['#245d7e', '#b35524', '#286f4d', '#694b94', '#a07108', '#545454'];
const trace = (name, rows, x, y, index = 0, options = {}) => ({ name,
  x: rows.map(row => row[x]), y: rows.map(row => row[y]), type: 'scatter', mode: 'lines+markers',
  line: { color: colour[index], width: 3, ...options }, marker: { size: 3 } });
const bar = (name, ids, key, index = 0) => ({ name, x: ids, y: ids.map(id => q[id][key]), type: 'bar', marker: { color: colour[index] } });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
mkdirSync(output, { recursive: true });
try {
  await page.setContent('<main id="figure"></main>');
  await page.addScriptTag({ path: require.resolve('plotly.js-basic-dist-min') });
  async function plot(file, title, series, axes = {}) {
    const image = await page.evaluate(async ({ title, series, axes }) => {
      for (const [name, axis] of Object.entries(axes)) {
        if (/^[xy]axis/.test(name) && typeof axis.title === 'string') axis.title = { text: axis.title };
      }
      const plot = await window.Plotly.newPlot('figure', series, {
        width: 1400, height: 850, paper_bgcolor: '#ffffff', plot_bgcolor: '#f6f8fa',
        margin: { t: 105, l: 135, r: 115, b: 125 }, font: { family: 'Segoe UI, sans-serif', size: 19, color: '#183040' },
        title: { text: title + '<br><sup>Analyse des résultats natifs Irritator · hypothèses expérimentales</sup>', x: .07 },
        legend: { orientation: 'h', y: -.19 }, ...axes,
      }, { staticPlot: true });
      return window.Plotly.toImage(plot, { format: 'png', scale: 1 });
    }, { title, series, axes });
    writeFileSync(join(output, file + '.png'), Buffer.from(image.split(',')[1], 'base64'));
  }
  const day = { title: 'Jour simulé', range: [0, 30] };
  const kg = { title: 'Biomasse (kg)', rangemode: 'tozero' };
  await plot('C01_Diffusion_L03_L04', 'L03 et L04 · Biomasse hors du secteur initial',
    [trace('L03 · diffusion nulle', q.L03.distribution, 'day', 'outsideKg'),
      trace('L04 · 0,005 km²/j', q.L04.distribution, 'day', 'outsideKg', 1)],
    { xaxis: day, yaxis: kg });
  await plot('C02_Concentration_P02_P03', 'P02 et P03 · Captures de dix pirogues à effort égal',
    ['P02', 'P03'].map((id, i) => trace(q[id].name, q[id].days, 'day', 'captureKg', i)),
    { xaxis: day, yaxis: { title: 'Capture cumulée (kg)', rangemode: 'tozero' } });
  const decision = ['D01', 'D02', 'D03'];
  const marker = { type: 'line', x0: 14, x1: 14, y0: 0, y1: 1, xref: 'x', yref: 'paper',
    line: { color: '#365460', dash: 'dot' } };
  const decisionLabel = { text: 'Décision à J14', x: 14, y: 1, xref: 'x', yref: 'paper', showarrow: false, yanchor: 'bottom' };
  for (const zone of ['A', 'B']) {
    await plot('C03_Decisions_secteur_' + zone, 'D01 à D03 · Biomasse dans le secteur ' + zone,
      decision.map((id, i) => trace(id + ' · ' + q[id].name, q[id].seriesZones, 'day', zone, i, { dash: i === 2 ? 'dash' : 'solid' })),
      { xaxis: day, yaxis: { ...kg, range: [0, Math.ceil(Math.max(...decision.flatMap(id =>
        q[id].seriesZones.flatMap(row => [row.A, row.B]))) / 500) * 500] }, shapes: [marker], annotations: [decisionLabel] });
  }
  await plot('C04_Decisions_captures', 'D01 à D03 · Captures cumulées avant et après la décision',
    decision.map((id, i) => trace(id + ' · ' + q[id].name, q[id].days, 'day', 'captureKg', i)),
    { xaxis: day, yaxis: { title: 'Capture cumulée (kg)', rangemode: 'tozero' }, shapes: [marker], annotations: [decisionLabel] });
  const reserves = ['R00', 'R01', 'R02', 'R03', 'R04', 'R05'];
  await plot('C05_Reserves_pression_et_captures', 'R00 à R05 · Pression de pêche et captures',
    [bar('Captures (kg)', reserves, 'capturedKg'), { ...bar('Effort effectif (km·h)', reserves, 'effectiveKmHours', 1), yaxis: 'y2' }],
    { barmode: 'group', xaxis: { title: 'R00 témoin · R01 strict · R02 à R05 coefficient de 25 à 100 %' },
      yaxis: { title: 'Captures (kg)', rangemode: 'tozero' },
      yaxis2: { title: 'Effort effectif (km·h)', overlaying: 'y', side: 'right', rangemode: 'tozero' } });
  const network = await fetch(api + '/api/v2/guiers-campaign/catalog').then(response => response.json()).then(row => row.network);
  const edges = new Map(network.edges.map(edge => [edge.id, edge.coordinates]));
  const paths = ['R07-sans-fermeture', 'R07'].map((id, i) => {
    const first = scenario(id).result.result.activity.boats.find(boat => boat.id === q.R07.routedBoat).trips[0];
    const points = first.segments.flatMap(segment => [...edges.get(segment.edgeId)][segment.reversed ? 'reverse' : 'slice']());
    return trace(i ? 'Détour nautique' : 'Itinéraire libre', points, 0, 1, i, { dash: i ? 'dash' : 'solid' });
  });
  const perimeter = scenario('R07').reserves[0].geometry.coordinates[0];
  await plot('C06_Comparaison_itineraires_R07', 'R07 · Première traversée avec et sans fermeture',
    [...paths, { ...trace('Périmètre interdit', perimeter, 0, 1, 2), mode: 'lines', fill: 'toself' }],
    { xaxis: { title: 'Longitude (°)' }, yaxis: { title: 'Latitude (°)', scaleanchor: 'x' } });
  const e = ['E01', 'E02', 'E03'];
  await plot('C07_Revenus_et_marges', 'E01 à E03 · Recettes, coûts et marges',
    [bar('Recettes brutes', e, 'gross'), bar('Coûts', e, 'cost', 1), bar('Marges', e, 'margin', 2)],
    { barmode: 'group', yaxis: { title: 'FCFA', rangemode: 'tozero' } });
  await plot('C08_Decisions_et_temoin_sans_peche', 'D01 à D03 et L01 · Biomasse dans le lac',
    [trace('L01 · Sans pêche', q.L01.days, 'day', 'freeKg', 3, { dash: 'dot' }),
      ...decision.map((id, i) => trace(id + ' · ' + ['Dix pirogues', 'Cinq au port', 'Cinq déplacées'][i],
        q[id].days, 'day', 'freeKg', i, { dash: i === 2 ? 'dash' : 'solid' }))],
    { xaxis: day, yaxis: kg, shapes: [marker], annotations: [decisionLabel] });
} finally {
  await browser.close();
}
