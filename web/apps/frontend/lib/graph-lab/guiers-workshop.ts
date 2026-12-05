import {
  readWorkshopRequest, workshopArchiveBytes, type WorkshopRequest, type WorkshopResult,
} from '../../../../packages/contracts/guiers-workshop';
import { effortAt } from '../../../../packages/contracts/guiers-fishing';
import type { GuiersReference } from './guiers-native';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';

export function workshopTotals(result: WorkshopResult) {
  const { physical, economy, choice, departure } = result;
  const sum = (column: number) => economy.accounts.reduce((total, row) => total + row[column]!, 0);
  return [
    sum(0), physical.series.mass.at(-3)!,
    effortAt(physical.activity.effort.lake, physical.activity.endDay).cumulativeKmHours,
    choice ? choice.decisions.filter(row => row.selected !== 'stay').length :
      departure ? departure.decisions.filter(row => row.verdict === 'authorized').length :
        physical.activity.events.filter(row => row.kind === 'deploy').length,
    sum(6), sum(5) - sum(6), sum(7),
  ];
}

function factors(result: WorkshopResult) {
  const choice = result.inputs.choice;
  const anticipation = choice?.anticipation;
  const plan = result.inputs.plan as { trips?: unknown; ecology?: unknown; departurePolicy?: unknown };
  return [
    ['Programme physique', [plan.trips, plan.ecology]],
    ['Restrictions, dates et estimations', [result.inputs.reserves, choice?.opportunities.map(
      ({ policy: _policy, alternatives, ...rest }) => ({ ...rest, alternatives }))]],
    ['Règle de départ ou de choix', [plan.departurePolicy, choice?.opportunities.map(row => row.policy)]],
    ['Conditions économiques', result.inputs.accounts],
    ['Apprentissage', choice?.knowledge?.mode === 'adaptive' ? choice.knowledge : 'fixe'],
    ['Représentation', anticipation && [anticipation.model ?? 'M1', anticipation.fractions, anticipation.redistribution, anticipation.modelSelection]],
    ['Horizon', anticipation?.horizon],
    ['Programmes évalués', anticipation && [anticipation.programSet, anticipation.programOrder]],
    ['Persistance et assimilation', anticipation && (anticipation.prospectiveState ?? { schemaVersion: 1, mode: 'reconstruction' })],
    ['Interactions', choice?.interactions],
  ] as const;
}

export function workshopDifferences(a: WorkshopResult, b: WorkshopResult) {
  const current = factors(b);
  return factors(a).flatMap(([name, before], i) => {
    const after = current[i]![1];
    return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ name, before, after }];
  });
}

export function comparableWorkshopErrors(a: WorkshopResult, b: WorkshopResult) {
  const current = new Map(b.choice?.decisions.map(row => [row.id, row]));
  if (JSON.stringify(a.inputs.trips) !== JSON.stringify(b.inputs.trips) ||
      a.physical.activity.graphId !== b.physical.activity.graphId ||
      a.physical.provenance.coreSha256 !== b.physical.provenance.coreSha256) return [];
  return (a.choice?.decisions ?? []).flatMap(row => {
    const other = current.get(row.id);
    if (!other || row.selected === 'stay' || other.selected !== row.selected ||
        other.accountId !== row.accountId || other.day !== row.day) return [];
    const left = row.alternatives[row.selected === 'A' ? 0 : 1];
    const right = other.alternatives[row.selected === 'A' ? 0 : 1];
    if (left.zone !== right.zone || left.plannedReturnDay !== right.plannedReturnDay ||
        JSON.stringify(left.trips) !== JSON.stringify(right.trips) ||
        left.cycleStatus !== 'completed' || right.cycleStatus !== 'completed') return [];
    const before = row.anticipation?.firstCycleErrorKg, after = other.anticipation?.firstCycleErrorKg;
    return before == null || after == null ? [] : [{ id: row.id, day: row.day, before, after }];
  });
}

type ArchivePayload = { request: WorkshopRequest; result?: WorkshopResult };
async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function exportWorkshop(payload: ArchivePayload) {
  const data = JSON.stringify(payload);
  return JSON.stringify({ schemaVersion: 1, kind: 'irritator-guiers-10f', sha256: await digest(data), data: payload });
}

export async function importWorkshop(file: Pick<File, 'size' | 'text'>) {
  if (file.size > workshopArchiveBytes) throw new Error('Paquet 10F trop volumineux.');
  const { schemaVersion, kind, sha256, data } = JSON.parse(await file.text()) ?? {};
  if (schemaVersion !== 1 || kind !== 'irritator-guiers-10f' || !data ||
      typeof sha256 !== 'string' || await digest(JSON.stringify(data)) !== sha256)
    throw new Error('Paquet 10F incomplet ou empreinte différente.');
  const request = readWorkshopRequest(data.request);
  return { request, result: data.result as unknown };
}

export function indexWorkshopResult(value: unknown, reference: GuiersReference, network: NavigationGraph) {
  const result = value as WorkshopResult;
  const physical = result?.physical;
  const bad = () => new Error('Résultat 10F incomplet ou incompatible avec le référentiel.');
  const variant = readWorkshopRequest(result?.request);
  const effective = readWorkshopRequest({ ...variant, accounts: result.inputs?.accounts });
  const boats = physical?.activity?.boats;
  const edges = new Set(network.edges.map(edge => edge.id));
  const sites = new Set(network.sites.map(site => site.id));
  const geometries = new Set(physical?.activity?.geometries?.map(item => item.id));
  const series = physical?.series;
  const count = series?.dates?.length;
  if (result.schemaVersion !== 1 || !/^[a-f0-9]{64}$/.test(result.runner?.sha256) ||
      physical?.kind !== 'guiers-coupled' || !physical.runId || physical.parameters?.growthPerDay !== 0 ||
      physical.provenance?.observations !== 'native-qss3-after-physical-closure' ||
      !count || physical.cells?.length !== reference.cells.length ||
      physical.cells.some((cell, i) => reference.cells[i]?.id !== cell.id || reference.byId.get(cell.id)?.areaKm2 !== cell.areaKm2) ||
      series.cells?.length !== 6 * physical.cells.length * count || series.mass?.length !== 3 * count ||
      series.flux?.length !== physical.edges?.length * count || series.shares?.length !== 3 * physical.shares?.length * count ||
      ![series.cells, series.mass, series.dates, series.flux, series.shares].every(list => list.every(Number.isFinite)) ||
      series.dates[0] !== 0 || series.dates.at(-1) !== physical.activity.endDay ||
      series.dates.some((day, i) => i > 0 && day <= series.dates[i - 1]!) ||
      physical.activity.graphId !== network.id || !boats?.length || boats.length !== effective.accounts?.length ||
      boats.some(boat => !sites.has(boat.initialSite) || boat.trips.some(trip =>
        trip.segments.some(segment => !edges.has(segment.edgeId)))) ||
      physical.activity.geometries.some(geometry => !sites.has(geometry.siteId)) ||
      physical.activity.nets.some(net => !geometries.has(net.geometryId)) ||
      !physical.recovery || !Array.isArray(result.trace?.emissions) || !Array.isArray(result.trace?.netEmissions) ||
      result.economy?.accounts?.length !== boats.length ||
      result.economy.accounts.some(row => row.length !== 8 || !row.every(Number.isFinite)) ||
      !Array.isArray(result.economy.transactions) || !result.inputs?.plan ||
      Boolean(result.inputs.choice) !== Boolean(result.choice) ||
      (result.choice && result.choice.decisions?.length !== result.inputs.choice?.opportunities.length)) throw bad();
  return result;
}
