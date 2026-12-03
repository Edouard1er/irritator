import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const [runner, probe, apiModule, source, previous, directory] = process.argv.slice(2).map(path => resolve(path));
assert(directory, 'Arguments: runner, guiers-probe, app.js Fastify, source 7A-BIS, HTTP 7A-FINAL, dossier neuf');
await mkdir(directory);
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const write = (name, value) => writeFile(join(directory, name), JSON.stringify(value) + '\n', { flag: 'wx' });
const assets = new URL('../../web/apps/frontend/public/geography/', import.meta.url);
const graph = await json(new URL('guiers-native-pure.json', assets));
const flux = { ...graph, observationProfile: 'spatial-flux' };
const path = (id, atom) => `root/${id}/${atom}`;
const core = 'a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4';
assert.equal(graph.populations.length, 449);
assert.equal(graph.edges.length, 679);
const cells = new Map(graph.populations.map(cell => [cell.id, cell]));
assert.equal(cells.size, 449);
const areaKm2 = graph.populations.reduce((sum, cell) => sum + cell.areaKm2, 0);
assert(Math.abs(areaKm2 - 220.122207973) < 1e-9);

const links = await json(join(source, 'geo_graph_links.geojson'));
assert.deepEqual(await readFile(new URL('guiers-native-links.geojson', assets)),
  await readFile(join(source, 'geo_graph_links.geojson')));
const geometry = new Map(links.features.map(feature => [feature.properties.edge_id, feature]));
assert.equal(links.features.length, 679);
assert.equal(geometry.size, 679);
for (const edge of graph.edges) {
  const { properties, geometry: line } = geometry.get(edge.id);
  assert.deepEqual([properties.source, properties.target, line.type], [edge.sourceId, edge.targetId, 'LineString']);
  assert(edge.sourceId < edge.targetId && cells.has(edge.sourceId) && cells.has(edge.targetId));
}
const [header, ...bdf] = (await readFile(join(source, 'reference_pure.csv'), 'utf8'))
  .replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => line.split(','));
assert.equal(bdf.length, 101);
bdf.forEach((row, i) => assert.equal(Number(row[0]), i));

const grid = (request, sampleStepDay, endDay = 100) =>
  ({ ...request, simulation: { ...request.simulation, sampleStepDay, endDay } });
process.env.IRRITATOR_RUNNER = runner;
process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1';
process.env.IRRITATOR_GUIERS_7A_BIS = '1';
const invoke = (file, args, request) => new Promise((ok, reject) => {
  const start = performance.now();
  const child = spawn(file, args, { windowsHide: true });
  const stdout = [], stderr = [];
  child.stdout.on('data', chunk => stdout.push(chunk));
  child.stderr.on('data', chunk => stderr.push(chunk));
  child.on('error', reject);
  child.stdin.on('error', reject);
  child.on('close', code => {
    const body = Buffer.concat(stdout);
    if (code !== 0) reject(Error(`${file} · ${code} · ${Buffer.concat(stderr)} · ${body.toString().slice(0, 1000)}`));
    else ok({ value: JSON.parse(body), bytes: body.length, wallMs: performance.now() - start });
  });
  child.stdin.end(JSON.stringify(request));
});
const options = join(directory, 'trace.json');
const capture = join(directory, 'capture.json');
await write('trace.json', { datedFluxWitness: false });
await write('capture.json', { datedFluxWitness: true });
const direct = request => invoke(runner, ['--graph-generic'], request);
const trace = (request, record = false) => invoke(probe, [record ? capture : options], request);
const daily = await direct(flux);
const half = await direct(grid(flux, 0.5));
const fine = await direct(grid(flux, 0.1, 10));
const bare = await direct(graph);
const proof = (await trace(flux, true)).value;
const bareTrace = (await trace(graph)).value.trace;
const halfTrace = (await trace(grid(flux, 0.5))).value.trace;
assert.deepEqual(proof.trace, bareTrace);
assert.deepEqual(proof.trace, halfTrace);

