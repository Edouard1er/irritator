import { createHash, randomUUID } from 'node:crypto';
import {
  campaignIdentifier, campaignQuotas, campaignRandomAlgorithm, canonicalCampaignJson,
  type CampaignAssignment, type CampaignBoat, type CampaignConfiguration, type CampaignCycle, type CampaignDocument,
  type CampaignPreview, type CampaignStrategy, type CampaignTarget,
} from '../../../../packages/contracts/guiers-campaign.js';
import { fishingLimits, type FishingBoat, type FishingNet, type FishingTrip } from '../../../../packages/contracts/guiers-fishing.js';
import { ApiError } from '../../../../packages/contracts/index.js';
import { parseCoupledRequest, planCoupled } from './guiers-coupled.js';
import { parseEcologyRequest, planEcology } from './guiers-ecology.js';
import { fishingCatalog, parseFishingRequest, planFishing } from './guiers-fishing.js';
import { mobilityRouter, navigationGraph } from './guiers-mobility.js';
import { parseReserves, ReserveManager, ReservePlanError } from './guiers-reserves.js';
import { checkGuiersBudget, guiersBudget } from './guiers-budget.js';
import { isExperimentalReserve } from '../../../../packages/contracts/guiers-reserves.js';

const geometries = new Map(fishingCatalog.geometries.map(geometry => [geometry.id, geometry]));
const sites = new Set(fishingCatalog.sites.map(site => site.id));
const edges = new Set(navigationGraph.edges.map(edge => edge.id));
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const invalid = (message: string): never => { throw new ApiError('INVALID_MODEL', message, 400); };
const impossible = (message: string): never => { throw new ApiError('INVALID_FISHING_PLAN', message, 422); };

function object(value: unknown, fields?: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (fields && Object.keys(value).some(key => !fields.includes(key)))) return invalid('Objet ou champ de campagne invalide.');
  return value as Record<string, unknown>;
}

function array(value: unknown, max: number, label: string) {
  if (!Array.isArray(value) || value.length > max) return invalid(`${label} · maximum ${max}.`);
  return value as unknown[];
}

function identifier(value: unknown, label: string) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(value)) return invalid(`${label} · identifiant invalide.`);
  return value;
}

function unique(ids: string[], label: string) {
  if (new Set(ids).size !== ids.length) invalid(`${label} · identifiants répétés.`);
  return ids;
}

function known(value: unknown, values: { has(id: string): boolean }, label: string) {
  const id = identifier(value, label);
  if (!values.has(id)) invalid(`${label} · ${id} est inconnu.`);
  return id;
}

function number(value: unknown, min: number, max: number, label: string, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max ||
      (integer && !Number.isInteger(value))) return invalid(`${label} · valeur hors limites [${min}, ${max}].`);
  return value;
}

function label(value: unknown, name: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) return invalid(`${name} · 1 à 200 caractères attendus.`);
  return value.trim();
}

function strategyFrom(value: unknown): CampaignStrategy {
  const { mode } = object(value);
  if (mode === 'manual') { object(value, ['mode']); return { mode }; }
  if (mode === 'fixed') return { mode, geometryId: known(object(value, ['mode', 'geometryId']).geometryId, geometries, 'Géométrie') };
  if (mode === 'random' || mode === 'balanced') {
    const row = object(value, mode === 'random' ? ['mode', 'candidates', 'seed'] : ['mode', 'candidates']);
    const candidates = unique(array(row.candidates, geometries.size, 'Candidats')
      .map(id => known(id, geometries, 'Géométrie')), 'Géométries').sort(compare);
    if (!candidates.length) invalid('Choisissez au moins une géométrie candidate.');
    return mode === 'random' ? { mode, candidates, seed: number(row.seed, 0, 0xffffffff, 'Graine', true) } : { mode, candidates };
  }
  if (mode === 'weighted') {
    const { unit, weights } = object(value, ['mode', 'unit', 'weights']);
    if (unit !== 'percent' && unit !== 'count') return invalid('Choisissez des pourcentages ou des effectifs.');
    const entries = Object.entries(object(weights));
    if (!entries.length || entries.length > geometries.size) return invalid('Répartition spatiale vide ou hors limites.');
    return { mode, unit, weights: Object.fromEntries(entries.map(([id, weight]) => [known(id, geometries, 'Géométrie'),
      number(weight, 0, unit === 'percent' ? 100 : guiersBudget.campaignCycles, 'Quota', unit === 'count')])) };
  }
  return invalid('Stratégie spatiale inconnue.');
}

