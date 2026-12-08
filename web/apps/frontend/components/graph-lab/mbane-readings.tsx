'use client';

import { useMemo, useState } from 'react';
import { errorText } from '@/lib/api/client';
import { coupledFrameAt, coupledObservationInterval, coupledShareCapture, regularObservationDates } from '../../../../packages/contracts/guiers-coupled';
import { evaluateEconomy } from '../../../../packages/contracts/guiers-economy';
import { economicTraceFromCoupled } from '../../../../packages/contracts/guiers-economy-trace';
import type { CampaignBoat, CampaignBoatResolution, CampaignPortAssignments, CampaignPreview, CampaignZone, CampaignZoneAssignment } from '../../../../packages/contracts/guiers-campaign';
import type { FishingResult } from '../../../../packages/contracts/guiers-fishing';
import { GuiersValue } from './guiers-value';
import { fleetNetPhase, type FleetBoat, type FleetNet } from './guiers-fleet-map';
import { operationName } from './guiers-fleet-reading';
import { workshopEconomy } from './guiers-economy';
import { MbanePortSelect, type MbanePortChoice } from './mbane-controls';
import type { MbaneResult, MbaneSettings } from './mbane-scenario';
import { boatResolutionLabels } from './mbane-generation';
import styles from './mbane-workshop.module.css';

export function useMbaneEconomy(run: MbaneResult | undefined, day: number, settings: Pick<MbaneSettings, 'price' | 'tripCost'>,
  useCampaignPorts: boolean) {
  const trace = useMemo(() => {
    if (run?.kind !== 'fishing') return;
    try { return { trace: economicTraceFromCoupled(run.result, run.nativeSha256 ?? '', 'completed', run.result.runId,
      useCampaignPorts ? 'campaign-ports' : true, run.campaignDocument?.configuration.boats.some(boat => boat.recurrence) ? 'leg' : 'segment') }; }
    catch (failure) { return { error: errorText(failure) }; }
  }, [run, useCampaignPorts]);
  return useMemo(() => {
    if (!trace?.trace) return { error: trace?.error };
    if (![settings.price, settings.tripCost].every(value => Number.isFinite(value) && value >= 0))
      return { error: 'Renseignez un prix et un coût positif ou nul.' };
    try {
      const values = evaluateEconomy(trace.trace, { ...workshopEconomy,
        fishPrice: { ...workshopEconomy.fishPrice, value: settings.price, range: undefined, source: 'Prix saisi pour l’atelier' },
        tripCost: { ...workshopEconomy.tripCost, value: settings.tripCost, range: undefined, source: 'Coût global saisi par sortie' },
        propulsion: { ...workshopEconomy.propulsion, value: 'unpowered', source: 'Les frais variables sont inclus dans le coût par sortie' },
      }, day);
      const result = run!.result;
      const frame = coupledFrameAt(result.series.dates, day);
      const dates = regularObservationDates(result.activity.endDay, result.configuration.sampleStepDay);
      const interval = coupledObservationInterval(result.series.dates, dates, day);
      const caught = new Map<string, number>();
      const period = new Map<string, number>();
      result.shares.forEach(({ net }, index) => {
        const boat = result.activity.nets[net]!.boatId;
        const at = (f: number) => coupledShareCapture(result.series.shares, result.shares.length, f, index);
        caught.set(boat, (caught.get(boat) ?? 0) + at(frame));
        period.set(boat, (period.get(boat) ?? 0) + (at(interval.toFrame) - at(interval.fromFrame)));
      });
      const landed = new Map<string, number>();
      for (const entry of values.transactions) {
        if (entry.type === 'landing') landed.set(entry.boatId,
          (landed.get(entry.boatId) ?? 0) + entry.after.ashoreKg - entry.before.ashoreKg);
      }
      return { values, caught, period, landed };
    } catch (failure) { return { error: errorText(failure) }; }
  }, [run, trace, day, settings.price, settings.tripCost]);
}

type Economy = ReturnType<typeof useMbaneEconomy>;

