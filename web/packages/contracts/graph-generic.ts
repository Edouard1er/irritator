export interface GenericPopulation {
  id: string;
  position: { x: number; y: number };
  initialBiomassKg: number;
  areaKm2: number;
  growthPerDay: number;
  capacityDensityKgKm2: number;
}

export interface GenericExchange {
  id: string;
  sourceId: string;
  targetId: string;
  conductanceKm2PerDay: number;
}

interface GraphTopology {
  kind: 'graph-generic';
  populations: GenericPopulation[];
  edges: GenericExchange[];
}

type TimeGrid = { beginDay: 0; endDay: number; sampleStepDay: 0.1 | 0.5 | 1 };

export interface GenericGraph extends GraphTopology {
  schemaVersion: 1;
  simulation: TimeGrid & { quantumKg: number };
  observationProfile: 'complete' | 'biomass';
}

export interface GenericGraphV2 extends GraphTopology {
  schemaVersion: 2;
  simulation: TimeGrid & { quantum: { unit: 'kg' | 'kg/km2'; value: number } };
  observationProfile: GenericGraph['observationProfile'] | 'spatial' | 'spatial-flux';
}

export type GenericGraphConfiguration = GenericGraph | GenericGraphV2;

export const genericGraphLimits = {
  populations: 100, edges: 300, bodyBytes: 128 * 1024, responseBytes: 24 * 1024 * 1024,
  webValues: 1_000_000, nativeCandidates: 12_000_000, nativeStepDay: 0.01,
} as const;
export const genericGraphV2Limits = {
  ...genericGraphLimits, populations: 449, edges: 679, bodyBytes: 192 * 1024,
  minAreaKm2: 0.000004, minDensityQuantumKgKm2: 0.001,
} as const;

const cellOutputs = [['B', 'B'], ['density', 'density'], ['K', 'K'], ['degree', 'degree'],
  ['growth', 'obs_growth'], ['diffusion', 'diffusion'], ['derivative', 'obs_derivative']] as const;
const edgeOutputs = [['flux', 'obs_flux'], ['reverse', 'reverse']] as const;

const profileOutputs = {
  biomass: { cells: cellOutputs.slice(0, 1), edges: [] },
  spatial: { cells: cellOutputs.slice(0, 2), edges: [] },
  'spatial-flux': { cells: cellOutputs.slice(0, 2), edges: edgeOutputs.slice(0, 1) },
  complete: { cells: cellOutputs, edges: edgeOutputs },
} as const;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Un objet JSON est attendu.');
  return value as Record<string, unknown>;
}

function fields(value: unknown, names: readonly string[]) {
  const row = record(value);
  if (Object.keys(row).length !== names.length || !names.every(name => Object.hasOwn(row, name)))
    throw new Error('Champs attendus : ' + names.join(', ') + '.');
  return row;
}

function scalar(value: unknown, min: number, max: number, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    throw new Error(name + ' doit être compris entre ' + min + ' et ' + max + '.');
  return value === 0 ? 0 : value;
}

function identifier(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,23}(?![\s\S])/.test(value))
    throw new Error('Identifiant invalide. Utilisez 1 à 24 lettres ASCII, chiffres, tirets ou tirets bas, en commençant par une lettre.');
  return value;
}

export function graphBudget(graph: GenericGraphConfiguration, datedFlux = false) {
  const outputs = profileOutputs[graph.observationProfile];
  const seriesCount = outputs.cells.length * graph.populations.length + outputs.edges.length * graph.edges.length;
  const frameCount = Math.round(graph.simulation.endDay / graph.simulation.sampleStepDay) + 1;
  const nativeFrames = datedFlux && graph.observationProfile === 'spatial-flux'
    ? frameCount : graph.simulation.endDay * 100 + 1;
  return { seriesCount, frameCount, webValues: frameCount * seriesCount,
    nativeCandidates: nativeFrames * seriesCount };
}

