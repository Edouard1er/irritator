const decimal = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const scientific = new Intl.NumberFormat('fr-FR', {
  notation: 'scientific', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const superscript = '⁰¹²³⁴⁵⁶⁷⁸⁹';

export function formatGuiersNumber(value: unknown, kind: 'quantity' | 'count' = 'quantity'): string {
  if (value == null) return 'Indisponible';
  if (typeof value !== 'number' || Number.isNaN(value)) return 'Invalide';
  if (!Number.isFinite(value)) return value < 0 ? '−∞ (non fini)' : '+∞ (non fini)';
  const magnitude = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (kind === 'count') return Number.isInteger(value) ? sign + integer.format(magnitude) : 'Invalide';
  if ((magnitude > 0 && magnitude < 0.01) || magnitude >= 1e9) {
    const [mantissa, exponent] = scientific.format(magnitude).split('E');
    const raised = Array.from(exponent!, char => char === '-' ? '⁻' : superscript[Number(char)]).join('');
    return `${sign}${mantissa} × 10${raised}`;
  }
  return sign + decimal.format(magnitude);
}

export function guiersTime(day: number, precision: 'minute' | 'second' = 'minute') {
  const days = Math.floor(day);
  const seconds = Math.min(86399, Math.floor((day - days) * 86400 + 1e-8));
  const hours = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const time = `Jour ${days + 1} · ${hours} h ${minutes}`;
  return precision === 'minute' ? time : `${time} min ${String(seconds % 60).padStart(2, '0')} s`;
}

export function guiersDateLabel(day: number, neighbors: readonly (number | undefined)[]) {
  const minute = guiersTime(day);
  if (!neighbors.some(other => other !== undefined && other !== day && guiersTime(other) === minute)) return minute;
  const second = guiersTime(day, 'second');
  return neighbors.some(other => other !== undefined && other !== day && guiersTime(other, 'second') === second)
    ? `${second} (${day} j)` : second;
}

export const guiersPalettes = {
  density: ['#fff1f0', '#fed6d2', '#fca5a5', '#f87171', '#ef4444', '#dc2626', '#a70f1b'],
  biomass: ['#d9f0ee', '#b4e2dc', '#83cdc7', '#52b0b2', '#2f8f9c', '#1b6c81', '#104a66', '#092d49'],
  effort: ['#e1efff', '#bad8fa', '#88b6eb', '#588fd6', '#3268b4', '#17458c', '#122e65'],
  harvest: ['#fff0c7', '#fadd98', '#f4c368', '#dfa33c', '#ba7d22', '#925312', '#66380e'],
  capture: ['#f5e5d1', '#e9cba4', '#d5a878', '#bf8857', '#9d623a', '#7b4429', '#512d1e'],
} as const;
export type GuiersMetric = keyof typeof guiersPalettes;
export const guiersZeroColor = '#f7fbfa';
export const guiersInvalidColor = '#f7df65';
export const guiersSelectionColor = '#053251';

export interface GuiersScale {
  minPositive: number | undefined;
  max: number;
}

export function includeGuiersValue(scale: GuiersScale, value: number) {
  if (!Number.isFinite(value) || value <= 0) return;
  scale.minPositive = Math.min(scale.minPositive ?? value, value);
  scale.max = Math.max(scale.max, value);
}

export function guiersColor(value: number | undefined, scale: GuiersScale | undefined, metric: GuiersMetric) {
  if (value === undefined || !scale) return undefined;
  if (!Number.isFinite(value) || value < 0) return guiersInvalidColor;
  if (value === 0) return guiersZeroColor;
  const min = scale.minPositive;
  if (min === undefined || !Number.isFinite(min) || min <= 0 || !Number.isFinite(scale.max) || scale.max < min)
    return guiersInvalidColor;
  const palette = guiersPalettes[metric];
  if (min === scale.max) return palette[Math.floor(palette.length / 2)];
  const fraction = Math.min(1, Math.max(0, (value - min) / (scale.max - min)));
  return palette[Math.min(palette.length - 1, Math.floor(fraction * palette.length))];
}
