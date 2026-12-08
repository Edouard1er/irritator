'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { guiersColor, includeGuiersValue, type GuiersScale } from '@/lib/graph-lab/guiers-display';
import { coupledCellValue, coupledMapScales } from '@/lib/graph-lab/guiers-coupled-display';
import { coupledCellColumns, coupledFrameAt } from '../../../../packages/contracts/guiers-coupled';
import type { EcologyResult, PreparedEcology } from '../../../../packages/contracts/guiers-ecology';
import type { InteractiveHistory, InteractiveReply, InteractiveView } from '../../../../packages/contracts/guiers-interactive';
import type { EcologicalTopology } from '../../../../packages/contracts/guiers-resolution';
import type { GuiersReference, GuiersVariable } from '@/lib/graph-lab/guiers-native';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { NavigationEdge, NavigationSite } from '../../../../packages/contracts/guiers-mobility';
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
type Layers = { boundaries: boolean; boats: boolean; nets: boolean; routes: boolean; graph: boolean };

export function MbaneMap({ cells, loading, colors, selection, choose, sig, ports, sites, reserveOverlay,
  boats, nets, fleetController, edges, routes, placements, zone, layers, setLayers, timeline, legend }: {
  cells: Cells; loading: boolean; colors: (id: string) => string | undefined; selection?: MbaneSelection;
  choose: (value: MbaneSelection) => void; sig: SigState; ports: PortsState; sites: NavigationSite[];
  reserveOverlay: ReturnType<typeof reserveMapLayer>; boats: FleetBoat[]; nets: FleetNet[]; fleetController: FleetController;
  edges: NavigationEdge[]; routes: NavigationEdge[]; placements: Position[][]; zone: ReadonlySet<string>;
  layers: Layers; setLayers: (layers: Layers) => void; timeline: ReactNode; legend: ReactNode;
}) {
  const [tools, setTools] = useState(false);
  const [cellQuery, setCellQuery] = useState('');
  const geography = guiersSigView(sig);
  const portLayer = portMapLayer(ports, true);
  const toggle = (label: string, value: boolean, change: (value: boolean) => void, disabled = false) =>
    <label><input type="checkbox" checked={value} disabled={disabled} onChange={event => change(event.currentTarget.checked)} />{label}</label>;
  return <SpatialFullscreen as="section" exclusive active={cells.length > 0} label="Carte de l’atelier"
    aria-label="Carte de l’atelier" className={styles.mapCard} toolbarClassName={styles.fullscreen}>
    <div className={styles.layerbar}>
      <button type="button" aria-expanded={tools} aria-controls="mbane-layers" onClick={() => setTools(!tools)}>Couches de la carte</button>
      <span>Lac de Guiers</span>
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
      onSelect={id => choose({ kind: 'cell', id })}
      portPlacement={ports.placing ? { place: ports.place, cancel: () => ports.setPlacing(false) } : undefined}
      simulation={{
        cells, fill: id => zone.has(id) ? '#e7a34c' : colors(id), showBoundaries: layers.boundaries,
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
              className={styles.routeLine} data-nautical-edge={edge.id} vectorEffect="non-scaling-stroke" />)}
            {layers.nets && placements.map((coords, i) => <polyline key={i} points={coords.map(project).join(' ')}
              className={styles.placementLine} vectorEffect="non-scaling-stroke" />)}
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
      {reserveOverlay?.length ? <span className={styles.reserveKey}>Hachures · réserves</span> : null}
      {layers.routes && !!routes.length && <span className={styles.routeKey}>Bleu · itinéraires nautiques</span>}
    </div>
    {timeline}
  </SpatialFullscreen>;
}

export function useMbaneReadings({ result, live, liveCells, initial, topology, day, metric }: {
  result?: EcologyResult; live?: InteractiveReply; liveCells?: InteractiveView['configuration']['cellIds'];
  initial?: PreparedEcology; topology?: EcologicalTopology; day: number; metric: GuiersVariable;
}) {
  const frame = result ? coupledFrameAt(result.series.dates, day) : 0;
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
    const samples = result && index !== undefined ? result.series.dates.map((date, indexOfFrame) => ({
      day: date, kg: result.series.cells[(indexOfFrame * result.cells.length + index) * coupledCellColumns.length]!,
    })) : [];
    return { area: topology.cells[position]!.areaKm2, samples, outgoing: fluxes.length ? fluxes.reduce((a, b) => a + b, 0) : undefined,
      neighbors: adjacent.map(edge => topology.cells[edge.from === position ? edge.to : edge.from]!.id) };
  }

  return {
    frame, read, cellDetails, colors: (id: string) => guiersColor(read(id, metric), range, metric) ?? '#c9e2df',
    legend: <GuiersLegend variable={metric} scale={range} />,
  };
}

