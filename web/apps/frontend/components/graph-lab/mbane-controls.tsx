'use client';

import { useState, type ReactNode } from 'react';
import { workshopSampleSteps } from '../../../../packages/contracts/guiers-coupled';
import type { EcologicalCatalogEntry } from '../../../../packages/contracts/guiers-resolution';
import type { CampaignPortAssignments, CampaignPortRule, CampaignZone, CampaignZoneAssignment } from '../../../../packages/contracts/guiers-campaign';
import { mbaneStatuses, type MbaneSettings, type MbaneScenario, mbaneResolutions } from './mbane-scenario';
import styles from './mbane-workshop.module.css';

export type MbanePortChoice = { id: string; name: string };

export function MbanePortSelect({ label, value, options, change, sameOrigin, disabled }: {
  label: string; value: string; options: MbanePortChoice[]; change: (id: string) => void;
  sameOrigin?: boolean; disabled?: boolean;
}) {
  return <select aria-label={label} title={options.find(port => port.id === value)?.name} value={value} disabled={disabled}
    onChange={event => change(event.currentTarget.value)}>
    {sameOrigin && <option value="">Port de départ de chaque pirogue</option>}
    {(value || !sameOrigin) && !options.some(port => port.id === value) &&
      <option value={value} disabled>{value ? `${value} · indisponible` : 'Choisir un port'}</option>}
    {options.map(port => <option key={port.id} value={port.id}>{port.name}</option>)}
  </select>;
}

export function MbanePortRules({ rules, options, change }: {
  rules: CampaignPortAssignments; options: Record<keyof CampaignPortAssignments, MbanePortChoice[]>;
  change: (rules: CampaignPortAssignments) => void;
}) {
  return <div className={styles.portRules}>
    {(['boarding', 'landing'] as const).map(usage => {
      const boarding = usage === 'boarding';
      const label = boarding ? 'départ' : 'débarquement';
      const rule = rules[usage];
      const available = options[usage];
      const edit = (next: CampaignPortRule) => change({ ...rules, [usage]: next });
      return <fieldset key={usage}><legend>Points de {label}</legend>
        <div className={styles.portFields}>
          <label>Mode de {label}<select value={rule.mode} onChange={event => {
            const mode = event.currentTarget.value;
            if (mode === 'common') edit({ mode, site: boarding ? available[0]?.id ?? '' : '' });
            if (mode === 'random') edit({ mode, candidates: available.map(port => port.id), seed: 42 });
            if (mode === 'personalized') edit({ mode });
          }}>
            <option value="common">Commun</option><option value="random">Aléatoire</option>
            <option value="personalized">Personnalisé</option>
          </select></label>
          {rule.mode === 'common' && <label>Port de {label} commun
            <MbanePortSelect label={`Port de ${label} commun`} value={rule.site} options={available} sameOrigin={!boarding}
              change={site => edit({ mode: 'common', site })} />
          </label>}
          {rule.mode === 'random' && <>
            <label>Graine de {label}<input type="number" min={0} max={0xffffffff} step={1}
              value={Number.isFinite(rule.seed) ? rule.seed : ''}
              onChange={event => edit({ ...rule, seed: event.currentTarget.valueAsNumber })} /></label>
            <details className={styles.portCandidates}><summary>Ports candidats · {rule.candidates.length}</summary>
              {[...available, ...rule.candidates.filter(id => !available.some(port => port.id === id))
                .map(id => ({ id, name: `${id} · indisponible` }))].map(port => <label key={port.id}>
                <input type="checkbox" checked={rule.candidates.includes(port.id)}
                  onChange={event => edit({ ...rule, candidates: (event.currentTarget.checked ? [...rule.candidates, port.id] :
                    rule.candidates.filter(id => id !== port.id)).sort() })} /> {port.name}
              </label>)}
            </details>
          </>}
          {rule.mode === 'personalized' && <small>Choisissez les ports dans le tableau Flotte de pêche.</small>}
        </div>
      </fieldset>;
    })}
  </div>;
}

