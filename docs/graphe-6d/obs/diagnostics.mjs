// Scientific diagnostics on the common 0.1-day grid.
// ODE fluxes and rates below are evaluated from the supplied ODE states.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [proof] = process.argv.slice(2);
assert(proof, 'Usage: node diagnostics.mjs PROOF');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const { nodes, edges, scenarios } = read('web/apps/frontend/public/graphe/experience6d.json');
const nodeIndex = new Map(nodes.map(({ id }, i) => [id, i]));
const near = { pure: ['C0', 18], logistic: ['C1', 154] };
const results = {};

for (const [id, ode] of Object.entries(scenarios)) {
  const baseline = read(join(proof, id + '.json'));
  const proposal = read(join(proof, id + '-proposal.json'));
  assert.equal(proposal.steps, baseline.steps);
  const extractRun = suffix => {
    const row = readFileSync(join(proof, id + '-' + suffix + '.csv'), 'utf8')
      .split(/\r?\n/).find(line => line.startsWith('run,'));
    const [, scenario, denominator, steps, digest, horizon] = row.split(',');
    assert.equal(scenario, id);
    assert.equal(Number(steps), baseline.steps);
    assert.equal(Number(horizon), ode.endDay);
    return { denominator: Number(denominator), steps: Number(steps), digest, horizon: Number(horizon) };
  };
  const execution = [0, 1, 2, 10, 100].map(d => extractRun(d + '-complete'));
  execution.push(extractRun('100-proposal'));
  assert.equal(new Set(execution.map(run => run.digest)).size, 1, id + ' DEVS digest');
  results[id] = { execution };
  for (const [version, run] of Object.entries({ baseline, proposal })) {
    const maxima = {};
    const get = (instance, name, frame) => run.observations['root/' + instance + '/' + name][frame];
    const sample = (key, residual, day, instance = null) => {
      assert(Number.isFinite(residual), key);
      if (!maxima[key] || Math.abs(residual) > Math.abs(maxima[key].residual))
        maxima[key] = { residual, day, instance };
    };
    assert.equal(run.frameCount, ode.timesDay.length);
    for (const [f, day] of ode.timesDay.entries()) {
      assert(Math.abs(f * run.sampleStepDay - day) < 1e-10);
      let mass = 0;
      let odeMass = 0;
      let balance = 0;
      const odeDiffusion = Array(nodes.length).fill(0);
      for (const edge of edges) {
        const source = nodeIndex.get(edge.sourceId);
        const target = nodeIndex.get(edge.targetId);
        const flux = edge.conductanceKm2PerDay * (ode.densityKgKm2[f][source] - ode.densityKgKm2[f][target]);
        odeDiffusion[source] -= flux;
        odeDiffusion[target] += flux;
        const observed = get(edge.id, 'flux', f);
        const reverse = get(edge.id, 'reverse', f);
        sample('oppositeFluxKgPerDay', observed + reverse, day, edge.id);
        sample('fluxVsOdeKgPerDay', observed - flux, day, edge.id);
        sample('reverseVsOdeKgPerDay', reverse + flux, day, edge.id);
      }
      for (const [i, { id: cell, areaKm2, capacityDensityKgKm2 }] of nodes.entries()) {
        const biomass = get(cell, 'B', f);
        const density = get(cell, 'density', f);
        const growth = get(cell, 'growth', f);
        const diffusion = get(cell, 'diffusion', f);
        const derivative = get(cell, 'derivative', f);
        const odeBiomass = ode.biomassKg[f][i];
        const odeDensity = ode.densityKgKm2[f][i];
        const odeGrowth = ode.growthPerDay * odeBiomass * (1 - odeBiomass / (areaKm2 * capacityDensityKgKm2));
        mass += biomass;
        odeMass += odeBiomass;
        balance += diffusion;
        assert.equal(biomass, baseline.observations['root/' + cell + '/B'][f]);
        sample('densityVsBiomassPerAreaKgKm2', density - biomass / areaKm2, day, cell);
        sample('derivativeVsGrowthAndDiffusionKgPerDay', derivative - growth - diffusion, day, cell);
        sample('biomassVsOdeKg', biomass - odeBiomass, day, cell);
        sample('densityVsOdeKgKm2', density - odeDensity, day, cell);
        sample('biomassPerAreaVsOdeKgKm2', biomass / areaKm2 - odeDensity, day, cell);
        sample('growthVsOdeKgPerDay', growth - odeGrowth, day, cell);
        sample('diffusionVsOdeKgPerDay', diffusion - odeDiffusion[i], day, cell);
        sample('derivativeVsOdeKgPerDay', derivative - (odeGrowth + odeDiffusion[i]), day, cell);
      }
      sample('totalBiomassVsOdeKg', mass - odeMass, day);
      sample('diffusionBalanceKgPerDay', balance, day);
      if (id === 'pure') sample('driftFromInitialBiomassKg', mass - 140, day);
    }
    const [cell, frame] = near[id];
    const index = nodeIndex.get(cell);
    results[id][version] = {
      maxima,
      point: {
        cell, day: ode.timesDay[frame], biomass: get(cell, 'B', frame),
        density: get(cell, 'density', frame), odeDensity: ode.densityKgKm2[frame][index],
        areaKm2: nodes[index].areaKm2,
      },
    };
  }
}

writeFileSync(join(proof, 'diagnostics.json'), JSON.stringify(results, null, 2) + '\n');
