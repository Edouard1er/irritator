import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { evaluate } from './polynomials.mjs';

const [evidence, directory] = process.argv.slice(2).map(path => resolve(path));
if (!directory) throw new Error('Usage: node plots.mjs QUALIFICATION OUTPUT');
const require = createRequire(new URL('../../../web/apps/frontend/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const plotly = require.resolve('plotly.js-basic-dist-min');
const read = async name => JSON.parse(await readFile(join(evidence, name + '.json'), 'utf8'));
const diagnostic = await read('N0-diagnostic');
const { config } = await read('N0-rejeu');
const candidate = await read('N0-conservatif');
const sensitivity = await read('sensibilite');
const adaptive = await read('P2-quantum');
const fixtures = await read('fixtures');
const raw = (await readFile(join(evidence, 'N0-native.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
const a = config.ecology.cells[0].areaKm2;
const { beta, lengthKm } = config.ecology.shares[0];
const k = beta * lengthKm / a;
const initial = config.ecology.cells[0].initialBiomassKg;
const exact = day => initial / a * Math.exp(-k * day);
const days = Array.from({ length: 1001 }, (_, i) => i / 1000);
const quantized = new Map(), stock = new Map(), capture = new Map();
for (const row of raw) {
  for (const state of row.states ?? []) {
    if (state.name === 'rho0') quantized.set(state.origin, state.jet);
    if (state.name === 'B0') stock.set(state.origin, state.jet);
    if (state.name === 'C0') capture.set(state.origin, state.jet);
  }
}

function curves(states, scale = 1) {
  const rows = [...states.entries()];
  const values = [];
  for (const [i, [date, jet]] of rows.entries()) {
    const end = rows[i + 1]?.[0] ?? config.endDay;
    for (let j = 0; j <= 24; j++) {
      const h = (end - date) * j / 24;
      values.push([date + h, evaluate(jet, h) * scale]);
    }
  }
  return values;
}
const colors = { ref: '#172a49', p0: '#b91c1c', p2: '#6d28d9', p4: '#047857', faint: '#55627a' };
const trace = (name, rows, color, shape = 'linear', dash = 'solid') => ({
  name, x: rows.map(row => row[0]), y: rows.map(row => row[1]), mode: 'lines', line: { color, shape, dash, width: 2.1 },
});
const ordinate = 'Densité (kg/km²)';
const crossing = diagnostic.firstDensity.day;
const detected = diagnostic.referenceError.day;
const p4Points = [[0, initial / a], ...candidate.steps.map(step => [step.end, step.stock[0] / a])];
const p0Q = curves(quantized), p0B = curves(stock, 1 / a);
const shapes = [crossing, detected].map((x, i) => ({ type: 'line', x0: x, x1: x, y0: 0, y1: 1,
  yref: 'paper', line: { color: i ? colors.faint : colors.p0, dash: 'dot', width: 1.3 } }));
const atOne = sensitivity.filter(row => row.endDay === 1);
const atThirty = sensitivity.filter(row => row.endDay === 30);
const exactCurve = trace('Exponentielle', days.map(t => [t, exact(t)]), colors.ref);
const p4Curve = trace('P4 · stock / aire', p4Points, colors.p4);
const p0Curve = trace('P0 · densité quantifiée', p0Q, colors.p0);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
await mkdir(directory, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1040, height: 610 } });
  await page.setContent('<div id="figure"></div>');
  await page.addScriptTag({ path: plotly });
  async function plot(file, title, xaxis, yaxis, data, layout = {}) {
    const height = 550, width = 1000;
    const png = await page.evaluate(async ({ data, layout, width, height }) => {
      const div = document.getElementById('figure');
      await Plotly.react(div, data, { ...layout, width, height }, { staticPlot: true });
      return Plotly.toImage(div, { width, height, format: 'png', scale: 1.5 });
    }, { width, height, data, layout: {
      title: { text: title, x: 0.08, xanchor: 'left' },
      xaxis: { title: { text: xaxis }, automargin: true },
      yaxis: { title: { text: yaxis }, automargin: true, zerolinecolor: '#94a3b8' },
      margin: { l: 95, b: 90, t: 69, r: 40 }, legend: { orientation: 'h', y: -0.18 },
      paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff',
      font: { family: 'Arial, sans-serif', color: '#18273f', size: 15 },
      ...layout,
    } });
    await writeFile(join(directory, file + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  }
  await plot('01-decroissance', 'Fixture J · décroissance du stock libre', 'Temps (j)', ordinate,
    [exactCurve, trace('P0 · stock / aire', p0B, colors.faint, 'linear', 'dash'), p4Curve], {
      yaxis: { title: { text: ordinate }, type: 'log', exponentformat: 'e' },
    });
  await plot('02-premier-franchissement', 'Fixture J · franchissement et détection', 'Temps (j)', ordinate,
    [exactCurve, p0Curve, trace('P0 · stock / aire', p0B, colors.faint, 'linear', 'dash'), p4Curve], {
      shapes, xaxis: { title: { text: 'Temps (j)' }, range: [0.88, 0.96], tickformat: '.3f' },
      yaxis: { title: { text: ordinate }, range: [-0.00066, 0.0012], tickformat: '.1e' },
      annotations: [{ x: crossing, y: 0, text: 'Franchissement', showarrow: true, ax: -78, ay: 58 },
        { x: detected, y: -0.00055, text: 'Détection', showarrow: true, ax: 60, ay: -33 }],
    });
  await plot('03-erreurs', 'Fixture J · écart de densité près de zéro', 'Temps (j)', 'Écart signé (kg/km²)',
    [trace('P0 · densité quantifiée', p0Q.map(([t, q]) => [t, q - exact(t)]), colors.p0),
      trace('P0 · stock / aire', p0B.map(([t, q]) => [t, q - exact(t)]), colors.faint),
      trace('P4 · stock / aire', p4Points.map(([t, q]) => [t, q - exact(t)]), colors.p4)],
    { xaxis: { title: { text: 'Temps (j)' }, range: [0.82, 1] }, shapes });
  await plot('04-quanta', 'Fixture J · évolution des quanta dans le modèle scalaire', 'Temps (j)', 'Quantum (kg/km²)',
    [trace('P0 · fixe', [[0, 1e-3], [30, 1e-3]], colors.p0),
      trace('P2 · relatif borné', adaptive.relativeWithFloor.rows.map(row => [row.time, row.quantum]), colors.p2, 'hv'),
      trace('P2 · relatif pur', adaptive.relative.rows.map(row => [row.time, row.quantum]), colors.ref, 'hv')],
    { yaxis: { title: { text: 'Quantum (kg/km²)' }, type: 'log', exponentformat: 'e' } });
  const p4Captures = [[0, 0], ...candidate.steps.map(step => [step.end, step.captures[0]])];
  const relativeCatch = rows => rows.map(([day, value]) => [day, (value - 8.513e-5) * 1e9]);
  await plot('05-captures', 'Fixture J · cumul au premier franchissement', 'Temps (j)', 'Cumul − 8,513 × 10⁻⁵ kg (µg)',
    [trace('Exponentielle', relativeCatch(days.map(day => [day, -initial * Math.expm1(-k * day)])), colors.ref),
      trace('P0 · cumul natif', relativeCatch(curves(capture)), colors.p0),
      trace('P4 · cumul', relativeCatch(p4Captures), colors.p4)], {
      shapes, xaxis: { title: { text: 'Temps (j)' }, range: [0.88, 0.97] },
      yaxis: { title: { text: 'Cumul − 8,513 × 10⁻⁵ kg (µg)' }, range: [0, 4.1] },
    });
  await plot('06-bilans', 'Fixture J · résidu signé du bilan stock + captures', 'Temps (j)', 'Résidu (kg)',
    [trace('P0', [...stock.keys()].map(t => {
      const last = [...capture.entries()].findLast(([day]) => day <= t);
      return [t, stock.get(t)[0] + evaluate(last[1], t - last[0]) - initial];
    }), colors.p0), trace('P4', candidate.steps.map(step => [step.end, step.stock[0] + step.captures[0] - initial]), colors.p4)]);
  await plot('07-couts', 'Fixture J · coût du parcours QSS3 tracé', 'Quantum de densité (kg/km²)', 'Nombre de micro-étapes',
    [trace('1 jour', atOne.map(row => [row.quantum, row.microsteps]), colors.p0),
      trace('30 jours', atThirty.map(row => [row.quantum, row.microsteps]), colors.faint),
      trace('P4 · pas, 1 jour', [[1e-6, fixtures.N0.p4.steps], [1e-2, fixtures.N0.p4.steps]], colors.p4, 'linear', 'dash')],
    { xaxis: { title: { text: 'Quantum de densité (kg/km²) · axe QSS3' }, type: 'log', exponentformat: 'e' } });
  const scalarCurve = rows => rows.filter(row => row.time < 2).flatMap(row =>
    Array.from({ length: 13 }, (_, i) => {
      const h = (row.next - row.time) * i / 12;
      return [row.time + h, evaluate(row.published, h)];
    }));
  await plot('08-candidats', 'Fixture J · quanta adaptatifs et garde simple', 'Temps (j)', ordinate,
    [trace('Exponentielle', days.map(t => [2 * t, exact(2 * t)]), colors.ref),
      trace('P2 · relatif borné', scalarCurve(adaptive.relativeWithFloor.rows), colors.p2),
      trace('P2 · relatif pur', scalarCurve(adaptive.relative.rows), colors.p4, 'linear', 'dash'),
      trace('P3 · densité servie après coupure', [[crossing, 0], [2, 0]], colors.faint, 'linear', 'dot')],
    { xaxis: { title: { text: 'Temps (j)' }, range: [1.24, 1.8] },
      yaxis: { title: { text: ordinate }, range: [-1.1e-6, 3.4e-6], tickformat: '.1e' } });
} finally {
  await browser.close();
}