function compareCommon(a, b, ratio) {
  let count = 0;
  for (const [key, values] of Object.entries(a)) {
    const other = b[key];
    assert(other);
    for (let i = 0; i < Math.min(values.length, Math.ceil(other.length / ratio)); ++i) {
      assert.equal(values[i], other[i * ratio], `${key} @ ${i}`);
      ++count;
    }
  }
  return count;
}
const previousDaily = await json(join(previous, 'native-pure-1.json'));
const previousFine = await json(join(previous, 'native-pure-0.1.json'));
assert.equal(compareCommon(previousDaily.observations, bare.value.observations, 1), 90698);
assert.equal(compareCommon(previousDaily.observations, daily.value.observations, 1), 90698);
assert.equal(compareCommon(previousFine.observations, fine.value.observations, 1), 90698);
assert.deepEqual(bare.value.observationProvenance, previousDaily.observationProvenance);
assert.deepEqual(proof.observations, daily.value.observations);
assert.deepEqual(proof.observationSources, daily.value.observationSources);
assert.equal(compareCommon(daily.value.observations, half.value.observations, 2), 159277);
assert.equal(compareCommon(daily.value.observations, fine.value.observations, 10), 17347);
for (const { value } of [daily, half, fine]) {
  const provenance = value.observationProvenance;
  assert.deepEqual([provenance.profile, provenance.flux, provenance.fluxUnit, provenance.qss3CoreSha256],
    ['spatial-flux', 'qss3-terminal-flux-gain', 'kg/j', core]);
  assert.equal(provenance.fluxReads, value.frameCount * 679);
  assert.equal(provenance.replies, value.frameCount * 449);
  assert.equal(Object.keys(value.observations).length, 1577);
  assert.deepEqual([value.beginDay, value.observationStepDay, value.nativeModelCount, value.couplingCount, value.rawCount,
    value.publicationCount], [0, value.sampleStepDay, 12987, 16601, 0, 0]);
  assert.equal(value.frameCount, value.endDay / value.sampleStepDay + 1);
  for (const series of Object.values(value.observations)) {
    assert.equal(series.length, value.frameCount);
    assert(series.every(Number.isFinite));
  }
}
assert.equal(proof.trace.steps, daily.value.observationProvenance.physicalSteps);
assert.equal(proof.trace.transitions, daily.value.observationProvenance.physicalTransitions);

// The last emission at a date defines its right-hand polynomial after closure.
const evaluate = ([origin, a, b, c], date) => {
  const dt = date - origin;
  return a + dt * (b + dt * c);
};
const segmentAt = (segments, date) => {
  let low = 0, high = segments.length;
  assert(segments[0][0] <= date);
  while (high - low > 1) {
    const mid = (low + high) >>> 1;
    if (segments[mid][0] <= date) low = mid;
    else high = mid;
  }
  return segments[low];
};
const eps = Number.EPSILON;
const roundoff = scale => 128 * eps * scale;
const check = (a, b, limit, context) => {
  const error = Math.abs(a - b);
  assert(error <= limit, `${context} · écart ${error} > ${limit}`);
  return error;
};
const emit = (id, atom) => proof.emissions[path(id, atom)];
const diagnostics = { minFlux: Infinity, maxFlux: -Infinity, negatives: 0, zeros: 0,
  maxPolynomialError: 0, maxDensityOracleError: 0, maxBdfFluxError: 0,
  maxBdfPropagatedBound: 0, maxAntisymmetry: 0, maxLocalDiffusionError: 0,
  maxDerivativeError: 0, maxGlobalDiffusion: 0, maxMassDrift: 0 };
