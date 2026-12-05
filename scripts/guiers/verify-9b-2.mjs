import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const sum = values => values.reduce((a, b) => a + b, 0);
export const sites = ['A', 'B'];
const policies = ['P0', 'P1', 'P2', 'P3'];
export function near(a, b, label) {
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-7, `${label}: ${a} != ${b}`);
}
function nativeRun(runner, request, timeout) {
  const process = spawnSync(runner, ['--guiers-coupled'], { input: JSON.stringify(request),
    encoding: 'utf8', timeout, maxBuffer: 16 * 1024 * 1024 });
  if (process.error) throw process.error;
  try {
    return { status: process.status, data: JSON.parse(process.stdout), stderr: process.stderr };
  } catch (cause) {
    throw new Error(`Runner arrêté (${process.status ?? process.signal}) · ${process.stderr || process.stdout}`, { cause });
  }
}

export function spatialBench(out, { reuseWitnesses = false, timeout = 240_000, retries = 0 } = {}) {
  const runner = resolve(out, 'runner', process.platform === 'win32' ? 'irritator-runner.exe' : 'irritator-runner');
  const save = (id, value) => writeFileSync(resolve(out, id + '.json'), JSON.stringify(value) + '\n');
  const launch = request => {
    for (let attempt = 0; ; attempt++) {
      try {
        return nativeRun(runner, request, timeout);
      } catch (error) {
        if (error.code !== 'ETIMEDOUT' || attempt >= retries) throw error;
        console.warn('Relance après dépassement du délai du processus natif.');
      }
    }
  };
  const witnesses = new Map();
  const witness = request => {
    if (!reuseWitnesses) return launch(request);
    const id = JSON.stringify(request);
    if (!witnesses.has(id)) witnesses.set(id, launch(request));
    return witnesses.get(id);
  };
  return { save, launch, witness, verify: (id, request, manual, destination, knowledge, select = choose) =>
    verify({ save, launch, witness }, id, request, manual, destination, knowledge, select) };
}

export function staticProgram(request, trips) {
  const { spatialChoice: _choice, ...staticRequest } = request;
  const indices = [...trips].sort((a, b) => a - b);
  return { ...staticRequest, trips: indices.map(i => request.trips[i]),
    economy: { ...request.economy, trips: indices.map((i, order) => ({ ...request.economy.trips[i], order })) } };
}

const tariff = { initial: 2000, price: 100, fraction: 1, fuelPrice: 100, rate: .5, hourly: false, tripCost: 10 };
export const terms = (day, policy = 'P2', options = {}) => ({ day, policy, habitual: 'B', expected: [3, 5],
  permitted: [true, true], netAvailable: [true, true], boatAvailable: true, ...options });

export function fixture(boats, { equivalent = false, captureRate = .1, haul = false } = {}) {
  const opportunities = [], trips = [], metadata = [];
  for (const [boat, { opportunities: series }] of boats.entries()) {
    for (const op of series) {
      const alternatives = sites.map((zone, i) => {
        const cycle = [];
        const distance = i === 0 || equivalent ? 1000 : 4000;
        for (const operation of haul ? [0, 1, 2] : [0, 2]) {
          cycle.push(trips.length);
          metadata.push({ boat, order: trips.length, baseReturn: true });
          trips.push({ startDay: op.day + operation / 2, speedKmh: 8,
            net: 2 * boat + i, operation, arrivalStage: 1, stages: [{ lengthM: distance }, { lengthM: distance }] });
        }
        return { zone, trips: cycle, expectedKg: op.expected[i], boatAvailable: op.boatAvailable,
          netAvailable: op.netAvailable[i], institutionalAllowed: op.permitted[i] };
      });
      opportunities.push({ id: `${boat}/${op.day}`, accountId: `P${boat + 1}`, boat, day: op.day,
        policy: op.policy, habitual: op.habitual, estimatesSource: 'Estimation synthétique déclarée', alternatives,
        ...(op.minimumCash === undefined ? {} : { minimumCash: op.minimumCash }) });
    }
  }
  return { schemaVersion: 1, endDay: 7, netCount: 2 * boats.length, trips,
    ecology: { quantumDensity: .01, sampleStepDay: .25,
      cells: [{ areaKm2: 1, initialBiomassKg: 16 }, { areaKm2: 1, initialBiomassKg: 24 }], edges: [],
      shares: Array.from({ length: 2 * boats.length }, (_, net) => ({ net, cell: net % 2, lengthKm: 1, beta: captureRate })),
      recovery: { boatCount: boats.length, netBoats: Array.from({ length: 2 * boats.length }, (_, i) => i >> 1) } },
    economy: { schemaVersion: 1, detailed: true, observationDays: [],
      tariffs: boats.map(b => ({ ...tariff, ...b.tariff })), trips: metadata },
    spatialChoice: { schemaVersion: 1, opportunities } };
}

