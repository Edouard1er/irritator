import type { CampaignDocument, CampaignPressureComparison, CampaignTarget } from './guiers-campaign.js';
import type { FishingResult } from './guiers-fishing.js';
import type { MobilityEvent, MobilitySegment, NavigationGraph } from './guiers-mobility.js';
import type { EcologicalReferenceIdentity } from './guiers-resolution.js';

export const experimentApi = '/api/v2/guiers-experiments' as const;
export const experimentMediaType = 'application/vnd.guiers.experiment';
export type ExecutionStatus = 'prepared' | 'running' | 'completed' | 'cancelled' | 'failed';
export type Qualification = 'qualified-witness' | 'exploratory' | 'numerical-criteria-failed' | 'not-evaluated';

export interface Annotation {
  kind: 'reported' | 'observation' | 'interpretation';
  subject: 'question' | 'hypothesis' | 'proposal' | 'reason' | 'result' | 'disagreement' | 'decision' | 'open';
  text: string;
  private: boolean;
  day?: number;
  sector?: string;
}

export interface ExperimentMetadata {
  title: string;
  description: string;
  hypothesis: string;
  tags: string[];
  annotations: Annotation[];
}

export interface WorkshopSession extends ExperimentMetadata {
  id: string;
  createdAt: string;
  date: string;
  place: string;
  objective: string;
  defaultTitle: string;
  autoSave: boolean;
}

export interface ExperimentLineage {
  kind: 'duplicate' | 'variant' | 'exact-replay' | 'current-replay' | 'intervention' | 'interactive-replay';
  scenarioId?: string;
  executionId?: string;
  branchDay?: number;
  interventions?: { day: number; before: unknown; after: unknown; reason: string; provenance: string;
    beforeSha256: string; afterSha256: string }[];
}

export interface ObjectReference {
  sha256: string;
  bytes: number;
  encoding: 'json-utf8';
}

export interface ScenarioInput {
  document: CampaignDocument;
  target: CampaignTarget;
}

export interface ScenarioRecord {
  id: string;
  version: 1;
  status: 'draft';
  createdAt: string;
  documentSha256: string;
  sessionId?: string | undefined;
  lineage?: ExperimentLineage | undefined;
  object: ObjectReference;
}

export interface ExperimentProvenance {
  runnerSha256: string | null;
  nativeSha256: string;
  campaignSha256: string;
  command: '--guiers-fishing' | '--guiers-coupled';
  engineVersion: string | null;
  contractsSha256: string | null;
  gitCommit: string | null;
  gitDirty: boolean | null;
  build: string | null;
  runtime: string;
  platform: string;
  budgets: Record<string, number>;
  reference: { graphId: string; domainSha256: string; ecologicalGeometrySha256: string };
  ecologicalReference?: EcologicalReferenceIdentity;
}

export interface ExperimentManifest {
  format: 'guiers-experiment';
  schemaVersion: 1;
  id: string;
  scenarioId: string;
  sessionId?: string;
  comparisonId?: string;
  lineage?: ExperimentLineage;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  status: ExecutionStatus;
  qualification: Qualification;
  completeness: 'configuration' | 'complete';
  provenance: ExperimentProvenance;
  objects: Record<string, ObjectReference>;
  summary: ExperimentSummary;
  diagnostic?: { code: string; message: string; native?: unknown };
  replay?: { binaryEqual: boolean | null; scientificEqual: boolean; toleranceAssessment: 'equal' | 'not-evaluated' };
}

export interface ExperimentSummary {
  campaignId: string;
  horizonDays: number;
  boats: number;
  cycles: number;
  mechanisms: string[];
  reserves: { id: string; policy: string; coefficient: number | null }[];
  observations?: number;
  biomassKg?: number;
  catchesKg?: number;
  nominalKmHours?: number;
  effectiveKmHours?: number;
  maxResidualKg?: number;
  pressure?: CampaignPressureComparison;
}

export interface ExperimentEntry {
  manifest: ExperimentManifest;
  manifestSha256: string;
}

export interface CatalogItem {
  id: string;
  metadata: ExperimentMetadata;
  createdAt: string;
  sessionId?: string | undefined;
}
export interface CatalogExecution extends CatalogItem {
  status: ExecutionStatus;
  qualification: Qualification;
  summary: ExperimentSummary;
  bytes: number;
}
export interface ExperimentComparison extends CatalogItem {
  kind: 'pressure' | 'selection';
  executions: string[];
  variants?: { coefficient: number | null; executionId?: string }[];
  nominal?: { campaignSha256: string; nativeSha256: string };
}

export type SegmentGeometry = Pick<MobilitySegment, 'edgeId' | 'reversed' | 'fromM' | 'toM'>;
type EventPattern = Omit<MobilityEvent, 'day' | 'nativeId'>;
type Trip = FishingResult['boats'][number]['trips'][number];
export interface RoutePattern {
  segments: SegmentGeometry[];
  events: EventPattern[];
}
export interface CompactTrip extends Omit<Trip, 'segments' | 'events'> {
  route: string;
  dates: [number, number][];
  eventDays: number[];
  eventNativeIds: string[];
}
export interface CompactBoat extends Omit<FishingResult['boats'][number], 'trips'> {
  trips: CompactTrip[];
}

export function restoreBoat(boat: CompactBoat, routes: Record<string, RoutePattern>): FishingResult['boats'][number] {
  return { ...boat, trips: boat.trips.map(({ route, dates, eventDays, eventNativeIds, ...trip }) => {
    const pattern = routes[route];
    if (!pattern || dates.length !== pattern.segments.length || eventDays.length !== pattern.events.length ||
        eventNativeIds.length !== eventDays.length) throw new Error('Chronologie nautique incomplète.');
    return { ...trip, segments: pattern.segments.map((segment, index) =>
      ({ ...segment, fromDay: dates[index]![0], toDay: dates[index]![1] })),
    events: pattern.events.map((event, index) => ({ ...event, day: eventDays[index]!, nativeId: eventNativeIds[index]! })) };
  }) };
}

export type ArchivedNavigation = Pick<NavigationGraph, 'id' | 'nodes' | 'sites'> & {
  edges: Pick<NavigationGraph['edges'][number], 'id' | 'coordinates' | 'legLengthsM' | 'lengthM'>[];
};

export interface ArchivedFleet {
  boats: { id: string; initialSite: string; trips: { route: string; timing: string; startDay: number; finishDay: number; destination: string; returnSite?: string }[] }[];
  timings: Record<string, [number, number][]>;
}
