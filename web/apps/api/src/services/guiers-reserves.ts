import pure from '../../../frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import reference from '../../../../packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { ApiError } from '../../../../packages/contracts/index.js';
import { segmentDays, shortestRoute, type NavigationGraph, type RouteStep } from '../../../../packages/contracts/guiers-mobility.js';
import { validateAtlasGeometry, type Position } from '../../../../packages/contracts/geo-atlas.js';
import {
  isExperimentalReserve, reserveArea, reserveLimits, reserveOverlaps, reservePatterns, reservePolicies,
  reservePressure, reserveStatuses,
  type FishingReserve, type NativeReservePressure, type ReserveConfiguration, type ReserveConflict, type ReserveResult, type ReserveGeometry,
} from '../../../../packages/contracts/guiers-reserves.js';
import { physicalReserve, reserveContains, reservePieces, type PhysicalReserve } from './guiers-reserve-geometry.js';

const cells = new Map(pure.populations.map(cell => [cell.id, cell]));
const indices = new Map(pure.populations.map((cell, index) => [cell.id, index]));

function invalid(message: string): never {
  throw new ApiError('INVALID_RESERVES', message, 400);
}

function fields(value: unknown, allowed: readonly string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !allowed.includes(key))) invalid('Champs de réserve inconnus ou invalides.');
  return value as Record<string, unknown>;
}

function label(value: unknown, limit: number, field: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit)
    invalid('Réserve · ' + field + ' invalide (maximum ' + limit + ' caractères).');
  return value.trim();
}

function day(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > reserveLimits.endDay)
    invalid('Réserve · date en jours simulés hors limites.');
  return value;
}

export function parseReserves(value: unknown): ReserveConfiguration | undefined {
  if (value === undefined) return undefined;
  const input = fields(value, ['schemaVersion', 'partsSha256', 'reserves']);
  const version = input.schemaVersion;
  if ((version !== 1 && version !== 2 && version !== 3) || input.partsSha256 !== reference.partsSha256)
    invalid('Version ou référentiel H des réserves inconnu.');
  if (!Array.isArray(input.reserves) || input.reserves.length > reserveLimits.count)
    invalid('Nombre de réserves hors limites.');
  const ids = new Set<string>();
  let memberships = 0;
  const reserves = input.reserves.map((value): FishingReserve => {
    const row = fields(value, ['id', 'name', 'description', 'cellIds', 'startDay', 'endDay', 'policy', 'pattern', 'provenance', 'status',
      ...(version >= 2 ? ['application'] : []), ...(version === 3 ? ['geometry', 'enabled'] : [])]);
    const { id } = row;
    if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(id) || ids.has(id))
      invalid('Identifiant de réserve invalide ou répété.');
    ids.add(id);
    let geometry: ReserveGeometry | undefined;
    if (row.geometry !== undefined) {
      try { validateAtlasGeometry(row.geometry); } catch (error) { return invalid((error as Error).message); }
      if (row.geometry.type === 'Point') invalid('Un périmètre polygonal est requis.');
      geometry = row.geometry;
    }
    if (row.enabled !== undefined && typeof row.enabled !== 'boolean') invalid('État de réserve invalide.');
    if (!Array.isArray(row.cellIds) || (!row.cellIds.length && !geometry) || (row.cellIds.length && geometry) ||
        row.cellIds.length > cells.size ||
        (memberships += row.cellIds.length) > reserveLimits.memberships)
      invalid('Réserve · nombre de populations hors limites.');
    const cellIds = new Set<string>();
    for (const cell of row.cellIds) {
      if (typeof cell !== 'string' || !cells.has(cell) || cellIds.has(cell))
        invalid('Réserve · population étrangère au référentiel H ou répétée.');
      cellIds.add(cell);
    }
    const startDay = day(row.startDay);
    const endDay = row.endDay === null ? null : day(row.endDay);
    if (endDay !== null && endDay <= startDay) invalid('La fin de la réserve doit suivre son début.');
    const policy = reservePolicies.find(policy => policy === row.policy);
    const pattern = reservePatterns.find(pattern => pattern === row.pattern);
    const status = reserveStatuses.find(status => status === row.status);
    if (!policy || !pattern || !status) invalid('Politique, motif ou statut de réserve inconnu.');
    let application: FishingReserve['application'];
    if (version >= 2) {
      const raw = fields(row.application, ['mode', 'coefficient']);
      if (raw.mode === 'strict' && !Object.hasOwn(raw, 'coefficient')) application = { mode: 'strict' };
      else if (raw.mode === 'residual-pressure' && typeof raw.coefficient === 'number' &&
        Number.isFinite(raw.coefficient) && raw.coefficient >= 0 && raw.coefficient <= 1)
        application = { mode: 'residual-pressure', coefficient: raw.coefficient };
      else invalid('Réserve · régime ou coefficient de pression invalide.');
    }
    return { id, name: label(row.name, reserveLimits.name, 'nom'),
      ...(row.description === undefined ? {} : { description: label(row.description, reserveLimits.description, 'description') }),
      cellIds: [...cellIds].sort(), startDay, endDay, policy, pattern, status,
      ...(geometry ? { geometry } : {}), ...(row.enabled === undefined ? {} : { enabled: row.enabled }),
      provenance: label(row.provenance, reserveLimits.source, 'provenance'), ...(application ? { application } : {}) };
  });
  return reserves.length ? { schemaVersion: version, partsSha256: reference.partsSha256, reserves } : undefined;
}