export function route(trip) {
  let day = trip.startDay;
  const stages = trip.stages.map(s => {
    const from = day;
    day += 'lengthM' in s ? s.lengthM / (24000 * trip.speedKmh) : s.waitDay;
    return { day, distance: (s.lengthM ?? 0) / 1000, hours: s.lengthM === undefined ? 0 : (day - from) * 24 };
  });
  return { stages, finish: day, arrival: trip.arrivalStage === 0 ? trip.startDay : stages[trip.arrivalStage - 1].day };
}

function estimate(candidate, trips, price) {
  const length = trip => sum(trip.stages.map(s => (s.lengthM ?? 0) / 1000));
  const hours = trip => sum(trip.stages.map(s => (s.lengthM ?? 0) / (1000 * trip.speedKmh)));
  const program = candidate.trips.map(i => trips[i]);
  const distance = sum(program.map(length));
  const navigation = sum(program.map(hours));
  const cost = (price.fuelPrice * price.rate) * (price.hourly ? navigation : distance) + program.length * price.tripCost;
  const gain = candidate.expectedKg * price.fraction * price.price - cost;
  return { distance, navigation, cost, gain };
}

function choose(op, predictions) {
  const admissible = predictions.filter(p => p.admissible);
  if (op.policy === 'P0') return admissible.find(p => p.label === op.habitual)?.label ?? 'stay';
  if (op.policy === 'P1') return admissible.sort((a, b) => a.distance - b.distance)[0]?.label ?? 'stay';
  if (op.policy === 'P2') return admissible.sort((a, b) => b.kg - a.kg)[0]?.label ?? 'stay';
  const best = admissible.sort((a, b) => b.gain - a.gain)[0];
  return best?.gain > 0 ? best.label : 'stay';
}

function realizedTrip(trip, price, transfers) {
  const schedule = route(trip);
  const recovered = trip.operation === 0 ? 0 : transfers.get(JSON.stringify([schedule.arrival, trip.net]));
  assert.ok(Number.isFinite(recovered), 'Expected physical recovery');
  return { recovered, sold: recovered * price.fraction, received: recovered * price.fraction * price.price,
    debit: [price.tripCost, ...schedule.stages.filter(stage => stage.distance > 0)
      .map(stage => (price.hourly ? stage.hours : stage.distance) * price.rate * price.fuelPrice)] };
}

