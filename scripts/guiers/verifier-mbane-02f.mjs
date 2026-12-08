import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import { request, scenario } from './verifier-11d-1.mjs';

const [api, evidence, latestD] = process.argv.slice(2);
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(response => response.json());
const geom = spatial.geometries.find(row => row.id === 'ZP08-F2K');
const coords = geom.coordinates;
const ring = (west, south, east, north) => [[west, south], [east, south], [east, north], [west, north], [west, south]];
const [x1, y1] = coords[0], [x2, y2] = coords.at(-1);
const [w, s, e, n] = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
const partial = e - w > n - s ? ring(w - .0001, s - .0001, (w + e) / 2, n + .0001)
  : ring(w - .0001, s - .0001, e + .0001, (s + n) / 2);
const full = ring(w - .0002, s - .0002, e + .0002, n + .0002);
const nominal = readFileSync(latestD, 'utf8');
const source = JSON.parse(nominal);
const common = structuredClone(source.cases.find(row => row.label === 'D03').input);
common.configuration.boats.forEach((boat, i) => {
  boat.zoneId = ['ZP08', 'ZP09', 'ZP10', 'ZP11', 'ZP12'][i % 5];
  boat.cycles[0].geometryId = boat.zoneId + '-F2K';
  boat.cycles[0].immersionHours = 42;
});
common.configuration.zoneAssignment = { mode: 'personalized' };
const reports = [];
const limits = { relative: 1e-8, balanceKg: 1e-8 };
const same = (a, b) => assert.ok(Math.abs(a - b) < limits.relative * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

function one(id, coordinates, coefficient, { startDay = 0, endDay = null, policy = 'fishing', enabled = true } = {}) {
  return { id, name: id, cellIds: [], geometry: { type: 'Polygon', coordinates: [coordinates] }, startDay, endDay, enabled,
    policy, pattern: 'diagonal', provenance: 'Témoin Mbane 02F', status: 'experimental',
    application: coefficient === 'strict' ? { mode: 'strict' } : { mode: 'residual-pressure', coefficient } };
}

function put(input, rules) {
  const next = structuredClone(input);
  if (rules.length) next.configuration.reserves = {
    schemaVersion: 3, partsSha256: spatial.ecologicalGeometrySha256, reserves: rules,
  };
  return next;
}

async function preview(input) {
  return request(api, 'guiers-campaign/preview', input);
}

async function run(label, input, planned = undefined) {
  planned ??= await preview(input);
  assert.equal(planned.status, 200, JSON.stringify(planned.json.error));
  const execution = await request(api, 'guiers-campaign/run', { token: planned.json.token });
  assert.equal(execution.status, 200, JSON.stringify(execution.json.error));
  const { result, nativeSha256, runnerSha256 } = execution.json;
  const { activity, diagnostics, series, runId } = result;
  assert.ok(diagnostics.maximumMassResidualKg < limits.balanceKg);
  const nominalKmHours = activity.nets.reduce((sum, net) => sum + net.cumulativeKmHours, 0);
  const effectiveKmHours = activity.pressure?.total.effectiveKmHours ?? nominalKmHours;
  const report = { label, input, runId, nativeSha256, runnerSha256, nominalKmHours, effectiveKmHours,
    reserves: activity.pressure?.reserves, areaKm2: activity.reserves?.areasKm2, observations: series.dates,
    pressureTimeline: activity.pressure?.lake, caughtKg: series.mass.at(-2), residualKg: diagnostics.maximumMassResidualKg,
    responseBytes: execution.outputBytes, elapsedMs: execution.headersMs };
  reports.push(report);
  return { report, result, preview: planned.json };
}

const noReserve = await run('RES00', common);
same(noReserve.report.nominalKmHours, noReserve.report.effectiveKmHours);
const strict = put(common, [one('Plein-Perimetre', full, 'strict')]);
const denied = await preview(strict);
assert.equal(denied.status, 422);
const filtered = structuredClone(strict);
const excluded = filtered.configuration.boats.filter(boat => boat.zoneId === 'ZP08');
excluded.forEach(boat => { boat.active = false; });
const applied = await run('RES01', filtered);
assert.ok(applied.result.activity.nets.length < noReserve.result.activity.nets.length);
assert.ok(applied.result.shares.every(share => !share.reserveIds?.length));
applied.report.refused = { configuration: strict, error: denied.json, boatIds: excluded.map(boat => boat.id),
  nominalKmHours: noReserve.result.activity.nets.filter(net => excluded.some(boat => boat.id === net.boatId))
    .reduce((total, net) => total + net.cumulativeKmHours, 0) };

for (const [label, coefficient] of [['Témoin-0', 0], ['RES02', .25], ['RES03', .5], ['RES04', .75], ['RES05', 1]]) {
  const rule = one('Perimetre', partial, coefficient);
  const trial = await run(label, put(common, [rule]));
  const inside = trial.report.reserves.Perimetre;
  assert.ok(inside.nominalKmHours > 0 && inside.nominalKmHours < trial.report.nominalKmHours);
  same(inside.effectiveKmHours, coefficient * inside.nominalKmHours);
  same(trial.report.nominalKmHours, noReserve.report.nominalKmHours);
  same(trial.report.effectiveKmHours - inside.effectiveKmHours, trial.report.nominalKmHours - inside.nominalKmHours);
  assert.deepEqual(trial.result.activity.boats, noReserve.result.activity.boats);
  const { shares, series } = trial.result;
  assert.ok(shares.some(share => share.reserveIds?.includes(rule.id)));
  for (const [frame, day] of series.dates.entries()) {
    for (const [i, share] of shares.entries()) {
      const net = trial.result.activity.nets[share.net];
      const active = net.immersions.some(period => period.fromDay <= day && (period.toDay === null || day < period.toDay));
      const rate = share.reserveIds?.includes(rule.id) ? coefficient : 1;
      same(series.shares[3 * (frame * shares.length + i)], active ? rate * share.lengthKm : 0);
    }
  }
  if (coefficient === 1) same(trial.report.caughtKg, noReserve.report.caughtKg);
}

const single = structuredClone(common);
single.configuration.boats = [single.configuration.boats[0]];
single.configuration.boats[0].cycles[0].immersionHours = 108;
single.target.sampleStepDay = 30;
const sourcePreview = await preview(single);
assert.equal(sourcePreview.status, 200);
const operationDay = sourcePreview.json.assignments[0].operations[0].operationDay;
const day = Math.ceil(operationDay + .25);
const temporary = one('Fermeture', full, 'strict', { startDay: day, endDay: day + 1 });
const reopened = await run('F09–F12', put(single, [one('Partie', partial, .5, { endDay: day + 2 }), temporary]));
assert.ok(reopened.report.observations.includes(day) && reopened.report.observations.includes(day + 1));
assert.ok(reopened.report.reserves.Fermeture.nominalKmHours > 0);
same(reopened.report.reserves.Fermeture.effectiveKmHours, 0);
assert.ok(reopened.result.series.mass[3 * reopened.report.observations.indexOf(day) + 1] > 0);

const projected = structuredClone(common);
projected.target.reference = { ...projected.target.reference, id: 'H-500',
  graphSha256: references.find(row => row.id === 'H-500').graphSha256 };
const fine = await run('F15', put(projected, [one('Perimetre', partial, .25)]));
const coarse = reports.find(row => row.label === 'RES02');
same(fine.report.reserves.Perimetre.nominalKmHours, coarse.reserves.Perimetre.nominalKmHours);
same(fine.report.reserves.Perimetre.effectiveKmHours, coarse.reserves.Perimetre.effectiveKmHours);

const origin = spatial.ports.find(port => port.id === single.configuration.boats[0].startSite).coordinates;
const navRing = ring(origin[0] - .0001, origin[1] - .0001, origin[0] + .0001, origin[1] + .0001);
await run('F13', put(single, [one('Rive', navRing, 'strict')]));
const navigation = await preview(put(single, [one('Rive', navRing, 1, { policy: 'fishing-and-navigation' })]));
assert.equal(navigation.status, 422);
reports.push({ label: 'F14', error: navigation.json });

const exportReply = await request(api, 'guiers-campaign/export', reopened.report.input.configuration);
assert.equal(exportReply.status, 200, JSON.stringify(exportReply.json.error));
const imported = await request(api, 'guiers-campaign/import', exportReply.json);
assert.equal(imported.status, 200, JSON.stringify(imported.json.error));
const replay = await run('F17', { ...reopened.report.input, configuration: imported.json.configuration });
assert.equal(replay.report.nativeSha256, reopened.report.nativeSha256);
writeFileSync(evidence, JSON.stringify({ limits, reports }, null, 2));
console.log(`02F · ${reports.filter(row => row.runId).length} calculs natifs et refus vérifiés · ${evidence}`);
