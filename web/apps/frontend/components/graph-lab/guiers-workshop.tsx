'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { errorText, requestApiJson } from '@/lib/api/client';
import { adjacentDates } from '@/lib/graph-lab/atelier-time';
import { coupledCellValue, coupledMapScales, coupledTimeline } from '@/lib/graph-lab/guiers-coupled-display';
import { guiersColor, guiersDateLabel } from '@/lib/graph-lab/guiers-display';
import { fluxStyle, type GuiersLink } from '@/lib/graph-lab/guiers-flux';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import { exportWorkshop, importWorkshop, indexWorkshopResult } from '@/lib/graph-lab/guiers-workshop';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import { coupledFrameAt } from '../../../../packages/contracts/guiers-coupled';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import navigation from '../../../../packages/contracts/guiers-navigation.json';
import { reserveState } from '../../../../packages/contracts/guiers-reserves';
import type { SpatialFishingEconomy } from '../../../../packages/contracts/guiers-spatial-choice';
import { modelDescriptions, policyDescriptions, readWorkshopRequest, workshopAccounts, workshopProfiles, workshopVariants,
  workshopEndpoint, workshopVariant, type WorkshopRequest, type WorkshopResult } from '../../../../packages/contracts/guiers-workshop';
import { GuiersFishingOverlay } from './guiers-fishing';
import { GuiersLegend } from './guiers-native-readings';
import { guiersSigView, GuiersSigControls, GuiersSigLegend, type SigState } from './guiers-native-sig';
import { GuiersPortLayers, GuiersPortLegend, portMapLayer, type PortsState } from './guiers-ports';
import { GuiersValue } from './guiers-value';
import { WorkshopComparison, WorkshopFisher, WorkshopTrace } from './guiers-workshop-readings';
import { PlaybackControls } from './playback-controls';
import graph from './graph-lab.module.css';
import styles from './guiers-workshop.module.css';

const network = navigation as unknown as NavigationGraph;
const edges = new Map(network.edges.map(edge => [edge.id, edge]));
const sites = new Map(network.sites.map(site => [site.id, site]));
const nodes = new Map(network.nodes.map(node => [node.id, node.coordinates]));
const archiveLabels: Record<string, string> = {
  '9b-2': 'Choix de la zone', '9b-3': 'Apprentissage', '9b-4': 'Simulation anticipative',
  '10a': 'Anticipation M0–M1', '10b': 'Redistribution', '10b-p': 'Persistance',
  '10c': 'Deux pêcheurs', '10d': 'Changement de représentation',
};
const economicFields = [
  ['initialCash', 'Argent avant le départ (FCFA)'],
  ['fishPrice', 'Prix du poisson (FCFA/kg)'],
  ['fuelPrice', 'Prix du carburant (FCFA/L)'],
  ['otherPerTrip', 'Autres dépenses par départ (FCFA)'],
  ['soldFraction', 'Part des poissons vendue (%)'],
] as const;

function EconomyForm({ accounts, onChange }: {
  accounts: SpatialFishingEconomy[]; onChange: (accounts: SpatialFishingEconomy[]) => void;
}) {
  function update(i: number, values: Partial<SpatialFishingEconomy>) {
    onChange(accounts.map((account, j) => j === i ? { ...account, ...values } : account));
  }
  return accounts.map((account, i) => <fieldset key={i} className={styles.fields}>
    <legend>Pêcheur {i + 1}</legend>
    {economicFields.map(([key, label]) => <label key={key}>{label}<input type="number" min="0" max={key === 'soldFraction' ? 100 : 1e9}
      value={Number.isNaN(account[key]) ? '' : key === 'soldFraction' ? account[key] * 100 : account[key]} step="any" required
      onChange={event => update(i, { [key]: key === 'soldFraction' ? event.target.valueAsNumber / 100 : event.target.valueAsNumber })} /></label>)}
    <label>Calcul du carburant
      <select value={account.fuel.mode} onChange={event => update(i, {
        fuel: { ...account.fuel, mode: event.target.value === 'duration' ? 'duration' : 'distance' },
      })}><option value="distance">Par distance</option><option value="duration">Par durée</option></select>
    </label>
    <label>Consommation ({account.fuel.mode === 'distance' ? 'L/km' : 'L/h'})
      <input type="number" min="0" max="1000" step="any" required value={Number.isNaN(account.fuel.rate) ? '' : account.fuel.rate}
        onChange={event => update(i, { fuel: { ...account.fuel, rate: event.target.valueAsNumber } })} />
    </label>
  </fieldset>);
}

