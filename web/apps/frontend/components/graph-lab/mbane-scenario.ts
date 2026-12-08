import { requestApiJson } from '@/lib/api/client';
import { downloadFile } from '@/lib/serialization/workspace';
import { assignCampaignPorts, assignCampaignZone, campaignIdentifier, campaignPortCandidates, defaultFleetTemplate,
  parseCampaignPortAssignments, parseCampaignZoneAssignment, validWeeklyHours,
  type CampaignConfiguration, type CampaignDocument, type CampaignPortAssignments,
  type CampaignPreview, type CampaignStrategy, type CampaignZoneAssignment, type FleetTemplate } from '../../../../packages/contracts/guiers-campaign';
import { ecologySampleSteps } from '../../../../packages/contracts/guiers-coupled';
import { prepareEcology, randomWeights,
  type EcologyRequest, type EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import type { FishingCatalog } from '../../../../packages/contracts/guiers-fishing';
import type { EcologicalCatalogEntry, EcologicalTopology } from '../../../../packages/contracts/guiers-resolution';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import { parseGuiersPorts, serializeGuiersPorts, type GuiersPort } from '../../../../packages/contracts/guiers-ports';
import { reserveLimits, type FishingReserve } from '../../../../packages/contracts/guiers-reserves';
import { serializeMbaneScenario } from '../../../../packages/contracts/mbane-scenario-file';

export const mbaneResolutions = ['H-1000', 'H-500', 'H-250'] as const;
export const mbaneTabs = ['Biomasse du lac', 'Activités de pêche', 'Réserves', 'Ports', 'Revenus',
  'Simulation interactive', 'Scénarios enregistrés'] as const;
export type MbaneTab = typeof mbaneTabs[number];
export const mbaneTabLabel = (tab: MbaneTab) => tab === 'Biomasse du lac' ? 'Le lac' : tab;
export const mbaneStatuses = ['Brouillon', 'Validé', 'Simulé', 'Archivé'] as const;

export type MbaneSettings = {
  name: string; description: string; author: string; resolution: string; epoch: string; horizon: number;
  distribution: 'uniform' | 'random' | 'zone'; seed: number; zone: string[]; biomass: number;
  capacityMode: 'total' | 'density'; capacity: number; growth: number; diffusion: number; quantum: number;
  step: EcologyRequest['sampleStepDay']; beta: number; price: number; tripCost: number;
};
export type MbaneFleet = Pick<CampaignConfiguration, 'actors' | 'boats' | 'blockedEdges' | 'zones'> & {
  editedBoatIds?: string[];
  templateKey?: string;
  adaptive?: CampaignConfiguration['adaptive'];
};

export function mbaneFleetTemplateKey(template: FleetTemplate) {
  const { portAssignments: _ports, zoneAssignment: _zones, ...generation } = template;
  return JSON.stringify(generation);
}
export type MbaneResult = { kind: 'biomass' | 'fishing'; result: EcologyResult;
  campaignSha256?: string; nativeSha256?: string; runnerSha256?: string; assignments?: CampaignPreview['assignments'];
  campaignDocument?: CampaignDocument };
export type MbaneScenario = {
  schemaVersion: 1; id: string; updatedAt: string; status: typeof mbaneStatuses[number]; tab: MbaneTab;
  settings: MbaneSettings; template: FleetTemplate; strategy: CampaignStrategy; fleet?: MbaneFleet;
  ports: GuiersPort[]; reserves: FishingReserve[]; result?: MbaneResult; biomass?: MbaneResult; campaignKey?: string;
  campaignDocument?: CampaignDocument;
  interactiveId?: string; interactiveArchive?: unknown; interactiveFishing: boolean; interactiveSequence?: number;
};

export const initialSettings: MbaneSettings = {
  name: 'Scénario de Mbane', description: '', author: '', resolution: 'H-1000', epoch: '2026-12-08', horizon: 7,
  distribution: 'uniform', seed: 42, zone: [], biomass: 100_000, capacityMode: 'density', capacity: 800,
  growth: .1, diffusion: .05, quantum: .001, step: 1, beta: .05, price: 1500, tripCost: 1000,
};
export const mbaneTemplate: FleetTemplate = { ...defaultFleetTemplate, boatCount: 3, activeCount: 3, ownerCount: 3, count: 2,
  duration: 'horizon',
  portAssignments: { boarding: { mode: 'common', site: 'X1' }, landing: { mode: 'common', site: '' } } };
export const mbaneStrategy: CampaignStrategy = { mode: 'fixed', geometryId: 'G1' };

export function mbaneEcologyKey(settings: MbaneSettings) {
  const { resolution, epoch, horizon, distribution, seed, zone, biomass, capacityMode, capacity, growth,
    diffusion, quantum, step, beta } = settings;
  return JSON.stringify([resolution, epoch, horizon, distribution, seed, [...zone].sort(), biomass,
    capacityMode, capacity, growth, diffusion, quantum, step, beta]);
}

export function getMbane<T>(path: `/api/${string}`, signal?: AbortSignal): Promise<T> {
  return requestApiJson(path, signal ? { signal } : undefined) as Promise<T>;
}
export function postMbane<T>(path: `/api/${string}`, body: unknown, signal: AbortSignal): Promise<T> {
  return requestApiJson(path, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal }) as Promise<T>;
}

