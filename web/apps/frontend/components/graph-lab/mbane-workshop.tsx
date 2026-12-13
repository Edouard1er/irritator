'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ClientError, errorText } from '@/lib/api/client';
import { interactiveRequest } from '@/lib/api/guiers-interactive';
import { experiments, libraryUrl, waitForArchivedRun } from '@/lib/api/guiers-experiments';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import { prepareGuiersReference, type GuiersReference, type GuiersVariable } from '@/lib/graph-lab/guiers-native';
import { downloadFile } from '@/lib/serialization/workspace';
import { applyCampaignSuggestion, assignCampaignPorts, assignCampaignZone, campaignFleetIssues, campaignQuotas, generateCampaignFleet,
  parseCampaignPortAssignments, parseCampaignZoneAssignment, validateCampaignPortChoices,
  type CampaignAdaptation, type CampaignBoat, type CampaignDocument, type CampaignPortAssignments, type CampaignPreview, type CampaignRun,
  type CampaignStrategy, type CampaignSuggestion, type CampaignTarget, type CampaignValidation, type CampaignZoneAssignment, type FleetTemplate } from '../../../../packages/contracts/guiers-campaign';
import { inCampaignZone } from '../../../../packages/contracts/guiers-campaign-placements';
import { mbaneSpatial } from '../../../../packages/contracts/guiers-mbane-spatial';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import type { ExperimentEntry } from '../../../../packages/contracts/guiers-experiments';
import { effortAt, fishingLimits, type FishingCatalog } from '../../../../packages/contracts/guiers-fishing';
import { effectivePressureAt, type ReserveConflict } from '../../../../packages/contracts/guiers-reserves';
import type { EcologicalCatalogEntry, EcologicalTopology } from '../../../../packages/contracts/guiers-resolution';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import type { InteractiveView } from '../../../../packages/contracts/guiers-interactive';
import type { GuiersReference as SpatialReference } from '../../../../packages/contracts/guiers-spatial';
import nativeReference from '../../../../packages/contracts/guiers-native-reference.json';
import { BoatEditor, FleetEditor, StrategyEditor, useGuiersCampaignBudgets } from './guiers-campaign';
import { CampaignZones } from './guiers-campaign-zones';
import { FleetMapPanel, fleetNetPhase, useFleetMap, type FleetBoat } from './guiers-fleet-map';
import { activeNetOwners, fleetBoatAt, netPhaseAt, operationName, physicalFleetNets } from './guiers-fleet-reading';
import { useGuiersNativeSig } from './guiers-native-sig';
import { campaignPortOptions, GuiersPortEditor, useGuiersPorts } from './guiers-ports';
import { GuiersReserveConflict, GuiersReserveControls, GuiersReserveReadings, reserveConfiguration, reserveMapLayer,
  useGuiersReserves, useReserveView } from './guiers-reserves';
import { PlaybackControls } from './playback-controls';
import { GuiersValue } from './guiers-value';
import { EcologyFields, MbaneObservationStep, MbanePortRules, MbaneZoneRule, ScenarioBar, ScenarioLibrary } from './mbane-controls';
import { MbaneCalendar } from './mbane-calendar';
import { MbaneGeneration, boatResolutionLabels } from './mbane-generation';
import { MbanePanel, useMbaneObservation, type MbanePanelId } from './mbane-observation';
import { MbaneIntervention, MbaneInteractiveTime, useMbaneInteractive } from './mbane-interactive';
import { MbaneBalance, MbaneCell, MbaneMap, MbanePlace, useMbaneReadings, type MbaneSelection } from './mbane-map';
import { MbaneBoat, MbaneFleetTable, MbaneRevenues, useMbaneEconomy } from './mbane-readings';
import { campaignConfiguration, deleteMbane, ecologyRequest, exportMbane, fleetResult, getMbane, initialBiomass,
  initialSettings, listMbane, mbaneEcologyKey, mbaneFleetTemplateKey, mbaneResolutions, mbaneStrategy, mbaneTabLabel, mbaneTabs, mbaneTemplate, parseMbane, postMbane, regenerateMbaneFleet,
  restoreCampaign, saveMbane,
  type MapCollection, type MbaneFleet, type MbaneResult, type MbaneScenario, type MbaneSettings, type MbaneTab } from './mbane-scenario';
import styles from './mbane-workshop.module.css';

const ecologyApi = '/api/v2/guiers-ecology';
const campaignApi = '/api/v2/guiers-campaign';
const playbackNominal = .25;
const validationStage = 'Validation de la configuration';
const preparationStage = 'Préparation du modèle et des itinéraires';
const executionStage = 'Exécution native et récupération de la réponse';
const readingStage = 'Vérification du résultat et préparation de la carte';
const archiveStage = 'Récupération et lecture du scénario enregistré';
type Progress = (stage: string) => void;

function simulationError(failure: unknown, stage: string) {
  if (failure instanceof ClientError) {
    const { code, httpStatus } = failure;
    if (code === 'ENGINE_UNAVAILABLE') {
      if (!httpStatus || failure.message.startsWith('Réponse HTTP'))
        return 'Connexion à l’API impossible. Vérifiez que les services de l’atelier sont démarrés.';
      return `Exécution native indisponible · ${errorText(failure)}`;
    }
    if (code === 'ENGINE_TIMEOUT') return `Délai de calcul · ${errorText(failure)}`;
    if (['MEMORY_LIMIT', 'OUTPUT_LIMIT', 'ENGINE_BUSY'].includes(code) || /budget opérationnel/i.test(failure.message))
      return `Ressources de calcul · ${errorText(failure)}`;
    if (code === 'RUNNER_PROTOCOL_ERROR' || stage === archiveStage)
      return `Lecture des résultats · ${errorText(failure)}`;
    if (code === 'NUMERICAL_DOMAIN' && stage === executionStage)
      return `Domaine numérique du calcul natif · ${errorText(failure)}`;
    if (httpStatus >= 400 && httpStatus < 500)
      return `Configuration ou domaine de simulation · ${errorText(failure)}`;
    return `Exécution native · ${errorText(failure)}`;
  }
  return `${stage} · ${errorText(failure)}`;
}
const emptyFleet: MbaneFleet = { boats: [], actors: [], blockedEdges: [],
  zones: mbaneSpatial.zones.map(({ id, name, polygon }) => ({ id, name, polygon })) };
const fixedZoneIds = new Set(mbaneSpatial.zones.map(zone => zone.id));
const personalizedZone: CampaignZoneAssignment = { mode: 'personalized' };
const defaultAdaptation: CampaignAdaptation = { mode: 'proximity' };
const demoTemplate: FleetTemplate = { ...mbaneTemplate, duration: 'fixed', boatCount: 20, activeCount: 20, ownerCount: 20,
  count: 1, cyclesPerSession: 1, speedKmh: 24, stayAtSite: true,
  portAssignments: {
    boarding: { mode: 'random', candidates: mbaneSpatial.ports.slice(0, 10).map(port => port.id), seed: 43 },
    landing: { mode: 'random', candidates: mbaneSpatial.ports.slice(10).map(port => port.id), seed: 44 },
  },
  zoneAssignment: { mode: 'random', candidates: mbaneSpatial.zones.slice(4, 14).map(zone => zone.id), seed: 42 },
};
type Example = { id: string; name: string; boats: number; reference: string; status?: string; question?: string };
const workshopFamilies = [
  ['L', 'Le lac'], ['P', 'Activités de pêche'], ['D', 'Décisions des pêcheurs'], ['R', 'Réserves'],
  ['T', 'Ports'], ['E', 'Revenus'], ['I', 'Simulation interactive'],
] as const;
const noCells = new Set<string>();
const demo04Fleet: MbaneFleet = (() => {
  const next = generateCampaignFleet({ ...mbaneTemplate, duration: 'fixed' });
  const cycles = next.boats[1]!.cycles;
  cycles[1] = { ...cycles[1]!, haulHours: [1] };
  return { ...emptyFleet, ...next, editedBoatIds: ['P002'], templateKey: mbaneFleetTemplateKey(mbaneTemplate) };
})();
const nativeAssets = async (name: string, hash: string, signal: AbortSignal) => {
  const integrity = 'sha256-' + btoa(hash.match(/../g)!.map(byte => String.fromCharCode(parseInt(byte, 16))).join(''));
  const response = await fetch(`/geography/guiers-native-${name}`, { signal, integrity });
  if (!response.ok) throw new Error('Couches historiques indisponibles.');
  return response.json();
};

