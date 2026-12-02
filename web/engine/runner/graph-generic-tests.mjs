import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const runner = resolve(process.env.IRRITATOR_RUNNER ?? 'build-guiers-native-graph-generic/runner/irritator-runner.exe');
const proof = process.env.IRRITATOR_GENERIC_PROOF;
const cli = process.env.IRRITATOR_GENERIC_CLI;
const historical = process.env.IRRITATOR_GRAPH6D_BASELINE;
const topology6d = JSON.parse(await readFile(new URL('../../apps/frontend/lib/graph-lab/topology-6d.json', import.meta.url)));

function execute(executable, args, options = {}) {
  return spawnSync(executable, args, { encoding: 'utf8', timeout: 90_000, maxBuffer: 26 * 1024 * 1024, ...options });
}

function run(config, command = '--graph-generic') {
  return execute(runner, [command], { input: JSON.stringify(config) });
}

function get(result) {
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

const cell = (id, initialBiomassKg, areaKm2 = 1, growthPerDay = 0, capacityDensityKgKm2 = 100) =>
  ({ id, position: { x: 160, y: 160 }, initialBiomassKg, areaKm2, growthPerDay, capacityDensityKgKm2 });
const edge = (id, sourceId, targetId, conductanceKm2PerDay = 0.05) => ({ id, sourceId, targetId, conductanceKm2PerDay });
const graph = (populations, edges, endDay, sampleStepDay = 0.1, observationProfile = 'complete') =>
  ({ schemaVersion: 1, kind: 'graph-generic', simulation: { beginDay: 0, endDay, quantumKg: 0.001, sampleStepDay },
    observationProfile, populations, edges });
const pair = graph([cell('A', 100), cell('B', 100, 3)], [edge('AB', 'B', 'A')], 180);
const cross = graph([cell('Centre', 100), ...Array.from({ length: 4 }, (_, i) => cell('P' + i, 0))],
  Array.from({ length: 4 }, (_, i) => edge('E' + i, 'Centre', 'P' + i)), 60);
const disconnected = graph([cell('A', 100), cell('B', 0), cell('C', 5), cell('D', 55, 2), cell('S', 7)],
  [edge('AB', 'A', 'B'), edge('BC', 'B', 'C', 0), edge('CD', 'C', 'D')], 160, 0.5);
const logistics = graph([cell('A', 140, 2, 0.25, 160), cell('B', 36, 3, 0.04, 70)], [edge('AB', 'A', 'B')], 150);

function historicalGraph(scenario) {
  const pure = scenario === 'pure';
  return graph(topology6d.nodes.map(node => ({ ...cell(node.id, node.initialBiomassKg, node.areaKm2, pure ? 0 : 0.1),
    position: { x: node.x, y: node.y } })), topology6d.edges, pure ? 1000 : 300);
}

function lattice() {
  const cells = [], edges = [];
  const id = (row, col) => 'C' + row + col;
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 5; col++) {
      const name = id(row, col);
      cells.push({ ...cell(name, row === 2 && col === 2 ? 100 : 0), position: { x: 110 + col * 110, y: 55 + row * 82 } });
      if (row < 4) edges.push(edge('V' + row + col, name, id(row + 1, col)));
      if (col < 4) edges.push(edge('H' + row + col, name, id(row, col + 1)));
    }
  return graph(cells, edges, 400, 1);
}

function synthetic() {
  const id = index => 'N' + String(index).padStart(2, '0');
  const cells = Array.from({ length: 100 }, (_, i) => ({ ...cell(id(i), i === 0 ? 100 : 0),
    position: { x: 42 + i % 10 * 64, y: 35 + Math.floor(i / 10) * 43 } }));
  const edges = cells.flatMap(({ id: from }, i) => [1, 2, 10].map(offset =>
    edge('E' + i + '_' + offset, from, id((i + offset) % 100))));
  return graph(cells, edges, 10, 0.5);
}

function series(output, id, name = 'B') {
  return output.observations['root/' + id + '/' + name];
}

function maxError(values, expected) {
  return values.reduce((maximum, value, i) => Math.max(maximum, Math.abs(value - expected(i))), 0);
}

function massError(output, ids, mass) {
  return maxError(series(output, ids[0]).map((_, i) => ids.reduce((sum, id) => sum + series(output, id)[i], 0)), () => mass);
}

