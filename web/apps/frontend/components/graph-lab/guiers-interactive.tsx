'use client';

import { useEffect, useState } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { displayDiagnostic, errorText } from '@/lib/api/client';
import { interactiveRequest, interactiveUrl } from '@/lib/api/guiers-interactive';
import { guiersColor, guiersPalettes, includeGuiersValue, type GuiersScale } from '@/lib/graph-lab/guiers-display';
import { prepareGuiersReference, type GuiersReference } from '@/lib/graph-lab/guiers-native';
import { defaultFleetTemplate, generateCampaignFleet } from '../../../../packages/contracts/guiers-campaign';
import type { InteractiveAction, InteractiveFleetFrame, InteractiveFrame, InteractiveHistory, InteractiveSnapshot, InteractiveState, InteractiveStep, InteractiveView } from '../../../../packages/contracts/guiers-interactive';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import geometries from '../../../../packages/contracts/guiers-fishing-geometries.json';
import nativeTarget from '../../../../packages/contracts/guiers-native-reference.json';
import { guiersSigView, useGuiersNativeSig } from './guiers-native-sig';
import { GuiersPortLayers, GuiersPortLegend, portMapLayer, useGuiersPorts } from './guiers-ports';
import { FleetMapLayer, FleetMapPanel, fleetNetPhase, useFleetMap, type FleetBoat } from './guiers-fleet-map';
import { operationName, physicalFleetNets } from './guiers-fleet-reading';
import styles from './guiers-interactive.module.css';

const names: Record<InteractiveState, string> = { initialized: 'Initialisée', running: 'Calcul en cours',
  suspended: 'Calcul suspendu', finished: 'Terminée et archivée', cancelled: 'Annulée', failed: 'Échouée',
  interrupted: 'Processus perdu' };
const commandNames: Record<InteractiveHistory['type'], string> = { initialize: 'Initialisation', advanceUntil: 'Observation',
  advanceNextEvent: 'Événement physique', extendHorizon: 'Prolongation', validateIntervention: 'Vérification',
  applyIntervention: 'Décision', finish: 'Clôture', cancel: 'Annulation', pause: 'Suspension', status: 'Statut', observe: 'Observation',
  restoreSnapshot: 'Restauration', saveSnapshot: 'Sauvegarde' };
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 });
const date = (value: number | null) => value === null ? '—' : `J ${number.format(value)}`;
const quantity = (value: number, unit: string) => `${number.format(value)} ${unit}`;
type Summary = { id: string; title: string; state: InteractiveState };
type SnapshotSummary = Omit<InteractiveSnapshot, 'input' | 'entries'> & { compatible: boolean | null };
const pattern = /^[a-f0-9-]{36}$/;

function demo(boatCount: number, endDay: number) {
  const fleet = generateCampaignFleet({ ...defaultFleetTemplate, boatCount, activeCount: boatCount, ownerCount: boatCount,
    count: 3, intervalHours: 48 });
  return { configuration: { schemaVersion: 1, id: 'atelier-interactif', name: `Guiers · ${boatCount} pirogues`, endDay,
    provenance: 'Campagne de démonstration 11G', epoch: '2026-01-01', blockedEdges: [], graphId: geometries.graphId,
    ecologicalGeometrySha256: geometries.ecologicalGeometrySha256, domainSha256: geometries.domainSha256,
    ...fleet, strategy: { mode: 'fixed', geometryId: 'G1' } },
  target: { mode: 'ecology', betaKmPerDay: 0.05, sampleStepDay: 1, ecology: {
    profile: 'historical', biomassKg: 3493.759238072793, distribution: { mode: 'historical' },
    capacity: { mode: 'density', value: 100 }, growthPerDay: 0.1, diffusionFactor: 1,
    mechanisms: { growth: true, diffusion: true, fishing: true },
  } } };
}

function Trajectories({ view, other }: { view: InteractiveView; other?: InteractiveView | undefined }) {
  const series = [view, ...(other ? [other] : [])];
  const all = series.flatMap(item => item.history);
  const maxDay = Math.max(1, ...all.map(row => row.day));
  const minMass = Math.min(...all.map(row => row.biomassKg));
  const maxMass = Math.max(minMass + .01, ...all.map(row => row.biomassKg));
  const x = (day: number) => 52 + day / maxDay * 505;
  const y = (kg: number) => 147 - (kg - minMass) / (maxMass - minMass) * 120;
  const related = other && (view.archive.lineage?.executionId === other.archive.id ||
    other.archive.lineage?.executionId === view.archive.id ||
    (view.archive.lineage && view.archive.lineage.commonPastSha256 === other.archive.lineage?.commonPastSha256));
  if (!all.length) return null;
  return <>
    {other && <p>{related ? 'Passé commun vérifié par rejeu.' : 'Comparaison de deux archives sélectionnées.'}</p>}
    <svg className={styles.plot} viewBox="0 0 590 180" role="img" aria-label="Trajectoires de biomasse libre, en kilogrammes">
      <path d="M52 24V147H562" fill="none" stroke="#597078" />
      <text x="8" y="22" fontSize="13">kg</text>
      <text x="6" y="40" fontSize="11">{number.format(maxMass)}</text>
      <text x="6" y="147" fontSize="11">{number.format(minMass)}</text>
      <text x="52" y="168" fontSize="11">0</text>
      <text x="525" y="168" fontSize="11">{number.format(maxDay)} j</text>
      {all.filter(row => row.intervention?.status === 'accepted').map((row, index) => <line key={index}
        x1={x(row.day)} y1="26" x2={x(row.day)} y2="147" stroke="#923c18" strokeDasharray="3 4">
        <title>{row.intervention?.annotation.text} · {date(row.day)}</title>
      </line>)}
      {series.map((item, index) => <polyline key={item.archive.id} fill="none" stroke={index ? '#943715' : '#00677a'}
        strokeWidth="2.4" strokeDasharray={index ? '6 3' : undefined}
        points={item.history.map(row => `${x(row.day)},${y(row.biomassKg)}`).join(' ')} />)}
    </svg>
    <div className={styles.swatches}>
      {series.map((item, index) => <span key={item.archive.id}>
        <i style={{ background: index ? '#943715' : '#00677a' }} /> {item.archive.title} · {item.archive.id.slice(0, 8)}
      </span>)}
    </div>
  </>;
}

