import { coupledFrameAt, type CoupledCell, type CoupledEdge, type CoupledResult } from './guiers-coupled.js';
import type { EcologyResult } from './guiers-ecology.js';
import { effortAt, type FishingResult } from './guiers-fishing.js';
import { reservePressure, type FishingReserve } from './guiers-reserves.js';

export function reserveGeography(cells: readonly CoupledCell[], edges: readonly CoupledEdge[], ids: readonly string[]) {
  const selection = new Set(ids);
  const members = cells.flatMap((cell, i) => selection.has(cell.id) ? [i] : []);
  if (members.length !== selection.size) throw new Error('Population de réserve inconnue.');
  const inside = new Set(members);
  const boundary = edges.flatMap(({ from, to }, edge) => {
    const sign = Number(inside.has(from)) - Number(inside.has(to));
    return sign === 0 ? [] : [{ edge, sign, outside: sign > 0 ? to : from }];
  });
  const neighbors = [...new Set(boundary.map(row => row.outside))].sort((a, b) => a - b);
  return { members, boundary, neighbors, areaKm2: members.reduce((sum, i) => sum + cells[i]!.areaKm2, 0) };
}

export function zoneTransfer(result: Pick<CoupledResult, 'cells' | 'edges' | 'series'>, frame: number,
  geography: ReturnType<typeof reserveGeography>) {
  let outgoingKgDay = 0;
  let incomingKgDay = 0;
  for (const { edge, sign } of geography.boundary) {
    const rate = sign * result.series.flux[frame * result.edges.length + edge]!;
    outgoingKgDay += Math.max(0, rate);
    incomingKgDay += Math.max(0, -rate);
  }
  const netKg = geography.members.reduce((sum, i) => sum - result.series.cells[6 * (frame * result.cells.length + i) + 4]!, 0);
  return { outgoingKgDay, incomingKgDay, netKgDay: outgoingKgDay - incomingKgDay, netKg };
}

export function cellPressureEffort(activity: Pick<FishingResult, 'effort' | 'reserves'>, id: string, day: number, from = 0) {
  const history = activity.effort.cells[id] ?? [];
  const rules = (activity.reserves?.configuration.reserves ?? []).filter(row => row.cellIds.includes(id));
  const dates = [from, ...(activity.reserves?.boundaryDays ?? []).filter(date => from < date && date < day), day];
  let nominalKmHours = 0, effectiveKmHours = 0;
  for (let i = 1; i < dates.length; ++i) {
    const start = dates[i - 1]!;
    const nominal = effortAt(history, dates[i]!).cumulativeKmHours - effortAt(history, start).cumulativeKmHours;
    nominalKmHours += nominal;
    effectiveKmHours += nominal * reservePressure(rules, start);
  }
  return { nominalKmHours, effectiveKmHours, avoidedKmHours: nominalKmHours - effectiveKmHours };
}

export function reserveScienceAt(result: CoupledResult | EcologyResult, frame: number, reserve: FishingReserve) {
  const geography = reserveGeography(result.cells, result.edges, reserve.cellIds);
  const members = new Set(geography.members);
  const day = result.series.dates[frame]!;
  let biomassKg = 0, productionKg = 0, residualKg = 0, catchesKg = 0, recoveredKg = 0;
  let nominalKmHours = 0, effectiveKmHours = 0;
  const transfers = new Map<string, number>();
  for (const transfer of result.recovery?.transfers ?? []) {
    if (transfer.day <= day) transfers.set(transfer.netId, coupledFrameAt(result.series.dates, transfer.day));
  }
  for (const index of members) {
    const offset = frame * result.cells.length + index;
    biomassKg += result.series.cells[6 * offset]!;
    productionKg += result.kind === 'guiers-ecology' ? result.series.productionKg[offset]! : 0;
    residualKg += result.series.cells[6 * offset + 5]!;
    const end = Math.min(day, reserve.endDay ?? day);
    if (end <= reserve.startDay) continue;
    const effort = cellPressureEffort(result.activity, result.cells[index]!.id, end, reserve.startDay);
    nominalKmHours += effort.nominalKmHours;
    effectiveKmHours += effort.effectiveKmHours;
  }
  for (const [index, share] of result.shares.entries()) {
    if (!members.has(share.cell)) continue;
    const caughtAt = (at: number) => result.series.shares[3 * (at * result.shares.length + index) + 2]!;
    catchesKg += caughtAt(frame);
    const recovered = transfers.get(result.activity.nets[share.net]!.id);
    if (recovered !== undefined) recoveredKg += caughtAt(recovered);
  }
  return { biomassKg, productionKg, residualKg, catchesKg,
    recoveredKg: result.recovery ? recoveredKg : null,
    retainedKg: result.recovery ? catchesKg - recoveredKg : null,
    nominalKmHours, effectiveKmHours, avoidedKmHours: nominalKmHours - effectiveKmHours,
    ...zoneTransfer(result, frame, geography) };
}

export function protectionTimeline(cells: readonly CoupledCell[], reserves: readonly FishingReserve[], horizon: number) {
  const areas = new Map(cells.map(cell => [cell.id, cell.areaKm2]));
  const dates = [...new Set([0, horizon, ...reserves.flatMap(row => [row.startDay, row.endDay ?? horizon])
    .filter(day => day > 0 && day < horizon)])].sort((a, b) => a - b);
  let total = 0;
  const rows = dates.map((day, i) => {
    const ids = new Set(reserves.filter(row => row.startDay <= day && (row.endDay === null || day < row.endDay))
      .flatMap(row => row.cellIds));
    const areaKm2 = [...ids].reduce((sum, id) => {
      const area = areas.get(id);
      if (area === undefined) throw new Error('Population de réserve inconnue.');
      return sum + area;
    }, 0);
    const row = { day, areaKm2, cumulativeKm2Day: total };
    total += areaKm2 * ((dates[i + 1] ?? day) - day);
    return row;
  });
  const lakeArea = cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
  return { rows, km2Day: total, proportion: lakeArea * horizon ? total / (lakeArea * horizon) : null };
}