export function parseCampaignConfiguration(value: unknown): CampaignConfiguration {
  const row = object(value, ['schemaVersion', 'id', 'name', 'provenance', 'epoch', 'endDay', 'graphId',
    'ecologicalGeometrySha256', 'domainSha256', 'blockedEdges', 'reserves', 'actors', 'boats', 'strategy']);
  const { graphId, ecologicalGeometrySha256, domainSha256, epoch } = row;
  if (row.schemaVersion !== 1 || graphId !== fishingCatalog.graphId ||
      ecologicalGeometrySha256 !== fishingCatalog.ecologicalGeometrySha256 || domainSha256 !== fishingCatalog.domainSha256)
    return invalid('Version ou référentiels de campagne incompatibles.');
  if (typeof epoch !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(epoch) || !Number.isFinite(Date.parse(epoch)) ||
      new Date(epoch).toISOString().slice(0, 10) !== epoch) return invalid('Date de référence invalide.');
  const endDay = number(row.endDay, 1e-6, guiersBudget.endDay, 'Horizon (j)');
  const actors = unique(array(row.actors, guiersBudget.campaignBoats, 'Pêcheurs').map(id => identifier(id, 'Pêcheur')), 'Pêcheurs').sort(compare);
  const owners = new Set(actors);
  let cycleCount = 0;
  let equipmentCount = 0;
  const equipmentIds: string[] = [];
  const boats = array(row.boats, guiersBudget.campaignBoats, 'Pirogues').map((value): CampaignBoat => {
    const row = object(value, ['id', 'ownerId', 'startSite', 'returnSite', 'speedKmh', 'equipment', 'cycles']);
    const id = identifier(row.id, 'Pirogue');
    const equipment = array(row.equipment, guiersBudget.campaignEquipment - equipmentCount, 'Équipements').map(value => {
      const item = object(value, ['id', 'lengthKm', 'meshMm']);
      const equipmentId = identifier(item.id, 'Filet physique');
      equipmentIds.push(equipmentId);
      return { id: equipmentId, lengthKm: number(item.lengthKm, 1e-9, 100, 'Longueur (km)'),
        ...(item.meshMm !== undefined ? { meshMm: number(item.meshMm, 1e-6, 10000, 'Maille (mm)') } : {}) };
    }).sort((a, b) => compare(a.id, b.id));
    equipmentCount += equipment.length;
    const gears = new Set(equipment.map(item => item.id));
    const cycles = array(row.cycles, guiersBudget.campaignCycles - cycleCount, 'Cycles').map((value, index): CampaignCycle => {
      const item = object(value, ['id', 'equipmentId', 'departure', 'immersionHours', 'haulHours', 'stayAtSite', 'geometryId']);
      const cycleId = identifier(item.id, 'Cycle');
      const timing = object(item.departure, ['startHour', 'restHours']);
      if (Object.keys(timing).length !== 1 || typeof item.stayAtSite !== 'boolean')
        return invalid(`${id} · ${cycleId} · horaire ou type de retour invalide.`);
      if (index === 0 && timing.restHours !== undefined) invalid(`${id} · le premier cycle doit avoir une date de départ.`);
      const immersionHours = number(item.immersionHours, 1e-8, guiersBudget.endDay * 24, 'Immersion (h)');
      const haulHours = array(item.haulHours, guiersBudget.operations - 2, 'Relèves').map(value => number(value, 1e-8, immersionHours, 'Relève (h)'));
      if (haulHours.some((hour, i) => hour >= immersionHours || (i > 0 && hour <= haulHours[i - 1]!)))
        invalid(`${id} · ${cycleId} · relèves strictement croissantes avant le retrait.`);
      return { id: cycleId, equipmentId: known(item.equipmentId, gears, 'Filet disponible'), immersionHours, haulHours,
        stayAtSite: item.stayAtSite, departure: Object.hasOwn(timing, 'startHour')
          ? { startHour: number(timing.startHour, 0, guiersBudget.endDay * 24, 'Heure de départ') }
          : { restHours: number(timing.restHours, 0, guiersBudget.endDay * 24, 'Repos (h)') },
        ...(item.geometryId !== undefined ? { geometryId: known(item.geometryId, geometries, 'Géométrie') } : {}) };
    });
    cycleCount += cycles.length;
    unique(cycles.map(cycle => cycle.id), `Cycles de ${id}`);
    return { id, ownerId: known(row.ownerId, owners, 'Pêcheur propriétaire'), equipment, cycles,
      startSite: known(row.startSite, sites, 'Port de départ'), returnSite: known(row.returnSite, sites, 'Port de retour'),
      speedKmh: number(row.speedKmh, 0.01, 100, 'Vitesse (km/h)') };
  }).sort((a, b) => compare(a.id, b.id));
  unique(equipmentIds, 'Filets physiques');
  unique(boats.map(boat => boat.id), 'Pirogues');
  if (!boats.length) invalid('Au moins une pirogue est attendue.');
  const reserves = parseReserves(row.reserves);
  return { schemaVersion: 1, id: identifier(row.id, 'Campagne'), name: label(row.name, 'Nom'),
    provenance: label(row.provenance, 'Provenance'), epoch, endDay, graphId, ecologicalGeometrySha256, domainSha256,
    blockedEdges: unique(array(row.blockedEdges, edges.size, 'Passages bloqués')
      .map(edge => known(edge, edges, 'Passage bloqué')), 'Passages bloqués').sort(compare),
    ...(reserves ? { reserves: { ...reserves, reserves: [...reserves.reserves].sort((a, b) => compare(a.id, b.id)) } } : {}),
    actors, boats, strategy: strategyFrom(row.strategy) };
}

