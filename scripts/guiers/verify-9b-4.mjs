import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fixture, near, route, sites, spatialBench, terms } from './verify-9b-2.mjs';

const out = resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'build-graphe-9b-4');
const { launch, save, verify } = spatialBench(out);
const fixtures = 'fixtures-9b-4/', lake = 'lac-9b-4/';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
for (const directory of [fixtures, lake]) mkdirSync(resolve(out, directory), { recursive: true });
const key = (account, zone) => JSON.stringify([account, zone]);

function prepare(request, horizon, options = {}) {
  const fractions = new Map();
  for (const op of request.spatialChoice.opportunities)
    op.alternatives.forEach(({ zone }, i) => {
      fractions.set(key(op.accountId, zone), { accountId: op.accountId, zone,
        eta: [0.8, 0.2][i], provenance: 'Fraction capturable synthétique par cycle' });
    });
  request.spatialChoice.anticipation = { schemaVersion: 1, horizon, fractions: [...fractions.values()], ...options };
  return request;
}

function memory(request) {
  const config = request.spatialChoice.knowledge;
  if (config?.mode !== 'adaptive') return undefined;
  const state = new Map(config.initial.map(seed => [key(seed.accountId, seed.zone),
    { kg: seed.expectedKg, count: 0, lastDay: -1 }]));
  const updates = new Map();
  return {
    read(op, alt, decision, i) {
      const entry = state.get(key(op.accountId, alt.zone));
      const trace = decision.alternatives[i];
      assert.equal(trace.observationCount, entry.count);
      assert.ok(entry.lastDay < decision.day);
      return entry.kg;
    },
    complete(op, alt, realized) {
      const entry = state.get(key(op.accountId, alt.zone));
      const previousKg = entry.kg, observedKg = realized.recovered;
      const updatedKg = (1 - config.alpha) * previousKg + config.alpha * observedKg;
      entry.kg = updatedKg;
      entry.lastDay = route(request.trips[alt.trips.at(-1)]).finish;
      updates.set(op.id, { previousKg, observedKg, updatedKg, day: entry.lastDay, observationCount: ++entry.count });
    },
    finish(result) {
      assert.equal(result.updates.length, updates.size);
      for (const row of result.updates) {
        const expected = updates.get(row.opportunityId);
        for (const [field, value] of Object.entries(expected)) near(row[field], value, field);
        assert.ok(row.observationMicrostep < row.updateMicrostep);
      }
      for (const row of result.memories) {
        const entry = state.get(key(row.accountId, row.zone));
        near(row.currentKg, entry.kg, 'Mémoire finale');
        assert.equal(row.observationCount, entry.count);
      }
    },
  };
}

