'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { GuiersCellTypha, GuiersSigControls, GuiersSigInspection, GuiersSigLegend, guiersSigView, type SigState } from './guiers-native-sig';
import { GuiersPortLayers, GuiersPortLegend, portMapLayer, type PortsState } from './guiers-ports';
import { ClientError, errorText, requestApiJson } from '@/lib/api/client';
import { adjacentDates, configurationChanged, validHorizon } from '@/lib/graph-lab/atelier-time';
import { coupledCapturesByCell, coupledCellValue, coupledMapScales, coupledTimeline, guiersMeasures } from '@/lib/graph-lab/guiers-coupled-display';
import { formatGuiersNumber, guiersColor, guiersDateLabel, type GuiersMetric } from '@/lib/graph-lab/guiers-display';
import { fluxStyle, type GuiersLink } from '@/lib/graph-lab/guiers-flux';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import type { GeoAtlasFeature } from '../../../../packages/contracts/geo-atlas';
import {
  coupledFrameAt, coupledNetCapture, coupledSampleSteps, experimentalBetaKmPerDay,
  type CoupledRequest, type CoupledResult,
} from '../../../../packages/contracts/guiers-coupled';
import { effortAt, fishingLimits, fishingPresets, makeFishingPreset, netAt, type FishingCatalog } from '../../../../packages/contracts/guiers-fishing';
import { effectivePressureAt, type ReserveConflict } from '../../../../packages/contracts/guiers-reserves';
import {
  GuiersReserveConflict, GuiersReserveControls, GuiersReserveReadings, reserveMapLayer, useReserveView, type Reserves,
} from './guiers-reserves';
import { FishingFleetControls, GuiersFishingOverlay, GuiersFishingReading, useGuiersFishing } from './guiers-fishing';
import { GuiersCampaignPanel, type CampaignDraft } from './guiers-campaign';
import { GuiersReserveComparison } from './guiers-reserve-comparison';
import { GuiersCatchCharts } from './guiers-recovery';
import { GuiersLegend } from './guiers-native-readings';
import { GuiersValue } from './guiers-value';
import { economicTraceFromCoupled } from '../../../../packages/contracts/guiers-economy-trace';
import { GuiersEconomy, workshopEconomy, type EconomyScenario } from './guiers-economy';
import { PlaybackControls } from './playback-controls';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';

const presets = ['S0', 'S1', 'S2'] as const;
const scenarios = { ...fishingPresets, manual: 'Sortie programmée vers Z1 ou Z2', rest: 'Repos de la flotte' };
const scenarioNames = { ...scenarios, baseline: 'Même programme · sans réserve', campaign: 'Campagne personnalisée' };
type Scenario = keyof typeof scenarios;
type ScenarioResult = keyof typeof scenarioNames;
const metricIndex = { biomass: 0, density: 1, effort: 2, harvest: 3 } as const;
const metrics = Object.keys(guiersMeasures) as GuiersMetric[];
const defaultHorizon = 7;
const layers = {
  boundaries: 'Limites des cellules', flux: 'Flux de biomasse', network: 'Graphe de navigation',
  routes: 'Itinéraires', boats: 'Pirogues', nets: 'Filets',
};
const layerKeys = Object.keys(layers) as (keyof typeof layers)[];
const features: GeoAtlasFeature[] = [];

function CoupledEconomy({ result, title, day, seek, scientific }: {
  result: CoupledResult; title: string; day: number; seek: (day: number) => void; scientific: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [parameters, setParameters] = useState(workshopEconomy);
  const [loaded, setLoaded] = useState<{ result: CoupledResult; scenarios: EconomyScenario[] }>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!open || !result.recovery) return;
    let cancelled = false;
    async function prepare() {
      const bytes = new TextEncoder().encode(JSON.stringify(result));
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      if (cancelled) return;
      const sha = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      setLoaded({ result, scenarios: [{ title, trace: economicTraceFromCoupled(result, sha, 'Exécution 8C.2'),
        initialKg: result.series.mass[0]!, series: { ...result.series, recovery: result.recovery!.series } }] });
    }
    void prepare().catch(cause => { if (!cancelled) setError(errorText(cause)); });
    return () => { cancelled = true; };
  }, [open, result, title]);
  return <details className={styles.coupledScience} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Économie de cette simulation</summary>
    {open && (error ? <p role="alert">{error}</p> : loaded?.result === result ?
      <GuiersEconomy scenarios={loaded.scenarios} selected={result.runId} day={Math.min(day, result.activity.endDay)}
        scientific={scientific} parameters={parameters} setParameters={setParameters} seek={seek} /> :
      <p role="status">Préparation de la trace économique…</p>)}
  </details>;
}

