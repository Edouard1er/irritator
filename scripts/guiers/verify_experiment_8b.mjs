import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const [runner, apiModule, geoFile, directory] = process.argv.slice(2).map(path => resolve(path));
if (!directory) throw new Error('Usage: node verify_experiment_8b.mjs RUNNER API_APP ANALYTIC_GEOMETRIES OUTPUT');
process.env.IRRITATOR_RUNNER = runner;
const appUrl = pathToFileURL(apiModule);
const compiled = new URL('../../../', appUrl);
const { buildApp } = await import(appUrl);
const { ProcessEngine } = await import(new URL('apps/api/src/services/engine.js', compiled));
const { readConfig } = await import(new URL('apps/api/src/config/index.js', compiled));
const { parseFishingRequest, planFishing, readFishingResult } =
  await import(new URL('apps/api/src/services/guiers-fishing.js', compiled));
const { effortAt, fishingLimits, makeFishingPreset, netAt } =
  await import(new URL('packages/contracts/guiers-fishing.js', compiled));

const metrics = {};
const fixtures = JSON.parse(await readFile(geoFile, 'utf8'));
await mkdir(directory, { recursive: true });

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' != ' + expected);
}

const save = (name, value) => writeFile(join(directory, name + '.json'), JSON.stringify(value, null, 2) + '\n');

const sites = [{ id: 'X1', nodeId: 'N1' }, { id: 'X2', nodeId: 'N2' }];
const graph = { id: 'analytical-6km', sites, nodes: [{ id: 'N1' }, { id: 'N2' }],
  edges: [{ id: 'E1', from: 'N1', to: 'N2', lengthM: 6000, directed: false, access: 'hypothetical' }] };
const fixture = { graphId: graph.id, sites, geometries: [fixtures.fixed] };
const reference = makeFishingPreset(fixture, 'reference', { haulHour: 0 });
reference.boats[0].trips[1].timing = { startDay: 1.25 };
reference.endDay = 2;

function native(payload) {
  return spawnSync(runner, ['--guiers-fishing'],
    { input: JSON.stringify(payload), encoding: 'utf8', windowsHide: true });
}

function runFixture(request, geometries = fixture.geometries) {
  const plan = planFishing(parseFishingRequest(request, graph), graph, { ...fixture, geometries });
  const result = native(plan.nativeRequest);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const trace = JSON.parse(result.stdout);
  return { request, nativeRequest: plan.nativeRequest, trace, result: readFishingResult(trace, plan), plan };
}

for (const [label, geometry] of Object.entries(fixtures)) {
  const run = runFixture(reference, [geometry]);
  const { result } = run;
  const [pose, retrait] = result.events;
  const [outbound, removal] = result.boats[0].trips;
  assert.deepEqual(result.boats.map(boat => boat.id), ['P001']);
  assert.deepEqual(result.events.map(event => event.kind), ['deploy', 'remove']);
  for (const [date, expected] of [[outbound.startDay, 6 / 24], [pose.day, 7 / 24],
    [outbound.finishDay, 8 / 24], [removal.startDay, 30 / 24], [retrait.day, 31 / 24], [removal.finishDay, 32 / 24]])
    close(date, expected, fishingLimits.dateToleranceDay);
  close(result.boats[0].navigationHours, 4);
  close(result.boats[0].distanceKm, 24);
  close(result.nets[0].immersionHours, 24);
  close(netAt(result.nets[0], outbound.finishDay, 2).immersionHours, 1);
  close(effortAt(result.effort.lake, pose.day - 1e-8).activeKm, 0);
  close(effortAt(result.effort.lake, pose.day).activeKm, 2);
  close(effortAt(result.effort.lake, .5).activeKm, 2);
  close(effortAt(result.effort.lake, retrait.day).activeKm, 0);
  close(effortAt(result.effort.lake, 2).cumulativeKmHours, 48);
  close(effortAt(result.effort.lake, 2).cumulativeKmDays, 2);
  close(outbound.cumulativeKmHours, 48);
  close(removal.cumulativeKmHours, 0);
  assert.equal(pose.nativeId, retrait.nativeId);
  assert.equal(pose.arrivalNativeId, outbound.events.find(event => event.kind === 'arrival').nativeId);
  assert.notEqual(pose.arrivalNativeId, pose.nativeId);
  for (const [i, expected] of (label === 'fixed' ? [48] : [19.2, 16.8, 12]).entries())
    close(effortAt(result.effort.cells['C' + (i + 1)], 2).cumulativeKmHours, expected);
  const corrupted = structuredClone(run.trace);
  corrupted.netEmissions[0][0] -= 0.001;
  assert.throws(() => readFishingResult(corrupted, run.plan), /arrivée causale/);
  const invalidNative = native({ ...run.nativeRequest, trips: [run.nativeRequest.trips[0],
    { ...run.nativeRequest.trips[1], operation: 0 }] });
  assert.notEqual(invalidNative.status, 0);
  assert.equal(JSON.parse(invalidNative.stdout).error.code, 'INVALID_MODEL');
  await save('fixture-' + label, { request: run.request, trace: run.trace, result });
}

