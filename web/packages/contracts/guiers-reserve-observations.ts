import type { CoupledCell, CoupledEdge, CoupledResult } from './guiers-coupled.js';
import type { FishingReserve } from './guiers-reserves.js';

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