export function indexGuiersCoupledResult(reference: GuiersReference, input: unknown): CoupledResult {
  const result = input as CoupledResult;
  const { cells, edges, shares, series, activity } = result ?? {};
  const count = series?.dates?.length;
  if (result?.kind !== 'guiers-coupled' || typeof result.runId !== 'string' || !count ||
      result.provenance.observations !== 'native-qss3-after-physical-closure' ||
      cells?.length !== reference.cells.length || cells.some(cell => reference.byId.get(cell.id)?.areaKm2 !== cell.areaKm2) ||
      new Set(cells.map(cell => cell.id)).size !== cells.length ||
      series.cells.length !== 6 * cells.length * count || series.flux.length !== edges.length * count ||
      series.shares.length !== 3 * shares.length * count || series.mass.length !== 3 * count ||
      ![series.dates, series.cells, series.flux, series.shares, series.mass].every(values => values.every(Number.isFinite)) ||
      series.dates[0] !== 0 || series.dates.at(-1) !== activity.endDay ||
      series.dates.some((day, i) => i > 0 && day <= series.dates[i - 1]!))
    throw new Error('Résultat couplé incomplet ou incompatible avec la carte.');
  return result;
}

function comparisonSummary(runs: readonly [ScenarioResult, CoupledResult][], catalog: FishingCatalog) {
  const zones = ['Z1', 'Z2'].map(id => ({
    id, cells: new Set(catalog.geometries.filter(item => item.zoneId === id)
      .flatMap(item => item.portions.map(part => part.cellId))),
  }));
  return runs.map(([preset, result]) => {
    const frame = result.series.dates.length - 1;
    const local = zones.map(zone => {
      const biomass = result.cells.reduce((sum, cell, i) =>
        zone.cells.has(cell.id) ? sum + coupledCellValue(result, frame, i, 0) : sum, 0);
      const capture = result.activity.nets.reduce((sum, net, i) => catalog.geometries
        .some(geometry => geometry.id === net.geometryId && geometry.zoneId === zone.id)
        ? sum + coupledNetCapture(result, frame, i) : sum, 0);
      return { biomass, capture };
    });
    return { preset, local, biomass: result.series.mass[frame * 3]!, capture: result.series.mass[frame * 3 + 1]!,
      activeBoats: result.activity.boats.filter(boat => boat.trips.length > 0).length,
      effort: effortAt(result.activity.effort.lake, result.activity.endDay).cumulativeKmHours };
  });
}

