'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { guiersColor, includeGuiersValue, type GuiersScale } from '@/lib/graph-lab/guiers-display';
import { coupledCellValue, coupledMapScales } from '@/lib/graph-lab/guiers-coupled-display';
import { coupledBalanceColumns, coupledCellColumns, coupledFrameAt, coupledObservationInterval, coupledShareCapture,
  regularObservationDates } from '../../../../packages/contracts/guiers-coupled';
import type { EcologyResult, PreparedEcology } from '../../../../packages/contracts/guiers-ecology';
import type { InteractiveFrame, InteractiveHistory, InteractiveReply, InteractiveView } from '../../../../packages/contracts/guiers-interactive';
import type { EcologicalTopology } from '../../../../packages/contracts/guiers-resolution';
import type { GuiersReference as SpatialReference } from '../../../../packages/contracts/guiers-spatial';
import type { GuiersReference, GuiersVariable } from '@/lib/graph-lab/guiers-native';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { NavigationEdge, NavigationSite } from '../../../../packages/contracts/guiers-mobility';
import type { CampaignZone } from '../../../../packages/contracts/guiers-campaign';
import { mbaneSpatial } from '../../../../packages/contracts/guiers-mbane-spatial';
import { GuiersLegend } from './guiers-native-readings';
import { GuiersMassChart } from './guiers-recovery';
import { GuiersSigLegend, GuiersSigInspection, guiersSigView, type SigState } from './guiers-native-sig';
import { GuiersPortLegend, portMapLayer, type PortsState } from './guiers-ports';
import { FleetMapLayer, type FleetBoat, type FleetController, type FleetNet } from './guiers-fleet-map';
import { reserveMapLayer } from './guiers-reserves';
import { GuiersValue } from './guiers-value';
import styles from './mbane-workshop.module.css';

const emptyFeatures: [] = [];
type Cells = { id: string; geometry: GuiersReference['cells'][number]['geometry'] }[];
export type MbaneSelection = { kind: 'cell' | 'boat' | 'port' | 'village' | 'net'; id: string };
type Layers = { boundaries: boolean; boats: boolean; nets: boolean; routes: boolean; graph: boolean; zones: boolean };

