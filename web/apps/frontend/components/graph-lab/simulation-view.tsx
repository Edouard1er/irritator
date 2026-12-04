import { useId } from 'react';
import type { GraphResult, GraphTopology } from '@/lib/graph-lab/reference';
import { playbackSpeeds, usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import type { Selection } from './configuration';
import { Network } from './network';
import { ExchangeInspector, format, formatParameter, GlobalTrajectories, Indicators, PopulationInspector, Trajectory } from './readings';
import styles from './graph-lab.module.css';

export function PlaybackPanel({ clock, result, speed, onSpeed, grid, formatDay }: {
  clock: ReturnType<typeof usePlayback>;
  result: Pick<GraphResult, 'beginDay' | 'endDay' | 'observationStepDay' | 'equilibriumKg' | 'equilibriumDensityKgKm2'>;
  speed: PlaybackSpeed;
  onSpeed: (speed: PlaybackSpeed) => void;
  grid?: { days: readonly number[]; index: number };
  formatDay?: (day: number) => string;
}) {
  const titleId = useId();
  const { beginDay, endDay, observationStepDay } = result;
  const scrubberDay = Math.min(endDay, beginDay + Math.round((clock.day - beginDay) / observationStepDay) * observationStepDay);
  const displayedDay = grid ? grid.days[grid.index]! : clock.day;
  const lastIndex = grid ? grid.days.length - 1 : 0;
  const seekIndex = (index: number) => {
    const day = grid?.days[index];
    if (day !== undefined) clock.seek(day);
  };
  return <section className={styles.panel} aria-labelledby={titleId}>
    <div className={styles.spread}>
      <h2 id={titleId}>Lecture temporelle</h2>
      <span className={styles.muted}>{grid
        ? `Jour ${formatDay?.(displayedDay) ?? format(displayedDay, 1)} / ${format(endDay, 0)} · ${format(grid.days.length, 0)} dates${formatDay ? '' : ' collectées'}`
        : `${format(displayedDay, 1)} / ${format(endDay, 0)} j`}</span>
    </div>
    <input className={styles.range} type="range" aria-label="Temps simulé" aria-valuetext={(formatDay?.(displayedDay) ?? format(displayedDay, 1)) + ' jours'}
      min={grid ? 0 : beginDay} max={grid ? lastIndex : endDay} step={grid ? 1 : observationStepDay}
      value={grid ? grid.index : scrubberDay}
      onChange={event => grid ? seekIndex(event.currentTarget.valueAsNumber) : clock.seek(event.currentTarget.valueAsNumber)} />
    <div className={styles.spread}>
      <div className={styles.toolbar}>
        <button type="button" aria-label="Revenir au début" onClick={() => clock.seek(beginDay)}>↺ Début</button>
        {grid && <button type="button" disabled={grid.index === 0} onClick={() => seekIndex(grid.index - 1)}>Date précédente</button>}
        <button type="button" className={styles.primary} onClick={clock.toggle}>
          <span aria-hidden="true">{clock.playing ? 'Ⅱ' : '▶'}</span> {clock.playing ? 'Pause' : 'Lecture'}
        </button>
        {grid && <button type="button" disabled={grid.index === lastIndex} onClick={() => seekIndex(grid.index + 1)}>Date suivante</button>}
        <select aria-label="Vitesse de lecture" value={speed} onChange={event => {
          const next = playbackSpeeds.find(option => option === Number(event.currentTarget.value));
          if (next !== undefined) onSpeed(next);
        }}>
          {playbackSpeeds.map(option => <option key={option} value={option}>{option} j/s</option>)}
        </select>
      </div>
      {result.equilibriumDensityKgKm2 !== undefined && result.equilibriumKg !== undefined &&
        <small>Équilibre théorique · {formatParameter(result.equilibriumDensityKgKm2, 5)} kg/km² · {formatParameter(result.equilibriumKg, 5)} kg</small>}
    </div>
  </section>;
}

export function ScenarioView({ topology, result, speed, onSpeed, selected, onSelect, showFlows, onToggleFlows, discrete = false, idPrefix }: {
  topology: GraphTopology;
  result: GraphResult;
  speed: PlaybackSpeed;
  onSpeed: (speed: PlaybackSpeed) => void;
  selected: Selection;
  onSelect: (selection: Selection) => void;
  showFlows: boolean;
  onToggleFlows: (checked: boolean) => void;
  discrete?: boolean;
  idPrefix?: string;
}) {
  const clock = usePlayback(result.beginDay, result.endDay, speed);
  const frame = result.read(clock.day);
  const provenance = result.provenance;
  const native = provenance.kind === 'irritator-native';
  const edge = native && selected.kind === 'edge' ? topology.exchanges.find(link => link.id === selected.id) : undefined;
  const population = selected.kind === 'population' ? selected.index : 0;
  return <>
    <Indicators frame={frame} />
    <PlaybackPanel clock={clock} result={result} speed={speed} onSpeed={onSpeed} />
    <div className={styles.layout}>
      <Network topology={topology} frame={frame} selected={edge ? -1 : population}
        onSelect={index => onSelect({ kind: 'population', index })}
        selectedEdge={edge?.id} onSelectEdge={native ? id => onSelect({ kind: 'edge', id }) : undefined}
        idPrefix={idPrefix} phase={clock.phase} showFlows={showFlows} onToggleFlows={onToggleFlows} />
      {edge ? <ExchangeInspector idPrefix={idPrefix} edge={edge} frame={frame} /> :
        <PopulationInspector idPrefix={idPrefix} topology={topology} population={population} result={result} frame={frame} />}
    </div>
    <GlobalTrajectories topology={topology} result={result} frame={frame} />
    <footer className={styles.note}>
      {provenance.kind === 'irritator-native' ?
        <>Irritator {provenance.engineVersion} · {provenance.solver} · {provenance.project} · {provenance.nativeVariant} ·
          {' '}quantum de {formatParameter(topology.populations[0]!.quantumKg)} kg ·
          {' '}calcul natif en {format(provenance.simulationMs / 1000, 3)} s ·
          {' '}observation à {format(provenance.nativeObservationStepDay, 2)} j, restitution à {format(result.observationStepDay, 1)} j.
          Flux et diffusion cellulaire observés. Simulation {provenance.runId}.</> :
        <>Référence ODE · {provenance.solver} · reference_pure.csv et reference_logistic.csv ·
          {' '}pas de {format(result.observationStepDay, 1)} j. Flux reconstruits à partir des
          densités et des conductances, bilan diffusif algébrique.</>}
      {' '}{discrete ? 'Lecture sur les points natifs restitués.' : 'Interpolation linéaire entre les mesures.'}
    </footer>
  </>;
}
