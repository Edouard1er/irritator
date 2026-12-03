import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  guiersColor, guiersRequest, guiersZeroColor, indexGuiersRun, prepareGuiersReference,
  type GuiersReference, type GuiersStep,
} from '@/lib/graph-lab/guiers-native';
import { cellFluxes, fluxStyle, prepareGuiersLinks, sampledInversions } from '@/lib/graph-lab/guiers-flux';
import { graphBudget } from '../../../packages/contracts/graph-generic';

const partsPath = resolve('public/geography/guiers-native-parts.geojson');
const requestPath = resolve('public/geography/guiers-native-pure.json');
const linksPath = resolve('public/geography/guiers-native-links.geojson');
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
let reference: GuiersReference;

beforeAll(() => {
  reference = prepareGuiersReference(read(partsPath), read(requestPath));
});

function nativeResponse(step: GuiersStep = 1) {
  const configuration = guiersRequest(reference, step);
  const { frameCount } = graphBudget(configuration);
  const observations: Record<string, number[]> = {};
  const observationSources: Record<string, string> = {};
  const nativeInstances: Record<string, string> = {};
  const densityGains: Record<string, number> = {};
  const hydratedQuantumKg: Record<string, number> = {};
  for (const { id, areaKm2, initialBiomassKg } of configuration.populations) {
    const path = 'root/' + id;
    nativeInstances[id] = path;
    densityGains[id] = 1 / areaKm2;
    hydratedQuantumKg[id] = areaKm2 * configuration.simulation.quantum.value;
    observations[path + '/B'] = Array(frameCount).fill(initialBiomassKg);
    observations[path + '/density'] = Array(frameCount).fill(initialBiomassKg / areaKm2);
    observationSources[path + '/B'] = path + '/B';
    observationSources[path + '/density'] = path + '/density';
  }
  for (const { id } of configuration.edges) nativeInstances[id] = 'root/' + id;
  return {
    configuration, observations, observationSources, nativeInstances, densityGains,
    schemaVersion: 2, source: 'irritator-native', status: 'completed',
    kind: 'graph-generic', solver: 'QSS3', engineVersion: '0.1.0',
    nativeVariant: 'graph-6d-gain-observation', project: 'CustomGraph.pirt',
    beginDay: 0, endDay: 100, sampleStepDay: step, observationStepDay: step, frameCount,
    declaredModelCount: 11_707, nativeModelCount: 12_987, couplingCount: 16_601,
    steps: 20, rawCount: 0, publicationCount: 0,
    generationMs: 1, loadMs: 1, initializationMs: 1, simulationMs: 1, collectionMs: 1, serializationMs: 1,
    observationProvenance: {
      profile: 'spatial', biomass: 'qss-state-observer', density: 'qss3-density-gain',
      timeConvention: 'after-physical-closure-inclusive',
      qss3CoreSha256: 'a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4',
      physicalSteps: 10, physicalTransitions: 20, controlSteps: 10, controlTransitions: 20,
      replies: 449 * frameCount, controlModelCount: 452, controlCouplingCount: 2_696, hydratedQuantumKg,
    },
  };
}

