import { describe, expect, it } from 'vitest';
import { densityColor, flowOverlay, flowThreshold, radius, visibleSegment } from '@/lib/graph-lab/geometry';
import { graph6dTopology, readNativeRun } from '@/lib/graph-lab/native';
import { readReference } from '@/lib/graph-lab/reference';
import fixture from '../public/graphe/experience6d.json';

const { topology, scenarios } = readReference(fixture);

describe('Observations natives 6D', () => {
  it('restitue les observables natives individuellement et cumule les diffusions mesurées', () => {
    expect(graph6dTopology).toEqual(topology);
    const series = (start: number, later = start) => [start, ...Array<number>(3000).fill(later)];
    const observations = Object.fromEntries([
      ...topology.populations.flatMap(node => ['B', 'density', 'K', 'degree', 'growth', 'diffusion', 'derivative']
        .map(output => [`root/${node.id}/${output}`, series(0)])),
      ...topology.exchanges.flatMap(edge => ['flux', 'reverse']
        .map(output => [`root/${edge.id}/${output}`, series(0)])),
    ]);
    Object.assign(observations, {
      'root/C0/B': series(140, 100),
      'root/C0/density': series(141, 90),
      'root/C0/diffusion': series(-10),
      'root/C1/diffusion': series(9),
      'root/C0/derivative': series(-20),
      'root/E0_1/flux': series(1.8),
      'root/E0_1/reverse': series(-1.9),
    });
    const payload = {
      schemaVersion: 1, experimentId: '6D', status: 'completed', source: 'irritator-native', solver: 'QSS3',
      engineVersion: '0.1.0', scenario: 'logistic', project: 'Weighted.pirt', beginDay: 0, endDay: 300,
      observationStepDay: 0.01, sampleStepDay: 0.1, frameCount: 3001, nativeModelCount: 203,
      steps: 10, simulationMs: 80, prepareMs: 5, observations, runId: '76066990-e79b-42f8-9a13-09aeb2e6d97d',
    };
    const result = readNativeRun(payload, 'logistic');
    const frame = result.read(0.05);
    expect(frame.biomassKg[0]).toBe(120);
    expect(frame.densityKgKm2[0]).toBe(115.5);
    expect(frame.derivativeKgPerDay?.[0]).toBe(-20);
    expect(frame.diffusionBalanceKgPerDay).toBe(-1);
    expect(frame.exchangeKgPerDay[0]).toBe(1.8);
    expect(frame.reverseExchangeKgPerDay?.[0]).toBe(-1.9);
    expect(result.read(499).day).toBe(300);
    expect(result.provenance).not.toHaveProperty('nativeVariant');
    expect(() => readNativeRun(payload, 'pure')).toThrow(/Invalid native 6D result/);
    expect(() => readNativeRun({ ...payload, observations: { ...observations, 'root/C0/B': [140] } }, 'logistic'))
      .toThrow(/Invalid native 6D result/);

    const observationSources = Object.fromEntries(Object.keys(observations).map(path =>
      [path, path.replace(/\/(growth|derivative|flux)$/, '/obs_$1')]));
    const gainPayload = { ...payload, nativeModelCount: 232, nativeVariant: 'graph-6d-gain-observation', observationSources };
    const gain = readNativeRun(gainPayload, 'logistic');
    expect(gain.read(0.05)).toEqual(frame);
    expect(gain.provenance).toMatchObject({
      nativeVariant: 'graph-6d-gain-observation',
      observationSources: { 'root/E0_1/flux': 'root/E0_1/obs_flux', 'root/C0/density': 'root/C0/density' },
    });
    expect(() => readNativeRun({ ...gainPayload, observationSources: undefined }, 'logistic')).toThrow(/Invalid native 6D result/);
    expect(() => readNativeRun({ ...gainPayload, observationSources: { ...observationSources, 'root/E0_1/flux': 'root/E0_1/flux' } }, 'logistic'))
      .toThrow(/Invalid native 6D result/);
  });
});

