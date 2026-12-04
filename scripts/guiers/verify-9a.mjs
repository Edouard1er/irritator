import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve(process.argv[2] ?? 'build-graphe-9a');
const contract = name => import(pathToFileURL(resolve(out, 'contracts', `${name}.js`)));
const { evaluateEconomy } = await contract('guiers-economy');
const { economicTraceFromArchive, economicTraceFromCoupled, economicMassBalance } = await contract('guiers-economy-trace');
const { validateArchive } = await contract('guiers-archive');
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const parameters = await read('web/packages/contracts/guiers-economy-example.json');
const evidence = {};
const amount = (value, unit) => ({ value, unit, source: 'Fixture synthétique 9A', referenceDate: '2026-12-04',
  status: 'experimental', availability: value === null ? 'disabled' : 'enabled' });
const key = (type, account, source) => JSON.stringify([type, account, source]);
const numeric = (actual, expected, floor = 1e-9) => assert.ok(Number.isFinite(actual) &&
  Math.abs(actual - expected) <= Math.max(floor, 1e-12 * Math.abs(expected)), `${actual} ≠ ${expected}`);
const currency = (actual, expected) => numeric(actual, expected, 1e-7);
const pirogue = id => ({ id, ownerId: 'propriétaire-' + id });
const event = (kind, id, day, extra = {}) => ({ kind, id, day, boatId: 'P1', tripId: 'T1', netId: 'F1', ...extra });
const recover = (id, day, quantityKg, extra) => event('recovery', id, day, { quantityKg, ...extra });
const returnToBase = (id, day, extra) => event('base-return', id, day, extra);
const trip = [event('departure', 'depart', 0), event('navigation', 'sortie-segment', 1 / 6,
  { fromDay: 0, distanceKm: 24, leg: 'outbound', entryId: 'entree-segment' })];
const sample = (events, boats = [pirogue('P1')]) => ({
  physical: { id: 'fixtures', sha256: sha(JSON.stringify({ events, boats })), profile: 'synthétique', quantumDensityKgKm2: 0, status: 'fixture' },
  endDay: 2, boats, events, trips: [...new Map(events.map(row => [row.tripId,
    { id: row.tripId, boatId: row.boatId, plannedKm: 24, waitingHours: 0 }])).values()], effort: [],
});
const ledger = (events, patch = {}, day, boats, orders) => evaluateEconomy(sample(events, boats), { ...parameters, ...patch }, day, orders);

// Independent row audit. Fold signed adjustments from each immutable posting rather than the evaluator's stock updates.
function oracle(result) {
  const ids = new Set();
  const sums = new Map(result.accounts.map(row => [row.accountId, new Map()]));
  const coefficients = { recovery: [1, 0, 0, 1], landing: [-1, 1, 0, 0], sale: [0, -1, 1, 0] };
  const stockKeys = ['aboardKg', 'ashoreKg', 'soldKg', 'recoveredKg'];
  let latest = 0;
  for (const row of result.transactions) {
    assert.ok(row.day >= latest && row.day <= result.horizon);
    latest = row.day;
    assert.equal(row.id, key(row.type, row.accountId, row.sourceId));
    assert.ok(!ids.has(row.id));
    ids.add(row.id);
    if (row.amount !== null) currency(row.amount, row.quantity * row.unitPrice);
    const sumsByType = sums.get(row.accountId);
    const stocks = sumsByType.get('stocks') ?? [0, 0, 0, 0];
    const next = stocks.map((stock, i) => {
      numeric(row.before[stockKeys[i]], stock);
      const expected = stock + row.quantity * (coefficients[row.type]?.[i] ?? 0);
      numeric(row.after[stockKeys[i]], expected);
      assert.ok(row.after[stockKeys[i]] >= 0);
      return expected;
    });
    numeric(next[3], next[0] + next[1] + next[2]);
    sumsByType.set('stocks', next);
    for (const field of [row.type, `cash-${row.cashDirection}`]) {
      sumsByType.set(field, (row.amount ?? 0) + (sumsByType.get(field) ?? 0));
    }
  }
  for (const row of result.accounts) {
    const values = sums.get(row.accountId);
    const get = kind => values.get(kind) ?? 0;
    const costs = get('navigation') + get('departure');
    currency(row.revenue, get('sale'));
    currency(row.receipts, get('cash-in'));
    currency(row.payments, get('cash-out'));
    currency(row.revenue, row.receipts);
    currency(row.variable, costs);
    currency(row.fixed, get('fixed'));
    currency(row.investment, get('investment'));
    currency(row.depreciation, get('depreciation'));
    currency(row.margin, get('sale') - costs);
    if (row.result !== null) currency(row.result, get('sale') - costs - get('fixed') - get('depreciation'));
    if (row.cash !== null) currency(row.cash, row.initialCash + get('cash-in') - get('cash-out'));
    stockKeys.forEach((name, i) => numeric(row.stocks[name], values.get('stocks')?.[i] ?? 0));
  }
  for (const group of [result.fleet, ...result.groups]) {
    const accounts = result.accounts.filter(row => group.id === undefined || row.groupId === group.id);
    for (const field of ['revenue', 'payments', 'variable', 'margin', 'fixed', 'fuelLitres', 'distanceKm', 'recoveredKg', 'soldKg']) {
      currency(group[field], accounts.reduce((sum, row) => sum + row[field], 0));
    }
    assert.equal(group.perConfigured.denominator, accounts.length);
    assert.equal(group.perActive.denominator, accounts.filter(row => row.trips > 0).length);
  }
}

