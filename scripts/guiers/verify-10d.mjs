import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { oracle, prepare } from './verify-10a.mjs';
import { stateOracle } from './verify-10b-p.mjs';
import { fixture, near, route, sites, spatialBench, staticProgram, sum, terms } from './verify-9b-2.mjs';

const out = resolve(process.argv[2] ?? 'build-graphe-10d');
const phase = process.argv[3] ?? 'fixtures';
const bench = spatialBench(out, { reuseWitnesses: true, timeout: 30_000 });
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const models = ['M0', 'M1', 'M2'];
const historical = 'build-graphe-10b-p';
const persistence = { schemaVersion: 1, mode: 'persistent' };
const fixturePath = 'fixtures/', lake = 'lac/';
const exchange = { gamma: .25, capacityAssumption: 'comparable-effective-capacity',
  provenance: 'Hypothèse synthétique préétablie pour 10B' };
for (const folder of [fixturePath, lake, 'temoins']) mkdirSync(resolve(out, folder), { recursive: true });
const saved = (folder, id, kind = 'natif') => read(resolve(out, `${folder}${id}-${kind}.json`));

function adaptive(source, { initial = 'M0', budget, gamma = exchange.gamma } = {}) {
  const request = prepare(source, 'M1', 2, 'mixed');
  const { model: _model, prospectiveState: _state, redistribution: _exchange,
    ...plan } = request.spatialChoice.anticipation;
  request.spatialChoice.anticipation = { ...plan, ...(budget ? { maxChildRunCalls: budget } : {}),
    modelSelection: { schemaVersion: 1, mode: 'adaptive', initialModel: initial,
      redistribution: { ...exchange, gamma } } };
  return request;
}

function fixed(source, model) {
  return prepare(source, model, 2, 'mixed', {
    ...(model !== 'M0' ? { prospectiveState: persistence } : {}),
    ...(model === 'M2' ? { redistribution: exchange } : {}),
  });
}