const metrics = {};
function simulate(label, config) {
  const native = run(config);
  const output = get(native);
  assert.equal(output.solver, 'QSS3');
  assert.equal(output.observationStepDay, 0.01);
  const { populations, edges } = config;
  assert.equal(Object.keys(output.observations).length, config.observationProfile === 'complete' ? 7 * populations.length + 2 * edges.length : populations.length);
  assert.equal(output.frameCount, Math.round(config.simulation.endDay / config.simulation.sampleStepDay) + 1);
  for (const values of Object.values(output.observations)) {
    assert.equal(values.length, output.frameCount);
    assert(values.every(Number.isFinite));
  }
  metrics[label] = Object.fromEntries(['nativeModelCount', 'declaredModelCount', 'couplingCount', 'steps', 'generationMs', 'loadMs',
    'initializationMs', 'simulationMs', 'collectionMs', 'serializationMs', 'rawCount', 'publicationCount', 'frameCount']
    .map(key => [key, output[key]]));
  Object.assign(metrics[label], { populations: populations.length, edges: edges.length, bytes: Buffer.byteLength(native.stdout) });
  return output;
}

function diagnostics(output, graph) {
  let reverseError = 0, derivativeError = 0, diffusionError = 0;
  for (const { id } of graph.edges)
    reverseError = Math.max(reverseError, maxError(series(output, id, 'flux'), i => -series(output, id, 'reverse')[i]));
  for (const { id } of graph.populations)
    derivativeError = Math.max(derivativeError, maxError(series(output, id, 'derivative'),
      i => series(output, id, 'growth')[i] + series(output, id, 'diffusion')[i]));
  for (let i = 0; i < output.frameCount; i++)
    diffusionError = Math.max(diffusionError, Math.abs(graph.populations.reduce((sum, { id }) => sum + series(output, id, 'diffusion')[i], 0)));
  assert(reverseError < 1e-12 && derivativeError < 1e-10 && diffusionError < 1e-10);
  return { reverseError, derivativeError, diffusionError };
}

async function stage(label, config) {
  if (!proof) return;
  const directory = resolve(proof, 'native-projects', label);
  const files = get(run(config, '--graph-generic-export'));
  await mkdir(directory, { recursive: true });
  for (const [path, content] of Object.entries(files)) {
    const file = join(directory, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content + '\n', { flag: 'wx' });
  }
  return directory;
}

async function checkCli(label, directory, output) {
  if (!cli || !directory) return;
  const command = join(directory, 'irritator-cli-0.1.exe');
  await copyFile(resolve(cli), command);
  const registry = join(directory, 'share', 'irritator-0.1', 'components', 'graph-6d-gain-observation');
  await mkdir(registry, { recursive: true });
  for (const name of ['Cell.irt', 'Edge.irt', 'CustomGraph.irt'])
    await copyFile(join(directory, 'components', 'graph-6d-gain-observation', name), join(registry, name));
  const results = join(directory, 'cli-results');
  await mkdir(results);
  const executed = execute(command, ['--csv', '--output', results, 'CustomGraph.pirt'], { cwd: directory });
  assert.ifError(executed.error);
  assert.equal(executed.status, 0, executed.stderr + executed.stdout);

  const map = JSON.parse(await readFile(join(directory, 'observations-map.json'), 'utf8'));
  const dt = output.sampleStepDay;
  const byModel = new Map(Object.entries(map).map(([key, entry]) => {
    assert.equal(entry.path, output.observationSources[key]);
    return [String(entry.id), { key, samples: Array(output.frameCount).fill(NaN), index: 0, previous: NaN }];
  }));
  const fillBefore = (channel, time) => {
    while (channel.index < output.frameCount && Number.isFinite(channel.previous) && channel.index * dt < time - 1e-6)
      channel.samples[channel.index++] = channel.previous;
  };
  for await (const line of createInterface({ input: createReadStream(join(results, 'CustomGraph-0-0000.csv')), crlfDelay: Infinity })) {
    if (line.startsWith('t,') || !line) continue;
    const [timeText, model, , valueText] = line.split(',');
    const channel = byModel.get(model);
    assert(channel, 'Unexpected CLI model id ' + model);
    const time = Number(timeText), value = Number(valueText), i = Math.round(time / dt);
    fillBefore(channel, time);
    channel.previous = value;
    if (i < output.frameCount && Math.abs(time - i * dt) <= 1e-6) {
      channel.samples[i] = value;
      channel.index = Math.max(channel.index, i + 1);
    }
  }
  let maximum = 0;
  for (const { key, samples, ...channel } of byModel.values()) {
    fillBefore({ ...channel, samples }, output.endDay + 2e-6);
    maximum = Math.max(maximum, maxError(samples, i => output.observations[key][i]));
  }
  assert(maximum < 1e-8, 'CLI grid error ' + maximum);
  metrics[label].standaloneCliMaximum = maximum;
  metrics[label].standaloneCliValues = output.frameCount * byModel.size;
}

