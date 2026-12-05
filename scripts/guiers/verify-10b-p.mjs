import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { oracle, prepare, season } from './verify-10a.mjs';
import { fixture, near, route, sites, spatialBench, staticProgram, sum, terms } from './verify-9b-2.mjs';

const out = resolve(process.argv[2] ?? 'build-graphe-10b-p');
const phase = process.argv[3] ?? 'P1';
const { launch, save, verify } = spatialBench(out, { reuseWitnesses: true });
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const fixtures = 'fixtures-10b-p/', lake = 'lac-10b-p/', ant = 'contrefactuels-10b-p/';
const evidence = (path, id, kind = 'bilan') => read(resolve(out, path, id + '-' + kind + '.json'));
const canonical = ['A', 'B', 'stay'];
const programs = canonical.flatMap(a => canonical.map(b => a + '-' + b));
const reconstruct = { schemaVersion: 1, mode: 'reconstruction' };
const persistent = { ...reconstruct, mode: 'persistent' };

function configure(source, model = 'M2', state = persistent, set = 'mixed', options = {}) {
  return prepare(source, model, 2, set, {
    ...(model === 'M2' ? { redistribution: { gamma: .25, capacityAssumption: 'comparable-effective-capacity',
      provenance: 'Hypothèse synthétique préétablie pour 10B' } } : {}),
    ...(state ? { prospectiveState: state } : {}), ...options,
  });
}

function pair(actual, expected, label) {
  assert.equal(actual.length, 2);
  actual.forEach((stock, i) => {
    assert.ok(stock >= 0, label);
    near(stock, expected[i], label);
  });
}

