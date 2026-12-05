import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { oracle, prepare } from './verify-10a.mjs';
import { stateOracle } from './verify-10b-p.mjs';
import { fixture, near, route, sites, spatialBench, staticProgram, sum, terms } from './verify-9b-2.mjs';

const out = resolve(process.argv[2] ?? 'build-graphe-10c');
const phase = process.argv[3] ?? 'fixtures';
const { launch, save, verify, witness } = spatialBench(out, { reuseWitnesses: true, timeout: 75_000, retries: 1 });
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const persistent = { schemaVersion: 1, mode: 'persistent' };
const reconstruct = { schemaVersion: 1, mode: 'reconstruction' };
const exchange = { gamma: .25, capacityAssumption: 'comparable-effective-capacity',
  provenance: 'Hypothèse synthétique de 10B-P' };
const programs = ['A', 'B', 'stay'].flatMap(a => ['A', 'B', 'stay'].map(b => a + '-' + b));
const geometry = read(new URL('../../web/packages/contracts/guiers-fishing-geometries.json', import.meta.url));
for (const dir of ['fixtures', 'lac', 'temoins']) mkdirSync(resolve(out, dir), { recursive: true });

function execute(id, request, evaluate = launch) {
  const run = evaluate(request);
  if (id) save(id, { request, ...run });
  assert.equal(run.status, 0, JSON.stringify(run.data.error));
  return run.data;
}

function configure(request, { model = 'M1', state = persistent, accounts, programOrder } = {}) {
  const next = prepare(request, model, 2, 'mixed', {
    prospectiveState: state, ...(model === 'M2' ? { redistribution: exchange } : {}),
    ...(programOrder ? { programOrder } : {}),
  });
  next.spatialChoice.interactions = { schemaVersion: 1, ...(accounts ? { accounts } : {}) };
  return next;
}

function effective(request, accountId) {
  const { anticipation, interactions } = request.spatialChoice;
  const override = interactions?.accounts?.find(a => a.accountId === accountId);
  const plan = { ...anticipation, ...override, accountId: undefined };
  if (plan.model === 'M1') delete plan.redistribution;
  return plan;
}

function independentKnowledge(request) {
  const observers = new Map();
  for (const op of request.spatialChoice.opportunities) {
    if (observers.has(op.accountId)) continue;
    const anticipation = effective(request, op.accountId);
    const source = { ...request, spatialChoice: { ...request.spatialChoice, anticipation } };
    const memory = anticipation.prospectiveState.mode === 'persistent' ? stateOracle(source) : null;
    observers.set(op.accountId, { memory, source });
  }
  return {
    read(op, alt, row, i) {
      const { memory } = observers.get(op.accountId);
      if (memory) return memory.read(op, alt, row, i);
      assert.equal(row.persistentState, undefined);
      return alt.expectedKg;
    },
    select(op, predictions, row) {
      const { memory, source } = observers.get(op.accountId);
      const state = source.spatialChoice.anticipation.prospectiveState;
      assert.deepEqual(row.anticipation.prospectiveState,
        state.mode === 'persistent' ? { ...state, alpha: state.alpha ?? 0 } : state);
      return memory ? memory.select(op, predictions, row) : oracle(op, predictions, row, source);
    },
    complete(op, alt, realized) {
      observers.get(op.accountId).memory?.complete(op, alt, realized);
    },
    finish() {
      for (const { memory } of observers.values()) memory?.finish();
    },
  };
}

function assertPhysical(request, data) {
  const { coupled, maximumDateSteps } = data;
  const initial = sum(request.ecology.cells.map(c => c.initialBiomassKg));
  const limit = 1e-9 + 1e-11 * initial;
  assert.ok(coupled.physicalSteps < 500_000 && (maximumDateSteps ?? 0) <= 2_000);
  let largest = 0;
  coupled.dates.forEach((day, i) => {
    const [free, catchKg, residual] = coupled.mass.slice(3 * i, 3 * i + 3);
    const [retained, recovered, extended] = coupled.recovery.mass.slice(3 * i, 3 * i + 3);
    largest = Math.max(largest, Math.abs(extended));
    for (const value of [residual, extended, catchKg - retained - recovered, free + retained + recovered - initial])
      assert.ok(Math.abs(value) <= limit, `Bilan physique à J${day}: ${value}`);
  });
  return largest;
}

