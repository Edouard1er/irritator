'use client';

import { displayDiagnostic } from '@/lib/api/client';
import { useMemo, useState, type FormEvent } from 'react';
import { evaluateEconomy, type EconomicEvaluation, type EconomicTrace } from '../../../../packages/contracts/guiers-economy';
import { economicMassBalance } from '../../../../packages/contracts/guiers-economy-trace';
import { validateEconomicParameters, type EconomicParameters } from '../../../../packages/contracts/guiers-economy-parameters';
import example from '../../../../packages/contracts/guiers-economy-example.json';
import { ArchiveReadings } from './guiers-archive-science';
import { GuiersMassChart } from './guiers-recovery';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';
import economy from './guiers-economy.module.css';

export const workshopEconomy = validateEconomicParameters(example);

function download(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const fields = {
  fishPrice: 'Prix du poisson', fuelPrice: 'Prix du carburant', fuelPerKm: 'Consommation par km',
  fuelPerHour: 'Consommation par heure', tripCost: 'Autres dépenses par sortie', initialCash: 'Argent disponible au départ par pirogue',
  soldFraction: 'Part des poissons vendue (0 à 1)',
} as const;
const fieldKeys = Object.keys(fields) as (keyof typeof fields)[];
const kinds = { departure: 'Départ', navigation: 'Carburant', recovery: 'Récupération', landing: 'Débarquement',
  sale: 'Vente', receipt: 'Encaissement', fixed: 'Frais périodiques', investment: 'Achat', depreciation: 'Amortissement' };

function EconomicAssumptions({ parameters, setParameters, scientific }: {
  parameters: EconomicParameters; setParameters: (value: EconomicParameters) => void; scientific: boolean;
}) {
  const [error, setError] = useState<string>();
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = new FormData(event.currentTarget);
    const referenceDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format();
    const provenance = { source: 'Hypothèse illustrative saisie dans l’atelier', referenceDate, status: 'experimental' as const };
    const next = { ...parameters };
    for (const key of fieldKeys) {
      const raw = String(entries.get(key) ?? '');
      const value = raw === '' ? null : Number(raw);
      if (value !== parameters[key].value) next[key] = { ...provenance, value, unit: parameters[key].unit,
        availability: value === null ? 'unknown' : 'enabled' };
    }
    const propulsion = entries.get('propulsion') as EconomicParameters['propulsion']['value'];
    const convention = { ...provenance, unit: 'convention', availability: 'enabled' as const };
    if (propulsion !== parameters.propulsion.value) next.propulsion = { ...convention, value: propulsion };
    if (entries.has('landing')) {
      const landing = entries.get('landing') as EconomicParameters['landing']['value'];
      if (landing !== parameters.landing.value) next.landing = { ...convention, value: landing };
    }
    if (entries.has('sales')) {
      const sales = entries.get('sales') as EconomicParameters['sales']['value'];
      if (sales !== parameters.sales.value) next.sales = { ...convention, value: sales };
    }
    try { setParameters(validateEconomicParameters(next)); setError(undefined); }
    catch (cause) { setError(displayDiagnostic((cause as Error).message)); }
  }
  return <details className={styles.coupledScience}>
    <summary data-testid="guiers-economy-parameters">Modifier les prix, l’argent disponible et les dépenses</summary>
    <form className={economy.form} onSubmit={apply} key={JSON.stringify(parameters)}>
      {fieldKeys.map(key => <label key={key}>{fields[key]} · {parameters[key].unit}
        <input name={key} type="number" min={0} max={key === 'soldFraction' ? 1 : undefined} step="any"
          defaultValue={parameters[key].value ?? ''} />
      </label>)}
      <label>Consommation du moteur <select name="propulsion" defaultValue={parameters.propulsion.value}>
        <option value="distance">Selon les kilomètres</option><option value="duration">Selon les heures de navigation</option>
        <option value="unpowered">Pirogue non motorisée</option>
      </select></label>
      {scientific && <><label>Débarquement <select name="landing" defaultValue={parameters.landing.value}>
        <option value="base-return">Au retour à la base</option><option value="none">Poisson gardé à bord</option>
      </select></label>
      <label>Vente <select name="sales" defaultValue={parameters.sales.value}>
        <option value="immediate">Au débarquement</option><option value="none">Poisson gardé en stock</option>
        {parameters.sales.value === 'explicit' && <option value="explicit">Sur ordre explicite</option>}
      </select></label></>}
      <button type="submit">Appliquer les hypothèses</button>
    </form>
    <div className={economy.actions}>
      <button type="button" onClick={() => download(parameters.id, parameters)}>Exporter les paramètres (JSON)</button>
      <label>Importer des paramètres <input type="file" accept=".json,application/json" onChange={async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        try {
          if (file.size > 1024 * 1024) throw new Error('Le fichier de paramètres dépasse 1 Mio.');
          setParameters(validateEconomicParameters(JSON.parse(await file.text())));
          setError(undefined);
        } catch (cause) { setError(displayDiagnostic((cause as Error).message)); }
      }} /></label>
      {parameters !== workshopEconomy && <button type="button" onClick={() => { setParameters(workshopEconomy); setError(undefined); }}>
        Reprendre les hypothèses illustratives</button>}
    </div>
    {scientific && <details><summary>Provenance et postes du jeu {parameters.id}</summary>
      <pre className={economy.raw}>{JSON.stringify(parameters, null, 2)}</pre>
    </details>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

export type EconomyScenario = { title: string; trace: EconomicTrace; initialKg: number;
  series: Parameters<typeof economicMassBalance>[1] };

const value = (number: number | null, unit = 'FCFA') => <GuiersValue value={number ?? undefined} unit={unit} />;

function EconomicComparison({ results }: { results: { title: string; result: EconomicEvaluation }[] }) {
  const [basis, setBasis] = useState<'fleet' | 'perConfigured' | 'perActive'>('fleet');
  if (results.length < 2) return null;
  const margins = results.map(({ result }) => {
    const fleet = result.fleet;
    if (!fleet.revenueKnown || !fleet.variableKnown) return null;
    return basis === 'fleet' ? fleet.margin : fleet[basis].values?.margin ?? null;
  });
  const maxMargin = Math.max(1, ...margins.map(margin => Math.abs(margin ?? 0)));
  return <section aria-label="Comparaison économique">
    <h3>Comparer les stratégies à la fin des programmes</h3>
    <label>Afficher les résultats <select value={basis} onChange={event => setBasis(event.target.value as typeof basis)}>
      <option value="fleet">Pour la flotte</option><option value="perConfigured">Par pirogue configurée</option>
      <option value="perActive">Par pirogue active</option>
    </select></label>
    <div className={economy.scroll}><table><thead><tr><th>Programme</th><th>Pirogues actives / configurées</th><th>Sorties</th>
      <th>Poissons ramenés</th><th>Poissons vendus</th><th>Distance</th><th>Argent obtenu</th><th>Dépenses de sortie</th><th>Gain de la pêche</th>
    </tr></thead><tbody>{results.map(({ title, result }) => {
      const fleet = result.fleet;
      const row = basis === 'fleet' ? fleet : fleet[basis].values;
      const denominator = basis === 'fleet' ? undefined : fleet[basis].denominator;
      return <tr key={result.physical.id}><th scope="row">{title}{denominator !== undefined && ` · n = ${denominator}`}</th>
        <td>{fleet.active} / {fleet.configured}</td><td>{fleet.trips}</td><td>{value(row?.recoveredKg ?? null, 'kg')}</td>
        <td>{value(row?.soldKg ?? null, 'kg')}</td><td>{value(row?.distanceKm ?? null, 'km')}</td>
        <td>{value(fleet.revenueKnown ? row?.revenue ?? null : null)}</td>
        <td>{value(fleet.variableKnown ? row?.variable ?? null : null)}</td>
        <td>{value(fleet.variableKnown && fleet.revenueKnown ? row?.margin ?? null : null)}</td></tr>;
    })}</tbody></table></div>
    {basis !== 'fleet' && <p>Total de la flotte divisé par l’effectif indiqué, frais des pirogues inactives compris.</p>}
    <ul className={economy.costs} aria-label="Comparaison graphique des gains">{results.map(({ title, result }, i) => {
      const margin = margins[i];
      const width = Math.abs(margin ?? 0) / maxMargin * 50;
      return <li key={result.physical.id}><span>{title} · {value(margin ?? null)}</span>
        {margin != null && <div className={economy.marginTrack} aria-hidden="true"><span style={{ left: `${margin < 0 ? 50 - width : 50}%`,
          width: `${width}%`, backgroundColor: margin < 0 ? '#a35722' : '#236b52' }} /></div>}
      </li>;
    })}</ul>
  </section>;
}

function EconomicCharts({ result, day }: { result: EconomicEvaluation; day: number }) {
  const charts = useMemo(() => {
    const current = { revenue: 0, paid: 0, margin: 0, cash: result.fleet.initialCash ?? 0, recovered: 0, sold: 0, fuel: 0 };
    const snapshots = [{ day: 0, ...current }];
    for (const row of result.transactions) {
      const money = row.amount ?? 0;
      if (row.type === 'sale') { current.revenue += money; current.margin += money; current.sold += row.quantity; }
      if (row.type === 'recovery') current.recovered += row.quantity;
      if (row.type === 'navigation') current.fuel += money;
      if (row.type === 'navigation' || row.type === 'departure') current.margin -= money;
      if (row.cashDirection === 'out') { current.paid += money; current.cash -= money; }
      if (row.cashDirection === 'in') current.cash += money;
      snapshots.push({ day: row.day, ...current });
    }
    snapshots.push({ day: result.horizon, ...current });
    const definitions = [['revenue', 'Recettes', '#236b52', 'FCFA'], ['paid', 'Décaissements renseignés', '#a35722', 'FCFA'],
      ['margin', 'Marge sur coûts variables renseignés', '#675491', 'FCFA'], ['cash', 'Trésorerie sur flux renseignés', '#245f90', 'FCFA'],
      ['recovered', 'Poissons ramenés', '#245f90', 'kg'], ['sold', 'Poissons vendus', '#236b52', 'kg'],
      ['fuel', 'Coûts de navigation renseignés', '#a35722', 'FCFA']] as const;
    return definitions.filter(([key]) => key !== 'cash' || result.fleet.initialCash !== null).map(([key, label, color, unit]) =>
      ({ label, color, unit, samples: snapshots.map(row => ({ day: row.day, kg: row[key] })) }));
  }, [result]);
  return <details className={styles.coupledScience}><summary>Courbes économiques</summary>
    <div className={styles.massCharts}>{charts.map(chart => <GuiersMassChart key={chart.label} stepped day={day} {...chart} />)}</div>
    <p>Décaissements par poste à la fin du programme</p>
    <ul className={economy.costs}>{([
      ['Carburant', result.fleet.fuelCost], ['Autres frais de sortie', result.fleet.otherVariable],
      ['Frais périodiques', result.fleet.fixed], ['Achat d’équipements', result.fleet.investment],
    ] as const).map(([label, amount]) => <li key={label}>
      <span>{label} · {value(amount)}</span><meter aria-label={label} min={0} max={result.fleet.payments || 1} value={amount} />
    </li>)}</ul>
  </details>;
}

function EconomicScience({ scenario, result, current, seek }: {
  scenario: EconomyScenario; result: EconomicEvaluation; current: EconomicEvaluation; seek: (day: number) => void;
}) {
  const [page, setPage] = useState(0);
  const mass = useMemo(() => economicMassBalance(result, scenario.series, scenario.initialKg), [result, scenario]);
  const balance = mass.findLast(row => row.day <= current.horizon);
  const lastPage = Math.max(0, Math.ceil(result.transactions.length / 50) - 1);
  const index = Math.min(page, lastPage);
  return <section className={styles.coupledScience} aria-label="Comptabilité scientifique">
    <h3>Comptabilité scientifique</h3>
    <p>{result.physical.profile} · quantum {result.physical.quantumDensityKgKm2} kg/km²
      {' · '}{result.physical.status === 'strict' ? 'qualification physique stricte' :
        result.physical.status === 'ecological' ? 'qualification physique écologique' : result.physical.status}</p>
    <p>Empreinte de la trace physique <code className={economy.hash}>{result.physical.sha256}</code></p>
    <p>Les dates de départ, d’arrivée et de récupération viennent des émissions du moteur. Le débarquement utilise le retour
      à la base. Les coûts sont payés en fin de segment et la vente est encaissée à sa date. Les écritures sont reconstruites.
      Les fixtures ECO0 à ECO15 vérifient l’exactitude des comptes, la conservation et l’ordre à date commune.</p>
    {!current.fleet.resultKnown && <p>Renseignez tous les postes pour calculer le résultat économique complet.</p>}
    <ArchiveReadings entries={[
      ['Encaissements', value(current.fleet.revenueKnown ? current.fleet.receipts : null)], ['Décaissements renseignés', value(current.fleet.payments)],
      ['Trésorerie sur tous les flux renseignés', value(current.fleet.cash)],
      ['Résultat économique', value(current.fleet.result)], ['Amortissements renseignés', value(current.fleet.depreciation)],
      ['Capital productif comptabilisé', value(current.fleet.productiveCapital)], ['Coût d’exploitation par kg vendu', value(current.fleet.costPerKg, 'FCFA/kg')],
      ['Recette par sortie', value(current.fleet.revenuePerTrip, 'FCFA/sortie')], ['Marge par sortie', value(current.fleet.marginPerTrip, 'FCFA/sortie')],
      ['Carburant comptabilisé', value(current.fleet.fuelVolumeKnown ? current.fleet.fuelLitres : null, 'L')],
      ['Navigation', value(current.fleet.navigationHours, 'h')], ['Attente', value(current.fleet.waitingHours, 'h')],
      ['Immersion cumulée des filets', value(current.fleet.immersionHours, 'h')], ['Effort de pêche', value(current.fleet.effortKmHours, 'km·h')],
      ['CPUE de récupération', value(current.fleet.cpueKgPerKmHour, 'kg/km·h')],
    ]} />
    {balance && <p>Bilan étendu à J{balance.day} · {balance.freeKg} kg libres + {balance.retainedKg} kg dans les filets +
      {' '}{balance.aboardKg} kg à bord + {balance.ashoreKg} kg débarqués + {balance.soldKg} kg vendus.
      Résidu après production nette {balance.extendedResidualKg} kg.</p>}
    <details><summary>Comptes de pirogues</summary><ul>{current.accounts.map(row => <li key={row.accountId}>
      {row.boatId} · {row.accountId} · propriétaire {row.ownerId} · bénéficiaire {row.beneficiaryId} · trésorerie {value(row.cash)}
    </li>)}</ul></details>
    <details><summary>Registre des transactions ({result.transactions.length})</summary>
      <div className={economy.scroll}><table><thead><tr><th>Date</th><th>Compte</th><th>Écriture</th><th>Quantité</th><th>Montant</th>
        <th>À bord avant → après</th><th>À terre avant → après</th><th>Événement source</th></tr></thead>
        <tbody>{result.transactions.slice(index * 50, (index + 1) * 50).map(row => <tr key={row.id}>
          <td><button type="button" title={`${row.dateSource === 'native' ? 'Date du moteur' : 'Date d’évaluation'} · J${row.day}`} onClick={() => seek(row.day)}>{value(row.day, 'j')}</button></td>
          <td>{row.accountId}</td><td>{kinds[row.type]}</td><td>{value(row.quantityKnown === false ? null : row.quantity, row.unit)}</td><td>{value(row.amount)}</td>
          <td>{value(row.before.aboardKg, 'kg')} → {value(row.after.aboardKg, 'kg')}</td>
          <td>{value(row.before.ashoreKg, 'kg')} → {value(row.after.ashoreKg, 'kg')}</td><td>{row.sourceId}</td>
        </tr>)}</tbody></table></div>
      <div className={economy.actions}><button type="button" disabled={index === 0} onClick={() => setPage(index - 1)}>Page précédente</button>
        <span>{index + 1} / {lastPage + 1}</span>
        <button type="button" disabled={index === lastPage} onClick={() => setPage(index + 1)}>Page suivante</button></div>
    </details>
    <button type="button" onClick={() => download(`${result.physical.id}-economie`, { ...result, mass })}>Exporter l’évaluation et le registre (JSON)</button>
  </section>;
}

export function GuiersEconomy({ scenarios, selected, day, scientific, parameters, setParameters, seek }: {
  scenarios: EconomyScenario[]; selected: string; day: number; scientific: boolean;
  parameters: EconomicParameters; setParameters: (value: EconomicParameters) => void; seek: (day: number) => void;
}) {
  const evaluations = useMemo(() => {
    try { return { results: scenarios.map(scenario => ({ ...scenario, result: evaluateEconomy(scenario.trace, parameters) })) }; }
    catch (cause) { return { error: displayDiagnostic((cause as Error).message) }; }
  }, [scenarios, parameters]);
  const scenario = evaluations.results?.find(row => row.trace.physical.id === selected);
  const current = useMemo(() => scenario && (day === scenario.result.horizon ? scenario.result :
    evaluateEconomy(scenario.trace, parameters, day)), [scenario, parameters, day]);
  const fleet = current?.fleet;
  const obtained = fleet?.revenueKnown ? fleet.receipts : null;
  const gain = obtained !== null && fleet?.variableKnown ? obtained - fleet.variable : null;
  const remaining = fleet?.initialCash != null && gain !== null ? fleet.initialCash + gain : null;
  return <section className={`${styles.coupledScience} ${economy.panel}`} aria-label="Économie de la pêche">
    <h2>Économie de la pêche</h2>
    <p>Évaluation économique a posteriori du scénario physique. Les paramètres illustratifs servent aux comparaisons d’atelier.</p>
    <EconomicAssumptions parameters={parameters} setParameters={setParameters} scientific={scientific} />
    {evaluations.error && <p role="alert">{evaluations.error}</p>}
    {scenario && current && fleet && <>
      <h3>{scenario.title} · J{value(day, '')}</h3>
      <ArchiveReadings entries={[
        ['Argent disponible au départ', value(fleet.initialCash)],
        ['Poissons ramenés', value(fleet.recoveredKg, 'kg')], ['Poissons vendus', value(fleet.soldKg, 'kg')],
        ['Argent obtenu', value(obtained)],
        ['Dépenses de carburant', value(fleet.fuelKnown ? fleet.fuelCost : null)],
        ['Autres dépenses', value(parameters.tripCost.availability !== 'unknown' ? fleet.otherVariable : null)],
        ['Gain de la pêche', value(gain)], ['Argent restant', value(remaining)],
        ['Distance parcourue', value(fleet.distanceKm, 'km')], ['Nombre de sorties', fleet.trips],
      ]} />
      {(gain === null || remaining === null) && <p>Renseignez les prix, les dépenses et l’argent disponible pour calculer le bilan de la pêche.</p>}
      <EconomicComparison results={evaluations.results ?? []} />
      {scientific && <>
        {current.cashAlerts.length > 0 && <p>Trésorerie négative pour au moins une pirogue à une date de ce programme.</p>}
        <EconomicCharts result={scenario.result} day={day} />
        <EconomicScience scenario={scenario} result={scenario.result} current={current} seek={seek} />
      </>}
    </>}
  </section>;
}