function verify({ save, launch, witness: launchWitness }, id, request, manual, destination, knowledge, select) {
  save(destination + id + '-requete', request);
  const run = launch(request);
  save(destination + id + '-natif', { request, ...run });
  assert.equal(run.status, 0, JSON.stringify(run.data.error));
  const { nativeSpatialChoice: space, nativeEconomy: ledger, coupled } = run.data;
  assert.equal(space.provenance, 'native-devs-spatial-choice-9b.2-v1');
  assert.equal(space.decisions.length, request.spatialChoice.opportunities.length);
  const transfers = new Map(coupled.recovery.transfers.map(([day, net, kg]) => [JSON.stringify([day, net]), kg]));
  const balances = request.economy.tariffs.map(t => ({
    cash: t.initial, expenses: 0, received: 0, recovered: 0, sold: 0, fuel: 0, other: 0,
  }));
  const selected = new Set(), expectedTransfers = new Set(), expectedPostings = new Map();
  const observedChoices = [];
  for (const [i, op] of request.spatialChoice.opportunities.entries()) {
    const price = request.economy.tariffs[op.boat];
    const account = balances[op.boat];
    const decision = space.decisions[i];
    assert.equal(decision.id, op.id);
    assert.equal(decision.accountId, op.accountId);
    assert.equal(decision.policy, op.policy);
    assert.equal(decision.habitual, op.habitual);
    assert.equal(decision.minimumCash, op.minimumCash ?? 0);
    if (!knowledge) assert.equal(decision.estimatesSource, op.estimatesSource);
    assert.equal(decision.day, op.day);
    assert.ok(decision.readMicrostep < decision.decisionMicrostep);
    near(decision.cashBefore, account.cash, 'Solde avant décision');
    const predictions = op.alternatives.map((a, index) => {
      const expectedKg = knowledge ? knowledge.read(op, a, decision, index) : a.expectedKg;
      const c = estimate({ ...a, expectedKg }, request.trips, price);
      const affordable = account.cash >= c.cost + (op.minimumCash ?? 0);
      const row = decision.alternatives[index];
      assert.equal(row.label, sites[index]);
      assert.equal(row.zone, a.zone);
      assert.deepEqual(row.trips, a.trips);
      if (knowledge) near(row.expectedKg, expectedKg, 'Poissons espérés');
      else assert.equal(row.expectedKg, expectedKg);
      assert.equal(row.boatAvailable, a.boatAvailable);
      assert.equal(row.netAvailable, a.netAvailable);
      assert.equal(row.institutionalAllowed, a.institutionalAllowed);
      assert.equal(row.anticipatedPrice, price.price);
      assert.equal(row.soldFraction, price.fraction);
      near(row.distanceKm, c.distance, 'Distance prévue');
      near(row.navigationHours, c.navigation, 'Heures prévues');
      near(row.estimatedCost, c.cost, 'Dépenses prévues');
      near(row.expectedGain, c.gain, 'Gain prévu');
      assert.equal(row.financiallyAllowed, affordable);
      return { ...c, label: sites[index], kg: expectedKg,
        admissible: affordable && a.institutionalAllowed && a.boatAvailable && a.netAvailable };
    });
    const expected = select(op, predictions, decision, request);
    observedChoices.push(expected);
    assert.equal(decision.selected, expected, id + ' · décision');
    const realized = { recovered: 0, sold: 0, received: 0, expenses: 0 };
    op.alternatives.forEach((a, alternative) => {
      const active = sites[alternative] === expected;
      assert.equal(decision.alternatives[alternative].activity, active ? 'activated' : 'cancelled');
      for (const j of a.trips) {
        const trip = request.trips[j];
        const costs = route(trip).stages.filter(s => s.distance > 0).length;
        expectedPostings.set(j, { branch: 2 * i + alternative, active,
          count: costs + 2 + Number(trip.operation !== 0) + (price.fraction > 0 ? 2 : 0) });
        if (!active) continue;
        selected.add(j);
        const lot = realizedTrip(trip, price, transfers);
        if (trip.operation !== 0) expectedTransfers.add(JSON.stringify([route(trip).arrival, trip.net]));
        account.recovered += lot.recovered;
        account.sold += lot.sold;
        account.received += lot.received;
        account.expenses += sum(lot.debit);
        account.other += price.tripCost;
        account.fuel += sum(lot.debit.slice(1));
        for (const cost of lot.debit) account.cash -= cost;
        account.cash += lot.received;
        realized.recovered += lot.recovered;
        realized.sold += lot.sold;
        realized.received += lot.received;
        realized.expenses += sum(lot.debit);
      }
    });
    decision.realized = realized;
    decision.cashAfter = account.cash;
    if (knowledge && expected !== 'stay') knowledge.complete(op, op.alternatives[sites.indexOf(expected)], realized);
  }
  knowledge?.finish?.(space.knowledge);
  if (manual) assert.deepEqual(observedChoices, manual);
  assert.deepEqual(new Set(transfers.keys()), expectedTransfers);
  const checkedPostings = new Set();
  for (const post of ledger.conditionalOperations) {
    assert.ok(!checkedPostings.has(post.id), post.id);
    checkedPostings.add(post.id);
    const trip = Number(post.id.split(':')[2]);
    const expected = expectedPostings.get(trip);
    assert.equal(post.opportunity, expected.branch);
    assert.ok(expected.active ? ['realized', 'realized-zero'].includes(post.status) : post.status === 'cancelled');
    expected.count--;
  }
  for (const row of expectedPostings.values()) assert.equal(row.count, 0);
  assert.deepEqual(new Set(run.data.emissions.map(row => row[1])), selected);
  assert.ok(ledger.transactions.every(tx => selected.has(tx.trip)));
  const zoneEffort = {}, zoneDistances = {}, cellEffort = {};
  const realizedTrips = [...selected].sort((a, b) => a - b);
  const index = new Map(realizedTrips.map((trip, i) => [trip, i]));
  const zoneByNet = new Map(request.spatialChoice.opportunities.flatMap(op => op.alternatives
    .map(a => [request.trips[a.trips[0]].net, a.zone])));
  const opened = new Map();
  for (const [day, net, port] of run.data.netEmissions) {
    if (port === 0) opened.set(net, day);
    if (port !== 2) continue;
    const hours = (day - opened.get(net)) * 24;
    opened.delete(net);
    for (const share of request.ecology.shares.filter(s => s.net === net)) {
      const zone = zoneByNet.get(net);
      zoneEffort[zone] = (zoneEffort[zone] ?? 0) + share.lengthKm * hours;
      cellEffort[share.cell] = (cellEffort[share.cell] ?? 0) + share.lengthKm * hours;
    }
  }
  assert.equal(opened.size, 0);
  for (const trip of realizedTrips) {
    const zone = zoneByNet.get(request.trips[trip].net);
    zoneDistances[zone] = (zoneDistances[zone] ?? 0) + sum(route(request.trips[trip]).stages.map(s => s.distance));
  }
  for (const [i, account] of balances.entries()) {
    const row = ledger.accounts[i];
    [account.recovered, 0, account.recovered - account.sold, account.sold, account.received,
      account.received, account.expenses, account.cash].forEach((n, j) => near(row[j], n, 'Compte final ' + ledger.columns[j]));
    near(row[7], request.economy.tariffs[i].initial + row[5] - row[6], 'Fermeture argent');
  }
  const witnessRequest = staticProgram(request, realizedTrips);
  const witness = launchWitness(witnessRequest);
  assert.equal(witness.status, 0, JSON.stringify(witness.data.error));
  assert.deepEqual(run.data.emissions.map(([day, trip, stage]) => [day, index.get(trip), stage]),
    witness.data.emissions.map(row => row.slice(0, 3)));
  assert.deepEqual(run.data.netEmissions.map(row => row.slice(0, 3)), witness.data.netEmissions.map(row => row.slice(0, 3)));
  for (const key of ['dates', 'cells', 'shares', 'flux', 'mass'])
    assert.deepEqual(coupled[key], witness.data.coupled[key], key);
  for (const key of ['transfers', 'netStock', 'boatStock', 'mass'])
    assert.deepEqual(coupled.recovery[key], witness.data.coupled.recovery[key], key);
  const postingValues = ({ source: _source, id: _id, ...tx }, trip) => ({ ...tx, trip });
  assert.deepEqual(ledger.transactions.map(tx => postingValues(tx, index.get(tx.trip))),
    witness.data.nativeEconomy.transactions.map(tx => postingValues(tx, tx.trip)));
  const initial = sum(request.ecology.cells.map(cell => cell.initialBiomassKg));
  const free = coupled.dates.map((day, i) => [day, coupled.mass[i * 3]]);
  const maxResidual = Math.max(...free.map(([, kg], i) =>
    Math.abs(kg + coupled.recovery.mass[i * 3] + coupled.recovery.mass[i * 3 + 1] - initial)));
  near(maxResidual, 0, 'Masse étendue');
  assert.ok(coupled.physicalSteps < 500_000 && run.data.maximumDateSteps <= 2_000);
  const metrics = { decisions: observedChoices, balances, zoneEffort, zoneDistances, cellEffort,
    initialBiomassKg: initial, finalBiomassKg: free.at(-1)[1], maxResidual, dates: free.length, free,
    performance: { constructionMs: run.data.economicConstructionMs, initializationMs: run.data.initializationMs,
      executionMs: run.data.executionMs, collectionMs: run.data.collectionMs + coupled.collectionMs + run.data.protocolCollectionMs,
      totalMs: run.data.nativeMs, choiceModels: space.models, choiceLinks: space.connections,
      economicModels: ledger.models, economicLinks: ledger.connections, physicalModels: coupled.models,
      physicalLinks: coupled.connections, maxMicrosteps: run.data.maximumDateSteps,
      steps: coupled.physicalSteps, witnessMs: witness.data.nativeMs } };
  if (space.knowledge) {
    metrics.performance.memoryModels = space.knowledge.models;
    metrics.performance.memoryLinks = space.knowledge.connections;
    metrics.learning = space.knowledge;
  }
  save(destination + id + '-bilan', { ...metrics, choices: space.decisions, witnessRequest });
  console.log(id, observedChoices.join(' '), `${metrics.performance.totalMs.toFixed(1)} ms`);
  return metrics;
}

