import type { Population } from './reference';

export const densityMax = 140;
export const flowThreshold = 0.001;
const referenceFlux = 11.2;
const densityStops = [[237, 245, 245], [139, 203, 209], [24, 125, 145], [19, 62, 90]] as const;

export function densityColor(density: number) {
  const position = Math.max(0, Math.min(1, density / densityMax)) * (densityStops.length - 1);
  const index = Math.min(densityStops.length - 2, Math.floor(position));
  const color = densityStops[index]!.map((channel, i) =>
    Math.round(channel + (densityStops[index + 1]![i]! - channel) * (position - index)));
  const luminance = color.map(channel => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * luminance[0]! + 0.7152 * luminance[1]! + 0.0722 * luminance[2]!;
  return { fill: 'rgb(' + color.join(',') + ')', text: light < 0.18 ? '#fff' : '#10252e' };
}

interface Point { x: number; y: number }
export interface Segment { start: Point; end: Point }

export const radius = (node: Population, scale = 29) => Math.max(19, Math.min(51, scale * Math.sqrt(node.areaKm2)));

export function visibleSegment(source: Population, target: Population, scale = 29): Segment {
  const length = Math.hypot(target.x - source.x, target.y - source.y);
  const startOffset = radius(source, scale) + 4;
  const endOffset = radius(target, scale) + 4;
  if (length <= startOffset + endOffset) return { start: source, end: source };
  const dx = (target.x - source.x) / length;
  const dy = (target.y - source.y) / length;
  return { start: { x: source.x + dx * startOffset, y: source.y + dy * startOffset },
    end: { x: target.x - dx * endOffset, y: target.y - dy * endOffset } };
}

export function flowOverlay(segment: Segment, flux: number, phase: number) {
  const magnitude = Math.abs(flux);
  if (magnitude < flowThreshold) return null;
  const start = flux > 0 ? segment.start : segment.end;
  const end = flux > 0 ? segment.end : segment.start;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const intensity = Math.min(1, Math.sqrt(magnitude / referenceFlux));
  const count = Math.ceil(5 * intensity);
  const point = (position: number) => ({ x: start.x + dx * position, y: start.y + dy * position });
  const middle = point(0.62);
  const scale = Math.min(1, length / 20);
  const ux = dx / length * scale;
  const uy = dy / length * scale;
  const arrow = [
    'M', middle.x + 7 * ux, middle.y + 7 * uy,
    'L', middle.x - 5 * ux - 4 * uy, middle.y - 5 * uy + 4 * ux,
    'L', middle.x - 5 * ux + 4 * uy, middle.y - 5 * uy - 4 * ux, 'Z',
  ].join(' ');
  return {
    direction: flux > 0 ? 'forward' : 'reverse',
    opacity: 0.27 + 0.73 * intensity,
    width: 1 + 4 * intensity,
    arrow,
    particles: Array.from({ length: count }, (_, index) => point((phase * 0.55 + index / count) % 1)),
  };
}