function parseGraph(value: unknown, version: 1): GenericGraph;
function parseGraph(value: unknown, version: 2, datedFlux: boolean): GenericGraphV2;
function parseGraph(value: unknown, version: 1 | 2, datedFlux = false): GenericGraphConfiguration {
  const graph = fields(value, ['schemaVersion', 'kind', 'simulation', 'observationProfile', 'populations', 'edges']);
  if (graph.schemaVersion !== version || graph.kind !== 'graph-generic')
    throw new Error('Version de graphe personnalisé inconnue.');
  const extended = version === 2;
  const limits = extended ? genericGraphV2Limits : genericGraphLimits;
  const parameters = fields(graph.simulation, ['beginDay', 'endDay', extended ? 'quantum' : 'quantumKg', 'sampleStepDay']);
  const endDay = scalar(parameters.endDay, 1, 1000, 'Horizon (j)');
  if (parameters.beginDay !== 0 || !Number.isInteger(endDay))
    throw new Error('La simulation commence au jour 0 et se termine à un jour entier.');
  const { sampleStepDay } = parameters;
  if (sampleStepDay !== 0.1 && sampleStepDay !== 0.5 && sampleStepDay !== 1)
    throw new Error('Le pas restitué doit valoir 0,1, 0,5 ou 1 jour.');
  const quantum = extended ? fields(parameters.quantum, ['unit', 'value']) : { unit: 'kg', value: parameters.quantumKg };
  const { unit } = quantum;
  if (unit !== 'kg' && unit !== 'kg/km2') throw new Error('Unité de quantum inconnue.');
  const quantumValue = scalar(quantum.value, unit === 'kg' ? 0.000001 : genericGraphV2Limits.minDensityQuantumKgKm2,
    10_000, 'Quantum (' + unit + ')');
  const { observationProfile } = graph;
  const legacyProfile = observationProfile === 'complete' || observationProfile === 'biomass';
  if (!legacyProfile && (!extended || (observationProfile !== 'spatial' && observationProfile !== 'spatial-flux')))
    throw new Error('Profil d’observation inconnu.');
  if (!Array.isArray(graph.populations) || !graph.populations.length || graph.populations.length > limits.populations ||
      !Array.isArray(graph.edges) || graph.edges.length > limits.edges)
    throw new Error(`Le graphe doit contenir 1 à ${limits.populations} populations et jusqu’à ${limits.edges} connexions.`);

  const ids = new Set<string>();
  const uniqueId = (value: unknown) => {
    const id = identifier(value);
    if (ids.has(id)) throw new Error('Identifiant en double : ' + id + '.');
    ids.add(id);
    return id;
  };
  const populations = graph.populations.map((value): GenericPopulation => {
    const row = fields(value, ['id', 'position', 'initialBiomassKg', 'areaKm2', 'growthPerDay', 'capacityDensityKgKm2']);
    const id = uniqueId(row.id);
    const pos = fields(row.position, ['x', 'y']);
    const areaKm2 = scalar(row.areaKm2, extended ? genericGraphV2Limits.minAreaKm2 : 0.01, 10_000, id + ' · A');
    const capacityDensityKgKm2 = scalar(row.capacityDensityKgKm2, 0.01, 100_000, id + ' · κ');
    const capacity = areaKm2 * capacityDensityKgKm2;
    const effectiveQuantum = unit === 'kg/km2' ? areaKm2 * quantumValue : quantumValue;
    if (!Number.isFinite(1 / areaKm2) || !Number.isFinite(capacity) || capacity <= 0 ||
        !Number.isFinite(effectiveQuantum) || effectiveQuantum <= 0 || effectiveQuantum > 10_000)
      throw new Error(id + ' · Gain de densité, capacité ou quantum dérivé invalide.');
    return { id, position: { x: scalar(pos.x, 0, 660, id + ' · X'), y: scalar(pos.y, 0, 450, id + ' · Y') },
      initialBiomassKg: scalar(row.initialBiomassKg, 0, 1_000_000, id + ' · B₀'),
      areaKm2,
      growthPerDay: scalar(row.growthPerDay, 0, 10, id + ' · r'),
      capacityDensityKgKm2 };
  });
  const populationIds = new Set(ids);
  const pairs = new Set<string>();
  const edges = graph.edges.map((value): GenericExchange => {
    const row = fields(value, ['id', 'sourceId', 'targetId', 'conductanceKm2PerDay']);
    const id = uniqueId(row.id);
    const [sourceId, targetId] = [identifier(row.sourceId), identifier(row.targetId)].sort() as [string, string];
    if (sourceId === targetId) throw new Error('Boucle sur une population : ' + id + '.');
    if (!populationIds.has(sourceId) || !populationIds.has(targetId))
      throw new Error('Population inconnue pour la connexion ' + id + '.');
    const pair = sourceId + '/' + targetId;
    if (pairs.has(pair)) throw new Error('Connexion en double entre ' + sourceId + ' et ' + targetId + '.');
    pairs.add(pair);
    return { id, sourceId, targetId, conductanceKm2PerDay: scalar(row.conductanceKm2PerDay, 0, 100, id + ' · G') };
  });
  const time = { beginDay: 0, endDay, sampleStepDay } as const;
  const parsed: GenericGraphConfiguration = extended
    ? { schemaVersion: 2, kind: 'graph-generic', simulation: { ...time, quantum: { unit, value: quantumValue } },
        observationProfile, populations, edges }
    : { schemaVersion: 1, kind: 'graph-generic', simulation: { beginDay: 0, endDay, quantumKg: quantumValue, sampleStepDay },
        observationProfile: observationProfile as GenericGraph['observationProfile'], populations, edges };
  const budget = graphBudget(parsed, datedFlux);
  if (budget.webValues > genericGraphLimits.webValues)
    throw new Error('La restitution dépasse 1 000 000 de valeurs. Réduisez l’horizon, augmentez le pas ou sélectionnez le profil Biomasse.');
  if (budget.nativeCandidates > genericGraphLimits.nativeCandidates)
    throw new Error('La collecte native dépasse 12 000 000 de valeurs potentielles. Réduisez l’horizon ou sélectionnez le profil Biomasse.');
  return parsed;
}

