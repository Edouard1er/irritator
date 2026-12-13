import { useMemo } from 'react';
import type { CatchTransfer, CoupledResult } from '../../../../packages/contracts/guiers-coupled';
import { formatGuiersNumber, guiersDateLabel } from '@/lib/graph-lab/guiers-display';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';

interface Sample { day: number; kg: number; before?: number }

export function GuiersMassChart({ label, samples, day, color, stepped = false, pointsOnly = false, unit = 'kg', endDay }: {
  label: string; samples: Sample[]; day: number; color: string; stepped?: boolean; pointsOnly?: boolean; unit?: string;
  endDay?: number;
}) {
  let min = Infinity, max = -Infinity;
  for (const { kg, before = kg } of samples) {
    min = Math.min(min, kg, before);
    max = Math.max(max, kg, before);
  }
  const last = samples.at(-1);
  if (!last) return null;
  const end = (endDay ?? last.day) || 1;
  const y = (kg: number) => min === max ? 46 : 76 - 66 * (kg - min) / (max - min);
  const x = (t: number) => 5 + 270 * t / end;
  const path = samples.map((sample, i) => {
    const position = x(sample.day);
    const kg = y(sample.kg);
    if (i === 0) return `M${position} ${kg}`;
    if (stepped) return `H${position} V${kg}`;
    if (sample.before !== undefined) return `L${position} ${y(sample.before)} V${kg}`;
    return `L${position} ${kg}`;
  }).join(' ');
  return <figure className={styles.massChart}>
    <figcaption>{label} ({unit})</figcaption>
    <svg viewBox="0 0 280 82" role="img" aria-label={label + ' en fonction du temps'}>
      <path d="M5 10 V76 H275" stroke="currentColor" opacity=".22" fill="none" />
      <line x1={x(day)} x2={x(day)} y1="10" y2="76" stroke="currentColor" strokeDasharray="3 3" opacity=".55" />
      {!pointsOnly && <path d={path} fill="none" stroke={color} strokeWidth="2" />}
      {!pointsOnly && last.before === undefined && (samples.length === 1 || endDay !== undefined) &&
        <circle cx={x(last.day)} cy={y(last.kg)} r="2.4" fill={color}>
          <title>J{formatGuiersNumber(last.day)} · {formatGuiersNumber(last.kg)} {unit}</title>
        </circle>}
      {pointsOnly && samples.map(sample => <circle key={sample.day} cx={x(sample.day)} cy={y(sample.kg)}
        r="2.4" fill={color}><title>{formatGuiersNumber(sample.day)} j · {formatGuiersNumber(sample.kg)} {unit}</title></circle>)}
      {samples.filter(sample => sample.before !== undefined).map(sample =>
        <g key={sample.day}>
          {pointsOnly && <line x1={x(sample.day)} x2={x(sample.day)} y1={y(sample.before!)} y2={y(sample.kg)}
            stroke={color} strokeWidth="2" />}
          <circle cx={x(sample.day)} cy={y(sample.kg)} r="2.4" fill={color}>
            <title>{formatGuiersNumber(sample.day)} j · {formatGuiersNumber(sample.before)} → {formatGuiersNumber(sample.kg)} {unit}</title>
          </circle>
        </g>)}
    </svg>
    <div className={styles.massChartScale}><span>0 à {formatGuiersNumber(end)} j</span>
      {endDay !== undefined && <span>Lecture à J{formatGuiersNumber(day)}</span>}
      <span><GuiersValue value={min} /> à <GuiersValue value={max} /> {unit}</span></div>
  </figure>;
}

export function GuiersRecoveryHistory({ transfers, seek, technical = true }: {
  transfers: Pick<CatchTransfer, 'id' | 'day' | 'kind' | 'netId' | 'beneficiaryId' | 'quantityKg'>[];
  seek: (day: number) => void; technical?: boolean;
}) {
  return <ol className={styles.recoveryHistory}>{transfers.map((event, i) => <li key={event.id}>
    <button type="button" title={`${formatGuiersNumber(event.day)} j`} onClick={() => seek(event.day)}>
      {event.kind === 'haul' ? 'Relève' : 'Retrait'} · {guiersDateLabel(event.day, [transfers[i - 1]?.day, transfers[i + 1]?.day])}
    </button>
    {technical && <> {' '}{event.netId} → {event.beneficiaryId}</>} · <GuiersValue value={event.quantityKg} unit="kg" />
  </li>)}</ol>;
}

export function GuiersCatchCharts({ result, day }: { result: CoupledResult; day: number }) {
  const charts = useMemo(() => {
    const recovery = result.recovery;
    if (!recovery) return [];
    const left = new Map(recovery.operationBalances.map(balance => [balance.day, balance.before.retainedKg]));
    const line = (value: (i: number) => number) => result.series.dates.map((day, i) => ({ day, kg: value(i) }));
    return [
      { label: 'Biomasse libre', color: '#167d89', samples: line(i => result.series.mass[3 * i]!) },
      { label: 'Biomasse retenue', color: '#a45c0d', samples: line(i => recovery.series.mass[3 * i]!)
        .map(row => ({ ...row, before: left.get(row.day) })) },
      { label: 'Biomasse récupérée', color: '#4269ad', samples: line(i => recovery.series.mass[3 * i + 1]!), stepped: true },
      { label: 'Captures cumulées', color: '#78499b', samples: line(i => result.series.mass[3 * i + 1]!) },
      { label: 'Résidu du bilan des trois stocks', color: '#426358', samples: line(i => recovery.series.mass[3 * i + 2]!) },
    ];
  }, [result]);
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(result)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'guiers-transferts-captures.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return <details className={styles.coupledScience}>
    <summary>Courbes des stocks et export scientifique</summary>
    <div className={styles.massCharts}>{charts.map(chart => <GuiersMassChart key={chart.label} day={day} {...chart} />)}</div>
    <button type="button" onClick={download}>Exporter les stocks et transferts (JSON)</button>
  </details>;
}
