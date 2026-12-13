import type { CoupledRequest, CoupledResult } from './guiers-coupled.js';
import type { EcologyConfiguration, EcologyResult } from './guiers-ecology.js';
import type { FishingOperation, FishingRequest, FishingResult } from './guiers-fishing.js';
import type { ReserveConfiguration } from './guiers-reserves.js';
import type { reserveScienceAt } from './guiers-reserve-observations.js';
import type { EcologicalSelection } from './guiers-resolution.js';
import type { GuiersPort } from './guiers-ports.js';
import type { Position } from './geo-atlas.js';

export const campaignLimits = { boats: 306, cycles: 306, equipment: 1000, bytes: 512 * 1024 };
export type CampaignPreparationBudget = typeof campaignLimits;
export const campaignRandomAlgorithm = 'mulberry32-v1';
export const spatialCampaignAlgorithm = 'guiers-placement-v1';
export const adaptiveCampaignAlgorithm = 'guiers-adaptive-v1';

export function campaignRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ seed >>> 15, seed | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export interface CampaignZone {
  id: string;
  name: string;
  placementIds?: string[];
  cellIds?: string[];
  polygon?: Position[];
}

export type SpatialStrategy = {
  mode: 'spatial';
  seed: number;
  distribution: 'random' | 'balanced' | 'weighted';
  weights: Record<string, number>;
  unit: 'percent' | 'count';
};

export type CampaignStrategy = { mode: 'fixed'; geometryId: string } | { mode: 'manual' } |
  { mode: 'random'; candidates: string[]; seed: number } |
  { mode: 'balanced'; candidates: string[] } |
  { mode: 'weighted'; unit: 'percent' | 'count'; weights: Record<string, number> } | SpatialStrategy;

export interface CampaignEquipment { id: string; lengthKm: number; meshMm?: number }

export interface CampaignCycle {
  id: string;
  /** Consecutive cycles bearing this ID share one final landing. Old cycles are individual sessions. */
  sessionId?: string;
  equipmentId: string;
  departure: { startHour: number } | { restHours: number };
  immersionHours: number;
  haulHours: number[];
  stayAtSite: boolean;
  speedKmh?: number;
  geometryId?: string;
  zoneId?: string;
  boardingSite?: string;
  waitingSite?: string;
  landingSite?: string;
}

export interface CampaignBoat {
  id: string;
  name?: string;
  active?: boolean;
  locked?: boolean;
  zoneId?: string;
  generation?: number;
  ownerId: string;
  startSite: string;
  returnSite: string;
  speedKmh: number;
  equipment: CampaignEquipment[];
  cycles: CampaignCycle[];
  recurrence?: CampaignRecurrence;
}

/** The cycles of the last session are repeated. Earlier sessions are an explicit prefix. */
export type CampaignRecurrence = ({ frequency: 'regular'; intervalHours: number } |
  { frequency: 'weekly'; weeklyHours: number[] } | { frequency: 'rest'; restHours: number }) & {
    missed: 'cancel' | 'postpone';
    destinations: 'stable' | 'vary';
  };

export function campaignDepartureHours(recurrence: Exclude<CampaignRecurrence, { frequency: 'rest' }>,
  firstHour: number, epoch: string, endHour: number): { count: number; at: (index: number) => number } {
  if (recurrence.frequency === 'regular') {
    const { intervalHours } = recurrence;
    const at = (index: number) => firstHour + index * intervalHours;
    let count = Math.max(0, Math.ceil((endHour - firstHour) / intervalHours));
    if (Number.isSafeInteger(count) && count > 0 && at(count - 1) >= endHour) count--;
    if (Number.isSafeInteger(count) && at(count) < endHour) count++;
    return { count, at };
  }
  const { weeklyHours } = recurrence;
  const monday = -24 * ((new Date(epoch).getUTCDay() + 6) % 7);
  const before = (hour: number) => {
    const week = Math.floor((hour - monday) / 168);
    return week * weeklyHours.length + weeklyHours.filter(slot => monday + week * 168 + slot < hour).length;
  };
  const start = before(firstHour);
  return { count: Math.max(0, before(endHour) - start), at: index => {
    const offset = start + index;
    const week = Math.floor(offset / weeklyHours.length);
    return monday + week * 168 + weeklyHours[offset - week * weeklyHours.length]!;
  } };
}

