import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { memoryOracle } from './memory-oracle.mjs';
import { oracle, prepare, season } from './verify-10a.mjs';
import { near, route, spatialBench, staticProgram, sum } from './verify-9b-2.mjs';

const args = process.argv.slice(2);
const out = resolve(args.find(arg => !arg.startsWith('--')) ?? 'build-graphe-10b');
const { launch, save, verify } = spatialBench(out, { reuseWitnesses: true });
const fixtures = 'fixtures-10b/', counterfactuals = 'contrefactuels/', lake = 'lac-10b/';
const actions = ['A', 'B', 'stay'];
const mixed = actions.flatMap(a => actions.map(b => a + '-' + b));
const sensitivity = [0, .1, .25, .5];
const epsilon = 1e-7;
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const evidence = (id, suffix = 'bilan', directory = fixtures) => read(resolve(out, directory, id + '-' + suffix + '.json'));
const trace = (id, i = 0) => evidence(id).choices[i].anticipation;
const candidate = (id, program, cycle = 0) => trace(id, cycle).candidates.find(c => c.program === program);
const physical = data => ({
  emissions: data.emissions, netEmissions: data.netEmissions,
  ecological: Object.fromEntries(['dates', 'cells', 'shares', 'flux', 'mass', 'recovery'].map(k => [k, data.coupled[k]])),
  economic: Object.fromEntries(['accounts', 'transactions', 'conditionalOperations'].map(k => [k, data.nativeEconomy[k]])),
});

function configure(request, gamma = .25, horizon = 2, set = 'mixed', options = {}) {
  return prepare(request, 'M2', horizon, set, {
    redistribution: {
      gamma, provenance: 'Hypothèse synthétique préétablie pour 10B',
      capacityAssumption: 'comparable-effective-capacity',
    }, ...options,
  });
}

function qualify(id, request, expected, directory = fixtures) {
  const adaptive = request.spatialChoice.knowledge?.mode === 'adaptive';
  verify(id, request, expected, directory, adaptive ? memoryOracle(request) : undefined, oracle);
  const report = evidence(id, 'bilan', directory);
  const { anticipation: timing } = evidence(id, 'natif', directory).data.nativeSpatialChoice;
  const totals = report.choices.map(row => row.anticipation);
  const candidates = totals.flatMap(t => t.candidates);
  const plan = request.spatialChoice.anticipation;
  assert.equal(timing.provenance, plan.model === 'M2' ?
    'native-simulation-wrapper-guiers-10b-v1' : 'native-simulation-wrapper-guiers-10a-v1');
  assert.equal(timing.experiments, candidates.length);
  assert.equal(timing.prototypeModels, sum(totals.map(t => t.prototypeModels)));
  assert.equal(timing.candidateModels, sum(totals.map(t => t.prototypeModels * t.candidates.length)));
  assert.equal(timing.childRunCalls, sum(candidates.map(c => c.runCalls)));
  const observations = report.choices.map(row => {
    const t = row.anticipation, selected = t.candidates.find(c => c.program === t.selectedProgram);
    const zone = row.alternatives.find(a => a.label === row.selected)?.zone ?? null;
    const expectedKg = zone === null ? null : selected.cycles[0].captureKg;
    const observedKg = zone === null ? null : row.realized.recovered;
    const errorKg = zone === null ? null : observedKg - expectedKg;
    if (zone === null) {
      assert.equal(t.realizedKg, null);
      assert.equal(t.firstCycleErrorKg, null);
      assert.deepEqual(Object.values(row.realized), [0, 0, 0, 0]);
    } else {
      near(t.realizedKg, observedKg, 'Capture réalisée');
      near(t.firstCycleErrorKg, errorKg, 'Erreur du cycle exécuté');
    }
    return { id: row.id, day: row.day, zone, horizon: t.horizon,
      estimates: Object.fromEntries(t.initial.map(a => [a.zone, a.expectedKg])),
      program: t.selectedProgram, plannedZones: selected?.zoneSequence ?? null,
      expectedKg, observedKg, errorKg, realized: row.realized, cashAfter: row.cashAfter,
      ranking: t.candidates.filter(c => c.admissible).sort((a, b) => b.score - a.score)
        .map(c => ({ program: c.program, zones: c.zoneSequence, score: c.score })) };
  });
  const completed = observations.filter(o => o.zone !== null);
  const { choices, free, witnessRequest, learning, ...metrics } = report;
  const result = { ...metrics, model: plan.model, gamma: plan.redistribution?.gamma ?? null,
    departures: completed.length, refusals: observations.length - completed.length,
    meanAbsoluteErrorKg: completed.length ? sum(completed.map(o => Math.abs(o.errorKg))) / completed.length : null,
    timing, observations };
  save(directory + id + '-indicateurs', result);
  console.log(id, result.decisions.join(' / '), timing.childRunCalls, 'sacs');
  return result;
}