function documentFor(configuration: CampaignConfiguration): CampaignDocument {
  return { format: 'guiers-campaign', schemaVersion: 1, configuration, sha256: hash(canonicalCampaignJson(configuration)) };
}

export function exportCampaign(value: unknown) {
  return documentFor(parseCampaignConfiguration(value));
}

export function importCampaign(value: unknown) {
  const row = object(value, ['format', 'schemaVersion', 'sha256', 'configuration']);
  if (row.format !== 'guiers-campaign' || row.schemaVersion !== 1) return invalid('Format ou version de campagne incompatible.');
  const document = documentFor(parseCampaignConfiguration(row.configuration));
  if (document.sha256 !== row.sha256) return invalid('Empreinte de campagne incohérente.');
  return document;
}

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ seed >>> 15, seed | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function buildProgram(configuration: CampaignConfiguration) {
  const { endDay, graphId, boats, blockedEdges, strategy, reserves } = configuration;
  const cycles = boats.flatMap(boat => boat.cycles);
  const tripsCount = cycles.reduce((sum, cycle) => sum + 2 + cycle.haulHours.length, 0);
  checkGuiersBudget('pirogues', boats.length, guiersBudget.boats, 'GUIERS_BOATS');
  checkGuiersBudget('instances natives de filet', cycles.length, guiersBudget.nets, 'GUIERS_NETS');
  checkGuiersBudget('trajets', tripsCount, guiersBudget.operations, 'GUIERS_OPERATIONS');
  checkGuiersBudget('départs et instances de filet', tripsCount + cycles.length, guiersBudget.navigationModels, 'GUIERS_NAVIGATION_MODELS');
  const base = { schemaVersion: 1 as const, graphId, endDay, blockedEdges, ...(reserves ? { reserves } : {}) };
  const router = mobilityRouter(navigationGraph, blockedEdges);
  const restrictions = reserves && new ReserveManager(reserves, navigationGraph, endDay);
  const options = strategy.mode === 'fixed' ? [strategy.geometryId] : strategy.mode === 'manual' ? [] :
    strategy.mode === 'weighted' ? Object.keys(strategy.weights).filter(id => strategy.weights[id]! > 0).sort(compare) : strategy.candidates;
  let quotas: Record<string, number> | undefined;
  try { quotas = campaignQuotas(strategy, cycles.filter(cycle => !cycle.geometryId).length); }
  catch (error) { invalid((error as Error).message); }
  const remaining = quotas && { ...quotas };
  const random = seeded(strategy.mode === 'random' ? strategy.seed : 0);
  const nets: FishingNet[] = [];
  const assignments: CampaignAssignment[] = [];
  const programs: FishingBoat[] = [];
  let routingMs = 0;
  for (const boat of boats) {
    const trips: FishingTrip[] = [];
    const program = { id: boat.id, ownerId: boat.ownerId, initialSite: boat.startSite, trips };
    let site = boat.startSite;
    let availableDay = 0;
    for (const [cycleIndex, cycle] of boat.cycles.entries()) {
      const context = `${boat.id} · ${cycle.id}`;
      const gear = boat.equipment.find(item => item.id === cycle.equipmentId)!;
      const { departure } = cycle;
      const startDay = 'startHour' in departure ? departure.startHour / 24 : availableDay + departure.restHours / 24;
      if (startDay < availableDay) impossible(`${context} · départ avant le retrait et le retour du cycle précédent (pirogue et filet indisponibles).`);
      if (startDay >= endDay) impossible(`${context} · départ hors horizon.`);
      const ids = cycle.geometryId ? [cycle.geometryId] : options;
      if (!ids.length) invalid(`${context} · choisissez une géométrie manuelle.`);
      const failures: ApiError[] = [];
      const candidates = ids.flatMap(geometryId => {
        const geometry = geometries.get(geometryId)!;
        if (!geometry.portions.some(portion => portion.cellId && portion.lengthKm > 0)) return [];
        if (Math.abs(geometry.lengthKm - gear.lengthKm) * 1000 > fishingLimits.lengthToleranceM) return [];
        const net: FishingNet = { id: campaignIdentifier('N', nets.length), boatId: boat.id, geometryId,
          declaredLengthKm: gear.lengthKm, desiredImmersionHours: cycle.immersionHours,
          ...(gear.meshMm !== undefined ? { meshMm: gear.meshMm } : {}) };
        const makeTrip = (operation: FishingTrip['operation'], timing: FishingTrip['timing'], index: number): FishingTrip => ({
          id: `${net.id}-O${index + 1}`, netId: net.id, operation, timing, speedKmh: boat.speedKmh,
          destination: geometry.siteId, origin: operation !== 'deploy' && cycle.stayAtSite ? geometry.siteId : site,
          roundTrip: !cycle.stayAtSite || operation === 'remove',
          ...(operation === 'remove' ? { returnSite: boat.returnSite } : {}),
        });
        const operations = [makeTrip('deploy', { startDay }, 0), ...cycle.haulHours.map((hour, index) =>
          makeTrip('haul', { afterDeployHours: hour }, index + 1)),
        makeTrip('remove', { afterDeployHours: cycle.immersionHours }, cycle.haulHours.length + 1)];
        const began = performance.now();
        try {
          const plan = planFishing({ ...base, boats: [{ ...program, initialSite: site, trips: operations }], nets: [net] },
            navigationGraph, fishingCatalog, { router, ...(restrictions ? { reserves: restrictions } : {}),
              availableDay, finalCycle: cycleIndex === boat.cycles.length - 1 });
          return [{ geometry, net, operations, schedule: plan.schedule, compliance: plan.compliance }];
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
          failures.push(error);
          return [];
        } finally { routingMs += performance.now() - began; }
      });
      if (!candidates.length) {
        const error = failures[0];
        if (ids.length === 1 && error instanceof ReservePlanError) throw error;
        return impossible(`${context} · aucune destination admissible pour ce cycle. ${error?.message ?? 'Longueur ou intersection écologique incompatible avec le catalogue.'}`);
      }
      let selected = candidates[0]!;
      if (!cycle.geometryId && strategy.mode === 'random') selected = candidates[Math.floor(random() * candidates.length)]!;
      if (!cycle.geometryId && remaining) {
        const ranked = candidates.filter(candidate => remaining[candidate.geometry.id]! > 0).sort((a, b) =>
          remaining[b.geometry.id]! - remaining[a.geometry.id]! || compare(a.geometry.id, b.geometry.id));
        if (!ranked.length) return impossible(`${context} · aucun quota restant parmi les destinations admissibles. Modifiez la répartition ou les cycles.`);
        selected = ranked[0]!;
        remaining[selected.geometry.id] = remaining[selected.geometry.id]! - 1;
      }
      const { net, geometry, operations, schedule, compliance } = selected;
      availableDay = schedule.at(-1)!.finishDay;
      site = boat.returnSite;
      nets.push(net);
      trips.push(...operations);
      assignments.push({ boatId: boat.id, cycleId: cycle.id, equipmentId: cycle.equipmentId, nativeNetId: net.id,
        geometryId: geometry.id, zoneId: geometry.zoneId, candidates: candidates.map(candidate => candidate.geometry.id),
        requestedDeparture: departure, plannedEffortKmHours: gear.lengthKm * cycle.immersionHours,
        ...(compliance ? { compliance } : {}),
        operations: schedule.map((row, index) => ({ ...row, kind: operations[index]!.operation })) });
    }
    programs.push(program);
  }
  const program = parseFishingRequest({ ...base, boats: programs, nets });
  const fishing = planFishing(program);
  return { program, fishing, assignments, quotas, routingMs: routingMs + fishing.preparationMs };
}

