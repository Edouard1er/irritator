import { createHash, randomUUID } from 'node:crypto';
import {
  adaptiveCampaignAlgorithm, campaignIdentifier, campaignQuotas, campaignRandom, campaignRandomAlgorithm, canonicalCampaignJson, spatialCampaignAlgorithm,
  parseCampaignPortAssignments, parseCampaignZoneAssignment, validateCampaignPortChoices,
  applyCampaignSuggestion, campaignDepartureHours, campaignHaulError, validWeeklyHours,
  type CampaignAssignment, type CampaignBoat, type CampaignConfiguration, type CampaignCycle, type CampaignDocument,
  type CampaignConflict, type CampaignSuggestion, type CampaignValidation, type CampaignRecurrence, type CampaignResolution, type CampaignAdaptation,
  type CampaignPortAssignments, type CampaignPreview, type CampaignStrategy, type CampaignTarget, type CampaignZone, type CampaignZoneAssignment,
} from '../../../../packages/contracts/guiers-campaign.js';
import { inCampaignZone } from '../../../../packages/contracts/guiers-campaign-placements.js';
import { mbaneSpatial } from '../../../../packages/contracts/guiers-mbane-spatial.js';
import { guiersPortOption, portLimits, validateGuiersPort } from '../../../../packages/contracts/guiers-ports.js';
import { validateAtlasGeometry } from '../../../../packages/contracts/geo-atlas.js';
import pure from '../../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import { fishingLimits, type FishingBoat, type FishingNet, type FishingTrip } from '../../../../packages/contracts/guiers-fishing.js';
import { ApiError } from '../../../../packages/contracts/index.js';
import { parseCoupledRequest, planCoupled } from './guiers-coupled.js';
import { parseEcologyRequest, planEcology } from './guiers-ecology.js';
import { campaignFishingCatalog, campaignNavigationGraph, FishingPlanConflict, fishingCatalog, parseFishingRequest, planFishing } from './guiers-fishing.js';
import { mobilityRouter } from './guiers-mobility.js';
import { parseReserves, ReserveManager, ReservePlanError, ReserveRouteSearchError } from './guiers-reserves.js';
import { campaignSearchBudget, campaignSearchConflict, checkGuiersBudget, guiersBudget } from './guiers-budget.js';
import { isExperimentalReserve } from '../../../../packages/contracts/guiers-reserves.js';
import { adaptFleet, type PlacementShare } from './guiers-adaptive-fleet.js';

const geometries = new Map(campaignFishingCatalog.geometries.map(geometry => [geometry.id, geometry]));
const sites = new Set(campaignFishingCatalog.sites.map(site => site.id));
const catalogPorts = new Map(mbaneSpatial.ports.map(site => [site.id, site]));
const cells = new Set(pure.populations.map(cell => cell.id));
const edges = new Set(campaignNavigationGraph.edges.map(edge => edge.id));
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const invalid = (message: string): never => { throw new ApiError('INVALID_MODEL', message, 400); };
const recurringSession = (cycles: CampaignCycle[]) => {
  const last = cycles.at(-1)!;
  return last.sessionId ? cycles.findIndex(cycle => cycle.sessionId === last.sessionId) : cycles.length - 1;
};
export class CampaignPlanError extends ApiError {
  constructor(code: string, message: string, readonly validation: CampaignValidation, status = 422,
    readonly restriction?: ReservePlanError['restriction']) { super(code, message, status); }
}

function quotaConflict(message: string, unit: NonNullable<CampaignConflict['unit']>, requested: number, required: number,
  context?: Pick<CampaignConflict, 'boatId' | 'zoneId'>): never {
  throw new CampaignPlanError('INVALID_FISHING_PLAN', message, { assignments: [], suggestions: [],
    conflicts: [{ ...context, code: 'SPATIAL_QUOTA', category: 'rule', message, unit, requested, required,
      difference: Math.abs(required - requested) }] });
}

function quotasFor(strategy: CampaignStrategy, total: number, unit: 'boat' | 'cycle') {
  try { return campaignQuotas(strategy, total); }
  catch (error) {
    if (strategy.mode !== 'weighted') throw error;
    const requested = Object.values(strategy.weights).reduce((sum, value) => sum + value, 0);
    return quotaConflict((error as Error).message, strategy.unit === 'count' ? unit : 'percent',
      requested, strategy.unit === 'count' ? total : 100);
  }
}

function object(value: unknown, fields?: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (fields && Object.keys(value).some(key => !fields.includes(key)))) return invalid('Objet ou champ de campagne invalide.');
  return value as Record<string, unknown>;
}

function array(value: unknown, max: number, label: string) {
  if (!Array.isArray(value) || value.length > max) return invalid(`${label} · maximum ${max}.`);
  return value as unknown[];
}

function identifier(value: unknown, label: string) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(value)) return invalid(`${label} · identifiant invalide.`);
  return value;
}

function unique(ids: string[], label: string) {
  if (new Set(ids).size !== ids.length) invalid(`${label} · identifiants répétés.`);
  return ids;
}

function known(value: unknown, values: { has(id: string): boolean }, label: string) {
  const id = identifier(value, label);
  if (!values.has(id)) invalid(`${label} · ${id} est inconnu.`);
  return id;
}

function number(value: unknown, min: number, max: number, label: string, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max ||
      (integer && !Number.isInteger(value))) return invalid(`${label} · valeur hors limites [${min}, ${max}].`);
  return value;
}

function label(value: unknown, name: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) return invalid(`${name} · 1 à 200 caractères attendus.`);
  return value.trim();
}

function strategyFrom(value: unknown, zones: ReadonlySet<string>): CampaignStrategy {
  const { mode } = object(value);
  if (mode === 'spatial') {
    const { seed, distribution, unit, weights } = object(value, ['mode', 'seed', 'distribution', 'unit', 'weights']);
    if ((distribution !== 'weighted' && distribution !== 'random' && distribution !== 'balanced') ||
        (unit !== 'percent' && unit !== 'count') || !zones.size)
      return invalid('Choisissez les zones et le mode de distribution spatiale.');
    const entries = Object.entries(object(weights));
    if (entries.length > zones.size || (distribution !== 'weighted' && entries.length))
      return invalid('Poids incompatibles avec les zones ou le mode de distribution.');
    return { mode, seed: number(seed, 0, 0xffffffff, 'Graine', true), distribution, unit,
      weights: Object.fromEntries(entries.map(([id, weight]) => [known(id, zones, 'Zone'),
        number(weight, 0, unit === 'percent' ? 100 : guiersBudget.campaignBoats, 'Quota des pirogues', unit === 'count')])) };
  }
  if (mode === 'manual') { object(value, ['mode']); return { mode }; }
  if (mode === 'fixed') return { mode, geometryId: known(object(value, ['mode', 'geometryId']).geometryId, geometries, 'Géométrie') };
  if (mode === 'random' || mode === 'balanced') {
    const row = object(value, mode === 'random' ? ['mode', 'candidates', 'seed'] : ['mode', 'candidates']);
    const candidates = unique(array(row.candidates, geometries.size, 'Candidats')
      .map(id => known(id, geometries, 'Géométrie')), 'Géométries').sort(compare);
    if (!candidates.length) invalid('Choisissez au moins une géométrie candidate.');
    return mode === 'random' ? { mode, candidates, seed: number(row.seed, 0, 0xffffffff, 'Graine', true) } : { mode, candidates };
  }
  if (mode === 'weighted') {
    const { unit, weights } = object(value, ['mode', 'unit', 'weights']);
    if (unit !== 'percent' && unit !== 'count') return invalid('Choisissez des pourcentages ou des effectifs.');
    const entries = Object.entries(object(weights));
    if (!entries.length || entries.length > geometries.size) return invalid('Répartition spatiale vide ou hors limites.');
    return { mode, unit, weights: Object.fromEntries(entries.map(([id, weight]) => [known(id, geometries, 'Géométrie'),
      number(weight, 0, unit === 'percent' ? 100 : guiersBudget.campaignCycles, 'Quota', unit === 'count')])) };
  }
  return invalid('Stratégie spatiale inconnue.');
}