const haulPlan = makeFishingPreset(fixture, 'reference');
haulPlan.endDay = 2;
const haul = runFixture(haulPlan).result;
const lift = haul.events[1];
assert.equal(lift.kind, 'haul');
assert.equal(lift.after, 'retained');
assert.equal(effortAt(haul.effort.lake, lift.day).activeKm, 2);
assert.equal(haul.effort.lake.length, 2);
close(effortAt(haul.effort.lake, lift.day).cumulativeKmHours, 24);
close(effortAt(haul.effort.lake, 2).cumulativeKmHours, 48);

function netWithTrips(id, from, to) {
  const boatId = 'P' + id;
  const netId = 'F' + id;
  return { net: { ...reference.nets[0], id: netId, boatId },
    boat: { id: boatId, ownerId: 'U' + id, initialSite: 'X2',
      trips: [['deploy', from], ['remove', to]].map(([operation, startDay]) => ({
        id: boatId + '-' + operation, operation, netId, origin: 'X2', destination: 'X2',
        roundTrip: false, speedKmh: 6, timing: { startDay },
      })) } };
}

const extra = [netWithTrips('002', .5, 1.5), netWithTrips('003', 1.25 + 1 / 24, 1.75)];
const mixed = runFixture({
  ...reference, boats: [...reference.boats, ...extra.map(unit => unit.boat)],
  nets: [...reference.nets, ...extra.map(unit => unit.net)],
}, [fixtures.threeCells]).result;
close(effortAt(mixed.effort.lake, .5).activeKm, 4);
const simultaneous = mixed.effort.lake.find(event => event.activated.includes('F003'));
assert.deepEqual(simultaneous.activated, ['F003']);
assert.deepEqual(simultaneous.deactivated, ['F001']);
close(simultaneous.beforeKm, 4);
close(simultaneous.afterKm, 4);
const final = effortAt(mixed.effort.lake, 2).cumulativeKmHours;
close(final, 48 * (1 + 1 + 1.75 - (1.25 + 1 / 24)));
close(final, mixed.nets.reduce((total, net) => total + net.cumulativeKmHours, 0));
close(final, Object.values(mixed.effort.cells).reduce((total, history) => total + effortAt(history, 2).cumulativeKmHours, 0));
await save('fixture-overlap', mixed);

const oneBoat = structuredClone(reference);
oneBoat.nets.push({ ...oneBoat.nets[0], id: 'F002' });
const [deploy, remove] = oneBoat.boats[0].trips;
oneBoat.boats[0].trips = [deploy, { ...deploy, id: 'pose-F002', netId: 'F002', timing: { startDay: .5 } },
  remove, { ...remove, id: 'retrait-F002', netId: 'F002', timing: { startDay: 1.5 } }];
const interleaved = runFixture(oneBoat).result;
assert.equal(interleaved.boats.length, 1);
assert.equal(interleaved.boats[0].trips.length, 4);
assert.equal(new Set(interleaved.events.map(event => event.nativeId)).size, 2);
close(effortAt(interleaved.effort.lake, .6).activeKm, 4);
close(interleaved.boats[0].cumulativeKmHours, 96);
await save('fixture-one-boat-two-nets', interleaved);

const cycles = structuredClone(reference);
cycles.endDay = 3;
cycles.boats[0].trips[1].roundTrip = false;
cycles.boats[0].trips.push(...netWithTrips('001', 2, 2.5).boat.trips.map(trip => ({ ...trip, id: trip.id + '-again' })));
const replay = runFixture(cycles).result;
assert.equal(new Set(replay.events.map(event => event.nativeId)).size, 1);
assert.deepEqual(replay.events.map(event => event.before), ['undeployed', 'active', 'removed', 'active']);
close(effortAt(replay.effort.lake, 3).cumulativeKmHours, 72);
const ongoing = runFixture({ ...reference,
  boats: [{ ...reference.boats[0], trips: reference.boats[0].trips.slice(0, 1) }],
}).result;
assert.equal(ongoing.nets[0].immersions[0].toDay, null);
assert.equal(effortAt(ongoing.effort.lake, 2).activeKm, 2);
metrics.fixtures = ['fixed', 'threeCells', 'boat-away', 'haul', 'removed', 'simultaneous', 'partial-overlap',
  'one-boat-two-nets', 'redeploy', 'still-immersed-at-horizon', 'corrupted-native-trace', 'native-double-activation'];