async function main() {
const out = resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'build-graphe-9b-2');
const { save, launch, verify } = spatialBench(out);
for (const dir of ['fixtures-9b-2', 'lac-9b-2']) mkdirSync(resolve(out, dir), { recursive: true });
const fixtures = {};
function qualify(id, series, expected, options) {
  fixtures[id] = verify(id, fixture(series, options), expected, 'fixtures-9b-2/');
}
const one = (series, price) => [{ opportunities: series, tariff: price }];
for (const [i, policy] of policies.entries())
  qualify('choix-' + policy, one([terms(.25, policy)]), ['B', 'A', 'B', 'A'].slice(i, i + 1));
qualify('interdiction-P0', one([terms(.25, 'P0', { permitted: [true, false] })]), ['stay']);
qualify('interdiction-P2', one([terms(.25, 'P2', { permitted: [true, false] })]), ['A']);
qualify('argent-egalite', one([terms(.25)], { initial: 220 }), ['A'], { captureRate: 0 });
qualify('argent-flottant-inferieur', one([terms(.25)], { initial: 220 - 2 ** -45 }), ['stay']);
qualify('reserve', one([terms(.25, 'P2', { minimumCash: 1 })], { initial: 220 }), ['stay']);
qualify('materiel', one([terms(.25, 'P2', { netAvailable: [true, false] })]), ['A']);
qualify('pirogue-indisponible', one([terms(.25, 'P1', { boatAvailable: false })]), ['stay']);
for (const policy of policies.slice(1))
  qualify('egalite-' + policy, one([terms(.25, policy, { expected: [3, 3] })]), ['A'], { equivalent: true });
