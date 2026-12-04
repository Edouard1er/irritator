import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fixture, near, route, sites, spatialBench, terms } from './verify-9b-2.mjs';

const out = resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'build-graphe-9b-3');
const { launch, save, verify } = spatialBench(out);
const fixtures = 'fixtures-9b-3/';
const campaigns = 'lac-9b-3/';
for (const folder of [fixtures, campaigns]) mkdirSync(resolve(out, folder), { recursive: true });
const key = (accountId, zone) => JSON.stringify([accountId, zone]);
const initial = (accountId, zone, expectedKg) => ({
  accountId, zone, expectedKg, provenance: 'Estimation initiale synthétique, kg par cycle',
});

function withKnowledge(request, alpha = .5) {
  const memories = new Map();
  for (const op of request.spatialChoice.opportunities)
    for (const a of op.alternatives) {
      const id = key(op.accountId, a.zone);
      if (!memories.has(id)) memories.set(id, initial(op.accountId, a.zone, a.expectedKg));
    }
  return { ...request, spatialChoice: { ...request.spatialChoice,
    knowledge: { schemaVersion: 1, mode: 'adaptive', alpha, initial: [...memories.values()] } } };
}

// 9B.2 rechecks the physical witness, admissibility and the full ledger. This
// oracle updates its state only from the independently summed 8C.2 transfers.
function memoryOracle(request) {
  const { alpha, initial: seeds } = request.spatialChoice.knowledge;
  const state = new Map(seeds.map(s => [key(s.accountId, s.zone), {
    accountId: s.accountId, zone: s.zone, initialKg: s.expectedKg, provenance: s.provenance,
    currentKg: s.expectedKg, observationCount: 0, lastObservedKg: null, lastObservationDay: null,
  }]));
  const completed = new Map();
  return {
    read(op, a, decision, index) {
      const memory = state.get(key(op.accountId, a.zone));
      const row = decision.alternatives[index];
      const day = route(request.trips[a.trips.at(-1)]).finish;
      assert.equal(row.plannedReturnDay, day);
      assert.equal(row.cycleStatus, decision.selected === row.label ? 'completed' : 'cancelled');
      assert.equal(row.estimateProvenance, memory.provenance);
      assert.equal(row.observationCount, memory.observationCount);
      assert.equal(row.estimateOrigin, memory.observationCount && alpha !== 0 ? 'learned' : 'declared');
      assert.ok(decision.readMicrostep < row.estimateReadMicrostep && row.estimateReadMicrostep < decision.decisionMicrostep);
      assert.ok(memory.lastObservationDay === null || memory.lastObservationDay < decision.day);
      return memory.currentKg;
    },
    complete(op, a, realized) {
      const memory = state.get(key(op.accountId, a.zone));
      const previousKg = memory.currentKg;
      const observedKg = realized.recovered;
      const updatedKg = (1 - alpha) * previousKg + alpha * observedKg;
      const day = route(request.trips[a.trips.at(-1)]).finish;
      Object.assign(memory, { currentKg: updatedKg, lastObservedKg: observedKg, lastObservationDay: day,
        observationCount: memory.observationCount + 1 });
      const cycleId = op.id + ':' + sites[op.alternatives.indexOf(a)];
      completed.set(cycleId, { cycleId, opportunityId: op.id, accountId: op.accountId, zone: a.zone, day,
        previousKg, observedKg, updatedKg, errorKg: observedKg - previousKg, observationCount: memory.observationCount });
    },
    finish(knowledge) {
      assert.equal(knowledge.schemaVersion, 1);
      assert.equal(knowledge.mode, 'adaptive');
      assert.equal(knowledge.alpha, alpha);
      assert.deepEqual(new Map(knowledge.memories.map(m => [key(m.accountId, m.zone), m])), state);
      const seen = new Set();
      let previousDay = -1;
      for (const { observationMicrostep, updateMicrostep, ...entry } of knowledge.updates) {
        assert.ok(!seen.has(entry.cycleId));
        seen.add(entry.cycleId);
        assert.deepEqual(entry, completed.get(entry.cycleId));
        assert.ok(observationMicrostep > 0 && updateMicrostep > observationMicrostep);
        assert.ok(entry.day >= previousDay);
        previousDay = entry.day;
      }
      assert.equal(seen.size, completed.size);
    },
  };
}

const results = {};
const one = (series, tariff) => [{ opportunities: series, tariff }];
const potential = (day, options) => terms(day, 'P2', { expected: [12, 9], ...options });
const money = { initial: 10_000 };

