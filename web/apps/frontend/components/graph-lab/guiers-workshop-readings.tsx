import { useState } from 'react';
import { guiersDateLabel } from '@/lib/graph-lab/guiers-display';
import { comparableWorkshopErrors, workshopDifferences, workshopTotals } from '@/lib/graph-lab/guiers-workshop';
import { modelDescriptions, policyDescriptions, workshopVariant, type WorkshopResult } from '../../../../packages/contracts/guiers-workshop';
import { GuiersValue } from './guiers-value';
import styles from './guiers-workshop.module.css';

const totalLabels = [
  ['Poissons ramenés', 'kg'], ['Poissons libres en fin de simulation', 'kg'],
  ['Effort de pêche', 'km·h'], ['Cycles de pêche lancés', ''],
  ['Argent dépensé', 'FCFA'], ['Gain', 'FCFA'], ['Argent restant', 'FCFA'],
] as const;
const accountLabels = [
  ['Poissons ramenés', 'kg'], ['Poissons vendus', 'kg'], ['Argent obtenu', 'FCFA'],
  ...totalLabels.slice(4),
] as const;
const zones = { A: 'Zone A', B: 'Zone B', stay: 'Base' };
const statuses: Record<string, string> = {
  'budget-exceeded': 'budget d’événements dépassé', canceled: 'calcul annulé', 'numerical-invalid': 'calcul numérique invalide',
  unavailable: 'programme indisponible', 'not-run': 'calcul non exécuté',
};

export function WorkshopTrace({ title, value }: { title: string; value: unknown }) {
  return <details className={styles.trace}>
    <summary>{title}</summary>
    <TraceContent value={value} />
  </details>;
}

function TraceContent({ value }: { value: unknown }) {
  const [open, setOpen] = useState(false);
  return open ? <pre>{JSON.stringify(value, null, 2)}</pre> :
    <button type="button" onClick={() => setOpen(true)}>Afficher le document JSON</button>;
}

