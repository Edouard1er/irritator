import type { CampaignZone } from './guiers-campaign.js';
import type { NetGeometry } from './guiers-fishing.js';
import type { NavigationSite } from './guiers-mobility.js';
import { pointInRing, type Position } from './geo-atlas.js';
import asset from './guiers-campaign-geometries.json' with { type: 'json' };

export const campaignPlacements = asset as unknown as {
  graphId: string;
  domainSha256: string;
  ecologicalGeometrySha256: string;
  sites: NavigationSite[];
  geometries: NetGeometry[];
};

export const illustrativeCampaignZones: CampaignZone[] = ['Nord', 'Centre', 'Sud'].map(name => ({
  id: name.toLowerCase(), name,
  placementIds: campaignPlacements.geometries.filter(geometry => geometry.zoneName === name).map(geometry => geometry.id),
}));

export function inCampaignZone(zone: CampaignZone, geometry: NetGeometry) {
  if (zone.placementIds) return zone.placementIds.includes(geometry.id);
  if (zone.polygon) return lineInRing(geometry.coordinates, zone.polygon);
  return geometry.portions.length > 0 && geometry.portions.every(({ cellId }) => cellId !== null && zone.cellIds?.includes(cellId));
}

function lineInRing(line: Position[], ring: Position[]) {
  if (!line.every(point => pointInRing(point, ring))) return false;
  // Test each open interval between boundary intersections, including shortcuts
  // across the exterior of a concave polygon.
  return line.slice(1).every(([x, y], index) => {
    const [ax, ay] = line[index]!;
    const cuts = segmentRingCuts([ax, ay], [x, y], ring).sort((a, b) => a - b);
    return cuts.slice(1).every((end, i) => {
      const middle = (cuts[i]! + end) / 2;
      return pointInRing([ax + middle * (x - ax), ay + middle * (y - ay)], ring);
    });
  });
}

export function segmentRingCuts([ax, ay]: Position, [x, y]: Position, ring: readonly Position[]) {
  const rx = x - ax, ry = y - ay;
  const cuts = [0, 1];
  for (let j = 1; j < ring.length; j++) {
      const [cx, cy] = ring[j - 1]!;
      const [dx, dy] = ring[j]!;
      const sx = dx - cx, sy = dy - cy;
      const qx = cx - ax, qy = cy - ay;
      const denominator = rx * sy - ry * sx;
      if (denominator === 0) {
        if (qx * ry - qy * rx !== 0) continue;
        const lengthSquared = rx * rx + ry * ry;
        const projections = [(qx * rx + qy * ry) / lengthSquared,
          ((dx - ax) * rx + (dy - ay) * ry) / lengthSquared];
        cuts.push(...projections.filter(t => t > 0 && t < 1));
        continue;
      }
      const t = (qx * sy - qy * sx) / denominator;
      const u = (qx * ry - qy * rx) / denominator;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
  }
  return cuts;
}
