import type { CampaignDocument, CampaignTarget } from './guiers-campaign.js';
import type { Annotation, ExperimentLineage, ObjectReference } from './guiers-experiments.js';

export const interactiveApi = '/api/v2/guiers-experiments/interactive' as const;
export type InteractiveState = 'initialized' | 'running' | 'suspended' | 'finished' | 'cancelled' | 'failed' | 'interrupted';
export type InteractiveAction =
  | { kind: 'pressure'; cells: number[]; coefficient: number }
  | { kind: 'strict' | 'reopen'; cells: number[] }
  | { kind: 'suspendBoat' | 'resumeBoat'; boat: number }
  | { kind: 'repeatCycle'; net: number; startDay: number }
  | { kind: 'growth' | 'capacity'; cell: number; value: number };
export type InteractiveCommand =
  | { type: 'initialize'; parameters: { native: unknown; horizonDay: number; manualHorizon: boolean } }
  | { type: 'advanceUntil' | 'advanceNextEvent'; parameters: { day: number; maxBags: number } }
  | { type: 'validateIntervention' | 'applyIntervention'; parameters: { actions: InteractiveAction[] } }
  | { type: 'extendHorizon'; parameters: { day: number } }
  | { type: 'pause' | 'observe' | 'status' | 'finish' | 'cancel'; parameters: Record<string, never> };

export interface InteractiveFrame {
  day: number;
  physicalSteps: number;
  transitions: number;
  messages: number;
  physicalTrace: string;
  /** Six values per population. Offset 0 is X(t), offset 1 is the native QSS density gain. */
  cells: number[];
  shares: number[];
  /** Native instantaneous flux, in the orientation of each native interface. */
  fluxKgDay: number[];
  /** Diagnostics reconstructed from continuous stock and the archived native geometry. */
  ecologyObservations?: {
    version: 1;
    stateDensityKgKm2: number[];
    stateReconstructedFluxKgDay: number[];
  };
  mass: [biomassKg: number, catchKg: number, residualKg: number];
  productionKg?: [number];
  edgeIntegralsKg?: number[];
  effectiveKmHours: number;
  netStockKg: number[];
  boatStockKg: number[];
  recovery: [retainedKg: number, recoveredKg: number, residualKg: number];
  immersedNets: number[];
  transfersAtDate: [net: number, kg: number][];
}
export interface InteractiveReply {
  schemaVersion: 1;
  sessionId: string;
  commandId: string;
  sequence: number;
  type: InteractiveCommand['type'];
  state: InteractiveState;
  status: 'accepted' | 'rejected';
  diagnostic?: string;
  simulatedDay: number;
  lastNativeDay: number | null;
  nextNativeDay: number | null;
  horizonDay: number;
  openHorizon: boolean;
  calculationMs: number;
  reachedTarget: boolean;
  engineVersion: string;
  coreSha256: string;
  frame: InteractiveFrame;
  activeBoats: number;
  policy: [cell: number, coefficient: number, strict: boolean][];
  suspendedCycles: number[];
  additionalCycles: [net: number, startDay: number, finishDay: number][];
  ecologicalChanges: [cell: number, parameter: 'capacity' | 'growth', value: number][];
  mobility: [day: number, trip: number, stage: number][];
  operations: [day: number, net: number, operation: number][];
  transfers: [day: number, net: number, kg: number][];
}

export interface InteractiveInput {
  document: CampaignDocument;
  target: CampaignTarget;
  native: unknown;
  horizonDay: number;
  manualHorizon: boolean;
  cellIds: string[];
  boatIds: string[];
  netIds: string[];
}
export interface InteractiveIntervention {
  schemaVersion: 1;
  id: string;
  sequence: number;
  decidedAt: string;
  effectiveDay: number;
  actions: InteractiveAction[];
  annotation: Annotation;
  provenance: string;
  status: InteractiveReply['status'];
  diagnostic?: string;
  previous: Pick<InteractiveReply, 'policy' | 'suspendedCycles' | 'additionalCycles' | 'ecologicalChanges'>;
  next: Pick<InteractiveReply, 'policy' | 'suspendedCycles' | 'additionalCycles' | 'ecologicalChanges'>;
  beforeSha256: string;
  afterSha256: string;
}
export interface InteractiveStep {
  command: InteractiveCommand;
  reply: InteractiveReply;
  scientificSha256: string;
  intervention?: InteractiveIntervention;
}
export interface InteractiveArchive {
  schemaVersion: 1;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  state: InteractiveState;
  input: ObjectReference;
  nativeSha256: string;
  runnerSha256: string;
  entries: ObjectReference[];
  timeline: InteractiveHistory[];
  pending?: { type: InteractiveCommand['type']; sequence: number };
  lineage?: ExperimentLineage & { branchSequence: number; commonPastSha256: string };
  diagnostic?: string;
}
export interface InteractiveHistory {
  sequence: number;
  day: number;
  type: InteractiveCommand['type'];
  scientificSha256: string;
  biomassKg: number;
  catchKg: number;
  effectiveKmHours: number;
  intervention?: InteractiveIntervention;
}
export interface InteractiveView {
  archive: InteractiveArchive;
  live: boolean;
  last?: InteractiveReply;
  history: InteractiveHistory[];
  configuration: { cellIds: string[]; boatIds: string[]; netIds: string[]; name: string; programEndDay: number;
    graphId: string; mode: CampaignTarget['mode'] };
}