// Independent state per account, indexed by stable zone. Native candidates
// are only assertions here. Physical recovery enters through the paired bench.
export function stateOracle(request) {
  const plan = request.spatialChoice.anticipation;
  const accounts = new Map();
  const gamma = plan.redistribution?.gamma ?? 0;
  const alpha = plan.prospectiveState.alpha ?? 0;
  const weights = op => op.alternatives.map(a => plan.fractions.find(f =>
    f.accountId === op.accountId && f.zone === a.zone).eta);
  function prepareRead(op, decision) {
    const zones = op.alternatives.map(a => a.zone);
    const eta = weights(op);
    if (!accounts.has(op.accountId)) {
      accounts.set(op.accountId, { stock: new Map(zones.map((z, i) => [z, op.alternatives[i].expectedKg / eta[i]])),
        counts: new Map(zones.map(z => [z, 0])), previous: null });
    }
    const account = accounts.get(op.accountId);
    const prior = account.previous;
    if (prior && prior.after && plan.redistribution) {
      const { exchange } = prior.trace;
      const exchanged = prior.after.map((n, i) => (1 - gamma) * n + gamma * prior.after[1 - i]);
      pair(exchange.stockAfterKg, exchanged, 'Stocks échangés');
      near(exchange.transferToFirstZoneKg, exchanged[0] - prior.after[0], 'Flux signé');
      near(sum(exchange.stockAfterKg), sum(prior.after), 'Échange conservatif');
      assert.equal(exchange.nextOpportunityId, op.id);
      assert.equal(exchange.day, op.day);
      assert.ok(exchange.day > prior.trace.settlementDay);
      assert.equal(exchange.microstep, decision.anticipation.requestMicrostep);
      prior.zones.forEach((z, i) => account.stock.set(z, exchanged[i]));
    } else if (prior) {
      assert.equal(prior.trace.exchange, null);
    }
    const stock = zones.map(z => account.stock.get(z));
    const trace = decision.persistentState;
    pair(trace.stockAtReadKg, stock, 'Stock lu');
    assert.deepEqual(trace.stockAfterCandidatesKg, trace.stockAtReadKg);
    decision.alternatives.forEach((a, i) => {
      near(a.expectedKg, stock[i] * eta[i], 'Capture espérée');
      assert.equal(a.observationCount, account.counts.get(zones[i]));
      assert.equal(a.estimateReadMicrostep, decision.anticipation.requestMicrostep);
      assert.equal(a.estimateOrigin, 'persistent');
    });
    account.previous = { op, decision, trace, zones, eta, stock, after: null };
  }
  return {
    read(op, _alt, decision, i) {
      if (i === 0) prepareRead(op, decision);
      const { stock, eta } = accounts.get(op.accountId).previous;
      return stock[i] * eta[i];
    },
    select(op, predictions, decision) {
      const action = oracle(op, predictions, decision, request);
      if (action === 'stay') {
        const entry = accounts.get(op.accountId).previous;
        const fallback = decision.anticipation.fallback;
        assert.equal(entry.trace.settlement, fallback ? 'technical-fallback' : 'base');
        assert.equal(entry.trace.internalCatchKg, 0);
        assert.equal(entry.trace.correction, null);
        assert.equal(decision.anticipation.realizedKg, null);
        if (fallback) {
          assert.equal(entry.trace.stockAfterActionKg, null);
          assert.equal(entry.trace.settlementDay, null);
          assert.equal(entry.trace.settlementMicrostep, null);
        } else {
          entry.after = entry.stock;
          pair(entry.trace.stockAfterActionKg, entry.stock, 'Base laisse les stocks intacts au rendez-vous');
          assert.equal(entry.trace.settlementDay, op.day);
          assert.equal(entry.trace.settlementMicrostep, decision.decisionMicrostep);
        }
      }
      return action;
    },
    complete(op, alternative, realized) {
      const account = accounts.get(op.accountId);
      const { decision, trace, zones, eta, stock } = account.previous;
      const i = zones.indexOf(alternative.zone);
      const corrected = (1 - alpha) * stock[i] + alpha * (realized.recovered / eta[i]);
      const catchKg = corrected * eta[i];
      const after = stock.map((n, j) => j === i ? corrected - catchKg : n);
      assert.equal(trace.settlement, 'completed');
      const last = request.trips[alternative.trips.at(-1)];
      assert.equal(trace.settlementDay, route(last).finish);
      assert.ok(trace.settlementDay > op.day && trace.settlementMicrostep > 0);
      near(decision.anticipation.realizedKg, realized.recovered, 'Observation physique clôturée');
      if (alpha > 0) {
        const change = trace.correction;
        assert.equal(change.zone, alternative.zone);
        assert.equal(change.alpha, alpha);
        near(change.observedKg, realized.recovered, 'Observation assimilée');
        near(change.stockBeforeKg, stock[i], 'Stock avant correction');
        near(change.stockCorrectedKg, corrected, 'Stock corrigé');
        near(change.deltaKg, corrected - stock[i], 'Variation signée');
      } else {
        assert.equal(trace.correction, null);
      }
      near(trace.internalCatchKg, catchKg, 'Prélèvement interne');
      near(sum(trace.stockAfterActionKg) + trace.internalCatchKg, sum(stock) + (corrected - stock[i]),
        'Bilan après correction et prélèvement');
      pair(trace.stockAfterActionKg, after, 'Stocks après action seule');
      account.previous.after = after;
      account.stock.set(alternative.zone, after[i]);
      account.counts.set(alternative.zone, account.counts.get(alternative.zone) + 1);
    },
    finish() {
      for (const { previous } of accounts.values()) assert.equal(previous.trace.exchange, null);
    },
  };
}