function samePhysical(a, b, directory = fixtures) {
  assert.deepEqual(physical(evidence(a, 'natif', directory).data), physical(evidence(b, 'natif', directory).data));
}

function qualifyFixtures() {
  mkdirSync(resolve(out, fixtures), { recursive: true });
  const trials = {};
  const run = (id, request, expected) => { trials[id] = qualify(id, request, expected); };
  const ant3 = season();

  for (const policy of ['P2', 'P3']) {
    for (const set of ['repeated', 'mixed']) {
      const id = 'RED1-' + policy + '-' + set, source = season(policy);
      run(id + '-M1', prepare(source, 'M1', 2, set));
      run(id + '-M2', configure(source, 0, 2, set));
      for (const i of [0, 1]) {
        const m1 = trace(id + '-M1', i), m2 = trace(id + '-M2', i);
        assert.equal(m2.selectedProgram, m1.selectedProgram);
        m2.candidates.forEach(({ runCalls, cycles, ...rest }, j) => {
          const expected = m1.candidates[j];
          assert.equal(runCalls - expected.runCalls, i ? 0 : 3, 'Sacs supplémentaires de redistribution');
          assert.deepEqual({ ...rest, cycles: cycles.map(({ exchange, ...row }) => row) },
            Object.fromEntries(Object.entries(expected).filter(([key]) => key !== 'runCalls')));
          if (!i) {
            assert.ok(cycles[0].exchange.transferToFirstZoneKg === 0);
            assert.deepEqual(cycles[0].exchange.stockAfterKg, cycles[0].stockKg);
          }
        });
      }
      samePhysical(id + '-M1', id + '-M2');
    }
  }

  const gated = season('P2', { permitted: [false, false] });
  run('RED2', configure(gated), ['stay', 'A']);
  const afterBase = candidate('RED2', 'stay-A').cycles[0];
  assert.equal(afterBase.captureKg, 0);
  assert.equal(afterBase.fuel + afterBase.other + afterBase.revenue, 0);
  assert.deepEqual(afterBase.stockKg, [10, 30]);
  assert.deepEqual(afterBase.exchange, { transferToFirstZoneKg: 5, stockAfterKg: [15, 25] });
  run('RED3', configure(season('P2', { permitted: [true, false] })));
  const afterA = candidate('RED3', 'A-A').cycles[0];
  assert.equal(afterA.captureKg, 8);
  assert.deepEqual(afterA.stockKg, [2, 30]);
  assert.deepEqual(afterA.exchange, { transferToFirstZoneKg: 7, stockAfterKg: [9, 23] });

  run('RED4-mixed', configure(ant3), ['B', 'A']);
  run('RED4-repeated', configure(ant3, .25, 2, 'repeated'), ['A', 'A']);
  assert.equal(trace('RED4-mixed').selectedProgram, 'B-A');
  assert.equal(trace('RED4-repeated').selectedProgram, 'A');
  [15.2, 12.6, 8, 16.8, 10.1, 6, 12, 5, 0].forEach((kg, i) =>
    near(candidate('RED4-mixed', mixed[i]).captureKg, kg, mixed[i]));
  console.log('RED1 à RED4 qualifiés');

  run('RED5-demi', configure(ant3, .5));
  for (const c of trace('RED5-demi').candidates)
    near(c.cycles[0].exchange.stockAfterKg[0], c.cycles[0].exchange.stockAfterKg[1], 'Égalisation');
  run('RED5-egaux', configure(season('P2', { expected: [8, 2] })));
  assert.equal(candidate('RED5-egaux', 'stay-A').cycles[0].exchange.transferToFirstZoneKg, 0);
  run('RED5-vide', configure(season('P2', { expected: [0, 6] })));
  assert.deepEqual(candidate('RED5-vide', 'stay-A').cycles[0].exchange.stockAfterKg, [7.5, 22.5]);

  const permuted = configure(ant3);
  for (const op of permuted.spatialChoice.opportunities) op.alternatives.reverse();
  run('RED6-zones', permuted, ['A', 'B']);
  for (const c of trace('RED4-mixed').candidates) {
    const other = trace('RED6-zones').candidates.find(o => JSON.stringify(c.zoneSequence) === JSON.stringify(o.zoneSequence));
    near(c.captureKg, other.captureKg, 'Permutation des zones');
    const a = c.cycles[0].exchange, b = other.cycles[0].exchange;
    near(a.transferToFirstZoneKg, -b.transferToFirstZoneKg, 'Inversion du transfert');
    a.stockAfterKg.forEach((stock, i) => near(stock, b.stockAfterKg[1 - i], 'Identité du stock par zone'));
  }
  run('RED6-ordre', configure(ant3, .25, 2, 'mixed', { programOrder: [...mixed].reverse() }));
  for (const i of [0, 1]) {
    const byProgram = t => Object.fromEntries(t.candidates.map(({ scenario, ...c }) => [c.program, c]));
    assert.deepEqual(byProgram(trace('RED6-ordre', i)), byProgram(trace('RED4-mixed', i)));
    assert.equal(trace('RED6-ordre', i).selectedProgram, trace('RED4-mixed', i).selectedProgram);
  }
  samePhysical('RED6-ordre', 'RED4-mixed');

  for (const policy of ['P2', 'P3']) {
    const source = season(policy, { expected: [3.3, 3.3] }, { expected: [3.3, 3.3] });
    for (const model of ['M0', 'M1', 'M2']) {
      const id = 'RED7-' + policy + '-' + model;
      run(id, model === 'M2' ? configure(source, .25, 1) : prepare(source, model, 1, 'mixed'), ['A', 'A']);
      for (const i of [0, 1]) {
        const t = trace(id, i), m0 = trace('RED7-' + policy + '-M0', i);
        assert.equal(t.selectedProgram, m0.selectedProgram);
        t.candidates.forEach((c, index) => {
          near(c.captureKg, m0.candidates[index].captureKg, 'Identité à horizon 1');
          assert.equal(c.score, m0.candidates[index].score);
          assert.equal(c.cycles[0].exchange, undefined);
        });
      }
    }
  }
  assert.equal(trace('RED4-mixed', 1).horizon, 1);
  assert.equal(trace('RED4-mixed', 1).selectedProgram, 'A');

  run('RED8-ferme', configure(season('P2', { permitted: [false, true] }, { permitted: [false, true] })));
  assert.equal(candidate('RED8-ferme', 'A-B').cycles[0].permitted, false);
  assert.equal(candidate('RED8-ferme', 'B-A').cycles[1].permitted, false);
  assert.equal(candidate('RED8-ferme', 'B-A').admissible, false);
  run('RED8-insuffisant', configure(season('P2', {}, {}, { initial: 100 })), ['stay', 'stay']);
  assert.equal(candidate('RED8-insuffisant', 'B-A').cycles[0].affordable, false);
  for (const [name, tariff, affordable] of [
    ['sans-recette', { initial: 300, price: 0 }, false], ['avec-recette', { initial: 300 }, true],
  ]) {
    const id = 'RED8-' + name;
    run(id, configure(season('P2', {}, {}, tariff)));
    assert.deepEqual(candidate(id, 'B-A').cycles.map(c => c.affordable), [true, affordable]);
  }

  for (const [id, source] of [['RED9-apprentissage', ant3], ['RED9-base', gated]]) {
    const trial = configure(source);
    trial.spatialChoice.knowledge = { schemaVersion: 1, mode: 'adaptive', alpha: .5,
      initial: source.spatialChoice.opportunities[0].alternatives.map(a => ({
        zone: a.zone, accountId: 'P1', expectedKg: a.expectedKg, provenance: 'Mémoire synthétique initiale',
      })) };
    run(id, trial);
    const result = evidence(id), [first, next] = result.choices;
    const update = result.learning.updates.find(u => u.opportunityId === first.id);
    if (first.selected === 'stay') {
      assert.equal(update, undefined);
      assert.deepEqual(first.anticipation.initial, next.anticipation.initial);
    } else {
      near(update.observedKg, first.realized.recovered, 'Observation de A*c');
      assert.notEqual(update.observedKg, candidate(id, first.anticipation.selectedProgram).cycles[0].captureKg);
      assert.equal(next.anticipation.initial.find(a => a.zone === update.zone).expectedKg, update.updatedKg);
    }
  }

  for (const set of ['repeated', 'mixed']) {
    const id = 'RED10-' + set;
    run(id, configure(ant3, .25, 2, set, { maxChildRunCalls: 1 }), ['stay', 'stay']);
    for (const i of [0, 1]) {
      assert.equal(trace(id, i).fallback, 'candidate-failed');
      assert.ok(trace(id, i).candidates.every(c => c.status === 'budget-exceeded' && c.runCalls === 1));
    }
  }
  samePhysical('RED10-repeated', 'RED10-mixed');
  for (const [name, value] of [
    ['inferieur', { gamma: -.01 }], ['superieur', { gamma: .51 }], ['non-fini', { gamma: NaN }],
    ['provenance', { provenance: '' }], ['capacite', { capacityAssumption: 'physical-surface' }],
  ]) {
    const request = configure(ant3);
    Object.assign(request.spatialChoice.anticipation.redistribution, value);
    const trial = launch(request);
    assert.notEqual(trial.status, 0);
    assert.ok(trial.data.error);
    save(fixtures + 'RED10-rejet-' + name, { request, ...trial });
  }
  save(fixtures + 'qualification', { trials });
}