export type CampaignPortRule = { mode: 'common'; site: string } |
  { mode: 'random'; candidates: string[]; seed: number } | { mode: 'personalized' };
export type CampaignPortAssignments = { boarding: CampaignPortRule; landing: CampaignPortRule };
export type CampaignZoneAssignment = { mode: 'common'; zoneId: string } |
  { mode: 'random'; candidates: string[]; seed: number } | { mode: 'personalized' };

export function parseCampaignZoneAssignment(value: unknown): CampaignZoneAssignment {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const rule = value as Record<string, unknown>;
    const identifiers = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(id);
    if (rule.mode === 'personalized' && Object.keys(rule).length === 1) return { mode: rule.mode };
    if (rule.mode === 'common' && Object.keys(rule).length === 2 && identifiers(rule.zoneId))
      return { mode: rule.mode, zoneId: rule.zoneId };
    if (rule.mode === 'random' && Object.keys(rule).length === 3 && Array.isArray(rule.candidates) &&
        rule.candidates.length && rule.candidates.every(identifiers) && new Set(rule.candidates).size === rule.candidates.length &&
        typeof rule.seed === 'number' && Number.isInteger(rule.seed) && rule.seed >= 0 && rule.seed <= 0xffffffff)
      return { mode: rule.mode, candidates: [...rule.candidates].sort(), seed: rule.seed };
  }
  throw new Error('Affectation des zones · vérifiez la zone, les candidats ou la graine.');
}

function assignmentDraw(id: string, seed: number, salt: number, candidates: readonly string[]) {
  let hash = salt;
  for (const char of id) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  const random = campaignRandom((hash ^ seed) >>> 0);
  return [...candidates].sort()[Math.floor(random() * candidates.length)]!;
}

export function campaignPortCandidates(rule: CampaignPortRule): string[] {
  if (rule.mode === 'random') return rule.candidates;
  return rule.mode === 'common' && rule.site ? [rule.site] : [];
}

export function parseCampaignPortAssignments(value: unknown): CampaignPortAssignments {
  function object(value: unknown) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('Règle d’affectation des ports invalide.');
    return value as Record<string, unknown>;
  }
  function parse(value: unknown, name: string, allowSameOrigin: boolean): CampaignPortRule {
    const rule = object(value);
    if (rule.mode === 'personalized' && Object.keys(rule).length === 1) return { mode: rule.mode };
    if (rule.mode === 'common' && Object.keys(rule).length === 2 && typeof rule.site === 'string' &&
        (allowSameOrigin || rule.site)) return { mode: rule.mode, site: rule.site };
    if (rule.mode === 'random' && Object.keys(rule).length === 3 && Array.isArray(rule.candidates) &&
        rule.candidates.every(id => typeof id === 'string' && id.length) &&
        new Set(rule.candidates).size === rule.candidates.length && typeof rule.seed === 'number' &&
        Number.isInteger(rule.seed) && rule.seed >= 0 && rule.seed <= 0xffffffff)
      return { mode: rule.mode, candidates: [...rule.candidates].sort(), seed: rule.seed };
    throw new Error(`${name} · vérifiez le port ou la graine (entier de 0 à 4 294 967 295).`);
  }
  const rules = object(value);
  if (Object.keys(rules).length !== 2) throw new Error('Deux règles d’affectation des ports sont attendues.');
  return { boarding: parse(rules.boarding, 'Points de départ', false),
    landing: parse(rules.landing, 'Points de débarquement', true) };
}

