'use client';

import { errorText } from '@/lib/api/client';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { type EcologyRequest, type EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import { coupledCellColumns } from '../../../../packages/contracts/guiers-coupled';
import type { EcologicalCatalogEntry, EcologicalReferenceIdentity } from '../../../../packages/contracts/guiers-resolution';
import type { ExperimentEntry, ScenarioInput } from '../../../../packages/contracts/guiers-experiments';
import type { EngineStatus } from '../../../../packages/contracts/engine-status';
import { interactiveApi } from '../../../../packages/contracts/guiers-interactive';
import sites from '../../../../packages/contracts/guiers-navigation.json';
import { interactiveUrl } from '@/lib/api/guiers-interactive';
import styles from './guiers-resolution.module.css';
import { useGuiersPorts } from './guiers-ports';

type Coordinate = [number, number];
type Marker = { name: string; coordinates: readonly number[]; kind: 'site' | 'village' | 'port' };
type Feature = { id?: string; properties: { node_id?: string }; geometry: {
  type: 'Polygon' | 'MultiPolygon'; coordinates: Coordinate[][] | Coordinate[][][];
} };
type View = { zoom: number; x: number; y: number };
const center: View = { zoom: 1, x: 0, y: 0 };
const number = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 7 });
const prefix = '/api/v2/guiers-ecology';
const colors = ['#cde8df', '#9fcfc3', '#6eb2aa', '#42948d', '#226e72', '#134854'];

async function getJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message ?? body?.message ?? `Erreur HTTP ${response.status}`);
  }
  return response.json();
}

function prepareMap(features: Feature[]) {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  const cells = features.map(feature => {
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates as Coordinate[][]] :
      feature.geometry.coordinates as Coordinate[][][];
    const path = new Path2D();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const ring of polygons.flat()) {
      ring.forEach(([lon, lat], i) => {
        const x = (lon + 16) * .96, y = 17 - lat;
        if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      });
      path.closePath();
    }
    west = Math.min(west, minX); east = Math.max(east, maxX);
    south = Math.min(south, minY); north = Math.max(north, maxY);
    return { id: feature.id ?? feature.properties.node_id ?? '', path, minX, maxX, minY, maxY };
  });
  const divisions = Math.ceil(Math.sqrt(cells.length));
  const grid = new Map<number, number[]>();
  const bin = (value: number, min: number, max: number) =>
    Math.min(divisions - 1, Math.max(0, Math.floor((value - min) / (max - min) * divisions)));
  const xBin = (x: number) => bin(x, west, east);
  const yBin = (y: number) => bin(y, south, north);
  cells.forEach((cell, index) => {
    for (let y = yBin(cell.minY); y <= yBin(cell.maxY); y++) {
      for (let x = xBin(cell.minX); x <= xBin(cell.maxX); x++) {
        const bucket = y * divisions + x;
        const indices = grid.get(bucket);
        if (indices) indices.push(index);
        else grid.set(bucket, [index]);
      }
    }
  });
  function inBounds(minX: number, minY: number, maxX: number, maxY: number) {
    if (minX <= west && minY <= south && maxX >= east && maxY >= north) return cells;
    if (maxX < west || minX > east || maxY < south || minY > north) return [];
    const candidates = new Set<number>();
    for (let y = yBin(minY); y <= yBin(maxY); y++) {
      for (let x = xBin(minX); x <= xBin(maxX); x++) {
        for (const index of grid.get(y * divisions + x) ?? []) candidates.add(index);
      }
    }
    return [...candidates].sort((a, b) => a - b).map(index => cells[index]!);
  }
  return { inBounds, west, east, south, north };
}

