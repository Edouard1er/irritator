import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { effortAt } from '../../web/build-guiers-7d-2-ui-api/packages/contracts/guiers-fishing.js';
import { reserveGeography, zoneTransfer } from '../../web/build-guiers-7d-2-ui-api/packages/contracts/guiers-reserve-observations.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sources = join(root, 'build-graphe-7d-2-f');
const out = join(root, 'build-graphe-7d-2-ui');
const data = join(root, 'web/apps/frontend/public/build-guiers-7d-2-ui');
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const manifest = await json(join(out, 'manifeste.json'));
const proofs = {};
const extremes = { smallNonzero: 0, zero: 0, negative: 0 };

for (const entry of manifest.experiments) {
  if (entry.status !== 'strict' && entry.status !== 'ecological') continue;
  const bytes = await readFile(join(data, entry.id + '.json'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.bundleSha256);
  const packageData = JSON.parse(bytes);
  const native = await json(join(sources, entry.source, 'native.json'));
  assert.deepEqual(packageData.native, native);
  assert.deepEqual(packageData.request, await json(join(sources, entry.source, 'native-request.json')));
  const { cells, edges, shares } = packageData.request.ecology;
  const { dates, productionKg, mass, recovery, productionTotalKg } = native.coupled;
  const csv = (await readFile(join(sources, entry.source, 'series.csv'), 'utf8')).trim().split(/\r?\n/);
  const columns = csv.shift().split(',');
  assert.deepEqual(columns.slice(0, 9), ['jour', 'libre_kg', 'production_kg', 'capture_kg', 'retenu_kg',
    'recupere_kg', 'bilan_kg', 'effort_km', 'effort_km_h']);
  assert.equal(csv.length, dates.length);
  const errors = { productionKg: 0, effortKmHours: 0, threeStocksKg: 0 };
  for (const [i, line] of csv.entries()) {
    const [day, free, production, captured, retained, recovered, residual, , effort] = line.split(',').map(Number);
    assert.deepEqual([day, free, captured, retained, recovered], [
      dates[i], mass[i * 3], mass[i * 3 + 1], recovery.mass[i * 3], recovery.mass[i * 3 + 1],
    ], entry.id);
    assert.equal(residual, recovery.mass[i * 3 + 2]);
    const productionCells = productionKg.slice(i * cells.length, (i + 1) * cells.length);
    const total = productionCells.reduce((sum, cell) => sum + cell, 0);
    errors.productionKg = Math.max(errors.productionKg, Math.abs(production - productionTotalKg[i]), Math.abs(total - production));
    const uiEffort = effortAt(packageData.activity?.effort.lake ?? [], day).cumulativeKmHours;
    errors.effortKmHours = Math.max(errors.effortKmHours, Math.abs(effort - uiEffort));
    errors.threeStocksKg = Math.max(errors.threeStocksKg, Math.abs(free + retained + recovered - productionTotalKg[i] - mass[0]));
    for (const value of [...productionCells, ...native.coupled.flux.slice(i * edges.length, (i + 1) * edges.length)]) {
      if (value === 0) extremes.zero++;
      else if (Math.abs(value) < 1e-7) extremes.smallNonzero++;
      if (value < 0) extremes.negative++;
    }
  }
  assert.ok(errors.productionKg <= 1e-8 && errors.effortKmHours <= 1e-8 && errors.threeStocksKg <= 1e-8, entry.id);
  const reserveIndicators = {};
  for (const row of packageData.program?.reserves?.reserves ?? []) {
    const geography = reserveGeography(cells, edges, row.cellIds);
    const frame = dates.length - 1;
    const indicators = zoneTransfer({ cells, edges, series: native.coupled }, frame, geography);
    const offset = frame * edges.length;
    const outward = geography.boundary.reduce((sum, { edge, sign }) => sum + sign * native.coupled.edgeIntegralsKg[offset + edge], 0);
    assert.ok(Math.abs(indicators.netKg - outward) <= 1e-8);
    const qualified = packageData.assessment.geography[row.id];
    if (qualified) assert.ok(Math.abs(qualified.finalOutwardDiffusionKg - outward) <= 1e-8);
    reserveIndicators[row.id] = { areaKm2: geography.areaKm2, ...indicators };
  }
  for (const [day, net, quantity] of recovery.transfers) {
    const frame = dates.indexOf(day);
    assert.ok(frame > 0);
    assert.equal(recovery.netStock[frame * packageData.request.netCount + net], 0);
    assert.ok(quantity >= 0);
  }
  proofs[entry.id] = {
    dates: dates.length, populationValues: native.coupled.cells.length, fluxValues: native.coupled.flux.length,
    shareCount: shares.length, transferCount: recovery.transfers.length, errors, reserveIndicators,
  };
}
assert.ok(extremes.zero > 0 && extremes.negative > 0 && extremes.smallNonzero > 0);
await writeFile(process.argv[2] ?? join(out, 'concordance-native.json'), JSON.stringify({ experiments: proofs, extremes }, null, 2));
console.log(Object.keys(proofs).length + ' expériences concordantes avec les JSON et CSV natifs.');
