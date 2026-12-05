import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'build-graphe-10e');
const phase = process.argv[3] ?? 'fixtures';
assert.ok(['fixtures', 'H'].includes(phase));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const models = ['M0', 'M1', 'M2'];
const actions = ['stay', 'A', 'B'];
const sel5 = 'fixtures/SEL5-SEL7-SEL9-SEL10-natif.json';
const close = (actual, expected) => {
  if (expected === null) assert.equal(actual, null);
  else assert.ok(Math.abs(actual - expected) <= 1e-7, `${actual} != ${expected}`);
};

// Independent reference: new arrays for propagation and a batch average of
// immutable per-cycle errors. These equations never feed the native decisions.
function qualify(reference, id, { fixed = false, returns, stopAfter, expectedModels, expectedActions } = {}) {
  const source = read(resolve(out, reference));
  const plan = source.request.spatialChoice.anticipation;
  const gamma = (plan.modelSelection?.redistribution ?? plan.redistribution)?.gamma ?? .25;
  const [initial] = source.request.spatialChoice.opportunities;
  const q = initial.alternatives.map(a => a.expectedKg);
  // M0 does not consume eta. Use the appariement SEL5 to track the
  // inactive representations in the fixed witness as well.
  const fractions = plan.fractions ?? read(resolve(out, sel5)).request.spatialChoice.anticipation.fractions;
  const eta = initial.alternatives.map(a => fractions.find(e => e.zone === a.zone).eta);
  const original = source.data.nativeSpatialChoice.decisions.slice(0, stopAfter);
  const failure = original.every(row => row.anticipation.fallback === 'candidate-failed');
  const budget = original[0].anticipation.maxChildRunCalls;
  const errors = [];
  const means = () => models.map((_, m) => errors.length
    ? errors.reduce((total, row) => total + row[m], 0) / errors.length : null);
  const initialModel = models.indexOf(plan.modelSelection?.initialModel ?? plan.model);
  assert.ok(initialModel >= 0, 'Known initial representation');
  let active = initialModel;
  let exchange = false;
  let library = q.map((kg, i) => [kg, kg / eta[i], kg / eta[i]]);
  const opportunities = original.map((row, i) => {
    const before = means();
    if (!fixed && errors.length >= 2) {
      const minimum = Math.min(...before);
      if (before[active] - minimum > 1e-7) active = before.findIndex(value => value - minimum <= 1e-7);
    }
    const model = expectedModels ? expectedModels[i] : models.indexOf(row.anticipation.model);
    assert.equal(active, model);
    const action = actions.indexOf(expectedActions?.[i] ?? row.selected);
    assert.ok(action >= 0);
    if (exchange) {
      const [a, b] = library.map(zone => zone[2]);
      library = library.map((zone, z) => [...zone.slice(0, 2),
        z === 0 ? (1 - gamma) * a + gamma * b : gamma * a + (1 - gamma) * b]);
    }
    const state = library.map(zone => [...zone]);
    const date = row.day;
    // All candidates sharing an action and an occasion must supply the same terms.
    const steps = Array.from({ length: row.anticipation.horizon }, (_, step) => actions.map(label => {
      const zone = row.alternatives[actions.indexOf(label) - 1]?.zone ?? null;
      const schedules = row.anticipation.candidates.filter(c => c.zoneSequence[step] === zone);
      const terms = c => {
        const t = c.cycles[step];
        return [t.departureDay, t.returnDay, t.minimumCash, t.fuel, t.other, t.fishPrice,
          t.soldFraction, t.permitted, t.available];
      };
      const value = terms(schedules[0]);
      for (const c of schedules) assert.deepEqual(terms(c), value);
      return value;
    }));
    const observed = returns ? returns[i] : row.modelSelection?.cycle?.observedKg ?? row.anticipation.realizedKg ?? null;
    const confirmed = action !== 0 && (returns ? observed !== null : row.alternatives[action - 1].activity === 'activated');
    const prediction = action ? library[action - 1].map((value, m) => m ? eta[action - 1] * value : value) : undefined;
    if (!returns && row.modelSelection) {
      const historical = row.modelSelection.representations;
      for (let m = 0; m < models.length; ++m) {
        close(before[m], historical[m].maeBeforeKg);
        for (const [z, zone] of historical[m].zones.entries()) {
          close(state[z][m], zone.quantityAtReadKg);
          close(state[z][m], zone.quantityAfterCandidatesKg);
        }
        if (observed !== null) close(prediction[m], historical[m].predictionKg);
      }
      if (observed !== null) {
        const cycle = row.modelSelection.cycle;
        assert.equal(cycle.zone, row.alternatives[action - 1].zone);
        assert.equal(cycle.predictionDay, date);
        assert.ok(cycle.predictionMicrostep < cycle.departureMicrostep);
        assert.equal(cycle.plannedReturnDay, steps[0][action][1]);
      }
    }
    exchange = !action && !failure;
    if (observed !== null) {
      assert.ok(action && observed >= 0);
      errors.push(prediction.map(p => Math.abs(observed - p)));
      library = library.map((zone, z) => z === action - 1
        ? [zone[0], zone[1] * (1 - eta[z]), zone[2] * (1 - eta[z])] : zone);
      exchange = true;
    }
    const after = means();
    if (!returns && row.modelSelection) {
      for (const [m, representation] of row.modelSelection.representations.entries()) {
        close(after[m], representation.maeAfterKg);
        if (observed !== null)
          for (const [z, zone] of representation.zones.entries()) close(library[z][m], zone.quantityAfterActionKg);
      }
    }
    const shareCandidates = !returns || model === models.indexOf(row.anticipation.model);
    return { date, model, action, cash: row.cashBefore, steps, before, state, prediction, confirmed, observed, after,
      ...(shareCandidates ? { candidates: row.anticipation.candidates,
        program: row.anticipation.selectedProgram ?? undefined } : {}) };
  });
  const [maxChildren, maxChildCalls] = phase === 'H' ? [21, 1344] : [30, 1920];
  return { id, reference, q, eta, gamma, fixed, initialModel, budget, maxChildren, maxChildCalls,
    failure, opportunities };
}

