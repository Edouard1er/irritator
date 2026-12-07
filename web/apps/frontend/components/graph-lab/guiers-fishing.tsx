'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ClientError, errorText, requestApiJson } from '@/lib/api/client';
import { validHorizon } from '@/lib/graph-lab/atelier-time';
import { reserveState, type ReserveConfiguration, type ReserveConflict } from '../../../../packages/contracts/guiers-reserves';
import { GuiersNavigationDetours, GuiersReserveConflict } from './guiers-reserves';
import { boatAt, mobilityPhaseNames, simulatedTime } from '@/lib/graph-lab/guiers-mobility';
import { formatGuiersNumber } from '@/lib/graph-lab/guiers-display';
import type { GuiersCell } from '@/lib/graph-lab/guiers-native';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import { resolveGuiersPortChoice, type GuiersPort } from '../../../../packages/contracts/guiers-ports';
import { GuiersPortOptions } from './guiers-ports';
import type { CatchTransfer, CoupledRecovery } from '../../../../packages/contracts/guiers-coupled';
import type { CampaignPreview } from '../../../../packages/contracts/guiers-campaign';
import { campaignPlacements } from '../../../../packages/contracts/guiers-campaign-placements';
import {
  effortAt, fishingLimits, fishingPresets, makeFishingPreset, netAt,
  type FishingCatalog, type FishingPreset, type FishingRequest, type FishingResult, type NetPhase, type NetResult,
} from '../../../../packages/contracts/guiers-fishing';
import graph from './graph-lab.module.css';
import { GuiersMassChart, GuiersRecoveryHistory } from './guiers-recovery';
import { GuiersValue } from './guiers-value';
import { PlaybackControls } from './playback-controls';
import { FleetMapLayer, FleetMapPanel, useFleetMap, type FleetController } from './guiers-fleet-map';
import { activeNetOwners, fleetBoatAt, netPhaseAt, physicalFleetNets } from './guiers-fleet-reading';
import styles from './guiers-fishing.module.css';

const endpoint = '/api/v2/guiers-fishing';
const comparables = ['S0', 'S1', 'S2'] as const;
const actionNames = { deploy: 'Pose', haul: 'Relève', remove: 'Retrait' };
const phaseNames: Record<NetPhase, string> = {
  undeployed: 'Non déployé', active: 'Immergé', retained: 'Maintenu après relève', removed: 'Retiré',
};
const dayLabel = (day: number) => {
  const minutes = Math.round(day * 1440);
  return 'Jour ' + (1 + Math.floor(minutes / 1440)) + ' · ' + simulatedTime((minutes % 1440) / 1440);
};
const displayDate = (day: number | undefined) => day === undefined ? '—' : dayLabel(day);
const measures = {
  activeKm: { label: 'Longueur active', unit: 'km de filet actif' },
  cumulativeKmHours: { label: 'Effort cumulé', unit: 'km·h' },
  density: { label: 'Densité d’effort', unit: 'km⁻¹' },
};
type Measure = keyof typeof measures;
type Boat = FishingResult['boats'][number];