type Context = Omit<ReserveConflict, 'stage' | 'reserves' | 'reason' | 'fromDay' | 'toDay'>;
type ConflictDetails = Omit<ReserveConflict, 'stage' | 'reserves'>;

const explanations: Record<ReserveConflict['reason'], string> = {
  destination: 'Destination de pêche interdite',
  'net-operation': 'Opération sur le filet complet refusée',
  'net-immersion': 'Immersion incompatible · programmer un retrait effectif avant la fermeture',
  navigation: 'Passage incompatible avec le calendrier de navigation',
  presence: 'Présence de la pirogue interdite au point de navigation',
};

export class ReservePlanError extends ApiError {
  readonly restriction: ReserveConflict;

  constructor(details: ConflictDetails, reserves: FishingReserve[]) {
    const { reason, tripId, boatId, edgeId, fromDay, toDay } = details;
    const names = reserves.map(({ name, endDay }) => name +
      (endDay === null ? ' (sans réouverture)' : ' (réouverture j ' + endDay.toFixed(2) + ')'));
    const operation = details.operation && { deploy: 'pose', haul: 'relève', remove: 'retrait' }[details.operation];
    super('ACTIVE_RESERVE', 'Interdit — Réserve active · ' + (tripId ?? boatId) + ' · ' + explanations[reason] +
      (operation ? ' (' + operation + ' ' + details.netId + ')' : '') + (edgeId ? ' · passage ' + edgeId : '') +
      ' · j ' + fromDay.toFixed(2) + (toDay === fromDay ? '' : '–' + toDay.toFixed(2)) + ' · ' + names.join(', '), 422);
    this.restriction = { stage: 'preflight', ...details, reserves: reserves.map(({ id, name, policy, startDay, endDay }) =>
      ({ id, name, policy, startDay, endDay })) };
  }
}

const navigationOnly = (reserve: FishingReserve) => reserve.policy === 'fishing-and-navigation';

export class ReserveManager {
  private readonly index = new Map<string, Set<FishingReserve>>();
  private readonly nodeCells: ReadonlyMap<string, string | null>;
  private readonly nodeCoordinates: ReadonlyMap<string, Position>;
  readonly geographic: PhysicalReserve[];
  readonly result: ReserveResult;
  readonly restrictsNavigation: boolean;
  readonly experimental: boolean;

  constructor(configuration: ReserveConfiguration, graph: NavigationGraph, endDay: number) {
    const { reserves } = configuration;
    this.nodeCells = new Map(graph.nodes.map(node => [node.id, node.cellId]));
    this.nodeCoordinates = new Map(graph.nodes.map(node => [node.id, node.coordinates]));
    this.geographic = configuration.schemaVersion === 3 ? reserves.filter(row => row.enabled !== false).map(physicalReserve) : [];
    for (const reserve of reserves) {
      if (configuration.schemaVersion === 3) break;
      for (const cell of reserve.cellIds) {
        const entries = this.index.get(cell) ?? new Set<FishingReserve>();
        entries.add(reserve);
        this.index.set(cell, entries);
      }
    }
    this.restrictsNavigation = reserves.some(reserve => reserve.enabled !== false && navigationOnly(reserve) && reserve.startDay <= endDay);
    this.experimental = configuration.schemaVersion === 3 || reserves.some(isExperimentalReserve);
    this.result = { method: this.experimental ? 'experimental-residual-pressure' : 'preflight-program-validation', configuration,
      areasKm2: Object.fromEntries(reserves.map(reserve => [reserve.id, reserveArea(reserve.cellIds, cells)])),
      boundaryDays: [...new Set(reserves.filter(reserve => reserve.enabled !== false).flatMap(reserve => [reserve.startDay, reserve.endDay]))]
        .filter((date): date is number => date !== null && date <= endDay).sort((a, b) => a - b) };
  }

  cell(node: string): string | null {
    return this.nodeCells.get(node) ?? null;
  }

  pressure(cellId: string, day: number) { return reservePressure(this.covering(cellId), day); }

  covering(cellId: string): Iterable<FishingReserve> { return this.index.get(cellId) ?? []; }

  pieces(portion: { coordinates: [Position, Position]; lengthKm: number; cellId: string | null }) {
    if (!this.geographic.length)
      return [{ lengthKm: portion.lengthKm, covering: portion.cellId ? [...this.covering(portion.cellId)] : [] }];
    return reservePieces(...portion.coordinates, this.geographic).map(({ from, to, covering }) => ({
      lengthKm: (to - from) * portion.lengthKm, covering,
    }));
  }

