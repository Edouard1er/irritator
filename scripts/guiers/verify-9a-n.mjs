import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve(process.argv[2] ?? 'build-graphe-9a-n');
const nativeBuild = resolve(out, process.argv[3] ?? 'runner');
const executable = name => resolve(nativeBuild, process.platform === 'win32' ? name + '.exe' : name);
const runner = executable('irritator-runner');
const fixtures = executable('guiers-economy-fixtures');
const write = (name, value) => writeFileSync(resolve(out, name + '.json'), JSON.stringify(value) + '\n');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sum = values => values.reduce((a, b) => a + b, 0);
const columns = ['recoveredKg', 'aboardKg', 'ashoreKg', 'soldKg', 'revenue', 'receipts', 'expenses', 'cash'];
const provenance = 'native-devs-static-9a-n-v1';
const exact = (name, a, b) => assert.deepEqual(a, b, name);

function near(a, b, monetary = false, label = '') {
  const tolerance = Math.max(monetary ? 1e-7 : 1e-9, 1e-12 * Math.abs(b));
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance, `${label} ${a} vs ${b}`);
}

function state(actual, expected, label) {
  assert.equal(actual.length, columns.length);
  actual.forEach((value, i) => near(value, expected[i], i >= 4, label + '/' + columns[i]));
}

function examine(ledger, initial) {
  exact('provenance', ledger.provenance, provenance);
  exact('columns', ledger.columns, columns);
  const current = initial.map(cash => [0, 0, 0, 0, 0, 0, 0, cash]);
  const ids = new Set();
  const sales = new Map();
  const atDate = new Map();
  function balanced(s, boat, label) {
    assert.ok(s.slice(0, 7).every(value => value >= 0), label);
    near(s[0], sum(s.slice(1, 4)), false, label);
    near(s[7], initial[boat] + s[5] - s[6], true, label);
  }
  for (const row of ledger.transactions) {
    const label = row.id;
    assert.ok(!ids.has(label), label);
    ids.add(label);
    state(row.before, current[row.boat], label);
    const next = [...current[row.boat]];
    const q = row.quantity;
    const source = JSON.stringify([row.boat, row.trip, row.stage]);
    switch (row.kind) {
      case 'departure':
      case 'navigation': next[6] += row.amount; next[7] -= row.amount; break;
      case 'recovery': next[0] += q; next[1] += q; break;
      case 'landing': near(q, next[1]); next[1] -= q; next[2] += q; break;
      case 'sale':
        next[2] -= q; next[3] += q; next[4] += row.amount;
        assert.ok(!sales.has(source), source);
        sales.set(source, row); break;
      case 'receipt': {
        const sale = sales.get(source);
        assert.ok(sale, source);
        assert.equal(row.day, sale.day);
        near(q, sale.quantity);
        near(row.amount, sale.amount, true);
        sales.delete(source);
        next[5] += row.amount; next[7] += row.amount; break;
      }
      default: assert.fail(label);
    }
    state(row.after, next, label);
    balanced(row.after, row.boat, label);
    current[row.boat] = next;
    atDate.set(JSON.stringify([row.day, row.boat]), next);
  }
  exact('sales pending', sales.size, 0);
  exact('transaction count', ids.size, ledger.transactionCount);
  ledger.accounts.forEach((row, i) => state(row, current[i], 'compte ' + i));
  for (const [day, boat, account] of ledger.observations) {
    balanced(account, boat, `${day}/${boat}`);
    near(account[4], account[5], true);
    const known = atDate.get(JSON.stringify([day, boat]));
    if (known) state(account, known, `${day}/${boat}`);
  }
}

function execute(binary, args, input) {
  const run = spawnSync(binary, args, { encoding: 'utf8', input: input && JSON.stringify(input),
    maxBuffer: 32 * 1024 ** 2, timeout: 90_000 });
  if (run.error) throw run.error;
  return { status: run.status, stderr: run.stderr, bytes: Buffer.byteLength(run.stdout),
    ...(run.stdout ? { data: JSON.parse(run.stdout) } : {}) };
}

function fixture(name, expected, variant, initial = [20000]) {
  const run = execute(fixtures, variant ? [name, variant] : [name]);
  const evidence = name + (variant ? '-' + variant : '');
  write('fixtures/' + evidence, run);
  assert.equal(run.status, 0, evidence + ': ' + run.stderr);
  const { nativeEconomy: ledger, maximumDateSteps } = run.data;
  assert.ok(maximumDateSteps < 128);
  examine(ledger, initial);
  expected.forEach((row, i) => state(ledger.accounts[i], row, evidence));
  return ledger;
}