export function ScenarioBar({ settings, edit, status, catalog, locked, maxHorizon, neededHorizon, actions }: {
  settings: MbaneSettings; edit: (changes: Partial<MbaneSettings>) => void; status: MbaneScenario['status'];
  catalog: EcologicalCatalogEntry[]; locked: boolean; maxHorizon?: number; neededHorizon?: number; actions: ReactNode;
}) {
  return <div className={styles.scenario}>
    <div className={styles.scenarioFields}>
      <label>Nom du scénario <input value={settings.name} maxLength={100} onChange={event => edit({ name: event.currentTarget.value })} /></label>
      <label>Description <input placeholder="Facultative" value={settings.description} maxLength={500}
        onChange={event => edit({ description: event.currentTarget.value })} /></label>
      <label>Résolution <select value={settings.resolution} disabled={locked || !catalog.length}
        onChange={event => edit({ resolution: event.currentTarget.value })}>
        {mbaneResolutions.map(id => <option key={id} value={id} disabled={!catalog.some(row => row.id === id)}>{id}</option>)}
      </select></label>
      <label>Date de référence <input type="date" value={settings.epoch} disabled={locked}
        onChange={event => edit({ epoch: event.currentTarget.value })} /></label>
      <label>Horizon (j) <input type="number" min=".1" max={maxHorizon} step="any" disabled={locked}
        aria-label="Horizon (j)" aria-invalid={neededHorizon !== undefined || undefined}
        aria-describedby={neededHorizon !== undefined ? 'mbane-needed-horizon' : undefined}
        value={Number.isFinite(settings.horizon) ? settings.horizon : ''}
        onChange={event => edit({ horizon: event.currentTarget.valueAsNumber })} />
        {neededHorizon !== undefined && <small id="mbane-needed-horizon">Fin requise à partir de J{new Intl.NumberFormat('fr-FR', {
          maximumFractionDigits: 5 }).format(neededHorizon)}.</small>}</label>
    </div>
    <div className={styles.actions}>
      <output className={styles.status} aria-label="État du scénario">{status}</output>
      {actions}
    </div>
  </div>;
}

type Numeric = 'biomass' | 'capacity' | 'growth' | 'diffusion' | 'quantum' | 'seed' | 'beta';
export function EcologyFields({ settings, edit, choosing, setChoosing, locked }: {
  settings: MbaneSettings; edit: (changes: Partial<MbaneSettings>) => void; choosing: boolean;
  setChoosing: (value: boolean) => void; locked: boolean;
}) {
  const number = (key: Numeric, label: string, min = 0, max?: number, step = 'any') => <label>{label}
    <input type="number" min={min} max={max} step={step} value={Number.isFinite(settings[key]) ? settings[key] : ''}
      onChange={event => edit({ [key]: event.currentTarget.valueAsNumber })} /></label>;
  return <fieldset className={styles.fields} disabled={locked}>
    <legend>Initialisation et paramètres</legend>
    <label>Distribution initiale <select value={settings.distribution} onChange={event => {
      const distribution = event.currentTarget.value as MbaneSettings['distribution'];
      edit({ distribution }); setChoosing(distribution === 'zone');
    }}>
      <option value="uniform">Uniforme sur le lac</option>
      <option value="random">Aléatoire sur tout le lac</option>
      <option value="zone">Aléatoire sur une zone</option>
    </select></label>
    {settings.distribution !== 'uniform' && number('seed', 'Graine du tirage', 0, 0xffffffff, '1')}
    {settings.distribution === 'zone' && <div className={styles.actions}>
      <button aria-pressed={choosing} type="button" onClick={() => setChoosing(!choosing)}>{choosing ? 'Terminer la sélection' : 'Sélectionner sur la carte'}</button>
      <span>{settings.zone.length} cellule(s)</span>
      <button type="button" disabled={!settings.zone.length} onClick={() => edit({ zone: [] })}>Effacer la zone</button>
    </div>}
    {number('biomass', 'Biomasse initiale (kg)', 0, 1e9)}
    <label>Type de capacité K <select value={settings.capacityMode} onChange={event =>
      edit({ capacityMode: event.currentTarget.value as MbaneSettings['capacityMode'] })}>
      <option value="density">Surfacique</option><option value="total">Totale</option></select></label>
    {number('capacity', settings.capacityMode === 'density' ? 'Capacité K (kg/km²)' : 'Capacité K (kg)', .01)}
    {number('growth', 'Croissance r (j⁻¹)', 0, 10)}
    {number('diffusion', 'Diffusivité (km²/j)')}
    {number('quantum', 'Quantum (kg/km²)', .000000001, .1)}
    <MbaneObservationStep settings={settings} edit={edit} />
    <small className={styles.fieldNote}>La biomasse initiale est une hypothèse pour l’ensemble du lac.</small>
  </fieldset>;
}

export function MbaneObservationStep({ settings, edit }: Pick<Parameters<typeof EcologyFields>[0], 'settings' | 'edit'>) {
  return <label>Pas d’observation (j) <select value={settings.step} onChange={event =>
    edit({ step: Number(event.currentTarget.value) as MbaneSettings['step'] })}>
    {settings.step < 1 && <option value={settings.step} disabled>
      {String(settings.step).replace('.', ',')} j · rejeu historique
    </option>}
    {workshopSampleSteps.map(value => <option key={value} value={value}>{value} j</option>)}
  </select></label>;
}

