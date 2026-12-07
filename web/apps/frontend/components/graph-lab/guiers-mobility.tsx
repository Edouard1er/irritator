'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ClientError, errorText, requestApiJson } from '@/lib/api/client';
import { validHorizon } from '@/lib/graph-lab/atelier-time';
import type { ReserveConfiguration, ReserveConflict } from '../../../../packages/contracts/guiers-reserves';
import { GuiersNavigationDetours, GuiersReserveConflict } from './guiers-reserves';
import { formatGuiersNumber } from '@/lib/graph-lab/guiers-display';
import { boatAt, mobilityPhaseNames, segmentGeometry, simulatedTime } from '@/lib/graph-lab/guiers-mobility';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { BoatResult, MobilityRequest, MobilityResult, NavigationEdge, NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import { mobilityLimits } from '../../../../packages/contracts/guiers-mobility';
import { resolveGuiersPortChoice, type GuiersPort } from '../../../../packages/contracts/guiers-ports';
import { GuiersPortOptions } from './guiers-ports';
import { PlaybackControls } from './playback-controls';
import graphStyles from './graph-lab.module.css';
import styles from './guiers-mobility.module.css';

const endpoint = '/api/v2/guiers-mobility';
const uiSpeedMinutes = [10, 30, 60, 120];
const eventName = {
  departure: 'Départ', enter: 'Entrée sur le segment', exit: 'Sortie du segment',
  arrival: 'Arrivée', wait: 'Début de l’attente', return: 'Départ en retour', finish: 'Fin de sortie',
};
const kmText = (metres: number) => `${formatGuiersNumber(metres / 1000)} km`;

export function useGuiersMobility(reserves?: ReserveConfiguration, loadNetwork = false) {
  const [visible, setVisible] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);
  const [network, setNetwork] = useState<NavigationGraph>();
  const [result, setResult] = useState<MobilityResult>();
  const [selectedId, select] = useState<string>();
  const [requestPending, setRequestPending] = useState(false);
  const [error, setError] = useState<string>();
  const [conflict, setConflict] = useState<ReserveConflict>();
  const [speed, setSpeed] = useState(30);
  const [horizon, setHorizon] = useState('7');
  const [revision, setRevision] = useState(0);
  const [calculatedRevision, setCalculatedRevision] = useState(0);
  const pending = useRef<AbortController | undefined>(undefined);
  const end = result?.endDay ?? 0;
  const clock = usePlayback(0, end, speed / 1440);
  const edges = useMemo(() => new Map(network?.edges.map(edge => [edge.id, edge])), [network]);
  const dates = useMemo(() => result
    ? [...new Set([0, result.endDay, ...(result.reserves?.boundaryDays ?? []),
      ...result.boats.flatMap(boat => boat.events.map(event => event.day))])].sort((a, b) => a - b)
    : [], [result]);
  const boat = result?.boats.find(boat => boat.id === selectedId);

  useEffect(() => {
    if ((!visible && !loadNetwork) || network) return;
    const controller = new AbortController();
    requestApiJson(`${endpoint}/graph`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) })
      .then(value => {
        if (controller.signal.aborted) return;
        const data = value as NavigationGraph | null;
        if (data?.schemaVersion !== 1 || data.metricCrs !== 'EPSG:32628' || !Array.isArray(data.edges) ||
            !Array.isArray(data.nodes) || !Array.isArray(data.sites) || data.sites.length < 2)
          throw new Error('Référentiel de navigation incohérent.');
        setNetwork(data);
      }).catch(failure => { if (!controller.signal.aborted) setError(errorText(failure)); });
    return () => controller.abort();
  }, [visible, network, loadNetwork]);

  useEffect(() => () => pending.current?.abort(), []);

  async function simulate(configuration: MobilityRequest) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setRequestPending(true);
    setError(undefined);
    setConflict(undefined);
    clock.pause();
    try {
      const value = await requestApiJson(`${endpoint}/run`, { method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...configuration, ...(reserves ? { reserves } : {}) }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]) });
      if (controller.signal.aborted) return;
      const data = value as MobilityResult | null;
      if (data?.schemaVersion !== 1 || data.source !== 'irritator-native' ||
          data.observation !== 'constant-queue-output-watch' || data.graphId !== network?.id ||
          typeof data.runId !== 'string' || data.boats.length !== configuration.boats.length ||
          data.boats.some(boat => !boat.events.length || boat.segments.some(segment => !edges.has(segment.edgeId))))
        throw new Error('Trace de mobilité incohérente.');
      setResult(data);
      setCalculatedRevision(revision);
      select(data.boats[0]?.id);
      clock.seek(0);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(errorText(failure));
        if (failure instanceof ClientError) setConflict(failure.restriction);
      }
    } finally {
      pending.current = undefined;
      setRequestPending(false);
    }
  }

  function show(checked: boolean) {
    setError(undefined);
    setConflict(undefined);
    setVisible(checked);
    if (!checked) clock.pause();
    else if (result) setRevision(current => current + 1);
  }
  const stale = result && (revision !== calculatedRevision ||
    JSON.stringify(reserves) !== JSON.stringify(result.reserves?.configuration));

  return { visible, show, network, showNetwork, setShowNetwork, result, boat, select, edges, dates, end,
    clock, speed, setSpeed, error, conflict, requestPending, simulate, horizon, setHorizon, stale,
    edit: () => setRevision(current => current + 1), cancel: () => pending.current?.abort() };
}

