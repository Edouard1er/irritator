import { isDeepStrictEqual } from 'node:util';
import { ApiError } from '../../../../packages/contracts/index.js';
import { compileNativeDeparture, nativeDepartureProvenance, type NativeDepartureResult } from '../../../../packages/contracts/guiers-departure.js';
import { nativeSpatialChoiceProvenance, type SpatialAnticipation, type SpatialFishingEconomy,
  type SpatialKnowledge, type SpatialOpportunityTerms, type SpatialRedistribution,
  type NativeSpatialChoiceConfiguration, type NativeSpatialChoiceResult } from '../../../../packages/contracts/guiers-spatial-choice.js';
import { nativeAccountColumns, workshopNativeBudgetMs, workshopVariant, workshopAccounts,
  type NativeWorkshopEconomy, type WorkshopRequest } from '../../../../packages/contracts/guiers-workshop.js';
import geography from '../../../../packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { planCoupled, readCoupledResult } from './guiers-coupled.js';
import { fishingCatalog } from './guiers-fishing.js';
import { planSpatialChoice } from './guiers-spatial-choice.js';

const zones = ['Z1', 'Z2'] as const;
const account1 = 'compte/P001', account2 = 'compte/P002';
const fixed = { schemaVersion: 1, mode: 'fixed' } as const;
const persistent = { schemaVersion: 1, mode: 'persistent' } as const;
const reconstruction = { schemaVersion: 1, mode: 'reconstruction' } as const;
const redistribution: SpatialRedistribution = { gamma: .25, capacityAssumption: 'comparable-effective-capacity',
  provenance: 'Hypothèse synthétique préétablie pour 10B' };
const historical = { schemaVersion: 1, nativeRecovery: true, betaKmPerDay: .05, sampleStepDay: .25 } as const;

function tariffs(values: SpatialFishingEconomy) {
  return { initial: values.initialCash, price: values.fishPrice, fuelPrice: values.fuelPrice, rate: values.fuel.rate,
    hourly: values.fuel.mode === 'duration', tripCost: values.otherPerTrip, fraction: values.soldFraction };
}

function prospects(variant: string): SpatialAnticipation | undefined {
  const [family, model, horizon, set] = variant.split('-');
  const fractions = (family === 'collectif' ? [account1, account2] : [account1]).flatMap(accountId =>
    zones.map((zone, i) => ({ accountId, zone, eta: i === 0 ? .8 : .2, provenance: 'Fraction capturable synthétique par cycle' })));
  if (family === 'selection') return { schemaVersion: 1, horizon: 2, programSet: 'mixed', fractions,
    modelSelection: { schemaVersion: 1, mode: 'adaptive', initialModel: 'M0', redistribution } };
  if (family === 'anticipation') {
    const programSet = set === 'mixed' ? 'mixed' : 'repeated';
    const common = { schemaVersion: 1, horizon: horizon === '1' ? 1 : 2, programSet } as const;
    return model === 'M0' ? { ...common, model } : { ...common, model: 'M1', fractions };
  }
  if (family === 'collectif') return { schemaVersion: 1, horizon: 2, programSet: 'mixed', model: 'M1', fractions, prospectiveState: persistent };
  const common = { schemaVersion: 1, horizon: 2, programSet: 'mixed', fractions } as const;
  if (family === 'redistribution') return { ...common, model: 'M2', redistribution };
  if (family === 'persistance') {
    const prospectiveState = horizon === 'assimilation' ? { ...persistent, alpha: .5 } :
      horizon === 'reconstruction' ? reconstruction : persistent;
    return model === 'M2' ? { ...common, model, redistribution, prospectiveState } :
      { ...common, model: 'M1', prospectiveState };
  }
}

