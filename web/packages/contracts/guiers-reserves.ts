export const reserveLimits = { count: 16, memberships: 1800, endDay: 1000, name: 80, description: 500, source: 200 };
export const reservePolicies = ['fishing', 'fishing-and-navigation'] as const;
export const reserveStatuses = ['experimental', 'documented-institutional'] as const;
export const reservePatterns = ['diagonal', 'crosshatch'] as const;
export const reserveDurations = [30, 60, 90] as const;

export interface FishingReserve {
  id: string;
  name: string;
  description?: string;
  cellIds: string[];
  startDay: number;
  /** Null means no reopening on the simulated horizon. */
  endDay: number | null;
  policy: typeof reservePolicies[number];
  pattern: typeof reservePatterns[number];
  provenance: string;
  status: typeof reserveStatuses[number];
}

export interface ReserveConfiguration {
  schemaVersion: 1;
  partsSha256: string;
  reserves: FishingReserve[];
}

export interface ReserveResult {
  method: 'preflight-program-validation';
  configuration: ReserveConfiguration;
  areasKm2: Record<string, number>;
  boundaryDays: number[];
  navigationDetours?: ReserveConflict[];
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
  if (day < reserve.startDay) return 'scheduled';
  return reserve.endDay !== null && day >= reserve.endDay ? 'expired' : 'active';
}

export function reserveOverlaps(reserve: FishingReserve, from: number, to: number, includeEnd = false) {
  return (includeEnd ? reserve.startDay <= to : reserve.startDay < to) &&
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