function qualify(path, id, request, expected) {
  const memory = request.spatialChoice.anticipation.prospectiveState?.mode === 'persistent' ? stateOracle(request) : null;
  verify(id, request, expected, path, memory, memory?.select ?? oracle);
  const report = evidence(path, id);
  const { data } = evidence(path, id, 'natif');
  if (memory) assert.equal(data.nativeSpatialChoice.knowledge, undefined);
  const timing = data.nativeSpatialChoice.anticipation;
  const choices = report.choices;
  const observations = choices.map((row, i) => {
    const t = row.anticipation;
    const selected = t.candidates.find(c => c.program === t.selectedProgram);
    const zone = row.alternatives.find(a => a.label === row.selected)?.zone ?? null;
    const prior = choices.slice(0, i).findLast(previous => previous.accountId === row.accountId);
    const priorPlan = prior?.anticipation.candidates.find(c => c.program === prior.anticipation.selectedProgram);
    const plannedZone = priorPlan?.zoneSequence[1];
    return { id: row.id, day: row.day, zone, horizon: t.horizon, program: t.selectedProgram,
      plannedZones: selected?.zoneSequence ?? null, previousPlannedZone: plannedZone ?? null,
      revised: plannedZone !== undefined && plannedZone !== zone,
      estimates: Object.fromEntries(t.initial.map(z => [z.zone, z.expectedKg])),
      stocks: Object.fromEntries(t.initial.map(z => [z.zone, z.stockKg ?? null])),
      expectedKg: selected?.cycles[0].captureKg ?? null, observedKg: t.realizedKg,
      errorKg: t.firstCycleErrorKg, realized: row.realized, cashAfter: row.cashAfter,
      persistentState: row.persistentState ?? null };
  });
  assert.equal(timing.childRunCalls, sum(choices.flatMap(c => c.anticipation.candidates.map(c => c.runCalls))));
  const { choices: _choices, free: _free, witnessRequest: _witness, ...metrics } = report;
  const result = { ...metrics, timing, observations, memory: data.nativeSpatialChoice.prospectiveState ?? null,
    departures: observations.filter(o => o.zone !== null).map(o => o.day),
    waits: observations.filter(o => o.zone === null).length,
    revisions: observations.filter(o => o.revised).length,
    gain: sum(report.balances.map(a => a.received - a.expenses)) };
  save(path + id + '-indicateurs', result);
  return result;
}

function three(policy, options = {}, tariff = {}) {
  return fixture([{ tariff, opportunities: [.25, 2.25, 4.25]
    .map(day => terms(day, policy, { expected: [8, 6], ...options })) }], { equivalent: true });
}

