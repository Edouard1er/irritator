import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compare, reference } from '../verify_experiment_8c.mjs';
import { qualifyFixtures } from './fixtures.mjs';
import { close, compareEffort, contrast, observe, sum } from './indicators.mjs';
import { makeCampaign, requestFor, selectZones } from './programs.mjs';

const [runner, appFile, out] = process.argv.slice(2, 5).map(file => resolve(file));
const horizon = Number(process.argv[5] ?? 7);
assert.ok(out && [7, 30, 60, 90].includes(horizon), 'Usage: node run.mjs RUNNER API_APP OUTPUT [7|30|60|90]');
const base = resolve(out, String(horizon));
await mkdir(base, { recursive: true });
const write = (file, data) => writeFile(resolve(base, file + '.json'), JSON.stringify(data) + '\n');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const engineSha256 = sha(await readFile(runner));
if (horizon !== 7) {
  const previous = JSON.parse(await readFile(resolve(out, horizon === 30 ? '7' : horizon === 60 ? '30' : '60', 'qualification.json'), 'utf8'));
  assert.equal(previous.qualified, true, 'Le palier précédent doit être qualifié.');
  assert.equal(previous.engineSha256, engineSha256);
}
process.env.IRRITATOR_RUNNER = runner;
const appUrl = pathToFileURL(appFile);
const compiled = new URL('../../../', appUrl);
const { buildApp } = await import(appUrl);
const { planCoupled, parseCoupledRequest } = await import(new URL('apps/api/src/services/guiers-coupled.js', compiled));
const { fishingCatalog } = await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { navigationGraph } = await import(new URL('apps/api/src/services/guiers-mobility.js', compiled));
const { makeFishingPreset, effortAt } = await import(new URL('packages/contracts/guiers-fishing.js', compiled));
const grid = horizon === 7 ? 0.25 : 1;
const trials = makeCampaign(horizon, makeFishingPreset, fishingCatalog);
const ecology = planCoupled({ schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: grid, program: trials[0].program }).nativeRequest.ecology;
assert.equal(ecology.cells.length, 449);
assert.equal(ecology.edges.length, 679);
assert.equal(navigationGraph.nodes.length, 1468);
assert.equal(navigationGraph.edges.length, 1480);
const definitions = selectZones(ecology.cells, ecology.edges, fishingCatalog, navigationGraph);
const plan = trials.map(trial => ({ ...trial, request: requestFor(trial, definitions, grid) }));
await write('zones', definitions);
await write('plan', plan);

function native(input) {
  const run = spawnSync(runner, ['--guiers-coupled'], { input: JSON.stringify(input), encoding: 'utf8',
    maxBuffer: 32 * 1024 ** 2, timeout: 60000 });
  assert.equal(run.status, 0, run.error?.message ?? (run.stdout + run.stderr).slice(0, 2000));
  return JSON.parse(run.stdout);
}
if (horizon === 7) await write('fixtures', qualifyFixtures(native));

const app = buildApp();
const evidence = {};
const results = {};
const observations = {};
const comparison = {};
const oracleCases = {};
const qual = { horizon, grid, engineSha256, model: 'QSS3 historique 8B-R · diffusion et prélèvement sans croissance',
  domain: { cells: ecology.cells.length, edges: ecology.edges.length, positions: navigationGraph.nodes.length,
    passages: navigationGraph.edges.length }, evidence, comparison, oracleCases, qualified: false };