function oracle(op, predictions, decision, request) {
  const trace = decision.anticipation, plan = request.spatialChoice.anticipation;
  const future = request.spatialChoice.opportunities.find(o => o.accountId === op.accountId && o.day > op.day);
  const horizon = future ? plan.horizon : 1;
  assert.equal(trace.horizon, horizon);
  assert.equal(trace.requestedHorizon, plan.horizon);
  assert.equal(trace.rule, op.policy === 'P2' ? 'capture' : 'gain');
  assert.deepEqual(trace.candidates.map(c => c.program), plan.programOrder ?? ['A', 'B', 'stay']);
  const eta = op.alternatives.map(a => plan.fractions.find(f => f.accountId === op.accountId && f.zone === a.zone).eta);
  const stock = predictions.map(({ kg }, i) => kg / eta[i]);
  for (const [i, init] of trace.initial.entries()) {
    assert.equal(init.zone, op.alternatives[i].zone);
    assert.equal(init.eta, eta[i]);
    near(init.stockKg, stock[i], 'Stock initial');
    near(init.expectedKg, predictions[i].kg, 'Mémoire initiale');
  }
  const microsteps = [decision.readMicrostep, trace.requestMicrostep, trace.initializationMicrostep,
    trace.executionMicrostep, trace.responseMicrostep, decision.decisionMicrostep];
  assert.equal(new Set(microsteps).size, microsteps.length);
  assert.deepEqual(microsteps, [...microsteps].sort((a, b) => a - b));
  const evaluated = new Map();
  for (const [i, candidate] of trace.candidates.entries()) {
    assert.equal(candidate.scenario, i);
    assert.equal(candidate.cycles.length, horizon);
    if (trace.fallback) {
      assert.equal(candidate.status, 'budget-exceeded');
      assert.equal(candidate.captureKg, undefined);
      assert.ok(candidate.cycles.every(c => c.captureKg === undefined));
      continue;
    }
    assert.equal(candidate.status, 'success');
    assert.ok(candidate.runCalls > horizon && candidate.runCalls <= trace.maxChildRunCalls);
    const zone = sites.indexOf(candidate.program);
    const tariff = request.economy.tariffs[op.boat];
    let cash = decision.cashBefore, gain = 0, total = 0, expenses = 0, admissible = true;
    for (const [j, row] of candidate.cycles.entries()) {
      const at = j ? future : op;
      assert.equal(row.internalTime, j + 1);
      assert.equal(row.departureDay, at.day);
      const chosen = zone < 0 ? undefined : at.alternatives.find(a => a.zone === op.alternatives[zone].zone);
      const trips = chosen?.trips.map(t => route(request.trips[t])) ?? [];
      const sum = values => values.reduce((a, b) => a + b, 0);
      const fuel = tariff.fuelPrice * tariff.rate * sum(trips.flatMap(trip =>
        trip.stages.map(s => tariff.hourly ? s.hours : s.distance)));
      const other = trips.length * tariff.tripCost;
      const kg = chosen ? stock[zone] * eta[zone] * (1 - eta[zone]) ** j : 0;
      const revenue = kg * (chosen ? tariff.fraction * tariff.price : 0);
      const affordable = !chosen || cash >= fuel + other + (at.minimumCash ?? 0);
      near(row.fuel, fuel, 'Carburant prévu');
      near(row.other, other, 'Frais prévus');
      near(row.captureKg, kg, 'Prélèvement analytique');
      near(row.revenue, revenue, 'Recette attendue à la fin du cycle');
      row.stockKg.forEach((n, a) => near(n, stock[a] * (a === zone ? (1 - eta[a]) ** (j + 1) : 1), 'Stock analytique'));
      assert.equal(row.returnDay, trips.at(-1)?.finish ?? at.day);
      assert.equal(row.affordable, affordable);
      assert.equal(row.permitted, chosen?.institutionalAllowed ?? true);
      assert.equal(row.available, chosen ? chosen.boatAvailable && chosen.netAvailable : true);
      admissible &&= affordable && row.permitted && row.available;
      expenses += fuel + other;
      total += kg;
      gain += revenue - fuel - other;
      cash += revenue - fuel - other;
      near(row.cashAfter, cash, 'Solde après cycle');
    }
    assert.equal(candidate.admissible, admissible);
    near(candidate.captureKg, total, 'Captures cumulées');
    near(candidate.expenses, expenses, 'Dépenses cumulées');
    near(candidate.gain, gain, 'Gain cumulé');
    near(candidate.cashAfter, cash, 'Argent restant');
    evaluated.set(candidate.program, { admissible, score: op.policy === 'P2' ? total : gain });
  }
  if (trace.fallback) return 'stay';
  const order = op.policy === 'P2' ? ['A', 'B', 'stay'] : ['stay', 'A', 'B'];
  return order.filter(p => evaluated.get(p).admissible)
    .sort((a, b) => evaluated.get(b).score - evaluated.get(a).score)[0];
}

function qualify(id, request, expected, directory = fixtures) {
  const result = verify(id, request, expected, directory, memory(request),
    request.spatialChoice.anticipation ? oracle : undefined);
  const resultFile = directory + id + '-bilan';
  const report = read(resolve(out, resultFile + '.json'));
  const { data } = read(resolve(out, directory + id + '-natif.json'));
  const errors = [];
  for (const row of report.choices) {
    if (!row.anticipation) {
      if (row.selected !== 'stay') errors.push(row.realized.recovered -
        row.alternatives.find(a => a.label === row.selected).expectedKg);
      continue;
    }
    if (row.selected === 'stay') {
      assert.equal(row.anticipation.realizedKg, null);
      assert.equal(row.anticipation.firstCycleErrorKg, null);
      assert.deepEqual(Object.values(row.realized), [0, 0, 0, 0]);
      continue;
    }
    const capture = row.anticipation.candidates.find(c => c.program === row.selected).cycles[0].captureKg;
    near(row.anticipation.realizedKg, row.realized.recovered, 'Capture effectivement ramenée');
    near(row.anticipation.firstCycleErrorKg, row.realized.recovered - capture, 'Erreur du premier cycle');
    errors.push(row.anticipation.firstCycleErrorKg);
  }
  if (data.nativeSpatialChoice.anticipation) result.anticipation = data.nativeSpatialChoice.anticipation;
  result.absoluteErrorKg = errors.length ? errors.reduce((sum, kg) => sum + Math.abs(kg), 0) / errors.length : null;
  save(resultFile, { ...report, ...result });
  return result;
}

const candidate = (id, action, decision = 0) => read(resolve(out, fixtures, id + '-bilan.json'))
  .choices[decision].anticipation.candidates.find(c => c.program === action);
