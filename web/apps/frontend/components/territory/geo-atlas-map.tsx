'use client';
import { memo, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { geometryPoints, type GeoAtlasFeature, type GeoGeometry, type Position } from '../../../../packages/contracts/geo-atlas';
export type DrawMode = 'browse' | 'point' | 'sector' | 'verbal';
type WaterGeometry = Exclude<GeoGeometry, { type: 'Point' }>;
type ExchangeStyle = { direction: number; width: number; opacity: number; missing?: boolean };
type ReserveMapRow = { id: string; name: string; cells: readonly string[]; state: 'scheduled' | 'active' | 'expired' | 'draft';
  pattern: 'diagonal' | 'crosshatch'; selected: boolean; experimental?: boolean; navigationRestricted?: boolean;
  geometry?: WaterGeometry | undefined; shapes?: readonly WaterGeometry[] | undefined };
type SimulationLayer = {
  cells: readonly { id: string; geometry: WaterGeometry }[];
  water?: WaterGeometry;
  fill: (id: string) => string | undefined;
  showBoundaries: boolean;
  focus?: { center: Position; zoom: number };
  geography?: SimulationGeography;
  geographyRestricted?: boolean;
  ports?: {
    points: readonly (PlacePoint & { status: string })[];
    visible: boolean; showNames: boolean; selected?: string; onSelect: (id: string) => void;
    draft?: Position;
  };
  reserves?: readonly ReserveMapRow[] | undefined;
  overlay?: ((project: (position: Position) => Position, zoom: number, unit: number) => ReactNode) | undefined;
  exchanges?: {
    links: readonly { id: string; coordinates: [Position, Position] }[];
    style: (id: string) => ExchangeStyle | undefined;
    selected?: string;
    onSelect: (id: string) => void;
  };
};
type PlacePoint = { id: string; coordinates: Position; label: string; name?: string };
export interface SimulationGeography {
  points?: readonly PlacePoint[];
  areas?: readonly { id: string; geometry: WaterGeometry; label: string }[];
  showPoints: boolean;
  showAreas: boolean;
  showNames: boolean;
  selected?: string;
  onSelect: (id: string) => void;
}
export interface AtlasMapLayers {
  frame: WaterGeometry;
  water: WaterGeometry;
  alternate?: WaterGeometry;
  mask?: WaterGeometry;
  removed?: WaterGeometry;
  cut?: Position[][];
  grid?: Position[][];
  cells?: { id: string; corners: Position[]; geometry?: WaterGeometry }[];
  waterParts?: { id: string; geometry: WaterGeometry }[];
  waterLinks?: Position[][];
  clipAreasToWater?: boolean;
  areas: { id: string; geometry: WaterGeometry; kind: 'reserve' | 'typha'; label: string }[];
  points: { id: string; coordinates: Position; label: string; outside?: boolean }[];
  villageNames?: boolean;
  density?: { id: string; corners: Position[]; geometry?: WaterGeometry; kgM2: number; fill: string }[];
  legend: string;
}
export function GeoAtlasMap({features, selected, onSelect, mode='browse', vertices=[], onPlace, layers, simulation,
  portPlacement}: {features:GeoAtlasFeature[]; selected?:string; onSelect:(id:string)=>void; mode?:DrawMode; vertices?:Position[];
    onPlace?:(p:Position)=>void; layers?:AtlasMapLayers; simulation?:SimulationLayer;
    portPlacement?: { place: (position: Position) => void; cancel: () => void }; }) {
  const [zoom,setZoom]=useState(1),[pan,setPan]=useState({x:0,y:0}),[cursor,setCursor]=useState({x:300,y:250});
  const [mapScale, setMapScale] = useState(1);
  const mapElement = useRef<SVGSVGElement>(null);
  const clipId = useId();
  const simulationCells = simulation?.cells;
  const water = simulation?.water;
  const exchanges = simulation?.exchanges;
  const links = exchanges?.links;
  const focus = simulation?.focus;
  const geography = simulation?.geography;
  const points = geography?.points;
  const areas = geography?.areas;
  const ports = simulation?.ports;
  const maxZoom = simulation ? 64 : 8;
  const drag=useRef<{x:number;y:number;pan:typeof pan; moved:boolean; feature?:string; exchange?:string; geography?:string; port?:string} | undefined>(undefined);
  const projection=useMemo(()=>{
    const outlines=features.filter(f=>f.properties.kind==='water-outline');
    const pts = simulationCells ? simulationCells.flatMap(cell => geometryPoints(cell.geometry))
      : layers?.frame ? geometryPoints(layers.frame) : (outlines.length?outlines:features).flatMap(f=>geometryPoints(f.geometry));
    if (points) pts.push(...points.map(point => point.coordinates));
    if (areas) for (const area of areas) pts.push(...geometryPoints(area.geometry));
    if(!pts.length) return undefined;
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    for (const [x, y] of pts) {
      xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
      ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
    }
    const lon=(xmin+xmax)/2,lat=(ymin+ymax)/2,aspect=Math.cos(lat*Math.PI/180),scale=430/Math.max((xmax-xmin)*aspect,ymax-ymin,.01);
    return { project:(p:Position)=>[300+(p[0]-lon)*aspect*scale,250-(p[1]-lat)*scale] as Position, inverse:(x:number,y:number)=>[lon+(x-300)/scale/aspect,lat-(y-250)/scale] as Position };
  },[features,layers?.frame,simulationCells,points,areas]);
  const paths = useMemo(() => {
    const project = projection?.project;
    return project && simulationCells?.map(({ id, geometry }) => ({ id, d: polygonPath(geometry, project) }));
  }, [projection, simulationCells]);
  const waterPath = useMemo(() => projection && water && polygonPath(water, projection.project), [projection, water]);
  const exchangePaths = useMemo(() => projection && links?.map(({ id, coordinates: [source, target] }) => {
    const [x1, y1] = projection.project(source);
    const [x2, y2] = projection.project(target);
    return { id, d: `M${x1},${y1}L${(x1 + x2) / 2},${(y1 + y2) / 2}L${x2},${y2}` };
  }), [projection, links]);
  const staticAreaPaths = useMemo(() => projection && areas?.map(area => ({
    id: area.id, label: area.label, d: polygonPath(area.geometry, projection.project),
  })), [projection, areas]);
  const staticPoints = useMemo(() => projection && points?.map(point => ({
    ...point, center: projection.project(point.coordinates),
  })), [projection, points]);
  const placePoints = useMemo(() => projection && [
    ...(geography?.showPoints ? (staticPoints ?? []).map(point => ({ ...point, kind: 'village' as const,
      name: geography.showNames ? point.name : undefined, selected: geography.selected === point.id })) : []),
    ...(ports?.visible ? ports.points.map(point => ({ ...point, kind: 'port' as const, center: projection.project(point.coordinates),
      name: ports.showNames ? point.name : undefined, selected: ports.selected === point.id })) : []),
  ], [projection, staticPoints, geography, ports]);
  const positioningPort = Boolean(portPlacement);
  const measureMap = Boolean(simulation && projection);
  useEffect(() => {
    if (!measureMap || !mapElement.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const scale = Math.min(entry.contentRect.width / 600, entry.contentRect.height / 500);
      if (scale > 0) setMapScale(scale);
    });
    observer.observe(mapElement.current);
    return () => observer.disconnect();
  }, [measureMap]);
  useEffect(() => {
    if (positioningPort) setCursor({ x: 300 + pan.x, y: 250 + pan.y });
    // Set the keyboard marker once when placement starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positioningPort]);
  useEffect(() => {
    if (simulation?.geographyRestricted) {
      setPan({ x: 0, y: 0 });
      setZoom(1);
      return;
    }
    if (!focus || !projection) return;
    const [x, y] = projection.project(focus.center);
    setPan({ x: x - 300, y: y - 250 });
    setZoom(focus.zoom);
  }, [projection, focus, simulation?.geographyRestricted]);
  if(!projection) return <div className="geo-empty"><h3>Fond géographique réel manquant</h3><p>Le contour du lac n’est pas encore disponible. Dites simplement le nom du lieu ou utilisez une carte papier ; aucun point n’est placé au hasard.</p></div>;
  const drawing=positioningPort||mode==='point'||mode==='sector';
  const line=(points:Position[])=>projectedLine(points, projection.project);
  const path=(g:GeoGeometry|null)=>!g||g.type==='Point'?'':polygonPath(g, projection.project);
  const place=(x:number,y:number)=>(portPlacement?.place ?? onPlace)?.(projection.inverse(x,y));
  const displayVertices=vertices.length>1&&String(vertices[0])===String(vertices.at(-1))?vertices.slice(0,-1):vertices;
  return <div className="geo-map">
    <div className="geo-map-controls" role="group" aria-label="Déplacement de la carte géographique">
      <button aria-label="Agrandir le fond géographique" disabled={zoom>=maxZoom} onClick={()=>setZoom(z=>Math.min(maxZoom,z*1.5))}>+</button><button aria-label="Réduire le fond géographique" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z/1.5))}>−</button><button onClick={()=>{setZoom(1);setPan({x:0,y:0});setCursor({x:300,y:250});}}>Recentrer le lac</button>
      <button aria-label="Déplacer vers le nord" onClick={()=>setPan(p=>({...p,y:p.y-60/zoom}))}>↑</button><button aria-label="Déplacer vers l’ouest" onClick={()=>setPan(p=>({...p,x:p.x-60/zoom}))}>←</button><button aria-label="Déplacer vers l’est" onClick={()=>setPan(p=>({...p,x:p.x+60/zoom}))}>→</button><button aria-label="Déplacer vers le sud" onClick={()=>setPan(p=>({...p,y:p.y+60/zoom}))}>↓</button>
    </div>
    <svg ref={mapElement} viewBox={`${300-300/zoom+pan.x} ${250-250/zoom+pan.y} ${600/zoom} ${500/zoom}`} role="group" tabIndex={0} aria-label={positioningPort ? 'Placer le port sur la carte' : drawing?'Placer sur la carte : flèches pour déplacer le repère, Entrée pour poser': simulation ? 'Carte des cellules aquatiques du lac de Guiers' : 'Carte géographique des lieux'}
      onKeyDownCapture={event => {
        if (!portPlacement) return;
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); portPlacement.cancel(); }
        if (event.target !== event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault(); event.stopPropagation();
        }
      }}
      onKeyDown={e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const dx=e.key==='ArrowRight'?15:e.key==='ArrowLeft'?-15:0,dy=e.key==='ArrowDown'?15:e.key==='ArrowUp'?-15:0;if(drawing)setCursor(p=>({x:p.x+dx/zoom,y:p.y+dy/zoom}));else setPan(p=>({x:p.x+dx/zoom,y:p.y+dy/zoom}));}if(drawing&&e.key==='Enter'){e.preventDefault();place(cursor.x,cursor.y);}}}
      onPointerDown={e=>{if(e.button!==0)return; const target=e.target as Element; drag.current={x:e.clientX,y:e.clientY,pan,moved:false,feature:target.closest('[data-feature]')?.getAttribute('data-feature')??undefined,exchange:target.closest('[data-exchange]')?.getAttribute('data-exchange')??undefined,geography:target.closest('[data-simulation-geography]')?.getAttribute('data-simulation-geography')??undefined,port:target.closest('[data-simulation-port]')?.getAttribute('data-simulation-port')??undefined};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const d=drag.current;if(!d)return;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>6)d.moved=true;if(d.moved){const matrix=e.currentTarget.getScreenCTM();if(matrix)setPan({x:d.pan.x-(e.clientX-d.x)/matrix.a,y:d.pan.y-(e.clientY-d.y)/matrix.d});}}}
      onPointerUp={e=>{const d=drag.current;drag.current=undefined;if(d&&!d.moved){if(drawing){const matrix=e.currentTarget.getScreenCTM();if(matrix){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());place(p.x,p.y);}}else if(d.port)ports?.onSelect(d.port);else if(d.geography)geography?.onSelect(d.geography);else if(d.exchange)exchanges?.onSelect(d.exchange);else if(d.feature)onSelect(d.feature);}}}
      onPointerCancel={()=>{drag.current=undefined;}}>
      <title>{simulation ? 'Portions aquatiques HydroLAKES' : layers ? 'Contour aquatique et couches de terrain candidates' : 'Contour de référence et lieux déclarés ; aucune frontière réglementaire'}</title>
      {paths && simulation && <>
        <defs><pattern id={clipId} width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" fill="#bcd1d9"/>
          <path d="M0 5L5 0" stroke="#8eabb7" strokeWidth="0.7"/>
        </pattern></defs>
        {waterPath && <path className="geo-simulation-water" d={waterPath} fillRule="evenodd" pointerEvents="none" aria-hidden="true" />}
        <g className={simulation.showBoundaries ? 'geo-simulation-cells geo-simulation-boundaries' : 'geo-simulation-cells'}>
          {paths.map(({ id, d }) => <path key={id} data-feature={id} d={d} fillRule="evenodd"
            fill={simulation.fill(id) ?? `url(#${clipId})`}><title>{id}</title></path>)}
        </g>
        {waterPath && <g fill="none" pointerEvents="none" aria-hidden="true">
          <path className="geo-simulation-shore-halo" d={waterPath} vectorEffect="non-scaling-stroke" />
          <path className="geo-simulation-shore" d={waterPath} vectorEffect="non-scaling-stroke" />
        </g>}
        {simulation.reserves && <SimulationReserves paths={paths} rows={simulation.reserves} prefix={clipId} project={projection.project} />}
        {geography?.showAreas && staticAreaPaths && <SimulationAreas areas={staticAreaPaths}
          selected={geography.selected} onSelect={geography.onSelect} />}
        <path className="geo-simulation-selection" pointerEvents="none" fill="none" vectorEffect="non-scaling-stroke"
          d={paths.find(cell => cell.id === selected)?.d} />
        {exchanges && exchangePaths && <g className="geo-simulation-exchanges" aria-label="Échanges nets de biomasse">
          <defs>{[1, -1].map(direction => <marker key={direction} id={`${clipId}-exchange-${direction}`}
            markerUnits="userSpaceOnUse" markerWidth={7 / zoom} markerHeight={7 / zoom} viewBox="-3.5 -3.5 7 7"
            refX="0" refY="0" orient="auto">
            <path d={direction > 0 ? 'M-3,-3 L3,0 L-3,3Z' : 'M3,-3 L-3,0 L3,3Z'} fill="context-stroke" />
          </marker>)}</defs>
          {exchangePaths.map(({ id, d }) => {
            const style = exchanges.style(id);
            if (!style) return null;
            const selected = exchanges.selected === id;
            return <path key={id} d={d} data-exchange={id} data-direction={style.direction} aria-current={selected || undefined} fill="none"
              vectorEffect="non-scaling-stroke" stroke={selected ? '#8f320d' : style.missing ? '#647483' : '#5c267f'}
              strokeWidth={style.width + (selected ? 1 : 0)} strokeOpacity={style.opacity}
              strokeDasharray={style.missing ? '4 3' : undefined}
              markerMid={style.direction ? `url(#${clipId}-exchange-${style.direction})` : undefined}>
              <title>Interface {id}{style.missing ? ' · valeur indisponible' : ''}</title>
            </path>;
          })}
        </g>}
        {!!placePoints?.length && <SimulationPoints points={placePoints} zoom={zoom} pan={pan} unit={1 / (zoom * mapScale)}
          onSelect={(kind, id) => kind === 'port' ? ports?.onSelect(id) : geography?.onSelect(id)} />}
        {simulation.overlay?.(projection.project, zoom, 1 / (zoom * mapScale))}
        {ports?.draft && <circle className="geo-port-draft" cx={projection.project(ports.draft)[0]}
          cy={projection.project(ports.draft)[1]} r={8 / zoom} vectorEffect="non-scaling-stroke" />}
      </>}
      {layers && <>
        <defs><clipPath id={clipId}><path d={path(layers.water)} clipRule="evenodd"/></clipPath></defs>
        {layers.removed && <path d={path(layers.removed)} fillRule="evenodd" className="geo-sig-removed"><title>Eau hors du périmètre étudié</title></path>}
        <path d={path(layers.water)} fillRule="evenodd" className="geo-water"/>
        <g clipPath={`url(#${clipId})`}>
          {layers.density?.map(cell=><path key={cell.id} d={cell.geometry ? path(cell.geometry) : line(cell.corners)+'Z'}
            fill={cell.fill} fillRule="evenodd"><title>{cell.id} · {cell.kgM2.toPrecision(4)} kg/m²</title></path>)}
          {layers.grid && <path className="geo-sig-grid" d={layers.grid.map(line).join(' ')}/>}
          {layers.waterParts?.length ? <path className="geo-sig-parts" fillRule="evenodd"
            d={layers.waterParts.map(part => path(part.geometry)).join(' ')}/> : null}
        </g>
        {layers.waterLinks?.length ? <path className="geo-sig-links" d={layers.waterLinks.map(line).join(' ')}/> : null}
        <g clipPath={layers.clipAreasToWater ? `url(#${clipId})` : undefined}>
          {layers.areas.map(area=><path key={area.id} d={path(area.geometry)} fillRule="evenodd" className={`geo-sig-${area.kind}`}><title>{area.label}</title></path>)}
        </g>
        {layers.alternate && <path d={path(layers.alternate)} className="geo-sig-alternate"><title>Contour de comparaison</title></path>}
        {layers.mask && <path d={path(layers.mask)} className="geo-sig-mask"><title>Limite du masque candidat</title></path>}
        {layers.cut && layers.cut.length > 0 && <path d={layers.cut.map(line).join(' ')} className="geo-sig-cut"><title>Interface aquatique coupée par le masque candidat</title></path>}
        <g clipPath={`url(#${clipId})`}>
          {layers.cells?.map(cell => <path key={cell.id} data-feature={cell.id}
            d={cell.geometry ? path(cell.geometry) : line(cell.corners)+'Z'} fillRule="evenodd"
            className={cell.id === selected ? 'geo-sig-cell geo-sig-cell-selected' : 'geo-sig-cell'}><title>{cell.id}</title></path>)}
        </g>
        {layers.points.map(point=>{
          const [cx,cy]=projection.project(point.coordinates);
          return <circle key={point.id} cx={cx} cy={cy} r={4/zoom} className={`geo-sig-village${point.outside ? ' geo-sig-village-outside' : ''}`}><title>{point.label}{point.outside && ' · hors de l’eau'}</title></circle>;
        })}
        {layers.villageNames && layers.points.map(point => {
          const [x,y] = projection.project(point.coordinates);
          return <text key={point.id} x={x + 5/zoom} y={y - 4/zoom} fontSize={9/zoom} className="geo-sig-village-name">{point.label}</text>;
        })}
      </>}
      {features.filter(f=>f.geometry&&f.geometry.type!=='Point').map(f=><path key={f.id} data-feature={f.properties.kind==='water-outline'?undefined:f.id} d={path(f.geometry)} fillRule="evenodd" className={f.properties.kind==='water-outline'?'geo-water':`geo-area${selected===f.id?' geo-selected':''}`} role={f.properties.kind==='water-outline'?undefined:'button'} tabIndex={f.properties.kind==='water-outline'?undefined:0} aria-label={`${f.properties.kind==='water-outline'?'Lac':'Secteur déclaré'} : ${f.properties.name}`} aria-pressed={f.properties.kind==='water-outline'?undefined:selected===f.id} onClick={()=>{if(!drawing&&f.properties.kind!=='water-outline')onSelect(f.id);}} onKeyDown={e=>{if(!drawing&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();onSelect(f.id);}}}><title>{f.properties.name} · {f.properties.evidence==='reference-outline'?'Contour hydrologique, pas une limite de pêche':'Limites approximatives, non officielles'}</title></path>)}
      {features.filter(f=>f.geometry?.type==='Point').map(f=>{const p=projection.project((f.geometry as {coordinates:Position}).coordinates);return <g key={f.id} data-feature={f.id} role="button" tabIndex={0} aria-label={`Lieu déclaré : ${f.properties.name}`} aria-pressed={selected===f.id} className={`geo-point${selected===f.id?' geo-selected':''}`} onClick={()=>{if(!drawing)onSelect(f.id);}} onKeyDown={e=>{if(!drawing&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();onSelect(f.id);}}}><circle cx={p[0]} cy={p[1]} r={22/zoom} className="geo-hit"/><circle cx={p[0]} cy={p[1]} r={9/zoom}/><title>Lieu déclaré, non vérifié : {f.properties.name}</title></g>;})}
      {vertices.length>1&&<path className="geo-draft" d={vertices.map((p,i)=>`${i?'L':'M'}${projection.project(p).join(',')}`).join(' ')}/>}
      {displayVertices.map((p,i)=>{const q=projection.project(p);return <g key={i}><circle className="geo-draft-vertex" cx={q[0]} cy={q[1]} r={6/zoom}/><text x={q[0]+9/zoom} y={q[1]-9/zoom} fontSize={15/zoom}>{i+1}</text></g>;})}
      {drawing&&<path className="geo-cursor" d={`M${cursor.x-12/zoom},${cursor.y}h${24/zoom}M${cursor.x},${cursor.y-12/zoom}v${24/zoom}`}/>}
      <text x={540/zoom+300-300/zoom+pan.x} y={90/zoom+250-250/zoom+pan.y} fontSize={16/zoom}>↑ N</text>
    </svg>
    {!simulation && <p className="geo-legend">{layers?.legend ?? '≈ Eau : contour de référence · ● Lieu indiqué · ▧ Secteur déclaré, non vérifié · ✓ Sélection (trait épais)'}</p>}
    {drawing && (positioningPort ? <p>Cliquez pour placer le port. Au clavier, utilisez les flèches puis Entrée. Échap annule l’édition.</p>
      : <p>Appuyez pour poser un {mode==='point'?'repère':'sommet'}. Glissez pour déplacer la carte. Au clavier : flèches, puis Entrée. Vous pouvez toujours préférer une description.</p>)}
  </div>;
}

