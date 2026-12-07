import type { CampaignPreview, CampaignPressureComparison, CampaignRun } from '../../../../packages/contracts/guiers-campaign.js';
import { coupledCellColumns, coupledFrameAt, type CoupledResult } from '../../../../packages/contracts/guiers-coupled.js';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology.js';
import { effortAt, type FishingResult } from '../../../../packages/contracts/guiers-fishing.js';
import { reserveScienceAt } from '../../../../packages/contracts/guiers-reserve-observations.js';
import type { FishingReserve } from '../../../../packages/contracts/guiers-reserves.js';
import { restoreBoat, type ArchivedFleet, type CompactBoat, type ExperimentManifest, type ExperimentSummary,
  type RoutePattern } from '../../../../packages/contracts/guiers-experiments.js';
import { archiveError, type ExperimentStore, sha256 } from './guiers-experiment-store.js';
import { navigationGraph } from './guiers-mobility.js';
import { campaignPlacements } from '../../../../packages/contracts/guiers-campaign-placements.js';

type Science = { mode: 'fishing'; runId: string } |
  ({ mode: 'coupled' } & Omit<CoupledResult, 'activity'>) |
  ({ mode: 'ecology' } & Omit<EcologyResult, 'activity'>);
type Activity = Omit<FishingResult, 'boats' | 'runId'>;

export function summarizeCampaign(preview: CampaignPreview): ExperimentSummary {
  const { document: { configuration }, resources, target } = preview;
  return { campaignId: configuration.id, horizonDays: configuration.endDay, boats: resources.boats, cycles: resources.cycles,
    mechanisms: target.mode === 'ecology' ? Object.entries(target.ecology.mechanisms).filter(([, active]) => active).map(([name]) => name)
      : target.mode === 'coupled' ? ['diffusion', 'fishing'] : ['fishing'],
    reserves: (configuration.reserves?.reserves ?? []).map(reserve => ({ id: reserve.id, policy: reserve.policy,
      coefficient: reserve.application?.mode === 'residual-pressure' ? reserve.application.coefficient : null })) };
}

export function summarizeResult(run: CampaignRun): Partial<ExperimentSummary> {
  const activity = run.mode === 'fishing' ? run.result : run.result.activity;
  const nominalKmHours = effortAt(activity.effort.lake, activity.endDay).cumulativeKmHours;
  const effort = { nominalKmHours, effectiveKmHours: activity.pressure?.total.effectiveKmHours ?? nominalKmHours };
  if (run.mode === 'fishing') return effort;
  return { ...effort, observations: run.result.series.dates.length, biomassKg: run.result.series.mass.at(-3)!,
    catchesKg: run.result.series.mass.at(-2)!, maxResidualKg: run.result.diagnostics.maximumMassResidualKg };
}

export function pressureSummary(run: CampaignRun, original: CampaignPreview, reserve: FishingReserve, coefficient: number | null): CampaignPressureComparison {
  if (run.mode === 'fishing') throw new Error('La comparaison exige un résultat couplé.');
  const { result } = run;
  const frame = result.series.dates.length - 1;
  const [biomassKg, catchesKg, residualKg] = result.series.mass.slice(-3) as [number, number, number];
  const nominalKmHours = effortAt(result.activity.effort.lake, result.activity.endDay).cumulativeKmHours;
  const effectiveKmHours = result.activity.pressure?.total.effectiveKmHours ?? nominalKmHours;
  return { coefficient, originalCampaignSha256: original.document.sha256, originalNativeSha256: original.native.sha256,
    campaignSha256: run.campaignSha256, nativeSha256: run.nativeSha256, runnerSha256: run.runnerSha256, runId: result.runId,
    nominalKmHours, effectiveKmHours, avoidedKmHours: nominalKmHours - effectiveKmHours, biomassKg, catchesKg, residualKg,
    retainedKg: result.recovery?.series.mass.at(-3) ?? null, recoveredKg: result.recovery?.series.mass.at(-2) ?? null,
    productionKg: result.kind === 'guiers-ecology' ? result.series.productionTotalKg[frame]! : 0,
    reserve: reserveScienceAt(result, frame, reserve) };
}

export function packBoat(boat: FishingResult['boats'][number], routes: Record<string, RoutePattern>): CompactBoat {
  return { ...boat, trips: boat.trips.map(({ segments, events, ...trip }) => {
    const pattern: RoutePattern = {
      segments: segments.map(({ fromDay: _from, toDay: _to, ...geometry }) => geometry),
      events: events.map(({ day: _day, nativeId: _id, ...event }) => event),
    };
    const route = sha256(JSON.stringify(pattern));
    routes[route] ??= pattern;
    return { ...trip, route, dates: segments.map(({ fromDay, toDay }) => [fromDay, toDay]),
      eventDays: events.map(event => event.day), eventNativeIds: events.map(event => event.nativeId) };
  }) };
}

