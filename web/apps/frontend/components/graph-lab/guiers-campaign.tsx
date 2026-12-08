'use client';

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { errorText, requestApiJson } from '@/lib/api/client';
import { experiments, libraryUrl, selectedWorkshop, waitForArchivedRun } from '@/lib/api/guiers-experiments';
import { interactiveUrl } from '@/lib/api/guiers-interactive';
import type { ExperimentComparison, ExperimentEntry } from '../../../../packages/contracts/guiers-experiments';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import {
  campaignDepartureHours, campaignFleetIssues, campaignHaulError, campaignIdentifier, campaignLimits, defaultFleetTemplate,
  defaultWeeklyHours, generateCampaignFleet,
  type CampaignBoat, type CampaignConfiguration, type CampaignConflict, type CampaignCycle, type CampaignDocument,
  type CampaignPreparationBudget, type CampaignPreview, type CampaignPressureComparison, type CampaignRun, type CampaignStrategy,
  type CampaignTarget, type CampaignZone, type FleetTemplate,
} from '../../../../packages/contracts/guiers-campaign';
import { campaignPlacements, illustrativeCampaignZones, inCampaignZone } from '../../../../packages/contracts/guiers-campaign-placements';
import { coupledFrameAt } from '../../../../packages/contracts/guiers-coupled';
import { effortAt, fishingLimits, type FishingCatalog } from '../../../../packages/contracts/guiers-fishing';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import type { GuiersPort } from '../../../../packages/contracts/guiers-ports';
import { CampaignZones, PlacementLines } from './guiers-campaign-zones';
import { effectivePressureAt, residualPressurePresets } from '../../../../packages/contracts/guiers-reserves';
import { campaignPortOptions, GuiersPortLayers, GuiersPortLegend, portMapLayer, type PortsState } from './guiers-ports';
import { reserveMapLayer, useReserveView, type Reserves } from './guiers-reserves';
import { guiersSigView, type SigState } from './guiers-native-sig';
import { FleetMapLayer, FleetMapPanel, fleetNetPhase, useFleetMap } from './guiers-fleet-map';
import { activeNetOwners, fleetBoatAt, netPhaseAt, physicalFleetNets } from './guiers-fleet-reading';
import styles from './guiers-campaign.module.css';

export type CampaignDraft = { configuration: CampaignConfiguration | undefined;
  setConfiguration: (configuration: CampaignConfiguration) => void };
type Assets = { catalog: FishingCatalog; network: NavigationGraph };
const routeLabels = { fishing: 'Activités de pêche et filets', coupled: 'Diffusion et pêcherie · sans croissance',
  ecology: 'Configuration écologique du lac' };
const operationLabels = { deploy: 'Pose', haul: 'Relève', remove: 'Retrait' };
const strategyLabels = { fixed: 'Destination fixe', manual: 'Destination manuelle', random: 'Tirage reproductible',
  balanced: 'Répartition équilibrée', weighted: 'Répartition personnalisée', spatial: 'Flotte individualisée par zones' };
const frequencyLabels = { fixed: 'Nombre fixe · enchaînement dès le retour', regular: 'Intervalle régulier',
  calendar: 'Calendrier explicite', rest: 'Après retour et repos', weekly: 'Calendrier hebdomadaire récurrent' };
const displayNumber = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 5 });
type CampaignBudgets = { preparation: CampaignPreparationBudget;
  execution: { boats: number; nets: number; operations: number; observationValues: number; timeoutMs: number;
    endDay: number; ecologyEndDay: number } };

export function useGuiersCampaignBudgets() {
  const [budgets, setBudgets] = useState<CampaignBudgets>();
  useEffect(() => {
    const controller = new AbortController();
    void requestApiJson('/api/v2/guiers-campaign/budgets', { signal: controller.signal })
      .then(value => setBudgets(value as CampaignBudgets)).catch(() => {});
    return () => controller.abort();
  }, []);
  return budgets;
}
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'UTC' });
const dateAt = (epoch: string, day: number) => dateFormat.format(Date.parse(epoch) + Math.round(day * 86400) * 1000);
const numbers = (value: string) => value.trim() ? value.trim().split(/[;\s]+/).map(item => Number(item.replace(',', '.'))) : [];

function Field({ label, value, onChange, min = 0, max, step = 'any', onClear, error, help }: { label: string; value: number | string;
  onChange: (value: number) => void; min?: number; max?: number; step?: string | number; onClear?: () => void;
  error?: string; help?: string }) {
  const note = useId();
  return <label>{label}<input type="number" value={typeof value === 'number' && !Number.isFinite(value) ? '' : value}
    aria-label={label} aria-invalid={error ? true : undefined} aria-describedby={error || help ? note : undefined}
    min={min} max={max} step={step} onChange={event => {
      if (event.currentTarget.value || !onClear) onChange(event.currentTarget.valueAsNumber);
      else onClear();
    }} />{(error || help) && <small id={note} className={error ? styles.fieldError : undefined}>{error ?? help}</small>}</label>;
}

function HoursList({ label, values, change, error, help }: {
  label: string; values: number[]; change: (hours: number[]) => void; error?: string; help?: string;
}) {
  const note = useId();
  const [entry, setEntry] = useState<{ text: string; parsed: string }>();
  const formatted = values.join(' ; ');
  return <label>{label}<input type="text" value={entry?.parsed === formatted ? entry.text : formatted}
    aria-label={label} aria-invalid={error ? true : undefined} aria-describedby={error || help ? note : undefined}
    onChange={event => {
      const text = event.currentTarget.value;
      const hours = numbers(text);
      setEntry({ text, parsed: hours.join(' ; ') });
      change(hours);
    }} />{(error || help) && <small id={note} className={error ? styles.fieldError : undefined}>{error ?? help}</small>}</label>;
}

