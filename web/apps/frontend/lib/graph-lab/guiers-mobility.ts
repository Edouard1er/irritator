import { segmentGeometry, type BoatResult, type MobilityPhase, type NavigationEdge } from '../../../../packages/contracts/guiers-mobility';
export { segmentGeometry };

export const mobilityPhaseNames: Record<MobilityPhase, string> = {
  idle: 'À l’arrêt', departure: 'Départ', outbound: 'Navigation aller', arrived: 'Arrivée à destination',
  waiting: 'Attente à destination', returning: 'Retour', finished: 'Sortie terminée',
};

export function simulatedTime(day: number) {
  const minutes = Math.round(day * 1440);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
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