mkdirSync(resolve(out, 'fixtures'), { recursive: true });
const full = q => [q, 0, 0, q, q * 1500, q * 1500, 0, 20000 + q * 1500];
fixture('EN2', [full(5)]);
const together = fixture('EN6', [full(5)]);
exact('complétude', together.transactions.map(row => row.kind), ['recovery', 'recovery', 'landing', 'sale', 'receipt']);
exact('deux retours, un seul lot', fixture('EN6-two-returns', [full(5)]).transactions.map(row => row.kind),
  ['recovery', 'recovery', 'landing', 'sale', 'receipt']);
const slower = fixture('EN7', [full(5)]);
const reversed = fixture('EN7', [full(5)], 'reverse');
const withoutPhysicalId = ledger => ledger.transactions.map(({ source, ...row }) => row);
exact('EN7 permutation et profondeur', withoutPhysicalId(slower), withoutPhysicalId(reversed));
exact('EN7 rejeu', slower, fixture('EN7', [full(5)], 'repeat'));
fixture('EN0', [full(0)]);
fixture('EN1', [full(10)]);
fixture('EN3', [[10, 0, 4, 6, 9000, 9000, 0, 29000]]);
for (const name of ['EN4', 'EN4-hourly']) {
  const ledger = fixture(name, [[0, 0, 0, 0, 0, 0, 8400, 11600]]);
  near(ledger.transactions[0].quantity, 8.4);
  near(ledger.transactions[0].distanceKm, 24);
}
const complete = fixture('EN5', [[10, 0, 0, 10, 15000, 15000, 9400, 25600]]);
near(complete.accounts[0][4] - complete.accounts[0][6], 5600, true);
exact('relèves nulles', fixture('EN8', [full(0)]).transactions.map(row => row.kind), ['recovery', 'recovery']);
fixture('EN9', [full(3), full(2)], undefined, [20000, 20000]);
const invalid = execute(fixtures, ['EN10']);
write('fixtures/EN10', invalid);
assert.equal(invalid.status, 1);
assert.match(invalid.stderr, /Date closed with missing economic operations at day 1/);
assert.equal(invalid.data, undefined);
fixture('EN11', [full(5)]);
const poor = fixture('EN12', [[10, 0, 0, 10, 15000, 15000, 10400, 4600]], undefined, [0]);
exact('diagnostic de solde négatif', poor.firstNegativeCash, [[.25, 0, -1000]]);
const poorDeparture = poor.transactions.find(row => row.kind === 'departure' && row.day === .625);
assert.ok(poorDeparture?.before[7] < 0 && poorDeparture.after[7] < poorDeparture.before[7]);
const queried = fixture('EN13', [[10, 0, 0, 10, 15000, 15000, 10400, 24600]]);
for (const [day, cash] of [[.875, 10600], [1, 25600], [1.25, 25600], [1.5, 25600]]) {
  const answer = queried.observations.find(([date]) => date === day);
  assert.ok(answer, 'lecture native à ' + day);
  near(answer[2][7], cash, true);
}
const intermediate = fixture('EN14', [[0, 0, 0, 0, 0, 0, 8400, 11600]]);
exact('pas de paiement en cours de segment', intermediate.observations[0], [.5, 0, full(0)]);

const contract = name => import(pathToFileURL(resolve(out, 'contracts', name + '.js')));
const { compileNativeEconomy } = await contract('guiers-economy-native');
const { evaluateEconomy } = await contract('guiers-economy');
const { economicTraceFromCoupled } = await contract('guiers-economy-trace');
const { planCoupled, readCoupledResult } = await import(pathToFileURL(resolve(out, 'api/apps/api/src/services/guiers-coupled.js')));
const parameters = read('web/packages/contracts/guiers-economy-example.json');
const source = 'build-graphe-8c-2/lac/';
const launch = request => execute(runner, ['--guiers-coupled'], request);
const physicalFixture = read('build-graphe-8c-2/fixtures/F-shared-population.json').request;
const rawEconomy = { schemaVersion: 1, detailed: true, observationDays: [],
  tariffs: [{ initial: 20000, price: 1500, fraction: 1, fuelPrice: 1000, rate: .35, tripCost: 0, hourly: false }],
  trips: physicalFixture.trips.map((_, order) => ({ boat: 0, order, baseReturn: order === 2 })) };