const bdfColumn = new Map([...cells.keys()].map(id => [id, header.indexOf('C' + Number(id.slice(1)))]));
const native = daily.value.observations;
let initialMass = 0;
for (let day = 0; day <= 100; ++day) {
  const net = new Map([...cells.keys()].map(id => [id, { sum: 0, magnitude: 0 }]));
  for (const { id, sourceId: i, targetId: j, conductanceKm2PerDay: g } of graph.edges) {
    const f = native[path(id, 'flux')][day];
    const p = segmentAt(emit(id, 'flux'), day);
    const n = segmentAt(emit(id, 'reverse'), day);
    const scale = Math.abs(p[1]) + Math.abs(p[2] * (day - p[0])) + Math.abs(p[3] * (day - p[0]) ** 2);
    diagnostics.maxPolynomialError = Math.max(diagnostics.maxPolynomialError,
      check(f, evaluate(p, day), roundoff(scale), id + ' émission'));
    diagnostics.maxAntisymmetry = Math.max(diagnostics.maxAntisymmetry,
      check(f, -evaluate(n, day), roundoff(scale), id + ' reverse'));
    const rhoI = native[path(i, 'density')][day], rhoJ = native[path(j, 'density')][day];
    const refI = Number(bdf[day][bdfColumn.get(i)]) / cells.get(i).areaKm2;
    const refJ = Number(bdf[day][bdfColumn.get(j)]) / cells.get(j).areaKm2;
    const inputScale = g * (Math.abs(rhoI) + Math.abs(rhoJ)) + scale;
    const tolerance = roundoff(inputScale);
    diagnostics.maxDensityOracleError = Math.max(diagnostics.maxDensityOracleError,
      check(f, g * (rhoI - rhoJ), tolerance, id + ' densités quantifiées'));
    const propagated = g * (Math.abs(rhoI - refI) + Math.abs(rhoJ - refJ));
    diagnostics.maxBdfPropagatedBound = Math.max(diagnostics.maxBdfPropagatedBound, propagated);
    diagnostics.maxBdfFluxError = Math.max(diagnostics.maxBdfFluxError,
      check(f, g * (refI - refJ), propagated + tolerance + roundoff(g * (Math.abs(refI) + Math.abs(refJ))), id + ' BDF'));
    for (const [cell, contribution] of [[i, -f], [j, f]]) {
      net.get(cell).sum += contribution;
      net.get(cell).magnitude += inputScale;
    }
    assert.equal(daily.value.nativeInstances[id], 'root/' + id);
    assert.equal(daily.value.observationSources[path(id, 'flux')], path(id, 'obs_flux'));
    diagnostics.minFlux = Math.min(diagnostics.minFlux, f);
    diagnostics.maxFlux = Math.max(diagnostics.maxFlux, f);
    diagnostics.negatives += Number(f < 0);
    diagnostics.zeros += Number(f === 0);
  }
  let mass = 0, global = 0, globalScale = 0;
  for (const [id, { sum, magnitude }] of net) {
    const density = native[path(id, 'density')][day], biomass = native[path(id, 'B')][day];
    assert(density >= 0 && biomass >= 0);
    mass += biomass;
    const diffusion = evaluate(segmentAt(emit(id, 'diffusion'), day), day);
    const derivative = evaluate(segmentAt(emit(id, 'derivative'), day), day);
    const budget = roundoff(magnitude + Math.abs(diffusion));
    diagnostics.maxLocalDiffusionError = Math.max(diagnostics.maxLocalDiffusionError,
      check(sum, diffusion, budget, id + ' diffusion'));
    diagnostics.maxDerivativeError = Math.max(diagnostics.maxDerivativeError,
      check(sum, derivative, budget, id + ' dérivée'));
    global += derivative;
    globalScale += magnitude;
  }
  if (!day) initialMass = mass;
  diagnostics.maxMassDrift = Math.max(diagnostics.maxMassDrift, check(mass, initialMass, initialMass * 1e-6, 'masse 7A-BIS'));
  diagnostics.maxGlobalDiffusion = Math.max(diagnostics.maxGlobalDiffusion,
    check(global, 0, roundoff(globalScale), 'somme des dérivées natives'));
}
assert(diagnostics.negatives > 0 && diagnostics.zeros > 0 && diagnostics.maxFlux > 0);

