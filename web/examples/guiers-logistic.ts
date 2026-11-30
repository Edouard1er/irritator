import { caps, parseResult, requestSchema, type RunRequest } from '../packages/contracts/index.js';
import type { GuiersGrid } from '../packages/contracts/guiers-spatial.js';
import { buildRequest, lakeQuantumFraction, linearInitials, sigmoidInitials } from './logistic-grid.js';
import { lakeMaxAlpha } from './logistic-lake.js';
import { restoreLakeSamples } from './logistic-lake-run.js';
import single from './logistic-single-v1.json' with { type: 'json' };

export const guiersLogisticDefaults = { initialKgM2: 0.0005, capacityKgM2: 0.001, growthPerDay: 0.035, days: 20 };
export const guiersDistributions = ['density', 'biomass', 'ratio', 'linear', 'sigmoid'] as const;
export type GuiersDistribution = typeof guiersDistributions[number];
export type GuiersLogisticParams = typeof guiersLogisticDefaults;
export type GuiersLogisticInputs = GuiersLogisticParams & {
  distribution?: GuiersDistribution; intensity?: number;
};
export interface GuiersLogisticResult {
  kind: 'irritator.guiers.autonomous-result'; version: 1; identity: string;
  parameters: GuiersLogisticInputs;
  cells: { id: string; samples: { time: number; value: number }[] }[];
}

/** Convert a domain mean density into local masses. Model time is days, biomass is kg. */
export function guiersLogisticCells(grid: GuiersGrid, parameters: GuiersLogisticInputs) {
  const { initialKgM2, capacityKgM2, growthPerDay, days, distribution = 'density', intensity = 0 } = parameters;
  if (![initialKgM2, capacityKgM2, growthPerDay, days].every(Number.isFinite) ||
    initialKgM2 < 0 || initialKgM2 > capacityKgM2 || capacityKgM2 <= 0 || growthPerDay < 0 ||
    days < 1 || days > 365 || !Number.isInteger(days)) throw new RangeError('Paramètres logistiques invalides.');
  if (!guiersDistributions.includes(distribution) || !Number.isFinite(intensity) || intensity < 0 || intensity > lakeMaxAlpha)
    throw new RangeError('Distribution ou intensité du gradient invalide.');
  const areas = grid.cells.map(cell => cell.waterAreaM2);
  const total = initialKgM2 * areas.reduce((sum, area) => sum + area, 0);
  const capacities = areas.map(area => capacityKgM2 * area);
  const ratio = initialKgM2 / capacityKgM2;
  let initials: number[] | undefined;
  if (intensity > 0 && (distribution === 'linear' || (distribution === 'sigmoid' && ratio > 0 && ratio < 1))) {
    const [, south, , north] = grid.displayBoundsIndices;
    const positions = grid.cells.map(cell => (north - cell.yIndex - 0.5) / (north - south));
    initials = distribution === 'linear' ? linearInitials(areas, positions, intensity, total, false) :
      sigmoidInitials(capacities, positions, intensity, total, ratio);
  }
  return grid.cells.map((cell, index) => {
    const capacity = capacities[index]!;
    const initial = distribution === 'biomass' ? total / grid.cells.length :
      distribution === 'ratio' ? ratio * capacity : initials?.[index] ?? initialKgM2 * cell.waterAreaM2;
    return { cellId: cell.id, id: cell.id.replaceAll(':', '_'), initial, capacity,
      quantum: Math.max(1e-9, capacity * lakeQuantumFraction), growth: growthPerDay };
  });
}

/** Use the existing QSS3 graph and request limits. */
export function guiersLogisticPlan(grid: GuiersGrid, parameters: GuiersLogisticInputs,
  samplingInterval = single.model.observations[0]!.samplingInterval) {
  const { days } = parameters;
  const cells = guiersLogisticCells(grid, parameters);
  const perCell = Math.ceil(days / samplingInterval) + 2;
  const batchSize = Math.min(Math.floor(caps.maxComponents / single.model.components.length),
    Math.floor(caps.maxConnections / single.model.connections.length),
    requestSchema.properties.model.properties.observations.maxItems, Math.floor(caps.maxPoints / perCell));
  if (batchSize < 1) throw new RangeError('Horizon trop grand pour les limites du runner.');
  const batches = [];
  for (let offset = 0; offset < cells.length; offset += batchSize) {
    const members = cells.slice(offset, offset + batchSize);
    const request = buildRequest(`guiers-autonomous-${grid.resolutionM}-${batches.length+1}`, members, { start: 0, end: days });
    for (const observation of request.model.observations) observation.samplingInterval = samplingInterval;
    batches.push({ members, request });
  }
  return batches;
}

export async function runGuiersLogistic(grid: GuiersGrid, identity: string, parameters: GuiersLogisticInputs,
  run: (request: RunRequest) => Promise<unknown>, samplingInterval?: number): Promise<GuiersLogisticResult> {
  const cells: GuiersLogisticResult['cells'] = [];
  for (const { members, request } of guiersLogisticPlan(grid, parameters, samplingInterval)) {
    const result = parseResult(await run(request), request);
    for (const [i, observation] of result.observations.entries()) {
      const c = members[i]!;
      const samples = samplingInterval === 1 && parameters.distribution !== undefined && observation.samples.length < parameters.days + 1
        ? restoreLakeSamples(observation.samples, 0, parameters.days, 1, parameters.days + 1, observation.component)
        : observation.samples;
      if (samples[0]!.time !== 0 || Math.abs(samples[0]!.value - c.initial) > 1e-9 * Math.max(1, c.initial) ||
        (samplingInterval === 1 && parameters.distribution !== undefined &&
          (samples.length !== parameters.days + 1 || samples.some((s, day) => s.time !== day))) ||
        samples.some(s => s.value < 0 || s.value > Math.max(c.initial, c.capacity) + Math.max(1e-9, 5 * c.quantum))) {
        throw new Error(`Trajectoire native incohérente pour ${c.cellId}.`);
      }
      cells.push({ id: c.cellId, samples });
    }
  }
  return { kind: 'irritator.guiers.autonomous-result', version: 1, identity, parameters, cells };
}