function matchedSeries(a, b, minimum = Math.floor(horizon / grid) + 1) {
  assert.deepEqual(a.activity.events, b.activity.events);
  assert.deepEqual(a.activity.effort, b.activity.effort);
  assert.deepEqual(a.cells, b.cells);
  assert.deepEqual(a.edges, b.edges);
  assert.deepEqual(a.shares, b.shares);
  const bFrames = new Map(b.series.dates.map((day, i) => [day, i]));
  let common = 0;
  for (const [i, day] of a.series.dates.entries()) {
    const j = bFrames.get(day);
    if (j === undefined) continue;
    common++;
    for (const [key, width] of Object.entries({ cells: a.cells.length * 6, flux: a.edges.length, shares: a.shares.length * 3, mass: 3 })) {
      assert.deepEqual(a.series[key].slice(i * width, (i + 1) * width), b.series[key].slice(j * width, (j + 1) * width));
    }
  }
  assert.ok(common >= minimum, `${common} dates communes, minimum ${minimum}`);
  return common;
}

try {
  for (const { id, request, reject, zone = 'Z1-5', oracle } of plan) {
    const started = performance.now();
    const response = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run', payload: request });
    const result = response.json();
    const row = { httpStatus: response.statusCode, httpMs: performance.now() - started, bytes: Buffer.byteLength(response.payload),
      zone, status: 'pending' };
    evidence[id] = row;
    if (response.statusCode !== 200 || reject) {
      row.status = reject && result.error?.code === reject && response.statusCode === 422 && !result.runId ? 'expected-rejection' : 'rejected';
      row.diagnostic = result.error ?? { message: 'Réponse hors du contrat attendu.' };
      await write(id + '-rejection', { request, row, result });
      console.log(id, row.status, row.diagnostic.code);
      continue;
    }
    assert.deepEqual(result.cells, ecology.cells);
    assert.deepEqual(result.edges, ecology.edges);
    assert.deepEqual(result.parameters, { growthPerDay: 0, quantumDensityKgKm2: ecology.quantumDensity, betaKmPerDay: 0.05 });
    assert.equal(result.activity.endDay, horizon);
    const programId = sha(JSON.stringify({ ...request.program, reserves: undefined }));
    const post = observe(result, definitions, effortAt, programId);
    observations[id] = post;
    results[id] = result;
    const { cellData, cellColumns, ...indicators } = post;
    const compact = { ...indicators, zones: Object.fromEntries(Object.entries(post.zones)
      .map(([name, { history, ...other }]) => [name, { ...other, final: history.at(-1), initial: history[0] }])) };
    Object.assign(row, { status: 'qualified', ...post.global, programId, diagnostics: result.diagnostics,
      closure: post.episodes, localMaxKg: Math.max(...Object.values(post.zones).map(z => z.maxResidualKg)),
      referenceFinal: compact.zones[zone].final, referenceInitial: compact.zones[zone].initial });
    const derivedCells = { order: 'date, population, indicateur', columns: cellColumns, data: cellData,
      provenance: { effort: 'intégrale exacte entre opérations natives', capture: 'somme des cumuls natifs filet–population',
        diffusion: 'débits nets natifs répartis par signe et orientation', protected: 'appartenance à l’union à la date fermée',
        variance: 'stock continu divisé par l’aire aquatique et pondération surfacique' } };
    if (oracle) {
      const input = planCoupled(parseCoupledRequest(request)).nativeRequest;
      const raw = native(input);
      for (const key of ['dates', 'cells', 'mass', 'shares', 'flux']) assert.deepEqual(raw.coupled[key], result.series[key]);
      const oracleStarted = performance.now();
      const checks = compare(input.ecology, raw);
      const lastDate = raw.coupled.dates.at(-1);
      const [state] = reference(input.ecology, raw.netEmissions, [lastDate]);
      const members = new Set(definitions[zone].cellIds);
      const exactNet = sum(input.ecology.cells.map((cell, i) => members.has(cell.id) ? cell.initialBiomassKg - state[i] : 0)) -
        sum(input.ecology.shares.map(({ cell }, i) => members.has(input.ecology.cells[cell].id) ? state[input.ecology.cells.length + i] : 0));
      const [withoutDiffusion] = reference({ ...input.ecology, edges: [] }, raw.netEmissions, [lastDate]);
      const oracleCatch = values => sum(Array.from(values.slice(input.ecology.cells.length)));
      oracleCases[id] = { ...checks, oracleMs: performance.now() - oracleStarted,
        transferErrorKg: row.referenceFinal.netKg - exactNet, oracleTransferKg: exactNet,
        oracleCaptureKg: oracleCatch(state), oracleCaptureWithoutDiffusionKg: oracleCatch(withoutDiffusion) };
      if (!checks.trajectoryQualified) row.status = 'outside-trajectory-tolerance';
      await write(id + '-oracle-input', { input, events: raw.netEmissions });
    }
    await write(id, { engineSha256, status: row.status, request, result, indicators, derivedCells });
    console.log(id, row.status, row.caughtKg, row.effortKmHours);
  }
  for (const [a, b] of [['ER1', 'ER1-temoin'], ['ER2', 'ER5'], ['ER3', 'ER4'], ['ER3-grille-0.1', 'ER3'],
    ['ER6-Z2-programme-initial', 'ER0'], ['ER7-reouverture', 'ER0']]) {
    if (!results[a] || !results[b]) continue;
    comparison[a + '/' + b] = { equalFrames: matchedSeries(results[a], results[b],
      a === 'ER3-grille-0.1' ? Math.floor(horizon / 0.5) + 1 : undefined) };
  }
  for (const [id, result] of Object.entries(results)) {
    if (id === 'ER0' || !observations.ER0) continue;
    const zone = evidence[id].zone;
    comparison[id + '−ER0'] = { ...contrast(observations[id], observations.ER0, zone),
      ...compareEffort(results.ER0, result, effortAt) };
  }
  if (results.ER3 && results.ER0) {
    const a = evidence.ER3;
    const b = evidence.ER0;
    for (const key of ['activeBoats', 'activeNets', 'trips']) assert.equal(a[key], b[key]);
    for (const key of ['effortKmHours', 'immersionHours']) close(a[key], b[key], 1e-9, key);
    assert.deepEqual(a.operations, b.operations);
    for (const [i, other] of results.ER0.activity.nets.entries()) {
      const net = results.ER3.activity.nets[i];
      assert.equal(net.declaredLengthKm, other.declaredLengthKm);
      assert.equal(net.immersions.length, other.immersions.length);
      close(net.immersionHours, other.immersionHours, 1e-9, net.id);
    }
    comparison.diffusionInteractionCaptureKg = (oracleCases.ER3.oracleCaptureKg - oracleCases.ER0.oracleCaptureKg)
      - (oracleCases.ER3.oracleCaptureWithoutDiffusionKg - oracleCases.ER0.oracleCaptureWithoutDiffusionKg);
  }
  if (results['ER3-grille-0.1']) {
    comparison.quadrature = Object.fromEntries(['ER3', 'ER3-grille-0.1'].map(id => [id,
      observations[id].zones['Z1-5'].maxQuadratureGapKg]));
    for (const id of ['ER6-Z2', 'ER6-faible', 'ER6-forte', 'ER6-surface-10', 'ER6-surface-20', 'ER7-1j', 'ER7-superposition']) {
      if (results[id]) comparison[id + '/ER2'] = { equalFrames: matchedSeries(results[id], results.ER2),
        ...contrast(observations[id], observations.ER2, evidence[id].zone) };
    }
  }
  const repeated = await app.inject({ method: 'POST', url: '/api/v2/guiers-coupled/run', payload: plan[0].request });
  if (results.ER0) {
    assert.equal(repeated.statusCode, 200);
    const result = repeated.json();
    assert.deepEqual(result.series, results.ER0.series);
    assert.deepEqual(result.activity.events, results.ER0.activity.events);
    qual.repeatedSeriesSha256 = sha(JSON.stringify(result.series));
  }
  qual.qualified = Object.values(evidence).every(row => row.status === 'qualified' || row.status === 'expected-rejection');
} finally {
  await write('qualification', qual);
  await app.close();
}
if (!qual.qualified) process.exitCode = 1;
