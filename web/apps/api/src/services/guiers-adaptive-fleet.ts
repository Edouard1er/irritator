import { createHash } from 'node:crypto';
import {
  adaptiveCampaignAlgorithm, assignCampaignPorts, assignCampaignZone, campaignRandom, canonicalCampaignJson,
  type CampaignAssignment, type CampaignBoat, type CampaignBoatResolution, type CampaignConfiguration,
  type CampaignConflict, type CampaignResolution,
} from '../../../../packages/contracts/guiers-campaign.js';
import type { FishingBoat, FishingNet } from '../../../../packages/contracts/guiers-fishing.js';
import { campaignSearchBudget, campaignSearchConflict, guiersBudget } from './guiers-budget.js';

type BoatPlan = { boat: CampaignBoat; program: FishingBoat; nets: FishingNet[]; assignments: CampaignAssignment[];
  diagnostics: CampaignConflict[]; ongoing: Set<string>; regulatory: number; distance: number; theoreticalDepartures?: number;
  sessionAlternative?: boolean; intrinsicHorizonCycles: number; unsearchedSessions: Set<string> };
type Search = { combinations: number; placements: number; rejectedPlacements: number; limited: boolean };
type Choice<T> = { plan: T; units: Record<string, number>; priority: number; preserved: number };
export type PlacementShare = { before: number; available: number; unavailable?: NonNullable<CampaignConflict['searchBudget']> };
const sessionId = (cycle: CampaignBoat['cycles'][number]) => cycle.sessionId ?? cycle.id;
const approximate = 1e-9;