qualify('gain-nul', one([terms(.25, 'P3', { expected: [2, 0] })], { price: 110 }), ['stay']);
qualify('gain-negatif', one([terms(.25, 'P3', { expected: [0, 0] })]), ['stay']);
qualify('releve-horaire', one([terms(.25, 'P1')], { hourly: true, rate: 5, fraction: .5 }), ['A'], { haul: true });
qualify('successions', one([
  terms(.25), terms(2.25, 'P0', { permitted: [false, false] }), terms(4.25),
], { initial: 1300 }), ['B', 'stay', 'A']);
qualify('vente-avant-choix', one([
  terms(.25, 'P0', { habitual: 'A' }), terms(2.25),
], { initial: 830, price: 1000, fraction: .5 }), ['A', 'B']);
qualify('heterogenes', [
  { opportunities: [terms(.25, 'P2', { expected: [9, 2] })], tariff: { initial: 300 } },
  { opportunities: [terms(.25, 'P2', { expected: [1, 7] })], tariff: { initial: 2000, fraction: .5 } },
], ['A', 'B']);
assert.ok(Math.abs(fixtures['choix-P2'].balances[0].recovered - 5) > 1e-7);
const invalid = fixture(one([terms(.25)]));
invalid.spatialChoice.opportunities[0].alternatives[0].trips.pop();
const rejected = launch(invalid);
assert.notEqual(rejected.status, 0);
assert.match(JSON.stringify(rejected.data.error), /complete, autonomous cycle/);
save('fixtures-9b-2/invalide', { request: invalid, ...rejected });
const detailed = fixture(one([terms(.25, 'P3')]));
const compact = launch({ ...detailed, economy: { ...detailed.economy, detailed: false } });
const reference = launch(detailed);
assert.equal(compact.status, 0);
assert.equal(reference.status, 0);
assert.deepEqual(compact.data.nativeSpatialChoice, reference.data.nativeSpatialChoice);
assert.deepEqual(compact.data.nativeEconomy.accounts, reference.data.nativeEconomy.accounts);
assert.deepEqual(compact.data.nativeEconomy.conditionalOperations, reference.data.nativeEconomy.conditionalOperations);
assert.ok(!Object.hasOwn(compact.data.nativeEconomy, 'transactions'));
save('fixtures-9b-2/synthetique', compact.data);
save('fixtures-9b-2/qualification', fixtures);