export function ecologyRequest(settings: MbaneSettings, reference: EcologicalCatalogEntry, fishing = false): EcologyRequest {
  const { distribution: mode, seed, zone } = settings;
  if (mode === 'zone' && !zone.length) throw new Error('Sélectionnez au moins une cellule pour le tirage localisé.');
  const sorted = mode === 'zone' ? [...new Set(zone)].sort() : [];
  const distribution = mode === 'zone' ? {
    mode: 'manual' as const, weights: Object.fromEntries(randomWeights(seed, sorted.length).map((weight, i) => [sorted[i]!, weight])),
  } : mode === 'random' ? { mode, seed } : { mode };
  return {
    schemaVersion: 1, endDay: settings.horizon, sampleStepDay: settings.step, betaKmPerDay: settings.beta,
    reference: { id: reference.id, graphSha256: reference.graphSha256, quantumDensityKgKm2: settings.quantum,
      diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: settings.diffusion } },
    ecology: { profile: 'custom', biomassKg: settings.biomass, distribution,
      capacity: { mode: settings.capacityMode, value: settings.capacity }, growthPerDay: settings.growth, diffusionFactor: 1,
      mechanisms: { growth: true, diffusion: true, fishing } },
  };
}

export function initialBiomass(request: EcologyRequest, topology: EcologicalTopology, reference: EcologicalCatalogEntry) {
  return prepareEcology(request.ecology, topology.cells.map(cell => ({
    ...cell, initialBiomassKg: 0, position: { y: 0 },
  })), reference);
}

export function campaignConfiguration(settings: MbaneSettings, catalog: FishingCatalog, fleet: MbaneFleet,
  strategy: CampaignStrategy, ports: GuiersPort[], reserves: CampaignConfiguration['reserves'],
  portAssignments?: CampaignPortAssignments, zoneAssignment?: CampaignZoneAssignment): CampaignConfiguration {
  const portIds = new Set(fleet.boats.flatMap(boat => [boat.startSite, boat.returnSite,
    ...boat.cycles.flatMap(cycle => [cycle.boardingSite, cycle.waitingSite, cycle.landingSite])]));
  if (portAssignments) {
    for (const rule of Object.values(portAssignments)) {
      for (const id of campaignPortCandidates(rule)) portIds.add(id);
    }
  }
  return {
    schemaVersion: 1, id: 'atelier-mbane', name: settings.name.trim(), provenance: 'Atelier à Mbane',
    epoch: settings.epoch, endDay: settings.horizon, graphId: catalog.graphId,
    ecologicalGeometrySha256: catalog.ecologicalGeometrySha256, domainSha256: catalog.domainSha256,
    actors: fleet.actors, boats: fleet.boats, blockedEdges: fleet.blockedEdges, zones: fleet.zones,
    strategy, ports: ports.filter(port => portIds.has(port.id)), ...(reserves && { reserves }),
    ...(portAssignments && { portAssignments }), ...(zoneAssignment && { zoneAssignment }),
    ...(fleet.adaptive && { adaptive: { ...fleet.adaptive, fixedBoatIds: fleet.editedBoatIds ?? [] } }),
  };
}

