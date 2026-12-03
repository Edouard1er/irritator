import type { GeoGeometry, Position } from './geo-atlas.js';
import {
  maxGuiersCandidateBytes, validateCandidateFeature, validateCandidateSource, type CandidateFeature, type LocalSource,
} from './guiers-spatial.js';
import targetH from './guiers-native-reference.json' with { type: 'json' };

const themes = ['villages', 'tipha_theoric'] as const;
type Theme = typeof themes[number];
const toleranceM2 = 0.001;
const sha256Pattern = /^[a-f0-9]{64}$/;
type VillageFeature = CandidateFeature<Extract<GeoGeometry, { type: 'Point' }>>;
type TyphaFeature = CandidateFeature<Exclude<GeoGeometry, { type: 'Point' }>>;
type SyntheticSource = { id: string; version: string; sha256: string; attribution: string };
type Source = LocalSource | SyntheticSource;
type TyphaArea = { id: string; areaM2: number; insideHM2: number };
type TyphaSummary = { unionAreaM2: number; insideHM2: number; sumPopulationM2: number; balanceErrorM2: number;
  fractionOfH: number; positivePopulations: number };
export type GuiersVillageAccess = { id: string; coordinates: Position; evidence: string; status: 'documented' | 'hypothetical' };
type VillageRelation = { id: string; insideH: boolean; accessPoint: null; accessPoints: GuiersVillageAccess[] };
export type GuiersTyphaCoverage = { id: string; theoreticalTyphaAreaM2: number; theoreticalTyphaFraction: number };

