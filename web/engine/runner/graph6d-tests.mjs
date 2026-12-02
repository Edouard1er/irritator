import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const gainVariant = 'graph-6d-gain-observation';
const divisionVariant = 'graph-density-weighted';
const runner = process.env.IRRITATOR_RUNNER ??
  fileURLToPath(new URL(`../../../build-web-test4/runner/irritator-runner${process.platform === 'win32' ? '.exe' : ''}`, import.meta.url));
const registry = new URL(`./graph6d/${gainVariant}/`, import.meta.url);
const experiment = new URL('../../../docs/graphe-6d/gain-observation/registry/', import.meta.url);
const topology = JSON.parse(readFileSync(new URL('../../apps/frontend/lib/graph-lab/topology-6d.json', import.meta.url)));
const sourceNames = { growth: 'obs_growth', derivative: 'obs_derivative', flux: 'obs_flux' };
const pathFor = (id, name) => `root/${id}/${name}`;
const cases = [
  { scenario: 'pure', filename: 'WeightedPure.pirt', horizon: 1000, rate: 0, densityError: 0.001306394, derivativeError: 0 },
  { scenario: 'logistic', filename: 'Weighted.pirt', horizon: 300, rate: 0.1, densityError: 0.001286963, derivativeError: 4e-15 },
];
const runAsync = promisify(execFile);

function invoke(bin, ...args) {
  const child = spawnSync(bin, ['--graph6d', ...args], { encoding: 'utf8', timeout: 15000, maxBuffer: 24 * 1024 * 1024 });
  assert.ifError(child.error);
  return child;
}

function completed(child) {
  assert.equal(child.status, 0, child.stderr);
  const result = JSON.parse(child.stdout);
  assert.equal(result.status, 'completed');
  return result;
}

test('6D production registry reuses the qualified components and instance parameters', () => {
  const components = Object.fromEntries(['Cell', 'Edge', 'Graph'].map(name => {
    const path = `components/${gainVariant}/${name}.irt`;
    const asset = readFileSync(new URL(path, registry));
    assert.deepEqual(asset, readFileSync(new URL(path, experiment)));
    return [name, JSON.parse(asset)];
  }));
  const { Cell, Edge, Graph } = components;
  assert.equal(Graph.children.length, 21);
  const cells = Graph.children.filter(child => child.file === 'Cell.irt');
  const edges = Graph.children.filter(child => child.file === 'Edge.irt');
  assert.equal(cells.length, 8);
  assert.equal(edges.length, 13);
  assert.equal(cells.length * Cell.children.length + edges.length * Edge.children.length, 214);
  for (const [component, names] of [[Cell, ['growth', 'derivative']], [Edge, ['flux']]]) {
    for (const name of names) {
      const source = component.children.find(child => child.name === name);
      const gain = component.children.find(child => child.name === sourceNames[name]);
      assert.equal(gain.type, 'qss3_gain');
      assert.equal(gain.dynamics.k, 1);
      assert.deepEqual(component.connections.filter(link => link.destination === gain.id), [
        { type: 'internal', source: source.id, 'port-source': 0, destination: gain.id, 'port-destination': 0 },
      ]);
      assert.ok(component.connections.every(link => link.source !== gain.id));
    }
  }
  for (const { filename, rate, horizon } of cases) {
    const production = JSON.parse(readFileSync(new URL(filename, registry)));
    const qualified = JSON.parse(readFileSync(new URL(filename, experiment)));
    assert.equal(production.end, horizon);
    assert.equal(qualified.observations.global[0].models.length, 111);
    qualified.observations.global[0].models = qualified.observations.global[0].models
      .filter(({ access }) => !(access.at(-1) in sourceNames));
    assert.deepEqual(production, qualified);
    assert.equal(production.observations.global[0].models.length, 82);
    const parameters = Object.fromEntries(production.parameters.global.map(({ access, parameter }) =>
      [access.join('/'), parameter.real]));
    assert.equal(Object.keys(parameters).length, 53);
    for (const cell of topology.nodes) {
      assert.deepEqual(parameters[pathFor(cell.id, 'B')].slice(0, 2), [cell.initialBiomassKg, 0.001]);
      assert.equal(parameters[pathFor(cell.id, 'A')][0], cell.areaKm2);
      assert.equal(parameters[pathFor(cell.id, 'r')][0], rate);
      assert.equal(parameters[pathFor(cell.id, 'kappa')][0], cell.capacityDensityKgKm2);
      assert.equal(parameters[pathFor(cell.id, 'density')][0], 1 / cell.areaKm2);
    }
    for (const edge of topology.edges)
      assert.equal(parameters[pathFor(edge.id, 'G')][0], edge.conductanceKm2PerDay);
  }
});

