import type { Position } from './geo-atlas.js';
import { mobilityLimits, type BoatResult, type NavigationSite } from './guiers-mobility.js';
import type { FishingPressure, ReserveConfiguration, ReserveResult } from './guiers-reserves.js';

export const fishingLimits = {
  ...mobilityLimits, nets: 100, trips: 300, configurationBytes: 512 * 1024,
  lengthToleranceM: 1e-6, dateToleranceDay: 1e-12,
};

export const fishingOperations = ['deploy', 'haul', 'remove'] as const;
export type FishingOperation = typeof fishingOperations[number];
export type NetPhase = 'undeployed' | 'active' | 'retained' | 'removed';

export interface NetGeometry {
  id: string;
  zoneId: string;
  zoneName: string;
  siteId: string;
  lengthKm: number;
  metric: Position[];
  coordinates: Position[];
  portions: { cellId: string | null; boundaryTie: boolean; lengthKm: number; coordinates: [Position, Position] }[];
  unassignedKm: number;
  provenance: string;
}

export interface FishingCatalog {
  graphId: string;
  metricCrs: 'EPSG:32628';
  domainSha256: string;
  ecologicalGeometrySha256: string;
  sites: NavigationSite[];
  geometries: NetGeometry[];
}

export interface FishingTrip {
  id: string;
  netId: string;
  operation: FishingOperation;
  origin: string;
  destination: string;
  timing: { startDay: number } | { afterDeployHours: number };
  speedKmh: number;
  roundTrip: boolean;
  /** True only for the trip that deposits the catch of an explicit session. */
  landing?: boolean;
  /** Optional landing site of a returning trip. Historical trips return to origin. */
  returnSite?: string;
  /** Optional embarkation waypoint on the outward leg of a deployment. */
  boardingSite?: string;
}

export interface FishingBoat {
  id: string;
  ownerId: string;
  initialSite: string;
  trips: FishingTrip[];
}

export interface FishingNet {
  id: string;
  boatId: string;
  geometryId: string;
  declaredLengthKm: number;
  desiredImmersionHours: number;
  meshMm?: number;
}

export interface FishingRequest {
  schemaVersion: 1;
  graphId: string;
  endDay: number;
  allowIncomplete?: true;
  blockedEdges: string[];
  boats: FishingBoat[];
  nets: FishingNet[];
  reserves?: ReserveConfiguration;
}

export interface NetEvent {
  day: number;
  boatId: string;
  netId: string;
  tripId: string;
  siteId: string;
  geometryId: string;
  kind: FishingOperation;
  before: NetPhase;
  after: NetPhase;
  arrivalNativeId: string;
  nativeId: string;
  nativePort: number;
}

export interface Immersion {
  fromDay: number;
  toDay: number | null;
  deploymentTripId: string;
}

export interface NetResult extends FishingNet {
  ownerId: string;
  gear: 'fixed-net';
  events: NetEvent[];
  immersions: Immersion[];
  immersionHours: number;
  cumulativeKmHours: number;
}

export interface EffortChange {
  day: number;
  beforeKm: number;
  afterKm: number;
  cumulativeKmDays: number;
  activated: string[];
  deactivated: string[];
}

export interface FishingResult {
  schemaVersion: 1;
  runId: string;
  graphId: string;
  endDay: number;
  source: 'irritator-native';
  observation: 'constant-queue-hsm-output-watch';
  effortSource: 'exact-integration-between-native-events';
  reserves?: ReserveResult;
  pressure?: FishingPressure;
  configuration?: FishingRequest;
  geometries: NetGeometry[];
  boats: (Omit<FishingBoat, 'trips'> & {
    trips: (BoatResult & { tripId: string; netId: string; operation: FishingOperation; landing?: boolean; navigationHours: number;
      cumulativeKmHours: number })[];
    navigationHours: number;
    distanceKm: number;
    cumulativeKmHours: number;
  })[];
  nets: NetResult[];
  events: NetEvent[];
  effort: {
    activeUnit: 'km';
    cumulativeUnit: 'km·h';
    lake: EffortChange[];
    unassigned: EffortChange[];
    cells: Record<string, EffortChange[]>;
    zones: Record<string, EffortChange[]>;
  };
  diagnostics: {
    nativeModels: number; nativeEmissions: number; nativeSteps: number; nativeMs: number;
    collectionMs: number; routingMs: number; preparationMs: number; effortMs: number;
  };
}