const e2e = launch({ ...physicalFixture, economy: rawEconomy });
assert.equal(e2e.status, 0, JSON.stringify(e2e.data?.error));
const physicalOnly = launch(physicalFixture);
assert.equal(physicalOnly.status, 0);
exact('EN6 8C.2 transferts physiques', e2e.data.coupled.recovery, physicalOnly.data.coupled.recovery);
const physicalLedger = e2e.data.nativeEconomy;
examine(physicalLedger, [20000]);
const sameDate = physicalOnly.data.coupled.recovery.transfers.filter(([day]) => day === .5);
assert.equal(sameDate.length, 2);
const lot = sum(sameDate.map(([, , kg]) => kg));
near(physicalLedger.accounts[0][3], lot);
near(physicalLedger.accounts[0][4], 1500 * lot, true);
write('fixtures/EN6-8C2', { transfers: physicalOnly.data.coupled.recovery.transfers, ledger: physicalLedger });

const output = resolve(out, 'H');
mkdirSync(output, { recursive: true });

const memory = resolve(out, 'memoire');
mkdirSync(resolve(memory, 'historique'), { recursive: true });
mkdirSync(resolve(memory, 'economique'), { recursive: true });

const reject = {};
for (const name of ['C2-K-refus-politique-B', 'C2-K-releve-interdite']) {
  const historical = read(source + name + '.json');
  assert.equal(historical.status, 422);
  assert.throws(() => planCoupled(historical.request), error => {
    reject[name] = { status: 422, code: error.code, message: error.message };
    return error.code === historical.result.error.code && error.message === historical.result.error.message;
  });
}
write('fixtures/EN15-refus', reject);

function compareLedger(ledger, oracle, ids) {
  const byId = new Map(oracle.transactions.map(row => [row.id, row]));
  for (const row of ledger.transactions) {
    const tripId = ids.trips[row.trip];
    const sourceId = row.kind === 'recovery' ? 'transfer:' + tripId : row.source;
    const id = JSON.stringify([row.kind, ids.accounts[row.boat], sourceId]);
    const expected = byId.get(id);
    assert.ok(expected, id);
    byId.delete(id);
    assert.equal(row.day, expected.day, id);
    assert.equal(tripId, expected.tripId, id);
    assert.equal(ids.boats[row.boat], expected.boatId, id);
    if (expected.netId) assert.equal(ids.nets[row.net], expected.netId, id);
    near(row.quantity, expected.quantity, false, id);
    if (row.amount !== undefined) near(row.amount, expected.amount, true, id);
    else assert.equal(expected.amount, null);
    if (expected.navigation) {
      near(row.distanceKm, expected.navigation.distanceKm, false, id);
      near(row.hours, expected.navigation.hours, false, id);
    }
    for (const side of ['before', 'after'])
      columns.slice(0, 4).forEach((key, i) => near(row[side][i], expected[side][key], false, id));
  }
  assert.equal(byId.size, 0, Array.from(byId.keys()).slice(0, 5).join(', '));
  ledger.accounts.forEach((row, i) => {
    const expected = oracle.accounts.find(account => account.accountId === ids.accounts[i]);
    state(row, columns.map(key => expected[key === 'expenses' ? 'payments' : key]), ids.accounts[i]);
    near(row[4] - row[6], expected.margin, true, ids.accounts[i]);
  });
  const fleet = columns.map((_, i) => sum(ledger.accounts.map(row => row[i])));
  state(fleet, columns.map(key => oracle.fleet[key === 'expenses' ? 'payments' : key]), 'flotte');
  return { fleet, margin: fleet[4] - fleet[6], distanceKm: oracle.fleet.distanceKm };
}

function massBalance(physical, ledger, initial, accounts) {
  let next = 0;
  const current = accounts.map(() => [0, 0, 0, 0]);
  let maximum = 0;
  for (const [index, day] of physical.dates.entries()) {
    while (ledger.transactions[next]?.day <= day) {
      const row = ledger.transactions[next++];
      current[row.boat] = row.after;
    }
    const detailed = sum(current.map(row => sum(row.slice(1, 4))));
    const caught = physical.recovery.mass[index * 3 + 1];
    const free = physical.mass[index * 3];
    const retained = physical.recovery.mass[index * 3];
    near(detailed, caught);
    near(free + retained + detailed, initial);
    maximum = Math.max(maximum, Math.abs(free + retained + detailed - initial));
  }
  return maximum;
}

