import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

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
