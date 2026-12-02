import { graph6dScenarios, parseGraph6dRun, type Graph6dScenario } from '../../../../packages/contracts/graph6d.js';
import { makeTopology, type GraphResult } from './reference';
import layout from './topology-6d.json';

export const graph6dTopology = makeTopology(layout.nodes, layout.edges);

export function readNativeRun(value: unknown, scenario: Graph6dScenario): GraphResult {
  const run = parseGraph6dRun(value, scenario);
  const { beginDay, endDay, frameCount, sampleStepDay, observations } = run;
  const { populations, exchanges, areaKm2 } = graph6dTopology;
  const seriesFor = (instances: readonly { id: string }[], output: string) =>
    instances.map(({ id }) => observations[`root/${id}/${output}`]!);

  const biomass = seriesFor(populations, 'B');
  const density = seriesFor(populations, 'density');
  const capacity = seriesFor(populations, 'K');
  const degree = seriesFor(populations, 'degree');
  const growth = seriesFor(populations, 'growth');
  const diffusion = seriesFor(populations, 'diffusion');
  const derivative = seriesFor(populations, 'derivative');
  const flux = seriesFor(exchanges, 'flux');
  const reverse = seriesFor(exchanges, 'reverse');
  const sum = (values: readonly number[]) => values.reduce((total, sample) => total + sample, 0);
  const growthPerDay = graph6dScenarios[scenario].growthPerDay;
  const equilibriumKg = sum(populations.map(node => growthPerDay === 0 ?
    node.initialBiomassKg : node.areaKm2 * node.capacityDensityKgKm2));

  function sampleAt(day: number) {
    const boundedDay = Math.max(beginDay, Math.min(endDay, day));
    const position = (boundedDay - beginDay) / sampleStepDay;
    const index = Math.min(frameCount - 2, Math.floor(position + 1e-9));
    const fraction = Math.max(0, Math.min(1, position - index));
    return {
      day: boundedDay,
      sample: (series: readonly number[]) => series[index]! + fraction * (series[index + 1]! - series[index]!),
    };
  }

  return {
    beginDay, endDay, observationStepDay: sampleStepDay, equilibriumKg,
    equilibriumDensityKgKm2: equilibriumKg / areaKm2,
    provenance: {
      kind: 'irritator-native', solver: run.solver, flux: 'observed', runId: run.runId,
      engineVersion: run.engineVersion, project: run.project, simulationMs: run.simulationMs,
      nativeObservationStepDay: run.observationStepDay, growthPerDay,
      ...(run.nativeVariant && { nativeVariant: run.nativeVariant, observationSources: run.observationSources }),
    },
    biomassAt(day, population) {
      const { sample } = sampleAt(day);
      return population === undefined ? sum(biomass.map(sample)) : sample(biomass[population]!);
    },
    read(day) {
      const current = sampleAt(day);
      const biomassKg = biomass.map(current.sample);
      const totalKg = sum(biomassKg);
      const diffusionKgPerDay = diffusion.map(current.sample);
      return {
        day: current.day, biomassKg, totalKg, meanDensityKgKm2: totalKg / areaKm2,
        densityKgKm2: density.map(current.sample),
        capacityKg: capacity.map(current.sample),
        degree: degree.map(current.sample),
        growthKgPerDay: growth.map(current.sample),
        diffusionKgPerDay,
        derivativeKgPerDay: derivative.map(current.sample),
        exchangeKgPerDay: flux.map(current.sample),
        reverseExchangeKgPerDay: reverse.map(current.sample),
        diffusionBalanceKgPerDay: sum(diffusionKgPerDay),
      };
    },
  };
}
