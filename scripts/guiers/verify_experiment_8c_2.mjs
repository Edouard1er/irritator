import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compare } from './verify_experiment_8c.mjs';

const [runner, output] = process.argv.slice(2).map(path => resolve(path));
assert.ok(runner && output, 'Usage: node verify_experiment_8c_2.mjs RUNNER OUTPUT');
mkdirSync(output, { recursive: true });
const save = (name, object) => writeFileSync(resolve(output, `${name}.json`), JSON.stringify(object) + '\n');
const cell = (areaKm2 = 1, initialBiomassKg = 20 * areaKm2) => ({ areaKm2, initialBiomassKg });
const share = (net, cell, lengthKm, beta = 0.05) => ({ net, cell, lengthKm, beta });
const trip = (net, operation, startDay, delay) => ({ net, operation, startDay,
  stages: delay === undefined ? [] : [{ waitDay: delay }], arrivalStage: delay === undefined ? 0 : 1, speedKmh: 6 });
const fixture = (shares, trips, { cells = [cell()], netBoats = [0], boatCount = 1, endDay = 1,
  sampleStepDay = 0.05, observationDays } = {}) => ({ schemaVersion: 1, endDay, netCount: netBoats.length, trips,
  ecology: { cells, edges: [], shares, sampleStepDay, quantumDensity: 0.001, observationDays,
    recovery: { boatCount, netBoats } } });
const gear = [share(0, 0, 2)];
const deploy = trip(0, 0, 0);
const haul = trip(0, 1, 0.375, 0.125); // use native queue arrival, at exactly 0.5 j
const remove = trip(0, 2, 1);
const analytic = fixture(gear, [deploy, haul, remove], { endDay: 1.25 });
const fixtures = {
  analytic,
  'A-no-effort': fixture(gear, []),
  'B-no-haul': fixture(gear, [deploy]),
  'C-haul': fixture(gear, [deploy, haul]),
  'D-remove': fixture(gear, [deploy, haul, remove], { endDay: 1.25 }),
  'E-multiple-hauls': fixture(gear, [deploy, trip(0, 1, 0.125), haul, trip(0, 1, 0.75), remove]),
  'F-shared-population': fixture([share(0, 0, 0.8, 0.07), share(1, 0, 1.2, 0.09)],
    [deploy, trip(1, 0, 0), haul, trip(1, 2, 0.5), remove], { netBoats: [0, 0] }),
  'G-shared-net': fixture([share(0, 0, 0.8), share(0, 1, 0.7), share(0, 2, 0.5)], [deploy, haul, remove],
    { cells: [cell(), cell(0.5), cell(2)] }),
  'H-cycles': fixture(gear, [deploy, haul, remove, trip(0, 0, 1.125), trip(0, 1, 1.625), trip(0, 2, 2.125)],
    { endDay: 2.25 }),
  'I-simultaneous': fixture([...gear, share(1, 0, 1), share(2, 0, 0.5), share(3, 0, 0.5)],
    [deploy, trip(1, 0, 0), trip(0, 1, 0.001 / 3), trip(1, 2, 0.001 / 3), trip(2, 0, 0.001 / 3),
      trip(3, 0, 0.001 / 3), trip(0, 2, 0.5), trip(2, 2, 0.5), trip(3, 2, 0.5)],
    { netBoats: [0, 0, 1, 1], boatCount: 2 }),
  // Full reserve validation is exercised separately through HTTP. Here the
  // accepted native programme meets the closure and reopening observations.
  'J-boundaries': fixture(gear, [deploy, trip(0, 2, 0.25), trip(0, 0, 0.75), remove],
    { observationDays: [0.25, 0.75] }),
  'L-zero': fixture([share(0, 0, 2, 0)], [deploy, haul, trip(0, 1, 0.75), remove]),
  'L-empty-net': fixture([], [deploy, haul, remove]),
  'L-tiny': fixture([share(0, 0, 2, 1e-17)], [deploy, haul, remove]),
  'L-close': fixture(gear, [deploy, haul, trip(0, 1, 0.5000000000000001), remove]),
  'L-large-close': fixture([share(0, 0, 100, 0.5)], [deploy, haul, trip(0, 1, 0.5000000000000001), remove],
    { cells: [cell(1e4, 1e8)] }),
};