export function storeResult(store: ExperimentStore, run: CampaignRun, objects: ExperimentManifest['objects']) {
  const activity = run.mode === 'fishing' ? run.result : run.result.activity;
  const science = run.mode === 'fishing' ? { runId: run.result.runId, mode: run.mode } : (() => {
    const { activity: _activity, ...result } = run.result;
    return { ...result, mode: run.mode };
  })();
  const { boats, ...stationary } = activity;
  if ('runId' in stationary) delete stationary.runId;
  const routes: Record<string, RoutePattern> = {};
  const fleet: ArchivedFleet = { boats: [], timings: {} };
  for (const [index, boat] of boats.entries()) {
    const encoded = packBoat(boat, routes);
    objects[`boat-${index + 1}`] = store.put(encoded);
    fleet.boats.push({ id: boat.id, initialSite: boat.initialSite, trips: encoded.trips.map(trip => {
      const timing = sha256(JSON.stringify(trip.dates));
      fleet.timings[timing] ??= trip.dates;
      return { route: trip.route, timing, startDay: trip.startDay, finishDay: trip.finishDay,
        destination: trip.destination, ...(trip.returnSite ? { returnSite: trip.returnSite } : {}) };
    }) });
  }
  objects.science = store.put(science);
  objects.activity = store.put(stationary);
  objects.routes = store.put(routes);
  objects.fleet = store.put(fleet);
  const usedSites = new Set(activity.geometries.map(geometry => geometry.siteId));
  const addedSites = campaignPlacements.sites.filter(site => usedSites.has(site.id));
  objects.navigation = store.put(addedSites.length ? { ...navigationGraph, sites: [...navigationGraph.sites, ...addedSites] } : navigationGraph);
}

export function readBoat(store: ExperimentStore, objects: ExperimentManifest['objects'], index: number) {
  const encoded = store.read<CompactBoat>(objects[`boat-${index + 1}`]);
  const routes = store.read<Record<string, RoutePattern>>(objects.routes);
  return restoreBoat(encoded, routes);
}

export function readScience(store: ExperimentStore, objects: ExperimentManifest['objects']) {
  return store.read<Science>(objects.science);
}

export function readActivity(store: ExperimentStore, objects: ExperimentManifest['objects']) {
  return store.read<Activity>(objects.activity);
}

export function scientificReplayEqual(store: ExperimentStore, before: ExperimentManifest, after: ExperimentManifest) {
  const normalize = (objects: ExperimentManifest['objects']) => {
    const science = readScience(store, objects);
    const { diagnostics: _activityDiagnostics, ...activity } = readActivity(store, objects);
    if (science.mode === 'fishing') return { activity };
    const { runId: _id, diagnostics: _diagnostics, ...observations } = science;
    return { observations, activity };
  };
  if (JSON.stringify(normalize(before.objects)) !== JSON.stringify(normalize(after.objects))) return false;
  for (const [key, ref] of Object.entries(before.objects))
    if ((key.startsWith('boat-') || ['routes', 'navigation', 'fleet'].includes(key)) && after.objects[key]?.sha256 !== ref.sha256)
      return false;
  return true;
}

export function observationFrame(store: ExperimentStore, objects: ExperimentManifest['objects'], day: number) {
  const science = readScience(store, objects);
  if (science.mode === 'fishing') return { day, populations: [] };
  const { dates, cells, mass, flux } = science.series;
  const frame = coupledFrameAt(dates, day);
  const width = coupledCellColumns.length;
  const ecology = science.kind === 'guiers-ecology' ? science : undefined;
  return { day: dates[frame]!, mass: mass.slice(3 * frame, 3 * frame + 3),
    productionKg: ecology?.series.productionTotalKg[frame],
    recovery: science.recovery?.series.mass.slice(3 * frame, 3 * frame + 3),
    populations: science.cells.map(({ id, areaKm2, initialBiomassKg }, index) => {
      const start = width * (frame * science.cells.length + index);
      return { id, areaKm2, initialBiomassKg, values: cells.slice(start, start + width),
        productionKg: ecology?.series.productionKg[frame * science.cells.length + index] };
    }),
    flux: flux.slice(science.edges.length * frame, science.edges.length * (frame + 1)) };
}

export function selectionDay(value: unknown, limit: number) {
  const day = typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(day) || day < 0 || day > limit) throw archiveError('Date simulée hors horizon.', 400);
  return day;
}