export type PreparedCampaign = {
  preview: CampaignPreview;
  simulation: { mode: 'fishing'; plan: ReturnType<typeof planFishing> } |
    { mode: 'coupled' | 'ecology'; plan: ReturnType<typeof planCoupled> };
};

export function prepareCampaign(value: unknown): PreparedCampaign {
  const began = performance.now();
  const { configuration, target } = object(value, ['configuration', 'target']);
  const document = documentFor(parseCampaignConfiguration(configuration));
  const { mode } = object(target);
  if (mode !== 'fishing' && mode !== 'coupled' && mode !== 'ecology') return invalid('Parcours de campagne inconnu.');
  const ecologicalHorizon = Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay);
  if (mode === 'ecology' && (document.configuration.endDay < 0.1 || document.configuration.endDay > ecologicalHorizon))
    throw new ApiError('NUMERICAL_DOMAIN', `Horizon écologique interactif de 0,1 à ${ecologicalHorizon} j. L’extension nécessite une qualification numérique.`, 422);
  const { program, fishing, assignments, quotas, routingMs } = buildProgram(document.configuration);
  let settings: CampaignTarget;
  let simulation: PreparedCampaign['simulation'];
  if (mode === 'fishing') {
    object(target, ['mode']);
    settings = { mode };
    simulation = { mode, plan: fishing };
  } else if (mode === 'coupled') {
    const { betaKmPerDay, sampleStepDay } = object(target, ['mode', 'betaKmPerDay', 'sampleStepDay']);
    const request = parseCoupledRequest({ schemaVersion: 1, program, nativeRecovery: true, betaKmPerDay, sampleStepDay });
    settings = { mode, betaKmPerDay: request.betaKmPerDay, sampleStepDay: request.sampleStepDay };
    simulation = { mode, plan: planCoupled(request, undefined, fishing) };
  } else {
    const { betaKmPerDay, sampleStepDay, ecology, reference } = object(target, ['mode', 'betaKmPerDay', 'sampleStepDay', 'ecology', 'reference']);
    const request = parseEcologyRequest({ schemaVersion: 1, endDay: program.endDay, program, ecology, betaKmPerDay, sampleStepDay, reference });
    settings = { mode, betaKmPerDay: request.betaKmPerDay, sampleStepDay: request.sampleStepDay, ecology: request.ecology,
      ...(request.reference ? { reference: request.reference } : {}) };
    simulation = { mode, plan: planEcology(request, fishing) };
  }
  const payload = simulation.plan.nativeRequest;
  const command = mode === 'fishing' ? '--guiers-fishing' : '--guiers-coupled';
  const serialized = JSON.stringify(payload);
  const { boats, actors, strategy } = document.configuration;
  const navigationModels = fishing.mobility.count + program.nets.length;
  const estimatedNativeModels = simulation.mode === 'fishing' ? navigationModels : (() => {
    const { ecology } = simulation.plan.nativeRequest;
    const biological = ecology.cells.length * (simulation.plan.growthPerDay > 0 ? 13 : 3) +
      5 * ecology.edges.length + 7 * ecology.shares.length;
    const recovery = ecology.recovery ? ecology.recovery.boatCount + 5 * program.nets.length + 2 * ecology.shares.length : 0;
    return navigationModels + biological + recovery + simulation.plan.pressureModels;
  })();
  const resources = { boats: boats.length, activeBoats: boats.filter(boat => boat.cycles.length).length, actors: actors.length,
    equipment: boats.reduce((sum, boat) => sum + boat.equipment.length, 0), nets: program.nets.length,
    cycles: assignments.length, deploy: assignments.length, remove: assignments.length,
    haul: fishing.operations.length - 2 * assignments.length, trips: fishing.operations.length,
    stages: fishing.mobility.count - fishing.operations.length,
    distanceKm: fishing.schedule.reduce((sum, operation) => sum + operation.distanceKm, 0),
    contributions: simulation.mode === 'fishing' ? 0 : simulation.plan.nativeRequest.ecology.shares.length,
    nativeBytes: Buffer.byteLength(serialized), configurationBytes: Buffer.byteLength(JSON.stringify(document)),
    estimatedObservationValues: simulation.mode === 'fishing' ? 0 : simulation.plan.estimatedObservationValues,
    maximumObservationDates: simulation.mode === 'fishing' ? 0 : simulation.plan.maximumObservationDates,
    plannedObservationDates: simulation.mode === 'fishing' ? 0 : simulation.plan.plannedObservationDates,
    estimatedNativeModels,
    plannedEffortKmHours: assignments.reduce((sum, row) => sum + row.plannedEffortKmHours, 0),
    routingMs, planningMs: performance.now() - began };
  const assignmentAlgorithm = strategy.mode === 'random' ? campaignRandomAlgorithm : quotas ? 'largest-remainder-v1' : strategy.mode;
  return { simulation, preview: { token: randomUUID(), document, target: settings, program,
    native: { command, payload, sha256: hash(serialized) }, assignmentAlgorithm, assignments, ...(quotas ? { quotas } : {}), resources } };
}