describe('Géographie de référence Guiers', () => {
  it('préserve les actifs audités, les portions aquatiques et les voisines documentées', () => {
    expect(createHash('sha256').update(readFileSync(partsPath)).digest('hex'))
      .toBe('cb78bf45ff3d7d483679581a6f550ea2d91c329a7b00a94f748c67311d0f70c9');
    expect(createHash('sha256').update(readFileSync(requestPath)).digest('hex'))
      .toBe('af5451267ef4ec8b83a89b3d3e5fc1a7b081f347883c0fa4342aaf7201331f42');
    expect(reference.cells).toHaveLength(449);
    expect(reference.byId.size).toBe(449);
    expect(reference.request.edges).toHaveLength(679);
    expect(reference.areaKm2).toBeCloseTo(220.122207973, 9);
    expect(reference.byId.get('C0083')?.areaKm2).toBe(4.256699645980047e-6);
    expect(reference.byId.get('C0083')?.neighbors).toHaveLength(1);
    expect(reference.byId.has('C0132')).toBe(true);
    expect(reference.byId.has('C0234')).toBe(true);
  });

  it('accepte les multipolygones et rejette un axe inversé et un identifiant en double', () => {
    const parts = read(partsPath);
    const original = parts.features[0].geometry.coordinates;
    parts.features[0].geometry = { type: 'MultiPolygon', coordinates: [original] };
    expect(prepareGuiersReference(parts, reference.request).cells[0]?.geometry.type).toBe('MultiPolygon');
    parts.features[0].geometry.coordinates = [original.map((ring: number[][]) => ring.map(([lon, lat]) => [lat, lon]))];
    expect(() => prepareGuiersReference(parts, reference.request)).toThrow(/longitude\/latitude/);
    parts.features[0] = parts.features[1];
    expect(() => prepareGuiersReference(parts, reference.request)).toThrow(/en double/);
  });
});

describe('Flux de biomasse 7C', () => {
  it('associe les chemins et la géométrie originale même si leur ordre change', () => {
    expect(createHash('sha256').update(readFileSync(linksPath)).digest('hex'))
      .toBe('7220d2ee16e87c7a5feb173b79c5cca00ecffda39de122078b58eb736303cd97');
    const geography = read(linksPath);
    geography.features.reverse();
    const links = prepareGuiersLinks(reference, geography);
    const input = nativeResponse();
    input.configuration.observationProfile = 'spatial-flux';
    Object.assign(input.observationProvenance, {
      profile: 'spatial-flux', flux: 'qss3-terminal-flux-gain', fluxUnit: 'kg/j', fluxReads: 679 * 101,
    });
    for (const { id } of links) {
      input.observations[`root/${id}/flux`] = Array(101).fill(0);
      input.observationSources[`root/${id}/flux`] = `root/${id}/obs_flux`;
    }
    const values = input.observations['root/E0056/flux']!;
    values[0] = -0.5;
    values[2] = 0.125;
    const run = indexGuiersRun(reference, input, 1, links);
    const exchange = run.flux!.exchanges.get('E0056')!;
    expect(exchange.values).toBe(values);
    expect(exchange.fluxPath).toBe('root/E0056/obs_flux');
    expect(sampledInversions(values)).toEqual([[0, 2]]);
    expect(run.flux!.maxMagnitude).toBe(0.5);
    const sourceFlux = cellFluxes(run.flux!.incident.get(exchange.link.sourceId)!, exchange.link.sourceId, 101);
    expect(sourceFlux.incoming[0]).toBe(0.5);
    expect(sourceFlux.outgoing[2]).toBe(0.125);
    expect(sourceFlux.net[2]).toBe(-0.125);
    const targetFlux = cellFluxes(run.flux!.incident.get(exchange.link.targetId)!, exchange.link.targetId, 101);
    expect(targetFlux.net[0]).toBe(-0.5);
    expect(fluxStyle(-0.5, 0.5).width).toBe(fluxStyle(0.5, 0.5).width);
    expect(fluxStyle(-0.5, 0.5).direction).toBe(-1);
    expect(fluxStyle(0, 0.5)).toMatchObject({ direction: 0 });
    expect(fluxStyle(undefined, 0.5)).toMatchObject({ direction: 0, missing: true });

    delete input.observations['root/E0056/flux'];
    expect(() => indexGuiersRun(reference, input, 1, links)).toThrow(/incohérente/);
    geography.features[0] = geography.features[1];
    expect(() => prepareGuiersLinks(reference, geography)).toThrow(/en double/);
  });
});

