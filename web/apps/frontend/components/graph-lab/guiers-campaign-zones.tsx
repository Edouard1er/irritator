'use client';

import { useState } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import type { CampaignZone } from '../../../../packages/contracts/guiers-campaign';
import { campaignPlacements, inCampaignZone } from '../../../../packages/contracts/guiers-campaign-placements';
import type { NetGeometry } from '../../../../packages/contracts/guiers-fishing';
import { validateAtlasGeometry, type Position } from '../../../../packages/contracts/geo-atlas';
import styles from './guiers-campaign.module.css';

export function CampaignZones({ zones, reference, change, used, geometries = campaignPlacements.geometries }: {
  zones: CampaignZone[]; reference: GuiersReference; change: (zones: CampaignZone[]) => void; used: ReadonlySet<string>;
  geometries?: NetGeometry[];
}) {
  const [selected, select] = useState('');
  const [name, setName] = useState('');
  const [cells, setCells] = useState<string[]>([]);
  const [mode, setMode] = useState<'cells' | 'placements' | 'polygon'>('cells');
  const [placements, setPlacements] = useState<string[]>([]);
  const [vertices, setVertices] = useState<Position[]>([]);
  const [error, setError] = useState('');
  const polygon = vertices.length > 2 ? [...vertices, vertices[0]!] : [];
  const draft = { id: selected, name, ...(mode === 'cells' ? { cellIds: cells } :
    mode === 'placements' ? { placementIds: placements } : { polygon }) };
  const available = geometries.filter(geometry => inCampaignZone(draft, geometry));
  const toggle = (rows: string[], id: string) => rows.includes(id) ? rows.filter(row => row !== id) : [...rows, id];
  function load(id: string) {
    const zone = zones.find(row => row.id === id);
    select(id);
    setName(zone?.name ?? '');
    setMode(zone?.polygon ? 'polygon' : zone?.placementIds ? 'placements' : 'cells');
    setPlacements(zone?.placementIds ?? []);
    setCells(zone?.cellIds ?? []);
    setVertices(zone?.polygon?.slice(0, -1) ?? []);
    setError('');
  }
  function save() {
    if (mode === 'polygon') {
      try { validateAtlasGeometry({ type: 'Polygon', coordinates: [polygon] }); }
      catch (failure) { setError((failure as Error).message); return; }
    }
    let index = 1;
    while (zones.some(zone => zone.id === `zone-${index}`)) index++;
    const zone = { ...draft, id: selected || `zone-${index}`, name: name.trim() };
    change(selected ? zones.map(row => row.id === selected ? zone : row) : [...zones, zone]);
    select(zone.id);
    setError('');
  }
  return <details>
    <summary>Définir les zones de pêche sur la carte</summary>
    <div className={styles.fields}>
      <label>Zone à éditer<select value={selected} onChange={event => load(event.currentTarget.value)}>
        <option value="">Nouvelle zone</option>{zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
      </select></label>
      <label>Nom de la zone<input value={name} maxLength={100} onChange={event => setName(event.currentTarget.value)} /></label>
      <label>Composition<select value={mode} onChange={event => setMode(event.currentTarget.value as typeof mode)}>
        <option value="cells">Sélection de mailles H</option><option value="placements">Sélection de placements</option>
        <option value="polygon">Polygone sur la carte</option>
      </select></label>
      {mode === 'cells' && <label>Ajouter ou retirer une maille<select value="" onChange={event => {
        const id = event.currentTarget.value;
        if (id) setCells(previous => toggle(previous, id));
      }}><option value="">Choisir une maille</option>{reference.cells.map(cell => <option key={cell.id}>{cell.id}</option>)}</select></label>}
      {mode === 'polygon' && <button type="button" disabled={!vertices.length} onClick={() => setVertices(vertices.slice(0, -1))}>Retirer le dernier sommet</button>}
    </div>
    <p>{mode === 'cells' ? 'Cliquez sur les mailles à inclure. La zone doit contenir toutes les portions d’un filet.' :
      mode === 'placements' ? 'Sélectionnez les filets qualifiés de cette zone.' :
        'Posez les sommets sur la carte. L’enregistrement ferme le polygone.'}</p>
    <div className={styles.map}>
      <GeoAtlasMap features={[]} mode={mode === 'polygon' ? 'sector' : 'browse'} vertices={vertices}
        onPlace={point => setVertices(previous => previous.length < 128 ? [...previous, point] : previous)} onSelect={id => {
        if (mode === 'cells' && reference.byId.has(id)) setCells(previous => toggle(previous, id));
      }} simulation={{ cells: reference.cells, showBoundaries: true,
        fill: id => mode === 'cells' && cells.includes(id) ? '#eab65e' : '#c4e1e9',
        overlay: (project, zoom) => <PlacementLines geometries={geometries} project={project}
          zoom={zoom} selected={mode !== 'placements' ? available.map(geometry => geometry.id) : placements}
          choose={mode === 'placements' ? id => setPlacements(previous => toggle(previous, id)) : undefined} /> }} />
    </div>
    <div className={styles.actions}>
      <span>{available.length} placements dans la zone</span>
      <button type="button" disabled={!name.trim() || !(mode === 'cells' ? cells.length : mode === 'placements' ? placements.length : polygon.length)} onClick={save}>
        Enregistrer la zone</button>
      <button type="button" disabled={!selected || used.has(selected)} onClick={() => {
        change(zones.filter(zone => zone.id !== selected)); load('');
      }}>Supprimer la zone</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </details>;
}

export function PlacementLines({ geometries, project, zoom, selected, choose }: {
  geometries: NetGeometry[]; project: (point: Position) => Position; zoom: number;
  selected: readonly string[]; choose?: (id: string) => void;
}) {
  return <g>{geometries.map(geometry => {
    const active = selected.includes(geometry.id);
    return <polyline key={geometry.id} points={geometry.coordinates.map(point => project(point).join(',')).join(' ')}
      fill="none" stroke={active ? '#a04617' : '#236278'} strokeWidth={(active ? 3 : 1.5) / zoom}
      opacity={active || choose ? 1 : .32} role={choose ? 'button' : undefined} tabIndex={choose ? 0 : undefined}
      aria-label={choose ? `Filet ${geometry.id} · ${geometry.zoneName}` : undefined}
      aria-pressed={choose ? active : undefined}
      style={{ pointerEvents: choose ? 'stroke' : 'none', cursor: choose ? 'pointer' : undefined }}
      onPointerDown={choose ? event => event.stopPropagation() : undefined}
      onClick={choose ? event => { event.stopPropagation(); choose(geometry.id); } : undefined}
      onKeyDown={choose ? event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); event.stopPropagation(); choose(geometry.id);
        }
      } : undefined}><title>{geometry.id} · {geometry.zoneName}</title></polyline>;
  })}</g>;
}