function physicalFixture(series, tariff = money) {
  // Isolated analytical bench. Diffusive supply between cycles changes the
  // stock available in A. These fixed synthetic inputs target 4 and 10 kg
  // under the historical QSS3 profile and are separate from the H campaigns.
  const request = fixture(one(series, tariff), { captureRate: .8 });
  request.ecology.quantumDensity = .001;
  request.ecology.cells[0].initialBiomassKg = 4.157753182424474;
  request.ecology.cells.push({ areaKm2: 100, initialBiomassKg: 3402.5650740986657 });
  request.ecology.edges = [{ from: 0, to: 2, conductance: .13 }];
  return request;
}

function qualify(id, request, expected, directory = fixtures) {
  const adapt = request.spatialChoice.knowledge?.mode === 'adaptive';
  const rows = verify(id, request, expected, directory, adapt ? memoryOracle(request) : undefined);
  const evidencePath = directory + id + '-bilan';
  const evidence = JSON.parse(readFileSync(resolve(out, evidencePath + '.json')));
  Object.assign(rows, activityMetrics(evidence.choices));
  save(evidencePath, { ...evidence, ...rows });
  return rows;
}

function activityMetrics(decisions) {
  const byAccount = new Map();
  for (const decision of decisions) {
    const count = byAccount.get(decision.accountId) ?? { completed: 0, stayed: 0, zoneChanges: 0, absoluteErrors: [] };
    byAccount.set(decision.accountId, count);
    const chosen = decision.alternatives.find(a => a.label === decision.selected);
    if (!chosen) {
      count.stayed++;
      continue;
    }
    count.completed++;
    count.zoneChanges += Number(count.lastZone !== undefined && count.lastZone !== chosen.zone);
    count.lastZone = chosen.zone;
    count.absoluteErrors.push(Math.abs(decision.realized.recovered - chosen.expectedKg));
  }
  return {
    cyclesObserved: [...byAccount.values()].reduce((n, count) => n + count.completed, 0),
    activities: Object.fromEntries([...byAccount].map(([account, { absoluteErrors, ...count }]) => [
      account, { ...count, meanAbsoluteErrorKg: absoluteErrors.length
        ? absoluteErrors.reduce((total, error) => total + error, 0) / absoluteErrors.length : null },
    ])),
  };
}
function checkWeights(rows, observations, estimates) {
  assert.equal(rows.learning.updates.length, observations.length);
  rows.learning.updates.forEach((m, i) => {
    near(m.observedKg, observations[i], 'Transfert manuel');
    near(m.updatedKg, estimates[i], 'Estimation manuelle');
  });
}

results.MEM1 = qualify('MEM1', withKnowledge(physicalFixture([potential(.25)])), ['A']);
checkWeights(results.MEM1, [4], [8]);
results.MEM2 = qualify('MEM2', withKnowledge(physicalFixture([
  potential(.25, { expected: [12, 1] }), potential(5.25),
])), ['A', 'A']);
checkWeights(results.MEM2, [4, 10], [8, 9]);
results.MEM8 = qualify('MEM8', withKnowledge(physicalFixture([potential(.25), potential(5.25)])), ['A', 'B']);
near(results.MEM8.learning.updates[1].previousKg, 9, 'Première visite en B');
assert.ok(results.MEM8.balances[0].cash > 820);

results.MEM0 = {};
for (const [i, policy] of ['P0', 'P1', 'P2', 'P3'].entries()) {
  const req = fixture(one([terms(.25, policy), terms(2.25, policy)], money));
  req.spatialChoice.knowledge = { schemaVersion: 1, mode: 'fixed' };
  const select = ['B', 'A', 'B', 'A'][i];
  results.MEM0[policy] = qualify('MEM0-' + policy, req, [select, select]);
  const { knowledge: _fixed, ...historical } = req.spatialChoice;
  const declared = launch({ ...req, spatialChoice: historical });
  const fixed = launch(req);
  assert.equal(declared.status, 0);
  for (const name of ['nativeSpatialChoice', 'emissions', 'netEmissions'])
    assert.deepEqual(fixed.data[name], declared.data[name]);
  for (const name of ['dates', 'cells', 'shares', 'flux', 'mass'])
    assert.deepEqual(fixed.data.coupled[name], declared.data.coupled[name]);
  for (const name of ['accounts', 'transactions', 'conditionalOperations'])
    assert.deepEqual(fixed.data.nativeEconomy[name], declared.data.nativeEconomy[name]);
}
const zero = () => fixture(one([potential(.25, { expected: [10, 4] })], money), { captureRate: 0 });
results.MEM3 = qualify('MEM3', withKnowledge(zero()), ['A']);
checkWeights(results.MEM3, [0], [5]);