// Integral of each emitted segment on its active interval. Changes at a single date have measure zero.
const integrate = segments => {
  let total = 0, absolute = 0;
  for (const [i, [day, a, b, c]] of segments.entries()) {
    const dt = (segments[i + 1]?.[0] ?? 100) - day;
    const amount = dt * (a + dt * (b / 2 + dt * c / 3));
    total += amount;
    absolute += Math.abs(amount);
  }
  return [total, absolute];
};
let maxIntegratedBalanceKg = 0, maxIntegratedInterfaceErrorKg = 0, maxTrapErrorKg = 0;
const integratedNet = new Map([...cells.keys()].map(id => [id, { amount: 0, absolute: 0, segments: 0 }]));
for (const { id, sourceId, targetId } of graph.edges) {
  const series = emit(id, 'flux');
  const [total, absolute] = integrate(series);
  for (const [cell, sign] of [[sourceId, -1], [targetId, 1]]) {
    const local = integratedNet.get(cell);
    local.amount += sign * total;
    local.absolute += absolute;
    local.segments += series.length;
  }
  const values = native[path(id, 'flux')];
  const trap = values.reduce((sum, value, i) => sum + value * (i === 0 || i === 100 ? 0.5 : 1), 0);
  maxTrapErrorKg = Math.max(maxTrapErrorKg, Math.abs(trap - total));
}
for (const { id } of graph.populations) {
  const series = native[path(id, 'B')];
  const derivative = emit(id, 'derivative');
  const [total, absolute] = integrate(derivative);
  const local = integratedNet.get(id);
  maxIntegratedBalanceKg = Math.max(maxIntegratedBalanceKg,
    check(series[100] - series[0], total, roundoff(derivative.length * (absolute + series[100] + series[0])), id));
  maxIntegratedInterfaceErrorKg = Math.max(maxIntegratedInterfaceErrorKg,
    check(local.amount, total, roundoff((local.segments + derivative.length) * (local.absolute + absolute)), id));
}

const strides = [1, 2, 5, 10, 20, 50, 100];
const signChanges = Object.fromEntries(strides.map(step => [step, { changes: 0, differentFrom001: 0, zeros: 0 }]));
const segments = { event: 0, interior: 0, tangent: 0, nearDiscriminant: 0, zeroPlateau: 0, eventAtZero: 0 };
for (const { id } of graph.edges) {
  const emissions = emit(id, 'flux');
  let fineCount;
  for (const stride of strides) {
    let changes = 0, previousSign = 0;
    for (let index = 0; index <= 1000; index += stride) {
      const date = index / 100;
      const sign = Math.sign(evaluate(segmentAt(emissions, date), date));
      if (!sign) ++signChanges[stride].zeros;
      else {
        if (previousSign && previousSign !== sign) ++changes;
        previousSign = sign;
      }
    }
    fineCount ??= changes;
    signChanges[stride].changes += changes;
    if (fineCount !== changes) ++signChanges[stride].differentFrom001;
  }
  for (const [i, p] of emissions.entries()) {
    const [day, a, b, c] = p;
    if (day > 10) break;
    const dt = Math.min(emissions[i + 1]?.[0] ?? 10, 10) - day;
    if (i) {
      const left = evaluate(emissions[i - 1], day);
      if (left * a < 0) ++segments.event;
      if ((left === 0) !== (a === 0)) ++segments.eventAtZero;
    }
    if (!dt) continue;
    if (!c) {
      if (!b && !a) ++segments.zeroPlateau;
      if (b && -a / b > 0 && -a / b < dt) ++segments.interior;
    } else {
      const discriminant = b * b - 4 * a * c;
      const uncertainty = 8 * eps * (b * b + Math.abs(4 * a * c));
      if (discriminant === 0) {
        if (-b / (2 * c) > 0 && -b / (2 * c) < dt) ++segments.tangent;
      } else if (Math.abs(discriminant) <= uncertainty) {
        ++segments.nearDiscriminant;
      } else if (discriminant > 0) {
        const q = -0.5 * (b + (b >= 0 ? 1 : -1) * Math.sqrt(discriminant));
        segments.interior += [q / c, a / q].filter(root => root > 0 && root < dt).length;
      }
    }
  }
}

