import { pathToFileURL } from 'node:url';
import { cellIds, edgeIds, type Graph6dConfiguration } from '../../../../packages/contracts/graph6d.js';
import type { GenericGraph, GenericGraphV2 } from '../../../../packages/contracts/graph-generic.js';
import { ApiError } from '../../../../packages/contracts/index.js';
import { readConfig } from '../config/index.js';
import { ProcessEngine } from './engine.js';

export const localGraph6dProbe: Graph6dConfiguration = {
  schemaVersion: 2,
  scenario: 'pure',
  simulation: { endDay: 1, quantumKg: 0.001, sampleStepDay: 1 },
  populations: cellIds.map(id => ({
    id, initialBiomassKg: id === 'C0' ? 140 : 0, areaKm2: id === 'C0' ? 2 : 1,
    growthPerDay: 0, capacityDensityKgKm2: 100,
  })),
  edges: edgeIds.map(id => ({ id, conductanceKm2PerDay: 0.04 })),
};

export const localGenericGraphProbe: GenericGraph = {
  schemaVersion: 1, kind: 'graph-generic', observationProfile: 'complete',
  simulation: { beginDay: 0, endDay: 1, quantumKg: 0.001, sampleStepDay: 1 },
  populations: [
    { id: 'A', position: { x: 100, y: 100 }, initialBiomassKg: 100, areaKm2: 1, growthPerDay: 0, capacityDensityKgKm2: 100 },
    { id: 'B', position: { x: 500, y: 300 }, initialBiomassKg: 100, areaKm2: 3, growthPerDay: 0, capacityDensityKgKm2: 100 },
  ],
  edges: [{ id: 'AB', sourceId: 'A', targetId: 'B', conductanceKm2PerDay: 0.05 }],
};

const localSpatialGraphProbe: GenericGraphV2 = {
  ...localGenericGraphProbe, schemaVersion: 2, observationProfile: 'spatial-flux',
  simulation: { beginDay: 0, endDay: 1, quantum: { unit: 'kg/km2', value: 0.001 }, sampleStepDay: 1 },
  populations: [
    { ...localGenericGraphProbe.populations[0]!, areaKm2: 0.000004, initialBiomassKg: 0.00002 },
    { ...localGenericGraphProbe.populations[1]!, initialBiomassKg: 15 },
  ],
};

export async function checkLocalRunner(engine: ProcessEngine): Promise<void> {
  await engine.capabilities();
  // Exercise parameter hydration, asset loading and the full v2 result contract.
  await engine.runConfiguredGraph6d(localGraph6dProbe);
  const graph = await engine.runGenericGraph(localGenericGraphProbe);
  if (Math.abs((graph.observations['root/AB/flux']?.[0] ?? Infinity) - (10 / 3)) > 1e-12 ||
      graph.observations['root/A/degree']?.[0] !== 1 ||
      graph.nativeModelCount !== 44 || graph.steps === 0)
    throw new ApiError('RUNNER_INCOMPATIBLE', 'Runner did not reproduce the native generic graph probe', 502);
  const spatial = await engine.runGenericGraph(localSpatialGraphProbe).catch(error => {
    if (error instanceof ApiError && ['INVALID_MODEL', 'RUNNER_PROTOCOL_ERROR'].includes(error.code))
      throw new ApiError('RUNNER_INCOMPATIBLE', 'Runner does not support generic graph v2', 502);
    throw error;
  });
  if (Math.abs((spatial.observations['root/A/density']?.[0] ?? Infinity) - 5) > 1e-12 ||
      spatial.observationSources['root/AB/flux'] !== 'root/AB/obs_flux')
    throw new ApiError('RUNNER_INCOMPATIBLE', 'Runner did not reproduce the native spatial graph probe', 502);
  if (process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION === '1') {
    if (spatial.observationProvenance?.profile !== 'spatial-flux' || spatial.observationProvenance.fluxReads !== 2)
      throw new ApiError('RUNNER_INCOMPATIBLE', 'Runner did not reproduce closed-date Spatial with flux observation', 502);
    const native = await engine.runGenericGraph({ ...localSpatialGraphProbe, observationProfile: 'spatial' });
    if (native.observations['root/A/B']?.[0] !== 0.00002 ||
        Math.abs((native.observations['root/A/density']?.[0] ?? Infinity) - 5) > 1e-12 ||
        native.observationProvenance?.replies !== 4)
      throw new ApiError('RUNNER_INCOMPATIBLE', 'Runner did not reproduce closed-date Spatial observation', 502);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const config = readConfig({ ...process.env, HOST: '127.0.0.1', PORT: '3001', IRRITATOR_RUNNER: process.argv[2] });
  const engine = new ProcessEngine(config);
  try {
    await checkLocalRunner(engine);
  } catch (error) {
    console.error(error instanceof ApiError ? `${error.code} · ${error.message}` : error);
    process.exitCode = 1;
  } finally {
    await engine.close();
  }
}
