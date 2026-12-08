import { ApiError } from '../../../../packages/contracts/index.js';
import { ecologySampleSteps, experimentalBetaKmPerDay } from '../../../../packages/contracts/guiers-coupled.js';
import { ecologyDistributions, ecologyProfiles, historicalInitialKg, prepareEcology, viablab,
  type Distribution, type EcologyRequest } from '../../../../packages/contracts/guiers-ecology.js';
import { fishingPresets, makeFishingPreset, type FishingPreset } from '../../../../packages/contracts/guiers-fishing.js';
import { mbaneSpatial } from '../../../../packages/contracts/guiers-mbane-spatial.js';
import { campaignFishingCatalog, fishingCatalog, parseFishingRequest, planFishing } from './guiers-fishing.js';
import { planCoupled } from './guiers-coupled.js';
import { guiersBudget } from './guiers-budget.js';
import { ecologicalReference, historicalReference, parseEcologicalSelection } from './guiers-resolution.js';

const invalid = (message: string): never => { throw new ApiError('INVALID_MODEL', message, 400); };

function object(value: unknown, fields?: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('Objet de configuration attendu.');
  const row = value as Record<string, unknown>;
  if (fields && Object.keys(row).some(key => !fields.includes(key))) invalid('Champ de configuration inconnu.');
  return row;
}

function number(value: unknown, label: string, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    return invalid(`${label} hors limites.`);
  return value;
}

function flag(value: unknown) {
  if (typeof value !== 'boolean') return invalid('Les trois mécanismes doivent être renseignés.');
  return value;
}

function readDistribution(value: unknown, populationCount: number): Distribution {
  const { mode } = object(value, ['mode', 'seed', 'fraction', 'weights']);
  switch (mode) {
    case 'historical': case 'uniform':
      object(value, ['mode']);
      return { mode };
    case 'north': case 'center': case 'south':
      return { mode, fraction: number(object(value, ['mode', 'fraction']).fraction, 'Part de biomasse', 0.5, 1) };
    case 'random': {
      const seed = number(object(value, ['mode', 'seed']).seed, 'Graine', 0, 0xffff_ffff);
      if (!Number.isInteger(seed)) invalid('La graine doit être un entier.');
      return { mode, seed };
    }
    case 'manual': {
      const weights = Object.entries(object(object(value, ['mode', 'weights']).weights));
      if (weights.length > populationCount) invalid('Trop de populations.');
      return { mode, weights: Object.fromEntries(weights.map(([key, value]) => [key, number(value, `Poids de ${key}`)])) };
    }
    default: return invalid(`Distribution attendue parmi ${Object.keys(ecologyDistributions).join(', ')}.`);
  }
}

export function parseEcologyRequest(value: unknown): EcologyRequest {
  const row = object(value, ['schemaVersion', 'ecology', 'endDay', 'sampleStepDay', 'betaKmPerDay', 'program', 'preset', 'reference']);
  const reference = parseEcologicalSelection(row.reference);
  const populations = ecologicalReference(reference?.id).cells.length;
  const sampleStepDay = ecologySampleSteps.find(step => step === row.sampleStepDay);
  if (row.schemaVersion !== 1 || sampleStepDay === undefined) return invalid('Version ou pas d’observation invalide.');
  const endDay = number(row.endDay, 'Horizon écologique (j)', 0.1, Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay));
  const betaKmPerDay = number(row.betaKmPerDay, 'Capturabilité (km/j)', 0, 1);
  const draft = object(row.ecology, ['profile', 'biomassKg', 'distribution', 'capacity', 'growthPerDay',
    'diffusionFactor', 'mechanisms', 'minimumBiomassThresholdKg']);
  const { profile } = draft;
  if (typeof profile !== 'string' || !Object.hasOwn(ecologyProfiles, profile)) return invalid('Profil écologique inconnu.');
  const capacity = object(draft.capacity, ['mode', 'value']);
  if (capacity.mode !== 'density' && capacity.mode !== 'total') return invalid('Mode de capacité inconnu.');
  const switches = object(draft.mechanisms, ['growth', 'diffusion', 'fishing']);
  const ecology: EcologyRequest['ecology'] = {
    profile: profile as keyof typeof ecologyProfiles,
    biomassKg: number(draft.biomassKg, 'Biomasse initiale', 0, 1e9),
    distribution: readDistribution(draft.distribution, populations),
    capacity: { mode: capacity.mode, value: number(capacity.value, 'Capacité', Number.MIN_VALUE) },
    growthPerDay: number(draft.growthPerDay, 'Taux de croissance journalier', 0, 10),
    diffusionFactor: number(draft.diffusionFactor, 'Facteur de diffusion'),
    mechanisms: { growth: flag(switches.growth), diffusion: flag(switches.diffusion), fishing: flag(switches.fishing) },
    ...(draft.minimumBiomassThresholdKg !== undefined
      ? { minimumBiomassThresholdKg: number(draft.minimumBiomassThresholdKg, 'Seuil', 0, 1e9) } : {}),
  };
  if (profile === 'historical' && (reference || Math.abs(ecology.biomassKg - historicalInitialKg) > 1e-9 ||
    ecology.distribution.mode !== 'historical' || ecology.capacity.mode !== 'density' || ecology.capacity.value !== 100 ||
    ecology.growthPerDay !== 0.1 || ecology.diffusionFactor !== 1 || betaKmPerDay !== experimentalBetaKmPerDay ||
    ecology.minimumBiomassThresholdKg !== undefined)) invalid('Utilisez le profil personnalisé pour modifier les valeurs historiques.');
  if (profile === 'viablab' && (ecology.capacity.mode !== 'total' || ecology.capacity.value !== viablab.capacityKg ||
    ecology.growthPerDay !== viablab.ratePerYear / viablab.daysPerYear ||
    ecology.minimumBiomassThresholdKg !== viablab.thresholdKg)) invalid('Hypothèses documentaires Viablab incohérentes.');
  const common = { schemaVersion: 1 as const, ecology, endDay, sampleStepDay, betaKmPerDay,
    ...(reference ? { reference } : {}) };
  if (!ecology.mechanisms.fishing) {
    if (row.preset !== undefined || row.program !== undefined) invalid('Désactivez le programme avec la pêcherie.');
    return common;
  }
  if (row.program !== undefined) {
    if (row.preset !== undefined) invalid('Choisissez un seul programme de pêche.');
    const program = parseFishingRequest(row.program);
    if (program.endDay !== endDay) invalid('L’horizon du programme de pêche doit correspondre à la simulation.');
    return { ...common, program };
  }
  if (typeof row.preset !== 'string' || !Object.hasOwn(fishingPresets, row.preset)) return invalid('Programme de pêche inconnu.');
  return { ...common, preset: row.preset as FishingPreset };
}

