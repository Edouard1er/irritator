import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import graph from '../../web/packages/contracts/guiers-navigation.json' with { type: 'json' };
import parameters from '../../web/packages/contracts/guiers-economy-example.json' with { type: 'json' };
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';

const [runner, api, build, output] = process.argv.slice(2);
assert.ok(runner && api && build && output, 'Syntaxe : runner URL_API dossier_api_compile preuve.json');
const contract = name => import(pathToFileURL(resolve(build, 'packages/contracts', name + '.js')).href);
const { assignCampaignPorts, canonicalCampaignJson } = await contract('guiers-campaign');
const { economicTraceFromCoupled, economicMassBalance } = await contract('guiers-economy-trace');
const { evaluateEconomy } = await contract('guiers-economy');
const { validateEconomicParameters } = await contract('guiers-economy-parameters');
const hash = value => createHash('sha256').update(value).digest('hex');
const runnerSha256 = hash(readFileSync(runner));
const lake = JSON.parse(readFileSync(new URL('../../web/apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson', import.meta.url)));
const references = await fetch(`${api}/api/v2/guiers-ecology/references`).then(reply => reply.json());
const sites = new Map(graph.sites.map(site => [site.id, site]));
const edges = new Map(graph.edges.map(edge => [edge.id, edge]));
const alias = { id: 'P-23125668-e928-4cc3-a367-60a4a1202bf8', name: 'Accès témoin X2', type: 'both',
  coordinates: sites.get('X2').coordinates, accessSiteId: 'X2', status: 'confirmed', source: 'field',
  evidence: 'Coordonnées synthétiques de la recette', village: null, precisionM: null,
  createdAt: '2026-12-08T00:00:00.000Z', updatedAt: '2026-12-08T00:00:00.000Z' };
