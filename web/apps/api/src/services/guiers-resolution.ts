import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import pure from '../../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import frozen from '../../../../packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { ApiError } from '../../../../packages/contracts/index.js';
import type { CoupledEdge } from '../../../../packages/contracts/guiers-coupled.js';
import type { InitialPopulation } from '../../../../packages/contracts/guiers-ecology.js';
import type { NetGeometry } from '../../../../packages/contracts/guiers-fishing.js';
import type { EcologicalCatalogEntry, EcologicalReferenceIdentity, EcologicalSelection } from '../../../../packages/contracts/guiers-resolution.js';
import { fishingCatalog } from './guiers-fishing.js';

type ProfileEdge = CoupledEdge & { conductancePerDiffusivity: number };
type Manifest = EcologicalReferenceIdentity & {
  files?: Record<'graph.json' | 'metric.json' | 'map.geojson', string>;
  environment?: Record<string, string>;
  diagnostics?: Record<string, unknown>;
};
interface Reference {
  manifest: Manifest;
  cells: readonly InitialPopulation[];
  edges: readonly ProfileEdge[];
  nets: readonly NetGeometry[];
  map: string;
}

const digest = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
const cellIndices = new Map(pure.populations.map((cell, i) => [cell.id, i]));
const frozenEdges = pure.edges.map(({ id, sourceId, targetId, conductanceKm2PerDay }) => ({
  id, from: cellIndices.get(sourceId)!, to: cellIndices.get(targetId)!,
  conductance: conductanceKm2PerDay, conductancePerDiffusivity: conductanceKm2PerDay / .05,
}));
const parent = Array.from(cellIndices.values());
function root(i: number): number {
  while (parent[i] !== i) i = parent[i]!;
  return i;
}
for (const { from, to } of frozenEdges) parent[root(to)] = root(from);

export const historicalReference: Reference = {
  manifest: {
    id: 'H-1000', resolutionM: 1000, version: 1, contourSha256: frozen.hydroSha256,
    navigationId: fishingCatalog.graphId, metricCrs: 'EPSG:32628', originM: [0, 0],
    populationCount: pure.populations.length, interfaceCount: frozenEdges.length,
    components: new Set(parent.map(root)).size, areaKm2: pure.populations.reduce((area, cell) => area + cell.areaKm2, 0),
    geometrySha256: frozen.partsSha256, graphSha256: frozen.pureSha256, diffusionSha256: digest(JSON.stringify(frozenEdges)),
    source: 'HydroLAKES v1.0 · 1520 · H historique',
  },
  cells: pure.populations, edges: frozenEdges, nets: fishingCatalog.geometries,
  map: process.env.GUIERS_HISTORICAL_MAP ??
    join(import.meta.dirname, '../../../frontend/public/geography/guiers-native-parts.geojson'),
};

const references = new Map<string, Reference>([[historicalReference.manifest.id, historicalReference]]);

