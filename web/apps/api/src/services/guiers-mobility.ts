import { performance } from 'node:perf_hooks';
import graphAsset from '../../../../packages/contracts/guiers-navigation.json' with { type: 'json' };
import { ApiError } from '../../../../packages/contracts/index.js';
import {
  navigationIndex, segmentDays, shortestRoute,
  type BoatCommand, type BoatResult, type MobilityEvent, type MobilityPhase, type MobilityRequest,
  type MobilityResult, type MobilitySegment, type NavigationGraph, type RouteStep,
} from '../../../../packages/contracts/guiers-mobility.js';
import { parseReserves, ReserveManager } from './guiers-reserves.js';
import { checkGuiersBudget, guiersBudget } from './guiers-budget.js';

// The build_navigation.py qualification checks the generated coordinates and tuples.
export const navigationGraph = graphAsset as unknown as NavigationGraph;
const sites = new Map(navigationGraph.sites.map(site => [site.id, site]));
const edges = new Set(navigationGraph.edges.map(edge => edge.id));
const dateTolerance = 1e-12;

function invalid(message: string): never {
  throw new ApiError('INVALID_MODEL', message, 400);
}

function fields(value: unknown, keys: string[], optional: string[] = []) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Objet de mobilité attendu.');
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some(key => !keys.includes(key) && !optional.includes(key)) ||
      keys.some(key => !Object.hasOwn(record, key)))
    invalid('Champs de mobilité inconnus ou manquants.');
  return record;
}

function scalar(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    invalid(`${label} hors des limites [${min}, ${max}].`);
  return value;
}

export function parseMobilityRequest(value: unknown): MobilityRequest {
  const payload = fields(value, ['schemaVersion', 'graphId', 'endDay', 'blockedEdges', 'boats'], ['reserves']);
  if (payload.schemaVersion !== 1 || payload.graphId !== navigationGraph.id)
    invalid('Version ou référentiel de navigation inconnu.');
  const endDay = scalar(payload.endDay, 'Horizon (j)', 1e-6, guiersBudget.endDay);
  if (!Array.isArray(payload.blockedEdges) || payload.blockedEdges.length > edges.size)
    invalid('Liste des passages bloqués invalide.');
  const blocked = new Set<string>();
  for (const id of payload.blockedEdges) {
    if (typeof id !== 'string' || !edges.has(id) || blocked.has(id)) invalid('Passage bloqué inconnu ou répété.');
    blocked.add(id);
  }
  if (!Array.isArray(payload.boats) || !payload.boats.length) invalid('Au moins une pirogue est attendue.');
  checkGuiersBudget('pirogues', payload.boats.length, guiersBudget.boats, 'GUIERS_BOATS');
  const ids = new Set<string>();
  const boats = payload.boats.map((value): BoatCommand => {
    const boat = fields(value, ['id', 'origin', 'destination', 'startDay', 'speedKmh', 'waitDay', 'roundTrip']);
    const { id, origin, destination, roundTrip } = boat;
    if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(id) || ids.has(id))
      invalid('Identifiant de pirogue invalide ou répété.');
    ids.add(id);
    if (typeof origin !== 'string' || !sites.has(origin) || typeof destination !== 'string' || !sites.has(destination))
      invalid(`${id} · point de départ ou destination inconnue.`);
    if (typeof roundTrip !== 'boolean') invalid(`${id} · aller-retour invalide.`);
    const waitDay = scalar(boat.waitDay, 'Attente (j)', 0, endDay);
    if (waitDay > 0 && waitDay < dateTolerance) invalid(`${id} · attente positive trop courte.`);
    return {
      id, origin, destination, roundTrip, waitDay,
      startDay: scalar(boat.startDay, 'Départ (j)', 0, endDay),
      speedKmh: scalar(boat.speedKmh, 'Vitesse (km/h)', 0.01, 100),
    };
  });
  boats.sort((a, b) => a.id < b.id ? -1 : 1);
  const reserves = parseReserves(payload.reserves);
  return { schemaVersion: 1, graphId: navigationGraph.id, endDay, blockedEdges: [...blocked], boats,
    ...(reserves ? { reserves } : {}) };
}