// Independent library. Propagate via vector multiplication and a symmetric
// matrix. Recompute means from immutable observation lines at every reading.
function adaptiveOracle(request) {
  const plan = request.spatialChoice.anticipation;
  const { initialModel, redistribution } = plan.modelSelection;
  const eta = new Map(plan.fractions.map(f => [f.zone, f.eta]));
  const observations = [];
  const mae = () => models.map((_, i) => observations.length === 0 ? null :
    sum(observations.map(({ predicted, observed }) => Math.abs(predicted[i] - observed))) / observations.length);
  const compare = (actual, expected, name) => expected === null ? assert.equal(actual, null, name) : near(actual, expected, name);
  let current = models.indexOf(initialModel), previous, belief, decision, selected, score, changed = 0;
  return {
    read(op, alt, row, i) {
      if (i === 0) {
        decision = row;
        const s = row.modelSelection;
        const incumbent = current;
        score = mae();
        if (observations.length >= 2) {
          const best = Math.min(...score);
          if (score[current] > best + 1e-7) current = score.findIndex(m => m <= best + 1e-7);
        }
        changed += Number(incumbent !== current);
        assert.equal(s.previousModel, models[incumbent]);
        assert.equal(s.activeModel, models[current]);
        assert.equal(s.reason, !previous ? 'initial' : current !== incumbent ? 'lower-mae' :
          observations.length < 2 ? 'insufficient-observations' : 'current-within-tolerance');
        assert.equal(s.observationCountBefore, observations.length);
        assert.ok(row.readMicrostep < s.scoresReadMicrostep);
        assert.ok(s.scoresReadMicrostep <= s.modelSelectedMicrostep);
        assert.ok(s.modelSelectedMicrostep <= row.anticipation.requestMicrostep);
        if (!belief) belief = new Map(op.alternatives.map(a => [a.zone,
          [a.expectedKg, a.expectedKg / eta.get(a.zone), a.expectedKg / eta.get(a.zone)]]));
        if (previous?.settled) {
          const [a, b] = op.alternatives.map(a => belief.get(a.zone));
          const [x, y] = [a[2], b[2]];
          const gamma = redistribution.gamma;
          a[2] = (1 - gamma) * x + gamma * y;
          b[2] = gamma * x + (1 - gamma) * y;
          near(s.exchangeToFirstZoneKg, a[2] - x, 'Échange M2');
        } else assert.equal(s.exchangeToFirstZoneKg, null);
        s.representations.forEach((m, j) => {
          assert.equal(m.model, models[j]);
          compare(m.maeBeforeKg, score[j], 'Score antérieur');
          m.zones.forEach(z => {
            near(z.quantityAtReadKg, belief.get(z.zone)[j], 'Lecture bibliothèque');
            assert.equal(z.quantityAfterCandidatesKg, z.quantityAtReadKg);
          });
        });
        previous = { settled: false };
      }
      const n = belief.get(alt.zone)[current];
      return current === 0 ? n : eta.get(alt.zone) * n;
    },
    select(op, predictions, row) {
      const { modelSelection: _selection, fractions, ...rest } = plan;
      const model = models[current];
      const anticipation = { ...rest, model, ...(current ? { fractions } : {}),
        ...(model === 'M2' ? { redistribution } : {}) };
      selected = oracle(op, predictions, { ...row, persistentState: true },
        { ...request, spatialChoice: { ...request.spatialChoice, anticipation } });
      if (selected === 'stay') {
        const s = row.modelSelection;
        const fallback = row.anticipation.fallback;
        assert.equal(s.status, fallback ? 'technical-fallback' : 'base');
        assert.equal(s.cycle, null);
        assert.equal(s.observationCountAfter, observations.length);
        s.representations.forEach((m, i) => {
          compare(m.maeAfterKg, score[i], 'Score inchangé à Base');
          assert.equal(m.predictionKg, null);
          assert.equal(m.absoluteErrorKg, null);
          m.zones.forEach(z => compare(z.quantityAfterActionKg, fallback ? null : belief.get(z.zone)[i], 'Stock à Base'));
        });
        previous.settled = !fallback;
      }
      return selected;
    },
    complete(op, alt, realized) {
      const trace = decision.modelSelection;
      const c = trace.cycle;
      assert.equal(trace.status, 'scored');
      assert.equal(c.predictionDay, op.day);
      assert.equal(c.zone, alt.zone);
      assert.deepEqual(c.trips, alt.trips);
      assert.equal(c.plannedReturnDay, route(request.trips[alt.trips.at(-1)]).finish);
      assert.ok(c.plannedReturnDay > c.predictionDay && c.observationMicrostep > 0);
      assert.equal(c.predictionMicrostep, decision.anticipation.responseMicrostep);
      assert.ok(c.predictionMicrostep < decision.decisionMicrostep && decision.decisionMicrostep < c.departureMicrostep);
      near(c.observedKg, realized.recovered, 'Capture reprise du transfert réel');
      const stock = belief.get(alt.zone);
      const fraction = eta.get(alt.zone);
      const predicted = [stock[0], stock[1] * fraction, stock[2] * fraction];
      observations.push({ predicted, observed: realized.recovered });
      assert.equal(trace.observationCountAfter, observations.length);
      stock[1] *= 1 - fraction;
      stock[2] *= 1 - fraction;
      const after = mae();
      trace.representations.forEach((m, i) => {
        near(m.predictionKg, predicted[i], 'Prévision du même cycle');
        near(m.absoluteErrorKg, Math.abs(predicted[i] - realized.recovered), 'Erreur absolue');
        near(m.maeAfterKg, after[i], 'Score mis à jour');
        m.zones.forEach(z => near(z.quantityAfterActionKg, belief.get(z.zone)[i], 'État après retour'));
      });
      previous.settled = true;
    },
    result: () => ({ mae: mae(), changes: changed, observations }),
  };
}

