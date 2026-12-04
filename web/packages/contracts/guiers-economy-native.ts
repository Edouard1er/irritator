import { parameterValue, validateEconomicParameters } from './guiers-economy-parameters.js';
import type { FishingRequest, FishingTrip } from './guiers-fishing.js';

export const nativeEconomyProvenance = 'native-devs-static-9a-n-v1';

export function nativeEconomyPlan(
  program: FishingRequest,
  operations: readonly { trip: FishingTrip; net: number }[],
  accountIds: ReadonlyMap<string, string | undefined> = new Map(),
  landAtBase = true,
) {
  const boats = new Map(program.boats.map((boat, index) => [boat.id, { boat, index }]));
  const trips = new Map(program.boats.flatMap(boat => boat.trips.map(trip => [trip.id, boat.id] as const)));
  const orders = new Map([...trips.keys()].sort().map((id, order) => [id, order]));
  const accounts = program.boats.map(({ id }) => accountIds.get(id) ?? `compte/${id}`);
  if (new Set(accounts).size !== accounts.length) throw new Error('Comptes natifs en double.');
  return {
    identities: { accounts, boats: program.boats.map(boat => boat.id),
      trips: operations.map(({ trip }) => trip.id), nets: program.nets.map(net => net.id) },
    trips: operations.map(({ trip, net }) => {
      const beneficiary = boats.get(program.nets[net]?.boatId ?? '');
      const order = orders.get(trip.id);
      if (!beneficiary || order === undefined || trips.get(trip.id) !== beneficiary.boat.id)
        throw new Error(`Identité de sortie 8C.2 inconnue · ${trip.id}.`);
      return { boat: beneficiary.index, order, baseReturn: landAtBase && trip.roundTrip && trip.origin === beneficiary.boat.initialSite };
    }),
  };
}

/** Compile against the validated 8C.2 plan before starting the native runner. */
export function compileNativeEconomy(
  program: FishingRequest,
  operations: readonly { trip: FishingTrip; net: number }[],
  input: unknown,
  options: { observationDays?: readonly number[]; detailed?: boolean } = {},
) {
  const parameters = validateEconomicParameters(input);
  if (parameters.periodic.length || parameters.equipment.length || parameters.sales.value === 'explicit')
    throw new Error('Le compte natif 9A-N accepte les ventes immédiates, les frais de sortie et le carburant.');
  const initial = parameterValue(parameters.initialCash);
  const tripCost = parameterValue(parameters.tripCost);
  const fraction = parameters.sales.value === 'immediate' ? parameterValue(parameters.soldFraction) : 0;
  const price = fraction === 0 ? 0 : parameterValue(parameters.fishPrice);
  if (initial === null || tripCost === null || fraction === null || price === null)
    throw new Error('Le compte natif exige une trésorerie, des frais de sortie et des conditions de vente renseignés.');

  const assignments = new Map(parameters.boats.map(row => [row.boatId, row]));
  const { identities, trips } = nativeEconomyPlan(program, operations,
    new Map([...assignments].map(([id, row]) => [id, row.accountId])), parameters.landing.value === 'base-return');

  const configuration = {
    schemaVersion: 1,
    detailed: options.detailed ?? true,
    observationDays: [...new Set(options.observationDays)].sort((a, b) => a - b),
    tariffs: program.boats.map(boat => {
      const propulsion = assignments.get(boat.id)?.propulsion?.value ?? parameters.propulsion.value;
      const hourly = propulsion === 'duration';
      const rate = propulsion === 'unpowered' ? 0 : parameterValue(hourly ? parameters.fuelPerHour : parameters.fuelPerKm);
      const fuelPrice = rate === 0 ? 0 : parameterValue(parameters.fuelPrice);
      if (rate === null || fuelPrice === null) throw new Error('Le coût de navigation natif doit être renseigné.');
      return { initial, price, fraction, fuelPrice, rate, tripCost, hourly };
    }),
    trips,
  };
  return { configuration, parameters, identities };
}
