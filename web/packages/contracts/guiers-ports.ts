import type { Position } from './geo-atlas.js';
import type { NavigationGraph, NavigationSite } from './guiers-mobility.js';
import target from './guiers-native-reference.json' with { type: 'json' };

export const portTypes = {
  boarding: 'Embarquement', landing: 'Débarquement', both: 'Embarquement et débarquement',
} as const;
export const portStatuses = {
  experimental: 'Expérimental', candidate: 'Candidat', confirmed: 'Confirmé sur le terrain',
} as const;
export const portSources = {
  workshop: 'Indication recueillie en atelier', field: 'Observation de terrain', experimental: 'Point expérimental',
} as const;
export const portLimits = { count: 200, bytes: 1024 * 1024 };
// Navigation fingerprints the original HydroLAKES extract, while H fingerprints its published outline.
const navigationDomainSha256 = '55c430ce2cd58dcb79b5580ec5b94403470d24f9ff6bd57e68685fb9fbb27169';

export interface GuiersPort {
  id: string;
  name: string;
  type: keyof typeof portTypes;
  status: keyof typeof portStatuses;
  source: keyof typeof portSources;
  evidence: string;
  village: { id: string; packageSha256: string } | null;
  coordinates: Position;
  precisionM: number | null;
  accessSiteId: string | null;
  createdAt: string;
  updatedAt: string;
}