function verify(id, request, expected, dir = fixturePath) {
  const plan = request.spatialChoice.anticipation;
  const memory = plan.modelSelection ? adaptiveOracle(request) : plan.prospectiveState ? stateOracle(request) : null;
  const run = bench.verify(id, request, expected, dir, memory, memory?.select ?? ((op, p, row) => oracle(op, p, row, request)));
  const data = saved(dir, id).data;
  const space = data.nativeSpatialChoice;
  const campaign = space.anticipation;
  const oracleResult = plan.modelSelection ? memory.result() : undefined;
  if (oracleResult) assert.equal(oracleResult.changes, space.modelSelection.modelChanges);
  const { recovered, expenses, cash, received } = run.balances[0];
  const result = { decisions: run.decisions, recovered, expenses, received, cash, gain: received - expenses,
    modelChanges: space.modelSelection?.modelChanges ?? 0, modelSelection: space.modelSelection,
    activeModels: space.decisions.map(row => row.anticipation.model), oracle: oracleResult,
    globalInitializationMs: data.globalInitializationMs, anticipation: campaign, performance: run.performance };
  bench.save(dir + id + '-indicateurs', result);
  return result;
}

const hours = [.25, 2.0, 3.75, 5.5];
const outing = (day, permitted = [true, true], expected = [8, 6]) => terms(day, 'P2', { permitted, expected });
const one = (opportunities, options) => fixture([{ opportunities }], options);

function stable(data) {
  return JSON.parse(JSON.stringify(data, (key, value) => key.endsWith('Ms') ? undefined : value));
}

function fixtures() {
  const two = one(hours.slice(0, 2).map(day => outing(day, [true, false])));
  const initial = verify('SEL1-SEL2', adaptive(two), ['A', 'A']);
  initial.oracle.observations.forEach(({ predicted }, i) => predicted.forEach((p, j) =>
    near(p, (i ? [8, 1.6, 7.2] : [8, 8, 8])[j], 'Prévision fixture')));

  const four = one(hours.map((day, i) => outing(day, i < 2 ? [true, false] : [true, true])));
  const request = adaptive(four);
  const changed = verify('SEL5-SEL7-SEL9-SEL10', request, ['A', 'A', 'B', 'B']);
  const reference = verify('SEL5-M0-fixe', fixed(four, 'M0'), ['A', 'A', 'A', 'A']);
  assert.equal(changed.activeModels[2], 'M1');
  assert.notEqual(changed.decisions[2], reference.decisions[2]);
  assert.equal(changed.anticipation.experiments, 30);
  assert.ok(changed.anticipation.childRunCalls <= 1920);
  const native = bench.launch(request);
  assert.deepEqual(stable(native.data), stable(saved(fixturePath, 'SEL5-SEL7-SEL9-SEL10').data));
  bench.save(fixturePath + 'SEL13-rejeu', { request, ...native });

  const permuted = adaptive(four);
  for (const op of permuted.spatialChoice.opportunities.slice(2)) {
    op.alternatives.reverse();
    for (const alternative of op.alternatives) alternative.expectedKg += 100;
  }
  const reordered = verify('SEL9-zones-permutees', permuted, ['A', 'A', 'A', 'A']);
  assert.deepEqual(reordered.activeModels, changed.activeModels);
  near(reordered.recovered, changed.recovered, 'Même capture après permutation des zones');

  verify('SEL6-base', adaptive(one([outing(.25, [false, false]), outing(2)])), ['stay', 'A']);
  const canonical = verify('SEL8-departage', adaptive(four, { gamma: 0 }));
  assert.equal(canonical.activeModels[2], 'M1');
  const tie = verify('SEL8-courant', adaptive(one(hours.slice(0, 3).map(day => outing(day, [true, false], [0, 0])),
    { captureRate: 0 }), { initial: 'M2' }), ['A', 'A', 'A']);
  assert.deepEqual(tie.activeModels, ['M2', 'M2', 'M2']);
  assert.deepEqual(tie.oracle.mae, [0, 0, 0]);

  const zero = verify('SEL11-zero', adaptive(one([outing(.25)], { captureRate: 0 })), ['A']);
  assert.equal(zero.oracle.observations[0].observed, 0);
  const failure = verify('SEL11-repli', adaptive(two, { budget: 1 }), ['stay', 'stay']);
  assert.equal(failure.oracle.observations.length, 0);
  const open = adaptive(one([outing(.25, [true, false])]));
  const haul = open.trips[open.spatialChoice.opportunities[0].alternatives[0].trips.at(-1)];
  open.endDay = (route(haul).arrival + route(haul).finish) / 2;
  const incomplete = bench.launch(open);
  bench.save(fixturePath + 'SEL11-ouvert-natif', { request: open, ...incomplete });
  assert.equal(incomplete.status, 0, JSON.stringify(incomplete.data.error));
  assert.ok(incomplete.data.coupled.recovery.transfers[0][2] > 0);
  const trace = incomplete.data.nativeSpatialChoice.decisions[0].modelSelection;
  assert.equal(trace.status, 'in-progress');
  assert.equal(trace.observationCountAfter, 0);
  assert.equal(trace.cycle.observedKg, null);
  assert.ok(trace.representations.every(m => m.predictionKg === 8 && m.maeAfterKg === null &&
    m.zones.every(z => z.quantityAfterActionKg === null)));

  for (const [id, mutate] of Object.entries({
    assimilation: r => { r.spatialChoice.anticipation.modelSelection.alpha = .5; },
    modele: r => { r.spatialChoice.anticipation.modelSelection.initialModel = 'M3'; },
    interactions: r => { r.spatialChoice.interactions = { schemaVersion: 1 }; },
  })) {
    const rejected = adaptive(two);
    mutate(rejected);
    const run = bench.launch(rejected);
    assert.notEqual(run.status, 0);
    bench.save(fixturePath + 'SEL0-rejet-' + id, { request: rejected, ...run });
  }
  bench.save(fixturePath + 'qualification', { fixture: 'SEL1–SEL11, SEL13', influence: { changed, reference } });
  console.log('Fixtures 10D qualifiées (SEL12 conditionnelle).');
}

