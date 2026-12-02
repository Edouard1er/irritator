export const graph6dScenarios = {
  pure: { project: 'WeightedPure.pirt', endDay: 1000, growthPerDay: 0 },
  logistic: { project: 'Weighted.pirt', endDay: 300, growthPerDay: 0.1 },
} as const;

export type Graph6dScenario = keyof typeof graph6dScenarios;

export function isGraph6dScenario(value: unknown): value is Graph6dScenario {
  return value === 'pure' || value === 'logistic';
}

export const cellIds = ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'] as const;
export const edgeIds = ['E0_1', 'E0_2', 'E0_3', 'E1_3', 'E1_4', 'E2_3', 'E2_5',
  'E3_4', 'E3_5', 'E3_6', 'E4_7', 'E5_6', 'E6_7'] as const;
const cellOutputs = ['B', 'density', 'K', 'degree', 'growth', 'diffusion', 'derivative'] as const;
const edgeOutputs = ['flux', 'reverse'] as const;
const paths = [
  ...cellIds.flatMap(id => cellOutputs.map(output => `root/${id}/${output}`)),
  ...edgeIds.flatMap(id => edgeOutputs.map(output => `root/${id}/${output}`)),
];
const terminalOutputs: Readonly<Record<string, string>> = {
  growth: 'obs_growth', derivative: 'obs_derivative', flux: 'obs_flux',
};

export type Graph6dNativeVariant = 'graph-density-weighted' | 'graph-6d-gain-observation';

export type Graph6dResult = {
  schemaVersion: 1;
  experimentId: '6D';
  status: 'completed';
  source: 'irritator-native';
  solver: 'QSS3';
  engineVersion: string;
  scenario: Graph6dScenario;
  project: string;
  beginDay: 0;
  endDay: number;
  observationStepDay: 0.01;
  sampleStepDay: 0.1;
  frameCount: number;
  nativeModelCount: number;
  steps: number;
  simulationMs: number;
  prepareMs: number;
  serializationMs?: number;
  nativeVariant?: Graph6dNativeVariant;
  /** Maps each logical observation key to the native atom actually observed. */
  observationSources?: Readonly<Record<string, string>>;
  observations: Readonly<Record<string, readonly number[]>>;
};

export type Graph6dRun = Graph6dResult & { runId: string };

export const graph6dSampleSteps = [0.1, 0.5, 1] as const;
export const graph6dMaxFrames = 10_001;
export const graph6dConfiguredBodyLimit = 4096;
export const graph6dBounds = {
  endDay: [1, 1000],
  quantumKg: [0.000001, 10_000],
  initialBiomassKg: [0, 1_000_000],
  areaKm2: [0.01, 10_000],
  growthPerDay: [0, 10],
  capacityDensityKgKm2: [0.01, 100_000],
  conductanceKm2PerDay: [0, 100],
} as const;

export type Graph6dSampleStep = typeof graph6dSampleSteps[number];
export type Graph6dPopulationParameters = {
  id: typeof cellIds[number];
  initialBiomassKg: number;
  areaKm2: number;
  growthPerDay: number;
  capacityDensityKgKm2: number;
};
export type Graph6dEdgeParameters = { id: typeof edgeIds[number]; conductanceKm2PerDay: number };
export type Graph6dConfiguration = {
  schemaVersion: 2;
  scenario: Graph6dScenario;
  simulation: { endDay: number; quantumKg: number; sampleStepDay: Graph6dSampleStep };
  populations: readonly Graph6dPopulationParameters[];
  edges: readonly Graph6dEdgeParameters[];
};
export type Graph6dConfiguredResult = Omit<Graph6dResult, 'schemaVersion' | 'sampleStepDay' | 'nativeVariant' | 'observationSources'> & {
  schemaVersion: 2;
  sampleStepDay: Graph6dSampleStep;
  nativeVariant: 'graph-6d-gain-observation';
  observationSources: NonNullable<Graph6dResult['observationSources']>;
  configuration: Graph6dConfiguration;
  densityGains: Readonly<Record<typeof cellIds[number], number>>;
};
export type Graph6dConfiguredRun = Graph6dConfiguredResult & { runId: string };