export function regenerateMbaneFleet(generated: Pick<MbaneFleet, 'actors' | 'boats'>, previous: MbaneFleet | undefined,
  rules?: CampaignPortAssignments, zone?: CampaignZoneAssignment) {
  const old = previous?.boats ?? [];
  const edited = new Set(previous?.editedBoatIds);
  const preserved = old.filter(boat => boat.locked || edited.has(boat.id));
  const ids = new Set(preserved.map(boat => boat.id));
  if (old.slice(generated.boats.length).some(boat => ids.has(boat.id)))
    throw new Error('La réduction retirerait une pirogue modifiée ou verrouillée. Conservez son emplacement dans la flotte.');
  const equipmentIds = new Set(preserved.flatMap(boat => boat.equipment.map(gear => gear.id)));
  const actors = [...new Set([...generated.actors, ...preserved.map(boat => boat.ownerId)])];
  const allocate = (ids: Set<string>, preferred: string, prefix: string) => {
    let id = preferred;
    let index = 0;
    while (ids.has(id)) id = campaignIdentifier(prefix, index++);
    ids.add(id);
    return id;
  };
  const boats = generated.boats.map((boat, index) => {
    const before = old[index];
    if (before && (before.locked || edited.has(before.id))) return before;
    const id = allocate(ids, boat.id, 'P');
    const equipment = boat.equipment.map(gear => ({ ...gear, id: allocate(equipmentIds, gear.id, 'F') }));
    const next = { ...boat, id, equipment,
      ...(zone?.mode === 'personalized' && before?.zoneId ? { zoneId: before.zoneId } : {}),
      startSite: rules?.boarding.mode === 'personalized' && before ? before.startSite : boat.startSite,
      returnSite: rules?.landing.mode === 'personalized' && before ? before.returnSite : boat.returnSite,
      cycles: boat.cycles.map(cycle => ({ ...cycle, equipmentId: equipment[boat.equipment.findIndex(gear => gear.id === cycle.equipmentId)]!.id })),
    };
    const withPorts = rules ? assignCampaignPorts(next, rules) : next;
    return zone ? assignCampaignZone(withPorts, zone) : withPorts;
  });
  return { actors, boats };
}

export function fleetResult(run: { result: EcologyResult; campaignSha256: string; nativeSha256: string; runnerSha256: string },
  preview: CampaignPreview): MbaneResult {
  const { result, campaignSha256, nativeSha256, runnerSha256 } = run;
  if (campaignSha256 !== preview.document.sha256 || nativeSha256 !== preview.native.sha256)
    throw new Error('Le résultat ne correspond pas au programme validé.');
  return { kind: 'fishing', result, campaignSha256, nativeSha256, runnerSha256, assignments: preview.assignments,
    ...(preview.document.resolution && { campaignDocument: preview.document }) };
}

export type MapCollection = { features: { id?: string; properties: { node_id?: string }; geometry: GuiersReference['cells'][number]['geometry'] }[] };

export function restoreCampaign(document: CampaignDocument) {
  const { actors, boats, blockedEdges, zones, strategy, ports, reserves, endDay, epoch, portAssignments, zoneAssignment, adaptive } = document.configuration;
  return { fleet: { actors, boats, blockedEdges, zones, adaptive, editedBoatIds: adaptive ? adaptive.fixedBoatIds ?? [] : boats.map(boat => boat.id) },
    strategy, ports: ports ?? [], reserves: reserves?.reserves ?? [],
    endDay, epoch, portAssignments, zoneAssignment };
}

const collection = 'scenarios';
async function scenarioStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('irritator-mbane', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(collection, { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(collection, mode);
      const request = operation(transaction.objectStore(collection));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('Stockage de scénario interrompu.'));
    });
  } finally { db.close(); }
}

export function listMbane() { return scenarioStore<MbaneScenario[]>('readonly', store => store.getAll()); }
export function saveMbane(row: MbaneScenario) { return scenarioStore('readwrite', store => store.put(row)); }
export function deleteMbane(id: string) { return scenarioStore('readwrite', store => store.delete(id)); }