export function parseCampaignConfiguration(value: unknown, allowEmptyFleet = false): CampaignConfiguration {
  const row = object(value, ['schemaVersion', 'id', 'name', 'provenance', 'epoch', 'endDay', 'graphId',
    'ecologicalGeometrySha256', 'domainSha256', 'blockedEdges', 'reserves', 'actors', 'boats', 'strategy', 'zones', 'ports',
    'portAssignments', 'zoneAssignment', 'adaptive']);
  const { graphId, ecologicalGeometrySha256, domainSha256, epoch } = row;
  if (row.schemaVersion !== 1 || graphId !== fishingCatalog.graphId ||
      ecologicalGeometrySha256 !== fishingCatalog.ecologicalGeometrySha256 || domainSha256 !== fishingCatalog.domainSha256)
    return invalid('Version ou référentiels de campagne incompatibles.');
  if (typeof epoch !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(epoch) || !Number.isFinite(Date.parse(epoch)) ||
      new Date(epoch).toISOString().slice(0, 10) !== epoch) return invalid('Date de référence invalide.');
  const endDay = number(row.endDay, 1e-6, guiersBudget.endDay, 'Horizon (j)');
  const zones = row.zones === undefined ? undefined : array(row.zones, 64, 'Zones').map((value): CampaignZone => {
    const zone = object(value, ['id', 'name', 'cellIds', 'placementIds', 'polygon']);
    const id = identifier(zone.id, 'Zone');
    if ([zone.cellIds, zone.placementIds, zone.polygon].filter(item => item !== undefined).length !== 1)
      return invalid(`${id} · choisissez des mailles, un polygone ou des placements qualifiés.`);
    if (zone.polygon !== undefined) {
      const polygon = { type: 'Polygon', coordinates: [array(zone.polygon, 129, 'Sommets du secteur')] };
      try { validateAtlasGeometry(polygon); }
      catch (error) { return invalid(`${id} · ${(error as Error).message}`); }
      if (polygon.type === 'Polygon') return { id, name: label(zone.name, 'Zone'), polygon: polygon.coordinates[0]! };
    }
    const source = zone.cellIds === undefined ? geometries : cells;
    const ids = unique(array(zone.cellIds ?? zone.placementIds, source.size, 'Membres de zone')
      .map(item => known(item, source, id)), id).sort(compare);
    if (!ids.length) return invalid(`${id} · zone vide.`);
    return { id, name: label(zone.name, 'Zone'), ...(zone.cellIds === undefined ? { placementIds: ids } : { cellIds: ids }) };
  }).sort((a, b) => compare(a.id, b.id));
  const zoneIds = new Set(unique(zones?.map(zone => zone.id) ?? [], 'Zones'));
  const ports = row.ports === undefined ? undefined : array(row.ports, portLimits.count, 'Ports atelier').map(value => {
    try { return validateGuiersPort(value); }
    catch (error) { return invalid((error as Error).message); }
  }).sort((a, b) => compare(a.id, b.id));
  const portsById = new Map(ports?.map(port => [port.id, port]));
  unique(ports?.map(port => port.id) ?? [], 'Ports atelier');
  function port(value: unknown, usage: 'boarding' | 'landing' | 'both', context: string) {
    if (typeof value === 'string' && sites.has(value)) {
      const entry = catalogPorts.get(value);
      if (entry && (usage === 'both' ? entry.functions.length !== 2 : !entry.functions.includes(usage)))
        return invalid(`${context} · ${entry.name} · usage du port incompatible.`);
      return value;
    }
    const entry = typeof value === 'string' ? portsById.get(value) : undefined;
    if (!entry) return invalid(`${context} · port ${typeof value === 'string' ? value : ''} supprimé ou absent du catalogue de campagne.`);
    const option = guiersPortOption(entry, usage, campaignNavigationGraph, campaignFishingCatalog.sites);
    if (option.reason) return invalid(`${context} · ${entry.name} · ${option.reason}.`);
    return entry.id;
  }
  let portAssignments: CampaignPortAssignments | undefined;
  let zoneAssignment: CampaignZoneAssignment | undefined;
  if (row.zoneAssignment !== undefined) {
    try {
      zoneAssignment = parseCampaignZoneAssignment(row.zoneAssignment);
      const candidates = zoneAssignment.mode === 'common' ? [zoneAssignment.zoneId] :
        zoneAssignment.mode === 'random' ? zoneAssignment.candidates : [];
      for (const zoneId of candidates) known(zoneId, zoneIds, 'Zone candidate');
    } catch (error) { return invalid((error as Error).message); }
  }
  if (row.portAssignments !== undefined) {
    try {
      portAssignments = parseCampaignPortAssignments(row.portAssignments);
      validateCampaignPortChoices(portAssignments, port);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      return invalid((error as Error).message);
    }
  }
  const actors = unique(array(row.actors, guiersBudget.campaignBoats, 'Pêcheurs').map(id => identifier(id, 'Pêcheur')), 'Pêcheurs').sort(compare);
  const owners = new Set(actors);
  let cycleCount = 0;
  let equipmentCount = 0;
  const equipmentIds: string[] = [];
  const boats = array(row.boats, guiersBudget.campaignBoats, 'Pirogues').map((value): CampaignBoat => {
    const row = object(value, ['id', 'ownerId', 'startSite', 'returnSite', 'speedKmh', 'equipment', 'cycles',
      'name', 'locked', 'active', 'zoneId', 'generation', 'recurrence']);
    const id = identifier(row.id, 'Pirogue');
    if ((row.active !== undefined && typeof row.active !== 'boolean') ||
        (row.locked !== undefined && typeof row.locked !== 'boolean')) return invalid(`${id} · état de pirogue invalide.`);
    const equipment = array(row.equipment, guiersBudget.campaignEquipment - equipmentCount, 'Équipements').map(value => {
      const item = object(value, ['id', 'lengthKm', 'meshMm']);
      const equipmentId = identifier(item.id, 'Filet physique');
      equipmentIds.push(equipmentId);
      return { id: equipmentId, lengthKm: number(item.lengthKm, 1e-9, 100, 'Longueur (km)'),
        ...(item.meshMm !== undefined ? { meshMm: number(item.meshMm, 1e-6, 10000, 'Maille (mm)') } : {}) };
    }).sort((a, b) => compare(a.id, b.id));
    equipmentCount += equipment.length;
    const gears = new Set(equipment.map(item => item.id));
    const cycles = array(row.cycles, guiersBudget.campaignCycles - cycleCount, 'Cycles').map((value, index): CampaignCycle => {
      const item = object(value, ['id', 'equipmentId', 'departure', 'immersionHours', 'haulHours', 'stayAtSite', 'geometryId',
        'zoneId', 'boardingSite', 'waitingSite', 'landingSite', 'sessionId', 'speedKmh']);
      const cycleId = identifier(item.id, 'Cycle');
      const timing = object(item.departure, ['startHour', 'restHours']);
      if (Object.keys(timing).length !== 1 || typeof item.stayAtSite !== 'boolean')
        return invalid(`${id} · ${cycleId} · horaire ou type de retour invalide.`);
      if (index === 0 && timing.restHours !== undefined) invalid(`${id} · le premier cycle doit avoir une date de départ.`);
      if (Object.hasOwn(timing, 'startHour') && (typeof timing.startHour !== 'number' ||
          !Number.isFinite(timing.startHour) || timing.startHour < 0 || timing.startHour > guiersBudget.endDay * 24)) {
        const message = `${id} · ${cycleId} · Heure de départ invalide.`;
        const requested = timing.startHour;
        const limit = typeof requested === 'number' && requested > 0 ? guiersBudget.endDay * 24 : 0;
        throw new CampaignPlanError('INVALID_MODEL', message, { assignments: [], suggestions: [], conflicts: [{
          code: 'INVALID_DEPARTURE', category: 'rule', message, boatId: id, cycleId, operation: 'deploy',
          ...(typeof item.equipmentId === 'string' && { equipmentId: item.equipmentId }),
          ...(typeof item.geometryId === 'string' && { geometryId: item.geometryId }),
          unit: 'hour', required: limit, ...(typeof requested === 'number' && Number.isFinite(requested) &&
            { requested, difference: Math.abs(requested - limit) }),
        }] }, 400);
      }
      const immersionHours = number(item.immersionHours, 1e-8, guiersBudget.endDay * 24, 'Immersion (h)');
      const haulHours = array(item.haulHours, guiersBudget.operations - 2, 'Relèves') as number[];
      const haulError = campaignHaulError(haulHours, immersionHours);
      if (haulError) {
        const operationIndex = haulHours.findIndex((hour, i) => !Number.isFinite(hour) || hour <= 0 || hour >= immersionHours ||
          (i > 0 && hour <= haulHours[i - 1]!));
        const hour = haulHours[operationIndex]!;
        const limit = hour >= immersionHours ? immersionHours : operationIndex > 0 && hour > 0 ? haulHours[operationIndex - 1]! : 0;
        const message = `${id} · ${cycleId} · ${haulError}`;
        throw new CampaignPlanError('INVALID_MODEL', message, { assignments: [], suggestions: [], conflicts: [{
          code: 'INVALID_CYCLE', category: 'rule', message, boatId: id, cycleId,
          ...(typeof item.equipmentId === 'string' && { equipmentId: item.equipmentId }),
          ...(typeof item.geometryId === 'string' && { geometryId: item.geometryId }),
          operation: 'haul', operationIndex: operationIndex + 1, unit: 'hour', required: limit,
          ...(Number.isFinite(hour) && { requested: hour, difference: Math.abs(hour - limit) }),
        }] }, 400);
      }
      haulHours.forEach(value => number(value, 1e-8, immersionHours, 'Relève (h)'));
      return { id: cycleId, equipmentId: known(item.equipmentId, gears, 'Filet disponible'), immersionHours, haulHours,
        stayAtSite: item.stayAtSite, departure: Object.hasOwn(timing, 'startHour')
          ? { startHour: number(timing.startHour, 0, guiersBudget.endDay * 24, 'Heure de départ') }
          : { restHours: number(timing.restHours, 0, guiersBudget.endDay * 24, 'Repos (h)') },
        ...(item.geometryId !== undefined ? { geometryId: known(item.geometryId, geometries, 'Géométrie') } : {}),
        ...(item.sessionId !== undefined ? { sessionId: identifier(item.sessionId, 'Séance') } : {}),
        ...(item.speedKmh !== undefined ? { speedKmh: number(item.speedKmh, .01, 100, 'Vitesse du cycle (km/h)') } : {}),
        ...(item.zoneId !== undefined ? { zoneId: known(item.zoneId, zoneIds, 'Zone du cycle') } : {}),
        ...(item.boardingSite !== undefined ? { boardingSite: port(item.boardingSite, 'boarding', `${id} · ${cycleId}`) } : {}),
        ...(item.waitingSite !== undefined ? { waitingSite: port(item.waitingSite, 'both', `${id} · ${cycleId}`) } : {}),
        ...(item.landingSite !== undefined ? { landingSite: port(item.landingSite, 'landing', `${id} · ${cycleId}`) } : {}) };
    });
    cycleCount += cycles.length;
    unique(cycles.map(cycle => cycle.id), `Cycles de ${id}`);
    const sessionIds = new Set<string>();
    for (const [index, cycle] of cycles.entries()) {
      if (!cycle.sessionId) continue;
      if (cycles[index - 1]?.sessionId !== cycle.sessionId) {
        if (sessionIds.has(cycle.sessionId)) invalid(`${id} · les cycles de la séance ${cycle.sessionId} doivent se suivre.`);
        sessionIds.add(cycle.sessionId);
      } else if (cycle.boardingSite) invalid(`${id} · le port d’embarquement se règle au premier cycle de la séance.`);
      if (cycles[index + 1]?.sessionId === cycle.sessionId && cycle.landingSite)
        invalid(`${id} · le port de débarquement se règle au dernier cycle de la séance.`);
    }
    let recurrence: CampaignRecurrence | undefined;
    if (row.recurrence !== undefined) {
      const rule = object(row.recurrence, ['frequency', 'intervalHours', 'weeklyHours', 'restHours', 'missed', 'destinations']);
      const { frequency, missed, destinations } = rule;
      if (!row.recurrence || !cycles.length || !('startHour' in cycles[recurringSession(cycles)]!.departure) ||
          (missed !== 'cancel' && missed !== 'postpone') || (destinations !== 'stable' && destinations !== 'vary') ||
          Object.keys(rule).length !== 4) invalid(`${id} · calendrier récurrent invalide ou sans séance datée à répéter.`);
      const options = { missed, destinations } as Pick<CampaignRecurrence, 'missed' | 'destinations'>;
      if (frequency === 'regular') recurrence = { frequency, ...options,
        intervalHours: number(rule.intervalHours, 1e-8, guiersBudget.endDay * 24, 'Intervalle (h)') };
      else if (frequency === 'rest') recurrence = { frequency, ...options,
        restHours: number(rule.restHours, 0, guiersBudget.endDay * 24, 'Repos (h)') };
      else if (frequency === 'weekly') {
        const weeklyHours = array(rule.weeklyHours, guiersBudget.campaignCycles, 'Créneaux hebdomadaires') as number[];
        if (!validWeeklyHours(weeklyHours)) invalid(`${id} · créneaux hebdomadaires invalides.`);
        recurrence = { frequency, ...options, weeklyHours };
      } else invalid(`${id} · fréquence récurrente invalide.`);
      const first = recurringSession(cycles);
      if (cycles.slice(first + 1).some(cycle => 'startHour' in cycle.departure))
        invalid(`${id} · les cycles suivant le départ récurrent doivent être exprimés en temps de repos.`);
    }
    return { id, ownerId: known(row.ownerId, owners, 'Pêcheur propriétaire'), equipment, cycles,
      ...(recurrence && { recurrence }),
      startSite: port(row.startSite, 'boarding', id), returnSite: port(row.returnSite, 'landing', id),
      ...(row.name !== undefined ? { name: label(row.name, 'Nom de pirogue') } : {}),
      ...(row.active !== undefined ? { active: row.active } : {}),
      ...(row.locked !== undefined ? { locked: row.locked } : {}),
      ...(row.zoneId !== undefined ? { zoneId: known(row.zoneId, zoneIds, 'Zone de la pirogue') } : {}),
      ...(row.generation !== undefined ? { generation: number(row.generation, 0, 0xffffffff, 'Révision individuelle', true) } : {}),
      speedKmh: number(row.speedKmh, 0.01, 100, 'Vitesse (km/h)') };
  }).sort((a, b) => compare(a.id, b.id));
  unique(equipmentIds, 'Filets physiques');
  unique(boats.map(boat => boat.id), 'Pirogues');
  if (!boats.length && !allowEmptyFleet) invalid('Au moins une pirogue est attendue.');
  let adaptive: CampaignAdaptation | undefined;
  if (row.adaptive !== undefined) {
    const { mode, maximumKm, allowIncomplete, acceptQuotaShortfall, fixedBoatIds } = object(row.adaptive,
      ['mode', 'maximumKm', 'allowIncomplete', 'acceptQuotaShortfall', 'fixedBoatIds']);
    if ((mode !== 'proximity' && mode !== 'random' && mode !== 'distance') ||
        (mode === 'distance') !== (maximumKm !== undefined) ||
        (allowIncomplete !== undefined && allowIncomplete !== true) ||
        (acceptQuotaShortfall !== undefined && (typeof acceptQuotaShortfall !== 'string' ||
          !/^[0-9a-f]{64}$/.test(acceptQuotaShortfall))))
      return invalid('Options de génération adaptative invalides.');
    adaptive = { mode, ...(maximumKm !== undefined && { maximumKm: number(maximumKm, .01, 10000, 'Distance nautique maximale (km)') }),
      ...(allowIncomplete && { allowIncomplete }), ...(typeof acceptQuotaShortfall === 'string' && { acceptQuotaShortfall }),
      ...(fixedBoatIds !== undefined && { fixedBoatIds: unique(array(fixedBoatIds, boats.length, 'Programmes personnalisés')
        .map(id => known(id, new Set(boats.map(boat => boat.id)), 'Pirogue personnalisée')), 'Pirogues personnalisées').sort(compare) }) };
  }
  const reserves = parseReserves(row.reserves);
  if (!adaptive && boats.some(boat => boat.recurrence)) invalid('Le calendrier récurrent requiert la génération adaptative.');
  return { schemaVersion: 1, id: identifier(row.id, 'Campagne'), name: label(row.name, 'Nom'),
    provenance: label(row.provenance, 'Provenance'), epoch, endDay, graphId, ecologicalGeometrySha256, domainSha256,
    blockedEdges: unique(array(row.blockedEdges, edges.size, 'Passages bloqués')
      .map(edge => known(edge, edges, 'Passage bloqué')), 'Passages bloqués').sort(compare),
    ...(reserves ? { reserves: { ...reserves, reserves: [...reserves.reserves].sort((a, b) => compare(a.id, b.id)) } } : {}),
    ...(zones ? { zones } : {}), ...(ports ? { ports } : {}),
    actors, boats, strategy: strategyFrom(row.strategy, zoneIds), ...(portAssignments && { portAssignments }),
    ...(zoneAssignment && { zoneAssignment }), ...(adaptive && { adaptive }) };
}

