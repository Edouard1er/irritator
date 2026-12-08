import type { FishingPreset, FishingRequest, FishingResult } from './guiers-fishing.js';

export const coupledSampleSteps = [0.1, 0.25, 0.5, 1] as const;
export const workshopSampleSteps = [1, 3, 7, 15, 30] as const;
export const ecologySampleSteps = [0.1, 0.25, 0.5, ...workshopSampleSteps] as const;
export const experimentalBetaKmPerDay = 0.05;
export const coupledCellColumns = ['biomassKg', 'densityKgKm2', 'activeKm', 'harvestKgPerDay',
  'integratedDiffusionKg', 'massResidualKg'] as const;
export const coupledShareColumns = ['activeKm', 'harvestKgPerDay', 'caughtKg'] as const;
export const coupledBalanceColumns = ['freeKg', 'caughtKg', 'residualKg'] as const;
export const coupledRecoveryColumns = ['retainedKg', 'recoveredKg', 'residualKg'] as const;

export type CoupledRequest = {
  schemaVersion: 1;
  betaKmPerDay: number;
  sampleStepDay: typeof ecologySampleSteps[number];
  nativeRecovery?: boolean;
} & ({ preset: FishingPreset; repeatCycles?: number } | { program: FishingRequest });

export interface CoupledCell { id: string; areaKm2: number; initialBiomassKg: number }
export interface CoupledEdge { id: string; from: number; to: number; conductance: number }
export interface CoupledShare {
  net: number; cell: number; lengthKm: number; beta: number;
  /** Effective fraction for this net in this population, at absolute native dates. */
  pressure?: [day: number, coefficient: number][];
  /** Membership of one physical portion. An empty list identifies an exterior portion. */
  reserveIds?: string[];
}

export interface CoupledSeries {
  dates: number[];
  /** Date-major, then population, then coupledCellColumns. */
  cells: number[];
  /** Date-major, then oriented interface, in kg/j. */
  flux: number[];
  /** Date-major, then net-cell share, then coupledShareColumns. */
  shares: number[];
  /** Date-major, then coupledBalanceColumns. */
  mass: number[];
}

export interface CatchTransfer {
  id: string;
  operationId: string;
  netId: string;
  ownerId: string;
  operatorBoatId: string;
  beneficiaryId: string;
  boatId: string;
  day: number;
  kind: 'haul' | 'remove';
  quantityKg: number;
  netBeforeKg: number;
  netAfterKg: number;
  /** Left and right limits for the beneficiary across all transfers at this date. */
  beneficiaryBeforeKg: number;
  beneficiaryAfterKg: number;
}

export interface CatchStocks {
  freeKg: number;
  retainedKg: number;
  recoveredKg: number;
  residualKg: number;
}

export interface CoupledRecovery {
  beneficiaryKind: 'boat';
  provenance: { inventories: 'closed-native-ledgers-and-qss3'; beforeTransfers: 'left-limit-from-native-postings' };
  nets: { netId: string; ownerId: string; beneficiaryId: string; boatId: string }[];
  beneficiaries: { id: string; boatId: string; netIds: string[] }[];
  transfers: CatchTransfer[];
  /** The left limit uses the native transfer bag and the closed date's continuous stocks. */
  operationBalances: { day: number; before: CatchStocks; after: CatchStocks }[];
  /** All series use the same dates as CoupledSeries. */
  series: {
    /** Date-major, then nets. */
    netStock: number[];
    /** Date-major, then beneficiaries. */
    boatStock: number[];
    /** Date-major, then coupledRecoveryColumns. */
    mass: number[];
  };
  diagnostics: { modelCount: number; connectionCount: number; protocolSteps: number; maximumInventoryRoundoffKg: number };
}

export interface CoupledResult {
  schemaVersion: 1;
  runId: string;
  kind: 'guiers-coupled';
  configuration: CoupledRequest;
  parameters: { growthPerDay: 0; quantumDensityKgKm2: number; betaKmPerDay: number };
  cells: CoupledCell[];
  edges: CoupledEdge[];
  shares: CoupledShare[];
  activity: Omit<FishingResult, 'runId'>;
  series: CoupledSeries;
  recovery?: CoupledRecovery;
  diagnostics: {
    physicalSteps: number; transitions: number; messages: number;
    models: number; connections: number; collectionMs: number; nativeMs: number;
    maximumMassResidualKg: number; maximumLocalResidualKg: number;
  };
  provenance: {
    engineVersion: string;
    coreSha256: string;
    observations: 'native-qss3-after-physical-closure';
    diffusionIntegral: 'native-flux-polynomial-integral';
    recovery: 'attribution-at-operation-from-native-cumulative' | 'native-hsm-dated-qss3-transfer';
  };
}

export function coupledFrameAt(dates: readonly number[], day: number): number {
  let low = 0;
  let high = dates.length;
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2);
    if (dates[middle]! <= day) low = middle;
    else high = middle;
  }
  return low;
}

export function regularObservationDates(horizon: number, step: number) {
  const dates = [0];
  for (let i = 1; i < Math.ceil(horizon / step) && i * step < horizon; i++) dates.push(i * step);
  if (horizon > 0) dates.push(horizon);
  return dates;
}

export function coupledObservationInterval(dates: readonly number[], regular: readonly number[], day: number) {
  const index = coupledFrameAt(regular, day);
  const from = regular[Math.max(0, index - 1)]!;
  const to = regular[index]!;
  return { from, to, fromFrame: coupledFrameAt(dates, from), toFrame: coupledFrameAt(dates, to) };
}

export function coupledShareCapture(shares: readonly number[], count: number, frame: number, index: number) {
  return shares[(frame * count + index) * coupledShareColumns.length + 2]!;
}

export function coupledNetCapture(result: Pick<CoupledResult, 'series' | 'shares'>, frame: number, net: number): number {
  return result.shares.reduce((total, share, i) => share.net === net
    ? total + coupledShareCapture(result.series.shares, result.shares.length, frame, i) : total, 0);
}