function runFixtures() {
  const trial = (id, request, expected) => qualify(fixtures, id, request, expected);
  const base = trial('PER1', configure(three('P2', { permitted: [false, false] })), ['stay', 'stay', 'stay']);
  pair(base.observations[1].persistentState.stockAtReadKg, [15, 25], 'Premier intervalle');
  pair(base.observations[2].persistentState.stockAtReadKg, [17.5, 22.5], 'Deuxième intervalle');
  assert.equal(base.balances[0].recovered + base.balances[0].expenses, 0);
  const a = trial('PER2', configure(season('P2', { permitted: [true, false] })), ['A', 'A']);
  near(a.observations[0].persistentState.internalCatchKg, 8, 'Prélèvement A');
  pair(a.observations[0].persistentState.stockAfterActionKg, [2, 30], 'Après A');
  pair(a.observations[1].persistentState.stockAtReadKg, [9, 23], 'Après échange');
  near(a.observations[1].estimates.A, 7.2, 'A révisée');
  const iso = trial('PER5', configure(season()));
  const first = evidence(fixtures, 'PER5').choices[0];
  assert.equal(first.anticipation.candidates.length, 9);
  assert.deepEqual(first.persistentState.stockAtReadKg, first.persistentState.stockAfterCandidatesKg);
  console.log('PER1, PER2 et PER5 qualifiés');

  const b = trial('PER3', configure(season('P2', { permitted: [false, true] })), ['B', 'A']);
  near(b.observations[0].persistentState.internalCatchKg, 6, 'Prélèvement B');
  pair(b.observations[0].persistentState.stockAfterActionKg, [10, 24], 'Après B');
  pair(b.observations[1].persistentState.stockAtReadKg, [13.5, 20.5], 'Échange après B');
  near(b.observations[1].estimates.A, 10.8, 'A révisée');
  near(b.observations[1].estimates.B, 4.1, 'B révisée');
  const m1 = trial('PER4-PER6', configure(season(), 'M1'), ['A', 'B']);
  assert.equal(m1.observations[0].program, 'A-B');
  pair(m1.observations[1].persistentState.stockAtReadKg, [2, 30], 'A seule, sans échange');
  const source = three('P2');
  const rebuilt = trial('PER8-reconstruction', configure(source, 'M2', reconstruct));
  const carried = trial('PER8-persistance', configure(source));
  assert.deepEqual(rebuilt.observations.slice(0, 2).map(o => o.horizon), [2, 2]);
  assert.deepEqual(carried.observations.slice(0, 2).map(o => o.horizon), [2, 2]);
  assert.equal(rebuilt.observations[0].zone, carried.observations[0].zone);
  assert.notEqual(rebuilt.observations[1].zone, carried.observations[1].zone);

  const swapped = configure(season(), 'M2', persistent, 'mixed', { programOrder: [...programs].reverse() });
  swapped.spatialChoice.opportunities[1].alternatives.reverse();
  const permutation = trial('PER11-permutation', swapped);
  assert.deepEqual(permutation.observations.map(o => o.zone), iso.observations.map(o => o.zone));
  assert.deepEqual(permutation.observations[1].stocks, iso.observations[1].stocks);
  const permutedFirst = structuredClone(swapped);
  permutedFirst.spatialChoice.opportunities[0].alternatives.reverse();
  const permutationBoth = trial('PER11-ordre-local-inverse', permutedFirst);
  assert.deepEqual(permutationBoth.observations.map(o => o.zone), iso.observations.map(o => o.zone));
  assert.deepEqual(permutationBoth.observations[1].stocks, iso.observations[1].stocks);
  near(permutationBoth.observations[0].persistentState.exchange.transferToFirstZoneKg,
    -iso.observations[0].persistentState.exchange.transferToFirstZoneKg, 'Flux inversé sous permutation');
  const twoBoats = fixture([{ opportunities: [terms(.25, 'P2', { expected: [8, 6] }), terms(2.25)] },
    { opportunities: [terms(.25, 'P2', { expected: [4, 3], permitted: [false, false] }), terms(2.25)] }],
  { equivalent: true });
  const independent = trial('PER11-comptes', configure(twoBoats));
  pair(independent.observations[3].persistentState.stockAtReadKg, [7.5, 12.5], 'Compte 2 indépendant');
  const failed = trial('PER12-budget', configure(three('P2'), 'M2', persistent, 'mixed', { maxChildRunCalls: 1 }),
    ['stay', 'stay', 'stay']);
  failed.observations.forEach(o => {
    assert.equal(o.persistentState.settlement, 'technical-fallback');
    pair(o.persistentState.stockAtReadKg, [10, 30], 'Échec sans propagation');
  });
  const partial = fixture([{ opportunities: [terms(.25, 'P2', { expected: [8, 6] })] }], { equivalent: true, haul: true });
  const incomplete = configure(partial);
  const plannedA = partial.spatialChoice.opportunities[0].alternatives[0].trips;
  incomplete.endDay = route(partial.trips[plannedA.at(-1)]).arrival;
  const cut = launch(incomplete);
  save(fixtures + 'PER12-incomplet-natif', { request: incomplete, ...cut });
  assert.equal(cut.status, 0, JSON.stringify(cut.data.error));
  const [row] = cut.data.nativeSpatialChoice.decisions;
  assert.equal(row.selected, 'A');
  assert.equal(row.anticipation.realizedKg, null);
  assert.equal(row.persistentState.settlement, 'in-progress');
  assert.equal(row.persistentState.stockAfterActionKg, null);
  assert.equal(row.persistentState.internalCatchKg, 0);
  assert.equal(row.persistentState.exchange, null);
  assert.ok(cut.data.coupled.recovery.transfers.length > 0);
  const constraints = trial('PER13-seuil', configure(three('P2', { minimumCash: 2000 })), ['stay', 'stay', 'stay']);
  pair(constraints.observations[1].persistentState.stockAtReadKg, [15, 25], 'Base financière valide');
  const inclusive = configure(season('P2', { permitted: [true, false], minimumCash: 1780 }), 'M2',
    persistent, 'mixed', { horizon: 1 });
  trial('PER13-seuil-inclusif', inclusive, ['A', 'A']);
  const constrained = structuredClone(inclusive);
  constrained.spatialChoice.opportunities[0].minimumCash += 1;
  trial('PER13-sous-le-seuil', constrained, ['stay', 'A']);
  for (const policy of ['P2', 'P3']) {
    const equal = season(policy, { expected: [8, 8] });
    equal.spatialChoice.opportunities.length = 1;
    equal.trips.length = equal.economy.trips.length = 4;
    const outcomes = ['M0', 'M1', 'M2'].map(model => trial('PER13-h1-' + policy + '-' + model,
      configure(equal, model, model === 'M0' ? reconstruct : persistent)).decisions);
    assert.deepEqual(outcomes[0], outcomes[1]);
    assert.deepEqual(outcomes[0], outcomes[2]);
  }
  const replay = launch(swapped);
  const before = evidence(fixtures, 'PER11-permutation', 'natif');
  assert.equal(replay.status, 0);
  assert.deepEqual(replay.data.nativeSpatialChoice.decisions, before.data.nativeSpatialChoice.decisions);
  save(fixtures + 'PER14-rejeu', { request: swapped, ...replay });
}

