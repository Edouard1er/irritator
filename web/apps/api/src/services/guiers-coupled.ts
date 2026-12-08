import pure from '../../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { ApiError } from '../../../../packages/contracts/index.js';
import {
  coupledBalanceColumns, coupledCellColumns, coupledRecoveryColumns, coupledSampleSteps, coupledShareColumns, regularObservationDates,
  type CoupledEdge, type CoupledRequest, type CoupledResult, type CoupledShare,
} from '../../../../packages/contracts/guiers-coupled.js';
import { effortAt, fishingPresets, makeFishingPreset,
  type FishingPreset, type FishingRequest,
} from '../../../../packages/contracts/guiers-fishing.js';
import { fishingCatalog, parseFishingRequest, planFishing, readFishingResult } from './guiers-fishing.js';
import { readNativeRecovery } from './guiers-recovery.js';
import { ecologyProfileSources, ecologyRandomAlgorithm, type EcologyRequest, type EcologyResult,
  type PreparedEcology } from '../../../../packages/contracts/guiers-ecology.js';
import { ecologicalReference, historicalReference } from './guiers-resolution.js';
import { checkGuiersBudget, guiersBudget } from './guiers-budget.js';
import { effectivePressureAt, isExperimentalReserve, reservePressure as pressureAt } from '../../../../packages/contracts/guiers-reserves.js';
import { protectedPopulations } from './guiers-reserve-geometry.js';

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
  if (typeof repeatCycles !== 'number' || !Number.isSafeInteger(repeatCycles) || repeatCycles < 1)
    invalid('Nombre de cycles invalide.');
  checkGuiersBudget('cycles du scénario', repeatCycles, Math.floor(guiersBudget.endDay / 2), 'GUIERS_END_DAY');
  checkGuiersBudget('opérations du scénario', repeatCycles * (preset === 'reference' ? 3 : 20),
    guiersBudget.operations, 'GUIERS_OPERATIONS');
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

const cellWidth = coupledCellColumns.length;
const shareWidth = coupledShareColumns.length;
const balanceWidth = coupledBalanceColumns.length;

function observationDates(endDay: number, sampleStepDay: number, events: Iterable<number>, boundaries: readonly number[] = []) {
  return new Set([...regularObservationDates(endDay, sampleStepDay), ...events, ...boundaries]);
}