type Stage = { step: RouteStep; returning: boolean } | { waitDay: number };
type Trip = { boat: BoatCommand; origin: string; stages: Stage[]; outboundCount: number };

export function mobilityRouter(graph: NavigationGraph, blocked: string[]) {
  const adjacent = navigationIndex(graph, new Set(blocked));
  const positions = new Map(graph.sites.map(site => [site.id, site.nodeId]));
  const routes = new Map<string, RouteStep[] | undefined>();
  function findRoute(from: string, to: string) {
    const key = from + '/' + to;
    if (!routes.has(key)) routes.set(key, shortestRoute(adjacent, from, to));
    return routes.get(key);
  }
  function route(from: string, to: string, boat: string) {
    const found = findRoute(from, to);
    if (!found) throw new ApiError('DESTINATION_UNREACHABLE', `${boat} · aucun passage accessible pour ce trajet.`, 422);
    return found;
  }
  return { positions, findRoute, route, adjacent };
}

export type TripRoute = { outbound: RouteStep[]; returning: RouteStep[] };

export function planMobility(request: MobilityRequest,
  router?: ReturnType<typeof mobilityRouter>,
  stageLimit = Math.min(guiersBudget.navigationStages, guiersBudget.navigationModels - request.boats.length),
  selectedRoutes?: TripRoute[], allowIncomplete = false) {
  const started = performance.now();
  const { positions, route, adjacent } = router ?? mobilityRouter(navigationGraph, request.blockedEdges);
  const reserves = request.reserves && new ReserveManager(request.reserves, navigationGraph, request.endDay);
  let count = 0;
  const trips = request.boats.map((boat, i): Trip => {
    const origin = positions.get(boat.origin)!;
    const destination = positions.get(boat.destination)!;
    let outbound = selectedRoutes?.[i]?.outbound ?? route(origin, destination, boat.id);
    let returning = selectedRoutes?.[i]?.returning ?? (boat.roundTrip ? route(destination, origin, boat.id) : []);
    if (reserves?.restrictsNavigation) {
      const context = { boatId: boat.id, siteId: boat.destination };
      reserves.presence({ ...context, siteId: boat.origin }, origin, 0, boat.startDay);
      const leg = reserves.leg(context, adjacent, origin, destination, outbound, boat.speedKmh, () => boat.startDay);
      outbound = leg.steps;
      if (boat.roundTrip) {
        const resume = leg.arrival + boat.waitDay;
        reserves.presence(context, destination, leg.arrival, resume);
        const back = reserves.leg(context, adjacent, destination, origin, returning, boat.speedKmh, () => resume);
        returning = back.steps;
        if (back.arrival <= request.endDay)
          reserves.presence({ ...context, siteId: boat.origin }, origin, back.arrival, request.endDay);
      } else if (leg.arrival <= request.endDay) {
        reserves.presence(context, destination, leg.arrival, request.endDay);
      }
    }
    const stages: Stage[] = outbound.map(step => ({ step, returning: false }));
    if (boat.waitDay > 0) stages.push({ waitDay: boat.waitDay });
    stages.push(...returning.map(step => ({ step, returning: true })));
    count += stages.length;
    checkGuiersBudget('segments et attentes', count, stageLimit, 'GUIERS_NAVIGATION_STAGES / GUIERS_NAVIGATION_MODELS');
    return { boat, origin, stages, outboundCount: outbound.length };
  });
  const nativeRequest = {
    schemaVersion: 1, endDay: request.endDay,
    boats: trips.map(({ boat, stages }) => {
      let day = boat.startDay;
      const inputs = stages.map(stage => {
        const delay = 'step' in stage ? segmentDays(stage.step.edge.lengthM, boat.speedKmh) : stage.waitDay;
        const next = day + delay;
        if (next <= day || next > (allowIncomplete ? guiersBudget.endDay : request.endDay))
          invalid(`${boat.id} · trajet en dehors de l’horizon.`);
        day = next;
        return 'step' in stage ? { lengthM: stage.step.edge.lengthM } : { waitDay: stage.waitDay };
      });
      return { startDay: boat.startDay, speedKmh: boat.speedKmh, stages: inputs };
    }),
  };
  checkGuiersBudget('octets de configuration de mobilité', Buffer.byteLength(JSON.stringify(nativeRequest)),
    guiersBudget.nativeBytes, 'GUIERS_NATIVE_BYTES');
  return { request, trips, nativeRequest, reserves: reserves?.result, preciseDates: Boolean(reserves || selectedRoutes), allowIncomplete,
    count: count + trips.length, routingMs: performance.now() - started };
}

