import type { ReactNode } from 'react';
import { reserveGeography, zoneTransfer } from '../../../../packages/contracts/guiers-reserve-observations';
import { reserveArea, reserveState } from '../../../../packages/contracts/guiers-reserves';
import { archiveProfile, archiveQuantum } from '../../../../packages/contracts/guiers-archive';
import { archiveCell, archiveReadings, type IndexedArchive } from '@/lib/graph-lab/guiers-archive';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import { GuiersMassChart } from './guiers-recovery';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';

export function ArchiveReadings({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className={styles.coupledIndicators}>{entries.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export function ArchiveCharts({ run, day }: { run: IndexedArchive; day: number }) {
  const dates = run.series.dates;
  const samples = dates.map(date => ({ day: date, ...archiveReadings(run, date) }));
  const charts = [
    { key: 'free', label: 'Poissons libres dans le lac', color: '#167d89' },
    { key: 'production', label: 'Production biologique nette cumulée', color: '#6b3c92' },
    { key: 'captured', label: 'Captures cumulées', color: '#78499b' },
    { key: 'retained', label: 'Poissons retenus dans les filets', color: '#a45c0d' },
    { key: 'recovered', label: 'Poissons récupérés à bord', color: '#4269ad' },
    { key: 'effort', label: 'Effort de pêche cumulé', color: '#426358' },
  ] as const;
  return <details className={styles.coupledScience}>
    <summary>Courbes de l’expérience</summary>
    <p>Les points indiquent les valeurs collectées. Les récupérations apparaissent en marches aux dates des opérations.</p>
    <div className={styles.massCharts}>{charts.map(({ key, label, color }) =>
      <GuiersMassChart key={key} label={label} color={color} day={day} stepped={key === 'recovered'}
        pointsOnly={key !== 'recovered' && key !== 'effort'} unit={key === 'effort' ? 'km·h' : 'kg'}
        samples={samples.map(row => ({ day: row.day, kg: row[key],
          before: key === 'retained' ? run.beforeRetained.get(row.day) : undefined }))} />)}</div>
  </details>;
}

export function ArchiveReserves({ run, reference, day, frame, scientific, selected }: {
  run: IndexedArchive; reference: GuiersReference; day: number; frame: number; scientific: boolean; selected?: string;
}) {
  const reserveLabels = { active: 'Fermée', scheduled: 'Ouverte avant fermeture', expired: 'Rouverte' };
  if (!run.reserveRows.length) return <p>Pêche ouverte selon ce programme.</p>;
  return <section aria-label="Réserves du programme">
    <h3>Zones ouvertes et fermées</h3>
    {selected && <p>Dans la zone sélectionnée, pêche {run.reserveRows.some(row =>
      row.cellIds.includes(selected) && reserveState(row, day) === 'active') ? 'fermée' : 'ouverte'}.</p>}
    {run.reserveRows.map(row => {
      const state = reserveState(row, day);
      return <div key={row.id} data-reserve-status={state}>
        <p><strong>{row.name}</strong> · {reserveLabels[state]} · {row.policy === 'fishing' ? 'Pêche' : 'Pêche et navigation'}</p>
        <p>Fermeture à J{row.startDay} · {row.endDay === null ? 'Fermeture sans date de fin' : 'Réouverture à J' + row.endDay}</p>
        {scientific && <details>
          <summary>Indicateurs de la réserve</summary>
          <p>Surface protégée {reserveArea(row.cellIds, reference.byId)} km².</p>
          {(() => {
            const geography = reserveGeography(run.cells, run.edges, row.cellIds);
            const transfer = zoneTransfer(run, frame, geography);
            const production = geography.members.reduce((sum, i) => sum + archiveCell(run, frame, i).production, 0);
            return <p>Débit sortant {transfer.outgoingKgDay} kg/j · entrant {transfer.incomingKgDay} kg/j ·
              transfert net cumulé sortant {transfer.netKg} kg · production cumulée {production} kg.</p>;
          })()}
          {run.bundle.assessment.geography[row.id] && <pre>{JSON.stringify(run.bundle.assessment.geography[row.id], null, 2)}</pre>}
          <p>Les agrégats à la date de collecte somment les populations et interfaces de la réserve.</p>
        </details>}
      </div>;
    })}
  </section>;
}

export function ArchiveScience({ run, day }: { run: IndexedArchive; day: number }) {
  const { bundle, entry, series } = run;
  const totals = archiveReadings(run, day);
  const initial = series.mass[0]!;
  return <section className={styles.coupledScience} aria-label="Provenance et bilan scientifiques">
    <h3>Provenance et bilan scientifiques</h3>
    <p><strong>{archiveProfile}</strong> · QSS-7 v5 expérimental · quantum {String(archiveQuantum).replace('.', ',')} kg/km²
      · domaine H · {run.cells.length} populations et {run.edges.length} interfaces.</p>
    <dl>
      <dt>Expérience</dt><dd>{entry.id} · {entry.horizon} j</dd>
      <dt>Empreinte SHA-256 du moteur archivé</dt><dd><code>{bundle.native.engineArchiveSha256}</code></dd>
      <dt>Empreinte SHA-256 de la réponse native</dt><dd><code>{entry.nativeSha256}</code></dd>
      <dt>Empreinte SHA-256 de la requête</dt><dd><code>{entry.requestSha256}</code></dd>
      <dt>Empreinte SHA-256 du noyau</dt><dd><code>{series.coreSha256}</code></dd>
      <dt>Origine des séries</dt><dd>{entry.source}/native.json · observations à dates physiques fermées</dd>
      <dt>Dernière observation écologique présentée</dt><dd>{totals.sampledDay} j</dd>
    </dl>
    <p><strong>M<sub>libre</sub> + M<sub>filets</sub> + M<sub>récupérée</sub> − R<sub>total</sub> = M<sub>initiale</sub></strong></p>
    <p>{totals.free} + {totals.retained} + {totals.recovered} − {totals.production} ≈ {initial} kg</p>
    <p>Résidu natif {totals.residual} kg. Les captures cumulées retracent les prélèvements et sont comptées dans
      les stocks retenus ou récupérés.</p>
    <details><summary>Paramètres et limites numériques</summary>
      <p>Écart de densité maximal admis {entry.status === 'strict' ? '0,01' : '0,10'} kg/km² ·
        écart de flux maximal admis 0,001 kg/j sur chaque interface.</p>
      <p>Taux de croissance {Array.from(new Set(run.cells.map(cell => cell.growthPerDay))).join(', ')} j⁻¹ ·
        capacités de charge surfaciques {Array.from(new Set(run.cells.map(cell => cell.capacityDensityKgKm2))).join(', ')} kg/km².</p>
      <p>{archiveReadings(run, entry.horizon).effort} km·h selon les longueurs géométriques et dates natives
        d’immersion. Le banc qualifie la précision numérique de ces expériences. La durabilité requiert des observations
        et critères écologiques propres.</p>
      <pre>{JSON.stringify({ errors: bundle.assessment.errors, performance: bundle.assessment.performance }, null, 2)}</pre>
    </details>
    <p><a href="/build-guiers-7d-2-ui/qualification.md" download>Rapport de qualification B-F (Markdown)</a></p>
  </section>;
}

export function ArchivePopulation({ run, frame, selected, scientific, captured }: {
  run: IndexedArchive; frame: number; selected: string; scientific: boolean; captured: number;
}) {
  const i = run.cellIndex.get(selected)!;
  const cell = run.cells[i]!;
  const values = archiveCell(run, frame, i);
  const value = (number: number, unit: string) => scientific ? `${number} ${unit}` : <GuiersValue value={number} unit={unit} />;
  const production: [string, ReactNode][] = [
    ['Production biologique nette cumulée', value(values.production, 'kg')],
    ['Captures cumulées', value(captured, 'kg')],
  ];
  return <section aria-label="Fiche de population">
    <h3>Poissons dans la zone sélectionnée{scientific && ' · ' + selected}</h3>
    <ArchiveReadings entries={[
      ['Poissons libres', value(values.biomass, 'kg')], ['Densité', value(values.density, 'kg/km²')],
      ...production, ...(scientific ? [
        ['Surface aquatique', value(cell.areaKm2, 'km²')],
        ['Taux de croissance', value(cell.growthPerDay, 'j⁻¹')],
        ['Capacité de charge surfacique', value(cell.capacityDensityKgKm2, 'kg/km²')],
        ['Bilan des échanges diffusifs entrants', value(values.diffusion, 'kg')],
        ['Débit de capture', value(values.harvest, 'kg/j')],
      ] as [string, ReactNode][] : []),
    ]} />
  </section>;
}