export function planCoupled(configuration: CoupledRequest,
  extension?: { requested: EcologyRequest; initial: PreparedEcology }, preparedFishing?: ReturnType<typeof planFishing>) {
  const started = performance.now();
  const fishing = preparedFishing ?? planFishing(programFor(configuration));
  const ecologyConfiguration = extension?.requested.ecology;
  const selection = extension?.requested.reference;
  const reference = selection ? ecologicalReference(selection.id) : historicalReference;
  const referenceCells = reference.cells.map(({ id, areaKm2, initialBiomassKg }) => ({ id, areaKm2, initialBiomassKg }));
  const cellIndices = new Map(referenceCells.map((cell, i) => [cell.id, i]));
  const profile = selection?.diffusion;
  const growthPerDay = ecologyConfiguration?.mechanisms.growth ? ecologyConfiguration.growthPerDay : 0;
  const factor = !ecologyConfiguration ? 1 :
    !ecologyConfiguration.mechanisms.diffusion ? 0 : profile?.kind === 'historical-length' ? profile.factor :
      profile?.kind === 'fick-grid-normal' ? profile.diffusivityKm2PerDay : ecologyConfiguration.diffusionFactor;
  const cells = extension ? referenceCells.map((cell, i) => {
    const prepared = extension.initial.cells[i]!;
    if (prepared.id !== cell.id) throw new Error('Ordre des populations écologiques incohérent.');
    return { ...cell, initialBiomassKg: prepared.initialBiomassKg };
  }) : referenceCells;
  const edges: CoupledEdge[] = factor === 0 ? [] : reference.edges.map(({ id, from, to, conductance, conductancePerDiffusivity }) =>
    ({ id, from, to, conductance: factor * (profile?.kind === 'fick-grid-normal' ? conductancePerDiffusivity : conductance) }));
  const shares: CoupledShare[] = [];
  const boundaryDays = fishing.reserves?.result.boundaryDays;
  const pressureDates = [...new Set([0, ...(boundaryDays ?? [])])];
  const geometryPolicy = fishing.reserves?.geographic.length ? fishing.reserves : undefined;
  for (const { index, geometry } of fishing.nets.values()) {
    const lengths = new Map<number, number>();
    const pieces = new Map<number, ReturnType<NonNullable<typeof geometryPolicy>['pieces']>>();
    for (const portion of geometry.portions) {
      if (!portion.cellId) continue;
      const cell = cellIndices.get(portion.cellId);
      if (cell === undefined) throw new Error('Population de pêche absente du graphe écologique.');
      lengths.set(cell, (lengths.get(cell) ?? 0) + portion.lengthKm);
      if (geometryPolicy) {
        const current = pieces.get(cell) ?? [];
        current.push(...geometryPolicy.pieces(portion));
        pieces.set(cell, current);
      }
    }
    for (const [cell, lengthKm] of lengths) {
      const contributions = pieces.get(cell);
      if (!contributions?.some(piece => piece.covering.length)) {
        shares.push({ net: index, cell, lengthKm, beta: configuration.betaKmPerDay });
        continue;
      }
      const groups = new Map<string, (typeof contributions)[number]>();
      for (const piece of contributions) {
        if (!(piece.lengthKm > 0)) continue;
        const key = JSON.stringify(piece.covering.map(rule => rule.id).sort());
        const previous = groups.get(key);
        if (previous) previous.lengthKm += piece.lengthKm;
        else groups.set(key, { ...piece });
      }
      for (const { lengthKm, covering } of groups.values()) {
        const share: CoupledShare = { net: index, cell, lengthKm, beta: configuration.betaKmPerDay,
          reserveIds: covering.map(rule => rule.id).sort() };
        const schedule: [number, number][] = [];
        for (const day of pressureDates) {
          const coefficient = pressureAt(covering, day);
          if (coefficient !== schedule.at(-1)?.[1]) schedule.push([day, coefficient]);
        }
        if (schedule.length > 1 || schedule[0]?.[1] !== 1) share.pressure = schedule;
        shares.push(share);
      }
    }
  }
  const { reservePressure, ...nativeFishing } = fishing.nativeRequest;
  const boats = new Map(fishing.request.boats.map((boat, i) => [boat.id, i]));
  const recovery = configuration.nativeRecovery ? { boatCount: boats.size,
    netBoats: fishing.request.nets.map(net => boats.get(net.boatId)!) } : undefined;
  const ecology = { cells: extension ? cells.map(cell => ({ ...cell, growthPerDay,
    capacityDensityKgKm2: extension.initial.kappa })) : cells,
    edges, shares, quantumDensity: selection?.quantumDensityKgKm2 ?? (growthPerDay > 0 ? 0.00025 : pure.simulation.quantum.value),
    ...(extension ? { reactionVersion: 1 } : {}),
    sampleStepDay: configuration.sampleStepDay, ...(boundaryDays?.length ? { observationDays: boundaryDays } : {}),
    ...(reservePressure ? { reservePressure } : {}),
    ...(recovery ? { recovery } : {}) };
  const biologicalModels = ecology.cells.length * (growthPerDay > 0 ? 13 : 3) +
    5 * ecology.edges.length + 7 * ecology.shares.length;
  const maximumObservationDates = Math.ceil(fishing.request.endDay / ecology.sampleStepDay) + 1 + fishing.operations.length +
    (boundaryDays?.length ?? 0);
  const plannedObservationDates = observationDates(fishing.request.endDay, ecology.sampleStepDay,
    fishing.schedule.map(operation => operation.operationDay).filter(day => day <= fishing.request.endDay), boundaryDays).size;
  const nativeRequest = { ...nativeFishing, ecology };
  const schedules = new Map<number, number>();
  const distinctSchedules = new Set<string>();
  let pressureModels = 0;
  for (const { pressure } of shares) {
    if (!pressure || pressure.length <= 1) continue;
    const key = JSON.stringify(pressure);
    if (!distinctSchedules.has(key)) pressureModels += 1 + pressure.length;
    distinctSchedules.add(key);
    pressureModels++;
  }
  if (reservePressure) for (const { cell } of shares) {
    let changes = schedules.get(cell);
    if (changes === undefined) {
      const dates = [...new Set([0, ...(boundaryDays ?? [])])];
      const schedule: [number, number][] = [];
      for (const day of dates) {
        const coefficient = fishing.reserves!.pressure(cells[cell]!.id, day);
        if (schedule.at(-1)?.[1] !== coefficient) schedule.push([day, coefficient]);
      }
      changes = schedule.length;
      schedules.set(cell, changes);
      if (changes > 1) {
        const key = JSON.stringify(schedule);
        if (!distinctSchedules.has(key)) pressureModels += 1 + changes;
        distinctSchedules.add(key);
      }
    }
    if (changes > 1) ++pressureModels;
  }
  const recoveryWidth = recovery ? recovery.boatCount + recovery.netBoats.length + coupledRecoveryColumns.length : 0;
  const reactionWidth = extension ? 1 + cells.length + edges.length : 0;
  const estimatedObservationValues = plannedObservationDates * (1 + balanceWidth + cellWidth * cells.length + edges.length +
    shareWidth * shares.length + recoveryWidth + reactionWidth);
  checkGuiersBudget('contributions spatiales de filet', shares.length, guiersBudget.contributions, 'GUIERS_CONTRIBUTIONS');
  checkGuiersBudget('valeurs de collecte', estimatedObservationValues, guiersBudget.observationValues, 'GUIERS_OBSERVATION_VALUES');
  const bytes = Buffer.byteLength(JSON.stringify(nativeRequest));
  checkGuiersBudget('octets de configuration couplée', bytes, guiersBudget.nativeBytes, 'GUIERS_NATIVE_BYTES');
  const populationFractions = geometryPolicy ? protectedPopulations(geometryPolicy.geographic, cells, reference.map) : undefined;
  return { fishing, configuration, nativeRequest, cells, edges, extension, reference: reference.manifest, growthPerDay, factor, estimatedObservationValues,
    populationFractions,
    maximumObservationDates, plannedObservationDates, pressureModels, biologicalModels, bytes,
    preparationMs: performance.now() - started };
}

