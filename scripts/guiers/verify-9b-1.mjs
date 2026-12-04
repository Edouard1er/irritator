import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve(process.argv[2] ?? 'build-graphe-9b-1');
const executable = name => resolve(out, 'runner', process.platform === 'win32' ? name + '.exe' : name);
const write = (name, data) => writeFileSync(resolve(out, name + '.json'), JSON.stringify(data) + '\n');
const read = name => JSON.parse(readFileSync(name, 'utf8'));
const sum = values => values.reduce((a, b) => a + b, 0);
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function near(actual, expected, tolerance = 1e-7) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= Math.max(tolerance, Math.abs(expected) * 1e-12),
    `${actual} vs ${expected}`);
}
function execute(name, args, request) {
  const run = spawnSync(executable(name), args, { input: request && JSON.stringify(request), encoding: 'utf8',
    maxBuffer: 32 * 1024 ** 2, timeout: 90_000 });
  if (run.error) throw run.error;
  return { status: run.status, stderr: run.stderr, bytes: Buffer.byteLength(run.stdout),
    data: run.stdout ? JSON.parse(run.stdout) : undefined };
}

// This oracle receives only a balance and anticipated or admissibility inputs.
// It is also used with running balances from the separate 9A.1 ledger on H.
function verdict(cash, anticipated, reserve, policy, { institutionalAllowed, boatAvailable, netAvailable }) {
  const financiallyAllowed = cash >= anticipated + reserve;
  const reason = !institutionalAllowed ? 'institution' : !boatAvailable ? 'boat-unavailable' :
    !netAvailable ? 'net-unavailable' : policy === 'cash-constraint' && !financiallyAllowed ? 'cash' : 'authorized';
  return { financiallyAllowed, reason, verdict: reason === 'authorized' ? 'authorized' : 'refused',
    activity: reason === 'authorized' ? 'activated' : 'cancelled' };
}

const row = overrides => ({ account: 0, day: 1, estimate: 9400, reserve: 0, actual: 9400, kg: 0,
  fees: 1000, institutionalAllowed: true, boatAvailable: true, netAvailable: true, ...overrides });
const fixtures = {
  DF1: [[20000], [row()], [true], [10600]],
  DF2: [[5000], [row()], [false], [5000]],
  DF3: [[9400], [row()], [true], [0]],
  'DF3-below': [[9400 - 2 ** -39], [row()], [false], [9400 - 2 ** -39]],
  DF6: [[20000], [row(), row({ day: 2 }), row({ day: 3 })], [true, true, false], [1200]],
  DF12: [[5000], [row()], [false], [5000]],
  DF0: [[5000], [row()], [true], [-4400]],
  DF4: [[10000], [row({ reserve: 1000 })], [false], [10000]],
  DF5: [[20000], [row({ estimate: 1000, actual: 1000 })], [true], [19000]],
  DF7: [[5000], [row({ estimate: 0, actual: 0, fees: 0, kg: 5 }), row({ day: 2, actual: 0, fees: 0 })],
    [true, true], [12500]],
  DF8: [[5000], [row(), row({ day: 2, estimate: 0, actual: 0, fees: 0, kg: 5 })], [false, true], [12500]],
  DF9: [[20000], [row({ institutionalAllowed: false })], [false], [20000]],
  'DF9-historical': [[5000], [row({ institutionalAllowed: false })], [false], [5000]],
  DF10: [[20000], [row({ netAvailable: false })], [false], [20000]],
  'DF10-boat': [[20000], [row({ boatAvailable: false })], [false], [20000]],
  DF11: [[20000, 5000], [row(), row({ account: 1 })], [true, false], [10600, 5000]],
  DF14: [[5000], [row({ estimate: 0, actual: 0, fees: 0, kg: 5 }), row({ day: 1.75, dry: true })],
    [true, true], [12500]],
  DF15: [[20000], [row({ actual: 11500 })], [true], [8500]],
};