export function planEcology(requested: EcologyRequest, preparedFishing?: ReturnType<typeof planFishing>, interactiveBiomass = false) {
  const began = performance.now();
  const { ecology, endDay, sampleStepDay, betaKmPerDay } = requested;
  const reference = ecologicalReference(requested.reference?.id);
  if (requested.reference && requested.reference.graphSha256 !== reference.manifest.graphSha256)
    invalid('Empreinte du référentiel écologique incompatible.');
  const reserves = requested.program?.reserves ?? preparedFishing?.reserves?.result.configuration;
  if (reference !== historicalReference && reserves && reserves.schemaVersion !== 3)
    invalid('Les réserves définies par populations historiques exigent le référentiel H-1000.');
  const initial = (() => {
    try { return prepareEcology(ecology, reference.cells, reference.manifest); }
    catch (error) { return invalid((error as Error).message); }
  })();
  if (!requested.reference && (ecology.profile === 'viablab' || initial.kappa > 200 || initial.kappa < 20 ||
      initial.maximumDensity > 40 + 1e-12 || (ecology.mechanisms.growth && ecology.growthPerDay > 0.1) ||
      (ecology.mechanisms.diffusion && ecology.diffusionFactor > 2) ||
      (ecology.mechanisms.growth && ecology.growthPerDay > 0 && ecology.mechanisms.diffusion &&
        ecology.diffusionFactor > 0 && (initial.maximumDensity > 20 + 1e-12 || initial.kappa > 100 + 1e-12)) ||
      (ecology.mechanisms.fishing && betaKmPerDay > experimentalBetaKmPerDay)))
    throw new ApiError('NUMERICAL_DOMAIN', 'Configuration hors du domaine expérimental 11C. L’aperçu initial reste disponible.', 422);
  const empty = { schemaVersion: 1 as const, graphId: fishingCatalog.graphId, endDay,
    blockedEdges: [], boats: [], nets: [] };
  const program = !ecology.mechanisms.fishing ? empty :
    requested.program ?? { ...makeFishingPreset(fishingCatalog, requested.preset!), endDay };
  if (ecology.mechanisms.fishing && !program.nets.length && !preparedFishing)
    invalid('Le programme actif doit définir des filets.');
  const h500 = reference.manifest.geometrySha256 === mbaneSpatial.h500.geometrySha256;
  const reintersected = h500 ? campaignFishingCatalog.geometries.flatMap(net => {
    const portions = mbaneSpatial.h500.portions[net.id];
    return portions ? [{ ...net, portions, provenance: `${net.provenance} · réintersection H-500` }] : [];
  }) : [];
  const fishing = reference === historicalReference ? preparedFishing :
    planFishing(program, undefined, { ...campaignFishingCatalog, geometries: [...reference.nets, ...reintersected] },
      undefined, preparedFishing?.adaptive);
  const plan = planCoupled({ schemaVersion: 1, sampleStepDay, betaKmPerDay,
    ...(ecology.mechanisms.fishing || interactiveBiomass ? { nativeRecovery: true } : {}), program }, { requested, initial }, fishing);
  return { ...plan, preparationMs: performance.now() - began };
}