const { buildApp } = await import(pathToFileURL(apiModule));
const requireApi = createRequire(pathToFileURL(apiModule));
const { readConfig } = requireApi('./config/index.js');
const { ProcessEngine } = requireApi('./services/engine.js');
const config = readConfig();
const app = buildApp(config);
const listen = app => app.listen({ host: '127.0.0.1', port: 0 });
const post = async (base, body, signal) => {
  const start = performance.now();
  const response = await fetch(base + '/api/v2/graph-generic/run', { method: 'POST', signal,
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = Buffer.from(await response.arrayBuffer());
  return { value: JSON.parse(data), status: response.status, bytes: data.length, wallMs: performance.now() - start,
    serverTiming: response.headers.get('server-timing') };
};
const reject = (reply, status, code) => {
  assert.deepEqual([reply.status, reply.value.error?.code], [status, code]);
  assert.equal(reply.value.observations, undefined);
  return { status, code };
};
const measure = ({ value, ...metrics }) => {
  const { configuration, nativeInstances, observationSources, observations, densityGains,
    observationProvenance, ...other } = value;
  const { hydratedQuantumKg, ...provenance } = observationProvenance;
  return { ...metrics, ...other, provenance };
};
const parity = (received, expected) => {
  assert.equal(received.status, 200, JSON.stringify(received.value.error));
  for (const name of ['configuration', 'observationProvenance', 'nativeInstances', 'observationSources',
    'densityGains', 'observations', 'frameCount', 'nativeModelCount', 'couplingCount', 'steps'])
    assert.deepEqual(received.value[name], expected.value[name], name);
};
let http;
try {
  const base = await listen(app);
  const response = await post(base, flux);
  parity(response, daily);
  await write('daily-http.json', response.value);
  const concurrent = await Promise.all([post(base, grid(flux, 0.5)), post(base, grid(flux, 0.1, 10))]);
  parity(concurrent[0], half);
  parity(concurrent[1], fine);
  const rejections = {
    webGrid: reject(await post(base, grid(flux, 0.1)), 400, 'INVALID_MODEL'),
    clientBudget: reject(await post(base, { ...flux, maxSteps: 1_000_000 }), 400, 'INVALID_MODEL'),
    clientMode: reject(await post(base, { ...flux, observationMode: 'native' }), 400, 'INVALID_MODEL'),
    unknownEndpoint: reject(await post(base, { ...flux, edges: [{ ...flux.edges[0], targetId: 'Unknown' }] }), 400, 'INVALID_MODEL'),
    duplicateEdge: reject(await post(base, { ...flux, edges: [flux.edges[0], flux.edges[0]] }), 400, 'INVALID_MODEL'),
  };
  delete process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION;
  rejections.passiveGrid = reject(await post(base, flux), 400, 'INVALID_MODEL');
  process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1';
  const timeout = buildApp({ ...config, timeoutMs: 10 });
  try {
    rejections.timeout = reject(await post(await listen(timeout), flux), 504, 'ENGINE_TIMEOUT');
  } finally {
    await timeout.close();
  }
  const singleConfig = { ...config, maxConcurrent: 1 };
  const firstLaunch = Promise.withResolvers();
  const single = buildApp(singleConfig, new ProcessEngine(singleConfig, (binary, args) => {
    const child = spawn(binary, args, { windowsHide: true });
    const closed = new Promise(resolve => child.once('close', resolve));
    firstLaunch.resolve({ child, closed });
    return child;
  }));
  try {
    const address = await listen(single);
    const abort = new AbortController();
    const pending = assert.rejects(post(address, flux, abort.signal), { name: 'AbortError' });
    const { child, closed } = await firstLaunch.promise;
    // Confirm the long request is actually occupying the runner before disconnecting.
    const small = grid(flux, 1, 1);
    const busy = await post(address, small);
    rejections.busy = reject(busy, 503, 'ENGINE_BUSY');
    abort.abort();
    await pending;
    await closed;
    assert(child.killed);
    const recovered = await post(address, small);
    assert.equal(recovered.status, 200);
    rejections.disconnect = { abort: 'AbortError', childKilled: true, slotReleased: true };
  } finally {
    await single.close();
  }
  http = { daily: measure(response), concurrent: concurrent.map(measure), rejections };
} finally {
  await app.close();
}
const report = { areaKm2, initialMass, diagnostics, maxIntegratedBalanceKg, maxIntegratedInterfaceErrorKg, maxTrapErrorKg,
  signChanges10d: signChanges, polynomialSegments10d: segments, trace: proof.trace,
  native: { spatial: measure(bare), daily: measure(daily), half: measure(half), fine10d: measure(fine) }, http };
await write('qualification.json', report);
console.log(JSON.stringify(report, null, 2));