export function parseGenericGraph(value: unknown): GenericGraph {
  return parseGraph(value, 1);
}

export function parseGenericGraphV2(value: unknown, datedFlux = false): GenericGraphV2 {
  return parseGraph(value, 2, datedFlux);
}

export function componentCount(graph: GenericGraphConfiguration, positiveOnly: boolean) {
  const neighbors = new Map(graph.populations.map(({ id }) => [id, new Set<string>()]));
  for (const edge of graph.edges) {
    if (positiveOnly && !(edge.conductanceKm2PerDay > 0)) continue;
    neighbors.get(edge.sourceId)!.add(edge.targetId);
    neighbors.get(edge.targetId)!.add(edge.sourceId);
  }
  const reached = new Set<string>();
  let count = 0;
  for (const id of neighbors.keys()) {
    if (reached.has(id)) continue;
    ++count;
    const component = new Set([id]);
    for (const node of component) {
      reached.add(node);
      for (const neighbor of neighbors.get(node)!) component.add(neighbor);
    }
  }
  return count;
}

interface DatedObservationProvenance {
  biomass: 'qss-state-observer';
  density: 'qss3-density-gain';
  timeConvention: 'after-physical-closure-inclusive';
  qss3CoreSha256: string;
  physicalSteps: number;
  physicalTransitions: number;
  controlSteps: number;
  controlTransitions: number;
  replies: number;
  controlModelCount: number;
  controlCouplingCount: number;
  hydratedQuantumKg: Record<string, number>;
}

export type SpatialObservationProvenance = DatedObservationProvenance & (
  { profile: 'spatial' } | {
    profile: 'spatial-flux';
    flux: 'qss3-terminal-flux-gain';
    fluxUnit: 'kg/j';
    fluxReads: number;
  }
);

export interface GenericGraphResult<Graph extends GenericGraphConfiguration = GenericGraph> {
  schemaVersion: Graph['schemaVersion'];
  kind: 'graph-generic';
  status: 'completed';
  source: 'irritator-native';
  solver: 'QSS3';
  engineVersion: string;
  project: 'CustomGraph.pirt';
  nativeVariant: 'graph-6d-gain-observation';
  configuration: Graph;
  nativeInstances: Record<string, string>;
  densityGains: Record<string, number>;
  observations: Record<string, number[]>;
  observationSources: Record<string, string>;
  beginDay: 0;
  endDay: number;
  sampleStepDay: number;
  observationStepDay: number;
  observationProvenance?: SpatialObservationProvenance;
  frameCount: number;
  declaredModelCount: number;
  nativeModelCount: number;
  couplingCount: number;
  steps: number;
  rawCount: number;
  publicationCount: number;
  generationMs: number;
  loadMs: number;
  initializationMs: number;
  simulationMs: number;
  collectionMs: number;
  serializationMs: number;
}