export function MbaneZoneRule({ rule, zones, change }: {
  rule: CampaignZoneAssignment; zones: CampaignZone[]; change: (rule: CampaignZoneAssignment) => void;
}) {
  return <fieldset className={styles.portFields}><legend>Affectation des zones de pêche</legend>
    <label>Mode des zones de pêche<select value={rule.mode} onChange={event => {
      const mode = event.currentTarget.value as CampaignZoneAssignment['mode'];
      change(mode === 'common' ? { mode, zoneId: zones[0]?.id ?? '' } :
        mode === 'random' ? { mode, candidates: zones.map(zone => zone.id), seed: 260 } : { mode });
    }}>
      <option value="common">Commune</option><option value="random">Aléatoire</option>
      <option value="personalized">Personnalisée ou répartition par stratégie</option>
    </select></label>
    {rule.mode === 'common' && <label>Zone de pêche commune<select value={rule.zoneId} onChange={event =>
      change({ ...rule, zoneId: event.currentTarget.value })}>
      {zones.map(zone => <option key={zone.id} value={zone.id}>{zone.id} · {zone.name}</option>)}
    </select></label>}
    {rule.mode === 'random' && <>
      <label>Graine des zones de pêche<input type="number" min={0} max={0xffffffff} step={1}
        value={Number.isFinite(rule.seed) ? rule.seed : ''}
        onChange={event => change({ ...rule, seed: event.currentTarget.valueAsNumber })} /></label>
      <details><summary>Zones candidates · {rule.candidates.length}</summary>
        {zones.map(zone => <label key={zone.id} className={styles.actions}>
          <input type="checkbox" checked={rule.candidates.includes(zone.id)}
            onChange={event => change({ ...rule, candidates: event.currentTarget.checked ?
              [...rule.candidates, zone.id] : rule.candidates.filter(id => id !== zone.id) })} />
          {zone.id} · {zone.name}
        </label>)}
      </details>
    </>}
  </fieldset>;
}

function kind(row: MbaneScenario) {
  if (row.interactiveId || row.tab === 'Simulation interactive') return 'Interactive';
  if (row.tab === 'Revenus') return 'Revenus';
  if (row.reserves.length) return 'Réserves';
  if (row.result?.kind === 'fishing' || row.fleet?.boats.length) return 'Campagne';
  return 'Biomasse';
}

export function ScenarioLibrary({ rows, disabled, open, duplicate, archive, remove, download }: {
  rows: MbaneScenario[]; disabled: boolean; open: (row: MbaneScenario) => void; duplicate: (row: MbaneScenario) => void;
  archive: (row: MbaneScenario) => void; remove: (row: MbaneScenario) => void; download: (row: MbaneScenario) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const visible = rows.filter(row => (!status || row.status === status) && (!type || kind(row) === type) &&
    `${row.settings.name} ${row.settings.description} ${row.settings.author} ${row.settings.resolution}`.toLocaleLowerCase('fr')
      .includes(query.trim().toLocaleLowerCase('fr')));
  return <section className={styles.panel} aria-label="Bibliothèque des scénarios Mbane">
    <h2>Bibliothèque des scénarios</h2>
    <div className={styles.fields}>
      <label>Rechercher <input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
      <label>État <select value={status} onChange={event => setStatus(event.currentTarget.value)}>
        <option value="">Tous</option>{mbaneStatuses.map(state => <option key={state}>{state}</option>)}
      </select></label>
      <label>Type <select value={type} onChange={event => setType(event.currentTarget.value)}>
        <option value="">Tous</option>{['Biomasse', 'Campagne', 'Réserves', 'Revenus', 'Interactive'].map(label => <option key={label}>{label}</option>)}
      </select></label>
    </div>
    {!visible.length ? <p>Aucun scénario dans cette sélection.</p> : <div className={styles.table}>
      <table><thead><tr><th scope="col">Scénario</th><th scope="col">Type</th><th scope="col">Date</th>
        <th scope="col">Résolution</th><th scope="col">Auteur</th><th scope="col">État</th><th scope="col">Actions</th></tr></thead>
        <tbody>{visible.map(row => <tr key={row.id}><th scope="row">{row.settings.name}
          {row.settings.description && <small>{row.settings.description}</small>}</th>
          <td>{kind(row)}</td><td>{new Date(row.updatedAt).toLocaleDateString('fr-FR')}</td>
          <td>{row.settings.resolution}</td><td>{row.settings.author || 'Atelier local'}</td><td>{row.status}</td>
          <td><div className={styles.actions}>
            <button type="button" disabled={disabled} onClick={() => open(row)}>Ouvrir</button>
            <button type="button" disabled={disabled} onClick={() => duplicate(row)}>Dupliquer</button>
            <button type="button" disabled={disabled} onClick={() => download(row)}>Exporter</button>
            {row.status !== 'Archivé' && <button type="button" disabled={disabled} onClick={() => archive(row)}>Archiver</button>}
            <button type="button" disabled={disabled} onClick={() => remove(row)}>Supprimer</button>
          </div></td></tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
