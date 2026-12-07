import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { isolatedInput, qualifyHttp, qualifyNative, withRunner } from './verifier-11g.mjs';

export const earlyDay = 0.04813531056166123;
const equalWithin = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected} à ${tolerance} près`);
const advance = (send, day) => send('advanceUntil', { day, maxBags: 1_000_000 });
const cell = (area, density, growth = 0) => ({ areaKm2: area, initialBiomassKg: area * density,
  growthPerDay: growth, capacityDensityKgKm2: 100 });

export async function verifyAnalytical(runner) {
  const input = isolatedInput();
  input.trips = [];
  input.netCount = 0;
  const eco = input.ecology;
  eco.shares = [];
  eco.recovery.netBoats = [];
  const witnesses = {};
  const test = async (name, cells, edges, reference) => {
    eco.cells = cells;
    eco.edges = edges;
    await withRunner(runner, input, 7, async (send, rows) => {
      const read = ({ simulatedDay: day, frame }) => {
        const expected = reference(day);
        const observations = frame.ecologyObservations;
        assert.equal(observations.version, 1);
        const errors = expected.map((target, i) => {
          const state = observations.stateDensityKgKm2[i];
          equalWithin(state, frame.cells[6 * i] / cells[i].areaKm2, 1e-13);
          equalWithin(state, target, .01);
          equalWithin(frame.cells[6 * i + 1], target, .01);
          return Math.abs(state - target);
        });
        edges.forEach(({ from, to, conductance }, i) => {
          equalWithin(frame.fluxKgDay[i], conductance * (expected[from] - expected[to]), .001);
          equalWithin(frame.fluxKgDay[i], conductance * (frame.cells[6 * from + 1] - frame.cells[6 * to + 1]), 1e-12);
          equalWithin(observations.stateReconstructedFluxKgDay[i], conductance *
            (observations.stateDensityKgKm2[from] - observations.stateDensityKgKm2[to]), 1e-13);
        });
        equalWithin(frame.recovery[2], 0, 1e-7);
        return Math.max(...errors);
      };
      const errors = [read(rows[0])];
      for (const day of [.00001, earlyDay, 1, 7]) errors.push(read(await advance(send, day)));
      witnesses[name] = Math.max(...errors);
    });
  };
  await test('stockConstant', [cell(.4, 20)], [], () => [20]);
  await test('logistique', [cell(.4, 20, .1)], [], day => [100 / (1 + 4 * Math.exp(-.1 * day))]);
  const a = .47501662821590995;
  const b = .04;
  const g = .05;
  const mean = (20 * a + 5 * b) / (a + b);
  await test('diffusion', [cell(a, 20), cell(b, 5)], [{ from: 0, to: 1, conductance: g }], day => {
    const gradient = 15 * Math.exp(-g * (1 / a + 1 / b) * day);
    return [mean + b * gradient / (a + b), mean - a * gradient / (a + b)];
  });
  await test('petitePopulation', [cell(.000004256699646, 20, .1)], [], day => [100 / (1 + 4 * Math.exp(-.1 * day))]);
  return witnesses;
}

if (import.meta.main) {
  const [runner, api, evidence, sizes] = process.argv.slice(2);
  if (api) {
    const fingerprint = createHash('sha256').update(readFileSync(runner)).digest('hex');
    const results = [];
    for (const size of (sizes ?? '100').split(',').map(Number)) {
      const result = await qualifyHttp(api, fingerprint, size, { increment: '11G.1', earlyDay, replay: size <= 306 });
      results.push(result);
      console.log(JSON.stringify(result));
      writeFileSync(evidence, JSON.stringify(sizes ? results : results[0], null, 2));
    }
  } else {
    console.log(JSON.stringify({ native: await qualifyNative(runner),
      errorsAnalytiquesKgKm2: await verifyAnalytical(runner) }, null, 2));
  }
}