export function MbaneCell({ id, day, readings, liveSamples, choose }: {
  id: string; day: number; readings: ReturnType<typeof useMbaneReadings>;
  liveSamples?: { day: number; kg: number }[]; choose: (id: string) => void;
}) {
  const detail = readings.cellDetails(id);
  if (!detail) return null;
  const samples = liveSamples?.length ? liveSamples : detail.samples;
  return <section aria-label="Fiche cellule">
    <h2>Cellule {id}</h2>
    <dl className={styles.metrics}>
      <div><dt>Surface</dt><dd><GuiersValue value={detail.area} unit="km²" /></dd></div>
      <div><dt>Biomasse</dt><dd><GuiersValue value={readings.read(id, 'biomass')} unit="kg" /></dd></div>
      <div><dt>Densité</dt><dd><GuiersValue value={readings.read(id, 'density')} unit="kg/km²" /></dd></div>
      {detail.outgoing !== undefined && <div><dt>Flux net sortant</dt><dd><GuiersValue value={detail.outgoing} unit="kg/j" /></dd></div>}
    </dl>
    {!!samples.length && <GuiersMassChart label="Biomasse de la cellule" samples={samples} day={day} color="#16756a" />}
    <details><summary>Cellules voisines · {detail.neighbors.length}</summary>
      <div className={styles.actions}>{detail.neighbors.map(neighbor => <button key={neighbor}
        type="button" onClick={() => choose(neighbor)}>{neighbor}</button>)}</div></details>
  </section>;
}

export function MbanePlace({ selection, sig, ports, sites }: {
  selection: MbaneSelection; sig: SigState; ports: PortsState; sites: NavigationSite[];
}) {
  if (selection.kind === 'village') return <GuiersSigInspection sig={sig} view={guiersSigView(sig)} />;
  const port = ports.items.find(row => row.id === selection.id) ?? sites.find(row => row.id === selection.id);
  if (!port) return null;
  return <section aria-label="Position du port">
    <h2>{port.name}</h2>
    <p>{port.coordinates.map(value => value.toFixed(6)).join(', ')} · WGS84</p>
    {'nodeId' in port ? <p>{port.id} · accès nautique {port.qualification === 'confirmed' ? 'confirmé' : 'de référence'} · {port.nodeId}</p> :
      <p>{port.accessSiteId ? `Accès associé · ${port.accessSiteId}` : 'Associez un accès nautique dans Ports pour les trajets.'}</p>}
  </section>;
}

export function MbaneBalance({ result, frame, initial, live, history }: {
  result?: EcologyResult; frame: number; initial?: PreparedEcology; live?: InteractiveReply; history?: InteractiveHistory[];
}) {
  const balances = live?.frame.mass ?? result?.series.mass.slice(frame * 3, frame * 3 + 3);
  const liveFrame = live?.frame;
  const rows: [string, number | undefined, string][] = [
    ['Biomasse dans le lac', balances?.[0] ?? initial?.totalKg, 'kg'],
    ['Croissance nette cumulée', liveFrame?.productionKg?.[0] ?? result?.series.productionTotalKg[frame], 'kg'],
    ['Captures cumulées', balances?.[1], 'kg'],
    ['Résidu du bilan', balances?.[2], 'kg'],
    ['Effort nominal', liveFrame?.nominalKmHours, 'km·h'],
    ['Effort effectif', liveFrame?.effectiveKmHours, 'km·h'],
  ];
  return <section aria-label="Bilan du lac">
    <h2>Bilan du lac</h2>
    <dl className={styles.metrics}>{rows.filter(([, value]) => value !== undefined).map(([label, value, unit]) =>
      <div key={label}><dt>{label}</dt><dd><GuiersValue value={value} unit={unit} /></dd></div>)}</dl>
    {live && history && history.length > 1 && <GuiersMassChart label="Biomasse du lac" day={live.simulatedDay} color="#16756a"
      samples={[...new Map(history.map(row => [row.day, { day: row.day, kg: row.biomassKg }])).values()]} />}
  </section>;
}