function documentFor(configuration: CampaignConfiguration): CampaignDocument {
  return { format: 'guiers-campaign', schemaVersion: 1, configuration, sha256: hash(canonicalCampaignJson(configuration)) };
}

export function exportCampaign(value: unknown) {
  return documentFor(parseCampaignConfiguration(value));
}

export function importCampaign(value: unknown) {
  const row = object(value, ['format', 'schemaVersion', 'sha256', 'configuration', 'resolution']);
  if (row.format !== 'guiers-campaign' || row.schemaVersion !== 1) return invalid('Format ou version de campagne incompatible.');
  const document = documentFor(parseCampaignConfiguration(row.configuration));
  if (document.sha256 !== row.sha256) return invalid('Empreinte de campagne incohérente.');
  if (row.resolution === undefined) return document;
  const { sha256, plan } = object(row.resolution, ['sha256', 'plan']);
  const archived = object(plan);
  if (!document.configuration.adaptive || archived.algorithm !== adaptiveCampaignAlgorithm ||
      !Array.isArray(archived.boats) || !Array.isArray(archived.assignments) ||
      sha256 !== hash(canonicalCampaignJson([document.sha256, plan])))
    return invalid('Empreinte de résolution de la campagne incohérente.');
  return { ...document, resolution: { sha256: sha256 as string, plan: plan as CampaignResolution } };
}

function spatialAllocation(configuration: CampaignConfiguration, boats: CampaignBoat[]) {
  const { strategy, zones = [] } = configuration;
  if (strategy.mode !== 'spatial') return undefined;
  const ids = zones.map(zone => zone.id);
  const active = boats.filter(boat => boat.cycles.length);
  const distribution = strategy.distribution === 'random' ? undefined :
    strategy.distribution === 'balanced' ? { mode: 'balanced' as const, candidates: ids } :
      { mode: 'weighted' as const, unit: strategy.unit, weights: strategy.weights };
  const quotas = distribution && quotasFor(distribution, active.length, 'boat');
  const remaining = quotas && { ...quotas };
  const byBoat = new Map<string, string>();
  const random = campaignRandom(strategy.seed);
  for (const boat of active) {
    if (!boat.zoneId) continue;
    byBoat.set(boat.id, boat.zoneId);
    if (remaining && (remaining[boat.zoneId] ?? 0) <= 0)
      quotaConflict(`${boat.id} · le quota de la zone ${boat.zoneId} est épuisé.`, 'boat',
        (quotas?.[boat.zoneId] ?? 0) + 1, quotas?.[boat.zoneId] ?? 0, { boatId: boat.id, zoneId: boat.zoneId });
    if (remaining) remaining[boat.zoneId]!--;
  }
  for (const boat of active) {
    if (byBoat.has(boat.id)) continue;
    const zone = remaining ? ids.find(id => (remaining[id] ?? 0) > 0)! : ids[Math.floor(random() * ids.length)]!;
    byBoat.set(boat.id, zone);
    if (remaining) remaining[zone]!--;
  }
  return { byBoat, quotas };
}

