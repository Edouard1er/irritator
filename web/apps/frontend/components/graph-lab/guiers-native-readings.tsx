import { useMemo, type ReactNode } from 'react';
import {
  guiersGeography, guiersReferenceHorizon, type GuiersCell, type GuiersReference, type GuiersRun,
} from '@/lib/graph-lab/guiers-native';
import { formatGuiersNumber, guiersInvalidColor, guiersPalettes, guiersSelectionColor, guiersZeroColor,
  type GuiersMetric, type GuiersScale } from '@/lib/graph-lab/guiers-display';
import { cellFluxes, sampledInversions, type GuiersExchange, type GuiersFluxRun } from '@/lib/graph-lab/guiers-flux';
import { format, TrajectoryGraphic } from './readings';
import { GuiersValue } from './guiers-value';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';

type Frame = GuiersRun['frames'][number];
const variables = {
  biomass: { label: 'Biomasse', unit: 'kg' },
  density: { label: 'Densité observée', unit: 'kg/km²' },
};

function measurement(value: number | undefined, unit: string) {
  return <GuiersValue value={value} unit={unit} />;
}

function Readings({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className={graph.detail}>
    {entries.map(([label, value]) => <div className={graph.detailRow} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function GuiersIndicators({ reference, frame }: { reference: GuiersReference; frame?: Frame }) {
  const stats: [string, ReactNode][] = [
    ['Populations écologiques simulées', <GuiersValue value={reference.cells.length} count />],
    ['Surface aquatique', measurement(reference.areaKm2, 'km²')],
    ['Biomasse totale', measurement(frame?.mass, 'kg')],
    ['Densité moyenne continue (M/A)', measurement(frame?.meanDensity, 'kg/km²')],
    ['Densité observée minimale', measurement(frame?.minDensity, 'kg/km²')],
    ['Densité observée maximale', measurement(frame?.maxDensity, 'kg/km²')],
  ];
  return <dl className={`${graph.stats} ${styles.stats}`} aria-label="Indicateurs globaux">
    {stats.map(([label, value]) => <div className={graph.stat} key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}
  </dl>;
}

export function GuiersLegend({ variable, scale, measure, common = false, uniformColor }: {
  variable: GuiersMetric; scale?: GuiersScale; measure?: { label: string; unit: string }; common?: boolean; uniformColor?: string;
}) {
  const { label, unit } = measure ?? variables[variable as keyof typeof variables];
  const min = scale?.minPositive;
  const palette = guiersPalettes[variable];
  return <section className={styles.legend} aria-label="Légende cartographique">
    <div className={styles.legendHeading}>
      <strong>{label} ({unit})</strong>
      <small>{scale ? common ? 'Échelle commune à tous les scénarios et toutes les dates'
        : 'Échelle fixe pour toutes les dates' : 'Résultats disponibles après simulation'}</small>
    </div>
    {scale && (min === undefined ? <p>Aucune valeur positive</p> : min === scale.max
      ? <p><i style={{ background: uniformColor ?? palette[Math.floor(palette.length / 2)] }} /> Valeur positive unique · {measurement(min, unit)}</p>
      : <>
        <div className={styles.ramp} aria-hidden="true">
          {palette.map(color => <span key={color} style={{ background: color }} />)}
        </div>
        <div className={styles.bounds}>{measurement(min, unit)}{measurement(scale.max, unit)}</div>
      </>)}
    <div className={styles.legendKeys}>
      {scale && <span><i style={{ background: guiersZeroColor }} /> {measurement(0, unit)}</span>}
      <span><i className={styles.unavailable} /> Valeur indisponible</span>
      {scale && <span><i style={{ background: guiersInvalidColor }} /> Valeur invalide</span>}
      <span><i style={{ borderColor: guiersSelectionColor, borderWidth: 2 }} /> Sélection</span>
    </div>
  </section>;
}

function GuiersTrajectory({ label, unit, subject, days, values, index }: {
  label: string; unit: string; subject: string; days: readonly number[]; values: readonly number[]; index: number;
}) {
  const chart = useMemo(() => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const start = days[0]!;
    const end = days.at(-1)!;
    // Keep roundoff in nearly constant trajectories from filling the vertical axis.
    const span = Math.max(max - min, Math.max(Math.abs(min), Math.abs(max)) * 0.002);
    const mid = min + (max - min) / 2;
    const x = (day: number) => 10 + (day - start) / (end - start) * 240;
    const y = (value: number) => span === 0 ? 48 : 48 - (value - mid) / span * 68;
    const path = days.map((day, i) => `${i ? 'L' : 'M'}${x(day)} ${y(values[i]!)}`).join(' ');
    return { x, y, path, min, max, start, end };
  }, [days, values]);
  const day = days[index]!;
  const value = values[index]!;
  const min = formatGuiersNumber(chart.min);
  const max = formatGuiersNumber(chart.max);
  return <figure className={styles.chart}>
    <figcaption>
      <strong>{label} ({unit})</strong>
      <small>{min === max ? `Étendue ${measurement(chart.max - chart.min, unit)}` : `Min. ${min} · Max. ${max}`}</small>
    </figcaption>
    <TrajectoryGraphic label={`Trajectoire · ${label} de ${subject} (${unit})`}
      beginDay={chart.start} endDay={chart.end} path={chart.path}
      marker={{ x: chart.x(day), y: chart.y(value), label: `Jour ${format(day, 1)} · ${formatGuiersNumber(value)} ${unit}` }} />
  </figure>;
}

export function CellReading({ cell, run, index, reference, onLocate, onExchange }: {
  cell: GuiersCell; run?: GuiersRun; index: number; reference: GuiersReference; onLocate: (cell: GuiersCell) => void;
  onExchange: (id: string) => void;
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
      ['Biomasse', measurement(biomass, 'kg')],
      ['Densité observée', measurement(density, 'kg/km²')],
      ['Nombre de voisins', String(cell.neighbors.length)],
    ]} />
    {run && series && <>
      <GuiersTrajectory {...variables.biomass} subject={cell.id} days={run.days} values={series.biomass} index={index} />
      <GuiersTrajectory {...variables.density} subject={cell.id} days={run.days} values={series.density} index={index} />
    </>}
    {run?.flux && <CellFluxReading cellId={cell.id} flux={run.flux} days={run.days} index={index} onExchange={onExchange} />}
    <details className={styles.cellScience}>
      <summary>Détails scientifiques de la cellule</summary>
      {series && <Readings entries={[
        ['Densité continue équivalente (B/A)', measurement(continuous!, 'kg/km²')],
        ['Écart entre densité observée et B/A', measurement(mismatch!, 'kg/km²')],
        ['Quantum hydraté', measurement(series.quantumKg, 'kg')],
        ['Instance du modèle', series.instancePath],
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

const fluxUnit = 'kg/j';

export function GuiersFluxLegend({ flux, index, threshold }: { flux: GuiersFluxRun; index: number; threshold: number }) {
  let active = 0, sum = 0, max = 0;
  for (const { values } of flux.exchanges.values()) {
    const magnitude = Math.abs(values[index]!);
    if (magnitude > 0 && magnitude >= threshold) ++active;
    sum += magnitude;
    max = Math.max(max, magnitude);
  }
  return <section className={styles.legend} aria-label="Légende des flux">
    <div className={styles.legendHeading}><strong>Flux de biomasse ({fluxUnit})</strong>
      <small>Échelle fixe · {formatGuiersNumber(0)} à {measurement(flux.maxMagnitude, fluxUnit)}</small>
    </div>
    <p>La pointe indique le sens de l’échange net entre deux cellules. L’épaisseur indique sa magnitude.</p>
    <div className={styles.legendKeys}>
      <span><b className={styles.fluxArrow} aria-hidden="true">➝</b> Échange net</span>
      <span><b className={styles.fluxArrow} aria-hidden="true">—</b> Flux nul</span>
      <span><b className={styles.fluxMissing} aria-hidden="true">┄</b> Indisponible</span>
    </div>
    <Readings entries={[
      ['Interfaces actives au seuil dans le lac', `${active} / ${flux.exchanges.size}`],
      ['Magnitude maximale au jour courant', measurement(max, fluxUnit)],
      ['Somme des magnitudes des échanges', measurement(sum, fluxUnit)],
    ]} />
  </section>;
}

export function ExchangeReading({ exchange, run, index, onLocate, onClose }: {
  exchange: GuiersExchange; run: GuiersRun; index: number; onLocate: (id: string) => void; onClose: () => void;
}) {
  const { values, link, instancePath, fluxPath } = exchange;
  const { id, sourceId, targetId, conductanceKm2PerDay: g } = link;
  const value = values[index]!;
  const source = run.cells.get(sourceId)!.density[index]!;
  const target = run.cells.get(targetId)!.density[index]!;
  const brackets = useMemo(() => sampledInversions(values), [values]);
  const direction = value > 0 ? `${sourceId} → ${targetId}` : value < 0 ? `${targetId} → ${sourceId}` : 'Flux nul';
  return <section aria-label="Inspection d’une interface">
    <div className={styles.cellHeading}>
      <h2>Interface {id}</h2>
      <button type="button" onClick={onClose}>Fermer l’interface</button>
    </div>
    <div className={graph.toolbar}>
      {[sourceId, targetId].map(cell => <button type="button" key={cell} onClick={() => onLocate(cell)}>{cell}</button>)}
    </div>
    <Readings entries={[
      ['Conductance', measurement(g, 'km²/j')],
      ['Flux signé', measurement(value, fluxUnit)],
      ['Sens du transfert', direction],
      [`Densité observée de ${sourceId}`, measurement(source, 'kg/km²')],
      [`Densité observée de ${targetId}`, measurement(target, 'kg/km²')],
    ]} />
    <GuiersTrajectory label="Flux signé" unit={fluxUnit} subject={id} days={run.days} values={values} index={index} />
    <details className={styles.cellScience}>
      <summary>Détails scientifiques de l’interface</summary>
      <Readings entries={[
        ['Instance Edge', instancePath],
        ['Chemin observé', fluxPath],
        ['Provenance', 'Polynôme du gain terminal après fermeture physique'],
        ['Écart absolu à G × (ρ source − ρ cible)', measurement(Math.abs(value - g * (source - target)), fluxUnit)],
        ['Pas de lecture et de restitution', measurement(run.result.observationStepDay, 'j')],
        ['Inversions détectées sur la grille', String(brackets.length)],
      ]} />
      {brackets.length > 0 && <ul aria-label="Intervalles de changement de signe">
        {brackets.map(([a, b]) => <li key={a}>Entre les jours {run.days[a]} et {run.days[b]}</li>)}
      </ul>}
    </details>
  </section>;
}

const noExchanges: readonly GuiersExchange[] = [];
function CellFluxReading({ cellId, flux, days, index, onExchange }: {
  cellId: string; flux: GuiersFluxRun; days: readonly number[]; index: number; onExchange: (id: string) => void;
}) {
  const incident = flux.incident.get(cellId) ?? noExchanges;
  const series = useMemo(() => cellFluxes(incident, cellId, days.length), [incident, cellId, days.length]);
  const quantities = [
    { label: 'Flux entrant', values: series.incoming },
    { label: 'Flux sortant', values: series.outgoing },
    { label: 'Flux net', values: series.net },
  ];
  return <details className={styles.cellScience} open>
    <summary>Échanges de biomasse de la cellule</summary>
    <Readings entries={quantities.map(({ label, values }) => [label, measurement(values[index]!, fluxUnit)])} />
    <div className={graph.toolbar} aria-label="Interfaces incidentes">
      {incident.map(({ link }) => <button type="button" key={link.id} onClick={() => onExchange(link.id)}>{link.id}</button>)}
    </div>
    {quantities.map(quantity => <GuiersTrajectory key={quantity.label} {...quantity} unit={fluxUnit}
      subject={cellId} days={days} index={index} />)}
  </details>;
}

export function GuiersProvenance({ run, frame }: { run?: GuiersRun; frame?: Frame }) {
  const provenance = run?.provenance;
  const configuration = run?.result.configuration;
  const drift = run && frame ? frame.mass - run.initialMass : undefined;
  return <details className={`${graph.panel} ${styles.provenance}`}>
    <summary>Provenance et qualification scientifique</summary>
    <Readings entries={[
      ['Scénario', 'Diffusion pure'],
      ['Nombre total de cellules agrégées (H)', '405'],
      ['Composantes aquatiques et populations écologiques (H)', String(run?.cells.size ?? 449)],
      ['Source géographique', guiersGeography.source],
      ['Attribution', guiersGeography.attribution],
      ['Projection scientifique', `${guiersGeography.metricCrs} · maille de ${guiersGeography.resolutionM} m`],
      ['Système des coordonnées affichées', guiersGeography.displayCrs],
    ]} />
    {run && configuration && provenance && frame && drift !== undefined && <Readings entries={[
      ['Qualification numérique', run.result.endDay !== guiersReferenceHorizon ? 'Variante de l’horizon historique'
        : run.flux ? 'Configuration qualifiée en 7C'
        : run.qualified ? 'Configuration qualifiée en 7A-FINAL' : 'Configuration exploratoire'],
      ['Horizon simulé', `Jours ${run.result.beginDay} à ${run.result.endDay}`],
      ['Configuration exécutée', `Graphe générique v${configuration.schemaVersion} · ${configuration.populations.length} cellules · ${configuration.edges.length} interfaces`],
      ['Profil d’observation', run.flux ? 'Spatial avec flux · lecture datée' : 'Spatial · lecture datée'],
      ...(provenance.profile === 'spatial-flux' ? [
        ['Observation du flux', provenance.flux],
        ['Lectures du flux', format(provenance.fluxReads, 0)],
      ] as [string, string][] : []),
      ['Pas d’observation', <>{measurement(run.result.observationStepDay, 'j')} · {run.days.length} dates collectées</>],
      ['Observation de la biomasse', provenance.biomass],
      ['Observation de la densité', provenance.density],
      ['Convention temporelle', 'Après stabilisation physique de la date, bornes incluses'],
      ['Quantum demandé', measurement(configuration.simulation.quantum.value, 'kg/km²')],
      ['Version du moteur', `Irritator ${run.result.engineVersion} · ${run.result.solver}`],
      ['SHA-256 de l’en-tête QSS3', provenance.qss3CoreSha256],
      ['Dérive de masse à la date courante', measurement(drift, 'kg')],
      ['Dérive relative à la date courante', run.initialMass > 0 ? measurement(drift / run.initialMass * 100, '%') : '—'],
      ['Dérive absolue maximale sur la grille', measurement(run.maximumMassDrift, 'kg')],
      ['Écart maximal entre la densité observée et B/A à la date courante', measurement(frame.maxMismatch, 'kg/km²')],
      ['Écart maximal entre la densité observée et B/A sur la grille', measurement(run.maximumMismatch, 'kg/km²')],
    ]} />}
    <p className={graph.note}>La qualification concerne le calcul numérique du scénario. Les valeurs affichées sont des résultats de simulation. Les surfaces proviennent du calcul métrique des portions aquatiques.</p>
  </details>;
}