type Emission = { day: number; nativeId: string };

function stageDelay(stage: Stage, speedKmh: number) {
  return 'waitDay' in stage ? stage.waitDay : segmentDays(stage.step.edge.lengthM, speedKmh);
}

function boatResult(trip: Trip, emissions: Emission[], horizon: number): BoatResult {
  const { boat, stages, origin, outboundCount } = trip;
  let nodeId = origin;
  let phase: MobilityPhase = 'idle';
  let distanceM = 0;
  const segments: MobilitySegment[] = [];
  const events: MobilityEvent[] = [];
  function event(mark: Emission, kind: MobilityEvent['kind'], after: MobilityPhase, segment?: number) {
    events.push({ ...mark, kind, before: phase, after, nodeId, distanceM,
      ...(segment === undefined ? {} : { segment }) });
    phase = after;
  }
  event(emissions[0]!, 'departure', 'departure');
  for (let i = 0; i < emissions.length; i++) {
    const mark = emissions[i]!;
    if (i === outboundCount) event(mark, 'arrival', 'arrived');
    const stage = stages[i];
    if (boat.roundTrip && i === outboundCount + (boat.waitDay > 0 ? 1 : 0)) event(mark, 'return', 'returning');
    if (!stage) {
      event(mark, 'finish', 'finished');
      break;
    }
    if ('waitDay' in stage) {
      event(mark, 'wait', 'waiting');
      continue;
    }
    const { step, returning } = stage;
    const segment = segments.length;
    event(mark, 'enter', returning ? 'returning' : 'outbound', segment);
    const next = emissions[i + 1];
    const toDay = next?.day ?? mark.day + stageDelay(stage, boat.speedKmh);
    segments.push({ edgeId: step.edge.id, reversed: step.reversed, fromDay: mark.day, toDay,
      fromM: distanceM, toM: distanceM + step.edge.lengthM });
    if (!next) {
      distanceM += step.edge.lengthM * (horizon - mark.day) / (toDay - mark.day);
      break;
    }
    distanceM += step.edge.lengthM;
    nodeId = step.to;
    event(next, 'exit', phase, segment);
  }
  const completed = emissions.length === stages.length + 1;
  const finishDay = stages.slice(emissions.length - 1).reduce((day, stage) =>
    day + stageDelay(stage, boat.speedKmh), emissions.at(-1)!.day);
  return { ...boat, lengthM: distanceM, finishDay, ...(completed ? {} : { completed: false }), events, segments };
}