results.MEM4 = qualify('MEM4', withKnowledge(fixture(one([
  potential(.25, { boatAvailable: false }), terms(2.25, 'P3', { expected: [1, 1] }),
], { initial: 219 }))), ['stay', 'stay']);
assert.equal(results.MEM4.learning.updates.length, 0);
for (const alpha of [0, 1]) {
  const test = results['MEM5-' + alpha] = qualify('MEM5-' + alpha,
    withKnowledge(physicalFixture([potential(.25, { expected: [12, 1] }), potential(5.25)]), alpha), ['A', 'A']);
  const [update] = test.learning.updates;
  assert.equal(update.updatedKg, alpha === 0 ? 12 : update.observedKg);
}
results.MEM6 = qualify('MEM6', withKnowledge(physicalFixture([potential(.25)])), ['A']);
const neverVisited = results.MEM6.learning.memories.find(m => m.zone === 'B');
assert.deepEqual([neverVisited.currentKg, neverVisited.observationCount, neverVisited.lastObservationDay], [9, 0, null]);
results['MEM6-P1'] = qualify('MEM6-P1', withKnowledge(physicalFixture([
  terms(.25, 'P1', { expected: [12, 25] }), terms(5.25, 'P1'),
])), ['A', 'A']);
checkWeights(results['MEM6-P1'], [4, 10], [8, 9]);

results.MEM7 = qualify('MEM7', withKnowledge(fixture([
  { opportunities: [potential(.25)], tariff: money },
  { opportunities: [potential(.25, { boatAvailable: false, expected: [7, 15] })], tariff: money },
])), ['A', 'stay']);
assert.equal(results.MEM7.learning.memories.find(m => m.accountId === 'P2' && m.zone === 'A').currentKg, 7);

const gain = day => terms(day, 'P3', { expected: [12, 9] });
results.MEM9 = qualify('MEM9', withKnowledge(physicalFixture([gain(.25), gain(5.25)],
  { ...money, price: 40, fraction: .5 })), ['A', 'stay']);
assert.equal(results.MEM9.cyclesObserved, 1);

const multiple = fixture(one([potential(.25)], money), { haul: true });
for (const a of multiple.spatialChoice.opportunities[0].alternatives) {
  const [deploy, haul, withdraw] = a.trips;
  const trip = { ...multiple.trips[haul], startDay: multiple.trips[deploy].startDay + .75 };
  a.trips = [deploy, haul, multiple.trips.length, withdraw];
  multiple.economy.trips.push({ ...multiple.economy.trips[haul], order: multiple.trips.length });
  multiple.trips.push(trip);
}
results.MEM10 = qualify('MEM10', withKnowledge(multiple), ['A']);
assert.equal(results.MEM10.cyclesObserved, 1);
const full = launch(withKnowledge(multiple));
assert.equal(full.data.coupled.recovery.transfers.length, 3);

const labels = physicalFixture([potential(.25), potential(5.25)]);
labels.spatialChoice.opportunities[1].alternatives.reverse();
results.MEM11 = qualify('MEM11', withKnowledge(labels), ['A', 'A']);
assert.deepEqual(results.MEM11.learning.updates.map(m => m.zone), ['A', 'B']);

const reopen = [
  potential(.25, { expected: [12, 1] }), potential(2.25, { permitted: [false, false] }), potential(5.25),
];
results.MEM12 = qualify('MEM12', withKnowledge(physicalFixture(reopen)), ['A', 'stay', 'A']);
checkWeights(results.MEM12, [4, 10], [8, 9]);

const partial = withKnowledge({ ...multiple, endDay: 1.1 });
const cut = launch(partial);
save(fixtures + 'MEM13-natif', { request: partial, ...cut });
assert.equal(cut.status, 0, JSON.stringify(cut.data.error));
assert.equal(cut.data.nativeSpatialChoice.decisions[0].alternatives[0].cycleStatus, 'in-progress');
assert.equal(cut.data.coupled.recovery.transfers.length, 2);
assert.deepEqual(cut.data.coupled.recovery.transfers, full.data.coupled.recovery.transfers.slice(0, 2));
for (const field of ['emissions', 'netEmissions'])
  assert.deepEqual(cut.data[field], full.data[field].filter(row => row[0] <= partial.endDay));
assert.deepEqual(cut.data.nativeEconomy.transactions,
  full.data.nativeEconomy.transactions.filter(row => row.day <= partial.endDay));