export function validateCampaignPortChoices(rules: CampaignPortAssignments,
  checkPort: (id: string, usage: keyof CampaignPortAssignments, context: string) => void) {
  for (const usage of ['boarding', 'landing'] as const) {
    const rule = rules[usage];
    const context = usage === 'boarding' ? 'Points de départ' : 'Points de débarquement';
    const candidates = campaignPortCandidates(rule);
    if (rule.mode === 'random' && !candidates.length) throw new Error(`${context} · sélectionnez au moins un port candidat.`);
    for (const id of candidates) checkPort(id, usage, context);
  }
}

export function assignCampaignPorts(boat: CampaignBoat, rules: CampaignPortAssignments): CampaignBoat {
  if (boat.locked) return boat;
  function choose(rule: CampaignPortRule, fallback: string, salt: number) {
    if (rule.mode === 'personalized') return fallback;
    if (rule.mode === 'common') return rule.site || fallback;
    return assignmentDraw(boat.id, rule.seed, salt, rule.candidates);
  }
  const startSite = choose(rules.boarding, boat.startSite, 2166136261);
  const returnSite = choose(rules.landing, rules.landing.mode === 'common' ? startSite : boat.returnSite, 3335557771);
  return startSite === boat.startSite && returnSite === boat.returnSite ? boat : { ...boat, startSite, returnSite };
}

export function assignCampaignZone(boat: CampaignBoat, rule: CampaignZoneAssignment): CampaignBoat {
  if (boat.locked || rule.mode === 'personalized') return boat;
  const zoneId = rule.mode === 'common' ? rule.zoneId : assignmentDraw(boat.id, rule.seed, 1315504371, rule.candidates);
  return zoneId === boat.zoneId ? boat : { ...boat, zoneId };
}

export interface CampaignConfiguration {
  schemaVersion: 1;
  id: string;
  name: string;
  provenance: string;
  epoch: string;
  endDay: number;
  graphId: string;
  ecologicalGeometrySha256: string;
  domainSha256: string;
  blockedEdges: string[];
  zones?: CampaignZone[];
  ports?: GuiersPort[];
  reserves?: ReserveConfiguration;
  actors: string[];
  boats: CampaignBoat[];
  strategy: CampaignStrategy;
  portAssignments?: CampaignPortAssignments;
  zoneAssignment?: CampaignZoneAssignment;
  adaptive?: CampaignAdaptation;
}

export type CampaignAdaptation = {
  mode: 'proximity' | 'random' | 'distance';
  maximumKm?: number;
  allowIncomplete?: true;
  acceptQuotaShortfall?: string;
  fixedBoatIds?: string[];
};

export type CampaignTarget = { mode: 'fishing' } |
  { mode: 'coupled'; betaKmPerDay: number; sampleStepDay: CoupledRequest['sampleStepDay'] } |
  { mode: 'ecology'; betaKmPerDay: number; sampleStepDay: CoupledRequest['sampleStepDay']; ecology: EcologyConfiguration;
    reference?: EcologicalSelection };

export interface CampaignAssignment {
  boatId: string;
  cycleId: string;
  sessionId?: string;
  finalLanding?: boolean;
  equipmentId: string;
  nativeNetId: string;
  geometryId: string;
  zoneId: string;
  candidates: string[];
  requestedDeparture: CampaignCycle['departure'];
  plannedEffortKmHours: number;
  compliance?: { regulatory: 'compliant' | 'incompatible'; experimentalReserveIds: string[] };
  operations: (CampaignOperation & { route?: { edgeId: string; reversed: boolean }[] })[];
}

export interface CampaignOperation {
  tripId: string;
  kind: FishingOperation;
  departureDay: number;
  operationDay: number;
  finishDay: number;
  distanceKm: number;
  alternativeRoute?: true;
  // Optional in archives created before assisted configuration.
  navigation?: { availableDay: number; boardingDay: number; origin: string; boarding: string; destination: string;
    arrivalSite: string; repositionKm: number; outboundKm: number; returnKm: number };
}