export function useGuiersFishing(cells?: readonly GuiersCell[], loadAssets = false, reserves?: ReserveConfiguration) {
  const [visible, setVisible] = useState(false);
  const [assets, setAssets] = useState<{ catalog: FishingCatalog; network: NavigationGraph }>();
  const [result, setResult] = useState<FishingResult>();
  const [comparison, setComparison] = useState<Partial<Record<FishingPreset, FishingResult>>>({});
  const [selectedNetId, selectNet] = useState<string>();
  const [selectedBoatId, selectBoat] = useState<string>();
  const [mode, setMode] = useState<Measure | 'ecology'>('ecology');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [conflict, setConflict] = useState<ReserveConflict>();
  const [speed, setSpeed] = useState(60);
  const [horizon, setHorizon] = useState('7');
  const [revision, setRevision] = useState(0);
  const [calculatedRevision, setCalculatedRevision] = useState(0);
  const [campaignGear, setCampaignGear] = useState<{ runId: string; preview: CampaignPreview }>();
  const fleetMap = useFleetMap();
  const pending = useRef<AbortController | undefined>(undefined);
  const clock = usePlayback(0, result?.endDay ?? 0, speed / 1440);
  const edges = useMemo(() => new Map(assets?.network.edges.map(edge => [edge.id, edge])), [assets]);
  const nodes = useMemo(() => new Map(assets?.network.nodes.map(node => [node.id, node.coordinates])), [assets]);
  const sites = useMemo(() => new Map([...(assets?.network.sites ?? []), ...campaignPlacements.sites]
    .map(site => [site.id, site])), [assets]);
  const geometries = useMemo(() => new Map(result?.geometries.map(item => [item.id, item])), [result]);
  const dates = useMemo(() => result ? [...new Set([0, result.endDay, ...result.events.map(event => event.day),
    ...(result.reserves?.boundaryDays ?? []),
    ...result.boats.flatMap(boat => boat.trips.flatMap(trip => trip.events.map(event => event.day)))])]
    .sort((a, b) => a - b) : [], [result]);
  const scales = useMemo(() => {
    const max = { activeKm: 0, cumulativeKmHours: 0, density: 0 };
    if (!result || !cells) return max;
    for (const cell of cells) {
      const history = result.effort.cells[cell.id] ?? [];
      const peak = history.reduce((upper, change) => Math.max(upper, change.afterKm), 0);
      max.activeKm = Math.max(max.activeKm, peak);
      max.density = Math.max(max.density, peak / cell.areaKm2);
      max.cumulativeKmHours = Math.max(max.cumulativeKmHours, effortAt(history, result.endDay).cumulativeKmHours);
    }
    return max;
  }, [result, cells]);

  useEffect(() => {
    if ((!visible && !loadAssets) || assets) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    Promise.all([requestApiJson(`${endpoint}/catalog`, { signal }),
      requestApiJson('/api/v2/guiers-mobility/graph', { signal })]).then(([catalog, network]) => {
      if (controller.signal.aborted) return;
      const data = catalog as FishingCatalog;
      const navigation = network as NavigationGraph;
      if (data.graphId !== navigation.id || !Array.isArray(data.geometries) || !Array.isArray(navigation.edges))
        throw new Error('Les référentiels de pêche sont incohérents.');
      setAssets({ catalog: data, network: navigation });
    }).catch(failure => { if (!controller.signal.aborted) setError(errorText(failure)); });
    return () => controller.abort();
  }, [visible, assets, loadAssets]);

  useEffect(() => () => pending.current?.abort(), []);

  function display(next: FishingResult) {
    clock.seek(0);
    setResult(next);
    selectNet(next.nets[0]?.id);
    selectBoat(next.boats[0]?.id);
  }

  function displayCampaign(next: FishingResult) {
    setVisible(true);
    setComparison({});
    setCalculatedRevision(revision);
    setError(undefined);
    setConflict(undefined);
    clock.pause();
    display(next);
  }

  async function simulate(programs: readonly { label: FishingPreset; configuration: FishingRequest }[]) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(undefined);
    setConflict(undefined);
    clock.pause();
    const results: Partial<Record<FishingPreset, FishingResult>> = {};
    try {
      for (const { label, configuration } of programs) {
        const value = await requestApiJson(`${endpoint}/run`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...configuration, ...(reserves ? { reserves } : {}) }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]),
        }) as FishingResult;
        if (controller.signal.aborted) return;
        if (value?.observation !== 'constant-queue-hsm-output-watch' || value.graphId !== assets?.network.id ||
            typeof value.runId !== 'string' || value.boats.some(boat => boat.trips.some(trip =>
              trip.segments.some(segment => !edges.has(segment.edgeId)))))
          throw new Error('La trace de pêche est incohérente.');
        results[label] = value;
      }
      setComparison(programs.length > 1 ? results : {});
      setCalculatedRevision(revision);
      display(results[programs[0]!.label]!);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(errorText(failure));
        if (failure instanceof ClientError) setConflict(failure.restriction);
      }
    } finally {
      pending.current = undefined;
      setLoading(false);
    }
  }

  function show(checked: boolean) {
    setVisible(checked);
    setError(undefined);
    setConflict(undefined);
    if (!checked) {
      clock.pause();
      pending.current?.abort();
    } else if (result) setRevision(current => current + 1);
  }
  const stale = result && (revision !== calculatedRevision ||
    JSON.stringify(reserves) !== JSON.stringify(result.reserves?.configuration));
  return { visible, show, assets, result, comparison, selectedNetId, selectNet, selectedBoatId, selectBoat,
    clock, speed, setSpeed, edges, nodes, sites, geometries, mode, setMode, scales, dates, loading, error,
    simulate, display, displayCampaign, conflict, horizon, setHorizon, stale, fleetMap, campaignGear, setCampaignGear,
    edit: () => setRevision(current => current + 1),
    cancel: () => pending.current?.abort() };
}

type Fishing = ReturnType<typeof useGuiersFishing>;
type FishingObservation = Pick<Fishing, 'clock' | 'selectedNetId' | 'selectedBoatId' | 'selectNet' |
  'selectBoat' | 'geometries' | 'sites' | 'nodes' | 'edges'> & {
  result: Omit<FishingResult, 'diagnostics'> | undefined; fleetMap?: FleetController;
  campaignGear?: Fishing['campaignGear'];
};

