import type { CampaignBoat } from '../../../../packages/contracts/guiers-campaign';
import type { FishingResult, NetPhase, NetResult } from '../../../../packages/contracts/guiers-fishing';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { NavigationEdge, NavigationSite } from '../../../../packages/contracts/guiers-mobility';
import { boatAt, mobilityPhaseNames } from '@/lib/graph-lab/guiers-mobility';
import type { FleetBoat, FleetNet } from './guiers-fleet-map';

export const operationName = { deploy: 'Pose', haul: 'Relève', remove: 'Retrait' };

export function fleetBoatAt(boat: FishingResult['boats'][number], day: number,
  edges: ReadonlyMap<string, NavigationEdge>, nodes: ReadonlyMap<string, Position>,
  sites: ReadonlyMap<string, NavigationSite>, activeOwners: ReadonlySet<string>): FleetBoat {
  const trip = boat.trips.findLast(trip => trip.startDay <= day);
  const state = trip && boatAt(trip, day, edges);
  const lastSite = !trip ? boat.initialSite : day < trip.finishDay ? trip.destination
    : trip.returnSite ?? (trip.roundTrip ? trip.origin : trip.destination);
  return {
    id: boat.id,
    position: state?.position ?? (state?.nodeId ? nodes.get(state.nodeId) : undefined) ?? sites.get(lastSite)?.coordinates,
    location: state && 'segment' in state ? 'navigation' : !trip || (trip.roundTrip && day >= trip.finishDay) ? 'port' : 'site',
    phase: trip && state && day <= trip.finishDay
      ? `${mobilityPhaseNames[state.phase]} · ${operationName[trip.operation]}`
      : activeOwners.has(boat.id) ? 'Filet immergé' : 'Au repos',
    active: Boolean(trip && day < trip.finishDay) || activeOwners.has(boat.id),
  };
}

export function netPhaseAt(net: Pick<NetResult, 'events'>, day: number): FleetNet['phase'] {
  const last = net.events.findLast(event => event.day <= day);
  return last?.kind === 'haul' && last.day === day ? 'hauling' : last?.after ?? 'undeployed';
}

export function activeNetOwners(nets: FleetNet[]) {
  return new Set(nets.filter(net => net.phase === 'active' || net.phase === 'hauling' || net.phase === 'retained')
    .map(net => net.boatId));
}

export function physicalFleetNets<T extends { id: string; boatId: string }>(boats: CampaignBoat[] | undefined,
  instances: T[], phaseOf: (net: T) => { phase: NetPhase | 'hauling'; day: number; geometry?: Position[] },
  equipmentIds?: ReadonlyMap<string, string>): FleetNet[] {
  const equipment = new Map<string, FleetNet & { day: number }>();
  const byBoat = new Map<string, T[]>();
  for (const net of instances) {
    const rows = byBoat.get(net.boatId) ?? [];
    rows.push(net);
    byBoat.set(net.boatId, rows);
  }
  for (const boat of boats ?? []) {
    for (const gear of boat.equipment)
      equipment.set(gear.id, { id: gear.id, boatId: boat.id, phase: 'undeployed', day: -Infinity });
    // Archived campaign instances are stored in the configured cycle order per boat.
    const rows = byBoat.get(boat.id) ?? [];
    const matches = rows.length === boat.cycles.length;
    for (const [index, net] of rows.entries()) {
      const id = equipmentIds?.get(net.id) ?? (matches ? boat.cycles[index]!.equipmentId : net.id);
      const state = phaseOf(net);
      const previous = equipment.get(id);
      if (!previous || state.day >= previous.day) equipment.set(id, { id, boatId: net.boatId, instanceId: net.id, ...state });
    }
    byBoat.delete(boat.id);
  }
  for (const rows of byBoat.values()) for (const net of rows)
    equipment.set(net.id, { id: net.id, boatId: net.boatId, instanceId: net.id, ...phaseOf(net) });
  return [...equipment.values()];
}