const prefix = '/api/v2/guiers-fishing';
const app = buildApp();
const post = (body, instance = app) => instance.inject({ method: 'POST', url: prefix + '/run', payload: body });
const catalog = (await app.inject(prefix + '/catalog')).json();
const nav = (await app.inject('/api/v2/guiers-mobility/graph')).json();
const real = makeFishingPreset(catalog, 'reference', { haulHour: 0 });
const destinationNode = nav.sites.find(site => site.id === real.boats[0].trips[0].destination).nodeId;
const blocked = nav.edges.filter(edge => edge.from === destinationNode || edge.to === destinationNode).map(edge => edge.id);

async function checked(name, request, expectedEffort) {
  const began = performance.now();
  const response = await post(request);
  assert.equal(response.statusCode, 200, response.body.slice(0, 500));
  const result = response.json();
  const end = result.endDay;
  const effort = effortAt(result.effort.lake, end).cumulativeKmHours;
  close(effort, expectedEffort);
  close(effort, result.boats.reduce((total, boat) => total + boat.cumulativeKmHours, 0));
  close(effort, Object.values(result.effort.cells).reduce((total, history) =>
    total + effortAt(history, end).cumulativeKmHours, effortAt(result.effort.unassigned, end).cumulativeKmHours));
  metrics[name] = { activeBoats: result.boats.filter(boat => boat.trips.length).length, effort,
    zoneEffort: Object.fromEntries(Object.entries(result.effort.zones).map(([id, history]) =>
      [id, effortAt(history, end).cumulativeKmHours])),
    responseBytes: response.rawPayload.byteLength, wallMs: performance.now() - began, ...result.diagnostics };
  return result;
}