function MapView({ features, densities, ceiling, selected, onSelect, markers }: {
  features: Feature[]; densities: Map<string, number>; ceiling: number; selected: string; onSelect(id: string): void;
  markers: Marker[];
}) {
  const geometry = useMemo(() => features.length ? prepareMap(features) : undefined, [features]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [view, setView] = useState(center);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry!.contentRect.width, height: entry!.contentRect.height }));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const scale = geometry ? Math.min(size.width * .85 / (geometry.east - geometry.west),
    size.height * .91 / (geometry.north - geometry.south)) * view.zoom : 1;
  const tx = size.width / 2 - (geometry ? (geometry.west + geometry.east) / 2 * scale : 0) + view.x;
  const ty = size.height / 2 - (geometry ? (geometry.south + geometry.north) / 2 * scale : 0) + view.y;
  useEffect(() => {
    const target = canvas.current;
    if (!target || !geometry || !scale) return;
    const pixelRatio = window.devicePixelRatio;
    const width = Math.round(size.width * pixelRatio), height = Math.round(size.height * pixelRatio);
    if (target.width !== width) target.width = width;
    if (target.height !== height) target.height = height;
    const ctx = target.getContext('2d');
    if (!ctx) return;
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale * pixelRatio, 0, 0, scale * pixelRatio, tx * pixelRatio, ty * pixelRatio);
    ctx.lineWidth = .65 / scale;
    ctx.strokeStyle = '#204f552d';
    const visible = geometry.inBounds(-tx / scale, -ty / scale, (size.width - tx) / scale, (size.height - ty) / scale);
    for (const cell of visible) {
      if (cell.maxX * scale + tx < 0 || cell.minX * scale + tx > size.width ||
          cell.maxY * scale + ty < 0 || cell.minY * scale + ty > size.height) continue;
      const bin = Math.floor((densities.get(cell.id) ?? 0) / ceiling * colors.length);
      ctx.fillStyle = cell.id === selected ? '#e59b55' : colors[Math.max(0, Math.min(colors.length - 1, bin))]!;
      ctx.fill(cell.path, 'evenodd');
      ctx.stroke(cell.path);
    }
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.font = '12px Segoe UI';
    for (const marker of markers) {
      const [lon, lat] = marker.coordinates;
      const x = (lon! + 16) * .96 * scale + tx, y = (17 - lat!) * scale + ty;
      ctx.fillStyle = marker.kind === 'port' ? '#953a23' : marker.kind === 'village' ? '#173846' : '#145956';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillText(marker.name, x + 7, y + 4);
    }
  }, [geometry, scale, tx, ty, size, densities, selected, ceiling, markers]);

  const zoom = (factor: number) => setView(old => ({ ...old, zoom: Math.max(1, Math.min(45, old.zoom * factor)) }));
  return <section className={styles.mapPanel} ref={panel} aria-label="Carte écologique">
    <div className={styles.toolbar}>
      <button onClick={() => zoom(1.5)} aria-label="Agrandir la carte">+</button>
      <button onClick={() => zoom(1 / 1.5)} aria-label="Réduire la carte">−</button>
      <button onClick={() => setView(center)}>Recentrer</button>
      <button onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : panel.current?.requestFullscreen())}>
        Plein écran
      </button>
    </div>
    <canvas ref={canvas} tabIndex={0} aria-label="Populations aquatiques. Flèches pour déplacer, plus et moins pour zoomer."
      onKeyDown={event => {
        if (event.key === '+' || event.key === '=') zoom(1.5);
        else if (event.key === '-') zoom(1/1.5);
        else if (event.key === 'Home') setView(center);
        else if (event.key.startsWith('Arrow')) setView(old => ({
          ...old, x: old.x + (event.key === 'ArrowLeft' ? 35 : event.key === 'ArrowRight' ? -35 : 0),
          y: old.y + (event.key === 'ArrowUp' ? 35 : event.key === 'ArrowDown' ? -35 : 0),
        }));
        else return;
        event.preventDefault();
      }}
      onDoubleClick={() => zoom(1.5)}
      onPointerDown={event => {
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, moved: false };
      }}
      onPointerMove={event => {
        const point = drag.current;
        if (!point) return;
        const dx = event.clientX - point.x, dy = event.clientY - point.y;
        if (Math.abs(dx) + Math.abs(dy) < 2 && !point.moved) return;
        setView(old => ({ ...old, x: old.x + dx, y: old.y + dy }));
        drag.current = { x: event.clientX, y: event.clientY, moved: true };
      }}
      onPointerCancel={() => { drag.current = null; }}
      onPointerUp={event => {
        const point = drag.current;
        drag.current = null;
        if (!point || point.moved || !geometry) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - bounds.left - tx) / scale, y = (event.clientY - bounds.top - ty) / scale;
        const ctx = event.currentTarget.getContext('2d');
        if (!ctx) return;
        ctx.save();
        ctx.resetTransform();
        const hit = geometry.inBounds(x, y, x, y).find(cell => x >= cell.minX && x <= cell.maxX && y >= cell.minY && y <= cell.maxY &&
          ctx.isPointInPath(cell.path, x, y, 'evenodd'));
        ctx.restore();
        if (hit) onSelect(hit.id);
      }} />
    <div className={styles.legend}><span>0</span><span aria-hidden="true">{colors.map(color =>
      <i key={color} style={{ backgroundColor: color }} />)}</span><span>{number.format(ceiling)} kg/km²</span></div>
  </section>;
}