function rank(rows, measure) {
  const groups = [];
  for (const row of [...rows].sort((a, b) => b[measure] - a[measure])) {
    const group = groups.at(-1);
    if (group && group[0][measure] - row[measure] <= epsilon) group.push(row);
    else groups.push([row]);
  }
  return groups.map(group => group.map(row => row.program));
}

function changes(first, second) {
  const direction = (rows, left, right) => {
    const delta = rows.find(r => r.program === left).predictedKg - rows.find(r => r.program === right).predictedKg;
    return Math.abs(delta) <= epsilon ? 0 : Math.sign(delta);
  };
  return mixed.flatMap((left, i) => mixed.slice(i + 1).flatMap(right => {
    const before = direction(first.rows, left, right), after = direction(second.rows, left, right);
    return before === after ? [] : [{ programs: [left, right], before, after,
      kind: before === 0 ? 'égalité rompue' : after === 0 ? 'nouvelle égalité' : 'inversion' }];
  }));
}

function qualifyCounterfactuals() {
  read(resolve(out, fixtures, 'qualification.json'));
  mkdirSync(resolve(out, counterfactuals), { recursive: true });
  const ant3 = season(), archive = resolve('build-graphe-10a/contrefactuels');
  const historical = read(resolve(archive, 'qualification.json'));
  assert.equal(historical.objective, 'captureKg');
  assert.equal(historical.horizon, 2);
  const baseline = read(resolve('build-graphe-10a/fixtures-10a/T3-M1-requete.json'));
  assert.deepEqual(prepare(ant3, 'M1', 2, 'mixed'), baseline);

  const reference = Object.fromEntries(mixed.map(program => {
    const zones = program.split('-').map(a => a === 'stay' ? null : a);
    const legs = zones.map((z, i) => ant3.spatialChoice.opportunities[i].alternatives.find(a => a.zone === z));
    const request = staticProgram(ant3, legs.flatMap(a => a?.trips ?? []));
    const archivedFile = resolve(archive, program + '-natif.json');
    const bytes = readFileSync(archivedFile);
    const archived = JSON.parse(bytes);
    assert.equal(archived.status, 0);
    assert.deepEqual(archived.request, request);
    assert.deepEqual(historical.reference[program].zoneSequence, zones);
    const trial = launch(request);
    save(counterfactuals + program + '-natif', { request, ...trial });
    assert.equal(trial.status, 0, JSON.stringify(trial.data.error));
    assert.deepEqual(physical(trial.data), physical(archived.data), program);
    const { transfers } = trial.data.coupled.recovery;
    const capturePerCycle = legs.map(a => a ? sum(a.trips.map(j => ant3.trips[j]).filter(t => t.operation !== 0)
      .map(t => transfers.find(([day, net]) => day === route(t).arrival && net === t.net)[2])) : 0);
    const [account] = trial.data.nativeEconomy.accounts;
    near(sum(capturePerCycle), account[0], 'Compte physique du programme');
    capturePerCycle.forEach((kg, i) => near(kg, historical.reference[program].capturePerCycle[i], 'Capture archivée'));
    return [program, { ...historical.reference[program], capturePerCycle,
      archivedSha256: createHash('sha256').update(bytes).digest('hex') }];
  }));

  const compare = (id, request, directory = counterfactuals) => {
    const m = qualify(id, request, undefined, directory);
    const { initial, candidates, selectedProgram } = evidence(id, 'bilan', directory).choices[0].anticipation;
    assert.deepEqual(initial.map(i => i.expectedKg), [8, 6]);
    const label = program => program.includes('-') ? program : program + '-' + program;
    const selected = label(selectedProgram);
    const expectedSet = request.spatialChoice.anticipation.programSet === 'mixed' ? mixed : ['A-A', 'B-B', 'stay-stay'];
    const rows = candidates.filter(c => c.admissible).map(c => {
      const program = label(c.program);
      const { captureKg: actualKg, capturePerCycle, zoneSequence } = reference[program];
      assert.deepEqual(c.zoneSequence, zoneSequence);
      const secondZone = zoneSequence[1];
      const predictedByCycle = c.cycles.map(row => row.captureKg);
      const secondWithoutFirst = secondZone === null ? 'stay-stay' : 'stay-' + secondZone;
      const estimate = initial.find(i => i.zone === secondZone)?.expectedKg ?? 0;
      const cycle2BaselineErrorKg = reference[secondWithoutFirst].capturePerCycle[1] - estimate;
      return { program, predictedKg: c.captureKg, actualKg, errorKg: actualKg - c.captureKg,
        capturePerCycle, predictedByCycle, errorsByCycle: capturePerCycle.map((kg, i) => kg - predictedByCycle[i]),
        cycle2BaselineErrorKg, cycle2DynamicsErrorKg:
          (capturePerCycle[1] - reference[secondWithoutFirst].capturePerCycle[1]) - (predictedByCycle[1] - estimate) };
    });
    assert.deepEqual(rows.map(r => r.program), expectedSet);
    const referenceRanking = rank(rows, 'actualKg'), best = Math.max(...rows.map(r => r.actualKg));
    const regretKg = best - reference[selected].captureKg;
    return { id, model: m.model, gamma: m.gamma, selected, rows, referenceRanking,
      predictedRanking: rank(rows, 'predictedKg'), bestReferencePrograms: referenceRanking[0],
      regretKg, relativeRegret: best > 0 ? regretKg / best : null,
      rollingHorizon: { executedZones: m.observations.map(o => o.zone), captureKg: m.balances[0].recovered } };
  };

  const comparisons = ['repeated', 'mixed'].flatMap(set => ['M0', 'M1', 'M2'].map(model =>
    compare(model + '-' + set, model === 'M2' ? configure(ant3, .25, 2, set) : prepare(ant3, model, 2, set))));
  save(counterfactuals + 'qualification', { source: 'ANT3 / 10A / 4abfc35c44e8144182e2c33eab4d793d7e38daba',
    objective: 'captureKg', horizon: 2, reference, comparisons });

  const trials = sensitivity.map(gamma => gamma === .25 ? comparisons.find(row => row.id === 'M2-mixed') :
    compare('gamma-' + gamma, configure(ant3, gamma)));
  const transitions = trials.slice(1).map((trial, i) => ({
    from: trials[i].gamma, to: trial.gamma, programs: [trials[i].selected, trial.selected],
    pairs: changes(trials[i], trial),
  }));
  save(counterfactuals + 'sensibilite', { gamma: sensitivity, trials, transitions });
}