const season = (policy, options = {}, second = {}, tariff = {}, equivalent = true) => fixture([{
  opportunities: [terms(.25, policy, { expected: [8, 6], ...options }),
    terms(2.25, policy, { expected: [8, 6], ...second })], tariff,
}], { equivalent });
const results = {};
const qualifyFixture = (id, request, expected) => { results[id] = qualify(id, request, expected); };
for (const policy of ['P2', 'P3']) {
  qualifyFixture('ANT3-' + policy + '-1', prepare(season(policy), 1), ['A', 'A']);
  qualifyFixture('ANT3-' + policy + '-2', prepare(season(policy), 2), ['B', 'A']);
}
near(candidate('ANT3-P2-2', 'A').cycles[0].captureKg, 8, 'ANT1 premier cycle');
near(candidate('ANT3-P2-2', 'A').cycles[1].captureKg, 1.6, 'ANT1 second cycle');
near(candidate('ANT3-P2-2', 'A').cycles[1].stockKg[0], .4, 'ANT1 stock final');
qualifyFixture('ANT2', prepare(season('P2'), 2, { programOrder: ['stay', 'B', 'A'] }), ['B', 'A']);
for (const decision of [0, 1])
  for (const action of ['A', 'B', 'stay']) {
    const { scenario, ...reference } = candidate('ANT3-P2-2', action, decision);
    const { scenario: reordered, ...same } = candidate('ANT2', action, decision);
    if (action !== 'B') assert.notEqual(scenario, reordered);
    assert.deepEqual(same, reference);
  }
qualifyFixture('ANT4-ANT8', prepare(season('P3', {}, {}, { price: 1 }), 2), ['stay', 'stay']);
qualifyFixture('ANT5-premier', prepare(season('P2', { expected: [6, 8] }, {}, { initial: 300 }, false), 1), ['A', 'A']);
assert.equal(candidate('ANT5-premier', 'B').cycles[0].affordable, false);
qualifyFixture('ANT5-second', prepare(season('P2', {}, {}, { initial: 300, price: 0 }), 2), ['stay', 'A']);
assert.deepEqual(candidate('ANT5-second', 'A').cycles.map(c => c.affordable), [true, false]);
qualifyFixture('ANT5-recettes', prepare(season('P2', {}, {}, { initial: 300 }), 2), ['B', 'A']);
assert.equal(candidate('ANT5-recettes', 'B').cycles[1].affordable, true);
qualifyFixture('ANT6', prepare(season('P2', {}, { permitted: [true, false] }), 2), ['A', 'A']);
assert.equal(candidate('ANT6', 'B').cycles[1].permitted, false);
qualifyFixture('ANT6-premier', prepare(season('P2', { permitted: [true, false] }), 2), ['A', 'A']);

const adaptive = prepare(season('P2'), 2);
adaptive.spatialChoice.knowledge = { schemaVersion: 1, mode: 'adaptive', alpha: .5,
  initial: adaptive.spatialChoice.opportunities[0].alternatives.map(a => ({
    zone: a.zone, accountId: 'P1', expectedKg: a.expectedKg, provenance: 'Mémoire synthétique initiale',
  })) };
qualifyFixture('ANT10-ANT11', adaptive, ['B', 'A']);
const learned = read(resolve(out, fixtures, 'ANT10-ANT11-bilan.json'));
const [first, second] = learned.choices;
assert.notEqual(first.anticipation.firstCycleErrorKg, 0);
assert.equal(second.anticipation.initial[1].expectedKg, learned.learning.updates[0].updatedKg);
near(second.cashBefore, first.cashAfter, 'Solde clôturé');

const two = prepare(fixture([
  { opportunities: [terms(.25, 'P2', { expected: [8, 6] })] },
  { opportunities: [terms(.25, 'P2', { expected: [1, 12] })] },
]), 1);
qualifyFixture('ANT12', two, ['A', 'B']);
qualifyFixture('ANT13', prepare(season('P2'), 2, { maxChildRunCalls: 1 }), ['stay', 'stay']);
assert.equal(read(resolve(out, fixtures, 'ANT13-bilan.json')).choices[0].anticipation.fallback, 'candidate-failed');
const zero = prepare(season('P2'), 1);
zero.spatialChoice.anticipation.fractions[0].eta = 0;
const refused = launch(zero);
assert.notEqual(refused.status, 0);
assert.match(JSON.stringify(refused.data.error), /strictly positive eta/);
save(fixtures + 'validation-eta-nul', { request: zero, ...refused });
save(fixtures + 'qualification', results);

if (!process.argv.includes('--fixtures-only')) {
  const trials = {};
  for (const [mode, reference] of [['fixe', 'fixe'], ['adaptatif', 'alpha-0,5']]) {
    const request = read(resolve('build-graphe-9b-3/lac-9b-3', '1-suffisant-P2-' + reference + '-requete.json'));
    trials[mode] = qualify(mode, request, undefined, lake);
    for (const horizon of [1, 2]) {
      const name = mode + '-h' + horizon;
      trials[name] = qualify(name, prepare(structuredClone(request), horizon), undefined, lake);
    }
  }
  save(lake + 'qualification', trials);
}