export function GuiersCoupledWorkspace({ reference, links, sig, reserves, ports, campaign }: {
  reference: GuiersReference; links: GuiersLink[] | undefined; sig: SigState; reserves: Reserves; ports: PortsState; campaign: CampaignDraft;
}) {
  const fishing = useGuiersFishing(reference.cells, true);
  const [results, setResults] = useState<[ScenarioResult, CoupledResult][]>([]);
  const [preset, setPreset] = useState<Scenario>('reference');
  const [active, setActive] = useState<ScenarioResult>('reference');
  const [sector, setSector] = useState('G1');
  const [startDay, setStartDay] = useState('0.25');
  const [immersionHours, setImmersionHours] = useState('24');
  const [endDay, setEndDay] = useState(String(defaultHorizon));
  const [step, setStep] = useState<CoupledRequest['sampleStepDay']>();
  const [consultation, setConsultation] = useState<number>();
  const [calculated, setCalculated] = useState<string>();
  const [beta, setBeta] = useState(String(experimentalBetaKmPerDay));
  const [nativeRecovery, setNativeRecovery] = useState(true);
  const [error, setError] = useState<string>();
  const [conflict, setConflict] = useState<ReserveConflict>();
  const [cancelled, setCancelled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [metric, setMetric] = useState<GuiersMetric>('density');
  const [presentation, setPresentation] = useState(false);
  const sigView = guiersSigView(sig, presentation);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<string>();
  const [selectedExchange, setSelectedExchange] = useState<string>();
  const [focus, setFocus] = useState<{ center: GuiersReference['cells'][number]['center']; zoom: number }>();
  const [visible, setVisible] = useState({ boundaries: true, flux: false, network: false, routes: true, boats: true, nets: true });
  const pending = useRef<AbortController | null>(null);
  const result = results.find(([key]) => key === active)?.[1];
  const horizonValid = validHorizon(endDay, 1e-6, fishingLimits.days);
  const sampleStepDay = step ?? (Number(endDay) > 30 ? 1 : 0.25);
  const interval = consultation ?? (presentation ? 1 : 0);
  const draft = JSON.stringify([preset, Number(endDay), sampleStepDay, Number(beta), nativeRecovery,
    reserves.configuration, preset === 'manual' && [sector, Number(startDay), Number(immersionHours)]]);
  const stale = configurationChanged(calculated, draft);
  const reserveView = useReserveView(reserves, result?.activity.reserves?.configuration, Boolean(result));
  const clock = usePlayback(0, result?.activity.endDay ?? 0, 0.2 * speed);
  const timeline = useMemo(() => result && coupledTimeline(result, interval), [result, interval]);
  const frame = result ? coupledFrameAt(result.series.dates, clock.day) : 0;
  const recovery = result?.recovery;
  const index = useMemo(() => new Map(result?.cells.map((cell, i) => [cell.id, i])), [result]);
  const edgeIndex = useMemo(() => new Map(result?.edges.map((edge, i) => [edge.id, i])), [result]);
  const geometries = useMemo(() => new Map(result?.activity.geometries.map(item => [item.id, item])), [result]);
  const netIndex = useMemo(() => new Map(result?.activity.nets.map((item, i) => [item.id, i])), [result]);
  const summary = useMemo(() => fishing.assets && comparisonSummary(results, fishing.assets.catalog),
    [results, fishing.assets]);
  const reserveRuns = useMemo(() => results.map(([key, result]) => ({ key, result, label: scenarioNames[key] })), [results]);
  const { scales, fluxMaximum } = useMemo(() => coupledMapScales(results.map(([, run]) => run)), [results]);
  const captures = useMemo(() => result && coupledCapturesByCell(result, frame), [result, frame]);
  const selectedIndex = selected === undefined ? undefined : index.get(selected);
  const exchangeIndex = selectedExchange === undefined ? undefined : edgeIndex.get(selectedExchange);
  const exchange = exchangeIndex === undefined ? undefined : result?.edges[exchangeIndex];
  const exchangeRate = result && exchangeIndex !== undefined
    ? result.series.flux[frame * result.edges.length + exchangeIndex]! : undefined;
  const activity = useMemo(() => result && { ...result.activity, runId: result.runId }, [result]);
  const overlay = { ...fishing, result: activity, geometries, clock };
  const activeNets = result?.activity.nets.filter(net =>
    netAt(net, clock.day, geometries.get(net.geometryId)!.lengthKm).active).length;
  const netCapture = (netId: string, day: number) => result && netIndex.has(netId)
    ? coupledNetCapture(result, coupledFrameAt(result.series.dates, day), netIndex.get(netId)!) : 0;

  useEffect(() => () => pending.current?.abort(), []);

  function choose(key: ScenarioResult, next: CoupledResult, reset = false) {
    setActive(key);
    if (clock.day > next.activity.endDay) clock.seek(next.activity.endDay);
    reserveView.setPreview(false);
    if (reset || !next.activity.nets.some(net => net.id === fishing.selectedNetId)) fishing.selectNet(next.activity.nets[0]?.id);
    if (reset || !next.activity.boats.some(boat => boat.id === fishing.selectedBoatId)) fishing.selectBoat(next.activity.boats[0]?.id);
  }

  async function simulate(keys: readonly Exclude<ScenarioResult, 'campaign'>[]) {
    if (pending.current || !fishing.assets || reserves.draft || !horizonValid) return;
    const catalog = fishing.assets.catalog;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(undefined);
    setConflict(undefined);
    setCancelled(false);
    clock.pause();
    const updates: [ScenarioResult, CoupledResult][] = [];
    try {
      for (const key of keys) {
        const scenario = key === 'baseline' ? preset : key;
        const configuration = key === 'baseline' ? undefined : reserves.configuration;
        const parameters = { schemaVersion: 1 as const, betaKmPerDay: Number(beta), ...(nativeRecovery ? { nativeRecovery } : {}),
          sampleStepDay };
        const program = scenario === 'manual'
          ? { ...makeFishingPreset(catalog, 'reference', { geometryId: sector, origin: sector === 'G2' ? 'X3' : 'X1',
            startHour: 24 * Number(startDay), immersionHours: Number(immersionHours), haulHour: 0 }), endDay: Number(endDay) }
          : scenario === 'rest'
            ? { ...makeFishingPreset(catalog, 'reference'), endDay: Number(endDay), nets: [],
              boats: [{ id: 'P001', ownerId: 'U001', initialSite: 'X1', trips: [] }] }
            : (configuration || Number(endDay) !== defaultHorizon)
              ? { ...makeFishingPreset(catalog, scenario), endDay: Number(endDay) } : undefined;
        const request: CoupledRequest = program
          ? { ...parameters, program: { ...program, ...(configuration ? { reserves: configuration } : {}) } }
          : { ...parameters, preset: scenario === 'manual' || scenario === 'rest' ? 'reference' : scenario };
        const payload = await requestApiJson('/api/v2/guiers-coupled/run', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]),
        });
        if (controller.signal.aborted) return;
        const next = indexGuiersCoupledResult(reference, payload);
        if (next.activity.graphId !== fishing.assets?.network.id || next.activity.boats.some(boat =>
          !fishing.sites.has(boat.initialSite) || boat.trips.some(trip =>
            trip.segments.some(segment => !fishing.edges.has(segment.edgeId)))))
          throw new Error('La trace de navigation ne concorde pas avec le référentiel.');
        updates.push([key, next]);
      }
      setResults(updates);
      setCalculated(draft);
      choose(...updates[0]!, true);
      clock.seek(0);
    } catch (failure) {
      if (!controller.signal.aborted) {
        const detail = errorText(failure);
        if (failure instanceof ClientError) setConflict(failure.restriction);
        setError(failure instanceof ClientError && failure.code === 'NUMERICAL_DOMAIN'
          ? `${detail} Le calcul a rencontré une limite numérique du modèle, notamment possible près de l’épuisement.` : detail);
      }
    } finally {
      pending.current = null;
      setLoading(false);
    }
  }

  function locate(id: string) {
    const cell = reference.byId.get(id);
    if (!cell) return;
    sig.clearFocus();
    setSelected(id);
    setFocus({ center: cell.center, zoom: cell.areaKm2 < 0.001 ? 64 : 8 });
  }

  const dates = timeline?.dates ?? [];
  const neighbors = adjacentDates(dates, clock.day);
  const timeLabel = guiersDateLabel(clock.day, [neighbors.previous, neighbors.next]);
  const dateEvents = timeline?.events.get(clock.day);
  const dateTransfers = recovery?.transfers.filter(transfer => transfer.day === clock.day) ?? [];
  const measure = guiersMeasures[metric];
  const canRun = !loading && Boolean(fishing.assets) && beta !== '' && !reserves.draft && horizonValid;

  return <SpatialFullscreen exclusive active={Boolean(result)} label="Espace de simulation" className={styles.fullWorkspace}
    toolbarClassName={styles.fullscreenToolbar}>
    <GuiersCampaignPanel draft={campaign} assets={fishing.assets} reference={reference} ports={ports} reserves={reserves} sig={sig}
      target={{ mode: 'coupled', betaKmPerDay: Number(beta), sampleStepDay }} onResult={(run, preview) => {
        if (run.mode !== 'coupled') return;
        fishing.setCampaignGear({ runId: run.result.runId, preview });
        const next = indexGuiersCoupledResult(reference, run.result);
        clock.pause(); clock.seek(0);
        setResults([['campaign', next]]);
        setCalculated(draft);
        choose('campaign', next, true);
      }} />
    <div className={styles.runControls}>
      <label>Scénario <select value={preset} onChange={event => setPreset(event.target.value as Scenario)}>
        {Object.entries(scenarios).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Horizon (j)<input type="number" required min={1e-6} max={fishingLimits.days} step="any" value={endDay}
        onChange={event => setEndDay(event.target.value)} /></label>
      <button type="button" className={graph.primary} disabled={!canRun}
        onClick={() => void simulate([preset])}>Simuler le couplage</button>
      <button type="button" disabled={!canRun}
        onClick={() => void simulate(presets)}>Comparer S0, S1 et S2</button>
      {reserves.configuration && <button type="button" disabled={!canRun}
        onClick={() => void simulate(['baseline', preset])}>Comparer avec et sans réserve</button>}
      {loading && <button type="button" onClick={() => {
        pending.current?.abort();
        setCancelled(true);
      }}>Annuler le couplage</button>}
      <button type="button" aria-pressed={presentation} onClick={() => setPresentation(value => !value)}>Mode atelier</button>
    </div>
    {(preset === 'manual' || preset === 'rest') && <div className={styles.reserveFields}>
      {preset === 'manual' && <>
        <label>Secteur de pêche<select value={sector} onChange={event => setSector(event.target.value)}>
          <option value="G1">Z1</option><option value="G2">Z2</option>
        </select></label>
        <label>Départ (j)<input type="number" min={0} step="any" value={startDay} onChange={event => setStartDay(event.target.value)} /></label>
        <label>Durée totale d’immersion (h)<input type="number" min={0} step="any" value={immersionHours}
          onChange={event => setImmersionHours(event.target.value)} /></label>
      </>}
    </div>}
    {!horizonValid && <p role="alert">L’horizon doit être compris entre 0,000001 et {fishingLimits.days} jours.</p>}
    <p className={styles.experimental}><strong>Simulation expérimentale et non calibrée.</strong>{' '}
      Croissance désactivée · Diffusion activée · {result
        ? `Pêcherie ${result.activity.nets.length > 0 ? 'activée' : 'désactivée'}` : 'Pêcherie selon le programme'}</p>
    {result && <p role="status">Résultat calculé par le moteur · {result.activity.endDay} jours.
      {stale && ' Relancez la simulation pour appliquer la configuration modifiée.'}</p>}
    <details open={!presentation} className={styles.settings}>
      <summary>Paramètres scientifiques</summary>
      <label>Pas d’observation écologique (jours)
        <select value={sampleStepDay} onChange={event => setStep(Number(event.target.value) as CoupledRequest['sampleStepDay'])}>
          {coupledSampleSteps.map(value => <option value={value} key={value}>{String(value).replace('.', ',')}</option>)}
        </select>
      </label>
      <label>Capturabilité expérimentale (km/j)
        <input type="number" min={0} max={1} step="any" value={beta}
          onChange={event => setBeta(event.target.value)} />
      </label>
      <label><input type="checkbox" checked={nativeRecovery}
        onChange={event => setNativeRecovery(event.target.checked)} /> Transfert des captures</label>
    </details>
    {(error || fishing.error) && <p role="alert" className={graph.notice}>
      {error ? 'Nouvelle demande rejetée. ' + error : fishing.error}
      {error && result && ' Le dernier résultat valide reste affiché.'}
    </p>}
    {conflict && <GuiersReserveConflict conflict={conflict} />}
    {loading && !cancelled && <p role="status">Simulation couplée en cours…</p>}
    {cancelled && <p role="status">Simulation annulée.{result && ' Le dernier résultat valide reste affiché.'}</p>}
    {result && <div className={styles.coupledOverview}>
    {summary && summary.length > 1 && <section aria-label="Comparaison des scénarios de pêche" className={styles.comparison}>
      <h2>{results.some(([key]) => key === 'baseline') ? 'Avec et sans réserve à la fin de la simulation'
        : 'Scénarios de Mbane à la fin de la simulation'}</h2>
      <div className={styles.tableScroll}>
        <table className={styles.coupledTable}>
          <thead><tr><th scope="col">Scénario</th><th scope="col">Captures (kg)</th>
            <th scope="col">Biomasse restante (kg)</th><th scope="col">Effort (km·h)</th><th scope="col">Pirogues actives</th>
            <th scope="col">Z1 · captures / biomasse (kg)</th><th scope="col">Z2 · captures / biomasse (kg)</th></tr></thead>
          <tbody>{summary.map((row, i) => <tr key={row.preset} data-active={active === row.preset}>
            <th scope="row"><button type="button" aria-pressed={active === row.preset} onClick={() => choose(...results[i]!)}>
              {scenarioNames[row.preset]}{row.preset !== 'baseline' && results[i]?.[1].activity.reserves && ' · avec réserve'}</button></th>
            <td><GuiersValue value={row.capture} /></td><td><GuiersValue value={row.biomass} /></td>
            <td><GuiersValue value={row.effort} /></td><td><GuiersValue value={row.activeBoats} count /></td>
            {row.local.map((zone, i) => <td key={i}><GuiersValue value={zone.capture} /> / <GuiersValue value={zone.biomass} /></td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
    {results.some(([key]) => key === 'baseline') && <GuiersReserveComparison runs={reserveRuns} day={clock.day} />}
    <dl className={styles.coupledIndicators} aria-label="Indicateurs de la simulation couplée">
      <div><dt>Poissons au départ</dt><dd><GuiersValue value={result.series.mass[0]} unit="kg" /></dd></div>
      <div><dt>{recovery ? 'Biomasse restante libre dans le lac' : 'Biomasse restante'}</dt><dd><GuiersValue value={result.series.mass[frame * 3]} unit="kg" /></dd></div>
      {recovery && <>
        <div><dt>Poissons dans les filets</dt><dd><GuiersValue value={recovery.series.mass[frame * 3]} unit="kg" /></dd></div>
        <div><dt>Poissons récupérés</dt><dd><GuiersValue value={recovery.series.mass[frame * 3 + 1]} unit="kg" /></dd></div>
        <div><dt>Résidu du bilan des trois stocks</dt><dd><GuiersValue value={recovery.series.mass[frame * 3 + 2]} unit="kg" /></dd></div>
      </>}
      <div><dt>Concentration moyenne</dt><dd><GuiersValue value={result.series.mass[frame * 3]! / reference.areaKm2} unit="kg/km²" /></dd></div>
      <div><dt>Pirogues engagées</dt><dd><GuiersValue value={result.activity.boats.filter(boat => boat.trips.length > 0).length} count /></dd></div>
      <div><dt>Filets actifs</dt><dd><GuiersValue value={activeNets} count /></dd></div>
      <div><dt>Effort cumulé</dt><dd><GuiersValue value={effortAt(result.activity.effort.lake, clock.day).cumulativeKmHours} unit="km·h" /></dd></div>
      {result.activity.pressure && <div><dt>Effort effectif cumulé</dt><dd><GuiersValue
        value={effectivePressureAt(result.activity.pressure.lake, clock.day).cumulativeKmHours} unit="km·h" /></dd></div>}
      <div><dt>Captures cumulées</dt><dd><GuiersValue value={result.series.mass[frame * 3 + 1]} unit="kg" /></dd></div>
    </dl>
    </div>}
    <SpatialFullscreen exclusive active label="Carte" className={`${styles.fullMap} ${styles.coupledMap}`} toolbarClassName={styles.fullscreenToolbar}>
      {result && <PlaybackControls label="Lecture de la simulation couplée" className={styles.coupledPlayback}
        clock={clock} end={result.activity.endDay} dates={dates} speed={speed} nominal={1} minutesPerUnit={288}
        onSpeed={setSpeed} play="Lire le couplage">
        <div className={graph.toolbar}>
          <label>Intervalle de consultation <select value={interval} onChange={event => setConsultation(Number(event.target.value))}>
            <option value={0}>Toutes les observations</option>
            {[1, 2, 5, 7, 10, 30].map(days => <option key={days} value={days}>{days} j</option>)}
          </select></label>
          {results.length > 1 && <label>Scénario affiché <select value={active} onChange={event => {
            const next = results.find(([key]) => key === event.target.value);
            if (next) choose(...next);
          }}>
            {results.map(([key]) => <option value={key} key={key}>{scenarioNames[key]}</option>)}
          </select></label>}
        </div>
        {interval > 0 && <small>La navigation par date conserve les événements et les bornes. Le pas de calcul est conservé.</small>}
        <label className={styles.timeReadout}>
          <span>Temps simulé <strong title={clock.day + ' j'}>{timeLabel}</strong></span>
          <input type="range" min={0} max={result.activity.endDay} step="any" value={clock.day}
            aria-label="Temps simulé" aria-valuetext={timeLabel}
            onChange={event => clock.seek(Number(event.target.value))} />
        </label>
        <div className={styles.timeSources}>
          <span title={result.series.dates[frame]! + ' j'}>Dernière observation écologique {guiersDateLabel(result.series.dates[frame]!,
            [result.series.dates[frame - 1], result.series.dates[frame + 1]])}</span>
          {dateEvents && <span>{[...dateEvents].join(' · ')}</span>}
          <strong className={styles.fullMapStatus}>Expérimental · non calibré · Croissance désactivée · Diffusion activée
            · Pêcherie {result.activity.nets.length > 0 ? 'activée' : 'désactivée'}</strong>
          <span>Captures cumulées <strong><GuiersValue value={result.series.mass[frame * 3 + 1]} unit="kg" /></strong></span>
          {dateTransfers.map(transfer => <span key={transfer.id} title={`${transfer.day} j`}>
            {transfer.kind === 'haul' ? 'Relève' : 'Retrait'} · {transfer.netId} → {transfer.beneficiaryId} ·
            {' '}<strong><GuiersValue value={transfer.quantityKg} unit="kg" /> récupérés</strong>
          </span>)}
        </div>
      </PlaybackControls>}
      <div className={styles.layout}>
        <section className={styles.mapCard} aria-label="Carte du couplage">
          <div className={styles.mapTools}>
            <label>Variable cartographiée <select value={metric} onChange={event => setMetric(event.target.value as GuiersMetric)}>
              {metrics.map(key => <option key={key} value={key}>{guiersMeasures[key].label} ({guiersMeasures[key].unit})</option>)}
            </select></label>
            <div className={styles.layerTools} role="group" aria-label="Couches cartographiques">
              {layerKeys.map(key => <label key={key} className={styles.boundaries}>
                <input type="checkbox" checked={visible[key]} disabled={key !== 'boundaries' && (!result || (key === 'flux' && !links))}
                  onChange={event => setVisible({ ...visible, [key]: event.target.checked })} />{layers[key]}
              </label>)}
            </div>
          </div>
          <GuiersSigControls sig={sig} view={sigView} ready />
          <GuiersPortLayers ports={ports} />
          <FishingFleetControls fishing={overlay} />
          <GuiersReserveControls editor={reserves} view={reserveView} reference={reference} hasResult={Boolean(result)} />
          <GeoAtlasMap features={features} selected={selected} onSelect={id => {
            setSelected(id);
            reserves.toggleCell(id, reference);
          }} simulation={{
            cells: reference.cells, showBoundaries: visible.boundaries, focus: (sigView.active && sig.focus) ?? focus,
            geography: sigView.geography, geographyRestricted: sigView.restricted,
            ports: portMapLayer(ports),
            reserves: reserveMapLayer(reserves, reserveView, clock.day),
            fill: id => {
              const i = index.get(id);
              return result && i !== undefined
                ? guiersColor(metric === 'capture' ? captures?.[i] : coupledCellValue(result, frame, i, metricIndex[metric]), scales[metric], metric)
                : undefined;
            },
            overlay: (project, zoom, unit) => <GuiersFishingOverlay fishing={overlay} project={project} zoom={zoom} unit={unit} layers={visible} />,
            exchanges: result && links && visible.flux ? { links, selected: selectedExchange, onSelect: setSelectedExchange, style: id => {
              const i = edgeIndex.get(id);
              const value = i === undefined ? undefined : result.series.flux[frame * result.edges.length + i];
              return value === 0 && id !== selectedExchange ? undefined : fluxStyle(value, fluxMaximum);
            } } : undefined,
          }} />
          <GuiersLegend variable={metric} scale={result ? scales[metric] : undefined} measure={measure} common={results.length > 1} />
          <GuiersSigLegend sig={sig} view={sigView} />
          <GuiersPortLegend ports={ports} />
          {result && <div className={styles.layerLegend}>
            {visible.network && <span><i className={styles.networkLine} /> Graphe navigable</span>}
            {visible.routes && <span><i className={styles.routeLine} /> Itinéraires et points d’opération</span>}
            {visible.boats && <span>○ Pirogues</span>}
            {visible.nets && <span><i className={styles.netLine} /> Filets immergés</span>}
            {visible.flux && <span><b className={styles.fluxArrow}>➝</b> Flux nets (kg/j) · échelle fixe jusqu’à <GuiersValue value={fluxMaximum} unit="kg/j" /></span>}
          </div>}
        </section>
        {(result || sigView.active || reserveView.rows.length > 0) && <aside className={`${graph.panel} ${styles.coupledInspection}`} aria-label="Inspection du couplage">
          <GuiersSigInspection sig={sig} view={sigView} />
          <GuiersReserveReadings editor={reserves} view={reserveView} reference={reference} day={clock.day} cell={selected} result={result} />
          <label>Cellule <select value={selected ?? ''} onChange={event => {
            if (event.target.value) locate(event.target.value);
            else setSelected(undefined);
          }}>
            <option value="">Choisir une cellule</option>
            {reference.cells.map(cell => <option key={cell.id}>{cell.id}</option>)}
          </select></label>
          {selectedIndex !== undefined && result && <section aria-label="Bilan couplé de la cellule">
            <h2>Cellule {selected}</h2>
            <dl className={styles.coupledDetails}>
              {metrics.map(key => <div key={key}><dt>{guiersMeasures[key].label}</dt>
                <dd><GuiersValue value={key === 'capture' ? captures?.[selectedIndex]
                  : coupledCellValue(result, frame, selectedIndex, metricIndex[key])} unit={guiersMeasures[key].unit} /></dd></div>)}
              <div><dt>Diffusion nette cumulée</dt><dd><GuiersValue value={coupledCellValue(result, frame, selectedIndex, 4)} unit="kg" /></dd></div>
            </dl>
            <details><summary>Détails du bilan cellulaire</summary>
              <p>Stock initial <GuiersValue value={result.cells[selectedIndex]!.initialBiomassKg} unit="kg" />, plus la diffusion nette cumulée, moins les captures cumulées.</p>
              <p>Résidu <GuiersValue value={coupledCellValue(result, frame, selectedIndex, 5)} unit="kg" /></p>
            </details>
          </section>}
          {selected && <GuiersCellTypha id={selected} view={sigView} />}
          {result && visible.flux && exchange && exchangeRate !== undefined && <section aria-label="Flux couplé de l’interface">
            <h2>Interface {exchange.id}</h2>
            <p>{result.cells[exchange.from]!.id} → {result.cells[exchange.to]!.id} · <GuiersValue value={exchangeRate} unit="kg/j" /></p>
          </section>}
          {result && <GuiersFishingReading fishing={overlay} locate={locate} netCapture={netCapture}
            recovery={recovery && { data: recovery, dates: result.series.dates, frame }} />}
        </aside>}
      </div>
    </SpatialFullscreen>
    {result?.recovery && <GuiersCatchCharts result={result} day={clock.day} />}
    {result?.recovery && <CoupledEconomy result={result} title={scenarioNames[active]} day={clock.day} seek={clock.seek} scientific={!presentation} />}
    {result && <details className={styles.coupledScience}><summary>Détails scientifiques et provenance</summary>
      <p>Irritator {result.provenance.engineVersion} · observation QSS3 après traitement de tous les événements de la date.</p>
      <p>Quantum de densité <GuiersValue value={result.parameters.quantumDensityKgKm2} unit="kg/km²" /> (pas de quantification) ·
        capturabilité <GuiersValue value={result.parameters.betaKmPerDay} unit="km/j" />.</p>
      <p>Résidu maximal global <GuiersValue value={result.diagnostics.maximumMassResidualKg} unit="kg" /> ·
        résidu maximal local <GuiersValue value={result.diagnostics.maximumLocalResidualKg} unit="kg" />.</p>
      <p>Pas physiques {formatGuiersNumber(result.diagnostics.physicalSteps, 'count')} · transitions {formatGuiersNumber(result.diagnostics.transitions, 'count')}
        {' '}· messages {formatGuiersNumber(result.diagnostics.messages, 'count')}.</p>
      {recovery ? <p>Chaque relève ou retrait valide déclenche une lecture continue datée de QSS3 et un transfert des captures.
        La pirogue associée au filet porte le stock récupéré. Les courbes utilisent les observations aux dates fermées et les sauts issus des transferts.</p>
        : <p>Les relèves et retraits attribuent des différences du cumul des captures à leur date.
          Le modèle 8C.1 représente le stock libre et le cumul des captures.</p>}
      <p>Empreinte SHA-256 du noyau <code>{result.provenance.coreSha256}</code></p>
      <p>Exécution <code>{result.runId}</code></p>
    </details>}
  </SpatialFullscreen>;
}
