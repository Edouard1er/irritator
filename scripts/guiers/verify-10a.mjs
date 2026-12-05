import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fixture, near, route, sites, spatialBench, staticProgram, sum, terms } from './verify-9b-2.mjs';
import { memoryOracle } from './memory-oracle.mjs';

const args = process.argv.slice(2);
const out = resolve(args.find(arg => !arg.startsWith('--')) ?? 'build-graphe-10a');
const { launch, save, verify } = spatialBench(out, { reuseWitnesses: true });
const fixtures = 'fixtures-10a/', lake = 'lac-10a/', counterfactuals = 'contrefactuels/';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const evidence = (id, suffix = 'bilan', directory = fixtures) => read(resolve(out, directory, id + '-' + suffix + '.json'));
const single = ['A', 'B', 'stay'];
const mixed = single.flatMap(a => single.map(b => a + '-' + b));
const physical = data => ({
  emissions: data.emissions, netEmissions: data.netEmissions,
  ecology: Object.fromEntries(['dates', 'cells', 'shares', 'flux', 'mass', 'recovery'].map(k => [k, data.coupled[k]])),
  economy: Object.fromEntries(['accounts', 'transactions', 'conditionalOperations'].map(k => [k, data.nativeEconomy[k]])),
});

export function prepare(request, model, horizon, programSet = 'repeated', options = {}) {
  const configured = structuredClone(request);
  const fractions = new Map();
  for (const op of request.spatialChoice.opportunities)
    op.alternatives.forEach(({ zone }, i) => {
      const id = JSON.stringify([op.accountId, zone]);
      if (!fractions.has(id))
        fractions.set(id, { accountId: op.accountId, zone,
          eta: [.8, .2][i], provenance: 'Fraction capturable synthétique par cycle' });
    });
  configured.spatialChoice.anticipation = {
    schemaVersion: 1, horizon, model, programSet,
    ...(model !== 'M0' ? { fractions: [...fractions.values()] } : {}), ...options,
  };
  return configured;
}