function checkFixture(name, args = []) {
  const run = execute('guiers-departure-fixtures', [name, ...args]);
  write('fixtures/' + [name, ...args].join('-'), run);
  assert.equal(run.status, 0, name + ' ' + run.stderr);
  const { nativeDeparture, nativeEconomy: ledger, maximumDateSteps, activations } = run.data;
  assert.ok(maximumDateSteps < 128);
  const [initial, candidates, manual, final] = fixtures[name];
  const balance = [...initial];
  const policy = ['DF0', 'DF9-historical'].includes(name) ? 'historical' : 'cash-constraint';
  assert.equal(nativeDeparture.policy, policy);
  const expectedActivations = [];
  candidates.forEach((op, i) => {
    const decision = nativeDeparture.decisions[i];
    assert.equal(decision.accountId, 'C' + op.account);
    assert.equal(decision.programId, 'P' + i);
    assert.equal(decision.day, op.day);
    near(decision.cashBefore, balance[op.account]);
    assert.equal(decision.estimatedCost, op.estimate);
    assert.equal(decision.minimumCash, op.reserve);
    const expected = verdict(balance[op.account], op.estimate, op.reserve, policy, op);
    for (const key of Object.keys(expected)) assert.equal(decision[key], expected[key], name + '/' + key);
    assert.equal(decision.verdict === 'authorized', manual[i]);
    assert.ok(decision.readMicrostep < decision.decisionMicrostep);
    const operations = ledger.conditionalOperations.filter(post => post.opportunity === i);
    const transactions = ledger.transactions.filter(post => post.trip === i);
    if (!op.dry) assert.equal(operations.length, 6);
    if (!manual[i]) {
      assert.ok(operations.every(post => post.status === 'cancelled'));
      assert.deepEqual(transactions, []);
      return;
    }
    expectedActivations.push([i, op.day]);
    if (op.dry) return;
    const costs = [['departure', op.day, op.fees], ['navigation', op.day + .25, op.actual - op.fees]];
    const expectedTransactions = [...costs, ['recovery', op.day + .5, undefined]];
    if (op.kg) expectedTransactions.push(['landing', op.day + .75, undefined],
      ['sale', op.day + .75, op.kg * 1500], ['receipt', op.day + .75, op.kg * 1500]);
    assert.equal(transactions.length, expectedTransactions.length);
    transactions.forEach((tx, j) => {
      const [kind, day, amount] = expectedTransactions[j];
      assert.equal(tx.kind, kind);
      assert.equal(tx.day, day);
      if (amount !== undefined) near(tx.amount, amount);
      if (j >= 2) near(tx.quantity, op.kg, 1e-9);
    });
    assert.equal(operations.filter(post => post.status === 'realized-zero').length,
      (op.kg ? 0 : 4) + Number(op.actual === op.fees));
    balance[op.account] += op.kg * 1500 - op.actual;
  });
  assert.deepEqual(activations.map(([i, day]) => [i, day]), expectedActivations);
  for (const [i, , step] of activations) assert.ok(step > nativeDeparture.decisions[i].decisionMicrostep);
  ledger.accounts.forEach((account, i) => {
    near(account[7], final[i]);
    near(account[7], balance[i]);
  });
  return run.data;
}

mkdirSync(resolve(out, 'fixtures'), { recursive: true });
const fixtureMetrics = {};
for (const name of Object.keys(fixtures)) fixtureMetrics[name] = checkFixture(name).maximumDateSteps;
const canonical = data => JSON.parse(JSON.stringify(data, (key, value) => key === 'source' ? undefined : value));
assert.deepEqual(canonical(checkFixture('DF14', ['reverse'])), canonical(read(resolve(out, 'fixtures/DF14.json')).data));
assert.deepEqual(checkFixture('DF6', ['repeat']), read(resolve(out, 'fixtures/DF6.json')).data);
const missing = execute('guiers-departure-fixtures', ['DF13']);
write('fixtures/DF13', missing);
assert.equal(missing.status, 1);
assert.match(missing.stderr, /Date closed with missing economic operations at day 1\.250000/);
assert.equal(missing.data, undefined);
const invalid = execute('guiers-departure-fixtures', ['DF13-invalid']);
write('fixtures/DF13-invalid', invalid);
assert.equal(invalid.status, 1);
assert.match(invalid.stderr, /Native inventory or cash does not balance/);
assert.equal(invalid.data, undefined);
write('qualification-fixtures', { tested: 'DF0–DF15', maximumDateSteps: fixtureMetrics, missing: missing.stderr.trim() });
console.log('DF0–DF15, variantes et rejeu qualifiés');
if (process.argv.includes('--fixtures-only')) process.exit(0);

