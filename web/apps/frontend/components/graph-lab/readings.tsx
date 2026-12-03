import { useMemo } from 'react';
import type { GraphExchange, GraphFrame, GraphResult, GraphTopology } from '@/lib/graph-lab/reference';
import styles from './graph-lab.module.css';

const formats = new Map<number, Intl.NumberFormat>();

export function format(value: number, decimals = 2) {
  if (!formats.has(decimals)) {
    formats.set(decimals, new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    }));
  }
  return formats.get(decimals)!.format(Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value);
}

export function Indicators({ frame }: { frame: GraphFrame }) {
  const indicators = [
    ['Temps simulé', format(frame.day, 1) + ' j'],
    ['Biomasse totale', format(frame.totalKg) + ' kg'],
    ['Densité moyenne', format(frame.meanDensityKgKm2) + ' kg/km²'],
    ['Bilan diffusif', format(frame.diffusionBalanceKgPerDay, 6) + ' kg/j'],
  ];
  return <dl className={styles.stats} aria-label="Indicateurs globaux">
    {indicators.map(([label, value]) => <div className={styles.stat} key={label}>
      <dt>{label}</dt><dd>{value}</dd>
    </div>)}
  </dl>;
}

export function Trajectory({ label, result, frame, scaleMaximum, population, divisor = 1 }: {
  label: string;
  result: GraphResult;
  frame: GraphFrame;
  scaleMaximum?: number;
  population?: number;
  divisor?: number;
}) {
  const { beginDay, endDay } = result;
  const chart = useMemo(() => {
    const span = endDay - beginDay;
    // Include the early transient on long horizons while keeping a small SVG path.
    const preview = Array.from({ length: 201 }, (_, index) => beginDay + span * (index / 200) ** 2);
    const step = result.observationStepDay;
    const times = result.gridOnly ? [...new Set(preview.map(day => beginDay + Math.round((day - beginDay) / step) * step))] : preview;
    const values = times.map(day => result.biomassAt(day, population) / divisor);
    const peak = Math.max(1, scaleMaximum ?? 0, ...values);
    const x = (day: number) => 10 + (day - beginDay) / span * 240;
    const y = (value: number) => 86 - value / peak * 72;
    const path = times.map((day, index) => (index ? 'L' : 'M') + x(day) + ' ' + y(values[index]!)).join('');
    return { x, y, path };
  }, [result, beginDay, endDay, population, divisor, scaleMaximum]);
  const biomass = population === undefined ? frame.totalKg : frame.biomassKg[population]!;
  return <TrajectoryGraphic label={label} beginDay={beginDay} endDay={endDay} path={chart.path}
    marker={{ x: chart.x(frame.day), y: chart.y(biomass / divisor),
      label: `${format(frame.day, 1)} j · ${format(biomass / divisor)} ${divisor === 1 ? 'kg' : 'kg/km²'}` }} />;
}

export function TrajectoryGraphic({ label, beginDay, endDay, path, marker }: {
  label: string; beginDay: number; endDay: number; path: string; marker: { x: number; y: number; label: string };
}) {
  return <svg className={styles.spark} viewBox="0 0 260 100" role="img" aria-label={label}>
    <path d="M10 8V86H250" fill="none" stroke="#c4d2d7" />
    <path d={path} fill="none" stroke="#176d80" strokeWidth={2} />
    <text x={10} y={98} fontSize={10} fill="#526a77">{format(beginDay, 0)} j</text>
    <text x={250} y={98} textAnchor="end" fontSize={10} fill="#526a77">{format(endDay, 0)} j</text>
    <circle cx={marker.x} cy={marker.y} r={3.5} fill="#b85a18">
      <title>{marker.label}</title>
    </circle>
  </svg>;
}

