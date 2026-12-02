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

export interface GenericGraph {
  schemaVersion: 1;
  kind: 'graph-generic';
  simulation: { beginDay: 0; endDay: number; quantumKg: number; sampleStepDay: 0.1 | 0.5 | 1 };
  observationProfile: 'complete' | 'biomass';
  populations: GenericPopulation[];
  edges: GenericExchange[];
}

export const genericGraphLimits = {
  populations: 100, edges: 300, bodyBytes: 128 * 1024, responseBytes: 24 * 1024 * 1024,
  webValues: 1_000_000, nativeCandidates: 12_000_000, nativeStepDay: 0.01,
} as const;

const cellOutputs = [['B', 'B'], ['density', 'density'], ['K', 'K'], ['degree', 'degree'],
  ['growth', 'obs_growth'], ['diffusion', 'diffusion'], ['derivative', 'obs_derivative']] as const;
const edgeOutputs = [['flux', 'obs_flux'], ['reverse', 'reverse']] as const;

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

export function graphBudget(graph: GenericGraph) {
  const seriesCount = graph.observationProfile === 'complete'
    ? 7 * graph.populations.length + 2 * graph.edges.length : graph.populations.length;
  const frameCount = Math.round(graph.simulation.endDay / graph.simulation.sampleStepDay) + 1;
  return { seriesCount, frameCount, webValues: frameCount * seriesCount,
    nativeCandidates: (graph.simulation.endDay * 100 + 1) * seriesCount };
}

export function parseGenericGraph(value: unknown): GenericGraph {
  const graph = fields(value, ['schemaVersion', 'kind', 'simulation', 'observationProfile', 'populations', 'edges']);
  if (graph.schemaVersion !== 1 || graph.kind !== 'graph-generic')
    throw new Error('Version de graphe personnalisé inconnue.');
  const parameters = fields(graph.simulation, ['beginDay', 'endDay', 'quantumKg', 'sampleStepDay']);
  const endDay = scalar(parameters.endDay, 1, 1000, 'Horizon (j)');
  if (parameters.beginDay !== 0 || !Number.isInteger(endDay))
    throw new Error('La simulation commence au jour 0 et se termine à un jour entier.');
  const { sampleStepDay } = parameters;
  if (sampleStepDay !== 0.1 && sampleStepDay !== 0.5 && sampleStepDay !== 1)
    throw new Error('Le pas restitué doit valoir 0,1, 0,5 ou 1 jour.');
  const quantumKg = scalar(parameters.quantumKg, 0.000001, 10_000, 'Quantum (kg)');
  const { observationProfile } = graph;
  if (observationProfile !== 'complete' && observationProfile !== 'biomass')
    throw new Error('Profil d’observation inconnu.');
  if (!Array.isArray(graph.populations) || !graph.populations.length || graph.populations.length > genericGraphLimits.populations ||
      !Array.isArray(graph.edges) || graph.edges.length > genericGraphLimits.edges)
    throw new Error('Le graphe doit contenir 1 à 100 populations et jusqu’à 300 connexions.');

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
    return { id, position: { x: scalar(pos.x, 0, 660, id + ' · X'), y: scalar(pos.y, 0, 450, id + ' · Y') },
      initialBiomassKg: scalar(row.initialBiomassKg, 0, 1_000_000, id + ' · B₀'),
      areaKm2: scalar(row.areaKm2, 0.01, 10_000, id + ' · A'),
      growthPerDay: scalar(row.growthPerDay, 0, 10, id + ' · r'),
      capacityDensityKgKm2: scalar(row.capacityDensityKgKm2, 0.01, 100_000, id + ' · κ') };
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
  const parsed: GenericGraph = { schemaVersion: 1, kind: 'graph-generic',
    simulation: { beginDay: 0, endDay, quantumKg, sampleStepDay }, observationProfile, populations, edges };
  const budget = graphBudget(parsed);
  if (budget.webValues > genericGraphLimits.webValues)
    throw new Error('La restitution dépasse 1 000 000 de valeurs. Réduisez l’horizon, augmentez le pas ou sélectionnez le profil Biomasse.');
  if (budget.nativeCandidates > genericGraphLimits.nativeCandidates)
    throw new Error('La collecte native dépasse 12 000 000 de valeurs potentielles. Réduisez l’horizon ou sélectionnez le profil Biomasse.');
  return parsed;
}

export function componentCount(graph: GenericGraph, positiveOnly: boolean) {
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

export interface GenericGraphResult {
  schemaVersion: 1;
  kind: 'graph-generic';
  status: 'completed';
  source: 'irritator-native';
  solver: 'QSS3';
  engineVersion: string;
  project: 'CustomGraph.pirt';
  nativeVariant: 'graph-6d-gain-observation';
  configuration: GenericGraph;
  nativeInstances: Record<string, string>;
  densityGains: Record<string, number>;
  observations: Record<string, number[]>;
  observationSources: Record<string, string>;
  beginDay: 0;
  endDay: number;
  sampleStepDay: number;
  observationStepDay: 0.01;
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

export function parseGenericGraphResult(value: unknown, requested: GenericGraph): GenericGraphResult {
  const result = record(value);
  const configuration = parseGenericGraph(result.configuration);
  const { frameCount, seriesCount } = graphBudget(requested);
  const { endDay, sampleStepDay } = requested.simulation;
  const observations = record(result.observations);
  const observationSources = record(result.observationSources);
  const nativeInstances = record(result.nativeInstances);
  const gains = record(result.densityGains);
  if (result.schemaVersion !== 1 || result.kind !== 'graph-generic' || result.status !== 'completed' ||
      result.source !== 'irritator-native' || result.solver !== 'QSS3' || typeof result.engineVersion !== 'string' ||
      !result.engineVersion || result.project !== 'CustomGraph.pirt' || result.nativeVariant !== 'graph-6d-gain-observation' ||
      result.frameCount !== frameCount || result.endDay !== endDay || result.beginDay !== 0 ||
      result.sampleStepDay !== sampleStepDay || result.observationStepDay !== genericGraphLimits.nativeStepDay ||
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

  const checkSeries = (id: string, outputs: readonly (readonly [string, string])[]) => {
    const instance = 'root/' + id;
    if (!Object.hasOwn(nativeInstances, id) || nativeInstances[id] !== instance)
      throw new Error('Chemin natif invalide pour ' + id);
    for (const [name, source] of outputs) {
      const key = instance + '/' + name;
      const series = observations[key];
      if (observationSources[key] !== instance + '/' + source ||
          !Array.isArray(series) || series.length !== frameCount || !series.every(Number.isFinite))
        throw new Error('Série native invalide : ' + key);
    }
  };
  const complete = requested.observationProfile === 'complete';
  for (const { id, areaKm2 } of requested.populations) {
    if (!Object.hasOwn(gains, id) || gains[id] !== 1 / areaKm2) throw new Error('Gain de densité invalide pour ' + id);
    checkSeries(id, complete ? cellOutputs : [cellOutputs[0]]);
  }
  for (const { id } of requested.edges) checkSeries(id, complete ? edgeOutputs : []);
  return { ...(value as GenericGraphResult), configuration };
}
