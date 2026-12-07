import { Readable } from 'node:stream';
import { coupledCellColumns, type CoupledResult } from '../../../../packages/contracts/guiers-coupled.js';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology.js';
import type { ExperimentManifest } from '../../../../packages/contracts/guiers-experiments.js';
import { effortAt } from '../../../../packages/contracts/guiers-fishing.js';
import { readActivity, readBoat, readScience } from './guiers-experiment-results.js';
import { archiveError, type ExperimentStore } from './guiers-experiment-store.js';

function field(value: unknown) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'number') return String(value);
  const text = String(value);
  return '"' + (/^[=+\-@\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
}
const row = (...values: unknown[]) => values.map(field).join(',') + '\r\n';

export function experimentCsv(table: string, manifest: ExperimentManifest, store: ExperimentStore) {
  if (!['global', 'populations', 'boats', 'events', 'transfers'].includes(table)) throw archiveError('Table CSV inconnue.', 404);
  const science = readScience(store, manifest.objects);
  const coupled = science.mode === 'fishing' ? undefined : science as Omit<CoupledResult | EcologyResult, 'activity'>;
  const activity = readActivity(store, manifest.objects);
  const recovery = coupled?.recovery;
  const dates = coupled?.series.dates ?? [...new Set([0, ...activity.effort.lake.map(change => change.day), activity.endDay])];
  return Readable.from((function* () {
    if (table === 'global') {
      yield row('day', 'free_kg', 'caught_kg', 'production_kg', 'retained_kg', 'recovered_kg', 'residual_kg',
        'nominal_km_h', 'effective_km_h', 'cpue_kg_per_km_h');
      for (const [i, day] of dates.entries()) {
        const nominal = effortAt(activity.effort.lake, day).cumulativeKmHours;
        const effective = activity.pressure ? effectiveAt(activity.pressure.lake, day) : nominal;
        const catches = coupled?.series.mass[3 * i + 1];
        yield row(day, coupled?.series.mass[3 * i], catches,
          coupled?.kind === 'guiers-ecology' ? (coupled as Omit<EcologyResult, 'activity'>).series.productionTotalKg[i] : undefined,
          recovery?.series.mass[3 * i], recovery?.series.mass[3 * i + 1],
          recovery?.series.mass[3 * i + 2] ?? coupled?.series.mass[3 * i + 2], nominal, effective,
          effective > 0 && catches !== undefined ? catches / effective : undefined);
      }
    } else if (table === 'populations') {
      yield row('day', 'population_id', 'area_km2', ...coupledCellColumns, 'production_kg');
      if (coupled) for (const [frame, day] of dates.entries()) for (const [index, cell] of coupled.cells.entries()) {
        const i = frame * coupled.cells.length + index;
        yield row(day, cell.id, cell.areaKm2, ...coupled.series.cells.slice(6 * i, 6 * i + 6),
          coupled.kind === 'guiers-ecology' ? (coupled as Omit<EcologyResult, 'activity'>).series.productionKg[i] : undefined);
      }
    } else if (table === 'boats') {
      yield row('boat_id', 'owner_id', 'distance_km', 'navigation_h', 'nominal_km_h', 'effective_km_h', 'recovered_kg', 'cpue_kg_per_km_h');
      const stocks = new Map(recovery?.beneficiaries.map(({ boatId }, i) =>
        [boatId, recovery.series.boatStock[(dates.length - 1) * recovery.beneficiaries.length + i]]));
      for (let i = 0; i < manifest.summary.boats; i++) {
        const boat = readBoat(store, manifest.objects, i);
        const effective = activity.pressure?.boats[boat.id]?.effectiveKmHours ?? boat.cumulativeKmHours;
        const catches = stocks.get(boat.id);
        yield row(boat.id, boat.ownerId, boat.distanceKm, boat.navigationHours, boat.cumulativeKmHours, effective, catches,
          catches !== undefined && effective > 0 ? catches / effective : undefined);
      }
    } else if (table === 'events') {
      yield row('day', 'operation', 'boat_id', 'net_id', 'trip_id', 'site_id', 'geometry_id', 'before', 'after', 'arrival_native_id', 'native_id', 'native_port');
      for (const event of activity.events) yield row(event.day, event.kind, event.boatId, event.netId, event.tripId,
        event.siteId, event.geometryId, event.before, event.after, event.arrivalNativeId, event.nativeId, event.nativePort);
    } else {
      yield row('day', 'operation', 'net_id', 'owner_id', 'operator_boat_id', 'beneficiary_id', 'quantity_kg', 'net_before_kg',
        'net_after_kg', 'beneficiary_before_kg', 'beneficiary_after_kg');
      for (const transfer of recovery?.transfers ?? []) yield row(transfer.day, transfer.kind, transfer.netId, transfer.ownerId,
        transfer.operatorBoatId, transfer.beneficiaryId, transfer.quantityKg, transfer.netBeforeKg, transfer.netAfterKg,
        transfer.beneficiaryBeforeKg, transfer.beneficiaryAfterKg);
    }
  })());
}

function effectiveAt(history: { day: number; activeKm: number; cumulativeKmHours: number }[], day: number) {
  let low = 0;
  let high = history.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (history[middle]!.day <= day) low = middle + 1;
    else high = middle;
  }
  const previous = history[low - 1];
  return previous ? previous.cumulativeKmHours + (day - previous.day) * 24 * previous.activeKm : 0;
}