type Authorization = { mode: 'local' | 'synthetic'; localUseProof: string | null; presentationProof: string | null };
export interface GuiersNativeSig {
  sha256: string;
  authorization: Authorization;
  sources: Partial<Record<Theme, Source>>;
  villages: (VillageFeature & VillageRelation)[] | undefined;
  typha: { features: (TyphaFeature & TyphaArea)[]; coverage: ReadonlyMap<string, GuiersTyphaCoverage>;
    summary: TyphaSummary } | null;
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function record(value: unknown, keys: readonly string[]) {
  check(value && typeof value === 'object' && !Array.isArray(value), 'Objet SIG natif attendu.');
  const out = value as Record<string, unknown>;
  check(Object.keys(out).every(key => keys.includes(key)), 'Champ SIG natif inconnu.');
  return out;
}

function list(value: unknown, min: number, max: number) {
  check(Array.isArray(value) && value.length >= min && value.length <= max, 'Nombre d’objets SIG natifs incompatible.');
  return value as unknown[];
}

function number(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function reference(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 512 && !/(?:[A-Za-z]:[\\/]|^\/)/.test(value);
}

function authorization(input: unknown): Authorization {
  const { mode, localUseProof, presentationProof } = record(input, ['mode', 'localUseProof', 'presentationProof']);
  if (mode === 'synthetic') {
    check(localUseProof === null && presentationProof === null, 'Statut de fixture synthétique incohérent.');
    return { mode, localUseProof, presentationProof };
  }
  check(mode === 'local' && reference(localUseProof) && (presentationProof === null || reference(presentationProof)),
    'Référence d’autorisation locale requise.');
  return { mode, localUseProof, presentationProof };
}

function source(input: unknown, layer: Theme, rights: Authorization): Source {
  if (rights.mode === 'local') {
    validateCandidateSource(input, layer);
    check(input.rightsEvidence === rights.localUseProof, 'Autorisation incohérente avec la provenance de la couche.');
    return input;
  }
  const { id, version, sha256, attribution } = record(input, ['id', 'version', 'sha256', 'attribution']);
  check(id === `synthetic:${layer}` && version === 'fixture-8b-sig-v1' && typeof sha256 === 'string' && sha256Pattern.test(sha256) &&
    attribution === 'Fixture synthétique Irritator 8B-SIG', 'Provenance synthétique invalide.');
  return { id, version, sha256, attribution };
}

function byId<T>(items: unknown, expected: ReadonlyMap<string, unknown> | ReadonlySet<string>,
  read: (row: unknown, id: string) => T) {
  const matches = new Map<string, T>();
  for (const row of list(items, expected.size, expected.size)) {
    check(row && typeof row === 'object' && 'id' in row && typeof row.id === 'string' &&
      expected.has(row.id) && !matches.has(row.id), 'Association SIG à un identifiant manquant, inconnu ou répété.');
    matches.set(row.id, read(row, row.id));
  }
  return matches;
}

function readVillage(row: unknown, id: string): VillageRelation {
  const v = record(row, ['id', 'insideH', 'accessPoint', 'accessPoints']);
  check(typeof v.insideH === 'boolean' && v.accessPoint === null &&
    Array.isArray(v.accessPoints) && v.accessPoints.length === 0, 'Aucun accès nautique n’est qualifié dans ce format.');
  return { id, insideH: v.insideH, accessPoint: null, accessPoints: [] };
}

function readTypha(value: unknown, features: TyphaFeature[], cells: ReadonlyMap<string, { areaKm2: number }>) {
  const t = record(value, ['areas', 'populations', 'summary']);
  const lakeArea = [...cells.values()].reduce((sum, c) => sum + c.areaKm2 * 1e6, 0);
  const areas = byId(t.areas, new Set(features.map(f => f.id)), (row, id): TyphaArea => {
    const { areaM2, insideHM2 } = record(row, ['id', 'areaM2', 'insideHM2']);
    check(number(areaM2, Number.MIN_VALUE, Infinity) && number(insideHM2, 0, Math.min(areaM2 + toleranceM2, lakeArea)),
      'Surface du polygone de Typha invalide.');
    return { id, areaM2, insideHM2 };
  });
  const coverage = byId(t.populations, cells, (row, id): GuiersTyphaCoverage => {
    const { theoreticalTyphaAreaM2: area, theoreticalTyphaFraction: fraction } =
      record(row, ['id', 'theoreticalTyphaAreaM2', 'theoreticalTyphaFraction']);
    const total = cells.get(id)!.areaKm2 * 1e6;
    check(number(area, 0, total) && number(fraction, 0, 1) && Math.abs(area / total - fraction) <= 1e-12,
      'Surface ou fraction de couverture Typha invalide.');
    return { id, theoreticalTyphaAreaM2: area, theoreticalTyphaFraction: fraction };
  });
  const rawAreas = [...areas.values()];
  const { unionAreaM2, insideHM2, sumPopulationM2, balanceErrorM2, fractionOfH, positivePopulations } = record(t.summary,
    ['unionAreaM2', 'insideHM2', 'sumPopulationM2', 'balanceErrorM2', 'fractionOfH', 'positivePopulations']);
  const summed = [...coverage.values()].reduce((sum, c) => sum + c.theoreticalTyphaAreaM2, 0);
  const near = (a: number, b: number) => Math.abs(a - b) <= toleranceM2;
  check(number(unionAreaM2, Math.max(...rawAreas.map(a => a.areaM2)) - toleranceM2,
    rawAreas.reduce((sum, a) => sum + a.areaM2, toleranceM2)) &&
    number(insideHM2, Math.max(0, Math.max(...rawAreas.map(a => a.insideHM2)) - toleranceM2),
      Math.min(unionAreaM2 + toleranceM2, lakeArea + toleranceM2, rawAreas.reduce((sum, a) => sum + a.insideHM2, toleranceM2))) &&
    number(sumPopulationM2, 0, lakeArea + toleranceM2) && near(summed, sumPopulationM2) &&
    near(sumPopulationM2, insideHM2) && number(balanceErrorM2, -toleranceM2, toleranceM2) &&
    near(sumPopulationM2 - insideHM2, balanceErrorM2) &&
    number(fractionOfH, 0, 1) && Math.abs(insideHM2 / lakeArea - fractionOfH) <= 1e-12 &&
    positivePopulations === [...coverage.values()].filter(c => c.theoreticalTyphaAreaM2 > 0).length,
  'Bilan de l’union du Typha incompatible avec H.');
  return { features: features.map(f => ({ ...f, ...areas.get(f.id)! })), coverage,
    summary: { unionAreaM2, insideHM2, sumPopulationM2, balanceErrorM2, fractionOfH, positivePopulations } };
}

export async function parseGuiersNativeSig(raw: string, cells: ReadonlyMap<string, { areaKm2: number }>): Promise<GuiersNativeSig> {
  const encoder = new TextEncoder();
  check(encoder.encode(raw).length <= maxGuiersCandidateBytes, 'Fichier SIG trop volumineux (5 Mio maximum).');
  const outer = record(JSON.parse(raw), ['kind', 'version', 'sha256', 'payload']);
  const { sha256, payload } = outer;
  check(outer.kind === 'irritator.guiers.native-enrichment' && outer.version === 1 &&
    typeof sha256 === 'string' && sha256Pattern.test(sha256) && typeof payload === 'string', 'Format ou version SIG natif incompatible.');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(payload)));
  check(Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') === sha256, 'Empreinte du paquet SIG incorrecte.');
  const p = record(JSON.parse(payload), ['target', 'metricCrs', 'displayCrs', 'authorization', 'sources', 'layers', 'villages', 'typha']);
  const target = record(p.target, Object.keys(targetH));
  check(Object.entries(targetH).every(([key, fingerprint]) => target[key] === fingerprint) &&
    p.metricCrs === 'EPSG:32628' && p.displayCrs === 'EPSG:4326', 'Référentiel H natif ou projection incompatible.');
  check(cells.size === 449 && Array.from({ length: 449 }, (_, i) => `C${String(i).padStart(4, '0')}`)
    .every(id => cells.has(id)), 'Identifiants des 449 populations natives requis.');
  const rights = authorization(p.authorization);
  const layers = record(p.layers, themes);
  const rawSources = record(p.sources, themes);
  check(Object.keys(layers).length > 0 && themes.every(name => Object.hasOwn(layers, name) === Object.hasOwn(rawSources, name)),
    'Couches et provenance incomplètes.');
  const sources: GuiersNativeSig['sources'] = {};
  const ids = new Set<string>();
  const budget = { vertices: 0 };
  const villages: VillageFeature[] = [];
  const polygons: TyphaFeature[] = [];
  for (const name of themes) {
    if (!Object.hasOwn(layers, name)) continue;
    const provenance = sources[name] = source(rawSources[name], name, rights);
    for (const feature of list(layers[name], 1, 128)) {
      validateCandidateFeature(feature, name, provenance, ids, budget);
      if (name === 'villages') villages.push(feature as VillageFeature);
      else polygons.push(feature as TyphaFeature);
    }
  }
  check(new Set(Object.values(sources).map(s => s.version)).size === 1, 'Versions source incompatibles.');
  const relations = byId(p.villages, new Set(villages.map(f => f.id)), readVillage);
  check((p.typha !== null) === Boolean(polygons.length), 'Disponibilité du Typha incohérente.');
  return { sha256, authorization: rights, sources,
    villages: villages.length ? villages.map(feature => ({ ...feature, ...relations.get(feature.id)! })) : undefined,
    typha: polygons.length ? readTypha(p.typha, polygons, cells) : null };
}
