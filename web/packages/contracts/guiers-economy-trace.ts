import type { ArchiveBundle, ArchiveEntry } from './guiers-archive.js';
import { coupledBalanceColumns, coupledRecoveryColumns, type CoupledResult } from './guiers-coupled.js';
import type { FishingResult } from './guiers-fishing.js';
import type { EconomicEvaluation, EconomicTrace, FishStocks } from './guiers-economy.js';

type Activity = Omit<FishingResult, 'diagnostics' | 'runId'>;
type LandingPolicy = boolean | 'campaign-ports';
type NavigationDetail = 'segment' | 'leg';

function traceFromActivity(physical: EconomicTrace['physical'], endDay: number, activity: Activity | null,
  landingAtReturnSite: LandingPolicy = false, navigationDetail: NavigationDetail = 'segment') {
  const trace: EconomicTrace = { physical, endDay, boats: [], events: [], effort: [], trips: [] };
  // Consecutive stages at the trip's constant speed admit the same partial-distance calculation.
  const navigation = (event: Extract<EconomicTrace['events'][number], { kind: 'navigation' }>) => {
    const previous = trace.events.at(-1);
    if (navigationDetail === 'leg' && previous?.kind === 'navigation' && previous.tripId === event.tripId &&
        previous.boatId === event.boatId && previous.leg === event.leg && previous.day === event.fromDay) {
      trace.events[trace.events.length - 1] = { ...event, entryId: previous.entryId, fromDay: previous.fromDay,
        distanceKm: previous.distanceKm + event.distanceKm };
    } else trace.events.push(event);
  };
  for (const boat of activity?.boats ?? []) {
    trace.boats.push({ id: boat.id, ownerId: boat.ownerId });
    const landingByNet = landingAtReturnSite === 'campaign-ports' ? new Map(boat.trips
      .filter(trip => trip.operation === 'remove')
      .map(trip => [trip.netId, trip.returnSite ?? trip.origin])) : undefined;
    for (const trip of boat.trips) {
      const common = { boatId: boat.id, tripId: trip.tripId, netId: trip.netId };
      const marks = new Map(trip.events.map(event => [`${event.kind}/${event.segment ?? ''}`, event]));
      const departure = marks.get('departure/');
      const finish = marks.get('finish/');
      const waiting = marks.get('wait/');
      const returning = marks.get('return/');
      trace.trips.push({ id: trip.tripId, boatId: boat.id, plannedKm: trip.lengthM / 1000,
        ...(waiting && (returning || finish) ? { wait: { fromDay: waiting.day, toDay: (returning ?? finish)!.day } } : {}) });
      if (departure) trace.events.push({ ...common, id: departure.nativeId, day: departure.day, kind: 'departure' });
      if (finish && departure && trip.roundTrip && (trip.landing ?? (landingByNet ? (trip.returnSite ?? trip.origin) === landingByNet.get(trip.netId) :
          landingAtReturnSite ? Boolean(trip.returnSite) || finish.nodeId === departure.nodeId :
            trip.origin === boat.initialSite && finish.nodeId === departure.nodeId))) {
        trace.events.push({ ...common, id: finish.nativeId, day: finish.day, kind: 'base-return' });
      }
      trip.segments.forEach((segment, i) => {
        const entry = marks.get(`enter/${i}`);
        const exit = marks.get(`exit/${i}`);
        if (entry && !exit && trip.completed === false && segment.fromDay === entry.day &&
            segment.fromDay < endDay && endDay < segment.toDay) {
          const fraction = (endDay - segment.fromDay) / (segment.toDay - segment.fromDay);
          navigation({ ...common, kind: 'navigation', id: `${entry.nativeId}/horizon`, entryId: entry.nativeId,
            day: endDay, fromDay: entry.day, distanceKm: fraction * (segment.toM - segment.fromM) / 1000,
            leg: entry.after === 'returning' ? 'return' : 'outbound' });
          return;
        }
        if (entry && !exit && trip.completed === false && segment.fromDay === endDay) return;
        if (!entry || !exit || entry.day !== segment.fromDay || exit.day !== segment.toDay) {
          throw new Error(`Segment sans émissions natives concordantes · ${trip.tripId}/${i}.`);
        }
        navigation({ ...common, kind: 'navigation', id: exit.nativeId, entryId: entry.nativeId,
          day: exit.day, fromDay: entry.day, distanceKm: (segment.toM - segment.fromM) / 1000,
          leg: entry.after === 'returning' ? 'return' : 'outbound' });
      });
    }
  }
  const geometries = new Map(activity?.geometries.map(geometry => [geometry.id, geometry]));
  for (const net of activity?.nets ?? []) {
    const geometry = geometries.get(net.geometryId);
    if (!geometry) throw new Error(`Géométrie de filet absente · ${net.id}.`);
    for (const immersion of net.immersions) {
      trace.effort.push({ boatId: net.boatId, tripId: immersion.deploymentTripId, fromDay: immersion.fromDay,
        toDay: immersion.toDay ?? endDay, lengthKm: geometry.lengthKm });
    }
  }
  return trace;
}