try {
  const baseline = await checked('H', real, 48);
  const mobility = await app.inject({ method: 'POST', url: '/api/v2/guiers-mobility/run', payload: {
    schemaVersion: 1, graphId: real.graphId, endDay: real.endDay, blockedEdges: [],
    boats: [{ id: 'P001', origin: 'X1', destination: 'X2', speedKmh: 6, startDay: .25, waitDay: 0, roundTrip: true }],
  } });
  assert.equal(mobility.statusCode, 200);
  close(baseline.boats[0].trips[0].lengthM, mobility.json().boats[0].lengthM, 1e-6);
  assert.ok(baseline.geometries[0].portions.length >= 2);
  await save('H-witness', { request: real, result: baseline });
  for (const [scenario, total, central, north] of [['S0', 480, 480, 0], ['S1', 240, 240, 0], ['S2', 480, 240, 240]]) {
    const request = makeFishingPreset(catalog, scenario);
    await checked(scenario, request, total);
    close(metrics[scenario].zoneEffort.Z1 ?? 0, central);
    close(metrics[scenario].zoneEffort.Z2 ?? 0, north);
    await save(scenario + '-configuration', request);
  }
  for (const size of [1, 10, 100]) {
    const single = makeFishingPreset(catalog, 'reference', { haulHour: 0, keepBoat: true });
    const sized = { ...single, boats: [], nets: [] };
    for (let i = 1; i <= size; i++) {
      const boat = structuredClone(single.boats[0]);
      const net = structuredClone(single.nets[0]);
      boat.id = 'B' + i;
      net.id = 'F' + i;
      net.boatId = boat.id;
      for (const trip of boat.trips) {
        trip.id = boat.id + '-' + trip.operation;
        trip.netId = net.id;
      }
      sized.boats.push(boat);
      sized.nets.push(net);
    }
    if (size < 100) {
      await checked('scale-' + size, sized, 48 * size);
      continue;
    }
    const refused = await post(sized);
    assert.equal(refused.statusCode, 413);
    const plan = planFishing(parseFishingRequest(sized));
    const started = performance.now();
    const execution = native(plan.nativeRequest);
    assert.equal(execution.status, 0, execution.stderr || execution.stdout);
    const result = readFishingResult(JSON.parse(execution.stdout), plan);
    close(effortAt(result.effort.lake, result.endDay).cumulativeKmHours, 4800);
    metrics['scale-100'] = { activeBoats: 100, httpStatus: refused.statusCode,
      requestBytes: Buffer.byteLength(JSON.stringify(sized)),
      nativeBytes: Buffer.byteLength(execution.stdout), resultBytes: Buffer.byteLength(JSON.stringify(result)),
      wallMs: performance.now() - started, ...result.diagnostics };
  }
  const empty = { ...real, boats: [{ ...real.boats[0], trips: [] }], nets: [] };
  await checked('inactive', empty, 0);

  metrics.rejected = {};
  async function reject(name, change, status, code) {
    const request = structuredClone(real);
    change(request, request.boats[0].trips, request.nets[0]);
    const response = await post(request);
    assert.equal(response.statusCode, status, response.body.slice(0, 300));
    assert.equal(response.json().error.code, code);
    metrics.rejected[name] = response.json().error;
  }
  const invalid = 'INVALID_FISHING_PLAN';
  await reject('unqualified-geometry', (_r, _t, n) => n.geometryId = 'outside', 422, invalid);
  await reject('length-mismatch', (_r, _t, n) => n.declaredLengthKm = 1, 422, invalid);
  await reject('zero-length', (_r, _t, n) => n.declaredLengthKm = 0, 400, 'INVALID_MODEL');
  await reject('negative-length', (_r, _t, n) => n.declaredLengthKm = -1, 400, 'INVALID_MODEL');
  await reject('withdrawal-before-deploy', (_r, t) => t[0].operation = 'remove', 422, invalid);
  await reject('unknown-net-haul', (_r, t) => { t[1].netId = 'inconnu'; t[1].operation = 'haul'; }, 422, invalid);
  await reject('double-deploy', (_r, t) => { t[1].operation = 'deploy'; t[1].timing = { startDay: 1 }; }, 422, invalid);
  await reject('overlapping-trips', (_r, t) => t[1].timing = { afterDeployHours: 1 }, 422, invalid);
  await reject('discontinuous-location', (_r, t) => t[0].roundTrip = false, 422, invalid);
  await reject('wrong-operation-site', (_r, t) => t[0].destination = 'X4', 422, invalid);
  await reject('unreachable-destination', r => r.blockedEdges = blocked, 422, 'DESTINATION_UNREACHABLE');
  await reject('short-horizon', r => r.endDay = 1.1, 422, invalid);
  await reject('body-budget', r => r.excess = 'x'.repeat(33000), 413, 'BODY_TOO_LARGE');
  for (const bad of [Infinity, NaN]) assert.throws(() =>
    parseFishingRequest({ ...real, nets: [{ ...real.nets[0], desiredImmersionHours: bad }] }), /hors limites/);

  // Hold a real native child before stdin closes, then exercise the shared supervisor.
  function held(timeoutMs) {
    const config = { ...readConfig(), maxConcurrent: 1, timeoutMs };
    const first = Promise.withResolvers();
    let hold = true;
    const engine = new ProcessEngine(config, (binary, args) => {
      const child = spawn(binary, args, { windowsHide: true });
      if (hold) {
        hold = false;
        const closed = once(child, 'close');
        child.stdin.end = () => child.stdin;
        first.resolve({ child, closed });
      }
      return child;
    });
    return { instance: buildApp(config, engine), childStarted: first.promise };
  }

  const timeout = held(100);
  try {
    assert.equal((await post(real, timeout.instance)).statusCode, 504);
    const { child, closed } = await timeout.childStarted;
    await closed;
    assert.equal(child.killed, true);
    metrics.timeout = { status: 504, childKilled: true };
  } finally {
    await timeout.instance.close();
  }

  const interrupted = held(15000);
  try {
    const address = await interrupted.instance.listen({ host: '127.0.0.1', port: 0 });
    const fetchRun = signal => fetch(address + prefix + '/run', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(real), signal,
    });
    const controller = new AbortController();
    const aborted = assert.rejects(fetchRun(controller.signal), { name: 'AbortError' });
    const { child, closed } = await interrupted.childStarted;
    const busy = await fetchRun();
    assert.equal(busy.status, 503);
    assert.equal((await busy.json()).error.code, 'ENGINE_BUSY');
    controller.abort();
    await aborted;
    await closed;
    assert.equal(child.killed, true);
    const recovered = await fetchRun();
    assert.equal(recovered.status, 200);
    assert.equal((await recovered.json()).observation, 'constant-queue-hsm-output-watch');
    metrics.disconnect = { busy: 503, childKilled: true, slotReleased: true };
  } finally {
    await interrupted.instance.close();
  }
  await save('qualification', metrics);
  console.log(JSON.stringify(metrics, null, 2));
} finally {
  await app.close();
}