export function PopulationInspector({ topology, population, result, frame, idPrefix = 'graph' }: {
  topology: GraphTopology;
  population: number;
  result: GraphResult;
  frame: GraphFrame;
  idPrefix?: string;
}) {
  const node = topology.populations[population]!;
  const incident = topology.incident[population]!;
  const capacity = frame.capacityKg?.[population] ?? node.areaKm2 * node.capacityDensityKgKm2;
  const degree = frame.degree?.[population] ?? incident.length;
  const growth = frame.growthKgPerDay[population]!;
  const diffusion = frame.diffusionKgPerDay[population]!;
  const measurements = [
    ['Surface', format(node.areaKm2, 2) + ' km²'],
    ...(node.growthPerDay === undefined ? [] : [
      ['Biomasse initiale', formatParameter(node.initialBiomassKg) + ' kg'],
      ['Taux de croissance', formatParameter(node.growthPerDay) + ' j⁻¹'],
      ['Capacité surfacique', formatParameter(node.capacityDensityKgKm2) + ' kg/km²'],
    ]),
    ['Biomasse', format(frame.biomassKg[population]!) + ' kg'],
    ['Densité', format(frame.densityKgKm2[population]!) + ' kg/km²'],
    ['Capacité', formatParameter(capacity) + ' kg'],
    ['Croissance', format(growth, 3) + ' kg/j'],
    ['Diffusion nette', format(diffusion, 3) + ' kg/j'],
    ['Dérivée', format(frame.derivativeKgPerDay?.[population] ?? (growth + diffusion), 3) + ' kg/j'],
  ];
  return <aside className={styles.panel} id={idPrefix + '-population'} aria-labelledby={idPrefix + '-population-title'}>
    <div className={styles.panelHead}>
      <h2 id={idPrefix + '-population-title'}>Cellule {node.id}</h2>
      <span className={styles.pill}>{format(degree, 0)} {degree === 1 ? 'voisin' : 'voisins'}</span>
    </div>
    <dl className={styles.detail}>
      {measurements.map(([label, value]) => <div className={styles.detailRow} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <h3 className={styles.chartTitle}>Biomasse au cours du temps</h3>
    <Trajectory label={'Trajectoire de biomasse de ' + node.id + ' (kg)'} result={result} frame={frame}
      scaleMaximum={Math.max(capacity, node.initialBiomassKg)} population={population} />
    <h3>Échanges incidents</h3>
    <ul className={styles.fluxList}>
      {incident.map(edge => {
        const outgoing = edge.source === population;
        const forward = frame.exchangeKgPerDay[edge.index]!;
        const flux = outgoing ? (frame.reverseExchangeKgPerDay?.[edge.index] ?? -forward) : forward;
        const foreignId = outgoing ? edge.targetId : edge.sourceId;
        const signed = format(flux, 3);
        return <li key={edge.id} className={styles.detailRow}>
          <span>{foreignId} <small>G = {format(edge.conductanceKm2PerDay, 3)} km²/j</small></span>
          <strong className={flux < 0 ? styles.negative : styles.positive}>{flux > 0 && signed !== '0,000' ? '+' : ''}{signed} kg/j</strong>
        </li>;
      })}
    </ul>
    <p className={styles.note}>Un signe positif indique un apport à la cellule sélectionnée.</p>
  </aside>;
}

export const formatParameter = (value: number, precision = 12) =>
  value.toLocaleString('fr-FR', { maximumSignificantDigits: precision });

export function ExchangeInspector({ edge, frame, idPrefix = 'graph' }: { edge: GraphExchange; frame: GraphFrame; idPrefix?: string }) {
  const flux = frame.exchangeKgPerDay[edge.index]!;
  const reverse = frame.reverseExchangeKgPerDay?.[edge.index];
  return <aside className={styles.panel} id={idPrefix + '-population'} aria-labelledby={idPrefix + '-population-title'}>
    <h2 id={idPrefix + '-population-title'}>Arête {edge.id}</h2>
    <dl className={styles.detail}>
      <div className={styles.detailRow}><dt>Conductance G</dt><dd>{formatParameter(edge.conductanceKm2PerDay)} km²/j</dd></div>
      <div className={styles.detailRow}><dt>Flux {edge.sourceId} → {edge.targetId}</dt><dd>{format(flux, 3)} kg/j</dd></div>
      {reverse !== undefined && <div className={styles.detailRow}><dt>Flux {edge.targetId} → {edge.sourceId}</dt>
        <dd>{format(reverse, 3)} kg/j</dd></div>}
    </dl>
  </aside>;
}

export function GlobalTrajectories({ topology, result, frame }: {
  topology: GraphTopology;
  result: GraphResult;
  frame: GraphFrame;
}) {
  return <details className={styles.panel}>
    <summary>Courbes globales</summary>
    <div className={styles.globalCharts}>
      <div><h3>Biomasse totale (kg)</h3><Trajectory label="Trajectoire de biomasse totale (kg)" result={result}
        frame={frame} scaleMaximum={result.equilibriumKg} /></div>
      <div><h3>Densité moyenne pondérée (kg/km²)</h3><Trajectory label="Trajectoire de densité moyenne pondérée (kg/km²)"
        result={result} frame={frame} scaleMaximum={result.equilibriumDensityKgKm2} divisor={topology.areaKm2} /></div>
    </div>
  </details>;
}
