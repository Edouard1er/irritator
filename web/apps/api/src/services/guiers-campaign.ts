import { createHash, randomUUID } from 'node:crypto';
import {
  campaignIdentifier, campaignQuotas, campaignRandom, campaignRandomAlgorithm, canonicalCampaignJson, spatialCampaignAlgorithm,
  parseCampaignPortAssignments, parseCampaignZoneAssignment, validateCampaignPortChoices,
  type CampaignAssignment, type CampaignBoat, type CampaignConfiguration, type CampaignCycle, type CampaignDocument,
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
import { campaignFishingCatalog, campaignNavigationGraph, fishingCatalog, parseFishingRequest, planFishing } from './guiers-fishing.js';
import { mobilityRouter } from './guiers-mobility.js';
import { parseReserves, ReserveManager, ReservePlanError } from './guiers-reserves.js';
import { checkGuiersBudget, guiersBudget } from './guiers-budget.js';
import { isExperimentalReserve } from '../../../../packages/contracts/guiers-reserves.js';

const geometries = new Map(campaignFishingCatalog.geometries.map(geometry => [geometry.id, geometry]));
const sites = new Set(campaignFishingCatalog.sites.map(site => site.id));
const catalogPorts = new Map(mbaneSpatial.ports.map(site => [site.id, site]));
const cells = new Set(pure.populations.map(cell => cell.id));
const edges = new Set(campaignNavigationGraph.edges.map(edge => edge.id));
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const invalid = (message: string): never => { throw new ApiError('INVALID_MODEL', message, 400); };
const impossible = (message: string): never => { throw new ApiError('INVALID_FISHING_PLAN', message, 422); };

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
    'portAssignments', 'zoneAssignment']);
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
      'name', 'locked', 'active', 'zoneId', 'generation']);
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
      const immersionHours = number(item.immersionHours, 1e-8, guiersBudget.endDay * 24, 'Immersion (h)');
      const haulHours = array(item.haulHours, guiersBudget.operations - 2, 'Relèves').map(value => number(value, 1e-8, immersionHours, 'Relève (h)'));
      if (haulHours.some((hour, i) => hour >= immersionHours || (i > 0 && hour <= haulHours[i - 1]!)))
        invalid(`${id} · ${cycleId} · relèves strictement croissantes avant le retrait.`);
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
    return { id, ownerId: known(row.ownerId, owners, 'Pêcheur propriétaire'), equipment, cycles,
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
  const reserves = parseReserves(row.reserves);
  return { schemaVersion: 1, id: identifier(row.id, 'Campagne'), name: label(row.name, 'Nom'),
    provenance: label(row.provenance, 'Provenance'), epoch, endDay, graphId, ecologicalGeometrySha256, domainSha256,
    blockedEdges: unique(array(row.blockedEdges, edges.size, 'Passages bloqués')
      .map(edge => known(edge, edges, 'Passage bloqué')), 'Passages bloqués').sort(compare),
    ...(reserves ? { reserves: { ...reserves, reserves: [...reserves.reserves].sort((a, b) => compare(a.id, b.id)) } } : {}),
    ...(zones ? { zones } : {}), ...(ports ? { ports } : {}),
    actors, boats, strategy: strategyFrom(row.strategy, zoneIds), ...(portAssignments && { portAssignments }),
    ...(zoneAssignment && { zoneAssignment }) };
}

function documentFor(configuration: CampaignConfiguration): CampaignDocument {
  return { format: 'guiers-campaign', schemaVersion: 1, configuration, sha256: hash(canonicalCampaignJson(configuration)) };
}

export function exportCampaign(value: unknown) {
  return documentFor(parseCampaignConfiguration(value));
}

export function importCampaign(value: unknown) {
  const row = object(value, ['format', 'schemaVersion', 'sha256', 'configuration']);
  if (row.format !== 'guiers-campaign' || row.schemaVersion !== 1) return invalid('Format ou version de campagne incompatible.');
  const document = documentFor(parseCampaignConfiguration(row.configuration));
  if (document.sha256 !== row.sha256) return invalid('Empreinte de campagne incohérente.');
  return document;
}

