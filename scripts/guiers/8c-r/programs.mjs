import assert from 'node:assert/strict';
import target from '../../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { reserveGeography } from '../../../web/packages/contracts/guiers-reserve-observations.ts';

const targets = [0.05, 0.10, 0.20];
const idsFor = geometry => [...new Set(geometry.portions.filter(p => p.cellId && p.lengthKm > 0).map(p => p.cellId))];

export function selectZones(cells, edges, catalog, navigation) {
  const lakeArea = cells.reduce((total, cell) => total + cell.areaKm2, 0);
  const index = new Map(cells.map((cell, i) => [cell.id, i]));
  const adjacent = cells.map(() => []);
  for (const { from, to } of edges) {
    adjacent[from].push(to);
    adjacent[to].push(from);
  }
  const wet = Object.fromEntries(catalog.geometries.map(g => [g.id, idsFor(g)]));
  const venue = Object.fromEntries(catalog.geometries.map(g => [g.id, navigation.nodes.find(n =>
    n.id === navigation.sites.find(s => s.id === g.siteId).nodeId).cellId]));
  const density = i => cells[i].initialBiomassKg / cells[i].areaKm2;
  const ranked = cells.map((_, i) => i).sort((a, b) => density(a) - density(b) || a - b);
  const zones = {};
  for (const [name, anchor, exclusions] of [
    ['Z1', index.get(wet.G1.find(id => id !== venue.G1)), [...wet.G2, venue.G2]],
    ['Z2', index.get(wet.G2.find(id => id !== venue.G2)), [...wet.G1, venue.G1]],
    ['faible', ranked[0], []], ['forte', ranked.at(-1), []],
  ]) {
    assert.ok(anchor !== undefined);
    const seen = new Set([anchor, ...exclusions.map(id => index.get(id))]);
    const ordered = [anchor];
    for (const current of ordered) {
      for (const next of [...adjacent[current]].sort((a, b) => a - b)) {
        if (seen.has(next)) continue;
        seen.add(next);
        ordered.push(next);
      }
    }
    const areas = ordered.map((cell, i) => cells[cell].areaKm2);
    for (let i = 1; i < areas.length; i++) areas[i] += areas[i - 1];
    for (const target of targets) {
      const best = areas.reduce((winner, area, i) => Math.abs(area / lakeArea - target)
        < Math.abs(areas[winner] / lakeArea - target) ? i : winner, 0);
      const cellIds = ordered.slice(0, best + 1).map(i => cells[i].id);
      const geo = reserveGeography(cells, edges, cellIds);
      const id = name + '-' + Math.round(100 * target);
      zones[id] = {
        id, name, cellIds, target, anchor: cells[anchor].id, anchorDensityKgKm2: density(anchor), exclusions,
        areaKm2: geo.areaKm2, proportion: geo.areaKm2 / lakeArea, boundaryCount: geo.boundary.length,
        neighbors: geo.neighbors.map(i => cells[i].id),
        initialDensityKgKm2: geo.members.reduce((sum, i) => sum + cells[i].initialBiomassKg, 0) / geo.areaKm2,
        intersectionKm: Object.fromEntries(catalog.geometries.map(g => [g.id, g.portions
          .filter(p => cellIds.includes(p.cellId)).reduce((sum, p) => sum + p.lengthKm, 0)])),
      };
    }
  }
  assert.ok(density(ranked[0]) < density(ranked.at(-1)));
  assert.ok(Math.abs(zones['Z1-5'].proportion - zones['Z2-5'].proportion) <= 0.005);
  return zones;
}

export function weekly(program, endDay) {
  return { ...program, endDay, boats: program.boats.map(boat => ({ ...boat,
    trips: Array.from({ length: Math.ceil(endDay / 7) }, (_, i) => boat.trips.map(trip => ({
      ...trip, id: trip.id + '-s' + (i + 1),
      timing: 'startDay' in trip.timing ? { startDay: trip.timing.startDay + i * 7 } : trip.timing,
    }))).flat(),
  })) };
}

function filterCycles(program, keep) {
  const boats = program.boats.map((boat, i) => {
    let enabled = false;
    return { ...boat, trips: boat.trips.filter(trip => {
      if (trip.operation === 'deploy') enabled = keep(trip, i);
      return enabled;
    }) };
  });
  const used = new Set(boats.flatMap(boat => boat.trips.map(trip => trip.netId)));
  return { ...program, boats, nets: program.nets.filter(net => used.has(net.id)) };
}

const postpone = (trip, days) => 'startDay' in trip.timing
  ? { ...trip, timing: { startDay: trip.timing.startDay + days } } : trip;