function save(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function initialCampaign({ catalog }: Assets): CampaignConfiguration {
  return { schemaVersion: 1, id: 'campagne-01', name: 'Campagne de démonstration', provenance: 'Configuration atelier Guiers',
    epoch: '2026-01-01', endDay: 7, graphId: catalog.graphId, ecologicalGeometrySha256: catalog.ecologicalGeometrySha256,
    domainSha256: catalog.domainSha256, blockedEdges: [], strategy: { mode: 'fixed', geometryId: 'G1' },
    ...generateCampaignFleet(defaultFleetTemplate) };
}

function PortOptions({ assets, ports, usage, selected }: {
  assets: Assets; ports: PortsState; usage: GuiersPort['type']; selected?: string;
}) {
  const options = campaignPortOptions(ports.items, usage, assets.network, assets.catalog.sites);
  return <>
    {selected && !options.some(port => port.id === selected) && <option value={selected} disabled>
      {ports.items.find(port => port.id === selected)?.name ?? selected} · indisponible</option>}
    {options.map(port => <option key={port.id} value={port.id}>{port.name}</option>)}
  </>;
}

function GeometryOptions({ catalog }: { catalog: FishingCatalog }) {
  return <>{catalog.geometries.map(item => <option key={item.id} value={item.id}>
    {item.id} · {item.zoneName} · {displayNumber.format(item.lengthKm)} km</option>)}</>;
}

export function StrategyEditor({ strategy, change, catalog, cycleBudget, zones, quotaError }: { strategy: CampaignStrategy;
  change: (strategy: CampaignStrategy) => void; catalog: FishingCatalog; cycleBudget: number; zones: CampaignZone[]; quotaError?: string }) {
  function select(mode: CampaignStrategy['mode']) {
    const candidates = catalog.geometries.filter(geometry => geometry.lengthKm === 2).map(geometry => geometry.id);
    if (mode === 'fixed') change({ mode, geometryId: candidates[0]! });
    else if (mode === 'manual') change({ mode });
    else if (mode === 'random') change({ mode, candidates, seed: 42 });
    else if (mode === 'balanced') change({ mode, candidates });
    else if (mode === 'weighted') change({ mode, unit: 'percent', weights: Object.fromEntries(candidates.map(id => [id, 100 / candidates.length])) });
    else change({ mode, seed: 2026, distribution: 'balanced', unit: 'count', weights: {} });
  }
  return <fieldset><legend>Stratégie spatiale</legend>
    <div className={styles.fields}>
      <label>Choix des destinations<select value={strategy.mode} onChange={event => select(event.currentTarget.value as CampaignStrategy['mode'])}>
        {Object.entries(strategyLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {strategy.mode === 'fixed' && <label>Géométrie commune<select value={strategy.geometryId}
        onChange={event => change({ ...strategy, geometryId: event.currentTarget.value })}><GeometryOptions catalog={catalog} /></select></label>}
      {strategy.mode === 'random' && <Field label="Graine spatiale" value={strategy.seed} step={1} max={0xffffffff}
        onChange={seed => change({ ...strategy, seed })} />}
      {strategy.mode === 'spatial' && <>
        <Field label="Graine de génération" value={strategy.seed} step={1} max={0xffffffff} onChange={seed => change({ ...strategy, seed })} />
        <label>Répartition des pirogues<select value={strategy.distribution} onChange={event => change({ ...strategy,
          distribution: event.currentTarget.value as typeof strategy.distribution, weights: {} })}>
          <option value="balanced">Équilibrée</option><option value="random">Tirage uniforme</option><option value="weighted">Quotas pondérés</option>
        </select></label>
        {strategy.distribution === 'weighted' && <>
          <label>Unité des quotas<select value={strategy.unit} onChange={event => change({ ...strategy,
            unit: event.currentTarget.value as typeof strategy.unit, weights: {} })}>
            <option value="count">Pirogues actives</option><option value="percent">Pourcentages</option>
          </select></label>
          {zones.map(zone => <Field key={zone.id} label={zone.name} value={strategy.weights[zone.id] ?? 0}
            max={strategy.unit === 'percent' ? 100 : undefined} step={strategy.unit === 'count' ? 1 : 'any'}
            onChange={weight => change({ ...strategy, weights: { ...strategy.weights, [zone.id]: weight } })} />)}
        </>}
      </>}
      {strategy.mode === 'weighted' && <>
        <label>Unité de répartition<select value={strategy.unit} onChange={event => change({ ...strategy,
          unit: event.currentTarget.value as 'percent' | 'count' })}><option value="percent">Pourcentages</option>
          <option value="count">Effectifs de cycles</option></select></label>
        {catalog.geometries.map(item => <Field key={item.id} label={`${item.id} · ${item.zoneName}`} value={strategy.weights[item.id] ?? 0}
          max={strategy.unit === 'percent' ? 100 : cycleBudget} step={strategy.unit === 'count' ? 1 : 'any'}
          onChange={value => change({ ...strategy, weights: { ...strategy.weights, [item.id]: value } })} />)}
      </>}
    </div>
    {(strategy.mode === 'random' || strategy.mode === 'balanced') && <div className={styles.actions}>
      {catalog.geometries.map(item => <label key={item.id}><input type="checkbox" checked={strategy.candidates.includes(item.id)}
        onChange={event => change({ ...strategy, candidates: event.currentTarget.checked ? [...strategy.candidates, item.id] :
          strategy.candidates.filter(id => id !== item.id) })} />{item.id} · {item.zoneName} · {item.lengthKm} km</label>)}
    </div>}
    {quotaError && <p role="alert" className={styles.fieldError}>{quotaError}</p>}
    <small>{strategy.mode === 'spatial' ? 'Les quotas comptent les pirogues actives. Chaque pirogue reçoit une zone pour ses cycles, sauf choix explicite au niveau du cycle.' :
      'Les quotas de destinations comptent les cycles actifs affectés automatiquement, hors zones et destinations manuelles.'}</small>
  </fieldset>;
}

export function FleetEditor({ template, setTemplate, assets, ports, generate, seed, showSessions = false, budget, lengthError, horizon }: { template: FleetTemplate;
  setTemplate: (settings: FleetTemplate) => void; assets: Assets; ports: PortsState; generate?: () => void; seed?: number;
  showSessions?: boolean; budget?: CampaignPreparationBudget; lengthError?: string; horizon?: { days: number; epoch: string } }) {
  const edit = (changes: Partial<FleetTemplate>) => setTemplate({ ...template, ...changes });
  const variation = template.variation;
  const issues = showSessions ? campaignFleetIssues({ ...template, keepInactiveCycles: true }, budget) : undefined;
  const recurring = horizon && template.duration === 'horizon';
  const weekly = template.weeklyHours ?? defaultWeeklyHours;
  const recurrence = template.frequency === 'weekly' && !issues?.weeklyHours ? {
    frequency: 'weekly' as const, weeklyHours: weekly,
  } : template.frequency === 'regular' && !issues?.intervalHours ? { frequency: 'regular' as const, intervalHours: template.intervalHours } : undefined;
  const scheduled = horizon && recurring && recurrence && !issues?.firstHour
    ? campaignDepartureHours({ ...recurrence, destinations: 'stable', missed: 'cancel' }, template.firstHour, horizon.epoch, horizon.days * 24)
    : undefined;
  const validPorts = (usage: 'boarding' | 'landing') =>
    campaignPortOptions(ports.items, usage, assets.network, assets.catalog.sites);
  return <fieldset><legend>Modèle collectif</legend>
    <div className={styles.fields}>
      <Field label="Nombre de pirogues" value={template.boatCount} min={1} step={1}
        onChange={boatCount => edit({ boatCount, activeCount: boatCount, ownerCount: boatCount })} error={issues?.boatCount} />
      <Field label="Pirogues actives" value={template.activeCount} step={1} max={template.boatCount} onChange={activeCount => edit({ activeCount })} error={issues?.activeCount} />
      <Field label="Nombre de pêcheurs" value={template.ownerCount} min={1} step={1} onChange={ownerCount => edit({ ownerCount })} error={issues?.ownerCount}
        help={showSessions ? 'Plusieurs pirogues peuvent avoir le même propriétaire.' : undefined} />
      <label>Affectation des propriétaires<select value={template.ownerAllocation} onChange={event => edit({ ownerAllocation:
        event.currentTarget.value as FleetTemplate['ownerAllocation'] })}><option value="alternating">Alternance</option><option value="grouped">Par groupes</option></select></label>
      {!template.portAssignments && <><label>Départs répartis entre les ports<select multiple size={4} value={template.startSites}
        onChange={event => edit({ startSites: Array.from(event.currentTarget.selectedOptions, option => option.value) })}>
        <PortOptions assets={assets} ports={ports} usage="boarding" /></select></label>
      <label>Port de retour commun<select value={template.returnSite} onChange={event => edit({ returnSite: event.currentTarget.value })}>
        <option value="">Même port que le départ</option><PortOptions assets={assets} ports={ports} usage="landing" /></select></label></>}
      <Field label="Vitesse de navigation (km/h)" value={template.speedKmh} min={0.01} max={100} onChange={speedKmh => edit({ speedKmh })} error={issues?.speedKmh} />
      <Field label="Filets physiques par pirogue" value={template.equipmentCount} min={1} step={1} onChange={equipmentCount => edit({ equipmentCount })} error={issues?.equipmentCount} />
      <Field label="Longueur du filet (km)" value={template.lengthKm} min={0.01} onChange={lengthKm => edit({ lengthKm })} error={issues?.lengthKm ?? lengthError} />
      <Field label={showSessions ? 'Taille de maille (mm)' : 'Maille descriptive (mm)'} value={template.meshMm ?? ''} onChange={meshMm => edit({ meshMm })} onClear={() => {
        const { meshMm: _mesh, ...rest } = template;
        setTemplate(rest);
      }} />
      {horizon && <label><span>Répéter jusqu’à la fin de la simulation</span><input type="checkbox" checked={Boolean(recurring)}
        onChange={event => edit(event.currentTarget.checked ? { duration: 'horizon',
          ...(template.frequency === 'calendar' || template.frequency === 'fixed' ? { frequency: 'regular' } : {}) }
          : { duration: 'fixed', ...(template.frequency === 'weekly' ? { frequency: 'regular' } : {}) })} /></label>}
      <label>{horizon ? 'Organisation des départs' : 'Fréquence'}<select value={template.frequency}
        onChange={event => edit({ frequency: event.currentTarget.value as FleetTemplate['frequency'] })}>
        {Object.entries(frequencyLabels).filter(([id]) => recurring ? id !== 'calendar' && id !== 'fixed' : id !== 'weekly')
          .map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      {template.frequency === 'calendar' ? <HoursList label="Calendrier (heures depuis la date de référence)" values={template.calendar}
        change={calendar => edit({ calendar })} error={issues?.calendar ?? issues?.count} /> : <>
        {!recurring && <Field label={showSessions ? 'Séances par pirogue active' : 'Cycles par pirogue active'}
          value={template.count} step={1} onChange={count => edit({ count })} error={issues?.count} />}
        {showSessions && <Field label="Cycles par séance" value={template.cyclesPerSession ?? 1} min={1} step={1}
          onChange={cyclesPerSession => edit({ cyclesPerSession })} error={issues?.cyclesPerSession} />}
        <Field label="Premier départ (h depuis la date de référence)" value={template.firstHour} onChange={firstHour => edit({ firstHour })} error={issues?.firstHour} />
      </>}
      {template.frequency === 'regular' && <Field label="Intervalle entre départs (h)" value={template.intervalHours} onChange={intervalHours => edit({ intervalHours })}
        error={issues?.intervalHours} help={showSessions ? 'Inclut l’immersion, les trajets et le retour.' : undefined} />}
      {template.frequency === 'rest' && <Field label="Repos après le retour (h)" value={template.restHours} onChange={restHours => edit({ restHours })} error={issues?.restHours} />}
      {recurring && template.frequency === 'weekly' && <>
        <Field label="Séances par semaine" value={weekly.length} min={1} max={168} step={1} onChange={count => {
          if (Number.isInteger(count) && count >= 1 && count <= 168)
            edit({ weeklyHours: Array.from({ length: count }, (_, index) => (6 + index * 168 / count) % 168).sort((a, b) => a - b) });
        }} />
        <HoursList label="Créneaux (h depuis lundi 0 h, séparés par ;)" values={weekly}
          change={weeklyHours => edit({ weeklyHours })} error={issues?.weeklyHours} />
        {!issues?.weeklyHours && <small>{weekly.map(hour => {
          const base = Date.UTC(2026, 0, 5);
          return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
            .format(base + hour * 3_600_000);
        }).join(' · ')} UTC</small>}
      </>}
      {recurring && <>
        <label>Si le départ est impossible<select value={template.missed ?? 'cancel'}
          onChange={event => edit({ missed: event.currentTarget.value as FleetTemplate['missed'] })}>
          <option value="cancel">Annuler la séance et poursuivre le calendrier</option>
          <option value="postpone">Tenter un report avant le prochain départ</option>
        </select></label>
        <label>Destinations au fil des séances<select value={template.destinations ?? 'stable'}
          onChange={event => edit({ destinations: event.currentTarget.value as FleetTemplate['destinations'] })}>
          <option value="stable">Conserver les destinations admissibles</option>
          <option value="vary">Faire varier les destinations admissibles</option>
        </select></label>
        <p className={styles.fieldNote}>{scheduled ? `${scheduled.count} départs théoriques par pirogue sans décalage individuel.` :
          'Départs calculés après les retours effectifs et le repos.'} Horizon de {horizon.days} jours.</p>
      </>}
      <Field label="Immersion (h)" value={template.immersionHours} onChange={immersionHours => edit({ immersionHours })} error={issues?.immersionHours} />
      <HoursList label="Relèves (h après pose, séparées par ;)" values={template.haulHours} change={haulHours => edit({ haulHours })}
        error={issues?.haulHours} help={showSessions ? 'Par exemple 6 ; 12 pour deux relèves, à 6 h et 12 h après la pose.' : undefined} />
      <label><span>Rester sur le site jusqu’au retrait</span><input type="checkbox" checked={template.stayAtSite}
        onChange={event => edit({ stayAtSite: event.currentTarget.checked })} /></label>
    </div>
    {seed !== undefined && <details>
      <summary>Plages et probabilités de génération</summary>
      <label><input type="checkbox" checked={Boolean(variation)} onChange={event => edit({ variation: event.currentTarget.checked ? {
        seed, departureSpreadHours: 0, maximumSpeedKmh: template.speedKmh, maximumImmersionHours: template.immersionHours,
        boardingWeights: {}, landingWeights: {},
      } : undefined })} /> Tirer les paramètres dans des plages</label>
      {variation && <><div className={styles.fields}>
        <Field label="Fenêtre des départs (h)" value={variation.departureSpreadHours}
          onChange={departureSpreadHours => edit({ variation: { ...variation, departureSpreadHours } })} />
        <Field label="Vitesse maximale (km/h)" value={variation.maximumSpeedKmh} min={template.speedKmh} max={100}
          onChange={maximumSpeedKmh => edit({ variation: { ...variation, maximumSpeedKmh } })} />
        <Field label="Immersion maximale (h)" value={variation.maximumImmersionHours} min={template.immersionHours}
          onChange={maximumImmersionHours => edit({ variation: { ...variation, maximumImmersionHours } })} />
        </div>
        {!template.portAssignments && <><fieldset><legend>Poids de tirage des ports d’embarquement</legend><div className={styles.fields}>
          {validPorts('boarding').filter(port => template.startSites.includes(port.id)).map(port => <Field key={port.id}
            label={port.name} value={variation.boardingWeights[port.id] ?? 0}
            onChange={weight => edit({ variation: { ...variation, boardingWeights: { ...variation.boardingWeights, [port.id]: weight } } })} />)}
        </div></fieldset>
        <fieldset><legend>Poids de tirage des ports de débarquement</legend><div className={styles.fields}>
          {validPorts('landing').map(port => <Field key={port.id}
            label={port.name} value={variation.landingWeights[port.id] ?? 0}
            onChange={weight => edit({ variation: { ...variation, landingWeights: { ...variation.landingWeights, [port.id]: weight } } })} />)}
        </div></fieldset>
        <small>Poids relatifs du tirage des ports. Quand tous les poids sont nuls, le modèle collectif fixe les ports.</small></>}
      </>}
    </details>}
    {generate && <button type="button" onClick={generate}>Générer la flotte</button>}
  </fieldset>;
}

function newCycleId(boat: CampaignBoat) {
  const ids = new Set(boat.cycles.map(cycle => cycle.id));
  let index = 0;
  while (ids.has(campaignIdentifier('C', index))) index++;
  return campaignIdentifier('C', index);
}

export function BoatEditor({ boat, actors, assets, ports, epoch, equipmentIds, zones, reference, update, initialCycleId, conflicts,
  showPlacementMap = true, showDefaultPorts = true, showSessions = false }: {
  boat: CampaignBoat; actors: string[]; assets: Assets; ports: PortsState; epoch: string; equipmentIds: Set<string>;
  zones: CampaignZone[]; reference: GuiersReference; update: (boat: CampaignBoat) => void;
  showPlacementMap?: boolean; showDefaultPorts?: boolean; showSessions?: boolean; initialCycleId?: string;
  conflicts?: CampaignConflict[];
}) {
  const [cycleIndex, setCycleIndex] = useState(() => Math.max(0, boat.cycles.findIndex(row => row.id === initialCycleId)));
  const [gearIndex, setGearIndex] = useState(0);
  const cycle = boat.cycles[cycleIndex];
  const gear = boat.equipment[gearIndex];
  const zone = zones.find(row => row.id === (cycle?.zoneId ?? boat.zoneId));
  const length = boat.equipment.find(item => item.id === cycle?.equipmentId)?.lengthKm;
  const destination = assets.catalog.geometries.find(item => item.id === cycle?.geometryId);
  const cycleConflict = conflicts?.find(row => row.cycleId === cycle?.id && (!cycle?.geometryId || row.geometryId === cycle.geometryId));
  const gearConflict = gear && (equipmentIds.has(gear.id) || boat.equipment.filter(item => item.id === gear.id).length > 1)
    ? 'Cet identifiant de filet est déjà utilisé dans la flotte.' : undefined;
  const lengthIssue = destination && length !== undefined && Math.abs(destination.lengthKm - length) * 1000 > fishingLimits.lengthToleranceM
    ? `Le placement ${destination.id} exige un filet de ${destination.lengthKm} km.` : undefined;
  const placements = campaignPlacements.geometries.filter(geometry => (!zone || inCampaignZone(zone, geometry)) &&
    Math.abs(geometry.lengthKm - (length ?? 0)) * 1000 <= fishingLimits.lengthToleranceM);
  const editCycle = (changes: Partial<CampaignCycle>) => update({ ...boat,
    cycles: boat.cycles.map((item, index) => index === cycleIndex ? { ...item, ...changes } : item) });
  const editGear = (changes: Partial<CampaignBoat['equipment'][number]>) => update({ ...boat,
    equipment: boat.equipment.map((item, index) => index === gearIndex ? { ...item, ...changes } : item),
    cycles: changes.id !== undefined ? boat.cycles.map(item => item.equipmentId === gear?.id
      ? { ...item, equipmentId: changes.id! } : item) : boat.cycles });
  function add(duplicate: boolean) {
    const model = duplicate && cycle ? cycle : { equipmentId: gear!.id, immersionHours: 24, haulHours: [12], stayAtSite: false };
    const departure = boat.cycles.length ? { restHours: 24 } : { startHour: 6 };
    update({ ...boat, cycles: [...boat.cycles, { ...model, id: newCycleId(boat), departure }] });
    setCycleIndex(boat.cycles.length);
  }
  return <fieldset><legend>Programme individuel</legend>
    <div className={styles.fields}>
      <label>Identifiant de la pirogue<input value={boat.id} maxLength={32}
        onChange={event => update({ ...boat, id: event.currentTarget.value })} /></label>
      <label>Nom de la pirogue<input value={boat.name ?? ''} maxLength={100}
        onChange={event => update({ ...boat, name: event.currentTarget.value || undefined })} /></label>
      <label><input type="checkbox" checked={boat.active ?? Boolean(boat.cycles.length)}
        onChange={event => update({ ...boat, active: event.currentTarget.checked })} /> Pirogue active</label>
      <label><input type="checkbox" checked={Boolean(boat.locked)}
        onChange={event => update({ ...boat, locked: event.currentTarget.checked })} /> Verrouiller le programme</label>
      {!!zones.length && <label>Zone de la pirogue<select value={boat.zoneId ?? ''}
        onChange={event => update({ ...boat, zoneId: event.currentTarget.value || undefined })}>
        <option value="">Utiliser la répartition</option>{zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
      </select></label>}
      <label>Propriétaire<select value={boat.ownerId} aria-invalid={!actors.includes(boat.ownerId) || undefined}
        onChange={event => update({ ...boat, ownerId: event.currentTarget.value })}>
        {!actors.includes(boat.ownerId) && <option value={boat.ownerId}>{boat.ownerId} · absent de la liste</option>}
        {actors.map(id => <option key={id}>{id}</option>)}</select></label>
      {showDefaultPorts && <><label>Port de départ<select value={boat.startSite} onChange={event => update({ ...boat, startSite: event.currentTarget.value })}>
        <PortOptions assets={assets} ports={ports} usage="boarding" selected={boat.startSite} /></select></label>
      <label>Port de retour<select value={boat.returnSite} onChange={event => update({ ...boat, returnSite: event.currentTarget.value })}>
        <PortOptions assets={assets} ports={ports} usage="landing" selected={boat.returnSite} /></select></label></>}
      <Field label="Vitesse de la pirogue (km/h)" value={boat.speedKmh} onChange={speedKmh => update({ ...boat, speedKmh })} />
      <label>Équipement disponible<select value={gearIndex} onChange={event => setGearIndex(Number(event.currentTarget.value))}>
        {boat.equipment.map((item, index) => <option key={index} value={index}>{item.id}</option>)}</select></label>
      {gear && <>
        <label>Identifiant du filet physique<input value={gear.id} aria-invalid={!!gearConflict || undefined}
          onChange={event => editGear({ id: event.currentTarget.value })} />{gearConflict && <small className={styles.fieldError}>{gearConflict}</small>}</label>
        <Field label="Longueur de l’équipement (km)" value={gear.lengthKm} onChange={lengthKm => editGear({ lengthKm })} />
        <Field label="Maille de l’équipement (mm)" value={gear.meshMm ?? ''} onChange={meshMm => editGear({ meshMm })} onClear={() => {
          const { meshMm: _mesh, ...rest } = gear;
          update({ ...boat, equipment: boat.equipment.map((item, index) => index === gearIndex ? rest : item) });
        }} />
      </>}
    </div>
    <div className={styles.actions}>
      <button type="button" disabled={equipmentIds.size >= campaignLimits.equipment} onClick={() => {
        let index = 0;
        while (equipmentIds.has(campaignIdentifier('F', index))) index++;
        update({ ...boat, equipment: [...boat.equipment, { id: campaignIdentifier('F', index), lengthKm: 2 }] });
        setGearIndex(boat.equipment.length);
      }}>Ajouter un filet physique</button>
      <button type="button" disabled={!gear || boat.cycles.some(item => item.equipmentId === gear.id)} onClick={() => {
        update({ ...boat, equipment: boat.equipment.filter((_, index) => index !== gearIndex) });
        setGearIndex(Math.max(0, gearIndex - 1));
      }}>Retirer le filet physique sélectionné</button>
      <label>Cycle à éditer<select value={cycleIndex} onChange={event => setCycleIndex(Number(event.currentTarget.value))}>
        {boat.cycles.map((item, index) => <option key={item.id} value={index}>{item.id}</option>)}</select></label>
      <button type="button" disabled={!gear} onClick={() => add(false)}>Ajouter un cycle</button>
      <button type="button" disabled={!cycle} onClick={() => add(true)}>Dupliquer le cycle</button>
      <button type="button" disabled={!cycle} onClick={() => {
        update({ ...boat, cycles: boat.cycles.filter((_, index) => index !== cycleIndex) });
        setCycleIndex(Math.max(0, cycleIndex - 1));
      }}>Supprimer le cycle</button>
    </div>
    {cycle && <div className={styles.fields} key={cycle.id}>
      <label>Identifiant du cycle<input defaultValue={cycle.id} maxLength={32}
        onBlur={event => editCycle({ id: event.currentTarget.value })} /></label>
      {showSessions && <>
        <label>Identifiant de séance<input defaultValue={cycle.sessionId ?? ''} maxLength={32}
          onBlur={event => editCycle({ sessionId: event.currentTarget.value.trim() || undefined })} /></label>
        <Field label="Vitesse propre au cycle (km/h)" value={cycle.speedKmh ?? ''} min={.01} max={100}
          onChange={speedKmh => editCycle({ speedKmh })} onClear={() => editCycle({ speedKmh: undefined })} />
      </>}
      <label>Équipement du cycle<select value={cycle.equipmentId} onChange={event => editCycle({ equipmentId: event.currentTarget.value })}>
        {boat.equipment.map(item => <option key={item.id}>{item.id}</option>)}</select></label>
      <label>Destination du cycle<select value={cycle.geometryId ?? ''} onChange={event => {
        const geometryId = event.currentTarget.value;
        if (geometryId) editCycle({ geometryId });
        else update({ ...boat, cycles: boat.cycles.map((item, index) => {
          if (index !== cycleIndex) return item;
          const { geometryId: _geometryId, ...automatic } = item;
          return automatic;
        }) });
      }} aria-invalid={!!lengthIssue || cycleConflict?.code === 'DESTINATION_UNREACHABLE' || undefined}><option value="">Utiliser la stratégie</option><GeometryOptions catalog={assets.catalog} />
        <GeometryOptions catalog={{ ...assets.catalog, geometries: placements }} /></select></label>
      {!!zones.length && <label>Zone du cycle<select value={cycle.zoneId ?? ''} onChange={event =>
        editCycle({ zoneId: event.currentTarget.value || undefined, geometryId: undefined })}>
        <option value="">Zone de la pirogue</option>{zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
      </select></label>}
      <label>Port d’embarquement du cycle<select value={cycle.boardingSite ?? ''}
        onChange={event => editCycle({ boardingSite: event.currentTarget.value || undefined })}>
        <option value="">Port où se trouve la pirogue</option><PortOptions assets={assets} ports={ports} usage="boarding" selected={cycle.boardingSite} />
      </select></label>
      {!cycle.stayAtSite && <label>Port d’attente après la pose<select value={cycle.waitingSite ?? ''}
        onChange={event => editCycle({ waitingSite: event.currentTarget.value || undefined })}>
        <option value="">Port d’origine du cycle</option><PortOptions assets={assets} ports={ports} usage="both" selected={cycle.waitingSite} />
      </select></label>}
      <label>Port de débarquement du cycle<select value={cycle.landingSite ?? ''}
        onChange={event => editCycle({ landingSite: event.currentTarget.value || undefined })}>
        <option value="">Port de retour de la pirogue</option><PortOptions assets={assets} ports={ports} usage="landing" selected={cycle.landingSite} />
      </select></label>
      <label>Déclenchement du cycle<select value={'startHour' in cycle.departure ? 'start' : 'rest'} onChange={event =>
        editCycle({ departure: event.currentTarget.value === 'start' ? { startHour: 6 } : { restHours: 24 } })}>
        <option value="start">Date et heure explicites</option>{cycleIndex > 0 && <option value="rest">Après retour et repos</option>}</select></label>
      {'startHour' in cycle.departure ? <label>Date et heure du départ (UTC)<input type="datetime-local" step={1}
        aria-label="Date et heure du départ (UTC)" aria-invalid={cycleConflict?.operation === 'deploy' || undefined}
        value={Number.isFinite(Date.parse(epoch) + cycle.departure.startHour * 3600000)
          ? new Date(Date.parse(epoch) + cycle.departure.startHour * 3600000).toISOString().slice(0, 19) : ''}
        onChange={event => editCycle({ departure: { startHour: (Date.parse(event.currentTarget.value + 'Z') - Date.parse(epoch)) / 3600000 } })} />
        {cycleConflict?.operation === 'deploy' && <small className={styles.fieldError}>{cycleConflict.message}</small>}
      </label> : <Field label="Repos du cycle (h)" value={cycle.departure.restHours}
        onChange={restHours => editCycle({ departure: { restHours } })} />}
      <Field label="Immersion du cycle (h)" value={cycle.immersionHours} onChange={immersionHours => editCycle({ immersionHours })}
        error={cycleConflict?.code === 'REMOVE_TOO_SOON' ? cycleConflict.message : undefined} />
      {(lengthIssue || cycleConflict?.code === 'NET_LENGTH') && <small className={styles.fieldError}>{lengthIssue ?? cycleConflict?.message}</small>}
      <HoursList label="Relèves du cycle (h après pose)" values={cycle.haulHours} change={haulHours => editCycle({ haulHours })}
        error={campaignHaulError(cycle.haulHours, cycle.immersionHours) ?? (cycleConflict?.operation === 'haul' ? cycleConflict.message : undefined)} />
      <label><span>Rester sur le lieu de pêche</span><input type="checkbox" checked={cycle.stayAtSite}
        onChange={event => editCycle({ stayAtSite: event.currentTarget.checked })} /></label>
    </div>}
    {showPlacementMap && cycle && placements.length > 0 && <details>
      <summary>Choisir le filet du cycle sur la carte</summary>
      <div className={styles.map}><GeoAtlasMap features={[]} onSelect={() => {}} simulation={{ cells: reference.cells,
        fill: () => '#c4e1e9', showBoundaries: false,
        overlay: (project, zoom) => <PlacementLines geometries={placements} project={project} zoom={zoom}
          selected={cycle.geometryId ? [cycle.geometryId] : []} choose={geometryId => editCycle({ geometryId })} /> }} /></div>
    </details>}
  </fieldset>;
}

function Metrics({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className={styles.metrics}>{entries.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}

function CampaignResults({ run, preview, assets, reference, sig, ports, reserves, onlyBoat }: {
  run: CampaignRun; preview: CampaignPreview; assets: Assets; reference: GuiersReference;
  sig: SigState; ports: PortsState; reserves: Reserves; onlyBoat: string;
}) {
  const activity = run.mode === 'fishing' ? run.result : run.result.activity;
  const [day, setDay] = useState(0);
  const [selectedBoat, setBoat] = useState<string>();
  const [selectedNet, setNet] = useState<string>();
  const [cell, setCell] = useState<string>();
  const fleetMap = useFleetMap();
  const geography = guiersSigView(sig);
  const reserveView = useReserveView(reserves, preview.program.reserves, true);
  const edges = useMemo(() => new Map(assets.network.edges.map(edge => [edge.id, edge])), [assets]);
  const sites = useMemo(() => new Map(assets.network.sites.map(site => [site.id, site])), [assets]);
  const nodes = useMemo(() => new Map(assets.network.nodes.map(node => [node.id, node.coordinates])), [assets]);
  const geometries = useMemo(() => new Map(activity.geometries.map(geometry => [geometry.id, geometry.coordinates])), [activity]);
  const equipment = useMemo(() => new Map(preview.assignments.map(row => [row.nativeNetId, row.equipmentId])), [preview]);
  const nets = physicalFleetNets(preview.document.configuration.boats, activity.nets, row => ({
    phase: netPhaseAt(row, day), day: row.events.findLast(event => event.day <= day)?.day ?? -Infinity,
    geometry: geometries.get(row.geometryId),
  }), equipment);
  const owners = activeNetOwners(nets);
  const boats = activity.boats.map(boat => fleetBoatAt(boat, day, edges, nodes, sites, owners));
  const vessel = boats.find(boat => boat.id === selectedBoat && (!onlyBoat || boat.id === onlyBoat));
  const program = preview.document.configuration.boats.find(boat => boat.id === selectedBoat);
  const dates = useMemo(() => [...new Set([0, activity.endDay, ...activity.events.map(event => event.day),
    ...activity.boats.flatMap(boat => boat.trips.flatMap(trip => [trip.startDay, trip.finishDay,
      ...trip.segments.map(segment => (segment.fromDay + segment.toDay) / 2)]))])].sort((a, b) => a - b), [activity]);
  const selectNet = (id: string) => { setNet(id); setBoat(nets.find(net => net.id === id)?.boatId); };
  const ecology = run.mode !== 'fishing' ? run.result : undefined;
  const frame = ecology ? coupledFrameAt(ecology.series.dates, day) : 0;
  const effort = effortAt(activity.effort.lake, day);
  const effective = activity.pressure && effectivePressureAt(activity.pressure.lake, day);
  const mass = ecology?.series.mass.slice(frame * 3, frame * 3 + 3);
  const recovery = ecology?.recovery?.series.mass.slice(frame * 3, frame * 3 + 3);
  const production = ecology?.kind === 'guiers-ecology' && ecology.parameters.growthPerDay > 0 ? ecology.series.productionTotalKg[frame] : undefined;
  const netIndex = useMemo(() => new Map(activity.nets.map((net, index) => [net.id, index])), [activity]);
  const captures = useMemo(() => {
    if (!ecology) return undefined;
    const values = new Float64Array(activity.nets.length);
    const offset = frame * ecology.shares.length;
    ecology.shares.forEach((share, index) => { values[share.net]! += ecology.series.shares[3 * (offset + index) + 2]!; });
    return values;
  }, [activity, ecology, frame]);
  const capture = (id: string) => captures?.[netIndex.get(id)!];
  const netsByBoat = useMemo(() => {
    const index = new Map<string, typeof activity.nets>();
    for (const net of activity.nets) {
      let nets = index.get(net.boatId);
      if (!nets) index.set(net.boatId, nets = []);
      nets.push(net);
    }
    return index;
  }, [activity]);
  const display = (value: number | undefined, unit: string) => value === undefined ? '—' : `${displayNumber.format(value)} ${unit}`;
  const tripsByNet = new Map<string, typeof activity.boats[number]['trips']>();
  for (const { trips } of activity.boats) for (const trip of trips) {
    const sequence = tripsByNet.get(trip.netId) ?? [];
    sequence.push(trip);
    tripsByNet.set(trip.netId, sequence);
  }
  const cycles = preview.assignments.map(item => {
    const trips = tripsByNet.get(item.nativeNetId);
    if (!trips || day < trips[0]!.startDay) return 'waiting';
    if (day >= trips.at(-1)!.finishDay) return 'done';
    return 'started';
  });
  const navigated = activity.boats.flatMap(boat => boat.trips).flatMap(trip => trip.segments).reduce((sum, segment) =>
    sum + (segment.toM - segment.fromM) * Math.min(1, Math.max(0, (day - segment.fromDay) / (segment.toDay - segment.fromDay))), 0) / 1000;
  return <section aria-label="Résultats de la campagne">
    <h3>Résultats de la campagne</h3>
    <p>{routeLabels[run.mode]} · moteur Irritator<br /><small className={styles.hash}>SHA-256 du moteur {run.runnerSha256}</small></p>
    <SpatialFullscreen exclusive active label="Carte des résultats de la campagne" className={styles.map}>
      <label>Jour de lecture de la campagne <input type="range" min={0} max={activity.endDay} step="any" value={day}
        onChange={event => setDay(Number(event.currentTarget.value))} /> {dateAt(preview.document.configuration.epoch, day)}</label>
      <div className={styles.actions}>
        <button type="button" disabled={day === 0} onClick={() => setDay(dates.findLast(date => date < day) ?? 0)}>Date précédente</button>
        <button type="button" disabled={day === activity.endDay}
          onClick={() => setDay(dates.find(date => date > day) ?? activity.endDay)}>Date suivante</button>
      </div>
      <FleetMapPanel boats={boats} nets={nets} controller={fleetMap} onBoat={setBoat} onNet={selectNet} onlyBoat={onlyBoat} />
      <GuiersPortLayers ports={ports} />
      <GeoAtlasMap features={[]} selected={cell} onSelect={setCell} simulation={{ cells: reference.cells, showBoundaries: false,
        fill: () => '#aed9e5', geography: geography.geography, geographyRestricted: geography.restricted,
        ports: portMapLayer(ports), reserves: reserveMapLayer(reserves, reserveView, day),
        overlay: (project, _zoom, unit) => <FleetMapLayer boats={boats} nets={nets} project={project} unit={unit}
          controller={fleetMap} selectedBoat={selectedBoat} selectedNet={selectedNet} onlyBoat={onlyBoat}
          onBoat={setBoat} onNet={selectNet} />,
      }} />
      <GuiersPortLegend ports={ports} />
      <div className={styles.actions}>
        <label>Pirogue à examiner <select value={selectedBoat ?? ''} onChange={event => { setBoat(event.currentTarget.value); setNet(undefined); }}>
          <option value="">Choisir</option>{boats.filter(boat => !onlyBoat || boat.id === onlyBoat)
            .map(boat => <option key={boat.id}>{boat.id}</option>)}
        </select></label>
        <label>Filet à examiner <select value={selectedNet ?? ''} onChange={event => selectNet(event.currentTarget.value)}>
          <option value="">Choisir</option>{nets.filter(net => !onlyBoat || net.boatId === onlyBoat)
            .map(net => <option key={net.id} value={net.id}>{net.id} · {fleetNetPhase[net.phase]}</option>)}
        </select></label>
      </div>
      {vessel && program && <p aria-label="Pirogue sélectionnée">{vessel.id} · {vessel.phase} ·
        {' '}{program.startSite} → {preview.assignments.filter(row => row.boatId === vessel.id).map(row => row.geometryId).join(', ') || 'repos'}
        {' '}· {program.speedKmh} km/h · Captures {display(ecology ? (netsByBoat.get(vessel.id) ?? [])
          .reduce((sum, net) => sum + (capture(net.id) ?? 0), 0) : undefined, 'kg')}</p>}
    </SpatialFullscreen>
    {ecology && <p>Stocks et captures à la dernière observation disponible, jour {displayNumber.format(ecology.series.dates[frame]!)}.</p>}
    <Metrics entries={[
      ['Biomasse libre', display(mass?.[0], 'kg')], ['Production nette cumulée', display(production, 'kg')],
      ['Poissons dans les filets', display(recovery?.[0], 'kg')], ['Poissons récupérés', display(recovery?.[1], 'kg')],
      ['Captures cumulées', display(mass?.[1], 'kg')],
      ['Longueur nominale active', display(effort.activeKm, 'km')], ['Effort nominal cumulé', display(effort.cumulativeKmHours, 'km·h')],
      ...(effective ? [['Longueur effective équivalente', display(effective.activeKm, 'km')],
        ['Effort effectif cumulé', display(effective.cumulativeKmHours, 'km·h')],
        ['Pression évitée', display(effort.cumulativeKmHours - effective.cumulativeKmHours, 'km·h')]] as [string, ReactNode][] : []),
      ['Cycles terminés', cycles.filter(phase => phase === 'done').length],
      ['Cycles en cours', cycles.filter(phase => phase === 'started').length],
      ['Cycles non démarrés', cycles.filter(phase => phase === 'waiting').length], ['Distance naviguée', display(navigated, 'km')],
      ['CPUE nominale', display(mass && effortAt(activity.effort.lake, ecology!.series.dates[frame]!).cumulativeKmHours > 0
        ? mass[1]! / effortAt(activity.effort.lake, ecology!.series.dates[frame]!).cumulativeKmHours : undefined, 'kg/(km·h)')],
      ...(activity.pressure && ecology ? [['CPUE effective', (() => {
        const denominator = effectivePressureAt(activity.pressure.lake, ecology.series.dates[frame]!).cumulativeKmHours;
        return display(denominator > 0 ? mass![1]! / denominator : undefined, 'kg/(km·h)');
      })()]] as [string, ReactNode][] : []),
      ['Résidu des trois stocks', display(recovery?.[2], 'kg')],
      ['Résidu local maximal', display(ecology?.diagnostics.maximumLocalResidualKg, 'kg')],
    ]} />
    <div className={styles.table}><table><caption>Effort et captures par zone</caption><thead><tr><th>Zone</th><th>Effort</th><th>Captures</th></tr></thead><tbody>
      {[...new Set(preview.assignments.map(item => item.zoneId))].sort().map(id => <tr key={id}><th scope="row">{id}</th>
        <td>{display(effortAt(activity.effort.zones[id] ?? [], day).cumulativeKmHours, 'km·h')}</td>
        <td>{display(ecology ? preview.assignments.filter(item => item.zoneId === id)
          .reduce((sum, item) => sum + capture(item.nativeNetId)!, 0) : undefined, 'kg')}</td></tr>)}
    </tbody></table></div>
    <details><summary>Captures par pirogue et par propriétaire</summary><div className={styles.table}><table>
      <thead><tr><th>Pirogue</th><th>Propriétaire</th><th>Captures</th></tr></thead><tbody>
        {activity.boats.map(boat => <tr key={boat.id}><th scope="row">{boat.id}</th><td>{boat.ownerId}</td><td>
          {display(ecology ? (netsByBoat.get(boat.id) ?? []).reduce((sum, net) => sum + capture(net.id)!, 0) : undefined, 'kg')}
        </td></tr>)}
      </tbody></table></div></details>
  </section>;
}

function CampaignCalendar({ preview, run, boat }: { preview: CampaignPreview; run: CampaignRun | undefined; boat: string }) {
  const [equipment, setEquipment] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 100;
  const rows = preview.assignments.filter(row => (!boat || row.boatId === boat) &&
    `${row.equipmentId} ${row.nativeNetId}`.toLowerCase().includes(equipment.toLowerCase()))
    .flatMap(row => row.operations.map((operation, index) => ({ row, operation, index })));
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / pageSize) - 1));
  const { epoch } = preview.document.configuration;
  const activity = run && (run.mode === 'fishing' ? run.result : run.result.activity);
  const observed = new Map(activity?.events.map(event => [event.tripId, event.day]));
  const trips = new Map(preview.program.boats.flatMap(boat => boat.trips.map(trip => [trip.id, trip] as const)));
  return <><div className={styles.actions}>
    <label>Rechercher un équipement<input type="search" value={equipment} onChange={event => { setEquipment(event.currentTarget.value); setPage(0); }} /></label>
    {rows.length > pageSize && <>
      <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Page précédente</button>
      <span>{current * pageSize + 1}–{Math.min(rows.length, (current + 1) * pageSize)} sur {rows.length} opérations</span>
      <button type="button" disabled={(current + 1) * pageSize >= rows.length} onClick={() => setPage(current + 1)}>Page suivante</button>
    </>}
  </div><div className={styles.table} tabIndex={0} aria-label="Calendrier des activités"><table>
    <caption>Calendrier {boat || 'de la flotte'}</caption>
    <thead><tr><th>Pirogue</th><th>Cycle</th><th>Équipement / instance</th><th>Destination</th><th>Opération</th>
      <th>Itinéraire</th><th>Demande</th><th>Départ planifié</th><th>Opération planifiée</th><th>Fin du trajet</th>{run && <th>Opération exécutée</th>}</tr></thead>
    <tbody>{rows.slice(current * pageSize, (current + 1) * pageSize).map(({ row, operation, index }) => {
      const requested = row.requestedDeparture;
      const day = observed.get(operation.tripId);
      const trip = trips.get(operation.tripId)!;
      return <tr key={operation.tripId}><th scope="row">{row.boatId}</th><td>{row.cycleId}</td><td>{row.equipmentId} / {row.nativeNetId}</td>
        <td title={`Candidats admissibles : ${row.candidates.join(', ')}`}>{row.geometryId} · {row.zoneId}</td><td>{operationLabels[operation.kind]}</td>
        <td>{trip.origin} → {trip.destination}{trip.roundTrip && ` → ${trip.returnSite ?? trip.origin}`}</td>
        <td>{index === 0 ? 'startHour' in requested ? dateAt(epoch, requested.startHour / 24) : `Repos ${requested.restHours} h` :
          `+${displayNumber.format(24 * (operation.operationDay - row.operations[0]!.operationDay))} h après pose`}</td>
        <td>{dateAt(epoch, operation.departureDay)}</td><td>{dateAt(epoch, operation.operationDay)}</td>
        <td>{dateAt(epoch, operation.finishDay)}</td>{run && <td>{day === undefined ? '—' : dateAt(epoch, day)}</td>}</tr>;
    })}</tbody>
  </table></div></>;
}

function CampaignMap({ preview, assets, reference, sig, ports, reserves, boat, group, chooseBoat }: {
  preview: CampaignPreview; assets: Assets; reference: GuiersReference; sig: SigState; ports: PortsState;
  reserves: Reserves; boat: string; group: string[]; chooseBoat: (id: string) => void;
}) {
  const view = guiersSigView(sig);
  const reserveView = useReserveView(reserves, preview.program.reserves, true);
  const [filter, setFilter] = useState('all');
  const [cycle, setCycle] = useState('');
  const [zone, setZone] = useState('');
  const [showRoutes, setShowRoutes] = useState(true);
  const routes = useMemo(() => new Map(assets.network.edges.map(edge => [edge.id, edge])), [assets.network]);
  const assignments = preview.assignments.filter(item => (!boat || item.boatId === boat) &&
    (filter !== 'group' || group.includes(item.boatId)) && (!cycle || item.cycleId === cycle) && (!zone || item.zoneId === zone));
  const used = new Set(assignments.map(item => item.geometryId));
  const sites = new Map(assets.network.sites.map(site => [site.id, site]));
  const plannedBoats = preview.program.boats.filter(item => assignments.some(row => row.boatId === item.id));
  const visibleRoutes = new Map<string, string>();
  if (showRoutes) for (const row of assignments) for (const trip of row.operations)
    for (const edge of trip.route ?? []) visibleRoutes.set(edge.edgeId, row.zoneId);
  const [cell, setCell] = useState<string>();
  return <SpatialFullscreen exclusive active label="Carte de la campagne" className={styles.map}>
    <div className={styles.fields}>
      <label><input type="checkbox" checked={showRoutes} onChange={event => setShowRoutes(event.currentTarget.checked)} /> Trajets prévus</label>
      <label>Pirogues sur la carte<select value={filter} onChange={event => setFilter(event.currentTarget.value)}>
        <option value="all">Toutes</option><option value="group">Groupe sélectionné</option></select></label>
      <label>Zone sur la carte<select value={zone} onChange={event => setZone(event.currentTarget.value)}>
        <option value="">Toutes</option>{[...new Set(preview.assignments.map(row => row.zoneId))].map(id =>
          <option key={id} value={id}>{preview.document.configuration.zones?.find(item => item.id === id)?.name ?? id}</option>)}
      </select></label>
      <label>Cycle sur la carte<select value={cycle} onChange={event => setCycle(event.currentTarget.value)}>
        <option value="">Tous</option>{[...new Set(preview.assignments.map(row => row.cycleId))].map(id => <option key={id}>{id}</option>)}
      </select></label>
      <label>Pirogue à inspecter<select value={boat} onChange={event => chooseBoat(event.currentTarget.value)}>
        <option value="">Toutes</option>{preview.program.boats.map(row => <option key={row.id}>{row.id}</option>)}
      </select></label>
    </div>
    <GeoAtlasMap features={[]} selected={cell} onSelect={setCell} simulation={{ cells: reference.cells, showBoundaries: false,
      fill: () => '#aed9e5', geography: view.geography, geographyRestricted: view.restricted, ports: portMapLayer(ports),
      reserves: reserveMapLayer(reserves, reserveView, 0), overlay: (project, zoom) => <>
        {[...visibleRoutes].map(([edgeId, zoneId]) => <polyline key={edgeId} data-planned-route={edgeId}
          points={routes.get(edgeId)?.coordinates.map(point => project(point).join(',')).join(' ')}
          vectorEffect="non-scaling-stroke" strokeWidth="1.8" strokeDasharray="4 3" fill="none" pointerEvents="none"
          stroke={zoneId === 'sud' ? '#a15a12' : zoneId === 'centre' ? '#13735b' : '#1d4986'} />)}
        <PlacementLines geometries={[...assets.catalog.geometries, ...campaignPlacements.geometries].filter(item => used.has(item.id))}
          project={project} zoom={zoom} selected={[...used]} />
        {[...new Set(plannedBoats.map(row => row.initialSite))].map(id => {
          const site = sites.get(id);
          if (!site) return null;
          const group = plannedBoats.filter(row => row.initialSite === id);
          const [x, y] = project(site.coordinates);
          return <g key={id} aria-label={`${id} · ${group.length} pirogues au départ`}>
            <circle cx={x} cy={y} r={5 / zoom} fill="#174e66" stroke="white" strokeWidth={1 / zoom} />
            <text x={x + 7 / zoom} y={y - 5 / zoom} fontSize={13 / zoom} fill="#163543"
              stroke="white" strokeWidth={3 / zoom} paintOrder="stroke">{id} · {group.length}</text>
          </g>;
        })}
      </> }} />
    <p>Trajets prévus en pointillés. Filets prévus en brun. Réserves affichées à J0 et vérifiées à chaque date du programme.</p>
  </SpatialFullscreen>;
}

export function GuiersCampaignPanel({ draft, assets, reference, ports, reserves, sig, target, onResult, initiallyOpen = false }: {
  draft: CampaignDraft; assets: Assets | undefined; reference: GuiersReference; ports: PortsState; reserves: Reserves; sig: SigState;
  target: CampaignTarget; onResult: (run: CampaignRun, preview: CampaignPreview) => void; initiallyOpen?: boolean;
}) {
  const [mode, setMode] = useState<'collective' | 'individual'>('collective');
  const [template, setTemplate] = useState(defaultFleetTemplate);
  const [query, setQuery] = useState('');
  const [boatIndex, setBoatIndex] = useState(0);
  const [selection, setSelection] = useState<string[]>([]);
  const [calendarFilter, setCalendarFilter] = useState(false);
  const [actorIndex, setActorIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const budgets = useGuiersCampaignBudgets();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<{ id: string; title: string }>();
  const [archiveJob, setArchiveJob] = useState('');
  const [validated, setValidated] = useState<{ preview: CampaignPreview; key: string }>();
  const [proposed, setProposed] = useState<{ preview: CampaignPreview; key: string; ids: string[] }>();
  const [observed, setObserved] = useState<{ run: CampaignRun; preview: CampaignPreview }>();
  const [comparison, setComparison] = useState<{ campaignSha256: string; nativeSha256: string; rows: CampaignPressureComparison[] }>();
  const request = useRef<AbortController | undefined>(undefined);
  const radioName = useId();
  const source = draft.configuration ?? (assets ? initialCampaign(assets) : undefined);
  const configuration = source && (reserves.configuration ? { ...source, reserves: reserves.configuration } : source);
  const key = JSON.stringify([configuration, target]);
  const preview = validated?.key === key ? validated.preview : undefined;
  const run = observed?.preview.token === preview?.token ? observed?.run : undefined;
  const comparisonReserve = preview?.program.reserves?.reserves.length === 1 ? preview.program.reserves.reserves[0] : undefined;
  const comparisonCoefficient = comparisonReserve?.policy === 'fishing' && comparisonReserve.application?.mode === 'residual-pressure' &&
    preview?.target.mode !== 'fishing' ? comparisonReserve.application.coefficient : undefined;
  const selected = configuration?.boats[boatIndex];
  const visible = configuration?.boats.map((boat, index) => ({ boat, index })).filter(({ boat }) =>
    `${boat.id} ${boat.name ?? ''} ${boat.ownerId} ${boat.startSite} ${boat.returnSite}`.toLowerCase().includes(query.toLowerCase())) ?? [];
  const referencedPorts = (rows: CampaignBoat[]) => new Set(rows.flatMap(boat => [boat.startSite, boat.returnSite,
    ...boat.cycles.flatMap(cycle => [cycle.boardingSite, cycle.waitingSite, cycle.landingSite])]).filter(id => id?.startsWith('P-')));
  function withPorts(next: CampaignConfiguration) {
    const ids = referencedPorts(next.boats);
    const archive = new Map(next.ports?.map(port => [port.id, port]));
    for (const port of ports.items) if (ids.has(port.id) && !archive.has(port.id)) archive.set(port.id, port);
    const snapshot = [...archive.values()].filter(port => ids.has(port.id));
    return { ...next, ports: snapshot.length ? snapshot : undefined };
  }
  const update = (change: Partial<CampaignConfiguration>) => configuration && draft.setConfiguration(withPorts({ ...configuration, ...change }));
  useEffect(() => () => request.current?.abort(), []);

  function applyReserves() {
    if (!configuration) return;
    const { reserves: _previous, ...rest } = configuration;
    const next = reserves.configuration;
    draft.setConfiguration({ ...rest, ...(next ? { reserves: next } : {}) });
  }

  function generate(toSelection = false) {
    if (!configuration) return;
    setError('');
    try {
      if (!toSelection) {
        const spatial = configuration.strategy.mode === 'spatial' ? configuration.strategy : undefined;
        const generated = generateCampaignFleet({ ...template, keepInactiveCycles: Boolean(spatial),
          variation: spatial && template.variation ? { ...template.variation, seed: spatial.seed } : undefined }, budgets?.preparation);
        const locked = new Map(configuration.boats.filter(boat => boat.locked).map(boat => [boat.id, boat]));
        const boats = generated.boats.map(boat => locked.get(boat.id) ?? boat);
        for (const boat of locked.values()) if (!boats.some(row => row.id === boat.id)) boats.push(boat);
        const actors = [...new Set([...generated.actors, ...[...locked.values()].map(boat => boat.ownerId)])];
        const next = withPorts({ ...configuration, actors, boats });
        if (locked.size) {
          void propose(next, boats.filter(boat => !boat.locked).map(boat => boat.id));
          return;
        }
        draft.setConfiguration(next);
        setBoatIndex(0); setActorIndex(0); setSelection([]); setQuery('');
        return;
      }
      if (!selection.length) return;
      const model = generateCampaignFleet({ ...template, boatCount: 1, activeCount: 1, ownerCount: 1 }).boats[0]!;
      update({ boats: configuration.boats.map(boat => {
        if (!selection.includes(boat.id) || !boat.equipment.length || boat.locked) return boat;
        return { ...boat, speedKmh: model.speedKmh, cycles: model.cycles.map((cycle, index) => ({ ...cycle,
          equipmentId: boat.equipment[index % boat.equipment.length]!.id })) };
      }) });
    } catch (failure) { setError(errorText(failure)); }
  }

  async function propose(next: CampaignConfiguration, ids: string[]) {
    if (request.current || !ids.length) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setProposed(undefined);
    try {
      const response = await requestApiJson('/api/v2/guiers-campaign/preview', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ configuration: next, target }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]),
      });
      if (!controller.signal.aborted) setProposed({ preview: response as CampaignPreview, key, ids });
    } catch (failure) {
      if (!controller.signal.aborted) setError(errorText(failure));
    } finally { request.current = undefined; setBusy(false); }
  }

  function regenerate(ids: string[]) {
    if (!configuration) return;
    const eligible = new Set(configuration.boats.filter(boat => ids.includes(boat.id) && boat.cycles.length && !boat.locked).map(boat => boat.id));
    const boats = configuration.boats.map(boat => !eligible.has(boat.id) ? boat : { ...boat,
      generation: ((boat.generation ?? 0) + 1) >>> 0, cycles: boat.cycles.map(cycle => ({ ...cycle, geometryId: undefined })) });
    void propose(withPorts({ ...configuration, boats }), [...eligible]);
  }

  function editBoat(boat: CampaignBoat) {
    if (!configuration || !selected) return;
    if (boat.locked && !selected.locked) {
      const rows = validated?.preview.assignments.filter(row => row.boatId === boat.id) ?? [];
      if (rows.length && configuration.strategy.mode === 'spatial') {
        boat = { ...boat, zoneId: boat.zoneId ?? rows[0]!.zoneId, cycles: boat.cycles.map(cycle => {
          const assigned = rows.find(row => row.cycleId === cycle.id);
          return assigned && !cycle.geometryId && (!cycle.zoneId || cycle.zoneId === assigned.zoneId) ? {
            ...cycle, geometryId: assigned.geometryId,
          } : cycle;
        }) };
      }
    }
    update({ boats: configuration.boats.map((item, index) => index === boatIndex ? boat : item) });
  }

  async function send(action: 'preview' | 'run' | 'import' | 'export' | 'archive', body: unknown) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      if ((action === 'run' || action === 'archive') && preview) {
        const workshop = await selectedWorkshop();
        if (action === 'archive' || workshop?.autoSave) {
          const entry = await experiments<ExperimentEntry>('/runs', { token: preview.token, sessionId: workshop?.id });
          setSaved({ id: entry.manifest.id, title: 'Ouvrir l’exécution dans la bibliothèque' });
          window.location.assign(`${libraryUrl}?run=${entry.manifest.id}`);
          return;
        }
      }
      const response = await requestApiJson(`/api/v2/guiers-campaign/${action}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(Math.max(65000, (budgets?.execution.timeoutMs ?? 0) + 30000))]),
      });
      if (controller.signal.aborted) return;
      if (action === 'preview') setValidated({ preview: response as CampaignPreview, key });
      if (action === 'run' && preview) {
        const result = response as CampaignRun;
        if (result.mode !== preview.target.mode || result.nativeSha256 !== preview.native.sha256 ||
            result.campaignSha256 !== preview.document.sha256) throw new Error('La réponse ne correspond pas à l’aperçu validé.');
        onResult(result, preview);
        setObserved({ run: result, preview });
      }
      if (action === 'import') {
        draft.setConfiguration((response as CampaignDocument).configuration);
        setBoatIndex(0); setActorIndex(0); setSelection([]); setQuery('');
      }
      if (action === 'export') save(`${configuration?.id}.campagne.json`, response);
    } catch (failure) { if (!controller.signal.aborted) setError(errorText(failure)); }
    finally { request.current = undefined; setBusy(false); }
  }

  async function saveDraft() {
    if (!configuration) return;
    setBusy(true);
    setError('');
    try {
      const workshop = await selectedWorkshop();
      await experiments('/scenarios', { configuration, target, sessionId: workshop?.id });
      setSaved({ id: '', title: 'Brouillon enregistré · Ouvrir la bibliothèque' });
    } catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }

  async function comparePressure(archive = false) {
    if (!preview || comparisonCoefficient === undefined || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    const campaignSha256 = preview.document.sha256;
    const nativeSha256 = preview.native.sha256;
    const rows = comparison?.campaignSha256 === campaignSha256 && comparison.nativeSha256 === nativeSha256 ? [...comparison.rows] : [];
    const variants = [null, ...new Set([...residualPressurePresets.map(value => value / 100), comparisonCoefficient])];
    try {
      const workshop = await selectedWorkshop();
      if (archive || workshop?.autoSave) {
        const group = await experiments<ExperimentComparison>('/comparisons', { kind: 'pressure', token: preview.token,
          title: `${configuration?.name ?? 'Campagne'} · pressions résiduelles`.slice(0, 200), sessionId: workshop?.id });
        setSaved({ id: '', title: 'Comparaison enregistrée · Ouvrir la bibliothèque' });
        const archived: CampaignPressureComparison[] = [];
        for (const coefficient of variants) {
          if (controller.signal.aborted) break;
          const row = await experiments<ExperimentEntry>(`/comparisons/${group.id}/variant`, { coefficient, token: preview.token });
          setArchiveJob(row.manifest.id);
          if (controller.signal.aborted) { await experiments(`/runs/${row.manifest.id}/cancel`, {}); break; }
          const result = await waitForArchivedRun(row.manifest.id, controller.signal);
          setArchiveJob('');
          if (result.manifest.status !== 'completed' || !result.manifest.summary.pressure)
            throw new Error(result.manifest.diagnostic?.message ?? 'Variante archivée sans résultat complet.');
          archived.push(result.manifest.summary.pressure);
          setComparison({ campaignSha256, nativeSha256, rows: [...archived] });
        }
        return;
      }
      for (const coefficient of variants) {
        if (rows.some(row => row.coefficient === coefficient)) continue;
        try {
          const item = await requestApiJson('/api/v2/guiers-campaign/compare-pressure', {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: preview.token, coefficient }),
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(Math.max(65000, (budgets?.execution.timeoutMs ?? 0) + 30000))]),
          }) as CampaignPressureComparison;
          if (controller.signal.aborted) break;
          if (item.originalCampaignSha256 !== campaignSha256 || item.originalNativeSha256 !== nativeSha256 || item.coefficient !== coefficient)
            throw new Error('La variante ne correspond pas au programme nominal validé.');
          rows.push(item);
          setComparison({ campaignSha256, nativeSha256, rows: [...rows] });
        } catch (failure) {
          if (controller.signal.aborted) break;
          setError(`Variante ${coefficient === null ? 'sans réserve' : `${100 * coefficient} %`} · ${errorText(failure)}`);
          break;
        }
      }
    } catch (failure) { if (!controller.signal.aborted) setError(errorText(failure)); }
    finally { request.current = undefined; setArchiveJob(''); setBusy(false); }
  }

  const ecologyHorizon = budgets?.execution.ecologyEndDay ?? 7;
  const campaignHorizon = budgets?.execution.endDay ?? fishingLimits.days;
  const scopeInvalid = target.mode === 'ecology' && (!target.ecology.mechanisms.fishing || configuration?.endDay === undefined ||
    configuration.endDay < 0.1 || configuration.endDay > ecologyHorizon || target.ecology.profile === 'viablab');
  const zones = configuration?.zones ?? [];
  const usedZones = new Set(configuration?.boats.flatMap(boat => [boat.zoneId, ...boat.cycles.map(cycle => cycle.zoneId)])
    .filter((id): id is string => Boolean(id)));
  const changedPorts = configuration?.ports?.filter(port => ports.ready &&
    !ports.items.some(current => current.id === port.id && current.updatedAt === port.updatedAt)) ?? [];
  const proposal = proposed?.key === key ? proposed : undefined;
  return <details className={styles.panel} open={initiallyOpen || undefined}>
    <summary>Campagne de pêche personnalisée</summary>
    {!assets || !configuration ? <p>Chargement du catalogue qualifié…</p> : <>
      <p><strong>{routeLabels[target.mode]}</strong> · {target.mode === 'ecology' ? `0,1 à ${ecologyHorizon} jours` : `jusqu’à ${campaignHorizon} jours`} ·
        mesures de la simulation.</p>
      {scopeInvalid && <p>Pour valider une campagne écologique, activez la pêcherie, choisissez un profil exécutable et un horizon de 0,1 à {ecologyHorizon} jours.</p>}
      {target.mode === 'ecology' && configuration.endDay > 7 && !scopeInvalid &&
        <p>Horizon exploratoire au-delà du domaine interactif historique de 7 jours.</p>}
      {target.mode === 'ecology' && (budgets?.execution.boats ?? 0) >= 306 && <p>
        Témoins qualifiés sur H à 7 jours avec croissance, diffusion et pêche. Flottes de 100, 200 et 306 pirogues,
        trois cycles en navettes à G1 avec filets de 2 km, immersions de 24 h et relèves à 12 h.
      </p>}
      <div className={styles.fields}>
        <label>Nom de la campagne<input value={configuration.name} onChange={event => update({ name: event.currentTarget.value })} /></label>
        <label>Identifiant de campagne<input value={configuration.id} onChange={event => update({ id: event.currentTarget.value })} /></label>
        <label>Provenance<input value={configuration.provenance} onChange={event => update({ provenance: event.currentTarget.value })} /></label>
        <label>Date de référence du calendrier (UTC)<input type="date" value={configuration.epoch}
          onChange={event => update({ epoch: event.currentTarget.value })} /></label>
        <Field label="Horizon de la campagne (j)" value={configuration.endDay} min={0.1} max={campaignHorizon}
          onChange={endDay => update({ endDay })} />
      </div>
      <div className={styles.actions}>
        <span>Réserves de la campagne · {configuration.reserves?.reserves.map(reserve => reserve.name).join(', ') || 'aucune'}</span>
        <button type="button" disabled={Boolean(reserves.draft) || busy} onClick={applyReserves}>Appliquer les réserves de l’atelier</button>
        <small>Une configuration de réserve active dans l’atelier a priorité. Ports X1 à X4 et ports d’atelier dont le raccordement a été validé.</small>
      </div>
      {changedPorts.length > 0 && <p role="status">Ports modifiés ou supprimés dans le catalogue courant. La campagne conserve son instantané.
        {' '}{changedPorts.map(port => `${port.name} (${configuration.boats.filter(boat => referencedPorts([boat]).has(port.id)).map(boat => boat.id).join(', ')})`).join(' · ')}</p>}
      <p>Après le premier cycle, la pirogue repart du port où elle a débarqué.</p>
      <StrategyEditor strategy={configuration.strategy} change={strategy => update({ strategy,
        ...(strategy.mode === 'spatial' && configuration.zones === undefined ? { zones: illustrativeCampaignZones } : {}) })}
        catalog={assets.catalog} zones={zones} cycleBudget={budgets?.preparation.cycles ?? campaignLimits.cycles} />
      {configuration.strategy.mode === 'spatial' && <CampaignZones zones={zones} reference={reference} used={usedZones}
        change={next => {
          const strategy = configuration.strategy;
          if (strategy.mode === 'spatial') update({ zones: next, strategy: { ...strategy,
            weights: Object.fromEntries(Object.entries(strategy.weights).filter(([id]) => next.some(zone => zone.id === id))) } });
        }} />}
      <div className={styles.actions}>
        <label><input type="radio" name={radioName} checked={mode === 'collective'} onChange={() => setMode('collective')} />Génération collective</label>
        <label><input type="radio" name={radioName} checked={mode === 'individual'} onChange={() => setMode('individual')} />Configuration individuelle</label>
      </div>
      <div hidden={mode !== 'collective'}><FleetEditor template={template} setTemplate={setTemplate} assets={assets} ports={ports}
        seed={configuration.strategy.mode === 'spatial' ? configuration.strategy.seed : undefined} generate={() => generate()} /></div>
      <h3>Flotte enregistrée</h3>
      <p>{configuration.boats.length} pirogues configurées · {configuration.boats.filter(boat => boat.active !== false && boat.cycles.length).length} actives</p>
      <div className={styles.actions}>
        <label>Rechercher une pirogue<input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
        <button type="button" onClick={() => setSelection(visible.map(({ boat }) => boat.id))}>Sélectionner les pirogues affichées</button>
        <button type="button" disabled={!selection.length} onClick={() => generate(true)}>Appliquer le modèle de cycles à la sélection ({selection.length})</button>
        {configuration.strategy.mode === 'spatial' && <>
          <button type="button" disabled={busy || !selected || selected.locked} onClick={() => regenerate([selected!.id])}>Régénérer la pirogue choisie</button>
          <button type="button" disabled={busy || !selection.length} onClick={() => regenerate(selection)}>Régénérer la sélection</button>
          <button type="button" disabled={busy} onClick={() => regenerate(configuration.boats.map(boat => boat.id))}>Régénérer la flotte</button>
        </>}
      </div>
      <div className={styles.table} tabIndex={0} aria-label="Pirogues et programmes"><table>
        <thead><tr><th>Sélection</th><th>Pirogue</th><th>Pêcheur</th><th>Départ</th><th>Retour</th><th>Vitesse (km/h)</th><th>Filets physiques</th><th>Cycles</th><th>État</th></tr></thead>
        <tbody>{visible.map(({ boat, index }) => <tr key={index}><td><input type="checkbox" aria-label={`Sélectionner ${boat.id}`}
          checked={selection.includes(boat.id)} onChange={event => setSelection(event.currentTarget.checked ? [...selection, boat.id] : selection.filter(id => id !== boat.id))} /></td>
          <th scope="row"><button type="button" onClick={() => { setBoatIndex(index); setMode('individual'); }}>{boat.id}</button>{boat.name && ` · ${boat.name}`}</th>
          <td>{boat.ownerId}</td><td>{configuration.ports?.find(port => port.id === boat.startSite)?.name ?? boat.startSite}</td>
          <td>{configuration.ports?.find(port => port.id === boat.returnSite)?.name ?? boat.returnSite}</td><td>{boat.speedKmh}</td>
          <td>{boat.equipment.length}</td><td>{boat.cycles.length}</td><td>{boat.active === false || !boat.cycles.length ? 'Au repos' : 'Active'}
            {boat.locked && ' · verrouillée'}</td></tr>)}</tbody>
      </table></div>
      {mode === 'individual' && selected && <>
        <div className={styles.fields}>
          <label>Pêcheur à éditer<select value={actorIndex} onChange={event => setActorIndex(Number(event.currentTarget.value))}>
            {configuration.actors.map((actor, index) => <option key={index} value={index}>{actor}</option>)}</select></label>
          <label>Identifiant du pêcheur<input value={configuration.actors[actorIndex]} onChange={event => {
            const ownerId = event.currentTarget.value;
            update({ actors: configuration.actors.map((actor, index) => index === actorIndex ? ownerId : actor),
              boats: configuration.boats.map(boat => boat.ownerId === configuration.actors[actorIndex] ? { ...boat, ownerId } : boat) });
          }} /></label>
        </div>
        <BoatEditor key={boatIndex} boat={selected} actors={configuration.actors} assets={assets} ports={ports} zones={zones} reference={reference}
          epoch={configuration.epoch} equipmentIds={new Set(configuration.boats.flatMap(boat => boat.equipment.map(item => item.id)))}
          update={editBoat} />
      </>}
      {proposal && <section aria-label="Proposition de régénération">
        <h3>Régénération proposée</h3>
        <p>{proposal.ids.length} pirogues sélectionnées · {proposal.preview.resources.plannedEffortKmHours} km·h d’effort prévu.</p>
        <CampaignCalendar preview={{ ...proposal.preview,
          assignments: proposal.preview.assignments.filter(row => proposal.ids.includes(row.boatId)) }} run={undefined} boat="" />
        <div className={styles.actions}>
          <button type="button" onClick={() => {
            draft.setConfiguration(proposal.preview.document.configuration);
            setValidated({ key: JSON.stringify([proposal.preview.document.configuration, target]), preview: proposal.preview });
            setProposed(undefined);
          }}>Accepter la régénération</button>
          <button type="button" onClick={() => setProposed(undefined)}>Annuler la régénération</button>
        </div>
      </section>}
      <div className={styles.actions}>
        <button type="button" disabled={busy || scopeInvalid || Boolean(reserves.draft) || ports.placing}
          onClick={() => void send('preview', { configuration, target })}>Valider et afficher l’aperçu</button>
        <button type="button" disabled={busy || !preview || Boolean(reserves.draft) || ports.placing}
          onClick={() => void send('run', { token: preview!.token })}>Lancer la campagne</button>
        <button type="button" disabled={busy} onClick={() => void saveDraft()}>Sauvegarder le brouillon</button>
        <button type="button" disabled={busy || !preview || scopeInvalid || Boolean(reserves.draft) || ports.placing}
          onClick={() => void send('archive', { token: preview!.token })}>Exécuter et archiver</button>
        {preview && preview.target.mode !== 'fishing' && <a href={`${interactiveUrl}&token=${encodeURIComponent(preview.token)}`}>
          Ouvrir en simulation interactive</a>}
        {busy && <button type="button" onClick={() => {
          request.current?.abort();
          if (archiveJob) void experiments(`/runs/${archiveJob}/cancel`, {}).catch(failure => setError(errorText(failure)));
        }}>Annuler la requête de campagne</button>}
        <button type="button" disabled={busy} onClick={() => void send('export', configuration)}>Exporter la configuration</button>
        <button type="button" disabled={!preview} onClick={() => preview && save(`${configuration.id}.${target.mode}.programme.json`, {
          format: 'guiers-campaign-native', schemaVersion: 1, campaignSha256: preview.document.sha256, target: preview.target,
          program: preview.program, assignments: preview.assignments, assignmentAlgorithm: preview.assignmentAlgorithm, ...preview.native,
        })}>Exporter le programme</button>
        <label>Importer une campagne<input type="file" accept=".json,application/json" disabled={busy} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          const maximum = budgets?.preparation.bytes ?? campaignLimits.bytes;
          if (file && file.size > maximum) setError(`Budget HTTP · ${file.size} octets demandés, ${maximum} disponibles.`);
          else if (file) void file.text().then(value => {
            return send('import', JSON.parse(value));
          }).catch(failure => setError(errorText(failure)));
        }} /></label>
      </div>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status"><a href={saved.id ? `${libraryUrl}?run=${saved.id}` : libraryUrl}>{saved.title}</a></p>}
      {busy && <p role="status">Traitement de la campagne en cours…</p>}
      {validated && !preview && <p role="status">Paramètres modifiés. Validez de nouveau avant de lancer la campagne.</p>}
      {preview && <section aria-label="Aperçu du programme de campagne">
        <h3>Aperçu du programme validé</h3>
        <p>Planification préalable. Dates d’opération calculées avec la navigation et les réserves déclarées.</p>
        {preview.assignments.some(item => item.compliance?.regulatory === 'incompatible') && <p>
          Activités physiquement réalisables. {preview.assignments.filter(item => item.compliance?.regulatory === 'incompatible').length} cycle(s)
          incompatibles avec la réglementation et admissibles dans l’expérience de pression résiduelle.
        </p>}
        {comparisonCoefficient !== undefined && <button type="button" disabled={busy || Boolean(reserves.draft) || ports.placing}
          onClick={() => void comparePressure()}>Comparer les pressions de pêche</button>}
        {comparisonCoefficient !== undefined && <button type="button" disabled={busy || Boolean(reserves.draft) || ports.placing}
          onClick={() => void comparePressure(true)}>Comparer et archiver les variantes</button>}
        <Metrics entries={[
          ['Pêcheurs', preview.resources.actors], ['Pirogues enregistrées', preview.resources.boats], ['Pirogues actives', preview.resources.activeBoats],
          ['Filets physiques', preview.resources.equipment], ['Instances de filet', preview.resources.nets], ['Cycles', preview.resources.cycles],
          ['Poses', preview.resources.deploy], ['Relèves', preview.resources.haul], ['Retraits', preview.resources.remove], ['Trajets', preview.resources.trips],
          ['Horizon', `${preview.program.endDay} j`], ['Effort prévu', `${displayNumber.format(preview.resources.plannedEffortKmHours)} km·h`],
          ['Étapes nautiques', preview.resources.stages], ['Contributions spatiales', preview.resources.contributions],
          ['Modèles estimés', preview.resources.estimatedNativeModels],
          ['Configuration', `${displayNumber.format(preview.resources.nativeBytes / 1024)} Kio`],
        ]} />
        <p>Répartition des cycles · {[...new Set(preview.assignments.map(item => item.geometryId))].sort().map(id =>
          `${id} (${preview.assignments.filter(item => item.geometryId === id).length})`).join(' · ') || 'flotte au repos'}</p>
        <label><input type="checkbox" checked={calendarFilter} onChange={event => setCalendarFilter(event.currentTarget.checked)} />
          Limiter le calendrier et la carte à {selected?.id}</label>
        <CampaignCalendar preview={preview} run={run} boat={calendarFilter ? selected?.id ?? '' : ''} />
        {preview.quotas && configuration.strategy.mode === 'spatial' && <p>Quotas de pirogues · {Object.entries(preview.quotas)
          .map(([id, count]) => `${zones.find(zone => zone.id === id)?.name ?? id} ${count}`).join(' · ')}</p>}
        <CampaignMap preview={preview} assets={assets} reference={reference} sig={sig} ports={ports} reserves={reserves} group={selection}
          boat={calendarFilter ? selected?.id ?? '' : ''} chooseBoat={id => {
            setCalendarFilter(Boolean(id));
            if (id) setBoatIndex(configuration.boats.findIndex(boat => boat.id === id));
          }} />
        <details><summary>Empreintes et ressources</summary>
          <p className={styles.hash}>Campagne SHA-256 {preview.document.sha256}<br />Programme de calcul SHA-256 {preview.native.sha256}</p>
          <p>Algorithme {preview.assignmentAlgorithm} · {displayNumber.format(preview.resources.estimatedObservationValues)} valeurs estimées sur {preview.resources.plannedObservationDates} dates distinctes.
            {' '}Majoration sans dédupliquer les dates {' '}{preview.resources.maximumObservationDates} dates.</p>
          {budgets && <p>Budget de collecte {displayNumber.format(budgets.execution.observationValues)} valeurs · délai moteur {budgets.execution.timeoutMs / 1000} s.</p>}
        </details>
      </section>}
      {comparison && <section aria-label="Comparaison des pressions de pêche">
        <h3>Comparaison des pressions de pêche</h3>
        <p>Indicateurs à la fin du même programme nominal et du même horizon{comparison.campaignSha256 !== preview?.document.sha256 ||
          comparison.nativeSha256 !== preview?.native.sha256 ? ' · aperçu précédent' : ''}.</p>
        <div className={styles.table} tabIndex={0}><table><thead><tr><th>Variante</th><th>Biomasse (kg)</th><th>Production (kg)</th>
          <th>Captures (kg)</th><th>Effort nominal (km·h)</th><th>Effort effectif (km·h)</th><th>Pression évitée (km·h)</th>
          <th>CPUE nominale</th><th>CPUE effective</th></tr></thead><tbody>
          {comparison.rows.map(row => <tr key={row.runId}><th scope="row">{row.coefficient === null ? 'Sans réserve' : `${displayNumber.format(row.coefficient * 100)} %`}</th>
            {[row.biomassKg, row.productionKg, row.catchesKg, row.nominalKmHours, row.effectiveKmHours, row.avoidedKmHours,
              row.nominalKmHours > 0 ? row.catchesKg / row.nominalKmHours : undefined,
              row.effectiveKmHours > 0 ? row.catchesKg / row.effectiveKmHours : undefined]
              .map((value, i) => <td key={i}>{value === undefined ? 'Indisponible' : displayNumber.format(value)}</td>)}</tr>)}
        </tbody></table></div>
        <button type="button" onClick={() => save('guiers-comparaison-pressions.json', comparison)}>Exporter les indicateurs comparés</button>
      </section>}
      {observed && <>
        {observed.run !== run && <p>Dernier résultat valide · {observed.preview.document.configuration.name}.</p>}
        <CampaignResults key={observed.run.result.runId} run={observed.run} preview={observed.preview} assets={assets}
          reference={reference} sig={sig} ports={ports} reserves={reserves}
          onlyBoat={observed.run === run && calendarFilter ? selected?.id ?? '' : ''} />
      </>}
    </>}
  </details>;
}
