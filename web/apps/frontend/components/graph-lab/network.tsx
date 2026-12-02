import { useMemo, useRef, type PointerEvent } from 'react';
import { densityColor, densityMax, flowOverlay, radius, visibleSegment, type Segment } from '@/lib/graph-lab/geometry';
import type { GraphExchange, GraphFrame, GraphTopology, Population } from '@/lib/graph-lab/reference';
import { format } from './readings';
import styles from './graph-lab.module.css';

function Cell({ node, density, areaScale, selected, onSelect, inspectorId, onPointerDown }: {
  node: Population;
  density: number;
  areaScale: number;
  selected: boolean;
  onSelect: () => void;
  inspectorId: string;
  onPointerDown?: (event: PointerEvent<SVGGElement>) => void;
}) {
  const size = radius(node, areaScale);
  const { fill, text } = densityColor(density);
  return <g className={styles.node} role="button" tabIndex={0} aria-label={'Sélectionner ' + node.id}
    aria-pressed={selected} aria-controls={inspectorId} transform={'translate(' + node.x + ' ' + node.y + ')'}
    onPointerDown={onPointerDown}
    onClick={onSelect}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect();
      }
    }}>
    <circle className={styles.ring} r={size + 4} fill="none" stroke={selected ? '#175e75' : 'transparent'} strokeWidth={2} />
    <circle r={size} fill={fill} stroke="#729aa4" strokeWidth={1.3} />
    <text y={-4} fill={text} fontSize={14} fontWeight={700}>{node.id}</text>
    <text y={12} fill={text} fontSize={12} fontWeight={600}>{format(density, 1)}</text>
    <text y={size + 18} fill="#526a77" fontSize={10}>{format(node.areaKm2, 1)} km²</text>
  </g>;
}

function Edge({ edge, segment, flux, phase, showFlows, conductanceScale, selected, onSelect, inspectorId }: {
  edge: GraphExchange;
  segment: Segment;
  flux: number;
  phase: number;
  showFlows: boolean;
  conductanceScale: number;
  selected: boolean;
  onSelect?: () => void;
  inspectorId: string;
}) {
  const line = { x1: segment.start.x, y1: segment.start.y, x2: segment.end.x, y2: segment.end.y, strokeLinecap: 'round' as const };
  const overlay = showFlows ? flowOverlay(segment, flux, phase) : null;
  return <g data-exchange={edge.id} className={onSelect ? styles.edge : undefined}
    aria-hidden={onSelect ? undefined : true} role={onSelect ? 'button' : undefined}
    tabIndex={onSelect ? 0 : undefined} aria-label={onSelect ? 'Sélectionner ' + edge.id : undefined}
    aria-pressed={onSelect ? selected : undefined} aria-controls={onSelect ? inspectorId : undefined} onClick={onSelect}
    onKeyDown={onSelect && (event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect();
      }
    })}>
    <title>{`${edge.sourceId} → ${edge.targetId} · ${format(flux, 3)} kg/j · G = ${format(edge.conductanceKm2PerDay, 3)} km²/j`}</title>
    {onSelect && <line {...line} stroke="transparent" strokeWidth={18} />}
    <line {...line} className={styles.edgeLine} stroke={selected ? '#176d80' : '#b6c8cf'}
      strokeWidth={1.2 + edge.conductanceKm2PerDay * conductanceScale}
      strokeDasharray={edge.conductanceKm2PerDay === 0 ? '4 5' : undefined} />
    {overlay && <g className={styles.overlay} data-direction={overlay.direction}>
      <line {...line} stroke="#c47b36" opacity={overlay.opacity * 0.5} strokeWidth={overlay.width} />
      <path d={overlay.arrow} fill="#a95b21" />
      {overlay.particles.map((point, index) => <circle className={styles.particle} key={index} cx={point.x} cy={point.y}
        r={3.3} fill="#b55d1f" stroke="#fff" strokeWidth={0.8} opacity={overlay.opacity} />)}
    </g>}
  </g>;
}