function buildProgram(configuration: CampaignConfiguration, complete = false, inspect = false, previous?: CampaignResolution) {
  const { endDay, graphId, blockedEdges, strategy, reserves, adaptive } = configuration;
  const boats = configuration.boats.map(boat => boat.active === false ? { ...boat, cycles: [] } : boat);
  const cycles = boats.flatMap(boat => boat.cycles);
  const departures = new Map(boats.map(boat => {
    const rule = boat.recurrence;
    if (!rule || !boat.cycles.length || rule.frequency === 'rest') return [boat.id, undefined] as const;
    const departure = boat.cycles[recurringSession(boat.cycles)]!.departure as { startHour: number };
    return [boat.id, campaignDepartureHours(rule, departure.startHour, configuration.epoch, endDay * 24)] as const;
  }));
  const nominalCycles = (boat: CampaignBoat) => {
    const calendar = departures.get(boat.id);
    if (!calendar) return boat.cycles.length;
    const prefix = recurringSession(boat.cycles);
    return prefix + (boat.cycles.length - prefix) * calendar.count;
  };
  checkGuiersBudget('cycles du calendrier', boats.reduce((sum, boat) => sum + nominalCycles(boat), 0),
    guiersBudget.campaignCycles, 'GUIERS_PREPARED_CYCLES');
  const tripsCount = cycles.reduce((sum, cycle) => sum + 2 + cycle.haulHours.length, 0);
  checkGuiersBudget('pirogues', boats.length, guiersBudget.boats, 'GUIERS_BOATS');
  if (!adaptive) {
    checkGuiersBudget('instances natives de filet', cycles.length, guiersBudget.nets, 'GUIERS_NETS');
    checkGuiersBudget('trajets', tripsCount, guiersBudget.operations, 'GUIERS_OPERATIONS');
    checkGuiersBudget('départs et instances de filet', tripsCount + cycles.length, guiersBudget.navigationModels, 'GUIERS_NAVIGATION_MODELS');
  }
  const base = { schemaVersion: 1 as const, graphId, endDay, blockedEdges, ...(reserves ? { reserves } : {}),
    ...(adaptive || cycles.some(cycle => cycle.sessionId !== undefined) ? { allowIncomplete: true as const } : {}) };
  const router = mobilityRouter(campaignNavigationGraph, blockedEdges);
  const restrictions = reserves && new ReserveManager(reserves, campaignNavigationGraph, endDay);
  const options = strategy.mode === 'fixed' ? [strategy.geometryId] : strategy.mode === 'manual' || strategy.mode === 'spatial' ? [] :
    strategy.mode === 'weighted' ? Object.keys(strategy.weights).filter(id => strategy.weights[id]! > 0).sort(compare) : strategy.candidates;
  const address = new Map(configuration.ports?.map(port => [port.id, port.accessSiteId!]));
  const resolve = (id: string) => address.get(id) ?? id;
  const zones = new Map(configuration.zones?.map(zone => [zone.id, zone]));
  const zonePlacements = new Map([...zones].map(([id, zone]) => [id,
    [...geometries.values()].filter(geometry => inCampaignZone(zone, geometry)).map(geometry => geometry.id)]));
  let allocation: ReturnType<typeof spatialAllocation>;
  let quotas: Record<string, number> | undefined;
  let zoneQuotas: Record<string, number> | undefined;
  try {
    allocation = adaptive ? undefined : spatialAllocation(configuration, boats);
    if (adaptive && strategy.mode === 'spatial' && strategy.distribution !== 'random') {
      const distribution = strategy.distribution === 'balanced' ?
        { mode: 'balanced' as const, candidates: [...zones.keys()] } :
        { mode: 'weighted' as const, unit: strategy.unit, weights: strategy.weights };
      zoneQuotas = quotasFor(distribution, boats.filter(boat => boat.cycles.length).length, 'boat');
    }
    quotas = quotasFor(strategy, boats.reduce((total, boat) => {
      if (boat.zoneId) return total;
      const automatic = (cycle: CampaignCycle) => !cycle.geometryId && !cycle.zoneId;
      const calendar = departures.get(boat.id);
      if (!calendar) return total + boat.cycles.filter(automatic).length;
      const prefix = recurringSession(boat.cycles);
      return total + boat.cycles.slice(0, prefix).filter(automatic).length +
        calendar.count * boat.cycles.slice(prefix).filter(automatic).length;
    }, 0), 'cycle');
    if (quotas && boats.some(boat => boat.cycles.length && boat.recurrence?.frequency === 'rest' && !boat.zoneId &&
        boat.cycles.slice(recurringSession(boat.cycles)).some(cycle => !cycle.geometryId && !cycle.zoneId)))
      invalid('Après retour et repos, choisissez des quotas par zone ou une destination sans quota de cycles.');
  } catch (error) {
    if (error instanceof ApiError) throw error;
    return invalid((error as Error).message);
  }
  const remaining = quotas && { ...quotas };
  const random = campaignRandom(strategy.mode === 'random' ? strategy.seed : 0);
  let routingMs = 0;
  let legacyNetOffset = 0;
  const search = { combinations: 0, placements: 0, rejectedPlacements: 0, limited: false };
  const routeDistances = new WeakMap<NonNullable<ReturnType<typeof router.findRoute>>, number>();
  const distanceBetween = (from: string, to: string) => {
    const steps = router.findRoute(router.positions.get(from)!, router.positions.get(to)!);
    if (!steps) return Infinity;
    const cached = routeDistances.get(steps);
    if (cached !== undefined) return cached;
    const distance = steps.reduce((sum, step) => sum + step.edge.lengthM / 1000, 0);
    routeDistances.set(steps, distance);
    return distance;
  };
  type GeographicPlacement = { id: string; lowerKm: number; outboundKm: number; rejection?: 'water' | 'length' | 'access' | 'distance' };
  const geographicPlacements = new Map<string, ReadonlyMap<string, GeographicPlacement>>();
  let cachedPlacements = 0;
  // Distances on the open graph are lower bounds even when a dated reserve forces a detour.
  function geographicOptions(ids: string[], zoneId: string | undefined, required: string | undefined, lengthKm: number,
    origin: string, boarding: string, waiting: string, landing: string, stay: boolean, finalLanding: boolean, hauls: number) {
    const key = JSON.stringify([zoneId, required, lengthKm, origin, boarding, waiting, landing, stay, finalLanding, hauls]);
    const cached = geographicPlacements.get(key);
    if (cached) return cached;
    const maximum = adaptive!.maximumKm;
    const placements = ids.map((id): GeographicPlacement => {
      const geometry = geometries.get(id)!;
      const rejected = { id, lowerKm: Infinity, outboundKm: Infinity };
      if (!geometry.portions.some(portion => portion.cellId && portion.lengthKm > 0)) return { ...rejected, rejection: 'water' };
      if (Math.abs(geometry.lengthKm - lengthKm) * 1000 > fishingLimits.lengthToleranceM) return { ...rejected, rejection: 'length' };
      const destination = geometry.siteId;
      const out = distanceBetween(boarding, destination);
      const fromWaiting = stay ? 0 : distanceBetween(waiting, destination);
      const outboundKm = Math.max(out, fromWaiting);
      const lowerKm = distanceBetween(origin, boarding) + out + fromWaiting * (hauls + 1) +
        (stay ? 0 : (hauls + 1) * distanceBetween(destination, waiting)) +
        (finalLanding ? distanceBetween(destination, landing) : 0);
      if (!Number.isFinite(lowerKm)) return { ...rejected, rejection: 'access' };
      if (maximum !== undefined && outboundKm > maximum + 1e-9) return { id, lowerKm, outboundKm, rejection: 'distance' };
      return { id, lowerKm, outboundKm };
    });
    const byId = new Map(placements.map(row => [row.id, row]));
    if (cachedPlacements + placements.length <= guiersBudget.adaptivePlacements) {
      cachedPlacements += placements.length;
      geographicPlacements.set(key, byId);
    }
    return byId;
  }
  const netOffsets = new Map<string, number>();
  const boatIndices = new Map(boats.map((boat, index) => [boat.id, index + 1]));
  let nominalNetOffset = 0;
  for (const boat of boats) {
    netOffsets.set(boat.id, nominalNetOffset);
    nominalNetOffset += boat.cycles.length;
  }

  function planBoat(boat: CampaignBoat, share?: PlacementShare, forced?: ReadonlyMap<string, string>,
    prior?: readonly CampaignAssignment[]) {
    const trips: FishingTrip[] = [];
    const nets: FishingNet[] = [];
    const assignments: CampaignAssignment[] = [];
    const conflicts: CampaignConflict[] = [];
    const ongoing = new Set<string>();
    const unsearchedSessions = new Set<string>();
    const immersed = new Set<string>();
    const diagnostics = new Map<string, CampaignConflict>();
    const diagnosticsByCycle = new Map<string, CampaignConflict[]>();
    let regulatory = 0;
    const record = (failure: CampaignConflict) => {
      const key = JSON.stringify([failure.cycleId, failure.code, failure.restriction?.reason, failure.searchBudget?.resource]);
      if (diagnostics.has(key)) return;
      diagnostics.set(key, failure);
      if (failure.cycleId) {
        const list = diagnosticsByCycle.get(failure.cycleId) ?? [];
        list.push(failure);
        diagnosticsByCycle.set(failure.cycleId, list);
      }
    };
    const program = { id: boat.id, ownerId: boat.ownerId, initialSite: resolve(boat.startSite), trips };
    let site = program.initialSite;
    let lastPort = site;
    let availableDay = 0;
    const recurrence = boat.cycles.length ? boat.recurrence : undefined;
    const prefix = recurrence ? recurringSession(boat.cycles) : boat.cycles.length;
    const scheduled = boat.cycles.slice(0, prefix);
    const calendar = recurrence && departures.get(boat.id);
    const stable = new Map<number, string>();
    const preferred = new Map(prior?.map(row => [row.cycleId, row]));
    const placementExhausted = () => share !== undefined && search.placements - share.before >= share.available;
    const placementConflict = (cycle: CampaignCycle) => {
      search.limited = true;
      unsearchedSessions.add(cycle.sessionId ?? cycle.id);
      return campaignSearchConflict(share!.unavailable ?? campaignSearchBudget('GUIERS_ADAPTIVE_PLACEMENTS', search.placements - share!.before,
        share!.available, guiersBudget.adaptivePlacements),
      { boatId: boat.id, sessionId: cycle.sessionId ?? cycle.id, cycleId: cycle.id, equipmentId: cycle.equipmentId });
    };
    let sessionAlternative = false;
    let intrinsicHorizonCycles = 0;
    function planCycle(cycle: CampaignCycle, cycleIndex: number, cycleComplete: boolean, repeatIndex?: number) {
      const context = `${boat.id} · ${cycle.id}`;
      const finalLanding = !cycle.sessionId || scheduled[cycleIndex + 1]?.sessionId !== cycle.sessionId;
      const gear = boat.equipment.find(item => item.id === cycle.equipmentId)!;
      const { departure } = cycle;
      const requestedDay = 'startHour' in departure ? departure.startHour / 24 : availableDay + departure.restHours / 24;
      const startDay = recurrence && Math.abs(requestedDay - availableDay) < 1e-10 ? availableDay : requestedDay;
      const zoneId = cycle.zoneId ?? boat.zoneId ?? allocation?.byBoat.get(boat.id);
      const zone = zoneId && zones.get(zoneId);
      const fixedGeometry = cycle.geometryId ?? (strategy.mode === 'fixed' && !zone ? strategy.geometryId : undefined);
      const location = { boatId: boat.id, cycleId: cycle.id, ...(cycle.sessionId && { sessionId: cycle.sessionId }), equipmentId: gear.id,
        ...(zoneId && { zoneId }), ...(fixedGeometry && { geometryId: fixedGeometry }) };
      const fail = (message: string, failures: CampaignConflict[], restriction?: ReservePlanError) => {
        throw new CampaignPlanError(restriction?.code ?? 'INVALID_FISHING_PLAN', message,
          { assignments, conflicts: [...failures, ...conflicts], suggestions: [] }, 422, restriction?.restriction);
      };
      const reject = (code: CampaignConflict['code'], category: CampaignConflict['category'], message: string) =>
        fail(`${context} · ${message}`, [{ ...location, code, category, message }]);
      if (immersed.has(gear.id)) reject('BOAT_UNAVAILABLE', 'physical', 'Le filet reste immergé après une fermeture.');
      if (startDay < availableDay) {
        const message = 'Départ demandé avant la fin du cycle précédent (pirogue et filet indisponibles).';
        fail(`${context} · ${message}`, [{ ...location, code: 'CYCLE_OVERLAP', category: 'physical', message,
          requested: startDay, required: availableDay, difference: availableDay - startDay, unit: 'day', operation: 'deploy' }]);
      }
      if (startDay >= endDay && (adaptive || !complete)) {
        if (!adaptive && base.allowIncomplete) return false;
        fail(context + ' · Départ hors horizon.', [{ ...location, code: 'HORIZON_TOO_SHORT', category: 'physical',
          message: 'Départ hors horizon.', requested: endDay, required: startDay, unit: 'day' }]);
      }
      const zoneIds = zone ? zonePlacements.get(zone.id)! : undefined;
      if (cycle.geometryId && zoneIds && !zoneIds.includes(cycle.geometryId))
        reject('INVALID_CYCLE', 'rule', `Le filet ${cycle.geometryId} sort de la zone ${zone && zone.name}.`);
      const requiredGeometry = cycle.geometryId ?? forced?.get(cycle.id) ?? fixedGeometry;
      const ids = requiredGeometry ? [requiredGeometry] : zoneIds ?? options;
      if (!ids.length) {
        reject('DESTINATION_UNREACHABLE', 'rule', zone ? `La zone ${zone.name} ne contient aucun filet qualifié.` : 'Choisissez une destination manuelle.');
      }
      const boarding = cycle.boardingSite ? resolve(cycle.boardingSite) : site;
      const waiting = cycle.waitingSite ? resolve(cycle.waitingSite) : cycle.sessionId ? cycle.boardingSite ? boarding : lastPort : site;
      const landing = resolve(cycle.landingSite ?? boat.returnSite);
      const vary = repeatIndex !== undefined && recurrence?.destinations === 'vary' && !boat.locked &&
        !adaptive?.fixedBoatIds?.includes(boat.id);
      const placementOrder = zone || vary || adaptive && strategy.mode === 'random' ? (() => {
        const seed = strategy.mode === 'spatial' || strategy.mode === 'random' ? strategy.seed : 0;
        const rng = campaignRandom(parseInt(hash(JSON.stringify([seed, boat.id, boat.generation ?? 0, cycle.id])).slice(0, 8), 16));
        return ids.map(id => ({ id, order: rng() })).sort((a, b) => a.order - b.order).map(row => row.id);
      })() : [...ids];
      const preferredGeometry = preferred.get(cycle.id)?.geometryId ?? (repeatIndex !== undefined && recurrence?.destinations === 'stable'
        ? stable.get(repeatIndex) : undefined);
      if (preferredGeometry && placementOrder.includes(preferredGeometry))
        placementOrder.unshift(...placementOrder.splice(placementOrder.indexOf(preferredGeometry), 1));
      const failures: CampaignConflict[] = [];
      let singleRestriction: ReservePlanError | undefined;
      const candidates: { geometry: (typeof campaignFishingCatalog.geometries)[number]; net: FishingNet; operations: FishingTrip[];
        plan: ReturnType<typeof planFishing>; interrupted?: true }[] = [];
      const nearest = Boolean(recurrence && adaptive && adaptive.mode !== 'random' && !vary && !boat.locked && ids.length > 1);
      const geography = nearest && !placementExhausted() ? geographicOptions(ids, zoneId, requiredGeometry, gear.lengthKm,
        site, boarding, waiting, landing, cycle.stayAtSite, finalLanding, cycle.haulHours.length) : undefined;
      if (geography) placementOrder.sort((a, b) => Number(b === preferredGeometry) - Number(a === preferredGeometry) ||
        (geography.get(a)!.lowerKm - geography.get(b)!.lowerKm || 0));
      const compatibleLength = placementOrder.filter(id =>
        Math.abs(geometries.get(id)!.lengthKm - gear.lengthKm) * 1000 <= fishingLimits.lengthToleranceM);
      const candidatesToTry = adaptive && boat.locked && compatibleLength.length ? compatibleLength.slice(0, 1) : placementOrder;
      const distance = (entry: typeof candidates[number]) => entry.plan.schedule.reduce((sum, row) => sum + row.distanceKm, 0);
      let bestKm = Infinity;
      for (const geometryId of candidatesToTry) {
        const lower = geography?.get(geometryId);
        const geometry = geometries.get(geometryId)!;
        const destination = { ...location, geometryId };
        if (lower?.rejection === 'access') {
          failures.push({ ...destination, code: 'DESTINATION_UNREACHABLE', category: 'physical', message: 'Placement inaccessible depuis les sites de la séance.' });
          continue;
        }
        if (lower?.rejection === 'distance') {
          const maximum = adaptive!.maximumKm!;
          failures.push({ ...destination, code: 'MAX_DISTANCE', category: 'rule', unit: 'km',
            message: 'Distance nautique minimale supérieure à la limite imposée.', requested: maximum,
            required: lower.outboundKm, difference: lower.outboundKm - maximum });
          continue;
        }
        if (lower && !lower.rejection && lower.lowerKm > bestKm + 1e-9) break;
        if (!geometry.portions.some(portion => portion.cellId && portion.lengthKm > 0)) {
          failures.push({ ...destination, code: 'DESTINATION_UNREACHABLE', category: 'physical', message: 'Placement sans intersection aquatique qualifiée.' });
          continue;
        }
        const lengthDifference = Math.abs(geometry.lengthKm - gear.lengthKm);
        if (lengthDifference * 1000 > fishingLimits.lengthToleranceM) {
          failures.push({ ...destination, code: 'NET_LENGTH', category: 'rule', message: 'Longueur du filet incompatible avec ce placement.',
            requested: gear.lengthKm, required: geometry.lengthKm, difference: lengthDifference, unit: 'km' });
          continue;
        }
        if (placementExhausted()) {
          failures.push(placementConflict(cycle));
          break;
        }
        if (adaptive) search.placements++;
        const netId = recurrence ? `N${boatIndices.get(boat.id)}-C${cycleIndex + 1}` :
          campaignIdentifier('N', adaptive ? netOffsets.get(boat.id)! + cycleIndex : legacyNetOffset + nets.length);
        const net: FishingNet = { id: netId, boatId: boat.id, geometryId,
          declaredLengthKm: gear.lengthKm, desiredImmersionHours: cycle.immersionHours,
          ...(gear.meshMm !== undefined ? { meshMm: gear.meshMm } : {}) };
        const makeTrip = (operation: FishingTrip['operation'], timing: FishingTrip['timing'], index: number): FishingTrip => ({
          id: `${net.id}-O${index + 1}`, netId: net.id, operation, timing, speedKmh: cycle.speedKmh ?? boat.speedKmh,
          destination: geometry.siteId, origin: operation === 'deploy' ? site : cycle.stayAtSite ? geometry.siteId : waiting,
          roundTrip: operation === 'remove' ? finalLanding : !cycle.stayAtSite,
          ...(operation === 'remove' && finalLanding ? { returnSite: landing } : {}),
          ...(operation === 'deploy' && !cycle.stayAtSite && waiting !== site ? { returnSite: waiting } : {}),
          ...(cycle.sessionId ? { landing: operation === 'remove' && finalLanding } : {}),
          ...(operation === 'deploy' && boarding !== site ? { boardingSite: boarding } : {}),
        });
        const operations = [makeTrip('deploy', { startDay }, 0), ...cycle.haulHours.map((hour, index) =>
          makeTrip('haul', { afterDeployHours: hour }, index + 1)),
        makeTrip('remove', { afterDeployHours: cycle.immersionHours }, cycle.haulHours.length + 1)];
        const began = performance.now();
        const evaluate = (trips: FishingTrip[]) => planFishing({ ...base, ...(cycleComplete && { allowIncomplete: true as const }),
          boats: [{ ...program, initialSite: site, trips }], nets: [net] }, campaignNavigationGraph, campaignFishingCatalog,
        { router, ...(restrictions ? { reserves: restrictions } : {}), availableDay,
          finalCycle: adaptive ? false : cycleIndex === boat.cycles.length - 1 }, !!adaptive);
        try {
          const plan = evaluate(operations);
          const finish = plan.schedule.at(-1)!;
          const maximum = adaptive?.maximumKm;
          const tooFar = maximum !== undefined && plan.schedule.find(row => row.navigation!.outboundKm > maximum + 1e-9);
          if (tooFar && maximum !== undefined) {
            const required = tooFar.navigation!.outboundKm;
            failures.push({ ...destination, code: 'MAX_DISTANCE', category: 'rule', unit: 'km',
              message: 'Distance nautique supérieure à la limite imposée.', requested: maximum,
              required, difference: required - maximum, timing: tooFar });
            continue;
          }
          if (cycleComplete && finish.finishDay > endDay) {
            failures.push({ ...destination, code: 'HORIZON_TOO_SHORT', category: 'physical', message: 'Fin du cycle après l’horizon.',
              requested: endDay, required: finish.finishDay, difference: finish.finishDay - endDay, unit: 'day',
              tripId: finish.tripId, operation: finish.kind, operationIndex: plan.schedule.length - 1,
              timing: finish, previousOperations: plan.schedule.slice(0, -1) });
            continue;
          }
          candidates.push({ geometry, net, operations, plan });
          if (nearest && !plan.compliance?.experimentalReserveIds.length) bestKm = Math.min(bestKm, distance(candidates.at(-1)!));
          if ((!adaptive && zone && !inspect) || (adaptive && ((!candidates.at(-1)!.interrupted && geometryId === preferredGeometry) ||
              ((vary || adaptive.mode === 'random' && (recurrence || cycleIndex === boat.cycles.length - 1)) &&
                !plan.compliance?.experimentalReserveIds.length)))) break;
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
          if (error instanceof FishingPlanConflict) failures.push({ ...error.conflict, ...destination });
          else if (error instanceof ReservePlanError) {
            if (ids.length === 1) singleRestriction = error;
            const { tripId, operation } = error.restriction;
            failures.push({ ...destination, code: 'RESERVE', category: 'rule', message: error.message,
              ...(tripId && { tripId, operationIndex: operations.findIndex(trip => trip.id === tripId) }),
              ...(operation && { operation }), restriction: error.restriction });
            const index = operations.findIndex(trip => trip.id === tripId);
            if (adaptive && reserves?.schemaVersion === 3 && index > 0 &&
                error.restriction.reserves.some(rule => rule.startDay > startDay)) {
              const prefix = operations.slice(0, index);
              const plan = evaluate(prefix);
              const withinDistance = adaptive.maximumKm === undefined ||
                plan.schedule.every(row => row.navigation!.outboundKm <= adaptive.maximumKm! + 1e-9);
              if (withinDistance && plan.schedule.at(-1)!.finishDay <= endDay)
                candidates.push({ geometry, net, operations: prefix, plan, interrupted: true });
            }
          } else if (error instanceof ReserveRouteSearchError) {
            unsearchedSessions.add(cycle.sessionId ?? cycle.id);
            failures.push({ ...destination, code: 'BUDGET', category: 'budget', message: error.message,
              searchBudget: campaignSearchBudget('Chemins nautiques par trajet', error.examined, error.examined) });
          } else if (error.code === 'COMPUTATION_LIMIT' && !adaptive) {
            failures.push({ ...destination, code: 'BUDGET', category: 'budget', message: error.message });
          } else if (!adaptive) failures.push({ ...destination, code: 'INVALID_CYCLE', category: 'rule', message: error.message });
          else throw error;
        } finally { routingMs += performance.now() - began; }
      }
      if (adaptive) {
        search.rejectedPlacements += failures.filter(row => row.geometryId).length;
        for (const failure of failures) record(failure);
      }
      if (!candidates.length) {
        fail(singleRestriction?.message ?? `${context} · aucune destination admissible pour ce cycle. ${failures[0]?.message ?? ''}`,
          failures, singleRestriction);
      }
      if (adaptive) candidates.sort((a, b) => Number(!!a.interrupted) - Number(!!b.interrupted));
      let selected = candidates[0]!;
      if (adaptive && !vary && adaptive.mode !== 'random' && selected.geometry.id !== preferredGeometry) {
        selected = candidates.sort((a, b) => Number(!!a.interrupted) - Number(!!b.interrupted) ||
          Number(!!a.plan.compliance?.experimentalReserveIds.length) -
          Number(!!b.plan.compliance?.experimentalReserveIds.length) || distance(a) - distance(b))[0]!;
      }
      if (!adaptive && !cycle.geometryId && !zone && strategy.mode === 'random') selected = candidates[Math.floor(random() * candidates.length)]!;
      if (!adaptive && !cycle.geometryId && !zone && remaining) {
        const ranked = candidates.filter(candidate => remaining[candidate.geometry.id]! > 0).sort((a, b) =>
          remaining[b.geometry.id]! - remaining[a.geometry.id]! || compare(a.geometry.id, b.geometry.id));
        if (!ranked.length) {
          const message = 'Aucun quota restant parmi les destinations admissibles pour ce cycle.';
          fail(`${context} · ${message}`, [...candidates.map(({ geometry }): CampaignConflict => ({
            ...location, geometryId: geometry.id, code: 'SPATIAL_QUOTA', category: 'rule', message,
            requested: 1, required: 0, difference: 1, unit: 'cycle',
          })), ...failures]);
        }
        selected = ranked[0]!;
        remaining[selected.geometry.id] = remaining[selected.geometry.id]! - 1;
      }
      const { net, geometry, operations, interrupted, plan: { schedule, compliance, routes } } = selected;
      if (repeatIndex !== undefined && !stable.has(repeatIndex) && !interrupted && !compliance?.experimentalReserveIds.length)
        stable.set(repeatIndex, geometry.id);
      availableDay = schedule.at(-1)!.finishDay;
      site = schedule.at(-1)!.navigation!.arrivalSite;
      if (finalLanding && !interrupted) lastPort = landing;
      else if (cycle.boardingSite) lastPort = boarding;
      nets.push(net);
      trips.push(...operations);
      if (inspect && !adaptive) conflicts.push(...failures);
      if (compliance?.experimentalReserveIds.length) regulatory++;
      if (interrupted) immersed.add(gear.id);
      if (interrupted || availableDay > endDay) ongoing.add(cycle.sessionId ?? cycle.id);
      assignments.push({ boatId: boat.id, cycleId: cycle.id, equipmentId: cycle.equipmentId, nativeNetId: net.id,
        ...(cycle.sessionId ? { sessionId: cycle.sessionId, finalLanding: finalLanding && !interrupted } : {}),
        geometryId: geometry.id, zoneId: zone ? zone.id : geometry.zoneId, candidates: candidates.map(candidate => candidate.geometry.id),
        requestedDeparture: departure, plannedEffortKmHours: gear.lengthKm * cycle.immersionHours,
        ...(compliance ? { compliance } : {}),
        operations: schedule.map((row, index) => ({ ...row,
          ...(adaptive || zone || configuration.portAssignments || cycle.boardingSite || cycle.waitingSite || cycle.landingSite ? {
            route: [...routes[index]!.outbound, ...routes[index]!.returning].map(({ edge, reversed }) => ({ edgeId: edge.id, reversed })),
          } : {}) })) });
      return true;
    }

    function planSession(first: number, end: number, repeated = false) {
      const cycle = scheduled[first]!;
      const id = cycle.sessionId ?? cycle.id;
      const before = assignments.length;
      const beforeSession = { site, lastPort, availableDay, regulatory, nets: nets.length, trips: trips.length };
      const formerStable = end - first > 1 ? new Map(stable) : undefined;
      try {
        for (let index = first; index < end; index++) {
          if (!planCycle(scheduled[index]!, index, adaptive ? !adaptive.allowIncomplete : complete,
            repeated ? index - first : undefined)) break;
          if (adaptive && ongoing.has(cycle.sessionId ?? cycle.id)) break;
        }
      } catch (error) {
        if (!adaptive || !(error instanceof CampaignPlanError)) throw error;
        for (const failure of error.validation.conflicts) record(failure);
        if (assignments.length > before && error.validation.conflicts.some(failure => failure.code === 'BUDGET')) {
          assignments.length = before;
          nets.length = beforeSession.nets;
          trips.length = beforeSession.trips;
          ({ site, lastPort, availableDay, regulatory } = beforeSession);
          stable.clear();
          for (const [index, geometry] of formerStable!) stable.set(index, geometry);
        }
        if (assignments.length > before) ongoing.add(id);
      }
      if (assignments.length - before === end - first) unsearchedSessions.delete(id);
      return assignments.length > before;
    }

    for (let first = 0; first < prefix;) {
      const cycle = scheduled[first]!;
      let end = first + 1;
      if (adaptive && cycle.sessionId)
        while (scheduled[end]?.sessionId === cycle.sessionId) end++;
      if (!planSession(first, end) && !adaptive) break;
      if (adaptive?.allowIncomplete && availableDay > endDay) break;
      first = end;
    }
    if (recurrence) {
      const pattern = boat.cycles.slice(prefix);
      const flexible = !boat.locked && !adaptive?.fixedBoatIds?.includes(boat.id);
      const configuredPorts = configuration.portAssignments;
      const boardings = flexible && !pattern[0]!.boardingSite && configuredPorts?.boarding.mode === 'random'
        ? [...new Set([boat.startSite, ...configuredPorts.boarding.candidates])] : [undefined];
      const linked = configuredPorts?.landing.mode === 'common' && !configuredPorts.landing.site && !pattern.at(-1)!.landingSite;
      const landings = flexible && !pattern.at(-1)!.landingSite && configuredPorts?.landing.mode === 'random'
        ? [...new Set([boat.returnSite, ...configuredPorts.landing.candidates])] : [undefined];
      const starts = flexible && !pattern[0]!.zoneId && !pattern[0]!.geometryId && configuration.zoneAssignment?.mode === 'random'
        ? [...new Set([boat.zoneId, ...configuration.zoneAssignment.candidates])] : [boat.zoneId];
      type Location = { boarding: string | undefined; landing: string | undefined; zone: string | undefined };
      const nominal: Location = { boarding: undefined, landing: undefined, zone: boat.zoneId };
      let retained = nominal;
      function resolveSession(first: number) {
        const original = scheduled.slice(first);
        const used = new Set<string>();
        const keyFor = (location: Location) => JSON.stringify([
          location.zone, location.boarding && (resolve(location.boarding) !== site || site !== lastPort) ? resolve(location.boarding) : undefined,
          resolve(location.landing ?? boat.returnSite),
        ]);
        const tryAt = (location: Location) => {
          const key = keyFor(location);
          if (used.has(key)) return false;
          used.add(key);
          original.forEach((cycle, index) => {
            scheduled[first + index] = { ...cycle,
              ...(location.zone && !cycle.zoneId && !cycle.geometryId && { zoneId: location.zone }),
              ...(index === 0 && location.boarding && { boardingSite: location.boarding }),
              ...(index === original.length - 1 && location.landing && { landingSite: location.landing }),
            };
          });
          if (!planSession(first, scheduled.length, true)) return false;
          sessionAlternative ||= keyFor(nominal) !== key;
          if (recurrence?.destinations === 'stable') retained = location;
          return true;
        };
        const previousFirst = preferred.get(original[0]!.id);
        const previousLast = preferred.get(original.at(-1)!.id);
        if (previousFirst && previousLast) {
          const oldBoarding = previousFirst.operations[0]?.navigation?.boarding;
          const oldLanding = previousLast.operations.at(-1)?.navigation?.arrivalSite;
          const boarding = boardings.find(port => port && resolve(port) === oldBoarding);
          const landing = linked ? boarding : landings.find(port => port && resolve(port) === oldLanding);
          const zone = starts.find(id => id === previousFirst.zoneId) ?? retained.zone;
          if (tryAt({ boarding, landing, zone })) return true;
        }
        if (tryAt(retained)) return true;
        alternatives:
        for (const zone of starts) for (const boarding of boardings) for (const landing of linked && boarding ? [boarding] : landings) {
          if (placementExhausted()) break alternatives;
          if (tryAt({ boarding, landing, zone })) return true;
        }
        original.forEach((cycle, index) => { scheduled[first + index] = cycle; });
        return false;
      }
      const usedCycles = new Set(boat.cycles.map(cycle => cycle.id));
      const usedSessions = new Set(boat.cycles.map(cycle => cycle.sessionId ?? cycle.id));
      let firstHour = (pattern[0]!.departure as { startHour: number }).startHour;
      let session = 0;
      let nextCycle = 0;
      let nextSession = 0;
      const allocate = (used: Set<string>, prefix: string, index: () => number) => {
        let id: string;
        do { id = campaignIdentifier(prefix, index()); } while (used.has(id));
        used.add(id);
        return id;
      };
      const endHour = endDay * 24;
      const rest = recurrence.frequency === 'rest' ? recurrence.restHours : 0;
      const minimumHours = pattern.reduce((total, cycle) => total + cycle.immersionHours +
        ('restHours' in cycle.departure ? cycle.departure.restHours : 0), 0);
      while (calendar ? session < calendar.count : firstHour < endHour && availableDay <= endDay) {
        checkGuiersBudget('cycles récurrents de la pirogue', scheduled.length + pattern.length,
          guiersBudget.campaignCycles, 'GUIERS_PREPARED_CYCLES');
        const requested = calendar ? calendar.at(session) : firstHour;
        const first = scheduled.length;
        const id = session === 0 ? pattern[0]!.sessionId ?? pattern[0]!.id :
          allocate(usedSessions, 'RS', () => nextSession++);
        scheduled.push(...pattern.map((cycle, index): CampaignCycle => ({ ...cycle, sessionId: id,
          id: session === 0 ? cycle.id : allocate(usedCycles, 'RC', () => nextCycle++),
          departure: index ? cycle.departure : { startHour: requested },
        })));
        if (!adaptive?.allowIncomplete && requested + minimumHours > endHour) {
          const cycle = scheduled[first]!;
          intrinsicHorizonCycles += pattern.length;
          record({ boatId: boat.id, cycleId: cycle.id, equipmentId: cycle.equipmentId, code: 'HORIZON_TOO_SHORT',
            category: 'physical', message: 'L’immersion et le repos entre cycles dépassent déjà l’horizon sans inclure les trajets.',
            requested: endDay, required: (requested + minimumHours) / 24, unit: 'day' });
          if (!calendar) break;
          session++;
          continue;
        }
        let accepted = false;
        if (placementExhausted()) {
          const conflict = placementConflict(scheduled[first]!);
          if (unsearchedSessions.size === 1) record(conflict);
        } else {
          accepted = resolveSession(first);
        }
        const nextSlot = calendar && session + 1 < calendar.count ? calendar.at(session + 1) : endHour;
        const lastAttempt = !accepted && !unsearchedSessions.has(id) ? diagnosticsByCycle.get(scheduled[first]!.id) ?? [] : [];
        if (!accepted && recurrence.missed === 'postpone' && !unsearchedSessions.has(id)) {
          const overlap = lastAttempt.find(item => item.code === 'CYCLE_OVERLAP');
          const reopen = lastAttempt.flatMap(item => item.restriction?.reserves.flatMap(rule => rule.endDay === null ? [] : [rule.endDay * 24]) ?? [])
            .filter(hour => hour > requested).sort((a, b) => a - b)[0];
          const delayed = Math.max(availableDay * 24, overlap ? (overlap.required ?? availableDay) * 24 : reopen ?? requested + 24);
          if (delayed > requested && delayed < nextSlot) {
            scheduled[first] = { ...scheduled[first]!, departure: { startHour: delayed } };
            accepted = resolveSession(first);
          }
        }
        if (!calendar) {
          if (ongoing.has(id) || unsearchedSessions.has(id) || !accepted && lastAttempt.some(item => item.code === 'HORIZON_TOO_SHORT')) break;
          const attempted = (scheduled[first]!.departure as { startHour: number }).startHour;
          firstHour = accepted ? (availableDay + rest / 24) * 24 : Math.max(availableDay * 24, attempted + 24);
        }
        session++;
      }
    }
    return { boat: recurrence ? { ...boat, cycles: scheduled } : boat, program, nets, assignments, conflicts, sessionAlternative, intrinsicHorizonCycles,
      ...(calendar && { theoreticalDepartures: calendar.count }), diagnostics: [...diagnostics.values()], ongoing, regulatory, unsearchedSessions,
      distance: assignments.reduce((sum, row) => sum + row.operations.reduce((total, op) => total + op.distanceKm, 0), 0) };
  }

  let resolution: Omit<CampaignResolution, 'program'> | undefined;
  let quotaReport = allocation?.quotas ?? quotas;
  let plans: ReturnType<typeof planBoat>[];
  if (adaptive) {
    ({ resolution, plans, quotas: quotaReport } = adaptFleet(configuration, boats, planBoat, search, quotas, zoneQuotas, previous));
  } else {
    plans = boats.map(boat => {
      const plan = planBoat(boat);
      legacyNetOffset += plan.nets.length;
      return plan;
    });
  }
  const programs = plans.map(plan => plan.program);
  checkGuiersBudget('cycles du calendrier retenu', plans.reduce((sum, plan) => sum + plan.boat.cycles.length, 0),
    guiersBudget.campaignCycles, 'GUIERS_PREPARED_CYCLES');
  const nets = plans.flatMap(plan => plan.nets);
  const assignments = plans.flatMap(plan => plan.assignments);
  const conflicts = plans.flatMap(plan => plan.conflicts);
  const program = programs.length ? parseFishingRequest({ ...base, boats: programs, nets }) : { ...base, boats: [], nets: [] };
  const fishing = planFishing(program, undefined, undefined, undefined, !!adaptive, router);
  return { program, fishing, assignments, conflicts, quotas: quotaReport,
    resolution: resolution && { ...resolution, assignments, program }, routingMs: routingMs + fishing.preparationMs };
}

