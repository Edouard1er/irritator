import pure from '../../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import { ApiError } from '../../../../packages/contracts/index.js';
import {
  coupledBalanceColumns, coupledCellColumns, coupledRecoveryColumns, coupledSampleSteps, coupledShareColumns,
  type CoupledEdge, type CoupledRequest, type CoupledResult, type CoupledShare,
} from '../../../../packages/contracts/guiers-coupled.js';
import { effortAt, fishingLimits, fishingPresets, makeFishingPreset,
  type FishingPreset, type FishingRequest,
} from '../../../../packages/contracts/guiers-fishing.js';
import { fishingCatalog, parseFishingRequest, planFishing, readFishingResult } from './guiers-fishing.js';
import { readNativeRecovery } from './guiers-recovery.js';

function invalid(message: string): never {
  throw new ApiError('INVALID_MODEL', message, 400);
}

export function parseCoupledRequest(value: unknown): CoupledRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Requête couplée invalide.');
  const { schemaVersion, betaKmPerDay, sampleStepDay, program, preset, repeatCycles, nativeRecovery, ...rest } =
    value as Record<string, unknown>;
  const step = coupledSampleSteps.find(step => step === sampleStepDay);
  if (Object.keys(rest).length || schemaVersion !== 1 || typeof betaKmPerDay !== 'number' ||
      !Number.isFinite(betaKmPerDay) || betaKmPerDay < 0 || betaKmPerDay > 1 || step === undefined ||
      (nativeRecovery !== undefined && typeof nativeRecovery !== 'boolean'))
    invalid('Version, pas ou capturabilité hors limites.');
  const common = { schemaVersion: 1 as const, betaKmPerDay, sampleStepDay: step,
    ...(nativeRecovery ? { nativeRecovery } : {}) };
  if (program !== undefined) {
    if (preset !== undefined || repeatCycles !== undefined) invalid('Choisir un programme ou un scénario.');
    return { ...common, program: parseFishingRequest(program) };
  }
  if (typeof preset !== 'string' || !Object.hasOwn(fishingPresets, preset))
    invalid('Scénario de pêche inconnu.');
  if (repeatCycles === undefined) return { ...common, preset: preset as FishingPreset };
  if (typeof repeatCycles !== 'number' || !Number.isInteger(repeatCycles) || repeatCycles < 1 ||
      repeatCycles > Math.floor(fishingLimits.trips / (preset === 'reference' ? 3 : 20)))
    invalid('Nombre de cycles hors budget.');
  return { ...common, preset: preset as FishingPreset, repeatCycles };
}

function programFor(configuration: CoupledRequest): FishingRequest {
  if ('program' in configuration) return configuration.program;
  const request = makeFishingPreset(fishingCatalog, configuration.preset);
  const cycles = configuration.repeatCycles ?? 1;
  if (cycles === 1) return request;
  const duration = 2;
  return { ...request, endDay: Math.max(request.endDay, duration * cycles),
    boats: request.boats.map(boat => ({ ...boat, trips: Array.from({ length: cycles }, (_, i) =>
      boat.trips.map(trip => ({ ...trip, id: trip.id + '-' + (i + 1),
        timing: 'startDay' in trip.timing ? { startDay: trip.timing.startDay + duration * i } : trip.timing }))).flat() })) };
}

const cells = pure.populations.map(({ id, areaKm2, initialBiomassKg }) => ({ id, areaKm2, initialBiomassKg }));
const cellIndices = new Map(cells.map((cell, i) => [cell.id, i]));
const edges: CoupledEdge[] = pure.edges.map(({ id, sourceId, targetId, conductanceKm2PerDay }) => ({
  id, from: cellIndices.get(sourceId)!, to: cellIndices.get(targetId)!, conductance: conductanceKm2PerDay,
}));
const cellWidth = coupledCellColumns.length;
const shareWidth = coupledShareColumns.length;
const balanceWidth = coupledBalanceColumns.length;

