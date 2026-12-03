import { geometryPoints, validateAtlasGeometry, type GeoGeometry, type Position } from '../../../../packages/contracts/geo-atlas';
import { graphBudget, parseGenericGraphResult, parseGenericGraphV2, type GenericGraphV2 } from '../../../../packages/contracts/graph-generic';
import { indexGuiersFlux, type GuiersLink } from './guiers-flux';

export type GuiersStep = 1 | 0.1;
export type GuiersVariable = 'biomass' | 'density';
type WaterGeometry = Exclude<GeoGeometry, { type: 'Point' }>;

export const guiersGeography = {
  source: 'HydroLAKES v1.0 · objet 1520',
  attribution: 'Messager et al. (2016) · CC BY 4.0',
  metricCrs: 'EPSG:32628',
  displayCrs: 'WGS84 (longitude, latitude)',
  resolutionM: 1000,
} as const;

const qualifiedCore = 'a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4';
const cellCount = 449;
const edgeCount = 679;
const horizon = 100;

export interface GuiersCell {
  id: string;
  geometry: WaterGeometry;
  center: Position;
  areaKm2: number;
  neighbors: string[];
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Document Guiers invalide.');
  return value as Record<string, unknown>;
}

function isGuiersPosition(position: Position) {
  const [lon, lat] = position;
  return lon >= -16.1 && lon <= -15.5 && lat >= 15.7 && lat <= 16.5;
}

export function prepareGuiersReference(geography: unknown, configuration: unknown) {
  const request = parseGenericGraphV2(configuration);
  const { endDay, sampleStepDay, quantum } = request.simulation;
  if (request.observationProfile !== 'spatial' || endDay !== horizon || sampleStepDay !== 1 ||
      quantum.unit !== 'kg/km2' || quantum.value !== 0.001 || request.populations.length !== cellCount ||
      request.edges.length !== edgeCount || request.populations.some(cell => cell.growthPerDay !== 0)) {
    throw new Error('Configuration de diffusion pure de référence invalide.');
  }

  const collection = record(geography);
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features) || collection.features.length !== cellCount)
    throw new Error('La géographie doit contenir 449 portions aquatiques.');
  const neighbors = new Map(request.populations.map(cell => [cell.id, new Set<string>()]));
  for (const edge of request.edges) {
    neighbors.get(edge.sourceId)!.add(edge.targetId);
    neighbors.get(edge.targetId)!.add(edge.sourceId);
  }

  const populationById = new Map(request.populations.map(cell => [cell.id, cell]));
  const byId = new Map<string, GuiersCell>();
  const budget = { vertices: 0 };
  for (const feature of collection.features) {
    const row = record(feature);
    const props = record(row.properties);
    const id = props.node_id;
    if (typeof id !== 'string' || !/^C\d{4}$/.test(id)) throw new Error('Identifiant géographique invalide.');
    if (byId.has(id)) throw new Error(`Cellule géographique en double · ${id}.`);
    const population = populationById.get(id);
    const adjacent = neighbors.get(id);
    if (row.type !== 'Feature' || !population || !adjacent || population.areaKm2 !== props.area_km2 ||
        adjacent.size !== props.degree || typeof props.lon !== 'number' || typeof props.lat !== 'number') {
      throw new Error(`Géographie et topologie incohérentes pour ${id}.`);
    }
    const center: Position = [props.lon, props.lat];
    const geometry = row.geometry;
    validateAtlasGeometry(geometry, budget, true);
    if (geometry.type === 'Point' || !isGuiersPosition(center) || !geometryPoints(geometry).every(isGuiersPosition))
      throw new Error(`Polygone longitude/latitude invalide pour ${id}.`);
    byId.set(id, { id, geometry, center, areaKm2: population.areaKm2, neighbors: [...adjacent].sort() });
  }

  const cells = request.populations.map(({ id }) => {
    const cell = byId.get(id);
    if (!cell) throw new Error(`Géométrie manquante pour ${id}.`);
    return cell;
  });
  const areaKm2 = cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
  if (Math.abs(areaKm2 - 220.122207973) > 1e-9) throw new Error('Surface aquatique totale incohérente.');
  return { cells, byId, request, areaKm2 };
}

export type GuiersReference = ReturnType<typeof prepareGuiersReference>;

export function guiersRequest(reference: GuiersReference, step: GuiersStep, withFlux = false): GenericGraphV2 {
  return { ...reference.request, observationProfile: withFlux ? 'spatial-flux' : 'spatial',
    simulation: { ...reference.request.simulation, sampleStepDay: step } };
}

// Keep the order of the qualified request when using the shared contract validator.
function orderById(rows: unknown, expected: readonly { id: string }[], label: string) {
  if (!Array.isArray(rows)) throw new Error(`Liste des ${label} absente du modèle.`);
  const byId = new Map<string, Record<string, unknown>>();
  for (const row of rows) {
    const entry = record(row);
    if (typeof entry.id !== 'string') throw new Error(`Identifiant invalide · ${label}.`);
    if (byId.has(entry.id)) throw new Error(`Identifiant natif en double · ${entry.id}.`);
    byId.set(entry.id, entry);
  }
  if (byId.size > expected.length) throw new Error(`${label} inattendu dans le modèle natif.`);
  return expected.map(({ id }) => {
    const row = byId.get(id);
    if (!row) throw new Error(`Identifiant natif manquant · ${id}.`);
    return row;
  });
}

