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

export function MbaneGeneration({ plan, epoch, disabled, retry, assist, accept }: {
  plan: CampaignResolution; epoch: string; disabled: boolean;
  retry: () => void; assist: () => void; accept: () => void;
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
  const time = plan.finishDay ? new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC',
  }).format(Date.parse(epoch) + plan.finishDay * 86400000) + ' UTC' : 'Aucune séance';
  return <section className={styles.panel} aria-label="Bilan de génération">
    <h2>Bilan de génération</h2>
    {intended.length > 0 && !operational.length && <p>Flotte entièrement immobilisée. La simulation écologique peut être lancée sans activité de pêche.</p>}
    <dl className={styles.metrics}>
      <div><dt>Pirogues enregistrées</dt><dd>{plan.boats.length}</dd></div>
      <div><dt>Pirogues souhaitant participer</dt><dd>{intended.length}</dd></div>
      <div><dt>Pirogues opérationnelles</dt><dd>{operational.length}</dd></div>
      <div><dt>Pirogues maintenues au port</dt><dd>{intended.length - operational.length}</dd></div>
      <div><dt>Avec itinéraire alternatif</dt><dd>{operational.filter(boat => boat.detour).length}</dd></div>
      <div><dt>Réaffectées à une autre zone</dt><dd>{operational.filter(boat => boat.alternativeZone).length}</dd></div>
      <div><dt>Séances demandées</dt><dd>{sessions.length}</dd></div>
      <div><dt>Séances réalisables</dt><dd>{sessions.length - cancelled}</dd></div>
      <div><dt>Séances annulées</dt><dd>{cancelled}</dd></div>
      {ongoing > 0 && <div><dt>Séances en cours à l’horizon</dt><dd>{ongoing}</dd></div>}
      <div><dt>Ports utilisés</dt><dd>{distinctPorts.size}</dd></div>
      <div><dt>Zones utilisées</dt><dd>{distinctZones.size}</dd></div>
      <div><dt>Distance moyenne vers le filet</dt><dd><GuiersValue value={average} unit="km" /></dd></div>
      <div><dt>Distance maximale vers le filet</dt><dd><GuiersValue value={Math.max(0, ...fishingLegs)} unit="km" /></dd></div>
      <div><dt>Distance nautique totale</dt><dd><GuiersValue value={plan.distanceKm} unit="km" /></dd></div>
      <div><dt>Durée de navigation</dt><dd><GuiersValue value={plan.navigationHours} unit="h" /></dd></div>
      <div><dt>Fin prévue</dt><dd>{time}</dd></div>
      <div><dt>Effort nominal demandé</dt><dd><GuiersValue value={plan.requestedEffortKmHours} unit="km·h" /></dd></div>
      <div><dt>Effort nominal planifié</dt><dd><GuiersValue value={plan.plannedEffortKmHours} unit="km·h" /></dd></div>
      <div><dt>Effort empêché par les incompatibilités</dt><dd><GuiersValue value={plan.preventedEffortKmHours} unit="km·h" /></dd></div>
    </dl>
    {plan.searchLimited && <p>Le budget de recherche a été atteint. D’autres affectations peuvent être réalisables.</p>}
    {plan.quota && <div>
      <h3>Écarts aux quotas</h3>
      <ul>{Object.entries(plan.quota.requested).map(([id, requested]) => <li key={id}>
        {id} · {requested} demandés · {plan.quota!.retained[id] ?? 0} proposés
      </li>)}</ul>
      {plan.quota.accepted ? <p>Écarts acceptés.</p> :
        <button type="button" disabled={disabled} onClick={accept}>Accepter les écarts aux quotas</button>}
    </div>}
    {intended.some(boat => boat.cancelledCycleIds.length) && <div className={styles.actions}>
      <button type="button" disabled={disabled} onClick={retry}>Régénérer les pirogues empêchées</button>
      <button type="button" disabled={disabled} onClick={assist}>Proposer des corrections</button>
    </div>}
  </section>;
}