export function MbaneMap({ cells, water, loading, colors, selection, choose, sig, ports, sites, reserveOverlay,
  boats, nets, fleetController, edges, routes, detourEdges, placements, fishingZones, fishingZoneId, selectFishingZone,
  zone, layers, setLayers, timeline, legend, reserveVertices, placeReserveVertex, observation, projectionControls, summary, context }: {
  cells: Cells; water: SpatialReference['geometry']; loading: boolean; colors: (id: string) => string | undefined; selection?: MbaneSelection;
  choose: (value: MbaneSelection) => void; sig: SigState; ports: PortsState; sites: NavigationSite[];
  reserveOverlay: ReturnType<typeof reserveMapLayer>; boats: FleetBoat[]; nets: FleetNet[]; fleetController: FleetController;
  edges: NavigationEdge[]; routes: NavigationEdge[]; detourEdges: ReadonlySet<string>; placements: Position[][]; zone: ReadonlySet<string>;
  fishingZones: CampaignZone[]; fishingZoneId: string; selectFishingZone: (zoneId: string) => void;
  reserveVertices?: Position[]; placeReserveVertex: (point: Position) => void;
  layers: Layers; setLayers: (layers: Layers) => void; timeline: ReactNode; legend: ReactNode;
  observation?: boolean; projectionControls?: ReactNode; summary?: ReactNode; context?: ReactNode;
}) {
  const [tools, setTools] = useState(false);
  const [cellQuery, setCellQuery] = useState('');
  const geography = guiersSigView(sig);
  const portLayer = portMapLayer(ports, true);
  const toggle = (label: string, value: boolean, change: (value: boolean) => void, disabled = false) =>
    <label><input type="checkbox" checked={value} disabled={disabled} onChange={event => change(event.currentTarget.checked)} />{label}</label>;
  return <SpatialFullscreen as="section" exclusive active={cells.length > 0} label="Carte de l’atelier"
    aria-label="Carte de l’atelier" className={styles.mapCard} toolbarClassName={styles.fullscreen} controls={projectionControls}>
    <div className={styles.layerbar}>
      <button type="button" aria-expanded={tools} aria-controls="mbane-layers" onClick={() => setTools(!tools)}>Couches de la carte</button>
      <span>Lac de Guiers</span>
      {layers.zones && fishingZones.length > 0 && <label>Zone sur la carte <select value={fishingZoneId}
        onChange={event => selectFishingZone(event.currentTarget.value)}>
        <option value="">Toutes les zones</option>
        {fishingZones.map(row => <option key={row.id} value={row.id}>{row.id} · {row.name}</option>)}
      </select></label>}
      <div hidden={!tools} id="mbane-layers" className={styles.layerOptions}>
        {toggle('Cellules', layers.boundaries, boundaries => setLayers({ ...layers, boundaries }))}
        {toggle('Villages', sig.showPoints, sig.setShowPoints, !geography.active?.villages)}
        {toggle('Noms des villages', sig.showNames, sig.setShowNames, !geography.active?.villages)}
        {toggle('Typha théorique', sig.showAreas, sig.setShowAreas, !geography.active?.typha)}
        {toggle('Ports', ports.visible, ports.setVisible)}
        {toggle('Noms des ports', ports.names, ports.setNames)}
        {toggle('Pirogues', layers.boats, boats => setLayers({ ...layers, boats }))}
        {toggle('Filets', layers.nets, nets => setLayers({ ...layers, nets }))}
        {toggle('Itinéraires', layers.routes, routes => setLayers({ ...layers, routes }))}
        {fishingZones.length > 0 && toggle('Zones de pêche', layers.zones, zones => setLayers({ ...layers, zones }))}
        {toggle('Graphe de navigation', layers.graph, graph => setLayers({ ...layers, graph }))}
        <form className={styles.actions} onSubmit={event => {
          event.preventDefault();
          if (cells.some(cell => cell.id === cellQuery.trim())) choose({ kind: 'cell', id: cellQuery.trim() });
        }}>
          <label>Identifiant de cellule <input list="mbane-cell-ids" value={cellQuery}
            onChange={event => setCellQuery(event.currentTarget.value)} /></label>
          <datalist id="mbane-cell-ids">{cells.map(cell => <option key={cell.id} value={cell.id} />)}</datalist>
          <button type="submit">Sélectionner la cellule</button>
        </form>
      </div>
    </div>
    {geography.restricted && <p role="status">Le paquet SIG local exige une autorisation de présentation.</p>}
    {loading ? <p className={styles.empty} role="status">Chargement du référentiel aquatique…</p> : cells.length ? <GeoAtlasMap
      features={emptyFeatures} selected={selection?.kind === 'cell' ? selection.id : undefined}
      mode={reserveVertices ? 'sector' : 'browse'} vertices={reserveVertices} onPlace={placeReserveVertex}
      onSelect={id => choose({ kind: 'cell', id })}
      portPlacement={ports.placing ? { place: ports.place, cancel: () => ports.setPlacing(false) } : undefined}
      simulation={{
        cells, water, fill: id => zone.has(id) ? '#e7a34c' : colors(id), showBoundaries: layers.boundaries,
        focus: ports.focus ?? (geography.active ? sig.focus : undefined),
        geography: geography.geography && { ...geography.geography, onSelect: id => choose({ kind: 'village', id }) },
        geographyRestricted: geography.restricted, reserves: reserveOverlay,
        ports: { ...portLayer,
          points: [...sites.map(site => ({ id: site.id, label: `Port · ${site.name} · ${site.id}`,
            coordinates: site.coordinates, name: site.name, status: site.qualification })), ...portLayer.points],
          selected: selection?.kind === 'port' ? selection.id : undefined, onSelect: id => choose({ kind: 'port', id }) },
        overlay: (project, _zoom, unit) => <>
          <g pointerEvents="none" fill="none">
            {layers.graph && edges.map(edge => <polyline key={edge.id} points={edge.coordinates.map(project).join(' ')}
              className={styles.graphLine} vectorEffect="non-scaling-stroke" />)}
            {layers.routes && routes.map(edge => <polyline key={edge.id} points={edge.coordinates.map(project).join(' ')}
              className={detourEdges.has(edge.id) ? styles.detourLine : styles.routeLine} data-nautical-edge={edge.id}
              data-detour={detourEdges.has(edge.id) || undefined} vectorEffect="non-scaling-stroke" />)}
            {layers.nets && placements.map((coords, i) => <polyline key={i} points={coords.map(project).join(' ')}
              className={styles.placementLine} vectorEffect="non-scaling-stroke" />)}
            {layers.zones && fishingZones.flatMap(row => row.polygon ? <polygon key={row.id}
              points={row.polygon.map(project).join(' ')} data-fishing-zone={row.id}
              className={styles.fishingZone} data-selected={row.id === fishingZoneId}
              vectorEffect="non-scaling-stroke"><title>{row.id} · {row.name}</title></polygon> : [])}
          </g>
          <FleetMapLayer boats={boats} nets={nets} controller={fleetController} project={project} unit={unit}
            onBoat={id => choose({ kind: 'boat', id })} onNet={id => choose({ kind: 'net', id })}
            selectedBoat={selection?.kind === 'boat' ? selection.id : undefined}
            selectedNet={selection?.kind === 'net' ? selection.id : undefined} showBoats={layers.boats} showNets={layers.nets} />
        </>,
      }} /> : <p className={styles.empty}>Référentiel aquatique indisponible.</p>}
    <div className={styles.legends}>
      {legend}
      <GuiersSigLegend sig={sig} view={geography} /><GuiersPortLegend ports={ports} />
      {reserveOverlay?.length ? <span className={styles.reserveKey}>Hachures · réserves de pêche</span> : null}
      {reserveOverlay?.some(row => row.navigationRestricted) && <span className={styles.preventedKey}>Contour orange · navigation interdite</span>}
      {layers.zones && fishingZones.length > 0 && <span className={styles.fishingZoneKey}>Ocre · zones de pêche expérimentales</span>}
      {layers.routes && !!routes.length && <span className={styles.routeKey}>Bleu · itinéraires nautiques</span>}
      {layers.routes && routes.some(edge => detourEdges.has(edge.id)) && <span className={styles.detourKey}>Tirets violets · itinéraires alternatifs</span>}
      {layers.boats && boats.some(boat => boat.prevented) && <span className={styles.preventedKey}>Pirogues orange · maintenues au port</span>}
    </div>
    {timeline}
    {observation && summary}
    {context && <aside className={styles.observationContext} aria-label="Sélection sur la carte">{context}</aside>}
  </SpatialFullscreen>;
}