/** Use a bundle verified by validateArchive and its catalogue SHA-256. */
export function economicTraceFromArchive(bundle: ArchiveBundle, entry: ArchiveEntry): EconomicTrace {
  if (bundle.id !== entry.id || !entry.bundleSha256) throw new Error('Empreinte de l’expérience physique requise.');
  const trace = traceFromActivity({ id: entry.id, sha256: entry.bundleSha256, status: entry.status,
    profile: bundle.native.profile, quantumDensityKgKm2: bundle.native.quantumDensity }, entry.horizon, bundle.activity);
  const operations = new Map(bundle.activity?.events.filter(event => event.kind !== 'deploy')
    .map(event => [`${event.day}/${event.netId}`, event]));
  for (const [day, index, quantityKg] of bundle.native.coupled.recovery.transfers) {
    const net = bundle.activity?.nets[index];
    const event = operations.get(`${day}/${net?.id}`);
    if (!event || !net) throw new Error(`Transfert sans opération native · ${day}/${index}.`);
    trace.events.push({ kind: 'recovery', id: `transfer:${event.tripId}`, day, boatId: net.boatId,
      tripId: event.tripId, netId: net.id, quantityKg });
  }
  return trace;
}

export function economicTraceFromCoupled(result: Pick<CoupledResult, 'runId' | 'recovery' | 'provenance' | 'activity'> &
  { parameters: Pick<CoupledResult['parameters'], 'quantumDensityKgKm2'> },
  sha256: string, status: string, id = result.runId, landingAtReturnSite: LandingPolicy = false, navigationDetail: NavigationDetail = 'segment') {
  if (!result.recovery || result.provenance.recovery !== 'native-hsm-dated-qss3-transfer') {
    throw new Error('Les transferts natifs 8C.2 sont requis pour évaluer ce résultat.');
  }
  const trace = traceFromActivity({ id, sha256, status, profile: '8C.2 sans croissance',
    quantumDensityKgKm2: result.parameters.quantumDensityKgKm2 }, result.activity.endDay, result.activity, landingAtReturnSite, navigationDetail);
  for (const row of result.recovery.transfers) {
    trace.events.push({ kind: 'recovery', id: row.id, day: row.day, boatId: row.boatId,
      tripId: row.operationId, netId: row.netId, quantityKg: row.quantityKg });
  }
  return trace;
}

export function economicMassBalance(evaluation: EconomicEvaluation,
  physical: { dates: number[]; mass: number[]; recovery: { mass: number[] }; productionTotalKg?: number[] }, initialKg: number) {
  const { transactions, horizon } = evaluation;
  let next = 0;
  const stocks = new Map<string, FishStocks>();
  return physical.dates.flatMap((day, i) => {
    if (day > horizon) return [];
    while (next < transactions.length && transactions[next]!.day <= day) {
      const { accountId, after } = transactions[next++]!;
      stocks.set(accountId, after);
    }
    let aboardKg = 0, ashoreKg = 0, soldKg = 0, otherOutflowKg = 0;
    for (const stock of stocks.values()) {
      aboardKg += stock.aboardKg;
      ashoreKg += stock.ashoreKg;
      soldKg += stock.soldKg;
      otherOutflowKg += stock.otherOutflowKg;
    }
    const freeKg = physical.mass[i * coupledBalanceColumns.length]!;
    const retainedKg = physical.recovery.mass[i * coupledRecoveryColumns.length]!;
    const recoveredKg = physical.recovery.mass[i * coupledRecoveryColumns.length + 1]!;
    const nativeResidualKg = physical.recovery.mass[i * coupledRecoveryColumns.length + 2]!;
    const productionKg = physical.productionTotalKg?.[i] ?? 0;
    const afterRecoveryKg = aboardKg + ashoreKg + soldKg + otherOutflowKg;
    return [{ day, initialKg, freeKg, retainedKg, productionKg, recoveredKg, aboardKg, ashoreKg, soldKg, otherOutflowKg,
      nativeResidualKg, redistributionResidualKg: afterRecoveryKg - recoveredKg,
      extendedResidualKg: freeKg + retainedKg + afterRecoveryKg - initialKg - productionKg }];
  });
}
