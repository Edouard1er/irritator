import { readFileSync } from 'node:fs';

export const witness = JSON.parse(readFileSync(new URL('./J.json', import.meta.url)));
const { cells: [small], shares: [net] } = witness.config.ecology;
const trip = (net, operation, startDay) => ({ net, operation, startDay, stages: [], arrivalStage: 0, speedKmh: 6 });
const cell = (areaKm2, density) => ({ areaKm2, initialBiomassKg: areaKm2 * density });
const edge = (from, to, conductance) => ({ from, to, conductance });

function scenario(cells, shares, trips, edges = [], endDay = 1, quantumDensity = 0.001) {
  return { schemaVersion: 1, endDay, trips, netCount: Math.max(0, ...[...trips, ...shares].map(row => row.net + 1)),
    ecology: { cells, shares, edges, sampleStepDay: 0.05, quantumDensity } };
}

export function fixtures(crossing) {
  const t = 0.89662789864896941;
  const simultaneous = 0.94290714671568754;
  const pose = [trip(0, 0, 0)];
  const reserve = [{ cell: 0, start: 0.8, end: 1.1 }];
  return {
    N0: { config: witness.config },
    N1: { config: scenario([small], [net], pose, [], 0.5) },
    N2: { config: scenario([cell(small.areaKm2, 0)], [net], pose) },
    N3: { config: scenario([small], [net], pose, [], 30) },
    N4: { config: scenario([cell(small.areaKm2, 0), cell(small.areaKm2, 20)], [net], pose, [edge(0, 1, 2e-5)]) },
    N5: { config: scenario([small], [net, { ...net, net: 1, lengthKm: 0.002 }],
      [trip(0, 0, 0), trip(1, 0, 0)]) },
    N6: { config: scenario([small, cell(small.areaKm2, 30), cell(small.areaKm2, 0)], [net],
      pose, [edge(0, 1, 3e-5), edge(0, 2, 1e-5)]) },
    N7: { config: scenario([small], [net, { ...net, net: 1, lengthKm: 0.0005 }],
      [...pose, trip(0, 1, crossing - 1e-8), trip(0, 2, crossing), trip(1, 0, crossing + 1e-8)]) },
    N8: { config: scenario([small], [net], [...pose, trip(0, 2, 0.8), trip(0, 0, 1.1), trip(0, 2, 1.2)], [], 1.5),
      reserves: reserve },
    N9: { config: scenario([small, cell(small.areaKm2, 0)], [net, { ...net, cell: 1 }, { ...net, net: 1, cell: 1 }],
      [...pose, trip(1, 0, simultaneous), trip(0, 2, simultaneous)],
      [edge(0, 1, 1e-7)], 1, 0.001), coincidentInIsolatedJ: { t, simultaneous } },
    N10: { config: scenario([cell(4e-6, 1e-8), cell(4.1e-6, 0), cell(4.2e-6, 1)],
      [{ ...net, lengthKm: 0.1, beta: 0.5 }, { ...net, cell: 1, beta: 0 }, { ...net, net: 1, cell: 2 }],
      pose, [], 0.01, 1e-6) },
    N11: { config: scenario([small], [net, { ...net, net: 1 }],
      [trip(0, 0, 0.5), trip(0, 2, 0.5 + Number.EPSILON / 2), trip(1, 0, 0.5 + Number.EPSILON)],
      [], 0.6), historicalCalendarBins: [2 ** -9, 2 ** 53] },
  };
}

export function events(config) {
  return config.trips.map(({ startDay, stages, arrivalStage, speedKmh, net, operation }) => {
    const day = stages.slice(0, arrivalStage).reduce((time, stage) => time +
      (stage.waitDay ?? stage.lengthM / (24000 * speedKmh)), startDay);
    return [day, net, operation];
  }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