function configObject(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key)))
    throw new Error(`${label} : champs manquants ou inconnus.`);
  return value as Record<string, unknown>;
}

function configNumber(value: unknown, [min, max]: readonly [number, number], label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    throw new Error(`${label} doit être un nombre fini compris entre ${min} et ${max}.`);
  return value === 0 ? 0 : value;
}

function configInstances<Id extends string, T>(value: unknown, ids: readonly Id[], keys: readonly string[],
  label: string, read: (id: Id, fields: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(value) || value.length !== ids.length)
    throw new Error(`${label} : exactement ${ids.length} entrées sont requises.`);
  const entries = new Map<Id, T>();
  for (const item of value) {
    const fields = configObject(item, keys, label);
    const id = ids.find(candidate => candidate === fields.id);
    if (id === undefined) throw new Error(`${label} : identifiant inconnu.`);
    if (entries.has(id)) throw new Error(`${label} : identifiant ${id} en double.`);
    entries.set(id, read(id, fields));
  }
  return ids.map(id => entries.get(id)!);
}

export function graph6dFrameCount(endDay: number, step: Graph6dSampleStep): number {
  return endDay * Math.round(1 / step) + 1;
}

export function parseGraph6dConfiguration(value: unknown): Graph6dConfiguration {
  const body = configObject(value, ['schemaVersion', 'scenario', 'simulation', 'populations', 'edges'], 'Configuration 6D');
  const { scenario } = body;
  if (body.schemaVersion !== 2 || !isGraph6dScenario(scenario))
    throw new Error('Configuration 6D : version ou scénario invalide.');
  const settings = configObject(body.simulation, ['endDay', 'quantumKg', 'sampleStepDay'], 'Simulation');
  const endDay = configNumber(settings.endDay, graph6dBounds.endDay, 'L’horizon (j)');
  if (!Number.isInteger(endDay)) throw new Error('L’horizon doit être un nombre entier de jours.');
  const quantumKg = configNumber(settings.quantumKg, graph6dBounds.quantumKg, 'Le quantum (kg)');
  const sampleStepDay = graph6dSampleSteps.find(step => step === settings.sampleStepDay);
  if (sampleStepDay === undefined) throw new Error('Le pas de restitution doit valoir 0,1, 0,5 ou 1 jour.');
  if (graph6dFrameCount(endDay, sampleStepDay) > graph6dMaxFrames)
    throw new Error(`La restitution est limitée à ${graph6dMaxFrames} instants.`);
  const populations = configInstances(body.populations, cellIds,
    ['id', 'initialBiomassKg', 'areaKm2', 'growthPerDay', 'capacityDensityKgKm2'], 'Populations', (id, fields) => {
      const { initialBiomassKg, areaKm2, growthPerDay, capacityDensityKgKm2 } = fields;
      const biomass = configNumber(initialBiomassKg, graph6dBounds.initialBiomassKg, `${id} · B₀ (kg)`);
      const area = configNumber(areaKm2, graph6dBounds.areaKm2, `${id} · A (km²)`);
      const growth = configNumber(growthPerDay, graph6dBounds.growthPerDay, `${id} · r (j⁻¹)`);
      const kappa = configNumber(capacityDensityKgKm2, graph6dBounds.capacityDensityKgKm2, `${id} · κ (kg/km²)`);
      if (!Number.isFinite(1 / area) || !Number.isFinite(area * kappa) || area * kappa <= 0)
        throw new Error(`${id} · 1/A et K doivent être finis et positifs.`);
      if (scenario === 'pure' && growth !== 0) throw new Error(`${id} · r doit être nul en diffusion pure.`);
      return { id, initialBiomassKg: biomass, areaKm2: area, growthPerDay: growth, capacityDensityKgKm2: kappa };
    });
  const edges = configInstances(body.edges, edgeIds, ['id', 'conductanceKm2PerDay'], 'Arêtes', (id, fields) => ({
    id, conductanceKm2PerDay: configNumber(fields.conductanceKm2PerDay, graph6dBounds.conductanceKm2PerDay, `${id} · G (km²/j)`),
  }));
  return { schemaVersion: 2, scenario, simulation: { endDay, quantumKg, sampleStepDay }, populations, edges };
}