const contract = name => import(pathToFileURL(resolve(out, 'contracts', name + '.js')));
const { compileNativeEconomy } = await contract('guiers-economy-native');
const { compileNativeDeparture, nativeDepartureProvenance } = await contract('guiers-departure');
const { economicTraceFromCoupled, economicMassBalance } = await contract('guiers-economy-trace');
const { evaluateEconomy } = await contract('guiers-economy');
const { planCoupled, readCoupledResult } = await import(pathToFileURL(resolve(out, 'api/apps/api/src/services/guiers-coupled.js')));
const params = read('web/packages/contracts/guiers-economy-example.json');
const launch = request => execute('irritator-runner', ['--guiers-coupled'], request);
const historicalRequest = { schemaVersion: 1, nativeRecovery: true, betaKmPerDay: .05,
  sampleStepDay: .25, preset: 'S0', repeatCycles: 3 };
const template = planCoupled(historicalRequest).fishing.request;
const results = {};
mkdirSync(resolve(out, 'H'), { recursive: true });
const physicalKeys = ['dates', 'cells', 'shares', 'flux', 'mass'];
const recoveryKeys = ['transfers', 'netStock', 'boatStock', 'mass'];

function compile(program) {
  const configuration = { schemaVersion: 1, nativeRecovery: true, betaKmPerDay: .05, sampleStepDay: .25, program };
  const plan = planCoupled(configuration);
  const compiled = compileNativeEconomy(plan.fishing.request, plan.fishing.operations, params);
  return { plan, configuration, compiled };
}

function comparePhysical(a, b) {
  for (const key of physicalKeys) assert.deepEqual(a.coupled[key], b.coupled[key], key);
  for (const key of recoveryKeys) assert.deepEqual(a.coupled.recovery[key], b.coupled.recovery[key], key);
  assert.deepEqual(a.netEmissions, b.netEmissions);
}