export function MbaneWorkshop({ demo, water }: { demo?: '02' | '03' | '04' | '05' | 'atelier'; water: SpatialReference['geometry'] }) {
  const previousDemo = demo === '02';
  const [tab, setTab] = useState<MbaneTab>(demo === 'atelier' ? 'Scénarios enregistrés'
    : previousDemo || demo === '04' ? 'Activités de pêche' : mbaneTabs[0]);
  const [settings, setSettings] = useState(previousDemo ? { ...initialSettings, name: 'Démonstration Mbane · vingt pirogues', horizon: 14, capacity: 100 }
    : demo === '04' ? { ...initialSettings, name: 'Démonstration Mbane · configuration assistée' } : initialSettings);
  const [template, setTemplate] = useState<FleetTemplate>(previousDemo ? demoTemplate : demo === '04'
    ? { ...mbaneTemplate, duration: 'fixed' } : mbaneTemplate);
  const [strategy, setStrategy] = useState<CampaignStrategy>(mbaneStrategy);
  const [policy, setPolicy] = useState<CampaignAdaptation>(defaultAdaptation);
  const [fleet, setFleet] = useState<MbaneFleet | undefined>(() => previousDemo ? { ...emptyFleet, ...regenerateMbaneFleet(
    generateCampaignFleet(demoTemplate), undefined, demoTemplate.portAssignments, demoTemplate.zoneAssignment) }
    : demo === '04' ? demo04Fleet : undefined);
  const [status, setStatus] = useState<MbaneScenario['status']>('Brouillon');
  const [id, setId] = useState<string>();
  const [library, setLibrary] = useState<MbaneScenario[]>([]);
  const [examples, setExamples] = useState<Example[]>([]);
  const [catalog, setCatalog] = useState<EcologicalCatalogEntry[]>([]);
  const [historical, setHistorical] = useState<GuiersReference>();
  const [assets, setAssets] = useState<{ catalog: FishingCatalog; network: NavigationGraph }>();
  const [geo, setGeo] = useState<{ key: string; map: MapCollection; topology: EcologicalTopology }>();
  const [selection, setSelection] = useState<MbaneSelection>();
  const [fleetSelection, setFleetSelection] = useState<Set<string>>(new Set());
  const [metric, setMetric] = useState<GuiersVariable>('density');
  const [settingsOpen, showSettings] = useState(false);
  const [portsOpen, openPorts] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [zoneId, setZoneId] = useState('');
  const [draftPreview, setPreview] = useState<{ value: CampaignPreview; key: string }>();
  const [restoredPlan, setRestoredPlan] = useState<{ document: CampaignDocument; key: string }>();
  const lastResolution = useRef<CampaignDocument | undefined>(undefined);
  const lastPreviewToken = useRef<string | undefined>(undefined);
  const horizonEdited = useRef(false);
  const [draftValidation, setValidation] = useState<{ value: CampaignValidation; key: string }>();
  const [editTarget, setEditTarget] = useState<{ id: string; cycle?: string; revision: number }>();
  const mapLayout = useRef<HTMLDivElement>(null);
  const [biomassRun, setBiomass] = useState<{ value: MbaneResult; key: string }>();
  const [result, setResult] = useState<MbaneResult>();
  const [observedInput, setObservedInput] = useState('');
  const [observedEcology, setObservedEcology] = useState('');
  const [interactiveEcology, setInteractiveEcology] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [conflict, setConflict] = useState<ReserveConflict>();
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState<{ title: string; stage: string }>();
  const [archivedRun, setArchivedRun] = useState<string>();
  const [speed, setSpeed] = useState(playbackNominal);
  const [interactiveFishing, setInteractiveFishing] = useState(true);
  const [layers, setLayers] = useState({ boundaries: true, boats: true, nets: true, routes: true, graph: false, zones: Boolean(demo) });
  const input = useRef<AbortController | null>(null);
  const demoLoaded = useRef(false);
  const importScenario = useRef<HTMLInputElement>(null);
  const importCampaign = useRef<HTMLInputElement>(null);
  const tablist = useRef<HTMLDivElement>(null);
  const ports = useGuiersPorts({ local: false });
  const reserves = useGuiersReserves({ physical: true });
  const sig = useGuiersNativeSig(historical, true, false);
  const { setShowAreas } = sig;
  const budgets = useGuiersCampaignBudgets();
  const live = useMbaneInteractive(setError);
  const fleetMap = useFleetMap();
  const observation = useMbaneObservation();

  const reference = catalog.find(row => row.id === settings.resolution);
  const referenceKey = reference ? `${reference.id}/${reference.graphSha256}` : '';
  const spatial = geo?.key === referenceKey ? geo : undefined;
  const cells = useMemo(() => spatial?.map.features.map(feature => ({
    id: feature.id ?? feature.properties.node_id ?? '', geometry: feature.geometry,
  })) ?? [], [spatial]);
  const initial = useMemo(() => {
    if (!reference || !spatial) return;
    try { return { state: initialBiomass(ecologyRequest(settings, reference), spatial.topology, reference) }; }
    catch (failure) { return { error: errorText(failure) }; }
  }, [settings, reference, spatial]);
  const { portAssignments, zoneAssignment } = template;
  const zones = fleet?.zones ?? emptyFleet.zones ?? [];
  const configuration = assets && fleet && campaignConfiguration(settings, assets.catalog, fleet, strategy, ports.items,
    reserves.configuration, portAssignments, zoneAssignment);
  const configurationKey = configuration ? JSON.stringify({ ...configuration, name: '' }) : '';
  const ecologyKey = mbaneEcologyKey(settings);
  const previewKey = JSON.stringify([configurationKey, ecologyKey]);
  const interactiveKey = JSON.stringify([ecologyKey, interactiveFishing ? configurationKey : null]);
  const preview = draftPreview?.key === previewKey ? draftPreview.value : undefined;
  const validation = draftValidation?.key === previewKey ? draftValidation.value : undefined;
  const templatePending = !!fleet?.templateKey && fleet.templateKey !== mbaneFleetTemplateKey(template);
  const templateIssues = campaignFleetIssues({ ...template, keepInactiveCycles: true }, budgets?.preparation);
  const lengthError = useMemo(() => {
    if (!assets || templateIssues.lengthKm) return;
    const selectedZones = zoneAssignment?.mode === 'common' ? [zoneAssignment.zoneId] :
      zoneAssignment?.mode === 'random' ? zoneAssignment.candidates : [];
    const placements = assets.catalog.geometries.filter(item => Math.abs(item.lengthKm - template.lengthKm) * 1000 <= fishingLimits.lengthToleranceM);
    const missing = zones.filter(zone => selectedZones.includes(zone.id) && !placements.some(item => inCampaignZone(zone, item)));
    if (missing.length) return `Aucun placement de cette longueur dans ${missing.map(zone => zone.name).join(', ')}.`;
    if (selectedZones.length) return;
    const ids = strategy.mode === 'fixed' ? [strategy.geometryId] :
      strategy.mode === 'random' || strategy.mode === 'balanced' ? strategy.candidates :
        strategy.mode === 'weighted' ? Object.keys(strategy.weights).filter(id => strategy.weights[id]! > 0) : [];
    if (ids.length && !placements.some(item => ids.includes(item.id))) return 'Aucune destination collective n’accepte cette longueur de filet.';
  }, [assets, template.lengthKm, templateIssues.lengthKm, zoneAssignment, zones, strategy]);
  const quotaError = useMemo(() => {
    if (!fleet) return;
    const active = fleet.boats.filter(boat => boat.active !== false && boat.cycles.length > 0);
    try {
      if (strategy.mode === 'spatial' && strategy.distribution === 'weighted')
        campaignQuotas({ mode: 'weighted', weights: strategy.weights, unit: strategy.unit }, active.length);
      if (strategy.mode === 'weighted')
        campaignQuotas(strategy, active.reduce((count, boat) =>
          count + (boat.zoneId ? 0 : boat.cycles.filter(cycle => !cycle.geometryId && !cycle.zoneId).length), 0));
    } catch (failure) { return (failure as Error).message; }
  }, [fleet, strategy]);
  const biomass = biomassRun?.key === ecologyKey ? biomassRun.value : undefined;
  const campaign = result && observedEcology === ecologyKey && (!observedInput || observedInput === configurationKey) ? result : undefined;
  const resolution = preview?.document.resolution?.plan ?? campaign?.campaignDocument?.resolution?.plan ??
    (restoredPlan?.key === previewKey ? restoredPlan.document.resolution?.plan : undefined);
  const resolvedBoats = useMemo(() => new Map(resolution?.boats.map(row => [row.boatId, row])), [resolution]);
  const interactive = tab === 'Simulation interactive';
  const fishingTab = tab === 'Activités de pêche';
  const observationTab = fishingTab || interactive;
  const mapOnly = fishingTab ? observation.mapOnly : interactive && observation.interactiveMapOnly;
  const mapPreference = interactive ? 'interactiveMapOnly' : 'mapOnly';
  const setMapOnly = (active: boolean) => observation.update({ [mapPreference]: active });
  const panel = (id: MbanePanelId, title: string, children: ReactNode, initiallyOpen = true) =>
    <MbanePanel id={id} title={title} open={observation.panels[id] ?? initiallyOpen} toggle={observation.panel}>{children}</MbanePanel>;
  const cancelledSessions = resolution?.boats.reduce((total, row) => total + row.sessions.filter(session => session.state === 'cancelled').length, 0) ?? 0;
  const blockedDiagnostic = Boolean(error || validation || resolution?.quota?.accepted === false);
  const currentSession = live.session && interactiveEcology === interactiveKey ? live.session : undefined;
  const displayed = (tab === 'Biomasse du lac' ? biomass : interactive ? undefined : campaign
    ?? (tab === 'Activités de pêche' ? undefined : biomass))?.result;
  const clock = usePlayback(0, displayed?.activity.endDay ?? 0, speed);
  const reply = interactive && currentSession ? live.reply : undefined;
  const day = interactive ? reply?.simulatedDay ?? 0 : clock.day;
  const activePreview = tab === 'Activités de pêche' || interactive ? preview : undefined;
  const activity = tab === 'Biomasse du lac' || interactive ? undefined : campaign?.result.activity;
  const editing = Boolean(reserves.draft || ports.draft);
  const processing = !!busy || !!live.busy || live.playing;
  const lastNative = live.session?.last;
  const liveFinished = !!lastNative && lastNative.simulatedDay >= lastNative.horizonDay;
  const editLocked = processing || Boolean(live.session?.live && !liveFinished);
  const reserveRestricted = settings.resolution !== 'H-1000' && !!reserves.configuration && reserves.configuration.schemaVersion !== 3;
  const scenarioStatus = status === 'Simulé' && !campaign && !biomass && !currentSession ||
    status === 'Validé' && draftPreview && !preview ? 'Brouillon' : status;
  const previousResult = tab === 'Biomasse du lac' ? !!biomassRun && !biomass
    : interactive ? !!live.session && !currentSession : !!result && !campaign;
  const displayReserve = useReserveView(reserves, activity?.reserves?.configuration, Boolean(activity));
  const readings = useMbaneReadings({ result: displayed, live: reply, liveCells: interactive ? currentSession?.configuration.cellIds : undefined,
    liveShares: interactive ? currentSession?.configuration.shares : undefined, previous: live.previous, previousFrame: live.previousFrame,
    initial: initial?.state, topology: spatial?.topology, day, metric });
  const economy = useMbaneEconomy(interactive ? undefined : campaign, day, settings, Boolean(portAssignments));
  const portOptions = useMemo(() => {
    const options = (usage: 'boarding' | 'landing' | 'both') =>
      assets ? campaignPortOptions(ports.items, usage, assets.network, assets.catalog.sites) : [];
    return { boarding: options('boarding'), landing: options('landing'), both: options('both') };
  }, [assets, ports.items]);
  const invalidPorts = useMemo(() => {
    if (!assets) return [];
    const invalid = new Set<string>();
    function check(id: string | undefined, usage: keyof typeof portOptions) {
      if (id && !portOptions[usage].some(port => port.id === id)) invalid.add(id);
    }
    for (const boat of fleet?.boats ?? []) {
      check(boat.startSite, 'boarding');
      check(boat.returnSite, 'landing');
      for (const cycle of boat.cycles) {
        check(cycle.boardingSite, 'boarding');
        check(cycle.waitingSite, 'both');
        check(cycle.landingSite, 'landing');
      }
    }
    return [...invalid];
  }, [assets, fleet, portOptions]);
  const network = useMemo(() => ({
    edges: new Map(assets?.network.edges.map(edge => [edge.id, edge])),
    sites: new Map(assets?.network.sites.map(site => [site.id, site])),
    nodes: new Map(assets?.network.nodes.map(node => [node.id, node.coordinates])),
  }), [assets]);
  const assignments = activity ? campaign?.assignments : activePreview?.assignments;
  const netGeometries = useMemo(() => new Map([
    ...(assets?.catalog.geometries ?? []), ...(activity?.geometries ?? []),
  ].map(row => [row.id, row.coordinates])), [assets, activity]);
  const netEquipment = useMemo(() => new Map(assignments?.map(row => [row.nativeNetId, row.equipmentId])), [assignments]);
  const visibleFleet = interactive ? live.fleet?.configuration ?? (interactiveFishing ? fleet?.boats : []) ?? [] : fleet?.boats ?? [];
  const nets = useMemo(() => {
    if (interactive) return physicalFleetNets(live.fleet?.configuration, live.fleet?.nets ?? [], net => ({
      phase: net.phase, day: net.day ?? -Infinity, geometry: net.geometry ?? netGeometries.get(net.geometryId),
    }), new Map(live.fleet?.nets.map(net => [net.id, net.equipmentId])));
    return physicalFleetNets(visibleFleet, activity?.nets ?? [], net => ({
      phase: netPhaseAt(net, day), day: net.events.findLast(event => event.day <= day)?.day ?? -Infinity,
      geometry: netGeometries.get(net.geometryId),
    }), netEquipment);
  }, [interactive, live.fleet, netGeometries, visibleFleet, activity, day, netEquipment]);
  const boats = useMemo<FleetBoat[]>(() => {
    if (interactive && live.fleet) return live.fleet.boats.map(boat => ({
      ...boat, position: boat.position ?? undefined,
      phase: boat.operation ? `${boat.location === 'navigation' ? boat.returning ? 'Retour' : 'Navigation aller' : 'Sur place'} · ${operationName[boat.operation]}`
        : boat.active ? 'Filet immergé' : 'Au repos',
    }));
    if (activity) {
      const owners = activeNetOwners(nets);
      return activity.boats.map(boat => {
        const actual = fleetBoatAt(boat, day, network.edges, network.nodes, network.sites, owners);
        const planned = resolvedBoats.get(boat.id);
        const prevented = !!planned && !planned.sessions.some(row => row.state !== 'cancelled') && planned.state !== 'inactive';
        return prevented ? { ...actual, prevented, phase: 'Maintenue au port' } : actual;
      });
    }
    if (tab !== 'Activités de pêche' && !interactive || interactive && live.session) return [];
    return visibleFleet.map(boat => {
      const planned = resolvedBoats.get(boat.id);
      const startSite = planned?.retained.startSite ?? boat.startSite;
      const prevented = !!planned && !planned.sessions.some(row => row.state !== 'cancelled') && planned.state !== 'inactive';
      return { id: boat.id, position: network.sites.get(ports.items.find(port => port.id === startSite)?.accessSiteId ?? startSite)?.coordinates,
        active: false, location: 'port', phase: prevented ? 'Maintenue au port' : 'Au port', prevented };
    });
  }, [activity, day, interactive, live.fleet, live.session, nets, network, ports.items, tab, visibleFleet, resolvedBoats]);
  const selectedBoat = selection?.kind === 'boat' ? selection.id : selection?.kind === 'net'
    ? nets.find(net => net.id === selection.id)?.boatId : undefined;
  const selectedCell = selection?.kind === 'cell' ? selection.id : '';
  const routes = useMemo(() => {
    const ids = activity ? activity.boats.filter(boat => !selectedBoat || boat.id === selectedBoat)
      .flatMap(boat => boat.trips.flatMap(trip => trip.segments.map(segment => segment.edgeId)))
      : assignments?.filter(row => !selectedBoat || row.boatId === selectedBoat)
        .flatMap(row => row.operations.flatMap(op => op.route?.map(leg => leg.edgeId) ?? [])) ?? [];
    return [...new Set(ids)].flatMap(edge => network.edges.get(edge) ?? []);
  }, [activity, assignments, network, selectedBoat]);
  const detourEdges = useMemo(() => new Set((assignments ?? []).filter(row => !selectedBoat || row.boatId === selectedBoat)
    .flatMap(row => row.operations.flatMap(op => op.alternativeRoute ? op.route?.map(edge => edge.edgeId) ?? [] : []))),
  [assignments, selectedBoat]);
  const previewPlacements = useMemo(() => {
    const zone = (fleet?.zones ?? emptyFleet.zones)?.find(row => row.id === zoneId);
    const ids = activity || interactive && live.session ? [] : assignments?.map(row => row.geometryId) ?? [];
    if (zone && tab === 'Activités de pêche' && assets) ids.push(...assets.catalog.geometries.filter(row => inCampaignZone(zone, row)).map(row => row.id));
    return [...new Set(ids)].flatMap(id => { const geometry = netGeometries.get(id); return geometry ? [geometry] : []; });
  }, [activity, assignments, assets, fleet?.zones, interactive, live.session, netGeometries, tab, zoneId]);
  const liveSamples = useRef(new Map<string, Map<number, number>>());
  const instant = reply?.frame;
  useEffect(() => {
    if (!instant || !live.session || !selectedCell) return;
    const i = live.session.configuration.cellIds.indexOf(selectedCell);
    if (i < 0) return;
    const key = `${live.session.archive.id}/${selectedCell}`;
    const values = liveSamples.current.get(key) ?? new Map<number, number>();
    values.set(instant.day, instant.cells[i * 6]!);
    liveSamples.current.set(key, values);
  }, [instant, live.session, selectedCell]);

  useEffect(() => {
    const controller = new AbortController();
    const fail = (failure: unknown) => { if (!controller.signal.aborted) setError(errorText(failure)); };
    void getMbane<EcologicalCatalogEntry[]>(`${ecologyApi}/references`, controller.signal).then(setCatalog).catch(fail);
    void getMbane<{ catalog: FishingCatalog; network: NavigationGraph }>(`${campaignApi}/catalog`, controller.signal)
      .then(setAssets).catch(fail);
    void Promise.all([nativeAssets('parts.geojson', nativeReference.partsSha256, controller.signal),
      nativeAssets('pure.json', nativeReference.pureSha256, controller.signal)])
      .then(([map, model]) => setHistorical(prepareGuiersReference(map, model))).catch(fail);
    void listMbane().then(setLibrary).catch(fail);
    return () => { controller.abort(); input.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!referenceKey) return;
    const controller = new AbortController();
    const url = `${ecologyApi}/references/${referenceKey}` as const;
    void Promise.all([getMbane<MapCollection>(`${url}/map`, controller.signal),
      getMbane<EcologicalTopology>(`${url}/topology`, controller.signal)])
      .then(([map, topology]) => { if (!controller.signal.aborted) setGeo({ key: referenceKey, map, topology }); })
      .catch(failure => { if (!controller.signal.aborted) setError(errorText(failure)); });
    return () => controller.abort();
  }, [referenceKey]);

  useEffect(() => {
    if (tab !== 'Scénarios enregistrés') return;
    const controller = new AbortController();
    void getMbane<Example[]>(`${campaignApi}/mbane-examples`, controller.signal).then(setExamples)
      .catch(failure => { if (!controller.signal.aborted) setError(errorText(failure)); });
    return () => controller.abort();
  }, [tab]);

  useEffect(() => {
    if (demo !== '03' || !assets || !ports.ready || demoLoaded.current) return;
    demoLoaded.current = true;
    void work('Chargement de la démonstration', signal => openExample('MB-C03-05', signal), archiveStage);
  }, [demo, assets, ports.ready]);

  useEffect(() => {
    if (demo !== '04' || !assets || !spatial || !initial?.state || !ports.ready || demoLoaded.current) return;
    demoLoaded.current = true;
    runCampaign(false);
  }, [demo, assets, spatial, initial, ports.ready]);

  useEffect(() => {
    if (demo !== '05' || !assets || !ports.ready || demoLoaded.current) return;
    demoLoaded.current = true;
    void work('Chargement du témoin 05', signal => openExample('MB-C05-R01', signal));
  // The witness is loaded once, once the port store and campaign catalogue are available.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, assets, ports.ready]);

  useEffect(() => {
    if (!editTarget) return;
    const editor = document.getElementById('mbane-boat-program');
    editor?.querySelector('button')?.focus({ preventScroll: true });
    editor?.scrollIntoView({ block: 'center' });
  }, [editTarget]);

  function invalidate() {
    setStatus('Brouillon'); setPreview(undefined); setValidation(undefined);
    setRestoredPlan(undefined);
    clock.seek(0);
  }

  function edit(change: Partial<MbaneSettings>) {
    if (change.horizon !== undefined && change.horizon !== settings.horizon && fleet?.boats.some(boat => boat.recurrence))
      horizonEdited.current = true;
    const resolution = change.resolution;
    const changingGrid = resolution !== undefined && resolution !== settings.resolution;
    const convertReserves = changingGrid && reserves.configuration && reserves.configuration.schemaVersion !== 3 && resolution !== 'H-1000';
    if (convertReserves) reserves.replace(reserves.saved.map(row => ({ ...row, enabled: true })));
    setSettings(previous => ({ ...previous, ...change, ...(changingGrid && { zone: [], quantum: resolution === 'H-250' ? .00025 : .001 }) }));
    if (Object.keys(change).some(key => !['name', 'description', 'author', 'price', 'tripCost'].includes(key))) invalidate();
    else if (status === 'Archivé') setStatus('Brouillon');
    if (changingGrid) {
      setSelection(undefined); setError('');
      if (convertReserves) setNotice('La variante conserve les périmètres physiques des réserves H-1000.');
    }
  }

  function changeTab(next: MbaneTab) {
    setTab(next); showSettings(false); setChoosing(false); setNotice(''); setError(''); setConflict(undefined);
    clock.pause();
    if (next !== tab) {
      if (campaign && ((tab === 'Biomasse du lac') !== (next === 'Biomasse du lac'))) clock.seek(0);
      setSelection(undefined); setEditTarget(undefined); fleetMap.setGroup(undefined);
    }
  }

  function keyboardTabs(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const current = mbaneTabs.indexOf(tab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? mbaneTabs.length - 1 :
      (current + (event.key === 'ArrowLeft' ? -1 : 1) + mbaneTabs.length) % mbaneTabs.length;
    changeTab(mbaneTabs[next]!);
    tablist.current?.querySelectorAll('button')[next]?.focus();
  }

  function choose(value: MbaneSelection) {
    setSelection(value);
    if (value.kind === 'port') ports.select(value.id);
    else if (value.kind === 'village') sig.setSelected(value.id);
    else if (value.kind === 'cell' && !processing) {
      if (tab === 'Réserves' && reserves.draft && historical) reserves.toggleCell(value.id, historical);
      else if (tab === 'Biomasse du lac' && choosing && settings.distribution === 'zone')
        edit({ zone: settings.zone.includes(value.id) ? settings.zone.filter(id => id !== value.id) : [...settings.zone, value.id] });
    }
  }

  async function work(label: string, action: (signal: AbortSignal, advance: Progress) => Promise<void>, firstStage?: string) {
    if (input.current || live.busy || live.playing) return;
    const controller = new AbortController();
    input.current = controller;
    setBusy(label); setError(''); setNotice(''); setConflict(undefined);
    let stage = firstStage;
    const advance = (next: string) => {
      stage = next;
      setProgress({ title: label, stage: next });
    };
    if (firstStage) { setArchivedRun(undefined); advance(firstStage); }
    try { await action(AbortSignal.any([controller.signal, AbortSignal.timeout(Math.max(65000, (budgets?.execution.timeoutMs ?? 0) + 30000))]), advance); }
    catch (failure) {
      if (!controller.signal.aborted) {
        setError(stage ? simulationError(failure, stage) : errorText(failure));
        if (failure instanceof ClientError) setConflict(failure.restriction);
      }
    } finally { input.current = null; setBusy(''); setProgress(undefined); }
  }

  async function archiveOverflow(failure: unknown, prepare: () => Promise<CampaignPreview>, signal: AbortSignal, advance: Progress) {
    if (!(failure instanceof ClientError) || failure.code !== 'OUTPUT_LIMIT' || !failure.message.startsWith('HTTP')) throw failure;
    advance('Préparation de la restitution archivée');
    const planned = await prepare();
    const entry = await experiments<ExperimentEntry>('/runs', { token: planned.token, title: settings.name }, 'POST', signal);
    advance('Exécution native et enregistrement dans la bibliothèque');
    const { manifest } = await waitForArchivedRun(entry.manifest.id, signal);
    if (manifest.completeness !== 'complete')
      throw new ClientError(manifest.diagnostic?.code ?? 'ARCHIVE_ERROR', manifest.diagnostic?.message ?? 'Le résultat archivé est incomplet.');
    setArchivedRun(manifest.id);
  }

  function validate() {
    if (!reference || !spatial || !settings.name.trim()) throw new Error('Renseignez le nom et attendez le chargement du référentiel.');
    if (!Number.isFinite(Date.parse(settings.epoch)) || !Number.isFinite(settings.horizon) ||
      settings.horizon < .1 || settings.horizon > (budgets?.execution.ecologyEndDay ?? 7) ||
      !Number.isFinite(settings.diffusion) || settings.diffusion < 0 || !(settings.quantum > 0 && settings.quantum <= .1))
      throw new Error('Vérifiez la date, l’horizon, la diffusivité et le quantum.');
    if (!initial?.state) throw new Error(initial?.error ?? 'État initial indisponible.');
    return ecologyRequest(settings, reference);
  }

  function simulate(run: boolean) {
    void work(run ? 'Simulation de biomasse' : 'Validation', async (signal, advance) => {
      const request = validate();
      if (!run) { setStatus('Validé'); setNotice('État initial validé.'); return; }
      advance(executionStage);
      let next: EcologyResult;
      try { next = await postMbane<EcologyResult>(`${ecologyApi}/run`, request, signal); }
      catch (failure) { await archiveOverflow(failure, () => plan(signal, false), signal, advance); return; }
      advance(readingStage);
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(initial!.state!.canonicalState));
      const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
      if (next.kind !== 'guiers-ecology' || next.initialState.sha256 !== hash || next.series.dates.at(-1) !== settings.horizon)
        throw new Error('Le résultat ne correspond pas à l’état initial validé.');
      setBiomass({ value: { kind: 'biomass', result: next }, key: ecologyKey });
      setStatus('Simulé'); clock.seek(0); setNotice('Simulation de biomasse terminée.');
    }, run ? validationStage : undefined);
  }

  function generate() {
    void work('Génération de la flotte', async (signal, advance) => {
      const problem = Object.values(templateIssues).find(Boolean);
      if (problem) {
        showSettings(true);
        throw new Error(problem);
      }
      const rules = validatePortRules();
      const zoneRule = validateZoneRule();
      const next = generateCampaignFleet({ ...template, keepInactiveCycles: true,
        ...(strategy.mode === 'spatial' && template.variation ? { variation: { ...template.variation, seed: strategy.seed } } : { variation: undefined }),
      }, budgets?.preparation);
      const generated = regenerateMbaneFleet(next, fleet, rules, zoneRule);
      const { acceptQuotaShortfall: _accepted, ...options } = policy;
      const nextFleet = { ...emptyFleet, ...fleet, ...generated, adaptive: options, templateKey: mbaneFleetTemplateKey(template) };
      const override = campaignConfiguration(settings, assets!.catalog, nextFleet, strategy, ports.items, reserves.configuration, rules, zoneRule);
      const key = JSON.stringify([JSON.stringify({ ...override, name: '' }), ecologyKey]);
      const planned = await plan(signal, true, advance, { override, key, keepPrevious: false });
      setFleet(nextFleet); setPolicy(options); setSelection(undefined); setValidation(undefined);
      setPreview({ value: planned, key }); setStatus('Validé');
      setNotice(`${nextFleet.boats.length} pirogues générées.`);
    }, validationStage);
  }

  function changeGenerationTemplate(next: FleetTemplate) {
    if (fleet && !fleet.templateKey) setFleet({ ...fleet, templateKey: mbaneFleetTemplateKey(template) });
    setTemplate(next);
  }

  function changePolicy(next: CampaignAdaptation) {
    const { acceptQuotaShortfall: _accepted, ...options } = next;
    setPolicy(options);
    if (fleet?.adaptive) setFleet({ ...fleet, adaptive: options });
    lastResolution.current = undefined;
    invalidate();
  }

  function validatePortRules() {
    if (!portAssignments) return;
    const rules = parseCampaignPortAssignments(portAssignments);
    validateCampaignPortChoices(rules, (id, usage, label) => {
      if (!portOptions[usage].some(port => port.id === id))
        throw new Error(`${label} · port ${portName(id)} supprimé ou indisponible pour cet usage.`);
    });
    return rules;
  }

  function validateZoneRule() {
    if (!zoneAssignment) return;
    const rule = parseCampaignZoneAssignment(zoneAssignment);
    const candidates = rule.mode === 'common' ? [rule.zoneId] : rule.mode === 'random' ? rule.candidates : [];
    const missing = candidates.find(id => !zones.some(zone => zone.id === id));
    if (missing) throw new Error(`Zone de pêche indisponible · ${missing}.`);
    return rule;
  }

  function applyZones(ids?: ReadonlySet<string>) {
    if (!fleet) return;
    setError(''); setNotice('');
    try {
      const rule = validateZoneRule();
      if (!rule) return;
      const boats = fleet.boats.map(boat => !boat.locked && (!ids || ids.has(boat.id)) ? assignCampaignZone(boat, rule) : boat);
      setFleet({ ...fleet, boats }); invalidate(); setNotice('Affectations de zones appliquées.');
    } catch (failure) { setError(errorText(failure)); }
  }

  function regenerateSelected() {
    if (!fleet || !fleetSelection.size) return;
    try {
      const ports = validatePortRules();
      const zones = validateZoneRule();
      const boats = fleet.boats.map(boat => {
        if (boat.locked || !fleetSelection.has(boat.id)) return boat;
        const next = { ...boat, generation: ((boat.generation ?? 0) + 1) >>> 0 };
        const withPorts = ports ? assignCampaignPorts(next, ports) : next;
        return zones ? assignCampaignZone(withPorts, zones) : withPorts;
      });
      setFleet({ ...fleet, boats }); invalidate(); setNotice('Placements de la sélection régénérés.');
    } catch (failure) { setError(errorText(failure)); }
  }

  function changePortRules(rules: CampaignPortAssignments) {
    setTemplate({ ...template, portAssignments: rules });
    setError(''); setNotice(''); invalidate();
  }

  function applyPorts(id?: string) {
    if (!fleet) return;
    setError(''); setNotice('');
    try {
      const rules = validatePortRules();
      if (!rules) return;
      const boats = fleet.boats.map(boat => !id || id === boat.id ? assignCampaignPorts(boat, rules) : boat);
      setFleet({ ...fleet, boats }); invalidate(); setNotice('Affectations de ports appliquées.');
    } catch (failure) { setError(errorText(failure)); }
  }

  function editBoat(next: CampaignBoat, previousId = next.id) {
    if (!fleet) return;
    const previous = fleet.boats.find(boat => boat.id === previousId);
    const retained = next.locked && !previous?.locked ? resolvedBoats.get(previousId)?.retained : undefined;
    const placements = retained ? new Map(resolution?.assignments.filter(row => row.boatId === previousId)
      .map(row => [row.cycleId, row.geometryId])) : undefined;
    const locked = retained ? { ...next, ...retained, cycles: next.cycles.map(cycle => {
      const geometryId = placements?.get(cycle.id);
      return geometryId ? { ...cycle, geometryId } : cycle;
    }) } : next;
    setFleet({ ...fleet, boats: fleet.boats.map(boat => boat.id === previousId ? locked : boat),
      editedBoatIds: [...new Set([...(fleet.editedBoatIds ?? []).filter(id => id !== previousId), next.id])] });
    setError(''); setNotice(''); invalidate(); setSelection({ kind: 'boat', id: next.id });
  }

  async function plan(signal: AbortSignal, fishing: boolean, advance?: Progress, assisted?: {
    mode?: 'complete' | 'interactive'; override?: NonNullable<typeof configuration>; key?: string; keepPrevious?: boolean;
  }) {
    const request = validate();
    const draft = assisted?.override ?? configuration;
    if (fishing && !draft?.boats.length)
      throw new Error('Générez une flotte avec au moins une pirogue active et un cycle.');
    if (fishing && reserveRestricted) throw new Error('Sélectionnez H-1000 pour appliquer les réserves de ce scénario.');
    if (!assets) throw new Error('Catalogue nautique indisponible.');
    const body = fishing ? draft! : campaignConfiguration(settings, assets.catalog, emptyFleet, mbaneStrategy, [], undefined);
    const target: CampaignTarget = { mode: 'ecology', betaKmPerDay: request.betaKmPerDay, sampleStepDay: request.sampleStepDay,
      reference: request.reference, ecology: { ...request.ecology, mechanisms: { ...request.ecology.mechanisms, fishing } } };
    advance?.(preparationStage);
    const key = assisted?.key ?? previewKey;
    try {
      const canReuse = body.adaptive && assisted?.keepPrevious !== false && lastResolution.current?.resolution;
      const previous = canReuse && !lastPreviewToken.current ? lastResolution.current : undefined;
      const parameters = { configuration: body, target, ...(assisted?.mode && fishing && { assistance: assisted.mode }),
        ...(canReuse && lastPreviewToken.current && { previousToken: lastPreviewToken.current }) };
      const withPrevious = previous && { ...parameters, previous };
      const planned = await postMbane<CampaignPreview>(`${campaignApi}/preview`,
        withPrevious && new Blob([JSON.stringify(withPrevious)]).size <= (budgets?.preparation.bytes ?? 512 * 1024)
          ? withPrevious : parameters, signal);
      if (planned.document.resolution) { lastResolution.current = planned.document; lastPreviewToken.current = planned.token; }
      if (assisted) setValidation(undefined);
      return planned;
    } catch (failure) {
      if (assisted && failure instanceof ClientError && failure.campaignValidation)
        setValidation({ key, value: failure.campaignValidation });
      throw failure;
    }
  }

  function openCycle(boatId: string, cycle?: string) {
    if (tab !== 'Activités de pêche') changeTab('Activités de pêche');
    observation.update({ mapOnly: false, panels: { ...observation.panels, 'boat-program': true } });
    setSelection({ kind: 'boat', id: boatId });
    setEditTarget(previous => ({ id: boatId, cycle, revision: (previous?.revision ?? 0) + 1 }));
  }

  function applySuggestion(proposal: CampaignSuggestion) {
    if (!configuration || !fleet || !(validation || preview?.suggestions?.length)) return;
    void work('Nouvelle planification', async signal => {
      const amended = applyCampaignSuggestion(configuration, proposal);
      const nextSettings = { ...settings, horizon: amended.endDay };
      const editedBoatIds = [...new Set([...(fleet.editedBoatIds ?? []), ...proposal.cycles.map(row => row.id)])];
      const override = amended.adaptive ? { ...amended, adaptive: { ...amended.adaptive, fixedBoatIds: editedBoatIds } } : amended;
      const key = JSON.stringify([JSON.stringify({ ...override, name: '' }), mbaneEcologyKey(nextSettings)]);
      const planned = await plan(signal, true, undefined, { mode: 'complete', override, key });
      invalidate();
      setSettings(nextSettings);
      setFleet({ ...fleet, boats: amended.boats, editedBoatIds });
      setPreview({ value: planned, key }); setStatus('Validé');
      setNotice('Correction appliquée · aperçu validé. La campagne peut être lancée.');
    });
  }

  function runCampaign(run: boolean) {
    const title = configuration?.reserves ? 'Campagne de pêche avec réserves' : 'Campagne de pêche';
    void work(run ? title : 'Aperçu de campagne', async (signal, advance) => {
      const planned = await plan(signal, true, run ? advance : undefined, { mode: configuration?.adaptive ? undefined : 'complete' });
      setPreview({ value: planned, key: previewKey }); setStatus('Validé');
      if (!run) { setNotice(`Aperçu validé · ${planned.resources.cycles} cycles et ${planned.resources.trips} trajets nautiques.`); return; }
      if (planned.document.resolution?.plan.quota?.accepted === false)
        throw new Error('Validez explicitement les écarts aux quotas avant de lancer la campagne.');
      advance(executionStage);
      let executed: CampaignRun;
      try { executed = await postMbane<CampaignRun>(`${campaignApi}/run`, { token: planned.token }, signal); }
      catch (failure) { await archiveOverflow(failure, async () => planned, signal, advance); return; }
      advance(readingStage);
      if (executed.mode !== 'ecology' || executed.nativeSha256 !== planned.native.sha256 ||
          executed.campaignSha256 !== planned.document.sha256) throw new Error('Le résultat ne correspond pas à l’aperçu validé.');
      setResult(fleetResult(executed, planned)); setObservedInput(configurationKey); setObservedEcology(ecologyKey);
      setStatus('Simulé'); clock.seek(0); setNotice('Campagne de pêche terminée.');
      if (observation.afterRun) observation.update({ mapOnly: true });
      else requestAnimationFrame(() => mapLayout.current?.scrollIntoView({ block: 'end' }));
    }, run ? validationStage : undefined);
  }

  function replan(mode?: 'complete', acceptQuotaShortfall?: string) {
    if (!fleet?.adaptive || !configuration) return;
    const next = acceptQuotaShortfall ? { ...fleet, adaptive: { ...fleet.adaptive, acceptQuotaShortfall } } : fleet;
    const override = acceptQuotaShortfall ? { ...configuration, adaptive: { ...configuration.adaptive!, acceptQuotaShortfall } } : configuration;
    const key = JSON.stringify([JSON.stringify({ ...override, name: '' }), ecologyKey]);
    void work('Réévaluation de la flotte', async (signal, advance) => {
      const planned = await plan(signal, true, advance, { mode, override, key });
      setFleet(next); setPreview({ value: planned, key }); setStatus('Validé');
    }, validationStage);
  }

  const reserveKey = JSON.stringify(reserves.configuration ?? null);
  const previousReserveKey = useRef(reserveKey);
  useEffect(() => {
    if (previousReserveKey.current === reserveKey || processing) return;
    previousReserveKey.current = reserveKey;
    if (lastResolution.current && fleet?.adaptive && configuration && spatial) replan();
  // A change to saved rules invalidates the previous preview and rechecks its programmes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reserveKey, processing]);

  useEffect(() => {
    if (!horizonEdited.current || processing || !configuration || !spatial) return;
    horizonEdited.current = false;
    if (Number.isFinite(settings.horizon) && settings.horizon >= .1 && settings.horizon <= (budgets?.execution.ecologyEndDay ?? 365))
      replan();
  // A manual horizon edit replans the same boats. Opening an archive never replans it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.horizon, processing, Boolean(configuration), Boolean(spatial)]);

  function startInteractive() {
    void work('Initialisation interactive', async (signal, advance) => {
      const planned = await plan(signal, interactiveFishing, advance, { mode: 'interactive' });
      if (live.session?.live && !await live.command('finish')) return;
      advance(executionStage);
      const view = await interactiveRequest<InteractiveView>('', {
        token: planned.token, horizonDay: settings.horizon, manualHorizon: true, title: settings.name.trim(),
      });
      if (!view.live || view.last?.status !== 'accepted') throw new Error(view.last?.diagnostic ?? 'Initialisation indisponible.');
      setPreview({ value: planned, key: previewKey }); setInteractiveEcology(interactiveKey);
      live.select(view); live.resume();
      setStatus('Simulé'); setNotice('Session initialisée. Mettez la simulation en pause pour intervenir.');
    }, validationStage);
  }

  function replayInteractive() {
    const view = live.session;
    if (!view?.last) return;
    void work('Rejeu interactif', async () => {
      const sequence = live.reply && !['finish', 'cancel'].includes(live.reply.type) ? live.reply.sequence : undefined;
      const next = await interactiveRequest<InteractiveView>(`/${view.archive.id}/replay`, sequence ? { sequence } : {});
      live.select(next); setNotice('Passé commun vérifié. La session peut reprendre à cette observation.');
    }, executionStage);
  }

  async function reloadLibrary() {
    setLibrary((await listMbane()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }

  function snapshot(name = settings.name): MbaneScenario {
    if (!name.trim()) throw new Error('Renseignez le nom du scénario.');
    return { schemaVersion: 1, id: id ?? crypto.randomUUID(), updatedAt: new Date().toISOString(), status: scenarioStatus,
      tab: tab === 'Scénarios enregistrés' ? currentSession ? 'Simulation interactive' : campaign ? 'Activités de pêche' : 'Biomasse du lac' : tab,
      settings: { ...settings, name: name.trim() }, template, strategy, fleet, ports: ports.items, reserves: reserves.saved,
      result: campaign, biomass, campaignKey: campaign ? configurationKey : undefined,
      campaignDocument: preview?.document.resolution ? preview.document : campaign?.campaignDocument,
      interactiveId: currentSession?.archive.id, interactiveSequence: currentSession ? live.reply?.sequence ?? currentSession.last?.sequence : undefined,
      interactiveFishing };
  }

  function save(as = false, archive = false) {
    const name = as ? window.prompt('Nom du nouveau scénario', settings.name + ' · copie') : settings.name;
    if (name === null) return;
    void work('Enregistrement', async () => {
      const row = snapshot(name.slice(0, 100));
      const saved = library.find(previous => previous.id === id);
      if (as || saved && (saved.status === 'Archivé' ||
        saved.result && saved.result.result.runId !== row.result?.result.runId ||
        saved.biomass && saved.biomass.result.runId !== row.biomass?.result.runId ||
        saved.interactiveId && saved.interactiveId !== row.interactiveId)) row.id = crypto.randomUUID();
      if (archive) row.status = 'Archivé';
      await saveMbane(row); setId(row.id); setSettings(row.settings); setStatus(row.status); await reloadLibrary();
      setNotice(archive ? 'Scénario archivé.' : 'Scénario enregistré dans ce navigateur.');
    });
  }

  async function open(row: MbaneScenario) {
    let view: InteractiveView | undefined;
    if (row.interactiveId) {
      if (row.interactiveArchive) await interactiveRequest('/import', row.interactiveArchive);
      view = await interactiveRequest<InteractiveView>(`/${row.interactiveId}`);
    }
    changeTab(row.tab); clock.seek(0); setFleetSelection(new Set());
    ports.replace(row.ports); reserves.replace(row.reserves);
    live.select(view, row.interactiveSequence); liveSamples.current.clear();
    setSettings(row.settings); setId(row.id); setStatus(row.status); setFleet(row.fleet);
    setPolicy(row.fleet?.adaptive ?? defaultAdaptation);
    lastResolution.current = row.campaignDocument ?? row.result?.campaignDocument;
    lastPreviewToken.current = undefined;
    const key = mbaneEcologyKey(row.settings);
    const registeredReserves = reserveConfiguration(row.reserves);
    previousReserveKey.current = JSON.stringify(registeredReserves ?? null);
    const restored = assets && row.fleet && campaignConfiguration(row.settings, assets.catalog, row.fleet, row.strategy,
      row.ports, registeredReserves, row.template.portAssignments, row.template.zoneAssignment);
    setTemplate(row.template); setStrategy(row.strategy); setBiomass(row.biomass && { value: row.biomass, key });
    const restoredKey = restored ? JSON.stringify({ ...restored, name: '' }) : row.campaignKey ?? '';
    setResult(row.result); setObservedInput(restoredKey); setObservedEcology(key);
    const restoredDocument = row.campaignDocument ?? row.result?.campaignDocument;
    setRestoredPlan(restoredDocument && { document: restoredDocument, key: JSON.stringify([restoredKey, key]) });
    setInteractiveEcology(view ? JSON.stringify([key, row.interactiveFishing ? restoredKey : null]) : '');
    setPreview(undefined); setInteractiveFishing(row.interactiveFishing); setNotice('Scénario chargé.');
  }

  async function openExample(id: string, signal: AbortSignal) {
    const document = await getMbane<unknown>(`${campaignApi}/mbane-examples/${id}`, signal);
    await open(parseMbane(document));
    if (!id.startsWith('MB-C')) setId(undefined);
  }

  function blank(reset: boolean) {
    const saved = reset && library.find(row => row.id === id);
    if (saved) { void work('Restauration', () => open(saved)); return; }
    const keepPorts = ports.items;
    setShowAreas(false);
    changeTab('Biomasse du lac'); ports.replace(keepPorts); reserves.replace([]);
    live.select(undefined); liveSamples.current.clear();
    setId(undefined); setSettings(initialSettings); setTemplate(mbaneTemplate); setStrategy(mbaneStrategy);
    setPolicy(defaultAdaptation); lastResolution.current = undefined;
    lastPreviewToken.current = undefined;
    setInteractiveFishing(true); setFleet(undefined); setFleetSelection(new Set()); setBiomass(undefined); setResult(undefined);
    setObservedInput(''); setObservedEcology(''); setInteractiveEcology(''); invalidate();
    setNotice(reset ? 'Paramètres réinitialisés.' : 'Nouveau scénario prêt.');
  }

  function exportScenario(row?: MbaneScenario) {
    void work('Export du scénario', async () => {
      const toExport = row ?? snapshot();
      const interactiveArchive = toExport.interactiveId ? await interactiveRequest(`/${toExport.interactiveId}/export`) : undefined;
      exportMbane({ ...toExport, interactiveArchive });
    });
  }

  function campaignFile(file?: File) {
    if (!file) return;
    void work('Import de campagne', async signal => {
      const document = await postMbane<CampaignDocument>(`${campaignApi}/import`, JSON.parse(await file.text()), signal);
      const next = restoreCampaign(document);
      if (next.reserves.length && document.configuration.reserves?.schemaVersion !== 3 && settings.resolution !== 'H-1000')
        throw new Error('Sélectionnez H-1000 pour importer cette campagne avec réserves.');
      ports.replace([...new Map([...ports.items, ...next.ports].map(port => [port.id, port])).values()]);
      reserves.replace(next.reserves); setFleet(next.fleet); setStrategy(next.strategy);
      setPolicy(next.fleet.adaptive ?? defaultAdaptation);
      lastResolution.current = document.resolution ? document : undefined;
      lastPreviewToken.current = undefined;
      previousReserveKey.current = JSON.stringify(reserveConfiguration(next.reserves) ?? null);
      setTemplate({ ...template, portAssignments: next.portAssignments, zoneAssignment: next.zoneAssignment });
      const nextSettings = { ...settings, horizon: next.endDay, epoch: next.epoch };
      setSettings(nextSettings); invalidate();
      if (assets && document.resolution) {
        const imported = campaignConfiguration(nextSettings, assets.catalog, next.fleet, next.strategy, next.ports,
          reserveConfiguration(next.reserves), next.portAssignments, next.zoneAssignment);
        setRestoredPlan({ document, key: JSON.stringify([JSON.stringify({ ...imported, name: '' }), mbaneEcologyKey(nextSettings)]) });
      }
      setNotice('Configuration de campagne importée.');
    });
  }

  const seek = (date: number) => clock.seek(date);
  const portName = (id: string) => ports.items.find(port => port.id === id)?.name ?? network.sites.get(id)?.name ?? id;
  const boat = visibleFleet.find(row => row.id === selectedBoat);
  const usedZones = new Set(fleet?.boats.flatMap(row => [row.zoneId, ...row.cycles.map(cycle => cycle.zoneId)])
    .filter((value): value is string => Boolean(value)));
  const latest = currentSession?.last;
  const livePaused = latest?.state === 'suspended';
  const canContinue = currentSession?.live && Boolean(latest);
  const livePolicy = new Set(reply?.policy.filter(([, coefficient, strict]) => strict || coefficient < 1)
    .map(([index]) => live.session?.configuration.cellIds[index]));
  const overlay = reserveMapLayer(reserves, displayReserve, day, settings.resolution === 'H-1000' ? undefined : historical)?.flatMap(row => {
    if (!reply || row.state !== 'active') return [row];
    const active = row.cells.filter(cell => livePolicy.has(cell));
    const open = row.cells.filter(cell => !livePolicy.has(cell));
    return [{ ...row, cells: active }, { ...row, id: row.id + '-ouverte', cells: open, state: 'expired' as const }];
  });
  const times = useMemo(() => [...new Set([
    ...(displayed?.series.dates ?? []),
    ...(activity?.events.map(event => event.day) ?? []),
    ...(activity?.boats.flatMap(boat => boat.trips.flatMap(trip => [trip.startDay, trip.finishDay,
      ...trip.segments.map(segment => (segment.fromDay + segment.toDay) / 2)])) ?? []),
  ])].sort((a, b) => a - b), [displayed, activity]);
  const historicalReadings = live.session && selectedCell ?
    [...liveSamples.current.get(`${live.session.archive.id}/${selectedCell}`) ?? []]
      .sort(([a], [b]) => a - b).map(([date, kg]) => ({ day: date, kg })) : undefined;

  function showDiagnostic() {
    const target = error ? 'mbane-feedback' : resolution?.quota?.accepted === false ? 'mbane-quotas' :
      resolution?.searchLimited ? 'mbane-generation' : validation || cancelledSessions > 0 ? 'mbane-validation' : 'mbane-generation';
    const goToFishing = interactive && target !== 'mbane-feedback';
    if (goToFishing) changeTab('Activités de pêche');
    observation.update({ ...(goToFishing ? { mapOnly: false } : { [mapPreference]: false }),
      panels: { ...observation.panels, generation: true, quotas: true, validation: true } });
    requestAnimationFrame(() => {
      const element = document.getElementById(target);
      element?.scrollIntoView({ block: 'center' });
      (element?.querySelector('button') ?? element)?.focus({ preventScroll: true });
    });
  }

  return <main className={styles.workspace} data-observation={mapOnly ? 'true' : undefined}>
    <header className={styles.header}><h1>Atelier à Mbane</h1>
      {reference && <span>{reference.id} · <GuiersValue value={reference.populationCount} count /> cellules aquatiques</span>}</header>
    <div className={styles.sticky}>
      <ScenarioBar settings={settings} edit={edit} status={scenarioStatus} catalog={catalog} locked={editLocked || editing}
        neededHorizon={validation?.suggestions.find(row => row.kind === 'horizon')?.endDay ??
          validation?.conflicts.find(row => row.code === 'HORIZON_TOO_SHORT')?.required}
        maxHorizon={budgets?.execution.ecologyEndDay} actions={<>
          <button type="button" disabled={editLocked || editing} onClick={() => blank(false)}>Nouveau scénario</button>
          <button type="button" disabled={processing || editing} onClick={() => save()}>Enregistrer</button>
          <button type="button" disabled={processing || editing} onClick={() => save(true)}>Enregistrer sous…</button>
          <button type="button" onClick={() => changeTab('Scénarios enregistrés')}>Charger</button>
          <button type="button" disabled={processing || editing} onClick={() => exportScenario()}>Exporter</button>
          <button type="button" disabled={editLocked || editing} onClick={() => importScenario.current?.click()}>Importer</button>
          <button type="button" disabled={editLocked || editing} onClick={() => blank(true)}>Réinitialiser</button>
          <input type="file" ref={importScenario} hidden accept=".json,application/json" onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
            if (!file) return;
            void work('Import du scénario', async () => {
              const row = { ...parseMbane(JSON.parse(await file.text())), id: crypto.randomUUID(), updatedAt: new Date().toISOString() };
              await open(row); await saveMbane({ ...row, interactiveArchive: undefined }); await reloadLibrary();
            });
          }} />
        </>} />
      <div role="tablist" ref={tablist} aria-label="Activités de l’atelier" onKeyDown={keyboardTabs} className={styles.tabs}>
        {mbaneTabs.map((name, i) => <button type="button" role="tab" key={name} id={`mbane-tab-${i}`} tabIndex={name === tab ? 0 : -1}
          aria-selected={name === tab} aria-controls="mbane-panel" onClick={() => changeTab(name)}>{mbaneTabLabel(name)}</button>)}
      </div>
      {observationTab && <div className={styles.observationBar} aria-label="Affichage des activités de pêche">
        <button type="button" aria-pressed={mapOnly} onClick={() => setMapOnly(!mapOnly)}>
          {mapOnly ? 'Afficher les panneaux' : 'Carte uniquement'}</button>
        {!mapOnly && <>
          <button type="button" onClick={() => observation.all(false)}>Tout replier</button>
          <button type="button" onClick={() => observation.all(true)}>Tout développer</button>
          {fishingTab && <label><input type="checkbox" checked={observation.afterRun}
            onChange={event => observation.update({ afterRun: event.currentTarget.checked })} /> Afficher uniquement la carte après simulation</label>}
        </>}
        {(blockedDiagnostic || cancelledSessions > 0 || resolution?.searchLimited) && <button type="button"
          data-blocking={blockedDiagnostic || undefined} onClick={showDiagnostic}>
          {blockedDiagnostic ? 'Diagnostic bloquant' : resolution?.searchLimited ? 'Recherche limitée' :
            `${cancelledSessions} séance${cancelledSessions === 1 ? '' : 's'} annulée${cancelledSessions === 1 ? '' : 's'}`}</button>}
      </div>}
      {progress && <div className={styles.progress} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <div><strong>{progress.title}</strong><div>{progress.stage}…</div></div>
      </div>}
    </div>
    <div role="tabpanel" className={styles.tabpanel} id="mbane-panel" aria-labelledby={`mbane-tab-${mbaneTabs.indexOf(tab)}`}>
      {(tab === 'Biomasse du lac' || tab === 'Activités de pêche') && <div className={styles.commandbar}>
        <button type="button" aria-expanded={fishingTab ? Boolean(observation.panels['fleet-model']) : settingsOpen}
          aria-controls={fishingTab ? 'mbane-fleet-model-body' : 'mbane-parameters'} onClick={() => {
            if (fishingTab) {
              const open = !observation.panels['fleet-model'];
              observation.update({ panels: { ...observation.panels, 'fleet-model': open, assignments: open, options: open, spatial: open } });
            } else showSettings(!settingsOpen);
          }}>
          {tab === 'Biomasse du lac' ? 'Paramètres de biomasse' : 'Configurer la flotte'}</button>
        {tab === 'Biomasse du lac' ? <>
          <button type="button" disabled={processing || editing || !spatial} onClick={() => simulate(false)}>Valider</button>
          <button type="button" className={styles.primary} disabled={processing || editing || !spatial} onClick={() => simulate(true)}>Simuler</button>
        </> : <>
          <button type="button" disabled={editLocked || editing || !assets || !spatial} onClick={generate}>Générer la flotte</button>
          <button type="button" disabled={editLocked || editing || !fleet || !spatial} onClick={() => runCampaign(false)}>Aperçu</button>
          <button type="button" className={styles.primary} disabled={editLocked || editing || !fleet || !spatial || !!validation || resolution?.quota?.accepted === false} onClick={() => runCampaign(true)}>Lancer la campagne</button>
          <button type="button" disabled={processing || editing || !campaign} onClick={() => save()}>Enregistrer la campagne</button>
          <button type="button" disabled={processing || editing || !fleet} onClick={() => save(false, true)}>Archiver</button>
          <button type="button" disabled={processing || !configuration} onClick={() => void work('Export de configuration', async signal => {
            const doc = configuration?.adaptive ? preview?.document ?? (await plan(signal, true)).document :
              await postMbane<CampaignDocument>(`${campaignApi}/export`, configuration, signal);
            downloadFile(JSON.stringify(doc, null, 2), 'campagne-mbane.json');
          })}>Exporter configuration</button>
          <button type="button" disabled={processing || editing || editLocked} onClick={() => importCampaign.current?.click()}>Importer configuration</button>
          <input id="mbane-campaign-file" type="file" ref={importCampaign} hidden accept=".json,application/json" onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; campaignFile(file);
          }} />
        </>}
        <label>Fond de carte <select value={metric} onChange={event => setMetric(event.currentTarget.value as GuiersVariable)}>
          <option value="density">Densité</option><option value="biomass">Biomasse</option></select></label>
      </div>}
      {interactive && <div className={styles.commandbar}>
        <label><input type="checkbox" checked={interactiveFishing} disabled={processing || Boolean(currentSession)}
          onChange={event => setInteractiveFishing(event.currentTarget.checked)} /> Inclure la flotte et ses réserves</label>
        {!currentSession ? <button className={styles.primary} type="button" disabled={editLocked || editing || !assets || !spatial}
          onClick={startInteractive}>Lancer la simulation</button> : <>
          <button type="button" disabled={!canContinue || !!busy || (!!live.busy && live.busy !== 'advanceUntil') || !!liveFinished || livePaused && !live.playing}
            onClick={() => void live.pause()}>Pause</button>
          <button type="button" className={styles.primary} disabled={processing || !canContinue || !!liveFinished}
            onClick={live.resume}>Reprendre</button>
          <button type="button" disabled={processing || !latest || !!canContinue} onClick={replayInteractive}>Rejouer depuis l’observation</button>
          <button type="button" disabled={processing || !canContinue}
            onClick={() => void live.command('finish').then(view => { if (view) setNotice('Session clôturée. Les observations restent disponibles.'); })}>Clore la session</button>
          <span>{liveFinished ? 'Horizon atteint' : live.playing ? 'Calcul en cours' : livePaused ? 'En pause' : currentSession.live ? 'Session prête' : 'Session enregistrée'}</span>
        </>}
      </div>}
      <div className={styles.feedback} id="mbane-feedback" tabIndex={-1} aria-live="polite">
        {busy && !progress && <p role="status">{busy}…</p>}
        {notice && <p role="status">{notice}</p>}
        {archivedRun && <p><a href={`${libraryUrl}?run=${archivedRun}`}>Ouvrir le résultat archivé</a></p>}
        {previousResult && <p role="status">Le résultat précédent correspond à une ancienne configuration.</p>}
        {tab === 'Activités de pêche' && templatePending &&
          <p role="status">Le modèle collectif a changé. Générez la flotte pour actualiser les programmes issus du modèle. Les programmes modifiés ou verrouillés sont conservés.</p>}
        {error && <p role="alert">{error}</p>}
        {!!initial?.state?.overCapacity && <p className={styles.capacityWarning}>
          {initial.state.totalKg > initial.state.capacityKg
            ? <>La biomasse initiale dépasse la capacité de charge du lac (<GuiersValue value={initial.state.capacityKg} /> kg).</>
            : <>La biomasse initiale dépasse la capacité locale dans {initial.state.overCapacity} cellule(s).</>}
          {' Le modèle conserve la biomasse saisie au départ. Lorsque la croissance est active, le terme logistique devient négatif au-dessus de la capacité.'}
        </p>}
        {tab === 'Activités de pêche' && invalidPorts.length > 0 &&
          <p role="alert">Ports supprimés ou indisponibles pour leur usage dans la campagne · {invalidPorts.map(portName).join(', ')}.</p>}
        {conflict && <GuiersReserveConflict conflict={conflict} />}
        {choosing && tab === 'Biomasse du lac' && <p>Cliquez sur les cellules de la zone initiale. Les autres cellules démarrent à zéro.</p>}
      </div>
      {fishingTab && resolution && panel('generation', 'Bilan de génération', <MbaneGeneration plan={resolution} epoch={settings.epoch}
        disabled={editLocked || editing} retry={() => replan()} assist={() => replan('complete')} />)}
      {fishingTab && resolution?.quota && panel('quotas', 'Écarts aux quotas', <>
        <ul>{Object.entries(resolution.quota.requested).map(([id, requested]) => <li key={id}>
          {id} · {requested} demandés · {resolution.quota!.retained[id] ?? 0} proposés</li>)}</ul>
        {resolution.quota.accepted ? <p>Écarts acceptés.</p> : <button type="button" disabled={editLocked || editing}
          onClick={() => replan(undefined, resolution.quota?.sha256)}>Accepter les écarts aux quotas</button>}
      </>)}
      {fishingTab && (validation || preview || resolution) && <MbaneCalendar
        assignments={validation?.assignments ?? preview?.assignments ?? resolution?.assignments ?? []} conflicts={validation?.conflicts ?? preview?.conflicts ??
          resolution?.boats.flatMap(row => row.diagnostics.filter(item => item.cycleId && row.cancelledCycleIds.includes(item.cycleId))) ?? []}
        suggestions={validation?.suggestions ?? preview?.suggestions ?? []} epoch={settings.epoch} endDay={settings.horizon}
        blocked={Boolean(validation)} disabled={editLocked || editing} open={openCycle} apply={applySuggestion} panel={panel} />}
      {interactive && validation && <button type="button" onClick={() => changeTab('Activités de pêche')}>Consulter le calendrier et corriger la flotte</button>}
      {settingsOpen && tab === 'Biomasse du lac' && <div id="mbane-parameters" className={styles.panel}>
        <EcologyFields settings={settings} edit={edit} locked={editLocked || editing} choosing={choosing} setChoosing={setChoosing} />
      </div>}
      {fishingTab && assets && <fieldset disabled={editLocked || editing} className={styles.configuration} aria-label="Configuration de campagne">
        {panel('options', 'Paramètres de campagne', <>
          <MbaneObservationStep settings={settings} edit={edit} />
          <fieldset className={styles.fields}>
            <legend>Sélection des zones de pêche</legend>
            <label>Mode de sélection <select value={policy.mode} onChange={event => {
              const mode = event.currentTarget.value as CampaignAdaptation['mode'];
              changePolicy({ mode, ...(mode === 'distance' && { maximumKm: 10 }), ...(policy.allowIncomplete && { allowIncomplete: true }) });
            }}>
              <option value="proximity">Proximité prioritaire</option>
              <option value="random">Aléatoire parmi les destinations admissibles</option>
              <option value="distance">Distance maximale personnalisée</option>
            </select></label>
            {policy.mode === 'distance' && <label>Distance nautique maximale (km) <input type="number" min={0.01} step="any"
              value={Number.isFinite(policy.maximumKm) ? policy.maximumKm : ''}
              onChange={event => changePolicy({ ...policy, maximumKm: event.currentTarget.valueAsNumber })} /></label>}
            <label><input type="checkbox" checked={policy.allowIncomplete === true}
              onChange={event => {
                const { allowIncomplete: _allow, ...rest } = policy;
                changePolicy({ ...rest, ...(event.currentTarget.checked && { allowIncomplete: true }) });
              }} /> Autoriser une séance encore en cours à l’horizon</label>
          </fieldset>
          <label>Capturabilité (km/j) <input type="number" min={0} max={1} step="any" value={Number.isFinite(settings.beta) ? settings.beta : ''}
            onChange={event => edit({ beta: event.currentTarget.valueAsNumber })} /></label>
        </>, false)}
        {panel('assignments', 'Affectation des ports et zones de pêche', <>
          {portAssignments ? <>
            <MbanePortRules rules={portAssignments} options={portOptions} change={changePortRules} />
            {fleet?.boats.length ? <div className={styles.actions}>
              <button type="button" onClick={() => applyPorts()} disabled={editLocked || fleet.boats.every(row => row.locked)}>
                Appliquer les affectations</button>
              <button type="button" onClick={() => applyPorts(selectedBoat)} disabled={editLocked || !boat || boat.locked}>
                Appliquer à la pirogue choisie</button>
              <small>Les affectations s’appliquent à la génération ou sur demande. Les pirogues verrouillées gardent leurs ports.</small>
            </div> : null}
          </> : <button type="button" onClick={() => changePortRules({
            boarding: { mode: 'personalized' }, landing: { mode: 'personalized' },
          })}>Utiliser les affectations individuelles de ports</button>}
          <MbaneZoneRule rule={zoneAssignment ?? personalizedZone} zones={zones} change={next => {
            setTemplate({ ...template, zoneAssignment: next }); invalidate();
          }} />
          {zoneAssignment && zoneAssignment.mode !== 'personalized' && <div className={styles.actions}>
            <button type="button" disabled={!fleet?.boats.length} onClick={() => applyZones()}>Appliquer les zones à la flotte</button>
            <button type="button" disabled={!fleetSelection.size} onClick={() => applyZones(fleetSelection)}>Appliquer les zones à la sélection</button>
          </div>}
        </>, false)}
        {panel('fleet-model', 'Configuration collective de la flotte',
          <FleetEditor template={template} setTemplate={changeGenerationTemplate} assets={assets} ports={ports} showSessions
            horizon={{ days: settings.horizon, epoch: settings.epoch }} budget={budgets?.preparation} lengthError={lengthError}
            seed={strategy.mode === 'spatial' ? strategy.seed : undefined} />, false)}
        {panel('spatial', 'Stratégie et catalogue spatial', <>
          <StrategyEditor strategy={strategy} change={next => { setStrategy(next); invalidate(); }}
            catalog={assets.catalog} cycleBudget={budgets?.preparation.cycles ?? 306} zones={zones} quotaError={quotaError} />
          {settings.resolution === 'H-250' && <p>Sur H-250, les placements disponibles sont G1, G2 et G3.</p>}
          {historical && <CampaignZones zones={zones.filter(zone => !fixedZoneIds.has(zone.id))} reference={historical}
            used={usedZones} geometries={assets.catalog.geometries} change={custom => {
              setFleet(previous => ({ ...emptyFleet, ...previous, zones: [...zones.filter(zone => fixedZoneIds.has(zone.id)), ...custom] }));
              invalidate();
            }} />}
        </>, false)}
      </fieldset>}
      {tab === 'Scénarios enregistrés' && examples.some(example => example.status) && <section className={styles.panel} aria-label="Bibliothèque de l’atelier">
        <h2>Bibliothèque de l’atelier</h2>
        {workshopFamilies.map(([prefix, name]) => {
          const rows = examples.filter(example => example.status && example.id.startsWith(prefix));
          return rows.length > 0 && <details key={prefix}>
            <summary>{name} ({rows.length})</summary>
            <div className={styles.table}><table><thead><tr>
              <th scope="col">Scénario</th><th scope="col">Question</th><th scope="col">Qualification</th><th scope="col">Ouvrir</th>
            </tr></thead><tbody>{rows.map(example => <tr key={example.id}>
              <th scope="row">{example.id} · {example.name}</th><td>{example.question}</td>
              <td>{example.reference} · {example.status}</td>
              <td><button type="button" disabled={processing || editing || !assets}
                onClick={() => void work('Chargement du scénario', signal => openExample(example.id, signal), archiveStage)}>
                Ouvrir {example.id}</button></td>
            </tr>)}</tbody></table></div>
          </details>;
        })}
      </section>}
      <div className={styles.mapLayout} ref={mapLayout}>
        <MbaneMap cells={cells} water={water} loading={!error && !spatial} colors={readings.colors} selection={selection} choose={choose}
          sig={sig} ports={ports} sites={assets?.catalog.sites ?? []} reserveOverlay={overlay} boats={boats} nets={nets}
          fleetController={fleetMap} edges={assets?.network.edges ?? []} routes={routes} detourEdges={detourEdges} placements={previewPlacements}
          fishingZones={tab === 'Activités de pêche' ? zones : []}
          fishingZoneId={zoneId} selectFishingZone={setZoneId}
          reserveVertices={tab === 'Réserves' ? reserves.vertices : undefined}
          placeReserveVertex={point => reserves.setVertices(vertices => vertices && vertices.length < 128 ? [...vertices, point] : vertices)}
          zone={tab === 'Biomasse du lac' && choosing ? new Set(settings.zone) : noCells} layers={layers} setLayers={setLayers}
          legend={readings.legend} observation={mapOnly} context={observationTab && selection && <>
            {selection.kind === 'cell' && <MbaneCell id={selectedCell} day={day} readings={readings} showLake={() => setSelection(undefined)}
              choose={id => choose({ kind: 'cell', id })} compact />}
            {selectedBoat && <MbaneBoat boat={boat} actual={activity?.boats.find(row => row.id === selectedBoat)}
              reading={boats.find(row => row.id === selectedBoat)} nets={nets} assignments={assignments} economy={economy}
              portName={portName} useCampaignPorts={Boolean(portAssignments)} day={day} seek={seek} compact />}
            {(selection.kind === 'port' || selection.kind === 'village') &&
              <MbanePlace selection={selection} sig={sig} ports={ports} sites={assets?.catalog.sites ?? []} />}
            {selection.kind === 'net' && <p>Filet {selection.id} · {fleetNetPhase[nets.find(net => net.id === selection.id)?.phase ?? 'undeployed']}</p>}
          </>} summary={<div className={styles.observationSummary} aria-label="Indicateurs à la date lue">
            <span>Biomasse <GuiersValue value={reply?.frame.mass[0] ?? displayed?.series.mass[readings.frame * 3] ?? initial?.state?.totalKg} unit="kg" /></span>
            <span>Capture de la période <GuiersValue value={readings.capture?.period} unit="kg" /></span>
            <span>Capture cumulée <GuiersValue value={readings.capture?.total} unit="kg" /></span>
            <span>Pirogues en activité {boats.filter(boat => boat.active && !boat.prevented).length}</span>
            {interactive && currentSession && <>
              <button type="button" disabled={!live.playing} onClick={() => void live.pause()}>Pause</button>
              <button type="button" disabled={processing || !canContinue || liveFinished} onClick={live.resume}>Reprendre</button>
            </>}
          </div>} projectionControls={observationTab && <button type="button" onClick={() => setMapOnly(!mapOnly)}>
            {mapOnly ? 'Afficher les panneaux' : 'Carte uniquement'}</button>}
          timeline={interactive ? currentSession && <MbaneInteractiveTime live={live} /> :
            <PlaybackControls clock={clock} dates={times} end={displayed?.activity.endDay ?? 0} speed={speed} nominal={playbackNominal}
              onSpeed={setSpeed} label="Lecture des résultats" previous="Précédent" following="Suivant"
              className={styles.playback} toolbarClassName={styles.actions}>
              <div className={styles.timeline}><label>Date de lecture <input type="range" aria-label="Curseur temporel"
                min={0} max={displayed?.activity.endDay ?? 0} step="any" disabled={!displayed}
                value={clock.day} onChange={event => seek(event.currentTarget.valueAsNumber)} /></label>
                <output>Jour <GuiersValue value={clock.day} /> / <GuiersValue value={displayed?.activity.endDay ?? settings.horizon} /></output></div>
            </PlaybackControls>} />
        <aside className={styles.details} aria-label="Détails de la carte">
          {interactive && currentSession && panel('interventions', 'Interventions sur la simulation', <MbaneIntervention key={currentSession.archive.id} live={live} reserves={reserves.saved}
            selected={selectedCell} boatId={selectedBoat}
            onApplied={() => setNotice('Intervention validée, appliquée et consignée dans la session.')} />)}
          {tab === 'Ports' && <fieldset disabled={editLocked}>
            <GuiersPortEditor ports={ports} sig={sig.active} graph={assets?.network} open={portsOpen} setOpen={openPorts} workshopAccess />
          </fieldset>}
          {tab === 'Réserves' && historical && <fieldset disabled={editLocked}>
            <GuiersReserveControls editor={reserves} view={displayReserve} reference={historical} hasResult={!!activity} initiallyOpen />
          </fieldset>}
          {selection?.kind === 'cell' && <MbaneCell id={selectedCell} day={day} readings={readings} showLake={() => setSelection(undefined)}
            liveSamples={interactive ? historicalReadings : undefined} choose={id => choose({ kind: 'cell', id })} />}
          {selection && (selection.kind === 'port' || selection.kind === 'village') &&
            <MbanePlace selection={selection} sig={sig} ports={ports} sites={assets?.catalog.sites ?? []} />}
          {selection?.kind === 'net' && <p>Filet {selection.id} · {fleetNetPhase[nets.find(net => net.id === selection.id)?.phase ?? 'undeployed']}</p>}
          {selectedBoat && resolvedBoats.has(selectedBoat) && (() => {
            const resolved = resolvedBoats.get(selectedBoat)!;
            return panel('boat-diagnostics', `${boatResolutionLabels[resolved.state]} · ${resolved.boatId}`, <>
              <p>{resolved.examined} combinaisons examinées{resolved.placementsExamined !== undefined &&
                ` · ${resolved.placementsExamined} placements examinés`}. Embarquement prévu à {portName(resolved.nominal.startSite)}
                {resolved.alternative && <> · Embarquement retenu à {portName(resolved.retained.startSite)}
                  {' · '}Débarquement retenu à {portName(resolved.retained.returnSite)}</>}.</p>
              {resolved.cancelledCycleIds.length > 0 && <p>Cycles annulés · {resolved.cancelledCycleIds.join(', ')}.</p>}
              {resolved.diagnostics.length > 0 && <ul>{resolved.diagnostics.map((row, index) => <li key={index}>
                {[row.cycleId, row.geometryId, row.tripId].filter(Boolean).join(' · ')} {row.message}
                {row.required !== undefined && row.unit === 'km' && <> Distance nécessaire <GuiersValue value={row.required} unit="km" />.</>}
              </li>)}</ul>}
              {resolved.cancelledCycleIds.length > 0 && tab === 'Activités de pêche' &&
                <button type="button" onClick={() => openCycle(resolved.boatId, resolved.cancelledCycleIds[0])}>Examiner le programme</button>}
            </>, resolved.cancelledCycleIds.length > 0);
          })()}
          {selectedBoat && <MbaneBoat boat={boat} actual={activity?.boats.find(row => row.id === selectedBoat)}
            reading={boats.find(row => row.id === selectedBoat)} nets={nets} assignments={assignments} economy={economy}
            portName={portName} useCampaignPorts={Boolean(portAssignments)} day={day} seek={seek} />}
          {tab === 'Réserves' && historical && <GuiersReserveReadings
            editor={reserves} view={displayReserve} reference={historical} day={day} cell={selectedCell || undefined} result={campaign?.result} />}
          {interactive && reserves.saved.length > 0 && <section aria-label="Réserves de la session">
            <details><summary>Réserves · {reserves.saved.length}</summary><ul>{reserves.saved.map(row => <li key={row.id}>
              <button type="button" onClick={() => { reserves.select(row.id); const cell = row.cellIds[0]; if (cell) choose({ kind: 'cell', id: cell }); }}>
                {row.name}</button> · {reply ? `${row.cellIds.filter(cell => livePolicy.has(cell)).length} cellules avec restriction` : 'configurée'}</li>)}</ul></details>
          </section>}
          {!selection && (observationTab ? panel('science', 'Indicateurs scientifiques', <><MbaneBalance result={displayed} frame={readings.frame} initial={initial?.state} live={reply} history={currentSession?.history}
            capture={readings.capture} day={day} aboard={economy.values?.fleet.aboardKg}
            landed={economy.landed && [...economy.landed.values()].reduce((total, kg) => total + kg, 0)} /></>) :
            <MbaneBalance result={displayed} frame={readings.frame} initial={initial?.state} live={reply} history={currentSession?.history}
            capture={readings.capture} day={day} aboard={economy.values?.fleet.aboardKg}
            landed={economy.landed && [...economy.landed.values()].reduce((total, kg) => total + kg, 0)} />)}
          {activity?.pressure && panel('pressure', 'Pression de pêche', <dl className={styles.metrics} aria-label="Pression de pêche">
            <div><dt>Effort nominal</dt><dd><GuiersValue value={effortAt(activity.effort.lake, day).cumulativeKmHours} unit="km·h" /></dd></div>
            <div><dt>Effort effectif</dt><dd><GuiersValue value={effectivePressureAt(activity.pressure.lake, day).cumulativeKmHours} unit="km·h" /></dd></div>
            <div><dt>Effort supprimé par les réserves</dt><dd><GuiersValue value={Math.max(0,
              effortAt(activity.effort.lake, day).cumulativeKmHours - effectivePressureAt(activity.pressure.lake, day).cumulativeKmHours)} unit="km·h" /></dd></div>
            <div><dt>Pirogues effectivement parties</dt><dd>{activity.boats.filter(boat => boat.trips.some(trip => trip.startDay <= day)).length}</dd></div>
          </dl>)}
        </aside>
      </div>
      {(tab === 'Activités de pêche' || interactive) && visibleFleet.length > 0 && <>
        {panel('map-selection', 'Sélection cartographique de la flotte', <FleetMapPanel boats={boats} nets={nets} controller={fleetMap}
          onBoat={id => choose({ kind: 'boat', id })} onNet={id => choose({ kind: 'net', id })} />)}
        {panel('fleet-table', 'Tableau des pirogues', <><MbaneFleetTable boats={visibleFleet} live={boats} economy={economy} portName={portName} selected={selectedBoat} resolution={resolvedBoats}
          zones={zones} zoneAssignment={tab === 'Activités de pêche' ? zoneAssignment ?? personalizedZone : undefined}
          editZone={editLocked || editing ? undefined : editBoat}
          selectedFleet={tab === 'Activités de pêche' ? fleetSelection : undefined} toggleFleet={id => setFleetSelection(previous => {
            const next = new Set(previous);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
          })}
          choose={id => choose({ kind: 'boat', id })} portAssignment={tab === 'Activités de pêche' && portAssignments ? {
            rules: portAssignments, options: portOptions, disabled: editLocked || editing, change: editBoat,
          } : undefined} />
        {tab === 'Activités de pêche' && fleetSelection.size > 0 && <button type="button" disabled={editLocked || editing}
          onClick={regenerateSelected}>Régénérer les placements de la sélection</button>}
        </>)}
      </>}
      {fishingTab && boat && assets && historical && fleet && panel('boat-program', `Modifier le programme de ${boat.id}`,
        <fieldset disabled={editLocked || editing}>
          {boat.recurrence && <p>La dernière séance est répétée. Les séances précédentes et les affectations individuelles sont conservées.</p>}
          {boat.recurrence && <button type="button" disabled={boat.locked} onClick={() => {
            const { recurrence: _rule, ...fixed } = boat;
            editBoat(fixed);
          }}>Conserver seulement les séances saisies</button>}
          <BoatEditor key={editTarget?.id === boat.id ? `${boat.id}/${editTarget.revision}` : boat.id}
            initialCycleId={editTarget?.id === boat.id ? editTarget.cycle : undefined}
            conflicts={validation?.conflicts.filter(row => row.boatId === boat.id)}
            boat={boat} actors={fleet.actors} assets={assets} ports={ports} epoch={settings.epoch}
            equipmentIds={new Set(fleet.boats.flatMap(row => row.id === boat.id ? [] : row.equipment.map(item => item.id)))}
            zones={zones} reference={historical} showPlacementMap={false} showDefaultPorts={!portAssignments} showSessions
            update={next => editBoat(next, boat.id)} />
        </fieldset>, false)}
      {tab === 'Revenus' && <MbaneRevenues economy={economy} settings={settings} edit={edit} />}
      {tab === 'Scénarios enregistrés' && <>
        {examples.some(example => !example.status) && <section className={styles.panel} aria-label="Campagnes de qualification">
          <h2>Campagnes de qualification</h2>
          <div className={styles.table}><table><thead><tr>
            <th scope="col">Scénario</th><th scope="col">Pirogues actives</th><th scope="col">Résolution</th><th scope="col">Résultat natif</th>
          </tr></thead><tbody>{examples.filter(example => !example.status).map(example => <tr key={example.id}>
            <th scope="row">{example.id} · {example.name}</th><td>{example.boats}</td><td>{example.reference}</td>
            <td><button type="button" disabled={processing || editing || !assets}
              onClick={() => void work('Chargement du témoin', signal => openExample(example.id, signal), archiveStage)}>
              Ouvrir {example.id}</button></td>
          </tr>)}</tbody></table></div>
        </section>}
        <ScenarioLibrary rows={library} disabled={processing || editing}
          open={row => void work('Chargement du scénario', () => open(row), row.interactiveId ? archiveStage : undefined)}
          duplicate={row => void work('Duplication', async () => {
            const next = { ...row, id: crypto.randomUUID(), updatedAt: new Date().toISOString(),
              status: row.status === 'Archivé' ? 'Brouillon' as const : row.status,
              settings: { ...row.settings, name: `${row.settings.name.slice(0, 92)} · copie` } };
            await saveMbane(next); await reloadLibrary(); setNotice('Scénario dupliqué.');
          })}
          archive={row => void work('Archivage', async () => {
            await saveMbane({ ...row, status: 'Archivé' }); await reloadLibrary();
            if (id === row.id) setStatus('Archivé'); setNotice('Scénario archivé.');
          })}
          remove={row => {
            if (!window.confirm(`Supprimer « ${row.settings.name} » de la bibliothèque ?`)) return;
            void work('Suppression', async () => {
              await deleteMbane(row.id); await reloadLibrary(); if (id === row.id) setId(undefined);
              setNotice('Scénario supprimé de la bibliothèque.');
            });
          }} download={exportScenario} />
        <label className={styles.author}>Auteur du scénario <input value={settings.author} maxLength={100}
          onChange={event => edit({ author: event.currentTarget.value })} /></label>
      </>}
    </div>
  </main>;
}