export function effortAt(history: readonly EffortChange[], day: number) {
  let low = 0;
  let high = history.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (history[middle]!.day <= day) low = middle + 1;
    else high = middle;
  }
  const last = history[low - 1];
  const cumulativeKmDays = last ? last.cumulativeKmDays + last.afterKm * (day - last.day) : 0;
  return { activeKm: last?.afterKm ?? 0, cumulativeKmDays, cumulativeKmHours: 24 * cumulativeKmDays };
}

export function netAt(net: NetResult, day: number, lengthKm: number) {
  const phase = net.events.findLast(event => event.day <= day)?.after ?? 'undeployed';
  const immersionHours = net.immersions.reduce((sum, interval) =>
    sum + 24 * Math.max(0, Math.min(day, interval.toDay ?? day) - interval.fromDay), 0);
  return { phase, active: phase === 'active' || phase === 'retained', immersionHours,
    cumulativeKmHours: lengthKm * immersionHours };
}

export const fishingPresets = {
  reference: 'Pose, relève et retrait',
  S0: 'S0 · Concentration',
  S1: 'S1 · Réduction',
  S2: 'S2 · Redistribution',
} as const;

export type FishingPreset = keyof typeof fishingPresets;

// Public experimental fleet and locations, reusable as plain 8B configurations.
export function makeFishingPreset(catalog: FishingCatalog, scenario: FishingPreset,
  options: { origin?: string; geometryId?: string; speedKmh?: number; startHour?: number;
    immersionHours?: number; haulHour?: number; keepBoat?: boolean; declaredLengthKm?: number } = {}): FishingRequest {
  const count = scenario === 'reference' ? 1 : 10;
  const boats: FishingBoat[] = [];
  const nets: FishingNet[] = [];
  for (let i = 0; i < count; i++) {
    const suffix = String(i + 1).padStart(3, '0');
    const boatId = 'P' + suffix;
    const netId = 'F' + suffix;
    const active = scenario !== 'S1' || i < 5;
    const otherZone = scenario === 'S2' && i >= 5;
    const geometryId = scenario === 'reference' ? options.geometryId ?? 'G1' : otherZone ? 'G2' : 'G1';
    const geometry = catalog.geometries.find(item => item.id === geometryId)!;
    const origin = scenario === 'reference' ? options.origin ?? 'X1' : otherZone ? 'X3' : 'X1';
    const speedKmh = options.speedKmh ?? 6;
    const startDay = (options.startHour ?? 6) / 24;
    const desiredImmersionHours = options.immersionHours ?? 24;
    const keepBoat = scenario === 'reference' && Boolean(options.keepBoat);
    const trips: FishingTrip[] = [];
    function trip(operation: FishingOperation, from: string, timing: FishingTrip['timing'], roundTrip: boolean) {
      trips.push({ id: boatId + '-' + operation, netId, operation, origin: from,
        destination: geometry.siteId, speedKmh, timing, roundTrip });
    }
    if (active) {
      trip('deploy', origin, { startDay }, !keepBoat);
      const haul = options.haulHour ?? 12;
      if (scenario === 'reference' && haul > 0) trip('haul', keepBoat ? geometry.siteId : origin,
        { afterDeployHours: haul }, !keepBoat);
      trip('remove', keepBoat ? geometry.siteId : origin, { afterDeployHours: desiredImmersionHours }, !keepBoat);
    }
    nets.push({ id: netId, boatId, geometryId, declaredLengthKm: options.declaredLengthKm ?? geometry.lengthKm,
      desiredImmersionHours });
    boats.push({ id: boatId, ownerId: 'U' + suffix, initialSite: origin, trips });
  }
  return { schemaVersion: 1, graphId: catalog.graphId, endDay: 7, blockedEdges: [], nets, boats };
}
