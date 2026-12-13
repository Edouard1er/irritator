import { ApiError } from '../../../../packages/contracts/index.js';
import { freemem } from 'node:os';
import type { CampaignConflict, CampaignPreview } from '../../../../packages/contracts/guiers-campaign.js';

const mib = 1024 * 1024;
export const workshopMemoryMargin = 256 * mib;
const guarded = Boolean(process.env.GUIERS_PROCESS_MEMORY_BYTES);
function budget(name: string, fallback: number, guardedMaximum = fallback) {
  const value = process.env[`GUIERS_${name}`];
  if (value === undefined) return fallback;
  const parsed = Number(value);
  const maximum = guarded ? guardedMaximum : fallback;
  if (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum)
    throw new Error(`GUIERS_${name} doit être un entier entre 1 et ${maximum}.`);
  return parsed;
}

export const guiersBudget = {
  processMemoryBytes: budget('PROCESS_MEMORY_BYTES', 0, 1536 * mib),
  requestBytes: budget('REQUEST_BYTES', mib / 2, 4 * mib),
  nativeBytes: budget('NATIVE_BYTES', mib / 2, 32 * mib),
  responseBytes: budget('RESPONSE_BYTES', 8 * mib, 160 * mib),
  observationValues: budget('OBSERVATION_VALUES', 1_000_000, 32 * mib),
  navigationModels: budget('NAVIGATION_MODELS', 10_100, 900_000),
  navigationStages: budget('NAVIGATION_STAGES', 10_000, 850_000),
  boats: budget('BOATS', 100, 2_048),
  nets: budget('NETS', 100, 4_000),
  operations: budget('OPERATIONS', 300, 12_000),
  contributions: budget('CONTRIBUTIONS', 1_000, Math.floor(32 * mib / 40)),
  campaignBoats: budget('PREPARED_BOATS', 306, 2_048),
  campaignCycles: budget('PREPARED_CYCLES', 306, 12_000),
  campaignEquipment: budget('PREPARED_EQUIPMENT', 1_000, 8_000),
  adaptiveCombinations: budget('ADAPTIVE_COMBINATIONS', 12_000, 100_000),
  adaptivePlacements: budget('ADAPTIVE_PLACEMENTS', 60_000, 500_000),
  adaptiveQuotaNodes: budget('ADAPTIVE_QUOTA_NODES', 30_000, 500_000),
  endDay: budget('END_DAY', 100, 365),
  ecologyEndDay: budget('ECOLOGY_END_DAY', 7, 365),
  timeoutMs: budget('TIMEOUT_MS', 35_000, 180_000),
  previewBytes: budget('PREVIEW_BYTES', 32 * mib, 64 * mib),
  previewCount: budget('PREVIEW_COUNT', 8, 16),
  previewTtlMs: budget('PREVIEW_TTL_MS', 30 * 60_000, 2 * 60 * 60_000),
};

export function guiersFineArchiveTimeout({ target, document, resources }: CampaignPreview): number | undefined {
  // The exact seven-day H-100 witness completed in 522 s during qualification.
  // This workstation allowance uses the regular memory, output and cancellation guards.
  if (process.env.GUIERS_11H1_FINE_ARCHIVE === '1' && target.mode === 'ecology' &&
      target.reference?.id === 'H-100' && document.configuration.endDay === 7 && resources.boats === 100)
    return 900_000;
}

export function checkGuiersAvailableMemory() {
  if (!guarded) return;
  // Reserve space for the child, decoded data and a margin for the workstation.
  checkGuiersBudget('octets de mémoire libre avant exécution',
    guiersBudget.processMemoryBytes + 4 * guiersBudget.responseBytes + workshopMemoryMargin,
    freemem(), 'GUIERS_PROCESS_MEMORY_BYTES / GUIERS_RESPONSE_BYTES', 'API', 'MEMORY_LIMIT');
}

export function checkGuiersArchiveMemory(resources: CampaignPreview['resources']) {
  if (!guarded) return;
  checkGuiersBudget('octets de mémoire libre pour runner, validation et archivage',
    estimateGuiersMemory(resources) + workshopMemoryMargin, freemem(),
    'GUIERS_PROCESS_MEMORY_BYTES', 'API', 'MEMORY_LIMIT');
}

export function estimateGuiersMemory(resources: Pick<CampaignPreview['resources'],
  'estimatedNativeModels' | 'stages' | 'estimatedObservationValues' | 'nativeBytes'>) {
  // Windows measurements distinguish the runner's working set and the Node heap
  // holding the validated result. The OS cap remains independent of this estimate.
  const runner = Math.min(guiersBudget.processMemoryBytes, 128 * mib + 1400 * resources.estimatedNativeModels);
  const api = 128 * mib + 1200 * resources.stages + 64 * resources.estimatedObservationValues + 4 * resources.nativeBytes;
  return runner + api;
}

export function checkGuiersBudget(resource: string, requested: number, available: number,
  variable: string, layer = 'API', code = 'COMPUTATION_LIMIT') {
  if (requested > available) throw new ApiError(code,
    `${layer} · budget opérationnel (${resource}) : ${requested} demandés, ${available} disponibles. Réglage ${variable}.`, 422);
}

export function campaignSearchBudget(resource: string, examined: number, available: number, globalLimit?: number) {
  return { resource, requested: examined + 1, available, examined, ...(globalLimit !== undefined && { globalLimit }) };
}

export function campaignSearchConflict(searchBudget: NonNullable<CampaignConflict['searchBudget']>,
  context: Pick<CampaignConflict, 'boatId' | 'cycleId' | 'sessionId' | 'equipmentId'>): CampaignConflict {
  const { resource, examined, requested, available, globalLimit } = searchBudget;
  return { ...context, code: 'BUDGET', category: 'budget', searchBudget,
    message: `${[context.boatId, context.sessionId, context.cycleId].filter(Boolean).join(' · ')} · ${resource} · ` +
      `${examined} examinés, ${requested} demandés, ${available} disponibles pour cette pirogue` +
      (globalLimit === undefined ? '.' : ` (plafond campagne ${globalLimit}).`) };
}