export function GuiersFishingControls({ fishing, ecologicalDay, alignEcology, ports }: {
  fishing: Fishing; ecologicalDay?: number | undefined; alignEcology?: (() => void) | undefined;
  ports: readonly GuiersPort[];
}) {
  const { assets, result, clock, dates, loading, comparison } = fishing;
  const [scenario, setScenario] = useState<FishingPreset>('reference');
  const [geometryId, setGeometryId] = useState('G1');
  const [portError, setPortError] = useState(false);
  const geometry = assets?.catalog.geometries.find(item => item.id === geometryId);
  const horizonValid = validHorizon(fishing.horizon, 1e-6, fishingLimits.days);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assets || !horizonValid) return;
    const form = new FormData(event.currentTarget);
    const origin = scenario === 'reference' ? resolveGuiersPortChoice(String(form.get('origin')), ports, 'both',
      assets.network, assets.catalog.sites) : undefined;
    setPortError(scenario === 'reference' && !origin);
    if (scenario === 'reference' && !origin) return;
    const configuration = scenario === 'reference' ? makeFishingPreset(assets.catalog, scenario, {
      geometryId, origin: origin!, speedKmh: Number(form.get('speed')),
      startHour: Number(form.get('time')?.toString().slice(0, 2)) + Number(form.get('time')?.toString().slice(3, 5)) / 60,
      immersionHours: Number(form.get('immersion')), haulHour: Number(form.get('haul')),
      keepBoat: form.has('stay'), declaredLengthKm: Number(form.get('length')),
    }) : makeFishingPreset(assets.catalog, scenario);
    if (scenario === 'reference') {
      const boat = configuration.boats[0]!;
      const net = configuration.nets[0]!;
      boat.id = String(form.get('boat'));
      net.boatId = boat.id;
      net.id = String(form.get('net'));
      for (const trip of boat.trips) {
        trip.id = 'Sortie-' + trip.operation;
        trip.netId = net.id;
      }
      const mesh = String(form.get('mesh') ?? '');
      if (mesh !== '') net.meshMm = Number(mesh);
    }
    void fishing.simulate([{ label: scenario, configuration: { ...configuration, endDay: Number(fishing.horizon) } }]);
  }

  const current = result && effortAt(result.effort.lake, clock.day);
  const activeCount = result?.nets.filter(net => netAt(net, clock.day, 0).active).length ?? 0;
  return <section className={styles.controls} aria-label="Activités et filets">
    {fishing.error && <p role="alert">{fishing.error}{result && ' Le dernier résultat valide reste affiché.'}</p>}
    {fishing.conflict && <GuiersReserveConflict conflict={fishing.conflict} />}
    {!assets && !fishing.error && <p role="status">Chargement des lieux de pêche…</p>}
    {assets && <form className={styles.form} onSubmit={submit} onChange={() => { setPortError(false); fishing.edit(); }}>
      <label>Programme de pêche
        <select value={scenario} onChange={event => setScenario(event.target.value as FishingPreset)}>
          {Object.entries(fishingPresets).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>Horizon de pêche (jours)<input type="number" required min={1e-6} max={fishingLimits.days} step="any"
        value={fishing.horizon} onChange={event => fishing.setHorizon(event.target.value)} /></label>
      {scenario === 'reference' && <>
        <label>Point de départ et de retour
          <select name="origin" defaultValue="X1">{assets.catalog.sites.map(site =>
            <option key={site.id} value={site.id}>{site.name}</option>)}
            <GuiersPortOptions ports={ports} usage="both" graph={assets.network} sites={assets.catalog.sites} />
          </select>
        </label>
        <label>Lieu et tracé du filet
          <select value={geometryId} onChange={event => setGeometryId(event.target.value)}>
            {assets.catalog.geometries.map(item => <option key={item.id} value={item.id}>
              {item.zoneName} · {item.id} · {formatGuiersNumber(item.lengthKm)} km
            </option>)}
          </select>
        </label>
        <label>Départ au jour 1<input name="time" type="time" defaultValue="06:00" required /></label>
        <label>Vitesse (km/h)<input name="speed" type="number" min={0.01} max={100} step="any" defaultValue={6} required /></label>
        <label>Durée totale d’immersion (h)<input name="immersion" type="number" min={0.01} max={144}
          step="any" defaultValue={24} required /></label>
        <label>Relève intermédiaire après la pose (h)<input name="haul" type="number" min={0} max={144}
          step="any" defaultValue={12} required aria-describedby="guiers-haul-hint" />
          <small id="guiers-haul-hint">0 pour passer directement au retrait</small>
        </label>
        <p className={styles.wide}>La relève intermédiaire permet de récupérer les poissons sans terminer le cycle de pêche.
          Dans le modèle actuel, le filet demeure actif après cette opération. Une valeur de 0 désactive la relève intermédiaire.</p>
        <label className={styles.check}><input name="stay" type="checkbox" /> Rester sur place après la pose</label>
        <details className={styles.wide}>
          <summary>Pirogue et caractéristiques du filet</summary>
          <div className={styles.form}>
            <label>Identifiant de pirogue<input name="boat" defaultValue="P001" maxLength={32} required pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]*" /></label>
            <label>Identifiant du filet<input name="net" defaultValue="F001" maxLength={32} required pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]*" /></label>
            <label>Longueur déclarée (km)<input key={geometryId} name="length" type="number" min={0.000001}
              step="any" defaultValue={geometry?.lengthKm} required /></label>
            <label>Maille facultative (mm)<input name="mesh" type="number" min={0.000001} step="any" /></label>
          </div>
        </details>
      </>}
      {portError && <p role="alert">Choisissez un point de départ et de retour utilisable pour ce programme.</p>}
      <div className={styles.actions}>
        <button className={graph.primary} disabled={loading}>Simuler la pêche</button>
        <button type="button" disabled={loading || !horizonValid} onClick={() => void fishing.simulate(comparables.map(label =>
          ({ label, configuration: { ...makeFishingPreset(assets.catalog, label), endDay: Number(fishing.horizon) } })))}>Comparer S0, S1 et S2</button>
        {loading && <button type="button" onClick={fishing.cancel}>Annuler la simulation de pêche</button>}
      </div>
    </form>}
    {loading && <p role="status">Calcul des activités de pêche…</p>}
    {comparison.S0 && <section aria-label="Comparaison des scénarios" className={styles.comparison}>
      <table>
        <caption>Effort à la fin de chaque scénario (km·h)</caption>
        <thead><tr><th scope="col">Scénario</th><th scope="col">Pirogues actives</th><th scope="col">Secteur central</th>
          <th scope="col">Secteur nord</th><th scope="col">Lac</th></tr></thead>
        <tbody>{comparables.map(label => {
          const run = comparison[label]!;
          const total = (history: typeof run.effort.lake) => formatGuiersNumber(effortAt(history, run.endDay).cumulativeKmHours);
          return <tr key={label}>
            <th scope="row"><button aria-pressed={run === result} onClick={() => fishing.display(run)}>{fishingPresets[label]}</button></th>
            <td>{run.boats.filter(boat => boat.trips.length).length}</td>
            <td>{total(run.effort.zones.Z1 ?? [])}</td><td>{total(run.effort.zones.Z2 ?? [])}</td><td>{total(run.effort.lake)}</td>
          </tr>;
        })}</tbody>
      </table>
    </section>}
    {result && <PlaybackControls label="Lecteur de pêche" className={styles.reader} toolbarClassName={`${styles.actions} ${styles.wide}`}
      clock={clock} end={result.endDay} dates={dates} speed={fishing.speed} nominal={60} minutesPerUnit={1}
      historical={[30, 60, 120, 360]} onSpeed={fishing.setSpeed} play="Lire les activités" pause="Pause pêche"
      previous="Étape de pêche précédente" following="Étape de pêche suivante">
      {fishing.stale && <p role="status" className={styles.wide}>Résultat précédent sur {result.endDay} jours. Relancez la pêche pour appliquer la configuration modifiée.</p>}
      <label className={styles.wide}>Instant de pêche <output aria-live="off">{dayLabel(clock.day)}</output>
        <input aria-label="Instant de pêche" type="range" min={0} max={result.endDay} step="any"
          value={clock.day} aria-valuetext={dayLabel(clock.day)} onChange={event => clock.seek(Number(event.target.value))} />
      </label>
      {current && <p className={styles.wide} data-fishing-totals>
        {activeCount} {activeCount > 1 ? 'filets actifs' : 'filet actif'} · {formatGuiersNumber(current.activeKm)} km
        · {formatGuiersNumber(current.cumulativeKmHours)} km·h cumulés
      </p>}
      <p className={styles.wide}>Pêche et diffusion exécutées séparément.
        {ecologicalDay !== undefined && <> Carte écologique au jour {formatGuiersNumber(ecologicalDay)}.
          {' '}<button type="button" onClick={alignEcology}>Aligner la date écologique</button></>}
      </p>
    </PlaybackControls>}
  </section>;
}

