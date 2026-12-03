import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import target from '../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };

const [runner, appFile, out, historical] = process.argv.slice(2, 6).map(file => resolve(file));
const nativeRecovery = process.argv[6] === '--native-recovery';
assert.ok(historical, 'Usage: node verify_experiment_8b_r.mjs RUNNER API_APP OUTPUT REFERENCE_8C [--native-recovery]');
process.env.IRRITATOR_RUNNER = runner;
const { buildApp } = await import(pathToFileURL(appFile));
const compiled = new URL('../../../', pathToFileURL(appFile));
const { fishingCatalog, planFishing } = await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { navigationGraph } = await import(new URL('apps/api/src/services/guiers-mobility.js', compiled));
const { ReserveManager, parseReserves } = await import(new URL('apps/api/src/services/guiers-reserves.js', compiled));
const { reserveArea, reserveReopening, reserveOverlaps } = await import(new URL('packages/contracts/guiers-reserves.js', compiled));
const { navigationIndex } = await import(new URL('packages/contracts/guiers-mobility.js', compiled));
const { makeFishingPreset } = await import(new URL('packages/contracts/guiers-fishing.js', compiled));
const { coupledFrameAt } = await import(new URL('packages/contracts/guiers-coupled.js', compiled));
const base = { schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: 0.25 };
const app = buildApp();
const evidence = {};
await mkdir(out, { recursive: true });

const selection = (...reserves) => ({ schemaVersion: 1, partsSha256: target.partsSha256, reserves });
const reserve = (id, cellIds, startDay = 0, endDay = null, policy = 'fishing') =>
  ({ id, name: 'Essai ' + id, cellIds, startDay, endDay, policy,
    pattern: 'diagonal', provenance: 'HydroLAKES H · qualification 8B-R', status: 'experimental' });
const siteCell = site => navigationGraph.nodes.find(node =>
  node.id === navigationGraph.sites.find(item => item.id === site).nodeId).cellId;
const short = (geometryId = 'G1', origin = 'X1', startHour = 6, immersionHours = 4) =>
  makeFishingPreset(fishingCatalog, 'reference', { geometryId, origin, startHour, immersionHours, haulHour: 0 });
const geometry = id => fishingCatalog.geometries.find(item => item.id === id);
const positive = net => [...new Set(net.portions.filter(part => part.cellId && part.lengthKm > 0).map(part => part.cellId))];
const g1 = geometry('G1');
const g2 = geometry('G2');
const destination = siteCell(g1.siteId);
const portion = positive(g1).find(id => id !== destination);
assert.ok(destination && portion && positive(g1).length > 1);
const options = (program, ...reserves) => ({ ...base, program: { ...program, reserves: selection(...reserves) } });

async function post(request, kind = 'coupled') {
  const begin = performance.now();
  const payload = nativeRecovery && kind === 'coupled' ? { ...request, nativeRecovery: true } : request;
  const response = await app.inject({ method: 'POST', url: '/api/v2/guiers-' + kind + '/run', payload });
  return { response, value: response.json(), durationMs: performance.now() - begin };
}

async function run(name, request) {
  const { response, value, durationMs } = await post(request);
  assert.equal(response.statusCode, 200, name + ' · ' + response.body.slice(0, 1200));
  if (nativeRecovery) {
    assert.equal(value.provenance.recovery, 'native-hsm-dated-qss3-transfer');
    assert.equal(value.recovery.transfers.length, value.activity.events.filter(event => event.kind !== 'deploy').length);
  }
  for (const [frame, day] of value.series.dates.entries()) {
    const configured = value.activity.reserves?.configuration.reserves ?? [];
    const blocked = new Set(configured.filter(row => reserveOverlaps(row, day, day, true)).flatMap(row => row.cellIds));
    for (const [i, cell] of value.cells.entries()) {
      if (!blocked.has(cell.id)) continue;
      const offset = 6 * (frame * value.cells.length + i);
      assert.equal(value.series.cells[offset + 2], 0);
      assert.equal(value.series.cells[offset + 3], 0);
    }
  }
  assert.ok(value.diagnostics.maximumMassResidualKg < 1e-9);
  evidence[name] = { durationMs, bytes: response.body.length, nativeMs: value.diagnostics.nativeMs,
    operations: value.activity.events.map(({ day, kind }) => ({ day, kind })),
    capturesKg: value.series.mass.at(-2), biomassKg: value.series.mass.at(-3),
    residualKg: value.diagnostics.maximumMassResidualKg, boundaryDays: value.activity.reserves?.boundaryDays ?? [] };
  return value;
}

