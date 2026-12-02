import type { Graph6dConfiguration, Graph6dResult, Graph6dScenario } from '../../../../packages/contracts/graph6d.js';

export interface Population {
  id: string;
  areaKm2: number;
  initialBiomassKg: number;
  capacityDensityKgKm2: number;
  quantumKg: number;
  growthPerDay?: number;
  x: number;
  y: number;
}

interface Exchange {
  id: string;
  sourceId: string;
  targetId: string;
  conductanceKm2PerDay: number;
}

export interface GraphExchange extends Exchange {
  index: number;
  source: number;
  target: number;
}

export interface GraphTopology {
  populations: readonly Population[];
  exchanges: readonly GraphExchange[];
  incident: readonly (readonly GraphExchange[])[];
  areaKm2: number;
}

export const scenarioLabels = {
  pure: '6D-1 · Diffusion pure',
  logistic: '6D-2 · Croissance + diffusion',
} as const;
export type ScenarioId = Graph6dScenario;
export const scenarioIds = Object.keys(scenarioLabels) as ScenarioId[];

interface ReferenceSeries {
  growthPerDay: number;
  beginDay: number;
  endDay: number;
  observationStepDay: number;
  timesDay: readonly number[];
  biomassKg: readonly (readonly number[])[];
  densityKgKm2: readonly (readonly number[])[];
}

export interface GraphFrame {
  day: number;
  biomassKg: readonly number[];
  densityKgKm2: readonly number[];
  exchangeKgPerDay: readonly number[];
  reverseExchangeKgPerDay?: readonly number[];
  capacityKg?: readonly number[];
  degree?: readonly number[];
  derivativeKgPerDay?: readonly number[];
  diffusionKgPerDay: readonly number[];
  growthKgPerDay: readonly number[];
  totalKg: number;
  meanDensityKgKm2: number;
  diffusionBalanceKgPerDay: number;
}

export type GraphProvenance =
  | { kind: 'ode-reference'; solver: 'DOP853'; flux: 'reconstructed' }
  | { kind: 'irritator-native'; solver: 'QSS3'; flux: 'observed'; runId: string; engineVersion: string;
      project: string; simulationMs: number; nativeObservationStepDay: number; growthPerDay?: number;
      configuration?: Graph6dConfiguration }
    & Pick<Graph6dResult, 'nativeVariant' | 'observationSources'>;

export interface GraphResult {
  provenance: GraphProvenance;
  beginDay: number;
  endDay: number;
  observationStepDay: number;
  equilibriumDensityKgKm2?: number;
  equilibriumKg?: number;
  gridOnly?: boolean;
  read(day: number): GraphFrame;
  biomassAt(day: number, population?: number): number;
}