test('GENERIC-A · unequal surfaces and two-cell closed form', async t => {
  const output = simulate('A', pair);
  assert.equal(output.configuration.edges[0].sourceId, 'A');
  const d = pair.simulation.sampleStepDay;
  const analytic = Math.max(maxError(series(output, 'A'), i => 50 + 50 * Math.exp(-i * d / 15)),
    maxError(series(output, 'B'), i => 150 - 50 * Math.exp(-i * d / 15)));
  const mass = massError(output, ['A', 'B'], 200);
  const finalDensities = ['A', 'B'].map(id => series(output, id, 'density').at(-1));
  assert(analytic < 0.003 && mass < 0.003 && finalDensities.every(value => Math.abs(value - 50) < 0.003));
  const moved = structuredClone(pair);
  moved.populations[0].position = { x: 600, y: 300 };
  assert.deepEqual(get(run(moved)).observations, output.observations);
  const biomass = structuredClone(pair);
  biomass.observationProfile = 'biomass';
  const partial = get(run(biomass));
  assert.deepEqual(Object.keys(partial.observations), ['root/A/B', 'root/B/B']);
  assert.deepEqual(series(partial, 'A'), series(output, 'A'));
  assert.deepEqual(series(partial, 'B'), series(output, 'B'));
  Object.assign(metrics.A, { analytic, mass, finalDensities, ...diagnostics(output, pair) });
  await checkCli('A', await stage('A', pair), output);
  t.diagnostic(JSON.stringify(metrics.A));
});

test('GENERIC-B · native degree-four sum and five-cell closed form', async t => {
  const output = simulate('B', cross);
  const d = cross.simulation.sampleStepDay;
  const analytic = Math.max(maxError(series(output, 'Centre'), i => 20 + 80 * Math.exp(-0.25 * i * d)),
    ...cross.populations.slice(1).map(({ id }) => maxError(series(output, id), i => 20 - 20 * Math.exp(-0.25 * i * d))));
  const mass = massError(output, cross.populations.map(({ id }) => id), 100);
  assert(analytic < 0.003 && mass < 0.004);
  assert(series(output, 'Centre', 'degree').every(value => value === 4));
  Object.assign(metrics.B, { analytic, mass, ...diagnostics(output, cross) });
  await stage('B', cross);
  t.diagnostic(JSON.stringify(metrics.B));
});

test('GENERIC-C · historical pure and logistic projects in all 82 channels', async t => {
  for (const scenario of ['pure', 'logistic']) {
    const config = historicalGraph(scenario), label = 'C-' + scenario;
    const output = simulate(label, config);
    const reference = get(execute(runner, ['--graph6d', scenario]));
    assert.deepEqual(output.observationSources, reference.observationSources);
    let maximum = 0, unequal = 0;
    const prior = historical ? JSON.parse(await readFile(join(historical, scenario + '-http.json'), 'utf8')) : undefined;
    let archivedMaximum = 0;
    for (const [path, series] of Object.entries(output.observations)) {
      maximum = Math.max(maximum, maxError(series, i => reference.observations[path][i]));
      unequal += series.filter((x, i) => x !== reference.observations[path][i]).length;
      if (prior) archivedMaximum = Math.max(archivedMaximum, maxError(series, i => prior.observations[path][i]));
    }
    assert(maximum < 1e-8 && archivedMaximum < 1e-8);
    Object.assign(metrics[label], { maximum, unequal, ...(prior && { archivedMaximum }), ...diagnostics(output, config) });
    await stage(label, config);
    t.diagnostic(JSON.stringify(metrics[label]));
  }
});

test('GENERIC-D · lattice symmetry, mass and final density', async t => {
  const config = lattice(), output = simulate('D', config);
  const mass = massError(output, config.populations.map(({ id }) => id), 100);
  let symmetry = 0, equilibrium = 0;
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      const values = series(output, 'C' + r + c);
      for (const id of ['C' + c + r, 'C' + (4 - r) + c, 'C' + r + (4 - c)])
        symmetry = Math.max(symmetry, maxError(values, i => series(output, id)[i]));
      equilibrium = Math.max(equilibrium, Math.abs(series(output, 'C' + r + c, 'density').at(-1) - 4));
    }
  assert(mass < 0.01 && symmetry < 0.004 && equilibrium < 0.004);
  Object.assign(metrics.D, { mass, symmetry, equilibrium, ...diagnostics(output, config) });
  await stage('D', config);
  t.diagnostic(JSON.stringify(metrics.D));
});

test('GENERIC-E · zero conductance, independent active components, and isolated cell', async t => {
  const output = simulate('E', disconnected);
  assert(series(output, 'BC', 'flux').every(value => value === 0));
  assert(series(output, 'BC', 'reverse').every(value => value === 0));
  for (const [id, expected] of [['A', 1], ['B', 2], ['C', 2], ['D', 1], ['S', 0]])
    assert(series(output, id, 'degree').every(value => value === expected));
  for (const name of ['diffusion', 'derivative', 'growth'])
    assert(series(output, 'S', name).every(value => value === 0));
  const massAB = massError(output, ['A', 'B'], 100);
  const massCD = massError(output, ['C', 'D'], 60);
  const massS = massError(output, ['S'], 7);
  const equilibrium = Math.max(...[['A', 50], ['B', 50], ['C', 20], ['D', 20], ['S', 7]].map(([id, density]) =>
    Math.abs(series(output, id, 'density').at(-1) - density)));
  assert(massAB < 0.003 && massCD < 0.003 && massS === 0 && equilibrium < 0.004);
  Object.assign(metrics.E, { massAB, massCD, massS, equilibrium, ...diagnostics(output, disconnected) });
  await checkCli('E', await stage('E', disconnected), output);
  t.diagnostic(JSON.stringify(metrics.E));
});

