import type { CoupledResult, coupledSampleSteps } from './guiers-coupled.js';
import type { FishingPreset, FishingRequest } from './guiers-fishing.js';
import type { EcologicalSelection } from './guiers-resolution.js';
import reference from './guiers-native-reference.json' with { type: 'json' };

export const ecologyProfiles = {
  historical: 'Référence historique H',
  viablab: 'Hypothèses documentaires Viablab',
  custom: 'Paramètres personnalisés',
} as const;
export const ecologyProfileSources = {
  historical: 'Graphe historique H · 7A et 7D.2-F',
  viablab: 'Rapports d’activité de pêche · modèle Viablab, tableau 2.1',
  custom: 'Hypothèses saisies pour cette expérience',
} as const;

export const ecologyDistributions = {
  historical: 'Distribution historique H',
  uniform: 'Densité uniforme',
  north: 'Concentration au nord',
  center: 'Concentration au centre',
  south: 'Concentration au sud',
  random: 'Répartition aléatoire reproductible',
  manual: 'Poids définis manuellement',
} as const;

export const historicalInitialKg = 3493.759238072793;
export const viablab = { capacityKg: 10_560_000, thresholdKg: 1_000_000, ratePerYear: 0.9, daysPerYear: 365 };
// Representative northings of the frozen parts in EPSG:32628, expressed in
// the affine ordinate of the H graph. y = 225 + (midpoint - northing) * scale.
export const ecologyZones = { northMaxY: 225 - 205 / 3, southMinY: 225 + 205 / 3 };
export const ecologyRandomAlgorithm = 'mulberry32-v1' as const;

export type Distribution =
  | { mode: 'historical' | 'uniform' }
  | { mode: 'north' | 'center' | 'south'; fraction: number }
  | { mode: 'random'; seed: number }
  | { mode: 'manual'; weights: Record<string, number> };

export interface EcologyConfiguration {
  profile: keyof typeof ecologyProfiles;
  biomassKg: number;
  distribution: Distribution;
  capacity: { mode: 'total' | 'density'; value: number };
  growthPerDay: number;
  diffusionFactor: number;
  minimumBiomassThresholdKg?: number;
  mechanisms: { growth: boolean; diffusion: boolean; fishing: boolean };
}

export type EcologyRequest = {
  schemaVersion: 1;
  reference?: EcologicalSelection;
  ecology: EcologyConfiguration;
  endDay: number;
  sampleStepDay: typeof coupledSampleSteps[number];
  betaKmPerDay: number;
} & ({ preset: FishingPreset; program?: never } | { program: FishingRequest; preset?: never } |
  { preset?: never; program?: never });

