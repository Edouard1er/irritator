import { compileNativeDeparture } from '../../../../packages/contracts/guiers-departure.js';
import { nativeEconomyPlan } from '../../../../packages/contracts/guiers-economy-native.js';
import { fishingLimits, type FishingRequest } from '../../../../packages/contracts/guiers-fishing.js';
import type {
  NativeSpatialChoiceConfiguration, SpatialAnticipation, SpatialFishingEconomy, SpatialKnowledge, SpatialOpportunityTerms, SpatialPair,
} from '../../../../packages/contracts/guiers-spatial-choice.js';
import type { CoupledRequest } from '../../../../packages/contracts/guiers-coupled.js';
import { planCoupled } from './guiers-coupled.js';
import { fishingCatalog, parseFishingRequest, planFishing } from './guiers-fishing.js';
import { ReservePlanError } from './guiers-reserves.js';

/** Prepare the two physical projections separately. The runner decides which one to activate. */
export function planSpatialChoice(configuration: Extract<CoupledRequest, { program: FishingRequest }>,
  zones: SpatialPair<string>, terms: readonly SpatialOpportunityTerms[],
  accounts: Readonly<Record<string, SpatialFishingEconomy>>, knowledge?: SpatialKnowledge,
  anticipation?: SpatialAnticipation) {
  const program = parseFishingRequest(configuration.program);
  const { reserves, ...unrestricted } = program;
  const fishingClosures = reserves?.reserves.every(reserve => reserve.policy === 'fishing') ? reserves : undefined;
  const physical = fishingClosures ? unrestricted : program;
  const geometries = new Map(fishingCatalog.geometries.map(g => [g.id, g.zoneId]));
  if (zones[0] === zones[1] || program.boats.reduce((n, boat) => n + boat.trips.length, 0) > fishingLimits.trips)
    throw new Error('Le choix spatial exige deux zones distinctes et respecte le budget des sorties.');
  const netZones = new Map(program.nets.map(net => [net.id, geometries.get(net.geometryId)]));
  if ([...netZones.values()].some(zone => zone !== zones[0] && zone !== zones[1]))
    throw new Error('Chaque filet doit appartenir à une zone candidate.');
  const tariffs = program.boats.map(boat => {
    const values = Object.hasOwn(accounts, boat.id) ? accounts[boat.id] : undefined;
    if (!values || (values.fuel.mode !== 'distance' && values.fuel.mode !== 'duration'))
      throw new Error(`Paramètres économiques requis pour ${boat.id}.`);
    return { initial: values.initialCash, price: values.fishPrice, fuelPrice: values.fuelPrice,
      rate: values.fuel.rate, hourly: values.fuel.mode === 'duration', tripCost: values.otherPerTrip,
      fraction: values.soldFraction };
  });
  function projection(zone: string) {
    const plan = planCoupled({ ...configuration, nativeRecovery: true, program: { ...physical,
      boats: program.boats.map(boat => ({ ...boat, trips: boat.trips.filter(trip => netZones.get(trip.netId) === zone) })),
    } });
    const { identities, trips } = nativeEconomyPlan(plan.fishing.request, plan.fishing.operations);
    const economy = { identities, configuration: { schemaVersion: 1, detailed: true, observationDays: [], tariffs, trips } };
    const forecasts = tariffs.map(t => ({ initialCash: t.initial, minimumCash: 0, forecast: {
      mode: t.hourly ? 'duration' as const : 'distance' as const,
      fuelPrice: t.fuelPrice, rate: t.rate, feePerTrip: t.tripCost, provenance: 'Paramètres expérimentaux déclarés',
    } }));
    const { departurePolicy } = compileNativeDeparture(economy, plan.fishing.operations,
      plan.nativeRequest.trips, 'cash-constraint', forecasts);
    return { plan, economy, opportunities: departurePolicy.opportunities };
  }
  const a = projection(zones[0]), b = projection(zones[1]);
  const key = (boat: string, day: number) => JSON.stringify([boat, day]);
  const byBoatDay = new Map(terms.map(t => [key(t.boatId, t.day), t]));
  const bySecond = new Map(b.opportunities.map(o => [key(b.economy.identities.boats[o.boat]!, o.day), o]));
  if (byBoatDay.size !== terms.length || terms.length !== a.opportunities.length ||
      terms.length !== b.opportunities.length)
    throw new Error('Il faut deux cycles et une règle par pirogue et par échéance.');
  const offset = a.plan.nativeRequest.trips.length;
  function permitted(plan: typeof a.plan, cycle: typeof a.opportunities[number], allowed: boolean) {
    if (!allowed || !fishingClosures) return allowed;
    const boat = program.boats[cycle.boat]!;
    const trips = cycle.trips.map(i => plan.fishing.operations[i]!.trip);
    try {
      planFishing({ ...program, boats: [{ ...boat, trips }], nets: program.nets.filter(n => n.boatId === boat.id) });
    } catch (cause) {
      if (cause instanceof ReservePlanError) return false;
      throw cause;
    }
    return true;
  }
  const memoryKey = (accountId: string, zone: string) => JSON.stringify([accountId, zone]);
  const initial = new Map(knowledge?.mode === 'adaptive'
    ? knowledge.initial.map(entry => [memoryKey(entry.accountId, entry.zone), entry] as const) : []);
  if (knowledge?.mode === 'adaptive' && (!Number.isFinite(knowledge.alpha) || knowledge.alpha < 0 ||
      knowledge.alpha > 1 || initial.size !== knowledge.initial.length))
    throw new Error('Le coefficient alpha doit appartenir à [0,1] et les estimations initiales doivent être uniques.');
  const usedInitials = new Set<string>();
  function expectedKg(accountId: string, zone: string, declaredKg: number) {
    if (knowledge?.mode !== 'adaptive') return declaredKg;
    const identity = memoryKey(accountId, zone);
    const entry = initial.get(identity);
    if (!entry || !Number.isFinite(entry.expectedKg) || entry.expectedKg < 0 || entry.expectedKg > 1e9 ||
        !entry.provenance.trim())
      throw new Error(`Estimation initiale requise pour ${accountId} et ${zone}.`);
    usedInitials.add(identity);
    return entry.expectedKg;
  }
  const spatialChoice: NativeSpatialChoiceConfiguration = { schemaVersion: 1,
    ...(knowledge === undefined ? {} : { knowledge }),
    ...(anticipation === undefined ? {} : { anticipation }),
    opportunities: a.opportunities.map(first => {
    const boatDay = key(a.economy.identities.boats[first.boat]!, first.day);
    const term = byBoatDay.get(boatDay), second = bySecond.get(boatDay);
    if (!term || !second) throw new Error(`Cycles spatiaux désappariés · ${boatDay}.`);
    return { id: first.id, accountId: first.accountId, boat: first.boat, day: first.day, policy: term.policy,
      habitual: term.habitual, estimatesSource: term.estimatesSource,
      ...(term.minimumCash === undefined ? {} : { minimumCash: term.minimumCash }),
      alternatives: [
        { ...term.alternatives[0], boatAvailable: term.boatAvailable, zone: zones[0], trips: first.trips,
          expectedKg: expectedKg(first.accountId, zones[0], term.alternatives[0].expectedKg),
          institutionalAllowed: permitted(a.plan, first, term.alternatives[0].institutionalAllowed) },
        { ...term.alternatives[1], boatAvailable: term.boatAvailable, zone: zones[1],
          expectedKg: expectedKg(first.accountId, zones[1], term.alternatives[1].expectedKg),
          trips: second.trips.map(i => offset + i),
          institutionalAllowed: permitted(b.plan, second, term.alternatives[1].institutionalAllowed) },
      ] };
  }) };
  if (usedInitials.size !== initial.size) throw new Error('Estimation initiale sans cycle candidat.');
  const trips = [...a.plan.nativeRequest.trips, ...b.plan.nativeRequest.trips];
  const economy = { ...a.economy.configuration, tariffs,
    trips: [...a.economy.configuration.trips, ...b.economy.configuration.trips.map(t => ({ ...t, order: offset + t.order }))] };
  const nativeRequest = { ...a.plan.nativeRequest, trips, economy, spatialChoice };
  const { ecology } = nativeRequest;
  const dates = Math.ceil(program.endDay / ecology.sampleStepDay) + 1 + spatialChoice.opportunities.reduce((n, op) => {
    const [first, second] = op.alternatives;
    return n + Math.max(first.trips.length, second.trips.length);
  }, 0) + (ecology.observationDays?.length ?? 0);
  const width = 1 + 4 + 6 * ecology.cells.length + ecology.edges.length + 3 * ecology.shares.length +
    program.nets.length + program.boats.length + 4;
  const stageLimit = Math.min(fishingLimits.stages,
    fishingLimits.stages + fishingLimits.boats - program.nets.length - trips.length);
  if (Buffer.byteLength(JSON.stringify(nativeRequest)) > fishingLimits.configurationBytes || dates * width > 1_000_000 ||
      trips.reduce((n, trip) => n + trip.stages.length, 0) > stageLimit)
    throw new Error('Budget du programme spatial couplé dépassé.');
  return { nativeRequest, program, projections: [a, b] as const,
    tripIds: [...a.economy.identities.trips, ...b.economy.identities.trips] };
}
