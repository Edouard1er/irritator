import { parameterValue, validateEconomicParameters, type EconomicParameters } from './guiers-economy-parameters.js';
import { mobilityLimits } from './guiers-mobility.js';

export type EconomicPhysicalEvent = {
  id: string;
  day: number;
  boatId: string;
  tripId: string;
  netId?: string;
} & ({ kind: 'departure' | 'base-return' } | { kind: 'recovery'; quantityKg: number } |
  { kind: 'navigation'; fromDay: number; distanceKm: number; leg: 'outbound' | 'return'; entryId: string });

export interface EconomicTrace {
  physical: { id: string; sha256: string; profile: string; quantumDensityKgKm2: number; status: string };
  endDay: number;
  boats: { id: string; ownerId: string }[];
  events: EconomicPhysicalEvent[];
  trips: { id: string; boatId: string; plannedKm: number; wait?: { fromDay: number; toDay: number } }[];
  effort: { boatId: string; tripId: string; fromDay: number; toDay: number; lengthKm: number }[];
}

export interface EconomicSaleOrder {
  id: string;
  boatId: string;
  day: number;
  quantityKg: number;
}

export interface FishStocks {
  aboardKg: number;
  ashoreKg: number;
  soldKg: number;
  otherOutflowKg: number;
  recoveredKg: number;
}

export type EconomicTransactionKind = 'departure' | 'navigation' | 'recovery' | 'landing' | 'sale' |
  'receipt' | 'fixed' | 'investment' | 'depreciation';

export interface EconomicTransaction {
  id: string;
  day: number;
  type: EconomicTransactionKind;
  boatId: string;
  accountId: string;
  tripId?: string;
  netId?: string;
  sourceId: string;
  origin: 'archive-replay';
  dateSource: 'native' | 'evaluation';
  provenance: string;
  quantity: number;
  quantityKnown?: false;
  unit: 'kg' | 'L' | 'sortie' | 'échéance' | 'équipement' | 'j';
  unitPrice: number | null;
  amount: number | null;
  cashDirection: 'in' | 'out' | 'none';
  navigation?: { distanceKm: number; hours: number; leg: 'outbound' | 'return'; partial: boolean };
  before: FishStocks;
  after: FishStocks;
}

function emptyTotals() {
  return { revenue: 0, fuelCost: 0, otherVariable: 0, fixed: 0, investment: 0, depreciation: 0,
    receipts: 0, payments: 0, fuelLitres: 0, distanceKm: 0, outboundKm: 0, returnKm: 0, partialKm: 0,
    navigationHours: 0, waitingHours: 0, immersionHours: 0, trips: 0, effortKmHours: 0,
    recoveredKg: 0, soldKg: 0, aboardKg: 0, ashoreKg: 0,
    otherOutflowKg: 0 };
}

type Totals = ReturnType<typeof emptyTotals>;

function post(totals: Totals, transaction: EconomicTransaction) {
  const { type, amount, quantity, navigation, cashDirection, before, after } = transaction;
  const money = amount ?? 0;
  if (cashDirection === 'in') totals.receipts += money;
  if (cashDirection === 'out') totals.payments += money;
  switch (type) {
    case 'sale': totals.revenue += money; break;
    case 'navigation':
      totals.fuelCost += money;
      totals.fuelLitres += quantity;
      totals.distanceKm += navigation!.distanceKm;
      totals[navigation!.leg === 'return' ? 'returnKm' : 'outboundKm'] += navigation!.distanceKm;
      totals.partialKm += navigation!.partial ? navigation!.distanceKm : 0;
      totals.navigationHours += navigation!.hours;
      break;
    case 'departure': totals.trips++; totals.otherVariable += money; break;
    case 'fixed': totals.fixed += money; break;
    case 'investment': totals.investment += money; break;
    case 'depreciation': totals.depreciation += money; break;
  }
  totals.recoveredKg += after.recoveredKg - before.recoveredKg;
  totals.soldKg += after.soldKg - before.soldKg;
  totals.aboardKg += after.aboardKg - before.aboardKg;
  totals.ashoreKg += after.ashoreKg - before.ashoreKg;
  totals.otherOutflowKg += after.otherOutflowKg - before.otherOutflowKg;
}

