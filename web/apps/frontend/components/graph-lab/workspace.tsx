'use client';

import { useEffect, useState } from 'react';
import { readReference, scenarioIds, scenarioLabels, type GraphResult, type GraphTopology,
  type ReferenceExperiment, type ScenarioId } from '@/lib/graph-lab/reference';
import { playbackSpeeds, usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import { Network } from './network';
import { format, GlobalTrajectories, Indicators, PopulationInspector } from './readings';
import styles from './graph-lab.module.css';

function PlaybackPanel({ clock, result, speed, onSpeed }: {
  clock: ReturnType<typeof usePlayback>;
  result: GraphResult;
  speed: PlaybackSpeed;
  onSpeed: (speed: PlaybackSpeed) => void;
}) {
  const { beginDay, endDay, observationStepDay } = result;
  const scrubberDay = Math.min(endDay, beginDay + Math.round((clock.day - beginDay) / observationStepDay) * observationStepDay);
  return <section className={styles.panel} aria-labelledby="graph-playback-title">
    <div className={styles.spread}>
      <h2 id="graph-playback-title">Lecture temporelle</h2>
      <span className={styles.muted}>{format(clock.day, 1)} / {format(endDay, 0)} j</span>
    </div>
    <input className={styles.range} type="range" aria-label="Temps simulé" aria-valuetext={format(clock.day, 1) + ' jours'}
      min={beginDay} max={endDay} step={observationStepDay} value={scrubberDay}
      onChange={event => clock.seek(event.currentTarget.valueAsNumber)} />
    <div className={styles.spread}>
      <div className={styles.toolbar}>
        <button type="button" aria-label="Revenir au début" onClick={() => clock.seek(beginDay)}>↺ Début</button>
        <button type="button" className={styles.primary} onClick={clock.toggle}>
          <span aria-hidden="true">{clock.playing ? 'Ⅱ' : '▶'}</span> {clock.playing ? 'Pause' : 'Lecture'}
        </button>
        <select aria-label="Vitesse de lecture" value={speed} onChange={event => {
          const next = playbackSpeeds.find(option => option === Number(event.currentTarget.value));
          if (next !== undefined) onSpeed(next);
        }}>
          {playbackSpeeds.map(option => <option key={option} value={option}>{option} j/s</option>)}
        </select>
      </div>
      <small>Équilibre théorique · {format(result.equilibriumDensityKgKm2, 0)} kg/km² · {format(result.equilibriumKg, 0)} kg</small>
    </div>
  </section>;
}

function ScenarioView({ topology, result, speed, onSpeed, selected, onSelect, showFlows, onToggleFlows }: {
  topology: GraphTopology;
  result: GraphResult;
  speed: PlaybackSpeed;
  onSpeed: (speed: PlaybackSpeed) => void;
  selected: number;
  onSelect: (index: number) => void;
  showFlows: boolean;
  onToggleFlows: (checked: boolean) => void;
}) {
  const clock = usePlayback(result.beginDay, result.endDay, speed);
  const frame = result.read(clock.day);
  return <>
    <Indicators frame={frame} />
    <PlaybackPanel clock={clock} result={result} speed={speed} onSpeed={onSpeed} />
    <div className={styles.layout}>
      <Network topology={topology} frame={frame} selected={selected} onSelect={onSelect}
        phase={clock.phase} showFlows={showFlows} onToggleFlows={onToggleFlows} />
      <PopulationInspector topology={topology} population={selected} result={result} frame={frame} />
    </div>
    <GlobalTrajectories topology={topology} result={result} frame={frame} />
    <footer className={styles.note}>Référence ODE · {result.provenance.solver} · reference_pure.csv et reference_logistic.csv ·
      pas de {format(result.observationStepDay, 1)} j. Interpolation linéaire entre les mesures. Flux reconstruits à partir des
      densités et des conductances, bilan diffusif algébrique.</footer>
  </>;
}

type LoadState = { status: 'loading' } | { status: 'failed'; message: string }
  | { status: 'ready'; experiment: ReferenceExperiment };

export function GraphWorkspace() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [scenario, setScenario] = useState<ScenarioId>('pure');
  const [selected, setSelected] = useState(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(5);
  const [showFlows, setShowFlows] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function loadExperiment() {
      try {
        const response = await fetch('/graphe/experience6d.json', { signal: controller.signal });
        if (!response.ok) throw new Error('reference fetch failed');
        const experiment = readReference(await response.json());
        if (!controller.signal.aborted) setLoad({ status: 'ready', experiment });
      } catch {
        if (!controller.signal.aborted) setLoad({ status: 'failed', message: 'Impossible de charger les références ODE de l’expérience 6D.' });
      }
    }
    void loadExperiment();
    return () => controller.abort();
  }, [attempt]);

  const experiment = load.status === 'ready' ? load.experiment : undefined;
  return <div className={styles.surface}>
    <main className={styles.workspace}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Irritator Web / Laboratoire spatial</p>
          <h1>Expérience 6D · Diffusion pondérée</h1>
          <p className={styles.muted}>Réseau expérimental · Cell + Edge{experiment &&
            ' · ' + experiment.topology.populations.length + ' populations · ' + experiment.topology.exchanges.length + ' arêtes'}</p>
        </div>
        <span className={styles.pill}>Référence ODE</span>
      </header>
      <div className={styles.actions}>
        <div className={styles.toolbar} role="group" aria-label="Scénario 6D">
          {scenarioIds.map(id => <button type="button" key={id} aria-pressed={id === scenario}
            onClick={() => setScenario(id)}>{scenarioLabels[id]}</button>)}
        </div>
        <div className={styles.toolbar}>
          <button type="button" disabled aria-describedby="graph-native-status">Simuler</button>
          <small id="graph-native-status">Irritator natif (QSS3) indisponible</small>
        </div>
      </div>
      {load.status === 'loading' && <p className={styles.panel} role="status">Chargement de la référence ODE…</p>}
      {load.status === 'failed' && <div className={styles.panel}>
        <p role="alert">{load.message}</p>
        <button type="button" onClick={() => { setLoad({ status: 'loading' }); setAttempt(attempt + 1); }}>Réessayer</button>
      </div>}
      {experiment && <ScenarioView key={scenario} topology={experiment.topology} result={experiment.scenarios[scenario]}
        speed={speed} onSpeed={setSpeed} selected={selected} onSelect={setSelected} showFlows={showFlows} onToggleFlows={setShowFlows} />}
    </main>
  </div>;
}
