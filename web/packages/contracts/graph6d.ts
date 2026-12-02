export const graph6dScenarios = {
  pure: { project: 'WeightedPure.pirt', endDay: 1000, growthPerDay: 0 },
  logistic: { project: 'Weighted.pirt', endDay: 300, growthPerDay: 0.1 },
} as const;

export type Graph6dScenario = keyof typeof graph6dScenarios;

export function isGraph6dScenario(value: unknown): value is Graph6dScenario {
  return value === 'pure' || value === 'logistic';
}

const cellIds = ['C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'] as const;
const edgeIds = ['E0_1', 'E0_2', 'E0_3', 'E1_3', 'E1_4', 'E2_3', 'E2_5',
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

function requireResult(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid native 6D result');
}

export function parseGraph6dResult(value: unknown, scenario: Graph6dScenario): Graph6dResult {
  const data = value as Partial<Graph6dResult> | null;
  const expected = graph6dScenarios[scenario];
  requireResult(data?.schemaVersion === 1 && data.experimentId === '6D' && data.status === 'completed' &&
    data.source === 'irritator-native' && data.solver === 'QSS3' &&
    typeof data.engineVersion === 'string' && /^\d+\.\d+\.\d+$/.test(data.engineVersion) &&
    data.scenario === scenario && data.project === expected.project);
  requireResult(data.beginDay === 0 && data.endDay === expected.endDay &&
    data.observationStepDay === 0.01 && data.sampleStepDay === 0.1 &&
    data.frameCount === expected.endDay * 10 + 1 && typeof data.nativeModelCount === 'number' &&
    Number.isSafeInteger(data.nativeModelCount) && data.nativeModelCount >= 185 &&
    typeof data.steps === 'number' && Number.isSafeInteger(data.steps) && data.steps > 0);
  requireResult([data.simulationMs, data.prepareMs].every(duration =>
    typeof duration === 'number' && Number.isFinite(duration) && duration >= 0));
  if (data.serializationMs !== undefined)
    requireResult(Number.isFinite(data.serializationMs) && data.serializationMs >= 0);
  const { nativeVariant, observationSources: sources } = data;
  const useGain = nativeVariant === 'graph-6d-gain-observation';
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
  return data as Graph6dResult;
}

export function parseGraph6dRun(value: unknown, scenario: Graph6dScenario): Graph6dRun {
  parseGraph6dResult(value, scenario);
  const run = value as Graph6dRun;
  requireResult(typeof run.runId === 'string' && /^[0-9a-f-]{36}$/i.test(run.runId));
  return run;
}