export type CampaignConflictCode = 'INVALID_DEPARTURE' | 'BOAT_UNAVAILABLE' | 'HAUL_TOO_SOON' |
  'HAULS_TOO_CLOSE' | 'REMOVE_TOO_SOON' | 'CYCLE_OVERLAP' | 'HORIZON_TOO_SHORT' |
  'DESTINATION_UNREACHABLE' | 'NET_LENGTH' | 'SPATIAL_QUOTA' | 'RESERVE' | 'BUDGET' | 'INVALID_CYCLE' | 'MAX_DISTANCE';

export interface CampaignConflict {
  code: CampaignConflictCode;
  category: 'physical' | 'rule' | 'budget';
  message: string;
  boatId?: string;
  cycleId?: string;
  sessionId?: string;
  equipmentId?: string;
  geometryId?: string;
  zoneId?: string;
  tripId?: string;
  operation?: FishingOperation;
  operationIndex?: number;
  requested?: number;
  required?: number;
  difference?: number;
  unit?: 'day' | 'hour' | 'km' | 'boat' | 'cycle' | 'percent';
  timing?: CampaignOperation;
  previousOperations?: CampaignOperation[];
  restriction?: import('./guiers-reserves.js').ReserveConflict;
  searchBudget?: { resource: string; requested: number; available: number; examined: number; globalLimit?: number };
}

export type CampaignCycleChange = Pick<CampaignBoat, 'id'> & {
  cycleId: string;
  changes: Partial<Pick<CampaignCycle, 'departure' | 'immersionHours' | 'haulHours' | 'stayAtSite' | 'geometryId'>>;
};

export interface CampaignSuggestion {
  kind: 'haul' | 'interval' | 'immersion' | 'horizon' | 'destination' | 'rest' | 'stay' | 'remove-haul';
  endDay?: number;
  cycles: CampaignCycleChange[];
}

export interface CampaignValidation {
  conflicts: CampaignConflict[];
  assignments: CampaignAssignment[];
  suggestions: CampaignSuggestion[];
}

export function applyCampaignSuggestion(configuration: CampaignConfiguration, suggestion: CampaignSuggestion): CampaignConfiguration {
  const changes = new Map(suggestion.cycles.map(row => [JSON.stringify([row.id, row.cycleId]), row.changes]));
  return { ...configuration, endDay: suggestion.endDay ?? configuration.endDay,
    boats: configuration.boats.map(boat => boat.locked ? boat : { ...boat,
      cycles: boat.cycles.map(cycle => {
        const change = changes.get(JSON.stringify([boat.id, cycle.id]));
        return change ? { ...cycle, ...change } : cycle;
      }) }) };
}

export function campaignHaulError(hours: number[], immersion: number) {
  if (hours.some(hour => !Number.isFinite(hour) || hour <= 0 || hour >= immersion))
    return 'Les relèves doivent être strictement comprises entre la pose (0 h) et le retrait.';
  if (hours.some((hour, index) => index > 0 && hour <= hours[index - 1]!))
    return 'Les relèves doivent être strictement croissantes, sans doublon.';
}

export interface CampaignDocument {
  format: 'guiers-campaign';
  schemaVersion: 1;
  sha256: string;
  configuration: CampaignConfiguration;
  resolution?: { sha256: string; plan: CampaignResolution };
}