function launch(request) {
  const run = spawnSync(runner, ['--guiers-coupled'], { input: JSON.stringify(request), encoding: 'utf8',
    maxBuffer: 8 * 1024 ** 2, timeout: 60000 });
  if (run.error) throw run.error;
  return { status: run.status, bytes: Buffer.byteLength(run.stdout), value: JSON.parse(run.stdout) };
}

const sum = values => values.reduce((acc, value) => acc + value, 0);
const close = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance,
  `${label}: ${actual} vs ${expected} ± ${tolerance}`);
const frame = (rows, index, width) => rows.slice(index * width, (index + 1) * width);

function qualify(name, request) {
  const run = launch(request);
  save(name, { request, ...run });
  assert.equal(run.status, 0, `${name}: ${JSON.stringify(run.value.error)}`);
  const { coupled, emissions, netEmissions } = run.value;
  const baselineRequest = structuredClone(request);
  delete baselineRequest.ecology.recovery;
  const baseline = launch(baselineRequest);
  assert.equal(baseline.status, 0);
  assert.deepEqual(emissions, baseline.value.emissions);
  assert.deepEqual(netEmissions, baseline.value.netEmissions);
  for (const key of ['dates', 'cells', 'shares', 'flux', 'mass'])
    assert.deepEqual(coupled[key], baseline.value.coupled[key], `${name} · ${key}`);
  const { dates, mass, recovery } = coupled;
  const { boatCount, netBoats } = request.ecology.recovery;
  const { shares, cells } = request.ecology;
  const initial = sum(cells.map(cell => cell.initialBiomassKg));
  const tolerance = 1e-9 + 1e-11 * initial;
  const oracle = compare(request.ecology, run.value);
  assert.ok(oracle.trajectoryQualified && oracle.local <= tolerance, JSON.stringify(oracle));
  const operations = netEmissions.filter(([, , operation]) => operation !== 0);
  assert.deepEqual(recovery.transfers.map(row => row.slice(0, 2)), operations.map(row => row.slice(0, 2)));
  const debits = netBoats.map(() => 0);
  const lastCapture = netBoats.map(() => 0);
  const credits = Array(boatCount).fill(0);
  let cursor = 0;
  let maximumTransferErrorKg = 0;
  let maximumBeforeAfterResidualKg = 0;
  for (const [i, day] of dates.entries()) {
    const total = netBoats.map(() => 0);
    shares.forEach((share, j) => { total[share.net] += coupled.shares[3 * (i * shares.length + j) + 2]; });
    const [free, caught] = frame(mass, i, 3);
    while (recovery.transfers[cursor]?.[0] === day) {
      const [, net, kg] = recovery.transfers[cursor++];
      const expected = total[net] - lastCapture[net];
      maximumTransferErrorKg = Math.max(maximumTransferErrorKg, Math.abs(kg - expected));
      assert.ok(kg >= 0);
      close(kg, expected, 1e-12 + 8 * Number.EPSILON * total[net], 'native transfer');
      const residual = () => free + caught - sum(debits) + sum(credits) - initial;
      const before = residual();
      debits[net] += kg;
      credits[netBoats[net]] += kg;
      const after = residual();
      close(before, 0, tolerance, 'left balance');
      close(after, 0, tolerance, 'right balance');
      maximumBeforeAfterResidualKg = Math.max(maximumBeforeAfterResidualKg, Math.abs(before), Math.abs(after));
      lastCapture[net] = total[net];
    }
    const retained = frame(recovery.netStock, i, netBoats.length);
    const recovered = frame(recovery.boatStock, i, boatCount);
    const [netMass, boatMass, residual] = frame(recovery.mass, i, 3);
    retained.forEach((kg, j) => {
      assert.ok(kg >= 0);
      close(kg, total[j] - debits[j], 1e-12 + 8 * Number.EPSILON * total[j], 'retained');
    });
    recovered.forEach((kg, j) => {
      assert.ok(kg >= 0);
      close(kg, credits[j], 1e-12 + 8 * Number.EPSILON * kg, 'recipient');
    });
    close(netMass, sum(retained), tolerance, 'net total');
    close(boatMass, sum(recovered), tolerance, 'boat total');
    close(caught, netMass + boatMass, tolerance, 'capture decomposition');
    close(residual, 0, tolerance, 'three-stock residual');
  }
  assert.equal(cursor, recovery.transfers.length);
  return { coupled, summary: { transfers: recovery.transfers, maximumTransferErrorKg, maximumBeforeAfterResidualKg,
    finalStocks: frame(recovery.mass, dates.length - 1, 3), oracle, modelCount: recovery.modelCount,
    connectionCount: recovery.connectionCount, protocolSteps: recovery.protocolSteps,
    extraSteps: coupled.physicalSteps - baseline.value.coupled.physicalSteps,
    extraMessages: coupled.messages - baseline.value.coupled.messages,
    maximumInventoryRoundoffKg: recovery.maximumInventoryRoundoffKg, bytes: run.bytes } };
}