function runAssimilationFixtures() {
  const source = read(resolve('build-graphe-9b-3/fixtures-9b-3/MEM2-natif.json')).request;
  delete source.spatialChoice.knowledge;
  for (const op of source.spatialChoice.opportunities)
    op.alternatives.forEach((a, i) => { a.expectedKg = [8, 6][i]; });
  source.spatialChoice.opportunities[0].alternatives[1].institutionalAllowed = false;

  const runs = new Map();
  for (const alpha of [0, .5, 1]) {
    const state = { ...persistent, alpha };
    const sample = qualify(fixtures, 'PER9-alpha-' + alpha, configure(source, 'M2', state));
    const [first, second] = sample.observations;
    assert.equal(first.zone, 'A');
    near(first.observedKg, 4, 'Retour du témoin MEM2');
    runs.set(alpha, [first, second]);
  }
  const [[plain], [half, following], [full]] = [0, .5, 1].map(alpha => runs.get(alpha));
  assert.equal(plain.persistentState.correction, null);
  near(plain.persistentState.internalCatchKg, 8, 'Prélèvement à alpha zéro');
  near(half.persistentState.correction.stockCorrectedKg, 7.5, 'Stock corrigé en A');
  near(half.persistentState.correction.deltaKg, -2.5, 'Correction indépendante');
  near(half.persistentState.internalCatchKg, 6, 'Prélèvement corrigé');
  pair(half.persistentState.stockAfterActionKg, [1.5, 30], 'Stocks après prélèvement corrigé');
  near(half.persistentState.exchange.transferToFirstZoneKg, 7.125, 'Flux après correction');
  pair(following.persistentState.stockAtReadKg, [8.625, 22.875], 'Stocks après correction et propagation');
  near(full.persistentState.correction.stockCorrectedKg, 5, 'Stock corrigé à alpha 1');
  near(full.persistentState.internalCatchKg, full.observedKg, 'Prélèvement à alpha 1');

  const zero = fixture([{ opportunities: [.25, 2.25].map(day =>
    terms(day, 'P2', { expected: [8, 6], permitted: [true, false] })) }], { captureRate: 0 });
  const zeroTrial = qualify(fixtures, 'PER9-zero', configure(zero, 'M2', { ...persistent, alpha: .5 }));
  assert.equal(zeroTrial.observations[0].persistentState.correction.observedKg, 0);
  assert.equal(evidence(fixtures, 'PER9-zero').choices[1].alternatives[0].observationCount, 1);
  qualify(fixtures, 'PER10-base-alpha', configure(three('P2', { permitted: [false, false] }), 'M2',
    { ...persistent, alpha: .5 }));
  const incomplete = evidence(fixtures, 'PER12-incomplet', 'natif').request;
  incomplete.spatialChoice.anticipation.prospectiveState.alpha = .5;
  const cut = launch(incomplete);
  save(fixtures + 'PER12-incomplet-alpha-natif', { request: incomplete, ...cut });
  assert.equal(cut.status, 0, JSON.stringify(cut.data.error));
  assert.equal(cut.data.nativeSpatialChoice.decisions[0].persistentState.correction, null);

  const rejections = [
    ['version', configure(source, 'M2', { ...persistent, schemaVersion: 2 })],
    ['M0', configure(source, 'M0')],
    ['alpha-negatif', configure(source, 'M1', { ...persistent, alpha: -.1 })],
    ['alpha-superieur', configure(source, 'M1', { ...persistent, alpha: 1.1 })],
    ['alpha-reconstruction', configure(source, 'M1', { ...reconstruct, alpha: .5 })],
    ['double-actualisation', configure(read(resolve('build-graphe-9b-3/fixtures-9b-3/MEM2-natif.json')).request)],
  ];
  for (const [id, request] of rejections) {
    const run = launch(request);
    assert.notEqual(run.status, 0, id);
    assert.equal(run.data.error.code, 'INVALID_MODEL', id);
    save(fixtures + 'rejet-' + id, { request, ...run });
  }
  console.log('PER9, PER10 et PER12 avec assimilation qualifiés');
}

