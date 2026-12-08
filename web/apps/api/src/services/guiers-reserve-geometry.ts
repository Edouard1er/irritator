import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { segmentRingCuts } from '../../../../packages/contracts/guiers-campaign-placements.js';
import { pointInRing, type Position } from '../../../../packages/contracts/geo-atlas.js';
import type { FishingReserve, ReserveGeometry } from '../../../../packages/contracts/guiers-reserves.js';

type Box = [west: number, south: number, east: number, north: number];
type Polygon = { rings: Position[][]; box: Box };
export type PhysicalReserve = { rule: FishingReserve; polygons: Polygon[] };
let historicalCells: Map<string, ReserveGeometry> | undefined;

function populationGeometries(file: string) {
  const map = JSON.parse(readFileSync(file, 'utf8')) as {
    features: { id?: string; properties: { node_id?: string }; geometry: ReserveGeometry }[];
  };
  return new Map(map.features.map(feature => [feature.id ?? feature.properties.node_id!, feature.geometry]));
}

function cellGeometry(id: string) {
  historicalCells ??= populationGeometries(process.env.GUIERS_HISTORICAL_MAP ??
    resolve('apps/frontend/public/geography/guiers-native-parts.geojson'));
  const geometry = historicalCells.get(id);
  if (!geometry) throw new Error(`Géométrie historique inconnue · ${id}.`);
  return geometry;
}

const ringsOf = (geometry: ReserveGeometry) => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;

// EPSG:32628 (WGS84, central meridian 15°W). The Guiers domain lies
// within one degree of the meridian. Use one metric plane for all resolutions.
export function guiersMetricPoint([longitude, latitude]: Position): Position {
  const radians = Math.PI / 180;
  const phi = latitude * radians;
  const a = 6378137;
  const e2 = 0.0066943799901413165;
  const e4 = e2 ** 2, e6 = e2 ** 3, eccentricity = e2 / (1 - e2);
  const sine = Math.sin(phi), cosine = Math.cos(phi), tangent = Math.tan(phi);
  const radius = a / Math.sqrt(1 - e2 * sine ** 2);
  const meridian = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
    - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi)
    - 35 * e6 / 3072 * Math.sin(6 * phi));
  const offset = (longitude + 15) * radians * cosine;
  const t = tangent ** 2, c = eccentricity * cosine ** 2;
  const east = 500000 + .9996 * radius * (offset + (1 - t + c) * offset ** 3 / 6
    + (5 - 18 * t + t ** 2 + 72 * c - 58 * eccentricity) * offset ** 5 / 120);
  const north = .9996 * (meridian + radius * tangent * (offset ** 2 / 2
    + (5 - t + 9 * c + 4 * c ** 2) * offset ** 4 / 24
    + (61 - 58 * t + t ** 2 + 600 * c - 330 * eccentricity) * offset ** 6 / 720));
  return [east, north];
}

function box(points: Position[]): Box {
  return points.reduce<Box>(([west, south, east, north], [lon, lat]) =>
    [Math.min(west, lon), Math.min(south, lat), Math.max(east, lon), Math.max(north, lat)],
  [Infinity, Infinity, -Infinity, -Infinity]);
}

const boxesIntersect = (a: Box, b: Box) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const metricPolygons = (geometry: ReserveGeometry) => ringsOf(geometry).map(source => {
  const rings = source.map(ring => ring.map(guiersMetricPoint));
  return { rings, box: box(rings[0]!) };
});

const contains = (polygon: Polygon, position: Position) => position[0] >= polygon.box[0] &&
  position[0] <= polygon.box[2] && position[1] >= polygon.box[1] && position[1] <= polygon.box[3] &&
  pointInRing(position, polygon.rings[0]!) && !polygon.rings.slice(1).some(ring => pointInRing(position, ring));

export function physicalReserve(rule: FishingReserve): PhysicalReserve {
  const source = rule.geometry ? [rule.geometry] : rule.cellIds.map(cellGeometry);
  return { rule, polygons: source.flatMap(metricPolygons) };
}

export function reserveContains(reserve: PhysicalReserve, position: Position) {
  const metric = guiersMetricPoint(position);
  return reserve.polygons.some(polygon => contains(polygon, metric));
}

