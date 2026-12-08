'use client';

import { useMemo, useState } from 'react';
import { errorText } from '@/lib/api/client';
import { coupledFrameAt, coupledShareColumns } from '../../../../packages/contracts/guiers-coupled';
import { evaluateEconomy } from '../../../../packages/contracts/guiers-economy';
import { economicTraceFromCoupled } from '../../../../packages/contracts/guiers-economy-trace';
import type { CampaignBoat, CampaignPortAssignments, CampaignPreview } from '../../../../packages/contracts/guiers-campaign';
import type { FishingResult } from '../../../../packages/contracts/guiers-fishing';
import { GuiersValue } from './guiers-value';
import { fleetNetPhase, type FleetBoat, type FleetNet } from './guiers-fleet-map';
import { operationName } from './guiers-fleet-reading';
import { workshopEconomy } from './guiers-economy';
import { MbanePortSelect, type MbanePortChoice } from './mbane-controls';
import type { MbaneResult, MbaneSettings } from './mbane-scenario';
import styles from './mbane-workshop.module.css';

export function useMbaneEconomy(run: MbaneResult | undefined, day: number, settings: Pick<MbaneSettings, 'price' | 'tripCost'>,
  useCampaignPorts: boolean) {
  const trace = useMemo(() => {
    if (run?.kind !== 'fishing') return;
    try { return { trace: economicTraceFromCoupled(run.result, run.nativeSha256 ?? '', 'completed', run.result.runId,
      useCampaignPorts ? 'campaign-ports' : true) }; }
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
      const caught = new Map<string, number>();
      const shareByNet = new Map<number, number[]>();
      result.shares.forEach(({ net }, index) => {
        const rows = shareByNet.get(net);
        if (rows) rows.push(index); else shareByNet.set(net, [index]);
      });
      const landed = new Map<string, number>();
      for (const entry of values.transactions) {
        if (entry.type === 'landing') landed.set(entry.boatId,
          (landed.get(entry.boatId) ?? 0) + entry.after.ashoreKg - entry.before.ashoreKg);
      }
      result.activity.nets.forEach((net, i) => {
        const captured = (shareByNet.get(i) ?? []).reduce((sum, index) =>
          sum + result.series.shares[(frame * result.shares.length + index) * coupledShareColumns.length + 2]!, 0);
        caught.set(net.boatId, (caught.get(net.boatId) ?? 0) + captured);
      });
      return { values, caught, landed };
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

export function MbaneFleetTable({ boats, live, economy, choose, portName, selected, portAssignment }: {
  boats: CampaignBoat[]; live: FleetBoat[]; economy: Economy; choose: (id: string) => void;
  portName: (id: string) => string; selected?: string;
  portAssignment?: { rules: CampaignPortAssignments; options: Record<keyof CampaignPortAssignments, MbanePortChoice[]>;
    disabled: boolean; change: (boat: CampaignBoat) => void };
}) {
  const [page, setPage] = useState(0);
  const limit = 25;
  const pages = Math.max(1, Math.ceil(boats.length / limit));
  const current = Math.min(page, pages - 1);
  const indices = new Map(live.map(boat => [boat.id, boat]));
  const accounts = new Map(economy.values?.accounts.map(row => [row.boatId, row]));
  if (!boats.length) return <p>Générez une flotte dans la configuration de la campagne.</p>;
  return <section className={styles.panel} aria-label="Flotte de pêche">
    <h2>Flotte de pêche · {boats.length}</h2>
    <div className={`${styles.table} ${styles.fleetTable}`}><table><thead><tr>
      <th scope="col">Pirogue</th><th scope="col">État</th><th scope="col">Départ</th><th scope="col">Débarquement</th>
      <th scope="col">Vitesse (km/h)</th><th scope="col">Cycles</th><th scope="col">Filets</th>
      <th scope="col">Activité</th><th scope="col">Captures (kg)</th><th scope="col">Brut (FCFA)</th>
    </tr></thead><tbody>{boats.slice(current * limit, (current + 1) * limit).map(boat => <tr key={boat.id}>
      <th scope="row"><button type="button" aria-pressed={boat.id === selected} onClick={() => choose(boat.id)}>{boat.id}</button></th>
      <td>{boat.active !== false && boat.cycles.length ? 'Programmée' : 'Inactive'}{boat.locked && <small>Verrouillée</small>}</td>
      <td>{portAssignment?.rules.boarding.mode === 'personalized' ?
        <MbanePortSelect label={`Départ de ${boat.id}`} value={boat.startSite} options={portAssignment.options.boarding}
          disabled={portAssignment.disabled || boat.locked} change={startSite => portAssignment.change({ ...boat, startSite })} /> :
        portName(boat.startSite)}</td>
      <td>{portAssignment?.rules.landing.mode === 'personalized' ?
        <MbanePortSelect label={`Débarquement de ${boat.id}`} value={boat.returnSite} options={portAssignment.options.landing}
          disabled={portAssignment.disabled || boat.locked} change={returnSite => portAssignment.change({ ...boat, returnSite })} /> :
        portName(boat.returnSite)}</td>
      <td><GuiersValue value={boat.speedKmh} /></td><td>{boat.cycles.length}</td><td>{boat.equipment.length}</td>
      <td>{indices.get(boat.id)?.phase ?? 'Au port'}</td><td><GuiersValue value={economy.caught?.get(boat.id)} /></td>
      <td><GuiersValue value={accounts.get(boat.id)?.revenue} /></td>
    </tr>)}</tbody></table></div>
    {pages > 1 && <div className={styles.actions}>
      <button type="button" disabled={!current} onClick={() => setPage(current - 1)}>Page précédente</button><span>{current + 1} / {pages}</span>
      <button type="button" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Page suivante</button>
    </div>}
  </section>;
}

export function MbaneBoat({ boat, actual, reading, nets, assignments, economy, portName, useCampaignPorts, day, seek }: {
  boat?: CampaignBoat; actual?: FishingResult['boats'][number]; reading?: FleetBoat; nets: FleetNet[];
  assignments?: CampaignPreview['assignments']; economy: Economy; day: number; seek: (day: number) => void;
  portName: (id: string) => string; useCampaignPorts: boolean;
}) {
  if (!boat) return null;
  const rows = assignments?.filter(row => row.boatId === boat.id);
  const account = economy.values?.accounts.find(row => row.boatId === boat.id);
  const trips = actual?.trips.filter(trip => trip.startDay <= day) ?? [];
  const landings = useCampaignPorts ? economy.values?.transactions.filter(row =>
    row.boatId === boat.id && row.type === 'landing' && row.quantity > 0) ?? [] : [];
  const removals = actual?.trips.filter(trip => trip.operation === 'remove') ?? [];
  return <section aria-label="Fiche pirogue">
    <h2>Pirogue {boat.id}</h2>
    <p>{reading?.phase ?? 'Au port'} · Pêcheur {boat.ownerId}</p>
    <p>Départ initial à {portName(boat.startSite)} · Débarquement à {portName(boat.returnSite)}</p>
    <dl className={styles.metrics}>
      <div><dt>Cycles</dt><dd>{boat.cycles.length}</dd></div><div><dt>Filets</dt><dd>{boat.equipment.length}</dd></div>
      <div><dt>Captures</dt><dd><GuiersValue value={economy.caught?.get(boat.id)} unit="kg" /></dd></div>
      <div><dt>Débarqué</dt><dd><GuiersValue value={economy.landed?.get(boat.id)} unit="kg" /></dd></div>
      <div><dt>Revenu brut</dt><dd><GuiersValue value={account?.revenue} unit="FCFA" /></dd></div>
    </dl>
    <details open><summary>Programme de pêche</summary>
      <ul>{boat.cycles.map((cycle, index) => {
        const planned = rows?.find(row => row.cycleId === cycle.id);
        const origin = index === 0 ? boat.startSite : boat.cycles[index - 1]?.landingSite ?? boat.returnSite;
        return <li key={cycle.id}>{cycle.id} · {cycle.equipmentId} · {cycle.immersionHours} h d’immersion
          {useCampaignPorts && <small> · {portName(origin)}{cycle.boardingSite && cycle.boardingSite !== origin &&
            ` via ${portName(cycle.boardingSite)}`} → {portName(cycle.landingSite ?? boat.returnSite)}</small>}
          {planned && ` · ${planned.geometryId} · ${planned.operations.length} opérations`}</li>;
      })}</ul></details>
    <details><summary>Filets à la date lue</summary>
      <ul>{boat.equipment.map(item => <li key={item.id}>{item.id} · {item.lengthKm} km ·
        {' '}{fleetNetPhase[nets.find(net => net.id === item.id)?.phase ?? 'undeployed']}</li>)}</ul></details>
    {trips.length > 0 && <details><summary>Historique des déplacements</summary>
      <ol>{trips.map(trip => <li key={trip.tripId}><button type="button" onClick={() => seek(trip.startDay)}>
        {operationName[trip.operation]} · J{trip.startDay.toFixed(3)}</button> {trip.origin} → {trip.destination}
        {' · '}{trip.segments.length} tronçons</li>)}</ol></details>}
    {landings.length > 0 && <details open><summary>Débarquements à la date lue</summary>
      <ol>{landings.map(row => {
        const netId = actual?.trips.find(trip => trip.tripId === row.tripId)?.netId;
        const index = removals.findIndex(trip => trip.netId === netId);
        return <li key={row.id}>J{row.day.toFixed(3)} · {portName(boat.cycles[index]?.landingSite ?? boat.returnSite)} ·{' '}
          <GuiersValue value={row.quantity} unit="kg" /></li>;
      })}</ol></details>}
  </section>;
}