export function FishingMapTools({ fishing }: { fishing: Fishing }) {
  return <label>Couleur des cellules
    <select aria-label="Couleur des cellules" value={fishing.mode}
      onChange={event => fishing.setMode(event.target.value as Fishing['mode'])}>
      <option value="ecology">Biomasse ou densité de poissons</option>
      {Object.entries(measures).map(([value, measure]) => <option key={value} value={value}>{measure.label}</option>)}
    </select>
  </label>;
}

export function fishingFill(fishing: Fishing, cell: GuiersCell) {
  const { mode, result, scales, clock } = fishing;
  if (mode === 'ecology' || !result) return '#bac6d1';
  const effort = effortAt(result.effort.cells[cell.id] ?? [], clock.day);
  const value = mode === 'density' ? effort.activeKm / cell.areaKm2 : effort[mode];
  if (value === 0) return '#f2edf5';
  const ratio = value / scales[mode];
  return 'hsl(279 65% ' + (78 - 53 * Math.sqrt(ratio)) + '%)';
}

export function FishingLegend({ fishing }: { fishing: Fishing }) {
  if (fishing.mode === 'ecology') return null;
  const { mode } = fishing;
  return <p className={styles.legend}><strong>{measures[mode].label}</strong> · {measures[mode].unit}
    {' '}<span className={styles.ramp} /> {formatGuiersNumber(fishing.scales[mode])}
    {' '}<span className={styles.zero} /> zéro
    {' '}<span className={styles.missing} /> indisponible
  </p>;
}

