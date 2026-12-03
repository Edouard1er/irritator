import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { GenericExchange, GenericGraphResult, GenericGraphV2 } from '../../../../packages/contracts/graph-generic';
import type { GuiersReference } from './guiers-native';

export interface GuiersLink extends GenericExchange {
  coordinates: [Position, Position];
}

export interface GuiersExchange {
  link: GuiersLink;
  values: readonly number[];
  instancePath: string;
  fluxPath: string;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Géométrie des interfaces invalide.');
  return value as Record<string, unknown>;
}

export function prepareGuiersLinks(reference: GuiersReference, input: unknown) {
  const collection = record(input);
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features) ||
      collection.features.length !== reference.request.edges.length)
    throw new Error('La géographie doit contenir les 679 interfaces.');
  const expected = new Map(reference.request.edges.map(edge => [edge.id, edge]));
  const byId = new Map<string, GuiersLink>();
  for (const value of collection.features) {
    const row = record(value);
    const props = record(row.properties);
    const shape = record(row.geometry);
    const edge = typeof props.edge_id === 'string' ? expected.get(props.edge_id) : undefined;
    if (!edge || byId.has(edge.id) || row.type !== 'Feature' || shape.type !== 'LineString' ||
        edge.sourceId !== props.source || edge.targetId !== props.target ||
        typeof props.interface_m !== 'number' || !Number.isFinite(props.interface_m) || props.interface_m <= 0) {
      throw new Error(`Interface géographique inconnue, en double ou incohérente · ${String(props.edge_id)}.`);
    }
    const source = reference.byId.get(edge.sourceId)!.center;
    const target = reference.byId.get(edge.targetId)!.center;
    if (!Array.isArray(shape.coordinates) || shape.coordinates.length !== 2 ||
        ![source, target].every(([lon, lat], i) => {
          const point = (shape.coordinates as unknown[])[i];
          return Array.isArray(point) && point.length === 2 && point[0] === lon && point[1] === lat;
        }))
      throw new Error(`Géométrie incompatible avec les deux cellules · ${edge.id}.`);
    byId.set(edge.id, { ...edge, coordinates: shape.coordinates as [Position, Position] });
  }
  return reference.request.edges.map(({ id }) => byId.get(id)!);
}

export function indexGuiersFlux(links: readonly GuiersLink[], result: GenericGraphResult<GenericGraphV2>) {
  let maxMagnitude = 0;
  const incident = new Map<string, GuiersExchange[]>();
  const exchanges = new Map(links.map(link => {
    const instancePath = result.nativeInstances[link.id]!;
    const key = instancePath + '/flux';
    const values = result.observations[key]!;
    const exchange = { link, values, instancePath, fluxPath: result.observationSources[key]! };
    for (const value of values) maxMagnitude = Math.max(maxMagnitude, Math.abs(value));
    for (const id of [link.sourceId, link.targetId]) {
      const sharingCell = incident.get(id);
      if (sharingCell) sharingCell.push(exchange);
      else incident.set(id, [exchange]);
    }
    return [link.id, exchange];
  }));
  return { links, exchanges, incident, maxMagnitude };
}

export type GuiersFluxRun = ReturnType<typeof indexGuiersFlux>;

export function cellFluxes(incident: readonly GuiersExchange[], cellId: string, frameCount: number) {
  const incoming = Array<number>(frameCount).fill(0);
  const outgoing = Array<number>(frameCount).fill(0);
  for (const { link, values } of incident) {
    const multiplier = link.targetId === cellId ? 1 : -1;
    values.forEach((value, i) => {
      const contribution = value * multiplier;
      if (contribution > 0) incoming[i]! += contribution;
      else outgoing[i]! -= contribution;
    });
  }
  return { incoming, outgoing, net: incoming.map((value, i) => value - outgoing[i]!) };
}

export function sampledInversions(values: readonly number[]) {
  const brackets: [number, number][] = [];
  let last = -1;
  for (const [i, value] of values.entries()) {
    if (value === 0) continue;
    if (last >= 0 && Math.sign(values[last]!) !== Math.sign(value)) brackets.push([last, i]);
    last = i;
  }
  return brackets;
}

export function fluxStyle(value: number | undefined, maxMagnitude: number) {
  if (value === undefined || !Number.isFinite(value)) return { direction: 0, width: 1, opacity: 0.65, missing: true };
  if (value === 0) return { direction: 0, width: 0.8, opacity: 0.5 };
  const fraction = maxMagnitude === 0 ? 0 : Math.log1p(1000 * Math.abs(value) / maxMagnitude) / Math.log1p(1000);
  return { direction: Math.sign(value), width: 0.9 + 3 * fraction, opacity: 0.56 + 0.44 * fraction };
}