export function MbaneRevenues({ economy, settings, edit }: {
  economy: Economy; settings: MbaneSettings; edit: (change: Partial<MbaneSettings>) => void;
}) {
  const [grouped, setGrouped] = useState(false);
  const rows = new Map<string, { id: string; owner: string; trips: number; caught: number; landed: number;
    revenue: number; cost: number; net: number }>();
  for (const account of economy.values?.accounts ?? []) {
    const id = grouped ? account.ownerId : account.boatId;
    const row = rows.get(id) ?? { id, owner: account.ownerId, trips: 0, caught: 0, landed: 0, revenue: 0, cost: 0, net: 0 };
    row.trips += account.trips;
    row.caught += economy.caught?.get(account.boatId) ?? 0;
    row.landed += economy.landed?.get(account.boatId) ?? 0;
    row.revenue += account.revenue;
    row.cost += account.variable;
    row.net += account.margin;
    rows.set(id, row);
  }
  const totals = [...rows.values()].reduce((sum, row) => ({
    ...sum, trips: sum.trips + row.trips, caught: sum.caught + row.caught, landed: sum.landed + row.landed,
    revenue: sum.revenue + row.revenue, cost: sum.cost + row.cost, net: sum.net + row.net,
  }), { id: 'Flotte', owner: '', trips: 0, caught: 0, landed: 0, revenue: 0, cost: 0, net: 0 });
  const cells = (row: typeof totals) => <>
    <th scope="row">{row.id}</th>{!grouped && <td>{row.owner}</td>}<td>{row.trips}</td>
    {[row.caught, row.landed, row.revenue, row.cost, row.net].map((value, i) => <td key={i}><GuiersValue value={value} /></td>)}
  </>;
  return <section className={styles.panel} aria-label="Revenus de la pêche">
    <h2>Revenus de la pêche</h2>
    <div className={styles.fields}>
      <label>Prix du poisson (FCFA/kg) <input type="number" min={0} step="any" value={Number.isFinite(settings.price) ? settings.price : ''}
        onChange={event => edit({ price: event.currentTarget.valueAsNumber })} /></label>
      <label>Coût total par sortie (FCFA) <input type="number" min={0} step="any" value={Number.isFinite(settings.tripCost) ? settings.tripCost : ''}
        onChange={event => edit({ tripCost: event.currentTarget.valueAsNumber })} /></label>
      <label>Afficher les cumuls <select value={grouped ? 'owner' : 'boat'} onChange={event => setGrouped(event.currentTarget.value === 'owner')}>
        <option value="boat">Par pirogue</option><option value="owner">Par pêcheur</option></select></label>
    </div>
    <p>Les poissons récupérés sont comptés au débarquement puis vendus au prix saisi. Le revenu après coût couvre le coût déclaré par sortie.</p>
    {economy.error && <p role="alert">{economy.error}</p>}
    {!economy.values ? <p>Lancez une campagne de pêche pour alimenter ce tableau.</p> : <div className={styles.table}>
      <table><caption>Comptes à la date lue sur la carte</caption><thead><tr>
        <th scope="col">{grouped ? 'Pêcheur' : 'Pirogue'}</th>{!grouped && <th scope="col">Pêcheur</th>}
        <th scope="col">Sorties</th><th scope="col">Captures (kg)</th><th scope="col">Débarqué (kg)</th>
        <th scope="col">Brut (FCFA)</th><th scope="col">Coûts (FCFA)</th><th scope="col">Après coût (FCFA)</th>
      </tr></thead><tbody>{[...rows.values()].map(row => <tr key={row.id}>{cells(row)}</tr>)}</tbody>
        <tfoot><tr>{cells(totals)}</tr></tfoot>
      </table>
    </div>}
  </section>;
}