  geometricDeployment(context: Context, portions: Parameters<ReserveManager['pieces']>[0][], day: number) {
    if (!this.geographic.length) return;
    const reserves = new Set(portions.flatMap(portion => this.pieces(portion).flatMap(({ covering, lengthKm }) =>
      lengthKm > 1e-12 ? covering.filter(row => !isExperimentalReserve(row) && reserveOverlaps(row, day, day, true)) : [])));
    if (reserves.size) throw new ReservePlanError({ ...context, reason: 'net-operation', fromDay: day, toDay: day }, [...reserves]);
  }

  nativePressure(): NativeReservePressure | undefined {
    const { configuration } = this.result;
    if (configuration.schemaVersion !== 2) return undefined;
    return { schemaVersion: 1, reserves: configuration.reserves.map(({ id, startDay, endDay, cellIds, application }) =>
      ({ id, startDay, endDay, cells: cellIds.map(cell => indices.get(cell)!), ...application! })) };
  }

  matching(cellIds: Iterable<string | null>, from: number, to: number, includeEnd: boolean, navigation = false) {
    const entries = new Set<FishingReserve>();
    for (const id of cellIds) {
      if (id === null) continue;
      for (const reserve of this.index.get(id) ?? []) {
        if ((!navigation || navigationOnly(reserve)) && reserveOverlaps(reserve, from, to, includeEnd)) entries.add(reserve);
      }
    }
    return [...entries];
  }

  assert(reason: ReserveConflict['reason'], context: Context, ids: Iterable<string | null>,
    fromDay: number, toDay: number, includeEnd: boolean, navigation = false) {
    const reserves = this.matching(ids, fromDay, toDay, includeEnd, navigation)
      .filter(reserve => navigation || !isExperimentalReserve(reserve));
    if (reserves.length) throw new ReservePlanError({ ...context, reason, fromDay, toDay }, reserves);
  }

  presence(context: Context, node: string, from: number, to: number) {
    if (!this.restrictsNavigation) return;
    this.assert('presence', context, [this.cell(node)], from, to, true, true);
    const position = this.nodeCoordinates.get(node);
    const covering = position ? this.geographic.filter(reserve => navigationOnly(reserve.rule) &&
      reserveOverlaps(reserve.rule, from, to, true) && reserveContains(reserve, position)).map(reserve => reserve.rule) : [];
    if (covering.length) throw new ReservePlanError({ ...context, reason: 'presence', fromDay: from, toDay: to }, covering);
  }

  /**
   * Check candidate paths with their successive traversal dates. Retry without a
   * conflicting directed passage, up to a bounded number of candidates.
   */
  leg(context: Context, adjacent: ReadonlyMap<string, RouteStep[]>, origin: string, destination: string,
    initial: RouteStep[], speed: number, departure: (duration: number) => number) {
    let steps = initial;
    const excluded = new Map<string, Set<string>>();
    let firstConflict: ReservePlanError | undefined;
    for (let attempt = 0; attempt < 16; attempt++) {
      const start = departure(steps.reduce((day, step) => day + segmentDays(step.edge.lengthM, speed), 0));
      let arrival = start;
      let retry = false;
      for (const step of steps) {
        const next = arrival + segmentDays(step.edge.lengthM, speed);
        if (this.restrictsNavigation) {
          const ids = step.edge.portions.filter(part => part.toM > part.fromM).map(part => part.cellId);
          const reserves = [...new Set([...this.matching(ids, arrival, next, false, true),
            ...this.matching([this.cell(step.from)], arrival, arrival, true, true),
            ...this.matching([this.cell(step.to)], next, next, true, true),
            ...this.geographicPassage(step, arrival, speed)])];
          if (reserves.length) {
            firstConflict ??= new ReservePlanError({ ...context, reason: 'navigation', edgeId: step.edge.id,
              fromDay: arrival, toDay: next }, reserves);
            const edges = excluded.get(step.from) ?? new Set<string>();
            edges.add(step.edge.id);
            excluded.set(step.from, edges);
            retry = true;
            break;
          }
        }
        arrival = next;
      }
      if (!retry) {
        this.presence(context, origin, start, start);
        this.presence(context, destination, arrival, arrival);
        if (firstConflict) (this.result.navigationDetours ??= []).push(firstConflict.restriction);
        return { steps, start, arrival };
      }
      const candidate = shortestRoute(new Map([...adjacent].map(([node, links]) =>
        [node, links.filter(link => !excluded.get(node)?.has(link.edge.id))])), origin, destination);
      if (!candidate) break;
      steps = candidate;
    }
    throw firstConflict!;
  }

  private geographicPassage(step: RouteStep, arrival: number, speed: number) {
    const restricted = this.geographic.filter(reserve => navigationOnly(reserve.rule));
    if (!restricted.length) return [];
    const coords = step.reversed ? [...step.edge.coordinates].reverse() : step.edge.coordinates;
    const lengths = step.reversed ? [...step.edge.legLengthsM].reverse() : step.edge.legLengthsM;
    let day = arrival;
    return lengths.flatMap((length, i) => {
      const duration = segmentDays(length, speed);
      const start = day;
      day += duration;
      return reservePieces(coords[i]!, coords[i + 1]!, restricted).flatMap(({ from, to, covering }) => covering
        .filter(rule => reserveOverlaps(rule, start + from * duration, start + to * duration, true)));
    });
  }
}
