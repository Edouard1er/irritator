import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { compare, reference } from '../verify_experiment_8c.mjs';
import { conservative, courant } from './conservative.mjs';

const [runner, api, out] = process.argv.slice(2).map(path => resolve(path));
assert.ok(out, 'Usage: node lake.mjs RUNNER API_APP OUTPUT');
mkdirSync(out, { recursive: true });
process.env.IRRITATOR_RUNNER = runner;
const appURL = pathToFileURL(api);
const compiled = new URL('../../../', appURL);
const { buildApp } = await import(appURL);
const { parseCoupledRequest, planCoupled } = await import(new URL('apps/api/src/services/guiers-coupled.js', compiled));
const { fishingCatalog } = await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { makeFishingPreset } = await import(new URL('packages/contracts/guiers-fishing.js', compiled));
const base = { schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: 1 };
const app = buildApp();
const results = {};
const requested = makeFishingPreset(fishingCatalog, 'reference');

function weekly(endDay) {
  return { ...requested, endDay, boats: requested.boats.map(boat => ({
    ...boat, trips: Array.from({ length: Math.ceil(endDay / 7) }, (_, i) =>
      boat.trips.map(trip => ({ ...trip, id: trip.id + '-s' + (i + 1),
        timing: 'startDay' in trip.timing ? { startDay: trip.timing.startDay + i * 7 } : trip.timing }))).flat(),
  })) };
}

function compareP4(config, ops, p4) {
  const { cells, edges, shares } = config.ecology;
  const max = { density: 0, rmsDensity: 0, stock: 0, catch: 0, individualCatch: 0, flux: 0 };
  const oracle = reference(config.ecology, ops, p4.samples.map(row => row.day));
  const area = cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
  const initial = cells.reduce((sum, cell) => sum + cell.initialBiomassKg, 0);
  for (const [j, row] of p4.samples.entries()) {
    const expected = oracle[j];
    let weighted = 0;
    let catchError = 0;
    const byNet = new Map();
    for (const [i, cell] of cells.entries()) {
      const error = Math.abs(row.density[i] - expected[i] / cell.areaKm2);
      max.density = Math.max(max.density, error);
      max.stock = Math.max(max.stock, Math.abs(row.stock[i] - expected[i]));
      weighted += error ** 2 * cell.areaKm2;
    }
    max.rmsDensity = Math.max(max.rmsDensity, Math.sqrt(weighted / area));
    for (const [i, { net }] of shares.entries()) {
      const error = row.captures[i] - expected[cells.length + i];
      max.individualCatch = Math.max(max.individualCatch, Math.abs(error));
      catchError += error;
      byNet.set(net, (byNet.get(net) ?? 0) + error);
    }
    max.catch = Math.max(max.catch, Math.abs(catchError), ...Array.from(byNet.values(), Math.abs));
    for (const { from, to, conductance } of edges) {
      const gradient = (row.density[from] - expected[from] / cells[from].areaKm2) -
        (row.density[to] - expected[to] / cells[to].areaKm2);
      max.flux = Math.max(max.flux, Math.abs(conductance * gradient));
    }
  }
  return { ...max, trajectoryQualified: max.density <= 0.01 && max.rmsDensity <= 0.003 &&
    max.stock <= 0.01 && max.catch <= 0.01 && max.flux <= 0.001,
    conservationQualified: p4.metrics.maxLocalScaled <= 1e-11 && p4.metrics.mass <= 1e-11 * initial };
}

async function campaign(name, request) {
  const started = performance.now();
  const http = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run', payload: request });
  const value = http.json();
  const row = { status: http.statusCode, httpMs: performance.now() - started, httpBytes: Buffer.byteLength(http.payload),
    endDay: request.program?.endDay, rejection: value.error };
  results[name] = row;
  if (http.statusCode !== 200) return;
  const plan = planCoupled(parseCoupledRequest(request));
  const config = plan.nativeRequest;
  row.endDay = config.endDay;
  row.operations = config.trips.length;
  const result = spawnSync(runner, ['--guiers-coupled'], { input: JSON.stringify(config), encoding: 'utf8', maxBuffer: 8 * 1024 ** 2 });
  assert.equal(result.status, 0, result.stderr);
  const raw = JSON.parse(result.stdout);
  const { dates, models, connections, physicalSteps, transitions, messages, collectionMs, mass } = raw.coupled;
  for (const key of ['dates', 'cells', 'flux', 'shares', 'mass']) assert.deepEqual(raw.coupled[key], value.series[key]);
  row.P0 = { ...compare(config.ecology, raw), models, connections, physicalSteps, transitions, messages, collectionMs,
    nativeMs: raw.nativeMs, bytes: Buffer.byteLength(result.stdout), guards: 0, quantumChanges: 0,
    finalBiomass: mass.at(-3), finalCatch: mass.at(-2) };
  const ops = raw.netEmissions.map(([day, net, op]) => [day, net, op]);
  const reserves = (value.activity.reserves?.configuration?.reserves ?? []).flatMap(reserve =>
    reserve.cellIds.map(id => ({ cell: config.ecology.cells.findIndex(cell => cell.id === id),
      start: reserve.startDay, end: reserve.endDay ?? Infinity })));
  assert.ok(reserves.every(row => row.cell >= 0));
  const p4 = conservative(config, ops, dates, reserves);
  row.P4 = { status: p4.status, courant, ...p4.metrics,
    ...(p4.status === 'finished' ? compareP4(config, ops, p4) : {}) };
  if (p4.samples) row.P4.bytes = Buffer.byteLength(JSON.stringify(p4.samples));
  writeFileSync(resolve(out, name + '-request.json'), JSON.stringify(config));
  writeFileSync(resolve(out, name + '-curves.json'), JSON.stringify({ operations: ops, dates, P0: mass,
    P4: p4.samples?.map(({ stock, captures }) => [stock.reduce((a, b) => a + b, 0), captures.reduce((a, b) => a + b, 0)]) }));
}

try {
  const empty = structuredClone(requested);
  empty.boats.forEach(boat => { boat.trips = []; });
  const geo = fishingCatalog.geometries.find(row => row.id === 'G2');
  const cell = geo.portions.find(part => part.cellId && part.lengthKm > 0).cellId;
  const target = (await import(new URL('packages/contracts/guiers-native-reference.json', compiled),
    { with: { type: 'json' } })).default;
  const protectedProgram = { ...requested, reserves: { schemaVersion: 1, partsSha256: target.partsSha256,
    reserves: [{ id: 'Z2-temporaire', name: 'Z2 temporaire', cellIds: [cell], startDay: 0.3, endDay: 1.123,
      policy: 'fishing', pattern: 'diagonal', provenance: 'HydroLAKES H', status: 'experimental' }] } };
  for (const [name, request] of Object.entries({
    diffusion: { ...base, program: empty }, reference: { ...base, preset: 'reference' },
    S0: { ...base, preset: 'S0' }, S1: { ...base, preset: 'S1' }, S2: { ...base, preset: 'S2' },
    'trois-cycles': { ...base, preset: 'reference', repeatCycles: 3 }, reserve: { ...base, program: protectedProgram },
    ...Object.fromEntries([7, 30, 60, 90].map(day => ['hebdomadaire-' + day, { ...base, program: weekly(day) }])),
  })) {
    await campaign(name, request);
    writeFileSync(resolve(out, 'qualification.json'), JSON.stringify(results, null, 2) + '\n');
    console.log(name, results[name].status, results[name].P4?.status, results[name].P4?.steps);
  }
} finally {
  await app.close();
}