function verifyCohorts(request, data) {
  const { anticipation: totals, decisions } = data.nativeSpatialChoice;
  const cohorts = new Map();
  assert.equal(totals.campaigns, decisions.length);
  assert.equal(totals.experiments, sum(decisions.map(d => d.anticipation.candidates.length)));
  assert.equal(totals.childRunCalls, sum(decisions.flatMap(d => d.anticipation.candidates.map(c => c.runCalls))));
  assert.ok(totals.experiments <= 42 && totals.childRunCalls <= 2688);
  for (const row of decisions) {
    if (!cohorts.has(row.day)) cohorts.set(row.day, []);
    cohorts.get(row.day).push(row);
    const op = request.spatialChoice.opportunities.find(p => p.id === row.id);
    const taken = row.alternatives.find(a => a.label === row.selected);
    if (taken) {
      const start = data.emissions.find(e => e[1] === taken.trips[0] && e[2] === 0);
      assert.equal(start?.[0], op.day);
      assert.ok(row.anticipation.departureMicrostep > row.decisionMicrostep);
    } else assert.equal(row.anticipation.departureMicrostep, null);
    const cancelled = op.alternatives.filter(a => a.zone !== taken?.zone).flatMap(a => a.trips);
    assert.ok(data.emissions.every(e => !cancelled.includes(e[1])));
    assert.ok(data.nativeEconomy.transactions.every(e => !cancelled.includes(e.trip)));
  }
  for (const rows of cohorts.values()) {
    const publication = Math.max(...rows.map(r => r.anticipation.preparationMicrostep));
    const candidates = rows.flatMap(r => r.anticipation.candidates);
    assert.ok(candidates.length <= 18 && sum(candidates.map(c => c.runCalls)) <= 1152);
    for (const row of rows) {
      const run = row.anticipation;
      assert.equal(run.preparationMicrostep, run.responseMicrostep);
      assert.equal(run.publicationMicrostep, publication);
      assert.equal(row.decisionMicrostep, publication + 1);
      assert.ok(row.readMicrostep < run.requestMicrostep && run.requestMicrostep < run.preparationMicrostep);
    }
  }
}

function qualify(id, request, expected, directory = 'fixtures') {
  const knowledge = independentKnowledge(request);
  const report = verify(id, request, expected, directory + '/', knowledge, knowledge.select);
  const { data } = read(resolve(out, directory, id + '-natif.json'));
  verifyCohorts(request, data);
  assertPhysical(request, data);
  return { data, report: read(resolve(out, directory, id + '-bilan.json')), metrics: report };
}

function two(first, second, options = {}) {
  const request = fixture([{ opportunities: first }, { opportunities: second }], { equivalent: true, ...options });
  const { shares } = request.ecology;
  shares[2].lengthKm = .8;
  shares[3].lengthKm = .9;
  return request;
}

function activeTrips(request, data, account) {
  return data.nativeSpatialChoice.decisions
    .filter(row => !account || row.accountId === account)
    .flatMap(row => request.spatialChoice.opportunities.find(op => op.id === row.id)
      .alternatives[sites.indexOf(row.selected)]?.trips ?? []);
}

function amount(data, boat) {
  const [landed, , , sold, , received, spent, cash] = data.nativeEconomy.accounts[boat];
  return { landed, sold, received, spent, gain: received - spent, cash };
}

function matched(id, request, data, { effects = true } = {}) {
  const combined = staticProgram(request, activeTrips(request, data));
  const together = execute('temoins/' + id + '-ensemble', combined, witness);
  const accounts = [...new Map(request.spatialChoice.opportunities.map(op => [op.accountId, op])).values()];
  const indicators = {};
  for (const { accountId, boat } of accounts) {
    const solo = staticProgram(request, activeTrips(request, data, accountId));
    const alone = execute(`temoins/${id}-seul-${boat + 1}`, solo, witness);
    assertPhysical(solo, alone);
    const mix = amount(together, boat), single = amount(alone, boat);
    for (const key of Object.keys(mix)) near(mix[key], amount(data, boat)[key], 'Comptes du témoin ensemble');
    const change = mix.landed - single.landed;
    if (effects) assert.ok(change <= 1e-7);
    indicators[accountId] = { together: mix, alone: single, effectKg: change };
  }
  save('temoins/' + id + '-appariement', indicators);
  return indicators;
}