if (!process.argv.includes('--fixtures-only')) {
  const service = file => import(pathToFileURL(resolve(out, 'api/apps/api/src/services', file + '.js')));
  const { planSpatialChoice } = await service('guiers-spatial-choice');
  const { planCoupled } = await service('guiers-coupled');
  const { fishingCatalog } = await service('guiers-fishing');
  const lake = {};
  for (const count of [1, 2, 5]) {
    const configuration = { schemaVersion: 1, nativeRecovery: true, betaKmPerDay: .05, sampleStepDay: .25 };
    const template = planCoupled({ ...configuration, preset: 'S0', repeatCycles: count === 5 ? 1 : 2 }).fishing.request;
    const boats = template.boats.slice(0, count);
    const nets = template.nets.slice(0, count);
    const geometry = fishingCatalog.geometries.find(g => g.id === 'G2');
    const program = { ...template, nets: [...nets, ...nets.map(n => ({ ...n, id: n.id + '-b', geometryId: geometry.id }))],
      boats: boats.map(boat => ({ ...boat, trips: [...boat.trips,
        ...boat.trips.map(trip => ({ ...trip, id: trip.id + '-b', netId: trip.netId + '-b', destination: geometry.siteId }))] })) };
    const accounts = Object.fromEntries(boats.map(({ id }, i) => [id, {
      initialCash: [130_000, 70_000, 40_000, 20_000, 8_000][i], fishPrice: 1500, fuelPrice: 1000,
      fuel: { mode: 'distance', rate: .22 }, otherPerTrip: 1000, soldFraction: .75,
    }]));
    for (const policy of policies) {
      const forecasts = boats.flatMap(({ id, trips }, i) => trips.filter(t => t.operation === 'deploy').map(t => ({
        boatId: id, day: t.timing.startDay, policy, habitual: i % 2 === 0 ? 'B' : 'A',
        boatAvailable: true, estimatesSource: 'Hypothèses synthétiques 9B.2, kg par cycle',
        alternatives: [12 + i, 12.5 + i].map(expectedKg => ({ expectedKg, netAvailable: true, institutionalAllowed: true })),
      })));
      const { nativeRequest } = planSpatialChoice({ ...configuration, program }, ['Z1', 'Z2'], forecasts, accounts);
      const id = `${count}-${policy}`;
      lake[id] = verify(id, nativeRequest, undefined, 'lac-9b-2/');
      if (count === 1 && policy === 'P2') {
        const { default: assets } = await import('../../web/packages/contracts/guiers-native-reference.json', { with: { type: 'json' } });
        const cell = geometry.portions.find(p => p.cellId)?.cellId;
        const reserve = { schemaVersion: 1, partsSha256: assets.partsSha256, reserves: [{
          id: 'fermeture-z2', name: 'Fermeture expérimentale Z2', cellIds: [cell],
          startDay: 0, endDay: 2, policy: 'fishing', pattern: 'diagonal', status: 'experimental', provenance: 'fixture 9B.2',
        }] };
        const restricted = planSpatialChoice({ ...configuration, program: { ...program, reserves: reserve } },
          ['Z1', 'Z2'], forecasts, accounts).nativeRequest;
        assert.equal(restricted.spatialChoice.opportunities[0].alternatives[1].institutionalAllowed, false);
        assert.equal(restricted.spatialChoice.opportunities[1].alternatives[1].institutionalAllowed, true);
        verify('fermeture-temporaire', restricted, ['A', 'B'], 'lac-9b-2/');
      }
    }
    save('lac-9b-2/qualification', lake);
  }
}
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) await main();
