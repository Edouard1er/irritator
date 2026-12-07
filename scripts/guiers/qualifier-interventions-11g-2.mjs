import assert from 'node:assert/strict';
import { isolatedInput, withRunner } from './verifier-11g.mjs';

const [runner] = process.argv.slice(2);
const at = day => ({ day, maxBags: 500_000 });
const change = (send, ...actions) => send('applyIntervention', { actions });
const close = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected} à ${tolerance} près`);

await withRunner(runner, isolatedInput(), 14, async send => {
  const active = await send('advanceUntil', at(2));
  assert.deepEqual(active.frame.immersedNets, [0]);
  const refused = await change(send, { kind: 'moveCycle', net: 0, fromDay: 1, startDay: 3 });
  assert.equal(refused.status, 'rejected');
  assert.deepEqual(refused.frame, active.frame);
  const moved = await change(send, { kind: 'moveCycle', net: 0, fromDay: 8, startDay: 9 });
  assert.equal(moved.status, 'accepted', moved.diagnostic);
  const extended = await change(send, { kind: 'extendCycle', net: 0, fromDay: 9, extraDay: 2 });
  assert.equal(extended.status, 'accepted', extended.diagnostic);
  assert.deepEqual(extended.futureCycles, [[0, 9, 13, 13, false]]);
  const stopped = await change(send, { kind: 'catchability', index: 0, value: 0 });
  assert.equal(stopped.status, 'accepted', stopped.diagnostic);
  assert.deepEqual(stopped.frame.immersedNets, [0]);
  close(stopped.frame.shares[1], 0, 1e-12);
  const seven = await send('advanceUntil', at(7));
  close(seven.frame.mass[1], active.frame.mass[1], 1e-10);
  const changed = await change(send, { kind: 'catchability', index: 0, value: .05 });
  assert.equal(changed.status, 'accepted', changed.diagnostic);
  const final = await send('advanceUntil', at(14));
  assert.deepEqual(final.operations, [[9, 0, 0], [13, 0, 2]]);
  const expected = 100 * Math.exp(-.05 * 1 - .10 * 4);
  close(final.frame.mass[0], expected, 1e-3);
  close(final.frame.mass[1], 100 - expected, 1e-3);
  close(final.frame.recovery[2], 0, 1e-7);
  console.log(JSON.stringify({ calendar: final.operations, stockKg: final.frame.mass[0], expected,
    captureKg: final.frame.mass[1], effortKmHours: final.frame.effectiveKmHours }));
});

const diffusion = isolatedInput();
diffusion.netCount = 0;
diffusion.trips = [];
diffusion.ecology.shares = [];
diffusion.ecology.recovery = { boatCount: 0, netBoats: [] };
diffusion.ecology.cells = [
  { areaKm2: 1, initialBiomassKg: 20, growthPerDay: 0, capacityDensityKgKm2: 100 },
  { areaKm2: 1, initialBiomassKg: 0, growthPerDay: 0, capacityDensityKgKm2: 100 },
];
diffusion.ecology.edges = [{ from: 0, to: 1, conductance: .1 }];
await withRunner(runner, diffusion, 7, async send => {
  const two = await send('advanceUntil', at(2));
  const stopped = await change(send, { kind: 'diffusionFactor', index: 0, value: 0 });
  assert.equal(stopped.status, 'accepted', stopped.diagnostic);
  close(stopped.frame.fluxKgDay[0], 0, 1e-12);
  const four = await send('advanceUntil', at(4));
  close(four.frame.cells[0], two.frame.cells[0], 1e-12);
  const restarted = await change(send, { kind: 'diffusionFactor', index: 0, value: 2 });
  assert.equal(restarted.status, 'accepted', restarted.diagnostic);
  const final = await send('advanceUntil', at(7));
  const expected = 10 + 10 * Math.exp(-.2*(2 + 2*3));
  close(final.frame.cells[0], expected, 1e-3);
  close(final.frame.mass[0], 20, 1e-7);
  close(final.frame.fluxKgDay[0], .2 * (final.frame.cells[1] - final.frame.cells[7]), 1e-12);
  console.log(JSON.stringify({ diffusionFactors: [1, 0, 2], stockKg: final.frame.cells[0], expected,
    massKg: final.frame.mass[0], fluxKgDay: final.frame.fluxKgDay[0] }));
});

const redistribution = isolatedInput();
redistribution.netCount = 2;
redistribution.trips = redistribution.trips.map(trip => ({ ...trip, net: trip.startDay <= 5 ? 1 : 0 }));
redistribution.ecology.cells.push({ ...redistribution.ecology.cells[0] });
redistribution.ecology.shares.push({ ...redistribution.ecology.shares[0], net: 1, cell: 1 });
redistribution.ecology.recovery.netBoats = [0, 0];
await withRunner(runner, redistribution, 14, async send => {
  const before = await send('advanceUntil', at(7));
  assert.deepEqual(before.operations, [[1, 1, 0], [3, 1, 1], [5, 1, 2]]);
  const changed = await change(send, { kind: 'redistributeCycle', net: 0, fromDay: 8, destinationNet: 1 });
  assert.equal(changed.status, 'accepted', changed.diagnostic);
  assert.deepEqual(changed.operations, []);
  assert.deepEqual(changed.frame.mass, before.frame.mass);
  const final = await send('advanceUntil', at(14));
  assert.deepEqual(final.operations, [[8, 1, 0], [10, 1, 1], [12, 1, 2]]);
  close(final.frame.cells[0], 100, 1e-12);
  close(final.frame.cells[6], 100 * Math.exp(-.05 * 8), 1e-3);
  close(final.frame.recovery[2], 0, 1e-7);
  console.log(JSON.stringify({ changedSector: final.operations, stocksKg: [final.frame.cells[0], final.frame.cells[6]],
    captureKg: final.frame.mass[1], balanceKg: final.frame.recovery[2] }));
});
