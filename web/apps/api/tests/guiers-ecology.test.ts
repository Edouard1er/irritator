import assert from 'node:assert/strict';
import test from 'node:test';
import pure from '../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import { biomassInKg, ecologyZones, historicalInitialKg, prepareEcology, rateInDays, viablab,
  type EcologyRequest, type EcologyResult } from '../../../packages/contracts/guiers-ecology.js';
import { buildApp } from '../src/app.js';
import { readConfig } from '../src/config/index.js';
import { parseEcologyRequest } from '../src/services/guiers-ecology.js';
import { makeFishingPreset } from '../../../packages/contracts/guiers-fishing.js';
import geography from '../../../packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { fishingCatalog } from '../src/services/guiers-fishing.js';

const historical: EcologyRequest = { schemaVersion: 1, endDay: 7, sampleStepDay: 1, betaKmPerDay: 0.05,
  ecology: { profile: 'historical', biomassKg: historicalInitialKg, distribution: { mode: 'historical' },
    capacity: { mode: 'density', value: 100 }, growthPerDay: 0.1, diffusionFactor: 1,
    mechanisms: { growth: true, diffusion: true, fishing: false } } };
const h = historical.ecology;
const populations = pure.populations;

test('H uses wet areas and preserves historical stocks, including small components', () => {
  const reference = prepareEcology(h, populations);
  assert.deepEqual(reference.cells.map(cell => cell.initialBiomassKg), populations.map(cell => cell.initialBiomassKg));
  assert.equal(reference.totalKg, historicalInitialKg);
  const uniform = prepareEcology({ ...h, biomassKg: biomassInKg(3, 't'), distribution: { mode: 'uniform' },
    capacity: { mode: 'total', value: 20_000 } }, populations);
  assert.ok(Math.abs(uniform.totalKg - 3000) < 1e-9);
  assert.ok(Math.abs(uniform.capacityKg - 20_000) < 1e-9);
  assert.ok(uniform.maximumDensity - uniform.minimumDensity < 1e-12);
  assert.notEqual(uniform.cells[0]!.initialBiomassKg, uniform.cells[1]!.initialBiomassKg);
  assert.equal(rateInDays(0.9, 'year'), viablab.ratePerYear / 365);
  assert.equal(rateInDays(0.1, 'day'), 0.1);
});

test('zones, deterministic order and manually weighted populations', () => {
  for (const mode of ['north', 'center', 'south'] as const) for (const fraction of [0.8, 1]) {
    const state = prepareEcology({ ...h, distribution: { mode, fraction } }, populations);
    const { northMaxY, southMinY } = ecologyZones;
    const total = state.cells.reduce((sum, cell, i) => {
      const { y } = populations[i]!.position;
      const zone = y <= northMaxY ? 'north' : y >= southMinY ? 'south' : 'center';
      return sum + (zone === mode ? cell.initialBiomassKg : 0);
    }, 0);
    assert.ok(Math.abs(total - h.biomassKg * fraction) < 1e-9);
  }
  const random = { ...h, distribution: { mode: 'random', seed: 12 } as const };
  assert.equal(prepareEcology(random, populations).canonicalState, prepareEcology(random, [...populations].reverse()).canonicalState);
  assert.notEqual(prepareEcology(random, populations).canonicalState,
    prepareEcology({ ...random, distribution: { mode: 'random', seed: 13 } }, populations).canonicalState);
  const manual = { ...h, distribution: { mode: 'manual', weights: { C0000: 2, C0001: 1 } } as const };
  const state = prepareEcology(manual, populations);
  assert.equal(state.empty, 447);
  assert.ok(Math.abs(state.cells[0]!.density / state.cells[1]!.density - 2) < 1e-12);
  assert.equal(prepareEcology({ ...manual, biomassKg: 0, distribution: { mode: 'manual', weights: {} } }, populations).empty, 449);
  assert.throws(() => prepareEcology({ ...manual, distribution: { mode: 'manual', weights: {} } }, populations), /poids positif/);
  assert.throws(() => prepareEcology({ ...manual, distribution: { mode: 'manual', weights: { C9999: 0 } } }, populations), /inconnue/);
  assert.throws(() => prepareEcology({ ...manual, distribution: { mode: 'manual', weights: { C0000: -1 } } }, populations), /hors limites/);
  for (const biomassKg of [-1, NaN, Infinity])
    assert.throws(() => parseEcologyRequest({ ...historical, ecology: { ...h, biomassKg } }), /hors limites/);
});