export function WorkshopFisher({ result, actor, scientific, seek }: {
  result: WorkshopResult; actor: number; scientific: boolean; seek: (day: number) => void;
}) {
  const boat = result.physical.activity.boats[actor]!;
  const accountId = 'compte/' + boat.id;
  const state = result.economy.accounts[actor]!;
  const values = [state[0], state[3], state[5], state[6], state[5] - state[6], state[7]];
  const decisions = result.choice?.decisions.filter(row => row.accountId === accountId) ?? [];
  const departures = result.departure?.decisions.filter(row => row.accountId === accountId) ?? [];
  const transactions = result.economy.transactions.filter(tx => tx.boat === actor);
  return <section aria-label="Fiche individuelle du pêcheur" className={styles.fisher}>
    <h3>{scientific ? boat.id : 'Pêcheur ' + (actor + 1)} · Bilan en fin de simulation</h3>
    <dl className={styles.metrics}>{accountLabels.map(([label, unit], i) => <div key={label}>
      <dt>{label}</dt><dd><GuiersValue value={values[i]} unit={unit} /></dd>
    </div>)}</dl>
    {decisions.map((row, i) => {
      const target = row.selected === 'stay' ? undefined : row.alternatives[row.selected === 'A' ? 0 : 1];
      const forecast = row.anticipation?.candidates.find(candidate => candidate.program === row.anticipation?.selectedProgram);
      const tripIds = new Set(target?.trips.map(trip => result.inputs.trips[trip]));
      const actual = boat.trips.filter(trip => tripIds.has(trip.tripId));
      const complete = target?.cycleStatus === 'completed' || Boolean(target && target.cycleStatus === undefined && actual.length === target.trips.length);
      const postings = transactions.filter(tx => target?.trips.includes(tx.trip));
      const first = postings[0]?.before;
      const last = postings.at(-1)?.after;
      const plannedKg = row.anticipation ? forecast?.cycles[0]?.captureKg : target?.expectedKg;
      const learnedObservation = result.choice?.knowledge?.updates.find(update => update.opportunityId === row.id)?.observedKg;
      const actualKg = row.anticipation ? row.anticipation.realizedKg ?? undefined :
        learnedObservation ?? (complete && first && last ? last[0] - first[0] : undefined);
      const fallback = row.anticipation?.fallback;
      const failedCandidates = row.anticipation?.candidates.filter(c => statuses[c.status]) ?? [];
      return <article key={row.id} className={styles.decision} data-choice={row.selected} data-model={row.modelSelection?.activeModel}>
        <header><h4>Occasion {i + 1} · {guiersDateLabel(row.day, [])}</h4>
          <button type="button" onClick={() => seek(row.day)}>Voir à cette date</button></header>
        {fallback && <p role="alert">Prévision interrompue. {fallback === 'invalid-initial-stock'
          ? 'État initial de la représentation invalide.' : 'Au moins un calcul prospectif a échoué.'}
          {failedCandidates.map(c => ' ' + c.program + ' · ' + statuses[c.status] + '.')}</p>}
        {row.anticipation && <p>{row.anticipation.model && modelDescriptions[row.anticipation.model]} Horizon examiné {row.anticipation.horizon}
          {row.anticipation.horizon === 1 ? ' cycle' : ' cycles'}.</p>}
        <div className={styles.outcomes}>
          <section><h5>Avant la sortie</h5>
            <p>Option retenue <strong>{fallback ? 'Repli technique à la base' : zones[row.selected]}</strong></p>
            <p>Poissons espérés <strong><GuiersValue value={plannedKg} unit="kg" /></strong></p>
            <p>Argent disponible <strong><GuiersValue value={row.cashBefore} unit="FCFA" /></strong></p>
          </section>
          <section><h5>Après la décision</h5>
            <p>Destination réelle <strong>{actual.length ? zones[row.selected] : 'Base'}</strong></p>
            <p>Poissons ramenés <strong><GuiersValue value={actualKg} unit="kg" /></strong></p>
            <p>Argent dépensé <strong><GuiersValue value={last && first ? last[6] - first[6] : undefined} unit="FCFA" /></strong></p>
            <p>Argent restant <strong><GuiersValue value={last?.[7] ?? (row.selected === 'stay' ? row.cashBefore : undefined)} unit="FCFA" /></strong></p>
          </section>
        </div>
        <ul>{row.alternatives.map(alt => {
          const blocks = [
            !alt.institutionalAllowed && 'restriction de pêche',
            !alt.boatAvailable && 'pirogue indisponible',
            !alt.netAvailable && 'filet indisponible',
            !alt.financiallyAllowed && 'argent insuffisant',
          ].filter(Boolean).join(', ');
          return <li key={alt.label}>{zones[alt.label]} · <GuiersValue value={alt.distanceKm} unit="km" /> ·{' '}
            <GuiersValue value={alt.navigationHours} unit="h" /> · <GuiersValue value={alt.expectedKg} unit="kg" /> espérés
            {' · '}<GuiersValue value={alt.estimatedCost} unit="FCFA" /> prévus{blocks ? ' · ' + blocks : ''}
            {scientific && <> · {alt.zone} · <GuiersValue value={alt.expectedGain} unit="FCFA" /> attendus</>}</li>;
        })}</ul>
        {scientific && <>
          <p>{row.policy} · {policyDescriptions[row.policy]} {row.estimatesSource}.</p>
          {row.anticipation?.firstCycleErrorKg != null &&
            <p>Erreur du premier cycle <GuiersValue value={row.anticipation.firstCycleErrorKg} unit="kg" /></p>}
          {row.anticipation?.redistribution && <p>γ = {row.anticipation.redistribution.gamma} · {row.anticipation.redistribution.provenance}
            {' · '}Hypothèse de capacités effectives comparables.</p>}
          {row.anticipation?.initial.map(zone => <p key={zone.zone}>{zone.zone} · {zone.estimateProvenance}
            {zone.eta !== undefined && <> · η = {zone.eta} · {zone.etaProvenance} · Stock interne <GuiersValue value={zone.stockKg ?? undefined} unit="kg" /></>}
          </p>)}
          {row.modelSelection && <>
            <p>Modèle utilisé <strong>{row.modelSelection.activeModel}</strong> · {row.modelSelection.reason}</p>
            <table><caption>Prévisions et scores du même cycle</caption>
              <thead><tr><th>Modèle</th><th>Prévision (kg)</th><th>Observé (kg)</th><th>Erreur absolue (kg)</th><th>MAE avant (kg)</th><th>MAE après (kg)</th></tr></thead>
              <tbody>{row.modelSelection.representations.map(rep => <tr key={rep.model}><th>{rep.model}</th>
                {[rep.predictionKg, row.modelSelection?.cycle?.observedKg, rep.absoluteErrorKg, rep.maeBeforeKg, rep.maeAfterKg]
                  .map((value, i) => <td key={i}><GuiersValue value={value ?? undefined} /></td>)}</tr>)}</tbody>
            </table>
          </>}
          {row.anticipation && <details className={styles.trace}><summary>Programmes évalués, stocks internes et transferts</summary>
            <ul>{row.anticipation.candidates.map(candidate => <li key={candidate.program}>
              {candidate.program.replaceAll('stay', 'Base')} · {candidate.admissible ? 'admissible' : 'écarté'} · {candidate.status}
              {' · '}<GuiersValue value={candidate.captureKg} unit="kg" /> · <GuiersValue value={candidate.gain} unit="FCFA" />
              {candidate.cycles.flatMap(cycle => cycle.exchange ? [<span key={cycle.internalTime}>
                {' · '}Transfert prospectif vers A <GuiersValue value={cycle.exchange.transferToFirstZoneKg} unit="kg" />
              </span>] : [])}
            </li>)}</ul>
            <p>Les stocks internes sont les quantités synthétiques de la représentation du pêcheur.</p>
          </details>}
          <WorkshopTrace key={result.physical.runId + row.id} title="Décision native, état et micro-pas" value={row} />
        </>}
      </article>;
    })}
    {departures.map(row => <article key={row.id} className={styles.decision}>
      <h4>{guiersDateLabel(row.day, [])} · {row.verdict === 'authorized' ? 'Sortie vers la zone A' : 'Maintien à la base'}</h4>
      <button type="button" onClick={() => seek(row.day)}>Voir à cette date</button>
      <p>Argent disponible <GuiersValue value={row.cashBefore} unit="FCFA" /> · Dépenses attendues <GuiersValue value={row.estimatedCost} unit="FCFA" />
        {row.reason === 'cash' && ' · Argent insuffisant'}</p>
      {scientific && <WorkshopTrace title="Autorisation native et micro-pas" value={row} />}
    </article>)}
    {scientific && <WorkshopTrace key={result.physical.runId + boat.id} title="Activités réalisées, écritures et apprentissage" value={{
      boat, transactions, learning: result.choice?.knowledge?.updates.filter(update => update.accountId === accountId),
    }} />}
  </section>;
}