export function readMobilityResult(value: unknown, plan: ReturnType<typeof planMobility>,
  fishing?: { nets: number; operations: number; executed?: ReadonlySet<number> }): Omit<MobilityResult, 'runId'> {
  const native = value as Record<string, unknown> | null;
  function measurement(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  }
  if (!native || native.schemaVersion !== 1 || native.source !== 'irritator-native' ||
      native.observation !== (fishing ? 'constant-queue-hsm-output-watch' : 'constant-queue-output-watch') ||
      native.nativeModels !== plan.count + (fishing?.nets ?? 0) ||
      !Array.isArray(native.emissions) || (!plan.allowIncomplete && fishing?.executed === undefined && native.emissions.length !== plan.count) ||
      !measurement(native.nativeSteps) || !Number.isInteger(native.nativeSteps) ||
      native.nativeSteps < (native.emissions.length > 0 ? 1 : 0) || native.nativeSteps > plan.count + (fishing?.operations ?? 0) ||
      !measurement(native.nativeMs) || !measurement(native.collectionMs) ||
      native.collectionMs > native.nativeMs) throw new Error('Résultat natif de mobilité invalide.');
  const traces: Emission[][] = plan.trips.map(() => []);
  const nativeIds = new Set<string>();
  let previousDay = -1;
  let previousBoat = -1;
  for (const row of native.emissions) {
    if (!Array.isArray(row) || row.length !== 4) throw new Error('Émission de mobilité invalide.');
    const [day, boatIndex, stage, nativeId] = row as [number, number, number, string];
    if (typeof day !== 'number' || typeof nativeId !== 'string' ||
        !Number.isFinite(day) || day < 0 || day > plan.request.endDay ||
        day < previousDay || (day === previousDay && boatIndex <= previousBoat) ||
        !Number.isSafeInteger(boatIndex) || !/^[1-9][0-9]{0,19}$/.test(nativeId) || nativeIds.has(nativeId))
      throw new Error('Identifiants ou dates des émissions invalides.');
    const trip = plan.trips[boatIndex];
    const trace = traces[boatIndex];
    if (!trip || !trace || (fishing?.executed && !fishing.executed.has(boatIndex)) ||
        stage !== trace.length || stage > trip.stages.length)
      throw new Error('Étape native de mobilité inattendue.');
    const previous = trace.at(-1);
    const delay = trip.stages[stage - 1];
    const expected = previous && delay
      ? previous.day + ('waitDay' in delay ? delay.waitDay : segmentDays(delay.step.edge.lengthM, trip.boat.speedKmh))
      : trip.boat.startDay;
    if ((plan.preciseDates ? day !== expected : Math.abs(day - expected) > dateTolerance) ||
        (previous && day <= previous.day))
      throw new Error('Durée native de mobilité incohérente.');
    trace.push({ day, nativeId });
    nativeIds.add(nativeId);
    previousDay = day;
    previousBoat = boatIndex;
  }
  if (traces.some((trace, i) => {
    if (fishing?.executed && !fishing.executed.has(i)) return trace.length !== 0;
    const { boat, stages } = plan.trips[i]!;
    if (!plan.allowIncomplete) return trace.length !== stages.length + 1;
    let day = boat.startDay;
    let expected = Number(day <= plan.request.endDay);
    for (const stage of stages) {
      day += stageDelay(stage, boat.speedKmh);
      if (day > plan.request.endDay) break;
      expected++;
    }
    return trace.length !== expected;
  }))
    throw new Error('Chronologie native de mobilité incomplète.');
  const timings = Object.fromEntries(['constructionMs', 'initializationMs', 'simulationMs', 'finalizationMs',
    'serializationMs', 'stdoutWriteMs'].flatMap(key => measurement(native[key]) ? [[key, native[key]]] : []));
  return {
    schemaVersion: 1, graphId: plan.request.graphId, endDay: plan.request.endDay,
    ...(plan.reserves ? { reserves: plan.reserves, configuration: plan.request } : {}),
    source: 'irritator-native', observation: 'constant-queue-output-watch',
    boats: plan.trips.flatMap((trip, i) => traces[i]!.length ? [boatResult(trip, traces[i]!, plan.request.endDay)] : []),
    diagnostics: { nativeModels: Number(native.nativeModels), nativeEmissions: native.emissions.length,
      nativeSteps: native.nativeSteps, nativeMs: native.nativeMs, collectionMs: native.collectionMs, routingMs: plan.routingMs,
      ...timings },
  };
}