for (const { scenario, horizon, densityError, derivativeError } of cases) {
  test(`6D ${scenario} defaults to 82 named native observations of 232 expanded atoms`, () => {
    const result = completed(invoke(runner, scenario));
    const { observations, observationSources: sources, frameCount } = result;
    assert.equal(result.nativeVariant, gainVariant);
    assert.equal(result.nativeModelCount, 232);
    assert.equal(frameCount, 10 * horizon + 1);
    assert.equal(Object.keys(observations).length, 82);
    assert.deepEqual(Object.keys(observations), Object.keys(sources));
    for (const [path, series] of Object.entries(observations)) {
      const parts = path.split('/');
      const output = parts.at(-1);
      assert.equal(sources[path], pathFor(parts[1], sourceNames[output] ?? output));
      assert.equal(series.length, frameCount);
      assert.ok(series.every(Number.isFinite));
    }
    let maxDensityError = 0;
    let maxDerivativeError = 0;
    const get = (id, name) => observations[pathFor(id, name)];
    for (const { id, areaKm2 } of topology.nodes) {
      const [b, density, derivative, growth, diffusion] =
        ['B', 'density', 'derivative', 'growth', 'diffusion'].map(name => get(id, name));
      for (let i = 0; i < frameCount; i++) {
        maxDensityError = Math.max(maxDensityError, Math.abs(density[i] - b[i] / areaKm2));
        maxDerivativeError = Math.max(maxDerivativeError, Math.abs(derivative[i] - growth[i] - diffusion[i]));
      }
    }
    assert.ok(Math.abs(maxDensityError - densityError) < 1e-9, String(maxDensityError));
    assert.ok(maxDerivativeError <= derivativeError, String(maxDerivativeError));
    for (const { id } of topology.edges)
      assert.ok(get(id, 'flux').every((sample, i) => sample === -get(id, 'reverse')[i]), id);
  });
}

test('6D keeps the historical division registry available and rejects other registries', () => {
  const result = completed(invoke(runner, 'logistic', divisionVariant));
  assert.equal(result.nativeVariant, divisionVariant);
  assert.equal(result.nativeModelCount, 203);
  assert.equal(result.observationSources['root/E1_3/flux'], 'root/E1_3/flux');
  assert.notEqual(invoke(runner, 'pure', '../registry').status, 0);
});

