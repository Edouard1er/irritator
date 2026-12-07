'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { CatchTransfer } from '../../../../packages/contracts/guiers-coupled';
import type { ArchivedFleet, ArchivedNavigation, ExperimentManifest, RoutePattern } from '../../../../packages/contracts/guiers-experiments';
import { effortAt, type FishingResult } from '../../../../packages/contracts/guiers-fishing';
import { effectivePressureAt, reserveState, type FishingPressure, type PressureEffort, type ReserveResult } from '../../../../packages/contracts/guiers-reserves';
import { experiments } from '@/lib/api/guiers-experiments';
import { errorText } from '@/lib/api/client';
import { segmentGeometry } from '@/lib/graph-lab/guiers-mobility';
import styles from './guiers-experiments.module.css';

const display = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 9 });
const number = (value: number | undefined) => {
  if (value === undefined) return '—';
  if (value !== 0 && Math.abs(value) < 1e-5) return value.toExponential(3).replace('.', ',');
  return display.format(value);
};
type ArchiveMap = { navigation: ArchivedNavigation; fleet: ArchivedFleet; routes: Record<string, RoutePattern>;
  geometries: FishingResult['geometries']; reserves?: ReserveResult; effort: FishingResult['effort']['lake'];
  pressure?: FishingPressure['lake'] };
type Population = { id: string; values: number[]; productionKg?: number };
type Frame = { day: number; populations: Population[]; mass?: number[]; recovery?: number[]; productionKg?: number };
type BoatReading = { boat: FishingResult['boats'][number]; nets: FishingResult['nets']; transfers?: CatchTransfer[];
  stockKg?: number[]; pressure?: PressureEffort };
type Cell = { id: string; path: string };
type Village = { name: string; coordinates: Position };

const xy = ([longitude, latitude]: Position): Position => [(longitude + 16.18) * 1390, (16.481 - latitude) * 1390];
const pathFor = (line: Position[]) => line.map(point => xy(point).join(',')).join(' ');

async function geography(url: string, sha256: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
  if (!response.ok || digest !== sha256) throw new Error('Fond des populations indisponible pour le référentiel archivé.');
  const collection = JSON.parse(new TextDecoder().decode(bytes)) as { features: {
    id?: string; properties: { node_id?: string }; geometry: { type: 'Polygon'; coordinates: Position[][] } |
      { type: 'MultiPolygon'; coordinates: Position[][][] };
  }[] };
  return collection.features.map(({ id, properties, geometry }) => {
    const rings = geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat();
    return { id: id ?? properties.node_id ?? '', path: rings.map(ring => 'M' + pathFor(ring) + 'Z').join('') };
  });
}

function useArchivePart<T>(path: string, enabled = true) {
  const [data, setData] = useState<{ path: string; value: T }>();
  const [failure, setFailure] = useState<{ path: string; text: string }>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void experiments<T>(path, undefined, 'GET', controller.signal).then(value => setData({ path, value }))
      .catch(error => { if (!controller.signal.aborted) setFailure({ path, text: errorText(error) }); });
    return () => controller.abort();
  }, [path, enabled]);
  return { value: data?.path === path ? data.value : undefined, error: failure?.path === path ? failure.text : '' };
}

function positionAt(map: ArchiveMap, boat: ArchivedFleet['boats'][number], day: number,
  sites: Map<string, Position>, edges: Map<string, ArchivedNavigation['edges'][number]>) {
  let site = boat.initialSite;
  for (const trip of boat.trips) {
    if (day < trip.startDay) break;
    const route = map.routes[trip.route]!;
    const times = map.fleet.timings[trip.timing]!;
    if (day < trip.finishDay) {
      const index = times.findIndex(([from, to]) => from <= day && day < to);
      if (index >= 0) {
        const segment = route.segments[index]!;
        const [from, to] = times[index]!;
        const edge = edges.get(segment.edgeId);
        if (edge) return segmentGeometry(edge, segment, (day - from) / (to - from)).at(-1);
      }
      return sites.get(trip.destination);
    }
    site = trip.returnSite ?? (route.events.some(event => event.kind === 'return') ? site : trip.destination);
  }
  return sites.get(site);
}