function analytical() {
  const source = two([terms(.25)], [terms(.25)]);
  source.ecology.cells = [{ areaKm2: 2, initialBiomassKg: 20 }];
  source.ecology.quantumDensity = .001;
  source.ecology.sampleStepDay = .125;
  source.ecology.shares = [0, 2].map(net => ({ net, cell: 0, lengthKm: 1.2, beta: .2 }));
  const { areaKm2, initialBiomassKg: b0 } = source.ecology.cells[0];
  const k = source.ecology.shares[0].lengthKm * source.ecology.shares[0].beta / areaKm2;
  const summaries = [];
  for (const n of [1, 2]) {
    const trips = source.spatialChoice.opportunities.slice(0, n).flatMap(op => op.alternatives[0].trips);
    const request = staticProgram(source, trips);
    const data = execute(`fixtures/COL1-${n}-natif`, request);
    const start = route(request.trips[0]).arrival, stop = route(request.trips[1]).arrival;
    const duration = stop - start;
    const activeNets = [0, 2].slice(0, n);
    const maxResidualKg = assertPhysical(request, data);
    const errors = { stockKg: 0, captureKg: 0, rateKgPerDay: 0 };
    const samples = data.coupled.dates.map((day, i) => {
      const elapsed = Math.max(0, Math.min(duration, day - start));
      const stock = b0 * Math.exp(-n * k * elapsed);
      const total = b0 - stock;
      errors.stockKg = Math.max(errors.stockKg, Math.abs(data.coupled.cells[6 * i] - stock));
      errors.captureKg = Math.max(errors.captureKg, Math.abs(data.coupled.mass[3 * i + 1] - total));
      errors.rateKgPerDay = Math.max(errors.rateKgPerDay,
        Math.abs(data.coupled.cells[6 * i + 3] - (day >= start && day < stop ? n * k * stock : 0)));
      return { day, stock, total, perGear: total / n };
    });
    assert.ok(errors.stockKg <= .01 && errors.captureKg <= .01 && errors.rateKgPerDay <= .001,
      JSON.stringify(errors));
    const transfers = data.coupled.recovery.transfers;
    assert.deepEqual(transfers.map(([day, net]) => [day, net]), activeNets.map(net => [stop, net]));
    const expected = b0 * -Math.expm1(-n * k * duration) / n;
    for (const [, net, kg] of transfers) {
      assert.ok(Math.abs(kg - expected) <= .01);
      near(amount(data, request.ecology.recovery.netBoats[net]).landed, kg, 'Bénéficiaire');
    }
    if (n === 2) near(transfers[0][2], transfers[1][2], 'Symétrie des filets');
    summaries.push({ n, b0, k, start, stop, duration, expected, transfers, errors, maxResidualKg, samples });
  }
  save('fixtures/COL1-oracle', summaries);
  console.log('COL1 · oracle, trajectoire, symétrie et conservation');
}

function permute(source) {
  const request = structuredClone(source);
  const lastNet = request.netCount - 1;
  const lastTrip = request.trips.length - 1;
  request.trips.reverse().forEach(t => { t.net = lastNet - t.net; });
  request.economy.trips.reverse().forEach((t, i) => { t.boat = 1 - t.boat; t.order = i; });
  request.economy.tariffs.reverse();
  request.ecology.shares.reverse().forEach(s => { s.net = lastNet - s.net; });
  request.ecology.recovery.netBoats.reverse();
  request.ecology.recovery.netBoats = request.ecology.recovery.netBoats.map(boat => 1 - boat);
  request.spatialChoice.opportunities = request.spatialChoice.opportunities.toSorted((a, b) => b.boat - a.boat);
  for (const op of request.spatialChoice.opportunities) {
    op.boat = 1 - op.boat;
    for (const a of op.alternatives) a.trips = a.trips.map(i => lastTrip - i);
  }
  request.spatialChoice.anticipation.programOrder = [...programs].reverse();
  request.spatialChoice.interactions.accounts?.reverse();
  return request;
}

function stableDecision(row) {
  const { readMicrostep, decisionMicrostep, alternatives, anticipation, persistentState, ...rest } = row;
  const { requestMicrostep, initializationMicrostep, executionMicrostep, responseMicrostep,
    preparationMicrostep, publicationMicrostep, departureMicrostep, candidates, ...forecast } = anticipation;
  const state = structuredClone(persistentState);
  if (state) {
    delete state.settlementMicrostep;
    if (state.exchange) delete state.exchange.microstep;
  }
  return { ...rest, alternatives: alternatives.map(({ trips, estimateReadMicrostep, ...a }) => a),
    persistentState: state, anticipation: { ...forecast, candidates: candidates
      .map(({ scenario, ...candidate }) => candidate).toSorted((a, b) => a.program.localeCompare(b.program)) } };
}