export interface InitialPopulation {
  id: string;
  areaKm2: number;
  initialBiomassKg: number;
  position: { y: number };
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

function compensatedSum(values: readonly number[]) {
  let total = 0;
  let correction = 0;
  for (const value of values) {
    const adjusted = value - correction;
    const next = total + adjusted;
    correction = (next - total) - adjusted;
    total = next;
  }
  return total;
}
const amount = (value: number, min: number, max: number, label: string) => {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${label} hors limites.`);
  return value;
};
export const biomassInKg = (value: number, unit: 'kg' | 't') => value * (unit === 't' ? 1000 : 1);
export const rateInDays = (value: number, unit: 'day' | 'year') => value / (unit === 'year' ? viablab.daysPerYear : 1);

export function randomWeights(seed: number, count: number) {
  amount(seed, 0, 0xffff_ffff, 'Graine');
  if (!Number.isInteger(seed)) throw new Error('La graine doit être un entier.');
  let state = seed;
  return Array.from({ length: count }, () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return 1 + ((mixed ^ (mixed >>> 14)) >>> 0);
  });
}

export function prepareEcology(configuration: EcologyConfiguration, populations: readonly InitialPopulation[],
  identity = { geometrySha256: reference.partsSha256, graphSha256: reference.pureSha256 }) {
  const prepared = calculateEcology(configuration, populations, identity, sum);
  if (prepared) return prepared;
  // Keep the arithmetic of already reproducible configurations. Large
  // partitions can exhaust the initial balance tolerance just by summing cells.
  if (identity.graphSha256 !== reference.pureSha256) {
    const precise = calculateEcology(configuration, populations, identity, compensatedSum);
    if (precise) return precise;
  }
  throw new Error('Bilan initial incohérent.');
}

function calculateEcology(configuration: EcologyConfiguration, populations: readonly InitialPopulation[],
  identity: { geometrySha256: string; graphSha256: string }, accumulate: typeof sum) {
  const { biomassKg, capacity, distribution, growthPerDay, diffusionFactor, minimumBiomassThresholdKg } = configuration;
  amount(biomassKg, 0, 1e9, 'Biomasse initiale');
  amount(growthPerDay, 0, 10, 'Taux journalier');
  amount(diffusionFactor, 0, Number.MAX_SAFE_INTEGER, 'Facteur de diffusion');
  if (minimumBiomassThresholdKg !== undefined)
    amount(minimumBiomassThresholdKg, 0, 1e9, 'Seuil indicatif');
  const canonical = [...populations].sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id));
  const areaKm2 = accumulate(canonical.map(cell => cell.areaKm2));
  const kappa = amount(capacity.mode === 'total' ? capacity.value / areaKm2 : capacity.value,
    0.01, 1e5, 'Capacité surfacique (kg/km²)');
  const historicalTotal = accumulate(canonical.map(cell => cell.initialBiomassKg));
  let weights: number[];
  let group: boolean[] | undefined;
  switch (distribution.mode) {
    case 'historical':
      weights = canonical.map(cell => cell.initialBiomassKg / cell.areaKm2);
      break;
    case 'uniform':
      weights = canonical.map(() => 1);
      break;
    case 'north': case 'center': case 'south': {
      amount(distribution.fraction, 0.5, 1, 'Part de biomasse dans la zone');
      const { northMaxY, southMinY } = ecologyZones;
      group = canonical.map(({ position: { y } }) => distribution.mode ===
        (y <= northMaxY ? 'north' : y >= southMinY ? 'south' : 'center'));
      weights = canonical.map(() => 1);
      break;
    }
    case 'random':
      weights = randomWeights(distribution.seed, canonical.length);
      break;
    case 'manual': {
      const ids = new Set(canonical.map(cell => cell.id));
      for (const [id, value] of Object.entries(distribution.weights)) {
        if (!ids.has(id)) throw new Error(`Population inconnue · ${id}.`);
        amount(value, 0, Number.MAX_SAFE_INTEGER, `Poids de ${id}`);
      }
      weights = canonical.map(cell => Object.hasOwn(distribution.weights, cell.id) ? distribution.weights[cell.id]! : 0);
      break;
    }
  }
  const weightedAreas = canonical.map((cell, i) => weights[i]! * cell.areaKm2);
  const weightedArea = accumulate(weightedAreas);
  if (!(weightedArea > 0) && biomassKg !== 0) throw new Error('Attribuez un poids positif à au moins une population.');
  const inner = group ? accumulate(weightedAreas.filter((_, i) => group[i])) : 0;
  const outer = group ? accumulate(weightedAreas.filter((_, i) => !group[i])) : 0;
  if (group && (!(inner > 0) || !(outer > 0))) throw new Error('Partition géographique incomplète.');
  const fraction = 'fraction' in distribution ? distribution.fraction : 1;
  const exactHistorical = distribution.mode === 'historical' && Math.abs(biomassKg - historicalTotal) <= 1e-9;
  const cells = canonical.map((cell, i) => {
    const kg = exactHistorical ? cell.initialBiomassKg : biomassKg === 0 ? 0 : group
      ? biomassKg * weightedAreas[i]! * (group[i] ? fraction / inner : (1 - fraction) / outer)
      : biomassKg * weightedAreas[i]! / weightedArea;
    return { id: cell.id, areaKm2: cell.areaKm2, initialBiomassKg: kg,
      capacityKg: kappa * cell.areaKm2, density: kg / cell.areaKm2 };
  });
  const totalKg = accumulate(cells.map(cell => cell.initialBiomassKg));
  const capacityKg = accumulate(cells.map(cell => cell.capacityKg));
  const closes = (actual: number, expected: number) =>
    Math.abs(actual - expected) <= 1e-9 + 1e-12 * Math.abs(expected);
  if (!closes(totalKg, biomassKg) || !closes(capacityKg, areaKm2 * kappa)) return;
  const canonicalState = JSON.stringify([1, identity.geometrySha256, identity.graphSha256,
    distribution.mode === 'random' ? [ecologyRandomAlgorithm, distribution.seed] : distribution.mode,
    cells.map(({ id, initialBiomassKg, capacityKg }) => [id, initialBiomassKg, capacityKg])]);
  return { cells, totalKg, capacityKg, areaKm2, kappa, canonicalState,
    meanDensity: totalKg / areaKm2, minimumDensity: cells.reduce((min, cell) => Math.min(min, cell.density), Infinity),
    maximumDensity: cells.reduce((max, cell) => Math.max(max, cell.density), -Infinity),
    empty: cells.filter(cell => cell.initialBiomassKg === 0).length,
    overCapacity: cells.filter(cell => cell.initialBiomassKg > cell.capacityKg).length };
}

export type PreparedEcology = ReturnType<typeof prepareEcology>;

export interface EcologyResult extends Omit<CoupledResult, 'kind' | 'configuration' | 'parameters' | 'series' | 'diagnostics' | 'provenance'> {
  kind: 'guiers-ecology';
  configuration: EcologyRequest;
  parameters: Omit<CoupledResult['parameters'], 'growthPerDay'> & {
    growthPerDay: number; diffusionFactor: number; capacityDensityKgKm2: number;
    diffusion?: EcologicalSelection['diffusion'];
  };
  initialState: {
    sha256: string; referenceSha256: string; initialKg: number; capacityKg: number;
    populationOrder: 'ascending-population-id'; randomAlgorithm?: typeof ecologyRandomAlgorithm;
  };
  series: CoupledResult['series'] & {
    /** Date-major cumulative integral of the native reaction messages. */
    productionKg: number[]; productionTotalKg: number[]; edgeIntegralsKg: number[];
  };
  diagnostics: CoupledResult['diagnostics'] & {
    minimumBiomassKg: number; minimumDensityKgKm2: number; preparationMs: number;
    constructionMs: number; initializationMs: number; simulationMs: number;
    maximumMicrostepsAtDate: number;
  };
  provenance: CoupledResult['provenance'] & {
    reactionIntegral: 'native-reaction-polynomial-integral';
    profileSource: typeof ecologyProfileSources[keyof typeof ecologyProfileSources];
  };
}