export interface GuiersScale {
  minPositive: number | undefined;
  max: number;
}

export function indexGuiersRun(reference: GuiersReference, input: unknown, step: GuiersStep, links?: readonly GuiersLink[]) {
  const requested = guiersRequest(reference, step, links !== undefined);
  const raw = record(input);
  if (raw.observationProvenance === undefined) {
    throw new Error('Observations natives Spatial absentes. Activez IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1 côté serveur.');
  }
  const configuration = record(raw.configuration);
  const { frameCount } = graphBudget(requested);
  if (raw.beginDay !== 0 || raw.endDay !== horizon || raw.sampleStepDay !== step ||
      raw.observationStepDay !== step || raw.frameCount !== frameCount) {
    throw new Error('Dates ou nombre d’observations incompatibles avec la grille demandée.');
  }
  const result = parseGenericGraphResult({
    ...raw,
    configuration: {
      ...configuration,
      populations: orderById(configuration.populations, requested.populations, 'populations'),
      edges: orderById(configuration.edges, requested.edges, 'interfaces'),
    },
  }, requested);
  const provenance = result.observationProvenance!;
  const cells = new Map(reference.cells.map(cell => {
    const instancePath = result.nativeInstances[cell.id]!;
    const biomass = result.observations[instancePath + '/B']!;
    const density = result.observations[instancePath + '/density']!;
    return [cell.id, { cell, instancePath, biomass, density,
      biomassPath: result.observationSources[instancePath + '/B']!,
      densityPath: result.observationSources[instancePath + '/density']!,
      quantumKg: provenance.hydratedQuantumKg[cell.id]! }];
  }));

  const stride = Math.round(1 / step);
  const days = Array.from({ length: frameCount }, (_, index) => result.beginDay + index / stride);
  const extrema = {
    biomass: { minPositive: Infinity, max: 0 },
    density: { minPositive: Infinity, max: 0 },
  };
  function include(extent: typeof extrema.biomass, value: number) {
    if (value > 0) extent.minPositive = Math.min(extent.minPositive, value);
    extent.max = Math.max(extent.max, value);
  }
  const frames = days.map((day, i) => {
    let mass = 0;
    let minDensity = Infinity;
    let maxDensity = 0;
    let maxMismatch = 0;
    for (const { cell, biomass, density } of cells.values()) {
      const b = biomass[i]!;
      const d = density[i]!;
      if (b < 0 || d < 0) throw new Error(`Observation négative · ${cell.id}, jour ${day}.`);
      include(extrema.biomass, b);
      include(extrema.density, d);
      mass += b;
      minDensity = Math.min(minDensity, d);
      maxDensity = Math.max(maxDensity, d);
      maxMismatch = Math.max(maxMismatch, Math.abs(d - b / cell.areaKm2));
    }
    if (!Number.isFinite(mass) || !Number.isFinite(maxMismatch)) throw new Error(`Bilan invalide au jour ${day}.`);
    return { day, mass, meanDensity: mass / reference.areaKm2, minDensity, maxDensity, maxMismatch };
  });
  const initialMass = frames[0]!.mass;
  const maximumMassDrift = Math.max(...frames.map(frame => Math.abs(frame.mass - initialMass)));
  const maximumMismatch = Math.max(...frames.map(frame => frame.maxMismatch));
  const initialBiomassMatches = requested.populations.every(cell => cells.get(cell.id)?.biomass[0] === cell.initialBiomassKg);
  const qualified = result.engineVersion === '0.1.0' && provenance.qss3CoreSha256 === qualifiedCore &&
    result.nativeModelCount === 12_987 && result.couplingCount === 16_601 &&
    initialBiomassMatches && maximumMassDrift <= initialMass * 1e-6 && maximumMismatch <= 0.1;
  if (links && !qualified)
    throw new Error('Le résultat des flux ne satisfait pas les contrôles de la campagne 7C.');
  const scale = ({ minPositive, max }: typeof extrema.biomass): GuiersScale =>
    ({ minPositive: Number.isFinite(minPositive) ? minPositive : undefined, max });

  return { result, provenance, cells, days, frames, initialMass, maximumMassDrift, maximumMismatch, qualified,
    flux: links ? indexGuiersFlux(links, result) : undefined,
    scales: { biomass: scale(extrema.biomass), density: scale(extrema.density) } };
}

export type GuiersRun = ReturnType<typeof indexGuiersRun>;

export const guiersPalette = ['#d9f0ee', '#b4e2dc', '#83cdc7', '#52b0b2', '#2f8f9c', '#1b6c81', '#104a66', '#092d49'];
export const guiersZeroColor = '#f7fbfa';

export function guiersColor(value: number | undefined, scale: GuiersScale | undefined) {
  if (value === undefined || !Number.isFinite(value) || value < 0 || !scale) return undefined;
  if (value === 0) return guiersZeroColor;
  const min = scale.minPositive;
  if (min === undefined) return undefined;
  if (min === scale.max) return guiersPalette[3];
  const fraction = Math.min(1, Math.max(0, (value - min) / (scale.max - min)));
  return guiersPalette[Math.min(guiersPalette.length - 1, Math.floor(fraction * guiersPalette.length))];
}