type Mobility = ReturnType<typeof useGuiersMobility>;

export function GuiersMobilityControls({ mobility, ecologicalDay, ports }: {
  mobility: Mobility; ecologicalDay?: number | undefined; ports: readonly GuiersPort[];
}) {
  const { network, result, dates, clock, end, error, requestPending } = mobility;
  const [round, setRound] = useState(true);
  const [fleet, setFleet] = useState(false);
  const [portError, setPortError] = useState(false);
  const originType = round || fleet ? 'both' : 'boarding';
  const destinationType = fleet ? 'both' : 'landing';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!network || !validHorizon(mobility.horizon, 1e-6, mobilityLimits.days)) return;
    const form = new FormData(event.currentTarget);
    const origin = resolveGuiersPortChoice(String(form.get('origin')), ports, originType, network, network.sites);
    const destination = resolveGuiersPortChoice(String(form.get('destination')), ports, destinationType, network, network.sites);
    setPortError(!origin || !destination);
    if (!origin || !destination) return;
    const boats = [{
      id: 'P01', origin, destination, speedKmh: Number(form.get('speed')),
      startDay: 0, waitDay: Number(form.get('wait')) / 1440, roundTrip: form.has('round'),
    }];
    if (form.has('fleet')) {
      boats.push({ ...boats[0]!, id: 'P02', origin: destination, destination: origin });
      const third = network.sites.find(site => site.id !== origin && site.id !== destination);
      if (third) boats.push({ ...boats[0]!, id: 'P03', origin: third.id, startDay: 5 / 1440 });
    }
    void mobility.simulate({ schemaVersion: 1, graphId: network.id, endDay: Number(mobility.horizon), boats, blockedEdges: [] });
  }

  return <section className={styles.controls} aria-label="Expérience de mobilité">
    {error && <p role="alert">{error}{result && ' Le dernier résultat valide reste affiché.'}</p>}
    {mobility.conflict && <GuiersReserveConflict conflict={mobility.conflict} />}
    {!network && !error && <p role="status">Chargement du graphe de navigation…</p>}
    {network && <form onSubmit={submit} onChange={() => { setPortError(false); mobility.edit(); }} className={styles.form}>
      <label>Départ expérimental ou port
        <select name="origin" defaultValue={network.sites[0]!.id}>
          {network.sites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}
          <GuiersPortOptions ports={ports} usage={originType} graph={network} sites={network.sites} />
        </select>
      </label>
      <label>Destination
        <select name="destination" defaultValue={network.sites[1]!.id}>
          {network.sites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}
          <GuiersPortOptions ports={ports} usage={destinationType} graph={network} sites={network.sites} />
        </select>
      </label>
      <label>Vitesse simulée (km/h)<input name="speed" type="number" min={0.01} max={100} step="any" defaultValue={6} required /></label>
      <label>Attente (min)<input name="wait" type="number" min={0} max={120} step={1} defaultValue={10} required /></label>
      <label>Horizon de mobilité (jours)<input type="number" required min={1e-6} max={mobilityLimits.days} step="any"
        value={mobility.horizon} onChange={event => mobility.setHorizon(event.target.value)} /></label>
      <label className={styles.check}><input name="round" type="checkbox" checked={round} onChange={event => setRound(event.target.checked)} /> Aller-retour</label>
      <label className={styles.check}><input name="fleet" type="checkbox" checked={fleet} onChange={event => setFleet(event.target.checked)} /> Plusieurs pirogues</label>
      {portError && <p role="alert">Choisissez un départ et une destination utilisables pour ce trajet.</p>}
      <button className={graphStyles.primary} disabled={requestPending}>Simuler les déplacements</button>
      {requestPending && <button type="button" onClick={mobility.cancel}>Annuler les déplacements</button>}
    </form>}
    {!result && <p>Points de départ fictifs, passages candidats sur HydroLAKES H.</p>}
    {result && <PlaybackControls label="Lecteur de mobilité" className={styles.reader} toolbarClassName={graphStyles.toolbar}
      clock={clock} end={end} dates={dates} speed={mobility.speed} nominal={30} minutesPerUnit={1}
      historical={uiSpeedMinutes} onSpeed={mobility.setSpeed} play="Lire les déplacements" pause="Pause mobilité"
      beginLabel="Retour au départ" previous="Événement précédent" following="Événement suivant">
      {mobility.stale && <p role="status">Résultat précédent sur {result.endDay} jours. Relancez les déplacements pour appliquer la configuration modifiée.</p>}
      <label>Pirogue
        <select value={mobility.boat?.id ?? ''} onChange={event => mobility.select(event.target.value)}>
          {result.boats.map(boat => <option key={boat.id}>{boat.id}</option>)}
        </select>
      </label>
      <label className={styles.scrubber}>Temps de mobilité <output aria-live="off">{simulatedTime(clock.day)}</output>
        <input aria-label="Instant de mobilité" aria-valuetext={simulatedTime(clock.day)} type="range"
          min={0} max={end} step="any" value={clock.day} disabled={end === 0}
          onChange={event => clock.seek(Number(event.target.value))} />
      </label>
      {ecologicalDay !== undefined && <p>Écologie au jour {String(ecologicalDay).replace('.', ',')} · calculs indépendants.</p>}
    </PlaybackControls>}
  </section>;
}

