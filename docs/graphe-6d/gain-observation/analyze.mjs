import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const [results] = process.argv.slice(2);
assert(results, 'Usage: node analyze.mjs <results directory>');
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const { nodes, edges, scenarios } = json('web/apps/frontend/public/graphe/experience6d.json');
const timings = json(join(results, 'timings.json'));
const modes = ['baseline', 'silent', 'full', 'replace'];
const atom = path => path.split('/').at(-1);
const terminal = path => atom(path).startsWith('obs_');
const replaced = path => ['growth', 'derivative', 'flux'].includes(atom(path)) ?
  path.slice(0, path.lastIndexOf('/') + 1) + 'obs_' + atom(path) : path;
const pathOf = (instance, label) => 'root/' + instance + '/' + label;
const sourcePath = 'root/E1_3/flux';
const polynomial = ({ day, coefficients: [value, slope, q] }, t) => value + (t - day) * (slope + (t - day) * q);
const digest = value => createHash('sha256').update(value).digest('hex');
const nodeIndex = new Map(nodes.map((node, i) => [node.id, i]));

async function trace(key, ode) {
  const file = join(results, key + '.csv');
  const reader = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  const state = [], biomass = [], dates = [], e13 = [], physicalWires = [], observerWires = [];
  const observed = {};
  const extras = {};
  const counts = { dates: 0, projectedMicrosteps: 0, onlyTerminalMicrosteps: 0,
    imminent: 0, transition: 0, message: 0, delivery: 0 };
  let step = '', day = '', stepRows = [], orderedRows = [], canonicalRows = [];
  const flushStep = () => {
    if (stepRows.length) {
      orderedRows.push(stepRows.join('\n'));
      canonicalRows.push(stepRows.toSorted().join('\n'));
      ++counts.projectedMicrosteps;
    } else if (step) {
      ++counts.onlyTerminalMicrosteps;
    }
    stepRows = [];
  };
  const flushDate = () => {
    if (!day) return;
    dates.push({ day: Number(day), ordered: digest(orderedRows.join('\n\n')),
      canonical: digest(canonicalRows.join('\n\n')), projectedMicrosteps: orderedRows.length });
    ++counts.dates;
    orderedRows = [];
    canonicalRows = [];
  };
  for await (const line of reader) {
    const comma = line.indexOf(',');
    const type = line.slice(0, comma);
    if (['imminent', 'message', 'delivery', 'transition'].includes(type)) {
      const [, newStep, newDay, path, ...payload] = line.split(',');
      if (newStep !== step) {
        flushStep();
        if (newDay !== day) flushDate();
        [step, day] = [newStep, newDay];
      }
      if (terminal(path)) {
        const family = extras[atom(path)] ??= { imminent: 0, transition: 0, message: 0, delivery: 0 };
        ++family[type];
      } else {
        ++counts[type];
        stepRows.push([type, path, ...payload].join(','));
      }
      if (type === 'message' && path === sourcePath) {
        assert.equal(payload[0], '0');
        const event = { day: Number(newDay), coefficients: payload.slice(1).map(Number) };
        if (e13.at(-1)?.day === event.day) e13[e13.length - 1] = event;
        else e13.push(event);
      }
    } else if (type === 'wire') {
      const [, from, fromPort, to, toPort] = line.split(',');
      if (terminal(to)) {
        assert.equal(replaced(from), to);
        assert.equal(fromPort, '0');
        assert.equal(toPort, '0');
        observerWires.push(to);
      } else {
        assert(!terminal(from), 'Feedback from a terminal gain');
        physicalWires.push(line);
      }
    } else if (type === 'stable') {
      state.push(line);
    } else if (type === 'biomass') {
      biomass.push(line);
    } else if (type === 'cell') {
      const [, id, ...numbers] = line.split(',');
      const { areaKm2: area, initialBiomassKg: b, capacityDensityKgKm2: k } = nodes[nodeIndex.get(id)];
      assert.deepEqual(numbers.map(Number), [area, b, .001, ode.growthPerDay, k, 1 / area]);
      observed[id] = numbers.map(Number);
    } else if (type === 'conductance') {
      const [, id, number] = line.split(',');
      assert.equal(Number(number), edges.find(edge => edge.id === id).conductanceKm2PerDay);
      observed[id] = Number(number);
    }
  }
  flushStep();
  flushDate();
  assert.equal(Object.keys(observed).length, nodes.length + edges.length);
  assert.equal(state.length, dates.length + 1);
  assert.equal(biomass.length, state.length * nodes.length);
  assert.equal(Number(state.at(-1).split(',')[1]), ode.endDay);
  return { state, biomass, dates, e13, counts, extras, physicalWires, observerWires, parameters: observed };
}