function SimulationReserves({ paths, rows, prefix, project }: {
  paths: { id: string; d: string }[]; rows: readonly ReserveMapRow[]; prefix: string; project: (position: Position) => Position;
}) {
  const byCell = new Map<string, ReserveMapRow[]>();
  for (const row of rows) {
    for (const id of row.cells) {
      const existing = byCell.get(id) ?? [];
      existing.push(row);
      byCell.set(id, existing);
    }
  }
  return <g aria-label="Couche des réserves" pointerEvents="none">
    <defs>
      {['strict', 'experimental'].flatMap(mode => ['diagonal', 'crosshatch'].map(pattern => <pattern key={mode + pattern} id={prefix + '-reserve-' + mode + '-' + pattern}
        width="5" height="5" patternUnits="userSpaceOnUse">
        <path d={pattern === 'diagonal' ? 'M0 5L5 0' : 'M0 5L5 0M0 0L5 5'} stroke={mode === 'strict' ? '#4c1984' : '#007972'} strokeWidth="0.75" />
      </pattern>))}
    </defs>
    {rows.map(row => {
      const shapes = row.geometry ? [row.geometry] : row.shapes;
      if (!shapes?.length) return null;
      const mode = row.experimental ? 'experimental' : 'strict';
      return <path key={row.id} data-reserve-polygon={row.id} data-reserve-state={row.state}
        d={shapes.map(shape => polygonPath(shape, project)).join(' ')}
        fill={row.state === 'active' ? `url(#${prefix}-reserve-${mode}-${row.pattern})` : 'none'}
        fillRule="evenodd" stroke={row.navigationRestricted ? '#9b480f' : row.experimental ? '#007972' : '#622da1'}
        strokeWidth={row.selected ? 2 : 1.25} strokeDasharray={row.state === 'active' ? undefined : '4 3'}
        vectorEffect="non-scaling-stroke"><title>{row.name}</title></path>;
    })}
    {paths.map(({ id, d }) => {
      const covered = byCell.get(id);
      if (!covered) return null;
      const selected = covered.some(row => row.selected);
      const active = covered.filter(row => row.state === 'active');
      const state = active.length ? 'active' : covered.some(row => row.state === 'draft') ? 'draft'
        : covered.some(row => row.state === 'scheduled') ? 'scheduled' : 'expired';
      const overlap = covered.length > 1;
      const visible = active.length ? active : covered.filter(row => row.state === state);
      const mode = visible.every(row => row.experimental) ? 'experimental' : 'strict';
      const navigation = visible.some(row => row.navigationRestricted);
      const pattern = overlap || covered.some(row => row.pattern === 'crosshatch') ? 'crosshatch' : 'diagonal';
      return <path key={id} d={d} fillRule="evenodd" data-reserve-cell={id} data-reserve-state={state}
        data-reserve-overlap={overlap || undefined} data-reserve-selected={selected || undefined}
        data-reserve-application={mode} data-reserve-navigation={navigation || undefined}
        fill={state === 'active' || (selected && state !== 'draft') ? `url(#${prefix}-reserve-${mode}-${pattern})` : 'none'}
        fillOpacity={selected ? 0.9 : overlap ? 0.8 : 0.55}
        stroke={navigation ? '#9b480f' : mode === 'experimental' ? '#007972' : selected ? '#391068' : '#622da1'}
        strokeWidth={selected ? 2 : overlap ? 1.6 : 1.25}
        strokeDasharray={state === 'draft' || state === 'scheduled' ? '5 3' : state === 'expired' ? '1 3' : undefined}
        vectorEffect="non-scaling-stroke"><title>{covered.map(row => row.name).join(' · ')}</title></path>;
    })}
  </g>;
}