export interface CampaignBoatResolution {
  boatId: string;
  state: 'operational' | 'alternative' | 'detour' | 'regulatory' | 'temporal' | 'access' | 'placement' | 'search-limit' |
    'inactive' | 'quota';
  intended?: boolean;
  nominal: { startSite: string; returnSite: string; zoneId?: string };
  retained: CampaignBoatResolution['nominal'];
  alternative: boolean;
  alternativeZone: boolean;
  detour: boolean;
  examined: number;
  placementsExamined?: number;
  searchLimited?: boolean;
  diagnostics: CampaignConflict[];
  cancelledCycleIds: string[];
  sessions: { id: string; state: 'planned' | 'cancelled' | 'in-progress'; searchLimited?: boolean }[];
  theoreticalDepartures?: number;
}

export interface CampaignResolution {
  algorithm: typeof adaptiveCampaignAlgorithm;
  boats: CampaignBoatResolution[];
  assignments: CampaignAssignment[];
  program: FishingRequest;
  combinations: number;
  placements: number;
  rejectedPlacements: number;
  searchLimited: boolean;
  quotaSearchBudget?: CampaignConflict['searchBudget'];
  quota?: { requested: Record<string, number>; retained: Record<string, number>; sha256: string; accepted: boolean };
  requestedEffortKmHours: number;
  plannedEffortKmHours: number;
  preventedEffortKmHours: number;
  finishDay: number;
  navigationHours: number;
  distanceKm: number;
}

export interface CampaignPreview {
  token: string;
  document: CampaignDocument;
  program: FishingRequest;
  native: { command: '--guiers-fishing' | '--guiers-coupled'; payload: unknown; sha256: string };
  target: CampaignTarget;
  assignmentAlgorithm: string;
  assignments: CampaignAssignment[];
  conflicts?: CampaignConflict[];
  suggestions?: CampaignSuggestion[];
  quotas?: Record<string, number>;
  resources: { boats: number; activeBoats: number; actors: number; equipment: number; nets: number;
    cycles: number; deploy: number; haul: number; remove: number; trips: number; stages: number; distanceKm: number;
    contributions: number; nativeBytes: number; configurationBytes: number; estimatedObservationValues: number;
    maximumObservationDates: number; plannedObservationDates: number;
    estimatedNativeModels: number;
    plannedEffortKmHours: number; routingMs: number; planningMs: number };
}

export type CampaignRun = { runnerSha256: string; nativeSha256: string; campaignSha256: string } & (
  { mode: 'fishing'; result: FishingResult } | { mode: 'coupled'; result: CoupledResult } |
  { mode: 'ecology'; result: EcologyResult });

export interface CampaignPressureComparison {
  coefficient: number | null;
  originalCampaignSha256: string;
  originalNativeSha256: string;
  campaignSha256: string;
  nativeSha256: string;
  runnerSha256: string;
  runId: string;
  nominalKmHours: number;
  effectiveKmHours: number;
  avoidedKmHours: number;
  biomassKg: number;
  catchesKg: number;
  retainedKg: number | null;
  recoveredKg: number | null;
  productionKg: number;
  residualKg: number;
  reserve: ReturnType<typeof reserveScienceAt>;
}

export function campaignIdentifier(prefix: string, index: number) {
  return prefix + String(index + 1).padStart(3, '0');
}

export interface FleetTemplate {
  boatCount: number;
  activeCount: number;
  ownerCount: number;
  ownerAllocation: 'alternating' | 'grouped';
  startSites: string[];
  returnSite: string;
  speedKmh: number;
  equipmentCount: number;
  lengthKm: number;
  meshMm?: number;
  count: number;
  firstHour: number;
  intervalHours: number;
  restHours: number;
  frequency: 'fixed' | 'regular' | 'calendar' | 'rest' | 'weekly';
  duration?: 'fixed' | 'horizon';
  weeklyHours?: number[];
  missed?: CampaignRecurrence['missed'];
  destinations?: CampaignRecurrence['destinations'];
  calendar: number[];
  immersionHours: number;
  haulHours: number[];
  stayAtSite: boolean;
  geometryId?: string;
  keepInactiveCycles?: boolean;
  portAssignments?: CampaignPortAssignments;
  zoneAssignment?: CampaignZoneAssignment;
  cyclesPerSession?: number;
  variation?: {
    seed: number;
    departureSpreadHours: number;
    maximumSpeedKmh: number;
    maximumImmersionHours: number;
    boardingWeights: Record<string, number>;
    landingWeights: Record<string, number>;
  };
}

