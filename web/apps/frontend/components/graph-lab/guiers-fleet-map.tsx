import { useState, type KeyboardEvent } from 'react';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { NetPhase } from '../../../../packages/contracts/guiers-fishing';
import styles from './guiers-fleet-map.module.css';

export type FleetBoat = {
  id: string;
  position?: Position;
  location: 'navigation' | 'port' | 'site' | 'unknown';
  phase: string;
  active: boolean;
  prevented?: boolean;
};
export type FleetNet = {
  id: string;
  boatId: string;
  instanceId?: string;
  geometry?: Position[];
  phase: NetPhase | 'hauling';
};
type Mode = 'individual' | 'separated' | 'grouped';
type Item = { id: string; label: string };
export type FleetController = ReturnType<typeof useFleetMap>;
export const fleetNetPhase = {
  undeployed: 'Non posé', active: 'Immergé', hauling: 'En cours de relève',
  retained: 'Immergé après relève', removed: 'Retiré',
};

export function useFleetMap() {
  const [mode, setMode] = useState<Mode>();
  const [group, setGroup] = useState<{ label: string; ids: string[]; kind: 'boat' | 'net' }>();
  return { mode, setMode, group, setGroup };
}

export function FleetMapPanel({ boats, nets, controller, onBoat, onNet, onlyBoat }: {
  boats: FleetBoat[]; nets: FleetNet[]; controller: FleetController;
  onBoat: (id: string) => void; onNet: (id: string) => void; onlyBoat?: string;
}) {
  const { group } = controller;
  const available = group?.kind === 'boat'
    ? boats.filter(boat => !onlyBoat || boat.id === onlyBoat).map(boat => ({ id: boat.id, label: boat.id + ' · ' + boat.phase }))
    : nets.filter(net => !onlyBoat || net.boatId === onlyBoat).map(net => ({ id: net.id, label: net.id + ' · ' + fleetNetPhase[net.phase] }));
  const members: Item[] = group ? available.filter(item => group.ids.includes(item.id)) : [];
  const totals: [string, number][] = [
    ['Pirogues au total', boats.length],
    ['Pirogues actives à la date', boats.filter(boat => boat.active).length],
    ['Pirogues en navigation', boats.filter(boat => boat.location === 'navigation').length],
    ['Pirogues au port', boats.filter(boat => boat.location === 'port').length],
    ['Pirogues sur les sites de pêche', boats.filter(boat => boat.location === 'site').length],
    ['Filets immergés', nets.filter(net => net.phase === 'active' || net.phase === 'retained' || net.phase === 'hauling').length],
    ['Filets retirés', nets.filter(net => net.phase === 'removed').length],
  ];
  return <div className={styles.panel}>
    <label>Affichage des pirogues <select value={controller.mode ?? (boats.length > 25 ? 'grouped' : 'separated')}
      onChange={event => { controller.setMode(event.currentTarget.value as Mode); controller.setGroup(undefined); }}>
      <option value="individual">Individuel</option>
      <option value="separated">Individuel avec séparation visuelle</option>
      <option value="grouped">Regroupé</option>
    </select></label>
    <dl className={styles.totals} aria-label="Compteurs de la flotte">
      {totals.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {boats.some(boat => !boat.position) && <p>Position indisponible pour certaines pirogues dans cette observation.</p>}
    {group && members.length > 0 && <div className={styles.group}>
      <strong>{group.label}</strong>
      <label>Examiner {group.kind === 'boat' ? 'une pirogue' : 'un filet'} du groupe <select value=""
        onChange={event => (group.kind === 'boat' ? onBoat : onNet)(event.currentTarget.value)}>
        <option value="">Choisir</option>
        {members.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
      </select></label>
      <button type="button" onClick={() => controller.setGroup(undefined)}>Fermer le groupe</button>
    </div>}
  </div>;
}

function keyboard(event: KeyboardEvent, select: () => void) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.stopPropagation();
  select();
}

type Project = (position: Position) => Position;
export function FleetMapLayer({ boats, nets, project, unit, controller, selectedBoat, selectedNet, onBoat, onNet,
  onlyBoat, showBoats = true, showNets = true, groupSize = boats.length }: {
  boats: FleetBoat[]; nets: FleetNet[]; project: Project; unit: number; controller?: FleetController;
  selectedBoat?: string; selectedNet?: string; onBoat: (id: string) => void; onNet: (id: string) => void;
  onlyBoat?: string; showBoats?: boolean; showNets?: boolean; groupSize?: number;
}) {
  const mode = controller?.mode ?? (controller && groupSize > 25 ? 'grouped' : 'separated');
  const clusters: { center: Position; members: { boat: FleetBoat; point: Position }[] }[] = [];
  for (const boat of showBoats ? boats : []) {
    if (!boat.position || (onlyBoat && boat.id !== onlyBoat)) continue;
    const point = project(boat.position);
    const cluster = mode === 'individual' ? undefined : clusters.find(({ center, members }) =>
      (mode !== 'grouped' || !!members[0]!.boat.prevented === !!boat.prevented) &&
      Math.hypot(point[0] - center[0], point[1] - center[1]) <= (mode === 'grouped' ? 28 : 34) * unit);
    if (cluster) cluster.members.push({ boat, point });
    else clusters.push({ center: point, members: [{ boat, point }] });
  }
  const netGroups = new Map<string, { points: Position[]; nets: FleetNet[] }>();
  for (const net of showNets ? nets : []) {
    // Only equipment in the water has a position on the lake.
    if (!net.geometry?.length || net.phase === 'undeployed' || net.phase === 'removed' || (onlyBoat && net.boatId !== onlyBoat)) continue;
    const forward = net.geometry.join(';');
    const backward = [...net.geometry].reverse().join(';');
    const key = forward < backward ? forward : backward;
    const group = netGroups.get(key);
    if (group) group.nets.push(net);
    else netGroups.set(key, { points: net.geometry.map(project), nets: [net] });
  }
  const position = (point: Position) => `translate(${point[0]} ${point[1]}) scale(${unit})`;
  function selectGroup(kind: 'boat' | 'net', ids: string[]) {
    if (!controller || ids.length === 1) {
      (kind === 'boat' ? onBoat : onNet)(ids[0]!);
      return;
    }
    controller.setGroup({ kind, ids, label: kind === 'boat' ? `${ids.length} pirogues` : `${ids.length} filets` });
  }
  return <g className={styles.layer} aria-label="Flotte et équipements">
    {[...netGroups.entries()].map(([key, group]) => {
      const count = group.nets.length;
      const net = group.nets[0]!;
      const label = count === 1 ? 'Filet ' + net.id : count + ' filets superposés';
      const select = () => selectGroup('net', group.nets.map(net => net.id));
      const start = group.points[0]!;
      const end = group.points.at(-1)!;
      const badge = [(start[0] + end[0]) / 2 + 20 * unit, (start[1] + end[1]) / 2 - 12 * unit] as Position;
      return <g key={key} role="button" tabIndex={0} aria-label={label} data-net-count={count}
        aria-pressed={group.nets.some(net => net.id === selectedNet)} data-fishing-net={count === 1 ? net.id : undefined}
        data-net-phase={count === 1 ? net.phase : undefined}
        onClick={select} onPointerDown={event => event.stopPropagation()} onKeyDown={event => keyboard(event, select)}>
        <title>{label}{count === 1 ? ' · ' + fleetNetPhase[net.phase] : ''}</title>
        <polyline className={styles.netHit} points={group.points.join(' ')} vectorEffect="non-scaling-stroke" />
        <polyline className={styles.net} points={group.points.join(' ')} vectorEffect="non-scaling-stroke" />
        <g transform={position(badge)} className={styles.netBadge}>
          <rect x={count === 1 ? -21 : -19} y={-9} width={count === 1 ? 42 : 38} height={18} rx={5} />
          <text y={4} textAnchor="middle">{count === 1 ? net.id : count + ' F'}</text>
        </g>
      </g>;
    })}
    {clusters.map(({ center, members }) => {
      const count = members.length;
      if (mode === 'grouped' && count > 1) {
        const select = () => selectGroup('boat', members.map(({ boat }) => boat.id));
        const prevented = members[0]!.boat.prevented;
        const marker: Position = [center[0] + (prevented ? 26 : -26) * unit, center[1] - 12 * unit];
        return <g key={members[0]!.boat.id}>
          <line x1={center[0]} y1={center[1]} x2={marker[0]} y2={marker[1]} className={styles.leader}
            vectorEffect="non-scaling-stroke" />
          <g role="button" tabIndex={0} transform={position(marker)}
            data-prevented={prevented || undefined}
            aria-label={count + ' pirogues regroupées'} data-boat-count={count} className={styles.cluster}
            onClick={select} onPointerDown={event => event.stopPropagation()} onKeyDown={event => keyboard(event, select)}>
            <circle r={count >= 100 ? 22 : 17} /><text y={5} textAnchor="middle">{count}</text>
          </g>
        </g>;
      }
      // Rings reserve room for the identifier as well as the symbol.
      let ring = 0;
      let remaining = 0;
      let initial = 0;
      return <g key={members[0]!.boat.id}>{members.map(({ boat, point }, index) => {
        let marker = point;
        if (count > 1) {
          if (!remaining) {
            ring++;
            initial = remaining = Math.min(count - index, ring * 10);
          }
          const angle = 2 * Math.PI * (initial - remaining--) / initial - Math.PI / 2;
          const radius = (35 + 32 * ring) * unit;
          marker = [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
        }
        const select = () => onBoat(boat.id);
        return <g key={boat.id}>
          {count > 1 && <line x1={point[0]} y1={point[1]} x2={marker[0]} y2={marker[1]} className={styles.leader}
            vectorEffect="non-scaling-stroke" />}
          <g data-fishing-boat={boat.id} data-boat-location={boat.location} data-phase={boat.phase}
            data-prevented={boat.prevented || undefined}
            data-physical-position={boat.position?.join(',')} className={styles.boat}
            aria-label={'Pirogue de pêche ' + boat.id} aria-pressed={boat.id === selectedBoat}
            role="button" tabIndex={0} transform={position(marker)}
            onClick={select} onPointerDown={event => event.stopPropagation()} onKeyDown={event => keyboard(event, select)}>
            <title>{boat.id} · {boat.phase}</title>
            <circle r={8} data-active={boat.active} /><path d="M-5 0Q0-5 5 0Q0 5-5 0Z" />
            <text textAnchor="middle" y={21}>{boat.id}</text>
          </g>
        </g>;
      })}</g>;
    })}
  </g>;
}
