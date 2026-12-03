import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compare } from '../verify_experiment_8c.mjs';
import { run } from './runner.mjs';

const [native, historical, api, fixturesOut, historicalLake, historicalReserves, output] = process.argv.slice(2).map(path => resolve(path));
assert.ok(output, 'Usage: lake.mjs NATIVE P0 API_APP FIXTURE_RESULTS P4_LAKE REPLAY_RESERVES OUTPUT');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const fixtures = read(join(fixturesOut, 'qualification.json'));
for (const letter of 'ABCDEFGH') {
  const rows = Object.entries(fixtures).filter(([name]) => name.startsWith(`N2-${letter}-`) && name.endsWith('-0.02') && !name.endsWith('J65-0.02'));
  assert.ok(rows.length && rows.every(([, row]) => row.trajectory === true), `Fixture group ${letter} is not qualified`);
}
assert.equal(read(join(fixturesOut, 'N2-H-calendar.json')).code, 0);

mkdirSync(output, { recursive: true });
const save = (key, data) => writeFileSync(join(output, `${key}.json`), JSON.stringify(data) + '\n');
const compiled = new URL('../../../', pathToFileURL(api));
const { planCoupled, parseCoupledRequest } = await import(new URL('apps/api/src/services/guiers-coupled.js', compiled));
const { fishingCatalog } = await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { navigationGraph } = await import(new URL('apps/api/src/services/guiers-mobility.js', compiled));
const { makeFishingPreset } = await import(new URL('packages/contracts/guiers-fishing.js', compiled));
const { reserveOverlaps } = await import(new URL('packages/contracts/guiers-reserves.js', compiled));
const { default: target } = await import(new URL('packages/contracts/guiers-native-reference.json', compiled), { with: { type: 'json' } });
const previous = read(join(historicalLake, 'qualification.json'));
const cases = new Map(Object.keys(previous).filter(name => name !== 'reserve' && previous[name].status === 200)
  .map(name => [name, { config: read(join(historicalLake, `${name}-request.json`)) }]));
const g1 = fishingCatalog.geometries.find(row => row.id === 'G1');
const g2 = fishingCatalog.geometries.find(row => row.id === 'G2');
const siteCell = geometry => navigationGraph.nodes.find(node => node.id === navigationGraph.sites.find(site => site.id === geometry.siteId).nodeId).cellId;
const portion = geometry => geometry.portions.find(row => row.cellId && row.lengthKm > 0 && row.cellId !== siteCell(geometry)).cellId;
const reserve = (id, cellId, startDay, endDay) => ({ id, name: id, cellIds: [cellId], startDay, endDay,
  policy: 'fishing', pattern: 'diagonal', provenance: 'HydroLAKES H', status: 'experimental' });
const short = (geometryId, origin, startHour = 6, immersionHours = 4) =>
  makeFishingPreset(fishingCatalog, 'reference', { geometryId, origin, startHour, immersionHours, haulHour: 0 });
const before = short('G1', 'X1');
const original = planCoupled(parseCoupledRequest({ schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: 0.25, program: before }));
const originalNative = run(historical, ['--guiers-coupled'], original.nativeRequest);
assert.equal(originalNative.code, 0);
const [deploy, remove] = originalNative.value.netEmissions.map(([day]) => day);
const rest = { ...before, endDay: 70, nets: [], boats: before.boats.map(boat => ({ ...boat, trips: [] })) };
for (const [name, program, reserves] of [
  ['reserve-Z2-activite-Z1', before, [reserve('Z2-temporaire', portion(g2), 0.3, 1.123)]],
  ['reserve-Z1-redistribution-Z2', short('G2', 'X3', 6, 24), [reserve('Z1-permanente', portion(g1), 0, null)]],
  ['reserve-pose-reouverture', before, [reserve('pose-reouverture', portion(g1), 0, deploy)]],
  ['reserve-retrait-fermeture', before, [reserve('retrait-fermeture', portion(g1), remove, null)]],
  ['reserve-repos-30-60', rest, [reserve('mois', portion(g1), 1, 31), reserve('deux-mois', siteCell(g1), 2, 62)]],
]) {
  const request = { schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: name.includes('repos') ? 1 : 0.25,
    program: { ...program, reserves: { schemaVersion: 1, partsSha256: target.partsSha256, reserves } } };
  cases.set(name, { config: planCoupled(parseCoupledRequest(request)).nativeRequest, reserves });
}
const r8 = read(join(historicalReserves, 'R8-two-cells.json'));
cases.set('reserve-R8-deux-cellules', { config: r8.input, checkR8: true });

function verifyReserve(config, data, reserves) {
  const { dates, cells } = data;
  for (const [frame, day] of dates.entries()) {
    const blocked = new Set(reserves.filter(row => reserveOverlaps(row, day, day, true)).flatMap(row => row.cellIds));
    for (const [i, cell] of config.ecology.cells.entries()) {
      if (!blocked.has(cell.id)) continue;
      const offset = 6 * (frame * config.ecology.cells.length + i);
      assert.equal(cells[offset + 2], 0);
      assert.equal(cells[offset + 3], 0);
    }
  }
}

