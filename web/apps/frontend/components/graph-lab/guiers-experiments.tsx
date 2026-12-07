'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { experimentApi, experimentMediaType, type Annotation, type CatalogExecution, type CatalogItem, type ExperimentComparison,
  type ExperimentEntry, type ExperimentMetadata, type ScenarioInput, type WorkshopSession } from '../../../../packages/contracts/guiers-experiments';
import { displayDiagnostic, errorText, requestApiJson } from '@/lib/api/client';
import { experiments, libraryUrl, workshopSessionKey, type RunDetail } from '@/lib/api/guiers-experiments';
import { GuiersExperimentReader } from './guiers-experiment-reader';
import styles from './guiers-experiments.module.css';
import { interactiveUrl } from '@/lib/api/guiers-interactive';

type Catalog = { sessions: WorkshopSession[]; scenarios: CatalogItem[]; executions: CatalogExecution[]; comparisons: ExperimentComparison[]; archiveBytes: number };
type ScenarioDetail = ScenarioInput & { metadata: ExperimentMetadata };
type ComparisonDetail = Omit<ExperimentComparison, 'executions'> & {
  differences: string[];
  executions: { id: string; title: string; status: string; qualification: string; summary: CatalogExecution['summary'];
    provenance: RunDetail['manifest']['provenance'] }[];
};
const statusNames = { prepared: 'Préparée', running: 'En cours', completed: 'Terminée', failed: 'Échouée', cancelled: 'Annulée' };
const qualificationNames = { 'qualified-witness': 'Témoin identifié', exploratory: 'Exploratoire',
  'numerical-criteria-failed': 'Critères numériques non satisfaits', 'not-evaluated': 'Non évaluée' };
