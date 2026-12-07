import { coupledCellColumns, coupledShareColumns, type CoupledResult } from '../../../../packages/contracts/guiers-coupled';
import { includeGuiersValue, type GuiersMetric, type GuiersScale } from './guiers-display';
import { consultationDate } from './atelier-time';

export const guiersMeasures = {
  biomass: { label: 'Biomasse', unit: 'kg' },
  density: { label: 'Concentration des poissons', unit: 'kg/km²' },
  effort: { label: 'Effort local', unit: 'km de filet actif' },
  harvest: { label: 'Prélèvement', unit: 'kg/j' },
  capture: { label: 'Captures cumulées', unit: 'kg' },
} as const satisfies Record<GuiersMetric, { label: string; unit: string }>;

const cellMetrics = ['biomass', 'density', 'effort', 'harvest'] as const;

export function coupledCellValue(result: Pick<CoupledResult, 'series' | 'cells'>, frame: number, cell: number, column: number) {
  return result.series.cells[(frame * result.cells.length + cell) * coupledCellColumns.length + column]!;
}

type MapSeries = Pick<CoupledResult, 'series' | 'cells' | 'shares'>;

export function coupledCapturesByCell(result: MapSeries, frame: number) {
  const catches = new Float64Array(result.cells.length);
  const offset = frame * result.shares.length * coupledShareColumns.length;
  result.shares.forEach(({ cell }, i) => { catches[cell]! += result.series.shares[offset + i * coupledShareColumns.length + 2]!; });
  return catches;
}

export function coupledMapScales(results: readonly MapSeries[]) {
  const scales: Record<GuiersMetric, GuiersScale> = {
    biomass: { minPositive: undefined, max: 0 },
    density: { minPositive: undefined, max: 0 },
    effort: { minPositive: undefined, max: 0 },
    harvest: { minPositive: undefined, max: 0 },
    capture: { minPositive: undefined, max: 0 },
  };
  let fluxMaximum = 0;
  for (const result of results) {
    for (let offset = 0; offset < result.series.cells.length; offset += coupledCellColumns.length) {
      cellMetrics.forEach((key, column) => includeGuiersValue(scales[key], result.series.cells[offset + column]!));
    }
    for (let frame = 0; frame < result.series.dates.length; frame++) {
      for (const value of coupledCapturesByCell(result, frame)) includeGuiersValue(scales.capture, value);
    }
    for (const value of result.series.flux) {
      if (Number.isFinite(value)) fluxMaximum = Math.max(fluxMaximum, Math.abs(value));
    }
  }
  return { scales, fluxMaximum };
}

export function coupledTimeline(result: Pick<CoupledResult, 'activity' | 'series' | 'recovery'>, interval = 0) {
  const events = new Map<number, Set<string>>();
  function add(day: number, label: string) {
    const labels = events.get(day) ?? new Set<string>();
    labels.add(label);
    events.set(day, labels);
  }
  const end = result.activity.endDay;
  const observed = new Set(result.series.dates);
  result.activity.boats.forEach(boat => boat.trips.forEach(trip =>
    trip.events.forEach(event => add(event.day, 'Navigation'))));
  const operations = { deploy: 'Pose', haul: 'Relève', remove: 'Retrait' };
  result.activity.events.forEach(event => add(event.day, operations[event.kind]));
  result.recovery?.transfers.forEach(transfer => add(transfer.day, 'Transfert de captures'));
  result.activity.reserves?.configuration.reserves.forEach(reserve => {
    if (reserve.startDay <= result.activity.endDay) add(reserve.startDay, 'Fermeture · ' + reserve.name);
    if (reserve.endDay !== null && reserve.endDay <= result.activity.endDay) add(reserve.endDay, 'Réouverture · ' + reserve.name);
  });
  observed.forEach(day => {
    if (!interval || day === 0 || day === end || events.has(day) || consultationDate(day, interval))
      add(day, 'Observation écologique');
  });
  return { events, dates: [...events.keys()].sort((a, b) => a - b) };
}