export function WorkshopComparison({ reference, current, scientific }: {
  reference: WorkshopResult; current: WorkshopResult; scientific: boolean;
}) {
  const before = workshopTotals(reference), after = workshopTotals(current);
  const differences = workshopDifferences(reference, current);
  const comparable = comparableWorkshopErrors(reference, current);
  const left = workshopVariant(reference.request.variant), right = workshopVariant(current.request.variant);
  return <section aria-label="Comparaison d’expériences" className={styles.fisher}>
    <h3>Comparaison avec la référence</h3>
    <p>Référence · {left?.profile.title} · {left?.label}</p>
    <p>Expérience · {right?.profile.title} · {right?.label}</p>
    <p>{differences.length === 0 ? 'Mêmes paramètres' : differences.length === 1
      ? 'Comparaison appariée, un facteur change' : 'Plusieurs facteurs changent'}.
      {differences.length ? ' ' + differences.map(row => row.name).join(' · ') : ''}</p>
    <table><caption>Valeurs finales par expérience</caption>
      <thead><tr><th>Mesure</th><th>Référence</th><th>Expérience</th></tr></thead>
      <tbody>{totalLabels.map(([label, unit], i) => <tr key={label}><th>{label}</th>
        <td><GuiersValue value={before[i]} unit={unit} /></td><td><GuiersValue value={after[i]} unit={unit} /></td></tr>)}</tbody>
    </table>
    {comparable.length > 0 && <ul aria-label="Erreurs d’anticipation comparables">{comparable.map(row => <li key={row.id}>
      {guiersDateLabel(row.day, [])} · <GuiersValue value={row.before} unit="kg" /> → <GuiersValue value={row.after} unit="kg" />
    </li>)}</ul>}
    {scientific && <WorkshopTrace key={reference.physical.runId + current.physical.runId} title="Valeurs des paramètres modifiés" value={differences} />}
  </section>;
}