function compareTraces(base, variant) {
  assert.deepEqual(variant.physicalWires, base.physicalWires);
  const expectedWires = [
    ...nodes.flatMap(node => ['obs_growth', 'obs_derivative'].map(label => pathOf(node.id, label))),
    ...edges.map(edge => pathOf(edge.id, 'obs_flux')),
  ].sort();
  assert.deepEqual(variant.observerWires.toSorted(), expectedWires);
  const dates = base.dates;
  assert.deepEqual(variant.dates.map(date => date.day), dates.map(date => date.day));
  const changedOrder = dates.filter((date, i) => date.ordered !== variant.dates[i].ordered);
  const changedEvents = dates.filter((date, i) => date.canonical !== variant.dates[i].canonical);
  const firstChangedState = base.state.findIndex((line, i) => line !== variant.state[i]);
  const firstChangedBiomass = base.biomass.findIndex((line, i) => line !== variant.biomass[i]);
  return { physicalWires: base.physicalWires.length, addedWires: expectedWires.length,
    dates: dates.length, stabilizedStates: base.state.length, stabilizedBiomasses: base.biomass.length,
    changedOrderDates: changedOrder.length, firstOrderDifference: changedOrder[0]?.day ?? null,
    changedEventDates: changedEvents.length, firstEventDifference: changedEvents[0]?.day ?? null,
    firstChangedState: firstChangedState < 0 ? null : [base.state[firstChangedState], variant.state[firstChangedState]],
    firstChangedBiomass: firstChangedBiomass < 0 ? null : [base.biomass[firstChangedBiomass], variant.biomass[firstChangedBiomass]],
  };
}

function compareSeries(reference, candidate, select = path => path) {
  const byFamily = {};
  for (const [path, values] of Object.entries(reference)) {
    const comparison = candidate[select(path)];
    assert.equal(comparison?.length, values.length, path);
    const summary = byFamily[atom(path)] ??= { count: 0, changed: 0, signedZeroChanges: 0, maxAbs: 0 };
    for (const [i, value] of values.entries()) {
      const difference = Math.abs(value - comparison[i]);
      assert(Number.isFinite(difference), path);
      ++summary.count;
      if (difference) ++summary.changed;
      else if (!Object.is(value, comparison[i])) ++summary.signedZeroChanges;
      if (difference > summary.maxAbs)
        Object.assign(summary, { maxAbs: difference, day: i / 10, path });
    }
  }
  return byFamily;
}

function crossings(times, values, threshold = 1e-8) {
  let previous;
  const changes = [];
  for (const [i, value] of values.entries()) {
    if (Math.abs(value) <= threshold) continue;
    const current = { day: times[i], value };
    if (previous && Math.sign(previous.value) !== Math.sign(value)) {
      changes.push({ previous, current,
        linearDay: previous.day - previous.value * (current.day - previous.day) / (value - previous.value) });
    }
    previous = current;
  }
  return changes;
}

function crossingFromMessages(changes, messages) {
  const first = changes[0];
  if (!first) return null;
  let left = first.previous.day;
  let right = first.current.day;
  const value = t => polynomial(messages.findLast(message => message.day <= t), t);
  const sign = Math.sign(value(left));
  assert.notEqual(sign, Math.sign(value(right)));
  for (let i = 0; i < 50; ++i) {
    const mid = (left + right) / 2;
    if (Math.sign(value(mid)) === sign) left = mid;
    else right = mid;
  }
  return { day: (left + right) / 2, left, right, leftValue: value(left), rightValue: value(right) };
}

