import { ApiError } from '../../../../packages/contracts/index.js';
import { freemem } from 'node:os';

const mib = 1024 * 1024;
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
  processMemoryBytes: budget('PROCESS_MEMORY_BYTES', 0, 1024 * mib),
  requestBytes: budget('REQUEST_BYTES', mib / 2, 4 * mib),
  nativeBytes: budget('NATIVE_BYTES', mib / 2, 16 * mib),
  responseBytes: budget('RESPONSE_BYTES', 8 * mib, 160 * mib),
  observationValues: budget('OBSERVATION_VALUES', 1_000_000, 32 * mib),
  navigationModels: budget('NAVIGATION_MODELS', 10_100, 300_000),
  navigationStages: budget('NAVIGATION_STAGES', 10_000, 285_000),
  boats: budget('BOATS', 100, 2_048),
  nets: budget('NETS', 100, 4_000),
  operations: budget('OPERATIONS', 300, 12_000),
  contributions: budget('CONTRIBUTIONS', 1_000, 12_000),
  campaignBoats: budget('PREPARED_BOATS', 306, 2_048),
  campaignCycles: budget('PREPARED_CYCLES', 306, 12_000),
  campaignEquipment: budget('PREPARED_EQUIPMENT', 1_000, 8_000),
  endDay: budget('END_DAY', 100, 365),
  ecologyEndDay: budget('ECOLOGY_END_DAY', 7, 365),
  timeoutMs: budget('TIMEOUT_MS', 35_000, 180_000),
  previewBytes: budget('PREVIEW_BYTES', 32 * mib, 64 * mib),
  previewCount: budget('PREVIEW_COUNT', 8, 16),
  previewTtlMs: budget('PREVIEW_TTL_MS', 30 * 60_000, 2 * 60 * 60_000),
};

export function checkGuiersAvailableMemory() {
  if (!guarded) return;
  // Reserve space for the child, decoded data and a margin for the workstation.
  checkGuiersBudget('octets de mémoire libre avant exécution',
    guiersBudget.processMemoryBytes + 4 * guiersBudget.responseBytes + 256 * mib,
    freemem(), 'GUIERS_PROCESS_MEMORY_BYTES / GUIERS_RESPONSE_BYTES', 'API', 'MEMORY_LIMIT');
}

export function checkGuiersBudget(resource: string, requested: number, available: number,
  variable: string, layer = 'API', code = 'COMPUTATION_LIMIT') {
  if (requested > available) throw new ApiError(code,
    `${layer} · budget opérationnel (${resource}) : ${requested} demandés, ${available} disponibles. Réglage ${variable}.`, 422);
}