export function planCoupled(configuration: CoupledRequest) {
  const fishing = planFishing(programFor(configuration));
  const shares: CoupledShare[] = [];
  for (const { index, geometry } of fishing.nets.values()) {
    const lengths = new Map<number, number>();
    for (const portion of geometry.portions) {
      if (!portion.cellId) continue;
      const cell = cellIndices.get(portion.cellId);
      if (cell === undefined) throw new Error('Population de pêche absente du graphe écologique.');
      lengths.set(cell, (lengths.get(cell) ?? 0) + portion.lengthKm);
    }
    for (const [cell, lengthKm] of lengths)
      shares.push({ net: index, cell, lengthKm, beta: configuration.betaKmPerDay });
  }
  const boundaryDays = fishing.reserves?.result.boundaryDays;
  const boats = new Map(fishing.request.boats.map((boat, i) => [boat.id, i]));
  const recovery = configuration.nativeRecovery ? { boatCount: boats.size,
    netBoats: fishing.request.nets.map(net => boats.get(net.boatId)!) } : undefined;
  const ecology = { cells, edges, shares, quantumDensity: pure.simulation.quantum.value,
    sampleStepDay: configuration.sampleStepDay, ...(boundaryDays?.length ? { observationDays: boundaryDays } : {}),
    ...(recovery ? { recovery } : {}) };
  const count = Math.ceil(fishing.request.endDay / ecology.sampleStepDay) + 1 + fishing.operations.length +
    (boundaryDays?.length ?? 0);
  const nativeRequest = { ...fishing.nativeRequest, ecology };
  const recoveryWidth = recovery ? recovery.boatCount + recovery.netBoats.length + coupledRecoveryColumns.length : 0;
  if (count * (1 + balanceWidth + cellWidth * cells.length + edges.length + shareWidth * shares.length + recoveryWidth) > 1_000_000 ||
      Buffer.byteLength(JSON.stringify(nativeRequest)) > fishingLimits.configurationBytes)
    throw new ApiError('COMPUTATION_LIMIT', 'Budget de collecte couplée dépassé.', 422);
  return { fishing, configuration, nativeRequest };
}

const close = (a: number, b: number, tolerance = 1e-9) => Math.abs(a - b) <= tolerance;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const inconsistency = () => new Error('Résultat couplé natif incomplet ou incohérent.');