function numeric(ode, observations, select) {
  const maxima = {};
  const sample = (metric, residual, day, id) => {
    assert(Number.isFinite(residual), metric);
    if (!maxima[metric] || Math.abs(residual) > Math.abs(maxima[metric].residual))
      maxima[metric] = { residual, day, id };
  };
  const get = (instance, label, frame) => observations[select(pathOf(instance, label))][frame];
  const odeE13 = [];
  let final;
  for (const [f, day] of ode.timesDay.entries()) {
    assert.equal(day, f / 10);
    const odeDiffusion = nodes.map(() => 0);
    let mass = 0, odeMass = 0, totalDiffusion = 0, totalGrowth = 0, totalDerivative = 0;
    for (const edge of edges) {
      const source = nodeIndex.get(edge.sourceId), target = nodeIndex.get(edge.targetId);
      const fluxOde = edge.conductanceKm2PerDay * (ode.densityKgKm2[f][source] - ode.densityKgKm2[f][target]);
      odeDiffusion[source] -= fluxOde;
      odeDiffusion[target] += fluxOde;
      if (edge.id === 'E1_3') odeE13.push(fluxOde);
      const flux = get(edge.id, 'flux', f), reverse = get(edge.id, 'reverse', f);
      sample('fluxPlusReverse', flux + reverse, day, edge.id);
      sample('fluxVsDop853', flux - fluxOde, day, edge.id);
      sample('reverseVsDop853', reverse + fluxOde, day, edge.id);
    }
    for (const [i, { id, areaKm2: area, capacityDensityKgKm2: kappa }] of nodes.entries()) {
      const b = get(id, 'B', f), rho = get(id, 'density', f);
      const growth = get(id, 'growth', f), diffusion = get(id, 'diffusion', f), derivative = get(id, 'derivative', f);
      const bOde = ode.biomassKg[f][i], rhoOde = ode.densityKgKm2[f][i];
      const growthOde = ode.growthPerDay * bOde * (1 - bOde / (area * kappa));
      assert.equal(get(id, 'K', f), area * kappa);
      assert.equal(get(id, 'degree', f), edges.filter(edge => edge.sourceId === id || edge.targetId === id).length);
      mass += b;
      odeMass += bOde;
      totalDiffusion += diffusion;
      totalGrowth += growth;
      totalDerivative += derivative;
      sample('densityVsBOverA', rho - b / area, day, id);
      sample('densityVsDop853', rho - rhoOde, day, id);
      sample('bOverAVsDop853', b / area - rhoOde, day, id);
      sample('biomassVsDop853', b - bOde, day, id);
      sample('growthVsDop853', growth - growthOde, day, id);
      sample('diffusionVsDop853', diffusion - odeDiffusion[i], day, id);
      sample('derivativeVsDop853', derivative - growthOde - odeDiffusion[i], day, id);
      sample('derivativeMinusGrowthAndDiffusion', derivative - growth - diffusion, day, id);
    }
    const initialMass = nodes.reduce((sum, node) => sum + node.initialBiomassKg, 0);
    if (ode.growthPerDay === 0) sample('pureMassDrift', mass - initialMass, day, null);
    sample('totalMassVsDop853', mass - odeMass, day, null);
    sample('totalDiffusion', totalDiffusion, day, null);
    sample('massRateMinusGrowth', totalDerivative - totalGrowth, day, null);
    if (f === ode.timesDay.length - 1) final = { mass, odeMass };
  }
  return { maxima, final, E1_3: {
    flux: crossings(ode.timesDay, observations[select(sourcePath)]),
    reverse: crossings(ode.timesDay, observations[pathOf('E1_3', 'reverse')]),
    dop853: crossings(ode.timesDay, odeE13),
  } };
}

function stats(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return { min: sorted[0], median: sorted[(sorted.length - 1) / 2], max: sorted.at(-1) };
}