function groupBy<T>(rows: readonly T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

function preference(seed: number, ...fields: (number | string | undefined)[]) {
  for (const char of JSON.stringify(fields)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return campaignRandom(seed >>> 0)();
}

function ordered<T>(nominal: T, candidates: readonly T[]) {
  return [...new Set([nominal, ...candidates])];
}

function* geometryOptions(cycles: CampaignBoat['cycles'], candidates: string[]): Generator<Map<string, string>> {
  if (!cycles.length || !candidates.length) return;
  const indices = cycles.map(() => 0);
  while (true) {
    yield new Map(cycles.map((cycle, i) => [cycle.id, candidates[indices[i]!]!]));
    let cursor = indices.length - 1;
    while (cursor >= 0 && indices[cursor] === candidates.length - 1) indices[cursor--] = 0;
    if (cursor < 0) return;
    indices[cursor] = indices[cursor]! + 1;
  }
}

function cause(rows: CampaignConflict[]): CampaignBoatResolution['state'] {
  if (rows.some(row => row.code === 'BUDGET')) return 'search-limit';
  if (rows.some(row => row.code === 'SPATIAL_QUOTA')) return 'quota';
  if (rows.some(row => row.code === 'RESERVE' && !['navigation', 'presence'].includes(row.restriction?.reason ?? '')))
    return 'regulatory';
  if (rows.some(row => row.category === 'physical' && row.code !== 'DESTINATION_UNREACHABLE')) return 'temporal';
  if (rows.some(row => row.code === 'RESERVE' || row.code === 'DESTINATION_UNREACHABLE' && row.category === 'physical')) return 'access';
  return 'placement';
}

export function adaptFleet<T extends BoatPlan>(configuration: CampaignConfiguration, boats: CampaignBoat[],
  planBoat: (boat: CampaignBoat, share: PlacementShare, forced?: ReadonlyMap<string, string>,
    preferred?: readonly CampaignAssignment[]) => T,
  search: Search, geometryQuotas: Record<string, number> | undefined,
  zoneQuotas: Record<string, number> | undefined, previous?: CampaignResolution) {
  const { adaptive, portAssignments, zoneAssignment, strategy, endDay } = configuration;
  const policy = adaptive!;
  const fixed = new Set(policy.fixedBoatIds);
  const quota = zoneQuotas ?? geometryQuotas;
  const seed = 'seed' in strategy ? strategy.seed : zoneAssignment?.mode === 'random' ? zoneAssignment.seed : 0;
  const oldBoats = new Map(previous?.boats.map(boat => [boat.boatId, boat]));
  const oldAssignments = groupBy(previous?.assignments ?? [], row => row.boatId);
  let activeRemaining = boats.filter(boat => boat.cycles.length).length;
  const quotaRows = quota ? Object.keys(quota).sort() : [];
  const rank = (a: Choice<T>, b: Choice<T>) => b.plan.assignments.length - a.plan.assignments.length ||
    a.plan.regulatory - b.plan.regulatory || b.preserved - a.preserved || a.priority - b.priority;

  const fleet = boats.map(boat => {
    const mutable = !boat.locked && !fixed.has(boat.id);
    const withPorts = mutable && portAssignments ? assignCampaignPorts(boat, portAssignments) : boat;
    let nominal = mutable && zoneAssignment ? assignCampaignZone(withPorts, zoneAssignment) : withPorts;
    const spatialIds = strategy.mode === 'spatial'
      ? (configuration.zones ?? []).map(zone => zone.id).filter(id => !zoneQuotas || (zoneQuotas[id] ?? 0) > 0) : [];
    const automatic = !nominal.zoneId && spatialIds.length > 0 &&
      nominal.cycles.some(cycle => !cycle.zoneId && !cycle.geometryId);
    if (automatic) nominal = { ...nominal, zoneId: spatialIds[Math.floor(preference(seed, boat.id) * spatialIds.length)]! };
    const remaining = Math.max(1, activeRemaining);
    const share = { before: search.placements, available: Math.floor((guiersBudget.adaptivePlacements - search.placements) / remaining) };
    const idle = planBoat({ ...nominal, cycles: [] }, share);
    const diagnostics = new Map<string, CampaignConflict>();
    const remember = (row: CampaignConflict) => {
      const key = JSON.stringify([row.cycleId, row.code, row.restriction?.reason, row.searchBudget?.resource]);
      const old = diagnostics.get(key);
      if (!old || (row.required ?? Infinity) < (old.required ?? Infinity)) diagnostics.set(key, row);
    };
    const alternatives = new Map<string, Choice<T>>();
    let examined = 0;
    let kept: Choice<T> | undefined;
    let prevented: T | undefined;
    const unresolved = new Set<string>();
    const old = oldBoats.get(boat.id)?.retained;
    const prior = oldAssignments.get(boat.id);
    const preferred = new Map(prior?.map(row => [row.cycleId, row.geometryId]));
    const maxCombinations = Math.floor((guiersBudget.adaptiveCombinations - search.combinations) / remaining);
    const combinationLimit = () => campaignSearchBudget('GUIERS_ADAPTIVE_COMBINATIONS', examined, maxCombinations,
      guiersBudget.adaptiveCombinations);
    if (boat.cycles.length) activeRemaining--;
    const test = (variant: CampaignBoat, forced?: Map<string, string>, preserve = false) => {
      if (examined >= maxCombinations) {
        search.limited = true;
        remember(campaignSearchConflict(combinationLimit(), { boatId: boat.id }));
        return undefined;
      }
      if (examined && search.placements - share.before >= share.available) {
        search.limited = true;
        if (![...diagnostics.values()].some(item => item.searchBudget?.resource === 'GUIERS_ADAPTIVE_PLACEMENTS'))
          remember(campaignSearchConflict(campaignSearchBudget('GUIERS_ADAPTIVE_PLACEMENTS', search.placements - share.before,
            share.available, guiersBudget.adaptivePlacements), { boatId: boat.id }));
        return undefined;
      }
      examined++;
      search.combinations++;
      const plan = planBoat(variant, share, forced, preserve || boat.locked ? prior : undefined);
      for (const row of plan.diagnostics) remember(row);
      for (const id of plan.unsearchedSessions) unresolved.add(id);
      if (!plan.assignments.length) {
        prevented ??= plan;
        return plan;
      }
      const units: Record<string, number> = {};
      if (zoneQuotas && variant.zoneId) units[variant.zoneId] = 1;
      if (geometryQuotas) for (const row of plan.assignments) {
        const cycle = plan.boat.cycles.find(candidate => candidate.id === row.cycleId)!;
        if (!boat.zoneId && !cycle.zoneId && !cycle.geometryId)
          units[row.geometryId] = (units[row.geometryId] ?? 0) + 1;
      }
      const priority = policy.mode === 'random' ? preference(seed, boat.id, boat.generation, variant.startSite,
        variant.returnSite, variant.zoneId, ...plan.assignments.map(row => row.geometryId)) : plan.distance;
      const choice = { plan, units, priority, preserved: preserve ?
        plan.assignments.filter(row => preferred.get(row.cycleId) === row.geometryId).length : 0 };
      if (preserve && !quota && plan.assignments.length + plan.intrinsicHorizonCycles === plan.boat.cycles.length &&
          !plan.ongoing.size && plan.assignments.every(row => preferred.get(row.cycleId) === row.geometryId ||
            Boolean(boat.recurrence && !preferred.has(row.cycleId))))
        kept = choice;
      const usage = JSON.stringify(Object.entries(units).sort());
      const former = alternatives.get(usage);
      if (!former || rank(choice, former) < 0) alternatives.set(usage, choice);
      return plan;
    };
    const reviewPlacements = (variant: CampaignBoat, initial: T) => {
      if (variant.locked || variant.recurrence || initial.assignments.length === variant.cycles.length) return true;
      const queue: { plan: T; forced: Map<string, string> }[] = [{ plan: initial, forced: new Map() }];
      const visited = new Set<string>();
      for (const { plan, forced } of queue) {
        for (const row of plan.assignments) {
          if (forced.has(row.cycleId)) continue;
          for (const geometryId of row.candidates) {
            if (geometryId === row.geometryId) continue;
            const choices = new Map(forced).set(row.cycleId, geometryId);
            const key = JSON.stringify([...choices].sort());
            if (visited.has(key)) continue;
            visited.add(key);
            const alternative = test(variant, choices);
            if (!alternative) return false;
            if (alternative.assignments.length === variant.cycles.length) return true;
            queue.push({ plan: alternative, forced: choices });
          }
        }
      }
      return true;
    };
    if (boat.cycles.length) {
      const starts = ordered(nominal.startSite, mutable && portAssignments?.boarding.mode === 'random' ? portAssignments.boarding.candidates : []);
      const linked = mutable && portAssignments?.landing.mode === 'common' && !portAssignments.landing.site;
      const landings = ordered(nominal.returnSite, mutable && portAssignments?.landing.mode === 'random' ? portAssignments.landing.candidates : []);
      const zones = ordered(nominal.zoneId, mutable && zoneAssignment?.mode === 'random' ? zoneAssignment.candidates :
        mutable && automatic ? spatialIds : []);
      if (old && preferred.size && starts.includes(old.startSite) && (linked ? old.returnSite === old.startSite : landings.includes(old.returnSite)) &&
          zones.includes(old.zoneId)) {
        test({ ...nominal, ...old }, undefined, true);
      }
      if (!kept) {
        searchVariants: for (const startSite of starts) for (const returnSite of linked ? [startSite] : landings) for (const zoneId of zones) {
          const { zoneId: _zone, ...rest } = nominal;
          const variant = { ...rest, startSite, returnSite, ...(zoneId && { zoneId }) };
          const initial = test(variant);
          if (!initial) break searchVariants;
          // Fixed calendars have a known coverage target. Leave admissible assignments in place
          // once every possible departure has a compliant program under the selected locations.
          if (!quota && policy.mode !== 'random' && zoneAssignment?.mode === 'random' &&
              boat.cycles.some(cycle => !cycle.geometryId && !cycle.zoneId) && initial.theoreticalDepartures !== undefined && !initial.regulatory &&
              !initial.ongoing.size && initial.assignments.length + initial.intrinsicHorizonCycles === initial.boat.cycles.length)
            break searchVariants;
          if (geometryQuotas && !zoneId && !boat.locked) {
            for (const force of geometryOptions(boat.cycles.filter(cycle => !cycle.geometryId && !cycle.zoneId),
              quotaRows.filter(id => geometryQuotas[id]! > 0))) {
              if (!test(variant, force)) break searchVariants;
            }
          } else if (!reviewPlacements(variant, initial)) break searchVariants;
        }
      }
    }
    // With a zero combination share, still describe the calendar and its unknown sessions.
    if (boat.cycles.length && !examined) {
      prevented = planBoat(nominal, { before: search.placements, available: 0, unavailable: combinationLimit() });
    }
    const empty: Choice<T> = { plan: prevented ?? idle, units: {}, priority: 0, preserved: 0 };
    const choices = [...alternatives.values()].sort(rank);
    return { nominal, choices, best: kept ?? choices[0] ?? empty, empty, diagnostics: [...diagnostics.values()], examined,
      placementsExamined: search.placements - share.before, unresolved };
  });

  let selected = fleet.map(row => row.best);
  let quotaSatisfied = true;
  let quotaSearchBudget: CampaignResolution['quotaSearchBudget'];
  if (quota) {
    const remaining = { ...quota };
    const order = fleet.map((_, i) => i).sort((a, b) => fleet[a]!.choices.length - fleet[b]!.choices.length);
    const best = [...selected];
    const lowerBound = new Array<number>(order.length + 1).fill(0);
    let solution: typeof selected | undefined;
    let cost = Infinity;
    let visited = 0;
    const solve = (depth: number, total: number) => {
      if (++visited > guiersBudget.adaptiveQuotaNodes || total + lowerBound[depth]! >= cost - approximate) return;
      if (depth === order.length) {
        if (Object.values(remaining).every(value => value === 0)) {
          solution = [...best];
          cost = total;
        }
        return;
      }
      const index = order[depth]!;
      const row = fleet[index]!;
      const choices = row.choices.length ? row.choices : [row.empty];
      for (const choice of choices) {
        const units = Object.entries(choice.units);
        if (units.some(([id, count]) => (remaining[id] ?? 0) < count)) continue;
        best[index] = choice;
        for (const [id, count] of units) remaining[id]! -= count;
        solve(depth + 1, total + choice.priority);
        for (const [id, count] of units) remaining[id]! += count;
        if (visited > guiersBudget.adaptiveQuotaNodes) break;
      }
    };
    // Empty rows consume no quotas and remain available to the ecological run.
    for (let i = order.length - 1; i >= 0; i--) {
      const choices = fleet[order[i]!]!.choices;
      lowerBound[i] = lowerBound[i + 1]! + (choices.length ? Math.min(...choices.map(choice => choice.priority)) : 0);
    }
    solve(0, 0);
    if (visited > guiersBudget.adaptiveQuotaNodes) {
      search.limited = true;
      quotaSearchBudget = campaignSearchBudget('GUIERS_ADAPTIVE_QUOTA_NODES', guiersBudget.adaptiveQuotaNodes, guiersBudget.adaptiveQuotaNodes);
    }
    if (solution) selected = solution;
    else quotaSatisfied = false;
  }

  const planned = fleet.map((row, index): CampaignBoatResolution => {
    const { plan } = selected[index]!;
    const location = ({ startSite, returnSite, zoneId }: CampaignBoat) => ({ startSite, returnSite, ...(zoneId && { zoneId }) });
    const nominal = location(row.nominal);
    const retained = location(plan.boat);
    const alternativeZone = nominal.zoneId !== retained.zoneId;
    const alternative = alternativeZone || nominal.startSite !== retained.startSite || nominal.returnSite !== retained.returnSite || Boolean(plan.sessionAlternative);
    const detour = plan.assignments.some(assignment => assignment.operations.some(op => op.alternativeRoute));
    const acceptedCycles = new Set(plan.assignments.map(assignment => assignment.cycleId));
    const scheduled = row.nominal.recurrence ? plan.boat.cycles : row.nominal.cycles;
    const cancelledCycleIds = scheduled.filter(cycle => !acceptedCycles.has(cycle.id)).map(cycle => cycle.id);
    const sessions = [...groupBy(scheduled, sessionId)].map(([id, cycles]) => ({
      id, state: plan.ongoing.has(id) ? 'in-progress' as const :
        cycles.some(cycle => acceptedCycles.has(cycle.id)) ? 'planned' as const : 'cancelled' as const,
      ...((plan.unsearchedSessions.has(id) || row.unresolved.has(id) && cycles.every(cycle => !acceptedCycles.has(cycle.id))) &&
        { searchLimited: true }),
    }));
    const cancelled = new Set(cancelledCycleIds);
    const diagnostics = plan.assignments.length ? [...new Set([...plan.diagnostics, ...row.diagnostics.filter(item =>
      item.code === 'BUDGET' || item.cycleId && cancelled.has(item.cycleId))])] : [...new Set([...row.diagnostics, ...plan.diagnostics])];
    const searchLimited = diagnostics.some(item => item.code === 'BUDGET');
    const intended = row.nominal.active !== false;
    const state = !intended || !scheduled.length ? 'inactive' : plan.assignments.length ?
      alternative ? 'alternative' : detour ? 'detour' : 'operational' : cause(diagnostics);
    return { boatId: row.nominal.id, intended, state, nominal, retained, alternative, alternativeZone, detour,
      examined: row.examined, placementsExamined: row.placementsExamined, ...(searchLimited && { searchLimited }), diagnostics, cancelledCycleIds, sessions,
      ...(plan.theoreticalDepartures !== undefined && { theoreticalDepartures: plan.theoreticalDepartures }) };
  });
  const plans = selected.map(row => row.plan);
  const assignments = plans.flatMap(row => row.assignments);
  const scheduledBoats = plans.map(plan => plan.boat);
  const requestedEffortKmHours = scheduledBoats.reduce((sum, boat) => sum + boat.cycles.reduce((total, cycle) =>
    total + boat.equipment.find(gear => gear.id === cycle.equipmentId)!.lengthKm * cycle.immersionHours, 0), 0);
  const plannedEffortKmHours = assignments.reduce((sum, row) => sum + row.plannedEffortKmHours, 0);
  const retained = Object.fromEntries(quotaRows.map(id => [id, 0]));
  for (const row of selected) for (const [id, count] of Object.entries(row.units)) retained[id] = (retained[id] ?? 0) + count;
  const { acceptQuotaShortfall, ...policyInputs } = policy;
  const quotaSha256 = quota && !quotaSatisfied ? createHash('sha256').update(canonicalCampaignJson([
    { ...configuration, name: '', adaptive: policyInputs }, quota, retained,
  ])).digest('hex') : undefined;
  const byBoat = new Map(scheduledBoats.map(boat => [boat.id, boat]));
  const resolution: Omit<CampaignResolution, 'program'> = {
    algorithm: adaptiveCampaignAlgorithm, boats: planned, assignments,
    combinations: search.combinations, placements: search.placements, rejectedPlacements: search.rejectedPlacements,
    searchLimited: search.limited || planned.some(row => row.state === 'search-limit' || row.diagnostics.some(item => item.code === 'BUDGET')),
    ...(quotaSearchBudget && { quotaSearchBudget }),
    ...(quota && quotaSha256 && { quota: { requested: quota, retained, sha256: quotaSha256, accepted: acceptQuotaShortfall === quotaSha256 } }),
    requestedEffortKmHours, plannedEffortKmHours, preventedEffortKmHours: Math.max(0, requestedEffortKmHours - plannedEffortKmHours),
    finishDay: assignments.reduce((day, row) => Math.max(day, row.operations.at(-1)!.finishDay), 0),
    navigationHours: assignments.reduce((sum, row) => {
      const boat = byBoat.get(row.boatId)!;
      const speed = boat.cycles.find(cycle => cycle.id === row.cycleId)!.speedKmh ?? boat.speedKmh;
      return sum + row.operations.reduce((total, op) => total + op.distanceKm / speed, 0);
    }, 0),
    distanceKm: plans.reduce((sum, plan) => sum + plan.distance, 0),
  };
  return { plans, resolution, quotas: quota };
}