export function planWorkshop(request: WorkshopRequest) {
  const entry = workshopVariant(request.variant)!;
  const short = ['programme', 'depart', 'zone'].includes(entry.profile.id);
  const accounts = request.accounts ?? workshopAccounts(request.variant);
  const template = planCoupled({ ...historical, preset: 'S0', repeatCycles: short ? 2 : 3 }).fishing.request;
  const boat = template.boats[0]!, net = template.nets[0]!;
  const geometryB = fishingCatalog.geometries.find(g => g.id === 'G2')!;
  const otherTrips = boat.trips.map(trip => ({ ...trip, id: trip.id + '-b', netId: trip.netId + '-b', destination: geometryB.siteId }));
  const alternateNet = { ...net, id: net.id + '-b', geometryId: geometryB.id };
  const closureCell = geometryB.portions.find(part => part.cellId)?.cellId;
  const reserves = request.variant === 'zone-fermeture' && closureCell ? {
    schemaVersion: 1 as const, partsSha256: geography.partsSha256, reserves: [{
      id: 'fermeture-z2', name: 'Fermeture expérimentale Z2', cellIds: [closureCell], startDay: 0, endDay: 2,
      policy: 'fishing' as const, pattern: 'diagonal' as const, status: 'experimental' as const, provenance: 'fixture 9B.2',
    }],
  } : undefined;
  const program = { ...template, nets: [net, alternateNet], boats: [{ ...boat, trips: [...boat.trips, ...otherTrips] }],
    ...(reserves ? { reserves } : {}) };
  const policy = request.variant.endsWith('P0') ? 'P0' : request.variant.endsWith('P1') ? 'P1'
    : request.variant.includes('P3') ? 'P3' : 'P2';
  const conditioned = entry.profile.id === 'depart';
  const terms: SpatialOpportunityTerms[] = boat.trips.flatMap(({ timing, operation }) =>
    operation === 'deploy' && 'startDay' in timing ? [{
      boatId: boat.id, day: timing.startDay, policy, habitual: short ? 'B' : 'A', boatAvailable: true,
      estimatesSource: short ? 'Hypothèses synthétiques 9B.2, kg par cycle' : 'Hypothèses synthétiques déclarées 9B.2, kg par cycle',
      alternatives: [
        { expectedKg: 12, netAvailable: true, institutionalAllowed: true },
        { expectedKg: 12.5, netAvailable: true, institutionalAllowed: true },
      ],
    }] : []);
  const knowledge: SpatialKnowledge | undefined = short ? undefined : request.variant.endsWith('-adaptative') ? {
    schemaVersion: 1, mode: 'adaptive', alpha: .5,
    initial: zones.map((zone, i) => ({ accountId: account1, zone, expectedKg: i === 0 ? 12 : 12.5,
      provenance: 'Estimation initiale synthétique, kg par cycle' })),
  } : fixed;
  const compiled = planSpatialChoice({ ...historical, program }, zones, terms, { [boat.id]: accounts[0]! }, knowledge,
    prospects(request.variant));
  const [first, second] = compiled.projections;
  const left = first.plan.fishing, right = second.plan.fishing;
  const native = compiled.nativeRequest;
  if (entry.profile.id === 'programme' || conditioned) {
    // The historical static witness keeps both nets in the physical graph, even when B is unused.
    const economy = { ...first.economy.configuration,
      trips: first.economy.configuration.trips.map((trip, order) => ({ ...trip, order })) };
    const base = { ...native, trips: first.plan.nativeRequest.trips, economy };
    const { spatialChoice: _choice, ...unconditional } = base;
    const departure = conditioned ? compileNativeDeparture({ ...first.economy, configuration: economy },
      left.operations, base.trips, 'cash-constraint',
      accounts.map(account => ({ initialCash: account.initialCash, minimumCash: 0,
        forecast: { mode: account.fuel.mode, fuelPrice: account.fuelPrice, rate: account.fuel.rate,
          feePerTrip: account.otherPerTrip, provenance: 'Paramètres synthétiques déclarés pour l’atelier' } }))).departurePolicy : undefined;
    return { nativeRequest: { ...unconditional, ...(departure ? { departurePolicy: departure } : {}) },
      plan: first.plan, accounts, trips: first.economy.identities.trips, departure, choice: undefined, reserves };
  }

  const operations = [...left.operations, ...right.operations];
  const mobilityTrips = [...left.mobility.trips, ...right.mobility.trips];
  const nets = new Map(left.nets);
  const trips = [...compiled.tripIds];
  const choice: NativeSpatialChoiceConfiguration = native.spatialChoice;
  const baseProgram = { ...program, nets: [...program.nets], boats: [...program.boats] };
  if (entry.profile.id === 'collectif') {
    // 10C copies the validated X1–X2/X4 itineraries. Actor 2 has different gear footprints
    // and exactly the historical quarter-day offset. Reuse the compiled stage lengths.
    const offset = .25;
    const other = template.boats[1]!;
    const central = left.nets.get(net.id)!.geometry;
    const portions = central.portions.slice(0, -1);
    const geometryA2 = { ...central, id: 'G1-10C', portions,
      coordinates: [portions[0]!.coordinates[0], ...portions.map(p => p.coordinates[1])],
      lengthKm: portions.reduce((km, p) => km + p.lengthKm, 0), unassignedKm: 0 };
    const geometryB2 = { ...fishingCatalog.geometries.find(g => g.id === 'G3')!, siteId: geometryB.siteId };
    for (const [i, geometry] of [geometryA2, geometryB2].entries()) {
      const id = i === 0 ? 'F002' : 'F002-b';
      const gear = { ...net, id, geometryId: geometry.id, boatId: other.id, declaredLengthKm: geometry.lengthKm };
      baseProgram.nets.push(gear);
      nets.set(id, { ...left.nets.get(net.id)!, net: gear, geometry, index: i + 2 });
      const lengths = new Map<number, number>();
      for (const part of geometry.portions) {
        if (!part.cellId) continue;
        const cell = native.ecology.cells.findIndex(c => c.id === part.cellId);
        if (cell < 0) throw new Error('Cellule 10C inconnue.');
        lengths.set(cell, (lengths.get(cell) ?? 0) + part.lengthKm);
      }
      for (const [cell, lengthKm] of lengths) native.ecology.shares.push({ net: i + 2, cell, lengthKm, beta: historical.betaKmPerDay });
    }
    const secondOps = operations.map(({ trip, net, operation }) => ({
      trip: { ...trip, id: trip.id.replace('P001', other.id), netId: trip.netId.replace('F001', 'F002'),
        timing: 'startDay' in trip.timing ? { startDay: trip.timing.startDay + offset } : trip.timing },
      net: net + 2, operation,
    }));
    baseProgram.boats.push({ ...other, trips: secondOps.map(op => op.trip) });
    const size = native.trips.length;
    mobilityTrips.push(...mobilityTrips.map(motion =>
      ({ ...motion, boat: { ...motion.boat, id: other.id, startDay: motion.boat.startDay + offset } })));
    native.trips.push(...native.trips.map(trip => ({ ...trip, startDay: trip.startDay + offset, net: trip.net + 2 })));
    native.economy.trips.push(...native.economy.trips.map((trip, i) => ({ ...trip, boat: 1, order: size + i })));
    native.economy.tariffs.push(tariffs(accounts[1]!));
    native.netCount = 4;
    native.ecology.recovery = { boatCount: 2, netBoats: [0, 0, 1, 1] };
    choice.opportunities.push(...choice.opportunities.map<NativeSpatialChoiceConfiguration['opportunities'][number]>(op => ({
      ...op, id: op.id.replace('P001', other.id), accountId: account2, boat: 1, day: op.day + offset,
      alternatives: [
        { ...op.alternatives[0], trips: op.alternatives[0].trips.map(i => i + size) },
        { ...op.alternatives[1], trips: op.alternatives[1].trips.map(i => i + size) },
      ],
    })));
    choice.interactions = { schemaVersion: 1, accounts: [{ accountId: account2, model: 'M2',
      redistribution: { ...redistribution, provenance: 'Hypothèse synthétique de 10B-P' } }] };
    operations.push(...secondOps);
    trips.push(...secondOps.map(({ trip }) => trip.id));
  }
  const fishing = { ...left, request: baseProgram, operations, nets,
    mobility: { ...left.mobility, trips: mobilityTrips,
      count: mobilityTrips.reduce((total, motion) => total + 1 + motion.stages.length, 0) } };
  const plan = { ...first.plan, nativeRequest: native, fishing, configuration: { ...historical, program: baseProgram } };
  return { nativeRequest: native, plan, accounts, trips, choice, departure: undefined, reserves };
}