function boatPosition(fishing: FishingObservation, boat: Boat) {
  const trip = boat.trips.findLast(trip => trip.startDay <= fishing.clock.day);
  const state = trip && boatAt(trip, fishing.clock.day, fishing.edges);
  const position = state?.position ?? (state?.nodeId ? fishing.nodes.get(state.nodeId) : undefined)
    ?? fishing.sites.get(boat.initialSite)!.coordinates;
  return { trip, state, position };
}

function keyboard(event: KeyboardEvent, select: () => void) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.stopPropagation();
  select();
}

function fishingFleet(fishing: FishingObservation) {
  const day = fishing.clock.day;
  const preview = fishing.campaignGear?.runId === fishing.result?.runId ? fishing.campaignGear?.preview : undefined;
  const gear = preview && new Map(preview.assignments.map(row => [row.nativeNetId, row.equipmentId]));
  const nets = physicalFleetNets(preview?.document.configuration.boats, fishing.result?.nets ?? [], net => ({
    phase: netPhaseAt(net, day), day: net.events.findLast(event => event.day <= day)?.day ?? -Infinity,
    geometry: fishing.geometries.get(net.geometryId)?.coordinates,
  }), gear);
  const owners = activeNetOwners(nets);
  const boats = fishing.result?.boats.map(boat => fleetBoatAt(boat, day, fishing.edges, fishing.nodes, fishing.sites, owners)) ?? [];
  const selectNet = (id: string) => {
    const net = nets.find(net => net.id === id);
    fishing.selectNet(net?.instanceId);
    fishing.selectBoat(net?.boatId);
  };
  return { boats, nets, selectNet, selectedGear: gear?.get(fishing.selectedNetId ?? '') ?? fishing.selectedNetId };
}

export function FishingFleetControls({ fishing }: { fishing: FishingObservation }) {
  if (!fishing.result || !fishing.fleetMap || (fishing.result.boats.length < 2 && fishing.campaignGear?.runId !== fishing.result.runId))
    return null;
  const { boats, nets, selectNet } = fishingFleet(fishing);
  return <FleetMapPanel boats={boats} nets={nets} controller={fishing.fleetMap} onBoat={fishing.selectBoat} onNet={selectNet} />;
}