function runLake() {
  read(resolve(out, fixturePath, 'qualification.json'));
  const source = read(`${historical}/lac-10b-p/P2-M1-persistance-requete.json`);
  const trials = {};
  for (const [id, request] of [['adaptatif', adaptive(source)], ...models.map(m => [m + '-fixe', fixed(source, m)])]) {
    const result = trials[id] = verify(id, request, undefined, lake);
    assert.equal(result.anticipation.experiments, 21);
    assert.ok(result.anticipation.childRunCalls <= 1344);
    assert.ok(result.performance.totalMs < 30_000 && result.performance.witnessMs < 30_000);
    const { witnessRequest } = saved(lake, id, 'bilan');
    bench.save('temoins/H-' + id + '-natif', { request: witnessRequest, ...bench.witness(witnessRequest) });
  }
  bench.save(lake + 'qualification-P2', { trials });
}

function runAnt3() {
  const directory = `${historical}/contrefactuels-10b-p/`;
  const source = read(directory + 'M1-mixed-persistance-requete.json');
  const witnesses = new Map();
  const actions = [...sites, 'stay'];
  for (const a of actions) for (const b of actions) {
    const id = `${a}-${b}`;
    const expected = read(directory + id + '-natif.json');
    const trips = [a, b].flatMap((action, i) =>
      source.spatialChoice.opportunities[i].alternatives[sites.indexOf(action)]?.trips ?? []);
    assert.deepEqual(staticProgram(source, trips), expected.request);
    assert.equal(expected.status, 0);
    witnesses.set(id, expected.data.nativeEconomy.accounts[0][0]);
  }
  const results = {};
  for (const [id, request] of [['adaptatif', adaptive(source)], ...models.map(m => [m + '-fixe', fixed(source, m)])]) {
    const result = verify('ANT3-' + id, request);
    const { decisions } = saved(fixturePath, 'ANT3-' + id).data.nativeSpatialChoice;
    const first = decisions[0].anticipation;
    const admissible = first.candidates.filter(c => c.admissible).map(c => witnesses.get(c.program));
    const realized = witnesses.get(result.decisions.join('-'));
    near(result.recovered, realized, 'Témoin ANT3 de la suite réalisée');
    results[id] = { expectedProgram: first.selectedProgram, regretKg: Math.max(...admissible) - witnesses.get(first.selectedProgram),
      executed: result.decisions, capturedKg: result.recovered, staticCapturedKg: realized, gain: result.gain };
  }
  bench.save('temoins/ANT3', { reference: directory, witnesses: Object.fromEntries(witnesses), results });
}

if (phase === 'fixtures') fixtures();
else if (phase === 'H') runLake();
else if (phase === 'ANT3') runAnt3();
else throw new Error('Phase inconnue : ' + phase);
