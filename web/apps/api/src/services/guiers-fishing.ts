import { performance } from 'node:perf_hooks';
import asset from '../../../../packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };
import { ApiError } from '../../../../packages/contracts/index.js';
import { isExperimentalReserve, reservePressure, reserveState, type FishingPressure, type PressureEffort } from '../../../../packages/contracts/guiers-reserves.js';
import { segmentDays, type BoatCommand, type NavigationGraph } from '../../../../packages/contracts/guiers-mobility.js';
import { campaignPlacements } from '../../../../packages/contracts/guiers-campaign-placements.js';
import { mbaneSpatial } from '../../../../packages/contracts/guiers-mbane-spatial.js';
import shoreAsset from '../../../../packages/contracts/guiers-mbane-shore-access.json' with { type: 'json' };
import {
  effortAt, fishingLimits, fishingOperations, netAt,
  type EffortChange, type FishingBoat, type FishingCatalog, type FishingNet, type FishingRequest,
  type FishingResult, type FishingTrip, type NetEvent, type NetGeometry, type NetPhase, type NetResult,
} from '../../../../packages/contracts/guiers-fishing.js';
import { mobilityRouter, navigationGraph, planMobility, readMobilityResult, type TripRoute } from './guiers-mobility.js';
import { parseReserves, ReserveManager } from './guiers-reserves.js';
import { checkGuiersBudget, guiersBudget } from './guiers-budget.js';
import type { CampaignConflict, CampaignOperation } from '../../../../packages/contracts/guiers-campaign.js';

export const fishingCatalog = asset as unknown as FishingCatalog;
if (fishingCatalog.graphId !== navigationGraph.id || fishingCatalog.domainSha256 !== navigationGraph.domainSha256 ||
    fishingCatalog.ecologicalGeometrySha256 !== navigationGraph.ecologicalGeometrySha256)
  throw new Error('Les référentiels 8A et 8B ne concordent pas.');
if (campaignPlacements.graphId !== navigationGraph.id || campaignPlacements.domainSha256 !== navigationGraph.domainSha256 ||
    campaignPlacements.ecologicalGeometrySha256 !== navigationGraph.ecologicalGeometrySha256)
  throw new Error('Les placements de campagne et la navigation ne concordent pas.');
if (mbaneSpatial.graphId !== navigationGraph.id || mbaneSpatial.domainSha256 !== navigationGraph.domainSha256 ||
    mbaneSpatial.ecologicalGeometrySha256 !== navigationGraph.ecologicalGeometrySha256)
  throw new Error('Le catalogue Mbane et la navigation ne concordent pas.');
if (shoreAsset.graphId !== navigationGraph.id || shoreAsset.domainSha256 !== navigationGraph.domainSha256 ||
    shoreAsset.ecologicalGeometrySha256 !== navigationGraph.ecologicalGeometrySha256)
  throw new Error('Les raccordements de rive Mbane et la navigation ne concordent pas.');

const placementSites = new Set(campaignPlacements.sites.map(site => site.id));
const shore = shoreAsset as unknown as Pick<NavigationGraph, 'nodes' | 'edges' | 'sites'>;
export const campaignNavigationGraph: NavigationGraph = { ...navigationGraph,
  components: [navigationGraph.components[0]! + mbaneSpatial.nodes.length + shore.nodes.length, ...navigationGraph.components.slice(1)],
  nodes: [...navigationGraph.nodes, ...mbaneSpatial.nodes, ...shore.nodes],
  edges: [...navigationGraph.edges, ...mbaneSpatial.edges, ...shore.edges],
  sites: [...navigationGraph.sites, ...campaignPlacements.sites, ...mbaneSpatial.ports, ...shore.sites] };
export const campaignFishingCatalog: FishingCatalog = { ...fishingCatalog,
  sites: [...fishingCatalog.sites, ...mbaneSpatial.ports],
  geometries: [...fishingCatalog.geometries, ...campaignPlacements.geometries, ...mbaneSpatial.geometries] };
const campaignGeometryById = new Map(campaignFishingCatalog.geometries.map(net => [net.id, net]));

function invalid(message: string, status = 400): never {
  throw new ApiError(status === 400 ? 'INVALID_MODEL' : 'INVALID_FISHING_PLAN', message, status);
}

function object(value: unknown, allowed: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !allowed.includes(key))) invalid('Objet ou champs de pêche invalides.');
  return value as Record<string, unknown>;
}

function array(value: unknown, label: string, max: number) {
  if (!Array.isArray(value) || value.length > max) invalid(label + ' · liste hors limites (maximum ' + max + ').');
  return value as unknown[];
}