function qualifyLake(policy) {
  read(resolve(out, counterfactuals, 'qualification.json'));
  if (policy === 'P3') read(resolve(out, lake, 'qualification-P2.json'));
  mkdirSync(resolve(out, lake), { recursive: true });
  const pairs = [], trials = {};
  for (const [mode, source] of [['fixe', 'fixe'], ['adaptatif', 'alpha-0,5']]) {
    const request = read(resolve('build-graphe-9b-3/lac-9b-3', '1-suffisant-' + policy + '-' + source + '-requete.json'));
    const prefix = policy + '-' + mode;
    const ids = ['M1', 'M2'].map(model => prefix + '-' + model + '-h2-mixed');
    const baseline = read(resolve('build-graphe-10a/lac-10a', ids[0] + '-requete.json'));
    const m1 = prepare(request, 'M1', 2, 'mixed');
    assert.deepEqual(m1, baseline);
    const a = trials[ids[0]] = qualify(ids[0], m1, undefined, lake);
    const b = trials[ids[1]] = qualify(ids[1], configure(request), undefined, lake);
    const raw = evidence(ids[0], 'natif', lake);
    const historic = read(resolve('build-graphe-10a/lac-10a', ids[0] + '-natif.json'));
    assert.deepEqual(physical(raw.data), physical(historic.data));
    let sameHistory = true;
    const observations = a.observations.map((left, i) => {
      const right = b.observations[i];
      assert.equal(left.id, right.id);
      const changed = left.zone !== right.zone;
      sameHistory &&= !changed;
      const comparableErrors = sameHistory && left.zone !== null;
      if (comparableErrors) near(left.observedKg, right.observedKg, 'Même trajectoire physique');
      return { id: left.id, changed, samePhysicalHistory: sameHistory,
        zones: [left.zone, right.zone], programs: [left.program, right.program], comparableErrors,
        errorsKg: [left.errorKg, right.errorKg] };
    });
    const revisions = ids.map(id => {
      const { choices } = evidence(id, 'bilan', lake);
      return choices.slice(1).map((row, i) => {
        const prior = choices[i].anticipation, next = row.anticipation;
        const selected = prior.candidates.find(c => c.program === prior.selectedProgram);
        const plannedZone = selected?.zoneSequence[1] ?? null;
        const resetZone = next.initial.find(z => z.zone === plannedZone);
        const previousZone = prior.initial.find(z => z.zone === plannedZone);
        return { opportunity: row.id, plannedZone, chosenZone: row.alternatives.find(a => a.label === row.selected)?.zone ?? null,
          horizons: [prior.horizon, next.horizon], plannedSecondKg: selected?.cycles[1]?.captureKg ?? null,
          resetEstimateKg: resetZone?.expectedKg ?? null, previousEstimateKg: previousZone?.expectedKg ?? null,
          estimateChanged: resetZone?.expectedKg !== previousZone?.expectedKg };
      });
    });
    if (observations.every(o => !o.changed)) samePhysical(ids[0], ids[1], lake);
    pairs.push({ mode, ids, changedChoices: observations.filter(o => o.changed).length, observations, revisions });
  }
  save(lake + 'qualification-' + policy, { trials, pairs });
}

if (args.includes('--counterfactuals')) qualifyCounterfactuals();
else if (args.includes('--lake=P2')) qualifyLake('P2');
else if (args.includes('--lake=P3')) qualifyLake('P3');
else qualifyFixtures();
