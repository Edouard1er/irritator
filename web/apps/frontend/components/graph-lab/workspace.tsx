'use client';

import { displayDiagnostic } from '@/lib/api/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { readReference, scenarioIds, scenarioLabels, type ReferenceExperiment, type ScenarioId } from '@/lib/graph-lab/reference';
import type { PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import { isHistorical, readConfiguredNativeRun } from '@/lib/graph-lab/native';
import { ConfigurationView, initialDraft, validateDraft, type Draft, type Selection } from './configuration';
import { ScenarioView } from './simulation-view';
import { GenericWorkspace } from './generic-workspace';
import styles from './graph-lab.module.css';

type LoadState = { status: 'idle' | 'loading' } | { status: 'failed'; message: string }
  | { status: 'ready'; experiment: ReferenceExperiment };

const sourceLabels = { native: 'Irritator (QSS3)', ode: 'Référence ODE' } as const;
type Source = keyof typeof sourceLabels;

function explainRunError(code: unknown, detail?: unknown): string {
  switch (code) {
    case 'ENGINE_BUSY': return 'Le moteur Irritator traite déjà le nombre maximal de simulations. Réessayez.';
    case 'ENGINE_TIMEOUT': return 'La simulation a dépassé le délai autorisé. Réessayez.';
    case 'ENGINE_UNAVAILABLE': return 'Le moteur Irritator est indisponible.';
    case 'RUNNER_INCOMPATIBLE': return 'Le runner Irritator est incompatible avec la simulation 6D configurable. Relancez Irritator Web avec le script de démarrage local.';
    case 'NATIVE_PROJECT_NOT_FOUND': return 'Le projet 6D ou son registre de composants est introuvable ou inaccessible.';
    case 'NATIVE_PROJECT_LOAD_ERROR': return 'Le projet 6D ou son registre de composants n’a pas pu être chargé.';
    case 'INITIALIZATION_ERROR': return 'Le moteur Irritator n’a pas pu initialiser le projet 6D.';
    case 'INVALID_MODEL': return typeof detail === 'string' ? displayDiagnostic(detail) : 'La configuration est invalide.';
    case 'INVALID_JSON': return 'La configuration envoyée au moteur Irritator est invalide.';
    case 'BODY_TOO_LARGE': return 'La configuration dépasse la taille maximale autorisée.';
    case 'OUTPUT_LIMIT': return 'La sortie dépasse la taille maximale autorisée.';
    case 'RUNNER_PROTOCOL_ERROR': return 'La réponse de la simulation 6D est invalide.';
    default: return 'La simulation a échoué. Réessayez.';
  }
}

function Experiment6d() {
  const [load, setLoad] = useState<LoadState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const [scenario, setScenario] = useState<ScenarioId>('pure');
  const [source, setSource] = useState<Source>('native');
  const [mode, setMode] = useState<'configuration' | 'results'>('configuration');
  const [drafts, setDrafts] = useState(() => ({ pure: initialDraft('pure'), logistic: initialDraft('logistic') }));
  const [nativeRuns, setNativeRuns] = useState<Partial<Record<ScenarioId, ReturnType<typeof readConfiguredNativeRun>>>>({});
  const [failures, setFailures] = useState<Partial<Record<ScenarioId, string>>>({});
  const [runningScenario, setRunningScenario] = useState<ScenarioId>();
  const running = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState<Selection>({ kind: 'population', index: 0 });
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

  const draft = drafts[scenario];
  const { configuration, message: validationError } = useMemo(() => validateDraft(draft), [draft]);
  const historical = configuration !== undefined && isHistorical(configuration);
  const native = nativeRuns[scenario];
  const stale = native && JSON.stringify(native.configuration) !== JSON.stringify(configuration);
  const comparable = historical && (source === 'ode' || mode === 'configuration' || !native || isHistorical(native.configuration));

  function changeScenario(id: ScenarioId) {
    setScenario(id);
    if (source === 'ode') {
      const next = validateDraft(drafts[id]).configuration;
      if (!next || !isHistorical(next) || (nativeRuns[id] && !isHistorical(nativeRuns[id].configuration))) setSource('native');
    }
  }

  function updateDraft(next: Draft) {
    setDrafts(previous => ({ ...previous, [next.scenario]: next }));
    setFailures(previous => ({ ...previous, [next.scenario]: undefined }));
    setSource('native');
  }

  function openReference() {
    if (!comparable) return;
    setSource('ode');
    setMode('results');
    if (load.status === 'idle' || load.status === 'failed') {
      setLoad({ status: 'loading' });
      setAttempt(previous => previous + 1);
    }
  }

  async function simulate() {
    if (running.current || !configuration) return;
    const controller = new AbortController();
    running.current = controller;
    setSource('native');
    setMode('results');
    setRunningScenario(scenario);
    setFailures(previous => ({ ...previous, [scenario]: undefined }));
    try {
      const response = await fetch('/api/v2/graph6d/run', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(configuration), signal: controller.signal,
      });
      const value = await response.json().catch(() => undefined);
      if (controller.signal.aborted) return;
      if (response.ok) {
        try {
          const run = readConfiguredNativeRun(value, configuration);
          setNativeRuns(previous => ({ ...previous, [scenario]: run }));
        } catch {
          setFailures(previous => ({ ...previous, [scenario]: explainRunError('RUNNER_PROTOCOL_ERROR') }));
        }
      } else {
        setFailures(previous => ({ ...previous, [scenario]: explainRunError(value?.error?.code, value?.error?.message) }));
      }
    } catch {
      if (!controller.signal.aborted)
        setFailures(previous => ({ ...previous, [scenario]: explainRunError(undefined) }));
    } finally {
      if (running.current === controller) {
        running.current = null;
        if (!controller.signal.aborted) setRunningScenario(undefined);
      }
    }
  }

  const experiment = load.status === 'ready' ? load.experiment : undefined;
  const result = source === 'native' ? native?.result : experiment?.scenarios[scenario];
  const topology = source === 'native' ? native?.topology : experiment?.topology;
  const resultKey = result?.provenance.kind === 'irritator-native' ? result.provenance.runId : scenario;
  return <div className={styles.surface}>
    <main className={styles.workspace}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Irritator Web / Laboratoire spatial</p>
          <h1>Expérience 6D · Diffusion pondérée</h1>
          <p className={styles.muted}>Réseau expérimental · {draft.populations.length} populations · {draft.edges.length} arêtes</p>
        </div>
        {mode === 'results' && <span className={styles.pill}>{sourceLabels[source]}</span>}
      </header>
      <div className={styles.actions}>
        <div className={styles.toolbar} role="group" aria-label="Scénario 6D">
          {scenarioIds.map(id => <button type="button" key={id} aria-pressed={id === scenario}
            onClick={() => changeScenario(id)}>{scenarioLabels[id]}</button>)}
        </div>
        <div className={styles.toolbar} role="group" aria-label="Mode Graphe">
          <button type="button" aria-pressed={mode === 'configuration'} onClick={() => setMode('configuration')}>Configuration</button>
          <button type="button" aria-pressed={mode === 'results'} onClick={() => setMode('results')}>Résultats</button>
        </div>
      </div>
      <div className={styles.toolbar} role="group" aria-label="Source des résultats">
        {mode === 'results' && <button type="button" aria-pressed={source === 'native'} onClick={() => setSource('native')}>Irritator</button>}
        <button type="button" aria-pressed={mode === 'results' && source === 'ode'} onClick={openReference}
          disabled={!comparable}>Comparer à la référence ODE</button>
        <button type="button" className={styles.primary} onClick={simulate} disabled={runningScenario !== undefined || !configuration}>Simuler</button>
      </div>
      {!comparable && <p className={styles.notice}>La référence ODE historique est comparable uniquement avec les paramètres d’origine du scénario.</p>}
      {stale && <p className={styles.notice} role="status">Les derniers résultats correspondent à une configuration antérieure.</p>}
      {validationError && <p className={styles.notice} role="alert">{validationError}</p>}
      {runningScenario && <p className={styles.panel} role="status">Simulation Irritator en cours · {scenarioLabels[runningScenario]}</p>}
      {failures[scenario] && <p className={styles.notice} role="alert">{failures[scenario]}</p>}
      {mode === 'configuration' ? <ConfigurationView draft={draft} configuration={configuration} selected={selected} onSelect={setSelected}
        onChange={updateDraft} onRestore={() => updateDraft(initialDraft(scenario))} showFlows={showFlows} onToggleFlows={setShowFlows} /> : <>
        {source === 'native' && !native && !runningScenario && <p className={styles.panel}>Lancez la simulation Irritator pour observer ce scénario.</p>}
        {source === 'ode' && load.status === 'loading' && <p className={styles.panel} role="status">Chargement de la référence ODE…</p>}
        {source === 'ode' && load.status === 'failed' && <div className={styles.panel}>
          <p role="alert">{load.message}</p>
          <button type="button" onClick={openReference}>Réessayer</button>
        </div>}
        {result && topology && <ScenarioView key={source + resultKey} topology={topology} result={result}
          speed={speed} onSpeed={setSpeed} selected={selected} onSelect={setSelected} showFlows={showFlows} onToggleFlows={setShowFlows} />}
      </>}
    </main>
  </div>;
}

export function GraphWorkspace() {
  const [mode, setMode] = useState<'6d' | 'generic'>('6d');
  const [hasOpenedGeneric, setHasOpenedGeneric] = useState(false);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);

  return <div className={styles.surface}>
    <div className={styles.graphChoice}>
      <div className={styles.toolbar} role="group" aria-label="Expérience Graphe">
        <button type="button" disabled={!interactive} aria-pressed={mode === '6d'} onClick={() => setMode('6d')}>Expérience 6D</button>
        <button type="button" disabled={!interactive} aria-pressed={mode === 'generic'} onClick={() => {
          setHasOpenedGeneric(true);
          setMode('generic');
        }}>Graphe personnalisé</button>
      </div>
    </div>
    <div hidden={mode !== '6d'}><Experiment6d /></div>
    {hasOpenedGeneric && <div hidden={mode !== 'generic'}><GenericWorkspace /></div>}
  </div>;
}