function id(value: unknown, label: string, used?: Set<string>) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(value) || used?.has(value))
    invalid(label + ' · identifiant invalide ou utilisé plusieurs fois.');
  used?.add(value);
  return value;
}

function number(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    invalid(label + ' · valeur hors limites [' + min + ', ' + max + '].');
  return value;
}

export function parseFishingRequest(value: unknown, graph = campaignNavigationGraph): FishingRequest {
  const request = object(value, ['schemaVersion', 'graphId', 'endDay', 'blockedEdges', 'boats', 'nets', 'reserves', 'allowIncomplete']);
  if (request.schemaVersion !== 1 || request.graphId !== graph.id) invalid('Version ou référentiel de pêche inconnu.');
  const endDay = number(request.endDay, 'Horizon (j)', 1e-6, guiersBudget.endDay);
  if (request.allowIncomplete !== undefined && request.allowIncomplete !== true) invalid('Horizon tronqué invalide.');
  const scheduleEnd = request.allowIncomplete ? guiersBudget.endDay : endDay;
  const knownEdges = new Set(graph.edges.map(edge => edge.id));
  const blocked = new Set<string>();
  for (const edge of array(request.blockedEdges, 'Passages bloqués', knownEdges.size)) {
    if (typeof edge !== 'string' || !knownEdges.has(edge) || blocked.has(edge))
      invalid('Passage bloqué inconnu ou répété.');
    blocked.add(edge);
  }
  const boatIds = new Set<string>();
  const tripIds = new Set<string>();
  const netIds = new Set<string>();
  const siteIds = new Set(graph.sites.map(site => site.id));
  function site(value: unknown) {
    if (typeof value !== 'string' || !siteIds.has(value)) invalid('Point de navigation inconnu.');
    return value;
  }
  let tripCount = 0;
  const boats = array(request.boats, 'Pirogues', guiersBudget.boats).map((value): FishingBoat => {
    const boat = object(value, ['id', 'ownerId', 'initialSite', 'trips']);
    const boatId = id(boat.id, 'Pirogue', boatIds);
    const trips = array(boat.trips, 'Sorties', guiersBudget.operations - tripCount).map((value): FishingTrip => {
      const row = object(value, ['id', 'netId', 'operation', 'origin', 'destination', 'timing', 'speedKmh', 'roundTrip',
        'returnSite', 'boardingSite', 'landing']);
      const tripId = id(row.id, 'Sortie', tripIds);
      const operation = fishingOperations.find(operation => row.operation === operation);
      if (!operation || typeof row.roundTrip !== 'boolean') invalid(tripId + ' · opération ou retour invalide.');
      if (row.landing !== undefined && (typeof row.landing !== 'boolean' ||
          row.landing && (operation !== 'remove' || !row.roundTrip || !row.returnSite)))
        invalid(tripId + ' · le débarquement final exige un retrait suivi d’un retour au port.');
      if (row.returnSite !== undefined && !row.roundTrip) invalid(tripId + ' · le port de retour exige un trajet avec retour.');
      if (row.boardingSite !== undefined && (operation !== 'deploy' || placementSites.has(site(row.boardingSite))))
        invalid(tripId + ' · le réembarquement exige un port et une opération de pose.');
      const time = object(row.timing, ['startDay', 'afterDeployHours']);
      if (Object.keys(time).length !== 1) invalid(tripId + ' · choisir un seul mode de programmation.');
      const timing = Object.hasOwn(time, 'startDay')
        ? { startDay: number(time.startDay, 'Départ (j)', 0, scheduleEnd) }
        : { afterDeployHours: number(time.afterDeployHours, 'Délai après la pose (h)', 1e-8, scheduleEnd * 24) };
      return { id: tripId, operation, timing, origin: site(row.origin), destination: site(row.destination),
        netId: id(row.netId, 'Filet'), speedKmh: number(row.speedKmh, 'Vitesse (km/h)', 0.01, 100),
        roundTrip: row.roundTrip, ...(row.returnSite !== undefined ? { returnSite: site(row.returnSite) } : {}),
        ...(row.landing === undefined ? {} : { landing: row.landing }),
        ...(row.boardingSite !== undefined ? { boardingSite: site(row.boardingSite) } : {}) };
    });
    tripCount += trips.length;
    return { id: boatId, ownerId: id(boat.ownerId, 'Unité de pêche'), initialSite: site(boat.initialSite), trips };
  });
  if (!boats.length) invalid('Au moins une pirogue est attendue.');
  const nets = array(request.nets, 'Filets', guiersBudget.nets).map((value): FishingNet => {
    const row = object(value, ['id', 'boatId', 'geometryId', 'declaredLengthKm', 'desiredImmersionHours', 'meshMm']);
    const boatId = id(row.boatId, 'Pirogue associée');
    if (!boatIds.has(boatId)) invalid('Pirogue associée au filet inconnue.');
    return { id: id(row.id, 'Filet', netIds), boatId, geometryId: id(row.geometryId, 'Géométrie'),
      declaredLengthKm: number(row.declaredLengthKm, 'Longueur déclarée (km)', 1e-9, 100),
      desiredImmersionHours: number(row.desiredImmersionHours, 'Immersion souhaitée (h)', 1e-8, guiersBudget.endDay * 24),
      ...(Object.hasOwn(row, 'meshMm') ? { meshMm: number(row.meshMm, 'Maille (mm)', 1e-6, 10000) } : {}) };
  });
  boats.sort((a, b) => a.id < b.id ? -1 : 1);
  nets.sort((a, b) => a.id < b.id ? -1 : 1);
  const reserves = parseReserves(request.reserves);
  return { schemaVersion: 1, graphId: graph.id, endDay, blockedEdges: [...blocked], boats, nets,
    ...(request.allowIncomplete === true ? { allowIncomplete: true } : {}),
    ...(reserves ? { reserves } : {}) };
}

