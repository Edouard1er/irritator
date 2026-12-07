import { useEffect, useMemo, useRef, useState } from 'react';
import { componentCount, genericGraphLimits, graphBudget, parseGenericGraph, parseGenericGraphResult,
  type GenericGraph, type GenericPopulation } from '../../../../packages/contracts/graph-generic.js';
import { genericTopology, newExchange, newPopulation, presetGraph, presets, type Preset } from '@/lib/graph-lab/generic';
import { displayDiagnostic } from '@/lib/api/client';
import { observedResult } from '@/lib/graph-lab/native';
import type { GraphResult, GraphTopology } from '@/lib/graph-lab/reference';
import { usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import { GenericEditor } from './generic-editor';
import { format, GlobalTrajectories, Trajectory } from './readings';
import { PlaybackPanel, ScenarioView } from './simulation-view';
import styles from './graph-lab.module.css';

export type GenericSelection = { kind: 'population' | 'edge'; id: string };
const prefix = 'generic-graph';
const invalid = (error: unknown) => error instanceof Error ? displayDiagnostic(error.message) : 'Configuration invalide.';

interface Completed {
  configuration: GenericGraph;
  topology: GraphTopology;
  result: GraphResult;
  runId: string;
}

function nativeError(code: string | undefined, message: string | undefined) {
  switch (code) {
    case 'INVALID_MODEL': return message ? displayDiagnostic(message) : 'Configuration invalide.';
    case 'ENGINE_BUSY': return 'Irritator traite déjà le nombre maximal de simulations.';
    case 'ENGINE_TIMEOUT': return 'La simulation a dépassé le délai autorisé.';
    case 'COMPUTATION_LIMIT': return 'Le calcul a dépassé le budget. Réduisez l’horizon, augmentez le quantum ou réduisez les observations.';
    case 'OUTPUT_LIMIT': return 'La réponse dépasse le volume autorisé.';
    case 'RUNNER_INCOMPATIBLE': return 'Le runner ne prend pas en charge les graphes personnalisés. Relancez le script de démarrage local.';
    case 'NATIVE_PROJECT_NOT_FOUND': return 'Le registre de composants est inaccessible.';
    case 'NATIVE_PROJECT_LOAD_ERROR': return 'Le moteur n’a pas pu charger le graphe généré.';
    case 'INITIALIZATION_ERROR': return 'Le moteur n’a pas pu initialiser le graphe généré.';
    case 'OBSERVATION_ERROR': return 'Irritator n’a pas produit toutes les mesures attendues.';
    case 'RUNNER_PROTOCOL_ERROR': return 'La réponse est invalide.';
    default: return 'La simulation Irritator a échoué.';
  }
}

function download(graph: GenericGraph) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'graphe-personnalise.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function BiomassView({ run, index, onSelect, speed, onSpeed }: {
  run: Completed;
  index: number;
  onSelect: (index: number) => void;
  speed: PlaybackSpeed;
  onSpeed: (speed: PlaybackSpeed) => void;
}) {
  const { result, topology } = run;
  const clock = usePlayback(result.beginDay, result.endDay, speed);
  const frame = result.read(clock.day);
  return <>
    <PlaybackPanel clock={clock} result={result} speed={speed} onSpeed={onSpeed} />
    <section className={styles.panel}>
      <div className={styles.spread}>
        <h2>Biomasse observée</h2>
        <label>Population <select aria-label="Population observée" value={index}
          onChange={event => onSelect(Number(event.currentTarget.value))}>
          {topology.populations.map((node, i) => <option key={node.id} value={i}>{node.id}</option>)}
        </select></label>
      </div>
      <p>{format(frame.biomassKg[index]!)} kg · Total {format(frame.totalKg)} kg</p>
      <div className={styles.genericTrajectory}>
        <Trajectory label="Trajectoire de biomasse de la population sélectionnée (kg)" result={result} frame={frame} population={index} />
      </div>
    </section>
    <GlobalTrajectories topology={topology} result={result} frame={frame} />
    <footer className={styles.note}>Irritator {result.provenance.kind === 'irritator-native' && result.provenance.engineVersion} · QSS3 ·
      {' '}Biomasse observée · Restitution à {format(result.observationStepDay, 1)} j · Simulation {run.runId}.</footer>
  </>;
}

