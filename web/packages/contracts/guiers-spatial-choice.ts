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

export interface NativeSpatialChoiceConfiguration {
  schemaVersion: 1;
  opportunities: (Pick<SpatialOpportunityTerms, 'day' | 'policy' | 'habitual' | 'minimumCash' | 'estimatesSource'> & {
    id: string;
    accountId: string;
    boat: number;
    alternatives: SpatialPair<SpatialAlternative>;
  })[];
}

export interface NativeSpatialChoiceResult {
  schemaVersion: 1;
  provenance: typeof nativeSpatialChoiceProvenance;
  models: number;
  connections: number;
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
    }>;
  }[];
}