export class FishingPlanConflict extends ApiError {
  constructor(readonly conflict: CampaignConflict) {
    super(conflict.code === 'DESTINATION_UNREACHABLE' ? conflict.code : 'INVALID_FISHING_PLAN', conflict.message, 422);
  }
}

export function planFishing(request: FishingRequest, graph: NavigationGraph = campaignNavigationGraph,
  catalog = campaignFishingCatalog, candidate?: { router: ReturnType<typeof mobilityRouter>; reserves?: ReserveManager;
    availableDay: number; finalCycle: boolean }, adaptive = false, sharedRouter?: ReturnType<typeof mobilityRouter>) {
  const started = performance.now();
  const router = candidate?.router ?? sharedRouter ?? mobilityRouter(graph, request.blockedEdges);
  const reserves = candidate ? candidate.reserves : request.reserves && new ReserveManager(request.reserves, graph, request.endDay);
  const experimentalIds = new Set<string>();
  const geometryById = catalog === campaignFishingCatalog ? campaignGeometryById : new Map(catalog.geometries.map(net => [net.id, net]));
  const check: ReserveManager['assert'] = (reason, context, ids, from, to, includeEnd, navigation) => {
    reserves?.assert(reason, context, ids, from, to, includeEnd, navigation);
    if (reserves?.experimental && !navigation) for (const row of reserves.matching(ids, from, to, includeEnd))
      if (isExperimentalReserve(row)) experimentalIds.add(row.id);
  };
  const nets = new Map(request.nets.map((net, index) => {
    const geometry = geometryById.get(net.geometryId);
    if (!geometry) invalid(net.id + ' · géométrie de filet inconnue du catalogue.', 422);
    if (Math.abs(geometry.lengthKm - net.declaredLengthKm) * 1000 > fishingLimits.lengthToleranceM)
      invalid(net.id + ' · longueur déclarée différente de la longueur géométrique.', 422);
    const cells = [...new Set(geometry.portions.filter(portion => portion.lengthKm > 0).map(portion => portion.cellId))];
    return [net.id, { net, index, geometry, cells, deployedAt: undefined as number | undefined,
      deployment: undefined as FishingTrip | undefined, previousDay: -1 }];
  }));
  const commands: BoatCommand[] = [];
  const routes: TripRoute[] = [];
  const operations: { trip: FishingTrip; net: number; operation: number }[] = [];
  const schedule: CampaignOperation[] = [];
  const stageLimit = Math.min(guiersBudget.navigationStages, guiersBudget.navigationModels -
    request.nets.length - request.boats.reduce((sum, boat) => sum + boat.trips.length, 0));
  let stages = 0;
  for (const boat of request.boats) {
    let lastSite = boat.initialSite;
    let availableDay = candidate?.availableDay ?? 0;
    for (const [operationIndex, trip] of boat.trips.entries()) {
      const entry = nets.get(trip.netId);
      if (!entry || entry.net.boatId !== boat.id) invalid(trip.id + ' · filet inconnu ou associé à une autre pirogue.', 422);
      if (lastSite !== trip.origin || trip.destination !== entry.geometry.siteId)
        invalid(trip.id + ' · point de départ discontinu ou arrivée incompatible avec le filet.', 422);
      const { positions, route, adjacent } = router;
      const from = positions.get(trip.origin)!;
      const to = positions.get(trip.destination)!;
      const boarding = trip.boardingSite ? positions.get(trip.boardingSite)! : from;
      const context = { boatId: boat.id, tripId: trip.id, netId: trip.netId, operation: trip.operation, siteId: trip.destination };
      const reject = (details: Omit<CampaignConflict, 'category' | 'boatId' | 'tripId' | 'operation'>): never => {
        throw new FishingPlanConflict({ ...context, geometryId: entry.geometry.id, operationIndex, category: 'physical',
          ...(candidate && { previousOperations: [...schedule] }), ...details });
      };
      const findRoute = (origin: string, destination: string, leg: string) => {
        try { return route(origin, destination, boat.id); }
        catch (error) {
          if (!(error instanceof ApiError) || error.code !== 'DESTINATION_UNREACHABLE') throw error;
          return reject({ code: 'DESTINATION_UNREACHABLE', message: `${trip.id} · ${leg} inaccessible (${origin} → ${destination}).` });
        }
      };
      let repositioning = findRoute(from, boarding, 'Réembarquement');
      let out = findRoute(boarding, to, 'Destination');
      const landing = router.positions.get(trip.returnSite ?? trip.origin)!;
      let back = trip.roundTrip ? findRoute(to, landing, 'Retour au port') : [];
      const travel = (start: number, steps: typeof out) => steps.reduce((day, step) =>
        day + segmentDays(step.edge.lengthM, trip.speedKmh), start);
      const active = entry.deployedAt !== undefined;
      if (active === (trip.operation === 'deploy'))
        invalid(trip.id + ' · opération incompatible avec la phase du filet.', 422);
      const departure = (duration: number) => 'startDay' in trip.timing ? trip.timing.startDay :
        (entry.deployedAt ?? NaN) + trip.timing.afterDeployHours / 24 - duration;
      let start = departure(travel(travel(0, repositioning), out));
      let boardingDay = travel(start, repositioning);
      let arrival = travel(boardingDay, out);
      let finish = travel(arrival, back);
      let detour = false;
      if (reserves?.restrictsNavigation) {
        if (boarding !== from) {
          if (!('startDay' in trip.timing)) invalid(trip.id + ' · réembarquement avec départ absolu requis.', 422);
          const transfer = reserves.leg(context, adjacent, from, boarding, repositioning, trip.speedKmh, () => start, !candidate);
          ({ arrival: boardingDay, steps: repositioning } = transfer);
          const leg = reserves.leg(context, adjacent, boarding, to, out, trip.speedKmh, () => boardingDay, !candidate);
          ({ arrival, steps: out } = leg);
          detour = !!(transfer.detour || leg.detour);
        } else {
          const leg = reserves.leg(context, adjacent, from, to, out, trip.speedKmh, departure, !candidate);
          ({ start, arrival, steps: out } = leg);
          detour = !!leg.detour;
        }
        if (!adaptive && start >= availableDay) reserves.presence({ ...context, siteId: trip.origin }, from, availableDay, start);
        if (trip.roundTrip) {
          const returning = reserves.leg({ ...context, siteId: trip.returnSite ?? trip.origin },
            adjacent, to, landing, back, trip.speedKmh, () => arrival, !candidate);
          back = returning.steps;
          finish = returning.arrival;
          detour ||= !!returning.detour;
        } else {
          finish = arrival;
        }
      }
      const distance = (steps: typeof out) => steps.reduce((sum, step) => sum + step.edge.lengthM / 1000, 0);
      const navigation = { availableDay, boardingDay, origin: trip.origin, boarding: trip.boardingSite ?? trip.origin,
        destination: trip.destination, arrivalSite: trip.roundTrip ? trip.returnSite ?? trip.origin : trip.destination,
        repositionKm: distance(repositioning), outboundKm: distance(out), returnKm: distance(back) };
      out = [...repositioning, ...out];
      const timing: CampaignOperation = { tripId: trip.id, kind: trip.operation, departureDay: start,
        operationDay: arrival, finishDay: finish, distanceKm: distance([...out, ...back]), navigation,
        ...(detour && { alternativeRoute: true as const }) };
      stages += out.length + back.length;
      if (stages > stageLimit) throw new ApiError('COMPUTATION_LIMIT',
        `Budget de modèles natifs dépassé au trajet ${trip.id} : ${stages} étapes nautiques, maximum ${stageLimit}.`, 422);
      const temporal = (code: CampaignConflict['code'], message: string, requested: number, required: number) =>
        reject({ code, message: `${trip.id} · ${message}`, requested, required, difference: Math.abs(required - requested), unit: 'day', timing });
      if (!Number.isFinite(start) || ('startDay' in trip.timing && start < 0))
        reject({ code: 'INVALID_DEPARTURE', message: `${trip.id} · heure de départ invalide.`, ...(Number.isFinite(start) ? {
          requested: start, required: 0, difference: -start, unit: 'day' as const,
        } : {}) });
      if (start < availableDay || arrival <= entry.previousDay + fishingLimits.dateToleranceDay) {
        if (trip.operation === 'deploy') temporal('BOAT_UNAVAILABLE', 'Pirogue indisponible au départ demandé.', start, availableDay);
        const [code, message] = trip.operation === 'remove'
          ? ['REMOVE_TOO_SOON', schedule.at(-1)?.kind === 'haul' ? 'Retrait trop rapproché de la dernière relève.' : 'Retrait trop rapproché de la pose.'] as const
          : schedule.at(-1)?.kind === 'haul' ? ['HAULS_TOO_CLOSE', 'Relèves successives trop rapprochées.'] as const
            : ['HAUL_TOO_SOON', 'Première relève trop rapprochée de la pose.'] as const;
        temporal(code, message, arrival, Math.max(availableDay + (arrival - start), entry.previousDay + fishingLimits.dateToleranceDay));
      }
      const end = request.allowIncomplete ? guiersBudget.endDay : request.endDay;
      if (finish > end) temporal('HORIZON_TOO_SHORT', 'Fin du trajet après l’horizon.', end, finish);
      if (reserves) {
        if (arrival <= request.endDay && (trip.operation === 'deploy' || adaptive && trip.operation === 'haul'))
          for (const rule of reserves.geometricFishing('net-operation', context, entry.geometry.portions, arrival, arrival, true))
            if (isExperimentalReserve(rule)) experimentalIds.add(rule.id);
        if (trip.operation !== 'remove') {
          check('destination', context, [reserves.cell(to)], arrival, arrival, true);
          check('net-operation', context, entry.cells, arrival, arrival, true);
        } else {
          check('net-immersion', context, entry.cells, entry.deployedAt!, arrival, false);
          reserves.assert('net-operation', context, entry.cells, arrival, arrival, true, true);
        }
      }
      if (trip.operation === 'deploy') {
        entry.deployedAt = arrival;
        entry.deployment = trip;
      }
      if (trip.operation === 'remove') {
        entry.deployedAt = undefined;
        entry.deployment = undefined;
      }
      entry.previousDay = arrival;
      lastSite = trip.roundTrip ? trip.returnSite ?? trip.origin : trip.destination;
      availableDay = finish;
      commands.push({ id: boat.id, origin: trip.origin, destination: trip.destination, startDay: start,
        speedKmh: trip.speedKmh, roundTrip: trip.roundTrip, waitDay: 0 });
      operations.push({ trip, net: entry.index, operation: fishingOperations.indexOf(trip.operation) });
      routes.push({ outbound: out, returning: back });
      schedule.push(timing);
    }
    if (!adaptive && availableDay <= request.endDay && (!candidate || candidate.finalCycle))
      reserves?.presence({ boatId: boat.id, siteId: lastSite }, router.positions.get(lastSite)!, availableDay, request.endDay);
  }
  for (const { net, cells, deployedAt, deployment } of nets.values()) {
    if (reserves && deployment && deployedAt !== undefined)
      check('net-immersion', { boatId: net.boatId, tripId: deployment.id, netId: net.id, operation: 'deploy' },
        cells, deployedAt, request.endDay, true);
  }
  const mobility = planMobility({ schemaVersion: 1, graphId: request.graphId, endDay: request.endDay,
    blockedEdges: request.blockedEdges, boats: commands }, router, stageLimit,
    reserves || operations.some(({ trip }) => trip.returnSite || trip.boardingSite) ? routes : undefined,
    request.allowIncomplete === true);
  const pressure = !candidate && reserves ? reserves.nativePressure() : undefined;
  const nativeRequest = { schemaVersion: 1, endDay: request.endDay, netCount: request.nets.length,
    ...(request.allowIncomplete ? { allowIncomplete: true } : {}),
    ...(pressure ? { reservePressure: pressure } : {}),
    trips: mobility.nativeRequest.boats.map((command, i) => ({ ...command, net: operations[i]!.net,
      operation: operations[i]!.operation, arrivalStage: mobility.trips[i]!.outboundCount })) };
  const bytes = Buffer.byteLength(JSON.stringify(nativeRequest));
  checkGuiersBudget('octets de configuration native de pêche', bytes, guiersBudget.nativeBytes, 'GUIERS_NATIVE_BYTES');
  const compliance = reserves?.experimental ? { regulatory: experimentalIds.size ? 'incompatible' as const : 'compliant' as const,
    experimentalReserveIds: [...experimentalIds].sort() } : undefined;
  return { request, nets, operations, mobility, nativeRequest, reserves, compliance, schedule, routes, adaptive,
    preparationMs: performance.now() - started };
}