async function refused(name, request, reason, kind = 'coupled') {
  const { response, value, durationMs } = await post(request, kind);
  assert.equal(response.statusCode, 422, name + ' · ' + response.body.slice(0, 1200));
  assert.equal(value.error.code, 'ACTIVE_RESERVE');
  assert.equal(value.error.restriction.stage, 'preflight');
  assert.equal(value.error.restriction.reason, reason);
  assert.equal(value.runId, undefined);
  assert.equal(value.events, undefined);
  assert.equal(value.recovery, undefined);
  evidence[name] = { durationMs, ...value.error };
  return value.error.restriction;
}

function simpleGraph(hasAlternative = true) {
  const node = (id, cellId) => ({ id, cellId });
  const edge = (id, from, to, lengthM, portions = []) => ({ id, from, to, lengthM, access: 'hypothetical', directed: true, portions });
  return { id: 'fixture', nodes: [node('O', null), node('X', null), node('D', null)],
    edges: [edge('interior', 'O', 'D', 2400, [{ cellId: portion, fromM: 1000, toM: 2000, boundaryTie: false }]),
      ...(hasAlternative ? [edge('touch', 'O', 'X', 1440, [{ cellId: portion, fromM: 500, toM: 500, boundaryTie: false }]),
        edge('detour', 'X', 'D', 1440, [{ cellId: destination, fromM: 0, toM: 1440, boundaryTie: true }])] : [])] };
}

function navigationFixtures() {
  const context = { boatId: 'P', siteId: 'D' };
  const walk = (graph, row, start) => {
    const manager = new ReserveManager(selection(row), graph, 7);
    const leg = manager.leg(context, navigationIndex(graph, new Set()), 'O', 'D',
      [{ edge: graph.edges[0], from: 'O', to: 'D', reversed: false }], 1, () => start);
    return { ...leg, detours: manager.result.navigationDetours };
  };
  const graph = simpleGraph();
  const A = reserve('A', [portion], 0.05, 0.2);
  const B = reserve('B', [portion], 0.05, 0.2, 'fishing-and-navigation');
  assert.equal(walk(graph, A, 0).steps[0].edge.id, 'interior');
  const chosen = walk(graph, B, 0);
  // Independently enumerate both simple paths and evaluate a known closure within the direct crossing.
  const candidates = [graph.edges.slice(0, 1), graph.edges.slice(1)];
  const admissible = candidates.filter(edges => !edges.some(edge => edge.id === 'interior' && 0 < B.endDay && B.startDay < 0.1));
  assert.deepEqual(chosen.steps.map(step => step.edge.id), admissible[0].map(edge => edge.id));
  assert.equal(chosen.arrival, 0.12);
  assert.equal(chosen.detours[0].reserves[0].id, B.id);
  assert.throws(() => walk(simpleGraph(false), B, 0), error => error.restriction?.edgeId === 'interior');
  assert.equal(walk(graph, B, 0.2).steps[0].edge.id, 'interior');
  const frontier = reserve('frontiere', [destination], 0, null, 'fishing-and-navigation');
  assert.equal(walk(graph, frontier, 0).steps[0].edge.id, 'interior');
  assert.throws(() => new ReserveManager(selection(B, frontier), graph, 7).leg(context,
    navigationIndex(graph, new Set()), 'O', 'D', [{ edge: graph.edges[0], from: 'O', to: 'D', reversed: false }], 1, () => 0));
  evidence['R6-fixture'] = { direct: 'interior', alternative: chosen.steps.map(step => step.edge.id),
    normalArrivalDay: 0.1, alternativeArrivalDay: chosen.arrival, afterReopening: 0.2, pointContactIgnored: true };
}

