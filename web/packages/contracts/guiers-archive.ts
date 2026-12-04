import {
  coupledBalanceColumns, coupledCellColumns, coupledRecoveryColumns, coupledShareColumns,
  type CoupledCell, type CoupledEdge, type CoupledSeries, type CoupledShare,
} from './guiers-coupled.js';
import type { FishingRequest, FishingResult } from './guiers-fishing.js';
import type { FishingReserve } from './guiers-reserves.js';

export const archiveProfile = 'P1-7D.2-F';
export const archiveQuantum = 0.00025;
export const archiveUnits = {
  day: 'j', stock: 'kg', density: 'kg/km²', flux: 'kg/j', area: 'km²',
  growth: 'j⁻¹', length: 'km', cumulativeEffort: 'km·h',
};

export interface ArchiveEntry {
  id: string;
  title: string;
  description: string;
  horizon: number;
  status: 'strict' | 'ecological' | 'rejected' | 'unqualified';
  pair?: string;
  source?: string;
  nativeSha256?: string;
  requestSha256?: string;
  trialSha256?: string;
  assessmentSha256?: string;
  bundleSha256?: string;
}

export interface ArchiveCell extends CoupledCell {
  growthPerDay: number;
  capacityDensityKgKm2: number;
}

export interface ArchiveRequest {
  schemaVersion: 1;
  profile: string;
  endDay: number;
  netCount: number;
  trips: unknown[];
  ecology: {
    cells: ArchiveCell[];
    edges: CoupledEdge[];
    shares: CoupledShare[];
    quantumDensity: number;
    sampleStepDay: number;
    observationDays?: number[];
    recovery: { boatCount: number; netBoats: number[] };
  };
}

export interface ArchiveNative {
  schemaVersion: 1;
  profile: string;
  quantumDensity: number;
  source: string;
  engineArchiveSha256: string;
  observation: string;
  netEmissions: [day: number, net: number, operation: number, nativeId: string][];
  emissions: [day: number, command: number, port: number, nativeId: string][];
  coupled: CoupledSeries & {
    coreSha256: string;
    engineVersion: string;
    productionKg: number[];
    productionTotalKg: number[];
    edgeIntegralsKg: number[];
    beforeRecovery: number[];
    recovery: {
      netStock: number[];
      boatStock: number[];
      mass: number[];
      transfers: [day: number, net: number, quantityKg: number][];
    };
  };
}

export interface ArchiveBundle {
  schemaVersion: 1;
  id: string;
  domain: 'H';
  partsSha256: string;
  units: typeof archiveUnits;
  request: ArchiveRequest;
  native: ArchiveNative;
  assessment: { strict: boolean; ecological: boolean; geography: Record<string, Record<string, number>>;
    errors: Record<string, unknown>; performance: Record<string, number>; metrics: Record<string, unknown> };
  program: FishingRequest | null;
  activity: Omit<FishingResult, 'diagnostics'> | null;
  activeBoats: number;
}

