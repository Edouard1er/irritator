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

export type SpatialProgram = SpatialChoiceLabel | 'stay';
export type SpatialMixedProgram = `${SpatialProgram}-${SpatialProgram}`;
export type SpatialProspectiveModel = 'M0' | 'M1' | 'M2';
type SpatialCaptureFraction = Pick<SpatialInitialEstimate, 'accountId' | 'zone' | 'provenance'> & { eta: number };

export interface SpatialRedistribution {
  /** Dimensionless synthetic coefficient in [0, 0.5], applied once between prospective occasions. */
  gamma: number;
  provenance: string;
  capacityAssumption: 'comparable-effective-capacity';
}

export type SpatialProspectiveState =
  | { schemaVersion: 1; mode: 'reconstruction' }
  | { schemaVersion: 1; mode: 'persistent'; alpha?: number };

/** One account, up to four occasions, a shared history of completed catches. */
export interface SpatialAdaptiveModelSelection {
  schemaVersion: 1;
  mode: 'adaptive';
  initialModel: SpatialProspectiveModel;
  redistribution: SpatialRedistribution;
}

export interface SpatialInteractions {
  schemaVersion: 1;
  accounts?: readonly ({
    accountId: string;
    model?: 'M1' | 'M2';
    redistribution?: SpatialRedistribution;
    prospectiveState?: SpatialProspectiveState;
    /** Optional per-account ceiling, bounded by the shared ceiling. */
    maxChildRunCalls?: number;
  })[];
}

export type SpatialAnticipation = {
  schemaVersion: 1;
  horizon: 1 | 2;
  maxChildRunCalls?: number;
} & (
  | { modelSelection: SpatialAdaptiveModelSelection; model?: never; redistribution?: never;
    fractions: readonly SpatialCaptureFraction[]; prospectiveState?: never }
  | { modelSelection?: never; model: 'M0'; fractions?: never; redistribution?: never;
    prospectiveState?: Extract<SpatialProspectiveState, { mode: 'reconstruction' }> }
  | { modelSelection?: never; model?: 'M1'; fractions: readonly SpatialCaptureFraction[]; redistribution?: never;
    prospectiveState?: SpatialProspectiveState }
  | { modelSelection?: never; model: 'M2'; fractions: readonly SpatialCaptureFraction[]; redistribution: SpatialRedistribution;
    prospectiveState?: SpatialProspectiveState }
) & (
  | { programSet?: 'repeated'; programOrder?: readonly [SpatialProgram, SpatialProgram, SpatialProgram] }
  | {
    programSet: 'mixed';
    programOrder?: readonly [SpatialMixedProgram, SpatialMixedProgram, SpatialMixedProgram,
      SpatialMixedProgram, SpatialMixedProgram, SpatialMixedProgram,
      SpatialMixedProgram, SpatialMixedProgram, SpatialMixedProgram];
  }
);

export interface SpatialAnticipationResult {
  requestedHorizon: 1 | 2;
  horizon: 1 | 2;
  maxChildRunCalls: number;
  model?: SpatialProspectiveModel;
  redistribution?: SpatialRedistribution;
  programSet?: 'repeated' | 'mixed';
  maxCampaignRunCalls?: number;
  prototypeModels?: number;
  selectedProgram?: SpatialProgram | SpatialMixedProgram | null;
  rule: 'capture' | 'gain';
  fallback: 'invalid-initial-stock' | 'candidate-failed' | null;
  requestMicrostep: number;
  initializationMicrostep: number;
  executionMicrostep: number;
  responseMicrostep: number;
  prospectiveState?: SpatialProspectiveState;
  preparationMicrostep?: number;
  publicationMicrostep?: number;
  departureMicrostep?: number | null;
  initial: SpatialPair<{
    zone: string;
    expectedKg: number;
    estimateProvenance: string;
    observationCount: number;
    stockKg?: number | null;
    eta?: number;
    etaProvenance?: string;
  }>;
  candidates: {
    program: SpatialProgram | SpatialMixedProgram;
    zoneSequence?: (string | null)[];
    scenario: number | null;
    status: 'success' | 'budget-exceeded' | 'canceled' | 'numerical-invalid' | 'unavailable' | 'not-run';
    runCalls: number;
    admissible: boolean;
    captureKg?: number;
    expenses?: number;
    gain?: number;
    cashAfter?: number;
    score?: number;
    cycles: {
      internalTime: number;
      departureDay: number;
      returnDay: number;
      permitted: boolean;
      available: boolean;
      minimumCash: number;
      fuel: number;
      other: number;
      fishPrice: number;
      soldFraction: number;
      captureKg?: number;
      /** Stocks in initial zone order after capture, before any redistribution. */
      stockKg?: SpatialPair<number>;
      exchange?: {
        /** Signed transfer into initial[0]. The same quantity leaves initial[1]. */
        transferToFirstZoneKg: number;
        stockAfterKg: SpatialPair<number>;
      };
      affordable?: boolean;
      revenue?: number;
      cashAfter?: number;
    }[];
  }[];
  realizedKg: number | null;
  firstCycleErrorKg: number | null;
}