export const defaultFleetTemplate: FleetTemplate = { boatCount: 1, ownerCount: 1, activeCount: 1,
  ownerAllocation: 'alternating', startSites: ['X1'], returnSite: '', speedKmh: 6, equipmentCount: 1,
  lengthKm: 2, count: 1, firstHour: 6, intervalHours: 48, restHours: 24, frequency: 'regular', calendar: [6, 54, 102],
  immersionHours: 24, haulHours: [12], stayAtSite: false };

export const defaultWeeklyHours = [6, 48, 90, 132];

export function validWeeklyHours(hours: number[]) {
  return hours.length > 0 && hours.every((hour, index) => Number.isFinite(hour) && hour >= 0 && hour < 168 &&
    (index === 0 || hour > hours[index - 1]!));
}

export function campaignFleetIssues(template: FleetTemplate, budget: CampaignPreparationBudget = campaignLimits) {
  const { boatCount, ownerCount, activeCount, equipmentCount, frequency, calendar } = template;
  const count = frequency === 'calendar' ? calendar.length : template.duration === 'horizon' ? 1 : template.count;
  const cyclesPerSession = frequency === 'calendar' ? 1 : template.cyclesPerSession ?? 1;
  const bounded = (value: number, min: number, max: number, label: string) =>
    !Number.isSafeInteger(value) || value < min || value > max ? `${label} entre ${min} et ${max}.` : undefined;
  const cycles = (template.keepInactiveCycles ? boatCount : activeCount) * count * cyclesPerSession;
  const equipment = boatCount * equipmentCount;
  return {
    boatCount: bounded(boatCount, 1, budget.boats, 'Nombre entier de pirogues'),
    ownerCount: bounded(ownerCount, 1, budget.boats, 'Nombre entier de propriétaires'),
    activeCount: bounded(activeCount, 0, boatCount, 'Nombre entier de pirogues actives'),
    equipmentCount: bounded(equipmentCount, 1, budget.equipment, 'Nombre entier de filets par pirogue') ??
      (equipment > budget.equipment ? `Budget de préparation · ${equipment} filets demandés, ${budget.equipment} disponibles.` : undefined),
    count: bounded(count, 0, budget.cycles, 'Nombre entier de séances') ??
      (cycles > budget.cycles ? `Budget de préparation · ${cycles} cycles demandés, ${budget.cycles} disponibles.` : undefined),
    cyclesPerSession: bounded(cyclesPerSession, 1, budget.cycles, 'Nombre entier de cycles par séance'),
    calendar: frequency === 'calendar' && calendar.some((hour, i) => !Number.isFinite(hour) || hour < 0 ||
      (i > 0 && hour <= calendar[i - 1]!)) ? 'Saisissez des départs positifs ou nuls et strictement croissants.' : undefined,
    weeklyHours: frequency === 'weekly' && (template.duration !== 'horizon' || !validWeeklyHours(template.weeklyHours ?? defaultWeeklyHours))
      ? 'Saisissez des heures de semaine strictement croissantes entre 0 h (lundi) et 168 h exclues.' : undefined,
    firstHour: frequency !== 'calendar' && !(Number.isFinite(template.firstHour) && template.firstHour >= 0)
      ? 'Saisissez une heure de départ positive ou nulle.' : undefined,
    intervalHours: frequency === 'regular' && !(Number.isFinite(template.intervalHours) && template.intervalHours > 0)
      ? 'L’intervalle entre départs doit être strictement positif.' : undefined,
    restHours: frequency === 'rest' && !(Number.isFinite(template.restHours) && template.restHours >= 0)
      ? 'Saisissez un temps de repos positif ou nul.' : undefined,
    speedKmh: !(template.speedKmh >= .01 && template.speedKmh <= 100) ? 'La vitesse doit être comprise entre 0,01 et 100 km/h.' : undefined,
    lengthKm: !(template.lengthKm > 0 && template.lengthKm <= 100) ? 'La longueur doit être positive et au plus égale à 100 km.' : undefined,
    immersionHours: !(Number.isFinite(template.immersionHours) && template.immersionHours > 0)
      ? 'L’immersion doit être strictement positive.' : undefined,
    haulHours: campaignHaulError(template.haulHours, template.immersionHours),
  };
}

