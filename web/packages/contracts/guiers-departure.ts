import type { compileNativeEconomy } from './guiers-economy-native.js';
import type { FishingTrip } from './guiers-fishing.js';

export const nativeDepartureProvenance = 'native-devs-departure-9b.1-v1';
export type DeparturePolicy = 'historical' | 'cash-constraint';
export type ForecastMode = 'distance' | 'duration' | 'unpowered';
export interface DepartureEstimate {
  mode: ForecastMode;
  fuelPrice: number;
  rate: number;
  fees: number;
  plannedDistanceKm: number;
  plannedHours: number;
  provenance: string;
}

interface Admissibility {
  boatAvailable: boolean;
  netAvailable: boolean;
  institutionalAllowed: boolean;
}

export interface DepartureOpportunity extends Admissibility {
  id: string;
  accountId: string;
  programId: string;
  boat: number;
  day: number;
  minimumCash: number;
  estimate: DepartureEstimate;
  trips: number[];
}

export interface DepartureConfiguration {
  schemaVersion: 1;
  policy: DeparturePolicy;
  opportunities: DepartureOpportunity[];
}

export interface NativeDepartureDecision extends Omit<DepartureOpportunity, 'boat'> {
  cashBefore: number;
  estimatedCost: number;
  financiallyAllowed: boolean;
  verdict: 'authorized' | 'refused';
  reason: 'authorized' | 'institution' | 'boat-unavailable' | 'net-unavailable' | 'cash';
  activity: 'activated' | 'cancelled';
  readMicrostep: number;
  decisionMicrostep: number;
}

export interface NativeDepartureResult {
  schemaVersion: 1;
  provenance: typeof nativeDepartureProvenance;
  policy: DeparturePolicy;
  models: number;
  connections: number;
  decisions: NativeDepartureDecision[];
}

export interface DepartureAccountTerms {
  initialCash: number;
  minimumCash: number;
  forecast: Omit<DepartureEstimate, 'plannedDistanceKm' | 'plannedHours' | 'fees'> & { feePerTrip: number };
}

interface PlannedTrip {
  startDay: number;
  speedKmh: number;
  stages: readonly ({ lengthM: number } | { waitDay: number })[];
}

const bounded = (number: number, maximum: number) => Number.isFinite(number) && number >= 0 && number <= maximum;

/** Compile candidate cycles from a plan already admitted by the historical 8C.2 planner. */
export function compileNativeDeparture(
  compiled: Pick<ReturnType<typeof compileNativeEconomy>, 'configuration' | 'identities'>,
  operations: readonly { trip: FishingTrip; net: number }[],
  routes: readonly PlannedTrip[],
  policy: DeparturePolicy,
  terms: readonly DepartureAccountTerms[],
) {
  const { configuration, identities } = compiled;
  if ((policy !== 'historical' && policy !== 'cash-constraint') ||
      terms.length !== identities.accounts.length || routes.length !== operations.length ||
      operations.length !== configuration.trips.length || configuration.observationDays.length)
    throw new Error('Les opportunités requièrent des comptes natifs observés selon les échéances du programme.');
  const opportunities: DepartureOpportunity[] = [];
  const opened = new Map<number, DepartureOpportunity>();
  const terminal = new Map<number, number>();
  operations.forEach(({ trip, net }, i) => {
    const { boat, baseReturn } = configuration.trips[i]!;
    const route = routes[i]!;
    const term = terms[boat]!;
    const { forecast } = term;
    if (!baseReturn || route.startDay <= (terminal.get(boat) ?? -1))
      throw new Error(`Cycle 9B.1 hors domaine · ${trip.id} doit revenir à la base avec une date de départ distincte.`);
    const accountId = identities.accounts[boat]!;
    if (!bounded(term.initialCash, 1e12) || !bounded(term.minimumCash, 1e12) ||
        !bounded(forecast.fuelPrice, 1e9) || !bounded(forecast.rate, 1e6) ||
        !bounded(forecast.feePerTrip, 1e12) || !forecast.provenance ||
        (forecast.mode !== 'distance' && forecast.mode !== 'duration' && forecast.mode !== 'unpowered') ||
        (forecast.mode === 'unpowered' && forecast.rate !== 0))
      throw new Error(`Conditions financières de départ invalides · ${accountId}.`);
    let group = opened.get(boat);
    if (trip.operation === 'deploy' && !group) {
      const { feePerTrip: _fee, ...forecastValues } = forecast;
      group = { id: `decision/${trip.id}`, accountId, programId: `cycle/${trip.id}`,
        boat, day: route.startDay, minimumCash: term.minimumCash,
        estimate: { ...forecastValues, fees: 0, plannedDistanceKm: 0, plannedHours: 0 }, trips: [],
        boatAvailable: true, netAvailable: true, institutionalAllowed: true };
      opened.set(boat, group);
      opportunities.push(group);
    } else if (!group || trip.operation === 'deploy' || operations[group.trips[0]!]!.net !== net) {
      throw new Error(`Dépendance de filet entre opportunités · ${trip.id}.`);
    }
    group.trips.push(i);
    group.estimate.fees += forecast.feePerTrip;
    let finish = route.startDay;
    for (const stage of route.stages) {
      if ('lengthM' in stage) {
        group.estimate.plannedDistanceKm += stage.lengthM / 1000;
        group.estimate.plannedHours += stage.lengthM / (1000 * route.speedKmh);
        finish += stage.lengthM / (24000 * route.speedKmh);
      } else finish += stage.waitDay;
    }
    terminal.set(boat, finish);
    if (trip.operation === 'remove') opened.delete(boat);
  });
  if (opened.size || !opportunities.length)
    throw new Error('Chaque opportunité doit inclure un retrait autonome du filet.');
  const departurePolicy: DepartureConfiguration = { schemaVersion: 1, policy, opportunities };
  return { departurePolicy, economy: { ...configuration, tariffs: configuration.tariffs.map((tariff, i) => {
    const cash = terms[i]!.initialCash;
    if (!bounded(cash, 1e12)) throw new Error('Trésorerie initiale invalide.');
    return { ...tariff, initial: cash };
  }) } };
}