export function readWorkshopNative(value: unknown, workshop: ReturnType<typeof planWorkshop>) {
  const invalid = () => new Error('Trace native d’atelier incomplète ou incompatible.');
  const raw = value as { nativeSpatialChoice?: NativeSpatialChoiceResult; nativeDeparture?: NativeDepartureResult;
    nativeEconomy?: NativeWorkshopEconomy; nativeMs: number;
    emissions: [number, number, number, string][]; netEmissions: [number, number, number, string][] };
  const { nativeSpatialChoice: choice, nativeDeparture: departure, nativeEconomy: economy } = raw ?? {};
  if (raw?.nativeMs > workshopNativeBudgetMs) throw new ApiError('ENGINE_TIMEOUT', 'Budget moteur de 30 s dépassé.', 504);
  const accountState = (row: unknown) => Array.isArray(row) && row.length === nativeAccountColumns.length && row.every(Number.isFinite);
  if (!economy || !isDeepStrictEqual(economy.columns, nativeAccountColumns) ||
      economy.accounts?.length !== workshop.accounts.length || !economy.accounts.every(accountState) ||
      !Array.isArray(economy.transactions) || !Array.isArray(economy.observations) ||
      economy.transactions.some(tx => !accountState(tx.before) || !accountState(tx.after) ||
        !Number.isFinite(tx.day) || !Number.isFinite(tx.quantity) || !workshop.trips[tx.trip] || !economy.accounts[tx.boat]))
    throw invalid();
  let executed: Set<number> | undefined;
  if (workshop.choice) {
    if (choice?.provenance !== nativeSpatialChoiceProvenance ||
        choice.decisions?.length !== workshop.choice.opportunities.length ||
        Boolean(choice.anticipation) !== Boolean(workshop.choice.anticipation) ||
        Boolean(choice.modelSelection) !== Boolean(workshop.choice.anticipation?.modelSelection)) throw invalid();
    executed = new Set();
    const opportunities = new Map(workshop.choice.opportunities.map(op => [op.id, op]));
    for (const row of choice.decisions) {
      const op = opportunities.get(row.id);
      if (!op || op.accountId !== row.accountId || op.day !== row.day || op.policy !== row.policy ||
          (row.selected !== 'A' && row.selected !== 'B' && row.selected !== 'stay') ||
          Boolean(row.anticipation) !== Boolean(choice.anticipation) ||
          ![0, 1].every(i => op.alternatives[i]?.zone === row.alternatives[i]?.zone &&
            isDeepStrictEqual(op.alternatives[i]?.trips, row.alternatives[i]?.trips) &&
            row.alternatives[i]?.activity === (row.selected === (i === 0 ? 'A' : 'B') ? 'activated' : 'cancelled'))) throw invalid();
      opportunities.delete(row.id);
      if (row.selected !== 'stay') op.alternatives[row.selected === 'A' ? 0 : 1].trips.forEach(i => executed!.add(i));
    }
  } else if (choice) throw invalid();
  if (workshop.departure) {
    if (departure?.provenance !== nativeDepartureProvenance ||
        departure.decisions?.length !== workshop.departure.opportunities.length) throw invalid();
    executed = new Set();
    for (const row of departure.decisions) {
      const op = workshop.departure.opportunities.find(op => op.id === row.id);
      if (!op || op.day !== row.day || op.accountId !== row.accountId || !isDeepStrictEqual(op.trips, row.trips)) throw invalid();
      if (row.verdict === 'authorized') op.trips.forEach(i => executed!.add(i));
    }
  } else if (departure) throw invalid();
  if (executed && economy.transactions.some(tx => !executed.has(tx.trip))) throw invalid();
  const physical = readCoupledResult(value, workshop.plan, executed);
  return { physical, economy, trace: { emissions: raw.emissions, netEmissions: raw.netEmissions },
    ...(choice ? { choice } : {}), ...(departure ? { departure } : {}) };
}