const resolveSite = id => id === alias.id ? alias.accessSiteId : id;
const common = site => ({ mode: 'common', site });
const personalized = { mode: 'personalized' };
const random = { mode: 'random', candidates: ['X1', 'X3', alias.id], seed: 42 };
const ports = boats => boats.map(boat => [boat.id, boat.startSite, boat.returnSite]);
const near = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`);
const evidence = { runnerSha256, modes: {}, native: {}, invalid: {} };
const save = () => writeFileSync(output, JSON.stringify(evidence, null, 2) + '\n');

function input(boarding, landing, resolution = 'H-1000', cycles = 1) {
  const value = scenario(10, cycles, { strategy: { mode: 'manual' } });
  const reference = references.find(row => row.id === resolution);
  assert.ok(reference);
  Object.assign(value.target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  value.target.reference = { id: resolution, graphSha256: reference.graphSha256, quantumDensityKgKm2: .001,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } };
  const rules = structuredClone({ boarding, landing });
  Object.assign(value.configuration, { ports: [structuredClone(alias)], portAssignments: rules });
  value.configuration.boats = value.configuration.boats.map((boat, i) => assignCampaignPorts({
    ...boat, id: `P${String(i + 1).padStart(3, '0')}`, speedKmh: 16,
    startSite: ['X1', alias.id, 'X3'][i % 3], returnSite: ['X3', 'X1', alias.id][i % 3],
    cycles: boat.cycles.map((cycle, j) => ({ ...cycle, geometryId: (i + j) % 2 ? 'G2' : 'G1',
      ...(j ? { departure: { restHours: 4 } } : {}) })),
  }, rules));
  return value;
}

async function post(path, value, status = 200) {
  const reply = await request(api, `guiers-campaign/${path}`, value);
  assert.equal(reply.status, status, JSON.stringify(reply.json.error));
  return reply;
}

function checkProgram(value, preview) {
  assert.deepEqual(ports(preview.document.configuration.boats), ports(value.configuration.boats));
  for (const [i, boat] of preview.program.boats.entries()) {
    const expected = value.configuration.boats[i];
    assert.equal(boat.initialSite, resolveSite(expected.startSite));
    let origin = boat.initialSite;
    for (const [j, cycle] of expected.cycles.entries()) {
      const assignment = preview.assignments.find(row => row.boatId === boat.id && row.cycleId === cycle.id);
      const trips = boat.trips.filter(trip => trip.netId === assignment.nativeNetId);
      assert.equal(trips[0].origin, origin);
      assert.equal(trips[0].boardingSite, cycle.boardingSite ? resolveSite(cycle.boardingSite) : undefined);
      origin = resolveSite(cycle.landingSite ?? expected.returnSite);
      assert.equal(trips.at(-1).returnSite, origin);
      assert.ok(assignment.operations.every(operation => operation.route.length > 0 || operation.distanceKm === 0));
      if (j) assert.equal(trips[0].origin, boat.trips[boat.trips.indexOf(trips[0]) - 1].returnSite);
    }
  }
}

// Compare the emitted route to the polygon boundary independently of the network portions.
const rings = lake.geometry.type === 'Polygon' ? [lake.geometry.coordinates] : lake.geometry.coordinates;
const boundary = rings.flatMap(polygon => polygon.flatMap(ring => ring.slice(1).map((b, i) => [ring[i], b])));
function inside([x, y], ring) {
  let count = 0;
  for (const [i, [bx, by]] of ring.slice(1).entries()) {
    const [ax, ay] = ring[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) count++;
  }
  return count % 2 === 1;
}
const cross = ([ax, ay], [bx, by]) => ax * by - ay * bx;
const delta = ([ax, ay], [bx, by]) => [ax - bx, ay - by];
function waterSegment(origin, end) {
  const step = delta(end, origin);
  const intersections = [0, 1];
  for (const [a, b] of boundary) {
    const shore = delta(b, a);
    const denom = cross(step, shore);
    if (!denom) continue;
    const offset = delta(a, origin);
    const t = cross(offset, shore) / denom;
    const u = cross(offset, step) / denom;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) intersections.push(t);
  }
  intersections.sort((a, b) => a - b);
  return intersections.slice(1).every((t, i) => {
    const midpoint = origin.map((coordinate, j) => coordinate + (t + intersections[i]) / 2 * step[j]);
    return rings.some(([outer, ...holes]) => inside(midpoint, outer) && !holes.some(hole => inside(midpoint, hole)));
  });
}

const wetEdges = new Set();
function checkNative(value, preview, run) {
  assert.equal(run.runnerSha256, runnerSha256);
  const science = checkCampaign(preview, run);
  const { result } = run;
  const trace = economicTraceFromCoupled(result, run.nativeSha256, 'completed', result.runId, 'campaign-ports');
  const economy = evaluateEconomy(trace, validateEconomicParameters(parameters), result.activity.endDay);
  const balances = economicMassBalance(economy, { ...result.series, recovery: result.recovery.series }, value.target.ecology.biomassKg);
  const maxEconomicResidualKg = Math.max(...balances.map(row => Math.abs(row.extendedResidualKg)));
  assert.ok(maxEconomicResidualKg < 1e-8);
  const landed = economy.transactions.filter(row => row.type === 'landing' && row.quantity > 0);
  near(landed.reduce((sum, row) => sum + row.quantity, 0), science.recovered);
  const byBoat = {};
  assert.deepEqual(result.activity.boats.map(boat => boat.id), value.configuration.boats.map(boat => boat.id));
  for (const [i, boat] of result.activity.boats.entries()) {
    const expected = value.configuration.boats[i];
    assert.equal(boat.initialSite, resolveSite(expected.startSite));
    let lastNode = sites.get(boat.initialSite).nodeId;
    let lastDay = 0;
    let distance = 0;
    let navigationHours = 0;
    for (const trip of boat.trips) {
      const planned = preview.assignments.flatMap(row => row.operations).find(row => row.tripId === trip.tripId);
      assert.ok(trip.startDay >= lastDay - 1e-8);
      assert.equal(trip.events.find(event => event.kind === 'departure').nodeId, lastNode);
      assert.deepEqual(trip.segments.map(({ edgeId, reversed }) => ({ edgeId, reversed })), planned.route);
      let metres = 0;
      for (const { edgeId, reversed } of trip.segments) {
        const edge = edges.get(edgeId);
        assert.ok(edge?.portions?.length && edge.portions.every(portion => portion.cellId));
        if (!wetEdges.has(edgeId)) {
          assert.ok(edge.coordinates.slice(1).every((end, j) => waterSegment(edge.coordinates[j], end)), edgeId);
          wetEdges.add(edgeId);
        }
        assert.equal(reversed ? edge.to : edge.from, lastNode);
        lastNode = reversed ? edge.from : edge.to;
        metres += edge.lengthM;
      }
      const finish = trip.events.find(event => event.kind === 'finish');
      assert.equal(finish.nodeId, lastNode);
      assert.equal(lastNode, sites.get(trip.returnSite ?? (trip.roundTrip ? trip.origin : trip.destination))?.nodeId);
      near(finish.day, planned.finishDay);
      near(trip.lengthM, metres, 1e-6);
      near(trip.navigationHours, metres / 1000 / expected.speedKmh);
      distance += metres / 1000;
      navigationHours += trip.navigationHours;
      lastDay = finish.day;
    }
    near(boat.distanceKm, distance);
    near(boat.navigationHours, navigationHours);
    const landings = landed.filter(row => row.boatId === boat.id).map(row => {
      const trip = boat.trips.find(trip => trip.tripId === row.tripId);
      const cycleIndex = boat.trips.filter(trip => trip.operation === 'remove').findIndex(removal => removal.netId === trip.netId);
      const port = expected.cycles[cycleIndex].landingSite ?? expected.returnSite;
      const finish = trip.events.find(event => event.kind === 'finish');
      assert.equal(finish.nodeId, sites.get(resolveSite(port)).nodeId);
      assert.equal(row.sourceId, finish.nativeId);
      near(row.day, finish.day);
      return { cycleId: expected.cycles[cycleIndex].id, port, site: resolveSite(port), day: row.day, kg: row.quantity };
    });
    assert.equal(new Set(landings.map(row => row.cycleId)).size, expected.cycles.length);
    byBoat[boat.id] = { distanceKm: distance, navigationHours, landings };
  }
  return { runId: result.runId, populations: result.cells.length, science, maxEconomicResidualKg, byBoat };
}

async function execute(label, value, preview) {
  const response = await post('run', { token: preview.token });
  evidence.native[label] = { configuration: value.configuration, target: value.target, campaignSha256: preview.document.sha256,
    nativeSha256: preview.native.sha256, resources: preview.resources, responseBytes: response.outputBytes,
    httpMs: response.transmissionMs, ...checkNative(value, preview, response.json) };
  save();
  console.log(label, response.json.result.runId, preview.resources.cycles, preview.resources.distanceKm);
}

for (const boarding of [common('X1'), random, personalized]) {
  for (const landing of [common('X1'), random, personalized]) {
    const value = input(boarding, landing);
    const { json: preview } = await post('preview', value);
    checkProgram(value, preview);
    const label = `${boarding.mode}/${landing.mode}`;
    evidence.modes[label] = { ports: ports(preview.document.configuration.boats), nativeSha256: preview.native.sha256 };
    await execute(label, value, preview);
  }
}

const varied = input(random, random);
const reversed = { ...random, candidates: [...random.candidates].reverse() };
const regenerated = input(reversed, reversed);
assert.deepEqual(ports(varied.configuration.boats), ports(regenerated.configuration.boats));
const changed = input(random, { ...random, seed: 43 });
const originalPorts = ports(varied.configuration.boats);
assert.deepEqual(ports(changed.configuration.boats).map(row => row[1]), originalPorts.map(row => row[1]));
assert.notDeepEqual(ports(changed.configuration.boats).map(row => row[2]), originalPorts.map(row => row[2]));
assert.equal(new Set(originalPorts.map(row => row[1])).size, 3);
assert.equal(new Set(originalPorts.map(row => row[2])).size, 3);
assert.notDeepEqual(originalPorts.map(row => row[1]), originalPorts.map(row => row[2]));
evidence.random = { reorderedCandidatesIdentical: true, changedLandingSeed: 43, changedLanding: ports(changed.configuration.boats) };

for (const resolution of ['H-1000', 'H-500']) {
  const value = input(random, personalized, resolution, 2);
  const first = value.configuration.boats[0];
  first.cycles[1].boardingSite = ['X1', 'X4'].find(id => id !== first.returnSite);
  const { json: preview } = await post('preview', value);
  checkProgram(value, preview);
  assert.equal(preview.resources.cycles, 20);
  assert.equal(new Set(preview.assignments.map(row => row.zoneId)).size, 2);
  await execute(`CP06 ${resolution}`, value, preview);
  const { json: exported } = await post('export', value.configuration);
  const { json: imported } = await post('import', JSON.parse(JSON.stringify(exported)));
  assert.deepEqual(imported, exported);
  const { json: replay } = await post('preview', { ...value, configuration: imported.configuration });
  assert.equal(replay.native.sha256, preview.native.sha256);
  await execute(`CP07 ${resolution}`, value, replay);
  const old = structuredClone(value);
  delete old.configuration.portAssignments;
  const { json: oldPreview } = await post('preview', old);
  assert.equal(oldPreview.native.sha256, preview.native.sha256);
  assert.ok(!('portAssignments' in oldPreview.document.configuration));
  evidence.legacy = { nativeUnchanged: true, sha256: oldPreview.native.sha256 };
}

for (const [label, status, change, diagnostic] of [
  ['Port supprimé', 400, config => { config.ports = []; }, /port absent/],
  ['Aucun accès', 400, config => { config.ports[0].accessSiteId = null; }, /Aucun accès associé/],
  ['Raccordement décalé', 400, config => { config.ports[0].coordinates = [-15.9, 16.1]; }, /Raccordement géométrique/],
  ['Usage incompatible', 400, config => { config.ports[0].type = 'landing'; }, /Type de port incompatible/],
  ['Aucun candidat', 400, config => { config.portAssignments.boarding.candidates = []; }, /au moins un port candidat/],
  ['Accès isolé', 422, config => { config.blockedEdges = graph.edges.filter(edge =>
    [edge.from, edge.to].includes(sites.get('X2').nodeId)).map(edge => edge.id); }, /aucune destination admissible/],
]) {
  const value = input(random, personalized);
  change(value.configuration);
  const reply = await post('preview', value, status);
  assert.match(reply.json.error.message, diagnostic);
  evidence.invalid[label] = { status, diagnostic: reply.json.error.message };
}
evidence.uniqueWetEdges = wetEdges.size;
evidence.integrity = hash(canonicalCampaignJson(evidence.modes));
save();