describe('Restitution des observations natives Guiers', () => {
  it('associe des tableaux et des séries réordonnés aux identifiants et conserve les valeurs natives', () => {
    const input = nativeResponse();
    const path = 'root/C0132/density';
    input.observations[path]![100] = 5.000_001;
    input.configuration.populations = [...input.configuration.populations].reverse();
    input.configuration.edges = [...input.configuration.edges].reverse();
    input.observations = Object.fromEntries(Object.entries(input.observations).reverse());
    const geography = read(partsPath);
    geography.features.reverse();
    const shuffled = prepareGuiersReference(geography, reference.request);
    const run = indexGuiersRun(shuffled, input, 1);
    const selected = run.cells.get('C0132')!;
    expect(selected.instancePath).toBe('root/C0132');
    expect(selected.density).toBe(input.observations[path]);
    expect(selected.density[100]).toBe(5.000_001);
    expect(selected.density[100]).not.toBe(selected.biomass[100]! / selected.cell.areaKm2);
    expect(run.days).toHaveLength(101);
    expect(run.frames[100]?.mass).toBeCloseTo(3493.759238073, 8);
    expect(run.frames[100]?.meanDensity).toBe(run.frames[100]!.mass / reference.areaKm2);
    expect(run.qualified).toBe(true);
  });

  it('exige une réponse collectée sur la grille fine et expose les dates exactes de la grille', () => {
    const fine = indexGuiersRun(reference, nativeResponse(0.1), 0.1);
    expect(fine.days).toHaveLength(1001);
    expect([fine.days[0], fine.days[3], fine.days[999], fine.days[1000]]).toEqual([0, 0.3, 99.9, 100]);
    expect(fine.cells.get('C0083')?.density).toHaveLength(1001);
    expect(() => indexGuiersRun(reference, nativeResponse(), 0.1)).toThrow(/Dates/);
  });

  it('rejette les séries manquantes, incomplètes ou erronées ainsi que la restitution passive', () => {
    const input = nativeResponse();
    const path = 'root/C0083/B';
    const original = input.observations[path]!;
    delete input.observations[path];
    expect(() => indexGuiersRun(reference, input, 1)).toThrow(/incohérente/);
    input.observations[path] = original.slice(1);
    expect(() => indexGuiersRun(reference, input, 1)).toThrow(/Série native invalide/);
    input.observations[path] = original.map((value, i) => i === 0 ? -1 : value);
    expect(() => indexGuiersRun(reference, input, 1)).toThrow(/Observation négative/);
    input.observations[path] = original;
    input.nativeInstances.C0083 = input.nativeInstances.C0132!;
    expect(() => indexGuiersRun(reference, input, 1)).toThrow(/Chemin natif invalide/);
    expect(() => indexGuiersRun(reference, { ...input, observationProvenance: undefined }, 1)).toThrow(/Spatial absentes/);
  });

  it('rejette les cellules dupliquées ou manquantes dans la configuration retournée', () => {
    const input = nativeResponse();
    const reversed = [...input.configuration.populations];
    const last = reversed.pop()!;
    input.configuration.populations = reversed;
    expect(() => indexGuiersRun(reference, input, 1)).toThrow(`Identifiant natif manquant · ${last.id}`);
    reversed.push(reversed[0]!);
    expect(() => indexGuiersRun(reference, input, 1)).toThrow(/Identifiant natif en double/);
  });

  it('présente un calcul réussi avec une autre empreinte comme exploratoire', () => {
    const input = nativeResponse();
    input.observationProvenance.qss3CoreSha256 = '1'.repeat(64);
    expect(indexGuiersRun(reference, input, 1).qualified).toBe(false);
  });

  it('sépare zéro, petites valeurs positives, séries uniformes et valeurs indisponibles', () => {
    const zeros = { minPositive: undefined, max: 0 };
    const uniform = { minPositive: 5, max: 5 };
    const variable = { minPositive: 1e-14, max: 20 };
    expect(guiersColor(0, zeros)).toBe(guiersZeroColor);
    expect(guiersColor(5, uniform)).not.toBe(guiersZeroColor);
    expect(guiersColor(1e-14, variable)).not.toBe(guiersZeroColor);
    expect(guiersColor(1e-14, variable)).not.toBe(guiersColor(20, variable));
    expect(guiersColor(undefined, zeros)).toBeUndefined();
    expect(guiersColor(NaN, uniform)).toBeUndefined();
    expect(guiersColor(-1, variable)).toBeUndefined();
  });
});