export function GuiersExperimentReader({ manifest }: { manifest: ExperimentManifest }) {
  const path = `/runs/${manifest.id}`;
  const map = useArchivePart<ArchiveMap>(path + '/map');
  const observations = useArchivePart<{ dates: number[] }>(path + '/dates');
  const [index, setIndex] = useState(0);
  const [boatIndex, setBoat] = useState(-1);
  const [boatQuery, setBoatQuery] = useState('');
  const [selectedNet, setSelectedNet] = useState('');
  const [selectedCell, setSelectedCell] = useState('');
  const [metric, setMetric] = useState<'density' | 'biomass'>('density');
  const [playing, setPlaying] = useState(false);
  const [cells, setCells] = useState<Cell[]>([]);
  const [villages, setVillages] = useState<Village[]>([]);
  const [geoError, setGeoError] = useState('');
  const reader = useRef<HTMLElement>(null);
  const dates = observations.value?.dates;
  const day = dates?.[index] ?? 0;
  const frame = useArchivePart<Frame>(path + '/frame?day=' + day, Boolean(dates));
  const boat = useArchivePart<BoatReading>(path + '/boats/' + boatIndex, boatIndex >= 0);
  const selected = map.value?.fleet.boats[boatIndex];
  const horizon = manifest.summary.horizonDays;
  const referenceMap = manifest.objects.referenceMap;
  const geographyUrl = referenceMap ? '/api/v2/guiers-experiments' + path + '/reference-map' : '/geography/guiers-native-parts.geojson';
  const geographyHash = referenceMap?.sha256 ?? manifest.provenance.reference.ecologicalGeometrySha256;
  const net = boat.value?.nets.find(net => net.id === selectedNet);
  const population = frame.value?.populations.find(cell => cell.id === selectedCell);
  const sites = useMemo(() => new Map(map.value?.navigation.sites.map(site => [site.id, site.coordinates])), [map.value]);
  const edges = useMemo(() => new Map(map.value?.navigation.edges.map(edge => [edge.id, edge])), [map.value]);

  useEffect(() => {
    const controller = new AbortController();
    void geography(geographyUrl, geographyHash, controller.signal).then(setCells)
      .catch(error => { if (!controller.signal.aborted) setGeoError(errorText(error)); });
    void fetch('/geography/guiers-sig-villages-presentation-corrige.json', { signal: controller.signal })
      .then(response => response.json()).then(({ payload }) => {
        const rows = JSON.parse(payload).layers.villages as { geometry: { coordinates: Position }; properties: { name: string } }[];
        setVillages(rows.map(row => ({ name: row.properties.name, coordinates: row.geometry.coordinates })));
      }).catch(() => {});
    return () => controller.abort();
  }, [geographyUrl, geographyHash]);
  useEffect(() => {
    if (!playing || !dates || index >= dates.length - 1 || !frame.value) return;
    const timer = setTimeout(() => setIndex(index + 1), 220);
    return () => clearTimeout(timer);
  }, [playing, dates, index, frame.value]);

  const colors = useMemo(() => new Map(frame.value?.populations.map(cell => [cell.id, cell.values[metric === 'density' ? 1 : 0]!])), [frame.value, metric]);
  const maximum = [...colors.values()].reduce((max, value) => Math.max(max, value), 0);
  const reserves = map.value?.reserves?.configuration.reserves ?? [];
  const reserveCells = new Set(reserves.filter(reserve => reserveState(reserve, day) === 'active').flatMap(reserve => reserve.cellIds));
  const visible = map.value?.fleet.boats.flatMap((row, index) =>
    row.id.toLowerCase().includes(boatQuery.toLowerCase()) ? [{ id: row.id, index }] : []).slice(0, 50);
  const points = new Map<string, { position: Position; count: number }>();
  if (map.value) for (const row of map.value.fleet.boats) {
    const position = positionAt(map.value, row, day, sites, edges);
    if (!position) continue;
    const key = position.join(',');
    const point = points.get(key);
    if (point) point.count++;
    else points.set(key, { position, count: 1 });
  }
  const selectedPosition = selected && map.value ? positionAt(map.value, selected, day, sites, edges) : undefined;
  const nominal = map.value ? effortAt(map.value.effort, day).cumulativeKmHours : undefined;
  const effective = map.value?.pressure ? effectivePressureAt(map.value.pressure, day).cumulativeKmHours : nominal;
  const onLast = index === (dates?.length ?? 1) - 1;
  function play() {
    if (onLast) setIndex(0);
    setPlaying(onLast || !playing);
  }

  return <section ref={reader} className={styles.reader} aria-label="Lecteur de résultats archivés" onKeyDown={event => {
    if (event.target !== event.currentTarget) return;
    if (event.key === ' ') { event.preventDefault(); play(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); setPlaying(false);
      setIndex(value => Math.max(0, Math.min((dates?.length ?? 1) - 1, value + (event.key === 'ArrowLeft' ? -1 : 1))));
    }
  }} tabIndex={0}>
    <div className={styles.toolbar}>
      <button onClick={play} disabled={!dates}>{playing && !onLast ? 'Pause' : 'Lire'}</button>
      <input type="range" aria-label="Date simulée" min={0} max={(dates?.length ?? 1) - 1} value={index} disabled={!dates}
        onChange={event => { setPlaying(false); setIndex(Number(event.currentTarget.value)); }} />
      <output>Jour {number(day)} / {number(horizon)}</output>
      <button onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : reader.current?.requestFullscreen())}>Plein écran</button>
    </div>
    {[map.error, observations.error, frame.error, geoError].filter(Boolean).map(message => <p key={message} role="alert">{message}</p>)}
    <div className={styles.mapLayout}>
      <div>
        <svg className={styles.map} viewBox="0 0 720 840" role="img" aria-label="Carte du lac de Guiers et pirogues archivées">
          <title>Lac de Guiers · populations, réserves, filets et pirogues</title>
          {cells.map(cell => <path key={cell.id} d={cell.path} fillRule="evenodd"
            fill={`hsl(184 53% ${18 + 43 * Math.sqrt((colors.get(cell.id) ?? 0) / (maximum || 1))}%)`}
            stroke={reserveCells.has(cell.id) ? '#f0b76b' : '#325a57'} strokeWidth={reserveCells.has(cell.id) ? 2 : .5}>
            <title>{cell.id} · {number(colors.get(cell.id))} {metric === 'density' ? 'kg/km²' : 'kg'}</title>
          </path>)}
          {map.value?.geometries.map(geometry => <polyline key={geometry.id} points={pathFor(geometry.coordinates)}
            fill="none" stroke={geometry.id === net?.geometryId ? '#fff289' : '#e3ba89'} strokeWidth={geometry.id === net?.geometryId ? 4 : 2} />)}
          {villages.map(village => { const [x, y] = xy(village.coordinates); return <g key={village.name}>
            <circle cx={x} cy={y} r={2.8} fill="#e1e6d2" /><text x={x + 5} y={y - 5}>{village.name}</text>
          </g>; })}
          {map.value?.navigation.sites.filter(site => /^X\d+$/.test(site.id)).map(site => {
            const [x, y] = xy(site.coordinates); return <g key={site.id}><circle cx={x} cy={y} r={4} fill="#fbd27a" />
              <text x={x - 8} y={y + 24} textAnchor="end">{site.name} ({site.id})</text></g>;
          })}
          {[...points.entries()].map(([key, { position, count }]) => { const [x, y] = xy(position); return <circle key={key} cx={x} cy={y}
            r={Math.min(11, 3 + Math.log2(count))} fill="#e8f7fb" stroke="#254e5a"><title>{count} pirogue(s)</title></circle>; })}
          {selectedPosition && (() => { const [x, y] = xy(selectedPosition); return <circle cx={x} cy={y} r={9} fill="#ffbf49" stroke="#11272b" />; })()}
        </svg>
        <p className={styles.muted}>Teintes bleu-vert · {metric === 'density' ? 'densité' : 'biomasse'} de 0 à {number(maximum)}
          {' '}{metric === 'density' ? 'kg/km²' : 'kg'} à la date observée.
          Contours ocre · réserve active. Points clairs · pirogues. Positions des villages indicatives.</p>
        {reserves.map(reserve => <p key={reserve.id}>{reserve.name} · {reserveState(reserve, day) === 'active' ? 'active' : 'inactive'} ·
          {reserve.application?.mode === 'residual-pressure' ? ` pression ${number(reserve.application.coefficient * 100)} %` : ' régime strict'}</p>)}
      </div>
      <div>
        <h3>Indicateurs à la date observée</h3>
        <dl>
          <dt>Biomasse libre</dt><dd>{number(frame.value?.mass?.[0])} kg</dd>
          <dt>Captures cumulées</dt><dd>{number(frame.value?.mass?.[1])} kg</dd>
          <dt>Production biologique</dt><dd>{number(frame.value?.productionKg)} kg</dd>
          <dt>Stock dans les filets</dt><dd>{number(frame.value?.recovery?.[0])} kg</dd>
          <dt>Masse récupérée</dt><dd>{number(frame.value?.recovery?.[1])} kg</dd>
          <dt>Résidu de conservation</dt><dd>{number(frame.value?.recovery?.[2] ?? frame.value?.mass?.[2])} kg</dd>
          <dt>Effort nominal / effectif</dt><dd>{number(nominal)} / {number(effective)} km·h</dd>
        </dl>
        <div className={styles.toolbar}><label>Variable de la carte <select value={metric} onChange={event => setMetric(event.currentTarget.value as typeof metric)}>
          <option value="density">Densité (kg/km²)</option><option value="biomass">Biomasse (kg)</option></select></label>
          <label>Population <select value={selectedCell} onChange={event => setSelectedCell(event.currentTarget.value)}>
            <option value="">Choisir</option>{frame.value?.populations.map(cell => <option key={cell.id}>{cell.id}</option>)}
          </select></label></div>
        {population && <p>{population.id} · {number(population.values[0])} kg · {number(population.values[1])} kg/km² ·
          diffusion intégrée {number(population.values[4])} kg · résidu {number(population.values[5])} kg</p>}
        <h3>Chronologie individuelle</h3>
        <div className={styles.toolbar}>
          <label>Rechercher une pirogue <input type="search" value={boatQuery} onChange={event => setBoatQuery(event.currentTarget.value)} /></label>
          <label>Pirogue <select value={boatIndex} onChange={event => { setSelectedNet(''); setBoat(Number(event.currentTarget.value)); }}>
            <option value={-1}>Choisir</option>{selected && !visible?.some(row => row.index === boatIndex) && <option value={boatIndex}>{selected.id}</option>}
            {visible?.map(row => <option key={row.id} value={row.index}>{row.id}</option>)}
          </select></label>
        </div>
        <p className={styles.muted}>{map.value?.fleet.boats.length ?? 0} pirogues archivées · jusqu’à 50 résultats par recherche.</p>
        {boat.error && <p role="alert">{boat.error}</p>}
        {boat.value && <div aria-label="Fiche de la pirogue">
          <p>{boat.value.boat.id} · {boat.value.boat.ownerId} · {number(boat.value.boat.distanceKm)} km ·
            effort {number(boat.value.boat.cumulativeKmHours)} / {number(boat.value.pressure?.effectiveKmHours ?? boat.value.boat.cumulativeKmHours)} km·h ·
            récupéré {number(boat.value.stockKg?.[index])} kg</p>
          <label>Filet <select value={selectedNet} onChange={event => setSelectedNet(event.currentTarget.value)}>
            <option value="">Tous</option>{boat.value.nets.map(item => <option key={item.id}>{item.id}</option>)}</select></label>
          {net && <p>{net.id} · {net.geometryId} · {number(net.immersionHours)} h d’immersion ·
            état à la date {net.events.findLast(event => event.day <= day)?.after ?? 'undeployed'}</p>}
          <div className={styles.list}><table><thead><tr><th>Jour</th><th>Opération</th><th>Filet</th><th>Transfert (kg)</th></tr></thead>
            <tbody>{boat.value.nets.filter(net => !selectedNet || net.id === selectedNet)
              .flatMap(net => net.events).sort((a, b) => a.day - b.day).map(event =>
                <tr key={event.tripId}><td>{number(event.day)}</td><td>{event.kind}</td><td>{event.netId}</td>
                  <td>{number(boat.value?.transfers?.find(row => row.operationId === event.tripId)?.quantityKg)}</td></tr>)}</tbody></table></div>
          <details><summary>Dates de navigation et émissions du moteur</summary>
            {boat.value.boat.trips.filter(trip => !selectedNet || selectedNet === trip.netId).map(trip =>
              <details key={trip.tripId}><summary>{trip.tripId} · {trip.operation} · j {number(trip.startDay)} → {number(trip.finishDay)}</summary>
                <div className={styles.list}><table><thead><tr><th>Jour</th><th>Événement</th><th>Nœud</th><th>ID du moteur</th></tr></thead>
                  <tbody>{trip.events.map((event, i) => <tr key={i}><td>{number(event.day)}</td><td>{event.kind}</td><td>{event.nodeId}</td>
                    <td>{event.nativeId}</td></tr>)}</tbody></table></div>
              </details>)}</details>
        </div>}
      </div>
    </div>
  </section>;
}