function spatialAllocation(configuration: CampaignConfiguration, boats: CampaignBoat[]) {
  const { strategy, zones = [] } = configuration;
  if (strategy.mode !== 'spatial') return undefined;
  const ids = zones.map(zone => zone.id);
  const active = boats.filter(boat => boat.cycles.length);
  const distribution = strategy.distribution === 'random' ? undefined :
    strategy.distribution === 'balanced' ? { mode: 'balanced' as const, candidates: ids } :
      { mode: 'weighted' as const, unit: strategy.unit, weights: strategy.weights };
  const quotas = distribution && campaignQuotas(distribution, active.length);
  const remaining = quotas && { ...quotas };
  const byBoat = new Map<string, string>();
  const random = campaignRandom(strategy.seed);
  for (const boat of active) {
    if (!boat.zoneId) continue;
    byBoat.set(boat.id, boat.zoneId);
    if (remaining && (remaining[boat.zoneId] ?? 0) <= 0)
      impossible(`${boat.id} · le quota de la zone ${boat.zoneId} est épuisé.`);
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

function buildProgram(configuration: CampaignConfiguration) {
  const { endDay, graphId, blockedEdges, strategy, reserves } = configuration;
  const boats = configuration.boats.map(boat => boat.active === false ? { ...boat, cycles: [] } : boat);
  const cycles = boats.flatMap(boat => boat.cycles);
  const tripsCount = cycles.reduce((sum, cycle) => sum + 2 + cycle.haulHours.length, 0);
  checkGuiersBudget('pirogues', boats.length, guiersBudget.boats, 'GUIERS_BOATS');
  checkGuiersBudget('instances natives de filet', cycles.length, guiersBudget.nets, 'GUIERS_NETS');
  checkGuiersBudget('trajets', tripsCount, guiersBudget.operations, 'GUIERS_OPERATIONS');
  checkGuiersBudget('départs et instances de filet', tripsCount + cycles.length, guiersBudget.navigationModels, 'GUIERS_NAVIGATION_MODELS');
  const base = { schemaVersion: 1 as const, graphId, endDay, blockedEdges, ...(reserves ? { reserves } : {}),
    ...(cycles.some(cycle => cycle.sessionId !== undefined) ? { allowIncomplete: true as const } : {}) };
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
  try {
    allocation = spatialAllocation(configuration, boats);
    quotas = campaignQuotas(strategy, cycles.filter(cycle => !cycle.geometryId && !cycle.zoneId).length);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    return invalid((error as Error).message);
  }
  const remaining = quotas && { ...quotas };
  const random = campaignRandom(strategy.mode === 'random' ? strategy.seed : 0);
  const nets: FishingNet[] = [];
  const assignments: CampaignAssignment[] = [];
  const programs: FishingBoat[] = [];
  let routingMs = 0;
  for (const boat of boats) {
    const trips: FishingTrip[] = [];
    const program = { id: boat.id, ownerId: boat.ownerId, initialSite: resolve(boat.startSite), trips };
    let site = program.initialSite;
    let lastPort = site;
    let availableDay = 0;
    for (const [cycleIndex, cycle] of boat.cycles.entries()) {
      const context = `${boat.id} · ${cycle.id}`;
      const finalLanding = !cycle.sessionId || boat.cycles[cycleIndex + 1]?.sessionId !== cycle.sessionId;
      const gear = boat.equipment.find(item => item.id === cycle.equipmentId)!;
      const { departure } = cycle;
      const startDay = 'startHour' in departure ? departure.startHour / 24 : availableDay + departure.restHours / 24;
      if (startDay < availableDay) impossible(`${context} · départ avant le retrait et le retour du cycle précédent (pirogue et filet indisponibles).`);
      if (startDay >= endDay) {
        if (base.allowIncomplete) break;
        impossible(`${context} · départ hors horizon.`);
      }
      const zoneId = cycle.zoneId ?? boat.zoneId ?? allocation?.byBoat.get(boat.id);
      const zone = zoneId && zones.get(zoneId);
      const zoneIds = zone ? zonePlacements.get(zone.id)! : undefined;
      if (cycle.geometryId && zoneIds && !zoneIds.includes(cycle.geometryId))
        impossible(`${context} · le filet ${cycle.geometryId} sort de la zone ${zone && zone.name}.`);
      const ids = cycle.geometryId ? [cycle.geometryId] : zoneIds ?? options;
      if (!ids.length) {
        if (zone) impossible(`${context} · la zone ${zone.name} ne contient aucun filet qualifié.`);
        invalid(`${context} · choisissez une géométrie manuelle.`);
      }
      const boarding = cycle.boardingSite ? resolve(cycle.boardingSite) : site;
      const waiting = cycle.waitingSite ? resolve(cycle.waitingSite) : cycle.sessionId ? cycle.boardingSite ? boarding : lastPort : site;
      const landing = resolve(cycle.landingSite ?? boat.returnSite);
      const placementOrder = zone ? (() => {
        const seed = strategy.mode === 'spatial' ? strategy.seed : 0;
        const rng = campaignRandom(parseInt(hash(JSON.stringify([seed, boat.id, boat.generation ?? 0, cycle.id])).slice(0, 8), 16));
        return ids.map(id => ({ id, order: rng() })).sort((a, b) => a.order - b.order).map(row => row.id);
      })() : ids;
      const failures: ApiError[] = [];
      const candidates: { geometry: (typeof campaignFishingCatalog.geometries)[number]; net: FishingNet; operations: FishingTrip[];
        plan: ReturnType<typeof planFishing> }[] = [];
      for (const geometryId of placementOrder) {
        const geometry = geometries.get(geometryId)!;
        if (!geometry.portions.some(portion => portion.cellId && portion.lengthKm > 0)) continue;
        if (Math.abs(geometry.lengthKm - gear.lengthKm) * 1000 > fishingLimits.lengthToleranceM) continue;
        const net: FishingNet = { id: campaignIdentifier('N', nets.length), boatId: boat.id, geometryId,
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
        try {
          const plan = planFishing({ ...base, boats: [{ ...program, initialSite: site, trips: operations }], nets: [net] },
            campaignNavigationGraph, campaignFishingCatalog, { router, ...(restrictions ? { reserves: restrictions } : {}),
              availableDay, finalCycle: cycleIndex === boat.cycles.length - 1 });
          candidates.push({ geometry, net, operations, plan });
          if (zone) break;
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
          failures.push(error);
        } finally { routingMs += performance.now() - began; }
      }
      if (!candidates.length) {
        const error = failures[0];
        if (ids.length === 1 && error instanceof ReservePlanError) throw error;
        return impossible(`${context} · aucune destination admissible pour ce cycle. ${error?.message ?? 'Longueur ou intersection écologique incompatible avec le catalogue.'}`);
      }
      let selected = candidates[0]!;
      if (!cycle.geometryId && !zone && strategy.mode === 'random') selected = candidates[Math.floor(random() * candidates.length)]!;
      if (!cycle.geometryId && !zone && remaining) {
        const ranked = candidates.filter(candidate => remaining[candidate.geometry.id]! > 0).sort((a, b) =>
          remaining[b.geometry.id]! - remaining[a.geometry.id]! || compare(a.geometry.id, b.geometry.id));
        if (!ranked.length) return impossible(`${context} · aucun quota restant parmi les destinations admissibles. Modifiez la répartition ou les cycles.`);
        selected = ranked[0]!;
        remaining[selected.geometry.id] = remaining[selected.geometry.id]! - 1;
      }
      const { net, geometry, operations, plan: { schedule, compliance, routes } } = selected;
      availableDay = schedule.at(-1)!.finishDay;
      site = finalLanding ? landing : geometry.siteId;
      if (finalLanding) lastPort = landing;
      else if (cycle.boardingSite) lastPort = boarding;
      nets.push(net);
      trips.push(...operations);
      assignments.push({ boatId: boat.id, cycleId: cycle.id, equipmentId: cycle.equipmentId, nativeNetId: net.id,
        ...(cycle.sessionId ? { sessionId: cycle.sessionId, finalLanding } : {}),
        geometryId: geometry.id, zoneId: zone ? zone.id : geometry.zoneId, candidates: candidates.map(candidate => candidate.geometry.id),
        requestedDeparture: departure, plannedEffortKmHours: gear.lengthKm * cycle.immersionHours,
        ...(compliance ? { compliance } : {}),
        operations: schedule.map((row, index) => ({ ...row, kind: operations[index]!.operation,
          ...(zone || configuration.portAssignments || cycle.boardingSite || cycle.waitingSite || cycle.landingSite ? {
            route: [...routes[index]!.outbound, ...routes[index]!.returning].map(({ edge, reversed }) => ({ edgeId: edge.id, reversed })),
          } : {}) })) });
    }
    programs.push(program);
  }
  // Only the biomass-only ecological target reaches this point with an empty fleet.
  const program = programs.length ? parseFishingRequest({ ...base, boats: programs, nets }) : { ...base, boats: [], nets: [] };
  const fishing = planFishing(program);
  return { program, fishing, assignments, quotas: allocation?.quotas ?? quotas, routingMs: routingMs + fishing.preparationMs };
}

export type PreparedCampaign = {
  preview: CampaignPreview;
  simulation: { mode: 'fishing'; plan: ReturnType<typeof planFishing> } |
    { mode: 'coupled' | 'ecology'; plan: ReturnType<typeof planCoupled> };
};

export function prepareCampaign(value: unknown): PreparedCampaign {
  const began = performance.now();
  const { configuration, target } = object(value, ['configuration', 'target']);
  const { mode, ecology: ecologicalSettings } = object(target);
  if (mode !== 'fishing' && mode !== 'coupled' && mode !== 'ecology') return invalid('Parcours de campagne inconnu.');
  const allowEmptyFleet = mode === 'ecology' && object(object(ecologicalSettings).mechanisms).fishing === false;
  const document = documentFor(parseCampaignConfiguration(configuration, allowEmptyFleet));
  const ecologicalHorizon = Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay);
  if (mode === 'ecology' && (document.configuration.endDay < 0.1 || document.configuration.endDay > ecologicalHorizon))
    throw new ApiError('NUMERICAL_DOMAIN', `Horizon écologique interactif de 0,1 à ${ecologicalHorizon} j. L’extension nécessite une qualification numérique.`, 422);
  const { program, fishing, assignments, quotas, routingMs } = buildProgram(document.configuration);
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
  const assignmentAlgorithm = strategy.mode === 'spatial' ? spatialCampaignAlgorithm :
    strategy.mode === 'random' ? campaignRandomAlgorithm : quotas ? 'largest-remainder-v1' : strategy.mode;
  return { simulation, preview: { token: randomUUID(), document, target: settings, program,
    native: { command, payload, sha256: hash(serialized) }, assignmentAlgorithm, assignments, ...(quotas ? { quotas } : {}), resources } };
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