assert.deepEqual(cut.data.nativeSpatialChoice.knowledge.updates, []);
assert.equal(cut.data.nativeSpatialChoice.knowledge.memories[0].currentKg, 12);
assert.equal(cut.data.nativeSpatialChoice.knowledge.memories[0].observationCount, 0);
assert.ok(cut.data.nativeEconomy.conditionalOperations.some(p => p.status === 'pending' && p.day > partial.endDay));
assert.ok(cut.data.nativeEconomy.conditionalOperations.every(p => p.status !== 'pending' || p.day > partial.endDay));
results.MEM13 = { transfers: cut.data.coupled.recovery.transfers, status: 'in-progress' };
const finalTrip = multiple.trips[multiple.spatialChoice.opportunities[0].alternatives[0].trips.at(-1)];
const { arrival, finish } = route(finalTrip);
for (const [label, endDay, expectedUpdates] of [['en-retour', (arrival + finish) / 2, 0], ['a-quai', finish, 1]]) {
  const request = withKnowledge({ ...multiple, endDay });
  const boundary = launch(request);
  save(fixtures + 'MEM13-' + label, { request, ...boundary });
  assert.equal(boundary.status, 0, JSON.stringify(boundary.data.error));
  assert.deepEqual(boundary.data.coupled.recovery.transfers, full.data.coupled.recovery.transfers);
  assert.equal(boundary.data.nativeSpatialChoice.knowledge.updates.length, expectedUpdates);
  assert.equal(boundary.data.nativeSpatialChoice.decisions[0].alternatives[0].cycleStatus,
    expectedUpdates ? 'completed' : 'in-progress');
}
console.log('MEM13 · deux relèves avant l’horizon, aucune écriture de mémoire');

const invalid = withKnowledge(physicalFixture([potential(.25), potential(5.25)]));
const withdrawal = invalid.spatialChoice.opportunities[1].alternatives[0].trips.at(-1);
invalid.trips[withdrawal].startDay += .1;
const refused = launch(invalid);
assert.notEqual(refused.status, 0);
assert.match(JSON.stringify(refused.data.error), /Non-comparable fishing effort/);
save(fixtures + 'MEM14-rejet', { request: invalid, ...refused });
results.MEM14 = refused.data.error;
console.log('MEM14 · différence d’immersion rejetée');
for (const [label, change, message] of [
  ['alpha', knowledge => { knowledge.alpha = 1.01; }, /alpha/],
  ['estimation-negative', knowledge => { knowledge.initial[0].expectedKg = -1; }, /expectedKg/],
  ['duplicate', knowledge => { knowledge.initial.push(knowledge.initial[0]); }, /Duplicate adaptive initial estimate/],
]) {
  const request = withKnowledge(physicalFixture([potential(.25), potential(5.25)]));
  change(request.spatialChoice.knowledge);
  const rejection = launch(request);
  assert.notEqual(rejection.status, 0);
  assert.match(JSON.stringify(rejection.data.error), message);
  save(fixtures + 'validation-' + label, { request, ...rejection });
}
save(fixtures + 'qualification', results);