export function oracle(op, predictions, decision, request) {
  const trace = decision.anticipation, plan = request.spatialChoice.anticipation;
  const future = request.spatialChoice.opportunities.find(o => o.accountId === op.accountId && o.day > op.day);
  const horizon = future ? plan.horizon : 1;
  const mixedCycles = horizon === 2 && plan.programSet === 'mixed';
  const order = plan.programOrder ?? (plan.programSet === 'mixed' ? mixed : single);
  const expected = plan.programSet === 'mixed' && !mixedCycles
    ? [...new Set(order.map(p => p.split('-')[0]))] : order;
  assert.equal(trace.model, plan.model);
  assert.deepEqual(trace.redistribution, plan.redistribution);
  assert.equal(trace.programSet, plan.programSet);
  assert.equal(trace.horizon, horizon);
  assert.equal(trace.requestedHorizon, plan.horizon);
  assert.equal(trace.rule, op.policy === 'P2' ? 'capture' : 'gain');
  assert.deepEqual(trace.candidates.map(c => c.program), expected);
  assert.equal(trace.maxChildRunCalls, plan.maxChildRunCalls ?? 64);
  assert.equal(trace.maxCampaignRunCalls, expected.length * trace.maxChildRunCalls);
  assert.ok(sum(trace.candidates.map(c => c.runCalls)) <= trace.maxCampaignRunCalls);
  const eta = op.alternatives.map(a => plan.fractions?.find(f => f.accountId === op.accountId && f.zone === a.zone));
  for (const [i, init] of trace.initial.entries()) {
    const fraction = eta[i];
    assert.equal(init.zone, op.alternatives[i].zone);
    assert.equal(init.estimateProvenance, decision.alternatives[i].estimateProvenance ?? op.estimatesSource);
    near(init.expectedKg, predictions[i].kg, 'Estimation disponible');
    near(init.observationCount, decision.alternatives[i].observationCount ?? 0, 'Observations disponibles');
    if (fraction) {
      assert.equal(init.eta, fraction.eta);
      assert.equal(init.etaProvenance, fraction.provenance);
      near(init.stockKg, predictions[i].kg / fraction.eta, 'Stock initial');
    } else {
      assert.equal(init.stockKg, undefined);
      assert.equal(init.eta, undefined);
    }
  }
  const steps = [decision.readMicrostep, trace.requestMicrostep, trace.initializationMicrostep,
    trace.executionMicrostep, trace.responseMicrostep, decision.decisionMicrostep];
  assert.ok(steps.every((step, i) => i === 0 || steps[i - 1] < step), steps.join(' → '));
  const ranked = [];
  for (const [i, candidate] of trace.candidates.entries()) {
    assert.equal(candidate.scenario, i);
    assert.ok(candidate.runCalls > 0 && candidate.runCalls <= trace.maxChildRunCalls);
    assert.equal(candidate.cycles.length, horizon);
    const legs = mixedCycles ? candidate.program.split('-') : Array(horizon).fill(candidate.program);
    const indices = legs.map(a => sites.indexOf(a));
    assert.deepEqual(candidate.zoneSequence, indices.map(a => op.alternatives[a]?.zone ?? null));
    if (candidate.status !== 'success') {
      assert.ok(trace.fallback);
      assert.equal(candidate.admissible, false);
      assert.equal(candidate.score, undefined);
      assert.equal(candidate.captureKg, undefined);
      assert.ok(candidate.cycles.every(c => c.captureKg === undefined && c.stockKg === undefined && c.exchange === undefined));
      continue;
    }
    const exploitation = [0, 0], tariff = request.economy.tariffs[op.boat];
    const initialStocks = plan.redistribution ? predictions.map(({ kg }, i) => kg / eta[i].eta) : null;
    let stocks = initialStocks;
    let cash = decision.cashBefore, gain = 0, total = 0, expenses = 0, admissible = true;
    for (const [j, row] of candidate.cycles.entries()) {
      const at = j ? future : op, a = indices[j];
      const chosen = at.alternatives.find(alt => alt.zone === candidate.zoneSequence[j]);
      const trips = chosen?.trips.map(t => route(request.trips[t])) ?? [];
      const fuel = (tariff.fuelPrice * tariff.rate) * sum(trips.flatMap(trip =>
        trip.stages.map(s => tariff.hourly ? s.hours : s.distance)));
      const other = trips.length * tariff.tripCost;
      const spent = fuel + other;
      const kg = !chosen ? 0 : stocks ? stocks[a] * eta[a].eta :
        predictions[a].kg * (eta[a] ? (1 - eta[a].eta) ** exploitation[a] : 1);
      if (chosen) exploitation[a]++;
      const revenue = chosen ? (kg * tariff.fraction) * tariff.price : 0;
      const affordable = !chosen || cash >= spent + (at.minimumCash ?? 0);
      assert.equal(row.internalTime, j + 1);
      assert.equal(row.departureDay, at.day);
      assert.equal(row.returnDay, trips.at(-1)?.finish ?? at.day);
      assert.equal(row.minimumCash, chosen ? at.minimumCash ?? 0 : 0);
      assert.equal(row.fishPrice, chosen ? tariff.price : 0);
      assert.equal(row.soldFraction, chosen ? tariff.fraction : 0);
      assert.equal(row.permitted, chosen?.institutionalAllowed ?? true);
      assert.equal(row.available, chosen ? chosen.boatAvailable && chosen.netAvailable : true);
      assert.equal(row.affordable, affordable);
      near(row.fuel, fuel, 'Carburant prévu');
      near(row.other, other, 'Frais prévus');
      near(row.captureKg, kg, 'Capture par cycle');
      near(row.revenue, revenue, 'Recette prévue');
      if (stocks) {
        const remaining = stocks.map((stock, i) => i === a ? stock - kg : stock);
        assert.equal(row.stockKg.length, 2);
        row.stockKg.forEach((stock, i) => {
          assert.ok(stock >= 0);
          near(stock, remaining[i], 'Stock après prélèvement');
        });
        near(sum(row.stockKg) + total + row.captureKg, sum(initialStocks), 'Stocks et captures cumulées');
        if (j + 1 < horizon) {
          const { gamma } = plan.redistribution;
          // Transition matricielle indépendante de la transmission signée du prototype.
          stocks = remaining.map((stock, i) => (1 - gamma) * stock + gamma * remaining[1 - i]);
          assert.equal(row.exchange.stockAfterKg.length, 2);
          row.exchange.stockAfterKg.forEach((stock, i) => {
            assert.ok(stock >= 0);
            near(stock, stocks[i], 'Stock après échange');
          });
          near(row.exchange.transferToFirstZoneKg, stocks[0] - remaining[0], 'Échange signé vers A');
          near(row.exchange.transferToFirstZoneKg, remaining[1] - stocks[1], 'Échange opposé dans B');
          near(sum(row.exchange.stockAfterKg), sum(row.stockKg), 'Masse préservée pendant l’échange');
        } else assert.equal(row.exchange, undefined);
      } else if (plan.model === 'M1') {
        assert.equal(row.stockKg.length, 2);
        row.stockKg.forEach((stock, a) => near(stock,
          (predictions[a].kg / eta[a].eta) * (1 - eta[a].eta) ** exploitation[a], 'Stock restant'));
      } else assert.equal(row.stockKg, undefined);
      admissible &&= affordable && row.permitted && row.available;
      total += kg;
      expenses += spent;
      gain += revenue - spent;
      cash = (cash - spent) + revenue;
      near(row.cashAfter, cash, 'Solde après cycle');
    }
    assert.equal(candidate.admissible, admissible);
    near(candidate.captureKg, total, 'Capture cumulée');
    near(candidate.expenses, expenses, 'Dépenses cumulées');
    near(candidate.gain, gain, 'Gain cumulé');
    near(candidate.cashAfter, cash, 'Solde final');
    near(candidate.score, op.policy === 'P2' ? total : gain, 'Score retenu pour le départage');
    if (horizon === 1) {
      const a = indices[0];
      const kg = a < 0 ? 0 : decision.persistentState ? decision.alternatives[a].expectedKg : predictions[a].kg;
      const { fishPrice, soldFraction } = candidate.cycles[0];
      assert.equal(candidate.score, op.policy === 'P2' ? kg : (kg * soldFraction) * fishPrice - candidate.expenses);
    }
    if (admissible) ranked.push(candidate);
  }
  if (trace.fallback) {
    assert.equal(trace.fallback, 'candidate-failed');
    assert.equal(trace.selectedProgram, null);
    return 'stay';
  }
  const canonical = mixedCycles ? mixed : single;
  const base = mixedCycles ? 'stay-stay' : 'stay';
  const priority = p => op.policy === 'P3' && p === base ? -1 : canonical.indexOf(p);
  ranked.sort((a, b) => b.score - a.score || priority(a.program) - priority(b.program));
  assert.equal(trace.selectedProgram, ranked[0].program);
  return ranked[0].program.split('-')[0];
}