export interface NativeSpatialChoiceConfiguration {
  schemaVersion: 1;
  knowledge?: SpatialKnowledge;
  anticipation?: SpatialAnticipation;
  interactions?: SpatialInteractions;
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

/** Stock pairs follow the stable zones listed in the decision's two alternatives. */
export interface SpatialPersistentTransition {
  stockAtReadKg: SpatialPair<number>;
  stockAfterCandidatesKg: SpatialPair<number>;
  settlement: 'base' | 'completed' | 'in-progress' | 'technical-fallback';
  settlementDay: number | null;
  settlementMicrostep: number | null;
  internalCatchKg: number;
  correction: {
    alpha: number;
    zone: string;
    observedKg: number;
    stockBeforeKg: number;
    stockCorrectedKg: number;
    deltaKg: number;
  } | null;
  stockAfterActionKg: SpatialPair<number> | null;
  exchange: {
    nextOpportunityId: string;
    day: number;
    microstep: number;
    transferToFirstZoneKg: number;
    stockAfterKg: SpatialPair<number>;
  } | null;
}

export interface SpatialModelSelectionDecision {
  previousModel: SpatialProspectiveModel;
  activeModel: SpatialProspectiveModel;
  reason: 'initial' | 'insufficient-observations' | 'current-within-tolerance' | 'lower-mae';
  scoresReadMicrostep: number;
  modelSelectedMicrostep: number;
  observationCountBefore: number;
  observationCountAfter: number;
  exchangeToFirstZoneKg: number | null;
  status: 'base' | 'in-progress' | 'technical-fallback' | 'scored' | 'invalid-predictions';
  cycle: {
    zone: string;
    trips: number[];
    predictionDay: number;
    predictionMicrostep: number;
    departureMicrostep: number;
    plannedReturnDay: number;
    observedKg: number | null;
    observationMicrostep: number | null;
  } | null;
  representations: {
    model: SpatialProspectiveModel;
    predictionKg: number | null;
    absoluteErrorKg: number | null;
    maeBeforeKg: number | null;
    maeAfterKg: number | null;
    zones: SpatialPair<{
      zone: string;
      provenance: string;
      eta?: number;
      etaProvenance?: string;
      /** M0 stores a catch estimate. M1 and M2 store synthetic biomass. */
      quantityAtReadKg: number;
      quantityAfterCandidatesKg: number | null;
      quantityAfterActionKg: number | null;
    }>;
  }[];
}

export interface NativeSpatialChoiceResult {
  schemaVersion: 1;
  provenance: typeof nativeSpatialChoiceProvenance;
  models: number;
  connections: number;
  knowledge?: SpatialLearningResult;
  prospectiveState?: { schemaVersion: 1; mode: 'persistent'; alpha?: number; zoneMemories: number;
    additionalModels: number; additionalMessages: number; initializationMs: number; propagationAndReadMs: number };
  modelSelection?: {
    schemaVersion: 1; mode: 'adaptive'; alpha: 0; minimumObservations: number; scoreToleranceKg: number;
    modelChanges: number; zoneMemories: number; additionalModels: number; selectionBags: number;
    setupMs: number; propagationAndReadMs: number; selectionMs: number; deferredInitializationMs: number;
    redistribution: SpatialRedistribution;
  };
  anticipation?: {
    provenance: 'native-simulation-wrapper-guiers-9b.4-v1' | 'native-simulation-wrapper-guiers-10a-v1' |
      'native-simulation-wrapper-guiers-10b-v1' | 'native-simulation-wrapper-guiers-10c-v1' |
      'native-simulation-wrapper-guiers-10d-v1';
    constructionMs: number;
    initializationBagsMs: number;
    executionBagsMs: number;
    aggregationMs: number;
    selectionMs: number;
    experiments: number;
    campaigns?: number;
    prototypeModels?: number;
    candidateModels?: number;
    childRunCalls?: number;
  };
  decisions: {
    id: string;
    accountId: string;
    day: number;
    policy: SpatialChoicePolicy;
    cashBefore: number;
    selected: SpatialChoiceLabel | 'stay';
    reason: SpatialChoicePolicy | 'habit-unavailable' | 'gain-not-positive' | 'no-admissible-zone' |
      'anticipation-base' | 'anticipation-fallback';
    anticipation?: SpatialAnticipationResult;
    persistentState?: SpatialPersistentTransition;
    modelSelection?: SpatialModelSelectionDecision;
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
      estimateOrigin?: 'learned' | 'declared' | 'persistent';
      estimateProvenance?: string;
      estimateReadMicrostep?: number;
      observationCount?: number;
      plannedReturnDay?: number;
      cycleStatus?: 'cancelled' | 'completed' | 'in-progress';
    }>;
  }[];
}