if (process.argv.includes('--summaries-only')) {
  const lake = JSON.parse(readFileSync(resolve(out, campaigns + 'qualification.json')));
  for (const [id, metrics] of Object.entries(lake)) {
    const path = campaigns + id + '-bilan';
    const evidence = JSON.parse(readFileSync(resolve(out, path + '.json')));
    Object.assign(metrics, activityMetrics(evidence.choices));
    save(path, { ...evidence, ...metrics });
  }
  save(campaigns + 'qualification', lake);
} else if (!process.argv.includes('--fixtures-only')) {
  const service = file => import(pathToFileURL(resolve(out, 'api/apps/api/src/services', file + '.js')));
  const { planSpatialChoice } = await service('guiers-spatial-choice');
  const { planCoupled } = await service('guiers-coupled');
  const { fishingCatalog } = await service('guiers-fishing');
  const { default: assets } = await import('../../web/packages/contracts/guiers-native-reference.json', { with: { type: 'json' } });
  const configuration = { schemaVersion: 1, nativeRecovery: true, betaKmPerDay: .05, sampleStepDay: .25 };
  const zones = ['Z1', 'Z2'];
  const geometryB = fishingCatalog.geometries.find(g => g.id === 'G2');
  const lake = {};
  for (const count of [1, 2]) {
    const template = planCoupled({ ...configuration, preset: 'S0', repeatCycles: count === 1 ? 3 : 2 }).fishing.request;
    const boats = template.boats.slice(0, count);
    const nets = template.nets.slice(0, count);
    const program = { ...template,
      nets: [...nets, ...nets.map(net => ({ ...net, id: net.id + '-b', geometryId: geometryB.id }))],
      boats: boats.map(boat => ({ ...boat, trips: [...boat.trips, ...boat.trips.map(trip => ({
        ...trip, id: trip.id + '-b', netId: trip.netId + '-b', destination: geometryB.siteId,
      }))] })),
    };
    const weights = [[12, 12.5], [13, 8]];
    const initialWeights = boats.flatMap(({ id }, i) => zones.map((zone, a) => initial('compte/' + id, zone, weights[i][a])));
    const forecast = policy => boats.flatMap(({ id, trips }, i) => trips.filter(t => t.operation === 'deploy').map(t => ({
      boatId: id, day: t.timing.startDay, policy, habitual: 'A', boatAvailable: true,
      estimatesSource: 'Hypothèses synthétiques déclarées 9B.2, kg par cycle',
      alternatives: weights[i].map(expectedKg => ({ expectedKg, netAvailable: true, institutionalAllowed: true })),
    })));
    const accounts = initialCash => Object.fromEntries(boats.map(({ id }, i) => [id, {
      initialCash: initialCash[i], fishPrice: 1500, fuelPrice: 1000,
      fuel: { mode: 'distance', rate: .22 }, otherPerTrip: 1000, soldFraction: .75,
    }]));
    const adaptive = alpha => ({ schemaVersion: 1, mode: 'adaptive', alpha, initial: initialWeights });
    const fixed = { schemaVersion: 1, mode: 'fixed' };
    const request = (physical, policy, cash, mode) =>
      planSpatialChoice({ ...configuration, program: physical }, zones, forecast(policy), accounts(cash), mode).nativeRequest;
    for (const [budget, cash] of (count === 1 ? [['suffisant', [220_000]], ['contraint', [20_000]]]
      : [['suffisant', [220_000, 160_000]]])) {
      for (const policy of ['P2', 'P3']) {
        const prefix = [count, budget, policy].join('-');
        for (const [label, mode] of [['fixe', fixed], ['alpha-0,5', adaptive(.5)],
          ...(count === 1 && budget === 'suffisant' ? [['alpha-0', adaptive(0)], ['alpha-1', adaptive(1)]] : [])]) {
          const id = prefix + '-' + label;
          const nativeRequest = request(program, policy, cash, mode);
          lake[id] = qualify(id, nativeRequest, undefined, campaigns);
        }
        if (count === 1 && budget === 'suffisant') {
          const reference = id => JSON.parse(readFileSync(resolve(out, campaigns, prefix + '-' + id + '-natif.json'))).data;
          const control = reference('fixe'), nullLearning = reference('alpha-0');
          assert.deepEqual(control.emissions, nullLearning.emissions);
          assert.deepEqual(control.netEmissions, nullLearning.netEmissions);
          for (const column of ['dates', 'cells', 'shares', 'flux', 'mass'])
            assert.deepEqual(control.coupled[column], nullLearning.coupled[column]);
          assert.deepEqual(control.coupled.recovery.transfers, nullLearning.coupled.recovery.transfers);
          assert.deepEqual(control.nativeEconomy.accounts, nullLearning.nativeEconomy.accounts);
          assert.deepEqual(control.nativeEconomy.conditionalOperations, nullLearning.nativeEconomy.conditionalOperations);
          const used = data => data.nativeSpatialChoice.decisions.map(d => [
            d.cashBefore, d.selected, d.reason, d.alternatives.map(a => [a.expectedKg, a.estimatedCost, a.expectedGain]),
          ]);
          assert.deepEqual(used(control), used(nullLearning));
        }
      }
    }
    if (count === 1) {
      const geometryA = fishingCatalog.geometries.find(g => g.id === 'G1');
      const reserve = { schemaVersion: 1, partsSha256: assets.partsSha256, reserves: [{
        id: 'fermeture-z1', name: 'Fermeture expérimentale Z1', cellIds: [geometryA.portions.find(p => p.cellId).cellId],
        startDay: 2, endDay: 4, policy: 'fishing', pattern: 'diagonal', status: 'experimental', provenance: 'MEM12',
      }] };
      const restricted = request({ ...program, reserves: reserve }, 'P0', [220_000], adaptive(.5));
      assert.deepEqual(restricted.spatialChoice.opportunities.map(op => op.alternatives[0].institutionalAllowed),
        [true, false, true]);
      lake['fermeture-temporaire'] = qualify('fermeture-temporaire', restricted, ['A', 'stay', 'A'], campaigns);
    }
    save(campaigns + 'qualification', lake);
  }
}