function qualify(id, result, expected) {
  for (const [field, value] of Object.entries(expected)) {
    if (typeof value === 'number') currency(result.fleet[field], value);
    else assert.equal(result.fleet[field], value);
  }
  oracle(result);
  evidence[id] = { expected, observed: result.fleet, transactions: result.transactions };
  return result;
}

const sale = [recover('relève', 0.5, 10), returnToBase('base', 1)];
const period = { id: 'droit-fixture', category: 'fishing-rights', amount: amount(50, 'FCFA/échéance'),
  firstDay: amount(1, 'j'), intervalDays: amount(365, 'j') };
const two = qualify('ECO2', ledger([recover('relève-1', 0.5, 3), recover('relève-2', 1, 2), returnToBase('base', 1.5)]),
  { revenue: 7500, recoveredKg: 5, soldKg: 5, ashoreKg: 0 });
assert.deepEqual(two.transactions.map(row => row.id), [key('recovery', 'compte/P1', 'relève-1'),
  key('recovery', 'compte/P1', 'relève-2'), key('landing', 'compte/P1', 'base'),
  key('sale', 'compte/P1', 'base'), key('receipt', 'compte/P1', 'base')]);
qualify('ECO0', ledger([]), { revenue: 0, variable: 0, fixed: 0, cash: 20000, cpueKgPerKmHour: null });
qualify('ECO0-fixe', ledger([], { periodic: [period] }), { revenue: 0, variable: 0, fixed: 50, cash: 19950 });
qualify('ECO1', ledger(sale), { revenue: 15000, receipts: 15000, soldKg: 10 });
const unpriced = qualify('ECO1-prix-inconnu', ledger(sale, { fishPrice: { ...amount(null, 'FCFA/kg'), availability: 'unknown' } }),
  { revenueKnown: false, soldKg: 10, result: null });