const bundleRoot = process.env.GUIERS_REFERENTIALS_DIR;
if (bundleRoot) for (const entry of readdirSync(bundleRoot, { withFileTypes: true })) {
  if (!entry.isDirectory() || !/^H-[1-9]\d*$/.test(entry.name)) continue;
  const folder = join(bundleRoot, entry.name);
  const manifestPath = join(folder, 'manifest.json');
  if (!existsSync(manifestPath)) continue;
  const manifest: Manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.id !== entry.name || references.has(manifest.id) || manifest.version !== 1 ||
      manifest.id !== `H-${manifest.resolutionM}` || manifest.navigationId !== fishingCatalog.graphId ||
      manifest.contourSha256 !== frozen.hydroSha256 || manifest.metricCrs !== 'EPSG:32628' ||
      manifest.files?.['graph.json'] !== manifest.graphSha256 || manifest.files['metric.json'] !== manifest.geometrySha256)
    throw new Error(`Manifest écologique incompatible · ${entry.name}.`);
  for (const file of ['graph.json', 'metric.json', 'map.geojson'] as const)
    if (digest(readFileSync(join(folder, file))) !== manifest.files[file])
      throw new Error(`Empreinte écologique incompatible · ${entry.name}/${file}.`);
  const { cells, edges, nets } = JSON.parse(readFileSync(join(folder, 'graph.json'), 'utf8')) as Pick<Reference, 'cells' | 'edges' | 'nets'>;
  const ids = new Set(cells.map(cell => cell.id));
  if (cells.length !== manifest.populationCount || edges.length !== manifest.interfaceCount ||
      ids.size !== cells.length || cells.some((cell, i) => !Number.isFinite(cell.areaKm2) || cell.areaKm2 <= 0 ||
        (i > 0 && cells[i - 1]!.id >= cell.id)) ||
      edges.some(edge => !Number.isSafeInteger(edge.from) || !Number.isSafeInteger(edge.to) ||
        edge.from < 0 || edge.to >= cells.length || edge.from >= edge.to ||
        !Number.isFinite(edge.conductance) || edge.conductance <= 0 ||
        !Number.isFinite(edge.conductancePerDiffusivity) || edge.conductancePerDiffusivity <= 0) ||
      nets.length !== fishingCatalog.geometries.length || nets.some((net, i) =>
        net.id !== fishingCatalog.geometries[i]!.id || net.siteId !== fishingCatalog.geometries[i]!.siteId ||
        JSON.stringify(net.metric) !== JSON.stringify(fishingCatalog.geometries[i]!.metric) ||
        net.portions.some(portion => portion.cellId === null || !ids.has(portion.cellId))))
    throw new Error(`Graphe écologique incompatible · ${entry.name}.`);
  references.set(manifest.id, { manifest, cells, edges, nets, map: join(folder, 'map.geojson') });
}

const catalog: EcologicalCatalogEntry[] = [...references.values()].map(({ manifest, cells }) => ({
  ...manifest, minimumPopulationM2: cells.reduce((min, cell) => Math.min(min, cell.areaKm2), Infinity) * 1e6,
})).sort((a, b) => b.resolutionM - a.resolutionM);

export function listEcologicalReferences() { return catalog; }

export function ecologicalReference(id = 'H-1000') {
  const value = references.get(id);
  if (!value) throw new ApiError('INVALID_MODEL', `Référentiel écologique indisponible · ${id}.`, 404);
  return value;
}

export function readEcologicalBundle(id: string) {
  const { manifest, map } = ecologicalReference(id);
  if (!manifest.files) return [];
  const entries = [['referenceMap', 'map.geojson'], ['referenceMetric', 'metric.json'], ['referenceGraph', 'graph.json']] as const;
  return entries.map(([key, name]) => {
    const bytes = readFileSync(join(dirname(map), name));
    if (digest(bytes) !== manifest.files![name])
      throw new ApiError('INVALID_MODEL', 'Le référentiel écologique a changé depuis son activation.', 409);
    return [key, bytes] as const;
  });
}

export function parseEcologicalSelection(value: unknown): EcologicalSelection | undefined {
  if (value === undefined) return;
  const invalid = () => { throw new ApiError('INVALID_MODEL', 'Sélection écologique, diffusion ou quantum invalide.', 400); };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const { id, graphSha256, diffusion, quantumDensityKgKm2, ...rest } = value as Record<string, unknown>;
  if (typeof id !== 'string' || typeof graphSha256 !== 'string' || Object.keys(rest).length ||
      typeof quantumDensityKgKm2 !== 'number' || !(quantumDensityKgKm2 > 0 && quantumDensityKgKm2 <= .1) ||
      !diffusion || typeof diffusion !== 'object' || Array.isArray(diffusion) || Object.keys(diffusion).length !== 2)
    return invalid();
  const resolved = ecologicalReference(id);
  if (graphSha256 !== resolved.manifest.graphSha256) return invalid();
  const { kind, factor, diffusivityKm2PerDay } = diffusion as Record<string, unknown>;
  if (kind === 'historical-length' && typeof factor === 'number' && Number.isFinite(factor) && factor >= 0)
    return { id, graphSha256, quantumDensityKgKm2, diffusion: { kind, factor } };
  if (kind === 'fick-grid-normal' && typeof diffusivityKm2PerDay === 'number' &&
      Number.isFinite(diffusivityKm2PerDay) && diffusivityKm2PerDay >= 0)
    return { id, graphSha256, quantumDensityKgKm2, diffusion: { kind, diffusivityKm2PerDay } };
  return invalid();
}
