import type { Position } from './geo-atlas.js';
import type { ReserveConfiguration, ReserveResult } from './guiers-reserves.js';

export const mobilityLimits = { boats: 100, stages: 10000, days: 100, bodyBytes: 32 * 1024, responseBytes: 8 * 1024 * 1024 };

export interface NavigationEdge {
  id: string;
  from: string;
  to: string;
  directed: boolean;
  access: 'hypothetical' | 'blocked';
  constraints: string[];
  metric: Position[];
  coordinates: Position[];
  legLengthsM: number[];
  lengthM: number;
  interfaceLengthM: number;
  provenance: string;
  portions: { cellId: string | null; boundaryTie: boolean; fromM: number; toM: number; entry: Position; exit: Position }[];
}

export interface NavigationSite {
  id: string;
  name: string;
  nodeId: string;
  coordinates: Position;
  shore?: Position;
  type: string;
  qualification: 'experimental' | 'proposed' | 'observed' | 'confirmed';
  provenance: string;
  constraints: string[];
}

export interface NavigationGraph {
  schemaVersion: number;
  id: string;
  metricCrs: string;
  provenance: string;
  domainSha256: string;
  ecologicalGeometrySha256: string;
  hypotheses: string[];
  components: number[];
  nodes: { id: string; coordinates: Position; metric: Position; cellId: string | null }[];
  edges: NavigationEdge[];
  sites: NavigationSite[];
}

export interface BoatCommand {
  id: string;
  origin: string;
  destination: string;
  startDay: number;
  speedKmh: number;
  waitDay: number;
  roundTrip: boolean;
}

export interface MobilityRequest {
  schemaVersion: 1;
  graphId: string;
  endDay: number;
  blockedEdges: string[];
  boats: BoatCommand[];
  reserves?: ReserveConfiguration;
}

export type MobilityPhase = 'idle' | 'departure' | 'outbound' | 'arrived' | 'waiting' | 'returning' | 'finished';
export type MobilityEventKind = 'departure' | 'enter' | 'exit' | 'arrival' | 'wait' | 'return' | 'finish';

export interface MobilityEvent {
  day: number;
  kind: MobilityEventKind;
  nodeId: string;
  segment?: number;
  before: MobilityPhase;
  after: MobilityPhase;
  distanceM: number;
  nativeId: string;
}

export interface MobilitySegment {
  edgeId: string;
  reversed: boolean;
  fromDay: number;
  toDay: number;
  fromM: number;
  toM: number;
}

export function segmentGeometry(edge: Pick<NavigationEdge, 'coordinates' | 'legLengthsM' | 'lengthM'>,
  segment: Pick<MobilitySegment, 'reversed'>, part = 1): Position[] {
  const coordinates = segment.reversed ? [...edge.coordinates].reverse() : edge.coordinates;
  const lengths = segment.reversed ? [...edge.legLengthsM].reverse() : edge.legLengthsM;
  if (part >= 1) return coordinates;
  let remaining = edge.lengthM * Math.max(0, part);
  const points = [coordinates[0]!];
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    const end = coordinates[i + 1]!;
    if (remaining <= length) {
      const start = coordinates[i]!;
      const fraction = remaining / length;
      points.push([start[0] + (end[0] - start[0]) * fraction, start[1] + (end[1] - start[1]) * fraction]);
      break;
    }
    remaining -= length;
    points.push(end);
  }
  return points;
}

export interface BoatResult extends BoatCommand {
  returnSite?: string;
  finishDay: number;
  completed?: false;
  lengthM: number;
  events: MobilityEvent[];
  segments: MobilitySegment[];
}

export interface MobilityResult {
  schemaVersion: 1;
  graphId: string;
  source: 'irritator-native';
  observation: 'constant-queue-output-watch';
  runId: string;
  endDay: number;
  reserves?: ReserveResult;
  configuration?: MobilityRequest;
  boats: BoatResult[];
  diagnostics: { nativeModels: number; nativeEmissions: number; nativeSteps: number; nativeMs: number; collectionMs: number;
    routingMs: number; constructionMs?: number; initializationMs?: number; simulationMs?: number;
    finalizationMs?: number; serializationMs?: number; stdoutWriteMs?: number };
}

export type RouteStep = { edge: NavigationEdge; from: string; to: string; reversed: boolean };

type RouteGraph = Pick<NavigationGraph, 'nodes' | 'edges'>;

export function navigationIndex(graph: RouteGraph, blocked: ReadonlySet<string>) {
  const adjacent = new Map(graph.nodes.map(node => [node.id, [] as RouteStep[]]));
  for (const edge of graph.edges) {
    if (edge.access === 'blocked' || blocked.has(edge.id)) continue;
    adjacent.get(edge.from)!.push({ edge, from: edge.from, to: edge.to, reversed: false });
    if (!edge.directed) adjacent.get(edge.to)!.push({ edge, from: edge.to, to: edge.from, reversed: true });
  }
  for (const steps of adjacent.values()) steps.sort((a, b) => a.edge.id < b.edge.id ? -1 : 1);
  return adjacent;
}

export function shortestRoute(adjacent: ReadonlyMap<string, RouteStep[]>, origin: string, destination: string) {
  if (!adjacent.has(origin) || !adjacent.has(destination)) throw new Error('Nœud de navigation inconnu.');
  const frontier = new Map([[origin, 0]]);
  const distance = new Map(frontier);
  const previous = new Map<string, RouteStep>();
  while (frontier.size > 0) {
    let node = '';
    let length = Infinity;
    for (const [candidate, cost] of frontier) {
      if (cost < length || (cost === length && candidate < node)) {
        node = candidate;
        length = cost;
      }
    }
    if (node === destination) {
      const route: RouteStep[] = [];
      for (let cursor = node; cursor !== origin;) {
        const step = previous.get(cursor)!;
        route.push(step);
        cursor = step.from;
      }
      return route.reverse();
    }
    frontier.delete(node);
    for (const step of adjacent.get(node)!) {
      const next = length + step.edge.lengthM;
      if (next >= (distance.get(step.to) ?? Infinity)) continue;
      distance.set(step.to, next);
      frontier.set(step.to, next);
      previous.set(step.to, step);
    }
  }
  return undefined;
}

export function segmentDays(lengthM: number, speedKmh: number) {
  return lengthM / (24000 * speedKmh);
}