test('large explicit meshes retain the initial mass and capacity tolerance', () => {
  const areaKm2 = .00249992;
  const cells = Array.from({ length: 50_000 }, (_, index) => ({
    id: `wet-${index}`, areaKm2, initialBiomassKg: 0, position: { y: 200 },
  }));
  const initial = prepareEcology({ ...h, profile: 'custom', biomassKg: 2200, distribution: { mode: 'uniform' } },
    cells, { geometrySha256: 'synthetic-geometry', graphSha256: 'synthetic-fine-graph' });
  assert.ok(Math.abs(initial.totalKg - 2200) < 1e-9);
  assert.ok(Math.abs(initial.capacityKg - areaKm2 * cells.length * 100) < 1e-9);
});

test('TCP 11C serves native biological production, preserves historical diffusion-fishing and rejects unsupported scale', async t => {
  const app = buildApp(readConfig());
  t.after(() => app.close());
  const address = await app.listen({ port: 0, host: '127.0.0.1' });
  async function submit(route: string, payload: unknown) {
    return fetch(address + '/api/v2/' + route + '/run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
  }
  const noFleet = await submit('guiers-ecology', historical);
  assert.equal(noFleet.status, 200, await noFleet.clone().text());
  const result: EcologyResult = await noFleet.json();
  assert.equal(result.parameters.growthPerDay, 0.1);
  assert.equal(result.provenance.reactionIntegral, 'native-reaction-polynomial-integral');
  assert.equal(result.activity.boats.length, 0);
  assert.ok(result.series.productionTotalKg.at(-1)! > 2000);
  assert.ok(result.diagnostics.maximumMassResidualKg < 1e-8);
  const fishing = { growth: false, diffusion: true, fishing: true };
  const ecology = await submit('guiers-ecology', { ...historical, preset: 'S0', ecology: { ...h, mechanisms: fishing } });
  const legacy = await submit('guiers-coupled', { schemaVersion: 1, sampleStepDay: 1, preset: 'S0',
    betaKmPerDay: 0.05, nativeRecovery: true });
  assert.equal(ecology.status, 200, await ecology.clone().text());
  assert.equal(legacy.status, 200, await legacy.clone().text());
  const actual: EcologyResult = await ecology.json();
  const expected = await legacy.json();
  for (const key of ['cells', 'dates', 'flux', 'shares', 'mass'] as const)
    assert.deepEqual(actual.series[key], expected.series[key]);
  assert.deepEqual(actual.activity.effort, expected.activity.effort);
  assert.deepEqual(actual.recovery?.series, expected.recovery.series);
  assert.ok(actual.series.productionTotalKg.every(value => value === 0));
  const program = makeFishingPreset(fishingCatalog, 'reference');
  const geometry = fishingCatalog.geometries.find(item => item.id === program.nets[0]!.geometryId)!;
  const reserveCell = geometry.portions.find(portion => portion.cellId)?.cellId;
  assert.ok(reserveCell);
  const withReserve = (cellId: string) => ({ ...historical,
    ecology: { ...h, mechanisms: { ...fishing, growth: true } },
    program: { ...program, reserves: { schemaVersion: 1, partsSha256: geography.partsSha256, reserves: [{
      id: 'reserve-11c', name: 'Réserve témoin', provenance: 'Recette 11C', status: 'experimental',
      cellIds: [cellId], startDay: 0, endDay: null, pattern: 'diagonal', policy: 'fishing',
    }] } },
  });
  const allowed = await submit('guiers-ecology', withReserve('C0000'));
  assert.equal(allowed.status, 200, await allowed.clone().text());
  const protectedRun: EcologyResult = await allowed.json();
  assert.ok(protectedRun.activity.reserves);
  assert.ok(protectedRun.recovery?.transfers.some(item => item.quantityKg > 0));
  const forbidden = await submit('guiers-ecology', withReserve(reserveCell));
  assert.equal(forbidden.status, 422, await forbidden.clone().text());
  assert.match(await forbidden.text(), /ACTIVE_RESERVE/);
  const unsupported = await submit('guiers-ecology', { ...historical, ecology: { ...h, profile: 'custom', biomassKg: 1e6 } });
  assert.equal(unsupported.status, 422);
  assert.match(await unsupported.text(), /NUMERICAL_DOMAIN/);
});