function NumericalObservations({ frame, index, population, reference }: {
  frame: InteractiveFrame; index: number; population: string; reference: GuiersReference | undefined;
}) {
  const observations = frame.ecologyObservations;
  const state = observations?.stateDensityKgKm2[index];
  const quantized = frame.cells[6 * index + 1];
  const quantum = observations?.stockQuantaKg?.[index];
  const deadline = observations?.stockDeadlinesDay?.[index];
  const minimum = observations?.minimumBiomassKg;
  const edges = reference?.request.edges;
  const fluxes = edges?.length === frame.fluxKgDay.length ? edges : [];
  return <details>
    <summary>Observations scientifiques</summary>
    <p>Trajectoire exploratoire. La précision est évaluée sur les configurations de qualification.</p>
    {index < 0 ? <p>Sélectionnez une maille pour lire sa densité et ses flux.</p> : <>
      <dl className={styles.reading}>
        {state !== undefined && <div><dt>Densité issue du stock · {population}</dt><dd>{quantity(state, 'kg/km²')}</dd></div>}
        {quantized !== undefined && <div><dt>Signal quantifié au gain</dt><dd>{quantity(quantized, 'kg/km²')}</dd></div>}
        {state !== undefined && quantized !== undefined && <div><dt>Écart état − signal</dt><dd>{quantity(state - quantized, 'kg/km²')}</dd></div>}
        {quantum !== undefined && <div><dt>Quantum de stock de référence</dt><dd>{quantity(quantum, 'kg')}</dd></div>}
        {deadline !== undefined && <div><dt>Prochaine échéance du stock</dt><dd>{date(deadline)}</dd></div>}
        {minimum !== undefined && <div><dt>Minimum de stock sur la simulation</dt><dd>{quantity(minimum, 'kg')}</dd></div>}
        {minimum !== undefined && observations?.minimumDensityKgKm2 !== undefined &&
          <div><dt>Positivité des stocks et des signaux</dt>
            <dd>{minimum >= 0 && observations.minimumDensityKgKm2 >= 0 ? 'Vérifiée sur les segments parcourus' :
              'Minimum négatif observé'}</dd></div>}
      </dl>
      {!observations && <p>Cette archive contient les observations du contrat historique.</p>}
      {fluxes.some(edge => edge.sourceId === population || edge.targetId === population) && <table className={styles.table}>
        <thead><tr><th scope="col">Interface orientée</th><th scope="col">Flux (kg/j)</th>
          {observations && <th scope="col">Flux issu du stock (kg/j)</th>}
        </tr></thead>
        <tbody>{fluxes.map((edge, i) => (edge.sourceId === population || edge.targetId === population) &&
          <tr key={edge.id}><th scope="row">{edge.sourceId} → {edge.targetId}</th>
            <td>{number.format(frame.fluxKgDay[i]!)}</td>
            {observations && <td>{number.format(observations.stateReconstructedFluxKgDay[i]!)}</td>}
          </tr>)}</tbody>
      </table>}
    </>}
  </details>;
}

