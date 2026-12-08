import type { CampaignZone } from './guiers-campaign.js';
import type { NetGeometry } from './guiers-fishing.js';
import type { NavigationGraph, NavigationSite } from './guiers-mobility.js';
import type { Position } from './geo-atlas.js';
import data from './guiers-mbane-spatial.json' with { type: 'json' };

export interface MbaneAccess extends NavigationSite {
  functions: ('boarding' | 'landing')[];
  shore: Position;
  approachEdgeId: string;
  approach: Position[];
  geographicStatus: string;
  fieldStatus: 'unverified';
}

export interface MbaneZone extends CampaignZone {
  polygon: Position[];
  areaKm2: number;
  provenance: string;
  geographicStatus: string;
  fieldStatus: 'unverified';
}

export const mbaneSpatial = data as unknown as {
  graphId: string;
  domainSha256: string;
  ecologicalGeometrySha256: string;
  ports: MbaneAccess[];
  nodes: NavigationGraph['nodes'];
  edges: NavigationGraph['edges'];
  zones: MbaneZone[];
  geometries: NetGeometry[];
  h500: { geometrySha256: string; portions: Record<string, NetGeometry['portions']> };
};
