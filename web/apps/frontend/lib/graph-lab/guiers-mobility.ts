import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { BoatResult, MobilityPhase, MobilitySegment, NavigationEdge } from '../../../../packages/contracts/guiers-mobility';

export const mobilityPhaseNames: Record<MobilityPhase, string> = {
  idle: 'À l’arrêt', departure: 'Départ', outbound: 'Navigation aller', arrived: 'Arrivée à destination',
  waiting: 'Attente à destination', returning: 'Retour', finished: 'Sortie terminée',
};

export function simulatedTime(day: number) {
  const minutes = Math.round(day * 1440);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

export function segmentGeometry(edge: Pick<NavigationEdge, 'coordinates' | 'legLengthsM' | 'lengthM'>,
  segment: Pick<MobilitySegment, 'reversed'>, part = 1): Position[] {
  const coordinates = segment.reversed ? [...edge.coordinates].reverse() : edge.coordinates;
  const lengths = segment.reversed ? [...edge.legLengthsM].reverse() : edge.legLengthsM;
  if (part >= 1) return coordinates;
  let remaining = edge.lengthM * Math.max(0, part);
  const points = [coordinates[0]!];
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    const end = coordinates[i + 1]!;
    if (remaining <= length) {
      const start = coordinates[i]!;
      const u = remaining / length;
      points.push([start[0] + (end[0] - start[0]) * u, start[1] + (end[1] - start[1]) * u]);
      break;
    }
    remaining -= length;
    points.push(end);
  }
  return points;
}

export function boatAt(boat: BoatResult, day: number, edges: ReadonlyMap<string, NavigationEdge>) {
  const event = boat.events.findLast(event => event.day <= day);
  const segment = boat.segments.find(segment => segment.fromDay <= day && day < segment.toDay);
  const phase = event?.after ?? 'idle';
  if (!segment) return { phase, nodeId: event?.nodeId, distanceM: event?.distanceM ?? 0, interpolated: false };
  const part = (day - segment.fromDay) / (segment.toDay - segment.fromDay);
  return {
    phase, nodeId: event?.nodeId, segment, part,
    position: segmentGeometry(edges.get(segment.edgeId)!, segment, part).at(-1),
    distanceM: segment.fromM + part * (segment.toM - segment.fromM),
    interpolated: part > 0,
  };
}
