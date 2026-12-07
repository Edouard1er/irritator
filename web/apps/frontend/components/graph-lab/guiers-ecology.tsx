'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { ClientError, errorText, requestApiJson } from '@/lib/api/client';
import { coupledCellValue, coupledMapScales, coupledTimeline } from '@/lib/graph-lab/guiers-coupled-display';
import { guiersColor, guiersDateLabel, includeGuiersValue, type GuiersScale } from '@/lib/graph-lab/guiers-display';
import type { GuiersReference, GuiersVariable } from '@/lib/graph-lab/guiers-native';
import { fluxStyle, type GuiersLink } from '@/lib/graph-lab/guiers-flux';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import { coupledFrameAt, coupledNetCapture, coupledSampleSteps, experimentalBetaKmPerDay } from '../../../../packages/contracts/guiers-coupled';
import { biomassInKg, ecologyDistributions, ecologyProfiles, historicalInitialKg, prepareEcology, rateInDays, viablab,
  type EcologyConfiguration, type EcologyRequest, type EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import { effortAt, fishingPresets, makeFishingPreset, type FishingPreset } from '../../../../packages/contracts/guiers-fishing';
import { effectivePressureAt, type ReserveConflict } from '../../../../packages/contracts/guiers-reserves';
import { cellPressureEffort } from '../../../../packages/contracts/guiers-reserve-observations';
import { FishingFleetControls, GuiersFishingOverlay, GuiersFishingReading, useGuiersFishing } from './guiers-fishing';
import { GuiersCampaignPanel, useGuiersCampaignBudgets, type CampaignDraft } from './guiers-campaign';
import { GuiersLegend } from './guiers-native-readings';
import { GuiersCellTypha, GuiersSigControls, GuiersSigInspection, GuiersSigLegend, guiersSigView, type SigState } from './guiers-native-sig';
import { GuiersPortLayers, GuiersPortLegend, portMapLayer, type PortsState } from './guiers-ports';
import { GuiersReserveConflict, GuiersReserveControls, GuiersReserveReadings, reserveMapLayer, useReserveView, type Reserves } from './guiers-reserves';
import { GuiersValue } from './guiers-value';
import { PlaybackControls } from './playback-controls';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';

const mechanismLabels = { growth: 'Croissance biologique', diffusion: 'Diffusion', fishing: 'Pêcherie' } as const;
const profileStatuses = { historical: 'Paramètres historiques qualifiés', viablab: 'Hypothèse documentaire · simulation non qualifiée',
  custom: 'Expérimental personnalisé' } as const;
const number = (text: string) => text.trim() === '' ? NaN : Number(text);
const historical = {
  profile: 'historical' as const, biomass: String(historicalInitialKg), massUnit: 'kg' as const,
  mode: 'historical' as const, fraction: '100', seed: '1', weights: {} as Record<string, number>,
  capacityMode: 'density' as const, capacity: '100', growthUnit: 'day' as const, rate: '0.1',
  threshold: '', diffusion: '1', beta: String(experimentalBetaKmPerDay),
};
type Draft = Omit<typeof historical, 'profile' | 'massUnit' | 'mode' | 'capacityMode' | 'growthUnit'> & {
  profile: EcologyConfiguration['profile']; massUnit: 'kg' | 't';
  mode: EcologyConfiguration['distribution']['mode']; capacityMode: 'density' | 'total'; growthUnit: 'day' | 'year';
};
const featureList: [] = [];

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function ecologyFrom(draft: Draft, mechanisms: EcologyConfiguration['mechanisms'],
  weights = draft.weights): EcologyConfiguration {
  const { mode } = draft;
  const distribution = mode === 'random' ? { mode, seed: number(draft.seed) } :
    mode === 'manual' ? { mode, weights } : mode === 'historical' || mode === 'uniform' ? { mode } :
      { mode, fraction: number(draft.fraction) / 100 };
  return { profile: draft.profile, biomassKg: biomassInKg(number(draft.biomass), draft.massUnit), distribution,
    capacity: { mode: draft.capacityMode, value: number(draft.capacity) },
    growthPerDay: rateInDays(number(draft.rate), draft.growthUnit), diffusionFactor: number(draft.diffusion), mechanisms,
    ...(draft.threshold === '' ? {} : { minimumBiomassThresholdKg: number(draft.threshold) }) };
}

function Measure({ title, value, unit }: { title: string; value: number; unit?: string }) {
  return <div><dt>{title}</dt><dd><GuiersValue value={value} {...(unit ? { unit } : { count: true })} /></dd></div>;
}

export function GuiersEcologyWorkspace({ reference, links, sig, reserves, ports, campaign, pressureOpen = false }: {
  reference: GuiersReference; links: GuiersLink[] | undefined; sig: SigState; reserves: Reserves; ports: PortsState; campaign: CampaignDraft;
  pressureOpen?: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(historical);
  const [mechanisms, setMechanisms] = useState({ growth: true, diffusion: pressureOpen, fishing: pressureOpen });
  const [preset, setPreset] = useState<FishingPreset>('reference');
  const [end, setEnd] = useState('7');
  const [sampleStepDay, setStep] = useState<EcologyRequest['sampleStepDay']>(1);
  const [interval, setInterval] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [metric, setMetric] = useState<GuiersVariable>('density');
  const [showInitial, setShowInitial] = useState(true);
  const [presentation, setPresentation] = useState(false);
  const [showFlux, setShowFlux] = useState(false);
  const [selected, setSelected] = useState('');
  const [exchange, setExchange] = useState<string>();
  const [editing, setEditing] = useState<Record<string, number>>();
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [weight, setWeight] = useState('1');
  const [fingerprint, setFingerprint] = useState<{ state: string; sha: string }>();
  const [result, setResult] = useState<EcologyResult>();
  const [calculated, setCalculated] = useState('');
  const [error, setError] = useState<string>();
  const [conflict, setConflict] = useState<ReserveConflict>();
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const fishing = useGuiersFishing(reference.cells, true);
  const sigView = guiersSigView(sig, presentation);
  const reserveView = useReserveView(reserves, result?.activity.reserves?.configuration, Boolean(result));
  const clock = usePlayback(0, result?.activity.endDay ?? 0, 0.2 * speed);
  const timeline = useMemo(() => result && coupledTimeline(result, interval), [result, interval]);
  const frame = result ? coupledFrameAt(result.series.dates, clock.day) : 0;
  const scales = useMemo(() => coupledMapScales(result ? [result] : []), [result]);
  const ecology = ecologyFrom(draft, mechanisms);
  const initial = useMemo(() => {
    try { return { state: prepareEcology(ecologyFrom(draft, mechanisms, editing), reference.request.populations) }; }
    catch (failure) { return { error: errorText(failure) }; }
  }, [draft, editing, mechanisms, reference]);
  const stateKey = initial.state?.canonicalState;
  const initialCells = useMemo(() => new Map(initial.state?.cells.map(cell => [cell.id, cell])), [initial.state]);
  const initialScale = useMemo(() => {
    const scale: GuiersScale = { minPositive: undefined, max: 0 };
    initial.state?.cells.forEach(cell => includeGuiersValue(scale, metric === 'density' ? cell.density : cell.initialBiomassKg));
    return scale;
  }, [initial.state, metric]);
  const resultIndices = useMemo(() => new Map(result?.cells.map((cell, i) => [cell.id, i])), [result]);
  const edgeIndices = useMemo(() => new Map(result?.edges.map((edge, i) => [edge.id, i])), [result]);
  const geometries = useMemo(() => new Map(result?.activity.geometries.map(item => [item.id, item])), [result]);
  const netIndices = useMemo(() => new Map(result?.activity.nets.map((item, i) => [item.id, i])), [result]);
  const overlay = { ...fishing, result: result && { ...result.activity, runId: result.runId }, geometries, clock };
  const endDay = number(end);
  const betaKmPerDay = number(draft.beta);
  const current = JSON.stringify([ecology, endDay, sampleStepDay, betaKmPerDay,
    mechanisms.fishing && [preset, reserves.configuration]]);
  const preview = showInitial || !result;
  const selectedIndex = resultIndices.get(selected);
  const date = result?.series.dates[frame];
  const resultParameters = result && { growth: result.parameters.growthPerDay > 0,
    diffusion: result.edges.length > 0, fishing: result.activity.nets.length > 0 };
  const budgets = useGuiersCampaignBudgets();
  const horizon = budgets?.execution.ecologyEndDay ?? 7;
  const outOfRange = !Number.isFinite(endDay) || endDay < 0.1 || endDay > horizon;

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (!stateKey) return;
    let active = true;
    sha256(stateKey).then(sha => { if (active) setFingerprint({ state: stateKey, sha }); }).catch(() => {});
    return () => { active = false; };
  }, [stateKey]);

  function edit(change: Partial<Draft>, physical = true) {
    setDraft(before => ({ ...before, ...(physical ? { profile: 'custom' as const } : {}), ...change }));
  }

  function profile(value: Draft['profile']) {
    setEditing(undefined);
    setDraft(before => value === 'historical' ? historical : value === 'viablab' ? {
      ...historical, profile: value, biomass: '', massUnit: 't', mode: 'uniform', capacityMode: 'total',
      capacity: String(viablab.capacityKg), growthUnit: 'year', rate: String(viablab.ratePerYear),
      threshold: String(viablab.thresholdKg),
    } : { ...before, profile: value });
    setShowInitial(true);
  }

  function select(id: string) {
    setSelected(id);
    if (editing) setSelection(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    else reserves.toggleCell(id, reference);
  }

  async function simulate() {
    if (pending.current || !initial.state || editing || reserves.draft || ports.placing || outOfRange) return;
    const startingState = initial.state.canonicalState;
    const common = { schemaVersion: 1 as const, ecology, endDay, sampleStepDay, betaKmPerDay };
    let request: EcologyRequest = common;
    if (mechanisms.fishing) {
      const catalog = fishing.assets?.catalog;
      if (!catalog) return;
      request = reserves.configuration ? { ...common, program: { ...makeFishingPreset(catalog, preset), endDay,
        reserves: reserves.configuration } } : { ...common, preset };
    }
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(undefined);
    setConflict(undefined);
    clock.pause();
    try {
      const next = await requestApiJson('/api/v2/guiers-ecology/run', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(Math.max(65000, (budgets?.execution.timeoutMs ?? 0) + 30000))]),
      }) as EcologyResult;
      const expected = await sha256(startingState);
      if (controller.signal.aborted) return;
      if (next.kind !== 'guiers-ecology' || next.schemaVersion !== 1 || next.initialState.sha256 !== expected ||
          next.series.dates.at(-1) !== endDay || next.cells.length !== reference.cells.length ||
          next.series.productionTotalKg.length !== next.series.dates.length)
        throw new Error('Résultat incompatible avec l’état initial ou la grille demandée.');
      setResult(next);
      setCalculated(current);
      setShowInitial(false);
      fishing.selectBoat(next.activity.boats[0]?.id);
      fishing.selectNet(next.activity.nets[0]?.id);
      clock.seek(0);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(errorText(failure));
        if (result) setShowInitial(false);
        if (failure instanceof ClientError) setConflict(failure.restriction);
      }
    } finally {
      pending.current = undefined;
      setLoading(false);
    }
  }

  const field = (label: string, key: 'biomass' | 'capacity' | 'rate' | 'threshold' | 'diffusion' | 'beta' | 'seed' | 'fraction',
    physical = true) => <label>{label}
      <input type="number" min={0} step="any" value={draft[key]}
        onChange={event => edit({ [key]: event.currentTarget.value }, physical)} />
    </label>;
  const initialReadings = initial.state && <>
    <dl className={styles.coupledIndicators} aria-label="Indicateurs de l’état initial">
      <Measure title="Biomasse totale" value={initial.state.totalKg} unit="kg" />
      <Measure title="Surface en eau" value={initial.state.areaKm2} unit="km²" />
      <Measure title="Densité moyenne" value={initial.state.meanDensity} unit="kg/km²" />
      <Measure title="Capacité totale" value={initial.state.capacityKg} unit="kg" />
      <Measure title="Densité minimale" value={initial.state.minimumDensity} unit="kg/km²" />
      <Measure title="Densité maximale" value={initial.state.maximumDensity} unit="kg/km²" />
      <Measure title="Populations à biomasse nulle" value={initial.state.empty} />
      <Measure title="Populations au-dessus de leur capacité" value={initial.state.overCapacity} />
    </dl>
    <details className={styles.coupledScience}><summary>{ecologyDistributions[draft.mode]} · empreinte SHA-256</summary>
      <code>{fingerprint?.state === stateKey ? fingerprint?.sha : 'Empreinte en préparation'}</code>
    </details>
  </>;
  const frameBalance: ReactNode = result && <dl className={styles.coupledIndicators} aria-label="Bilan écologique">
    <Measure title="Biomasse initiale" value={result.initialState.initialKg} unit="kg" />
    <Measure title="Biomasse libre" value={result.series.mass[frame * 3]!} unit="kg" />
    <Measure title="Poissons dans les filets" value={result.recovery?.series.mass[frame * 3] ?? 0} unit="kg" />
    <Measure title="Poissons récupérés" value={result.recovery?.series.mass[frame * 3 + 1] ?? 0} unit="kg" />
    <Measure title="Croissance nette cumulée" value={result.series.productionTotalKg[frame]!} unit="kg" />
    <Measure title="Captures cumulées" value={result.series.mass[frame * 3 + 1]!} unit="kg" />
    <Measure title="Résidu du bilan" value={result.series.mass[frame * 3 + 2]!} unit="kg" />
    <Measure title="Biomasse minimale atteinte" value={result.diagnostics.minimumBiomassKg} unit="kg" />
    <Measure title="Densité minimale atteinte" value={result.diagnostics.minimumDensityKgKm2} unit="kg/km²" />
    <Measure title="Effort cumulé" value={effortAt(result.activity.effort.lake, clock.day).cumulativeKmHours} unit="km·h" />
    {result.activity.pressure && <>
      <Measure title="Effort effectif cumulé" value={effectivePressureAt(result.activity.pressure.lake, clock.day).cumulativeKmHours} unit="km·h" />
      <Measure title="Pression évitée" value={effortAt(result.activity.effort.lake, clock.day).cumulativeKmHours -
        effectivePressureAt(result.activity.pressure.lake, clock.day).cumulativeKmHours} unit="km·h" />
    </>}
  </dl>;

  return <section aria-labelledby="guiers-ecology-title">
    <header className={styles.header}><h1 id="guiers-ecology-title">Configuration écologique du lac</h1></header>
    <GuiersCampaignPanel draft={campaign} assets={fishing.assets} reference={reference} ports={ports} reserves={reserves} sig={sig} initiallyOpen={pressureOpen}
      target={{ mode: 'ecology', ecology, betaKmPerDay, sampleStepDay }} onResult={(run, preview) => {
        if (run.mode !== 'ecology') return;
        fishing.setCampaignGear({ runId: run.result.runId, preview });
        clock.pause(); clock.seek(0);
        setResult(run.result);
        setCalculated(current);
        setShowInitial(false);
        fishing.selectBoat(run.result.activity.boats[0]?.id);
        fishing.selectNet(run.result.activity.nets[0]?.id);
      }} />
    <details open={!presentation} className={styles.ecologyPanel}>
      <summary>Paramètres écologiques et temporels</summary>
      <div className={styles.ecologyFields}>
        <fieldset><legend>Mécanismes actifs</legend>
          {(Object.keys(mechanismLabels) as (keyof typeof mechanismLabels)[]).map(key =>
            <label key={key}><input type="checkbox" checked={mechanisms[key]}
              onChange={event => setMechanisms({ ...mechanisms, [key]: event.currentTarget.checked })} /> {mechanismLabels[key]}</label>)}
        </fieldset>
        <fieldset><legend>État initial</legend>
          <label>Profil écologique <select value={draft.profile} onChange={event => profile(event.currentTarget.value as Draft['profile'])}>
            {Object.entries(ecologyProfiles).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <small>{profileStatuses[draft.profile]}</small>
          {field('Biomasse initiale totale', 'biomass', draft.profile !== 'viablab')}
          <label>Unité de biomasse <select value={draft.massUnit} onChange={event => {
            const massUnit = event.currentTarget.value as Draft['massUnit'];
            edit({ massUnit, biomass: draft.biomass === '' ? '' :
              String(ecology.biomassKg / (massUnit === 't' ? 1000 : 1)) }, false);
          }}><option value="kg">kg</option><option value="t">tonnes</option></select></label>
          <label>Distribution spatiale <select disabled={Boolean(editing)} value={draft.mode}
            onChange={event => { edit({ mode: event.currentTarget.value as Draft['mode'] }, draft.profile !== 'viablab'); setShowInitial(true); }}>
            {Object.entries(ecologyDistributions).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          {(draft.mode === 'north' || draft.mode === 'center' || draft.mode === 'south') &&
            field('Part de la biomasse dans la zone (%)', 'fraction', draft.profile !== 'viablab')}
          {draft.mode === 'random' && field('Graine aléatoire', 'seed', draft.profile !== 'viablab')}
          {draft.mode === 'manual' && <button type="button" disabled={Boolean(editing) || Boolean(reserves.draft) || ports.placing}
            onClick={() => { setEditing(draft.weights); setSelection(new Set()); clock.pause(); setShowInitial(true); }}>
            Modifier les poids sur la carte</button>}
        </fieldset>
        <fieldset><legend>Paramètres biologiques</legend>
          <label>Mode de capacité <select value={draft.capacityMode} onChange={event => {
            const capacityMode = event.currentTarget.value as Draft['capacityMode'];
            const value = number(draft.capacity);
            edit({ capacityMode, capacity: draft.capacity === '' ? '' :
              String(capacityMode === 'total' ? value * reference.areaKm2 : value / reference.areaKm2) });
          }}><option value="density">Surfacique (kg/km²)</option><option value="total">Totale (kg)</option></select></label>
          {field(draft.capacityMode === 'density' ? 'Capacité de charge (kg/km²)' : 'Capacité de charge (kg)', 'capacity')}
          {field('Taux de croissance', 'rate')}
          <label>Unité de croissance <select value={draft.growthUnit} onChange={event => {
            const growthUnit = event.currentTarget.value as Draft['growthUnit'];
            edit({ growthUnit, rate: draft.rate === '' ? '' :
              String(ecology.growthPerDay * (growthUnit === 'year' ? viablab.daysPerYear : 1)) }, false);
          }}><option value="day">j⁻¹</option><option value="year">an⁻¹</option></select></label>
          <small>Taux journalier demandé au moteur <GuiersValue value={mechanisms.growth ? ecology.growthPerDay : 0} unit="j⁻¹" /></small>
          {field('Seuil indicatif facultatif (kg)', 'threshold')}
        </fieldset>
        <fieldset><legend>Paramètres de diffusion</legend>
          {field('Facteur de diffusion', 'diffusion')}
          <small>Conductances du référentiel H · {mechanisms.diffusion && ecology.diffusionFactor > 0 ? 'actives' : 'inactives'}</small>
        </fieldset>
        <fieldset><legend>Paramètres halieutiques</legend>
          {field('Capturabilité β (km/j)', 'beta')}
          <label>Programme de pêche <select value={preset} disabled={!mechanisms.fishing}
            onChange={event => setPreset(event.currentTarget.value as FishingPreset)}>
            {Object.entries(fishingPresets).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <small>{mechanisms.fishing ? 'Transfert à la relève et au retrait. À β = 0, le programme se déroule sans capture.' :
            'Pêcherie inactive · aucun déplacement ni filet.'}</small>
        </fieldset>
        <fieldset><legend>Paramètres temporels</legend>
          <label>Horizon écologique (jours)<input type="number" min={0.1} max={horizon} step="any" value={end}
            onChange={event => setEnd(event.currentTarget.value)} /></label>
          <label>Pas d’observation écologique (jours)<select value={sampleStepDay}
            onChange={event => setStep(Number(event.currentTarget.value) as EcologyRequest['sampleStepDay'])}>
            {coupledSampleSteps.map(step => <option key={step} value={step}>{step}</option>)}
          </select></label>
          <label>Intervalle de consultation<select value={interval} onChange={event => setInterval(Number(event.currentTarget.value))}>
            <option value={0}>Toutes les observations</option><option value={1}>1 jour</option><option value={2}>2 jours</option>
          </select></label>
        </fieldset>
      </div>
    </details>
    <div className={styles.runControls}>
      <button type="button" className={graph.primary} disabled={loading || !initial.state || Boolean(editing) ||
        Boolean(reserves.draft) || ports.placing || outOfRange || !Number.isFinite(betaKmPerDay) ||
        (mechanisms.fishing && !fishing.assets)} onClick={() => void simulate()}>Simuler l’écologie</button>
      {loading && <button type="button" onClick={() => pending.current?.abort()}>Annuler le calcul</button>}
      <button type="button" onClick={() => { profile('historical'); setMechanisms({ growth: true, diffusion: false, fishing: false });
        setPreset('reference'); setEnd('7'); setStep(1); }}>Revenir aux paramètres historiques</button>
      <button type="button" aria-pressed={presentation} onClick={() => setPresentation(!presentation)}>Mode atelier</button>
    </div>
    {draft.profile === 'viablab' && <p>Viablab · paramètres d’un ancien modèle. Choisissez la biomasse initiale.
      Le seuil de 1 000 tonnes est indicatif. Les simulations à cette échelle restent non qualifiées.</p>}
    {outOfRange && <p role="alert">L’horizon écologique doit être compris entre 0,1 et {horizon} jours.</p>}
    {endDay > 7 && !outOfRange && <p>Horizon exploratoire au-delà de 7 jours. Le banc sur H couvre des témoins jusqu’à 30 jours.</p>}
    {(error ?? fishing.error) && <p role="alert">{error ?? fishing.error}{result && ' Le dernier résultat valide reste disponible.'}</p>}
    {conflict && <GuiersReserveConflict conflict={conflict} />}
    {loading && <p role="status">Simulation écologique en cours…</p>}
    {result && calculated !== current && <p role="status">Configuration modifiée. Le dernier résultat valide utilise les paramètres du calcul précédent.</p>}
    <SpatialFullscreen exclusive active label="Carte écologique"
      className={`${styles.fullMap} ${styles.coupledMap}${presentation ? ` ${styles.ecologyProjection}` : ''}`}
      toolbarClassName={styles.fullscreenToolbar}>
      {!preview && result && timeline && <>
        <PlaybackControls label="Lecture écologique" className={styles.coupledPlayback}
          clock={clock} end={result.activity.endDay} dates={timeline.dates} speed={speed} nominal={1}
          onSpeed={setSpeed} minutesPerUnit={288}>
          <label className={styles.timeReadout}>Temps simulé
            <input type="range" min={0} max={result.activity.endDay} step="any" value={clock.day}
              aria-valuetext={guiersDateLabel(clock.day, result.series.dates.slice(Math.max(0, frame - 1), frame + 2))}
              onChange={event => clock.seek(Number(event.currentTarget.value))} />
          </label>
          <div className={styles.timeSources}>
            <span>Observation · {guiersDateLabel(date!, result.series.dates.slice(Math.max(0, frame - 1), frame + 2))}</span>
            <span>{[...(timeline.events.get(clock.day) ?? [])].join(' · ')}</span>
            <strong>{Object.entries(mechanismLabels).map(([key, label]) => `${label} ${resultParameters![key as keyof typeof mechanismLabels] ? '✓' : 'inactive'}`).join(' · ')}</strong>
          </div>
        </PlaybackControls>
      </>}
      <div className={styles.layout}>
        <section className={styles.mapCard} aria-label="Restitution cartographique écologique">
          <div className={styles.mapTools}>
            <strong>{preview ? 'Aperçu de l’état initial préparé' : 'Simulation Irritator · observations du moteur'}</strong>
            {result && <button type="button" disabled={Boolean(editing)} onClick={() => { clock.pause(); setShowInitial(!showInitial); }}>
              {preview ? 'Afficher le dernier résultat' : 'Aperçu de l’état initial'}</button>}
            <label>Variable affichée <select value={metric} onChange={event => setMetric(event.currentTarget.value as GuiersVariable)}>
              <option value="density">Densité</option><option value="biomass">Biomasse</option>
            </select></label>
            {!preview && result && links && <label><input type="checkbox" checked={showFlux} disabled={!result.edges.length}
              onChange={event => setShowFlux(event.currentTarget.checked)} /> Flux de biomasse</label>}
          </div>
          <div className={styles.ecologyMapControls}>
            <GuiersSigControls sig={sig} view={sigView} ready />
            <GuiersPortLayers ports={ports} />
            {!editing && <GuiersReserveControls editor={reserves} view={reserveView} reference={reference} hasResult={Boolean(result)} />}
          </div>
          {!preview && <FishingFleetControls fishing={overlay} />}
          <GeoAtlasMap features={featureList} selected={selected} onSelect={select} simulation={{
            cells: reference.cells, showBoundaries: true, focus: (sigView.active && sig.focus) || undefined,
            geography: sigView.geography, geographyRestricted: sigView.restricted, ports: portMapLayer(ports),
            reserves: reserveMapLayer(reserves, reserveView, clock.day),
            fill: id => {
              if (editing && selection.has(id)) return '#087c86';
              if (preview) {
                const cell = initialCells.get(id);
                return guiersColor(metric === 'density' ? cell?.density : cell?.initialBiomassKg, initialScale, metric);
              }
              const i = resultIndices.get(id);
              return i === undefined || !result ? undefined :
                guiersColor(coupledCellValue(result, frame, i, metric === 'density' ? 1 : 0), scales.scales[metric], metric);
            },
            ...(!preview && result && { overlay: (project, zoom, unit) =>
              <GuiersFishingOverlay fishing={overlay} project={project} zoom={zoom} unit={unit}
                layers={{ network: false, routes: true, boats: true, nets: true }} /> }),
            exchanges: !preview && result && showFlux && links ? { links, selected: exchange, onSelect: setExchange,
              style: id => {
                const i = edgeIndices.get(id);
                const value = i === undefined ? 0 : result.series.flux[frame * result.edges.length + i]!;
                return value === 0 && id !== exchange ? undefined : fluxStyle(value, scales.fluxMaximum);
              } } : undefined,
          }} />
          <GuiersLegend variable={metric} scale={preview ? initialScale : scales.scales[metric]} />
          <GuiersSigLegend sig={sig} view={sigView} /><GuiersPortLegend ports={ports} />
        </section>
        <aside className={`${graph.panel} ${styles.coupledInspection}`} aria-label="Inspection écologique">
          {preview ? initialReadings : frameBalance}
          {preview && initial.error && <p role="status">{initial.error}</p>}
          <label>Population aquatique <select value={selected} onChange={event => select(event.currentTarget.value)}>
            <option value="">Choisir une population</option>
            {reference.cells.map(cell => <option key={cell.id}>{cell.id}</option>)}
          </select></label>
          {editing && <fieldset className={styles.ecologySelection}><legend>Édition des poids relatifs</legend>
            <p>Sélectionnez les populations sur la carte ou dans la liste. La biomasse cible sera répartie selon les poids et les surfaces humides.</p>
            <p role="status">{selection.size} {selection.size > 1 ? 'populations sélectionnées' : 'population sélectionnée'} (en bleu).</p>
            <button type="button" onClick={() => setSelection(new Set(reference.cells.map(cell => cell.id)))}>Sélectionner tout le lac</button>
            <button type="button" onClick={() => setSelection(new Set())}>Effacer la sélection</button>
            <label>Poids relatif<input type="number" min={0} step="any" value={weight} onChange={event => setWeight(event.currentTarget.value)} /></label>
            <button type="button" disabled={!selection.size || !(number(weight) >= 0) || !Number.isFinite(number(weight))}
              onClick={() => setEditing({ ...editing, ...Object.fromEntries([...selection].map(id => [id, number(weight)])) })}>Appliquer le poids</button>
            <button type="button" onClick={() => setEditing({})}>Effacer les poids</button>
            <button type="button" onClick={() => setEditing(undefined)}>Annuler l’édition</button>
            <button type="button" disabled={!initial.state} onClick={() => { edit({ weights: editing }, draft.profile !== 'viablab'); setEditing(undefined); }}>
              Valider les poids et répartir la biomasse</button>
          </fieldset>}
          {preview && initialCells.get(selected) && <p>Biomasse initiale de {selected} <GuiersValue value={initialCells.get(selected)!.initialBiomassKg} unit="kg" /></p>}
          {!preview && result && selectedIndex !== undefined && <dl className={styles.coupledIndicators}>
            <Measure title="Biomasse locale" value={coupledCellValue(result, frame, selectedIndex, 0)} unit="kg" />
            <Measure title="Densité locale" value={coupledCellValue(result, frame, selectedIndex, 1)} unit="kg/km²" />
            <Measure title="Surface humide" value={result.cells[selectedIndex]!.areaKm2} unit="km²" />
            <Measure title="Longueur effective locale" value={coupledCellValue(result, frame, selectedIndex, 2)} unit="km" />
            <Measure title="Prélèvement local" value={coupledCellValue(result, frame, selectedIndex, 3)} unit="kg/j" />
            <Measure title="Captures locales cumulées" value={result.shares.reduce((sum, share, i) => share.cell === selectedIndex ?
              sum + result.series.shares[3 * (frame * result.shares.length + i) + 2]! : sum, 0)} unit="kg" />
            {result.activity.pressure && <>
              <Measure title="Effort nominal local" value={effortAt(result.activity.effort.cells[selected] ?? [], clock.day).cumulativeKmHours} unit="km·h" />
              <Measure title="Effort effectif local" value={cellPressureEffort(result.activity, selected, clock.day).effectiveKmHours} unit="km·h" />
            </>}
            <Measure title="Production locale cumulée" value={result.series.productionKg[frame * result.cells.length + selectedIndex]!} unit="kg" />
            <Measure title="Diffusion nette locale" value={coupledCellValue(result, frame, selectedIndex, 4)} unit="kg" />
            <Measure title="Résidu local" value={coupledCellValue(result, frame, selectedIndex, 5)} unit="kg" />
          </dl>}
          <GuiersSigInspection sig={sig} view={sigView} />
          {selected && <GuiersCellTypha id={selected} view={sigView} />}
          <GuiersReserveReadings editor={reserves} view={reserveView} reference={reference} day={clock.day} cell={selected || undefined} result={result} />
          {!preview && result && result.activity.nets.length > 0 && <GuiersFishingReading fishing={overlay} locate={select}
            netCapture={(id, day) => netIndices.has(id) ? coupledNetCapture(result, coupledFrameAt(result.series.dates, day), netIndices.get(id)!) : 0}
            recovery={result.recovery && { data: result.recovery, dates: result.series.dates, frame }} />}
        </aside>
      </div>
    </SpatialFullscreen>
    {result && <details className={styles.coupledScience}><summary>Provenance du dernier calcul</summary>
      <p>{ecologyProfiles[result.configuration.ecology.profile]} · quantum <GuiersValue value={result.parameters.quantumDensityKgKm2} unit="kg/km²" />
        {' '}· {result.diagnostics.physicalSteps} pas physiques · {result.diagnostics.transitions} transitions.</p>
      <p>Production intégrée à partir des messages de réaction QSS3. Empreinte initiale <code>{result.initialState.sha256}</code></p>
    </details>}
  </section>;
}