test('6D derives density.k from A before native initialization', t => {
  const scratch = mkdtempSync(join(dirname(runner), 'test-graph6d-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const binary = join(scratch, basename(runner));
  const assets = join(scratch, 'graph6d', gainVariant);
  mkdirSync(assets, { recursive: true });
  cpSync(runner, binary, { preserveTimestamps: true });
  cpSync(registry, assets, { recursive: true });
  const path = join(assets, 'WeightedPure.pirt');
  const project = readFileSync(path, 'utf8');
  // Change only C0/A. Preserve the real token types required by the native archive.
  const area = /("access":\s*\[\s*"root",\s*"C0",\s*"A"\s*\],\s*"parameter":\s*\{\s*"real":\s*\[\s*)1\.0/;
  assert.match(project, area);
  writeFileSync(path, project.replace(area, (_, prefix) => prefix + '2.0'));
  const result = completed(invoke(binary, 'pure'));
  assert.equal(result.observations['root/C0/B'][0], 140);
  assert.equal(result.observations['root/C0/density'][0], 70);
  for (const invalid of ['0.0', '-1.0', '1e-310']) {
    writeFileSync(path, project.replace(area, (_, prefix) => prefix + invalid));
    const child = invoke(binary, 'pure');
    assert.notEqual(child.status, 0);
    assert.match(child.stderr, /Invalid surface at root\/C0\/A/);
  }
});

function configuration(scenario = 'pure', endDay = 1000, quantumKg = 0.001, sampleStepDay = 0.1) {
  return {
    schemaVersion: 2, scenario, simulation: { endDay, quantumKg, sampleStepDay },
    populations: topology.nodes.map(({ id, initialBiomassKg, areaKm2, capacityDensityKgKm2 }) =>
      ({ id, initialBiomassKg, areaKm2, growthPerDay: scenario === 'pure' ? 0 : 0.1, capacityDensityKgKm2 })),
    edges: topology.edges.map(({ id, conductanceKm2PerDay }) => ({ id, conductanceKm2PerDay })),
  };
}

const processOptions = { encoding: 'utf8', timeout: 15000, maxBuffer: 24 * 1024 * 1024 };
const configured = (config, bin = runner) => spawnSync(bin, ['--graph6d-configured'], {
  ...processOptions, input: typeof config === 'string' ? config : JSON.stringify(config),
});
const samples = (result, id, atom) => result.observations[pathFor(id, atom)];
const close = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected} (±${tolerance})`);

function compareObservations(result, reference) {
  assert.deepEqual(Object.keys(result.observations), Object.keys(reference.observations));
  let count = 0;
  for (const [path, series] of Object.entries(result.observations)) {
    const expected = reference.observations[path];
    assert.equal(series.length, expected.length, path);
    for (let i = 0; i < series.length; i++) {
      if (series[i] !== expected[i]) assert.equal(series[i], expected[i], `${path}[${i}]`);
      count++;
    }
  }
  return count;
}

test('PARAM-A matches every observation from native v1 and the integration captures when supplied', t => {
  let count = 0;
  for (const { scenario, horizon } of cases) {
    const requested = configuration(scenario, horizon);
    const child = configured(requested);
    const result = completed(child);
    assert.deepEqual(result.configuration, requested);
    assert.equal(result.schemaVersion, 2);
    assert.equal(result.endDay, horizon);
    const historical = completed(invoke(runner, scenario));
    assert.deepEqual(result.observationSources, historical.observationSources);
    count += compareObservations(result, historical);
    const proof = process.env.IRRITATOR_GRAPH6D_BASELINE;
    if (proof) {
      const capture = JSON.parse(readFileSync(join(proof, scenario + '-http.json'), 'utf8'));
      assert.equal(compareObservations(result, capture), result.frameCount * 82);
    }
    t.diagnostic(JSON.stringify({ scenario, bytes: Buffer.byteLength(child.stdout), steps: result.steps,
      prepareMs: result.prepareMs, simulationMs: result.simulationMs, serializationMs: result.serializationMs }));
  }
  assert.equal(count, 1_066_164);
});

test('PARAM-B applies area and derives native density gain and capacity', () => {
  const config = configuration('pure', 3);
  config.populations[0].areaKm2 = 2;
  const result = completed(configured(config));
  assert.equal(result.configuration.populations[0].areaKm2, 2);
  assert.equal(result.densityGains.C0, 0.5);
  assert.equal(samples(result, 'C0', 'B')[0], 140);
  assert.equal(samples(result, 'C0', 'density')[0], 70);
  assert.equal(samples(result, 'C0', 'K')[0], 200);
});

test('PARAM-C conserves mass numerically and approaches 20 kg/km² in pure diffusion', t => {
  const config = configuration('pure', 1000, 0.001, 1);
  config.populations[0].initialBiomassKg = 280;
  const result = completed(configured(config));
  const biomass = config.populations.map(({ id }) => samples(result, id, 'B'));
  const mass = index => biomass.reduce((sum, series) => sum + series[index], 0);
  const theoretical = 280 / config.populations.reduce((sum, cell) => sum + cell.areaKm2, 0);
  const errors = Array.from({ length: result.frameCount }, (_, index) => Math.abs(mass(index) - 280));
  assert.equal(mass(0), 280);
  assert.equal(theoretical, 20);
  assert.ok(Math.max(...errors) < 0.01);
  const finalDensities = config.populations.map(({ id }) => samples(result, id, 'density').at(-1));
  for (const density of finalDensities) close(density, theoretical, 0.01);
  t.diagnostic(JSON.stringify({ theoretical, finalDensities, finalMass: mass(result.frameCount - 1), maxMassError: Math.max(...errors) }));
});

test('PARAM-D observes half conductance and an inactive edge', () => {
  for (const [conductance, expected] of [[0.08, 11.2], [0.04, 5.6], [0, 0]]) {
    const config = configuration('pure', 4);
    config.edges.find(({ id }) => id === 'E0_2').conductanceKm2PerDay = conductance;
    const result = completed(configured(config));
    close(samples(result, 'E0_2', 'flux')[0], expected);
    if (conductance === 0)
      for (const atom of ['flux', 'reverse']) assert.ok(samples(result, 'E0_2', atom).every(value => value === 0));
  }
});

test('PARAM-E checks initial derivatives for heterogeneous logistic growth', t => {
  const config = configuration('logistic', 150, 0.001, 1);
  Object.assign(config.populations[0], { growthPerDay: 0.25, capacityDensityKgKm2: 160 });
  Object.assign(config.populations[1], { initialBiomassKg: 20, growthPerDay: 0.04, capacityDensityKgKm2: 70 });
  Object.assign(config.populations[3], { initialBiomassKg: 10, growthPerDay: 0.15, capacityDensityKgKm2: 120 });
  const result = completed(configured(config));
  const diffusion = Object.fromEntries(config.populations.map(cell => [cell.id, 0]));
  const cells = Object.fromEntries(config.populations.map(cell => [cell.id, cell]));
  for (const { id, sourceId, targetId } of topology.edges) {
    const a = cells[sourceId], b = cells[targetId];
    const flux = config.edges.find(edge => edge.id === id).conductanceKm2PerDay *
      (a.initialBiomassKg / a.areaKm2 - b.initialBiomassKg / b.areaKm2);
    diffusion[sourceId] -= flux;
    diffusion[targetId] += flux;
  }
  const derivative = {};
  for (const { id, initialBiomassKg: biomass, areaKm2, growthPerDay, capacityDensityKgKm2 } of config.populations) {
    const capacity = areaKm2 * capacityDensityKgKm2;
    const growth = growthPerDay * biomass * (1 - biomass / capacity);
    derivative[id] = samples(result, id, 'derivative')[0];
    close(samples(result, id, 'growth')[0], growth);
    close(samples(result, id, 'K')[0], capacity);
    close(derivative[id], growth + diffusion[id]);
  }
  t.diagnostic(JSON.stringify({ derivative, finalC0: samples(result, 'C0', 'B').at(-1),
    finalC1: samples(result, 'C1', 'B').at(-1) }));
});

test('PARAM-F keeps all three grids aligned including day zero and the endpoint', t => {
  for (const [end, quantum] of [[1, 0.005], [17, 0.0007], [47, 0.002]]) {
    const fine = completed(configured(configuration('logistic', end, quantum, 0.1)));
    for (const [step, stride] of [[0.5, 5], [1, 10]]) {
      const coarse = completed(configured(configuration('logistic', end, quantum, step)));
      assert.equal(coarse.beginDay, 0);
      assert.equal(coarse.endDay, end);
      assert.equal(coarse.observationStepDay, 0.01);
      assert.equal(coarse.sampleStepDay, step);
      assert.equal(coarse.configuration.simulation.quantumKg, quantum);
      assert.equal(coarse.frameCount, end / step + 1);
      assert.deepEqual(Object.keys(coarse.observations), Object.keys(fine.observations));
      for (const [path, series] of Object.entries(coarse.observations)) {
        assert.ok(series.every(Number.isFinite));
        assert.deepEqual(series, fine.observations[path].filter((_, index) => index % stride === 0), path);
      }
      t.diagnostic(`${end} d · ${quantum} kg · ${step} d · ${coarse.frameCount} frames`);
    }
  }
});

test('PARAM-G isolates consecutive and concurrent runs and preserves native projects', async () => {
  const files = [registry, new URL('./graph6d/', import.meta.url)].flatMap((base, index) => [
    'Weighted.pirt', 'WeightedPure.pirt', ...['Graph', 'Cell', 'Edge'].map(name =>
      `components/${index === 0 ? gainVariant : divisionVariant}/${name}.irt`),
  ].map(path => new URL(path, base)));
  const hashes = () => files.map(file => createHash('sha256').update(readFileSync(file)).digest('hex'));
  const before = hashes();
  const a = configuration('pure', 5, 0.001, 0.5);
  const b = configuration('logistic', 7, 0.002, 1);
  a.populations[0].areaKm2 = 2;
  b.populations[0].initialBiomassKg = 80;
  const sequential = [a, b, a].map(config => completed(configured(config)));
  const concurrent = await Promise.all([a, b].map(config => {
    const pending = runAsync(runner, ['--graph6d-configured'], processOptions);
    pending.child.stdin.end(JSON.stringify(config));
    return pending.then(child => JSON.parse(child.stdout));
  }));
  assert.deepEqual(concurrent.map(result => result.configuration), [a, b]);
  compareObservations(sequential[0], sequential[2]);
  compareObservations(sequential[0], concurrent[0]);
  compareObservations(sequential[1], concurrent[1]);
  assert.deepEqual(hashes(), before);
});

test('PARAM-H rejects invalid configurations at the native runner boundary', () => {
  for (const mutate of [
    config => { config.populations[0].initialBiomassKg = -1; },
    config => { config.populations[0].areaKm2 = 0; },
    config => { config.populations[0].areaKm2 = 1e-310; },
    config => { config.populations[0].growthPerDay = -0.1; },
    config => { config.populations[0].growthPerDay = 0.1; },
    config => { config.populations[0].capacityDensityKgKm2 = 0; },
    config => { config.edges[0].conductanceKm2PerDay = -1; },
    config => { config.edges[0].id = 'E0_7'; },
    config => { config.populations[0].id = 'C8'; },
    config => { config.populations[1].id = 'C0'; },
    config => { config.edges[1].id = config.edges[0].id; },
    config => { delete config.populations[0].areaKm2; },
    config => { config.populations[0].areaKm2 = '1'; },
    config => { config.populations[0].areaKm2 = Infinity; },
    config => { config.simulation.endDay = 1.5; },
    config => { config.simulation.endDay = 0; },
    config => { config.simulation.endDay = 1001; },
    config => { config.simulation.sampleStepDay = 0.01; },
    config => { config.simulation.quantumKg = 0; },
    config => { config.project = '../Weighted.pirt'; },
  ]) {
    const config = configuration();
    mutate(config);
    const child = configured(config);
    assert.ifError(child.error);
    assert.equal(child.status, 2, JSON.stringify(config));
    assert.equal(JSON.parse(child.stdout).error.code, 'INVALID_MODEL');
  }
  const valid = JSON.stringify(configuration());
  for (const [input, code] of [
    [valid.replace('"areaKm2":1', '"areaKm2":1e309'), 'INVALID_JSON'],
    [valid.padEnd(4097, ' '), 'LIMIT_EXCEEDED'],
  ]) {
    const child = configured(input);
    assert.equal(child.status, 2);
    assert.equal(JSON.parse(child.stdout).error.code, code);
  }
});