export function parseGenericGraphResult<Graph extends GenericGraphConfiguration>(
  value: unknown, requested: Graph,
): GenericGraphResult<Graph> {
  const result = record(value);
  const { frameCount, seriesCount } = graphBudget(requested);
  const { endDay, sampleStepDay } = requested.simulation;
  const observations = record(result.observations);
  const observationSources = record(result.observationSources);
  const nativeInstances = record(result.nativeInstances);
  const gains = record(result.densityGains);
  const provenance = result.observationProvenance === undefined ? undefined : record(result.observationProvenance);
  const configuration = requested.schemaVersion === 1 ? parseGenericGraph(result.configuration)
    : parseGenericGraphV2(result.configuration, provenance?.profile === 'spatial-flux');
  const observationStep = provenance ? sampleStepDay : genericGraphLimits.nativeStepDay;
  if (result.schemaVersion !== requested.schemaVersion || result.kind !== 'graph-generic' || result.status !== 'completed' ||
      result.source !== 'irritator-native' || result.solver !== 'QSS3' || typeof result.engineVersion !== 'string' ||
      !result.engineVersion || result.project !== 'CustomGraph.pirt' || result.nativeVariant !== 'graph-6d-gain-observation' ||
      result.frameCount !== frameCount || result.endDay !== endDay || result.beginDay !== 0 ||
      result.sampleStepDay !== sampleStepDay || result.observationStepDay !== observationStep ||
      JSON.stringify(configuration) !== JSON.stringify(requested) ||
      Object.keys(observations).length !== seriesCount || Object.keys(observationSources).length !== seriesCount ||
      Object.keys(gains).length !== requested.populations.length ||
      Object.keys(nativeInstances).length !== requested.populations.length + requested.edges.length)
    throw new Error('Réponse Irritator incohérente.');

  for (const key of ['declaredModelCount', 'nativeModelCount', 'couplingCount', 'steps', 'rawCount', 'publicationCount'])
    if (!Number.isSafeInteger(result[key]) || (result[key] as number) < 0)
      throw new Error('Compteur Irritator invalide : ' + key);
  for (const key of ['generationMs', 'loadMs', 'initializationMs', 'simulationMs', 'collectionMs', 'serializationMs'])
    scalar(result[key], 0, Number.MAX_VALUE, key);

  if (provenance) {
    if (requested.schemaVersion !== 2 ||
        (requested.observationProfile !== 'spatial' && requested.observationProfile !== 'spatial-flux') ||
        provenance.profile !== requested.observationProfile || provenance.biomass !== 'qss-state-observer' ||
        provenance.density !== 'qss3-density-gain' || provenance.timeConvention !== 'after-physical-closure-inclusive' ||
        typeof provenance.qss3CoreSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(provenance.qss3CoreSha256))
      throw new Error('Provenance de l’observation native invalide.');
    for (const key of ['physicalSteps', 'physicalTransitions', 'controlSteps', 'controlTransitions', 'replies',
      'controlModelCount', 'controlCouplingCount'])
      if (!Number.isSafeInteger(provenance[key]) || (provenance[key] as number) < 0)
        throw new Error('Compteur d’observation native invalide : ' + key);
    if (result.steps !== Number(provenance.physicalSteps) + Number(provenance.controlSteps) ||
        provenance.replies !== frameCount * requested.populations.length ||
        result.rawCount !== 0 || result.publicationCount !== 0)
      throw new Error('Comptage de l’observation native incohérent.');
    if (provenance.profile === 'spatial-flux' &&
        (provenance.flux !== 'qss3-terminal-flux-gain' || provenance.fluxUnit !== 'kg/j' ||
        provenance.fluxReads !== frameCount * requested.edges.length))
      throw new Error('Provenance ou comptage des flux natifs invalide.');
    const quanta = record(provenance.hydratedQuantumKg);
    const { unit, value: quantum } = requested.simulation.quantum;
    if (Object.keys(quanta).length !== requested.populations.length ||
        requested.populations.some(({ id, areaKm2 }) =>
          !Object.hasOwn(quanta, id) || quanta[id] !== (unit === 'kg/km2' ? areaKm2 * quantum : quantum)))
      throw new Error('Quantum hydraté invalide.');
  }

  const checkSeries = (id: string, outputs: readonly (readonly [string, string])[]) => {
    const instance = 'root/' + id;
    if (!Object.hasOwn(nativeInstances, id) || nativeInstances[id] !== instance)
      throw new Error('Chemin natif invalide pour ' + id);
    for (const [name, source] of outputs) {
      const key = instance + '/' + name;
      const series = observations[key];
      if (observationSources[key] !== instance + '/' + source ||
          !Array.isArray(series) || series.length !== frameCount || !series.every(Number.isFinite) ||
          (provenance?.profile === 'spatial-flux' && (name === 'B' || name === 'density') && series.some(value => value < 0)))
        throw new Error('Série native invalide : ' + key);
    }
  };
  const outputs = profileOutputs[requested.observationProfile];
  for (const { id, areaKm2 } of requested.populations) {
    if (!Object.hasOwn(gains, id) || gains[id] !== 1 / areaKm2) throw new Error('Gain de densité invalide pour ' + id);
    checkSeries(id, outputs.cells);
  }
  for (const { id } of requested.edges) checkSeries(id, outputs.edges);
  return { ...(value as GenericGraphResult<Graph>), configuration: configuration as Graph };
}