function compareLake(policy, variants) {
  const trials = {};
  const comparisons = [];
  for (const model of ['M2', 'M1']) {
    const name = policy + '-fixe-' + model + '-h2-mixed';
    const source = read(resolve('build-graphe-10b/lac-10b', name + '-requete.json'));
    const ids = variants.map(([mode]) => policy + '-' + model + '-' + mode);
    for (const [i, [, state]] of variants.entries()) {
      const request = structuredClone(source);
      request.spatialChoice.anticipation.prospectiveState = state;
      trials[ids[i]] = qualify(lake, ids[i], request);
      if (state.mode === 'reconstruction') {
        const historic = read(resolve('build-graphe-10b/lac-10b', name + '-natif.json'));
        const current = evidence(lake, ids[i], 'natif');
        assert.deepEqual(current.data.nativeSpatialChoice.decisions, historic.data.nativeSpatialChoice.decisions);
        assert.deepEqual(physical(current.data), physical(historic.data));
      }
    }
    for (let i = 1; i < ids.length; i++) {
      const a = trials[ids[i - 1]], b = trials[ids[i]];
      let sameHistory = true;
      comparisons.push({ ids: ids.slice(i - 1, i + 1), decisions: a.observations.map((left, j) => {
        const right = b.observations[j];
        sameHistory &&= left.zone === right.zone;
        if (sameHistory && left.zone !== null) near(left.observedKg, right.observedKg, 'Même historique physique');
        return { id: left.id, horizon: left.horizon, zones: [left.zone, right.zone],
          programs: [left.program, right.program], sameHistory, estimates: [left.estimates, right.estimates] };
      }) });
    }
    if (policy === 'P3' && model === 'M2') {
      assert.deepEqual(trials[ids[0]].decisions, ['stay', 'stay', 'A']);
      assert.deepEqual(trials[ids[0]].observations.slice(0, 2).map(o => o.horizon), [2, 2]);
      near(trials[ids[1]].observations[1].estimates.Z1, 21.5, 'Estimation conservée entre campagnes à horizon 2');
    }
  }
  save(lake + 'qualification-' + policy, { trials, comparisons });
}

function physical(data) {
  return { emissions: data.emissions, netEmissions: data.netEmissions,
    ecology: Object.fromEntries(['dates', 'cells', 'shares', 'flux', 'mass', 'recovery'].map(k => [k, data.coupled[k]])),
    economy: Object.fromEntries(['accounts', 'transactions', 'conditionalOperations'].map(k => [k, data.nativeEconomy[k]])) };
}