describe('Référence ODE 6D', () => {
  it('conserve la topologie, les surfaces et le rapport des tailles', () => {
    expect(topology.populations.map(node => node.areaKm2)).toEqual([1, 2, 1.5, 0.8, 2.5, 3, 1.2, 2]);
    expect(topology.exchanges).toHaveLength(13);
    expect(topology.incident.map(edges => edges.length)).toEqual([3, 3, 3, 6, 3, 3, 3, 2]);
    expect(topology.areaKm2).toBe(14);
    expect(radius(topology.populations[5]!) / radius(topology.populations[0]!)).toBeCloseTo(Math.sqrt(3));
  });

  it('restitue les valeurs initiales et applique des contributions opposées', () => {
    const pure = scenarios.pure.read(0);
    const logistic = scenarios.logistic.read(0);
    expect(pure.totalKg).toBe(140);
    expect(pure.meanDensityKgKm2).toBe(10);
    expect(pure.densityKgKm2[0]).toBe(140);
    const c0 = topology.populations[0]!;
    expect(c0.capacityDensityKgKm2 * c0.areaKm2).toBe(100);
    expect(pure.exchangeKgPerDay.slice(0, 3).map(flux => Number(flux.toFixed(3)))).toEqual([2.8, 11.2, 7]);
    expect(pure.diffusionKgPerDay.slice(0, 4)).toEqual([-21, ...pure.exchangeKgPerDay.slice(0, 3)]);
    expect(pure.diffusionBalanceKgPerDay).toBeCloseTo(0, 14);
    expect(pure.growthKgPerDay[0]! + pure.diffusionKgPerDay[0]!).toBe(-21);
    expect(logistic.growthKgPerDay[0]).toBeCloseTo(-5.6);
    expect(logistic.growthKgPerDay[0]! + logistic.diffusionKgPerDay[0]!).toBeCloseTo(-26.6);
  });

  it('lit les deux colonnes au temps observé et interpole uniquement à l’intérieur de la référence', () => {
    const { pure, logistic } = scenarios;
    const series = fixture.scenarios.pure;
    expect(pure.provenance).toEqual({ kind: 'ode-reference', solver: 'DOP853', flux: 'reconstructed' });
    expect(pure.observationStepDay).toBe(0.1);
    expect(pure.read(0.3).biomassKg).toEqual(series.biomassKg[3]);
    expect(pure.read(0.3).densityKgKm2).toEqual(series.densityKgKm2[3]);
    expect(pure.read(0.05).biomassKg[0]).toBeCloseTo((series.biomassKg[0]![0]! + series.biomassKg[1]![0]!) / 2, 12);
    expect(pure.read(-1).day).toBe(0);
    expect(pure.read(1100).day).toBe(1000);
    expect(logistic.read(301).day).toBe(300);
    expect(pure.equilibriumDensityKgKm2).toBe(10);
    expect(logistic.equilibriumDensityKgKm2).toBe(100);
    expect(pure.read(1000).biomassKg.map(Math.round)).toEqual([10, 20, 15, 8, 25, 30, 12, 20]);
    expect(logistic.read(300).biomassKg.map(Math.round)).toEqual([100, 200, 150, 80, 250, 300, 120, 200]);
    expect(logistic.read(300).totalKg).toBeCloseTo(1400, 6);
    expect(Math.max(...series.timesDay.map((day: number) => Math.abs(pure.biomassAt(day) - 140)))).toBeLessThan(6e-10);
  });

  it('refuse une provenance, un voisin ou un horodatage incohérent', () => {
    expect(() => readReference({ ...fixture, provenance: { kind: 'qss3' } })).toThrow(/référence ODE/);
    expect(() => readReference({ ...fixture, edges: [{ ...fixture.edges[0], targetId: 'inconnu' }] })).toThrow(/référence ODE/);
    expect(() => readReference({ ...fixture, scenarios: {
      ...fixture.scenarios,
      pure: { ...fixture.scenarios.pure, timesDay: [0, ...fixture.scenarios.pure.timesDay.slice(0, -1)] },
    } })).toThrow(/référence ODE/);
  });
});

describe('Encodage du graphe', () => {
  it('applique une palette fixe et borne les couleurs hors de son domaine', () => {
    expect(densityColor(0).fill).toBe('rgb(237,245,245)');
    expect(densityColor(140).fill).toBe('rgb(19,62,90)');
    expect(densityColor(-1)).toEqual(densityColor(0));
    expect(densityColor(200)).toEqual(densityColor(140));
    expect(densityColor(scenarios.pure.read(0).densityKgKm2[0]!))
      .toEqual(densityColor(scenarios.logistic.read(0).densityKgKm2[0]!));
  });

  it('inverse le déplacement, borne l’intensité et masque les flux négligeables', () => {
    const segment = visibleSegment(topology.populations[0]!, topology.populations[1]!);
    expect(segment).toEqual({ start: { x: 163, y: 78 }, end: { x: 475 - radius(topology.populations[1]!) - 4, y: 78 } });
    const forward = flowOverlay(segment, 11.2, 0.2)!;
    const reverse = flowOverlay(segment, -11.2, 0.2)!;
    expect(forward.direction).toBe('forward');
    expect(reverse.direction).toBe('reverse');
    expect(reverse.arrow).not.toBe(forward.arrow);
    expect(flowOverlay(segment, 11.2, 0.4)!.particles[0]!.x).toBeGreaterThan(forward.particles[0]!.x);
    expect(flowOverlay(segment, -11.2, 0.4)!.particles[0]!.x).toBeLessThan(reverse.particles[0]!.x);
    for (const { x } of [...forward.particles, ...reverse.particles]) {
      expect(x).toBeGreaterThanOrEqual(segment.start.x);
      expect(x).toBeLessThanOrEqual(segment.end.x);
    }
    expect(flowOverlay(segment, 0, 0)).toBeNull();
    expect(flowOverlay(segment, -0.00099, 0)).toBeNull();
    const weak = flowOverlay(segment, flowThreshold, 0)!;
    expect(weak.particles).toHaveLength(1);
    expect(weak.opacity).toBeLessThan(forward.opacity);
    expect(flowOverlay(segment, 1e6, 0.2)).toEqual(forward);
  });
});