function qualify(id, request, expected, directory = fixtures) {
  const adaptive = request.spatialChoice.knowledge?.mode === 'adaptive';
  const prospective = request.spatialChoice.anticipation;
  verify(id, request, expected, directory, adaptive ? memoryOracle(request) : undefined, prospective ? oracle : undefined);
  const report = evidence(id, 'bilan', directory);
  const { data } = evidence(id, 'natif', directory);
  const { choices, free, witnessRequest, learning, cellEffort, ...summary } = report;
  const decisions = choices.map(row => {
    const { anticipation: forecast, selected, realized } = row;
    const rankings = forecast?.candidates.filter(c => c.admissible)
      .sort((a, b) => b.score - a.score || (a.program === forecast.selectedProgram ? -1 : b.program === forecast.selectedProgram ? 1 : 0))
      .map(c => ({ program: c.program, zones: c.zoneSequence, score: c.score }));
    const candidate = forecast?.candidates.find(c => c.program === forecast.selectedProgram);
    const action = row.alternatives.find(a => a.label === selected);
    const estimatedKg = action ? candidate?.cycles[0].captureKg ?? action.expectedKg : null;
    const observedKg = action ? realized.recovered : null;
    const errorKg = action ? observedKg - estimatedKg : null;
    if (forecast) {
      if (action) {
        near(forecast.realizedKg, observedKg, 'Capture effectivement ramenée');
        near(forecast.firstCycleErrorKg, errorKg, 'Erreur du premier cycle');
      } else {
        assert.equal(forecast.realizedKg, null);
        assert.equal(forecast.firstCycleErrorKg, null);
        assert.deepEqual(Object.values(realized), [0, 0, 0, 0]);
      }
    }
    return { id: row.id, day: row.day, account: row.accountId, selected, zone: action?.zone ?? null,
      selectedProgram: forecast?.selectedProgram ?? null, horizon: forecast?.horizon ?? null,
      expectedKg: row.alternatives.map(a => a.expectedKg), estimatedKg, observedKg, errorKg,
      absoluteErrorKg: errorKg === null ? null : Math.abs(errorKg), realized,
      realizedGain: realized.received - realized.expenses, cashAfter: row.cashAfter, rankings };
  });
  if (prospective) {
    const native = data.nativeSpatialChoice.anticipation;
    assert.equal(native.provenance, 'native-simulation-wrapper-guiers-10a-v1');
    assert.equal(native.experiments, sum(choices.map(row => row.anticipation.candidates.length)));
    assert.equal(native.childRunCalls, sum(choices.flatMap(row => row.anticipation.candidates.map(c => c.runCalls))));
    assert.equal(native.prototypeModels, sum(choices.map(row => row.anticipation.prototypeModels)));
    assert.equal(native.candidateModels, sum(choices.map(row =>
      row.anticipation.prototypeModels * row.anticipation.candidates.length)));
    summary.anticipation = native;
  }
  const completed = decisions.filter(d => d.observedKg !== null);
  const evidenceSummary = { ...summary, knowledge: adaptive ? 'adaptatif' : 'fixe', model: prospective?.model ?? null,
    horizon: prospective?.horizon ?? null, programSet: prospective?.programSet ?? null,
    departures: completed.length, refusals: decisions.length - completed.length,
    observedCycles: completed.length, meanAbsoluteErrorKg: completed.length
      ? sum(completed.map(row => row.absoluteErrorKg)) / completed.length : null, observations: decisions };
  save(directory + id + '-indicateurs', evidenceSummary);
  return evidenceSummary;
}