interface Contributions {
  history: EffortChange[];
  lengths: Map<string, number>;
}

function createEffort(events: NetEvent[], nets: ReadonlyMap<string, { geometry: NetGeometry }>) {
  const make = (): Contributions => ({ history: [], lengths: new Map() });
  const lake = make();
  const unassigned = make();
  const cells = new Map<string, Contributions>();
  const zones = new Map<string, Contributions>();
  function get(groups: typeof cells, key: string) {
    let group = groups.get(key);
    if (!group) {
      group = make();
      groups.set(key, group);
    }
    return group;
  }
  const lengthsByGeometry = new Map<string, Map<string, number>>();
  for (const { geometry } of nets.values()) {
    if (lengthsByGeometry.has(geometry.id)) continue;
    const lengths = new Map<string, number>();
    for (const portion of geometry.portions) {
      if (portion.cellId) lengths.set(portion.cellId, (lengths.get(portion.cellId) ?? 0) + portion.lengthKm);
    }
    lengthsByGeometry.set(geometry.id, lengths);
  }
  let cursor = 0;
  while (cursor < events.length) {
    const day = events[cursor]!.day;
    const changed = new Map<Contributions, Pick<EffortChange, 'activated' | 'deactivated'>>();
    while (cursor < events.length && events[cursor]!.day === day) {
      const event = events[cursor++]!;
      if (event.kind === 'haul') continue;
      const { geometry } = nets.get(event.netId)!;
      function update(group: Contributions, length: number) {
        let changes = changed.get(group);
        if (!changes) {
          changes = { activated: [], deactivated: [] };
          changed.set(group, changes);
        }
        if (event.kind === 'deploy') {
          if (group.lengths.has(event.netId)) throw new Error('Contribution de filet déjà active.');
          group.lengths.set(event.netId, length);
          changes.activated.push(event.netId);
        } else {
          if (!group.lengths.delete(event.netId)) throw new Error('Contribution de filet inactive.');
          changes.deactivated.push(event.netId);
        }
      }
      update(lake, geometry.lengthKm);
      update(get(zones, geometry.zoneId), geometry.lengthKm);
      if (geometry.unassignedKm > 0) update(unassigned, geometry.unassignedKm);
      for (const [cellId, length] of lengthsByGeometry.get(geometry.id)!) update(get(cells, cellId), length);
    }
    for (const [group, changes] of changed) {
      const previous = effortAt(group.history, day);
      const afterKm = [...group.lengths.values()].reduce((sum, length) => sum + length, 0);
      group.history.push({ day, beforeKm: previous.activeKm, afterKm, cumulativeKmDays: previous.cumulativeKmDays, ...changes });
    }
  }
  return { activeUnit: 'km' as const, cumulativeUnit: 'km·h' as const, lake: lake.history,
    unassigned: unassigned.history, cells: Object.fromEntries([...cells].map(([key, group]) => [key, group.history])),
    zones: Object.fromEntries([...zones].map(([key, group]) => [key, group.history])) };
}