function diffusionFixture() {
  const row = reserve('R8', [portion], 0.125, 0.875);
  const program = short();
  // Keep the reference site's location, and place the whole experimental engin in the open cell.
  const experimental = { ...g1, portions: [{ ...g1.portions[0], cellId: destination, lengthKm: g1.lengthKm }] };
  const fitted = planFishing({ ...program, reserves: selection(row) }, navigationGraph,
    { ...fishingCatalog, geometries: [experimental] });
  const input = { ...fitted.nativeRequest, ecology: {
    cells: [{ id: portion, areaKm2: 1, initialBiomassKg: 100 }, { id: destination, areaKm2: 1, initialBiomassKg: 40 }],
    edges: [{ id: 'E', from: 0, to: 1, conductance: 0.1 }],
    shares: [{ net: 0, cell: 1, lengthKm: g1.lengthKm, beta: 0.05 }],
    quantumDensity: 0.01, sampleStepDay: 0.25, observationDays: fitted.reserves.result.boundaryDays,
  } };
  const native = spawnSync(runner, ['--guiers-coupled'], { input: JSON.stringify(input), encoding: 'utf8' });
  assert.equal(native.status, 0, native.stdout + native.stderr);
  const { coupled } = JSON.parse(native.stdout);
  const index = coupled.dates.indexOf(row.startDay);
  assert.ok(index > 0 && coupled.dates.includes(row.endDay));
  assert.equal(coupled.flux[0], 6);
  assert.ok(coupled.flux[index] > 0);
  assert.equal(coupled.cells[index * 12 + 2], 0);
  assert.equal(coupled.cells[index * 12 + 3], 0);
  assert.ok(coupled.mass.at(-2) > 0);
  const residual = Math.max(...coupled.mass.filter((_, i) => i % 3 === 2).map(Math.abs));
  assert.ok(residual < 1e-9);
  evidence['R8-deux-populations'] = { debitInitialKgJ: coupled.flux[0], debitFermetureKgJ: coupled.flux[index],
    capturesKg: coupled.mass.at(-2), residualKg: residual };
  return writeFile(resolve(out, 'R8-two-cells.json'), JSON.stringify({ input, coupled }));
}

