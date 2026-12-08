import type { GeoGeometry } from './geo-atlas.js';

export const reserveLimits = { count: 16, memberships: 1800, endDay: 1000, name: 80, description: 500, source: 200 };
export const reservePolicies = ['fishing', 'fishing-and-navigation'] as const;
export const reserveStatuses = ['experimental', 'documented-institutional'] as const;
export const reservePatterns = ['diagonal', 'crosshatch'] as const;
export const reserveDurations = [30, 60, 90] as const;
export const residualPressurePresets = [0, 25, 50, 75, 100] as const;

export type ReserveApplication = { mode: 'strict' } | { mode: 'residual-pressure'; coefficient: number };
export type ReserveGeometry = Exclude<GeoGeometry, { type: 'Point' }>;

export interface FishingReserve {
  id: string;
  name: string;
  description?: string;
  cellIds: string[];
  /** Physical perimeter in WGS84. Version 3 may alternatively reference the immutable H-1000 cells. */
  geometry?: ReserveGeometry;
  enabled?: boolean;
  startDay: number;
  /** Null means no reopening on the simulated horizon. */
  endDay: number | null;
  policy: typeof reservePolicies[number];
  pattern: typeof reservePatterns[number];
  provenance: string;
  status: typeof reserveStatuses[number];
  /** Schema 1 implies strict enforcement. Schema 2 specifies the application explicitly. */
  application?: ReserveApplication;
}

export interface ReserveConfiguration {
  schemaVersion: 1 | 2 | 3;
  partsSha256: string;
  reserves: FishingReserve[];
}

export interface ReserveResult {
  method: 'preflight-program-validation' | 'experimental-residual-pressure';
  configuration: ReserveConfiguration;
  areasKm2: Record<string, number>;
  populationFractions?: Record<string, Record<string, number>>;
  boundaryDays: number[];
  navigationDetours?: ReserveConflict[];
  compliance?: { regulatory: 'compliant' | 'incompatible'; experimentalReserveIds: string[] };
}

export interface PressureEffort {
  nominalKmHours: number;
  effectiveKmHours: number;
  avoidedKmHours: number;
}

export interface FishingPressure {
  schemaVersion: 1;
  source: 'native-net-events-and-reserve-boundaries';
  total: PressureEffort;
  union: PressureEffort;
  cells: Record<string, PressureEffort>;
  zones: Record<string, PressureEffort>;
  nets: Record<string, PressureEffort>;
  boats: Record<string, PressureEffort>;
  reserves: Record<string, PressureEffort>;
  /** Right-hand effective length and integrated effective effort at each change. */
  lake: { day: number; activeKm: number; cumulativeKmHours: number }[];
}

export function effectivePressureAt(history: FishingPressure['lake'], day: number) {
  let low = 0, high = history.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (history[middle]!.day <= day) low = middle + 1;
    else high = middle;
  }
  const change = history[low - 1];
  return change ? { activeKm: change.activeKm,
    cumulativeKmHours: change.cumulativeKmHours + change.activeKm * (day - change.day) * 24 } :
    { activeKm: 0, cumulativeKmHours: 0 };
}

export interface NativeReservePressure {
  schemaVersion: 1;
  reserves: ({ id: string; startDay: number; endDay: number | null; cells: number[] } & ReserveApplication)[];
}

export function isExperimentalReserve(reserve: FishingReserve) {
  return reserve.application?.mode === 'residual-pressure';
}

export function reservePressure(reserves: Iterable<FishingReserve>, day: number) {
  let coefficient = 1;
  for (const reserve of reserves) {
    if (reserveState(reserve, day) !== 'active') continue;
    coefficient = Math.min(coefficient, reserve.application?.mode === 'residual-pressure' ? reserve.application.coefficient : 0);
  }
  return coefficient;
}

export interface ReserveConflict {
  stage: 'preflight';
  reason: 'destination' | 'net-operation' | 'net-immersion' | 'navigation' | 'presence';
  boatId: string;
  tripId?: string;
  netId?: string;
  operation?: 'deploy' | 'haul' | 'remove';
  siteId?: string;
  edgeId?: string;
  fromDay: number;
  toDay: number;
  reserves: Pick<FishingReserve, 'id' | 'name' | 'policy' | 'startDay' | 'endDay'>[];
}

export function reserveState(reserve: FishingReserve, day: number): 'scheduled' | 'active' | 'expired' {
  if (reserve.enabled === false) return 'expired';
  if (day < reserve.startDay) return 'scheduled';
  return reserve.endDay !== null && day >= reserve.endDay ? 'expired' : 'active';
}

export function reserveOverlaps(reserve: FishingReserve, from: number, to: number, includeEnd = false) {
  return reserve.enabled !== false && (includeEnd ? reserve.startDay <= to : reserve.startDay < to) &&
    (reserve.endDay === null || from < reserve.endDay);
}

export function reserveArea(ids: Iterable<string>, cells: ReadonlyMap<string, { areaKm2: number }>) {
  let areaKm2 = 0;
  for (const id of new Set(ids)) areaKm2 += cells.get(id)!.areaKm2;
  return areaKm2;
}

/** First reopening after this date, including overlapping or contiguous restrictions. */
export function reserveReopening(reserves: readonly FishingReserve[], day: number): number | null {
  let end = day;
  for (const reserve of [...reserves].sort((a, b) => a.startDay - b.startDay)) {
    if (reserve.startDay > end) break;
    if (reserve.endDay === null) return null;
    end = Math.max(end, reserve.endDay);
  }
  return end === day ? null : end;
}