function average(value, boats) { return boats ? value / boats : null; }
function campaign(name, program, terms, policy, witness) {
  const { plan, configuration, compiled } = compile(program);
  const conditional = compileNativeDeparture(compiled, plan.fishing.operations, plan.nativeRequest.trips, policy, terms);
  const request = { ...plan.nativeRequest, ...conditional };
  const run = launch(request);
  write('H/' + name + '-native', { request, ...run });
  assert.equal(run.status, 0, name + ' ' + JSON.stringify(run.data?.error) + ' ' + run.stderr);
  const { nativeDeparture, nativeEconomy: ledger, coupled } = run.data;
  assert.equal(nativeDeparture.provenance, nativeDepartureProvenance);
  assert.equal(nativeDeparture.decisions.length, conditional.departurePolicy.opportunities.length);
  const ids = compiled.identities;
  const departures = new Set(run.data.emissions.filter(row => row[2] === 0).map(row => row[1]));
  assert.equal(departures.size, run.data.emissions.filter(row => row[2] === 0).length);
  const realized = new Set([...departures].map(trip => ids.trips[trip]));
  const activeConfiguration = { ...configuration, program: { ...program,
    boats: program.boats.map(boat => ({ ...boat, trips: boat.trips.filter(trip => realized.has(trip.id)) })) } };
  const realizedPlan = planCoupled(activeConfiguration);
  const reindex = new Map(realizedPlan.fishing.operations.map(({ trip }, i) => [ids.trips.indexOf(trip.id), i]));
  const observed = { ...run.data, nativeModels: realizedPlan.fishing.mobility.count + program.nets.length,
    emissions: run.data.emissions.map(([day, trip, stage, source]) => [day, reindex.get(trip), stage, source]) };
  const activity = readCoupledResult(observed, realizedPlan);
  const trace = economicTraceFromCoupled(activity, { id: name, sha256: sha(run.data.emissions), status: 'strict' });
  const oracleStart = performance.now();
  const oracle = evaluateEconomy(trace, params);
  const oracleMs = performance.now() - oracleStart;
  const oracleById = new Map(oracle.transactions.map(tx => [tx.id, tx]));
  for (const tx of ledger.transactions) {
    const source = tx.kind === 'recovery' ? 'transfer:' + ids.trips[tx.trip] : tx.source;
    const key = JSON.stringify([tx.kind, ids.accounts[tx.boat], source]);
    const expected = oracleById.get(key);
    assert.ok(expected, key);
    oracleById.delete(key);
    assert.equal(tx.day, expected.day);
    near(tx.quantity, expected.quantity, 1e-9);
    near(tx.amount ?? 0, expected.amount ?? 0);
    for (const side of ['before', 'after'])
      for (const [i, key] of ledger.columns.slice(0, 4).entries()) near(tx[side][i], expected[side][key], 1e-9);
  }
  assert.equal(oracleById.size, 0);
  const accounts = ledger.accounts.map((state, boat) => {
    const account = oracle.accounts.find(a => a.accountId === ids.accounts[boat]);
    state.forEach((value, i) => {
      const key = ledger.columns[i];
      const expected = key === 'cash' ? terms[boat].initialCash + account.receipts - account.payments :
        account[key === 'expenses' ? 'payments' : key];
      near(value, expected, i < 4 ? 1e-9 : 1e-7);
    });
    const transactions = ledger.transactions.filter(tx => tx.boat === boat);
    return { accountId: ids.accounts[boat], boatId: ids.boats[boat], minimumCash: Math.min(terms[boat].initialCash,
      ...transactions.map(tx => tx.after[7])), finalCash: state[7], receipts: state[5], payments: state[6],
      recoveredKg: state[0], soldKg: state[3], distanceKm: account.distanceKm };
  });
  const refusals = {};
  let authorized = 0;
  nativeDeparture.decisions.forEach((decision, i) => {
    const opp = conditional.departurePolicy.opportunities[i];
    const { mode, fuelPrice, rate, plannedDistanceKm, plannedHours, fees } = opp.estimate;
    const cost = (fuelPrice * rate) * (mode === 'duration' ? plannedHours : plannedDistanceKm) + fees;
    const past = oracle.transactions.filter(tx => tx.accountId === opp.accountId && tx.day < opp.day);
    const cash = terms[opp.boat].initialCash + sum(past.filter(tx => tx.type === 'receipt').map(tx => tx.amount)) -
      sum(past.filter(tx => tx.cashDirection === 'out').map(tx => tx.amount));
    assert.equal(decision.id, opp.id);
    assert.equal(decision.accountId, opp.accountId);
    assert.equal(decision.programId, opp.programId);
    assert.equal(decision.day, opp.day);
    assert.deepEqual(decision.estimate, opp.estimate);
    assert.equal(decision.estimatedCost, cost);
    near(decision.cashBefore, cash);
    const expected = verdict(cash, cost, opp.minimumCash, policy, opp);
    for (const key of Object.keys(expected)) assert.equal(decision[key], expected[key], name + '/' + key);
    assert.ok(decision.readMicrostep < decision.decisionMicrostep);
    const allow = expected.verdict === 'authorized';
    if (allow) authorized++;
    else refusals[decision.reason] = (refusals[decision.reason] ?? 0) + 1;
    assert.deepEqual(decision.trips, opp.trips);
    for (const trip of opp.trips) {
      assert.equal(departures.has(trip), allow);
      if (!allow) {
        assert.ok(!run.data.emissions.some(row => row[1] === trip));
        assert.ok(!ledger.transactions.some(tx => tx.trip === trip));
      }
    }
    const postings = ledger.conditionalOperations.filter(post => post.opportunity === i);
    assert.ok(postings.length);
    assert.ok(postings.every(post => allow ? ['realized', 'realized-zero'].includes(post.status) :
      post.status === 'cancelled'));
  });
  assert.equal(new Set(ledger.conditionalOperations.map(post => post.id)).size, ledger.conditionalOperations.length);
  if (witness) {
    comparePhysical(run.data, witness);
    assert.deepEqual(run.data.emissions, witness.emissions);
    assert.deepEqual(ledger.transactions, witness.nativeEconomy.transactions);
    assert.deepEqual(ledger.accounts, witness.nativeEconomy.accounts);
  } else {
    const actualProgram = launch(realizedPlan.nativeRequest);
    assert.equal(actualProgram.status, 0);
    comparePhysical(run.data, actualProgram.data);
    assert.deepEqual(observed.emissions.map(row => row.slice(0, 3)), actualProgram.data.emissions.map(row => row.slice(0, 3)));
  }
  const mass = economicMassBalance(oracle, coupled, sum(plan.nativeRequest.ecology.cells.map(cell => cell.initialBiomassKg)));
  const residual = Math.max(...mass.map(row => Math.abs(row.extendedResidualKg)));
  assert.ok(residual < 1e-9);
  const free = mass.map(row => row.freeKg);
  const activeBoats = new Set(trace.events.filter(row => row.kind === 'departure').map(row => row.boatId)).size;
  const effortKmHours = sum(trace.effort.map(row => row.lengthKm * (row.toDay - row.fromDay) * 24));
  const configuredBoats = accounts.length;
  const stats = { opportunities: nativeDeparture.decisions.length, authorized, refused: nativeDeparture.decisions.length - authorized,
    refusals, activeBoats, configuredBoats, effortKmHours, distanceKm: oracle.fleet.distanceKm,
    recoveredKg: oracle.fleet.recoveredKg, soldKg: oracle.fleet.soldKg, receipts: oracle.fleet.receipts,
    payments: oracle.fleet.payments, minimumCash: Math.min(...accounts.map(a => a.minimumCash)),
    finalCash: sum(accounts.map(a => a.finalCash)), minFreeKg: Math.min(...free), finalFreeKg: free.at(-1),
    massResidualKg: residual, cyclesPerActiveBoat: average(authorized, activeBoats),
    cyclesPerConfiguredBoat: average(authorized, configuredBoats),
    effortPerActiveBoat: average(effortKmHours, activeBoats), effortPerConfiguredBoat: average(effortKmHours, configuredBoats),
    accounts: accounts.map(account => {
      const decisions = nativeDeparture.decisions.filter(decision => decision.accountId === account.accountId);
      const cycles = decisions.filter(decision => decision.verdict === 'authorized').length;
      return { ...account, opportunities: decisions.length, cycles, refused: decisions.length - cycles,
        departures: trace.events.filter(row => row.boatId === account.boatId && row.kind === 'departure').length };
    }),
    timing: { constructionMs: run.data.economicConstructionMs, initializationMs: run.data.initializationMs,
      executionMs: run.data.executionMs, simulationLoopMs: run.data.simulationLoopMs,
      collectionMs: run.data.collectionMs + coupled.collectionMs + run.data.protocolCollectionMs, nativeMs: run.data.nativeMs,
      oracleMs, models: ledger.models + nativeDeparture.models, couplings: ledger.connections + nativeDeparture.connections,
      maximumDateSteps: run.data.maximumDateSteps, steps: coupled.physicalSteps, transitions: coupled.transitions,
      messages: coupled.messages, bytes: run.bytes, ...(witness && { baseline: {
        models: witness.nativeEconomy.models, couplings: witness.nativeEconomy.connections,
        nativeMs: witness.nativeMs, steps: witness.coupled.physicalSteps, transitions: witness.coupled.transitions,
        messages: witness.coupled.messages,
      } }) } };
  write('H/' + name + '-bilan', { stats, decisions: nativeDeparture.decisions, mass, oracle });
  results[name] = stats;
  console.log(name, authorized, stats.refused, activeBoats, stats.recoveredKg, run.data.nativeMs);
  return run.data;
}