export function reservePieces(fromWgs84: Position, toWgs84: Position, reserves: readonly PhysicalReserve[], boundary = false) {
  const a = guiersMetricPoint(fromWgs84), b = guiersMetricPoint(toWgs84);
  const extent = box([a, b]);
  const candidates = reserves.flatMap(({ rule, polygons }) => {
    const matches = polygons.filter(polygon => boxesIntersect(extent, polygon.box));
    return matches.length ? [{ rule, polygons: matches }] : [];
  });
  const cuts = [...new Set([0, 1, ...candidates.flatMap(reserve => reserve.polygons.flatMap(polygon => polygon.rings
    .flatMap(ring => segmentRingCuts(a, b, ring))))])].sort((x, y) => x - y);
  const pointAt = (t: number): Position => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  const onRing = ([x, y]: Position, ring: Position[]) => ring.slice(1).some(([bx, by], i) => {
    const [ax, ay] = ring[i]!;
    const dx = bx - ax, dy = by - ay;
    const projection = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
    return projection >= -1e-12 && projection <= 1 + 1e-12 &&
      Math.hypot(x - ax - projection * dx, y - ay - projection * dy) <= 1e-6;
  });
  const piece = (from: number, to: number) => {
    const point = pointAt((from + to) / 2);
    const covering = candidates.filter(reserve => reserve.polygons.some(polygon =>
      contains(polygon, point) || boundary && polygon.rings.some(ring => onRing(point, ring)))).map(reserve => reserve.rule);
    return { from, to, covering };
  };
  const pieces = cuts.slice(1).map((to, i) => piece(cuts[i]!, to));
  if (boundary) for (const t of cuts) {
    const contact = piece(t, t);
    if (contact.covering.length) pieces.push(contact);
  }
  return pieces;
}

type Triangle = [Position, Position, Position];
const cross = (a: Position, b: Position, p: Position) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

function twiceArea(points: Position[]) {
  return points.slice(1, -1).reduce((sum, point, index) => sum + cross(points[0]!, point, points[index + 2]!), 0);
}

function triangles(ring: Position[]) {
  const vertices = ring.slice(0, -1).filter((point, i) => i === 0 ||
    point[0] !== ring[i - 1]![0] || point[1] !== ring[i - 1]![1]);
  if (twiceArea(vertices) < 0) vertices.reverse();
  const result: Triangle[] = [];
  while (vertices.length > 2) {
    const index = vertices.findIndex((b, i) => {
      const a = vertices[(i + vertices.length - 1) % vertices.length]!;
      const c = vertices[(i + 1) % vertices.length]!;
      const orientation = cross(a, b, c);
      if (orientation < 0) return false;
      if (orientation === 0) return true;
      return vertices.every(p => p === a || p === b || p === c ||
        cross(a, b, p) < 0 || cross(b, c, p) < 0 || cross(c, a, p) < 0);
    });
    if (index < 0) throw new Error('Intersection de surface · anneau impossible à trianguler.');
    const a = vertices[(index + vertices.length - 1) % vertices.length]!;
    const b = vertices[index]!;
    const c = vertices[(index + 1) % vertices.length]!;
    if (cross(a, b, c) > 0) result.push([a, b, c]);
    vertices.splice(index, 1);
  }
  return result;
}

function triangleIntersection(subject: Triangle, clip: Triangle) {
  let points: Position[] = subject;
  for (const [i, a] of clip.entries()) {
    const b = clip[(i + 1) % 3]!;
    const next: Position[] = [];
    for (const [j, p] of points.entries()) {
      const q = points[(j + 1) % points.length]!;
      const x = cross(a, b, p), y = cross(a, b, q);
      if (x >= 0) next.push(p);
      if ((x >= 0) === (y >= 0)) continue;
      const t = x / (x - y);
      next.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
    points = next;
  }
  return twiceArea(points) / 2;
}

function signedTriangles(polygons: Polygon[]) {
  return polygons.flatMap(({ rings }) => rings.flatMap((ring, i) => triangles(ring).map(triangle =>
    ({ triangle, sign: i === 0 ? 1 : -1, extent: box(triangle) }))));
}

/** Weight each homogeneous native stock by the protected fraction of its wet polygon. */
export function protectedPopulations(reserves: PhysicalReserve[], cells: readonly { id: string; areaKm2: number }[], map: string) {
  const topology = populationGeometries(map);
  const mesh = cells.map(({ id }) => {
    const geometry = topology.get(id);
    if (!geometry) throw new Error(`Périmètre de population inconnu · ${id}.`);
    return { id, polygons: metricPolygons(geometry) };
  });
  return Object.fromEntries(reserves.map(({ rule, polygons }) => {
    const protectedTriangles = signedTriangles(polygons);
    const protectedArea = new Map<string, number>();
    for (const cell of mesh) {
      if (!cell.polygons.some(part => polygons.some(other => boxesIntersect(part.box, other.box)))) continue;
      const wet = signedTriangles(cell.polygons);
      const area = wet.reduce((total, { triangle, sign }) => total + sign * twiceArea(triangle) / 2, 0);
      if (!(area > 0)) continue;
      let overlap = 0;
      for (const a of wet) for (const b of protectedTriangles)
        if (boxesIntersect(a.extent, b.extent)) overlap += a.sign * b.sign * triangleIntersection(a.triangle, b.triangle);
      const fraction = Math.min(1, Math.max(0, overlap / area));
      if (fraction > 1e-10) protectedArea.set(cell.id, fraction);
    }
    return [rule.id, Object.fromEntries(protectedArea)];
  }));
}