export function generateCampaignFleet(template: FleetTemplate, budget: CampaignPreparationBudget = campaignLimits) {
  const { boatCount, ownerCount, activeCount, equipmentCount, startSites, frequency, calendar, keepInactiveCycles } = template;
  const recurring = template.duration === 'horizon' && frequency !== 'calendar';
  const count = frequency === 'calendar' ? calendar.length : recurring ? 1 : template.count;
  const cyclesPerSession = frequency === 'calendar' ? 1 : template.cyclesPerSession ?? 1;
  const limits = [[boatCount, 1, budget.boats], [ownerCount, 1, budget.boats],
    [activeCount, 0, boatCount], [equipmentCount, 1, budget.equipment], [count, 0, budget.cycles],
    [cyclesPerSession, 1, budget.cycles]];
  if (limits.some(([value, min, max]) => !Number.isSafeInteger(value) || value! < min! || value! > max!) ||
      !startSites.length || boatCount * equipmentCount > budget.equipment ||
      (keepInactiveCycles ? boatCount : activeCount) * count * cyclesPerSession > budget.cycles)
    throw new Error(`Budget de préparation : ${budget.boats} pirogues, ${budget.cycles} cycles et ${budget.equipment} équipements disponibles.`);
  const variation = template.variation;
  const recurrence: CampaignRecurrence | undefined = recurring ? {
    ...(frequency === 'weekly' ? { frequency, weeklyHours: [...(template.weeklyHours ?? defaultWeeklyHours)] } :
      frequency === 'fixed' || frequency === 'rest' ? { frequency: 'rest', restHours: frequency === 'fixed' ? 0 : template.restHours } :
        { frequency, intervalHours: template.intervalHours }),
    missed: template.missed ?? 'cancel', destinations: template.destinations ?? 'stable',
  } : undefined;
  const random = campaignRandom(variation?.seed ?? 0);
  if (variation && (!Number.isFinite(variation.departureSpreadHours) || variation.departureSpreadHours < 0 ||
      !Number.isFinite(variation.maximumSpeedKmh) || variation.maximumSpeedKmh < template.speedKmh || variation.maximumSpeedKmh > 100 ||
      !Number.isFinite(variation.maximumImmersionHours) || variation.maximumImmersionHours < template.immersionHours ||
      [...Object.values(variation.boardingWeights), ...Object.values(variation.landingWeights)].some(weight => !Number.isFinite(weight) || weight < 0)))
    throw new Error('Vérifiez les plages de variation et les poids de tirage des ports.');
  function port(weights: Record<string, number> | undefined, fallback: string, sites?: string[]) {
    const candidates = Object.entries(weights ?? {}).filter(([id, weight]) => weight > 0 && (!sites || sites.includes(id)))
      .sort(([a], [b]) => a < b ? -1 : 1);
    let draw = random() * candidates.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [id, weight] of candidates) {
      draw -= weight;
      if (draw < 0) return id;
    }
    return fallback;
  }
  const actors = Array.from({ length: ownerCount }, (_, index) => campaignIdentifier('U', index));
  const boats: CampaignBoat[] = Array.from({ length: boatCount }, (_, index) => {
    const startSite = port(variation?.boardingWeights, startSites[index % startSites.length]!, startSites);
    const returnSite = port(variation?.landingWeights, template.returnSite || startSite);
    const speedKmh = template.speedKmh + random() * ((variation?.maximumSpeedKmh ?? template.speedKmh) - template.speedKmh);
    const offset = random() * (variation?.departureSpreadHours ?? 0);
    const equipment = Array.from({ length: equipmentCount }, (_, gear) => ({
      id: campaignIdentifier('F', index * equipmentCount + gear), lengthKm: template.lengthKm,
      ...(template.meshMm !== undefined ? { meshMm: template.meshMm } : {}),
    }));
    const cycles: CampaignCycle[] = Array.from({ length: keepInactiveCycles || index < activeCount ? count * cyclesPerSession : 0 }, (_, cycle) => {
      const session = Math.floor(cycle / cyclesPerSession);
      return {
      id: campaignIdentifier('C', cycle), equipmentId: equipment[cycle % equipment.length]!.id,
      ...((recurring || template.cyclesPerSession !== undefined) && { sessionId: campaignIdentifier('S', session) }),
      departure: cycle % cyclesPerSession ? { restHours: 0 } : (frequency === 'rest' || frequency === 'fixed') && session > 0
        ? { restHours: frequency === 'rest' ? template.restHours : 0 } : {
        startHour: (frequency === 'calendar' ? calendar[session]! : template.firstHour + session * template.intervalHours) + offset,
      }, immersionHours: template.immersionHours + random() * ((variation?.maximumImmersionHours ?? template.immersionHours) - template.immersionHours),
      haulHours: [...template.haulHours], stayAtSite: template.stayAtSite,
      ...(template.geometryId !== undefined ? { geometryId: template.geometryId } : {}),
      };
    });
    const owner = template.ownerAllocation === 'grouped' ? Math.floor(index * ownerCount / boatCount) : index % ownerCount;
    return { id: campaignIdentifier('P', index), ownerId: actors[owner]!, speedKmh,
      startSite, returnSite, equipment, cycles,
      ...(recurrence && cycles.length > 0 && { recurrence }),
      ...(keepInactiveCycles ? { active: index < activeCount } : {}) };
  });
  return { actors, boats };
}