function ratio(value: number, denominator: number) {
  return denominator > 0 ? value / denominator : null;
}

function indicators(totals: Totals, initialCash: number | null, variableKnown: boolean, resultKnown: boolean) {
  const variable = totals.fuelCost + totals.otherVariable;
  const margin = totals.revenue - variable;
  const cash = initialCash === null ? null : initialCash + totals.receipts - totals.payments;
  return { ...totals, initialCash, variable, margin, result: resultKnown ? margin - totals.fixed - totals.depreciation : null,
    productiveCapital: totals.investment - totals.depreciation, cash, insufficientCash: cash !== null && cash < 0,
    costPerKg: ratio(variable + totals.fixed, totals.soldKg), revenuePerTrip: ratio(totals.revenue, totals.trips),
    marginPerTrip: ratio(margin, totals.trips), cpueKgPerKmHour: ratio(totals.recoveredKg, totals.effortKmHours),
    variableKnown, resultKnown };
}

function emptyStocks(): FishStocks {
  return { aboardKg: 0, ashoreKg: 0, soldKg: 0, otherOutflowKg: 0, recoveredKg: 0 };
}

type Booking = Omit<EconomicTransaction, 'id' | 'origin' | 'accountId' | 'before' | 'after'>;
const rank: Record<EconomicTransactionKind, number> = {
  departure: 0, navigation: 1, recovery: 2, landing: 3, sale: 4, receipt: 5, fixed: 6, investment: 7, depreciation: 8,
};
const maximumBookings = 65_000;

function compareText(a: string, b: string) { return a < b ? -1 : a > b ? 1 : 0; }
function compare(a: Booking, b: Booking) {
  return a.day - b.day || rank[a.type] - rank[b.type] || compareText(a.boatId, b.boatId) || compareText(a.sourceId, b.sourceId);
}

function checkQuantity(value: number, field: string) {
  if (!Number.isFinite(value) || value < 0) throw new Error(`Quantité ou montant invalide · ${field}.`);
}

