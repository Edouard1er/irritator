'use client';

import { useEffect, useRef, useState } from 'react';
import { readReference, scenarioIds, scenarioLabels, type GraphResult, type GraphTopology,
  type ReferenceExperiment, type ScenarioId } from '@/lib/graph-lab/reference';
import { playbackSpeeds, usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import { graph6dTopology, readNativeRun } from '@/lib/graph-lab/native';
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
  const provenance = result.provenance;
  return <>
    <Indicators frame={frame} />
    <PlaybackPanel clock={clock} result={result} speed={speed} onSpeed={onSpeed} />
    <div className={styles.layout}>
      <Network topology={topology} frame={frame} selected={selected} onSelect={onSelect}
        phase={clock.phase} showFlows={showFlows} onToggleFlows={onToggleFlows} />
      <PopulationInspector topology={topology} population={selected} result={result} frame={frame} />
    </div>
    <GlobalTrajectories topology={topology} result={result} frame={frame} />
    <footer className={styles.note}>
      {provenance.kind === 'irritator-native' ?
        <>Irritator {provenance.engineVersion} · {provenance.solver} · {provenance.project} ·
          {' '}r = {format(provenance.growthPerDay, 1)} j⁻¹ · quantum de {format(topology.populations[0]!.quantumKg, 3)} kg ·
          {' '}calcul natif en {format(provenance.simulationMs / 1000, 3)} s ·
          {' '}observation à {format(provenance.nativeObservationStepDay, 2)} j, restitution à {format(result.observationStepDay, 1)} j.
          Flux et diffusion cellulaire observés.</> :
        <>Référence ODE · {provenance.solver} · reference_pure.csv et reference_logistic.csv ·
          {' '}pas de {format(result.observationStepDay, 1)} j. Flux reconstruits à partir des
          densités et des conductances, bilan diffusif algébrique.</>}
      {' '}Interpolation linéaire entre les mesures.
    </footer>
  </>;
}

type LoadState = { status: 'idle' | 'loading' } | { status: 'failed'; message: string }
  | { status: 'ready'; experiment: ReferenceExperiment };

type NativeState = { status: 'running' } | { status: 'failed'; message: string }
  | { status: 'ready'; result: GraphResult };

const sourceLabels = { native: 'Irritator natif (QSS3)', ode: 'Référence ODE' } as const;
type Source = keyof typeof sourceLabels;

function explainRunError(code: unknown): string {
  switch (code) {
    case 'ENGINE_BUSY': return 'Le moteur Irritator traite déjà le nombre maximal de simulations. Réessayez.';
    case 'ENGINE_TIMEOUT': return 'La simulation native a dépassé le délai autorisé. Réessayez.';
    case 'ENGINE_UNAVAILABLE': return 'Le moteur Irritator est indisponible.';
    default: return 'La simulation native a échoué. Réessayez.';
  }
}

export function GraphWorkspace() {
  const [load, setLoad] = useState<LoadState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const [scenario, setScenario] = useState<ScenarioId>('pure');
  const [source, setSource] = useState<Source>('native');
  const [nativeRuns, setNativeRuns] = useState<Partial<Record<ScenarioId, NativeState>>>({});
  const running = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(5);
  const [showFlows, setShowFlows] = useState(true);

  useEffect(() => () => running.current?.abort(), []);

  useEffect(() => {
    if (attempt === 0) return;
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

  function openReference() {
    setSource('ode');
    if (load.status === 'idle' || load.status === 'failed') {
      setLoad({ status: 'loading' });
      setAttempt(previous => previous + 1);
    }
  }

  async function simulate() {
    if (running.current) return;
    const controller = new AbortController();
    running.current = controller;
    setSource('native');
    setNativeRuns(previous => ({ ...previous, [scenario]: { status: 'running' } }));
    try {
      const response = await fetch('/api/v1/graph6d/run', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scenario }), signal: controller.signal,
      });
      const value = await response.json();
      const state: NativeState = response.ok ? { status: 'ready', result: readNativeRun(value, scenario) } :
        { status: 'failed', message: explainRunError(value?.error?.code) };
      if (!controller.signal.aborted) setNativeRuns(previous => ({ ...previous, [scenario]: state }));
    } catch {
      if (!controller.signal.aborted)
        setNativeRuns(previous => ({ ...previous, [scenario]: { status: 'failed', message: explainRunError(undefined) } }));
    } finally {
      if (running.current === controller) running.current = null;
    }
  }

  const experiment = load.status === 'ready' ? load.experiment : undefined;
  const native = nativeRuns[scenario];
  const result = source === 'native' ? (native?.status === 'ready' ? native.result : undefined) : experiment?.scenarios[scenario];
  const topology = source === 'ode' && experiment ? experiment.topology : graph6dTopology;
  return <div className={styles.surface}>
    <main className={styles.workspace}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Irritator Web / Laboratoire spatial</p>
          <h1>Expérience 6D · Diffusion pondérée</h1>
          <p className={styles.muted}>Réseau expérimental · Cell + Edge · {topology.populations.length} populations · {topology.exchanges.length} arêtes</p>
        </div>
        <span className={styles.pill}>{sourceLabels[source]}</span>
      </header>
      <div className={styles.actions}>
        <div className={styles.toolbar} role="group" aria-label="Scénario 6D">
          {scenarioIds.map(id => <button type="button" key={id} aria-pressed={id === scenario}
            onClick={() => setScenario(id)}>{scenarioLabels[id]}</button>)}
        </div>
        <div className={styles.toolbar} role="group" aria-label="Source des résultats">
          <button type="button" aria-pressed={source === 'native'} onClick={() => setSource('native')}>Irritator natif</button>
          <button type="button" aria-pressed={source === 'ode'} onClick={openReference}>Comparer à la référence ODE</button>
          <button type="button" onClick={simulate} disabled={Object.values(nativeRuns).some(run => run.status === 'running')}>Simuler</button>
        </div>
      </div>
      {source === 'native' && !native && <p className={styles.panel}>Lancez la simulation Irritator pour observer ce scénario.</p>}
      {native?.status === 'running' && <p className={styles.panel} role="status">Simulation Irritator en cours…</p>}
      {native?.status === 'failed' && <p className={styles.panel} role="alert">{native.message}</p>}
      {source === 'ode' && load.status === 'loading' && <p className={styles.panel} role="status">Chargement de la référence ODE…</p>}
      {source === 'ode' && load.status === 'failed' && <div className={styles.panel}>
        <p role="alert">{load.message}</p>
        <button type="button" onClick={openReference}>Réessayer</button>
      </div>}
      {result && <ScenarioView key={scenario + source} topology={topology} result={result}
        speed={speed} onSpeed={setSpeed} selected={selected} onSelect={setSelected} showFlows={showFlows} onToggleFlows={setShowFlows} />}
    </main>
  </div>;
}