assert.equal(unpriced.transactions.find(row => row.type === 'sale').amount, null);
qualify('ECO3', ledger(sale, { soldFraction: amount(0.6, 'fraction') }), { revenue: 9000, soldKg: 6, ashoreKg: 4 });
qualify('ECO4', ledger(trip), { fuelLitres: 8.4, fuelCost: 8400, distanceKm: 24 });
qualify('ECO4-horaire', ledger(trip, { propulsion: amount('duration', 'convention') }), { fuelLitres: 8.4, fuelCost: 8400 });
qualify('ECO5', ledger([...trip, ...sale]), { margin: 5600, cash: 25600, result: null });
qualify('ECO6', ledger(trip), { revenue: 0, variable: 9400, trips: 1 });
qualify('ECO7', ledger(trip, { propulsion: amount('unpowered', 'convention') }), { fuelLitres: 0, variable: 1000 });
qualify('ECO8', ledger([...sale, recover('f2', 0.5, 5, { boatId: 'P2', netId: 'F2', tripId: 'T2' }),
  returnToBase('base2', 1, { boatId: 'P2', tripId: 'T2' })], { groups: ['G1', 'G2'],
  boats: [{ boatId: 'P1', groupId: 'G1' }, { boatId: 'P2', groupId: 'G2' }] }, 2, [pirogue('P1'), pirogue('P2')]),
{ revenue: 22500, recoveredKg: 15, soldKg: 15, configured: 2, withRevenue: 2 });
qualify('ECO9', ledger([]), { revenue: 0, distanceKm: 0, variable: 0, trips: 0 });
const simultaneous = [returnToBase('base', 1), recover('f1', 1, 3), recover('f3', 1, 2, { netId: 'F3' }),
  recover('f2', 1, 4, { boatId: 'P2', netId: 'F2', tripId: 'T2' }), returnToBase('base2', 1, { boatId: 'P2', tripId: 'T2' }),
  ...trip.map(row => ({ ...row, day: 1, ...(row.kind === 'navigation' ? { fromDay: 5 / 6 } : {}) }))];
const together = qualify('ECO10', ledger(simultaneous, { periodic: [period] }, 1, [pirogue('P1'), pirogue('P2')]),
  { revenue: 13500, recoveredKg: 9, soldKg: 9, fixed: 100, variable: 9400 });
assert.deepEqual(ledger([...simultaneous].reverse(), { periodic: [period] }, 1, [pirogue('P1'), pirogue('P2')]).transactions, together.transactions);
const equipment = { id: 'filet-fixture', purchaseDay: amount(0, 'j'), purchasePrice: amount(1000, 'FCFA'),
  residualValue: amount(100, 'FCFA'), lifeDays: amount(10, 'j') };
qualify('ECO11', ledger([], { periodicCoverage: amount(null, 'couverture'), equipmentCoverage: amount(null, 'couverture'),
  equipment: [equipment] }), { investment: 1000, depreciation: 180, cash: 19000, result: -180, productiveCapital: 820 });
qualify('ECO12', ledger([...trip, ...sale], {}, 1 / 12), { distanceKm: 12, partialKm: 12, fuelCost: 4200, revenue: 0 });
qualify('ECO12-avant-vente', ledger(sale, {}, 0.75), { aboardKg: 10, ashoreKg: 0, revenue: 0 });
const empty = qualify('ECO13', ledger(trip, { groups: ['vide'], periodic: [period] }, 2, [pirogue('P1'), pirogue('P2')]),
  { configured: 2, active: 1, withRevenue: 0, fixed: 100 });
assert.equal(empty.groups[0].cash, 0);
assert.equal(empty.groups[0].perConfigured.values, null);
const poor = qualify('ECO14', ledger([...trip, ...sale], { initialCash: amount(0, 'FCFA') }), { cash: 5600, trips: 1, soldKg: 10 });
currency(poor.cashAlerts.find(row => row.day === 1 / 6).cash, -9400);
const explicit = { sales: amount('explicit', 'convention') };
const order = { id: 'vente', boatId: 'P1', quantityKg: 10, day: 1 };
assert.throws(() => ledger(sale, explicit, 2, undefined, [{ ...order, quantityKg: 10.1 }]), /Stock débarqué insuffisant/);
assert.throws(() => ledger(sale, explicit, 2, undefined, [order, order]), /double/);
assert.throws(() => ledger([sale[0], sale[0]]), /double/);
qualify('ECO15', ledger(sale, explicit, 2, undefined, [order]), { soldKg: 10, cash: 35000 });
evidence.ECO15.rejections = ['stock insuffisant', 'ordre en double', 'événement source en double'];

await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'fixtures.json'), JSON.stringify(evidence, null, 2));
console.log('ECO0 à ECO15 et variantes analytiques vérifiés.');
if (process.argv.includes('--fixtures')) process.exit(0);