const terms = (initialCash, minimumCash = 0, factor = 1) => ({
  initialCash, minimumCash,
  forecast: { mode: 'distance', fuelPrice: 1000, rate: .35 * factor, feePerTrip: 1000, provenance: '9B.1 synthétique' },
});
const programFor = count => ({ ...template, boats: template.boats.slice(0, count), nets: template.nets.slice(0, count) });
const one = programFor(1);
const { plan, compiled } = compile(one);
const full = launch({ ...plan.nativeRequest, economy: { ...compiled.configuration,
  tariffs: [{ ...compiled.configuration.tariffs[0], initial: 100000 }] } });
assert.equal(full.status, 0);
const high = campaign('B1-finance', one, [terms(100000)], 'cash-constraint', full.data);
assert.equal(results['B1-finance'].authorized, 3);
const low = campaign('B1-contraint', one, [terms(40000)], 'cash-constraint');
assert.ok(results['B1-contraint'].authorized > 0 && results['B1-contraint'].refused > 0);
const firstRefusal = low.nativeDeparture.decisions.find(row => row.verdict === 'refused').day;
const beforeHigh = high.coupled.dates.filter(day => day < firstRefusal).length;
const beforeLow = low.coupled.dates.filter(day => day < firstRefusal).length;
assert.equal(beforeHigh, beforeLow);
for (const key of physicalKeys) {
  const width = high.coupled[key].length / high.coupled.dates.length;
  assert.deepEqual(low.coupled[key].slice(0, beforeLow * width), high.coupled[key].slice(0, beforeHigh * width));
}
assert.deepEqual(low.emissions.filter(row => row[0] < firstRefusal), high.emissions.filter(row => row[0] < firstRefusal));
assert.ok(results['B1-contraint'].effortKmHours < results['B1-finance'].effortKmHours);
assert.ok(results['B1-contraint'].recoveredKg < results['B1-finance'].recoveredKg);
const matched = launch({ ...plan.nativeRequest, economy: { ...compiled.configuration,
  tariffs: [{ ...compiled.configuration.tariffs[0], initial: 40000 }] } });
