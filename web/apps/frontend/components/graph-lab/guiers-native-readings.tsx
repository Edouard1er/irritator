import { useMemo } from 'react';
import {
  guiersGeography, guiersPalette, guiersZeroColor,
  type GuiersCell, type GuiersReference, type GuiersRun, type GuiersScale, type GuiersVariable,
} from '@/lib/graph-lab/guiers-native';
import { format, formatParameter, TrajectoryGraphic } from './readings';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';

type Frame = GuiersRun['frames'][number];
const variables = {
  biomass: { label: 'Biomasse', unit: 'kg' },
  density: { label: 'Densité native', unit: 'kg/km²' },
};

const scientificNumber = new Intl.NumberFormat('fr-FR', { notation: 'scientific', maximumSignificantDigits: 6 });
function measurement(value: number, unit: string) {
  const number = value !== 0 && Math.abs(value) < 1e-4 ? scientificNumber.format(value) : formatParameter(value, 8);
  return `${number} ${unit}`;
}

function Readings({ entries }: { entries: [string, string][] }) {
  return <dl className={graph.detail}>
    {entries.map(([label, value]) => <div className={graph.detailRow} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function GuiersIndicators({ reference, frame }: { reference: GuiersReference; frame?: Frame }) {
  const stats = [
    ['Cellules aquatiques', format(reference.cells.length, 0)],
    ['Surface aquatique', format(reference.areaKm2, 3) + ' km²'],
    ['Biomasse totale', frame && format(frame.mass) + ' kg'],
    ['Densité moyenne continue (M/A)', frame && format(frame.meanDensity, 3) + ' kg/km²'],
    ['Densité native minimale', frame && format(frame.minDensity, 3) + ' kg/km²'],
    ['Densité native maximale', frame && format(frame.maxDensity, 3) + ' kg/km²'],
  ];
  return <dl className={`${graph.stats} ${styles.stats}`} aria-label="Indicateurs globaux">
    {stats.map(([label, value]) => <div className={graph.stat} key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}
  </dl>;
}

export function GuiersLegend({ variable, scale }: { variable: GuiersVariable; scale?: GuiersScale }) {
  const { label, unit } = variables[variable];
  const min = scale?.minPositive;
  return <section className={styles.legend} aria-label="Légende cartographique">
    <div className={styles.legendHeading}>
      <strong>{label} ({unit})</strong>
      <small>{scale ? 'Échelle fixe pour toutes les dates' : 'Résultats disponibles après simulation'}</small>
    </div>
    {scale && min !== undefined && (min === scale.max
      ? <p><i style={{ background: guiersPalette[3] }} /> Valeur positive unique · {measurement(min, unit)}</p>
      : <>
        <div className={styles.ramp} aria-hidden="true">
          {guiersPalette.map(color => <span key={color} style={{ background: color }} />)}
        </div>
        <div className={styles.bounds}><span>{formatParameter(min, 8)}</span><span>{formatParameter(scale.max, 8)}</span></div>
      </>)}
    <div className={styles.legendKeys}>
      {scale && <span><i style={{ background: guiersZeroColor }} /> 0 {unit}</span>}
      <span><i className={styles.unavailable} /> Valeur indisponible</span>
    </div>
  </section>;
}

function CellTrajectory({ variable, cellId, days, values, index }: {
  variable: GuiersVariable; cellId: string; days: readonly number[]; values: readonly number[]; index: number;
}) {
  const { label, unit } = variables[variable];
  const chart = useMemo(() => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const start = days[0]!;
    const end = days.at(-1)!;
    // Keep roundoff in nearly constant trajectories from filling the vertical axis.
    const span = Math.max(max - min, max * 0.002);
    const mid = min + (max - min) / 2;
    const x = (day: number) => 10 + (day - start) / (end - start) * 240;
    const y = (value: number) => span === 0 ? 48 : 48 - (value - mid) / span * 68;
    const path = days.map((day, i) => `${i ? 'L' : 'M'}${x(day)} ${y(values[i]!)}`).join(' ');
    return { x, y, path, min, max, start, end };
  }, [days, values]);
  const day = days[index]!;
  const value = values[index]!;
  const min = formatParameter(chart.min, 6);
  const max = formatParameter(chart.max, 6);
  return <figure className={styles.chart}>
    <figcaption>
      <strong>{label} ({unit})</strong>
      <small>{min === max ? `Étendue ${measurement(chart.max - chart.min, unit)}` : `Min. ${min} · Max. ${max}`}</small>
    </figcaption>
    <TrajectoryGraphic label={`Trajectoire · ${label} de ${cellId} (${unit})`}
      beginDay={chart.start} endDay={chart.end} path={chart.path}
      marker={{ x: chart.x(day), y: chart.y(value), label: `Jour ${format(day, 1)} · ${measurement(value, unit)}` }} />
  </figure>;
}

export function CellReading({ cell, run, index, reference, onLocate }: {
  cell: GuiersCell; run?: GuiersRun; index: number; reference: GuiersReference; onLocate: (cell: GuiersCell) => void;
}) {
  const series = run?.cells.get(cell.id);
  const biomass = series?.biomass[index];
  const density = series?.density[index];
  const continuous = biomass === undefined ? undefined : biomass / cell.areaKm2;
  const mismatch = continuous === undefined || density === undefined ? undefined : Math.abs(density - continuous);
  return <>
    <div className={styles.cellHeading}>
      <h2>Cellule {cell.id}</h2>
      {run && <span>Jour {format(run.days[index]!, 1)}</span>}
    </div>
    <Readings entries={[
      ['Surface aquatique', cell.areaKm2 < 0.001
        ? measurement(cell.areaKm2 * 1e6, 'm²') : measurement(cell.areaKm2, 'km²')],
      ['Biomasse', biomass === undefined ? '—' : measurement(biomass, 'kg')],
      ['Densité native', density === undefined ? '—' : measurement(density, 'kg/km²')],
    ]} />
    {run && series && <>
      <CellTrajectory variable="biomass" cellId={cell.id} days={run.days} values={series.biomass} index={index} />
      <CellTrajectory variable="density" cellId={cell.id} days={run.days} values={series.density} index={index} />
    </>}
    <details className={styles.cellScience}>
      <summary>Détails scientifiques de la cellule</summary>
      {series && <Readings entries={[
        ['Densité continue équivalente (B/A)', measurement(continuous!, 'kg/km²')],
        ['Écart entre densité native et B/A', measurement(mismatch!, 'kg/km²')],
        ['Quantum hydraté', measurement(series.quantumKg, 'kg')],
        ['Instance native', series.instancePath],
        ['Chemin de biomasse', series.biomassPath],
        ['Chemin de densité', series.densityPath],
      ]} />}
      <div className={styles.neighbors}>
        <span>Cellules voisines</span>
        <div className={graph.toolbar}>
          {cell.neighbors.map(id => <button type="button" key={id} onClick={() => onLocate(reference.byId.get(id)!)}>{id}</button>)}
        </div>
      </div>
    </details>
  </>;
}

export function GuiersProvenance({ run, frame }: { run?: GuiersRun; frame?: Frame }) {
  const provenance = run?.provenance;
  const configuration = run?.result.configuration;
  const drift = run && frame ? frame.mass - run.initialMass : undefined;
  return <details className={`${graph.panel} ${styles.provenance}`}>
    <summary>Provenance et qualification scientifique</summary>
    <Readings entries={[
      ['Scénario', 'Diffusion pure'],
      ['Source géographique', guiersGeography.source],
      ['Attribution', guiersGeography.attribution],
      ['Projection scientifique', `${guiersGeography.metricCrs} · maille de ${guiersGeography.resolutionM} m`],
      ['Système des coordonnées affichées', guiersGeography.displayCrs],
    ]} />
    {run && configuration && provenance && frame && drift !== undefined && <Readings entries={[
      ['Qualification numérique', run.qualified ? 'Configuration qualifiée en 7A-FINAL' : 'Configuration exploratoire'],
      ['Horizon simulé', `Jours ${run.result.beginDay} à ${run.result.endDay}`],
      ['Configuration exécutée', `Graphe générique v${configuration.schemaVersion} · ${configuration.populations.length} cellules · ${configuration.edges.length} interfaces`],
      ['Profil d’observation', 'Spatial · lecture native datée'],
      ['Pas d’observation', `${formatParameter(run.result.observationStepDay)} j · ${run.days.length} dates collectées`],
      ['Observation de la biomasse', provenance.biomass],
      ['Observation de la densité', provenance.density],
      ['Convention temporelle', 'Après stabilisation physique de la date, bornes incluses'],
      ['Quantum demandé', measurement(configuration.simulation.quantum.value, 'kg/km²')],
      ['Version du moteur', `Irritator ${run.result.engineVersion} · ${run.result.solver}`],
      ['SHA-256 de l’en-tête QSS3', provenance.qss3CoreSha256],
      ['Dérive de masse à la date courante', measurement(drift, 'kg')],
      ['Dérive relative à la date courante', run.initialMass > 0 ? measurement(drift / run.initialMass * 100, '%') : '—'],
      ['Dérive absolue maximale sur la grille', measurement(run.maximumMassDrift, 'kg')],
      ['Écart maximal densité native et B/A à la date courante', measurement(frame.maxMismatch, 'kg/km²')],
      ['Écart maximal densité native et B/A sur la grille', measurement(run.maximumMismatch, 'kg/km²')],
    ]} />}
    <p className={graph.note}>La qualification concerne le calcul numérique du scénario. Les valeurs affichées sont des résultats de simulation. Les surfaces proviennent du calcul métrique des portions aquatiques.</p>
  </details>;
}