export function canonicalCampaignJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalCampaignJson).join(',') + ']';
  if (value && typeof value === 'object') {
    const fields = Object.entries(value).filter(([, item]) => item !== undefined);
    return '{' + fields.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, item]) => JSON.stringify(key) + ':' + canonicalCampaignJson(item)).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function campaignQuotas(strategy: CampaignStrategy, total: number): Record<string, number> | undefined {
  const weights = strategy.mode === 'balanced'
    ? Object.fromEntries(strategy.candidates.map(id => [id, 1])) : strategy.mode === 'weighted' ? strategy.weights : undefined;
  if (!weights) return undefined;
  const entries = Object.entries(weights).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const weight = entries.reduce((sum, [, value]) => sum + value, 0);
  if (strategy.mode === 'weighted' && strategy.unit === 'count') {
    if (weight !== total) throw new Error(`La somme des effectifs doit être égale aux ${total} affectations automatiques.`);
    return Object.fromEntries(entries);
  }
  if (strategy.mode === 'weighted' && Math.abs(weight - 100) > 1e-9)
    throw new Error('La somme des pourcentages doit être égale à 100.');
  const shares = entries.map(([id, value]) => ({ id, exact: total * value / weight, count: Math.floor(total * value / weight) }));
  let remaining = total - shares.reduce((sum, row) => sum + row.count, 0);
  shares.sort((a, b) => (b.exact - b.count) - (a.exact - a.count) || (a.id < b.id ? -1 : 1));
  for (const row of shares) {
    if (!remaining) break;
    row.count++;
    remaining--;
  }
  return Object.fromEntries(shares.map(({ id, count }) => [id, count]));
}
