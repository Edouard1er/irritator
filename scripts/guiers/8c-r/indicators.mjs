import assert from 'node:assert/strict';
import { protectionTimeline, reserveGeography, zoneTransfer } from '../../../web/packages/contracts/guiers-reserve-observations.ts';

export const sum = values => values.reduce((a, b) => a + b, 0);
export const massTolerance = initial => 1e-9 + 1e-11 * initial;
export const close = (a, b, tolerance, label) => assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} / ${b}`);

// Integrate the two half-waves of the linear interpolant of a signed flux.
export function directionalIntegral(left, right, duration) {
  if (left >= 0 && right >= 0) return [duration * (left + right) / 2, 0];
  if (left <= 0 && right <= 0) return [0, -duration * (left + right) / 2];
  const total = Math.abs(left) + Math.abs(right);
  const positive = Math.max(left, right);
  const negative = -Math.min(left, right);
  return [duration * positive / total * positive / 2, duration * negative / total * negative / 2];
}

export function observe(result, zoneDefinitions, effortAt, program) {
  const { cells, edges, shares, activity, series } = result;
  const size = cells.length;
  const universe = cells.map((_, i) => i);
  const reserves = activity.reserves?.configuration.reserves ?? [];
  const areas = new Map(cells.map(cell => [cell.id, cell.areaKm2]));
  const lakeArea = sum([...areas.values()]);
  const initial = sum(cells.map(c => c.initialBiomassKg));
  const timeline = protectionTimeline(cells, reserves, activity.endDay);
  const zones = Object.fromEntries(Object.entries(zoneDefinitions).map(([id, zone]) => {
    const geo = reserveGeography(cells, edges, zone.cellIds);
    const inside = new Set(geo.members);
    const neighbor = new Set(geo.neighbors);
    const complement = universe.filter(i => !inside.has(i));
    const others = complement.filter(i => !neighbor.has(i));
    const initialKg = sum(geo.members.map(i => cells[i].initialBiomassKg));
    return [id, { geo, complement, others, initialKg, history: [], maxResidualKg: 0, maxQuadratureGapKg: 0 }];
  }));
  const dates = new Map(series.dates.map((day, i) => [day, i]));
  const histories = cells.map(cell => activity.effort.cells[cell.id] ?? []);
  const cellColumns = ['effortKmHours', 'captureKg', 'diffusionIncomingKgDay', 'diffusionOutgoingKgDay',
    'diffusionNetIncomingKgDay', 'protected', 'weightedVarianceContribution'];
  const frameData = [];
  const cellData = [];
  const edgeOut = Array(edges.length).fill(0);
  const edgeIn = Array(edges.length).fill(0);
  let minFreeKg = Infinity;
  let protectionFrame = 0;
  for (const [frame, day] of series.dates.entries()) {
    if (timeline.rows[protectionFrame + 1]?.day === day) protectionFrame++;
    const protectedIds = new Set(reserves.filter(r => r.startDay <= day && (r.endDay === null || day < r.endDay))
      .flatMap(r => r.cellIds));
    const stocks = cells.map((_, i) => series.cells[6 * (frame * size + i)]);
    const effort = histories.map(events => effortAt(events, day).cumulativeKmHours);
    const captured = Array(size).fill(0);
    for (const [i, share] of shares.entries()) captured[share.cell] += series.shares[3 * (frame * shares.length + i) + 2];
    const freeKg = series.mass[3 * frame];
    const caughtKg = series.mass[3 * frame + 1];
    const mean = freeKg / lakeArea;
    const variance = cells.map((cell, i) => cell.areaKm2 * (stocks[i] / cell.areaKm2 - mean) ** 2 / lakeArea);
    const incoming = Array(size).fill(0);
    const outgoing = Array(size).fill(0);
    for (const [e, edge] of edges.entries()) {
      const rate = series.flux[frame * edges.length + e];
      incoming[edge.to] += Math.max(rate, 0);
      outgoing[edge.from] += Math.max(rate, 0);
      incoming[edge.from] += Math.max(-rate, 0);
      outgoing[edge.to] += Math.max(-rate, 0);
      if (frame > 0) {
        const [out, enter] = directionalIntegral(series.flux[(frame - 1) * edges.length + e], rate,
          day - series.dates[frame - 1]);
        edgeOut[e] += out;
        edgeIn[e] += enter;
      }
    }
    for (const [i, cell] of cells.entries()) {
      const blocked = protectedIds.has(cell.id);
      if (blocked) {
        assert.equal(series.cells[6 * (frame * size + i) + 2], 0);
        assert.equal(series.cells[6 * (frame * size + i) + 3], 0);
      }
      cellData.push(effort[i], captured[i], incoming[i], outgoing[i], incoming[i] - outgoing[i],
        Number(blocked), variance[i]);
    }
    const aggregate = group => {
      const areaKm2 = sum(group.map(i => cells[i].areaKm2));
      const biomassKg = sum(group.map(i => stocks[i]));
      return { areaKm2, biomassKg, densityKgKm2: areaKm2 ? biomassKg / areaKm2 : null,
        caughtKg: sum(group.map(i => captured[i])), effortKmHours: sum(group.map(i => effort[i])),
        varianceContribution: sum(group.map(i => variance[i])) };
    };
    for (const zone of Object.values(zones)) {
      const { geo } = zone;
      const transfer = zoneTransfer(result, frame, geo);
      const outApproxKg = sum(geo.boundary.map(({ edge, sign }) => sign > 0 ? edgeOut[edge] : edgeIn[edge]));
      const inApproxKg = sum(geo.boundary.map(({ edge, sign }) => sign > 0 ? edgeIn[edge] : edgeOut[edge]));
      const inside = aggregate(geo.members);
      const outside = aggregate(zone.complement);
      const neighbor = aggregate(geo.neighbors);
      const otherVariance = sum(zone.others.map(i => variance[i]));
      close(inside.varianceContribution + neighbor.varianceContribution + otherVariance, sum(variance), 1e-10, 'variance');
      const residualKg = inside.biomassKg + inside.caughtKg + transfer.netKg - zone.initialKg;
      close(residualKg, 0, massTolerance(zone.initialKg), 'bilan local');
      close(transfer.netKgDay, sum(geo.members.map(i => outgoing[i] - incoming[i])), 1e-9, 'orientation frontière');
      zone.maxResidualKg = Math.max(zone.maxResidualKg, Math.abs(residualKg));
      zone.maxQuadratureGapKg = Math.max(zone.maxQuadratureGapKg, Math.abs(outApproxKg - inApproxKg - transfer.netKg));
      zone.history.push({ day, inside, outside, neighbor, otherVariance, ...transfer, outApproxKg, inApproxKg,
        residualKg, fullyProtected: geo.members.every(i => protectedIds.has(cells[i].id)) });
    }
    close(freeKg + caughtKg, initial, massTolerance(initial), 'bilan global');
    minFreeKg = Math.min(minFreeKg, freeKg);
    frameData.push({ day, freeKg, caughtKg, meanDensityKgKm2: mean, varianceKg2Km4: sum(variance),
      effortKmHours: effortAt(activity.effort.lake, day).cumulativeKmHours,
      protectedKm2: timeline.rows[protectionFrame].areaKm2 });
  }
  const capturesAt = (reserve, day) => {
    const frame = dates.get(day);
    assert.notEqual(frame, undefined, 'borne de réserve native');
    const members = new Set(reserve.cellIds);
    return sum(shares.map((share, i) => members.has(cells[share.cell].id)
      ? series.shares[3 * (frame * shares.length + i) + 2] : 0));
  };
  const episodes = reserves.flatMap(reserve => {
    close(reserveGeography(cells, edges, reserve.cellIds).areaKm2, activity.reserves.areasKm2[reserve.id], 1e-9, 'surface');
    if (reserve.startDay > activity.endDay) return [];
    const end = Math.min(reserve.endDay ?? activity.endDay, activity.endDay);
    const beforeKg = capturesAt(reserve, reserve.startDay);
    const duringKg = capturesAt(reserve, end) - beforeKg;
    close(duringKg, 0, 1e-12, 'captures en fermeture');
    return [{ reserve: reserve.id, startDay: reserve.startDay, endDay: end, beforeKg, duringKg,
      afterKg: capturesAt(reserve, activity.endDay) - beforeKg - duringKg }];
  });
  const last = frameData.at(-1);
  const global = { ...last, initialFreeKg: initial, minFreeKg,
    cpueKgPerKmHour: last.effortKmHours ? last.caughtKg / last.effortKmHours : null,
    activeBoats: activity.boats.filter(boat => boat.trips.length).length,
    activeNets: activity.nets.filter(net => net.immersions.length).length,
    trips: sum(activity.boats.map(boat => boat.trips.length)),
    operations: Object.fromEntries(['deploy', 'haul', 'remove'].map(op => [op, activity.events.filter(e => e.kind === op).length])),
    navigationHours: sum(activity.boats.map(boat => boat.navigationHours)),
    immersionHours: sum(activity.nets.map(net => net.immersionHours)),
    maximumMassResidualKg: result.diagnostics.maximumMassResidualKg,
    protectedUnionKm2: reserveGeography(cells, edges, reserves.flatMap(row => row.cellIds)).areaKm2,
    maxProtectedKm2: Math.max(...timeline.rows.map(row => row.areaKm2)),
    protectedKm2Day: timeline.km2Day, protectedProportion: timeline.proportion };
  return { global: { ...global, protectedUnionProportion: global.protectedUnionKm2 / lakeArea,
    maxProtectedProportion: global.maxProtectedKm2 / lakeArea }, zones, frameData, episodes, timeline,
    programId: program, cellColumns, cellData };
}

export function compareEffort(before, after, effortAt) {
  const a = before.activity.effort.lake;
  const b = after.activity.effort.lake;
  const days = [...new Set([0, before.activity.endDay, ...a.map(row => row.day), ...b.map(row => row.day)])]
    .sort((left, right) => left - right);
  const temporalGapKmHours = sum(days.slice(0, -1).map((day, i) =>
    24 * (days[i + 1] - day) * Math.abs(effortAt(a, day).activeKm - effortAt(b, day).activeKm)));
  const beforeDeploy = new Map(before.activity.events.filter(op => op.kind === 'deploy').map(op => [op.tripId, op.day]));
  const departures = after.activity.events.filter(op => op.kind === 'deploy' && beforeDeploy.has(op.tripId))
    .map(op => ({ tripId: op.tripId, deployShiftHours: 24 * (op.day - beforeDeploy.get(op.tripId)) }));
  const beforeHaul = new Map(before.activity.events.filter(op => op.kind === 'haul').map(op => [op.tripId, op.day]));
  const hauls = after.activity.events.filter(op => op.kind === 'haul' && beforeHaul.has(op.tripId))
    .map(op => ({ tripId: op.tripId, haulShiftHours: 24 * (op.day - beforeHaul.get(op.tripId)) }));
  return { temporalGapKmHours, placements: departures, hauls };
}

export function contrast(a, b, zone) {
  const deltas = {};
  for (const key of ['caughtKg', 'freeKg', 'effortKmHours', 'cpueKgPerKmHour', 'varianceKg2Km4', 'navigationHours',
    'immersionHours', 'protectedKm2Day']) {
    deltas[key] = difference(a.global[key], b.global[key]);
  }
  const left = a.zones[zone].history.at(-1);
  const right = b.zones[zone].history.at(-1);
  return { zone, ...deltas, netKg: difference(left.netKg, right.netKg),
    neighbor: Object.fromEntries(['biomassKg', 'densityKgKm2', 'effortKmHours', 'caughtKg']
      .map(key => [key, difference(left.neighbor[key], right.neighbor[key])])) };
}

function difference(a, b) {
  return { absolute: a === null || b === null ? null : a - b, relative: a === null || b === null || b === 0 ? null : (a - b) / b };
}