export function season(policy = 'P2', first = {}, second = {}, tariff = {}) {
  return fixture([{ opportunities: [terms(.25, policy, { expected: [8, 6], ...first }),
    terms(2.25, policy, { expected: [8, 6], ...second })], tariff }], { equivalent: true });
}

function qualifyFixtures() {
  mkdirSync(resolve(out, fixtures), { recursive: true });
  const qualified = {};
  const run = (id, request, expected) => { qualified[id] = qualify(id, request, expected); };
  const trace = (id, i = 0) => evidence(id).choices[i].anticipation;
  const candidate = (id, p) => trace(id).candidates.find(c => c.program === p);
  for (const policy of ['P2', 'P3']) {
    for (const model of ['M0', 'M1'])
      run('T1-' + policy + '-' + model, prepare(season(policy), model, 1), ['A', 'A']);
    for (const i of [0, 1])
      trace('T1-' + policy + '-M0', i).candidates.forEach((c, j) =>
        near(c.captureKg, trace('T1-' + policy + '-M1', i).candidates[j].captureKg, 'Identité au premier cycle'));
    const tied = season(policy, { expected: [3.3, 3.3] });
    for (const model of ['M0', 'M1'])
      run('T1-egalite-' + policy + '-' + model, prepare(tied, model, 1), ['A', 'A']);
    run('T2-' + policy + '-M0', prepare(season(policy), 'M0', 2), ['A', 'A']);
    run('T2-' + policy + '-M1', prepare(season(policy), 'M1', 2), ['B', 'A']);
    for (const [model, a, b] of [['M0', 16, 12], ['M1', 9.6, 10.8]]) {
      near(candidate('T2-' + policy + '-' + model, 'A').captureKg, a, 'A–A');
      near(candidate('T2-' + policy + '-' + model, 'B').captureKg, b, 'B–B');
    }
  }
  const request = season();
  run('T3-M1', prepare(request, 'M1', 2, 'mixed'), ['A', 'A']);
  run('T3-M0', prepare(request, 'M0', 2, 'mixed'), ['A', 'A']);
  assert.equal(trace('T3-M1').selectedProgram, 'A-B');
  for (const [model, totals] of [['M1', [9.6, 14, 8, 14, 10.8, 6, 8, 6, 0]], ['M0', [16, 14, 8, 14, 12, 6, 8, 6, 0]]])
    mixed.forEach((p, i) => near(candidate('T3-' + model, p).captureKg, totals[i], p));
  const swapped = season('P2', {}, { permitted: [true, false] });
  swapped.spatialChoice.opportunities[1].alternatives.reverse();
  run('T3-zones-stables', prepare(swapped, 'M1', 2, 'mixed'), ['B', 'B']);
  assert.equal(trace('T3-zones-stables').selectedProgram, 'B-A');
  assert.deepEqual(candidate('T3-zones-stables', 'B-A').zoneSequence, ['B', 'A']);

  run('T4-fermeture-premiere', prepare(season('P2', { permitted: [false, true] }), 'M1', 2, 'mixed'), ['B', 'A']);
  assert.equal(candidate('T4-fermeture-premiere', 'A-B').cycles[0].permitted, false);
  run('T4-fermeture-seconde', prepare(season('P2', {}, { permitted: [true, false] }), 'M1', 2, 'mixed'), ['B', 'A']);
  assert.equal(candidate('T4-fermeture-seconde', 'A-B').cycles[1].permitted, false);
  run('T4-base-puis-zone', prepare(season('P2', { permitted: [false, false] }), 'M1', 2, 'mixed'), ['stay', 'A']);
  assert.equal(trace('T4-base-puis-zone').selectedProgram, 'stay-A');

  run('T5-sans-recettes', prepare(season('P2', {}, {}, { initial: 300, price: 0 }), 'M1', 2, 'mixed'), ['A', 'stay']);
  assert.deepEqual(candidate('T5-sans-recettes', 'A-B').cycles.map(c => c.affordable), [true, false]);
  run('T5-avec-recettes', prepare(season('P2', {}, {}, { initial: 300 }), 'M1', 2, 'mixed'), ['A', 'A']);
  assert.deepEqual(candidate('T5-avec-recettes', 'A-B').cycles.map(c => c.affordable), [true, true]);

  for (const model of ['M0', 'M1']) {
    run('T6-' + model, prepare(request, model, 2, 'mixed', { programOrder: [...mixed].reverse() }), ['A', 'A']);
    for (const i of [0, 1]) {
      const ordered = trace('T3-' + model, i).candidates;
      const permuted = trace('T6-' + model, i).candidates;
      assert.notDeepEqual(ordered.map(c => c.program), permuted.map(c => c.program));
      const byZone = rows => rows.map(({ scenario, ...row }) => [JSON.stringify(row.zoneSequence), row])
        .sort(([a], [b]) => a.localeCompare(b));
      assert.deepEqual(byZone(ordered), byZone(permuted));
    }
  }
  const adaptive = prepare(request, 'M1', 2, 'repeated');
  adaptive.spatialChoice.knowledge = { schemaVersion: 1, mode: 'adaptive', alpha: .5,
    initial: request.spatialChoice.opportunities[0].alternatives.map(a => ({
      zone: a.zone, accountId: 'P1', expectedKg: a.expectedKg, provenance: 'Mémoire synthétique initiale',
    })) };
  run('T7-memoire', adaptive, ['B', 'A']);
  const [first, next] = evidence('T7-memoire').choices;
  assert.notEqual(first.anticipation.firstCycleErrorKg, 0);
  assert.equal(next.anticipation.initial[1].expectedKg, evidence('T7-memoire').learning.updates[0].updatedKg);
  near(next.cashBefore, first.cashAfter, 'Solde clôturé');

  for (const id of ['T2-P2-M0', 'T3-M0', 'T6-M1'])
    assert.deepEqual(physical(evidence('T3-M1', 'natif').data), physical(evidence(id, 'natif').data), 'T8');
  assert.equal(trace('T3-M1', 1).selectedProgram, 'A');
  for (const programSet of ['repeated', 'mixed']) {
    const id = 'T9-' + programSet;
    run(id, prepare(request, 'M1', 2, programSet, { maxChildRunCalls: 1 }), ['stay', 'stay']);
    for (const i of [0, 1]) {
      assert.equal(trace(id, i).fallback, 'candidate-failed');
      assert.ok(trace(id, i).candidates.every(c => c.status === 'budget-exceeded' && c.runCalls === 1));
    }
  }
  save(fixtures + 'qualification', { ...qualified, T8: { samePhysicalTrajectory: ['T2-P2-M0', 'T3-M0', 'T3-M1', 'T6-M1'] } });
  compareReference(request, ['T2-P2-M0', 'T2-P2-M1', 'T3-M0', 'T3-M1']);
}