export function evaluateEconomy(trace: EconomicTrace, input: EconomicParameters,
  horizon = trace.endDay, orders: readonly EconomicSaleOrder[] = []) {
  const parameters = validateEconomicParameters(input);
  checkQuantity(trace.endDay, 'durée de la trace');
  checkQuantity(horizon, 'horizon');
  if (horizon > trace.endDay || horizon > mobilityLimits.days) throw new Error('Horizon économique au-delà de la trace physique ou du domaine temporel Guiers.');
  if (orders.length && parameters.sales.value !== 'explicit') throw new Error('Le jeu de paramètres doit autoriser les ventes explicites.');
  const initial = parameterValue(parameters.initialCash);
  const price = parameterValue(parameters.fishPrice);
  const fuelPrice = parameterValue(parameters.fuelPrice);
  const tripCost = parameterValue(parameters.tripCost);
  const fraction = parameterValue(parameters.soldFraction);
  const assignments = new Map(parameters.boats.map(row => [row.boatId, row]));
  const coverageKnown = [parameters.periodicCoverage, parameters.equipmentCoverage].every(row => row.availability !== 'unknown');
  const accounts = new Map(trace.boats.map(boat => {
    const assignment = assignments.get(boat.id);
    const propulsion = assignment?.propulsion?.value ?? parameters.propulsion.value;
    const rate = propulsion === 'unpowered' ? 0 : parameterValue(propulsion === 'distance' ? parameters.fuelPerKm : parameters.fuelPerHour);
    const fuelKnown = rate === 0 || (rate !== null && fuelPrice !== null);
    const variableKnown = fuelKnown && parameters.tripCost.availability !== 'unknown';
    const revenueKnown = parameters.sales.value === 'none' || (parameters.sales.value === 'immediate' && fraction === 0) ||
      (price !== null && (parameters.sales.value === 'explicit' || fraction !== null));
    const resultKnown = variableKnown && revenueKnown && coverageKnown &&
      parameters.periodic.filter(row => !row.boatId || row.boatId === boat.id).every(row => row.amount.availability !== 'unknown') &&
      parameters.equipment.filter(row => !row.boatId || row.boatId === boat.id).every(row =>
        row.purchasePrice.availability !== 'unknown' && row.lifeDays.availability !== 'unknown');
    return [boat.id, { boatId: boat.id, ownerId: boat.ownerId, accountId: assignment?.accountId ?? `compte/${boat.id}`,
      operatorId: assignment?.operatorId, beneficiaryId: assignment?.beneficiaryId ?? boat.id, groupId: assignment?.groupId,
      propulsion, rate, fuelKnown, fuelVolumeKnown: rate !== null, revenueKnown, variableKnown, resultKnown,
      stocks: emptyStocks(), totals: emptyTotals() }];
  }));
  if (accounts.size !== trace.boats.length || new Set([...accounts.values()].map(row => row.accountId)).size !== accounts.size) {
    throw new Error('Pirogues ou comptes en double.');
  }
  const bookings: Booking[] = [];
  function book(row: Omit<Booking, 'amount'>) {
    checkQuantity(row.day, row.sourceId);
    checkQuantity(row.quantity, row.sourceId);
    const amount = row.unitPrice === null ? null : row.unitPrice * row.quantity;
    if (amount !== null) checkQuantity(amount, row.sourceId);
    if (row.day <= horizon) {
      if (bookings.length >= maximumBookings) throw new Error('Le registre dépasse 65 000 écritures sources pour cette évaluation.');
      bookings.push({ ...row, amount });
    }
  }
  const events = new Set<string>();
  for (const event of trace.events) {
    const identity = JSON.stringify([event.boatId, event.kind, event.id]);
    if (events.has(identity)) throw new Error(`Événement physique en double · ${event.id}.`);
    events.add(identity);
    const { boatId, tripId, netId, day, id: sourceId } = event;
    checkQuantity(day, sourceId);
    const account = accounts.get(boatId);
    if (!account) throw new Error(`Pirogue inconnue · ${boatId}.`);
    const common = { boatId, tripId, ...(netId === undefined ? {} : { netId }), day, sourceId, dateSource: 'native' as const };
    switch (event.kind) {
      case 'departure':
        book({ ...common, type: 'departure', quantity: 1, unit: 'sortie', unitPrice: tripCost,
          cashDirection: tripCost === null ? 'none' : 'out', provenance: 'Départ natif et frais par sortie' });
        break;
      case 'navigation': {
        checkQuantity(event.fromDay, sourceId);
        checkQuantity(event.distanceKm, sourceId);
        if (day <= event.fromDay) throw new Error(`Segment sans durée · ${sourceId}.`);
        if (horizon <= event.fromDay) break;
        const partial = horizon < day;
        const elapsed = Math.min(horizon, day) - event.fromDay;
        const hours = elapsed * 24;
        const distanceKm = partial ? event.distanceKm * (elapsed / (day - event.fromDay)) : event.distanceKm;
        const quantity = (account.rate ?? 0) * (account.propulsion === 'duration' ? hours : distanceKm);
        const unitPrice = account.rate === 0 ? 0 : account.rate === null ? null : fuelPrice;
        book({ ...common, day: Math.min(horizon, day), sourceId: partial ? event.entryId : sourceId,
          dateSource: partial ? 'evaluation' : 'native', type: 'navigation', quantity, unit: 'L', unitPrice,
          ...(account.rate === null ? { quantityKnown: false } : {}),
          cashDirection: unitPrice === null ? 'none' : 'out', navigation: { distanceKm, hours, leg: event.leg, partial },
          provenance: partial ? 'Entrée native, vitesse constante jusqu’à l’horizon' : 'Sortie native de segment, consommation payée à la date' });
        break;
      }
      case 'recovery':
        book({ ...common, type: 'recovery', quantity: event.quantityKg, unit: 'kg', unitPrice: null,
          cashDirection: 'none', provenance: 'Transfert natif 8C.2' });
        break;
      case 'base-return':
        if (parameters.landing.value === 'base-return') book({ boatId, tripId, day, sourceId, dateSource: 'native', type: 'landing', quantity: 0,
          unit: 'kg', unitPrice: null, cashDirection: 'none', provenance: 'Fin native d’un aller-retour au site initial de la pirogue' });
        break;
    }
  }
  const orderIds = new Set<string>();
  for (const order of orders) {
    if (orderIds.has(order.id) || !order.id || !accounts.has(order.boatId)) throw new Error(`Ordre de vente invalide ou en double · ${order.id}.`);
    orderIds.add(order.id);
    book({ boatId: order.boatId, day: order.day, sourceId: order.id, dateSource: 'evaluation', type: 'sale',
      quantity: order.quantityKg, unit: 'kg', unitPrice: price, cashDirection: 'none', provenance: 'Ordre de vente explicite' });
  }

  for (const boatId of accounts.keys()) {
    for (const row of parameters.periodic) {
      const amount = parameterValue(row.amount);
      if (amount === null || (row.boatId && row.boatId !== boatId)) continue;
      for (let i = 0; ; i++) {
        const day = row.firstDay.value + i * row.intervalDays.value;
        if (day > horizon) break;
        book({ type: 'fixed', day, boatId, dateSource: 'evaluation', sourceId: JSON.stringify([row.id, i]),
          provenance: `${row.category} · ${row.amount.source}`, quantity: 1, unit: 'échéance', unitPrice: amount, cashDirection: 'out' });
      }
    }
    for (const row of parameters.equipment) {
      const purchase = parameterValue(row.purchasePrice);
      if (purchase === null || (row.boatId && row.boatId !== boatId) || row.purchaseDay.value > horizon) continue;
      const common = { day: row.purchaseDay.value, boatId, sourceId: row.id, dateSource: 'evaluation' as const };
      book({ ...common, type: 'investment', provenance: row.purchasePrice.source,
        quantity: 1, unit: 'équipement', unitPrice: purchase, cashDirection: 'out' });
      const life = parameterValue(row.lifeDays);
      if (life === null) continue;
      const rate = (purchase - row.residualValue.value) / life;
      const end = Math.min(horizon, common.day + life);
      for (let i = 0, start = common.day; start < end; i++) {
        const day = Math.min(common.day + i + 1, end);
        book({ ...common, type: 'depreciation', day, sourceId: JSON.stringify([row.id, i, day]),
          provenance: 'Amortissement linéaire, jours écoulés depuis l’achat', quantity: day - start,
          unit: 'j', unitPrice: rate, cashDirection: 'none' });
        start = day;
      }
    }
  }

  const transactions: EconomicTransaction[] = [];
  const transactionIds = new Set<string>();
  const tripTotals = new Map<string, Totals>();
  const cashAlerts: { accountId: string; day: number; cash: number }[] = [];
  function write(row: Booking) {
    const account = accounts.get(row.boatId)!;
    const { stocks, accountId } = account;
    const id = JSON.stringify([row.type, accountId, row.sourceId]);
    if (transactionIds.has(id)) throw new Error(`Transaction en double · ${id}.`);
    if (row.amount !== null) checkQuantity(row.amount, row.sourceId);
    const before = { ...stocks };
    switch (row.type) {
      case 'recovery': stocks.aboardKg += row.quantity; stocks.recoveredKg += row.quantity; break;
      case 'landing': stocks.ashoreKg += row.quantity; stocks.aboardKg = 0; break;
      case 'sale':
        if (row.quantity > stocks.ashoreKg) throw new Error(`Stock débarqué insuffisant · ${row.sourceId}.`);
        stocks.ashoreKg -= row.quantity;
        stocks.soldKg += row.quantity;
        break;
    }
    const after = { ...stocks };
    const transaction: EconomicTransaction = { ...row, id, accountId, origin: 'archive-replay', before, after };
    transactions.push(transaction);
    transactionIds.add(id);
    post(account.totals, transaction);
    if (row.tripId) {
      const trip = tripTotals.get(row.tripId) ?? emptyTotals();
      post(trip, transaction);
      tripTotals.set(row.tripId, trip);
    }
    return transaction;
  }

  bookings.sort(compare);
  for (let i = 0; i < bookings.length;) {
    const day = bookings[i]!.day;
    const sales: Booking[] = [];
    const charges: Booking[] = [];
    const affected = new Set<string>();
    for (; i < bookings.length && bookings[i]!.day === day; i++) {
      const row = bookings[i]!;
      affected.add(row.boatId);
      if (row.type === 'sale') { sales.push(row); continue; }
      if (rank[row.type] >= rank.fixed) { charges.push(row); continue; }
      if (row.type !== 'landing') { write(row); continue; }
      const quantity = accounts.get(row.boatId)!.stocks.aboardKg;
      if (quantity === 0) continue;
      const landing = write({ ...row, quantity });
      if (parameters.sales.value === 'immediate' && fraction !== null && fraction > 0) {
        const sold = quantity * fraction;
        sales.push({ ...row, type: 'sale', sourceId: landing.sourceId, quantity: sold, unitPrice: price,
          amount: price === null ? null : sold * price, provenance: 'Fraction du lot qui vient d’être débarqué' });
      }
    }
    const receipts = sales.sort(compare).map(sale => {
      const transaction = write(sale);
      return { ...sale, type: 'receipt' as const, cashDirection: 'in' as const,
        provenance: `Encaissement simultané de ${transaction.id}` };
    });
    receipts.forEach(write);
    charges.forEach(write);
    for (const boatId of affected) {
      const { totals, accountId } = accounts.get(boatId)!;
      const cash = initial === null ? null : initial + totals.receipts - totals.payments;
      if (cash !== null && cash < 0) cashAlerts.push({ day, accountId, cash });
    }
  }

  for (const effort of trace.effort) {
    const duration = 24 * Math.max(0, Math.min(effort.toDay, horizon) - effort.fromDay);
    const value = effort.lengthKm * duration;
    const account = accounts.get(effort.boatId)!;
    account.totals.effortKmHours += value;
    account.totals.immersionHours += duration;
    const trip = tripTotals.get(effort.tripId);
    if (trip) { trip.effortKmHours += value; trip.immersionHours += duration; }
  }
  for (const trip of trace.trips) {
    if (!trip.wait) continue;
    const waitingHours = 24 * Math.max(0, Math.min(trip.wait.toDay, horizon) - trip.wait.fromDay);
    accounts.get(trip.boatId)!.totals.waitingHours += waitingHours;
    const totals = tripTotals.get(trip.id);
    if (totals) totals.waitingHours += waitingHours;
  }
  const rows = [...accounts.values()].map(({ rate, totals, stocks, variableKnown, resultKnown, ...account }) =>
    ({ ...account, stocks, ...indicators({ ...totals, ...stocks }, initial, variableKnown, resultKnown) }));
  function aggregate(group: typeof rows) {
    const total = emptyTotals();
    for (const row of group) for (const key of Object.keys(total) as (keyof Totals)[]) total[key] += row[key];
    const active = group.filter(row => row.trips > 0).length;
    const withRevenue = group.filter(row => row.revenue > 0).length;
    const values = indicators(total, group.length === 0 ? 0 : initial === null ? null : initial * group.length,
      group.every(row => row.variableKnown), group.every(row => row.resultKnown));
    const metrics = { revenue: values.revenue, variable: values.variable, fixed: values.fixed, margin: values.margin,
      distanceKm: values.distanceKm, recoveredKg: values.recoveredKg, soldKg: values.soldKg };
    function average(denominator: number) {
      return { denominator, values: denominator === 0 ? null : Object.fromEntries(
        Object.entries(metrics).map(([key, value]) => [key, value / denominator])) };
    }
    return { ...values, configured: group.length, active, withRevenue,
      fuelKnown: group.every(row => row.fuelKnown), fuelVolumeKnown: group.every(row => row.fuelVolumeKnown),
      revenueKnown: group.every(row => row.revenueKnown),
      perConfigured: average(group.length), perActive: average(active) };
  }
  return { schemaVersion: 1 as const, mode: 'archive-replay' as const, physical: trace.physical,
    horizon, parameters, orders, transactions, accounts: rows, cashAlerts,
    groups: parameters.groups.map(id => ({ id, ...aggregate(rows.filter(row => row.groupId === id)) })),
    fleet: aggregate(rows), trips: trace.trips.map(trip => {
      const { aboardKg, ashoreKg, otherOutflowKg, ...metrics } = indicators(tripTotals.get(trip.id) ?? emptyTotals(),
        null, accounts.get(trip.boatId)!.variableKnown, false);
      return { ...trip, ...metrics };
    }) };
}

export type EconomicEvaluation = ReturnType<typeof evaluateEconomy>;