function commonGrid(config, a, b) {
  let maximum = 0;
  const sizes = { cells: config.ecology.cells.length * 6, mass: 3, shares: config.ecology.shares.length * 3,
    flux: config.ecology.edges.length };
  const indices = new Map(b.dates.map((date, i) => [date, i]));
  let count = 0;
  for (const [i, day] of a.dates.entries()) {
    const j = indices.get(day);
    if (j === undefined) continue;
    ++count;
    for (const [key, size] of Object.entries(sizes))
      for (let k = 0; k < size; ++k) maximum = Math.max(maximum, Math.abs(a[key][size * i + k] - b[key][size * j + k]));
  }
  return { count, maximum };
}

const summary = {};
for (const [name, { config, reserves = [], checkR8 }] of cases) {
  const p0 = run(historical, ['--guiers-coupled'], config);
  assert.equal(p0.code, 0, p0.diagnostic || p0.value?.error?.message);
  const { nativeMs, collectionMs, coupled: p0Series, netEmissions } = p0.value;
  const row = { horizon: config.endDay, cells: config.ecology.cells.length, edges: config.ecology.edges.length,
    operations: netEmissions.length, P0: { nativeMs, collectionMs, bytes: p0.bytes, steps: p0Series.physicalSteps,
      transitions: p0Series.transitions, messages: p0Series.messages, finalCatch: p0Series.mass.at(-2) },
    ...(previous[name]?.P4 ? { P4: previous[name].P4 } : {}), profiles: {} };
  save(`${name}-input`, config);
  for (const courant of (checkR8 ? [0.04, 0.02, 0.01] : [0.04, 0.02])) {
    const result = run(native, [], { ...config, courant }, 180_000);
    const candidate = result.value;
    const measured = { status: candidate?.status ?? 'runner-failure', metrics: candidate?.metrics, bytes: result.bytes,
      finalDate: candidate?.finalDate, diagnostic: result.diagnostic || undefined };
    row.profiles[courant] = measured;
    save(`${name}-${courant}`, result);
    if (result.code === 0) {
      try {
        assert.deepEqual(candidate.netEmissions, netEmissions.map(row => row.slice(0, 3)));
        assert.deepEqual(candidate.emissions, p0.value.emissions.map(row => row.slice(0, 3)));
        const { metrics, coupled } = candidate;
        assert.ok(metrics.steps <= 500_000 && metrics.calls <= 500_000 && metrics.maxCallsAtDate <= 2_000 && metrics.wallMs <= 180_000);
        assert.ok(metrics.maxCourant <= courant && metrics.minStock >= 0 && (metrics.minServedRate ?? 0) >= 0);
        const initial = config.ecology.cells.reduce((sum, cell) => sum + cell.initialBiomassKg, 0);
        measured.balance = metrics.massResidual <= initial * 1e-11 && metrics.ownLocalScaledResidual <= 1e-11 &&
          metrics.ownScaledStepResidual <= 1e-11 && metrics.componentScaledResidual <= 1e-11;
        measured.comparison = compare(config.ecology, candidate);
        measured.finalCatch = coupled.mass.at(-2);
        measured.finalBiomass = coupled.mass.at(-3);
        verifyReserve(config, coupled, reserves);
        if (checkR8) {
          const n = config.ecology.cells.length;
          for (const day of config.ecology.observationDays) {
            const frame = coupled.dates.indexOf(day);
            assert.ok(frame >= 0);
            assert.equal(coupled.cells[6 * frame * n + 2], 0);
            assert.equal(coupled.cells[6 * frame * n + 3], 0);
          }
        }
        if (courant === 0.04 && name === 'reference') {
          const fine = structuredClone(config);
          fine.ecology.sampleStepDay /= 2;
          const other = run(native, [], { ...fine, courant }, 180_000);
          assert.equal(other.code, 0);
          measured.grid = commonGrid(config, coupled, other.value.coupled);
          assert.ok(measured.grid.count === coupled.dates.length && measured.grid.maximum <= 1e-12);
        }
        measured.qualified = measured.balance && measured.comparison.trajectoryQualified;
      } catch (error) {
        measured.qualified = false;
        measured.failure = error.message;
      }
    }
    console.log(name, courant, measured.status, measured.qualified, measured.metrics?.steps, measured.failure ?? '');
    summary[name] = row;
    save('qualification', summary);
  }
}
const rejectedCases = Object.entries(summary).filter(([, row]) => !Object.values(row.profiles).some(profile => profile.qualified));
assert.deepEqual(rejectedCases.map(([name]) => name), [], 'Each lake case needs at least one qualifying profile');