type Capture = { from: number; to: number; period?: number; total: number };

export function useMbaneReadings({ result, live, liveCells, liveShares, previous, previousFrame, initial, topology, day, metric }: {
  result?: EcologyResult; live?: InteractiveReply; liveCells?: InteractiveView['configuration']['cellIds'];
  liveShares?: InteractiveView['configuration']['shares']; previous?: InteractiveHistory; previousFrame?: InteractiveFrame;
  initial?: PreparedEcology; topology?: EcologicalTopology; day: number; metric: GuiersVariable;
}) {
  const frame = result ? coupledFrameAt(result.series.dates, day) : 0;
  const regularDates = useMemo(() => result
    ? regularObservationDates(result.activity.endDay, result.configuration.sampleStepDay) : undefined, [result]);
  const interval = result && regularDates ? coupledObservationInterval(result.series.dates, regularDates, day) : undefined;
  const shares = result?.shares ?? liveShares;
  const sharesByCell = useMemo(() => {
    const indices = new Map<number, number[]>();
    shares?.forEach(({ cell }, index) => {
      const list = indices.get(cell);
      if (list) list.push(index); else indices.set(cell, [index]);
    });
    return indices;
  }, [shares]);
  function capture(cell?: number): Capture | undefined {
    const localShares = cell === undefined ? undefined : sharesByCell.get(cell) ?? [];
    const local = (values: readonly number[], f: number) => localShares?.reduce((total, index) =>
      total + coupledShareCapture(values, shares!.length, f, index), 0) ?? 0;
    if (result && interval) {
      const at = (f: number) => cell === undefined
        ? result.series.mass[f * coupledBalanceColumns.length + 1]! : local(result.series.shares, f);
      return { from: interval.from, to: interval.to, period: at(interval.toFrame) - at(interval.fromFrame), total: at(frame) };
    }
    if (live) {
      const total = cell === undefined ? live.frame.mass[1] : local(live.frame.shares, 0);
      const before = cell === undefined ? previous?.catchKg : previousFrame ? local(previousFrame.shares, 0) :
        localShares?.length ? undefined : 0;
      return { from: previous?.day ?? 0, to: live.simulatedDay, total,
        period: live.simulatedDay === 0 ? 0 : before === undefined ? undefined : total - before };
    }
  }
  const indices = useMemo(() => new Map((result?.cells.map(cell => cell.id) ?? liveCells ?? [])
    .map((id, i) => [id, i])), [result, liveCells]);
  const initialIndices = useMemo(() => new Map(initial?.cells.map(cell => [cell.id, cell])), [initial]);
  const initialRange = useMemo(() => {
    const scale: GuiersScale = { minPositive: undefined, max: 0 };
    initial?.cells.forEach(cell => includeGuiersValue(scale, metric === 'density' ? cell.density : cell.initialBiomassKg));
    if (metric === 'density' && initial && initial.minimumDensity > 0 &&
        initial.maximumDensity - initial.minimumDensity <= Number.EPSILON * initial.meanDensity * 8)
      return { minPositive: initial.meanDensity, max: initial.meanDensity };
    return scale;
  }, [initial, metric]);
  const resultRanges = useMemo(() => result ? coupledMapScales([result]).scales : undefined, [result]);
  const liveRange = useMemo(() => {
    const scale: GuiersScale = { minPositive: undefined, max: 0 };
    liveCells?.forEach((_, index) => includeGuiersValue(scale, (metric === 'density'
      ? live?.frame.ecologyObservations?.stateDensityKgKm2[index] : live?.frame.cells[index * 6]) ?? 0));
    return scale;
  }, [live, liveCells, metric]);

  function read(id: string, variable: GuiersVariable) {
    const i = indices.get(id);
    if (live && i !== undefined) return variable === 'density'
      ? live.frame.ecologyObservations?.stateDensityKgKm2[i] : live.frame.cells[i * 6];
    if (result && i !== undefined) return coupledCellValue(result, frame, i, variable === 'density' ? 1 : 0);
    const cell = initialIndices.get(id);
    return variable === 'density' ? cell?.density : cell?.initialBiomassKg;
  }

  const range = live ? liveRange : resultRanges?.[metric] ?? initialRange;
  const uniformColor = range && range.minPositive === range.max ? 'var(--mbane-lake-fill)' : undefined;
  const cellIndex = useMemo(() => new Map(topology?.cells.map((item, i) => [item.id, i])), [topology]);
  const edges = useMemo(() => {
    const map = new Map<number, EcologicalTopology['edges']>();
    for (const edge of topology?.edges ?? []) {
      for (const index of [edge.from, edge.to]) {
        const group = map.get(index);
        if (group) group.push(edge); else map.set(index, [edge]);
      }
    }
    return map;
  }, [topology]);
  const fluxIndex = useMemo(() => new Map(result?.edges.map((edge, index) => [edge.id, index])), [result]);
  const liveFluxIndex = useMemo(() => new Map(topology?.edges.map((edge, index) => [edge.id, index])), [topology]);
  function cellDetails(id: string) {
    const position = cellIndex.get(id);
    const index = indices.get(id);
    if (position === undefined || !topology) return;
    const adjacent = edges.get(position) ?? [];
    const fluxes = adjacent.flatMap(edge => {
      const i = live ? liveFluxIndex.get(edge.id) : fluxIndex.get(edge.id);
      if (i === undefined) return [];
      const flux = live?.frame.ecologyObservations?.stateReconstructedFluxKgDay[i] ??
        result?.series.flux[frame * (result?.edges.length ?? 0) + i];
      return flux === undefined ? [] : [(edge.from === position ? 1 : -1) * flux];
    });
    const samples = result && index !== undefined ? result.series.dates.slice(0, frame + 1).map((date, indexOfFrame) => ({
      day: date, kg: result.series.cells[(indexOfFrame * result.cells.length + index) * coupledCellColumns.length]!,
    })) : [];
    return { area: topology.cells[position]!.areaKm2, samples, endDay: result?.activity.endDay ?? live?.horizonDay,
      capture: index === undefined ? undefined : capture(index),
      outgoing: fluxes.length ? fluxes.reduce((a, b) => a + b, 0) : undefined,
      neighbors: adjacent.map(edge => topology.cells[edge.from === position ? edge.to : edge.from]!.id) };
  }

  return {
    frame, capture: capture(), read, cellDetails, colors: (id: string) => {
      const value = read(id, metric);
      return uniformColor && value !== undefined && value > 0 && Number.isFinite(value)
        ? 'transparent' : guiersColor(value, range, metric) ?? '#c9e2df';
    },
    legend: <GuiersLegend variable={metric} scale={range} uniformColor={uniformColor} />,
  };
}