const date = (value: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
const quantity = (value: number | undefined) => value === undefined ? '—' : value.toLocaleString('fr-FR', { maximumSignificantDigits: 9 });
const subjectNames: Record<Annotation['subject'], string> = { question: 'Question', hypothesis: 'Hypothèse', proposal: 'Proposition',
  reason: 'Raison invoquée', result: 'Observation du résultat', disagreement: 'Désaccord', decision: 'Décision', open: 'Question ouverte' };
const kindNames: Record<Annotation['kind'], string> = { reported: 'Parole rapportée', observation: 'Observation du chercheur',
  interpretation: 'Interprétation scientifique' };

function Notes({ value, save }: { value: ExperimentMetadata; save: (change: Partial<ExperimentMetadata>) => Promise<unknown> }) {
  function write(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const note: Annotation = { text: String(data.get('note')), kind: data.get('kind') as Annotation['kind'],
      subject: data.get('subject') as Annotation['subject'], private: data.get('private') === 'on',
      ...(data.get('day') ? { day: Number(data.get('day')) } : {}), ...(data.get('sector') ? { sector: String(data.get('sector')) } : {}) };
    void save({ annotations: [...value.annotations, note] }).then(result => { if (result !== undefined) form.reset(); });
  }
  return <details><summary>Notes, hypothèses et annotations ({value.annotations.length})</summary>
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      void save({ title: String(data.get('title')), description: String(data.get('description')), hypothesis: String(data.get('hypothesis')),
        tags: String(data.get('tags')).split(',').map(item => item.trim()).filter(Boolean) });
    }}>
      <div className={styles.toolbar}>
        <label>Titre <input name="title" required maxLength={200} defaultValue={value.title} /></label>
        <label>Étiquettes <input name="tags" defaultValue={value.tags.join(', ')} /></label>
      </div>
      <p>Description</p><textarea name="description" aria-label="Description" defaultValue={value.description} />
      <p>Hypothèse</p><textarea name="hypothesis" aria-label="Hypothèse" defaultValue={value.hypothesis} />
      <p><button>Enregistrer les métadonnées</button></p>
    </form>
    {value.annotations.length > 0 && <ul>{value.annotations.map((annotation, index) => <li key={index}>
      <strong>{kindNames[annotation.kind]} · {subjectNames[annotation.subject]}</strong>
      {annotation.day !== undefined && ` · j ${annotation.day}`}{annotation.sector && ` · ${annotation.sector}`}{annotation.private && ' · privée'}
      <p>{annotation.text}</p><button onClick={() => void save({ annotations: value.annotations.filter((_, i) => index !== i) })}>Retirer cette annotation</button>
    </li>)}</ul>}
    <form onSubmit={write}>
      <div className={styles.toolbar}>
        <label>Nature <select name="kind">{Object.entries(kindNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Sujet <select name="subject">{Object.entries(subjectNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Jour simulé <input name="day" type="number" step="any" min="0" /></label>
        <label>Secteur <input name="sector" maxLength={200} /></label>
        <label><input type="checkbox" name="private" defaultChecked /> Privée</label>
      </div>
      <textarea name="note" aria-label="Texte de l’annotation" required maxLength={12000} />
      <p><button>Ajouter l’annotation</button></p>
    </form>
  </details>;
}

export function GuiersExperiments({ initialRun }: { initialRun: string }) {
  const [catalog, setCatalog] = useState<Catalog>();
  const [activeSession, setActiveSession] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');
  const [run, setRun] = useState<RunDetail>();
  const [scenario, setScenario] = useState<{ id: string; detail: ScenarioDetail; text: string }>();
  const [comparison, setComparison] = useState<ComparisonDetail>();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [reverse, setReverse] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const detail = useRef<HTMLHeadingElement>(null);
  const active = catalog?.sessions.find(item => item.id === activeSession);

  const refresh = useCallback(async () => setCatalog(await experiments<Catalog>()), []);
  const openRun = useCallback(async (id: string, signal?: AbortSignal) => {
    const entry = await experiments<RunDetail>(`/runs/${id}`, undefined, 'GET', signal);
    setRun(entry); setComparison(undefined); setScenario(undefined);
    window.history.replaceState(null, '', `${libraryUrl}?run=${encodeURIComponent(id)}`);
    requestAnimationFrame(() => detail.current?.focus());
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setActiveSession(localStorage.getItem(workshopSessionKey) ?? '');
    void refresh().catch(failure => setError(errorText(failure)));
    if (initialRun) void openRun(initialRun, controller.signal).catch(failure => {
      if (!controller.signal.aborted) setError(errorText(failure));
    });
    return () => controller.abort();
  }, [initialRun, openRun, refresh]);

  const hasJobs = Boolean(catalog?.executions.some(row => row.status === 'running' || row.status === 'prepared'));
  const currentRun = run?.manifest.status === 'running' || run?.manifest.status === 'prepared' ? run.manifest.id : undefined;
  useEffect(() => {
    if (!hasJobs && !currentRun) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      void refresh().catch(failure => setError(errorText(failure)));
      if (currentRun) void experiments<RunDetail>(`/runs/${currentRun}`, undefined, 'GET', controller.signal)
        .then(entry => setRun(value => value?.manifest.id === currentRun ? entry : value))
        .catch(failure => { if (!controller.signal.aborted) setError(errorText(failure)); });
    }, 900);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [hasJobs, currentRun, refresh]);

  async function action<T>(callback: () => Promise<T>, success = '') {
    setBusy(true); setMessage(''); setError('');
    try { const result = await callback(); setMessage(success); return result; }
    catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }

  function chooseSession(id: string) {
    if (id) localStorage.setItem(workshopSessionKey, id); else localStorage.removeItem(workshopSessionKey);
    setActiveSession(id);
  }

  async function openScenario(id: string) {
    const row = await experiments<ScenarioDetail>(`/scenarios/${id}`);
    setScenario({ id, detail: row, text: JSON.stringify({ configuration: row.document.configuration, target: row.target }, null, 2) });
    setRun(undefined); setComparison(undefined);
    requestAnimationFrame(() => detail.current?.focus());
  }

  async function openComparison(id: string) {
    setComparison(await experiments<ComparisonDetail>(`/comparisons/${id}`));
    setRun(undefined); setScenario(undefined);
    requestAnimationFrame(() => detail.current?.focus());
  }

  function matches(row: CatalogItem) {
    const query = search.trim().toLocaleLowerCase('fr');
    return (!sessionFilter || row.sessionId === sessionFilter) &&
      [row.metadata.title, row.metadata.description, ...row.metadata.tags].some(value => value.toLocaleLowerCase('fr').includes(query));
  }
  const filtered = catalog?.executions.filter(row => matches(row) && (!filter || filter === row.status)) ?? [];
  if (reverse) filtered.reverse();
  const runId = run?.manifest.id;
  const runPath = runId ? experimentApi + `/runs/${runId}` : '';

  return <main className={styles.workspace}>
    <a href="/guiers-natif?pression=1">Atelier du lac de Guiers</a>
    <p><a href={interactiveUrl}>Simulation interactive et archives des interventions</a></p>
    <h1>Bibliothèque des expériences</h1>
    {error && <p role="alert" className={styles.alert}>{error}</p>}
    {message && <p role="status">{message}</p>}
    <section className={styles.panel} aria-label="Sessions d’atelier">
      <h2>Sessions d’atelier</h2>
      <div className={styles.toolbar}>
        <label>Session courante <select value={activeSession} onChange={event => chooseSession(event.currentTarget.value)}>
          <option value="">Aucune</option>{catalog?.sessions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select></label>
        {active && <label><input type="checkbox" checked={active.autoSave} disabled={busy} onChange={event => {
          const autoSave = event.currentTarget.checked;
          void action(async () => { await experiments(`/sessions/${active.id}`, { autoSave }, 'PATCH'); await refresh(); });
        }} /> Sauvegarder automatiquement les campagnes</label>}
        <a href="/guiers-natif?pression=1">Configurer une campagne</a>
      </div>
      {active && <Notes key={active.id} value={active} save={change => action(async () => {
        const result = await experiments(`/sessions/${active.id}`, change, 'PATCH'); await refresh(); return result;
      }, 'Notes de session enregistrées.')} />}
      <details><summary>Créer une session</summary>
        <form className={styles.toolbar} onSubmit={event => {
          event.preventDefault();
          const data = Object.fromEntries(new FormData(event.currentTarget));
          void action(async () => { const row = await experiments<WorkshopSession>('/sessions', data); chooseSession(row.id); await refresh(); }, 'Session créée.');
        }}>
          <label>Titre de la session <input name="title" required maxLength={200} /></label>
          <label>Date <input name="date" type="date" /></label>
          <label>Lieu <input name="place" maxLength={200} /></label>
          <label>Objectif <input name="objective" maxLength={200} /></label>
          <label>Titre par défaut <input name="defaultTitle" maxLength={200} /></label>
          <button disabled={busy}>Créer la session</button>
        </form>
      </details>
    </section>
    <section className={styles.panel} aria-label="Catalogue">
      <h2>Catalogue</h2>
      <div className={styles.toolbar}>
        <label>Rechercher <input type="search" value={search} onChange={event => setSearch(event.currentTarget.value)} /></label>
        <label>Filtrer par session <select value={sessionFilter} onChange={event => setSessionFilter(event.currentTarget.value)}>
          <option value="">Toutes</option>{catalog?.sessions.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}
        </select></label>
        <label>Statut <select value={filter} onChange={event => setFilter(event.currentTarget.value)}>
          <option value="">Tous</option>{Object.entries(statusNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Tri <select value={reverse ? 'asc' : 'desc'} onChange={event => setReverse(event.currentTarget.value === 'asc')}>
          <option value="desc">Plus récents</option><option value="asc">Plus anciens</option></select></label>
        <button onClick={() => void action(refresh)}>Actualiser</button>
        <label>Importer une archive <input type="file" accept=".guiers-experiment" disabled={busy} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          void action(async () => {
            if (catalog && file.size > catalog.archiveBytes) throw new Error(`${file.size} octets demandés · ${catalog.archiveBytes} disponibles.`);
            const entry = await requestApiJson(`${experimentApi}/import`, { method: 'POST',
              headers: { 'content-type': experimentMediaType }, body: file, signal: AbortSignal.timeout(240000) }) as ExperimentEntry;
            await refresh(); await openRun(entry.manifest.id);
          }, 'Archive validée et importée.');
        }} /></label>
      </div>
      <h3>Exécutions</h3>
      <div className={styles.list}><table><thead><tr><th>Comparer</th><th>Expérience</th><th>Date</th><th>Horizon</th><th>Flotte</th>
        <th>Mécanismes</th><th>Réserves</th><th>Statut</th><th>Qualification</th><th>Volume</th></tr></thead>
        <tbody>{filtered.map(row => <tr key={row.id}>
          <td><input type="checkbox" aria-label={`Comparer ${row.metadata.title}`} disabled={row.status !== 'completed'}
            checked={selected.includes(row.id)} onChange={event => setSelected(value => event.target.checked ? [...value, row.id] : value.filter(id => id !== row.id))} /></td>
          <th scope="row"><button onClick={() => void action(() => openRun(row.id))}>{row.metadata.title}</button>
            {row.metadata.tags.length > 0 && <p className={styles.muted}>{row.metadata.tags.join(' · ')}</p>}</th>
          <td>{date(row.createdAt)}</td><td>{row.summary.horizonDays} j</td><td>{row.summary.boats} pirogues · {row.summary.cycles} cycles</td>
          <td>{row.summary.mechanisms.join(', ')}</td><td>{row.summary.reserves.map(item => `${item.id} · ${item.policy} · ${item.coefficient === null ? 'strict' : item.coefficient * 100 + ' %'}`).join(', ') || '—'}</td>
          <td>{statusNames[row.status]}</td><td>{qualificationNames[row.qualification]}</td><td>{(row.bytes / 1048576).toFixed(2)} Mio</td>
        </tr>)}</tbody></table>{!filtered.length && <p>{catalog ? 'Aucune exécution correspondante.' : 'Chargement du catalogue…'}</p>}</div>
      <p><button disabled={busy || selected.length < 2} onClick={() => void action(async () => {
        const row = await experiments<ExperimentComparison>('/comparisons', { executions: selected, sessionId: activeSession || undefined });
        await refresh(); await openComparison(row.id);
      }, 'Comparaison enregistrée.')}>Comparer la sélection ({selected.length})</button></p>
      <details><summary>Scénarios enregistrés</summary>
        <ul className={styles.list}>{catalog?.scenarios.filter(matches).map(row => <li key={row.id}>
          <button onClick={() => void action(() => openScenario(row.id))}>{row.metadata.title}</button> · {date(row.createdAt)}
        </li>)}</ul>
      </details>
      <details><summary>Comparaisons enregistrées</summary>
        <ul className={styles.list}>{catalog?.comparisons.filter(matches).map(row => <li key={row.id}>
          <button onClick={() => void action(() => openComparison(row.id))}>{row.metadata.title}</button> · {row.executions.length} exécution(s)
        </li>)}</ul>
      </details>
    </section>
    {run && <article className={styles.panel}>
      <h2 ref={detail} tabIndex={-1}>{run.metadata.title}</h2>
      <p><strong>{run.manifest.status === 'completed' ? 'Résultat archivé' : 'Exécution enregistrée'}</strong> ·
        {' '}{statusNames[run.manifest.status]} · {qualificationNames[run.manifest.qualification]} · {date(run.manifest.createdAt)}</p>
      {run.phase && <p role="status">Nouvelle exécution · {run.phase === 'persisting' ? 'écriture et finalisation' : 'calcul et validation'}</p>}
      {run.manifest.diagnostic && <p role="alert">{run.manifest.diagnostic.code} · {displayDiagnostic(run.manifest.diagnostic.message)}</p>}
      {run.manifest.replay && <p>Rejeu · octets du résultat {run.manifest.replay.binaryEqual ? 'identiques' : 'différents'} ·
        {' '}observations {run.manifest.replay.scientificEqual ? 'identiques' : 'différentes'}</p>}
      <div className={styles.toolbar}>
        {currentRun ? <button onClick={() => void action(() => experiments(`/runs/${runId}/cancel`, {}), 'Demande d’annulation envoyée.')}>Annuler l’exécution</button> : <>
          <a href={runPath + '/export'}>Exporter sans annotations privées</a>
          <a href={runPath + '/export?private=1'}>Exporter avec les annotations privées</a>
          <a href={runPath + '/settings'} download={`${runId}.configuration.json`}>Configuration</a>
          <a href={runPath + '/summary'}>Résumé d’expérience</a>
          <button disabled={busy} onClick={() => void action(() => experiments(`/runs/${runId}/verify`), 'Empreintes et tailles vérifiées.')}>Vérifier l’intégrité</button>
          {(['exact', 'current'] as const).map(mode => <button key={mode} disabled={busy} onClick={() => void action(async () => {
            const entry = await experiments<ExperimentEntry>(`/runs/${runId}/replay`, { mode });
            await refresh(); await openRun(entry.manifest.id);
          }, 'Nouvelle exécution lancée.')}>{mode === 'exact' ? 'Rejouer à l’identique' : 'Rejouer avec la version courante'}</button>)}
          <button disabled={busy} onClick={() => void action(async () => {
            const row = await experiments<{ id: string }>(`/scenarios/${run.manifest.scenarioId}/duplicate`, {});
            await refresh(); await openScenario(row.id);
          }, 'Copie créée.')}>Dupliquer la configuration</button>
          <button disabled={busy} onClick={() => {
            if (!window.confirm('Supprimer cette exécution de la bibliothèque ?')) return;
            void action(async () => {
              const response = await fetch(runPath, { method: 'DELETE' });
              if (!response.ok) throw new Error((await response.json()).error.message);
              setRun(undefined); await refresh();
              window.history.replaceState(null, '', libraryUrl);
            }, 'Exécution supprimée.');
          }}>Supprimer l’exécution</button>
        </>}
      </div>
      {run.manifest.status === 'completed' && <div className={styles.toolbar}>
        {Object.entries({ global: 'Bilan global', populations: 'Populations', boats: 'Pirogues', events: 'Opérations', transfers: 'Transferts' }).map(([key, text]) =>
          <a key={key} href={runPath + '/csv?table=' + key}>{text} CSV</a>)}
      </div>}
      <Notes key={`notes-${runId}`} value={run.metadata} save={change => action(async () => {
        const result = await experiments<ExperimentMetadata>(`/runs/${runId}/metadata`, change, 'PATCH');
        setRun(current => current?.manifest.id === runId ? { ...current, metadata: result } as RunDetail : current);
        await refresh(); return result;
      }, 'Métadonnées enregistrées.')} />
      <details><summary>Provenance, limites et empreintes</summary>
        <pre className={styles.hash}>{JSON.stringify({ manifestSha256: run.manifestSha256, provenance: run.manifest.provenance,
          summary: run.manifest.summary, lineage: run.manifest.lineage }, null, 2)}</pre>
      </details>
      {run.manifest.status === 'completed' && <GuiersExperimentReader key={`reader-${runId}`} manifest={run.manifest} />}
    </article>}
    {scenario && <article className={styles.panel}>
      <h2 ref={detail} tabIndex={-1}>{scenario.detail.metadata.title} · Brouillon</h2>
      <p>Empreinte de la configuration {scenario.detail.document.sha256}</p>
      <p><a href={`/guiers-natif?campagne=1&scenario=${scenario.id}`}>Rouvrir dans le formulaire de campagne</a></p>
      <form onSubmit={event => {
        event.preventDefault();
        void action(async () => {
          const row = await experiments<{ id: string }>('/scenarios', { ...JSON.parse(scenario.text), parentScenarioId: scenario.id,
            title: scenario.detail.metadata.title, sessionId: activeSession || undefined });
          await refresh(); await openScenario(row.id);
        }, 'Variante enregistrée.');
      }}>
        <label htmlFor="scenario-json">Configuration et paramètres d’exécution (JSON)</label>
        <textarea id="scenario-json" rows={12} value={scenario.text} onChange={event => setScenario({ ...scenario, text: event.currentTarget.value })} />
        <div className={styles.toolbar}><button disabled={busy}>Enregistrer comme variante</button>
          <button type="button" disabled={busy} onClick={() => void action(async () => {
            const row = await experiments<ExperimentEntry>('/runs', { scenarioId: scenario.id, sessionId: activeSession || undefined });
            await refresh(); await openRun(row.manifest.id);
          }, 'Nouvelle exécution lancée.')}>Exécuter le scénario enregistré</button>
          <button type="button" disabled={busy} onClick={() => void action(async () => {
            const row = await experiments<{ id: string }>(`/scenarios/${scenario.id}/duplicate`, {});
            await refresh(); await openScenario(row.id);
          }, 'Brouillon dupliqué.')}>Dupliquer le scénario</button></div>
      </form>
    </article>}
    {comparison && <article className={styles.panel}>
      <h2 ref={detail} tabIndex={-1}>{comparison.metadata.title}</h2>
      <p><a href={`${experimentApi}/comparisons/${comparison.id}/csv`}>Exporter la comparaison en CSV</a></p>
      <p>{comparison.kind === 'pressure' ? 'Programme nominal commun · variation contrôlée de la pression.' :
        `Comparaison exploratoire · Paramètres différents : ${comparison.differences.join(', ') || 'aucun parmi les champs comparés'}.`}</p>
      {comparison.variants && <ul>{comparison.variants.map(slot => <li key={String(slot.coefficient)}>
        {slot.coefficient === null ? 'Sans réserve' : `${slot.coefficient * 100} %`} ·
        {' '}{slot.executionId ? (statusNames[comparison.executions.find(row => row.id === slot.executionId)?.status as keyof typeof statusNames] ?? 'En attente') : 'Non exécutée'}
      </li>)}</ul>}
      <div className={styles.list}><table><thead><tr><th>Expérience</th><th>Pression résiduelle</th><th>Effort effectif (km·h)</th><th>Biomasse (kg)</th>
        <th>Captures (kg)</th><th>Entrée du moteur</th></tr></thead><tbody>{comparison.executions.map(row => <tr key={row.id}>
        <th scope="row"><button onClick={() => void action(() => openRun(row.id))}>{row.title}</button></th>
        <td>{row.summary.pressure?.coefficient === undefined ? '—' : row.summary.pressure.coefficient === null ? 'Sans réserve' : row.summary.pressure.coefficient * 100 + ' %'}</td>
        <td>{quantity(row.summary.effectiveKmHours)}</td><td>{quantity(row.summary.biomassKg)}</td><td>{quantity(row.summary.catchesKg)}</td>
        <td className={styles.hash}>{row.provenance.nativeSha256}</td>
      </tr>)}</tbody></table></div>
      <Notes key={comparison.id} value={comparison.metadata} save={change => action(async () => {
        const result = await experiments<ExperimentMetadata>(`/comparisons/${comparison.id}/metadata`, change, 'PATCH');
        setComparison({ ...comparison, metadata: result }); await refresh(); return result;
      }, 'Notes de comparaison enregistrées.')} />
    </article>}
  </main>;
}