type Run = { reference: EcologicalReferenceIdentity; result: EcologyResult };
type ArchivedRun = { manifest: ExperimentEntry['manifest']; input: ScenarioInput };
type LiveSession = { id: string; title: string; state: string; day?: number; busy: boolean };
type SimulationStatus = { engine: EngineStatus | null; interactive: boolean };
export function GuiersResolution({ initialReference, initialArchives }: { initialReference: string; initialArchives: string }) {
  const [catalog, setCatalog] = useState<EcologicalCatalogEntry[]>([]);
  const [id, setId] = useState(initialReference);
  const [map, setMap] = useState<{ id: string; features: Feature[] }>();
  const [runs, setRuns] = useState<Run[]>([]);
  const [archives, setArchives] = useState<ArchivedRun[]>([]);
  const [archiveInput, setArchiveInput] = useState(initialArchives);
  const [archiveQuery, setArchiveQuery] = useState(initialArchives);
  const [selected, setSelected] = useState('');
  const [mapSearch, setMapSearch] = useState('');
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [weight, setWeight] = useState(1);
  const [ceiling, setCeiling] = useState(25);
  const [displayDay, setDisplayDay] = useState(-1);
  const [villages, setVillages] = useState<Marker[]>([]);
  const [showVillages, setShowVillages] = useState(false);
  const [showPorts, setShowPorts] = useState(true);
  const ports = useGuiersPorts();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<SimulationStatus>();
  const [showSessions, setShowSessions] = useState(false);
  const [sessions, setSessions] = useState<LiveSession[]>();
  const [statusError, setStatusError] = useState('');
  const activeRequest = useRef<AbortController | null>(null);
  const engine = status?.engine;
  const reference = catalog.find(row => row.id === id) ?? catalog[0];
  const run = runs.find(row => row.reference.id === reference?.id);
  const features = map?.id === reference?.id ? map?.features ?? [] : [];
  useEffect(() => {
    void getJson<EcologicalCatalogEntry[]>(prefix + '/references').then(setCatalog).catch(e => setError(errorText(e)));
  }, []);
  useEffect(() => () => activeRequest.current?.abort(), []);
  useEffect(() => {
    const abort = new AbortController();
    let next: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const current = await getJson<SimulationStatus>(prefix + '/status', { signal: abort.signal });
        if (abort.signal.aborted) return;
        setStatus(current);
        if (current.interactive && showSessions) {
          const result = await getJson<{ sessions: LiveSession[] }>(interactiveApi + '/live', {
            headers: { 'x-guiers-workshop': 'interactive-v1' }, signal: abort.signal,
          });
          if (!abort.signal.aborted) setSessions(result.sessions);
        }
        if (!abort.signal.aborted) setStatusError('');
      } catch (failure) {
        if (!abort.signal.aborted) setStatusError(errorText(failure));
      } finally {
        if (!abort.signal.aborted) next = setTimeout(refresh, busy || showSessions ? 1000 : 3000);
      }
    }
    void refresh();
    return () => { abort.abort(); clearTimeout(next); };
  }, [busy, showSessions]);
  useEffect(() => {
    if (!archiveQuery.trim()) { setArchives([]); return; }
    const abort = new AbortController();
    const ids = [...new Set(archiveQuery.trim().split(/[\s,]+/))];
    void Promise.all(ids.map(async id => {
      if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error(`Identifiant d’archive invalide · ${id}`);
      const base = '/api/v2/guiers-experiments/runs/' + id;
      const [{ manifest }, input] = await Promise.all([
        getJson<ExperimentEntry>(base, { signal: abort.signal }),
        getJson<ScenarioInput>(base + '/settings', { signal: abort.signal }),
      ]);
      if (manifest.status !== 'completed') throw new Error(`Archive sans résultat complet · ${id}`);
      return { manifest, input };
    })).then(setArchives).catch(e => { if (!abort.signal.aborted) { setArchives([]); setError(errorText(e)); } });
    return () => abort.abort();
  }, [archiveQuery]);
  useEffect(() => {
    if (!showVillages || villages.length) return;
    const abort = new AbortController();
    void getJson<{ payload: string }>('/geography/guiers-sig-villages-presentation-corrige.json', { signal: abort.signal })
      .then(({ payload }) => {
        const layers = JSON.parse(payload).layers as {
          villages: { geometry: { coordinates: Coordinate }; properties: { name: string } }[];
        };
        setVillages(layers.villages.map(({ geometry, properties }) =>
          ({ name: properties.name, coordinates: geometry.coordinates, kind: 'village' })));
      }).catch(e => { if (!abort.signal.aborted) setError(errorText(e)); });
    return () => abort.abort();
  }, [showVillages, villages.length]);
  const markers = useMemo<Marker[]>(() => [
    ...sites.sites.map(site => ({ name: site.name, coordinates: site.coordinates, kind: 'site' as const })),
    ...(showPorts ? ports.items.map(port => ({ name: port.name, coordinates: port.coordinates, kind: 'port' as const })) : []),
    ...(showVillages ? villages : []),
  ], [showPorts, ports.items, showVillages, villages]);
  useEffect(() => {
    if (!reference) return;
    const abort = new AbortController();
    const { id, graphSha256 } = reference;
    void getJson<{ features: Feature[] }>(`${prefix}/references/${id}/${graphSha256}/map`, { signal: abort.signal })
      .then(({ features }) => setMap({ id, features }))
      .catch(e => { if (!abort.signal.aborted) setError(errorText(e)); });
    return () => abort.abort();
  }, [reference]);
  const frame = run ? displayDay < 0 ? run.result.series.dates.length - 1 : displayDay : 0;
  const densities = useMemo(() => new Map(run?.result.cells.map((cell, i) =>
    [cell.id, run.result.series.cells[(frame * run.result.cells.length + i) * coupledCellColumns.length + 1] ?? 0])), [run, frame]);
  const selectedCell = run?.result.cells.find(cell => cell.id === selected);

  async function simulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reference || activeRequest.current) return;
    const form = new FormData(event.currentTarget);
    const diffusion = form.get('profile') === 'historical-length'
      ? { kind: 'historical-length' as const, factor: Number(form.get('factor')) }
      : { kind: 'fick-grid-normal' as const, diffusivityKm2PerDay: Number(form.get('diffusivity')) };
    const distribution: EcologyRequest['ecology']['distribution'] = Object.keys(overrides).length
      ? { mode: 'manual', weights: Object.fromEntries(features.map(feature => {
        const id = feature.id ?? feature.properties.node_id ?? '';
        return [id, overrides[id] ?? 1];
      })) } : form.get('distribution') === 'historical' ? { mode: 'historical' }
        : form.get('distribution') === 'north' ? { mode: 'north', fraction: .65 } : { mode: 'uniform' };
    const fishing = form.has('fishing');
    const common: Omit<EcologyRequest, 'preset' | 'program'> = {
      schemaVersion: 1, endDay: Number(form.get('horizon')), sampleStepDay: 1, betaKmPerDay: .05,
      reference: { id: reference.id, graphSha256: reference.graphSha256, diffusion, quantumDensityKgKm2: Number(form.get('quantum')) },
      ecology: { profile: 'custom', biomassKg: Number(form.get('biomass')), distribution,
        capacity: { mode: 'density', value: Number(form.get('capacity')) }, growthPerDay: Number(form.get('rate')),
        diffusionFactor: 1, mechanisms: { growth: form.has('growth'), diffusion: form.has('diffusion'), fishing } },
    };
    const configuration: EcologyRequest = fishing ? { ...common, preset: 'reference' } : common;
    const abort = new AbortController();
    activeRequest.current = abort;
    setBusy(true);
    setError('');
    try {
      const result = await getJson<EcologyResult>(prefix + '/run', { method: 'POST',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(configuration), signal: abort.signal });
      setRuns(previous => [...previous.filter(row => row.reference.id !== reference.id), { reference, result }]);
      setDisplayDay(-1);
    } catch (failure) {
      if (!abort.signal.aborted) setError(errorText(failure));
    } finally {
      activeRequest.current = null;
      setBusy(false);
    }
  }

  return <main className={styles.workspace}>
    <header className={styles.header}><h1>Guiers · Résolutions écologiques</h1>
      <nav aria-label="Parcours Guiers"><Link href="/guiers-natif">Atelier historique</Link>
        <Link href="/guiers-natif/experiences">Expériences archivées</Link>
        <a href="#comparaison">Comparateur</a></nav></header>
    <div className={styles.selection}>
      <label>Résolution du modèle écologique <select value={reference?.id ?? id} disabled={busy || !catalog.length}
        onChange={event => { setId(event.target.value); setSelected(''); setMapSearch(''); setOverrides({}); setError(''); setDisplayDay(-1); }}>
        {catalog.map(row => <option key={row.id} value={row.id}>{row.id} · {number.format(row.resolutionM)} m</option>)}
      </select></label>
      {reference && <p>{number.format(reference.areaKm2)} km² · {number.format(reference.populationCount)} populations · {
        number.format(reference.interfaceCount)} interfaces · plus petite population {number.format(reference.minimumPopulationM2)} m²</p>}
      <label><input type="checkbox" checked={showPorts} onChange={e => setShowPorts(e.target.checked)} /> Ports d’atelier</label>
      <label><input type="checkbox" checked={showVillages} onChange={e => setShowVillages(e.target.checked)} /> Villages indicatifs</label>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <section className={styles.engine} aria-label="État des simulations">
      {engine && <p role="status">Calculs actifs {engine.activeSimulations} · Places occupées {engine.occupied}/{engine.maxConcurrent}
        {' · '}Sessions interactives en attente {engine.waitingSessions} · Demandes en file {engine.queued}</p>}
      {statusError && <p>Diagnostic indisponible · {statusError}</p>}
      {status?.interactive && <details onToggle={event => {
        setShowSessions(event.currentTarget.open);
        if (!event.currentTarget.open) setSessions(undefined);
      }}>
        <summary>Gérer les sessions interactives</summary>
        {sessions?.length ? <ul>{sessions.map(session => <li key={session.id}>
          <Link href={`${interactiveUrl}&session=${session.id}`}>{session.title}</Link>
          {' · '}{session.busy ? 'Commande en cours' : session.state === 'suspended' ? 'Suspendue' : 'En attente'}
          {session.day !== undefined && ` · jour ${number.format(session.day)}`}
        </li>)}</ul> : sessions ? <p>Aucune session ouverte.</p> : <p>Chargement des sessions…</p>}
        <Link href={interactiveUrl}>Ouvrir l’atelier interactif et les instantanés</Link>
      </details>}
    </section>
    <div className={styles.columns}>
      <MapView key={reference?.id} features={features} densities={densities} ceiling={ceiling} markers={markers}
        selected={selected} onSelect={key => { setSelected(key); setWeight(overrides[key] ?? 1); }} />
      <aside className={styles.sidebar}>
        <form className={styles.form} onSubmit={simulate}>
          <h2>Expérience</h2>
          <label>Biomasse initiale (kg)<input name="biomass" type="number" min="0" required defaultValue="3493.759238" step="any" /></label>
          <label>Distribution <select name="distribution">
            <option value="uniform">Densité uniforme</option><option value="north">65 % dans le tiers nord</option>
            <option value="historical">Stock historique projeté</option>
          </select></label>
          <label>Capacité (kg/km²)<input name="capacity" type="number" min=".01" required defaultValue="100" step="any" /></label>
          <label>Croissance (j⁻¹)<input name="rate" type="number" min="0" required defaultValue=".1" step="any" /></label>
          <label>Profil diffusif <select name="profile"><option value="fick-grid-normal">Fick à distance nominale</option>
            <option value="historical-length">Conductance historique linéique</option></select></label>
          <label>D (km²/j)<input name="diffusivity" type="number" min="0" required defaultValue=".05" step="any" /></label>
          <label>Facteur historique<input name="factor" type="number" min="0" required defaultValue="1" step="any" /></label>
          <label>Quantum (kg/km²)<input name="quantum" type="number" min="0.000000001" max=".1" required defaultValue=".00025" step="any" /></label>
          <label>Horizon (j)<input name="horizon" type="number" min=".1" required defaultValue="2" step="any" /></label>
          <div className={styles.switches}>
            <label><input type="checkbox" name="growth" defaultChecked />Croissance</label>
            <label><input type="checkbox" name="diffusion" defaultChecked />Diffusion</label>
            <label><input type="checkbox" name="fishing" />Pêche témoin</label>
          </div>
          <button className="primary" disabled={busy || !reference || !features.length}>
            {busy ? 'Calcul ou attente d’une place…' : 'Lancer la simulation'}
          </button>
          {busy && <button type="button" onClick={() => activeRequest.current?.abort()}>Annuler la demande</button>}
          <p>Les réglages explicites de ce parcours sont expérimentaux.</p>
        </form>
        <section className={styles.form} aria-label="Inspection de la population">
          <h2>Inspection de la population</h2>
          <label>Identifiant <input value={mapSearch} onChange={event => setMapSearch(event.target.value)}
            placeholder="Identifiant exact" /></label>
          <button onClick={() => {
            if (features.some(feature => (feature.id ?? feature.properties.node_id) === mapSearch)) {
              setSelected(mapSearch); setWeight(overrides[mapSearch] ?? 1); setError('');
            } else setError('Identifiant absent du référentiel sélectionné.');
          }}>Sélectionner</button>
          {selected && <><code>{selected}</code>
            {selectedCell && <p>{number.format(selectedCell.areaKm2)} km² · {number.format(densities.get(selected) ?? 0)} kg/km²</p>}
            <label>Poids de densité <input type="number" min="0" value={weight} onChange={e => setWeight(Number(e.target.value))} /></label>
            <button disabled={busy || weight < 0} onClick={() => setOverrides(old => ({ ...old, [selected]: weight }))}>Appliquer</button></>}
          {Object.keys(overrides).length > 0 && <button onClick={() => setOverrides({})}>Réinitialiser les poids</button>}
          <label>Maximum commun (kg/km²)<input type="number" min="1" value={ceiling}
            onChange={e => setCeiling(Math.max(1, Number(e.target.value)))} /></label>
          {run && <label>Date (j) <select value={frame} onChange={e => setDisplayDay(Number(e.target.value))}>
            {run.result.series.dates.map((day, i) => <option value={i} key={day}>{number.format(day)}</option>)}
          </select></label>}
        </section>
      </aside>
    </div>
    <section id="comparaison" className={styles.comparison} aria-label="Comparateur multirésolution">
      <h2>Comparateur multirésolution</h2>
      {runs.length === 0 ? <p>Lancez une expérience pour comparer ses résultats avec ceux des autres résolutions.</p> :
        <table><thead><tr>{['Référentiel', 'Profil', 'Horizon (j)', 'Quantum (kg/km²)', 'Initial (kg)', 'Libre (kg)',
          'Capturé (kg)', 'Production (kg)', 'Résidu max. (kg)', 'Calcul (ms)'].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{runs.map(({ reference, result }) => {
            const profile = result.configuration.reference!.diffusion;
            const values = [result.configuration.endDay, result.parameters.quantumDensityKgKm2, result.initialState.initialKg,
              result.series.mass.at(-3), result.series.mass.at(-2), result.series.productionTotalKg.at(-1),
              result.diagnostics.maximumMassResidualKg, result.diagnostics.simulationMs];
            return <tr key={reference.id}><th>{reference.id}</th><td>{profile.kind === 'fick-grid-normal'
              ? `D = ${number.format(profile.diffusivityKm2PerDay)} km²/j` : `Facteur ${number.format(profile.factor)}`}</td>
              {values.map((value, i) => <td key={i}>{number.format(value ?? 0)}</td>)}</tr>;
          })}</tbody></table>}
      <form className={styles.toolbar} onSubmit={event => { event.preventDefault(); setError(''); setArchiveQuery(archiveInput); }}>
        <label>Identifiants d’archives <input value={archiveInput} onChange={e => setArchiveInput(e.target.value)}
          placeholder="Séparés par des virgules" /></label>
        <button>Comparer les archives</button>
      </form>
      {!!archives.length && <table aria-label="Résultats archivés"><thead><tr>
        {['Référentiel', 'Diffusion', 'Quantum (kg/km²)', 'Pirogues', 'Horizon (j)', 'Initial (kg)', 'Libre (kg)', 'Densité (kg/km²)',
          'Capturé (kg)', 'Effort effectif (km·h)', 'CPUE (kg/km·h)', 'Résidu max. (kg)'].map(title => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{archives.map(({ manifest, input }) => {
          const { summary } = manifest;
          const selection = input.target.mode === 'ecology' ? input.target.reference : undefined;
          const diffusion = selection?.diffusion;
          const diffusionLabel = diffusion?.kind === 'fick-grid-normal' ? `Fick ${number.format(diffusion.diffusivityKm2PerDay)} km²/j` :
            diffusion?.kind === 'historical-length' ? `Historique × ${number.format(diffusion.factor)}` : '—';
          const area = manifest.provenance.ecologicalReference?.areaKm2 ?? catalog.find(row => row.id === 'H-1000')?.areaKm2;
          const values = [selection?.quantumDensityKgKm2, summary.boats, summary.horizonDays,
            input.target.mode === 'ecology' ? input.target.ecology.biomassKg : undefined,
            summary.biomassKg, summary.biomassKg !== undefined && area ? summary.biomassKg / area : undefined,
            summary.catchesKg, summary.effectiveKmHours,
            summary.catchesKg !== undefined && summary.effectiveKmHours ? summary.catchesKg / summary.effectiveKmHours : undefined,
            summary.maxResidualKg];
          return <tr key={manifest.id}><th>{manifest.provenance.ecologicalReference?.id ?? 'H historique'}</th><td>{diffusionLabel}</td>
            {values.map((value, index) => <td key={index}>{value === undefined ? '—' : number.format(value)}</td>)}</tr>;
        })}</tbody></table>}
      {reference && <details><summary>Provenance du référentiel</summary>
        <p>{reference.source} · {reference.metricCrs} · Version {reference.version}</p>
        <p>{number.format(reference.components)} composantes · populations intégrales · prélèvement par longueur de filet.</p>
        <p>Géométrie <code>{reference.geometrySha256}</code></p><p>Graphe <code>{reference.graphSha256}</code></p>
        <p>Diffusion <code>{reference.diffusionSha256}</code></p><p>Navigation <code>{reference.navigationId}</code></p>
      </details>}
    </section>
  </main>;
}
