import { graph6dScenarios, parseGraph6dConfiguredRun, parseGraph6dRun,
  type Graph6dConfiguration, type Graph6dConfiguredRun, type Graph6dRun, type Graph6dScenario } from '../../../../packages/contracts/graph6d.js';
import { makeTopology, type GraphResult, type GraphTopology } from './reference';
import layout from './topology-6d.json';

export const graph6dTopology = makeTopology(layout.nodes, layout.edges);

export function initialConfiguration(scenario: Graph6dScenario): Graph6dConfiguration {
  const { endDay, growthPerDay } = graph6dScenarios[scenario];
  return {
    schemaVersion: 2, scenario,
    simulation: { endDay, quantumKg: layout.nodes[0]!.quantumKg, sampleStepDay: 0.1 },
    populations: layout.nodes.map(({ id, initialBiomassKg, areaKm2, capacityDensityKgKm2 }) =>
      ({ id: id as Graph6dConfiguration['populations'][number]['id'], initialBiomassKg, areaKm2, growthPerDay, capacityDensityKgKm2 })),
    edges: layout.edges.map(({ id, conductanceKm2PerDay }) =>
      ({ id: id as Graph6dConfiguration['edges'][number]['id'], conductanceKm2PerDay })),
  };
}

export function configuredTopology(configuration: Graph6dConfiguration): GraphTopology {
  const populations = layout.nodes.map(node => ({
    ...node, ...configuration.populations.find(({ id }) => id === node.id)!, quantumKg: configuration.simulation.quantumKg,
  }));
  const exchanges = layout.edges.map(edge => ({
    ...edge, ...configuration.edges.find(({ id }) => id === edge.id)!,
  }));
  return makeTopology(populations, exchanges);
}

export function isHistorical(configuration: Graph6dConfiguration) {
  return JSON.stringify(configuration) === JSON.stringify(initialConfiguration(configuration.scenario));
}

function isConnected(topology: GraphTopology): boolean {
  const visited = new Set([0]);
  for (const index of visited) {
    for (const edge of topology.incident[index]!) {
      if (edge.conductanceKm2PerDay > 0) visited.add(edge.source === index ? edge.target : edge.source);
    }
  }
  return visited.size === topology.populations.length;
}

export function readNativeRun(value: unknown, scenario: Graph6dScenario): GraphResult {
  return nativeResult(parseGraph6dRun(value, scenario), graph6dTopology);
}

export function readConfiguredNativeRun(value: unknown, requested: Graph6dConfiguration) {
  const run = parseGraph6dConfiguredRun(value, requested);
  const topology = configuredTopology(run.configuration);
  return { topology, configuration: run.configuration, result: nativeResult(run, topology) };
}

function nativeResult(run: Graph6dRun | Graph6dConfiguredRun, topology: GraphTopology): GraphResult {
  const configuration = run.schemaVersion === 2 ? run.configuration : undefined;
  const growthPerDay = configuration ? undefined : graph6dScenarios[run.scenario].growthPerDay;
  let equilibriumKg: number | undefined;
  if (run.scenario === 'pure' && isConnected(topology))
    equilibriumKg = sum(topology.populations.map(node => node.initialBiomassKg));
  if (run.scenario === 'logistic' && (!configuration || isHistorical(configuration)))
    equilibriumKg = sum(topology.populations.map(node => node.areaKm2 * node.capacityDensityKgKm2));
  return observedResult(run, topology, { equilibriumKg, configuration, growthPerDay });
}

const sum = (values: readonly number[]) => values.reduce((total, sample) => total + sample, 0);
type NativeSeries = Pick<Graph6dRun, 'beginDay' | 'endDay' | 'frameCount' | 'observations' |
  'solver' | 'runId' | 'engineVersion' | 'project' | 'simulationMs' |
  'nativeVariant' | 'observationSources'> & { sampleStepDay: number; observationStepDay: number };

export function observedResult(run: NativeSeries, topology: GraphTopology, {
  equilibriumKg, configuration, growthPerDay, gridOnly = false, biomassOnly = false,
}: {
  equilibriumKg?: number;
  configuration?: Graph6dConfiguration;
  growthPerDay?: number;
  gridOnly?: boolean;
  biomassOnly?: boolean;
}): GraphResult {
  const { beginDay, endDay, frameCount, sampleStepDay, observations } = run;
  const { populations, exchanges, areaKm2 } = topology;
  const seriesFor = (instances: readonly { id: string }[], output: string) =>
    instances.map(({ id }) => observations[`root/${id}/${output}`]!);
  const cellMetrics = biomassOnly ? [] : populations;
  const edgeMetrics = biomassOnly ? [] : exchanges;

  const biomass = seriesFor(populations, 'B');
  const density = seriesFor(cellMetrics, 'density');
  const capacity = seriesFor(cellMetrics, 'K');
  const degree = seriesFor(cellMetrics, 'degree');
  const growth = seriesFor(cellMetrics, 'growth');
  const diffusion = seriesFor(cellMetrics, 'diffusion');
  const derivative = seriesFor(cellMetrics, 'derivative');
  const flux = seriesFor(edgeMetrics, 'flux');
  const reverse = seriesFor(edgeMetrics, 'reverse');

  function sampleAt(day: number) {
    const boundedDay = Math.max(beginDay, Math.min(endDay, day));
    const position = (boundedDay - beginDay) / sampleStepDay;
    if (gridOnly) {
      const index = Math.min(frameCount - 1, Math.round(position));
      return { day: beginDay + index * sampleStepDay, sample: (series: readonly number[]) => series[index]! };
    }
    const index = Math.min(frameCount - 2, Math.floor(position + 1e-9));
    const fraction = Math.max(0, Math.min(1, position - index));
    return {
      day: boundedDay,
      sample: (series: readonly number[]) => series[index]! + fraction * (series[index + 1]! - series[index]!),
    };
  }

  return {
    beginDay, endDay, observationStepDay: sampleStepDay, equilibriumKg, gridOnly,
    equilibriumDensityKgKm2: equilibriumKg === undefined ? undefined : equilibriumKg / areaKm2,
    provenance: {
      kind: 'irritator-native', solver: run.solver, flux: 'observed', runId: run.runId,
      engineVersion: run.engineVersion, project: run.project, simulationMs: run.simulationMs,
      nativeObservationStepDay: run.observationStepDay, growthPerDay, configuration,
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