function CaptureRows({ value }: { value?: Capture }) {
  if (!value) return null;
  return <>
    <div><dt>Capture de la période</dt><dd><GuiersValue value={value.period} unit="kg" /></dd></div>
    <div><dt>Captures cumulées</dt><dd><GuiersValue value={value.total} unit="kg" /></dd></div>
    <div><dt>Intervalle d’observation</dt><dd>J<GuiersValue value={value.from} />{value.to !== value.from &&
      <> à J<GuiersValue value={value.to} /></>}</dd></div>
  </>;
}

export function MbaneCell({ id, day, readings, liveSamples, choose, showLake, compact }: {
  id: string; day: number; readings: ReturnType<typeof useMbaneReadings>;
  liveSamples?: { day: number; kg: number }[]; choose: (id: string) => void; showLake: () => void; compact?: boolean;
}) {
  const detail = readings.cellDetails(id);
  if (!detail) return null;
  const samples = liveSamples?.length ? liveSamples.filter(sample => sample.day <= day) : detail.samples;
  return <section aria-label="Fiche cellule">
    <div className={styles.actions}><h2>Cellule {id}</h2><button type="button" onClick={showLake}>Tout le lac</button></div>
    <dl className={styles.metrics}>
      <div><dt>Surface</dt><dd><GuiersValue value={detail.area} unit="km²" /></dd></div>
      <div><dt>Biomasse libre</dt><dd><GuiersValue value={readings.read(id, 'biomass')} unit="kg" /></dd></div>
      <div><dt>Densité</dt><dd><GuiersValue value={readings.read(id, 'density')} unit="kg/km²" /></dd></div>
      <CaptureRows value={detail.capture} />
    </dl>
    {!compact && detail.outgoing !== undefined && <details><summary>Diagnostics scientifiques</summary>
      <dl className={styles.metrics}><div><dt>Flux net sortant</dt><dd><GuiersValue value={detail.outgoing} unit="kg/j" /></dd></div></dl>
    </details>}
    {!compact && !!samples.length && <GuiersMassChart label="Biomasse de la cellule" samples={samples} day={day}
      endDay={detail.endDay} color="#16756a" />}
    {!compact && <details><summary>Cellules voisines · {detail.neighbors.length}</summary>
      <div className={styles.actions}>{detail.neighbors.map(neighbor => <button key={neighbor}
        type="button" onClick={() => choose(neighbor)}>{neighbor}</button>)}</div></details>}
  </section>;
}