export function GuiersWorkshop({ reference, links, sig, ports, archivesOnly }: {
  reference: GuiersReference; links: GuiersLink[] | undefined; sig: SigState; ports: PortsState; archivesOnly: boolean;
}) {
  const [scientific, setScientific] = useState(false);
  const [variant, setVariant] = useState('zone-P2');
  const [accounts, setAccounts] = useState<SpatialFishingEconomy[]>();
  const [runner, setRunner] = useState<string>();
  const [availability, setAvailability] = useState('Vérification du moteur 10D…');
  const [diagnostic, setDiagnostic] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [archives, setArchives] = useState<string[]>([]);
  const [collectiveArchive, setCollectiveArchive] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WorkshopResult>();
  const [baseline, setBaseline] = useState<WorkshopResult>();
  const [actor, setActor] = useState(0);
  const [webMs, setWebMs] = useState<number>();
  const [speed, setSpeed] = useState(1);
  const [flux, setFlux] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [consultation, setConsultation] = useState<number>();
  const [selected, setSelected] = useState<string>();
  const [selectedNetId, selectNet] = useState<string>();
  const [selectedBoatId, selectBoat] = useState<string>();
  const [exchangeId, selectExchange] = useState<string>();
  const pending = useRef<AbortController | null>(null);
  const current = workshopVariant(variant)!;
  const policy = (Object.keys(policyDescriptions) as (keyof typeof policyDescriptions)[])
    .find(policy => variant.includes('-' + policy));
  const physical = result?.physical;
  const stale = result && (result.request.variant !== variant ||
    JSON.stringify(result.request.accounts) !== JSON.stringify(accounts));
  const guides = guiersSigView(sig, presentation);
  const clock = usePlayback(0, physical?.activity.endDay ?? 0, speed);
  const frame = physical ? coupledFrameAt(physical.series.dates, clock.day) : 0;
  const interval = consultation ?? (presentation ? 1 : 0);
  const dates = useMemo(() => physical ? [...new Set([
    ...coupledTimeline(physical, interval).dates,
    ...(result?.choice?.decisions ?? result?.departure?.decisions ?? []).map(row => row.day)
      .filter(day => day >= 0 && day <= physical.activity.endDay),
  ])].sort((a, b) => a - b) : [], [physical, result, interval]);
  const { previous: prev, next } = adjacentDates(dates, clock.day);
  const index = useMemo(() => new Map(physical?.cells.map((cell, i) => [cell.id, i])), [physical]);
  const edgeIndex = useMemo(() => new Map(physical?.edges.map((edge, i) => [edge.id, i])), [physical]);
  const scales = useMemo(() => coupledMapScales(physical ? [physical] : []), [physical]);
  const geometries = useMemo(() => new Map(physical?.activity.geometries.map(item => [item.id, item])), [physical]);
  const selectedCell = selected === undefined ? undefined : index.get(selected);
  const selectedExchange = exchangeId === undefined ? undefined : edgeIndex.get(exchangeId);
  const observedActivity = useMemo(() => physical && ({ ...physical.activity, runId: physical.runId }), [physical]);
  const reserves = result?.inputs.reserves?.reserves.map(row => ({
    id: row.id, name: row.name, cells: row.cellIds, state: reserveState(row, clock.day), pattern: row.pattern, selected: false,
  }));
  const model = result?.inputs.choice?.anticipation;

  useEffect(() => {
    if (archivesOnly) return;
    const controller = new AbortController();
    requestApiJson(`${workshopEndpoint}/status`, { signal: controller.signal })
      .then(payload => {
        const status = payload as { runner?: { sha256?: string } };
        if (!status.runner?.sha256 || !/^[a-f0-9]{64}$/.test(status.runner.sha256)) throw new Error('Identification du binaire absente.');
        setRunner(status.runner.sha256);
        setAvailability('Moteur local 10D vérifié.');
        setDiagnostic(undefined);
      }).catch(failure => {
        if (!controller.signal.aborted) {
          setAvailability('Moteur local indisponible. Les fichiers d’archive peuvent être consultés.');
          setDiagnostic(errorText(failure));
        }
      });
    return () => controller.abort();
  }, [archivesOnly, attempt]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/guiers-atelier-archives/index.json', { signal: controller.signal })
      .then(response => response.ok ? response.json() : {})
      .then((manifest: { maps?: unknown; collective?: unknown }) => {
        if (Array.isArray(manifest.maps))
          setArchives(manifest.maps.filter((id): id is string => typeof id === 'string' && Object.hasOwn(archiveLabels, id)));
        setCollectiveArchive(manifest.collective === true);
      }).catch(() => undefined);
    return () => controller.abort();
  }, []);
  useEffect(() => () => pending.current?.abort(), []);

  function select(id: string) {
    setVariant(id);
    setAccounts(undefined);
    setError(undefined);
  }
  function display(value: WorkshopResult) {
    setResult(value);
    setActor(0);
    selectBoat(undefined);
    selectNet(undefined);
    clock.seek(0);
  }
  async function run() {
    if (!runner || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    clock.pause();
    setBusy(true);
    setError(undefined);
    setWebMs(undefined);
    const started = performance.now();
    try {
      const request = readWorkshopRequest({ schemaVersion: 1, variant, ...(accounts ? { accounts } : {}) });
      const raw = await requestApiJson('/api/v2/guiers-atelier/run', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(50_000)]),
      });
      if (controller.signal.aborted) return;
      const value = indexWorkshopResult(raw, reference, network);
      const serviceMs = value.timing?.serviceMs;
      if (value.source !== 'live' || value.runner.sha256 !== runner || value.request.variant !== request.variant ||
          typeof serviceMs !== 'number' || !Number.isFinite(serviceMs))
        throw new Error('La réponse ne correspond pas à la configuration et au moteur demandés.');
      display(value);
      const received = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!controller.signal.aborted) setWebMs(Math.max(0, received - started - serviceMs) + performance.now() - received);
      }));
    } catch (failure) {
      if (!controller.signal.aborted) setError(errorText(failure));
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  async function download(result?: WorkshopResult) {
    try {
      const request: WorkshopRequest = result?.request ??
        readWorkshopRequest({ schemaVersion: 1, variant, ...(accounts ? { accounts } : {}) });
      const data = await exportWorkshop({ request, ...(result ? { result } : {}) });
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'guiers-10f-' + request.variant + (result ? '-resultat' : '-configuration') + '.json';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) { setError(errorText(failure)); }
  }
  async function load(file: Blob, source: 'imported' | 'archive' = 'imported') {
    setError(undefined);
    try {
      const { request, result: imported } = await importWorkshop(file);
      const value = imported === undefined ? undefined : indexWorkshopResult(imported, reference, network);
      if (value && JSON.stringify(value.request) !== JSON.stringify(request))
        throw new Error('Les paramètres du paquet et ceux du résultat diffèrent.');
      setVariant(request.variant);
      setAccounts(request.accounts);
      if (value) {
        display({ ...value, source });
        setWebMs(undefined);
      }
    } catch (failure) { setError(errorText(failure)); }
  }

  async function loadCollectiveArchive() {
    try {
      const response = await fetch('/guiers-atelier-archives/collectif-10c.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('Archive 10C indisponible.');
      await load(await response.blob(), 'archive');
    } catch (failure) { setError(errorText(failure)); }
  }

  return <section className={styles.workshop} aria-label="Atelier pêche et décisions">
    <header className={styles.heading}>
      <div><h1>Atelier pêche et décisions</h1><p>Lac de Guiers · Données expérimentales synthétiques · Diffusion sans croissance</p></div>
      <div role="group" aria-label="Mode de consultation" className={styles.actions}>
        <button type="button" aria-pressed={!scientific} onClick={() => setScientific(false)}>Pêcheur</button>
        <button type="button" aria-pressed={scientific} onClick={() => setScientific(true)}>Scientifique</button>
      </div>
    </header>
    <form className={styles.settings} onSubmit={event => { event.preventDefault(); void run(); }}>
      <fieldset disabled={busy}>
        <legend>Expérience</legend>
        <div className={styles.fields}>
          <label>Profil<select value={current.profile.id} onChange={event => {
            const profile = event.target.value;
            const entry = workshopVariants.find(item => item.profile === profile);
            if (entry) select(entry.id);
          }}>{workshopProfiles.map(profile => <option value={profile.id} key={profile.id}>{profile.title}</option>)}</select></label>
          <label>Variante<select value={variant} onChange={event => select(event.target.value)}>
            {workshopVariants.filter(item => item.profile === current.profile.id).map(item =>
              <option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
        </div>
        <p>{current.profile.actors === 1 ? '1 pêcheur' : '2 pêcheurs'} · {current.profile.limit}</p>
        {policy && <p>{policyDescriptions[policy]}</p>}
        {current.profile.id === 'collectif' && <p>Budget natif de 30 s. {archives.includes('10c') &&
          <a href="/guiers-atelier-archives/carte-10c.html">Consulter la campagne collective archivée</a>}</p>}
        {current.profile.id === 'collectif' && collectiveArchive &&
          <button type="button" onClick={() => void loadCollectiveArchive()}>Afficher le résultat historique 10C</button>}
        <p>Paramètres historiques de {current.profile.source}. Vous pouvez choisir une variante ou modifier les conditions économiques.</p>
        <details><summary>Conditions économiques</summary>
          <EconomyForm accounts={accounts ?? workshopAccounts(variant)} onChange={setAccounts} />
          {accounts && <div className={styles.actions}>
            <p>Économie modifiée · scénario exploratoire.</p>
            <button type="button" onClick={() => setAccounts(undefined)}>Rétablir les tarifs historiques</button>
          </div>}
        </details>
      </fieldset>
      <div className={styles.actions}>
        {runner && !archivesOnly && <button className={graph.primary} type="submit" disabled={busy}>Lancer la simulation</button>}
        {busy && <button type="button" onClick={() => { pending.current?.abort(); setError('Simulation annulée.'); }}>Annuler</button>}
        {!runner && diagnostic && <button type="button" onClick={() => { setDiagnostic(undefined); setAvailability('Vérification du moteur…'); setAttempt(attempt + 1); }}>
          Vérifier le moteur</button>}
        <button type="button" disabled={busy} onClick={() => void download()}>Exporter la configuration</button>
        <label>Recharger un paquet 10F<input type="file" accept="application/json,.json" disabled={busy} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void load(file);
        }} /></label>
      </div>
      <p role="status">{busy ? 'Simulation native en cours…' : archivesOnly ? 'Consultation locale des archives' : availability}</p>
      {stale && <p role="status">Le résultat affiché correspond à la configuration précédente. Relancez la simulation pour appliquer vos modifications.</p>}
      {scientific && diagnostic && <p>{diagnostic}</p>}
      {error && <p className={graph.notice} role="alert">{error}{result && ' Le dernier résultat valide reste affiché.'}</p>}
    </form>
    {archives.length > 0 && <details className={styles.settings}><summary>Cartes autonomes des expériences historiques</summary>
      <ul>{archives.map(id => <li key={id}><a href={'/guiers-atelier-archives/carte-' + id + '.html'}>
        {archiveLabels[id]} · {id.toUpperCase()}</a></li>)}</ul>
    </details>}

    <SpatialFullscreen exclusive active label="Carte de l’atelier" className={styles.map} toolbarClassName={styles.actions}>
      <header className={styles.heading}>
        <div><h2>Carte du lac</h2><p>Poissons libres et activités de pêche observées</p></div>
        <button type="button" aria-pressed={presentation} onClick={() => setPresentation(!presentation)}>Vue projection</button>
      </header>
      {physical && <PlaybackControls label="Lecteur de l’atelier" clock={clock} end={physical.activity.endDay} dates={dates}
        speed={speed} nominal={1} onSpeed={setSpeed} play="Lire" className={styles.settings} toolbarClassName={styles.actions}>
      <label>Intervalle de consultation <select value={interval} onChange={event => setConsultation(Number(event.target.value))}>
        <option value={0}>Toutes les observations natives</option>
        {[1, 2, 5, 7, 10, 30].map(days => <option key={days} value={days}>{days} j</option>)}
      </select></label>
      {interval > 0 && <small> La navigation par date conserve les événements et les bornes. Le calcul conserve son pas d’observation.</small>}
      <p>Croissance désactivée · Diffusion activée · Pêcherie {physical.activity.nets.length > 0 ? 'activée' : 'désactivée'}</p>
      <label className={styles.timeline}>Temps simulé <strong>{guiersDateLabel(clock.day, [prev, next])}</strong>
        <input type="range" min="0" max={physical.activity.endDay} step="any" value={clock.day}
          aria-label="Temps simulé" onChange={event => clock.seek(event.target.valueAsNumber)} />
      </label>
      <div className={styles.actions}>
        <span>Poissons libres <GuiersValue value={physical.series.mass[frame * 3]} unit="kg" /></span>
        <span>Poissons récupérés <GuiersValue value={physical.recovery?.series.mass[frame * 3 + 1]} unit="kg" /></span>
        <span>Relevé du {guiersDateLabel(physical.series.dates[frame]!, [])}</span>
        {reserves?.some(row => row.state === 'active') && <strong>Fermeture active</strong>}
      </div>
      {(result?.choice?.decisions ?? []).filter(row => row.day === clock.day)
        .map(row => <p key={row.id}>{row.anticipation?.fallback ? 'Échec de prévision' : row.selected === 'stay' ? 'Maintien à la base' : 'Départ vers la zone ' + row.selected}
          {' · '}{scientific ? row.accountId : 'Pêcheur ' + (physical.activity.boats.findIndex(boat => 'compte/' + boat.id === row.accountId) + 1)}</p>)}
      </PlaybackControls>}
      <div className={presentation ? styles.projection : styles.mapBody}>
        <div className={styles.actions}>
          <label><input type="checkbox" checked={flux} disabled={!physical || !links} onChange={event => setFlux(event.target.checked)} /> Flux de poissons</label>
          {scientific && <GuiersSigControls sig={sig} view={guides} ready />}
          <GuiersPortLayers ports={ports} />
        </div>
        <GeoAtlasMap features={[]} {...(selected ? { selected } : {})} onSelect={setSelected} simulation={{
          cells: reference.cells, showBoundaries: true, focus: guides.active ? sig.focus : undefined,
          geography: guides.geography, geographyRestricted: guides.restricted, reserves,
          ports: portMapLayer(ports),
          fill: id => {
            const cell = index.get(id);
            return physical && cell !== undefined ? guiersColor(coupledCellValue(physical, frame, cell, 1), scales.scales.density, 'density') : undefined;
          },
          overlay: (project, zoom) => <GuiersFishingOverlay project={project} zoom={zoom} technical={scientific} elapsedOnly
            fishing={{ result: observedActivity, geometries, edges, nodes, sites, clock, selectedNetId, selectNet, selectedBoatId, selectBoat }} />,
          exchanges: flux && links && physical ? { links, selected: exchangeId, onSelect: selectExchange, style: id => {
            const i = edgeIndex.get(id);
            const value = i === undefined ? undefined : physical.series.flux[frame * physical.edges.length + i];
            return value ? fluxStyle(value, scales.fluxMaximum) : undefined;
          } } : undefined,
        }} />
        <p className={styles.legend}>Teintes rouges · concentration en kg/km² · Traits de navigation parcourus · Filets immergés · Pirogues
          {flux && ' · Flèches de flux en kg/j'}</p>
        {physical && <GuiersLegend variable="density" scale={scales.scales.density} />}
        {scientific && physical && selectedCell !== undefined &&
          <p>{selected} · Biomasse libre <GuiersValue value={coupledCellValue(physical, frame, selectedCell, 0)} unit="kg" /></p>}
        {scientific && physical && selectedExchange !== undefined &&
          <p>{exchangeId} · Flux orienté <GuiersValue value={physical.series.flux[frame * physical.edges.length + selectedExchange]} unit="kg/j" /></p>}
        <GuiersSigLegend sig={sig} view={guides} />
        <GuiersPortLegend ports={ports} />
      </div>
    </SpatialFullscreen>
    {result && <>
      <div className={styles.settings}>
        <h2>{workshopVariant(result.request.variant)?.profile.title}</h2>
        <p>{result.source === 'live' ? 'Simulation native en direct' :
          result.source === 'archive' ? 'Résultat archivé · Runner historique 10C' : 'Résultat importé'} · {workshopVariant(result.request.variant)?.label}
          {result.request.accounts && ' · Conditions économiques exploratoires'}</p>
        {result.choice?.decisions.some(row => row.anticipation?.fallback) && <p role="alert">Résultat avec échecs prospectifs. Les fiches indiquent les occasions concernées.</p>}
        <div className={styles.actions}>
          <button type="button" onClick={() => void download(result)}>Exporter configuration et résultat</button>
          <button type="button" onClick={() => setBaseline(result)}>Conserver comme référence</button>
          {baseline && <button type="button" onClick={() => setBaseline(undefined)}>Retirer la référence</button>}
          {physical && physical.activity.boats.length > 1 && <label>Fiche du pêcheur<select value={actor}
            onChange={event => { const i = Number(event.target.value); setActor(i); selectBoat(physical.activity.boats[i]?.id); }}>
            {physical.activity.boats.map((boat, i) => <option key={boat.id} value={i}>Pêcheur {i + 1}</option>)}
          </select></label>}
        </div>
        {scientific && <>
          <p>Moteur <GuiersValue value={result.timing.nativeMs / 1000} unit="s" />
            {result.timing.serviceMs !== undefined && <> · Service local <GuiersValue value={result.timing.serviceMs / 1000} unit="s" /></>}
            {webMs !== undefined && <> · Restitution Web <GuiersValue value={webMs / 1000} unit="s" /></>}</p>
          <p>{result.choice?.provenance ?? result.departure?.provenance ?? result.physical.provenance.observations}
            {' · '}{result.choice?.anticipation?.provenance}</p>
          {model?.modelSelection && <p>Modèle initial {model.modelSelection.initialModel}. Après deux observations communes, garder le modèle courant
            dans la tolérance de 10⁻⁷ kg autour de la meilleure erreur moyenne absolue. En cas de changement, départager dans l’ordre M0, M1, M2. α = 0.</p>}
          {model && <ul>{Object.entries(modelDescriptions).map(([name, description]) => <li key={name}>{name} · {description}</li>)}</ul>}
          <WorkshopTrace key={result.physical.runId} title="Contrats, paramètres, provenance du binaire et diagnostics" value={{
            runner: result.runner, physical: result.physical.provenance, diagnostics: result.physical.diagnostics,
            timing: result.timing, inputs: result.inputs, states: {
              persistence: result.choice?.prospectiveState, selection: result.choice?.modelSelection, memory: result.choice?.knowledge,
            },
          }} />
        </>}
      </div>
      <WorkshopFisher key={result.physical.runId + actor} result={result} actor={actor} scientific={scientific} seek={clock.seek} />
      {baseline && <WorkshopComparison reference={baseline} current={result} scientific={scientific} />}
    </>}
  </section>;
}
