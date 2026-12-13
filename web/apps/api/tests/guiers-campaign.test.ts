import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import pure from '../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import { campaignQuotas, defaultFleetTemplate, generateCampaignFleet, type CampaignConfiguration,
  type CampaignPreview, type CampaignRun, type CampaignTarget, type FleetTemplate } from '../../../packages/contracts/guiers-campaign.js';
import { historicalInitialKg } from '../../../packages/contracts/guiers-ecology.js';
import { coupledNetCapture } from '../../../packages/contracts/guiers-coupled.js';
import { effortAt, makeFishingPreset, type FishingResult } from '../../../packages/contracts/guiers-fishing.js';
import geography from '../../../packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { buildApp } from '../src/app.js';
import { readConfig } from '../src/config/index.js';
import { guiersBudget } from '../src/services/guiers-budget.js';
import { exportCampaign, importCampaign, prepareCampaign } from '../src/services/guiers-campaign.js';
import { fishingCatalog } from '../src/services/guiers-fishing.js';
import { navigationGraph } from '../src/services/guiers-mobility.js';

function configuration(template: Partial<FleetTemplate> = {}): CampaignConfiguration {
  return { schemaVersion: 1, id: 'recette-11d', name: 'Qualification 11D', provenance: 'Tests 11D', epoch: '2026-01-01',
    endDay: 7, graphId: fishingCatalog.graphId, ecologicalGeometrySha256: fishingCatalog.ecologicalGeometrySha256,
    domainSha256: fishingCatalog.domainSha256, blockedEdges: [], strategy: { mode: 'fixed', geometryId: 'G1' },
    ...generateCampaignFleet({ ...defaultFleetTemplate, ...template }) };
}

const fishing = { mode: 'fishing' } as const;
const coupled = { mode: 'coupled', sampleStepDay: 1, betaKmPerDay: 0.05 } as const;
const ecology = { ...coupled, mode: 'ecology', ecology: { profile: 'historical', biomassKg: historicalInitialKg,
  distribution: { mode: 'historical' }, capacity: { mode: 'density', value: 100 }, growthPerDay: 0.1, diffusionFactor: 1,
  mechanisms: { growth: true, diffusion: true, fishing: true } } } as const;
const close = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance,
  `${actual} ≠ ${expected} ± ${tolerance}`);
const plan = (configuration: CampaignConfiguration, target: CampaignTarget = fishing) => prepareCampaign({ configuration, target }).preview;

test('Calendrier récurrent · partage du budget et exécution native des séances trouvées', async t => {
  const draft = configuration({ boatCount: 3, activeCount: 3, count: 1 });
  draft.adaptive = { mode: 'proximity' };
  draft.boats.forEach(boat => {
    boat.recurrence = { frequency: 'regular', intervalHours: 48, destinations: 'stable', missed: 'cancel' };
  });
  const original = guiersBudget.adaptivePlacements;
  try {
    guiersBudget.adaptivePlacements = 6;
    const { document, program, assignments } = plan(draft);
    const resolution = document.resolution!.plan;
    assert.equal(resolution.placements, 6);
    assert.equal(resolution.searchLimited, true);
    assert.deepEqual(resolution.boats.map(boat => boat.placementsExamined), [2, 2, 2]);
    for (const boat of resolution.boats) {
      assert.equal(boat.state, 'operational');
      assert.equal(boat.theoreticalDepartures, 4);
      assert.equal(boat.sessions.filter(session => session.state === 'planned').length, 2);
      assert.equal(boat.sessions.filter(session => session.searchLimited).length, 1);
      const limit = boat.diagnostics.find(conflict => conflict.searchBudget);
      assert.ok(limit?.sessionId);
      assert.deepEqual(limit.searchBudget, { resource: 'GUIERS_ADAPTIVE_PLACEMENTS', globalLimit: 6,
        requested: 3, available: 2, examined: 2 });
    }
    assert.equal(assignments.length, 6);
    assert.equal(program.nets.length, 6);
    assert.equal(importCampaign(document).resolution!.sha256, document.resolution!.sha256);
    const app = buildApp(readConfig());
    t.after(() => app.close());
    const response = await app.inject({ method: 'POST', url: '/api/v2/guiers-campaign/preview',
      payload: { configuration: draft, target: fishing } });
    assert.equal(response.statusCode, 200, response.body.slice(0, 350));
    const preview = response.json<CampaignPreview>();
    const run = await app.inject({ method: 'POST', url: '/api/v2/guiers-campaign/run', payload: { token: preview.token } });
    assert.equal(run.statusCode, 200, run.body.slice(0, 350));
    const native = run.json<CampaignRun>();
    assert.equal(native.mode, 'fishing');
    assert.equal(native.nativeSha256, preview.native.sha256);
    close(effortAt(native.result.effort.lake, draft.endDay).cumulativeKmHours, 6 * 48);
  } finally {
    guiersBudget.adaptivePlacements = original;
  }
});