try {
  for (const preset of ['S0', 'S1', 'S2']) {
    const value = await run('R0-' + preset, { ...base, preset });
    const expected = JSON.parse(await readFile(resolve(historical, preset + '.json'), 'utf8'));
    for (const key of ['series', 'cells', 'edges', 'shares']) assert.deepEqual(value[key], expected[key]);
  }
  const program = short();
  const baseline = await run('Guiers-sans-reserve', { ...base, program });
  const empty = await run('R0-liste-vide', options(program));
  assert.deepEqual(empty.series, baseline.series);
  assert.deepEqual(empty.configuration, baseline.configuration);
  assert.equal(empty.activity.reserves, undefined);
  const [deploy, remove] = baseline.activity.events.map(event => event.day);
  const closedDestination = reserve('Z1-destination', [destination]);
  await refused('R1-destination', options(program, closedDestination), 'destination');
  await refused('R1-activites-HTTP', options(program, closedDestination).program, 'destination', 'fishing');
  const closedPortion = reserve('Z1-portion', [portion]);
  const planned = reserve('Z1-temporaire', [portion], 0.75, 1.5);
  await refused('R3-filet-complet', options(program, closedPortion), 'net-operation');
  await run('R2-avant', options(program, planned));
  await refused('R2-pendant', options(short('G1', 'X1', 24), planned), 'net-operation');
  await run('R2-apres', options(short('G1', 'X1', 36), planned));
  await refused('R4-superposition', options(program, reserve('terminee', [portion], 0, deploy),
    reserve('toujours-active', [portion], 0, deploy + 1)), 'net-operation');
  assert.equal(reserveReopening([reserve('fin1', [portion], 0, 1), reserve('fin2', [portion], 1, 2)], 0.5), 2);
  assert.equal(reserveArea([portion, portion], new Map([[portion, { areaKm2: 1.9 }]])), 1.9);
  await run('R5-retrait-avant', options(program, reserve('retrait-avant', [portion], remove + 0.125, null)));
  await refused('R5-retrait-tardif', options(program, reserve('retrait-tardif', [portion], (deploy + remove) / 2, null)), 'net-immersion');
  const noRemoval = structuredClone(program);
  noRemoval.boats[0].trips.pop();
  await refused('R5-retrait-absent', options(noRemoval, reserve('horizon', [portion], program.endDay, null)), 'net-immersion');
  await refused('R7-pose-a-fermeture', options(program, reserve('pose-fermeture', [portion], deploy, deploy + 1)), 'net-operation');
  const reopened = await run('R7-pose-a-reouverture', options(program, reserve('pose-reouverture', [portion], 0, deploy)));
  assert.deepEqual(reopened.series, baseline.series);
  const removed = await run('R7-retrait-a-fermeture-A', options(program, reserve('retrait-A', [portion], remove, null)));
  assert.equal(removed.activity.events.at(-1).kind, 'remove');
  assert.equal(removed.series.mass[3 * coupledFrameAt(removed.series.dates, remove) + 1], removed.series.mass.at(-2));
  const withHaul = makeFishingPreset(fishingCatalog, 'reference', { haulHour: 4, immersionHours: 8 });
  const haulBaseline = await run('R7-temoin-releve', { ...base, program: withHaul });
  const haul = haulBaseline.activity.events.find(event => event.kind === 'haul').day;
  const rejectedHaul = await refused('R7-releve-a-fermeture', options(withHaul, reserve('releve-fermeture', [portion], haul, null)),
    'net-operation');
  assert.equal(rejectedHaul.operation, 'haul');
  await refused('R7-retrait-a-fermeture-B', options(program, reserve('retrait-B', [portion], remove, null,
    'fishing-and-navigation')), 'net-operation');
  navigationFixtures();
  await diffusionFixture();

  const mobility = { schemaVersion: 1, graphId: navigationGraph.id, endDay: 7, blockedEdges: [],
    boats: [{ id: 'P', origin: 'X1', destination: g1.siteId, startDay: 0, speedKmh: 6, waitDay: 0, roundTrip: true }] };
  const transitA = await post({ ...mobility, reserves: selection(closedDestination) }, 'mobility');
  assert.equal(transitA.response.statusCode, 200, transitA.response.body.slice(0, 1200));
  const transitB = reserve('transit-B', [destination], 0, null, 'fishing-and-navigation');
  await refused('R6-mobilite-HTTP', { ...mobility, reserves: selection(transitB) }, 'navigation', 'mobility');
  evidence['R6-transit-A'] = { segments: transitA.value.boats[0].segments.length, durationMs: transitA.durationMs };

  const rest = { ...program, endDay: 70, nets: [], boats: program.boats.map(boat => ({ ...boat, trips: [] })) };
  const permanent = await run('R1-permanente-repos', options({ ...rest, endDay: 7 }, closedDestination, closedPortion));
  assert.equal(permanent.activity.events.length, 0);
  assert.equal(permanent.series.mass.at(-2), 0);
  const repose = await run('Guiers-repos-30-et-60-jours', { ...options(rest, reserve('mois', [portion], 1, 31),
    reserve('deux-mois', [destination], 2, 62)), sampleStepDay: 1 });
  assert.equal(repose.activity.events.length, 0);
  assert.equal(repose.series.mass.at(-2), 0);
  assert.deepEqual(repose.activity.reserves.boundaryDays, [1, 2, 31, 62]);
  const shiftedProgram = short('G2', 'X3', 6, 24);
  const shift = await run('Guiers-Z1-fermee-redistribution-manuelle-Z2', options(shiftedProgram, closedPortion));
  assert.ok(shift.series.mass.at(-2) > 0);
  const z2 = positive(g2).find(id => id !== siteCell(g2.siteId));
  await refused('Guiers-Z2-permanente', options(shiftedProgram, reserve('Z2-permanente', [z2])), 'net-operation');
  await run('Guiers-Z2-temporaire-activite-Z1', options(program, reserve('Z2-temporaire', [z2], 0.3, 1.123)));

  const invalid = [reserve('vide', []), reserve('etrangere', ['C9999']), reserve('doublon', [portion, portion]),
    reserve('inverse', [portion], 4, 3), reserve('zero', [portion], 3, 3), reserve('negatif', [portion], -1, 1),
    reserve('politique', [portion], 0, null, 'unknown'), reserve('hors-borne', [portion], 0, 1001)];
  const invalidConfigs = [...invalid.map(row => selection(row)), selection(closedPortion, closedPortion),
    { ...selection(closedPortion), partsSha256: 'inconnue' },
    selection(...Array.from({ length: 17 }, (_, i) => reserve('limite-' + i, [portion]))),
    selection(...Array.from({ length: 5 }, (_, i) =>
      reserve('budget-' + i, baseline.cells.map(cell => cell.id))))];
  for (const reserves of invalidConfigs) {
    const { response, value } = await post({ ...base, program: { ...program, reserves } });
    assert.equal(response.statusCode, 400);
    assert.equal(value.error.code, 'INVALID_RESERVES');
  }
  assert.throws(() => parseReserves(selection(reserve('nan', [portion], NaN))), /date/);
  assert.throws(() => parseReserves(selection(reserve('infini', [portion], 0, Infinity))), /date/);
  evidence.R9 = { invalidHTTP: invalidConfigs.length, nonFinite: 2 };
  await writeFile(resolve(out, 'qualification.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify({ checks: Object.keys(evidence), cells: { destination, portion, z2 } }));
} finally {
  await app.close();
}
