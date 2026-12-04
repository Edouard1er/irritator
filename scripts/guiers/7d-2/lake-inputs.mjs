import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [app, archive, output] = process.argv.slice(2).map(path => resolve(path));
const compiled = new URL('../../../', pathToFileURL(app));
const { planCoupled, parseCoupledRequest } = await import(new URL('apps/api/src/services/guiers-coupled.js', compiled));
const { navigationGraph } = await import(new URL('apps/api/src/services/guiers-mobility.js', compiled));
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const readArchive = name => read(resolve(archive, `${name}.json`));
const qualification = await readArchive('qualification');
const ecosystem = await read('build-graphe-7d-1-q/campagne/p1/lac/H-rd-100/request.json');
const historical = await readArchive('reference');
const checks = {};
assert.equal(historical.status, 200);
assert.deepEqual([navigationGraph.nodes.length, navigationGraph.edges.length], [1468, 1480]);
const cases = [];
const plan = request => planCoupled(parseCoupledRequest({ ...request, nativeRecovery: true, sampleStepDay: 1 }));

function append(name, input, options = {}) {
  const { ecology, ...calendar } = input.nativeRequest;
  const { reserves } = input.fishing.request;
  assert.deepEqual([ecology.cells.length, ecology.edges.length], [449, 679]);
  const previous = new Map(ecosystem.populations.map(cell => [cell.id, cell]));
  const index = new Map(ecology.cells.map((cell, i) => [cell.id, i]));
  const members = { north: [], south: [] };
  const cells = ecology.cells.map(({ id, areaKm2, initialBiomassKg }, i) => {
    const known = previous.get(id);
    assert.equal(areaKm2, known.areaKm2);
    assert.ok(Math.abs(initialBiomassKg - known.initialBiomassKg) <= 1e-12);
    members[initialBiomassKg / areaKm2 > 12 ? 'north' : 'south'].push(i);
    return { id, areaKm2, initialBiomassKg, growthPerDay: options.withoutGrowth ? 0 : known.growthPerDay,
      capacityDensityKgKm2: known.capacityDensityKgKm2 };
  });
  const edgeById = new Map(ecosystem.edges.map(edge => [edge.id, edge]));
  for (const edge of ecology.edges) {
    const known = edgeById.get(edge.id);
    assert.equal(edge.conductance, known.conductanceKm2PerDay);
    assert.deepEqual([cells[edge.from].id, cells[edge.to].id].sort(), [known.sourceId, known.targetId].sort());
  }
  const closed = reserves?.reserves.map(({ id, cellIds, ...period }) => {
    const indices = cellIds.map(id => {
      assert.ok(index.has(id));
      return index.get(id);
    });
    members[id] = indices;
    return { id, indices, ...period };
  }) ?? [];
  if (closed.length) members.union = [...new Set(closed.flatMap(period => period.indices))].sort((a, b) => a - b);
  const request = { ...calendar, profile: 'P1-7D.2', ecology: { ...ecology, cells, quantumDensity: .0005 } };
  if (options.withoutDiffusion) request.ecology.edges = [];
  if (options.withoutFishing) {
    request.trips = [];
    request.netCount = 0;
    request.endDay = options.days;
    request.ecology.observationDays = [];
    request.ecology.shares = [];
    request.ecology.recovery = { boatCount: 0, netBoats: [] };
  }
  cases.push({ name, request, options, zones: members, closed, program: input.fishing.request });
}

const common = plan(historical.request);
for (const days of [1, 7, 30, 60, 90, 100]) {
  append(`H-diffusion-${days}`, common, { family: 'diffusion', days, withoutFishing: true, withoutGrowth: true });
  append(`H-croissance-${days}`, common, { family: 'croissance', days, withoutFishing: true, withoutDiffusion: true });
  append(`H-rd-${days}`, common, { family: 'rd', days, withoutFishing: true });
}
const reopening = await readArchive('C2-J-retrait-et-reouverture');
const limited = { ...reopening.request.program, endDay: 1,
  boats: reopening.request.program.boats.map(boat => ({ ...boat, trips: boat.trips.filter(
    trip => !trip.id.endsWith('-reouverture')) })) };
delete limited.reserves;
const short = plan({ ...reopening.request, program: limited });
const reserve = reopening.request.program.reserves;
const shortReserve = plan({ ...reopening.request, program: { ...limited, reserves: { ...reserve,
  reserves: reserve.reserves.map(zone => ({ ...zone, endDay: null })) } } });
const shortReserveB = plan({ ...reopening.request, program: { ...limited, reserves: { ...reserve,
  reserves: reserve.reserves.map(zone => ({ ...zone, startDay: 0.95, endDay: null, policy: 'fishing-and-navigation' })) } } });
assert.deepEqual(short.nativeRequest.trips, shortReserve.nativeRequest.trips);
assert.deepEqual(short.nativeRequest.trips, shortReserveB.nativeRequest.trips);
append('H-reference-courte', short, { family: 'H-reference-courte' });
append('H-reference-courte-r0', short, { family: 'H-reference-courte-r0', withoutGrowth: true });
append('H-reference-courte-reserve', shortReserve, { family: 'H-reference-courte-reserve', pair: 'H-reference-courte' });
append('H-reference-courte-reserve-B', shortReserveB, { family: 'H-reference-courte-reserve-B', pair: 'H-reference-courte' });
async function historicalProgram(name, source, family = name) {
  const proof = await readArchive(source);
  assert.equal(proof.status, 200, source);
  const prepared = plan(proof.request);
  const withReserve = prepared.fishing.request.reserves?.reserves.length;
  append(name, prepared, { family });
  append(`${name}-r0`, prepared, { family: `${family}-r0`, withoutGrowth: true });
  if (withReserve) {
    const conforming = { ...prepared.fishing.request };
    delete conforming.reserves;
    const unrestricted = plan({ ...proof.request, program: conforming });
    assert.deepEqual(prepared.nativeRequest.trips, unrestricted.nativeRequest.trips);
    append(`${name}-sans-reserve`, unrestricted, { family: `${family}-sans-reserve`, pair: name });
  }
}
await historicalProgram('H-reference', 'reference');
for (const name of ['S0', 'S1', 'S2']) await historicalProgram(`H-${name}`, `7/${name}`);
await historicalProgram('H-trois-cycles', 'reference-trois-cycles');
for (const days of [7, 30, 60, 90]) {
  for (const name of ['ER0', 'ER2', 'ER3', 'ER8-redistribution'])
    await historicalProgram(`H-${name}-${days}`, `${days}/${name}`, name);
}
await historicalProgram('H-reouverture', 'C2-J-retrait-et-reouverture');
for (const name of ['C2-K-refus-politique-B', 'C2-K-releve-interdite', '7/rejet-programme-incompatible']) {
  const rejected = await readArchive(name);
  assert.equal(rejected.status, 422);
  try {
    plan(rejected.request);
    assert.fail(`Expected a reserve rejection for ${name}`);
  } catch (error) {
    assert.equal(error.code, 'ACTIVE_RESERVE');
    checks[name] = { request: rejected.request, error: { code: error.code, message: error.message } };
  }
}
await mkdir(output, { recursive: true });
for (const entry of cases) await writeFile(resolve(output, `${entry.name}.json`), JSON.stringify(entry) + '\n');
await writeFile(resolve(output, 'index.json'), JSON.stringify({ cases: cases.map(({ name, options }) => ({ name, ...options })),
  reserveRejections: checks, historicalEngineSha256: qualification.engineSha256 }, null, 2) + '\n');