function compareReference(request, forecasts) {
  mkdirSync(resolve(out, counterfactuals), { recursive: true });
  const candidates = evidence('T3-M1').choices[0].anticipation.candidates.filter(c => c.admissible);
  const reference = Object.fromEntries(candidates.map(({ program, zoneSequence }) => {
    const legs = zoneSequence.map((zone, i) => request.spatialChoice.opportunities[i].alternatives.find(a => a.zone === zone));
    const witness = staticProgram(request, legs.flatMap(a => a?.trips ?? []));
    const trial = launch(witness);
    save(counterfactuals + program + '-natif', { request: witness, ...trial });
    assert.equal(trial.status, 0, JSON.stringify(trial.data.error));
    const [account] = trial.data.nativeEconomy.accounts;
    const transfers = trial.data.coupled.recovery.transfers;
    const capturePerCycle = legs.map(a => a ? sum(a.trips.map(j => request.trips[j]).filter(t => t.operation !== 0)
      .map(t => transfers.find(([day, net]) => day === route(t).arrival && net === t.net)[2])) : 0);
    near(sum(capturePerCycle), account[0], 'Témoin à deux cycles');
    return [program, { zoneSequence, capturePerCycle, captureKg: account[0], expenses: account[6], gain: account[5] - account[6] }];
  }));
  const comparisons = forecasts.map(id => {
    const { selectedProgram, candidates } = evidence(id).choices[0].anticipation;
    const label = c => c.program.includes('-') ? c.program : c.program + '-' + c.program;
    const rows = candidates.filter(c => c.admissible).map(c => {
      const program = label(c), actual = reference[program].captureKg;
      return { program, predictedKg: c.captureKg, actualKg: actual, errorKg: actual - c.captureKg };
    });
    const ranking = field => {
      const groups = [];
      for (const row of [...rows].sort((a, b) => b[field] - a[field])) {
        const last = groups.at(-1);
        if (last && last[0][field] - row[field] <= 1e-7) last.push(row);
        else groups.push([row]);
      }
      return groups.map(group => group.map(r => r.program));
    };
    const selected = label({ program: selectedProgram });
    return { id, selected, rows, predictedRanking: ranking('predictedKg'), referenceRanking: ranking('actualKg'),
      regretKg: Math.max(...rows.map(r => r.actualKg)) - reference[selected].captureKg };
  });
  save(counterfactuals + 'qualification', { objective: 'captureKg', horizon: 2, reference, comparisons });
}