function campaign(name, request, options = {}) {
  const plan = planCoupled({ ...request, nativeRecovery: true });
  const baseline = launch(plan.nativeRequest);
  assert.equal(baseline.status, 0, name + JSON.stringify(baseline.data?.error));
  const activity = readCoupledResult(baseline.data, plan);
  const trace = economicTraceFromCoupled(activity, sha(plan.nativeRequest), 'historique', name);
  const first = trace.events.find(row => row.kind === 'navigation');
  const midway = options.intermediate ? (first.day + first.fromDay) / 2 : undefined;
  const param = options.parameters ?? parameters;
  const compiled = compileNativeEconomy(plan.fishing.request, plan.fishing.operations, param, {
    observationDays: midway === undefined ? [] : [midway],
  });
  const nativeRequest = { ...plan.nativeRequest, economy: compiled.configuration };
  const result = launch(nativeRequest);
  write('H/' + name, { request, configuration: compiled, native: result.data?.nativeEconomy,
    error: result.data?.error, physicalSha: sha(baseline.data.coupled) });
  assert.equal(result.status, 0, name + JSON.stringify(result.data?.error));
  const { nativeEconomy: ledger, coupled: physical } = result.data;
  for (const key of ['emissions', 'netEmissions']) exact(name + '/' + key, result.data[key], baseline.data[key]);
  for (const key of ['dates', 'cells', 'shares', 'flux', 'mass', 'recovery'])
    exact(name + '/' + key, physical[key], baseline.data.coupled[key]);
  examine(ledger, compiled.configuration.tariffs.map(row => row.initial));
  const start = performance.now();
  const oracle = evaluateEconomy(trace, param);
  const oracleMs = performance.now() - start;
  const totals = compareLedger(ledger, oracle, compiled.identities);
  const residualKg = massBalance(physical, ledger, sum(plan.nativeRequest.ecology.cells.map(cell => cell.initialBiomassKg)),
    compiled.identities.accounts);
  if (midway !== undefined) {
    const observation = ledger.observations.find(([day]) => day === midway)[2];
    const horizon = evaluateEconomy(trace, param, midway);
    const partial = horizon.transactions.find(row => row.navigation?.partial);
    assert.ok(partial && partial.dateSource === 'evaluation');
    near(horizon.fleet.payments - observation[6], partial.amount, true);
    assert.ok(!ledger.transactions.some(row => row.kind === 'navigation' && row.day === midway));
    write('fixtures/EN14-H', { midway, nativeExpenses: observation[6], partial, oraclePayments: horizon.fleet.payments });
  }
  const stats = { ...totals, residualKg, boats: ledger.accounts.length, transactions: ledger.transactionCount,
    extraModels: ledger.models, extraConnections: ledger.connections, economicTransitions: ledger.transitions,
    economicMessages: ledger.messages, extraSteps: physical.physicalSteps - baseline.data.coupled.physicalSteps,
    extraTransitions: physical.transitions - baseline.data.coupled.transitions,
    extraMessages: physical.messages - baseline.data.coupled.messages, maximumDateSteps: result.data.maximumDateSteps,
    constructionMs: result.data.economicConstructionMs, nativeMs: result.data.nativeMs,
    baselineNativeMs: baseline.data.nativeMs, oracleMs, nativeBytes: result.bytes, baselineBytes: baseline.bytes,
    ledgerBytes: Buffer.byteLength(JSON.stringify(ledger)), oracleBytes: Buffer.byteLength(JSON.stringify(oracle)) };
  if (options.performance) {
    write('memoire/historique/' + name + '-native-request', plan.nativeRequest);
    write('memoire/economique/' + name + '-native-request', nativeRequest);
    const compact = launch({ ...nativeRequest, economy: { ...compiled.configuration, detailed: false } });
    assert.equal(compact.status, 0);
    const summary = compact.data.nativeEconomy;
    exact('comptes synthétiques', summary.accounts, ledger.accounts);
    exact('diagnostic synthétique', summary.firstNegativeCash, ledger.firstNegativeCash);
    assert.equal(summary.transactionCount, ledger.transactionCount);
    assert.equal(summary.closedAccountDates, ledger.closedAccountDates);
    assert.ok(!summary.transactions);
    stats.summaryBytes = compact.bytes;
    const repeat = launch(nativeRequest);
    exact('reproductibilité native', repeat.data.nativeEconomy, ledger);
  }
  console.log(name, JSON.stringify(stats));
  return stats;
}

const verdicts = {};
const baseline = read(source + 'reference.json').request;
verdicts.reference = campaign('reference', baseline, { intermediate: true, performance: true });
for (const preset of ['S0', 'S1', 'S2'])
  verdicts[preset] = campaign(preset, { ...baseline, preset }, { performance: preset === 'S0' });
for (const name of ['reference-trois-cycles', 'C2-J-retrait-et-reouverture', '7/ER0', '7/ER2', '7/ER3',
  '30/ER0', '30/ER2', '30/ER3', '60/ER3', '90/ER3']) {
  verdicts[name] = campaign(name.replace('/', '-'), read(source + name + '.json').request);
}
write('qualification-native', { decision: 'A-N', domain: 'C-N', fixtures: 'EN0–EN15', H: verdicts, reject });
