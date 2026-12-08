import type { CampaignBoatResolution, CampaignResolution } from '../../../../packages/contracts/guiers-campaign';
import { GuiersValue } from './guiers-value';
import styles from './mbane-workshop.module.css';

export const boatResolutionLabels: Record<CampaignBoatResolution['state'], string> = {
  operational: 'Opérationnelle',
  alternative: 'Affectation alternative',
  detour: 'Itinéraire alternatif',
  regulatory: 'Restriction de pêche',
  temporal: 'Programme incompatible',
  access: 'Accès nautique indisponible',
  placement: 'Aucun placement compatible',
  'search-limit': 'Recherche interrompue',
  inactive: 'Inactive',
  quota: 'Quota incompatible',
};

export function MbaneGeneration({ plan, epoch, disabled, retry, assist }: {
  plan: CampaignResolution; epoch: string; disabled: boolean;
  retry: () => void; assist: () => void;
}) {
  const intended = plan.boats.filter(boat => boat.intended ?? boat.state !== 'inactive');
  const operational = intended.filter(boat => boat.sessions.some(row => row.state !== 'cancelled'));
  const sessions = intended.flatMap(boat => boat.sessions);
  const cancelled = sessions.filter(row => row.state === 'cancelled').length;
  const ongoing = sessions.filter(row => row.state === 'in-progress').length;
  const fishingLegs = plan.assignments.flatMap(row => row.operations.filter(operation => operation.kind === 'deploy')
    .map(operation => operation.navigation?.outboundKm ?? 0));
  const average = fishingLegs.length ? fishingLegs.reduce((sum, value) => sum + value, 0) / fishingLegs.length : 0;
  const distinctPorts = new Set(operational.flatMap(boat => [boat.retained.startSite, boat.retained.returnSite]));
  const distinctZones = new Set(plan.assignments.map(row => row.zoneId));
  const at = (day: number | undefined) => day === undefined ? '—' : new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC',
  }).format(Date.parse(epoch) + day * 86400000) + ' UTC';
  const lastDeparture = plan.assignments.reduce((last, row) => Math.max(last, row.operations[0]?.departureDay ?? -Infinity), -Infinity);
  const lastLanding = plan.assignments.reduce((last, row) => {
    const finish = row.operations.at(-1);
    return finish?.kind === 'remove' && row.finalLanding !== false ? Math.max(last, finish.finishDay) : last;
  }, -Infinity);
  const theoretical = intended.filter(boat => boat.theoreticalDepartures !== undefined);
  return <section aria-label="Bilan de génération">
    {intended.length > 0 && !operational.length && <p>Flotte entièrement immobilisée. La simulation écologique peut être lancée sans activité de pêche.</p>}
    <dl className={styles.metrics}>
      <div><dt>Pirogues enregistrées</dt><dd>{plan.boats.length}</dd></div>
      <div><dt>Pirogues souhaitant participer</dt><dd>{intended.length}</dd></div>
      <div><dt>Pirogues opérationnelles</dt><dd>{operational.length}</dd></div>
      <div><dt>Pirogues maintenues au port</dt><dd>{intended.length - operational.length}</dd></div>
      <div><dt>Avec itinéraire alternatif</dt><dd>{operational.filter(boat => boat.detour).length}</dd></div>
      <div><dt>Réaffectées à une autre zone</dt><dd>{operational.filter(boat => boat.alternativeZone).length}</dd></div>
      <div><dt>Séances demandées</dt><dd>{sessions.length}</dd></div>
      <div><dt>Séances retenues</dt><dd>{sessions.length - cancelled}</dd></div>
      <div><dt>Séances complètes</dt><dd>{sessions.length - cancelled - ongoing}</dd></div>
      <div><dt>Cycles retenus</dt><dd>{plan.assignments.length}</dd></div>
      <div><dt>Séances annulées</dt><dd>{cancelled}</dd></div>
      <div><dt>Séances en cours à l’horizon</dt><dd>{ongoing}</dd></div>
      <div><dt>Ports utilisés</dt><dd>{distinctPorts.size}</dd></div>
      <div><dt>Zones utilisées</dt><dd>{distinctZones.size}</dd></div>
      <div><dt>Distance moyenne vers le filet</dt><dd><GuiersValue value={average} unit="km" /></dd></div>
      <div><dt>Distance maximale vers le filet</dt><dd><GuiersValue value={Math.max(0, ...fishingLegs)} unit="km" /></dd></div>
      <div><dt>Distance nautique totale</dt><dd><GuiersValue value={plan.distanceKm} unit="km" /></dd></div>
      <div><dt>Durée de navigation</dt><dd><GuiersValue value={plan.navigationHours} unit="h" /></dd></div>
      <div><dt>Dernier départ retenu</dt><dd>{at(Number.isFinite(lastDeparture) ? lastDeparture : undefined)}</dd></div>
      <div><dt>Dernier débarquement prévu</dt><dd>{at(Number.isFinite(lastLanding) ? lastLanding : undefined)}</dd></div>
      <div><dt>Effort nominal demandé</dt><dd><GuiersValue value={plan.requestedEffortKmHours} unit="km·h" /></dd></div>
      <div><dt>Effort nominal planifié</dt><dd><GuiersValue value={plan.plannedEffortKmHours} unit="km·h" /></dd></div>
      <div><dt>Effort empêché par les incompatibilités</dt><dd><GuiersValue value={plan.preventedEffortKmHours} unit="km·h" /></dd></div>
    </dl>
    {plan.searchLimited && <p>Le budget de recherche a été atteint. D’autres affectations peuvent être réalisables.</p>}
    {theoretical.length > 0 && <details><summary>Départs théoriques par pirogue</summary>
      <ul>{theoretical.map(boat => <li key={boat.boatId}>{boat.boatId} · {boat.theoreticalDepartures}</li>)}</ul>
    </details>}
    {intended.some(boat => boat.cancelledCycleIds.length) && <div className={styles.actions}>
      <button type="button" disabled={disabled} onClick={retry}>Régénérer les pirogues empêchées</button>
      <button type="button" disabled={disabled} onClick={assist}>Proposer des corrections</button>
    </div>}
  </section>;
}