function comparePair(first, second, trials) {
  const a = trials[first], b = trials[second];
  const rows = a.observations.map((row, i) => {
    const other = b.observations[i];
    assert.equal(row.id, other.id);
    const common = other.rankings?.filter(c => row.rankings?.some(r => JSON.stringify(r.zones) === JSON.stringify(c.zones)));
    const zones = candidates => candidates?.map(c => c.zones) ?? [];
    const sameSet = other.rankings && row.rankings && common.length === other.rankings.length &&
      common.length === row.rankings.length;
    return { id: row.id, zones: [row.zone, other.zone], change: row.zone !== other.zone,
      selectedPrograms: [row.selectedProgram, other.selectedProgram],
      rankingChanged: sameSet ? JSON.stringify(zones(row.rankings)) !== JSON.stringify(zones(other.rankings)) : null,
      signedErrorsKg: [row.errorKg, other.errorKg] };
  });
  return { first, second, changedChoices: rows.filter(row => row.change).length, rows };
}

function qualifyLake(policy) {
  mkdirSync(resolve(out, lake), { recursive: true });
  const trials = {}, pairs = { A: [], B: [], C: [], controls: [] };
  for (const [mode, source] of [['fixe', 'fixe'], ['adaptatif', 'alpha-0,5']]) {
    const prefix = policy + '-' + mode;
    const baseline = resolve('build-graphe-9b-3/lac-9b-3', '1-suffisant-' + policy + '-' + source + '-requete.json');
    const request = read(baseline);
    trials[prefix] = qualify(prefix, request, undefined, lake);
    const id = (m, h, set = 'repeated') => [prefix, m, 'h' + h, set].join('-');
    for (const model of ['M0', 'M1']) {
      for (const [horizon, programSet] of [[1, 'repeated'], [2, 'repeated'], [2, 'mixed']]) {
        const name = id(model, horizon, programSet);
        trials[name] = qualify(name, prepare(request, model, horizon, programSet), undefined, lake);
      }
      pairs.B.push(comparePair(id(model, 1), id(model, 2), trials));
      pairs.C.push(comparePair(id(model, 2), id(model, 2, 'mixed'), trials));
      pairs.controls.push(comparePair(prefix, id(model, 2), trials));
    }
    pairs.A.push(comparePair(id('M0', 2), id('M1', 2), trials));
  }
  save(lake + 'qualification-' + policy, { trials, pairs });
}