export function GenericWorkspace() {
  const [draft, setDraft] = useState(() => presetGraph('pair'));
  const [preset, setPreset] = useState<Preset>('pair');
  const [selection, setSelection] = useState<GenericSelection>({ kind: 'population', id: 'A' });
  const [resultSelection, setResultSelection] = useState<GenericSelection>({ kind: 'population', id: 'A' });
  const [showFlows, setShowFlows] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(5);
  const [mode, setMode] = useState<'configuration' | 'results'>('configuration');
  const [run, setRun] = useState<Completed>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [pending, setPending] = useState(false);
  const running = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  useEffect(() => () => running.current?.abort(), []);
  const validation = useMemo(() => {
    try { return { configuration: parseGenericGraph(draft) }; }
    catch (error) { return { message: invalid(error) }; }
  }, [draft]);
  const { configuration } = validation;
  const stale = run && JSON.stringify(run.configuration) !== JSON.stringify(configuration);

  function replace(graph: GenericGraph) {
    setDraft(graph);
    setSelection({ kind: 'population', id: graph.populations[0]!.id });
    setError(undefined);
    setNotice(undefined);
  }

  function uniqueId(prefix: string) {
    const ids = new Set([...draft.populations, ...draft.edges].map(row => row.id));
    let id: string;
    do { id = prefix + nextId.current++; } while (ids.has(id));
    return id;
  }

  function addPopulation() {
    const id = uniqueId('P');
    const n = draft.populations.length;
    const population = newPopulation(id, 65 + n % 6 * 102, 65 + Math.floor(n / 6) % 5 * 80);
    setDraft(previous => ({ ...previous, populations: [...previous.populations, population] }));
    setSelection({ kind: 'population', id });
  }

  function addEdge(source: string, target: string) {
    const edge = newExchange(uniqueId('L'), source, target);
    setDraft(previous => ({ ...previous, edges: [...previous.edges, edge] }));
    setSelection({ kind: 'edge', id: edge.id });
  }

  function editPopulation(id: string, change: Partial<GenericPopulation>) {
    setDraft(previous => ({ ...previous, populations: previous.populations.map(cell => cell.id === id ? { ...cell, ...change } : cell) }));
  }

  function removePopulation(id: string) {
    const populations = draft.populations.filter(cell => cell.id !== id);
    setDraft({ ...draft, populations, edges: draft.edges.filter(edge => edge.sourceId !== id && edge.targetId !== id) });
    setSelection({ kind: 'population', id: populations[0]?.id ?? '' });
  }

  function removeEdge(id: string) {
    setDraft({ ...draft, edges: draft.edges.filter(edge => edge.id !== id) });
    setSelection({ kind: 'population', id: draft.populations[0]?.id ?? '' });
  }

  async function importFile(file: File) {
    try {
      if (file.size > genericGraphLimits.bodyBytes) throw new Error('Le fichier dépasse 128 Kio.');
      replace(parseGenericGraph(JSON.parse(await file.text())));
      setNotice('Graphe importé.');
    } catch (error) {
      setError('Import impossible. ' + invalid(error));
    }
  }

  async function simulate() {
    if (!configuration || running.current) return;
    const controller = new AbortController();
    running.current = controller;
    setPending(true);
    setError(undefined);
    setNotice(undefined);
    setMode('results');
    try {
      const response = await fetch('/api/v1/graph-generic/run', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(configuration), signal: controller.signal,
      });
      const body = await response.json().catch(() => undefined);
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setError(nativeError(body?.error?.code, body?.error?.message));
        return;
      }
      const native = parseGenericGraphResult(body, configuration);
      if (typeof body.runId !== 'string' || !body.runId) throw new Error('missing run id');
      const topology = genericTopology(native.configuration);
      const equilibriumKg = native.configuration.populations.every(cell => cell.growthPerDay === 0) &&
        componentCount(native.configuration, true) === 1
        ? topology.populations.reduce((mass, cell) => mass + cell.initialBiomassKg, 0) : undefined;
      setRun({
        configuration: native.configuration, topology, runId: body.runId,
        result: observedResult({ ...native, runId: body.runId }, topology,
          { equilibriumKg, gridOnly: true, biomassOnly: native.configuration.observationProfile === 'biomass' }),
      });
      setResultSelection(selection.id ? selection : { kind: 'population', id: configuration.populations[0]!.id });
    } catch {
      if (!controller.signal.aborted) setError(nativeError('RUNNER_PROTOCOL_ERROR', undefined));
    } finally {
      if (running.current === controller) {
        running.current = null;
        setPending(false);
      }
    }
  }

  function cancel() {
    running.current?.abort();
    running.current = null;
    setPending(false);
    setNotice('Simulation annulée.');
  }

  const populationIndex = Math.max(0, run?.topology.populations.findIndex(node => node.id === resultSelection.id) ?? 0);
  const selectedResult = resultSelection.kind === 'edge' && run?.topology.exchanges.some(edge => edge.id === resultSelection.id)
    ? { kind: 'edge' as const, id: resultSelection.id }
    : { kind: 'population' as const, index: populationIndex };
  const budget = configuration && graphBudget(configuration);
  const displayedGraph = mode === 'results' && run ? run.configuration : draft;
  const structural = componentCount(displayedGraph, false);
  const active = componentCount(displayedGraph, true);

  return <main className={styles.workspace}>
    <header className={styles.header}>
      <div>
        <h1>Graphe personnalisé</h1>
        <p className={styles.muted}>{displayedGraph.populations.length} populations · {displayedGraph.edges.length} connexions
          {structural > 0 && <> · {structural} {structural === 1 ? 'composante structurelle' : 'composantes structurelles'}
            {' '}· {active} à conductance positive</>}</p>
      </div>
      <span className={styles.pill}>Irritator · QSS3</span>
    </header>
    <div className={styles.actions}>
      <div className={styles.toolbar} role="group" aria-label="Mode du graphe personnalisé">
        <button type="button" aria-pressed={mode === 'configuration'} onClick={() => setMode('configuration')}>Configuration</button>
        <button type="button" aria-pressed={mode === 'results'} onClick={() => setMode('results')}>Résultats</button>
      </div>
      <div className={styles.toolbar}>
        {pending && <button type="button" onClick={cancel}>Annuler la simulation</button>}
        <button type="button" className={styles.primary} disabled={pending || !configuration} onClick={simulate}>Simuler</button>
      </div>
    </div>
    {pending && <p role="status" className={styles.panel}>Simulation Irritator en cours…</p>}
    {notice && <p role="status" className={styles.panel}>{notice}</p>}
    {error && <p role="alert" className={styles.notice}>{error}</p>}
    {validation.message && <p role="alert" className={styles.notice}>{validation.message}</p>}
    {stale && <p role="status" className={styles.notice}>Le dernier résultat correspond à la configuration du calcul précédent.</p>}
    {mode === 'configuration' ? <>
      <section className={styles.panel + ' ' + styles.spread} aria-label="Modèles et fichiers">
        <div className={styles.toolbar}>
          <label>Modèle <select aria-label="Modèle" value={preset} onChange={event => setPreset(event.currentTarget.value as Preset)}>
            {Object.entries(presets).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <button type="button" onClick={() => replace(presetGraph(preset))}>Charger le modèle</button>
        </div>
        <div className={styles.toolbar}>
          <label className={styles.fileButton}>Importer JSON<input className={styles.fileInput} type="file" accept=".json,application/json"
            aria-label="Importer JSON" onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void importFile(file);
            }} /></label>
          <button type="button" disabled={!configuration} onClick={() => configuration && download(configuration)}>Exporter JSON</button>
        </div>
      </section>
      <GenericEditor draft={draft} selection={selection} onSelect={setSelection} onChange={setDraft}
        onPopulation={editPopulation} onAddPopulation={addPopulation} onAddEdge={addEdge}
        onRemovePopulation={removePopulation} onRemoveEdge={removeEdge} idPrefix={prefix} />
      {budget && <p className={styles.note}>{budget.seriesCount} séries · {budget.frameCount} instants restitués ·
        {' '}{format(budget.webValues, 0)} valeurs Web · Collecte des observations à 0,01 j.</p>}
    </> : run ? run.configuration.observationProfile === 'complete'
      ? <ScenarioView key={run.runId} topology={run.topology} result={run.result} discrete idPrefix={prefix}
          speed={speed} onSpeed={setSpeed} selected={selectedResult} showFlows={showFlows} onToggleFlows={setShowFlows}
          onSelect={next => setResultSelection(next.kind === 'edge' ? next :
            { kind: 'population', id: run.topology.populations[next.index]!.id })} />
      : <BiomassView key={run.runId} run={run} index={populationIndex} speed={speed} onSpeed={setSpeed}
          onSelect={index => setResultSelection({ kind: 'population', id: run.topology.populations[index]!.id })} />
      : !pending && <p className={styles.panel}>Lancez une simulation pour afficher les observations du graphe.</p>}
  </main>;
}