function compareAnt3(variants) {
  const source = season();
  const archive = resolve('build-graphe-10b/contrefactuels');
  const history = read(resolve(archive, 'qualification.json'));
  const reference = Object.fromEntries(programs.map(program => {
    const legs = program.split('-').map((action, i) => source.spatialChoice.opportunities[i].alternatives[sites.indexOf(action)]);
    const request = staticProgram(source, legs.flatMap(a => a?.trips ?? []));
    const bytes = readFileSync(resolve(archive, program + '-natif.json'));
    const archived = JSON.parse(bytes);
    assert.deepEqual(request, archived.request);
    const actual = launch(request);
    assert.equal(actual.status, 0);
    assert.deepEqual(physical(actual.data), physical(archived.data));
    save(ant + program + '-natif', { request, ...actual });
    const captureKg = actual.data.nativeEconomy.accounts[0][0];
    near(captureKg, history.reference[program].captureKg, 'Témoin archivé');
    return [program, { ...history.reference[program], captureKg, archivedSha256: createHash('sha256').update(bytes).digest('hex') }];
  }));
  const outcomes = [];
  for (const set of ['repeated', 'mixed']) {
    for (const model of ['M1', 'M2']) {
      for (const [mode, state] of variants) {
        const id = model + '-' + set + '-' + mode;
        const result = qualify(ant, id, configure(source, model, state, set));
        const selected = result.observations[0].program;
        const label = code => code.includes('-') ? code : code + '-' + code;
        const { candidates } = evidence(ant, id).choices[0].anticipation;
        const admissible = candidates.filter(c => c.admissible).map(c => label(c.program));
        const best = Math.max(...admissible.map(code => reference[code].captureKg));
        const initialKg = reference[label(selected)].captureKg;
        const executed = result.decisions.join('-');
        const realizedKg = result.balances[0].recovered;
        const matchedStaticKg = reference[executed].captureKg;
        near(realizedKg, matchedStaticKg, 'Suite exécutée appariée');
        const comparedPrograms = candidates.filter(c => c.admissible).map(candidate => {
          const program = label(candidate.program);
          const forecastKg = candidate.cycles.map(cycle => cycle.captureKg);
          const physicalKg = reference[program].capturePerCycle;
          return { program, forecastKg, physicalKg, errorsKg: physicalKg.map((kg, i) => kg - forecastKg[i]),
            forecastTotalKg: candidate.captureKg, physicalTotalKg: reference[program].captureKg };
        });
        outcomes.push({ id, model, set, mode, result, selected: label(selected), initialKg, best,
          regretKg: best - initialKg, relativeRegret: best ? (best - initialKg) / best : null,
          executed, realizedKg, matchedStaticKg, differenceFromMatchedKg: realizedKg - matchedStaticKg, comparedPrograms });
      }
    }
  }
  save(ant + 'qualification', { reference, outcomes });
}

const variants = [['reconstruction', reconstruct], ['persistance', persistent]];
function main() {
  for (const path of [fixtures, lake, ant]) mkdirSync(resolve(out, path), { recursive: true });
  if (phase === 'P1') {
    runFixtures();
    if (!process.argv.includes('--fixtures-only')) {
      compareLake('P3', variants);
      compareLake('P2', variants);
      compareAnt3(variants);
      save(fixtures + 'qualification-P1', { fixtures: ['PER1–PER8', 'PER10–PER14'], phase });
    }
  } else if (phase === 'P2') {
    read(resolve(out, fixtures, 'qualification-P1.json'));
    runAssimilationFixtures();
    const adaptive = [...variants, ['assimilation', { ...persistent, alpha: .5 }]];
    compareLake('P3', adaptive);
    compareLake('P2', adaptive);
    compareAnt3(adaptive);
    save(fixtures + 'qualification-P2', { fixtures: ['PER9', 'PER10', 'PER12'], phase });
  } else if (phase === 'ANT3') {
    read(resolve(out, fixtures, 'qualification-P2.json'));
    compareAnt3([...variants, ['assimilation', { ...persistent, alpha: .5 }]]);
  } else {
    throw new Error('Phase inconnue : ' + phase);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