export function exportMbane(row: MbaneScenario) {
  const filename = row.settings.name.trim().replace(/[^\p{L}\p{N}-]+/gu, '-') || 'scenario';
  downloadFile(serializeMbaneScenario(row), `${filename}.mbane.json`);
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseMbane(value: unknown): MbaneScenario {
  const fail = () => { throw new Error('Fichier de scénario Mbane invalide ou incompatible.'); };
  if (!record(value) || value.format !== 'irritator-atelier-mbane' || !record(value.scenario)) return fail();
  const row = value.scenario;
  if (row.schemaVersion !== 1 || !record(row.settings) || !record(row.template) || !record(row.strategy) ||
      !mbaneTabs.some(tab => tab === row.tab) || !mbaneStatuses.some(status => status === row.status) ||
      typeof row.updatedAt !== 'string' || !Number.isFinite(Date.parse(row.updatedAt)) ||
      typeof row.interactiveFishing !== 'boolean' || !Array.isArray(row.ports) || !Array.isArray(row.reserves)) return fail();
  const { settings, template, strategy } = row;
  if (Object.entries(initialSettings).some(([key, fallback]) =>
    Array.isArray(fallback) ? !Array.isArray(settings[key]) : typeof fallback !== typeof settings[key]) ||
      typeof settings.name !== 'string' || !settings.name.trim() || settings.name.length > 100 ||
      !mbaneResolutions.some(id => id === settings.resolution) ||
      !['random', 'uniform', 'zone'].some(mode => mode === settings.distribution) ||
      !['total', 'density'].some(mode => mode === settings.capacityMode) ||
      !ecologySampleSteps.some(step => step === settings.step) ||
      !(settings.zone as unknown[]).every(id => typeof id === 'string') ||
      Object.keys(initialSettings).some(key => typeof settings[key] === 'number' && !Number.isFinite(settings[key]))) return fail();
  parseGuiersPorts(serializeGuiersPorts(row.ports));
  if (!Array.isArray(template.startSites) || !template.startSites.every(id => typeof id === 'string') ||
      !Array.isArray(template.calendar) || !Array.isArray(template.haulHours) ||
      !['fixed', 'regular', 'calendar', 'rest', 'weekly'].some(mode => mode === template.frequency) ||
      (template.duration !== undefined && template.duration !== 'fixed' && template.duration !== 'horizon') ||
      (template.frequency === 'weekly' && template.duration !== 'horizon') ||
      (template.weeklyHours !== undefined && (!Array.isArray(template.weeklyHours) || !validWeeklyHours(template.weeklyHours))) ||
      (template.missed !== undefined && template.missed !== 'cancel' && template.missed !== 'postpone') ||
      (template.destinations !== undefined && template.destinations !== 'stable' && template.destinations !== 'vary') ||
      !['fixed', 'manual', 'random', 'balanced', 'weighted', 'spatial'].some(mode => mode === strategy.mode) ||
      (row.campaignKey !== undefined && typeof row.campaignKey !== 'string')) return fail();
  if (template.portAssignments !== undefined) parseCampaignPortAssignments(template.portAssignments);
  if (template.zoneAssignment !== undefined) parseCampaignZoneAssignment(template.zoneAssignment);
  if (row.reserves.length > reserveLimits.count || row.reserves.some(item => !record(item) ||
    typeof item.id !== 'string' || typeof item.name !== 'string' || !Array.isArray(item.cellIds) ||
    item.cellIds.some(id => typeof id !== 'string') || typeof item.startDay !== 'number' ||
    (item.endDay !== null && typeof item.endDay !== 'number') ||
    !['fishing', 'fishing-and-navigation'].some(rule => rule === item.policy) ||
    !['diagonal', 'crosshatch'].some(pattern => pattern === item.pattern))) return fail();
  if (row.fleet !== undefined && (!record(row.fleet) || !Array.isArray(row.fleet.actors) ||
    !Array.isArray(row.fleet.boats) || !Array.isArray(row.fleet.blockedEdges) ||
    (row.fleet.editedBoatIds !== undefined && (!Array.isArray(row.fleet.editedBoatIds) ||
      row.fleet.editedBoatIds.some(id => typeof id !== 'string'))) ||
    (row.fleet.templateKey !== undefined && typeof row.fleet.templateKey !== 'string') ||
    row.fleet.boats.some(boat => !record(boat) || !Array.isArray(boat.equipment) || !Array.isArray(boat.cycles)))) return fail();
  if (row.interactiveId !== undefined && (typeof row.interactiveId !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(row.interactiveId) ||
      !Number.isSafeInteger(row.interactiveSequence) || Number(row.interactiveSequence) < 1)) return fail();
  for (const [entry, kind] of [[row.result, 'fishing'], [row.biomass, 'biomass']] as const) {
    if (entry === undefined) continue;
    if (!record(entry) || entry.kind !== kind || !record(entry.result) || entry.result.kind !== 'guiers-ecology') return fail();
    const result = entry.result;
    if (!record(result.configuration) || !record(result.configuration.reference) ||
        result.configuration.reference.id !== settings.resolution ||
        !record(result.series) || !Array.isArray(result.series.dates) || !result.series.dates.length ||
        !Array.isArray(result.series.cells) || !Array.isArray(result.series.mass) ||
        !record(result.initialState) || !record(result.diagnostics) || !Array.isArray(result.cells) || !record(result.activity) ||
        !Array.isArray(result.activity.boats) || !Array.isArray(result.activity.nets)) return fail();
  }
  return row as unknown as MbaneScenario;
}