const diagnostics = {};
for (const [scenario, ode] of Object.entries(scenarios)) {
  const all = {};
  for (const mode of modes) {
    const key = mode + '-' + scenario;
    const result = json(join(results, key + '.json'));
    assert.equal(result.frameCount, ode.timesDay.length);
    assert.equal(result.endDay, ode.endDay);
    assert.equal(result.steps, result.events.microsteps + 1);
    assert.equal(Object.keys(result.polynomialChecks).length, (mode === 'baseline' || mode === 'silent') ? 37 : 66);
    const times = timings.filter(row => row.mode === mode && row.scenario === scenario);
    assert.deepEqual(times.map(row => row.repeat), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    result.technical = await trace(key, ode);
    assert.equal(result.technical.counts.dates, result.events.dates);
    assert.equal(result.technical.counts.projectedMicrosteps + result.technical.counts.onlyTerminalMicrosteps,
      result.events.microsteps);
    for (const [kind, field] of [['imminent', 'imminent'], ['transition', 'transitions'],
      ['message', 'messages'], ['delivery', 'deliveries']]) {
      assert.equal(result.events[field], result.technical.counts[kind] +
        Object.values(result.technical.extras).reduce((sum, row) => sum + row[kind], 0));
    }
    const totals = Object.values(result.volumes).reduce(([raw, published], [r, p]) => [raw + r, published + p], [0, 0]);
    result.performance = { ...result.events, steps: result.steps, declared: result.declared, expanded: result.expanded,
      subscriptions: result.subscriptions, raw: totals[0], published: totals[1],
      samplePayloadBytes: (totals[0] * 4 + totals[1] * 2) * 8, commonGridValues: result.subscriptions * result.frameCount,
      proofJsonBytes: statSync(join(results, key + '.json')).size,
      prepareMs: stats(times.map(row => row.prepareMs)), simulationMs: stats(times.map(row => row.simulationMs)) };
    all[mode] = result;
  }
  assert.equal(all.full.technical.observerWires.length, 29);
  assert.equal(all.baseline.technical.observerWires.length, 0);
  const parity = Object.fromEntries(modes.slice(1).map(mode =>
    [mode, compareTraces(all.baseline.technical, all[mode].technical)]));
  for (const result of Object.values(parity)) {
    assert.equal(result.changedEventDates, 0, JSON.stringify(result));
    assert.equal(result.firstChangedState, null, JSON.stringify(result));
    assert.equal(result.firstChangedBiomass, null, JSON.stringify(result));
  }
  const historical = Object.fromEntries(['division', 'inverse', 'gain'].map(architecture =>
    [architecture, json('build-graphe-6d-inverse/runs/' + architecture + '-' + scenario + '.json').observations]));
  historical.fixed = json('build-graphe-6d-obs-fix/candidate-proof/' + scenario + '-web.json').observations;
  assert.deepEqual(all.baseline.observations, historical.gain);
  assert.deepEqual(all.silent.observations, all.baseline.observations);
  assert.deepEqual(Object.fromEntries(Object.keys(all.baseline.observations).map(path => [path, all.full.observations[path]])),
    all.baseline.observations);
  assert.deepEqual(Object.fromEntries(Object.keys(all.replace.observations).map(path => [path, all.full.observations[path]])),
    all.replace.observations);

  const metrics = {
    original: numeric(ode, all.full.observations, path => path),
    terminals: numeric(ode, all.full.observations, replaced),
    ...Object.fromEntries(Object.entries(historical).map(([name, series]) => [name, numeric(ode, series, path => path)])),
  };
  metrics.terminals.E1_3.message = crossingFromMessages(metrics.terminals.E1_3.flux, all.full.technical.e13);
  assert(metrics.terminals.E1_3.message, 'Missing E1_3 crossing');
  const refs = Object.fromEntries(Object.entries(historical).map(([name, series]) =>
    [name, compareSeries(Object.fromEntries(Object.keys(all.baseline.observations).map(path => [path, series[path]])),
      all.full.observations, replaced)]));
  const correctedPairs = Object.fromEntries(Object.entries(all.baseline.observations).filter(([path]) => replaced(path) !== path));
  const directVsGain = compareSeries(correctedPairs, all.full.observations, replaced);
  const performance = Object.fromEntries(modes.map(mode => [mode, all[mode].performance]));
  const paired = {};
  for (const [label, from, to] of [['atoms', 'baseline', 'silent'], ['collect29', 'silent', 'full'],
    ['replacement', 'baseline', 'replace']]) {
    paired[label] = Object.fromEntries(['prepareMs', 'simulationMs'].map(field => {
      const values = mode => timings.filter(row => row.scenario === scenario && row.mode === mode);
      return [field, stats(values(to).map((row, i) => row[field] - values(from)[i][field]))];
    }));
  }
  diagnostics[scenario] = { parity, physicalEvents: all.full.technical.counts,
    terminalEvents: all.full.technical.extras, diffHistorical: refs, directVsGain, metrics,
    polynomialChecks: all.full.polynomialChecks, performance, paired,
    volumesByPath: Object.fromEntries(modes.map(mode => [mode, all[mode].volumes])) };
  console.log(scenario, JSON.stringify({ parity, performance, directVsGain }));
}
writeFileSync(join(results, 'diagnostics.json'), JSON.stringify(diagnostics, null, 2) + '\n', { flag: 'wx' });
