import type { CoupledResult } from './guiers-coupled.js';
import type { NativeDepartureResult } from './guiers-departure.js';
import type { ReserveConfiguration } from './guiers-reserves.js';
import type { NativeSpatialChoiceConfiguration, NativeSpatialChoiceResult, SpatialFishingEconomy } from './guiers-spatial-choice.js';

export const modelDescriptions = {
  M0: 'Je pense retrouver autant de poissons à chaque sortie.',
  M1: 'Je pense qu’il restera moins de poissons si je pêche toujours au même endroit.',
  M2: 'Je pense que les poissons peuvent revenir en venant d’une autre partie du lac.',
};
export const policyDescriptions = {
  P0: 'Je vais dans ma zone habituelle si elle est accessible. Sinon, je reste à la base.',
  P1: 'Je choisis la zone accessible la plus proche en kilomètres de navigation.',
  P2: 'Je choisis l’option admissible qui me permet de ramener le plus de poissons.',
  P3: 'Je choisis l’option admissible au meilleur gain attendu. Si aucun gain n’est positif, je reste à la base.',
};
export const workshopProfiles = [
  { id: 'programme', title: 'Pêche programmée', source: '9B.2', actors: 1, limit: 'Deux cycles imposés en zone A (témoin H apparié de P1).' },
  { id: 'depart', title: 'Départ selon l’argent disponible', source: '9B.1', actors: 1, limit: 'Deux cycles en zone A. Départ conditionnel sur le calendrier du témoin 9B.2, configuration exploratoire.' },
  { id: 'zone', title: 'Choix de la zone', source: '9B.2', actors: 1, limit: 'Deux occasions sur H. Deux zones et maintien à la base.' },
  { id: 'memoire', title: 'Apprentissage', source: '9B.3', actors: 1, limit: 'Trois occasions sur H. Connaissances fixes ou révisées avec α = 0,5.' },
  { id: 'anticipation', title: 'Anticipation', source: '10A', actors: 1, limit: 'Trois occasions sur H sous P2. Horizon effectif réduit à la dernière occasion.' },
  { id: 'redistribution', title: 'Les poissons se déplacent', source: '10B', actors: 1, limit: 'Trois occasions sur H sous P2, deux cycles prospectifs et programmes mixtes.' },
  { id: 'persistance', title: 'Représentation persistante', source: '10B-P', actors: 1, limit: 'Trois occasions sur H sous P2, en reconstruction, en persistance ou avec assimilation à α = 0,5.' },
  { id: 'collectif', title: 'Deux pêcheurs', source: '10C', actors: 2, limit: 'P2, trois occasions par pirogue, horaires décalés de six heures, M1 et M2 individuels.' },
  { id: 'selection', title: 'Changement de représentation', source: '10D', actors: 1, limit: 'P2, trois occasions sur H. Bibliothèque M0–M2, départ en M0, α = 0.' },
] as const;

const policies = Object.keys(policyDescriptions) as (keyof typeof policyDescriptions)[];
const policyNames = { P0: 'Habitude', P1: 'Proximité', P2: 'Poissons espérés', P3: 'Gain attendu' };
export const workshopVariants = [
  { id: 'programme', profile: 'programme', label: 'Programme historique', reference: '9b-2/lac-9b-2/1-P1' },
  { id: 'depart', profile: 'depart', label: 'Solde au départ', reference: null },
  ...policies.map(policy => ({ id: 'zone-' + policy, profile: 'zone', label: policy + ' · ' + policyNames[policy],
    reference: '9b-2/lac-9b-2/1-' + policy })),
  { id: 'zone-fermeture', profile: 'zone', label: 'P2 · Fermeture temporaire de la zone B', reference: '9b-2/lac-9b-2/fermeture-temporaire' },
  ...['P2', 'P3'].flatMap(policy => [
    { id: 'memoire-' + policy + '-adaptative', profile: 'memoire', label: policy + ' · Apprentissage',
      reference: '9b-3/lac-9b-3/1-suffisant-' + policy + '-alpha-0,5' },
    { id: 'memoire-' + policy + '-fixe', profile: 'memoire', label: policy + ' · Connaissances fixes',
      reference: '9b-3/lac-9b-3/1-suffisant-' + policy + '-fixe' },
  ]),
  ...(['M0', 'M1'] as const).flatMap(model => ([
    [1, 'repeated', '1 cycle'],
    [2, 'repeated', '2 cycles, même action répétée'],
    [2, 'mixed', '2 cycles, actions mixtes'],
  ] as const).map(([horizon, set, label]) => ({
    id: ['anticipation', model, horizon, set].join('-'), profile: 'anticipation', label: model + ' · ' + label,
    reference: '10a/lac-10a/P2-fixe-' + model + '-h' + horizon + '-' + set,
  }))),
  { id: 'redistribution', profile: 'redistribution', label: 'M2 · Deux cycles mixtes', reference: '10b/lac-10b/P2-fixe-M2-h2-mixed' },
  ...(['M1', 'M2'] as const).flatMap(model => ['persistance', 'reconstruction', 'assimilation'].map(state => ({
    id: ['persistance', model, state].join('-'), profile: 'persistance', label: model + ' · ' + state,
    reference: '10b-p/lac-10b-p/P2-' + model + '-' + state,
  }))),
  { id: 'collectif', profile: 'collectif', label: 'P2 · M1 et M2, départs décalés', reference: '10c/lac/C-decale-M1-M2' },
  { id: 'selection', profile: 'selection', label: 'Sélection M0–M2, α = 0', reference: '10d/lac/adaptatif' },
];

