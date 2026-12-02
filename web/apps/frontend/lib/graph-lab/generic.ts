import type { GenericGraph, GenericPopulation, GenericExchange } from '../../../../packages/contracts/graph-generic.js';
import { makeTopology } from './reference';
import layout from './topology-6d.json';

export const presets = {
  pair: 'Deux populations',
  cross: 'Graphe en croix',
  historical: 'Graphe 6D',
  grid: 'Grille 5 × 5',
} as const;

export type Preset = keyof typeof presets;

export function newPopulation(id: string, x: number, y: number, initialBiomassKg = 0): GenericPopulation {
  return { id, position: { x, y }, initialBiomassKg, areaKm2: 1, growthPerDay: 0, capacityDensityKgKm2: 100 };
}

export function newExchange(id: string, a: string, b: string): GenericExchange {
  return { id, sourceId: a < b ? a : b, targetId: a < b ? b : a, conductanceKm2PerDay: 0.05 };
}

export function presetGraph(preset: Preset): GenericGraph {
  const graph: GenericGraph = { schemaVersion: 1, kind: 'graph-generic', observationProfile: 'complete',
    simulation: { beginDay: 0, endDay: 120, quantumKg: 0.001, sampleStepDay: 0.5 }, populations: [], edges: [] };
  switch (preset) {
    case 'pair':
      graph.populations = [newPopulation('A', 205, 225, 100),
        { ...newPopulation('B', 455, 225, 100), areaKm2: 3 }];
      graph.edges = [newExchange('AB', 'A', 'B')];
      break;
    case 'cross':
      graph.simulation.endDay = 60;
      graph.populations = [newPopulation('C0', 330, 225, 100), newPopulation('C1', 330, 85),
        newPopulation('C2', 520, 225), newPopulation('C3', 330, 365), newPopulation('C4', 140, 225)];
      graph.edges = graph.populations.slice(1).map(({ id }) => newExchange('E' + id.slice(1), 'C0', id));
      break;
    case 'historical':
      graph.simulation.endDay = 1000;
      graph.simulation.sampleStepDay = 0.1;
      graph.populations = layout.nodes.map(({ id, x, y, initialBiomassKg, areaKm2, capacityDensityKgKm2 }) => ({
        id, position: { x, y }, initialBiomassKg, areaKm2, capacityDensityKgKm2, growthPerDay: 0,
      }));
      graph.edges = layout.edges.map(edge => ({ ...edge }));
      break;
    case 'grid':
      graph.simulation.endDay = 400;
      graph.simulation.sampleStepDay = 1;
      for (let row = 0; row < 5; row++)
        for (let col = 0; col < 5; col++) {
          const id = 'C' + row + col;
          graph.populations.push(newPopulation(id, 110 + 110 * col, 55 + 82 * row, row === 2 && col === 2 ? 100 : 0));
          if (row < 4) graph.edges.push(newExchange('E' + row + col + 'V', id, 'C' + (row + 1) + col));
          if (col < 4) graph.edges.push(newExchange('E' + row + col + 'H', id, 'C' + row + (col + 1)));
        }
  }
  return graph;
}

export function genericTopology(graph: GenericGraph) {
  return makeTopology(graph.populations.map(({ position, ...node }) =>
    ({ ...node, ...position, quantumKg: graph.simulation.quantumKg })), graph.edges);
}