function readFishingPressure(nets: NetResult[], plan: ReturnType<typeof planFishing>, effort: FishingResult['effort']): FishingPressure {
  const manager = plan.reserves!;
  const { endDay } = plan.request;
  const blank = (): PressureEffort => ({ nominalKmHours: 0, effectiveKmHours: 0, avoidedKmHours: 0 });
  const cells = new Map<string, PressureEffort>(), zones = new Map<string, PressureEffort>();
  const byNet = new Map(nets.map(net => [net.id, blank()]));
  const boats = new Map(plan.request.boats.map(boat => [boat.id, blank()]));
  const reserves = new Map(manager.result.configuration.reserves.map(row => [row.id, blank()]));
  const total = blank(), union = blank();
  const boundaries = manager.result.boundaryDays;
  const deltas = new Map<number, number>();
  const delta = (day: number, value: number) => deltas.set(day, (deltas.get(day) ?? 0) + value);
  let finalActiveKm = 0;
  function group(groups: Map<string, PressureEffort>, key: string) {
    if (!groups.has(key)) groups.set(key, blank());
    return groups.get(key)!;
  }
  function add(result: PressureEffort, nominal: number, coefficient: number) {
    result.nominalKmHours += nominal;
    result.effectiveKmHours += nominal * coefficient;
    result.avoidedKmHours += nominal * (1 - coefficient);
  }
  for (const net of nets) {
    const { geometry } = plan.nets.get(net.id)!;
    const zone = group(zones, geometry.zoneId);
    for (const portion of geometry.portions) {
      const cell = portion.cellId && group(cells, portion.cellId);
      for (const { lengthKm, covering } of manager.pieces(portion)) for (const { fromDay, toDay } of net.immersions) {
        if (manager.geographic.length && toDay === null && fromDay <= endDay)
          finalActiveKm += lengthKm * reservePressure(covering, endDay);
        const end = toDay ?? endDay;
        const dates = [fromDay, ...(covering.length ? boundaries.filter(day => day > fromDay && day < end) : []), end];
        for (let i = 1; i < dates.length; ++i) {
          const day = dates[i - 1]!;
          const nominal = (dates[i]! - day) * 24 * lengthKm;
          const coefficient = reservePressure(covering, day);
          for (const result of [total, zone, byNet.get(net.id)!, boats.get(net.boatId)!]) add(result, nominal, coefficient);
          if (cell) add(cell, nominal, coefficient);
          const active = covering.filter(row => reserveState(row, day) === 'active');
          if (active.length) add(union, nominal, coefficient);
          for (const row of active) add(reserves.get(row.id)!, nominal, coefficient);
          if (manager.geographic.length && dates[i]! > day) {
            delta(day, lengthKm * coefficient);
            delta(dates[i]!, -lengthKm * coefficient);
          }
        }
      }
    }
  }
  const populations = Object.entries(effort.cells);
  const dates = [...new Set([...boundaries, ...effort.lake.map(change => change.day),
    ...(manager.geographic.length ? [endDay] : [])])].sort((a, b) => a - b);
  let cumulativeKmHours = 0, previousDay = 0, previousKm = 0;
  const lake = dates.map(day => {
    cumulativeKmHours += 24 * (day - previousDay) * previousKm;
    const activeKm = manager.geographic.length ? day === endDay ? finalActiveKm : Math.max(0, previousKm + (deltas.get(day) ?? 0)) :
      populations.reduce((sum, [cell, history]) =>
        sum + effortAt(history, day).activeKm * manager.pressure(cell, day), effortAt(effort.unassigned, day).activeKm);
    previousKm = activeKm;
    previousDay = day;
    return { day, activeKm, cumulativeKmHours };
  });
  return { schemaVersion: 1, source: 'native-net-events-and-reserve-boundaries', total, union, lake,
    cells: Object.fromEntries(cells), zones: Object.fromEntries(zones), nets: Object.fromEntries(byNet),
    boats: Object.fromEntries(boats), reserves: Object.fromEntries(reserves) };
}

