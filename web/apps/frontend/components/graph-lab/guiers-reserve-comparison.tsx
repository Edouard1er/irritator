import { useMemo, useState } from 'react';
import { coupledFrameAt, type CoupledResult } from '../../../../packages/contracts/guiers-coupled';
import { effortAt } from '../../../../packages/contracts/guiers-fishing';
import { protectionTimeline, reserveGeography, zoneTransfer } from '../../../../packages/contracts/guiers-reserve-observations';
import { reserveState } from '../../../../packages/contracts/guiers-reserves';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';

export function GuiersReserveComparison({ runs, day }: {
  runs: readonly { key: string; label: string; result: CoupledResult }[];
  day: number;
}) {
  const [selection, setSelection] = useState('');
  const zones = useMemo(() => [...new Map(runs.flatMap(({ result }) =>
    (result.activity.reserves?.configuration.reserves ?? []).map(reserve => [reserve.id, reserve] as const))).values()], [runs]);
  const zone = zones.find(item => item.id === selection) ?? zones[0];
  const rows = useMemo(() => zone && runs.map(({ key, label, result }) => {
    const geography = reserveGeography(result.cells, result.edges, zone.cellIds);
    const reserves = result.activity.reserves?.configuration.reserves ?? [];
    const matching = reserves.filter(reserve => reserve.id === zone.id);
    const protection = protectionTimeline(result.cells, matching, result.activity.endDay);
    return { key, label, result, geography, protection, matching };
  }), [runs, zone]);
  if (!zone || !rows || runs.length < 2) return null;

  function download() {
    const data = JSON.stringify({ schemaVersion: 1, comparedDay: day, runs });
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'guiers-comparaison-reserves.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className={styles.comparison} aria-label="Bilans appariés des réserves">
    <h2>Bilans appariés des réserves</h2>
    <div className={styles.runControls}>
      <label>Zone suivie <select value={zone.id} onChange={event => setSelection(event.target.value)}>
        {zones.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button type="button" onClick={download}>Exporter la comparaison (JSON)</button>
    </div>
    <div className={styles.tableScroll}>
      <table className={styles.coupledTable}>
        <caption>Surface de la zone <GuiersValue value={rows[0]?.geography.areaKm2} unit="km²" /></caption>
        <thead><tr><th scope="col">Scénario</th><th scope="col">Protection</th>
          <th scope="col">Durée (j)</th><th scope="col">Protection (km²·j)</th>
          <th scope="col">Flux net sortant (kg/j)</th><th scope="col">Transfert net cumulé (kg)</th>
          <th scope="col">CPUE (kg/(km·h))</th></tr></thead>
        <tbody>{rows.map(({ key, label, result, geography, protection, matching }) => {
          const frame = coupledFrameAt(result.series.dates, day);
          const observationDay = result.series.dates[frame]!;
          const transfer = zoneTransfer(result, frame, geography);
          const effort = effortAt(result.activity.effort.lake, observationDay).cumulativeKmHours;
          const state = matching[0] && reserveState(matching[0], day);
          return <tr key={key}>
            <th scope="row">{label}</th>
            <td>{state === 'active' ? 'Active' : state === 'scheduled' ? 'À venir' : state === 'expired' ? 'Réouverte' : 'Sans fermeture'}</td>
            <td><GuiersValue value={geography.areaKm2 ? protection.km2Day / geography.areaKm2 : 0} /></td>
            <td><GuiersValue value={protection.km2Day} /></td>
            <td><GuiersValue value={transfer.netKgDay} /></td>
            <td><GuiersValue value={transfer.netKg} /></td>
            <td>{effort ? <GuiersValue value={result.series.mass[3 * frame + 1]! / effort} /> : 'Indéfinie'}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </section>;
}