function requireResult(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid native 6D result');
}

function validateResult(value: unknown, scenario: Graph6dScenario, configuration?: Graph6dConfiguration) {
  const data = value as Partial<Graph6dResult | Graph6dConfiguredResult> | null;
  const expected = graph6dScenarios[scenario];
  const { endDay, sampleStepDay } = configuration?.simulation ?? { endDay: expected.endDay, sampleStepDay: 0.1 };
  requireResult(data?.schemaVersion === (configuration ? 2 : 1) && data.experimentId === '6D' && data.status === 'completed' &&
    data.source === 'irritator-native' && data.solver === 'QSS3' &&
    typeof data.engineVersion === 'string' && /^\d+\.\d+\.\d+$/.test(data.engineVersion) &&
    data.scenario === scenario && data.project === expected.project);
  requireResult(data.beginDay === 0 && data.endDay === endDay &&
    data.observationStepDay === 0.01 && data.sampleStepDay === sampleStepDay &&
    data.frameCount === graph6dFrameCount(endDay, sampleStepDay) && typeof data.nativeModelCount === 'number' &&
    Number.isSafeInteger(data.nativeModelCount) && data.nativeModelCount >= 185 &&
    typeof data.steps === 'number' && Number.isSafeInteger(data.steps) && data.steps > 0);
  requireResult([data.simulationMs, data.prepareMs].every(duration =>
    typeof duration === 'number' && Number.isFinite(duration) && duration >= 0));
  if (data.serializationMs !== undefined)
    requireResult(Number.isFinite(data.serializationMs) && data.serializationMs >= 0);
  const { nativeVariant, observationSources: sources } = data;
  const useGain = nativeVariant === 'graph-6d-gain-observation';
  if (configuration) requireResult(useGain);
  requireResult(nativeVariant === undefined || nativeVariant === 'graph-density-weighted' || useGain);
  if (nativeVariant !== undefined) {
    requireResult(data.nativeModelCount === (useGain ? 232 : 203));
    requireResult(sources && Object.keys(sources).length === paths.length);
  } else {
    requireResult(sources === undefined);
  }
  const observations = data.observations;
  requireResult(observations && Object.keys(observations).length === paths.length);
  for (const path of paths) {
    const samples = observations[path];
    requireResult(Array.isArray(samples) && samples.length === data.frameCount && samples.every(Number.isFinite));
    if (sources) {
      const lastSlash = path.lastIndexOf('/') + 1;
      const output = path.slice(lastSlash);
      const source = useGain ? terminalOutputs[output] : undefined;
      requireResult(sources[path] === (source ? path.slice(0, lastSlash) + source : path));
    }
  }
}

export function parseGraph6dResult(value: unknown, scenario: Graph6dScenario): Graph6dResult {
  validateResult(value, scenario);
  return value as Graph6dResult;
}

export function parseGraph6dConfiguredResult(value: unknown, requested: Graph6dConfiguration): Graph6dConfiguredResult {
  const result = value as Graph6dConfiguredResult | null;
  const configuration = parseGraph6dConfiguration(result?.configuration);
  requireResult(JSON.stringify(configuration) === JSON.stringify(requested));
  validateResult(result, requested.scenario, configuration);
  const gains = configObject(result?.densityGains, cellIds, 'Gains de densité');
  for (const { id, areaKm2 } of configuration.populations)
    requireResult(gains[id] === 1 / areaKm2);
  return { ...result!, configuration };
}

export function parseGraph6dRun(value: unknown, scenario: Graph6dScenario): Graph6dRun {
  parseGraph6dResult(value, scenario);
  const run = value as Graph6dRun;
  requireResult(typeof run.runId === 'string' && /^[0-9a-f-]{36}$/i.test(run.runId));
  return run;
}

export function parseGraph6dConfiguredRun(value: unknown, requested: Graph6dConfiguration): Graph6dConfiguredRun {
  const result = parseGraph6dConfiguredResult(value, requested);
  const { runId } = value as Graph6dConfiguredRun;
  requireResult(typeof runId === 'string' && /^[0-9a-f-]{36}$/i.test(runId));
  return { ...result, runId };
}