export function readFishingResult(value: unknown, plan: ReturnType<typeof planFishing>,
  executed?: ReadonlySet<number>): Omit<FishingResult, 'runId'> {
  const { request, mobility, operations } = plan;
  if (request.reserves?.schemaVersion === 2 && (value as { pressureVersion?: unknown } | null)?.pressureVersion !== 1)
    throw new ApiError('RUNNER_INCOMPATIBLE', 'Le moteur local doit prendre en charge les calendriers de réserve 11E.', 503);
  const navigation = readMobilityResult(value, mobility, { nets: request.nets.length, operations: operations.length,
    ...(executed ? { executed } : {}) });
  const active = operations.filter((_, i) => (!executed || executed.has(i)) &&
    (!request.allowIncomplete || plan.schedule[i]!.departureDay <= request.endDay));
  const rows = (value as Record<string, unknown>).netEmissions;
  const arrivals = active.flatMap(({ trip, net, operation }, i) => {
    const arrival = navigation.boats[i]!.events.find(event => event.kind === 'arrival');
    return arrival ? [{ trip, net, operation, arrival }] : [];
  }).sort((a, b) => a.arrival.day - b.arrival.day || a.net - b.net);
  if (!Array.isArray(rows) || rows.length !== arrivals.length) throw new Error('Chronologie native des filets incomplète.');
  const pirogues = new Map(request.boats.map(boat => [boat.id, boat]));
  const nativeIds = new Set(navigation.boats.flatMap(boat => boat.events.map(event => event.nativeId)));
  const nets: NetResult[] = request.nets.map(net => ({
    ...net, ownerId: pirogues.get(net.boatId)!.ownerId, gear: 'fixed-net', events: [], immersions: [],
    immersionHours: 0, cumulativeKmHours: 0,
  }));
  const nativeNetIds = new Map<number, string>();
  const phase: Record<FishingTrip['operation'], NetPhase> = { deploy: 'active', haul: 'retained', remove: 'removed' };
  const events = rows.map((row, i): NetEvent => {
    const { trip, net: index, operation, arrival } = arrivals[i]!;
    if (!Array.isArray(row) || row.length !== 4) throw new Error('Émission native de filet invalide.');
    const [day, netIndex, port, nativeId] = row as [number, number, number, string];
    const existing = nativeNetIds.get(index);
    if (day !== arrival.day || netIndex !== index || port !== operation ||
        typeof nativeId !== 'string' || !/^[1-9][0-9]{0,19}$/.test(nativeId) ||
        (existing ? existing !== nativeId : nativeIds.has(nativeId))) throw new Error('Émission de filet sans arrivée causale.');
    nativeNetIds.set(index, nativeId);
    nativeIds.add(nativeId);
    const net = nets[index]!;
    const event: NetEvent = { day, boatId: net.boatId, netId: net.id, tripId: trip.id, siteId: trip.destination,
      geometryId: net.geometryId, kind: trip.operation, before: net.events.at(-1)?.after ?? 'undeployed',
      after: phase[trip.operation], arrivalNativeId: arrival.nativeId, nativeId, nativePort: port };
    net.events.push(event);
    if (event.kind === 'deploy') net.immersions.push({ fromDay: day, toDay: null, deploymentTripId: trip.id });
    if (event.kind === 'remove') net.immersions.at(-1)!.toDay = day;
    return event;
  });
  const effortStart = performance.now();
  const tripEffort = new Map<string, number>();
  for (const net of nets) {
    const length = plan.nets.get(net.id)!.geometry.lengthKm;
    const final = netAt(net, request.endDay, length);
    net.immersionHours = final.immersionHours;
    net.cumulativeKmHours = final.cumulativeKmHours;
    for (const interval of net.immersions) tripEffort.set(interval.deploymentTripId,
      24 * length * ((interval.toDay ?? request.endDay) - interval.fromDay));
  }
  const boatTrips = new Map(request.boats.map(boat => [boat.id, [] as FishingResult['boats'][number]['trips']]));
  active.forEach(({ trip }, i) => {
    const motion = navigation.boats[i]!;
    boatTrips.get(motion.id)!.push({ ...motion, tripId: trip.id, netId: trip.netId, operation: trip.operation,
      ...(trip.landing === undefined ? {} : { landing: trip.landing }),
      ...(trip.returnSite ? { returnSite: trip.returnSite } : {}),
      navigationHours: 24 * motion.segments.reduce((sum, segment) => sum + (Math.min(segment.toDay, request.endDay) - segment.fromDay), 0),
      cumulativeKmHours: tripEffort.get(trip.id) ?? 0 });
  });
  const effort = createEffort(events, plan.nets);
  return { schemaVersion: 1, graphId: request.graphId, endDay: request.endDay, source: 'irritator-native',
    ...(plan.reserves ? { reserves: { ...plan.reserves.result, ...(plan.compliance ? { compliance: plan.compliance } : {}) }, configuration: request } : {}),
    ...(plan.reserves?.experimental ? { pressure: readFishingPressure(nets, plan, effort) } : {}),
    observation: 'constant-queue-hsm-output-watch', effortSource: 'exact-integration-between-native-events',
    geometries: [...new Map([...plan.nets.values()].map(({ geometry }) => [geometry.id, geometry])).values()],
    boats: request.boats.map(({ id, ownerId, initialSite }) => {
      const trips = boatTrips.get(id)!;
      return { id, ownerId, initialSite, trips,
        navigationHours: trips.reduce((sum, trip) => sum + trip.navigationHours, 0),
        distanceKm: trips.reduce((sum, trip) => sum + trip.lengthM, 0) / 1000,
        cumulativeKmHours: trips.reduce((sum, trip) => sum + trip.cumulativeKmHours, 0) };
    }),
    nets, events, effort, diagnostics: { ...navigation.diagnostics, nativeEmissions: navigation.diagnostics.nativeEmissions + events.length,
      preparationMs: plan.preparationMs, effortMs: performance.now() - effortStart } };
}