type Project = (position: Position) => Position;
const path = (coordinates: Position[], project: Project) => coordinates.map((point, index) =>
  `${index === 0 ? 'M' : 'L'}${project(point).join(',')}`).join('');

export function GuiersMobilityOverlay({ mobility, project, zoom }: { mobility: Mobility; project: Project; zoom: number }) {
  const { network, edges, result, boat, showNetwork, clock } = mobility;
  const networkPath = useMemo(() => network && showNetwork
    ? network.edges.map(edge => path(edge.coordinates, project)).join('') : undefined, [network, project, showNetwork]);
  const nodes = useMemo(() => new Map(network?.nodes.map(node => [node.id, node.coordinates])), [network]);
  const origins = new Map(network?.sites.map(site => [site.id, site]));
  const destinations = new Set(result?.boats.map(boat => boat.destination));
  const planned = useMemo(() => boat?.segments.map(segment =>
    path(edges.get(segment.edgeId)!.coordinates, project)).join(''), [boat, edges, project]);
  if (!network) return null;
  return <g aria-label="Pirogues et déplacements" className={styles.overlay}>
    {networkPath && <path data-navigation-network d={networkPath} className={styles.network} vectorEffect="non-scaling-stroke" />}
    {planned && <path data-mobility-planned d={planned} className={styles.planned} vectorEffect="non-scaling-stroke" />}
    {boat && <path data-mobility-travelled className={styles.travelled} vectorEffect="non-scaling-stroke"
      d={boat.segments.filter(segment => segment.fromDay < clock.day).map(segment => path(segmentGeometry(
        edges.get(segment.edgeId)!, segment, (clock.day - segment.fromDay) / (segment.toDay - segment.fromDay),
      ), project)).join('')} />}
    {network.sites.map(site => {
      const [x, y] = project(site.coordinates);
      const destination = destinations.has(site.id);
      return <g key={site.id} transform={`translate(${x} ${y}) scale(${1 / zoom})`}>
        <title>{site.name}{destination ? ' · Destination' : ''}</title>
        {destination ? <rect x={-4} y={-4} width={8} height={8} transform="rotate(45)" className={styles.destination} />
          : <circle r={4} className={styles.site} />}
        <text x={8} y={4} className={styles.pinLabel}>{site.id}</text>
      </g>;
    })}
    {result?.boats.map(item => {
      const position = boatAt(item, clock.day, edges);
      const coordinates = position.position ?? (position.nodeId ? nodes.get(position.nodeId) : undefined)
        ?? origins.get(item.origin)!.coordinates;
      const [x, y] = project(coordinates);
      const selected = boat?.id === item.id;
      return <g key={item.id} data-boat={item.id} data-phase={position.phase}
        transform={`translate(${x} ${y}) scale(${1 / zoom})`}
        className={selected ? styles.selectedBoat : styles.boat} role="button" tabIndex={0}
        aria-label={`Pirogue ${item.id} · ${mobilityPhaseNames[position.phase]}`} aria-pressed={selected}
        onPointerDown={event => event.stopPropagation()}
        onClick={() => mobility.select(item.id)}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();
            mobility.select(item.id);
          }
        }}>
        <circle r={8} />
        <path d="M-5 0Q0-5 5 0Q0 5-5 0Z" />
        <text x={10} y={-7} className={styles.pinLabel}>{item.id}</text>
      </g>;
    })}
  </g>;
}

