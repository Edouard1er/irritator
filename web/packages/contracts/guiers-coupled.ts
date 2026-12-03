import type { FishingPreset, FishingRequest, FishingResult } from './guiers-fishing.js';

export const coupledSampleSteps = [0.1, 0.25, 0.5, 1] as const;
export const experimentalBetaKmPerDay = 0.05;
export const coupledCellColumns = ['biomassKg', 'densityKgKm2', 'activeKm', 'harvestKgPerDay',
  'integratedDiffusionKg', 'massResidualKg'] as const;
export const coupledShareColumns = ['activeKm', 'harvestKgPerDay', 'caughtKg'] as const;
export const coupledBalanceColumns = ['freeKg', 'caughtKg', 'residualKg'] as const;

export type CoupledRequest = {
  schemaVersion: 1;
  betaKmPerDay: number;
  sampleStepDay: typeof coupledSampleSteps[number];
} & ({ preset: FishingPreset; repeatCycles?: number } | { program: FishingRequest });

export interface CoupledCell { id: string; areaKm2: number; initialBiomassKg: number }
export interface CoupledEdge { id: string; from: number; to: number; conductance: number }
export interface CoupledShare { net: number; cell: number; lengthKm: number; beta: number }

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
    recovery: 'attribution-at-operation-from-native-cumulative';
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

export function coupledNetCapture(result: CoupledResult, frame: number, net: number): number {
  return result.shares.reduce((total, share, i) => share.net === net
    ? total + result.series.shares[3 * (frame * result.shares.length + i) + 2]! : total, 0);
}