test('Génération, répartition et imports vérifiables', () => {
  const draft = configuration({ boatCount: 10, activeCount: 5, ownerCount: 2, equipmentCount: 2, count: 3, stayAtSite: true });
  draft.strategy = { mode: 'balanced', candidates: ['G2', 'G1'] };
  const preview = plan(draft);
  assert.equal(preview.resources.boats, 10);
  assert.equal(preview.resources.actors, 2);
  assert.equal(preview.resources.activeBoats, 5);
  assert.equal(preview.resources.equipment, 20);
  assert.equal(preview.resources.nets, 15);
  assert.equal(preview.resources.trips, 45);
  assert.deepEqual(preview.quotas, { G1: 8, G2: 7 });
  assert.deepEqual(campaignQuotas({ mode: 'weighted', unit: 'percent', weights: { G1: 50, G2: 30, G3: 20 } }, 7),
    { G1: 4, G2: 2, G3: 1 });
  assert.deepEqual(campaignQuotas({ mode: 'weighted', unit: 'count', weights: { G1: 2, G2: 1 } }, 3), { G1: 2, G2: 1 });
  assert.throws(() => campaignQuotas({ mode: 'weighted', unit: 'percent', weights: { G1: 50 } }, 7), /somme des pourcentages/);
  const ids = preview.program.boats.flatMap(boat => boat.trips.map(trip => trip.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(draft.boats[0]!.cycles.map(cycle => cycle.equipmentId), ['F001', 'F002', 'F001']);
  assert.deepEqual(importCampaign(JSON.parse(JSON.stringify(preview.document))), preview.document);
  assert.equal(exportCampaign({ ...draft, boats: [...draft.boats].reverse() }).sha256, preview.document.sha256);
  assert.throws(() => importCampaign({ ...preview.document, sha256: '0'.repeat(64) }), /Empreinte/);
  assert.throws(() => importCampaign({ ...preview.document, schemaVersion: 2 }), /version/);
  assert.throws(() => plan(configuration({ equipmentCount: 1, speedKmh: 0 })), /Vitesse/);
  assert.throws(() => plan(configuration({ haulHours: [24] })), /relèves/);
  assert.throws(() => generateCampaignFleet({ ...defaultFleetTemplate, boatCount: 307 }), /Budget de préparation/);
});

test('Collecte de campagne · dates simultanées et dates distinctes', () => {
  const draft = configuration({ boatCount: 10, activeCount: 10, count: 2 });
  const common = plan(draft, ecology).resources;
  assert.ok(common.plannedObservationDates < common.maximumObservationDates);
  draft.boats[0]!.cycles[0]!.departure = { startHour: 6 + 1e-8 };
  const staggered = plan(draft, ecology).resources;
  assert.equal(staggered.maximumObservationDates, common.maximumObservationDates);
  assert.equal(staggered.plannedObservationDates, common.plannedObservationDates + 3);
  assert.ok(staggered.estimatedObservationValues > common.estimatedObservationValues);
});

test('Planification des heures, disponibilité et débarquement distinct', () => {
  const draft = configuration({ count: 3, frequency: 'calendar', calendar: [6, 48, 108], returnSite: 'X2' });
  draft.boats[0]!.cycles[1]!.geometryId = 'G2';
  draft.boats[0]!.cycles[1]!.immersionHours = 36;
  draft.boats[0]!.cycles[1]!.stayAtSite = true;
  draft.boats[0]!.cycles[2]!.immersionHours = 18;
  const preview = plan(draft);
  assert.equal(preview.resources.plannedEffortKmHours, 156);
  assert.deepEqual(preview.assignments.map(cycle => cycle.geometryId), ['G1', 'G2', 'G1']);
  assert.equal(preview.program.boats[0]!.trips[2]!.returnSite, 'X2');
  assert.equal(preview.program.boats[0]!.trips[3]!.origin, 'X2');
  assert.ok(preview.assignments[0]!.operations[0]!.operationDay > preview.assignments[0]!.operations[0]!.departureDay);
  for (const row of preview.assignments) {
    const [pose, haul, remove] = row.operations;
    assert.ok(pose!.operationDay >= pose!.departureDay);
    close((haul!.operationDay - pose!.operationDay) * 24, 12);
    close((remove!.operationDay - pose!.operationDay) * 48, row.plannedEffortKmHours);
  }
  assert.throws(() => plan(configuration({ count: 2, intervalHours: 24 })), /indisponibles/);
  assert.throws(() => plan(configuration({ haulHours: [0.001] })), /relève trop rapprochée/);
  assert.throws(() => plan({ ...configuration(), endDay: 1 }), /horizon/);
  assert.throws(() => plan({ ...configuration(), endDay: 8 }, ecology), /0,1 à 7/);
  const resting = plan(configuration({ count: 2, frequency: 'rest', restHours: 9, stayAtSite: true }));
  close((resting.assignments[1]!.operations[0]!.departureDay - resting.assignments[0]!.operations.at(-1)!.finishDay) * 24, 9);
  assert.equal(resting.assignments[0]!.operations[1]!.distanceKm, 0);
  assert.ok(resting.assignments[0]!.operations.at(-1)!.distanceKm > 0);
  const fixed = plan(configuration({ count: 2, frequency: 'fixed' }));
  close(fixed.assignments[1]!.operations[0]!.departureDay, fixed.assignments[0]!.operations.at(-1)!.finishDay);
});

test('D6–D8 · graine canonique, réserve temporaire sur l’immersion et fermeture totale', () => {
  const draft = configuration({ boatCount: 5, activeCount: 5, count: 3, stayAtSite: true });
  draft.strategy = { mode: 'random', candidates: ['G2', 'G1'], seed: 75 };
  const first = plan(draft);
  const repeat = plan({ ...draft, boats: [...draft.boats].reverse(), strategy: { ...draft.strategy, candidates: ['G1', 'G2'] } });
  assert.equal(first.native.sha256, repeat.native.sha256);
  assert.deepEqual(first.assignments, repeat.assignments);
  assert.notEqual(first.native.sha256, plan({ ...draft, strategy: { ...draft.strategy, seed: 76 } }).native.sha256);
  const g1 = fishingCatalog.geometries.find(item => item.id === 'G1')!;
  const reserve = { id: 'R1', name: 'Réserve témoin', provenance: 'Recette 11D', status: 'experimental' as const,
    cellIds: [g1.portions[0]!.cellId!], startDay: 0.8, endDay: 1, pattern: 'diagonal' as const, policy: 'fishing' as const };
  const temporary = { ...configuration({ stayAtSite: true }), reserves: { schemaVersion: 1 as const, partsSha256: geography.partsSha256, reserves: [reserve] } };
  assert.throws(() => plan(temporary), /réserve/i);
  const alternative = plan({ ...temporary, strategy: { mode: 'random', candidates: ['G1', 'G2'], seed: 5 } });
  assert.deepEqual(alternative.assignments[0]?.candidates, ['G2']);
  const reopened = plan({ ...temporary, reserves: { ...temporary.reserves, reserves: [{ ...reserve, startDay: 0, endDay: 0.2 }] } });
  assert.equal(reopened.assignments[0]?.geometryId, 'G1');
  const all = { ...reserve, cellIds: pure.populations.map(cell => cell.id), startDay: 0, endDay: null };
  assert.throws(() => plan({ ...temporary, strategy: draft.strategy, reserves: { ...temporary.reserves, reserves: [all] } }), /aucune destination/);
});

test('TCP D1–D5 et D9 · effort natif, captures, transferts et bilan écologique', async t => {
  const quiet = { ...readConfig(), logLevel: 'silent' } as ReturnType<typeof readConfig>;
  const app = buildApp(quiet);
  t.after(() => app.close());
  const address = await app.listen({ port: 0, host: '127.0.0.1' });
  async function post<T>(endpoint: string, body: unknown) {
    const response = await fetch(`${address}/api/v2/${endpoint}`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body) });
    assert.equal(response.status, 200, await response.clone().text().then(text => text.slice(0, 350)));
    return await response.json() as T;
  }
  async function run(draft: CampaignConfiguration, target: CampaignTarget) {
    const preview = await post<CampaignPreview>('guiers-campaign/preview', { configuration: draft, target });
    const result = await post<CampaignRun>('guiers-campaign/run', { token: preview.token });
    assert.equal(preview.native.sha256, result.nativeSha256);
    assert.equal(preview.document.sha256, result.campaignSha256);
    assert.match(result.runnerSha256, /^[0-9a-f]{64}$/);
    return { preview, result };
  }
  const d1 = await run(configuration(), fishing);
  assert.equal(d1.result.mode, 'fishing');
  const reference = await post<FishingResult>('guiers-fishing/run', makeFishingPreset(fishingCatalog, 'reference'));
  assert.deepEqual(d1.result.result.events.map(({ day, kind }) => [day, kind]), reference.events.map(({ day, kind }) => [day, kind]));
  close(d1.result.result.nets[0]!.cumulativeKmHours, 48);
  const d2 = await run(configuration({ count: 3 }), fishing);
  assert.equal(d2.result.mode, 'fishing');
  close(effortAt(d2.result.result.effort.lake, 7).cumulativeKmHours, 144);
  const changed = configuration({ frequency: 'calendar', calendar: [6, 48, 108], returnSite: 'X2' });
  Object.assign(changed.boats[0]!.cycles[1]!, { geometryId: 'G2', immersionHours: 36, stayAtSite: true });
  Object.assign(changed.boats[0]!.cycles[2]!, { immersionHours: 18 });
  const d3 = await run(changed, fishing);
  assert.equal(d3.result.mode, 'fishing');
  close(effortAt(d3.result.result.effort.lake, 7).cumulativeKmHours, 156);
  const landing = navigationGraph.sites.find(site => site.id === 'X2')!.nodeId;
  assert.equal(d3.result.result.boats[0]!.trips[2]!.events.at(-1)!.nodeId, landing);
  const d4 = await run(configuration({ immersionHours: 96, haulHours: [24, 48, 72] }), coupled);
  assert.equal(d4.result.mode, 'coupled');
  const result = d4.result.result;
  close(result.activity.nets[0]!.cumulativeKmHours, 192);
  const transfer = result.recovery!.transfers;
  assert.deepEqual(transfer.map(row => row.kind), ['haul', 'haul', 'haul', 'remove']);
  assert.ok(transfer.every(row => row.quantityKg > 0 && row.ownerId === 'U001' && row.boatId === 'P001'));
  const [free, caught] = result.series.mass.slice(-3);
  const [retained, recovered, residual] = result.recovery!.series.mass.slice(-3);
  close(retained!, 0); close(caught!, recovered!); close(recovered!, transfer.reduce((sum, row) => sum + row.quantityKg, 0));
  close(free! + retained! + recovered!, historicalInitialKg, 1e-8); close(residual!, 0, 1e-8);
  const d5 = [];
  for (const variant of ['concentration', 'réduction', 'redistribution']) {
    const activeCount = variant === 'réduction' ? 5 : 10;
    const draft = configuration({ boatCount: 10, activeCount, ownerCount: 10, count: 2, stayAtSite: true });
    if (variant === 'redistribution') draft.strategy = { mode: 'balanced', candidates: ['G1', 'G2'] };
    const { result: runResult } = await run(draft, ecology);
    assert.equal(runResult.mode, 'ecology');
    const row = runResult.result;
    const effort = effortAt(row.activity.effort.lake, 7).cumulativeKmHours;
    const production = row.series.productionTotalKg.at(-1)!;
    const [free, caught] = row.series.mass.slice(-3);
    const [retained, recovered] = row.recovery!.series.mass.slice(-3);
    close(effort, activeCount * 96);
    assert.ok(production > 0);
    close(free! + retained! + recovered! - production, historicalInitialKg, 1e-8);
    close(caught!, recovered!);
    close(row.activity.nets.reduce((sum, _net, index) => sum + coupledNetCapture(row, row.series.dates.length - 1, index), 0), caught!);
    assert.ok(row.diagnostics.maximumLocalResidualKg < 1e-8);
    assert.equal(row.activity.boats.filter(boat => boat.trips.length).length, activeCount);
    assert.ok(row.activity.boats.slice(activeCount).every(boat => boat.distanceKm === 0 && boat.cumulativeKmHours === 0));
    d5.push({ variant, free, caught, recovered, production, effort, cpue: caught! / effort, zones: Object.fromEntries(Object.entries(row.activity.effort.zones)
      .map(([id, history]) => [id, effortAt(history, 7).cumulativeKmHours])) });
  }
  assert.notDeepEqual(d5[0]?.zones, d5[2]?.zones);
  t.diagnostic(JSON.stringify({ d4: { transfers: transfer.map(row => row.quantityKg), free, caught, residual }, d5 }));
});

