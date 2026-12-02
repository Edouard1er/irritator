import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [destination, source = 'build-graphe-6d-inverse/assets/gain'] = process.argv.slice(2);
assert(destination, 'Usage: node stage.mjs <new registry root> [graph-6d-gain root]');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const original = 'graph-6d-gain';
const directory = 'graph-6d-gain-observation';
const base = join(source, 'components', original);
const target = join(destination, 'components', directory);
const reference = 'web/apps/frontend/public/graphe/experience6d.json';
const ode = read(reference);
assert.equal(ode.provenance.solver, 'DOP853');
const library = 'build-graphe-6d-obs-fix/baseline-engine/lib/irritators-0.1.lib';
const nativeLibrary = sha(library);
assert.equal(nativeLibrary, '36524eb2fd2c49ec44115a66b780136e90b009e226be53483fdc1c166e26d9d4');
const audit = {
  source: resolve(source), nativeLibrary, core: sha('lib/include/irritator/core.hpp'),
  dop853: sha(reference), files: {}, scenarios: {},
};
// Irritator's JSON reader distinguishes real tokens from integer tokens.
const realFields = new Set(['begin', 'end', 'x', 'y', 'X', 'dQ', 'value', 'offset', 'coeff-0', 'coeff-1', 'k']);
const realArrays = new Set(['real', 'color', 'colors']);
const write = (file, value) => {
  const arrays = new WeakSet();
  const serialized = JSON.stringify(value, function (key, entry) {
    if (Array.isArray(entry) && realArrays.has(key)) arrays.add(entry);
    if (typeof entry === 'number' && (realFields.has(key) || arrays.has(this))) {
      const token = String(entry);
      return JSON.rawJSON(/[.eE]/.test(token) ? token : token + '.0');
    }
    return entry;
  }, 4);
  writeFileSync(file, serialized + '\n', { flag: 'wx' });
};

function extend(file, additions) {
  const component = read(join(base, file));
  const inputNames = new Set(component.children.map(child => child.name));
  let id = Math.max(...component.children.map(child => child.id));
  for (const [sourceName, x, y] of additions) {
    const name = 'obs_' + sourceName;
    assert(!inputNames.has(name));
    const sourceAtom = component.children.find(child => child.name === sourceName);
    assert(sourceAtom?.observable);
    component.children.push({
      id: ++id, x, y, name, configurable: false, observable: true,
      type: 'qss3_gain', dynamics: { k: 1 },
    });
    component.connections.push({
      type: 'internal', source: sourceAtom.id, 'port-source': 0,
      destination: id, 'port-destination': 0,
    });
  }
  return component;
}

const cell = extend('Cell.irt', [['growth', 1090, 120], ['derivative', 1290, 360]]);
cell.name = 'WeightedCellGainObservation';
const edge = extend('Edge.irt', [['flux', 650, 80]]);
edge.name = 'ConservativeExchangeObservation';
const graph = read(join(base, 'Graph.irt'));
graph.name = 'WeightedGraphGainObservation';
assert.deepEqual(graph.children.map(child => child.name).sort(),
  [...ode.nodes, ...ode.edges].map(instance => instance.id).sort());
for (const child of graph.children) {
  assert.equal(child.directory, original);
  assert.equal(child.path, 'user');
  assert.equal(child['component-type'], 'simple');
  assert.equal(child.file, ode.nodes.some(node => node.id === child.name) ? 'Cell.irt' : 'Edge.irt');
  child.directory = directory;
}
audit.atomsDeclared = ode.nodes.length * cell.children.length + ode.edges.length * edge.children.length;
assert.equal(audit.atomsDeclared, 214);

mkdirSync(destination);
mkdirSync(target, { recursive: true });
for (const [name, component] of Object.entries({ 'Cell.irt': cell, 'Edge.irt': edge, 'Graph.irt': graph })) {
  write(join(target, name), component);
  audit.files[name] = { source: sha(join(base, name)), output: sha(join(target, name)) };
}
for (const [scenario, name] of [['pure', 'WeightedPure.pirt'], ['logistic', 'Weighted.pirt']]) {
  const input = join(source, name);
  const project = read(input);
  assert.equal(project['component-directory'], original);
  assert.equal(project['component-path'], 'user');
  assert.equal(project['component-file'], 'Graph.irt');
  assert.equal(project.begin, 0);
  assert.equal(project.end, ode.scenarios[scenario].endDay);
  project['component-directory'] = directory;
  const params = new Map(project.parameters.global.map(entry => {
    assert.equal(entry.name, entry.access.at(-1));
    return [entry.access.join('/'), entry.parameter];
  }));
  assert.equal(params.size, 53);
  assert.equal(params.size, project.parameters.global.length);
  const parameter = (instance, atom, first, second = 0) => {
    assert.deepEqual(params.get(['root', instance, atom].join('/')),
      { real: [first, second, 0, 0], integer: [0, 0, 0, 0] });
  };
  for (const node of ode.nodes) {
    parameter(node.id, 'B', node.initialBiomassKg, .001);
    parameter(node.id, 'A', node.areaKm2);
    parameter(node.id, 'density', 1 / node.areaKm2);
    parameter(node.id, 'r', ode.scenarios[scenario].growthPerDay);
    parameter(node.id, 'kappa', node.capacityDensityKgKm2);
  }
  for (const link of ode.edges) parameter(link.id, 'G', link.conductanceKm2PerDay);
  const [group] = project.observations.global;
  assert.equal(project.observations.global.length, 1);
  const expected = [
    ...ode.nodes.flatMap(node => ['B', 'density', 'K', 'degree', 'growth', 'diffusion', 'derivative']
      .map(atom => 'root/' + node.id + '/' + atom)),
    ...ode.edges.flatMap(link => ['flux', 'reverse'].map(atom => 'root/' + link.id + '/' + atom)),
  ];
  assert.deepEqual(group.models.map(model => model.access.join('/')).sort(), expected.sort());
  const gains = group.models.filter(model => ['growth', 'derivative', 'flux'].includes(model.access.at(-1)))
    .map(model => {
      const observed = 'obs_' + model.access.at(-1);
      return { ...model, name: observed, access: [...model.access.slice(0, -1), observed] };
    });
  assert.equal(gains.length, 29);
  group.models.push(...gains);
  write(join(destination, name), project);
  audit.files[name] = { source: sha(input), output: sha(join(destination, name)) };
  audit.scenarios[scenario] = { parameters: params.size, originalObservations: expected.length, gains: gains.length };
}
write(join(destination, 'audit.json'), audit);
