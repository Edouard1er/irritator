'use client';

import { useState } from 'react';
import type { CampaignAssignment, CampaignConflict, CampaignOperation, CampaignSuggestion } from '../../../../packages/contracts/guiers-campaign';
import { operationName } from './guiers-fleet-reading';
import styles from './mbane-workshop.module.css';

const units = { day: 'h', hour: 'h', km: 'km', boat: 'pirogues', cycle: 'cycles', percent: '%' };
const categories = { physical: 'Contrainte physique', rule: 'Règle de campagne', budget: 'Budget informatique' };
const names: Record<CampaignSuggestion['kind'], string> = {
  haul: 'Décaler la relève à l’heure admissible', interval: 'Décaler les départs qui se chevauchent',
  immersion: 'Prolonger l’immersion jusqu’au retrait admissible', horizon: 'Prolonger l’horizon',
  destination: 'Choisir un placement admissible', rest: 'Enchaîner après le retour (repos de 0 h)',
  stay: 'Attendre auprès du filet', 'remove-haul': 'Supprimer la relève indiquée',
};
const clock = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'UTC' });
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const fmt = (value: number) => number.format(value);
const at = (epoch: string, day: number) => clock.format(Date.parse(epoch) + Math.round(day * 86400) * 1000);

function ConflictLine({ row, epoch, assignments, open }: {
  row: CampaignConflict; epoch: string; assignments: CampaignAssignment[]; open: (boat: string, cycle?: string) => void;
}) {
  const relative = row.unit === 'day' && row.timing && row.code !== 'HORIZON_TOO_SHORT' && row.operation !== 'deploy';
  const pose = relative ? row.previousOperations?.[0]?.operationDay : undefined;
  const value = (time: number) => row.unit === 'day'
    ? pose === undefined ? `${at(epoch, time)} UTC` : `${fmt((time - pose) * 24)} h après la pose`
    : `${fmt(time)} ${row.unit ? units[row.unit] : ''}`;
  const prior = assignments.filter(assignment => assignment.boatId === row.boatId).at(-1)?.operations[0]?.departureDay;
  return <li>
    <strong>{[row.boatId, row.cycleId, row.equipmentId, row.geometryId ?? row.zoneId, row.tripId].filter(Boolean).join(' · ')}</strong>
    <p>{categories[row.category]} · {row.message}</p>
    {row.requested !== undefined && row.required !== undefined && <p className={styles.calendarValues}>
      Demandé {value(row.requested)} · {row.code === 'NET_LENGTH' ? 'Longueur exigée' : 'Valeur requise'} {value(row.required)}
      {row.difference !== undefined && row.unit && ` · Écart ${fmt(row.difference * (row.unit === 'day' ? 24 : 1))} ${units[row.unit]}`}
    </p>}
    {row.code === 'CYCLE_OVERLAP' && row.required !== undefined && prior !== undefined &&
      <p>Intervalle minimal entre les deux départs · {fmt((row.required - prior) * 24)} h.</p>}
    {row.boatId && <button type="button" onClick={() => open(row.boatId!, row.cycleId)}>Ouvrir {row.boatId} {row.cycleId}</button>}
  </li>;
}

type Segment = { from: number; to: number; kind: 'route' | 'return' | 'immersion' | 'rest' | 'work' | 'overlap'; label: string };
function segments(operations: CampaignOperation[], conflict?: CampaignConflict): Segment[] {
  const periods: Segment[] = [];
  const pose = operations[0], removal = operations.at(-1);
  if (pose && removal?.kind === 'remove')
    periods.push({ from: pose.operationDay, to: removal.operationDay, kind: 'immersion', label: 'Immersion' });
  for (const operation of operations) {
    const { departureDay, operationDay, finishDay, navigation } = operation;
    if (navigation && navigation.availableDay < departureDay)
      periods.push({ from: navigation.availableDay, to: departureDay, kind: 'rest', label: 'Repos ou attente' });
    if (operationDay > departureDay) periods.push({ from: departureDay, to: operationDay, kind: 'route', label: 'Navigation vers le filet' });
    if (finishDay > operationDay) periods.push({ from: operationDay, to: finishDay, kind: 'return', label: 'Retour au port' });
    periods.push({ from: operationDay, to: operationDay, kind: 'work', label: operationName[operation.kind] });
  }
  const overlap = conflict?.code === 'CYCLE_OVERLAP' ? conflict.requested : conflict?.timing?.departureDay;
  const available = conflict?.code === 'CYCLE_OVERLAP' ? conflict.required : conflict?.timing?.navigation?.availableDay;
  if (overlap !== undefined && available !== undefined && overlap < available)
    periods.push({ from: overlap, to: available, kind: 'overlap', label: 'Indisponibilité au départ demandé' });
  return periods;
}