export function Network({ topology, frame, selected, onSelect, phase, showFlows, onToggleFlows,
  selectedEdge, onSelectEdge, initial = false, onMove, idPrefix = 'graph' }: {
  topology: GraphTopology;
  frame: Pick<GraphFrame, 'densityKgKm2' | 'exchangeKgPerDay'>;
  selected: number;
  onSelect: (index: number) => void;
  phase: number;
  showFlows: boolean;
  onToggleFlows: (checked: boolean) => void;
  selectedEdge?: string;
  onSelectEdge?: (id: string) => void;
  initial?: boolean;
  onMove?: (id: string, position: { x: number; y: number }) => void;
  idPrefix?: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; pointer: number; dx: number; dy: number } | null>(null);
  const point = (event: PointerEvent) => {
    const matrix = svg.current?.getScreenCTM();
    return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  };
  const start = (event: PointerEvent<SVGGElement>, node: Population, index: number) => {
    const position = point(event);
    if (event.button !== 0 || !event.isPrimary || !position) return;
    drag.current = { id: node.id, pointer: event.pointerId, dx: position.x - node.x, dy: position.y - node.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelect(index);
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    const position = point(event);
    if (!current || current.pointer !== event.pointerId || !position) return;
    const clamp = (value: number, max: number) => Math.round(Math.max(0, Math.min(max, value)) * 100) / 100;
    onMove?.(current.id, { x: clamp(position.x - current.dx, 660), y: clamp(position.y - current.dy, 450) });
  };
  const stop = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  };
  const { areaScale, conductanceScale, segments } = useMemo(() => {
    const areaScale = 51 / Math.sqrt(Math.max((51 / 29) ** 2, ...topology.populations.map(node => node.areaKm2)));
    const conductanceScale = 7 / Math.max(7 / 35, ...topology.exchanges.map(edge => edge.conductanceKm2PerDay));
    const segments = topology.exchanges.map(({ source, target }) =>
      visibleSegment(topology.populations[source]!, topology.populations[target]!, areaScale));
    return { areaScale, conductanceScale, segments };
  }, [topology]);
  return <section className={styles.panel} aria-labelledby={idPrefix + '-network-title'}>
    <div className={styles.panelHead}>
      <div>
        <h2 id={idPrefix + '-network-title'}>Réseau des populations</h2>
        <small>Taille selon la surface · Valeur dans le disque en kg/km²</small>
      </div>
      <label className={styles.flowToggle}>
        <input type="checkbox" checked={showFlows} onChange={event => onToggleFlows(event.currentTarget.checked)} />
        {initial ? 'Flux initiaux' : <><span className={styles.motionLabel}>Flux animés</span><span className={styles.staticLabel}>Flux</span></>}
      </label>
    </div>
    <svg ref={svg} className={onMove ? styles.network + ' ' + styles.draggable : styles.network}
      viewBox="0 0 660 450" role="group" onPointerMove={onMove && move} onLostPointerCapture={onMove && stop}
      aria-label={topology.populations.length + ' cellules et ' + topology.exchanges.length + ' arêtes'}>
      {topology.exchanges.map(edge => <Edge key={edge.id} edge={edge} segment={segments[edge.index]!}
        flux={frame.exchangeKgPerDay[edge.index]!} phase={phase} showFlows={showFlows} conductanceScale={conductanceScale}
        selected={edge.id === selectedEdge} inspectorId={idPrefix + '-population'}
        onSelect={onSelectEdge && (() => onSelectEdge(edge.id))} />)}
      {topology.populations.map((node, index) => <Cell key={node.id} node={node} density={frame.densityKgKm2[index]!} areaScale={areaScale}
        selected={selected === index} inspectorId={idPrefix + '-population'} onSelect={() => onSelect(index)}
        onPointerDown={onMove && (event => start(event, node, index))} />)}
    </svg>
    <div className={styles.legend} aria-label="Légende du graphe">
      <span className={styles.legendItem}>0 <span className={styles.ramp} aria-hidden="true" /> {densityMax} kg/km²</span>
      <span className={styles.legendItem}><span className={styles.lineKey} aria-hidden="true" /> Conductance G</span>
      <span className={styles.legendItem}><span className={styles.dotKey} aria-hidden="true">● →</span> Flux net</span>
    </div>
    <p className={styles.note}>{initial ? 'Les flèches représentent les échanges calculés à partir des conditions initiales. ' :
      'Les particules indiquent le sens et l’intensité relative des échanges. Leur déplacement est un effet graphique. '}
      L’affichage des flux commence à 0,001 kg/j.</p>
  </section>;
}