export interface WorkshopRequest {
  schemaVersion: 1;
  variant: string;
  accounts?: SpatialFishingEconomy[];
}

export const nativeAccountColumns = ['recoveredKg', 'aboardKg', 'ashoreKg', 'soldKg', 'revenue', 'receipts', 'expenses', 'cash'] as const;
export type AccountState = [number, number, number, number, number, number, number, number];
export interface NativeWorkshopEconomy {
  provenance: string;
  columns: typeof nativeAccountColumns;
  accounts: AccountState[];
  transactions: { kind: string; id: string; day: number; boat: number; trip: number; stage: number; net: number;
    quantity: number; amount?: number; before: AccountState; after: AccountState }[];
  observations: [number, number, AccountState][];
}
export interface WorkshopResult {
  schemaVersion: 1;
  request: WorkshopRequest;
  source: 'live' | 'imported' | 'archive';
  runner: { sha256: string };
  physical: CoupledResult;
  economy: NativeWorkshopEconomy;
  choice?: NativeSpatialChoiceResult;
  departure?: NativeDepartureResult;
  trace: { emissions: [number, number, number, string][]; netEmissions: [number, number, number, string][] };
  inputs: {
    accounts: SpatialFishingEconomy[];
    trips: string[];
    choice?: NativeSpatialChoiceConfiguration;
    reserves?: ReserveConfiguration;
    plan: unknown;
  };
  timing: { nativeMs: number; serviceMs?: number };
}
export const workshopEndpoint = '/api/v2/guiers-atelier';
export const workshopNativeBudgetMs = 30_000;
export const workshopArchiveBytes = 32 * 1024 * 1024;

export function workshopAccounts(variant: string): SpatialFishingEconomy[] {
  const entry = workshopVariant(variant)!;
  const initialCash = entry.profile.id === 'depart' ? 20_000 :
    entry.profile.id === 'zone' || entry.profile.id === 'programme' ? 130_000 : 220_000;
  return Array.from({ length: entry.profile.actors }, () => ({
    initialCash, fishPrice: 1500, fuelPrice: 1000, fuel: { mode: 'distance', rate: .22 },
    otherPerTrip: 1000, soldFraction: .75,
  }));
}

export function workshopVariant(id: string) {
  const variant = workshopVariants.find(variant => variant.id === id);
  const profile = workshopProfiles.find(profile => profile.id === variant?.profile);
  return variant && profile ? { ...variant, profile } : undefined;
}

export function readWorkshopRequest(input: unknown): WorkshopRequest {
  const bad = () => new Error('Configuration d’atelier invalide ou variante hors du domaine proposé.');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad();
  const { schemaVersion, variant, accounts, ...extra } = input as Record<string, unknown>;
  const entry = typeof variant === 'string' && workshopVariant(variant);
  if (schemaVersion !== 1 || !entry || Object.keys(extra).length) throw bad();
  if (accounts === undefined) return { schemaVersion, variant: entry.id };
  if (!Array.isArray(accounts) || accounts.length !== entry.profile.actors) throw bad();
  const money = (value: unknown, max = 1e9): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
  const checked = accounts.map(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad();
    const { initialCash, fishPrice, fuelPrice, fuel, otherPerTrip, soldFraction, ...extra } = value as Record<string, unknown>;
    if (!fuel || typeof fuel !== 'object' || Array.isArray(fuel)) throw bad();
    const { rate, mode, ...fuelExtra } = fuel as Record<string, unknown>;
    if (Object.keys(extra).length || Object.keys(fuelExtra).length || (mode !== 'distance' && mode !== 'duration') ||
        !money(rate, 1000) || !money(initialCash) || !money(fishPrice) || !money(fuelPrice) ||
        !money(otherPerTrip) || !money(soldFraction, 1)) throw bad();
    return { initialCash, fishPrice, fuelPrice, fuel: { mode, rate }, otherPerTrip, soldFraction } satisfies SpatialFishingEconomy;
  });
  return { schemaVersion, variant: entry.id, accounts: checked };
}