function qualifyTwoBoats() {
  const pilot = read(resolve(out, lake, 'qualification-P2.json')).trials['P2-adaptatif-M1-h2-mixed'];
  assert.equal(pilot.observedCycles, 3, 'Qualification préalable du compte à une pirogue');
  const request = read(resolve('build-graphe-9b-3/lac-9b-3', '2-suffisant-P2-alpha-0,5-requete.json'));
  const repeated = '2-P2-adaptatif-M1-h2-repeated', mixed = '2-P2-adaptatif-M1-h2-mixed';
  const trials = {
    [repeated]: qualify(repeated, prepare(request, 'M1', 2), undefined, lake),
    [mixed]: qualify(mixed, prepare(request, 'M1', 2, 'mixed'), undefined, lake),
  };
  save(lake + 'qualification-deux-pirogues', { trials, pair: comparePair(repeated, mixed, trials) });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (args.includes('--two-boats')) {
    qualifyTwoBoats();
  } else {
    if (!args.some(a => a.startsWith('--policy='))) qualifyFixtures();
    if (!args.includes('--fixtures-only')) {
      const policies = args.find(a => a.startsWith('--policy='))?.split('=')[1] ?? 'P2,P3';
      for (const policy of policies.split(',')) qualifyLake(policy);
    }
  }
}