const summary = {};
for (const [name, request] of Object.entries(fixtures)) {
  const { coupled, summary: result } = qualify(name, request);
  summary[name] = result;
  if (name === 'analytic') {
    const i = coupled.dates.indexOf(0.5), j = coupled.dates.indexOf(1);
    const b = day => 20 * Math.exp(-0.1 * day);
    for (const [frame, day, transfer] of [[i, 0.5, 20 - b(0.5)], [j, 1, b(0.5) - b(1)]]) {
      close(coupled.mass[3 * frame], b(day), 0.01, 'analytical free stock');
      close(result.transfers.find(row => row[0] === day)[2], transfer, 0.01, 'analytical transfer');
      assert.equal(coupled.recovery.netStock[frame], 0);
    }
    assert.equal(coupled.shares[3 * i], 2);
    assert.equal(coupled.shares[3 * j], 0);
    assert.equal(coupled.mass.at(-3), coupled.mass[3 * j]);
  }
  if (name === 'A-no-effort') assert.deepEqual(new Set(coupled.recovery.mass), new Set([0]));
  if (name === 'B-no-haul') assert.ok(result.finalStocks[0] > 0 && result.finalStocks[1] === 0);
  if (name === 'C-haul') assert.ok(result.finalStocks[0] > 0 && result.finalStocks[1] > 0);
  if (name === 'L-tiny') assert.ok(result.transfers.every(([, , kg]) => kg > 0 && kg < 1e-14));
  if (name === 'L-large-close') {
    assert.ok(result.transfers[0][2] > 1e5);
    assert.ok(result.transfers[1][2] < 1e-9);
  }
  if (name === 'L-zero') assert.ok(result.transfers.every(([, , kg]) => kg === 0));
  if (name === 'J-boundaries') assert.equal(coupled.recovery.boatStock[coupled.dates.indexOf(0.25)],
    coupled.recovery.boatStock[coupled.dates.indexOf(0.75)]);
  console.log(name, JSON.stringify(result));
}

const rejections = {
  'K-haul-dry': fixture(gear, [haul]),
  'K-double-removal': fixture(gear, [deploy, trip(0, 2, 0.5), remove]),
  'K-simultaneous-same-net': fixture(gear, [deploy, haul, trip(0, 2, 0.5)]),
  'historical-J': fixture([share(0, 0, 0.001)], [deploy], { cells: [cell(0.000004256699646)] }),
};
for (const [name, request] of Object.entries(rejections)) {
  const run = launch(request);
  save(name, { request, ...run });
  assert.notEqual(run.status, 0);
  assert.equal(run.value.error?.code, name === 'historical-J' ? 'NUMERICAL_DOMAIN' : 'INVALID_MODEL');
  assert.ok(!run.value.coupled);
  summary[name] = run.value.error;
}

const regular = launch(analytic).value.coupled;
const finer = launch({ ...analytic, ecology: { ...analytic.ecology, sampleStepDay: 0.025 } }).value.coupled;
assert.deepEqual(regular.recovery.transfers, finer.recovery.transfers);
regular.dates.forEach((day, i) => {
  const j = finer.dates.indexOf(day);
  assert.ok(j >= 0);
  assert.deepEqual(frame(regular.recovery.mass, i, 3), frame(finer.recovery.mass, j, 3));
});
assert.deepEqual(regular.recovery, launch(analytic).value.coupled.recovery);
const simultaneous = fixtures['I-simultaneous'];
const reordered = launch({ ...simultaneous, trips: simultaneous.trips.toReversed() }).value.coupled;
const original = launch(simultaneous).value.coupled;
for (const key of ['dates', 'cells', 'shares', 'flux', 'mass']) assert.deepEqual(original[key], reordered[key]);
assert.deepEqual(original.recovery, reordered.recovery);
summary.replay = { commonDates: regular.dates.length, equal: true, simultaneousTripOrderIndependent: true };
save('qualification', summary);