export function makeCampaign(horizon, makePreset, catalog) {
  const reference = makePreset(catalog, 'reference');
  const fleet = makePreset(catalog, 'S0');
  const staggered = { ...fleet, boats: fleet.boats.map((boat, i) =>
    ({ ...boat, trips: boat.trips.map(trip => postpone(trip, i >= 5 ? 2 : 0)) })) };
  const secondSite = catalog.geometries.find(row => row.id === 'G2').siteId;
  function move(program, shouldMove, speedKmh = horizon === 7 ? 6 : 8) {
    const moving = new Set(program.boats.filter((_, i) => shouldMove(i)).map(boat => boat.id));
    return { ...program, nets: program.nets.map(net => moving.has(net.boatId) ? { ...net, geometryId: 'G2' } : net),
      boats: program.boats.map(boat => moving.has(boat.id) ? { ...boat, initialSite: 'X3',
        trips: boat.trips.map(trip => ({ ...trip, origin: 'X3', destination: secondSite, speedKmh })) } : boat) };
  }
  const base = horizon === 7 ? staggered : weekly(reference, horizon);
  const rest = filterCycles(base, () => false);
  const config = (zone, startDay, endDay) => ({ zone, startDay, endDay });
  const central = (start, end) => config('Z1-5', start, end);
  const short = horizon === 7 ? central(2, 4) : central(0, Math.min(horizon, 30));
  const reduced = horizon === 7 ? filterCycles(base, (_, i) => i < 5)
    : filterCycles(base, trip => trip.timing.startDay >= short.endDay);
  const shifted = move(base, i => horizon !== 7 || i >= 5);
  const trial = (id, program, closed = [], extra = {}) => ({ id, program, closed, ...extra });
  const cases = [
    trial('ER0', base, [], { oracle: true }), trial('ER1-temoin', rest),
    trial('ER1', rest, [short]), trial('ER2', reduced, [short]), trial('ER3', shifted, [short], { oracle: true }),
    trial('ER4', shifted), trial('ER5', reduced),
    trial('ER8-reduction', rest, [central(0, null)]),
    trial('ER8-redistribution', move(base, () => true), [central(0, null)]),
    trial('rejet-programme-incompatible', base, [short], { reject: 'ACTIVE_RESERVE' }),
  ];
  if (horizon === 7) {
    cases.push(
      ...['S0', 'S1', 'S2'].map(preset => trial(preset, makePreset(catalog, preset))),
      trial('ER6-Z2', reduced, [config('Z2-5', 2, 4)], { zone: 'Z2-5' }),
      trial('ER6-Z2-programme-initial', base, [config('Z2-5', 2, 4)], { zone: 'Z2-5' }),
      trial('ER6-faible', reduced, [config('faible-5', 2, 4)], { zone: 'faible-5' }),
      trial('ER6-forte', reduced, [config('forte-5', 2, 4)], { zone: 'forte-5' }),
      ...[10, 20].map(size => trial('ER6-surface-' + size, reduced,
        [config('Z1-' + size, 2, 4)], { zone: 'Z1-' + size })),
      trial('ER7-1j', reduced, [central(2, 3)]),
      trial('ER7-reouverture', base, [central(1.5, 2)]),
      trial('ER7-superposition', reduced, [short, config('Z1-10', 2.5, 4.5)]),
      trial('ER3-grille-0.1', shifted, [short], { grid: 0.1 }),
    );
  } else {
    cases.push(trial('rejet-releve-Z2-6kmh', move(base, () => true, 6), [short], { reject: 'INVALID_FISHING_PLAN' }));
    for (const duration of [7, 30, 60].filter(days => days <= horizon)) {
      const window = central(0, duration);
      cases.push(trial('ER7-' + duration + 'j', filterCycles(base,
        trip => trip.timing.startDay >= duration), [window]));
    }
  }
  return cases;
}

export function requestFor(trial, zones, grid) {
  const reserves = trial.closed.map(({ zone, startDay, endDay }, index) => ({
    id: zone + '-' + (index + 1), name: 'Réserve expérimentale ' + zone, cellIds: zones[zone].cellIds,
    startDay, endDay, policy: 'fishing', pattern: 'diagonal', provenance: '8C-R · HydroLAKES H', status: 'experimental',
  }));
  return { schemaVersion: 1, betaKmPerDay: 0.05, sampleStepDay: trial.grid ?? grid,
    program: { ...trial.program, ...(reserves.length ? {
      reserves: { schemaVersion: 1, partsSha256: target.partsSha256, reserves },
    } : {}) } };
}