export type PreparedCampaign = {
  preview: CampaignPreview;
  simulation: { mode: 'fishing'; plan: ReturnType<typeof planFishing> } |
    { mode: 'coupled' | 'ecology'; plan: ReturnType<typeof planCoupled> };
};

function suggestionsFor(configuration: CampaignConfiguration, target: unknown, assistance: 'complete' | 'interactive',
  initial: CampaignValidation): CampaignSuggestion[] {
  const suggestions: CampaignSuggestion[] = [];
  const kinds = ['haul', 'interval', 'immersion', 'horizon', 'destination', 'rest', 'stay', 'remove-haul'] as const;
  function update(kind: CampaignSuggestion['kind'], draft: CampaignConfiguration, conflicts: CampaignConflict[],
    tried: Set<string>): CampaignSuggestion | undefined {
    const first = conflicts[0];
    if (!first) return;
    const failures = conflicts.filter(row => row.boatId === first.boatId && row.cycleId === first.cycleId);
    const boat = draft.boats.find(row => row.id === first.boatId);
    const cycle = boat?.cycles.find(row => row.id === first.cycleId);
    const hoursUp = (hours: number) => Math.ceil((hours + 1e-7) * 3600) / 3600;
    const horizon = failures.filter(row => row.code === 'HORIZON_TOO_SHORT' && row.required !== undefined)
      .sort((a, b) => a.required! - b.required!)[0];
    if (kind === 'horizon' && horizon) return { kind, cycles: [], endDay: Math.ceil(horizon.required! * 86400) / 86400 };
    if (!boat || !cycle || boat.locked) return;
    const one = (changes: CampaignSuggestion['cycles'][number]['changes']): CampaignSuggestion =>
      ({ kind, cycles: [{ id: boat.id, cycleId: cycle.id, changes }] });
    const overlap = failures.find(row => row.code === 'CYCLE_OVERLAP');
    const spacing = failures.find(row => row.code === 'HAUL_TOO_SOON' || row.code === 'HAULS_TOO_CLOSE');
    const removal = failures.find(row => row.code === 'REMOVE_TOO_SOON');
    if (kind === 'interval' && overlap?.required !== undefined) return one({ departure: { startHour: hoursUp(overlap.required * 24) } });
    if (kind === 'rest' && overlap) return one({ departure: { restHours: 0 } });
    if (kind === 'immersion' && removal?.difference !== undefined)
      return one({ immersionHours: hoursUp(cycle.immersionHours + removal.difference * 24) });
    if (kind === 'haul' && spacing?.operationIndex && spacing.difference !== undefined) {
      const haulHours = [...cycle.haulHours];
      const index = spacing.operationIndex - 1;
      haulHours[index] = hoursUp(haulHours[index]! + spacing.difference * 24);
      if (!campaignHaulError(haulHours, cycle.immersionHours)) return one({ haulHours });
    }
    if (kind === 'stay' && !cycle.stayAtSite && (spacing || removal)) return one({ stayAtSite: true });
    if (kind === 'remove-haul' && (spacing || (removal && cycle.haulHours.length))) {
      const index = spacing?.operationIndex ? spacing.operationIndex - 1 : cycle.haulHours.length - 1;
      return one({ haulHours: cycle.haulHours.filter((_, i) => i !== index) });
    }
    if (kind !== 'destination' || !failures.some(row => row.geometryId) ||
      !(cycle.geometryId || draft.strategy.mode === 'fixed' || draft.strategy.mode === 'manual')) return;
    const gear = boat.equipment.find(row => row.id === cycle.equipmentId)!;
    const zone = draft.zones?.find(row => row.id === (cycle.zoneId ?? boat.zoneId ?? first.zoneId));
    const rejected = new Set(failures.map(row => row.geometryId));
    for (const geometry of geometries.values()) {
      const key = JSON.stringify([boat.id, cycle.id, geometry.id]);
      if (tried.has(key) || rejected.has(geometry.id) || (zone && !inCampaignZone(zone, geometry)) ||
        Math.abs(geometry.lengthKm - gear.lengthKm) * 1000 > fishingLimits.lengthToleranceM) continue;
      tried.add(key);
      return one({ geometryId: geometry.id });
    }
  }

  let remainingAttempts = configuration.adaptive ? 8 : 40;
  for (const kind of kinds) {
    let draft = configuration;
    let failures = initial.conflicts;
    const tried = new Set<string>();
    const changes = new Map<string, CampaignSuggestion['cycles'][number]>();
    for (let attempt = 0; attempt < 8 && remainingAttempts > 0; attempt++) {
      const correction = update(kind, draft, failures, tried);
      if (!correction) break;
      draft = applyCampaignSuggestion(draft, correction);
      for (const row of correction.cycles) {
        const key = JSON.stringify([row.id, row.cycleId]);
        changes.set(key, { ...row, changes: { ...changes.get(key)?.changes, ...row.changes } });
      }
      remainingAttempts--;
      try {
        const amended = prepareCampaign({ configuration: draft, target, assistance }, false);
        if (draft.adaptive && amended.preview.assignments.length <= initial.assignments.length) break;
        suggestions.push({ kind, cycles: [...changes.values()], ...(draft.endDay !== configuration.endDay && { endDay: draft.endDay }) });
        break;
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        if (!(error instanceof CampaignPlanError) || !error.validation.conflicts.length) break;
        failures = error.validation.conflicts;
      }
    }
  }
  return suggestions;
}