export function readCoupledResult(value: unknown, plan: ReturnType<typeof planCoupled>,
  executed?: ReadonlySet<number>): Omit<CoupledResult, 'runId'> {
  const activity = readFishingResult(value, plan.fishing, executed);
  const raw = value as { coupled?: Record<string, unknown>; nativeMs: number };
  const data = raw.coupled;
  if (!data || typeof data.engineVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(data.engineVersion) ||
      typeof data.coreSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(data.coreSha256)) throw inconsistency();
  function numbers(key: string, count?: number): number[] {
    const values = data![key];
    if (!Array.isArray(values) || (count !== undefined && values.length !== count) ||
        !values.every(finite)) throw inconsistency();
    return values;
  }
  function counter(key: string, minimum: number, integer = true) {
    const value = data![key];
    if (!finite(value) || value < minimum || (integer && !Number.isSafeInteger(value))) throw inconsistency();
    return value;
  }
  const { shares, sampleStepDay, quantumDensity } = plan.nativeRequest.ecology;
  const dates = numbers('dates');
  const intervals = Math.ceil(activity.endDay / sampleStepDay);
  const expectedDates = new Set([0, activity.endDay, ...activity.events.map(event => event.day),
    ...(activity.reserves?.boundaryDays ?? [])]);
  for (let i = 1; i < intervals && i * sampleStepDay < activity.endDay; i++)
    expectedDates.add(i * sampleStepDay);
  if (dates.length !== expectedDates.size ||
      dates.some((date, i) => !expectedDates.has(date) || (i > 0 && date <= dates[i - 1]!))) throw inconsistency();
  const stocks = numbers('cells', dates.length * cells.length * cellWidth);
  const catchRows = numbers('shares', dates.length * shares.length * shareWidth);
  const flux = numbers('flux', dates.length * edges.length);
  const mass = numbers('mass', dates.length * balanceWidth);
  const initial = cells.reduce((sum, cell) => sum + cell.initialBiomassKg, 0);
  const previous = shares.map(() => 0);
  let maximumMassResidualKg = 0;
  let maximumLocalResidualKg = 0;
  for (const [frame, day] of dates.entries()) {
    const byCell = cells.map(() => ({ rate: 0, caught: 0 }));
    let caught = 0;
    let free = 0;
    for (const [i, share] of shares.entries()) {
      const offset = (frame * shares.length + i) * shareWidth;
      const [effort, rate, cumulative] = catchRows.slice(offset, offset + shareWidth) as [number, number, number];
      const active = activity.nets[share.net]!.immersions.some(interval =>
        interval.fromDay <= day && (interval.toDay === null || day < interval.toDay));
      const density = stocks[(frame * cells.length + share.cell) * cellWidth + 1]!;
      if (!close(effort, active ? share.lengthKm : 0) || rate < -1e-12 ||
          !close(rate, share.beta * effort * density) || cumulative < previous[i]! - 1e-12) throw inconsistency();
      previous[i] = cumulative;
      byCell[share.cell]!.rate += rate;
      byCell[share.cell]!.caught += cumulative;
      caught += cumulative;
    }
    for (const [i, cell] of cells.entries()) {
      const offset = (frame * cells.length + i) * cellWidth;
      const stock = stocks[offset]!, density = stocks[offset + 1]!, activeKm = stocks[offset + 2]!;
      const rate = stocks[offset + 3]!, diffusion = stocks[offset + 4]!, residual = stocks[offset + 5]!;
      const { rate: expectedRate, caught } = byCell[i]!;
      if ((activeKm !== 0 || rate !== 0) && plan.fishing.reserves?.matching([cell.id], day, day, true).length)
        throw inconsistency();
      if (stock < -1e-12 || density < -1e-12 || !close(rate, expectedRate) ||
          !close(activeKm, effortAt(activity.effort.cells[cell.id] ?? [], day).activeKm) ||
          !close(residual, stock + caught - diffusion - cell.initialBiomassKg) ||
          Math.abs(residual) > 1e-9 + 1e-11 * cell.initialBiomassKg) throw inconsistency();
      maximumLocalResidualKg = Math.max(maximumLocalResidualKg, Math.abs(residual));
      free += stock;
    }
    for (const [i, edge] of edges.entries()) {
      const densityAt = (cell: number) => stocks[(frame * cells.length + cell) * cellWidth + 1]!;
      if (!close(flux[frame * edges.length + i]!, edge.conductance * (densityAt(edge.from) - densityAt(edge.to))))
        throw inconsistency();
    }
    const residual = mass[frame * balanceWidth + 2]!;
    if (!close(mass[frame * balanceWidth]!, free) || !close(mass[frame * balanceWidth + 1]!, caught) ||
        !close(residual, free + caught - initial) || Math.abs(residual) > 1e-9 + 1e-11 * initial) throw inconsistency();
    maximumMassResidualKg = Math.max(maximumMassResidualKg, Math.abs(residual));
  }
  const series = { dates, cells: stocks, flux, shares: catchRows, mass };
  if (Boolean(plan.configuration.nativeRecovery) !== Object.hasOwn(data, 'recovery')) throw inconsistency();
  const recovery = plan.configuration.nativeRecovery ? readNativeRecovery(data.recovery, activity, series, shares, initial) : undefined;
  return { schemaVersion: 1, kind: 'guiers-coupled', configuration: plan.configuration,
    parameters: { growthPerDay: 0, quantumDensityKgKm2: quantumDensity, betaKmPerDay: plan.configuration.betaKmPerDay },
    cells, edges, shares, activity, series, ...(recovery ? { recovery } : {}),
    diagnostics: { physicalSteps: counter('physicalSteps', activity.diagnostics.nativeSteps),
      transitions: counter('transitions', activity.diagnostics.nativeEmissions), messages: counter('messages', 0),
      models: counter('models', activity.diagnostics.nativeModels + 2 * cells.length),
      connections: counter('connections', activity.diagnostics.nativeModels - activity.nets.length),
      collectionMs: counter('collectionMs', 0, false), nativeMs: raw.nativeMs,
      maximumMassResidualKg, maximumLocalResidualKg },
    provenance: { engineVersion: data.engineVersion, coreSha256: data.coreSha256,
      observations: 'native-qss3-after-physical-closure', diffusionIntegral: 'native-flux-polynomial-integral',
      recovery: recovery ? 'native-hsm-dated-qss3-transfer' : 'attribution-at-operation-from-native-cumulative' } };
}
