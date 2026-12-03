import assert from 'node:assert/strict';
import { protectionTimeline, reserveGeography, zoneTransfer } from '../../../web/packages/contracts/guiers-reserve-observations.ts';
import { close, directionalIntegral, massTolerance } from './indicators.mjs';
import { reference } from '../verify_experiment_8c.mjs';

export function qualifyFixtures(runNative) {
  assert.deepEqual(directionalIntegral(2, -2, 1), [0.5, 0.5]);
  assert.deepEqual(directionalIntegral(-1, 3, 2), [2.25, 0.25]);
  assert.deepEqual(directionalIntegral(0, 0, 1), [0, 0]);
  assert.deepEqual(directionalIntegral(1, 3, 2), [4, 0]);
  const cells = [{ id: 'A', areaKm2: 1, initialBiomassKg: 100 }, { id: 'B', areaKm2: 1, initialBiomassKg: 40 }];
  const schedule = [
    { cellIds: ['A'], startDay: 0, endDay: 1 }, { cellIds: ['A', 'B'], startDay: 0.5, endDay: 1.5 },
    { cellIds: ['B'], startDay: 2.5, endDay: null },
  ];
  const protection = protectionTimeline(cells, schedule, 2);
  assert.deepEqual(protection.rows.map(row => [row.day, row.areaKm2]), [[0, 1], [0.5, 2], [1, 2], [1.5, 0], [2, 0]]);
  assert.equal(protection.km2Day, 2.5);
  assert.equal(protection.proportion, 0.625);
  assert.equal(protectionTimeline(cells, [], 2).km2Day, 0);
  assert.equal(protectionTimeline(cells, [{ cellIds: ['A'], startDay: 0, endDay: null }], 2).km2Day, 2);
  const input = { schemaVersion: 1, endDay: 1, trips: [], netCount: 0, ecology: {
    cells, edges: [{ from: 0, to: 1, conductance: 0.1 }], shares: [], sampleStepDay: 0.1, quantumDensity: 0.001,
    observationDays: [0.2, 0.7],
  } };
  const raw = runNative(input);
  const series = raw.coupled;
  const area = reserveGeography(cells, input.ecology.edges, ['A']);
  const flipped = reserveGeography(cells, input.ecology.edges, ['B']);
  const independent = reference(input.ecology, [], series.dates);
  let approximation = 0;
  let maxResidualKg = 0;
  let maxQuadratureErrorKg = 0;
  let maxNativeErrorKg = 0;
  let maxOracleErrorKg = 0;
  for (const [i, day] of series.dates.entries()) {
    const exact = 30 * (1 - Math.exp(-0.2 * day));
    const stock = series.cells[12 * i];
    const transfer = zoneTransfer({ ...input.ecology, series }, i, area);
    const opposite = zoneTransfer({ ...input.ecology, series }, i, flipped);
    close(transfer.netKg, -opposite.netKg, 1e-12, 'antisymétrie');
    close(transfer.netKgDay, -opposite.netKgDay, 1e-12, 'orientation');
    assert.ok(transfer.netKgDay > 0);
    assert.equal(transfer.incomingKgDay, 0);
    assert.equal(series.mass[3 * i + 1], 0);
    assert.equal(series.cells[12 * i + 2], 0);
    assert.equal(series.cells[12 * i + 3], 0);
    if (i) approximation += directionalIntegral(series.flux[i - 1], series.flux[i], day - series.dates[i - 1])[0];
    maxResidualKg = Math.max(maxResidualKg, Math.abs(stock + transfer.netKg - 100));
    maxNativeErrorKg = Math.max(maxNativeErrorKg, Math.abs(exact - transfer.netKg));
    maxQuadratureErrorKg = Math.max(maxQuadratureErrorKg, Math.abs(exact - approximation));
    maxOracleErrorKg = Math.max(maxOracleErrorKg, Math.abs(exact - (100 - independent[i][0])));
  }
  close(maxResidualKg, 0, massTolerance(100), 'bilan analytique');
  close(maxNativeErrorKg, 0, 1e-4, 'intégrale native / analytique');
  close(maxQuadratureErrorKg, 0, 1e-3, 'quadrature / analytique');
  close(maxOracleErrorKg, 0, 1e-11, 'uniformisation / analytique');
  const zero = runNative({ ...input, ecology: { ...input.ecology,
    cells: cells.map(cell => ({ ...cell, initialBiomassKg: 40 })) } }).coupled;
  assert.ok(zero.flux.every(rate => rate === 0));
  return { input, series, protection, maxResidualKg, maxNativeErrorKg, maxQuadratureErrorKg, maxOracleErrorKg };
}