/** Call only after verifying the pinned SHA-256 of the package (or of all sources during preparation). */
export function validateArchive(bundle: ArchiveBundle, entry: ArchiveEntry, engineSha256: string, partsSha256: string,
  reference: { populations: CoupledCell[]; edges: { id: string; sourceId: string; targetId: string;
    conductanceKm2PerDay: number }[] }) {
  function check(ok: unknown, field: string): asserts ok {
    if (!ok) throw new Error(`Archive ${entry.id} incohérente · ${field}.`);
  }
  const { native, request, activity, assessment } = bundle;
  check(bundle.schemaVersion === 1 && bundle.id === entry.id && bundle.domain === 'H' &&
    bundle.partsSha256 === partsSha256, 'version, identifiant ou domaine');
  check(Object.entries(archiveUnits).every(([key, unit]) => bundle.units[key as keyof typeof archiveUnits] === unit),
    'unités');
  check(request.schemaVersion === 1 && native.schemaVersion === 1 && request.profile === archiveProfile &&
    native.profile === archiveProfile && native.quantumDensity === archiveQuantum &&
    request.ecology.quantumDensity === archiveQuantum && native.engineArchiveSha256 === engineSha256 &&
    native.source === 'irritator-native' && native.observation === 'constant-queue-hsm-output-watch', 'profil et moteur');
  check(assessment.ecological === true && assessment.strict === (entry.status === 'strict') &&
    ['strict', 'ecological'].includes(entry.status), 'qualification');
  const { cells, edges, shares, recovery, sampleStepDay } = request.ecology;
  const knownCells = new Map(reference.populations.map(cell => [cell.id, cell]));
  const knownEdges = new Map(reference.edges.map(edge => [edge.id, edge]));
  check(cells.length === 449 && edges.length === 679 &&
    new Set(cells.map(cell => cell.id)).size === 449 && new Set(edges.map(edge => edge.id)).size === 679, 'dimensions de H');
  for (const cell of cells) {
    const expected = knownCells.get(cell.id);
    check(expected && expected.areaKm2 === cell.areaKm2 && expected.initialBiomassKg === cell.initialBiomassKg &&
      Number.isFinite(cell.growthPerDay) && Number.isFinite(cell.capacityDensityKgKm2), 'population ' + cell.id);
  }
  for (const edge of edges) {
    const expected = knownEdges.get(edge.id);
    const left = cells[edge.from]?.id, right = cells[edge.to]?.id;
    check(expected && ((left === expected.sourceId && right === expected.targetId) ||
      (right === expected.sourceId && left === expected.targetId)) &&
      edge.conductance === expected.conductanceKm2PerDay, 'interface ' + edge.id);
  }
  const series = native.coupled;
  const { dates } = series;
  const horizon = entry.horizon;
  check(request.endDay === horizon && sampleStepDay === 1 && dates[0] === 0 && dates.at(-1) === horizon &&
    dates.every((day, i) => Number.isFinite(day) && (i === 0 || day > dates[i - 1]!)), 'dates');
  const expectedDates = new Set([...Array.from({ length: horizon + 1 }, (_, day) => day),
    ...(request.ecology.observationDays ?? []), ...native.netEmissions.map(([day]) => day)]);
  check(dates.length === expectedDates.size && dates.every(day => expectedDates.has(day)), 'calendrier de collecte');
  const netCount = request.netCount, boatCount = recovery.boatCount;
  check(recovery.netBoats.length === netCount &&
    recovery.netBoats.every(boat => Number.isInteger(boat) && boat >= 0 && boat < boatCount), 'inventaires associés');
  check(shares.every(share => Number.isInteger(share.net) && share.net >= 0 && share.net < netCount &&
    Number.isInteger(share.cell) && cells[share.cell] &&
    Number.isFinite(share.lengthKm) && share.lengthKm > 0 && Number.isFinite(share.beta) && share.beta >= 0), 'parts de filet');
  const observed = series.recovery;
  const matrices: [string, number[], number][] = [
    ['populations', series.cells, cells.length * coupledCellColumns.length],
    ['flux', series.flux, edges.length], ['transferts diffusifs', series.edgeIntegralsKg, edges.length],
    ['production', series.productionKg, cells.length], ['production totale', series.productionTotalKg, 1],
    ['captures par part', series.shares, shares.length * coupledShareColumns.length],
    ['bilan', series.mass, coupledBalanceColumns.length],
    ['stocks des filets', observed.netStock, netCount], ['stocks à bord', observed.boatStock, boatCount],
    ['bilan des stocks', observed.mass, coupledRecoveryColumns.length],
  ];
  for (const [name, values, width] of matrices) {
    check(Array.isArray(values) && values.length === dates.length * width && values.every(Number.isFinite), name);
  }
  check(series.beforeRecovery.length % 7 === 0 && series.beforeRecovery.every(Number.isFinite) &&
    series.beforeRecovery.every((value, i) => i % 7 !== 0 || dates.includes(value)), 'limites avant récupération');
  check(observed.transfers.every(row => row.length === 3 && row.every(Number.isFinite) && row[2] >= 0 &&
    native.netEmissions.some(([day, net, op]) => row[0] === day && row[1] === net && (op === 1 || op === 2))),
    'transferts sans opération');
  check(activity ? activity.nets.length === netCount && activity.boats.length === boatCount &&
    activity.endDay === horizon && activity.events.length === native.netEmissions.length &&
    activity.events.every((event, i) => {
      const [day, net, op, nativeId] = native.netEmissions[i]!;
      return event.day === day && event.netId === activity.nets[net]?.id &&
        event.nativePort === op && event.nativeId === nativeId;
    }) : netCount === 0 && boatCount === 0 && native.emissions.length === 0, 'activités datées');
  const wetted = new Set(shares.map(share => share.net));
  const engaged = new Set(native.netEmissions.flatMap(([, net, operation]) =>
    operation === 0 && wetted.has(net) ? [recovery.netBoats[net]] : []));
  check(bundle.activeBoats === engaged.size, 'pirogues effectivement actives');
  const reserves: FishingReserve[] = bundle.program?.reserves?.reserves ?? [];
  check((!reserves.length || bundle.program?.reserves?.partsSha256 === partsSha256) &&
    reserves.every(row => row.cellIds.every(id => knownCells.has(id)) && Number.isFinite(row.startDay) &&
      (row.endDay === null || (Number.isFinite(row.endDay) && row.endDay > row.startDay))), 'réserves');
}