test('GENERIC-E · rejection of bad references, duplicate edges, loops and separate budgets', () => {
  for (const change of [
    input => { input.edges[0].targetId = 'Missing'; },
    input => { input.edges.push(edge('Duplicate', 'A', 'B')); },
    input => { input.edges[0].targetId = 'B'; },
    input => { input.edges[0].id = 'A'; },
    input => { input.populations[0].areaKm2 = 0; },
    input => { input.populations[0].position.x = Infinity; },
  ]) {
    const invalid = structuredClone(pair);
    change(invalid);
    const result = run(invalid);
    assert.equal(result.status, 2);
    assert.equal(JSON.parse(result.stdout).error.code, 'INVALID_MODEL');
  }
  const max = synthetic();
  max.simulation.endDay = 1000;
  max.simulation.sampleStepDay = 1;
  let result = run(max);
  assert.match(JSON.parse(result.stdout).error.message, /Web grid/);
  max.simulation.endDay = 100;
  result = run(max);
  assert.match(JSON.parse(result.stdout).error.message, /Native observation grid/);
});

test('GENERIC-F · heterogeneous capacities and measured initial derivatives', async t => {
  const output = simulate('F', logistics);
  const flux = 0.05 * (140 / 2 - 36 / 3);
  const expected = [0.25 * 140 * (1 - 140 / 320) - flux, 0.04 * 36 * (1 - 36 / 210) + flux];
  const derivative = ['A', 'B'].map(id => series(output, id, 'derivative')[0]);
  assert(maxError(derivative, i => expected[i]) < 1e-10);
  assert.deepEqual(['A', 'B'].map(id => series(output, id, 'K')[0]), [320, 210]);
  const finalBiomasses = ['A', 'B'].map(id => series(output, id).at(-1));
  assert(finalBiomasses.every((value, i) => Math.abs(value - [320, 210][i]) > 1));
  Object.assign(metrics.F, { derivative, expected, finalBiomasses, ...diagnostics(output, logistics) });
  await checkCli('F', await stage('F', logistics), output);
  t.diagnostic(JSON.stringify(metrics.F));
});

test('100 populations and 300 edges · degree six and full native observations', t => {
  const config = synthetic(), output = simulate('synthetic', config);
  assert(series(output, 'N00', 'degree').every(value => value === 6));
  const mass = massError(output, config.populations.map(({ id }) => id), 100);
  assert(mass < 0.02);
  Object.assign(metrics.synthetic, { mass, ...diagnostics(output, config) });
  t.diagnostic(JSON.stringify(metrics.synthetic));
});

test('generic graph v2 · native density quanta and observation provenance', () => {
  const config = graph([cell('A', 0.00002, 0.000004), cell('B', 30, 3)], [edge('AB', 'B', 'A', 0.00025)], 1);
  config.schemaVersion = 2;
  delete config.simulation.quantumKg;
  config.simulation.quantum = { unit: 'kg/km2', value: 0.001 };
  config.observationProfile = 'spatial-flux';
  const native = get(run(config));
  assert.equal(native.schemaVersion, 2);
  assert.equal(native.observations['root/A/density'][0], 5);
  assert.equal(native.observations['root/AB/flux'][0], -0.00125);
  assert.deepEqual(native.observationSources, {
    'root/A/B': 'root/A/B', 'root/A/density': 'root/A/density',
    'root/B/B': 'root/B/B', 'root/B/density': 'root/B/density', 'root/AB/flux': 'root/AB/obs_flux',
  });
  const exported = JSON.parse(get(run(config, '--graph-generic-export'))['CustomGraph.pirt']);
  for (const p of config.populations) {
    const b = exported.parameters.global.find(entry => entry.access.join('/') === 'root/' + p.id + '/B');
    assert.equal(b.parameter.real[1], p.areaKm2 * config.simulation.quantum.value);
  }
  config.populations[0].areaKm2 = 0.000003;
  assert.equal(JSON.parse(run(config).stdout).error.code, 'INVALID_MODEL');
});

test.after(async () => {
  if (proof) await writeFile(join(proof, 'native-metrics.json'), JSON.stringify(metrics, null, 2) + '\n', { flag: 'wx' });
});