export function GuiersFishingOverlay({ fishing, project, zoom, unit = 1 / zoom, layers, technical = true, elapsedOnly = false }: {
  fishing: FishingObservation; project: (coordinates: Position) => Position; zoom: number; technical?: boolean; elapsedOnly?: boolean;
  unit?: number;
  layers?: { network: boolean; routes: boolean; nets: boolean; boats: boolean };
}) {
  const { result, geometries, clock } = fishing;
  const routeDay = elapsedOnly ? clock.day : Infinity;
  const planned = useMemo(() => new Set(result?.boats.flatMap(boat =>
    boat.trips.flatMap(trip => trip.segments.filter(segment => segment.toDay <= routeDay)
      .map(segment => segment.edgeId)))), [result, routeDay]);
  if (!result) return null;
  const multiple = result.boats.length > 1 || fishing.campaignGear?.runId === result.runId;
  const fleet = multiple ? fishingFleet(fishing) : undefined;
  const line = (coordinates: Position[]) => coordinates.map(point => project(point).join(',')).join(' ');
  return <g aria-label="Filets et sorties de pêche" className={styles.overlay}>
    {layers?.network && <g aria-label="Graphe de navigation" className={styles.network}>
      {[...fishing.edges.values()].map(edge => <polyline key={edge.id} points={line(edge.coordinates)}
        vectorEffect="non-scaling-stroke" />)}
    </g>}
    {(layers?.routes ?? true) && [...planned].map(id => <polyline key={id} points={line(fishing.edges.get(id)!.coordinates)}
      className={styles.route} vectorEffect="non-scaling-stroke" />)}
    {(layers?.routes ?? true) && [...geometries.values()].map(geometry => {
      const [x, y] = project(fishing.sites.get(geometry.siteId)!.coordinates);
      return <g key={geometry.id} transform={'translate(' + x + ' ' + y + ') scale(' + 1 / zoom + ')'}>
        <title>{geometry.zoneName} · point d’opération {geometry.siteId}</title>
        <rect width={8} height={8} x={-4} y={-4} className={styles.site} />
      </g>;
    })}
    {fleet && <FleetMapLayer boats={fleet.boats} nets={fleet.nets} unit={unit} project={project} controller={fishing.fleetMap}
      selectedBoat={fishing.selectedBoatId} selectedNet={fleet.selectedGear} showNets={layers?.nets} showBoats={layers?.boats}
      onBoat={fishing.selectBoat} onNet={fleet.selectNet} />}
    {!multiple && (layers?.nets ?? true) && result.nets.map(net => {
      const geometry = geometries.get(net.geometryId)!;
      const state = netAt(net, clock.day, geometry.lengthKm);
      const selected = fishing.selectedNetId === net.id;
      if (!state.active) return null;
      const select = () => { fishing.selectNet(net.id); fishing.selectBoat(net.boatId); };
      return <g key={net.id} role="button" tabIndex={0} aria-pressed={selected} aria-label={'Filet ' + net.id}
        data-fishing-net={net.id} data-net-phase={state.phase}
        onPointerDown={event => event.stopPropagation()} onClick={select} onKeyDown={event => keyboard(event, select)}>
        <polyline points={line(geometry.coordinates)} className={styles.hit} vectorEffect="non-scaling-stroke" />
        <polyline points={line(geometry.coordinates)} className={selected ? styles.selectedNet : styles.net}
          vectorEffect="non-scaling-stroke" />
      </g>;
    })}
    {!multiple && (layers?.boats ?? true) && [...result.boats].sort((a, b) => Number(a.id === fishing.selectedBoatId) - Number(b.id === fishing.selectedBoatId))
      .map(boat => {
        const { position, state } = boatPosition(fishing, boat);
        const [x, y] = project(position);
        const select = () => fishing.selectBoat(boat.id);
        const selected = boat.id === fishing.selectedBoatId;
        return <g key={boat.id} data-fishing-boat={boat.id} data-phase={state?.phase ?? 'idle'}
          className={selected ? styles.selectedBoat : styles.boat} role="button" tabIndex={0}
          transform={'translate(' + x + ' ' + y + ') scale(' + 1 / zoom + ')'}
          aria-label={'Pirogue de pêche ' + boat.id} aria-pressed={selected}
          onPointerDown={event => event.stopPropagation()} onClick={select} onKeyDown={event => keyboard(event, select)}>
          <circle r={7} /><path d="M-5 0Q0-5 5 0Q0 5-5 0Z" />
          {selected && <text x={9} y={-7}>{technical ? boat.id : 'Pirogue ' + (result.boats.indexOf(boat) + 1)}</text>}
        </g>;
      })}
  </g>;
}

type RecoveryReading = {
  data: Pick<CoupledRecovery, 'beneficiaries' | 'nets' | 'series'> & {
    transfers: Pick<CatchTransfer, 'id' | 'netId' | 'boatId' | 'beneficiaryId' | 'day' | 'kind' | 'quantityKg' | 'netBeforeKg'>[];
  };
  dates: number[]; frame: number; sampled?: boolean;
};

export function GuiersFishingReading({ fishing, locate, netCapture, recovery, technical = true }: {
  fishing: FishingObservation; locate: (id: string) => void; technical?: boolean;
  netCapture?: (netId: string, day: number) => number;
  recovery?: RecoveryReading;
}) {
  const { result, clock } = fishing;
  if (!result) return null;
  const net = result.nets.find(net => net.id === fishing.selectedNetId);
  const boat = result.boats.find(boat => boat.id === fishing.selectedBoatId);
  const motion = boat && boatPosition(fishing, boat);
  const beneficiary = recovery?.data.beneficiaries.findIndex(row => row.boatId === boat?.id) ?? -1;
  return <>
    <section className={styles.reading} aria-label="Fiche de pirogue de pêche">
      <h2>{technical && boat ? 'Pirogue ' + boat.id : 'Pirogue'}</h2>
      <label>Pirogue de pêche<select value={boat?.id ?? ''} onChange={event => fishing.selectBoat(event.target.value)}>
        {result.boats.map((item, i) => <option key={item.id} value={item.id}>{technical ? item.id : 'Pirogue ' + (i + 1)}</option>)}
      </select></label>
      {boat && <><p>{motion?.state ? mobilityPhaseNames[motion.state.phase] : 'À l’arrêt'}
        {motion?.trip && clock.day < motion.trip.finishDay && <> · {actionNames[motion.trip.operation]}</>}</p>
        <p>{formatGuiersNumber(boat.distanceKm)} km · {formatGuiersNumber(boat.navigationHours)} h de navigation
          · {formatGuiersNumber(boat.cumulativeKmHours)} km·h sur le programme</p>
        {netCapture && <p>Captures cumulées des filets de la pirogue · {formatGuiersNumber(result.nets
          .filter(net => net.boatId === boat.id).reduce((sum, net) => sum + netCapture(net.id, clock.day), 0))} kg</p>}
        {recovery && beneficiary >= 0 && <>
          <p>Poissons récupérés à bord · <strong><GuiersValue unit="kg"
            value={recovery.data.series.boatStock[recovery.frame * recovery.data.beneficiaries.length + beneficiary]} /></strong></p>
          <details><summary>Récupérations de la pirogue</summary>
            <GuiersRecoveryHistory technical={technical} seek={clock.seek}
              transfers={recovery.data.transfers.filter(row => row.boatId === boat.id)} />
          </details>
        </>}
        <GuiersNavigationDetours result={result.reserves} boatId={boat.id} />
        {technical && <details><summary>Sorties et filets associés</summary>
          <ul>{boat.trips.map(trip => <li key={trip.tripId}>
            <button type="button" onClick={() => clock.seek(trip.startDay)}>{actionNames[trip.operation]} · {dayLabel(trip.startDay)}</button>
            {' '}{trip.origin} → {trip.destination}{trip.roundTrip ? ' → ' + trip.origin : ''}
            {' '}· {formatGuiersNumber(trip.lengthM / 1000)} km · {formatGuiersNumber(trip.cumulativeKmHours)} km·h
          </li>)}</ul>
          {result.nets.filter(net => net.boatId === boat.id).map(net =>
            <button type="button" key={net.id} onClick={() => fishing.selectNet(net.id)}>{net.id}</button>)}
        </details>}
      </>}
    </section>
    {net && <NetReading fishing={fishing} net={net} locate={locate} netCapture={netCapture} recovery={recovery}
      technical={technical} />}
  </>;
}