const close = (a: number, b: number, tolerance = 1e-9) => Math.abs(a - b) <= tolerance;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const inconsistency = () => new Error('Résultat couplé natif incomplet ou incohérent.');

function readCoupledPhysical(value: unknown, plan: ReturnType<typeof planCoupled>, executed?: ReadonlySet<number>) {
  const { cells, edges, extension } = plan;
  const activity = readFishingResult(value, plan.fishing, executed);
  if (plan.populationFractions && activity.reserves) {
    const areas = new Map(plan.cells.map(({ id, areaKm2 }) => [id, areaKm2]));
    activity.reserves.populationFractions = plan.populationFractions;
    activity.reserves.areasKm2 = { ...activity.reserves.areasKm2, ...Object.fromEntries(
      Object.entries(plan.populationFractions).map(([id, fractions]) => [id,
        Object.entries(fractions).reduce((sum, [cell, fraction]) => sum + areas.get(cell)! * fraction, 0)])) };
  }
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
  if (plan.nativeRequest.ecology.reservePressure && data.pressureVersion !== 1)
    throw new ApiError('RUNNER_INCOMPATIBLE', 'Le moteur local doit prendre en charge la pression de pêche résiduelle 11E.', 503);
  const dates = numbers('dates');
  const expectedDates = observationDates(activity.endDay, sampleStepDay,
    activity.events.map(event => event.day), activity.reserves?.boundaryDays);
  if (dates.length !== expectedDates.size ||
      dates.some((date, i) => !expectedDates.has(date) || (i > 0 && date <= dates[i - 1]!))) throw inconsistency();
  const stocks = numbers('cells', dates.length * cells.length * cellWidth);
  const catchRows = numbers('shares', dates.length * shares.length * shareWidth);
  const flux = numbers('flux', dates.length * edges.length);
  const mass = numbers('mass', dates.length * balanceWidth);
  if (extension && data.reactionVersion !== 1)
    throw new ApiError('RUNNER_INCOMPATIBLE', 'Le moteur local doit prendre en charge les observations écologiques 11C.', 503);
  const productionKg = extension ? numbers('productionKg', dates.length * cells.length) : undefined;
  const productionTotalKg = extension ? numbers('productionTotalKg', dates.length) : undefined;
  const edgeIntegralsKg = extension ? numbers('edgeIntegralsKg', dates.length * edges.length) : undefined;
  const initial = cells.reduce((sum, cell) => sum + cell.initialBiomassKg, 0);
  const previous = shares.map(() => 0);
  const geographic = activity.reserves?.configuration.schemaVersion === 3;
  let maximumMassResidualKg = 0;
  let maximumLocalResidualKg = 0;
  for (const [frame, day] of dates.entries()) {
    const byCell = cells.map(() => ({ rate: 0, caught: 0, effective: 0, nominal: 0 }));
    const coefficients = plan.fishing.reserves && cells.map(cell => plan.fishing.reserves!.pressure(cell.id, day));
    const integratedDiffusion = cells.map(() => 0);
    if (edgeIntegralsKg) for (const [i, edge] of edges.entries()) {
      const transfer = edgeIntegralsKg[frame * edges.length + i]!;
      integratedDiffusion[edge.from]! -= transfer;
      integratedDiffusion[edge.to]! += transfer;
    }
    let caught = 0;
    let free = 0;
    let production = 0;
    for (const [i, share] of shares.entries()) {
      const offset = (frame * shares.length + i) * shareWidth;
      const [effort, rate, cumulative] = catchRows.slice(offset, offset + shareWidth) as [number, number, number];
      const active = activity.nets[share.net]!.immersions.some(interval =>
        interval.fromDay <= day && (interval.toDay === null || day < interval.toDay));
      const density = stocks[(frame * cells.length + share.cell) * cellWidth + 1]!;
      const coefficient = share.pressure?.findLast(([date]) => date <= day)?.[1] ?? coefficients?.[share.cell] ?? 1;
      if (!close(effort, active ? share.lengthKm * coefficient : 0) || rate < -1e-12 ||
          !close(rate, share.beta * effort * density) || cumulative < previous[i]! - 1e-12) throw inconsistency();
      previous[i] = cumulative;
      byCell[share.cell]!.rate += rate;
      byCell[share.cell]!.caught += cumulative;
      byCell[share.cell]!.effective += effort;
      if (active) byCell[share.cell]!.nominal += share.lengthKm;
      caught += cumulative;
    }
    for (const [i, cell] of cells.entries()) {
      const offset = (frame * cells.length + i) * cellWidth;
      const stock = stocks[offset]!, density = stocks[offset + 1]!, activeKm = stocks[offset + 2]!;
      const rate = stocks[offset + 3]!, diffusion = stocks[offset + 4]!, residual = stocks[offset + 5]!;
      const reaction = productionKg?.[frame * cells.length + i] ?? 0;
      if (extension && (!close(diffusion, integratedDiffusion[i]!) ||
          ((day === 0 || plan.growthPerDay === 0) && reaction !== 0) ||
          (day === 0 && !close(stock, cell.initialBiomassKg)))) throw inconsistency();
      const { rate: expectedRate, caught, effective, nominal: expectedNominal } = byCell[i]!;
      const nominal = effortAt(activity.effort.cells[cell.id] ?? [], day).activeKm;
      if ((nominal !== 0 || activeKm !== 0 || rate !== 0) && plan.fishing.reserves?.matching([cell.id], day, day, true)
        .some(row => !isExperimentalReserve(row)))
        throw inconsistency();
      if (stock < -1e-12 || density < -1e-12 || !close(rate, expectedRate) ||
          !close(activeKm, effective) || (geographic ? !close(nominal, expectedNominal) :
            !close(activeKm, nominal * (coefficients?.[i] ?? 1))) ||
          !close(residual, stock + caught - diffusion - reaction - cell.initialBiomassKg) ||
          Math.abs(residual) > 1e-9 + 1e-11 * cell.initialBiomassKg) throw inconsistency();
      maximumLocalResidualKg = Math.max(maximumLocalResidualKg, Math.abs(residual));
      free += stock;
      production += reaction;
    }
    if (geographic && activity.pressure &&
        !close(byCell.reduce((sum, row) => sum + row.effective, 0), effectivePressureAt(activity.pressure.lake, day).activeKm))
      throw inconsistency();
    for (const [i, edge] of edges.entries()) {
      const densityAt = (cell: number) => stocks[(frame * cells.length + cell) * cellWidth + 1]!;
      if (!close(flux[frame * edges.length + i]!, edge.conductance * (densityAt(edge.from) - densityAt(edge.to))))
        throw inconsistency();
    }
    const residual = mass[frame * balanceWidth + 2]!;
    if (!close(mass[frame * balanceWidth]!, free) || !close(mass[frame * balanceWidth + 1]!, caught) ||
        !close(productionTotalKg?.[frame] ?? 0, production) ||
        !close(residual, free + caught - production - initial) || Math.abs(residual) > 1e-9 + 1e-11 * initial) throw inconsistency();
    maximumMassResidualKg = Math.max(maximumMassResidualKg, Math.abs(residual));
  }
  const series = { dates, cells: stocks, flux, shares: catchRows, mass };
  if (Boolean(plan.configuration.nativeRecovery) !== Object.hasOwn(data, 'recovery')) throw inconsistency();
  const recovery = plan.configuration.nativeRecovery ?
    readNativeRecovery(data.recovery, activity, series, shares, initial, productionTotalKg) : undefined;
  const diagnostics = { physicalSteps: counter('physicalSteps', activity.diagnostics.nativeSteps),
    transitions: counter('transitions', activity.diagnostics.nativeEmissions), messages: counter('messages', 0),
    models: counter('models', activity.diagnostics.nativeModels + 2 * cells.length),
    connections: counter('connections', activity.diagnostics.nativeModels - activity.nets.length),
    collectionMs: counter('collectionMs', 0, false), nativeMs: raw.nativeMs,
    maximumMassResidualKg, maximumLocalResidualKg };
  const provenance: CoupledResult['provenance'] = { engineVersion: data.engineVersion, coreSha256: data.coreSha256,
    observations: 'native-qss3-after-physical-closure', diffusionIntegral: 'native-flux-polynomial-integral',
    recovery: recovery ? 'native-hsm-dated-qss3-transfer' : 'attribution-at-operation-from-native-cumulative' };
  return { cells, edges, shares, activity, series, ...(recovery ? { recovery } : {}), diagnostics, provenance,
    quantumDensity, productionKg, productionTotalKg, edgeIntegralsKg, counter, raw };
}