function SuggestionDetails({ suggestion, epoch }: { suggestion: CampaignSuggestion; epoch: string }) {
  return <ul>{suggestion.endDay !== undefined && <li>Fin de campagne · {at(epoch, suggestion.endDay)} UTC (J{fmt(suggestion.endDay)})</li>}
    {suggestion.cycles.map(({ id, cycleId, changes }) => <li key={`${id}/${cycleId}`}>{id} · {cycleId} · {[
      changes.departure && ('startHour' in changes.departure ? `Départ ${at(epoch, changes.departure.startHour / 24)} UTC` : `Repos ${fmt(changes.departure.restHours)} h`),
      changes.immersionHours !== undefined && `Immersion ${fmt(changes.immersionHours)} h`,
      changes.haulHours && (changes.haulHours.length ? `Relèves à ${changes.haulHours.map(fmt).join(' h et ')} h après la pose` : 'Aucune relève intermédiaire'),
      changes.geometryId && `Placement ${changes.geometryId}`,
      changes.stayAtSite && 'Attente auprès du filet',
    ].filter(Boolean).join(' · ')}</li>)}</ul>;
}

export function MbaneCalendar({ assignments, conflicts, suggestions, epoch, endDay, blocked, disabled, open, apply, panel }: {
  assignments: CampaignAssignment[]; conflicts: CampaignConflict[]; suggestions: CampaignSuggestion[];
  epoch: string; endDay: number; blocked: boolean; disabled: boolean;
  open: (boat: string, cycle?: string) => void; apply: (suggestion: CampaignSuggestion) => void;
  panel: (id: 'calendar' | 'validation' | 'suggestions', title: string, content: React.ReactNode, initiallyOpen?: boolean) => React.ReactNode;
}) {
  const [selected, select] = useState('');
  const boats = [...new Set([...assignments.map(row => row.boatId), ...conflicts.flatMap(row => row.boatId ? [row.boatId] : [])])];
  const active = boats.includes(selected) ? selected : '';
  const rows = new Map(assignments.map(row => [`${row.boatId}/${row.cycleId}`, { ...row, conflict: undefined as CampaignConflict | undefined }]));
  for (const conflict of [...conflicts].sort((a, b) => Number(Boolean(b.timing)) - Number(Boolean(a.timing)))) {
    const { boatId, cycleId, timing, previousOperations } = conflict;
    const key = `${boatId}/${cycleId}`;
    if (boatId && cycleId && !rows.has(key)) rows.set(key, { boatId, cycleId, equipmentId: conflict.equipmentId ?? '',
      geometryId: conflict.geometryId ?? '', nativeNetId: '', zoneId: conflict.zoneId ?? '', candidates: [],
      requestedDeparture: { startHour: 0 }, plannedEffortKmHours: 0, conflict,
      operations: [...previousOperations ?? [], ...timing ? [timing] : []] });
  }
  const bars = Array.from(rows.values(), row => ({ ...row, periods: segments(row.operations, row.conflict) }));
  const start = Math.min(0, ...bars.map(row => Math.min(0, ...row.periods.map(item => item.from))));
  const finish = Math.max(endDay, ...bars.map(row => Math.max(0, ...row.periods.map(item => item.to))));
  const position = (day: number) => 100 * (day - start) / Math.max(finish - start, .0001);
  const shown = bars.filter(row => !active || row.boatId === active);
  const finalDay = assignments.reduce((last, row) => Math.max(last, row.operations.at(-1)?.finishDay ?? 0), 0);
  const conflictGroups = Map.groupBy(conflicts, row => [row.boatId, row.cycleId].filter(Boolean).join(' · '));
  const candidateGroups = new Map(assignments.map(row => [`${row.boatId} · ${row.cycleId}`, row.candidates]));
  return <>
    {panel('validation', 'Bilan de validation', <>
      <p>{blocked ? 'Planification à corriger' : 'Programme admissible'} · {assignments.length} cycles planifiés · {boats.length} pirogues affichées
        {finalDay > 0 && ` · Dernière fin planifiée ${at(epoch, finalDay)} UTC`}</p>
      {conflicts.length > 0 && <div className={styles.calendarConflicts} aria-label="Diagnostics de campagne">
      {Array.from(conflictGroups, ([group, entries], i) => {
        const candidates = candidateGroups.get(group);
        return <details key={group} open={i === 0 && blocked ? true : undefined}>
          <summary>{group || 'Répartition collective'} · {entries.length} motif{entries.length > 1 ? 's' : ''}</summary>
          {!!candidates?.length && <p>Placements admissibles pour ce cycle · {candidates.join(', ')}.</p>}
          <ul>{entries.map((row, j) => <ConflictLine key={j} row={row} epoch={epoch} assignments={assignments} open={open} />)}</ul>
        </details>;
      })}
      </div>}
    </>, blocked || conflicts.length > 0)}
    {suggestions.length > 0 && panel('suggestions', 'Suggestions de correction',
      <div className={styles.suggestions}>{suggestions.map(row => <div key={row.kind}>
        <strong>{names[row.kind]}</strong><SuggestionDetails suggestion={row} epoch={epoch} />
        <button type="button" disabled={disabled} onClick={() => apply(row)}>Appliquer · {names[row.kind]}</button>
      </div>)}</div>)}
    {panel('calendar', 'Calendrier de campagne', <section className={styles.calendar} aria-label="Calendrier de campagne">
    {bars.length > 0 && <>
      <label>Vue du calendrier <select value={active} onChange={event => select(event.currentTarget.value)}>
        <option value="">Toute la flotte</option>{boats.map(boat => <option key={boat}>{boat}</option>)}
      </select></label>
      <div className={styles.calendarKey} aria-label="Légende du calendrier">
        {(['route', 'return', 'immersion', 'rest', 'work', 'overlap'] as const).map((kind, i) =>
          <span key={kind}><i data-kind={kind} />{['Navigation', 'Retour au port', 'Immersion', 'Repos ou attente', 'Pose, relève, retrait', 'Chevauchement'][i]}</span>)}
      </div>
      <div className={styles.gantt} aria-label="Frise des cycles">
        <div className={styles.calendarAxis}><span>{active || 'Flotte'}</span><span>{at(epoch, start)} → {at(epoch, finish)} UTC</span></div>
        {shown.map(row => <div className={styles.calendarRow} key={`${row.boatId}/${row.cycleId}`}>
          <button type="button" onClick={() => select(row.boatId)}>{row.boatId} · {row.cycleId}</button>
          <div className={styles.calendarTrack} aria-label={row.conflict ? 'Cycle en conflit' : 'Cycle planifié'}>
            <i className={styles.calendarHorizon} style={{ left: `${position(endDay)}%` }} title="Horizon de campagne" />
            {row.periods.map((item, index) => <i key={index} data-kind={item.kind}
              style={{ left: `${position(item.from)}%`, width: `${position(item.to) - position(item.from)}%` }}
              title={`${item.label} · ${at(epoch, item.from)} → ${at(epoch, item.to)} UTC`} />)}
          </div>
        </div>)}
      </div>
      {active && shown.map(row => <details key={row.cycleId} open>
        <summary>{row.cycleId} · {row.geometryId || 'Destination à vérifier'} · {row.equipmentId}
          {row.operations.length > 0 && ` · ${fmt((row.operations.at(-1)!.finishDay - row.operations[0]!.departureDay) * 24)} h`}</summary>
        {!row.conflict && row.candidates.length > 1 && <p>Placements admissibles pour ce cycle · {row.candidates.join(', ')}.</p>}
        <div className={styles.table}><table><thead><tr>
          {['Opération', 'Disponible', 'Départ requis', 'Pose / relève / retrait', 'Retour ou fin', 'Distances (km)'].map(label => <th scope="col" key={label}>{label}</th>)}
        </tr></thead><tbody>{row.operations.map(operation => {
          const { navigation } = operation;
          return <tr key={operation.tripId}>
            <th scope="row">{operationName[operation.kind]}</th>
            <td>{navigation ? at(epoch, navigation.availableDay) : '—'}</td><td>{at(epoch, operation.departureDay)}</td>
            <td>{at(epoch, operation.operationDay)}</td><td>{at(epoch, operation.finishDay)}</td>
            <td>{navigation ? <>
              {navigation.repositionKm > 0 && <>{navigation.origin} → {navigation.boarding} {fmt(navigation.repositionKm)} · </>}
              {navigation.boarding} → {navigation.destination} {fmt(navigation.outboundKm)}
              {navigation.returnKm > 0 && <> · {navigation.destination} → {navigation.arrivalSite} {fmt(navigation.returnKm)}</>}
            </> : fmt(operation.distanceKm)}</td>
          </tr>;
        })}</tbody></table></div>
      </details>)}
    </>}
    </section>, true)}
  </>;
}
