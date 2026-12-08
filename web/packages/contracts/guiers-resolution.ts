export interface EcologicalReferenceIdentity {
  id: string;
  resolutionM: number;
  version: number;
  contourSha256: string;
  navigationId: string;
  metricCrs: 'EPSG:32628';
  originM: [number, number];
  populationCount: number;
  interfaceCount: number;
  components: number;
  areaKm2: number;
  geometrySha256: string;
  graphSha256: string;
  diffusionSha256: string;
  source: string;
}

export interface EcologicalSelection {
  id: string;
  graphSha256: string;
  diffusion: { kind: 'historical-length'; factor: number } |
    { kind: 'fick-grid-normal'; diffusivityKm2PerDay: number };
  quantumDensityKgKm2: number;
}

export interface EcologicalCatalogEntry extends EcologicalReferenceIdentity {
  minimumPopulationM2: number;
}

export interface EcologicalTopology {
  cells: { id: string; areaKm2: number }[];
  edges: { id: string; from: number; to: number }[];
}