function traversedCells(boat: BoatResult, edges: ReadonlyMap<string, NavigationEdge>) {
  return boat.segments.flatMap((segment, i) => {
    const edge = edges.get(segment.edgeId)!;
    const portions = segment.reversed ? [...edge.portions].reverse() : edge.portions;
    return portions.map((portion, j) => ({
      key: `${i}/${j}`, cellId: portion.cellId, boundaryTie: portion.boundaryTie,
      metres: portion.toM - portion.fromM,
      minutes: (portion.toM - portion.fromM) / (1000 * boat.speedKmh) * 60,
      entry: segment.reversed ? portion.exit : portion.entry,
      exit: segment.reversed ? portion.entry : portion.exit,
    }));
  });
}

export function GuiersMobilityReading({ mobility }: { mobility: Mobility }) {
  const { boat, edges, clock, network, result } = mobility;
  const portions = useMemo(() => boat ? traversedCells(boat, edges) : [], [boat, edges]);
  if (!boat || !network || !result) return null;
  const state = boatAt(boat, clock.day, edges);
  const last = boat.events.findLast(event => event.day <= clock.day);
  const arrival = boat.events.find(event => event.kind === 'arrival');
  const phase = arrival?.day === clock.day && !boat.roundTrip && boat.waitDay === 0
    ? 'Arrivée à destination · sortie terminée' : mobilityPhaseNames[state.phase];
  const siteName = (id: string) => network.sites.find(site => site.id === id)?.name ?? id;
  return <section className={styles.reading} aria-label="Fiche de mobilité">
    <h2>Pirogue {boat.id}</h2>
    <strong data-mobility-phase>{phase}</strong>
    <dl>
      <dt>Départ</dt><dd>{siteName(boat.origin)}</dd>
      <dt>Destination</dt><dd>{siteName(boat.destination)}</dd>
      <dt>Temps écoulé</dt><dd>{simulatedTime(Math.max(0, Math.min(boat.finishDay, clock.day) - boat.startDay))}</dd>
      <dt>Vitesse simulée</dt><dd>{formatGuiersNumber(boat.speedKmh)} km/h</dd>
      <dt>Distance parcourue</dt><dd>{kmText(state.distanceM)}</dd>
      <dt>Distance restante</dt><dd>{kmText(boat.lengthM - state.distanceM)}</dd>
      <dt>Durée prévue</dt><dd>{simulatedTime(boat.finishDay - boat.startDay)}</dd>
      <dt>Itinéraire</dt><dd>{boat.segments.length} segments · {kmText(boat.lengthM)}</dd>
    </dl>
    <p>{state.interpolated ? 'Position interpolée sur le segment simulé.' : 'Position au nœud de navigation.'}</p>
    <GuiersNavigationDetours result={result.reserves} boatId={boat.id} />
    <details>
      <summary>Détails scientifiques</summary>
      <p>Navigation expérimentale · {network.provenance} · {network.metricCrs}.</p>
      {network.hypotheses.map(hypothesis => <p key={hypothesis}>{hypothesis}</p>)}
      <p>Sorties des composants constant/queue · calcul {result.runId}.</p>
      <p>Dernière émission {last?.nativeId ?? '—'}</p>
      <details>
        <summary>Chronologie des événements ({boat.events.length})</summary>
        <ol>{boat.events.map((event, i) => <li key={i} data-mobility-event={event.kind}>
          <button type="button" onClick={() => clock.seek(event.day)}>{simulatedTime(event.day)}</button>
          {' '}{eventName[event.kind]} · {event.nodeId} · {kmText(event.distanceM)} · modèle {event.nativeId}
        </li>)}</ol>
      </details>
      <details>
        <summary>Itinéraire et cellules traversées ({portions.length} portions)</summary>
        <p>{boat.segments.map(segment => `${segment.edgeId}${segment.reversed ? ' ←' : ' →'}`).join(' · ') || 'Trajet sans segment.'}</p>
        <ol>{portions.map(portion => <li key={portion.key}>
          {portion.cellId ?? 'Hors association'} · {formatGuiersNumber(portion.metres)} m · {formatGuiersNumber(portion.minutes)} min
          {portion.boundaryTie && ' · frontière attribuée à une cellule'}
          <br />{portion.entry.map(x => x.toFixed(6)).join(', ')} → {portion.exit.map(x => x.toFixed(6)).join(', ')}
        </li>)}</ol>
      </details>
    </details>
  </section>;
}