export function MbaneFleetTable({ boats, live, economy, choose, portName, selected, portAssignment,
  zones, zoneAssignment, editZone, selectedFleet, toggleFleet, resolution }: {
  boats: CampaignBoat[]; live: FleetBoat[]; economy: Economy; choose: (id: string) => void;
  portName: (id: string) => string; selected?: string;
  portAssignment?: { rules: CampaignPortAssignments; options: Record<keyof CampaignPortAssignments, MbanePortChoice[]>;
    disabled: boolean; change: (boat: CampaignBoat) => void };
  zones: CampaignZone[]; zoneAssignment?: CampaignZoneAssignment; editZone?: (boat: CampaignBoat) => void;
  selectedFleet?: ReadonlySet<string>; toggleFleet: (id: string) => void;
  resolution?: ReadonlyMap<string, CampaignBoatResolution>;
}) {
  const [page, setPage] = useState(0);
  const limit = 25;
  const pages = Math.max(1, Math.ceil(boats.length / limit));
  const current = Math.min(page, pages - 1);
  const indices = new Map(live.map(boat => [boat.id, boat]));
  if (!boats.length) return <p>Générez une flotte dans la configuration de la campagne.</p>;
  return <section className={styles.panel} aria-label="Flotte de pêche">
    <h2>Flotte de pêche · {boats.length}</h2>
    <div className={`${styles.table} ${styles.fleetTable}`}><table><thead><tr>
      <th scope="col">Pirogue</th><th scope="col">Pêcheur</th><th scope="col">Embarquement</th><th scope="col">Zone de pêche</th>
      <th scope="col">Débarquement</th><th scope="col">Séances</th><th scope="col">État</th><th scope="col">Captures (kg)</th>
    </tr></thead><tbody>{boats.slice(current * limit, (current + 1) * limit).map(boat => {
      const planned = resolution?.get(boat.id);
      const retained = planned?.retained ?? boat;
      return <tr key={boat.id}>
      <th scope="row">{selectedFleet && <input type="checkbox" aria-label={`Inclure ${boat.id} dans la sélection`}
        checked={selectedFleet.has(boat.id)} onChange={() => toggleFleet(boat.id)} />}
        <button type="button" aria-pressed={boat.id === selected} onClick={() => choose(boat.id)}>{boat.id}</button></th>
      <td>{boat.ownerId}</td>
      <td>{portAssignment?.rules.boarding.mode === 'personalized' ?
        <MbanePortSelect label={`Départ de ${boat.id}`} value={boat.startSite} options={portAssignment.options.boarding}
          disabled={portAssignment.disabled || boat.locked} change={startSite => portAssignment.change({ ...boat, startSite })} /> :
        portName(retained.startSite)}</td>
      <td>{zoneAssignment?.mode === 'personalized' ? <select aria-label={`Zone de pêche de ${boat.id}`}
        value={boat.zoneId ?? ''} disabled={!editZone || boat.locked} onChange={event =>
          editZone?.({ ...boat, zoneId: event.currentTarget.value || undefined })}>
        <option value="">Stratégie de campagne</option>
        {zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
      </select> : zones.find(zone => zone.id === retained.zoneId)?.name ?? retained.zoneId ?? 'Stratégie de campagne'}</td>
      <td>{portAssignment?.rules.landing.mode === 'personalized' ?
        <MbanePortSelect label={`Débarquement de ${boat.id}`} value={boat.returnSite} options={portAssignment.options.landing}
          disabled={portAssignment.disabled || boat.locked} change={returnSite => portAssignment.change({ ...boat, returnSite })} /> :
        portName(retained.returnSite)}</td>
      <td>{new Set(boat.cycles.map(cycle => cycle.sessionId ? 'session/' + cycle.sessionId : 'cycle/' + cycle.id)).size}</td>
      <td>{planned ? boatResolutionLabels[planned.state] :
        boat.active !== false && boat.cycles.length ? indices.get(boat.id)?.phase ?? 'Programmée' : 'Inactive'}
        {planned && planned.cancelledCycleIds.length > 0 && <small> · {planned.cancelledCycleIds.length} cycle(s) annulé(s)</small>}
        {boat.locked && <small>Verrouillée</small>}</td>
      <td><GuiersValue value={economy.values ? economy.caught?.get(boat.id) ?? 0 : undefined} /></td>
    </tr>})}</tbody></table></div>
    {pages > 1 && <div className={styles.actions}>
      <button type="button" disabled={!current} onClick={() => setPage(current - 1)}>Page précédente</button><span>{current + 1} / {pages}</span>
      <button type="button" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Page suivante</button>
    </div>}
  </section>;
}

export function MbaneBoat({ boat, actual, reading, nets, assignments, economy, portName, useCampaignPorts, day, seek, compact }: {
  boat?: CampaignBoat; actual?: FishingResult['boats'][number]; reading?: FleetBoat; nets: FleetNet[];
  assignments?: CampaignPreview['assignments']; economy: Economy; day: number; seek: (day: number) => void;
  portName: (id: string) => string; useCampaignPorts: boolean; compact?: boolean;
}) {
  if (!boat) return null;
  const rows = assignments?.filter(row => row.boatId === boat.id);
  const current = rows?.findLast(row => row.operations[0]!.departureDay <= day && row.operations.at(-1)!.finishDay >= day);
  const account = economy.values?.accounts.find(row => row.boatId === boat.id);
  const trips = actual?.trips.filter(trip => trip.startDay <= day) ?? [];
  const landings = useCampaignPorts ? economy.values?.transactions.filter(row =>
    row.boatId === boat.id && row.type === 'landing' && row.quantity > 0) ?? [] : [];
  const removals = actual?.trips.filter(trip => trip.operation === 'remove') ?? [];
  return <section aria-label="Fiche pirogue">
    <h2>Pirogue {boat.id}</h2>
    <p>{reading?.phase ?? 'Au port'} · Pêcheur {boat.ownerId}</p>
    <p>Embarquement initial à {portName(boat.startSite)} · Débarquement à {portName(boat.returnSite)}</p>
    {current && <p>Séance {current.sessionId ?? current.cycleId} · Zone {current.zoneId}</p>}
    <div hidden={compact}>
    <dl className={styles.metrics}>
      <div><dt>Cycles</dt><dd>{rows?.length ?? boat.cycles.length}</dd></div><div><dt>Filets</dt><dd>{boat.equipment.length}</dd></div>
      <div><dt>Capture de la période</dt><dd><GuiersValue value={economy.period?.get(boat.id)} unit="kg" /></dd></div>
      <div><dt>Captures cumulées</dt><dd><GuiersValue value={economy.caught?.get(boat.id)} unit="kg" /></dd></div>
      <div><dt>À bord</dt><dd><GuiersValue value={account?.aboardKg} unit="kg" /></dd></div>
      <div><dt>Débarqué</dt><dd><GuiersValue value={economy.landed?.get(boat.id)} unit="kg" /></dd></div>
      <div><dt>Distance parcourue</dt><dd><GuiersValue value={account?.distanceKm} unit="km" /></dd></div>
      <div><dt>Durée de navigation</dt><dd><GuiersValue value={account?.navigationHours} unit="h" /></dd></div>
      <div><dt>Revenu brut</dt><dd><GuiersValue value={account?.revenue} unit="FCFA" /></dd></div>
    </dl>
    <details open><summary>Programme de pêche</summary>
      <ul>{boat.cycles.map((cycle, index) => {
        const planned = rows?.find(row => row.cycleId === cycle.id);
        const previous = boat.cycles[index - 1];
        const sameSession = cycle.sessionId && cycle.sessionId === previous?.sessionId;
        const origin = index === 0 ? boat.startSite : previous?.landingSite ?? boat.returnSite;
        return <li key={cycle.id}>{cycle.sessionId && <>Séance {cycle.sessionId} · </>}
          {cycle.id} · {cycle.equipmentId} · <GuiersValue value={cycle.immersionHours} unit="h" /> d’immersion
          {useCampaignPorts && !sameSession && <small> · {portName(origin)}{cycle.boardingSite && cycle.boardingSite !== origin &&
            ` via ${portName(cycle.boardingSite)}`}</small>}
          {useCampaignPorts && (!cycle.sessionId || boat.cycles[index + 1]?.sessionId !== cycle.sessionId) &&
            <small> → {portName(cycle.landingSite ?? boat.returnSite)}</small>}
          {planned && ` · ${planned.geometryId} · ${planned.operations.length} opérations`}</li>;
      })}</ul></details>
    <details><summary>Filets à la date lue</summary>
      <ul>{boat.equipment.map(item => <li key={item.id}>{item.id} · <GuiersValue value={item.lengthKm} unit="km" /> ·
        {' '}{fleetNetPhase[nets.find(net => net.id === item.id)?.phase ?? 'undeployed']}</li>)}</ul></details>
    {trips.length > 0 && <details><summary>Historique des déplacements</summary>
      <ol>{trips.map(trip => <li key={trip.tripId}><button type="button" onClick={() => seek(trip.startDay)}>
        {operationName[trip.operation]} · J<GuiersValue value={trip.startDay} /></button> {trip.origin} → {trip.destination}
        {' · '}{trip.segments.length} tronçons</li>)}</ol></details>}
    {landings.length > 0 && <details open><summary>Débarquements à la date lue</summary>
      <ol>{landings.map(row => {
        const netId = actual?.trips.find(trip => trip.tripId === row.tripId)?.netId;
        const index = removals.findIndex(trip => trip.netId === netId);
        return <li key={row.id}>J<GuiersValue value={row.day} /> · {portName(boat.cycles[index]?.landingSite ?? boat.returnSite)} ·{' '}
          <GuiersValue value={row.quantity} unit="kg" /></li>;
      })}</ol></details>}
    </div>
  </section>;
}
