export const nativeSpatialChoiceProvenance = 'native-devs-spatial-choice-9b.2-v1';
export type SpatialChoicePolicy = 'P0' | 'P1' | 'P2' | 'P3';
export type SpatialChoiceLabel = 'A' | 'B';
export type SpatialPair<T> = readonly [T, T];

export interface SpatialFishingEconomy {
  initialCash: number;
  fishPrice: number;
  fuelPrice: number;
  fuel: { mode: 'distance' | 'duration'; rate: number };
  otherPerTrip: number;
  soldFraction: number;
}

export interface SpatialOpportunityTerms {
  boatId: string;
  day: number;
  policy: SpatialChoicePolicy;
  habitual: SpatialChoiceLabel;
  minimumCash?: number;
  estimatesSource: string;
  boatAvailable: boolean;
  alternatives: SpatialPair<{ expectedKg: number; netAvailable: boolean; institutionalAllowed: boolean }>;
}

export interface SpatialAlternative {
  zone: string;
  trips: number[];
  expectedKg: number;
  boatAvailable: boolean;
  netAvailable: boolean;
  institutionalAllowed: boolean;
}

export interface SpatialInitialEstimate {
  accountId: string;
  zone: string;
  expectedKg: number;
  provenance: string;
}

export type SpatialKnowledge =
  | { schemaVersion: 1; mode: 'fixed' }
  | { schemaVersion: 1; mode: 'adaptive'; alpha: number; initial: readonly SpatialInitialEstimate[] };

export interface NativeSpatialChoiceConfiguration {
  schemaVersion: 1;
  knowledge?: SpatialKnowledge;
  opportunities: (Pick<SpatialOpportunityTerms, 'day' | 'policy' | 'habitual' | 'minimumCash' | 'estimatesSource'> & {
    id: string;
    accountId: string;
    boat: number;
    alternatives: SpatialPair<SpatialAlternative>;
  })[];
}

export interface SpatialLearningResult {
  schemaVersion: 1;
  mode: 'adaptive';
  alpha: number;
  models: number;
  connections: number;
  memories: (Pick<SpatialInitialEstimate, 'accountId' | 'zone' | 'provenance'> & {
    initialKg: number;
    currentKg: number;
    observationCount: number;
    lastObservedKg: number | null;
    lastObservationDay: number | null;
  })[];
  updates: {
    accountId: string;
    zone: string;
    opportunityId: string;
    cycleId: string;
    day: number;
    observationMicrostep: number;
    updateMicrostep: number;
    previousKg: number;
    observedKg: number;
    errorKg: number;
    updatedKg: number;
    observationCount: number;
  }[];
}

export interface NativeSpatialChoiceResult {
  schemaVersion: 1;
  provenance: typeof nativeSpatialChoiceProvenance;
  models: number;
  connections: number;
  knowledge?: SpatialLearningResult;
  decisions: {
    id: string;
    accountId: string;
    day: number;
    policy: SpatialChoicePolicy;
    cashBefore: number;
    selected: SpatialChoiceLabel | 'stay';
    reason: SpatialChoicePolicy | 'habit-unavailable' | 'gain-not-positive' | 'no-admissible-zone';
    habitual: SpatialChoiceLabel;
    minimumCash: number;
    estimatesSource: string;
    readMicrostep: number;
    decisionMicrostep: number;
    alternatives: SpatialPair<SpatialAlternative & {
      label: SpatialChoiceLabel;
      distanceKm: number;
      navigationHours: number;
      anticipatedPrice: number;
      soldFraction: number;
      estimatedCost: number;
      expectedGain: number;
      financiallyAllowed: boolean;
      activity: 'activated' | 'cancelled';
      estimateOrigin?: 'learned' | 'declared';
      estimateProvenance?: string;
      estimateReadMicrostep?: number;
      observationCount?: number;
      plannedReturnDay?: number;
      cycleStatus?: 'cancelled' | 'completed' | 'in-progress';
    }>;
  }[];
}
