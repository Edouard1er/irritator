'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { errorText, requestApiJson } from '@/lib/api/client';
import { experiments } from '@/lib/api/guiers-experiments';
import { interactiveUrl } from '@/lib/api/guiers-interactive';
import { validHorizon } from '@/lib/graph-lab/atelier-time';
import { guiersColor } from '@/lib/graph-lab/guiers-display';
import {
  guiersReferenceHorizon, guiersRequest, indexGuiersRun, prepareGuiersReference,
  type GuiersCell, type GuiersReference, type GuiersRun, type GuiersStep, type GuiersVariable,
} from '@/lib/graph-lab/guiers-native';
import { fluxStyle, prepareGuiersLinks, type GuiersLink } from '@/lib/graph-lab/guiers-flux';
import { usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import type { GeoAtlasFeature } from '../../../../packages/contracts/geo-atlas';
import type { CampaignConfiguration } from '../../../../packages/contracts/guiers-campaign';
import type { ScenarioInput } from '../../../../packages/contracts/guiers-experiments';
import nativeTarget from '../../../../packages/contracts/guiers-native-reference.json';
import { PlaybackPanel } from './simulation-view';
import { GuiersMobilityControls, GuiersMobilityOverlay, GuiersMobilityReading, useGuiersMobility } from './guiers-mobility';
import { GuiersCoupledWorkspace } from './guiers-coupled';
import { GuiersCampaignPanel } from './guiers-campaign';
import {
  CellFishingReading, FishingFleetControls, FishingLegend, FishingMapTools, fishingFill, GuiersFishingControls, GuiersFishingOverlay,
  GuiersFishingReading, useGuiersFishing,
} from './guiers-fishing';
import { CellReading, ExchangeReading, GuiersFluxLegend, GuiersIndicators, GuiersLegend, GuiersProvenance } from './guiers-native-readings';
import { GuiersCellTypha, GuiersSigControls, GuiersSigInspection, GuiersSigLegend, guiersSigView, useGuiersNativeSig } from './guiers-native-sig';
import { GuiersPortEditor, GuiersPortLegend, portMapLayer, useGuiersPorts } from './guiers-ports';
import { GuiersReserveControls, GuiersReserveReadings, reserveMapLayer, useGuiersReserves, useReserveView } from './guiers-reserves';
import graph from './graph-lab.module.css';
import mobilityStyles from './guiers-mobility.module.css';
import styles from './guiers-native.module.css';
import archiveStyles from './guiers-archive.module.css';

const mapFeatures: GeoAtlasFeature[] = [];
const assetRoot = '/geography/guiers-native-';
const GuiersArchiveWorkspace = dynamic(() => import('./guiers-archive-workspace').then(module => module.GuiersArchiveWorkspace));
const GuiersEcologyWorkspace = dynamic(() => import('./guiers-ecology').then(module => module.GuiersEcologyWorkspace));

async function loadAsset(name: string, integrity: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(assetRoot + name, { signal, integrity });
  if (!response.ok) throw new Error(`Ressource de référence inaccessible · HTTP ${response.status}.`);
  return response.json();
}

function sha256Integrity(hex: string) {
  return 'sha256-' + btoa(hex.replace(/../g, byte => String.fromCharCode(parseInt(byte, 16))));
}

const GuiersWorkshop = dynamic(() => import('./guiers-workshop').then(module => module.GuiersWorkshop));

export function GuiersNativeWorkspace({ workshopOpen = false, archivesOnly = false, autoPresentation = true, campaignOpen = false, pressureOpen = false,
  initialScenario = '' }: {
  workshopOpen?: boolean; archivesOnly?: boolean; autoPresentation?: boolean; campaignOpen?: boolean; pressureOpen?: boolean; initialScenario?: string;
}) {
  const reserves = useGuiersReserves();
  const [portsOpen, setPortsOpen] = useState(false);
  const ports = useGuiersPorts();
  const mobility = useGuiersMobility(reserves.configuration, portsOpen && !archivesOnly);
  const [reference, setReference] = useState<GuiersReference>();
  const sig = useGuiersNativeSig(reference, autoPresentation);
  const sigView = guiersSigView(sig);
  const fishing = useGuiersFishing(reference?.cells, !archivesOnly, reserves.configuration);
  const [configuration, setConfiguration] = useState<CampaignConfiguration>();
  const [scenarioError, setScenarioError] = useState('');
  const campaign = { configuration, setConfiguration };
  const observedActivity = (fishing.visible ? fishing.result : undefined) ?? (mobility.visible ? mobility.result : undefined);
  const reserveView = useReserveView(reserves, observedActivity?.reserves?.configuration, Boolean(observedActivity));
  const reserveDay = fishing.visible && fishing.result ? fishing.clock.day :
    mobility.visible && mobility.result ? mobility.clock.day : undefined;
  const [coupled, setCoupled] = useState(false);
  const [showArchives, setShowArchives] = useState(false);
  const [showEcology, setShowEcology] = useState(pressureOpen && !archivesOnly);
  const [showEconomy, setShowEconomy] = useState(false);
  const [showWorkshop, setShowWorkshop] = useState(workshopOpen);
  const [workshopVisited, setWorkshopVisited] = useState(workshopOpen);
  const [links, setLinks] = useState<GuiersLink[]>();
  const [linksError, setLinksError] = useState<string>();
  const [referenceError, setReferenceError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState<GuiersRun>();
  const [runError, setRunError] = useState<string>();
  const [pendingStep, setPendingStep] = useState<GuiersStep>();
  const [cancelled, setCancelled] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const [step, setStep] = useState<GuiersStep>(1);
  const [horizon, setHorizon] = useState(String(guiersReferenceHorizon));
  const [collectFlux, setCollectFlux] = useState(false);
  const [showFlux, setShowFlux] = useState(false);
  const [cellOnly, setCellOnly] = useState(false);
  const [hideSmall, setHideSmall] = useState(true);
  const [threshold, setThreshold] = useState(0.0001);
  const [selectedExchange, setSelectedExchange] = useState<string>();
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
  const flux = run?.flux;
  const exchange = selectedExchange ? flux?.exchanges.get(selectedExchange) : undefined;
  const requestedStep = collectFlux ? 1 : step;
  const horizonValid = validHorizon(horizon, 1, guiersReferenceHorizon, true);
  const stale = run && (!horizonValid || run.result.endDay !== Number(horizon) ||
    run.result.sampleStepDay !== requestedStep || Boolean(run.flux) !== collectFlux);

  useEffect(() => {
    if (!initialScenario || archivesOnly) return;
    const controller = new AbortController();
    void experiments<ScenarioInput>(`/scenarios/${initialScenario}`, undefined, 'GET', controller.signal)
      .then(row => {
        setConfiguration(row.document.configuration);
        if (row.target.mode === 'coupled') setCoupled(true);
        if (row.target.mode === 'ecology') setShowEcology(true);
      }).catch(error => { if (!controller.signal.aborted) setScenarioError(errorText(error)); });
    return () => controller.abort();
  }, [initialScenario, archivesOnly]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      loadAsset('parts.geojson', sha256Integrity(nativeTarget.partsSha256), signal),
      loadAsset('pure.json', sha256Integrity(nativeTarget.pureSha256), signal),
    ]).then(([geography, configuration]) => {
      if (!signal.aborted) setReference(prepareGuiersReference(geography, configuration));
    }).catch(error => {
      if (!signal.aborted) setReferenceError(`Chargement de la référence Guiers impossible. ${errorText(error)}`);
    });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!reference) return;
    const controller = new AbortController();
    loadAsset('links.geojson', 'sha256-ciDS7hbofHpf6xc7ecXMoA7P/aOd4SIHi1jrc2MDzZc=', controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setLinks(prepareGuiersLinks(reference, data));
      }).catch(error => {
        if (!controller.signal.aborted) setLinksError(errorText(error));
      });
    return () => controller.abort();
  }, [reference]);

  useEffect(() => () => pending.current?.abort(), []);

  async function simulate() {
    if (!reference || pending.current || !horizonValid || (collectFlux && !links)) return;
    const endDay = Number(horizon);
    const fluxLinks = collectFlux ? links : undefined;
    const controller = new AbortController();
    pending.current = controller;
    clock.pause();
    setPendingStep(requestedStep);
    setRunError(undefined);
    setCancelled(false);
    try {
      const data = await requestApiJson('/api/v2/graph-generic/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(guiersRequest(reference, requestedStep, collectFlux, endDay)),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]),
      });
      if (controller.signal.aborted) return;
      const next = indexGuiersRun(reference, data, requestedStep, fluxLinks, endDay);
      clock.seek(next.result.beginDay);
      setRun(next);
      setShowFlux(Boolean(next.flux));
      setSelectedExchange(undefined);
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
    sig.clearFocus();
    ports.clearFocus();
    setSelectedId(cell.id);
    setSelectedExchange(undefined);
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
      <div className={archiveStyles.access}>
        {!archivesOnly && <a href="/guiers-natif/experiences">Bibliothèque des expériences</a>}
        {!archivesOnly && <a href={interactiveUrl}>Simulation interactive</a>}
        <button type="button" aria-pressed={showEcology} disabled={!reference || archivesOnly || ports.placing || Boolean(reserves.draft)}
          onClick={() => {
            clock.pause();
            mobility.clock.pause();
            fishing.clock.pause();
            setCoupled(false);
            setShowWorkshop(false);
            setShowArchives(false);
            setShowEconomy(false);
            setShowEcology(value => !value);
          }}>{showEcology ? 'Fermer la configuration écologique' : 'Configuration écologique du lac'}</button>
        <button type="button" aria-pressed={showWorkshop} disabled={!reference} onClick={() => {
          clock.pause();
          mobility.clock.pause();
          fishing.clock.pause();
          setShowArchives(false);
          setShowEcology(false);
          setShowEconomy(false);
          setShowWorkshop(value => !value);
          setWorkshopVisited(true);
        }}>{showWorkshop ? 'Revenir au parcours historique' : 'Atelier pêche et décisions'}</button>
        <button type="button" aria-pressed={showArchives} disabled={!reference} onClick={() => {
          clock.pause();
          mobility.clock.pause();
          fishing.clock.pause();
          setShowArchives(value => !value);
          setShowEcology(false);
          setShowWorkshop(false);
          setShowEconomy(false);
        }}>{showArchives ? 'Revenir au parcours historique' : 'Expériences avec renouvellement des poissons'}</button>
        <button type="button" aria-pressed={showEconomy} disabled={!reference} onClick={() => {
          clock.pause();
          mobility.clock.pause();
          fishing.clock.pause();
          setShowArchives(true);
          setShowEcology(false);
          setShowWorkshop(false);
          setShowEconomy(value => !value);
        }}>Économie de la pêche</button>
      </div>
      {showEcology && reference && <GuiersEcologyWorkspace reference={reference} links={links} sig={sig} reserves={reserves} ports={ports} campaign={campaign}
        pressureOpen={pressureOpen} />}
      {showArchives && reference && <GuiersArchiveWorkspace reference={reference} links={links} economyOpen={showEconomy} sig={sig} ports={ports} />}
      {workshopVisited && reference && <div hidden={!showWorkshop}>
        <GuiersWorkshop reference={reference} links={links} sig={sig} ports={ports} archivesOnly={archivesOnly} />
      </div>}
      {showWorkshop && !reference && <p role={referenceError ? 'alert' : 'status'}>
        {referenceError ?? 'Chargement de la géographie de référence…'}
      </p>}
      <div hidden={showArchives || showWorkshop || showEcology}>
      <header className={styles.header}>
        <div>
          <h1>{coupled ? 'Croissance – Diffusion – Pêcherie' : 'Diffusion dans le lac de Guiers'}</h1>
          <p>{coupled ? 'Biomasse, activités de pêche et captures dans une même simulation.' :
            'Biomasse et densité simulées sur le maillage historique du lac de Guiers.'}</p>
          {!archivesOnly && <Link href="/guiers-natif?resolution=H-500">Résolution du modèle écologique</Link>}
        </div>
        {!coupled && !archivesOnly && <div className={styles.runControls} aria-label="Exécution">
          <label>Horizon de simulation (jours)
            <input type="number" min={1} max={guiersReferenceHorizon} step={1} required value={horizon}
              onChange={event => setHorizon(event.target.value)} />
          </label>
          <label>Pas d’observation écologique (jours)
            <select disabled={collectFlux || pendingStep !== undefined} value={requestedStep}
              onChange={event => setStep(Number(event.target.value) as GuiersStep)}>
              {[1, 0.5, 0.1].map(value => <option key={value} value={value}>{String(value).replace('.', ',')}
                {horizonValid ? ` · ${Math.round(Number(horizon) / value) + 1} dates` : ''}</option>)}
            </select>
          </label>
          <label className={styles.fluxCheckbox}>
            <input type="checkbox" checked={collectFlux} disabled={!links || pendingStep !== undefined}
              onChange={event => setCollectFlux(event.target.checked)} /> Collecter les flux de biomasse
          </label>
          <button type="button" className={graph.primary} disabled={!reference || !horizonValid || pendingStep !== undefined}
            onClick={() => void simulate()}>Simuler</button>
          {pendingStep !== undefined && <button type="button" onClick={cancel} disabled={cancelled}>Annuler</button>}
        </div>}
      </header>
      {referenceError && <div className={graph.notice} role="alert">
        <p>{referenceError}</p>
        <button type="button" onClick={() => { setReferenceError(undefined); setAttempt(attempt + 1); }}>Recharger la carte</button>
      </div>}
      {!referenceError && !reference && <p role="status">Chargement de la géographie de référence…</p>}
      {linksError && <p className={graph.notice} role="alert">Interfaces géographiques indisponibles. {linksError}</p>}
      {scenarioError && <p role="alert">{scenarioError}</p>}
      <label className={styles.boundaries}>
        <input type="checkbox" checked={coupled} disabled={!reference || archivesOnly} onChange={event => {
          clock.pause();
          mobility.clock.pause();
          fishing.clock.pause();
          setCoupled(event.target.checked);
        }} /> Diffusion et pêche couplées
      </label>
      {reference && coupled && <GuiersCoupledWorkspace reference={reference} links={links} sig={sig} reserves={reserves} ports={ports} campaign={campaign} />}
      {!coupled && <>
      {reference && !archivesOnly && !showEcology && !showArchives && !showWorkshop &&
        <GuiersCampaignPanel draft={campaign} assets={fishing.assets} reference={reference} ports={ports} reserves={reserves} sig={sig}
          target={{ mode: 'fishing' }} initiallyOpen={campaignOpen} onResult={(run, preview) => {
            if (run.mode === 'fishing') {
              fishing.setCampaignGear({ runId: run.result.runId, preview });
              fishing.displayCampaign(run.result);
            }
          }} />}
      {!horizonValid && <p role="alert">Saisissez un horizon entier de 1 à {guiersReferenceHorizon} jours.</p>}
      {runError && <p className={graph.notice} role="alert">Simulation indisponible. {runError}
        {run && ' Le dernier résultat valide reste affiché.'}</p>}
      {pendingStep !== undefined && !cancelled && <p role="status">Calcul en cours · pas de {String(pendingStep).replace('.', ',')} jour…</p>}
      {stale && <p role="status">Résultat précédent sur {run.result.endDay} jours. Relancez la simulation pour appliquer la configuration modifiée.</p>}
      {cancelled && <p role="status">Simulation annulée.</p>}
      {reference && <SpatialFullscreen exclusive active label="Espace de simulation" className={styles.fullWorkspace}
        toolbarClassName={styles.fullscreenToolbar}>
        <GuiersIndicators reference={reference} frame={frame} />
        <SpatialFullscreen exclusive active label="Carte" className={`${styles.fullMap} ${styles.nativeProjection}`} toolbarClassName={styles.fullscreenToolbar}>
        {run && <PlaybackPanel clock={clock} result={run.result} speed={speed} onSpeed={setSpeed} grid={{ days: run.days, index }} />}
        <label className={styles.boundaries}>
          <input type="checkbox" checked={mobility.visible} disabled={archivesOnly} onChange={event => mobility.show(event.target.checked)} />
          Pirogues et déplacements
        </label>
        {mobility.visible && <GuiersMobilityControls mobility={mobility} ecologicalDay={run?.days[index]} ports={ports.items} />}
        <label className={styles.boundaries}>
          <input type="checkbox" checked={fishing.visible} disabled={archivesOnly} onChange={event => fishing.show(event.target.checked)} />
          Activités de pêche et filets
        </label>
        {fishing.visible && <GuiersFishingControls fishing={fishing} ecologicalDay={run?.days[index]} ports={ports.items}
          alignEcology={() => clock.seek(fishing.clock.day)} />}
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
              <label className={styles.boundaries}>
                <input type="checkbox" checked={showFlux} disabled={!flux} onChange={event => setShowFlux(event.target.checked)} /> Flux de biomasse
              </label>
              {mobility.visible && <label className={styles.boundaries}>
                <input type="checkbox" checked={mobility.showNetwork} disabled={!mobility.network}
                  onChange={event => mobility.setShowNetwork(event.target.checked)} /> Graphe de navigation
              </label>}
              {fishing.visible && <FishingMapTools fishing={fishing} />}
            </div>
            {fishing.visible && <FishingFleetControls fishing={fishing} />}
            <GuiersSigControls sig={sig} view={sigView} ready={Boolean(reference)} />
            <GuiersPortEditor ports={ports} sig={sigView.active} graph={mobility.network} open={portsOpen} setOpen={open => {
              setPortsOpen(open);
              if (!open && ports.placing) ports.cancel();
            }} />
            <GuiersReserveControls editor={reserves} view={reserveView} reference={reference} hasResult={Boolean(observedActivity)} />
            {ports.placing && reserves.draft && <p role="status">Sélection des cellules de réserve suspendue pendant le placement du port.</p>}
            {showFlux && flux && <div className={styles.fluxTools}>
              <label>Interfaces affichées
                <select value={cellOnly ? 'cell' : 'all'} onChange={event => setCellOnly(event.target.value === 'cell')}>
                  <option value="all">Tout le lac</option>
                  <option value="cell" disabled={!selected}>Cellule sélectionnée</option>
                </select>
              </label>
              <label>Seuil visuel (kg/j)
                <input type="number" min={0} step="any" value={threshold}
                  onChange={event => setThreshold(Math.max(0, Number(event.target.value) || 0))} />
              </label>
              <label className={styles.boundaries}>
                <input type="checkbox" checked={hideSmall} onChange={event => setHideSmall(event.target.checked)} />
                Masquer les flux nuls ou sous le seuil
              </label>
            </div>}
            <GeoAtlasMap features={mapFeatures} selected={selectedId}
              portPlacement={ports.placing ? { place: ports.place, cancel: ports.cancel } : undefined}
              onSelect={id => { setSelectedId(id); setSelectedExchange(undefined); reserves.toggleCell(id, reference); }} simulation={{
              cells: reference.cells, showBoundaries: boundaries, focus: ports.focus ?? (sigView.active && sig.focus) ?? focus,
              geography: sigView.geography, geographyRestricted: sigView.restricted,
              ports: { ...portMapLayer(ports, true), onSelect: id => { ports.select(id); setPortsOpen(true); } },
              reserves: reserveMapLayer(reserves, reserveView, reserveDay ?? clock.day),
              fill: id => fishing.visible && fishing.mode !== 'ecology'
                ? fishingFill(fishing, reference.byId.get(id)!)
                : guiersColor(run?.cells.get(id)?.[variable][index], run?.scales[variable], variable),
              overlay: mobility.visible || fishing.visible ? (project, zoom, unit) => <>
                {mobility.visible && <GuiersMobilityOverlay mobility={mobility} project={project} zoom={zoom} />}
                {fishing.visible && <GuiersFishingOverlay fishing={fishing} project={project} zoom={zoom} unit={unit} />}
              </> : undefined,
              exchanges: flux && {
                links: flux.links, selected: selectedExchange, onSelect: setSelectedExchange,
                style: id => {
                  if (!showFlux) return;
                  const item = flux.exchanges.get(id);
                  const value = item?.values[index];
                  if (id !== selectedExchange) {
                    if (cellOnly && selected && item?.link.sourceId !== selected.id && item?.link.targetId !== selected.id) return;
                    if (hideSmall && value !== undefined && (value === 0 || Math.abs(value) < threshold)) return;
                  }
                  return fluxStyle(value, flux.maxMagnitude);
                },
              },
            }} />
            {fishing.visible && fishing.mode !== 'ecology' ? <FishingLegend fishing={fishing} />
              : <GuiersLegend variable={variable} scale={run?.scales[variable]} />}
            <div className={styles.geographyLegends}>
              <GuiersSigLegend sig={sig} view={sigView} />
              <GuiersPortLegend ports={ports} />
            </div>
            {fishing.visible && fishing.result && <p className={mobilityStyles.legend}>
              Itinéraires de pêche en tirets bleus · filets immergés en cyan · lieux de pêche en carrés.
            </p>}
            {mobility.visible && mobility.result && <p className={mobilityStyles.legend}>
              Itinéraire prévu en tirets ocre · distance parcourue en vert · destinations en losange.
            </p>}
            {showFlux && flux && <GuiersFluxLegend flux={flux} index={index} threshold={threshold} />}
          </section>
          <aside className={graph.panel} aria-label="Inspection de la carte">
            <GuiersSigInspection sig={{ ...sig, locateVillage: village => { ports.clearFocus(); sig.locateVillage(village); } }} view={sigView} />
            <GuiersReserveReadings editor={reserves} view={reserveView} reference={reference}
              day={reserveDay ?? clock.day} cell={selectedId} />
            {mobility.visible && <GuiersMobilityReading mobility={mobility} />}
            {fishing.visible && <GuiersFishingReading fishing={fishing} locate={id => locate(reference.byId.get(id)!)} />}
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
            {flux && <label className={styles.exchangeSearch}>Identifiant d’interface
              <select value={selectedExchange ?? ''} onChange={event => setSelectedExchange(event.target.value || undefined)}>
                <option value="">Choisir une interface</option>
                {flux.links.map(link => <option key={link.id} value={link.id}>{link.id} · {link.sourceId} / {link.targetId}</option>)}
              </select>
            </label>}
            {run && exchange && <ExchangeReading exchange={exchange} run={run} index={index}
              onLocate={id => locate(reference.byId.get(id)!)} onClose={() => setSelectedExchange(undefined)} />}
            {selected ? <CellReading cell={selected} run={run} index={index} onLocate={locate}
              reference={reference} onExchange={setSelectedExchange} />
              : !exchange && <p className={graph.note}>Sélectionnez une cellule sur la carte ou recherchez son identifiant.</p>}
            {selected && fishing.visible && <CellFishingReading fishing={fishing} cell={selected} />}
            {selected && <GuiersCellTypha id={selected.id} view={sigView} />}
          </aside>
        </div>
        </SpatialFullscreen>
        <GuiersProvenance run={run} frame={frame} />
      </SpatialFullscreen>}
      </>}
      </div>
    </div>
  </main>;
}