function NetReading({ fishing, net, locate, netCapture, recovery, technical }: {
  fishing: FishingObservation; net: NetResult; locate: (id: string) => void; technical: boolean;
  netCapture: ((netId: string, day: number) => number) | undefined;
  recovery?: RecoveryReading;
}) {
  const geometry = fishing.geometries.get(net.geometryId)!;
  const day = fishing.clock.day;
  const state = netAt(net, day, geometry.lengthKm);
  const date = (value: number | undefined) => recovery?.sampled && value !== undefined
    ? <time title={value + ' j'}>J{String(value).replace('.', ',')}</time> : displayDate(value);
  const last = (kind: (typeof net.events)[number]['kind']) =>
    net.events.findLast(event => event.kind === kind && event.day <= day)?.day;
  const nextRemoval = net.events.find(event => event.kind === 'remove' && event.day > day)?.day;
  const captured = netCapture?.(net.id, day);
  const recoveredThrough = recovery ? undefined : net.events.findLast(event => event.kind !== 'deploy' && event.day <= day);
  const attributed = recoveredThrough ? netCapture?.(net.id, recoveredThrough.day) : 0;
  const netIndex = recovery?.data.nets.findIndex(row => row.netId === net.id) ?? -1;
  const transfers = recovery?.data.transfers.filter(row => row.netId === net.id) ?? [];
  const operationStocks = new Map(transfers.map(row => [row.day, row.netBeforeKg]));
  const samples = recovery && netIndex >= 0 ? recovery.dates.map((day, frame) => ({ day,
    kg: recovery.data.series.netStock[frame * recovery.data.nets.length + netIndex]!,
    before: operationStocks.get(day) })) : undefined;
  const lengths = new Map<string | null, number>();
  for (const portion of geometry.portions) lengths.set(portion.cellId, (lengths.get(portion.cellId) ?? 0) + portion.lengthKm);
  const related = fishing.result?.reserves?.configuration.reserves.filter(reserve =>
    reserve.cellIds.some(id => (lengths.get(id) ?? 0) > 0));
  return <section className={styles.reading} aria-label="Fiche de filet">
    <h2>{technical ? 'Filet ' + net.id : 'Filet'}</h2>
    <label>Filet à inspecter<select value={net.id} onChange={event => fishing.selectNet(event.target.value)}>
      {fishing.result!.nets.map((item, i) => <option key={item.id} value={item.id}>{technical ? item.id : 'Filet ' + (i + 1)}</option>)}
    </select></label>
    <p data-current-net-phase={state.phase}><strong>{phaseNames[state.phase]}</strong> · {geometry.zoneName}</p>
    {related && <p>{net.events.length ? 'Opérations du programme validées.' : 'Aucune opération réalisée.'}
      {related.filter(row => reserveState(row, day) === 'active').map(row => ' · Interdit — Réserve active · ' + row.name)}
      {!related.length && ' Le filet se situe hors des réserves configurées.'}</p>}
    <dl>
      {technical && <><dt>Propriétaire</dt><dd>{net.ownerId}</dd><dt>Pirogue</dt><dd>{net.boatId}</dd></>}
      <dt>Longueur</dt><dd>{formatGuiersNumber(geometry.lengthKm)} km</dd>
      <dt>Pose</dt><dd>{date(last('deploy'))}</dd>
      <dt>Dernière relève</dt><dd>{date(last('haul'))}</dd>
      <dt>{nextRemoval !== undefined ? 'Retrait à venir dans la trace' : 'Retrait'}</dt>
      <dd>{date(nextRemoval ?? last('remove'))}</dd>
      <dt>Immersion écoulée</dt><dd>{formatGuiersNumber(state.immersionHours)} h</dd>
      <dt>Effort cumulé</dt><dd>{formatGuiersNumber(state.cumulativeKmHours)} km·h</dd>
      {captured !== undefined && <><dt>Captures cumulées</dt><dd>{formatGuiersNumber(captured)} kg</dd></>}
      {recovery && samples && <><dt>Poissons dans le filet</dt>
        <dd><GuiersValue value={samples[recovery.frame]?.kg} unit="kg" /></dd></>}
      {!recovery && captured !== undefined && attributed !== undefined && <>
        <dt>Captures attribuées aux opérations</dt><dd>{formatGuiersNumber(attributed)} kg</dd>
        <dt>Captures depuis la dernière opération de récupération</dt>
        <dd>{formatGuiersNumber(captured - attributed)} kg</dd>
      </>}
    </dl>
    {samples && <details><summary>Inventaire et récupérations du filet</summary>
      <GuiersMassChart label={technical ? 'Inventaire du filet ' + net.id : 'Poissons dans le filet'}
        samples={samples} day={day} color="#a45c0d" pointsOnly={Boolean(recovery?.sampled)} />
      <GuiersRecoveryHistory technical={technical} transfers={transfers} seek={fishing.clock.seek} />
    </details>}
    {technical && <details><summary>Détails scientifiques du filet</summary>
      <p>Filet dormant · immersion souhaitée {formatGuiersNumber(net.desiredImmersionHours)} h
        {net.meshMm === undefined ? '' : ' · maille descriptive ' + formatGuiersNumber(net.meshMm) + ' mm'}.</p>
      <p>{geometry.provenance} · calcul {fishing.result!.runId}.</p>
      {related && related.length > 0 && <ul>{related.map(row => <li key={row.id}>{row.name}
        {' · '}{displayDate(row.startDay)} → {row.endDay === null ? 'sans réouverture' : displayDate(row.endDay)}</li>)}</ul>}
      <ul>{[...lengths].map(([cellId, length]) => <li key={cellId ?? 'unassigned'}>
        {cellId ? <button type="button" onClick={() => locate(cellId)}>{cellId}</button> : 'Sans attribution'}
        {' '}· {formatGuiersNumber(length)} km
      </li>)}</ul>
      <ol>{net.events.map(event => <li key={event.tripId} data-fishing-event={event.kind}>
        <button type="button" onClick={() => fishing.clock.seek(event.day)}>{actionNames[event.kind]} · {dayLabel(event.day)}</button>
        {' '}{phaseNames[event.before]} → {phaseNames[event.after]} · modèle {event.nativeId}, port {event.nativePort}
        {!recovery && netCapture && event.kind !== 'deploy' && (() => {
          const previous = net.events.findLast(other => other.day < event.day && other.kind !== 'deploy');
          const delta = netCapture(net.id, event.day) - (previous ? netCapture(net.id, previous.day) : 0);
          return ' · ' + formatGuiersNumber(delta) + ' kg attribués';
        })()}
      </li>)}</ol>
    </details>}
  </section>;
}