export interface ReferenceExperiment {
  topology: GraphTopology;
  scenarios: Record<ScenarioId, GraphResult>;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

function requireReference(condition: unknown): asserts condition {
  if (!condition) throw new Error('Les données de la référence ODE sont invalides ou incomplètes.');
}

export function makeTopology(populations: Population[], edges: Exchange[]): GraphTopology {
  requireReference(Array.isArray(populations) && populations.length > 0 && Array.isArray(edges));
  const indices = new Map<string, number>();
  const incident: GraphExchange[][] = populations.map((population, index) => {
    requireReference(population && typeof population.id === 'string' && population.id && !indices.has(population.id));
    requireReference([population.areaKm2, population.initialBiomassKg, population.capacityDensityKgKm2,
      population.quantumKg, population.x, population.y].every(Number.isFinite));
    requireReference(population.areaKm2 > 0 && population.initialBiomassKg >= 0 && population.capacityDensityKgKm2 > 0 && population.quantumKg > 0);
    indices.set(population.id, index);
    return [];
  });
  const edgeIds = new Set<string>();
  const exchanges = edges.map((edge, index) => {
    requireReference(edge && typeof edge.id === 'string' && edge.id && !edgeIds.has(edge.id));
    const source = indices.get(edge.sourceId);
    const target = indices.get(edge.targetId);
    requireReference(source !== undefined && target !== undefined && source !== target);
    requireReference(Number.isFinite(edge.conductanceKm2PerDay) && edge.conductanceKm2PerDay >= 0);
    const exchange = { ...edge, index, source, target };
    edgeIds.add(edge.id);
    incident[source]!.push(exchange);
    incident[target]!.push(exchange);
    return exchange;
  });
  return { populations, exchanges, incident, areaKm2: sum(populations.map(node => node.areaKm2)) };
}

function makeResult(topology: GraphTopology, series: ReferenceSeries): GraphResult {
  requireReference(series && [series.growthPerDay, series.beginDay, series.endDay, series.observationStepDay].every(Number.isFinite));
  const { growthPerDay, beginDay, endDay, observationStepDay, timesDay, biomassKg, densityKgKm2 } = series;
  const { populations, exchanges, areaKm2 } = topology;
  requireReference(growthPerDay >= 0 && endDay > beginDay && observationStepDay > 0);
  const frameCount = Math.round((endDay - beginDay) / observationStepDay) + 1;
  requireReference(frameCount >= 2 && Array.isArray(timesDay) && timesDay.length === frameCount && timesDay.at(-1) === endDay);
  requireReference(timesDay.every((day, index) => Number.isFinite(day)
    && (index === 0 || day > timesDay[index - 1]!)
    && Math.abs(day - (beginDay + index * observationStepDay)) < 1e-8));
  for (const frames of [biomassKg, densityKgKm2]) {
    requireReference(Array.isArray(frames) && frames.length === frameCount);
    requireReference(frames.every(row => Array.isArray(row) && row.length === populations.length && row.every(Number.isFinite)));
  }

  function sample(day: number) {
    // Interpolate the aligned CSV-derived frames within their physical horizon.
    const boundedDay = Math.max(beginDay, Math.min(endDay, day));
    const gridPosition = (boundedDay - beginDay) / observationStepDay;
    const index = Math.min(frameCount - 2, Math.floor(gridPosition + 1e-9));
    const fraction = Math.max(0, Math.min(1, (boundedDay - timesDay[index]!) / (timesDay[index + 1]! - timesDay[index]!)));
    const interpolate = (frames: ReferenceSeries['biomassKg']) => {
      const first = frames[index]!;
      const next = frames[index + 1]!;
      if (fraction === 0) return first;
      if (fraction === 1) return next;
      return first.map((value, column) => value + fraction * (next[column]! - value));
    };
    return { day: boundedDay, biomassKg: interpolate(biomassKg), densityKgKm2: interpolate(densityKgKm2) };
  }

  const capacity = sum(populations.map(node => node.capacityDensityKgKm2 * node.areaKm2));
  const equilibriumKg = growthPerDay === 0 ? sum(populations.map(node => node.initialBiomassKg)) : capacity;
  return {
    provenance: { kind: 'ode-reference', solver: 'DOP853', flux: 'reconstructed' },
    beginDay, endDay, observationStepDay, equilibriumKg, equilibriumDensityKgKm2: equilibriumKg / areaKm2,
    biomassAt(day, population) {
      const frame = sample(day).biomassKg;
      return population === undefined ? sum(frame) : frame[population]!;
    },
    read(day) {
      const frame = sample(day);
      const diffusionKgPerDay = populations.map(() => 0);
      const exchangeKgPerDay = exchanges.map(({ source, target, conductanceKm2PerDay }) => {
        const flux = conductanceKm2PerDay * (frame.densityKgKm2[source]! - frame.densityKgKm2[target]!);
        diffusionKgPerDay[source] = diffusionKgPerDay[source]! - flux;
        diffusionKgPerDay[target] = diffusionKgPerDay[target]! + flux;
        return flux;
      });
      const growthKgPerDay = populations.map((node, index) =>
        growthPerDay * frame.biomassKg[index]! * (1 - frame.biomassKg[index]! / (node.capacityDensityKgKm2 * node.areaKm2)));
      const totalKg = sum(frame.biomassKg);
      return { ...frame, exchangeKgPerDay, diffusionKgPerDay, growthKgPerDay, totalKg,
        meanDensityKgKm2: totalKg / areaKm2, diffusionBalanceKgPerDay: sum(diffusionKgPerDay) };
    },
  };
}

export function readReference(value: unknown): ReferenceExperiment {
  const data = value as { schemaVersion: number; experimentId: string; provenance: { kind: string; solver: string };
    nodes: Population[]; edges: Exchange[]; scenarios: Record<ScenarioId, ReferenceSeries> } | null;
  requireReference(data?.schemaVersion === 1 && data.experimentId === '6D' && data.provenance?.kind === 'ode-reference' && data.provenance.solver === 'DOP853');
  const topology = makeTopology(data.nodes, data.edges);
  requireReference(data.scenarios);
  return { topology, scenarios: { pure: makeResult(topology, data.scenarios.pure), logistic: makeResult(topology, data.scenarios.logistic) } };
}