export function prepareCampaign(value: unknown, suggest = true): PreparedCampaign {
  const began = performance.now();
  const { configuration, target, assistance, previous } = object(value, ['configuration', 'target', 'assistance', 'previous']);
  if (assistance !== undefined && assistance !== 'complete' && assistance !== 'interactive') return invalid('Mode de validation inconnu.');
  const { mode, ecology: ecologicalSettings } = object(target);
  if (mode !== 'fishing' && mode !== 'coupled' && mode !== 'ecology') return invalid('Parcours de campagne inconnu.');
  const allowEmptyFleet = mode === 'ecology' && object(object(ecologicalSettings).mechanisms).fishing === false;
  const document = documentFor(parseCampaignConfiguration(configuration, allowEmptyFleet));
  const previousDocument = previous !== undefined && document.configuration.adaptive ? importCampaign(previous) : undefined;
  const unchangedChoices = previousDocument && canonicalCampaignJson([
    previousDocument.configuration.portAssignments, previousDocument.configuration.zoneAssignment,
    previousDocument.configuration.strategy, previousDocument.configuration.adaptive?.mode,
  ]) === canonicalCampaignJson([
    document.configuration.portAssignments, document.configuration.zoneAssignment,
    document.configuration.strategy, document.configuration.adaptive?.mode,
  ]);
  const previousPlan = unchangedChoices ? previousDocument?.resolution?.plan : undefined;
  const oldBoats = new Map(previousDocument?.configuration.boats.map(boat => [boat.id, canonicalCampaignJson(boat)]));
  const unchangedBoats = new Set(document.configuration.boats.filter(boat =>
    oldBoats.get(boat.id) === canonicalCampaignJson(boat)).map(boat => boat.id));
  const priorPlan = previousPlan && { ...previousPlan,
    boats: previousPlan.boats.filter(boat => unchangedBoats.has(boat.boatId)),
    assignments: previousPlan.assignments.filter(row => unchangedBoats.has(row.boatId)) };
  const ecologicalHorizon = Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay);
  if (mode === 'ecology' && (document.configuration.endDay < 0.1 || document.configuration.endDay > ecologicalHorizon))
    throw new ApiError('NUMERICAL_DOMAIN', `Horizon écologique interactif de 0,1 à ${ecologicalHorizon} j. L’extension nécessite une qualification numérique.`, 422);
  let programPlan: ReturnType<typeof buildProgram>;
  try { programPlan = buildProgram(document.configuration, assistance === 'complete', Boolean(assistance && suggest), priorPlan); }
  catch (error) {
    if (error instanceof CampaignPlanError && assistance && suggest)
      error.validation.suggestions = suggestionsFor(document.configuration, target, assistance, error.validation);
    throw error;
  }
  const { program, fishing, assignments, conflicts, quotas, routingMs, resolution } = programPlan;
  if (resolution) document.resolution = { sha256: hash(canonicalCampaignJson([document.sha256, resolution])), plan: resolution };
  let settings: CampaignTarget;
  let simulation: PreparedCampaign['simulation'];
  if (mode === 'fishing') {
    object(target, ['mode']);
    settings = { mode };
    simulation = { mode, plan: fishing };
  } else if (mode === 'coupled') {
    const { betaKmPerDay, sampleStepDay } = object(target, ['mode', 'betaKmPerDay', 'sampleStepDay']);
    const request = parseCoupledRequest({ schemaVersion: 1, program, nativeRecovery: true, betaKmPerDay, sampleStepDay });
    settings = { mode, betaKmPerDay: request.betaKmPerDay, sampleStepDay: request.sampleStepDay };
    simulation = { mode, plan: planCoupled(request, undefined, fishing) };
  } else {
    const { betaKmPerDay, sampleStepDay, ecology, reference } = object(target, ['mode', 'betaKmPerDay', 'sampleStepDay', 'ecology', 'reference']);
    const biomassOnly = !program.boats.length && !program.nets.length && !program.reserves;
    const request = parseEcologyRequest({ schemaVersion: 1, endDay: program.endDay,
      ...(!biomassOnly ? { program } : {}), ecology, betaKmPerDay, sampleStepDay, reference });
    settings = { mode, betaKmPerDay: request.betaKmPerDay, sampleStepDay: request.sampleStepDay, ecology: request.ecology,
      ...(request.reference ? { reference: request.reference } : {}) };
    // The interactive protocol uses recovery observations even when there are no boats or nets.
    simulation = { mode, plan: planEcology(request, biomassOnly ? undefined : fishing, biomassOnly) };
  }
  const payload = simulation.plan.nativeRequest;
  const command = mode === 'fishing' ? '--guiers-fishing' : '--guiers-coupled';
  const serialized = JSON.stringify(payload);
  const { boats, actors, strategy } = document.configuration;
  const navigationModels = fishing.mobility.count + program.nets.length;
  const estimatedNativeModels = simulation.mode === 'fishing' ? navigationModels : (() => {
    const { ecology } = simulation.plan.nativeRequest;
    const recovery = ecology.recovery ? ecology.recovery.boatCount + 5 * program.nets.length + 2 * ecology.shares.length : 0;
    return navigationModels + simulation.plan.biologicalModels + recovery + simulation.plan.pressureModels;
  })();
  const resources = { boats: boats.length, activeBoats: boats.filter(boat => boat.active !== false && boat.cycles.length).length, actors: actors.length,
    equipment: boats.reduce((sum, boat) => sum + boat.equipment.length, 0), nets: program.nets.length,
    cycles: assignments.length, deploy: assignments.length, remove: assignments.length,
    haul: fishing.operations.length - 2 * assignments.length, trips: fishing.operations.length,
    stages: fishing.mobility.count - fishing.operations.length,
    distanceKm: fishing.schedule.reduce((sum, operation) => sum + operation.distanceKm, 0),
    contributions: simulation.mode === 'fishing' ? 0 : simulation.plan.nativeRequest.ecology.shares.length,
    nativeBytes: Buffer.byteLength(serialized), configurationBytes: Buffer.byteLength(JSON.stringify(document)),
    estimatedObservationValues: simulation.mode === 'fishing' ? 0 : simulation.plan.estimatedObservationValues,
    maximumObservationDates: simulation.mode === 'fishing' ? 0 : simulation.plan.maximumObservationDates,
    plannedObservationDates: simulation.mode === 'fishing' ? 0 : simulation.plan.plannedObservationDates,
    estimatedNativeModels,
    plannedEffortKmHours: assignments.reduce((sum, row) => sum + row.plannedEffortKmHours, 0),
    routingMs, planningMs: performance.now() - began };
  const assignmentAlgorithm = resolution ? adaptiveCampaignAlgorithm : strategy.mode === 'spatial' ? spatialCampaignAlgorithm :
    strategy.mode === 'random' ? campaignRandomAlgorithm : quotas ? 'largest-remainder-v1' : strategy.mode;
  return { simulation, preview: { token: randomUUID(), document, target: settings, program,
    native: { command, payload, sha256: hash(serialized) }, assignmentAlgorithm, assignments,
    ...(assistance && conflicts.length ? { conflicts } : {}),
    ...(assistance && suggest && resolution && resolution.boats.some(row => row.cancelledCycleIds.length) ? {
      suggestions: suggestionsFor(document.configuration, target, assistance, { assignments, suggestions: [],
        conflicts: resolution.boats.flatMap(row => row.diagnostics.filter(item => item.cycleId && row.cancelledCycleIds.includes(item.cycleId))) }),
    } : {}), ...(quotas ? { quotas } : {}), resources } };
}