test('TCP D10 · montée en charge par parcours et limites propres', async t => {
  const app = buildApp(readConfig());
  t.after(() => app.close());
  const address = await app.listen({ port: 0, host: '127.0.0.1' });
  const metrics = [];
  const evidence = process.env.GUIERS_CAMPAIGN_EVIDENCE;
  const payloads = evidence && join(dirname(evidence), 'programmes-banc');
  if (payloads) mkdirSync(payloads, { recursive: true });
  async function call(endpoint: string, body: unknown) {
    const start = performance.now();
    const input = JSON.stringify(body);
    const response = await fetch(`${address}/api/v2/${endpoint}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: input });
    const text = await response.text();
    return { status: response.status, httpMs: performance.now() - start, inputBytes: Buffer.byteLength(input),
      outputBytes: Buffer.byteLength(text), json: JSON.parse(text) };
  }
  for (const [count, cycles] of [[1, 2], [5, 3], [10, 2], [25, 1], [50, 1], [100, 1], [200, 1], [306, 1]] as const) {
    const generationStart = performance.now();
    const draft = configuration({ boatCount: count, activeCount: count, ownerCount: count, count: cycles });
    const generationMs = performance.now() - generationStart;
    const mobility = await call('guiers-mobility/run', { schemaVersion: 1, graphId: draft.graphId, endDay: 7, blockedEdges: [],
      boats: draft.boats.map(boat => ({ id: boat.id, origin: boat.startSite, destination: fishingCatalog.geometries[0]!.siteId,
        startDay: 0.25, speedKmh: boat.speedKmh, waitDay: 0, roundTrip: true })) });
    if (count <= 50) assert.equal(mobility.status, 200, JSON.stringify(mobility.json.error));
    if (count > 100) assert.equal(mobility.status, 422);
    metrics.push({ count, mode: 'mobility', ...mobility, json: mobility.json.diagnostics ?? mobility.json.error });
    for (const stayAtSite of count === 50 || count === 100 ? [false, true] : [false]) {
      for (const boat of draft.boats) for (const cycle of boat.cycles) cycle.stayAtSite = stayAtSite;
      for (const target of [fishing, coupled, ecology]) {
        const preview = await call('guiers-campaign/preview', { configuration: draft, target });
        if (count > 100) {
          assert.equal(preview.status, 422);
          assert.match(preview.json.error.message, /100 disponibles/);
        }
        if (count <= 25) assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
        const base = { count, cycles, stayAtSite, mode: target.mode, generationMs, ...preview, json: preview.json.resources ?? preview.json.error };
        if (preview.status !== 200) { metrics.push(base); continue; }
        const native = await call('guiers-campaign/run', { token: preview.json.token });
        if (count <= 25) assert.equal(native.status, 200, JSON.stringify(native.json.error));
        if (payloads && native.status === 200) writeFileSync(join(payloads, `${count}-${target.mode}-${Number(stayAtSite)}.json`),
          JSON.stringify(preview.json.native));
        metrics.push({ ...base, native: { ...native, json: native.json.result ? {
          diagnostics: native.json.result.diagnostics, activity: native.json.result.activity?.diagnostics,
          events: native.json.result.activity?.events.length ?? native.json.result.events?.length,
        } : native.json.error } });
      }
    }
  }
  if (evidence) writeFileSync(evidence, JSON.stringify(metrics, null, 2));
});