assert.equal(matched.status, 0);
campaign('A1-historique', one, [terms(40000)], 'historical', matched.data);
campaign('C1-reserve', one, [terms(40000, 7000)], 'cash-constraint');
campaign('B1-cout-prospectif-bas', one, [terms(40000, 0, .2)], 'cash-constraint', matched.data);
assert.ok(results['C1-reserve'].authorized < results['B1-contraint'].authorized);
assert.ok(results['B1-cout-prospectif-bas'].authorized > results['B1-contraint'].authorized);

for (const count of [2, 5, 10]) {
  const program = programFor(count);
  const heterogeneous = [0, 26000, 45000, 100000, 32000, 8000, 60000, 15000, 38000, 72000].slice(0, count).map(cash => terms(cash));
  const { plan, compiled } = compile(program);
  const full = launch({ ...plan.nativeRequest, economy: { ...compiled.configuration,
    tariffs: compiled.configuration.tariffs.map((tariff, i) => ({ ...tariff, initial: heterogeneous[i].initialCash })) } });
  assert.equal(full.status, 0);
  campaign('A' + count + '-historique', program, heterogeneous, 'historical', full.data);
  campaign('D' + count + '-heterogene', program, heterogeneous, 'cash-constraint');
  assert.ok(results['D' + count + '-heterogene'].activeBoats < count);
}

const repeatRequest = read(resolve(out, 'H/B1-contraint-native.json')).request;
const repeat = launch(repeatRequest);
assert.equal(repeat.status, 0);
assert.deepEqual(repeat.data.nativeDeparture, low.nativeDeparture);
assert.deepEqual(repeat.data.nativeEconomy, low.nativeEconomy);
comparePhysical(repeat.data, low);
const compact = launch({ ...repeatRequest, economy: { ...repeatRequest.economy, detailed: false } });
assert.equal(compact.status, 0);
assert.deepEqual(compact.data.nativeDeparture, low.nativeDeparture);
assert.deepEqual(compact.data.nativeEconomy.accounts, low.nativeEconomy.accounts);
assert.deepEqual(compact.data.nativeEconomy.conditionalOperations, low.nativeEconomy.conditionalOperations);
assert.equal(compact.data.nativeEconomy.transactions, undefined);
const incomplete = structuredClone(repeatRequest);
incomplete.departurePolicy.opportunities[0].trips.pop();
const rejected = launch(incomplete);
assert.notEqual(rejected.status, 0);
const reserveRefusals = {};
for (const name of ['C2-K-refus-politique-B', 'C2-K-releve-interdite']) {
  const witness = read('build-graphe-8c-2/lac/' + name + '.json');
  assert.throws(() => planCoupled(witness.request), error => {
    reserveRefusals[name] = { code: error.code, message: error.message };
    return error.code === witness.result.error.code && error.message === witness.result.error.message;
  });
}
write('qualification-9b-1', { decision: 'A-D', firstRefusalDay: firstRefusal, results,
  compactBytes: compact.bytes, malformedCycle: rejected.data?.error, reserveRefusals });