function selectWithKeyboard(event: KeyboardEvent, id: string, select: (id: string) => void) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.stopPropagation();
  select(id);
}

const SimulationAreas = memo(function SimulationAreas({ areas, selected, onSelect }: {
  areas: { id: string; label: string; d: string }[]; selected?: string; onSelect: (id: string) => void;
}) {
  return <g aria-label="Zones de Typha théorique">
    {areas.map(area => <g key={area.id}>
      <path d={area.d} fillRule="evenodd" className="geo-native-typha-fill" aria-hidden="true" />
      <path d={area.d} className="geo-native-typha-outline" data-simulation-geography={area.id}
        role="button" tabIndex={0} aria-label={area.label} aria-pressed={area.id === selected}
        onKeyDown={event => selectWithKeyboard(event, area.id, onSelect)}>
        <title>{area.label}</title>
      </path>
    </g>)}
  </g>;
});

type MapPlace = { id: string; name?: string; label: string; center: Position; kind: 'village' | 'port'; selected: boolean; status?: string };

const SimulationPoints = memo(function SimulationPoints({ points, zoom, pan, unit, onSelect }: {
  points: MapPlace[]; zoom: number; pan: { x: number; y: number }; unit: number; onSelect: (kind: MapPlace['kind'], id: string) => void;
}) {
  const occupied: [number, number, number][] = [];
  const ordered = [...points].sort((a, b) => Number(b.selected) - Number(a.selected));
  const rightEdge = 300 + pan.x + 300 / zoom;
  return <g aria-label="Villages et ports">
    {ordered.map(({ id, name, label, center: [x, y], kind, selected, status }) => {
      const displayName = name && name.length > 32 ? name.slice(0, 31) + '…' : name;
      const width = ((displayName?.length ?? 0) * 7.5 + 4) * unit;
      const left = x + 9 * unit + width > rightEdge;
      const labelX = x + (left ? -9 : 9) * unit;
      const start = left ? labelX - width : labelX;
      const inView = Math.abs(x - 300 - pan.x) <= 300 / zoom && Math.abs(y - 250 - pan.y) <= 250 / zoom;
      const show = displayName && inView && (selected || !occupied.some(([px, py, w]) =>
        Math.abs(y - py) < 16 * unit && start < px + w && px < start + width));
      if (show) occupied.push([start, y, width]);
      return <g key={id} data-simulation-geography={kind === 'village' ? id : undefined}
        data-simulation-port={kind === 'port' ? id : undefined} data-port-status={status} role="button" tabIndex={inView ? 0 : -1}
        aria-label={label} aria-pressed={selected} className={`geo-native-${kind}`}
        onKeyDown={event => selectWithKeyboard(event, id, value => onSelect(kind, value))}>
        <circle cx={x} cy={y} r={9 * unit} className="geo-native-village-hit" />
        <path d={kind === 'village' ? 'M-5,5V-1L0,-6L5,-1V5Z' : 'M0,-7L7,0L0,7L-7,0Z'}
          transform={`translate(${x} ${y}) scale(${unit})`} />
        {show && <text x={labelX} y={y - 5 * unit} textAnchor={left ? 'end' : 'start'} fontSize={14 * unit}>{displayName}</text>}
        <title>{label}</title>
      </g>;
    })}
  </g>;
});

function projectedLine(points: Position[], project: (p: Position) => Position) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${project(p).join(',')}`).join(' ');
}

function polygonPath(geometry: WaterGeometry, project: (p: Position) => Position) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.map(polygon => polygon.map(ring => projectedLine(ring, project) + 'Z').join(' ')).join(' ');
}
