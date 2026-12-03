import { formatGuiersNumber } from '@/lib/graph-lab/guiers-display';

export function GuiersValue({ value, unit, count }: { value: number | undefined; unit?: string; count?: boolean }) {
  const raw = value === undefined ? undefined : String(value);
  return <data value={raw ?? ''} title={raw && (unit ? `${raw} ${unit}` : raw)}>
    {formatGuiersNumber(value, count ? 'count' : 'quantity')}{unit && Number.isFinite(value) ? ` ${unit}` : ''}
  </data>;
}