export function CellFishingReading({ fishing, cell }: { fishing: Fishing; cell: GuiersCell }) {
  const { result, clock } = fishing;
  if (!result) return null;
  const history = result.effort.cells[cell.id] ?? [];
  const value = effortAt(history, clock.day);
  const contributors = result.nets.filter(net =>
    fishing.geometries.get(net.geometryId)!.portions.some(portion => portion.cellId === cell.id));
  const active = contributors.filter(net => netAt(net, clock.day, 0).active);
  return <details className={styles.reading}>
    <summary>Pêche dans la cellule {cell.id}</summary>
    <p>{active.length} filets actifs · {formatGuiersNumber(value.activeKm)} km de filet actif
      {' '}· {formatGuiersNumber(value.cumulativeKmHours)} km·h cumulés</p>
    <p>Densité d’effort {formatGuiersNumber(value.activeKm / cell.areaKm2)} km⁻¹</p>
    <ul>{contributors.map(net => <li key={net.id}>
      <button type="button" onClick={() => fishing.selectNet(net.id)}>{net.id}</button>
      {' '}{phaseNames[netAt(net, clock.day, 0).phase]}
    </li>)}</ul>
    <details><summary>Historique de l’effort</summary>
      <ol>{history.map(change => <li key={change.day}>
        <button type="button" onClick={() => clock.seek(change.day)}>{dayLabel(change.day)}</button>
        {' '}{formatGuiersNumber(change.beforeKm)} → {formatGuiersNumber(change.afterKm)} km
        {' '}· {formatGuiersNumber(24 * change.cumulativeKmDays)} km·h
      </li>)}</ol>
    </details>
  </details>;
}