function requirePort(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function fields(value: unknown, keys: readonly string[]): Record<string, unknown> {
  requirePort(value && typeof value === 'object' && !Array.isArray(value), 'Objet attendu dans le fichier des ports.');
  const record = value as Record<string, unknown>;
  requirePort(Object.keys(record).length === keys.length && keys.every(key => Object.hasOwn(record, key)),
    'Champs du fichier des ports incompatibles avec la version 1.');
  return record;
}

const text = (value: unknown, min: number, max: number) =>
  typeof value === 'string' && value.trim() === value && value.length >= min && value.length <= max && !/[\x00-\x1f\x7f]/.test(value);
const timestamp = (value: unknown): value is string => typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const member = (value: unknown, names: object) => typeof value === 'string' && Object.hasOwn(names, value);

export function validateGuiersPort(value: unknown): GuiersPort {
  const row = fields(value, ['id', 'name', 'type', 'status', 'source', 'evidence', 'village', 'coordinates',
    'precisionM', 'accessSiteId', 'createdAt', 'updatedAt']);
  requirePort(typeof row.id === 'string' && /^P-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(row.id),
    'Identifiant de port invalide.');
  requirePort(text(row.name, 1, 100) && text(row.evidence, 0, 500), 'Nom ou note de provenance du port invalide.');
  requirePort(member(row.type, portTypes) && member(row.status, portStatuses) && member(row.source, portSources),
    'Type, statut ou provenance du port invalide.');
  requirePort(row.status !== 'confirmed' || (row.source === 'field' && text(row.evidence, 1, 500)),
    'Indiquez une observation de terrain et sa référence pour confirmer le port.');
  if (row.village !== null) {
    const village = fields(row.village, ['id', 'packageSha256']);
    requirePort(text(village.id, 1, 256) && typeof village.packageSha256 === 'string' && /^[a-f0-9]{64}$/.test(village.packageSha256),
      'Relation au village invalide.');
  }
  const position = row.coordinates;
  requirePort(Array.isArray(position) && position.length === 2 && position.every(Number.isFinite) &&
    Math.abs(position[0]) <= 180 && Math.abs(position[1]) <= 90, 'Coordonnées WGS84 du port invalides.');
  requirePort(row.precisionM === null || (typeof row.precisionM === 'number' && Number.isFinite(row.precisionM) && row.precisionM > 0),
    'La précision géographique doit être positive, en mètres.');
  requirePort(row.accessSiteId === null || (typeof row.accessSiteId === 'string' && /^(?:X[1-4]|RIVE[0-9]{3})$/.test(row.accessSiteId)),
    'Point d’accès expérimental inconnu.');
  requirePort(timestamp(row.createdAt) && timestamp(row.updatedAt) && row.createdAt <= row.updatedAt,
    'Dates de création et de modification du port invalides.');
  return row as unknown as GuiersPort;
}

export function serializeGuiersPorts(ports: readonly GuiersPort[]) {
  return JSON.stringify({ kind: 'irritator.guiers.ports', version: 1, target, displayCrs: 'EPSG:4326', ports }, null, 2);
}

export function parseGuiersPorts(raw: string): GuiersPort[] {
  requirePort(raw.length <= portLimits.bytes && new TextEncoder().encode(raw).length <= portLimits.bytes, 'Fichier des ports trop volumineux.');
  const packet = fields(JSON.parse(raw), ['kind', 'version', 'target', 'displayCrs', 'ports']);
  requirePort(packet.kind === 'irritator.guiers.ports' && packet.version === 1 && packet.displayCrs === 'EPSG:4326',
    'Version ou CRS du fichier des ports incompatible.');
  const reference = fields(packet.target, Object.keys(target));
  requirePort(Object.entries(target).every(([key, hash]) => reference[key] === hash), 'Le fichier des ports vise un autre référentiel H.');
  requirePort(Array.isArray(packet.ports) && packet.ports.length <= portLimits.count, 'Nombre de ports invalide.');
  const ports = packet.ports.map(validateGuiersPort);
  requirePort(new Set(ports.map(port => port.id)).size === ports.length, 'Identifiants de ports dupliqués.');
  return ports;
}

export function guiersPortAccess(port: Pick<GuiersPort, 'status' | 'coordinates' | 'accessSiteId'>, graph?: NavigationGraph) {
  const site = graph?.id === 'guiers-H-8a' && graph.ecologicalGeometrySha256 === target.partsSha256 && graph.domainSha256 === navigationDomainSha256
    ? graph.sites.find(item => item.id === port.accessSiteId) : undefined;
  const node = site && graph?.nodes.find(item => item.id === site.nodeId);
  const workshop = site?.type === 'workshop-shore-access' && site.shore;
  const samePosition = node && site.coordinates.every((coordinate, i) =>
    coordinate === node.coordinates[i] && (workshop || site.coordinates)[i] === port.coordinates[i]);
  const reason = !port.accessSiteId ? 'Aucun accès associé' : !site || !node ? 'Référentiel nautique indisponible' :
    !samePosition ? 'Raccordement géométrique non validé' :
    port.status === 'confirmed' || (workshop && port.status === 'experimental') ? undefined :
    workshop ? 'Validation expérimentale requise' : 'Confirmation de terrain requise';
  return { site, node, reason, validated: reason ? undefined : site };
}

export function guiersPortDistanceM([lon, lat]: Position, [accessLon, accessLat]: Position) {
  const radians = Math.PI / 180;
  const h = Math.sin((accessLat - lat) * radians / 2) ** 2 + Math.cos(lat * radians) *
    Math.cos(accessLat * radians) * Math.sin((accessLon - lon) * radians / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function guiersPortOption(port: GuiersPort, usage: GuiersPort['type'], graph: NavigationGraph, sites: readonly NavigationSite[]) {
  const access = guiersPortAccess(port, graph);
  const site = access.validated?.type === 'workshop-shore-access' ? access.validated :
    access.validated && sites.find(item => item.id === access.validated?.id);
  return { site, reason: access.reason ?? (!site ? 'Accès absent du programme' :
    port.type !== 'both' && port.type !== usage ? 'Type de port incompatible avec ce trajet' : undefined) };
}

export function resolveGuiersPortChoice(value: string, ports: readonly GuiersPort[], usage: GuiersPort['type'],
  graph: NavigationGraph, sites: readonly NavigationSite[]): string | undefined {
  if (sites.some(site => site.id === value)) return value;
  const port = ports.find(row => row.id === value);
  if (!port) return undefined;
  const option = guiersPortOption(port, usage, graph, sites);
  return option.reason ? undefined : option.site?.id;
}
