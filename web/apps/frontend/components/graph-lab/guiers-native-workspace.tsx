'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { errorText, requestApiJson } from '@/lib/api/client';
import {
  guiersColor, guiersRequest, indexGuiersRun, prepareGuiersReference,
  type GuiersCell, type GuiersReference, type GuiersRun, type GuiersStep, type GuiersVariable,
} from '@/lib/graph-lab/guiers-native';
import { usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import type { GeoAtlasFeature } from '../../../../packages/contracts/geo-atlas';
import { PlaybackPanel } from './simulation-view';
import { CellReading, GuiersIndicators, GuiersLegend, GuiersProvenance } from './guiers-native-readings';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';

const mapFeatures: GeoAtlasFeature[] = [];
const assetRoot = '/geography/guiers-native-';

async function loadAsset(name: string, integrity: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(assetRoot + name, { signal, integrity });
  if (!response.ok) throw new Error(`Ressource de référence inaccessible · HTTP ${response.status}.`);
  return response.json();
}

export function GuiersNativeWorkspace() {
  const [reference, setReference] = useState<GuiersReference>();
  const [referenceError, setReferenceError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState<GuiersRun>();
  const [runError, setRunError] = useState<string>();
  const [pendingStep, setPendingStep] = useState<GuiersStep>();
  const [cancelled, setCancelled] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const [step, setStep] = useState<GuiersStep>(1);
  const [selectedId, setSelectedId] = useState<string>();
  const [searchError, setSearchError] = useState<string>();
  const [focus, setFocus] = useState<{ center: GuiersCell['center']; zoom: number }>();
  const [variable, setVariable] = useState<GuiersVariable>('density');
  const [boundaries, setBoundaries] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(5);
  const clock = usePlayback(0, run?.result.endDay ?? 100, speed);
  const index = run ? Math.min(run.days.length - 1, Math.round(clock.day * Math.round(1 / run.result.sampleStepDay))) : 0;
  const frame = run?.frames[index];
  const selected = selectedId ? reference?.byId.get(selectedId) : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      loadAsset('parts.geojson', 'sha256-y3i/Rf89fUg2eVgab1UOotkcMpp7AKlPdIxnMR0PcMk=', signal),
      loadAsset('pure.json', 'sha256-r1RRJn707IuDqJs9Pl/Bp7CB80eIPA+kNCqvcgEzH0I=', signal),
    ]).then(([geography, configuration]) => {
      if (!signal.aborted) setReference(prepareGuiersReference(geography, configuration));
    }).catch(error => {
      if (!signal.aborted) setReferenceError(`Chargement de la référence Guiers impossible. ${errorText(error)}`);
    });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => () => pending.current?.abort(), []);

  async function simulate() {
    if (!reference || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    clock.pause();
    setPendingStep(step);
    setRunError(undefined);
    setCancelled(false);
    try {
      const data = await requestApiJson('/api/v2/graph-generic/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(guiersRequest(reference, step)),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]),
      });
      if (controller.signal.aborted) return;
      const next = indexGuiersRun(reference, data, step);
      clock.seek(next.result.beginDay);
      setRun(next);
    } catch (error) {
      if (!controller.signal.aborted) setRunError(errorText(error));
    } finally {
      pending.current = undefined;
      setPendingStep(undefined);
    }
  }

  function cancel() {
    pending.current?.abort();
    setCancelled(true);
  }

  function locate(cell: GuiersCell) {
    setSelectedId(cell.id);
    setFocus({ center: cell.center, zoom: cell.areaKm2 < 0.001 ? 64 : 8 });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = String(new FormData(event.currentTarget).get('cell') ?? '').trim().toUpperCase();
    const cell = reference?.byId.get(id);
    setSearchError(cell ? undefined : `Cellule ${id || 'saisie'} introuvable.`);
    if (cell) locate(cell);
  }

  return <main className={graph.surface}>
    <div className={`${graph.workspace} ${styles.workspace}`}>
      <header className={styles.header}>
        <div>
          <h1>Diffusion dans le lac de Guiers</h1>
          <p>Biomasse et densité simulées sur 100 jours.</p>
        </div>
        <div className={styles.runControls} aria-label="Exécution native">
          <label>Dates à collecter
            <select disabled={pendingStep !== undefined} value={step} onChange={event => setStep(event.target.value === '1' ? 1 : 0.1)}>
              <option value={1}>1 jour · 101 dates</option>
              <option value={0.1}>0,1 jour · 1 001 dates</option>
            </select>
          </label>
          <button type="button" className={graph.primary} disabled={!reference || pendingStep !== undefined}
            onClick={() => void simulate()}>Simuler</button>
          {pendingStep !== undefined && <button type="button" onClick={cancel} disabled={cancelled}>Annuler</button>}
        </div>
      </header>
      {referenceError && <div className={graph.notice} role="alert">
        <p>{referenceError}</p>
        <button type="button" onClick={() => { setReferenceError(undefined); setAttempt(attempt + 1); }}>Recharger la carte</button>
      </div>}
      {!referenceError && !reference && <p role="status">Chargement de la géographie de référence…</p>}
      {runError && <p className={graph.notice} role="alert">Simulation indisponible. {runError}</p>}
      {pendingStep !== undefined && !cancelled && <p role="status">Calcul natif en cours · pas de {pendingStep === 1 ? '1' : '0,1'} jour…</p>}
      {cancelled && <p role="status">Simulation annulée.</p>}
      {reference && <>
        <GuiersIndicators reference={reference} frame={frame} />
        {run && <PlaybackPanel clock={clock} result={run.result} speed={speed} onSpeed={setSpeed} grid={{ days: run.days, index }} />}
        <div className={styles.layout}>
          <section className={styles.mapCard} aria-label="Restitution cartographique">
            <div className={styles.mapTools}>
              <div role="group" aria-label="Variable cartographiée" className={graph.toolbar}>
                <button type="button" aria-pressed={variable === 'density'} onClick={() => setVariable('density')}>Densité</button>
                <button type="button" aria-pressed={variable === 'biomass'} onClick={() => setVariable('biomass')}>Biomasse</button>
              </div>
              <label className={styles.boundaries}>
                <input type="checkbox" checked={boundaries} onChange={event => setBoundaries(event.target.checked)} /> Limites des cellules
              </label>
            </div>
            <GeoAtlasMap features={mapFeatures} selected={selectedId} onSelect={setSelectedId} simulation={{
              cells: reference.cells, showBoundaries: boundaries, focus,
              fill: id => guiersColor(run?.cells.get(id)?.[variable][index], run?.scales[variable]),
            }} />
            <GuiersLegend variable={variable} scale={run?.scales[variable]} />
          </section>
          <aside className={graph.panel} aria-label="Inspection d’une cellule">
            <form className={styles.search} onSubmit={search}>
              <label htmlFor="guiers-cell-search">Identifiant de cellule</label>
              <div className={styles.searchRow}>
                <input id="guiers-cell-search" name="cell" type="search" placeholder="C0083" required
                  className={graph.numberField} aria-invalid={Boolean(searchError)}
                  aria-describedby={searchError ? 'guiers-search-error' : undefined} onChange={() => setSearchError(undefined)} />
                <button type="submit">Localiser</button>
              </div>
              {searchError && <p id="guiers-search-error" role="alert">{searchError}</p>}
            </form>
            {selected ? <CellReading cell={selected} run={run} index={index} onLocate={locate} reference={reference} />
              : <p className={graph.note}>Sélectionnez une cellule sur la carte ou recherchez son identifiant.</p>}
          </aside>
        </div>
        <GuiersProvenance run={run} frame={frame} />
      </>}
    </div>
  </main>;
}