export function preparePressureVariant(original: PreparedCampaign, coefficient: unknown) {
  if (coefficient !== null && (typeof coefficient !== 'number' || !Number.isFinite(coefficient) || coefficient < 0 || coefficient > 1))
    return invalid('Coefficient de pression hors de l’intervalle [0, 1].');
  const { target, document, program } = original.preview;
  const { reserves, ...configuration } = document.configuration;
  const reserve = reserves?.reserves[0];
  if (target.mode === 'fishing' || reserves?.reserves.length !== 1 || !reserve || reserve.policy !== 'fishing' || !isExperimentalReserve(reserve))
    return invalid('La comparaison nécessite un parcours couplé et une réserve expérimentale interdisant seulement la pêche.');
  const variant = prepareCampaign({ configuration: coefficient === null ? configuration : {
    ...configuration, reserves: { ...reserves, reserves: [{ ...reserve, application: { mode: 'residual-pressure', coefficient } }] },
  }, target });
  const { reserves: _original, ...nominal } = program;
  const { reserves: _variant, ...candidate } = variant.preview.program;
  if (canonicalCampaignJson(nominal) !== canonicalCampaignJson(candidate) || variant.simulation.mode === 'fishing' ||
      original.simulation.mode === 'fishing' ||
      JSON.stringify(original.simulation.plan.nativeRequest.trips) !== JSON.stringify(variant.simulation.plan.nativeRequest.trips))
    throw new Error('Le programme nominal ou la navigation ont changé dans la comparaison contrôlée.');
  return { variant, reserve, coefficient };
}