export function MbanePlace({ selection, sig, ports, sites }: {
  selection: MbaneSelection; sig: SigState; ports: PortsState; sites: NavigationSite[];
}) {
  if (selection.kind === 'village') return <GuiersSigInspection sig={sig} view={guiersSigView(sig)} />;
  const port = ports.items.find(row => row.id === selection.id) ?? sites.find(row => row.id === selection.id);
  if (!port) return null;
  const approach = mbaneSpatial.ports.find(row => row.id === port.id);
  return <section aria-label="Position du port">
    <h2>{port.name}</h2>
    <p>{port.coordinates.map(value => value.toFixed(6)).join(', ')} · WGS84</p>
    {'nodeId' in port ? <p>{port.id} · accès nautique {port.qualification === 'confirmed' ? 'confirmé' : 'de référence'} · {port.nodeId}</p> :
      <p>{port.accessSiteId ? `Accès associé · ${port.accessSiteId}` : 'Associez un accès nautique dans Ports pour les trajets.'}</p>}
    {approach && <p>Accès expérimental · embarquement et débarquement · à vérifier sur le terrain</p>}
  </section>;
}

export function MbaneBalance({ result, frame, initial, live, history, capture, day, landed, aboard }: {
  result?: EcologyResult; frame: number; initial?: PreparedEcology; live?: InteractiveReply; history?: InteractiveHistory[];
  capture?: Capture; day: number; landed?: number; aboard?: number;
}) {
  const balances = live?.frame.mass ?? result?.series.mass.slice(frame * 3, frame * 3 + 3);
  const liveFrame = live?.frame;
  const stocks: [string, number | undefined, string][] = [
    ['Biomasse dans le lac', balances?.[0] ?? initial?.totalKg, 'kg'],
    ['Biomasse retenue dans les filets', liveFrame?.recovery[0] ?? result?.recovery?.series.mass[frame * 3], 'kg'],
    ['Biomasse récupérée cumulée', liveFrame?.recovery[1] ?? result?.recovery?.series.mass[frame * 3 + 1], 'kg'],
    ['Biomasse à bord', aboard, 'kg'],
    ['Biomasse débarquée cumulée', landed, 'kg'],
    ['Effort nominal', liveFrame?.nominalKmHours, 'km·h'],
    ['Effort effectif', liveFrame?.effectiveKmHours, 'km·h'],
  ];
  const diagnostics: [string, number | undefined, string][] = [
    ['Croissance nette cumulée', liveFrame?.productionKg?.[0] ?? result?.series.productionTotalKg[frame], 'kg'],
    ['Résidu du bilan', balances?.[2], 'kg'],
  ];
  const metricRows = (rows: typeof stocks) => rows.filter(([, value]) => value !== undefined).map(([label, value, unit]) =>
    <div key={label}><dt>{label}</dt><dd><GuiersValue value={value} unit={unit} /></dd></div>);
  const samples = result?.series.dates.map((date, i) => ({ day: date, kg: result.series.mass[i * 3]! })) ??
    (live && history ? [...new Map(history.map(row => [row.day, { day: row.day, kg: row.biomassKg }])).values()] : []);
  return <section aria-label="Bilan du lac">
    <h2>Bilan du lac</h2>
    <dl className={styles.metrics}>{metricRows(stocks)}<CaptureRows value={capture} /></dl>
    {samples.length > 1 && <GuiersMassChart label="Biomasse du lac" day={day} color="#16756a" samples={samples} />}
    {balances && <details><summary>Diagnostics scientifiques</summary>
      <dl className={styles.metrics}>{metricRows(diagnostics)}</dl>
    </details>}
  </section>;
}