export function readCoupledResult(value: unknown, plan: ReturnType<typeof planCoupled>,
  executed?: ReadonlySet<number>): Omit<CoupledResult, 'runId'> {
  const { cells, edges, shares, activity, series, diagnostics, recovery, provenance, quantumDensity } =
    readCoupledPhysical(value, plan, executed);
  return { schemaVersion: 1, kind: 'guiers-coupled', configuration: plan.configuration,
    parameters: { growthPerDay: 0, quantumDensityKgKm2: quantumDensity, betaKmPerDay: plan.configuration.betaKmPerDay },
    cells, edges, shares, activity, series, ...(recovery ? { recovery } : {}),
    diagnostics, provenance };
}

export function readEcologyResult(value: unknown, plan: ReturnType<typeof planCoupled>): Omit<EcologyResult, 'runId'> {
  const { initial, requested } = plan.extension!;
  const { cells, edges, shares, activity, series, diagnostics, recovery, provenance, quantumDensity,
    productionKg, productionTotalKg, edgeIntegralsKg, counter, raw } = readCoupledPhysical(value, plan);
  const timings = raw as Record<string, unknown>;
  const timing = (key: string) => {
    const duration = timings[key];
    if (!finite(duration) || duration < 0) throw inconsistency();
    return duration;
  };
  return { schemaVersion: 1, kind: 'guiers-ecology', configuration: requested,
    parameters: { growthPerDay: plan.growthPerDay,
      diffusionFactor: requested.reference?.diffusion.kind === 'fick-grid-normal' ? requested.ecology.diffusionFactor : plan.factor,
      ...(requested.reference ? { diffusion: requested.reference.diffusion } : {}), capacityDensityKgKm2: initial.kappa,
      quantumDensityKgKm2: quantumDensity, betaKmPerDay: requested.ecology.mechanisms.fishing ? requested.betaKmPerDay : 0 },
    initialState: { sha256: createHash('sha256').update(initial.canonicalState).digest('hex'),
      referenceSha256: plan.reference.geometrySha256, initialKg: initial.totalKg, capacityKg: initial.capacityKg,
      populationOrder: 'ascending-population-id',
      ...(requested.ecology.distribution.mode === 'random' ? { randomAlgorithm: ecologyRandomAlgorithm } : {}) },
    cells, edges, shares, activity, series: { ...series, productionKg: productionKg!, productionTotalKg: productionTotalKg!,
      edgeIntegralsKg: edgeIntegralsKg! },
    ...(recovery ? { recovery } : {}), provenance: { ...provenance,
      reactionIntegral: 'native-reaction-polynomial-integral', profileSource: ecologyProfileSources[requested.ecology.profile] },
    diagnostics: { ...diagnostics, preparationMs: plan.preparationMs,
      minimumBiomassKg: counter('minimumBiomassKg', -1e-12, false),
      minimumDensityKgKm2: counter('minimumDensityKgKm2', -1e-12, false),
      constructionMs: timing('constructionMs'), initializationMs: timing('initializationMs'),
      simulationMs: timing('simulationMs'), maximumMicrostepsAtDate: timing('maximumMicrostepsAtDate') } };
}