const cases = phase === 'fixtures' ? [
  qualify(sel5, 'ARC1-ARC4-ARC5-adaptatif'),
  qualify('fixtures/SEL5-M0-fixe-natif.json', 'ARC5-M0-fixe', { fixed: true }),
  qualify(sel5, 'ARC3-SEL3-synthetique', { returns: [8, 1.6, null], stopAfter: 3,
    expectedModels: [0, 0, 1], expectedActions: ['A', 'A', 'B'] }),
  qualify(sel5, 'ARC3-SEL4-synthetique', { returns: [8, 7.2, null], stopAfter: 3,
    expectedModels: [0, 0, 2], expectedActions: ['A', 'A', 'B'] }),
  qualify('fixtures/SEL6-base-natif.json', 'ARC6-base'),
  qualify('fixtures/SEL11-repli-natif.json', 'ARC7-repli'),
  qualify('fixtures/SEL8-departage-natif.json', 'ARC3-departage'),
  qualify('fixtures/SEL8-courant-natif.json', 'ARC3-courant'),
  qualify('fixtures/SEL11-ouvert-natif.json', 'ARC2-cycle-ouvert'),
] : [qualify('lac/adaptatif-natif.json', 'ARC10-H-rejeu-interface')];

if (phase === 'fixtures') {
  for (const [candidate, expected] of [[cases[2], [3.2, 0, 2.8]], [cases[3], [.4, 2.8, 0]]])
    candidate.opportunities[2].before.forEach((mae, m) => close(mae, expected[m]));
}
const directory = resolve(out, 'arc');
mkdirSync(directory, { recursive: true });
const file = resolve(directory, `${phase}-entrees.json`);
save(file, cases);
if (phase === 'H') {
  const stable = data => JSON.parse(JSON.stringify(data, (key, value) => key.endsWith('Ms') ? undefined : value));
  const policies = ['adaptatif', 'M0-fixe', 'M1-fixe', 'M2-fixe'];
  const checks = {};
  for (const id of policies) {
    const current = read(resolve(out, 'lac', id + '-natif.json'));
    const baseline = read(resolve('build-graphe-10d', 'lac', id + '-natif.json'));
    assert.deepEqual(current.request, baseline.request);
    for (const key of ['nativeSpatialChoice', 'nativeEconomy', 'coupled'])
      assert.deepEqual(stable(current.data[key]), stable(baseline.data[key]), `H ${id} ${key}`);
    const metrics = read(resolve(out, 'lac', id + '-indicateurs.json'));
    assert.equal(metrics.anticipation.experiments, 21);
    assert.ok(metrics.anticipation.childRunCalls <= 1344);
    assert.ok(metrics.performance.totalMs < 30_000 && metrics.performance.witnessMs < 30_000);
    checks[id] = { decisions: metrics.decisions, models: metrics.activeModels, recoveredKg: metrics.recovered,
      expenses: metrics.expenses, received: metrics.received, cash: metrics.cash, gain: metrics.gain,
      elapsedMs: metrics.performance.totalMs, childRunCalls: metrics.anticipation.childRunCalls };
  }
  save(resolve(directory, 'H-concordance-10d.json'), checks);
}
const binary = resolve(out, 'runner', process.platform === 'win32' ? 'guiers-bstar-fixtures.exe' : 'guiers-bstar-fixtures');
const launch = () => spawnSync(binary, [file, resolve(directory, 'projet-natif')], { encoding: 'utf8', timeout: 30_000 });
const first = launch();
writeFileSync(resolve(directory, `${phase}-natif.log`), (first.stdout ?? '') + (first.stderr ?? ''));
assert.equal(first.status, 0, first.stderr || first.error?.message);
const second = launch();
assert.equal(second.status, 0, second.stderr || second.error?.message);
const scientific = output => output.split(/\r?\n/).filter(line => !line.includes(' measure_ms ')).join('\n');
assert.equal(scientific(second.stdout), scientific(first.stdout), 'Scientific trace must reproduce exactly');
writeFileSync(resolve(directory, `${phase}-rejeu.log`), second.stdout);
const component = read(resolve(directory, 'projet-natif', 'GuiersEvidence.irt'));
for (const [side, length] of [['x', 10], ['y', 16]]) {
  const names = component[side].map(port => port.name);
  assert.equal(names.length, length);
  assert.equal(new Set(names).size, length, 'Loss of distinct native port names after saving');
}
save(resolve(directory, `${phase}-qualification.json`), {
  reproducible: true,
  cases: cases.map(c => ({ id: c.id, reference: c.reference,
    models: c.opportunities.map(op => models[op.model]), actions: c.opportunities.map(op => actions[op.action]) })),
  nativeComponent: { atoms: component.children.length, ports: { inputs: 10, outputs: 16 },
    internalCouplings: component.connections.filter(connection => connection.type === 'internal').length },
});
console.log(first.stdout.trim());