const catalog = await read('web/packages/contracts/guiers-archive-catalog.json');
const reference = await read('web/apps/frontend/public/geography/guiers-native-pure.json');
const publicArchives = 'web/apps/frontend/public/build-guiers-7d-2-ui';
const reports = {};
const traces = new Map();
const evaluations = new Map();
const captureErrors = new Map();
function inspect(trace, physical, initial) {
  const started = performance.now();
  const rss = process.memoryUsage().rss;
  const result = evaluateEconomy(trace, parameters);
  const ms = performance.now() - started;
  const memoryDelta = process.memoryUsage().rss - rss;
  oracle(result);
  const mass = economicMassBalance(result, physical, initial);
  for (const row of mass) {
    assert.ok(row.aboardKg >= 0 && row.ashoreKg >= 0 && row.soldKg >= 0);
    numeric(row.redistributionResidualKg, 0);
    numeric(row.extendedResidualKg, row.nativeResidualKg);
  }
  assert.deepEqual(evaluateEconomy(trace, parameters), result);
  const payload = JSON.stringify(result);
  reports[trace.physical.id] = { physical: trace.physical, fleet: result.fleet, transactions: result.transactions.length,
    additionalModels: 0, additionalConnections: 0, additionalTransitions: 0, additionalMessages: 0,
    ms, memoryDelta, bytes: Buffer.byteLength(payload), sha256: sha(payload),
    maximumRedistributionResidualKg: Math.max(...mass.map(row => Math.abs(row.redistributionResidualKg))),
    maximumExtendedResidualKg: Math.max(...mass.map(row => Math.abs(row.extendedResidualKg))) };
  traces.set(trace.physical.id, trace);
  evaluations.set(trace.physical.id, result);
  return { result, mass };
}

await mkdir(resolve(out, 'evaluations'), { recursive: true });
const historical = 'build-graphe-8c-2/lac';
for (const name of ['reference', 'reference-trois-cycles', 'C2-J-retrait-et-reouverture', '7/ER0', '7/ER2', '7/ER3',
  '30/ER0', '30/ER2', '30/ER3', '60/ER3', '90/ER3']) {
  const bytes = await readFile(`${historical}/${name}.json`);
  const { result, status } = JSON.parse(bytes);
  const id = `8C2-${name.replace('/', '-')}`;
  if (!result?.recovery) { reports[id] = { status, recoveryUnavailable: true }; continue; }
  const physical = { ...result.series, recovery: result.recovery.series };
  const trace = economicTraceFromCoupled(result, sha(bytes), status, id);
  const report = inspect(trace, physical, result.series.mass[0]);
  await writeFile(resolve(out, 'evaluations', `${id}.json`), JSON.stringify(report));
}
for (const name of ['C2-K-refus-politique-B', 'C2-K-releve-interdite']) {
  const row = await read(`${historical}/${name}.json`);
  assert.ok(!row.result?.recovery);
  reports[`8C2-${name}`] = { status: row.status, recoveryUnavailable: true, transactions: 0 };
}
for (const entry of catalog.experiments.filter(row => ['strict', 'ecological'].includes(row.status))) {
  const bytes = await readFile(`${publicArchives}/${entry.id}.json`);
  assert.equal(sha(bytes), entry.bundleSha256);
  const bundle = JSON.parse(bytes);
  validateArchive(bundle, entry, catalog.engineSha256, catalog.partsSha256, reference);
  const trace = economicTraceFromArchive(bundle, entry);
  const physicalBefore = sha(JSON.stringify(bundle));
  const report = inspect(trace, bundle.native.coupled, bundle.native.coupled.mass[0]);
  assert.equal(sha(JSON.stringify(bundle)), physicalBefore);
  assert.equal(report.result.fleet.active, bundle.activity?.boats.filter(boat => boat.trips.length > 0).length ?? 0);
  captureErrors.set(entry.id, bundle.assessment.errors.catches);
  for (const [index, boat] of (bundle.activity?.boats ?? []).entries()) {
    const account = report.result.accounts.find(row => row.boatId === boat.id);
    numeric(account.distanceKm, boat.distanceKm);
    numeric(account.navigationHours, boat.navigationHours);
    numeric(account.recoveredKg, bundle.native.coupled.recovery.boatStock.at(index - bundle.activity.boats.length));
    assert.equal(account.trips, boat.trips.length);
  }
  await writeFile(resolve(out, 'evaluations', `${entry.id}.json`), JSON.stringify(report));
}

