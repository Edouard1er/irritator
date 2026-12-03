import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const [runner, apiModule, directory] = process.argv.slice(2).map(p => resolve(p));
if (!runner || !apiModule || !directory) throw new Error('Usage: node verify_experiment_8a.mjs RUNNER API_APP OUTPUT');
process.env.IRRITATOR_RUNNER = runner;
const { buildApp } = await import(pathToFileURL(apiModule));
const compiledRoot = new URL('../../../', pathToFileURL(apiModule));
const { navigationIndex, shortestRoute } = await import(new URL('packages/contracts/guiers-mobility.js', compiledRoot));
const { parseMobilityRequest } = await import(new URL('apps/api/src/services/guiers-mobility.js', compiledRoot));
const { ProcessEngine } = await import(new URL('apps/api/src/services/engine.js', compiledRoot));
const { readConfig } = await import(new URL('apps/api/src/config/index.js', compiledRoot));
const app = buildApp();
const metrics = {};
await mkdir(directory, { recursive: true });

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}

function direct(name, inputs, expected, endDay = 1) {
  const command = { schemaVersion: 1, endDay, boats: inputs };
  const started = performance.now();
  const run = spawnSync(runner, ['--guiers-mobility'], { input: JSON.stringify(command), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  const native = JSON.parse(run.stdout);
  assert.equal(native.source, 'irritator-native');
  assert.equal(native.emissions.length, expected.length);
  const output = native.emissions.map(([day, boat, step]) => ({ day, boat, step }));
  expected.forEach(([day, boat, step], i) => {
    close(output[i].day, day);
    assert.deepEqual([output[i].boat, output[i].step], [boat, step]);
  });
  assert.equal(new Set(native.emissions.map(row => row[3])).size, expected.length);
  metrics[name] = { command, native, expected, wallMs: performance.now() - started, bytes: Buffer.byteLength(run.stdout) };
}

const synthetic = (lengths, startDay = 0, speedKmh = 6) => ({
  startDay, speedKmh, stages: lengths.map(length => typeof length === 'number' ? { lengthM: length } : length),
});
direct('A-single-segment', [synthetic([6000], .25)], [[.25, 0, 0], [.25 + 1 / 24, 0, 1]], .25 + 1 / 24);
direct('B-multi-segment', [synthetic([1500, 3000, 6000])],
  [[0, 0, 0], [1 / 96, 0, 1], [3 / 96, 0, 2], [7 / 96, 0, 3]]);
direct('C-return-with-wait', [synthetic([6000, { waitDay: 1 / 96 }, 6000])],
  [[0, 0, 0], [4 / 96, 0, 1], [5 / 96, 0, 2], [9 / 96, 0, 3]]);
direct('D-simultaneous', [synthetic([6000]), synthetic([6000]), synthetic([3000])],
  [[0, 0, 0], [0, 1, 0], [0, 2, 0], [1 / 48, 2, 1], [1 / 24, 0, 1], [1 / 24, 1, 1]]);
direct('empty-itinerary', [synthetic([], .5)], [[.5, 0, 0]]);
for (const speed of [0, -6]) {
  const result = spawnSync(runner, ['--guiers-mobility'], { encoding: 'utf8',
    input: JSON.stringify({ schemaVersion: 1, endDay: 1, boats: [synthetic([6000], 0, speed)] }) });
  assert.notEqual(result.status, 0);
  assert.equal(JSON.parse(result.stdout).error.code, 'INVALID_MODEL');
}

const edge = (id, from, to, lengthM, access = 'hypothetical', directed = false) => ({ id, from, to, lengthM, access, directed });
const graphFixture = {
  nodes: ['A', 'B', 'C', 'D', 'E', 'F'].map(id => ({ id })),
  edges: [edge('AB', 'A', 'B', 2), edge('AC', 'A', 'C', 2), edge('BD', 'B', 'D', 3),
    edge('CD', 'C', 'D', 3), edge('AD', 'A', 'D', 9), edge('DE', 'D', 'E', 1, 'hypothetical', true),
    edge('AF', 'A', 'F', 1, 'blocked')],
};
const exact = (from, to, blocked = [], graph = graphFixture) =>
  shortestRoute(navigationIndex(graph, new Set(blocked)), from, to)?.map(stage => stage.edge.id);
assert.deepEqual(exact('A', 'D'), ['AB', 'BD']);
assert.deepEqual(exact('A', 'D', [], { ...graphFixture, edges: [...graphFixture.edges].reverse() }), ['AB', 'BD']);
assert.deepEqual(exact('A', 'D', ['BD']), ['AC', 'CD']);
assert.deepEqual(exact('A', 'A'), []);
assert.deepEqual(exact('A', 'E'), ['AB', 'BD', 'DE']);
assert.equal(exact('E', 'A'), undefined);
assert.equal(exact('A', 'F'), undefined);

try {
  const root = '/api/v2/guiers-mobility';
  const graphResponse = await app.inject(`${root}/graph`);
  assert.equal(graphResponse.statusCode, 200);
  const graph = graphResponse.json();
  const byId = new Map(graph.edges.map(edge => [edge.id, edge]));
  const sites = new Map(graph.sites.map(site => [site.id, site]));
  const config = boats => ({ schemaVersion: 1, graphId: graph.id, endDay: 7, boats, blockedEdges: [] });
  const boat = { id: 'P01', origin: 'X1', destination: 'X2', speedKmh: 6, startDay: 0, waitDay: 1 / 144, roundTrip: true };
  const run = (payload, instance = app) => instance.inject({ method: 'POST', url: `${root}/run`, payload });

  // Bellman–Ford on the metric graph supplies an independent distance oracle.
  function reference(origin, destination) {
    const distance = new Map([[sites.get(origin).nodeId, 0]]);
    for (let i = 1; i < graph.nodes.length; i++) {
      let updated = false;
      for (const edge of graph.edges) {
        for (const [from, to] of [[edge.from, edge.to], [edge.to, edge.from]]) {
          const value = (distance.get(from) ?? Infinity) + edge.lengthM;
          if (value >= (distance.get(to) ?? Infinity)) continue;
          distance.set(to, value);
          updated = true;
        }
      }
      if (!updated) break;
    }
    return distance.get(sites.get(destination).nodeId);
  }

  const length = reference('X1', 'X2');
  metrics.graph = { nodes: graph.nodes.length, edges: graph.edges.length, components: graph.components,
    graphBytes: Buffer.byteLength(graphResponse.body), shortestDistanceM: length };
  const closed = graph.edges.filter(edge => [edge.from, edge.to].includes(sites.get('X2').nodeId)).map(edge => edge.id);
  const inaccessible = await run({ ...config([boat]), blockedEdges: closed });
  assert.equal(inaccessible.statusCode, 422);
  assert.equal(inaccessible.json().error.code, 'DESTINATION_UNREACHABLE');
  metrics['E-inaccessible'] = { closed, status: inaccessible.statusCode, response: inaccessible.json() };

  const empty = await run(config([{ ...boat, destination: 'X1', waitDay: 0, roundTrip: false }]));
  assert.equal(empty.statusCode, 200, empty.body);
  assert.equal(empty.json().boats[0].lengthM, 0);
  assert.deepEqual(empty.json().boats[0].events.map(event => event.kind), ['departure', 'arrival', 'finish']);
  metrics.sameOrigin = empty.json().boats[0];

  let witness;
  for (const size of [1, 10, 100]) {
    const request = config(Array.from({ length: size }, (_, i) =>
      ({ ...boat, id: `P${String(i + 1).padStart(3, '0')}` })));
    const started = performance.now();
    const response = await run(request);
    const httpMs = performance.now() - started;
    assert.equal(response.statusCode, 200, response.body.slice(0, 1200));
    const result = response.json();
    assert.equal(result.boats.length, size);
    for (const trip of result.boats) {
      close(trip.lengthM, 2 * length, 1e-6);
      close(trip.finishDay, 2 * length / 144000 + boat.waitDay);
      const arrival = trip.events.find(event => event.kind === 'arrival');
      const returning = trip.events.find(event => event.kind === 'return');
      close(arrival.day, length / 144000);
      close(returning.day - arrival.day, boat.waitDay);
      assert.equal(trip.events.at(-1).nodeId, sites.get('X1').nodeId);
      let node = sites.get('X1').nodeId;
      let previous = 0;
      let cumulative = 0;
      for (const segment of trip.segments) {
        const edge = byId.get(segment.edgeId);
        assert.equal(segment.reversed ? edge.to : edge.from, node);
        close(segment.toM - segment.fromM, edge.lengthM, 1e-6);
        close(segment.fromM, cumulative, 1e-6);
        close(segment.toDay - segment.fromDay, edge.lengthM / 144000);
        assert.ok(segment.fromDay >= previous);
        cumulative = segment.toM;
        previous = segment.toDay;
        node = segment.reversed ? edge.from : edge.to;
      }
    }
    metrics[`F-${size}-boats`] = { httpMs, bytes: Buffer.byteLength(response.body), finishDay: result.boats[0].finishDay,
      routeSegments: result.boats[0].segments.length, semanticEvents: result.boats.reduce((n, b) => n + b.events.length, 0),
      ...result.diagnostics };
    if (size === 1) {
      witness = result.boats[0];
      await writeFile(join(directory, 'H-witness.json'), JSON.stringify({ request, result }, null, 2));
      const replay = await run(request);
      assert.deepEqual(replay.json().boats, result.boats);
    }
  }
  assert.equal(witness.events[0].before, 'idle');
  assert.equal(witness.events.at(-1).after, 'finished');
  const rejected = [];
  for (const request of [config([{ ...boat, speedKmh: 0 }]), config([{ ...boat, speedKmh: -1 }]),
    config([{ ...boat, destination: 'X0' }]), config([boat, boat]), config([{ ...boat, startDay: -1 }]),
    { ...config([boat]), endDay: 0.001 }, { ...config([boat]), blockedEdges: ['unknown'] },
    { ...config([boat]), maxStages: 1 }, config(Array.from({ length: 101 }, () => boat))]) {
    const response = await run(request);
    assert.equal(response.statusCode, 400, response.body);
    rejected.push(response.json().error.message);
  }
  assert.throws(() => parseMobilityRequest(config([{ ...boat, speedKmh: Infinity }])));
  assert.throws(() => parseMobilityRequest(config([{ ...boat, speedKmh: NaN }])));
  const oversized = await run({ ...config([boat]), excess: 'x'.repeat(33000) });
  assert.equal(oversized.statusCode, 413);
  metrics.rejected = rejected;

  // Hold stdin on the first actual native child to make lifecycle checks deterministic.
  function singleProcess(timeoutMs) {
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
    return { instance: buildApp(config, engine), first: first.promise };
  }
  const slow = singleProcess(100);
  try {
    const timedOut = await run(config([boat]), slow.instance);
    assert.equal(timedOut.statusCode, 504);
    assert.equal(timedOut.json().error.code, 'ENGINE_TIMEOUT');
    const { child, closed } = await slow.first;
    await closed;
    assert.equal(child.killed, true);
    metrics.timeout = { status: 504, childKilled: true };
  } finally {
    await slow.instance.close();
  }
  const single = singleProcess(15000);
  try {
    const address = await single.instance.listen({ host: '127.0.0.1', port: 0 });
    const post = signal => fetch(`${address}${root}/run`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(config([boat])), signal,
    });
    const abort = new AbortController();
    const cancelled = assert.rejects(post(abort.signal), { name: 'AbortError' });
    const { child, closed } = await single.first;
    const busy = await post();
    assert.equal(busy.status, 503);
    assert.equal((await busy.json()).error.code, 'ENGINE_BUSY');
    abort.abort();
    await cancelled;
    await closed;
    assert.equal(child.killed, true);
    const recovered = await post();
    assert.equal(recovered.status, 200);
    assert.equal((await recovered.json()).source, 'irritator-native');
    metrics.disconnect = { busyStatus: 503, abort: 'AbortError', childKilled: true, slotReleased: true };
  } finally {
    await single.instance.close();
  }
  await writeFile(join(directory, 'qualification.json'), JSON.stringify(metrics, null, 2));
  console.log(JSON.stringify({ graph: metrics.graph, experiences: Object.keys(metrics) }));
} finally {
  await app.close();
}