function same(actual, expected, label) {
  if (typeof expected === 'number') return near(actual, expected, label);
  if (expected && typeof expected === 'object') {
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), label);
    for (const key of Object.keys(expected)) same(actual[key], expected[key], label + '/' + key);
  } else assert.equal(actual, expected, label);
}

function permutation(request, original, permutedRequest, permuted) {
  const byId = rows => rows.toSorted((a, b) => a.id.localeCompare(b.id)).map(stableDecision);
  same(byId(permuted.nativeSpatialChoice.decisions), byId(original.nativeSpatialChoice.decisions), 'COL8 décisions');
  const key = (source, net) => {
    for (const op of source.spatialChoice.opportunities)
      for (const a of op.alternatives)
        if (source.trips[a.trips[0]].net === net) return `${op.accountId}/${a.zone}`;
  };
  const normalize = (source, rows) => rows.map(([day, net, quantity]) => [day, key(source, net), quantity])
    .toSorted((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
  for (const field of ['dates', 'mass', 'cells', 'flux']) same(permuted.coupled[field], original.coupled[field], field);
  for (const [a, b] of [[permuted.netEmissions, original.netEmissions],
    [permuted.coupled.recovery.transfers, original.coupled.recovery.transfers]])
    same(normalize(permutedRequest, a), normalize(request, b), 'Événements permutés');
  same([...permuted.nativeEconomy.accounts].reverse(), original.nativeEconomy.accounts, 'Comptes permutés');
  const activities = (source, data) => {
    const ids = new Map(source.spatialChoice.opportunities.flatMap(op => op.alternatives
      .flatMap(alt => alt.trips.map(trip => [trip, `${op.id}/${alt.zone}/${source.trips[trip].operation}`]))));
    const postings = data.nativeEconomy.transactions.map(({ source: _source, id: _id, trip, net, boat, ...tx }) =>
      ({ ...tx, trip: ids.get(trip), net: key(source, net) }));
    const emissions = data.emissions.map(([day, trip, stage]) => ({ day, trip: ids.get(trip), stage }));
    const compare = (a, b) => a.day - b.day || a.trip.localeCompare(b.trip) || a.stage - b.stage;
    return { postings: postings.sort((a, b) => compare(a, b) || a.kind.localeCompare(b.kind)),
      emissions: emissions.sort(compare) };
  };
  const a = activities(permutedRequest, permuted), b = activities(request, original);
  assert.deepEqual(a.emissions, b.emissions);
  assert.deepEqual(a.postings.map(t => t.day), b.postings.map(t => t.day));
  same(a.postings, b.postings, 'Écritures permutées');
}

function runFixtures() {
  analytical();
  const a = day => terms(day, 'P2', { expected: [8, 2] });
  const b = day => terms(day, 'P2', { expected: [2, 8] });
  const competing = configure(two([a(.25)], [a(.5)]));
  const col3 = qualify('COL3', competing, ['A', 'A']);
  const interactions = matched('COL3', competing, col3.data);
  assert.ok(Object.values(interactions).every(r => r.effectKg < 0));
  const isolatedMemory = configure(two([a(.25)], [b(.1), b(2.25)]), { accounts: [
    { accountId: 'P1', prospectiveState: { ...persistent, alpha: .5 } },
  ] });
  isolatedMemory.spatialChoice.opportunities[1].alternatives.forEach(alt => { alt.institutionalAllowed = false; });
  const col4 = qualify('COL4', isolatedMemory, ['A', 'stay', 'B']).data;
  const [p1, p2before, p2after] = col4.nativeSpatialChoice.decisions;
  assert.ok(p1.persistentState.correction);
  assert.deepEqual(p2before.persistentState.stockAtReadKg, p2after.persistentState.stockAtReadKg);
  assert.ok(col4.coupled.mass.at(-3) < 40);

  const simultaneous = configure(two([a(.25), a(2.25)], [a(2.25), a(4.25)]), {
    accounts: [{ accountId: 'P2', model: 'M2', redistribution: { ...exchange, gamma: .1 } }],
  });
  const col7 = qualify('COL7', simultaneous).data;
  const at = col7.nativeSpatialChoice.decisions.filter(row => row.day === 2.25);
  assert.notEqual(at[0].readMicrostep, at[1].readMicrostep);
  assert.notEqual(at[0].anticipation.preparationMicrostep, at[1].anticipation.preparationMicrostep);
  const permutationRequest = permute(simultaneous);
  const col8 = qualify('COL8', permutationRequest).data;
  permutation(simultaneous, col7, permutationRequest, col8);

  const one = configure(fixture([{ opportunities: [a(.25), a(2.25), a(4.25)] }], { equivalent: true }));
  const col0 = qualify('COL0', one).data;
  const legacy = structuredClone(one);
  delete legacy.spatialChoice.interactions;
  const old = execute('fixtures/COL0-10b-p', legacy);
  for (const key of ['emissions', 'netEmissions']) assert.deepEqual(col0[key], old[key]);
  assert.deepEqual(col0.nativeSpatialChoice.decisions.map(stableDecision).map(row => {
    delete row.anticipation.prospectiveState;
    return row;
  }), old.nativeSpatialChoice.decisions.map(stableDecision));
  assert.deepEqual(col0.coupled.mass, old.coupled.mass);
  assert.deepEqual(col0.nativeEconomy.accounts, old.nativeEconomy.accounts);

  const independentZones = configure(two([a(.25)], [b(.25)]));
  const col2 = qualify('COL2', independentZones, ['A', 'B']);
  assert.ok(Object.values(matched('COL2', independentZones, col2.data)).every(r => Math.abs(r.effectKg) <= 1e-7));
  const different = configure(two([a(.25)], [b(.25)]));
  qualify('COL5', different, ['A', 'B']);
  different.spatialChoice.anticipation.fractions.find(f => f.accountId === 'P2' && f.zone === 'B').eta = .4;
  qualify('COL5-eta', different, ['A', 'B']);
  const models = configure(two([a(.25), a(2.25)], [a(.25), a(2.25)]), { model: 'M2',
    accounts: [{ accountId: 'P1', model: 'M1', prospectiveState: reconstruct }],
  });
  qualify('COL6', models);
  qualify('COL6-inverse', configure(two([a(.25), a(2.25)], [a(.25), a(2.25)]), { state: reconstruct,
    accounts: [{ accountId: 'P1', model: 'M2', redistribution: exchange, prospectiveState: persistent }] }));
  qualify('COL6-P2-P3', configure(two([a(.25)], [terms(.25, 'P3', { expected: [8, 2] })])), ['A', 'A']);

  const learning = configure(two([a(.25), a(2.25)], [a(.25), a(2.25)]), { state: { ...persistent, alpha: .5 } });
  const col9 = qualify('COL9', learning).data;
  const learned = col9.nativeSpatialChoice.decisions.filter(row => row.day === .25);
  assert.ok(learned.every(row => row.persistentState.correction));
  assert.notEqual(learned[0].anticipation.realizedKg, learned[1].anticipation.realizedKg);
  const noLearning = structuredClone(learning);
  noLearning.spatialChoice.anticipation.prospectiveState.alpha = 0;
  qualify('COL9-alpha-0', noLearning);
  qualify('COL9-zero', configure(two([a(.25)], [a(.25)], { captureRate: 0 }),
    { state: { ...persistent, alpha: 1 } }), ['A', 'A']);

  const finance = configure(two([a(.25)], [a(.25)]));
  finance.spatialChoice.opportunities[0].minimumCash = 1780;
  finance.spatialChoice.opportunities[1].minimumCash = 1780;
  finance.economy.tariffs[1].initial = 1999;
  finance.spatialChoice.opportunities[0].alternatives[1].institutionalAllowed = false;
  qualify('COL10', finance, ['A', 'stay']);

  const budget = configure(two([a(.25), a(2.25)], [a(.25), a(2.25)]), { accounts: [
    { accountId: 'P1', maxChildRunCalls: 1 },
  ] });
  const col11 = qualify('COL11', budget).data;
  const failed = col11.nativeSpatialChoice.decisions.filter(row => row.accountId === 'P1');
  assert.ok(failed.every(row => row.anticipation.fallback === 'candidate-failed' &&
    row.persistentState.settlement === 'technical-fallback' &&
    row.anticipation.candidates.some(c => c.status === 'budget-exceeded')));
  assert.deepEqual(failed[0].persistentState.stockAtReadKg, failed[1].persistentState.stockAtReadKg);
  const noDeparture = structuredClone(budget);
  noDeparture.spatialChoice.interactions.accounts = [];
  for (const op of noDeparture.spatialChoice.opportunities.filter(o => o.accountId === 'P1'))
    op.alternatives.forEach(alt => { alt.institutionalAllowed = false; });
  const control = qualify('COL11-refus', noDeparture).data;
  const unaffected = data => data.nativeSpatialChoice.decisions.filter(row => row.accountId === 'P2').map(stableDecision);
  assert.deepEqual(unaffected(col11), unaffected(control));

  const open = configure(two([a(.25)], [a(.25)], { haul: true }), { state: { ...persistent, alpha: .5 } });
  open.endDay = .9;
  const col12 = execute('fixtures/COL12-natif', open);
  assertPhysical(open, col12);
  verifyCohorts(open, col12);
  for (const row of col12.nativeSpatialChoice.decisions) {
    assert.equal(row.persistentState.settlement, 'in-progress');
    assert.equal(row.persistentState.correction, null);
    assert.equal(row.persistentState.internalCatchKg, 0);
    assert.equal(row.anticipation.realizedKg, null);
  }
  assert.ok(col12.coupled.recovery.mass.at(-3) > 0);
  assert.equal(col12.coupled.recovery.transfers.length, 2);
  assert.ok(col12.coupled.recovery.transfers.every(t => t[2] > 0));
  assert.ok(col12.nativeEconomy.transactions.every(t => t.day <= open.endDay));

  const col13 = execute('fixtures/COL13-natif', simultaneous);
  for (const key of ['emissions', 'netEmissions']) assert.deepEqual(col13[key], col7[key]);
  assert.deepEqual(col13.nativeSpatialChoice.decisions, col7.nativeSpatialChoice.decisions);
  assert.deepEqual(col13.nativeEconomy.accounts, col7.nativeEconomy.accounts);
  assert.deepEqual(col13.nativeEconomy.transactions, col7.nativeEconomy.transactions);
  for (const key of ['dates', 'cells', 'shares', 'flux', 'mass', 'recovery'])
    assert.deepEqual(col13.coupled[key], col7.coupled[key]);

  const rejections = [];
  for (const [label, overrides] of [
    ['compte-inconnu', [{ accountId: 'inconnu' }]],
    ['compte-duplique', [{ accountId: 'P1' }, { accountId: 'P1' }]],
    ['M0', [{ accountId: 'P1', model: 'M0' }]],
    ['M2-sans-gamma', [{ accountId: 'P1', model: 'M2' }]],
    ['M1-avec-gamma', [{ accountId: 'P1', redistribution: exchange }]],
    ['budget', [{ accountId: 'P1', maxChildRunCalls: 65 }]],
    ['alpha', [{ accountId: 'P1', prospectiveState: { ...reconstruct, alpha: .5 } }]],
  ]) {
    const invalid = configure(two([a(.25)], [a(.25)]), { accounts: overrides });
    const run = launch(invalid);
    assert.notEqual(run.status, 0);
    assert.equal(run.data.error.code, 'INVALID_MODEL');
    rejections.push({ label, ...run.data });
  }
  save('fixtures/rejets', rejections);
  save('fixtures/qualification', { cases: Array.from({ length: 14 }, (_, i) => 'COL' + i) });
}

const historicalLake = 'build-graphe-10b-p/lac-10b-p';
const historical = id => read(resolve(historicalLake, id + '-requete.json'));
const account1 = 'compte/P001', account2 = 'compte/P002';
const g1 = geometry.geometries.find(g => g.id === 'G1');
const g2 = geometry.geometries.find(g => g.id === 'G2');
const g3 = geometry.geometries.find(g => g.id === 'G3');
const central = g1.portions.slice(0, -1);
const catalog = {
  [account1]: { Z1: g1.coordinates, Z2: g2.coordinates },
  [account2]: { Z1: [central[0].coordinates[0], ...central.map(p => p.coordinates[1])], Z2: g3.coordinates },
};

function lakeRequest(offset, policy, estimates) {
  const source = historical('P2-M1-persistance');
  const request = structuredClone(source);
  const { ecology, economy, trips, spatialChoice } = request;
  request.netCount = 4;
  ecology.recovery = { boatCount: 2, netBoats: [0, 0, 1, 1] };
  const beta = ecology.shares[0].beta;
  for (const [net, portions] of [[2, central], [3, g3.portions]]) {
    const lengths = new Map();
    for (const { cellId, lengthKm } of portions) {
      const cell = Number(cellId.slice(1));
      lengths.set(cell, (lengths.get(cell) ?? 0) + lengthKm);
    }
    for (const [cell, lengthKm] of lengths) ecology.shares.push({ net, cell, lengthKm, beta });
  }
  economy.tariffs.push({ ...economy.tariffs[0] });
  for (const [i, trip] of source.trips.entries()) {
    const order = trips.length;
    trips.push({ ...trip, startDay: trip.startDay + offset, net: trip.net + 2 });
    economy.trips.push({ ...source.economy.trips[i], boat: 1, order });
  }
  for (const op of spatialChoice.opportunities) op.policy = policy;
  for (const op of source.spatialChoice.opportunities) {
    spatialChoice.opportunities.push({ ...op, id: op.id.replace('P001', 'P002'), accountId: account2,
      boat: 1, day: op.day + offset, policy, estimatesSource: estimates
        ? 'Estimations individuelles déclarées pour 10C' : op.estimatesSource,
      alternatives: op.alternatives.map((a, i) => ({ ...a, expectedKg: estimates?.[i] ?? a.expectedKg,
        trips: a.trips.map(j => j + source.trips.length) })),
    });
  }
  return request;
}

function spatialEffort(request, data) {
  const nets = new Map();
  for (const op of request.spatialChoice.opportunities)
    for (const a of op.alternatives) {
      const net = request.trips[a.trips[0]].net;
      nets.set(net, { accountId: op.accountId, zone: a.zone });
    }
  const started = new Map();
  const intervals = [];
  for (const [day, net, operation] of data.netEmissions) {
    if (operation === 0) started.set(net, day);
    if (operation !== 2) continue;
    const start = started.get(net);
    assert.ok(start !== undefined);
    const km = sum(request.ecology.shares.filter(s => s.net === net).map(s => s.lengthKm));
    intervals.push({ ...nets.get(net), start, end: day, kmHours: km * 24 * (day - start) });
    started.delete(net);
  }
  assert.equal(started.size, 0);
  const dates = [...new Set(intervals.flatMap(i => [i.start, i.end]))].sort((a, b) => a - b);
  const occupancy = dates.slice(0, -1).map((start, i) => {
    const active = intervals.filter(d => d.start <= start && d.end > start);
    const byZone = Object.fromEntries([...new Set(active.map(a => a.zone))]
      .map(zone => [zone, new Set(active.filter(a => a.zone === zone).map(a => a.accountId)).size]));
    return { start, end: dates[i + 1], actors: new Set(active.map(a => a.accountId)).size, byZone };
  });
  return { intervals, occupancy, concurrentDays: sum(occupancy.filter(i => i.actors === 2).map(i => i.end - i.start)),
    sameZoneDays: sum(occupancy.filter(i => Object.values(i.byZone).includes(2)).map(i => i.end - i.start)) };
}

function lakeTrial(id, source, options = {}) {
  const request = configure(source, options);
  const indicators = resolve(out, 'lac', id + '-indicateurs.json');
  if (process.argv.includes('--reprendre') && existsSync(indicators)) {
    assert.deepEqual(read(resolve(out, 'lac', id + '-requete.json')), request);
    const previous = read(indicators);
    assert.ok(previous.paired);
    console.log(id, '· preuves déjà vérifiées pour cette requête');
    return previous.timing.totalMs;
  }
  const { data, report } = qualify(id, request, undefined, 'lac');
  const actors = {};
  for (const row of report.choices) {
    const op = request.spatialChoice.opportunities.find(p => p.id === row.id);
    const { accountId, boat } = op;
    if (!actors[accountId]) actors[accountId] = {
      ...amount(data, boat), initialCash: request.economy.tariffs[boat].initial,
      model: row.anticipation.model, baseId: 'X1',
      geometries: catalog[accountId], choices: [],
    };
    actors[accountId].choices.push(row);
  }
  const paired = matched(id, request, data, { effects: false });
  const fleet = Object.fromEntries(Object.keys(amount(data, 0)).map(key =>
    [key, sum(Object.values(actors).map(actor => actor[key]))]));
  const { coupled: c } = data;
  const timing = {
    physicalGraphConstructionMs: data.physicalGraphConstructionMs,
    totalConstructionMs: data.economicConstructionMs, initializationMs: data.initializationMs,
    loopMs: data.simulationLoopMs, executionMs: data.executionMs, totalMs: data.nativeMs,
    physicalModels: c.models, physicalLinks: c.connections,
    economyModels: data.nativeEconomy.models, economyLinks: data.nativeEconomy.connections,
    choiceModels: data.nativeSpatialChoice.models, choiceLinks: data.nativeSpatialChoice.connections,
    transitions: c.transitions, messages: c.messages, physicalBags: c.physicalSteps,
    maxMicrosteps: data.maximumDateSteps, anticipation: data.nativeSpatialChoice.anticipation,
  };
  const result = { actors, fleet, paired, timing, effort: spatialEffort(request, data),
    initialBiomassKg: report.initialBiomassKg, maxResidualKg: report.maxResidual,
    free: report.free, cumulativeCaptures: c.dates.map((day, i) => [day, c.mass[3 * i + 1]]),
    departures: report.choices.filter(row => row.selected !== 'stay').length, endDay: request.endDay };
  save('lac/' + id + '-indicateurs', result);
  return timing.totalMs;
}

function assimilationPair(kind) {
  const file = alpha => resolve(out, 'lac', `E-${kind}-alpha-${alpha}-indicateurs.json`);
  const baseline = read(file(0)), corrected = read(file(.5));
  const sameActions = Object.entries(baseline.actors).every(([id, actor]) => actor.choices
    .every((row, i) => row.selected === corrected.actors[id].choices[i]?.selected));
  const actors = Object.fromEntries(Object.entries(baseline.actors).map(([id, first]) => {
    const second = corrected.actors[id];
    const cycles = first.choices.map((a, i) => {
      const b = second.choices[i];
      assert.equal(a.id, b.id);
      assert.equal(a.day, b.day);
      const errors = [a.anticipation.firstCycleErrorKg, b.anticipation.firstCycleErrorKg];
      const comparable = sameActions && errors.every(e => e !== null);
      return { occasion: a.id, day: a.day, actions: [a.selected, b.selected], comparable, errorsKg: errors };
    });
    return [id, { cycles, capturesKg: [first.landed, second.landed], gain: [first.gain, second.gain] }];
  }));
  return { alpha: [0, .5], sameActions, actors, fleet: [baseline.fleet, corrected.fleet] };
}

function runLake(kind) {
  read(resolve(out, 'fixtures/qualification.json'));
  const ids = [];
  const outOfBudget = [];
  const record = (id, request, options) => {
    const totalMs = lakeTrial(id, request, options);
    if (totalMs > 30_000) {
      console.warn(`${id} dépasse le budget natif de 30 s (${totalMs} ms).`);
      outOfBudget.push({ id, totalMs });
    }
    ids.push(id);
  };
  if (kind === 'decale') {
    for (const model of ['M1', 'M2']) {
      for (const [variant, state] of [['reconstruction', reconstruct], ['persistance', persistent],
        ['assimilation', { ...persistent, alpha: .5 }]]) {
        const id = `P2-${model}-${variant}`;
        record('A-' + id, historical(id), { model, state });
      }
    }
  } else {
    read(resolve(out, 'lac/qualification-decale.json'));
  }
  if (kind !== 'P3') {
    const offset = kind === 'decale' ? .25 : 0;
    for (const model of ['M1', 'M2']) record(`B-${kind}-${model}`, lakeRequest(offset, 'P2'), { model });
    record(`C-${kind}-M1-M2`, lakeRequest(offset, 'P2'), { accounts: [
      { accountId: account2, model: 'M2', redistribution: exchange },
    ] });
    record(`D-${kind}-estimations`, lakeRequest(offset, 'P2', [13, 8]), { model: 'M2' });
    for (const alpha of [0, .5]) record(`E-${kind}-alpha-${alpha}`, lakeRequest(offset, 'P2'),
      { model: 'M2', state: { ...persistent, alpha } });
  } else {
    const decale = read(resolve(out, 'lac/qualification-decale.json'));
    const simultane = read(resolve(out, 'lac/qualification-simultane.json'));
    assert.ok(decale.budgetsRespected && simultane.budgetsRespected,
      'P3 nécessite le respect des budgets sous P2, en décalé et en simultané.');
    const samples = read(resolve(out, 'memoire-processus.json'));
    assert.ok(samples.some(s => s.id === 'B-simultane-M2'));
    assert.ok(samples.every(s => s.peakWorkingSetBytes > 0 && s.peakWorkingSetBytes <= 2 ** 30));
    for (const model of ['M1', 'M2']) record(`B-P3-${model}`, lakeRequest(0, 'P3'), { model });
    record('C-P3-M1-M2', lakeRequest(0, 'P3'), { accounts: [
      { accountId: account2, model: 'M2', redistribution: exchange },
    ] });
  }
  save('lac/qualification-' + kind, { ids, budgetsRespected: outOfBudget.length === 0, outOfBudget });
  if (kind !== 'P3') save('lac/comparaison-assimilation-' + kind, assimilationPair(kind));
}

if (phase === 'fixtures') runFixtures();
else if (['decale', 'simultane', 'P3'].includes(phase)) runLake(phase);
else throw new Error('Phase inconnue : ' + phase);
