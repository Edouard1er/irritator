import catalog from '../../../../packages/contracts/guiers-archive-catalog.json';
import { validateArchive, type ArchiveBundle, type ArchiveEntry } from '../../../../packages/contracts/guiers-archive';
import {
  coupledBalanceColumns, coupledCellColumns, coupledFrameAt, coupledRecoveryColumns,
} from '../../../../packages/contracts/guiers-coupled';
import { effortAt } from '../../../../packages/contracts/guiers-fishing';
import { guiersZeroColor } from './guiers-display';
import type { GuiersReference } from './guiers-native';

export const archiveCatalog = catalog.experiments as ArchiveEntry[];
export const workshopCatalog = archiveCatalog.filter(entry => entry.status === 'strict' || entry.status === 'ecological');
const entriesByHash = new Map(workshopCatalog.map(entry => [entry.bundleSha256, entry]));
const limitBytes = 24 * 1024 * 1024;

export async function readArchive(bytes: ArrayBuffer, reference: GuiersReference, expected?: ArchiveEntry) {
  if (bytes.byteLength > limitBytes) throw new Error('Le fichier dépasse la taille maximale d’une archive.');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const entry = entriesByHash.get(hex);
  if (!entry || (expected && expected.id !== entry.id)) {
    throw new Error('Empreinte inconnue. Choisissez un fichier préparé pour le catalogue 7D.2-F.');
  }
  const bundle = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as ArchiveBundle;
  validateArchive(bundle, entry, catalog.engineSha256, catalog.partsSha256, reference.request);
  return { entry, bundle, bytes };
}

export async function fetchArchive(entry: ArchiveEntry, reference: GuiersReference, signal: AbortSignal) {
  const response = await fetch('/build-guiers-7d-2-ui/' + entry.id + '.json', { signal });
  if (!response.ok) throw new Error('Archive locale indisponible. Préparez le catalogue ou importez son fichier JSON.');
  return readArchive(await response.arrayBuffer(), reference, entry);
}

export type LoadedArchive = Awaited<ReturnType<typeof readArchive>>;

export function indexArchive({ bundle, entry }: LoadedArchive) {
  const series = bundle.native.coupled;
  const { cells, edges, shares, recovery } = bundle.request.ecology;
  const { activity } = bundle;
  const cellIndex = new Map(cells.map((cell, i) => [cell.id, i]));
  const edgeIndex = new Map(edges.map((edge, i) => [edge.id, i]));
  const events = new Map<number, Set<string>>();
  const eventLog: { day: number; label: string; kind: string; id?: string }[] = [];
  function record(day: number, label: string) {
    const labels = events.get(day) ?? new Set();
    labels.add(label);
    events.set(day, labels);
  }
  series.dates.forEach(day => record(day, Number.isInteger(day) ? 'Observation journalière' : 'Observation écologique datée'));
  const operations = { deploy: 'Pose', haul: 'Relève', remove: 'Retrait' };
  const reserveRows = bundle.program?.reserves?.reserves ?? [];
  for (const event of activity?.events ?? []) {
    const label = operations[event.kind];
    record(event.day, label);
    eventLog.push({ day: event.day, label, kind: event.kind, id: event.netId });
  }
  for (const reserve of reserveRows) {
    const boundaries = [[reserve.startDay, 'Fermeture'], [reserve.endDay, 'Réouverture']] as const;
    for (const [day, label] of boundaries) {
      if (day === null || day > entry.horizon) continue;
      record(day, label);
      eventLog.push({ day, label: label + ' · ' + reserve.name, kind: 'reserve' });
    }
  }
  for (const boat of activity?.boats ?? []) {
    for (const trip of boat.trips) {
      record(trip.startDay, 'Départ de pirogue');
      record(trip.finishDay, 'Fin de sortie');
    }
  }
  const nets = activity?.nets.map(net => ({
    netId: net.id, ownerId: net.ownerId, boatId: net.boatId, beneficiaryId: net.boatId,
  })) ?? [];
  const beneficiaries = activity?.boats.map(boat => ({
    id: boat.id, boatId: boat.id, netIds: nets.filter(net => net.boatId === boat.id).map(net => net.netId),
  })) ?? [];
  const transferEvents = new Map(activity?.events.filter(event => event.kind !== 'deploy')
    .map(event => [event.day + '/' + event.netId, event]));
  const transfers = series.recovery.transfers.map(([day, netIndex, quantityKg]) => {
    const net = nets[netIndex]!;
    const event = transferEvents.get(day + '/' + net.netId)!;
    return { ...net, day, id: event.tripId, quantityKg, kind: event.kind as 'haul' | 'remove',
      // The native transfer empties the net. The posted quantity is its left-limit inventory.
      netBeforeKg: quantityKg };
  });
  const beforeRetained = new Map<number, number>();
  for (let offset = 0; offset < series.beforeRecovery.length; offset += 7) {
    beforeRetained.set(series.beforeRecovery[offset]!, series.beforeRecovery[offset + 3]!);
  }
  return { bundle, entry, series, cells, edges, shares, cellIndex, edgeIndex, events, reserveRows, eventLog,
    dates: [...events.keys()].sort((a, b) => a - b),
    inventories: { nets, beneficiaries, series: series.recovery, transfers }, beforeRetained, recovery };
}

export type IndexedArchive = ReturnType<typeof indexArchive>;

export function archiveReadings(run: IndexedArchive, day: number) {
  const frame = coupledFrameAt(run.series.dates, day);
  const mass = frame * coupledBalanceColumns.length;
  const recovery = frame * coupledRecoveryColumns.length;
  return {
    frame, sampledDay: run.series.dates[frame]!,
    free: run.series.mass[mass]!, captured: run.series.mass[mass + 1]!, production: run.series.productionTotalKg[frame]!,
    retained: run.series.recovery.mass[recovery]!, recovered: run.series.recovery.mass[recovery + 1]!,
    residual: run.series.recovery.mass[recovery + 2]!,
    effort: effortAt(run.bundle.activity?.effort.lake ?? [], day).cumulativeKmHours,
  };
}

export function productionMagnitude(runs: readonly IndexedArchive[]) {
  let maximum = 0;
  for (const run of runs) {
    for (const value of run.series.productionKg) maximum = Math.max(maximum, Math.abs(value));
  }
  return maximum;
}

export function signedProductionColor(value: number | undefined, maximum: number) {
  if (value === undefined) return undefined;
  if (value === 0) return guiersZeroColor;
  const strength = Math.abs(value) / maximum;
  return `hsl(${value < 0 ? 220 : 308} 60% ${96 - strength * 60}%)`;
}

export function archiveCell(run: IndexedArchive, frame: number, cell: number) {
  const offset = frame * run.cells.length + cell;
  const column = offset * coupledCellColumns.length;
  return {
    biomass: run.series.cells[column]!, density: run.series.cells[column + 1]!, effort: run.series.cells[column + 2]!,
    harvest: run.series.cells[column + 3]!, diffusion: run.series.cells[column + 4]!,
    production: run.series.productionKg[offset]!,
  };
}