const scenarios = ['H-S0', 'H-S1', 'H-S2'];
const varied = { fishPrice: [500, 1500, 3000], fuelPrice: [500, 1000, 1500], fuelPerKm: [0.1, 0.35, 0.6],
  tripCost: [0, 1000, 2000], soldFraction: [0, 0.5, 1], fixed: [0, 500, 1500] };
const sensitivity = Object.fromEntries(Object.entries(varied).map(([field, values]) => [field, values.map(value => {
  const patch = field === 'fixed' ? { periodic: [{ ...period, firstDay: amount(1, 'j'), intervalDays: amount(1, 'j'),
    amount: amount(value, 'FCFA/échéance') }], periodicCoverage: amount(null, 'couverture'), equipmentCoverage: amount(null, 'couverture') }
    : { [field]: amount(value, parameters[field].unit) };
  return { value, scenarios: scenarios.map(id => ({ id, ...evaluateEconomy(traces.get(id), { ...parameters, ...patch }).fleet })) };
})]));
function threshold(numerator, denominator) { return denominator === 0 ? null : numerator / denominator; }
const thresholds = scenarios.flatMap((a, i) => scenarios.slice(i + 1).map(b => {
  const A = evaluations.get(a).fleet, B = evaluations.get(b).fleet;
  const deltaQ = B.soldKg - A.soldKg;
  const deltaD = B.distanceKm - A.distanceKm;
  const deltaOther = B.otherVariable - A.otherVariable;
  const kilometre = parameters.fuelPrice.value * parameters.fuelPerKm.value;
  const price = parameters.fishPrice.value;
  currency(B.margin - A.margin, price * deltaQ - kilometre * deltaD - deltaOther);
  const campaignErrorsKg = [captureErrors.get(a), captureErrors.get(b)];
  const empiricalMarginShiftFCFA = price * campaignErrorsKg.reduce((sum, value) => sum + value, 0);
  return { a, b, deltaQ, deltaD, deltaOther, marginDifference: B.margin - A.margin,
    fishPrice: threshold(kilometre * deltaD + deltaOther, deltaQ),
    distanceDifferenceKm: threshold(price * deltaQ - deltaOther, kilometre),
    soldDifferenceKg: threshold(kilometre * deltaD + deltaOther, price),
    empiricalCaptureStress: { campaignErrorsKg, empiricalMarginShiftFCFA,
      testedMarginFCFA: [B.margin - A.margin - empiricalMarginShiftFCFA, B.margin - A.margin + empiricalMarginShiftFCFA] },
    // Synthetic stresses, distinct from the observed error of the numerical campaigns.
    captureStress: [-0.1, -0.01, 0.01, 0.1].map(delta => ({ deltaKg: delta, marginDifference: B.margin - A.margin + price * delta })) };
}));

const localPerformance = [1, 10, 100].map(count => {
  const model = traces.get('H-reference');
  const local = { ...model, boats: [], trips: [], events: [], effort: [] };
  for (let i = 1; i <= count; i++) {
    const boatId = `B${i}`;
    local.boats.push(pirogue(boatId));
    for (const row of model.trips) local.trips.push({ ...row, boatId, id: `${boatId}/${row.id}` });
    for (const row of model.events) local.events.push({ ...row, boatId, tripId: `${boatId}/${row.tripId}` });
    for (const row of model.effort) local.effort.push({ ...row, boatId, tripId: `${boatId}/${row.tripId}` });
  }
  const started = performance.now(), memory = process.memoryUsage();
  const result = evaluateEconomy(local, parameters);
  const ms = performance.now() - started;
  const used = process.memoryUsage();
  oracle(result);
  return { count, ms, heapDelta: used.heapUsed - memory.heapUsed, rssDelta: used.rss - memory.rss,
    transactions: result.transactions.length, bytes: Buffer.byteLength(JSON.stringify(result)),
    additionalModels: 0, additionalConnections: 0, additionalTransitions: 0, additionalMessages: 0 };
});
await writeFile(resolve(out, 'campagnes.json'), JSON.stringify({ node: process.version, reports, sensitivity, thresholds, localPerformance }, null, 2));
console.log(`${Object.keys(reports).length} cas physiques traités. Preuves dans ${out}`);
