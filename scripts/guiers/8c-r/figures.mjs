import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import catalog from '../../../web/packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };
import target from '../../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };

const out = resolve(process.argv[2] ?? 'build-graphe-8c-r');
const geometryFile = new URL('../../../web/apps/frontend/public/geography/guiers-native-parts.geojson', import.meta.url);
const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const scientific = new Intl.NumberFormat('fr-FR', { notation: 'scientific', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = number => (number !== 0 && (Math.abs(number) < 0.01 || Math.abs(number) >= 1e5) ? scientific : format).format(number);
const read = async (horizon, name) => JSON.parse(await readFile(join(out, String(horizon), name + '.json'), 'utf8'));
const save = (name, data) => writeFile(join(out, name + '.svg'), data + '\n');
const text = (x, y, label, attributes = '') => `<text x="${x}" y="${y}" ${attributes}>${label}</text>`;
const style = '<style>text{font:13px system-ui,sans-serif;fill:#19243a}.title{font-weight:650;font-size:17px}.small{font-size:11px}</style>';
const svg = (width, height, title, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img"><title>${title}</title>${style}<rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;

const zones = await read(7, 'zones');
const geometryData = await readFile(geometryFile);
assert.equal(createHash('sha256').update(geometryData).digest('hex'), target.partsSha256);
const featureCollection = JSON.parse(geometryData);
const features = featureCollection.features.map(feature => ({ id: feature.properties.node_id,
  rings: feature.geometry.type === 'Polygon' ? feature.geometry.coordinates : feature.geometry.coordinates.flat() }));
assert.equal(features.length, 449);
const points = features.flatMap(feature => feature.rings.flat());
const longitude = point => point[0] * Math.cos(16.2 * Math.PI / 180);
const left = Math.min(...points.map(longitude));
const high = Math.max(...points.map(p => p[1]));
const low = Math.min(...points.map(p => p[1]));
const mapScale = 335 / (high - low);
const project = point => [24 + (longitude(point) - left) * mapScale, 62 + (high - point[1]) * mapScale]
  .map(value => value.toFixed(2)).join(',');
const maps = ['Z1', 'Z2', 'faible', 'forte'].map((name, index) => {
  const selected = [5, 10, 20].map(n => zones[name + '-' + n]);
  const memberships = selected.map(zone => new Set(zone.cellIds));
  const palette = ['#593686', '#a87fc8', '#ded0ed', '#eaf0f6'];
  const body = features.map(({ id, rings }) => {
    const member = memberships.findIndex(group => group.has(id));
    const fill = palette[member === -1 ? 3 : member];
    return `<path d="${rings.map(ring => 'M' + ring.map(project).join('L') + 'Z').join('')}" fill="${fill}" fill-rule="evenodd" stroke="#738197" stroke-width="0.28"/>`;
  }).join('');
  return `<g transform="translate(${index * 243},0)">${text(24, 28, name, 'class="title"')}${text(24, 47,
    'Ancre ' + selected[0].anchor + ' · ' + fmt(selected[0].anchorDensityKgKm2) + ' kg/km²', 'class="small"')}${body}${
    catalog.geometries.slice(0, 2).map(gear =>
      `<polyline points="${gear.coordinates.map(project).join(' ')}" fill="none" stroke="#b74300" stroke-width="2.2"/>`).join('')}${
    text(201, 82, '↑ N', 'class="small"')}${
    selected.map((zone, i) => `<rect x="24" y="${423 + i * 22}" width="12" height="12" fill="${palette[i]}"/>` +
      text(43, 433 + i * 22, fmt(zone.areaKm2) + ' km² · ' + fmt(zone.proportion * 100) + ' %')).join('')}</g>`;
}).join('');
await save('cartes-reserves', svg(972, 510, 'Emprises expérimentales et filets G1 et G2', maps +
  text(24, 500, 'HydroLAKES H · filets G1 et G2 en orange · surfaces par somme des populations aquatiques', 'class="small"')));

const metrics = [
  ['Biomasse libre du lac', 'kg', r => r.global.freeKg],
  ['Captures physiques cumulées', 'kg', r => r.global.caughtKg],
  ['Effort cumulé', 'km·h', r => r.global.effortKmHours],
  ['Biomasse dans Z1-5', 'kg', r => r.zone.inside.biomassKg],
  ['Biomasse hors Z1-5', 'kg', r => r.zone.outside.biomassKg],
  ['Densité moyenne dans Z1-5', 'kg/km²', r => r.zone.inside.densityKgKm2],
  ['Flux net sortant de Z1-5', 'kg/j', r => r.zone.netKgDay],
  ['Transfert net cumulé de Z1-5', 'kg', r => r.zone.netKg],
  ['Variance spatiale des densités', '(kg/km²)²', r => r.global.varianceKg2Km4],
  ['Surface protégée active', 'km²', r => r.global.protectedKm2, true],
];
const labels = ['ER0 · référence', 'ER2 · réduction', 'ER3 · redistribution'];
const palettes = ['#2359a0', '#aa401d', '#167353'];
const dashes = ['', '7 3', '2 2'];

for (const horizon of [7, 30, 60, 90]) {
  const qualification = await read(horizon, 'qualification').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!qualification?.qualified) continue;
  const runs = await Promise.all(['ER0', 'ER2', 'ER3'].map(id => read(horizon, id)));
  const series = runs.map(({ indicators }) => indicators.frameData.map((global, i) =>
    ({ day: global.day, global, zone: indicators.zones['Z1-5'].history[i] })));
  const closure = runs[1].request.program.reserves.reserves[0];
  const charts = metrics.map(([label, unit, get, step], panel) => {
    const width = 366;
    const height = 145;
    let minimum = Math.min(...series.flatMap(run => run.map(get)));
    let maximum = Math.max(...series.flatMap(run => run.map(get)));
    if (minimum === maximum) {
      minimum -= minimum === 0 ? 1 : 0.05 * Math.abs(minimum);
      maximum += maximum === 0 ? 1 : 0.05 * Math.abs(maximum);
    }
    const x = time => +(72 + time * width / horizon).toFixed(2);
    const y = value => +(45 + (maximum - value) * height / (maximum - minimum)).toFixed(2);
    const ticks = [minimum, (minimum + maximum) / 2, maximum];
    return `<g transform="translate(${(panel % 2) * 470},${45 + 228 * Math.floor(panel / 2)})">${text(16, 22, label + ' (' + unit + ')', 'class="title"')}
      <rect x="${x(closure.startDay)}" y="45" width="${x(closure.endDay ?? horizon) - x(closure.startDay)}" height="${height}" fill="#eee7f5"/>
      ${ticks.map(value => text(67, y(value) + 4, fmt(value), 'text-anchor="end" class="small"') +
        `<line x1="72" x2="438" y1="${y(value)}" y2="${y(value)}" stroke="#d9e0e8"/>`).join('')}
      ${[0, 1, 2, 3, 4].map(i => text(x(i * horizon / 4), 210, fmt(i * horizon / 4), 'text-anchor="middle" class="small"')).join('')}
      ${text(451, 210, 'j', 'class="small"')}
      ${series.map((rows, i) => `<path d="${rows.map((row, j) => j === 0
        ? 'M' + x(row.day) + ' ' + y(get(row))
        : step ? 'H' + x(row.day) + 'V' + y(get(row)) : 'L' + x(row.day) + ' ' + y(get(row))).join(' ')}"
        fill="none" stroke="${palettes[i]}" stroke-width="1.8" stroke-dasharray="${dashes[i]}"/>`).join('')}</g>`;
  });
  const legend = labels.map((label, i) => `<line x1="${22 + 205 * i}" x2="${48 + 205 * i}" y1="23" y2="23"
    stroke="${palettes[i]}" stroke-width="2.5" stroke-dasharray="${dashes[i]}"/>` + text(54 + 205 * i, 27, label)).join('') +
    '<rect x="648" y="16" width="18" height="12" fill="#eee7f5"/>' + text(673, 27, 'Fermeture Z1-5 · ER2 / ER3');
  await save('courbes-' + horizon + 'j', svg(940, 1190, 'Trajectoires appariées sur ' + horizon + ' jours', legend + charts.join('')));
}