export function preparePressureVariant(original: PreparedCampaign, coefficient: unknown) {
  if (coefficient !== null && (typeof coefficient !== 'number' || !Number.isFinite(coefficient) || coefficient < 0 || coefficient > 1))
    return invalid('Coefficient de pression hors de l’intervalle [0, 1].');
  const { target, document, program } = original.preview;
  const { reserves, ...configuration } = document.configuration;
  const reserve = reserves?.reserves[0];
  if (target.mode === 'fishing' || reserves?.reserves.length !== 1 || !reserve || reserve.policy !== 'fishing' || !isExperimentalReserve(reserve))
    return invalid('La comparaison nécessite un parcours couplé et une réserve expérimentale interdisant seulement la pêche.');
  const variant = prepareCampaign({ configuration: coefficient === null ? configuration : {
    ...configuration, reserves: { ...reserves, reserves: [{ ...reserve, application: { mode: 'residual-pressure', coefficient } }] },
  }, target });
  const { reserves: _original, ...nominal } = program;
  const { reserves: _variant, ...candidate } = variant.preview.program;
  if (canonicalCampaignJson(nominal) !== canonicalCampaignJson(candidate) || variant.simulation.mode === 'fishing' ||
      original.simulation.mode === 'fishing' ||
      JSON.stringify(original.simulation.plan.nativeRequest.trips) !== JSON.stringify(variant.simulation.plan.nativeRequest.trips))
    throw new Error('Le programme nominal ou la navigation ont changé dans la comparaison contrôlée.');
  return { variant, reserve, coefficient };
}