export function GuiersInteractive({ initialSession, campaignToken }: { initialSession: string; campaignToken: string }) {
  const [view, setView] = useState<InteractiveView>();
  const [other, setOther] = useState<InteractiveView>();
  const [archives, setArchives] = useState<Summary[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [snapshotId, setSnapshotId] = useState('');
  const [archiveId, setArchiveId] = useState(initialSession);
  const [limit, setLimit] = useState(7);
  const [reference, setReference] = useState<GuiersReference>();
  const [mapError, setMapError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const [boats, setBoats] = useState(10);
  const [initialHorizon, setInitialHorizon] = useState(7);
  const [manual, setManual] = useState(false);
  const [target, setTarget] = useState(0.75);
  const [extension, setExtension] = useState(14);
  const [selected, setSelected] = useState('');
  const [cells, setCells] = useState<string[]>([]);
  const [rule, setRule] = useState<'pressure' | 'strict' | 'reopen'>('pressure');
  const [pressure, setPressure] = useState(25);
  const [vessels, setVessels] = useState('');
  const [vesselAction, setVesselAction] = useState<'suspendBoat' | 'resumeBoat'>('suspendBoat');
  const [repeatNet, setRepeatNet] = useState('');
  const [repeatDay, setRepeatDay] = useState(8);
  const [cycleChoice, setCycleChoice] = useState('');
  const [cycleEdit, setCycleEdit] = useState<'moveCycle' | 'extendCycle' | 'redistributeCycle'>('moveCycle');
  const [cycleValue, setCycleValue] = useState(0);
  const [destinationNet, setDestinationNet] = useState('');
  const [redistributions, setRedistributions] = useState<Extract<InteractiveAction, { kind: 'redistributeCycle' }>[]>([]);
  const [rateKind, setRateKind] = useState<'' | 'diffusionFactor' | 'catchability'>('');
  const [rateIndex, setRateIndex] = useState('');
  const [rateValue, setRateValue] = useState(1);
  const [parameter, setParameter] = useState<'' | 'growth' | 'capacity'>('');
  const [parameterValue, setParameterValue] = useState(0.05);
  const [note, setNote] = useState('');
  const [provenance, setProvenance] = useState('Équipe de recherche');
  const [validated, setValidated] = useState('');
  const [branchSequence, setBranchSequence] = useState('');
  const [reading, setReading] = useState<InteractiveStep>();
  const [showDensity, setShowDensity] = useState(false);
  const [fleetReading, setFleetReading] = useState<{ path: string; value?: InteractiveFleetFrame; error?: string }>();
  const [fleetBoat, setFleetBoat] = useState<string>();
  const [fleetNet, setFleetNet] = useState<string>();
  const fleetMap = useFleetMap();
  const sig = useGuiersNativeSig(reference, true);
  const ports = useGuiersPorts();
  const geography = guiersSigView(sig);

  async function refresh() {
    const [result, catalog] = await Promise.all([
      interactiveRequest<{ sessions: Summary[]; horizonLimitDay: number }>(),
      interactiveRequest<{ snapshots: SnapshotSummary[] }>('/snapshots'),
    ]);
    setArchives(result.sessions);
    setSnapshots(catalog.snapshots);
    setLimit(result.horizonLimitDay);
  }
  function select(next: InteractiveView) {
    setView(next);
    setArchiveId(next.archive.id);
    setReading(undefined);
    setFleetBoat(undefined);
    setFleetNet(undefined);
    fleetMap.setGroup(undefined);
    setBranchSequence('');
    setCells([]);
    setVessels('');
    setRepeatNet('');
    setCycleChoice('');
    setRateKind('');
    setRateIndex('');
    setParameter('');
    window.history.replaceState(null, '', `${interactiveUrl}&session=${next.archive.id}`);
  }
  useEffect(() => {
    void refresh().catch(failure => setError(errorText(failure)));
    if (pattern.test(initialSession)) void interactiveRequest<InteractiveView>(`/${initialSession}`)
      .then(select).catch(failure => setError(errorText(failure)));
  }, [initialSession]);
  useEffect(() => {
    const controller = new AbortController();
    const get = async (name: string, hash: string) => {
      const integrity = 'sha256-' + btoa(hash.replace(/../g, byte => String.fromCharCode(parseInt(byte, 16))));
      const response = await fetch(`/geography/guiers-native-${name}`, { signal: controller.signal, integrity });
      if (!response.ok) throw new Error(`Référence géographique indisponible (HTTP ${response.status}).`);
      return response.json();
    };
    void Promise.all([get('parts.geojson', nativeTarget.partsSha256), get('pure.json', nativeTarget.pureSha256)])
      .then(([geography, configuration]) => setReference(prepareGuiersReference(geography, configuration)))
      .catch(failure => { if (!controller.signal.aborted) setMapError(errorText(failure)); });
    return () => controller.abort();
  }, []);

  async function action(label: string, callback: () => Promise<void>) {
    setError(''); setMessage(''); setBusy(label);
    try { await callback(); }
    catch (failure) { setError(errorText(failure)); }
    finally { setBusy(''); }
  }
  const last = view?.last;
  const canRun = Boolean(view?.live && last && !busy);
  const isAdvancing = busy === 'advanceUntil' || busy === 'advanceNextEvent';
  const actual = reading?.reply ?? last;
  const frame = actual?.frame;
  const fleetPath = view && actual ? `/${view.archive.id}/fleet/${actual.sequence}` : '';
  useEffect(() => {
    if (!fleetPath) return;
    let current = true;
    void interactiveRequest<InteractiveFleetFrame>(fleetPath).then(value => {
      if (current) setFleetReading({ path: fleetPath, value });
    }).catch(failure => { if (current) setFleetReading({ path: fleetPath, error: errorText(failure) }); });
    return () => { current = false; };
  }, [fleetPath]);
  const fleet = fleetReading?.path === fleetPath ? fleetReading : undefined;
  const fleetBoats: FleetBoat[] = fleet?.value?.boats.map(boat => ({ ...boat, position: boat.position ?? undefined,
    phase: boat.operation ? `${boat.location === 'navigation' ? boat.returning ? 'Retour' : 'Navigation aller' : 'Sur place'} · ${operationName[boat.operation]}`
      : boat.active ? 'Filet immergé' : 'Au repos',
  })) ?? [];
  const fleetNets = physicalFleetNets(fleet?.value?.configuration, fleet?.value?.nets ?? [], net => ({
    phase: net.phase, day: net.day ?? -Infinity,
    geometry: net.geometry ?? geometries.geometries.find(row => row.id === net.geometryId)?.coordinates as Position[] | undefined,
  }));
  function selectFleetNet(id: string) {
    setFleetNet(id || undefined);
    if (id) setFleetBoat(fleetNets.find(net => net.id === id)?.boatId);
  }
  const snapshot = snapshots.find(item => item.id === snapshotId);
  const selectedIndex = view?.configuration.cellIds.indexOf(selected) ?? -1;
  const densityByCell = new Map<string, number>();
  const densityScale: GuiersScale = { minPositive: undefined, max: 0 };
  frame?.ecologyObservations?.stateDensityKgKm2.forEach((value, i) => {
    const id = view?.configuration.cellIds[i];
    if (id) densityByCell.set(id, value);
    includeGuiersValue(densityScale, value);
  });
  const densityLayer = showDensity && densityByCell.size > 0;
  const livePolicy = new Map(actual?.policy.map(([cell, coefficient, strict]) => [view?.configuration.cellIds[cell], { coefficient, strict }]));
  const actions: InteractiveAction[] = [...redistributions];
  const selectedIndices = cells.map(id => view?.configuration.cellIds.indexOf(id) ?? -1).filter(index => index >= 0);
  if (selectedIndices.length) actions.push(rule === 'pressure'
    ? { kind: rule, cells: selectedIndices, coefficient: pressure / 100 } : { kind: rule, cells: selectedIndices });
  const boatIndices = [...new Set(vessels.split(/[ ,;]+/).filter(Boolean))]
    .map(id => view?.configuration.boatIds.indexOf(id) ?? -1);
  const invalidBoats = boatIndices.some(index => index < 0);
  for (const boat of boatIndices) if (boat >= 0) actions.push({ kind: vesselAction, boat });
  const netIndex = view?.configuration.netIds?.indexOf(repeatNet) ?? -1;
  if (netIndex >= 0) actions.push({ kind: 'repeatCycle', net: netIndex, startDay: repeatDay });
  const cycles = last?.futureCycles ?? [];
  const future = cycles.find(([net, start]) => `${net}/${start}` === cycleChoice);
  if (future && cycleEdit !== 'redistributeCycle' && Number.isFinite(cycleValue)) actions.push(cycleEdit === 'moveCycle'
    ? { kind: cycleEdit, net: future[0], fromDay: future[1], startDay: cycleValue }
    : { kind: cycleEdit, net: future[0], fromDay: future[1], extraDay: cycleValue });
  const netBoatIndices = view?.configuration.netBoatIndices;
  const destinationOptions = !future || !netBoatIndices ? [] : netBoatIndices.flatMap((owner, index) =>
    index !== future[0] && owner === netBoatIndices[future[0]] ? [index] : []);
  const redistribution = future && cycleEdit === 'redistributeCycle' && destinationNet !== '' &&
    destinationOptions.includes(Number(destinationNet)) ? {
      kind: 'redistributeCycle' as const, net: future[0], fromDay: future[1], destinationNet: Number(destinationNet),
    } : undefined;
  if (redistribution && !redistributions.some(row => netBoatIndices?.[row.net] === netBoatIndices?.[redistribution.net]))
    actions.push(redistribution);
  if (parameter && selectedIndex >= 0) actions.push({ kind: parameter, cell: selectedIndex, value: parameterValue });
  const rateOptions = !view || !selected ? [] : rateKind === 'diffusionFactor'
    ? (reference?.request.edges ?? []).flatMap(({ id, sourceId, targetId }, index) => sourceId === selected || targetId === selected
      ? [{ index, label: `${id} · ${sourceId} – ${targetId}` }] : [])
    : (view.configuration.shares ?? []).flatMap(({ net, cell }, index) => cell === selectedIndex
      ? [{ index, label: view.configuration.netIds[net] ?? String(net + 1) }] : []);
  if (rateKind && rateIndex && rateOptions.some(option => String(option.index) === rateIndex) && Number.isFinite(rateValue))
    actions.push({ kind: rateKind, index: Number(rateIndex), value: rateValue });
  const decisionKey = JSON.stringify([last?.simulatedDay, actions]);

  async function command(type: InteractiveHistory['type'], parameters: Record<string, unknown> = {}) {
    if (!view || !last) return;
    await action(type, async () => {
      const next = await interactiveRequest<InteractiveView>(`/${view.archive.id}/commands`,
        { type, expectedSequence: last.sequence, ...parameters });
      setView(next); setReading(undefined);
      if (next.last?.status === 'rejected') setError(displayDiagnostic(next.last.diagnostic ?? 'Commande rejetée.'));
      else if (type === 'validateIntervention') { setValidated(decisionKey); setMessage('Décision compatible à cette date.'); }
      else if (type === 'applyIntervention') {
        setValidated(''); setCycleChoice(''); setRedistributions([]); setRateKind(''); setRateIndex('');
        setMessage('Intervention appliquée et archivée.');
      }
      if (!next.live) await refresh();
    });
  }

  function restoreSnapshot(mode: 'restore' | 'branch' | 'resume') {
    if (!snapshot) return;
    void action('restoreSnapshot', async () => {
      const previous = view;
      const restored = await interactiveRequest<InteractiveView>(`/snapshots/${snapshot.id}/restore`, { mode });
      select(restored);
      if (mode === 'branch') setOther(previous);
      setTarget(restored.last?.simulatedDay ?? 0);
      await refresh();
    });
  }

  function interrupt(type: 'pause' | 'cancel') {
    if (!isAdvancing) { void command(type); return; }
    if (!view || !last) return;
    void interactiveRequest<InteractiveView>(`/${view.archive.id}/commands`, { type, expectedSequence: last.sequence })
      .then(next => {
        if (type === 'cancel') setView(next);
        setMessage(type === 'pause' ? 'Suspension demandée à la prochaine date physique fermée du segment.' : 'Calcul annulé.');
      }).catch(failure => setError(errorText(failure)));
  }

  function chooseCell(id: string) {
    setSelected(id);
    if (view?.live && !busy) setCells(current => current.includes(id) ? current.filter(cell => cell !== id) : [...current, id]);
  }

  return <main className={styles.workspace}>
    <nav className={styles.toolbar}><a href="/guiers-natif?pression=1">Atelier du lac de Guiers</a>
      <a href="/guiers-natif/experiences">Bibliothèque des expériences</a></nav>
    <h1>Simulation interactive</h1>
    {error && <p role="alert" className={styles.alert}>{error}</p>}
    {message && <p role="status">{message}</p>}
    <section className={styles.panel} aria-label="Initialisation et archives">
      <form className={styles.toolbar} onSubmit={event => {
        event.preventDefault();
        void action('initialize', async () => {
          const input = campaignToken ? { token: campaignToken } : demo(boats, 7);
          select(await interactiveRequest<InteractiveView>('', { ...input, horizonDay: initialHorizon, manualHorizon: manual }));
          await refresh();
        });
      }}>
        {campaignToken ? <span>Aperçu de campagne validé</span> :
          <label>Pirogues de démonstration <input type="number" min="1" max="1000" required value={boats}
            onChange={event => setBoats(event.currentTarget.valueAsNumber)} /></label>}
        <label>Horizon initial (j) <input type="number" min=".001" max={limit} step="any" required value={initialHorizon}
          onChange={event => setInitialHorizon(event.currentTarget.valueAsNumber)} /></label>
        <label className={styles.inline}><input type="checkbox" checked={manual} onChange={event => setManual(event.currentTarget.checked)} />
          {' '}Jusqu’à arrêt manuel</label>
        <button disabled={!!busy || archives.some(item => ['initialized', 'suspended', 'running'].includes(item.state))}>Initialiser</button>
      </form>
      <div className={styles.toolbar}>
        <label>Session ou archive <select value={archiveId} onChange={event => setArchiveId(event.currentTarget.value)}>
          <option value="">Choisir</option>
          {archives.map(row => <option key={row.id} value={row.id}>{row.title} · {names[row.state]} · {row.id.slice(0, 8)}</option>)}
        </select></label>
        <button disabled={!archiveId || !!busy} onClick={() => void action('open', async () => {
          select(await interactiveRequest<InteractiveView>(`/${archiveId}`)); setOther(undefined);
        })}>Ouvrir</button>
        <label>Importer une archive <input type="file" accept=".json,application/json" disabled={!!busy} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void action('import', async () => {
            select(await interactiveRequest<InteractiveView>('/import', JSON.parse(await file.text())));
            await refresh();
          });
        }} /></label>
        {view && <button disabled={!!busy || !last} onClick={() => void action('export', async () => {
          const bytes = JSON.stringify(await interactiveRequest(`/${view.archive.id}/export`));
          const url = URL.createObjectURL(new Blob([bytes], { type: 'application/json' }));
          const link = document.createElement('a');
          link.href = url; link.download = `guiers-interactive-${view.archive.id}.json`; link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        })}>Exporter le journal et les observations</button>}
      </div>
    </section>
    <section className={styles.panel} aria-label="Instantanés">
      <h2>Instantanés</h2>
      <div className={styles.toolbar}>
        {view?.live && <button disabled={!canRun} onClick={() => void action('saveSnapshot', async () => {
          if (!last) return;
          const created = await interactiveRequest<{ id: string }>(`/${view.archive.id}/snapshots`,
            { expectedSequence: last.sequence });
          await refresh();
          setSnapshotId(created.id);
          setMessage(`Instantané sauvegardé à ${date(last.simulatedDay)}.`);
        })}>Sauvegarder un instantané</button>}
        <label>Instantané disponible <select value={snapshotId} onChange={event => setSnapshotId(event.currentTarget.value)}>
          <option value="">Choisir</option>
          {snapshots.map(item => <option key={item.id} value={item.id}>{item.title} · {date(item.day)} · {item.id.slice(0, 8)}</option>)}
        </select></label>
        <button disabled={!!busy || !snapshot || snapshot.compatible === false}
          onClick={() => restoreSnapshot('restore')}>Restaurer un instantané</button>
        <button disabled={!!busy || !snapshot || snapshot.compatible === false}
          onClick={() => restoreSnapshot('branch')}>Créer une variante depuis cet instantané</button>
        {view?.live && snapshot?.sourceId === view.archive.id && snapshot.sequence === last?.sequence &&
          <button disabled={!!busy} onClick={() => void action('interrupt', async () => {
            select(await interactiveRequest<InteractiveView>(`/${view.archive.id}/interrupt`, { snapshotId: snapshot.id }));
            await refresh();
          })}>Fermer le processus sauvegardé</button>}
        {view?.archive.state === 'interrupted' && <button disabled={!!busy || !snapshot ||
          snapshot.sourceId !== view.archive.id || snapshot.compatible === false}
          onClick={() => restoreSnapshot('resume')}>Reprendre la session interrompue</button>}
      </div>
      {snapshot && <details>
        <summary>Identité et intégrité de l’instantané</summary>
        <dl className={styles.reading}>
          <div><dt>Date simulée</dt><dd>{date(snapshot.day)}</dd></div>
          <div><dt>Sauvegarde</dt><dd>{new Date(snapshot.createdAt).toLocaleString('fr-FR')}</dd></div>
          <div><dt>Taille</dt><dd>{quantity(snapshot.payload.bytes / 2 ** 20, 'Mio')}</dd></div>
          <div><dt>Profil numérique</dt><dd>QSS3 Guiers 11G.2</dd></div>
          <div><dt>Moteur</dt><dd title={snapshot.runnerSha256}>{snapshot.engineVersion} · {snapshot.runnerSha256.slice(0, 12)}</dd></div>
          <div><dt>Intégrité</dt><dd>Manifeste vérifié. Contrôle du dump à la restauration.</dd></div>
          <div><dt>Compatibilité</dt><dd>{snapshot.compatible === null ? 'Moteur indisponible' :
            snapshot.compatible ? 'Empreinte identique' : 'Empreinte incompatible'}</dd></div>
          <div><dt>Session d’origine</dt><dd><a href={`${interactiveUrl}&session=${snapshot.sourceId}`}>{snapshot.title}</a></dd></div>
        </dl>
      </details>}
    </section>
    {view && <section className={styles.panel} aria-label="Commandes du moteur">
      <h2>{view.archive.title}</h2>
      <dl className={styles.reading}>
        <div><dt>État du moteur</dt><dd role="status">{isAdvancing ? names.running : names[view.archive.state]}</dd></div>
        <div><dt>Date simulée acquittée</dt><dd>{last ? date(last.simulatedDay) : '—'}</dd></div>
        <div><dt>Dernier événement</dt><dd>{date(last?.lastNativeDay ?? null)}</dd></div>
        <div><dt>Prochain événement</dt><dd>{date(last?.nextNativeDay ?? null)}</dd></div>
        <div><dt>Horizon courant</dt><dd>{last ? date(last.horizonDay) : '—'}{last?.openHorizon && ' · arrêt manuel'}</dd></div>
        <div><dt>Calcul cumulé</dt><dd>{last ? quantity(last.calculationMs / 1000, 's') : '—'}</dd></div>
        {last?.frame.nominalKmHours !== undefined && <div><dt>Effort nominal</dt><dd>{quantity(last.frame.nominalKmHours, 'km·h')}</dd></div>}
        {last?.frame.avoidedKmHours !== undefined && <div><dt>Effort évité</dt><dd>{quantity(last.frame.avoidedKmHours, 'km·h')}</dd></div>}
        <div><dt>Dernier acquittement (heure locale)</dt><dd>{new Date(view.archive.updatedAt).toLocaleTimeString('fr-FR')}</dd></div>
        <div><dt>Interventions appliquées</dt><dd>{view.history.filter(row => row.intervention?.status === 'accepted').length}</dd></div>
      </dl>
      {view.live && <div className={styles.toolbar}>
        <label>Date cible (j) <input type="number" min={last?.simulatedDay ?? 0} max={limit} step="any" value={target}
          onChange={event => setTarget(event.currentTarget.valueAsNumber)} /></label>
        <button disabled={!canRun} onClick={() => void command('advanceUntil', { day: target })}>Avancer jusqu’à la date</button>
        <button disabled={!canRun || !last || (!last.openHorizon && last.simulatedDay >= last.horizonDay)}
          onClick={() => last && void command('advanceUntil', { day: Math.min(last.openHorizon ? limit : last.horizonDay, last.simulatedDay + 1) })}>
          Avancer d’un jour</button>
        <button disabled={!canRun || last?.nextNativeDay == null || last.nextNativeDay > (last.openHorizon ? limit : last.horizonDay)}
          onClick={() => void command('advanceNextEvent')}>Prochain événement</button>
        <button disabled={!last || (!!busy && !isAdvancing)} onClick={() => interrupt('pause')}>Suspendre le calcul</button>
        <button disabled={!canRun || view.archive.state !== 'suspended' || !(target > (last?.simulatedDay ?? 0))}
          onClick={() => void command('advanceUntil', { day: target })}>Reprendre</button>
        <label>Nouvel horizon (j) <input type="number" min={last?.horizonDay} max={limit} step="any" value={extension}
          onChange={event => setExtension(event.currentTarget.valueAsNumber)} /></label>
        <button disabled={!canRun || extension <= (last?.horizonDay ?? 0) || extension > limit}
          onClick={() => void command('extendHorizon', { day: extension })}>Prolonger</button>
        <button disabled={!canRun} onClick={() => void command('finish')}>Terminer</button>
        <button disabled={!last || (!!busy && !isAdvancing)} onClick={() => interrupt('cancel')}>Annuler la session</button>
      </div>}
      {!view.live && <div className={styles.toolbar}>
        <label>Séquence de branchement <input type="number" min="1" max={view.history.at(-1)?.sequence}
          placeholder="Dernière" value={branchSequence} onChange={event => setBranchSequence(event.currentTarget.value)} /></label>
        <button disabled={!!busy || !last} onClick={() => void action('replay', async () => {
          const parent = view;
          select(await interactiveRequest<InteractiveView>(`/${view.archive.id}/replay`,
            branchSequence ? { sequence: Number(branchSequence) } : {}));
          setOther(parent); await refresh();
        })}>Créer une variante par rejeu</button>
      </div>}
      {view.archive.lineage && <p>{view.archive.lineage.kind === 'native-snapshot'
        ? { restore: 'Restauration', branch: 'Variante', resume: 'Reprise' }[view.archive.lineage.mode]
        : 'Branchement par rejeu'} à {date(view.archive.lineage.branchDay ?? null)} · séquence {view.archive.lineage.branchSequence}
        {' · '}<a href={`${interactiveUrl}&session=${view.archive.lineage.executionId}`}>Ouvrir la trajectoire parente</a></p>}
      {view.archive.diagnostic && <p className={styles.alert}>{displayDiagnostic(view.archive.diagnostic)}</p>}
    </section>}
    <div className={styles.grid}>
      <section className={styles.panel} aria-label="Carte et lecture scientifique">
        <h2>Lac de Guiers</h2>
        {mapError && <p role="alert">{mapError}</p>}
        {reference && <SpatialFullscreen className={styles.map} exclusive active label="Carte interactive">
          <GuiersPortLayers ports={ports} />
          {fleet?.error && <p role="alert">{fleet.error}</p>}
          {fleet?.value && <FleetMapPanel boats={fleetBoats} nets={fleetNets} controller={fleetMap}
            onBoat={setFleetBoat} onNet={selectFleetNet} />}
          {densityByCell.size > 0 && <label><input type="checkbox" checked={showDensity}
            onChange={event => setShowDensity(event.currentTarget.checked)} /> Densité issue du stock</label>}
          <GeoAtlasMap features={[]} selected={selected} onSelect={chooseCell} simulation={{
            cells: reference.cells, showBoundaries: true, geography: geography.geography, geographyRestricted: geography.restricted,
            ports: portMapLayer(ports), fill: id => {
              const active = livePolicy.get(id);
              if (cells.includes(id)) return '#ffe18d';
              if (densityLayer) return guiersColor(densityByCell.get(id), densityScale, 'density') ?? '#add6e2';
              if (active?.strict) return '#aa3726';
              if (active) return '#8761a0';
              return '#add6e2';
            }, overlay: (project, _zoom, unit) => <FleetMapLayer boats={fleetBoats} nets={fleetNets} project={project}
              unit={unit} controller={fleetMap} selectedBoat={fleetBoat} selectedNet={fleetNet}
              onBoat={setFleetBoat} onNet={selectFleetNet} />,
          }} />
          {fleet?.value && <div className={styles.toolbar}>
            <label>Pirogue à examiner <select value={fleetBoat ?? ''} onChange={event => setFleetBoat(event.currentTarget.value)}>
              <option value="">Choisir</option>{fleetBoats.map(boat => <option key={boat.id} value={boat.id}>
                {boat.id} · {boat.phase}</option>)}
            </select></label>
            <label>Filet à examiner <select value={fleetNet ?? ''} onChange={event => selectFleetNet(event.currentTarget.value)}>
              <option value="">Choisir</option>{fleetNets.map(net => <option key={net.id} value={net.id}>
                {net.id} · {fleetNetPhase[net.phase]}</option>)}
            </select></label>
          </div>}
          {densityLayer ? <div className={styles.swatches} aria-label="Légende de densité">
            <span><i style={{ background: '#f7fbfa' }} /> 0 kg/km²</span>
            <span><i style={{ background: guiersPalettes.density[0] }} /> {quantity(densityScale.minPositive ?? 0, 'kg/km²')}</span>
            <span><i style={{ background: guiersPalettes.density.at(-1) }} /> {quantity(densityScale.max, 'kg/km²')}</span>
            <span><i style={{ background: '#ffe18d' }} /> Mailles sélectionnées</span>
          </div> : <div className={styles.swatches} aria-label="Légende des interventions">
            <span><i style={{ background: '#ffe18d' }} /> Mailles sélectionnées</span>
            <span><i style={{ background: '#8761a0' }} /> Pression résiduelle</span>
            <span><i style={{ background: '#aa3726' }} /> Fermeture stricte de la pêche</span>
          </div>}
          <GuiersPortLegend ports={ports} />
          <p>Référentiel H · HydroLAKES · Villages de présentation, positions indicatives.</p>
        </SpatialFullscreen>}
        {frame && <dl className={styles.reading}>
          <div><dt>Date d’observation{reading ? ' archivée' : ''}</dt><dd>{date(frame.day)}</dd></div>
          <div><dt>Biomasse libre</dt><dd>{quantity(frame.mass[0], 'kg')}</dd></div>
          <div><dt>Capture cumulée</dt><dd>{quantity(frame.mass[1], 'kg')}</dd></div>
          <div><dt>Effort effectif dans H</dt><dd>{quantity(frame.effectiveKmHours, 'km·h')}</dd></div>
          <div><dt>Retenu / récupéré</dt><dd>{quantity(frame.recovery[0], 'kg')} / {quantity(frame.recovery[1], 'kg')}</dd></div>
          <div><dt>Filets immergés</dt><dd>{frame.immersedNets.length}</dd></div>
          <div><dt>Pirogues en activité</dt><dd>{actual?.activeBoats ?? '—'}</dd></div>
          <div><dt>Bilan de masse</dt><dd>{frame.recovery[2].toExponential(2)} kg</dd></div>
          {selectedIndex >= 0 && <div><dt>Biomasse · {selected}</dt><dd>{quantity(frame.cells[6 * selectedIndex] ?? 0, 'kg')}</dd></div>}
        </dl>}
        {frame && <NumericalObservations frame={frame} index={selectedIndex} population={selected} reference={reference} />}
      </section>
      <div>
        {view?.live && <section className={styles.panel} aria-label="Intervention participative">
          <h2>Intervenir à {date(last?.simulatedDay ?? null)}</h2>
          <div className={styles.toolbar}>
            <label>Maille H <select value="" onChange={event => chooseCell(event.currentTarget.value)}>
              <option value="">Ajouter ou retirer une maille</option>
              {view.configuration.cellIds.map(id => <option key={id} value={id}>{id}</option>)}
            </select></label>
            <button disabled={!view.configuration.cellIds.length || !!busy} onClick={() => setCells(view.configuration.cellIds)}>Tout le lac</button>
            <button disabled={!cells.length || !!busy} onClick={() => setCells([])}>Effacer</button>
            <span>{cells.length} mailles</span>
          </div>
          <div className={styles.toolbar}>
            <label>Régime <select value={rule} onChange={event => setRule(event.currentTarget.value as typeof rule)}>
              <option value="pressure">Pression résiduelle expérimentale</option>
              <option value="strict">Fermeture stricte de la pêche</option><option value="reopen">Réouverture</option>
            </select></label>
            {rule === 'pressure' && <label>Pression (%) <input type="number" min="0" max="100" step="any" value={pressure}
              onChange={event => setPressure(event.currentTarget.valueAsNumber)} /></label>}
            <label>Activité future <select value={vesselAction} onChange={event => setVesselAction(event.currentTarget.value as typeof vesselAction)}>
              <option value="suspendBoat">Suspendre des pirogues</option><option value="resumeBoat">Réactiver des pirogues</option></select></label>
            <label>Identifiants des pirogues <input value={vessels} list="interactive-vessels" placeholder={view.configuration.boatIds[0]}
              onChange={event => setVessels(event.currentTarget.value)} /></label>
            <datalist id="interactive-vessels">{view.configuration.boatIds.map(id => <option key={id} value={id} />)}</datalist>
          </div>
          {invalidBoats && <p role="alert">Au moins un identifiant de pirogue est inconnu.</p>}
          {cycles.length > 0 && <details>
            <summary>Modifier le calendrier d’un cycle futur</summary>
            <div className={styles.toolbar}>
              <label>Cycle <select value={cycleChoice} onChange={event => {
                const choice = event.currentTarget.value;
                setCycleChoice(choice); setDestinationNet('');
                const selectedCycle = cycles.find(([net, start]) => `${net}/${start}` === choice);
                setCycleValue(cycleEdit === 'moveCycle' ? selectedCycle?.[1] ?? 0 : 0);
              }}>
                <option value="">Choisir</option>
                {cycles.map(([net, start, remove, , suspended]) => <option key={`${net}/${start}`} value={`${net}/${start}`}>
                  {view.configuration.netIds[net]} · {date(start)} → {date(remove)}{suspended ? ' · suspendu' : ''}
                </option>)}
              </select></label>
              {future && <>
                <label>Modification <select value={cycleEdit} onChange={event => {
                  const kind = event.currentTarget.value as typeof cycleEdit;
                  setCycleEdit(kind); setCycleValue(kind === 'moveCycle' ? future[1] : 0); setDestinationNet('');
                }}>
                  <option value="moveCycle">Décaler le départ</option>
                  <option value="extendCycle">Prolonger l’immersion</option>
                  <option value="redistributeCycle" disabled={!destinationOptions.length}>Changer de secteur</option>
                </select></label>
                {cycleEdit === 'redistributeCycle' ? <><label>Filet de destination <select value={destinationNet}
                  onChange={event => setDestinationNet(event.currentTarget.value)}>
                  <option value="">Choisir</option>
                  {destinationOptions.map(index => <option key={index} value={index}>{view.configuration.netIds[index]}</option>)}
                </select></label>
                  <button type="button" disabled={!redistribution} onClick={() => {
                    if (!redistribution) return;
                    setRedistributions(rows => [...rows.filter(row => netBoatIndices?.[row.net] !== netBoatIndices?.[redistribution.net]), redistribution]);
                    setCycleChoice(''); setDestinationNet('');
                  }}>Ajouter à la redistribution collective</button></> : <label>{cycleEdit === 'moveCycle' ? 'Nouveau départ (j)' : 'Durée ajoutée (j)'}
                  <input type="number" min={cycleEdit === 'moveCycle' ? last?.simulatedDay : 0} max={last?.horizonDay}
                    step="any" value={cycleValue} onChange={event => setCycleValue(event.currentTarget.valueAsNumber)} />
                </label>}
              </>}
            </div>
            {!!redistributions.length && <ul>{redistributions.map(row => <li key={row.net}>
              {view.configuration.netIds[row.net]} → {view.configuration.netIds[row.destinationNet]}
              {' '}<button type="button" onClick={() => setRedistributions(rows => rows.filter(item => item !== row))}>Retirer</button>
            </li>)}</ul>}
          </details>}
          <details>
            <summary>Programmer un cycle supplémentaire</summary>
            <p>Choisir le filet d’un cycle terminé et une date de départ. Le cycle reprend l’itinéraire validé et les durées du programme.</p>
            <div className={styles.toolbar}>
              <label>Filet <select value={repeatNet} onChange={event => setRepeatNet(event.currentTarget.value)}>
                <option value="">Choisir</option>{view.configuration.netIds?.map(id => <option key={id} value={id}>{id}</option>)}
              </select></label>
              <label>Départ (j) <input type="number" min={last?.simulatedDay ?? 0} max={last?.horizonDay} step="any"
                value={repeatDay} onChange={event => setRepeatDay(event.currentTarget.valueAsNumber)} /></label>
            </div>
            {!!actual?.additionalCycles?.length && <ul>{actual.additionalCycles.map(([net, start, finish]) =>
              <li key={`${net}-${start}`}>{view.configuration.netIds[net]} · {date(start)} à {date(finish)}</li>)}</ul>}
          </details>
          <details>
            <summary>Paramètre écologique expérimental</summary>
            <p>La modification s’applique à la dernière maille sélectionnée, si elle possède une dynamique de croissance initialisée.</p>
            <div className={styles.toolbar}>
              <label>Paramètre · {selected || 'choisir une maille'} <select value={parameter}
                onChange={event => setParameter(event.currentTarget.value as typeof parameter)}>
                <option value="">Choisir</option><option value="growth">Taux de croissance (j⁻¹)</option>
                <option value="capacity">Capacité de charge (kg/km²)</option>
              </select></label>
              {parameter && <label>Valeur <input type="number" step="any" min={parameter === 'capacity' ? 0.01 : 0}
                max={parameter === 'capacity' ? 100000 : 10} value={parameterValue}
                onChange={event => setParameterValue(event.currentTarget.valueAsNumber)} /></label>}
            </div>
            {selected && <div className={styles.toolbar}>
              <label>Échanges ou prélèvement <select value={rateKind} onChange={event => {
                const kind = event.currentTarget.value as typeof rateKind;
                setRateKind(kind); setRateIndex(''); setRateValue(kind === 'catchability' ? 0.05 : 1);
              }}>
                <option value="">Choisir</option><option value="diffusionFactor">Facteur de diffusion</option>
                <option value="catchability">Capturabilité (km/j)</option>
              </select></label>
              {rateKind && <>
                <label>{rateKind === 'diffusionFactor' ? 'Interface' : 'Filet dans la maille'} <select value={rateIndex}
                  onChange={event => setRateIndex(event.currentTarget.value)}>
                  <option value="">Choisir</option>
                  {rateOptions.map(option => <option key={option.index} value={option.index}>{option.label}</option>)}
                </select></label>
                <label>Valeur <input type="number" min="0" max={rateKind === 'catchability' ? 1 : undefined} step="any"
                  value={rateValue} onChange={event => setRateValue(event.currentTarget.valueAsNumber)} /></label>
              </>}
            </div>}
          </details>
          <label>Proposition et justification <textarea value={note} maxLength={12000} onChange={event => setNote(event.currentTarget.value)} /></label>
          <div className={styles.toolbar}>
            <label>Provenance de la décision <input value={provenance} maxLength={200} onChange={event => setProvenance(event.currentTarget.value)} /></label>
            <button disabled={!canRun || !actions.length || invalidBoats} onClick={() => void command('validateIntervention', { actions })}>Examiner les conflits</button>
            <button disabled={!canRun || validated !== decisionKey || !note.trim() || !provenance.trim()}
              onClick={() => void command('applyIntervention', { actions, provenance, annotation: { kind: 'reported', subject: 'proposal',
                text: note, private: false, day: last?.simulatedDay } })}>Appliquer la décision</button>
          </div>
        </section>}
        {view && <section className={styles.panel} aria-label="Trajectoires comparées">
          <h2>Trajectoires de biomasse</h2>
          <label>Comparer avec <select disabled={!!busy} value={other?.archive.id ?? ''} onChange={event => {
            const id = event.currentTarget.value;
            if (!id) setOther(undefined);
            else void action('compare', async () => setOther(await interactiveRequest<InteractiveView>(`/${id}`)));
          }}><option value="">Choisir une archive</option>
            {archives.filter(row => row.id !== view.archive.id).map(row => <option key={row.id} value={row.id}>
              {row.title} · {row.id.slice(0, 8)}</option>)}</select></label>
          <Trajectories view={view} other={other} />
        </section>}
      </div>
    </div>
    {view && <section className={styles.panel} aria-label="Chronologie et décisions">
      <h2>Chronologie</h2>
      {reading && <div>
        <p>Lecture de l’archive · séquence {reading.reply.sequence} · {reading.reply.operations.length} opérations sur les filets
          {' · '}{reading.reply.mobility.length} événements nautiques · {reading.reply.transfers?.length ?? 0} transferts dans ce segment.</p>
        <button onClick={() => setReading(undefined)}>Revenir à la dernière observation</button>
      </div>}
      <div className={styles.timeline}><table className={styles.table}>
        <thead><tr><th>Jour simulé</th><th>Événement</th><th>Biomasse (kg)</th><th>Captures (kg)</th><th>Observation</th></tr></thead>
        <tbody>{[...view.history].reverse().map(row => <tr key={row.sequence}><td>{date(row.day)}</td>
          <td>{commandNames[row.type]}{row.intervention && <>
            {' · '}{row.intervention.status === 'accepted' ? 'Appliquée' : 'Rejetée'} · {row.intervention.annotation.text}
            {' · '}{row.intervention.provenance}{row.intervention.diagnostic && ` · ${displayDiagnostic(row.intervention.diagnostic)}`}
          </>}</td><td>{number.format(row.biomassKg)}</td><td>{number.format(row.catchKg)}</td>
          <td><button disabled={!!busy} onClick={() => void action('reading', async () => {
            setReading(await interactiveRequest<InteractiveStep>(`/${view.archive.id}/observations/${row.sequence}`));
          })}>Lire #{row.sequence}</button></td></tr>)}</tbody>
      </table></div>
      <details><summary>Configuration et intégrité</summary>
        <p>{view.configuration.name} · {view.configuration.mode} · programme jusqu’à {date(view.configuration.programEndDay)}
          {' · '}{view.configuration.boatIds.length} pirogues · {view.configuration.graphId}</p>
        <p className={styles.digest}>Entrée du moteur SHA-256 {view.archive.nativeSha256}</p>
        <p className={styles.digest}>Runner SHA-256 {view.archive.runnerSha256}</p>
      </details>
    </section>}
  </main>;
}
