'use client';

import { useState, type FormEvent } from 'react';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import target from '../../../../packages/contracts/guiers-native-reference.json';
import {
  reserveArea, reserveDurations, reserveLimits, reserveReopening, reserveState,
  type FishingReserve, type ReserveConfiguration, type ReserveConflict, type ReserveResult,
} from '../../../../packages/contracts/guiers-reserves';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';

const empty: FishingReserve[] = [];
const policies = { fishing: 'Pêche interdite', 'fishing-and-navigation': 'Pêche et navigation interdites' };
const states = { scheduled: 'Programmée', active: 'Active', expired: 'Terminée', draft: 'Sélection en cours' };

export function useGuiersReserves() {
  const [saved, setSaved] = useState<FishingReserve[]>([]);
  const [draft, setDraft] = useState<FishingReserve>();
  const [selectedId, select] = useState('');
  const [visible, setVisible] = useState(true);
  const configuration: ReserveConfiguration | undefined = saved.length
    ? { schemaVersion: 1, partsSha256: target.partsSha256, reserves: saved } : undefined;
  function start() {
    const row: FishingReserve = { id: 'R-' + crypto.randomUUID().slice(0, 16), name: '', cellIds: [],
      startDay: 0, endDay: null, policy: 'fishing', pattern: 'diagonal', status: 'experimental',
      provenance: 'Sélection sur HydroLAKES H · hypothèse d’atelier' };
    setDraft(row);
    setVisible(true);
  }
  function toggleCell(id: string) {
    setDraft(row => row && { ...row, cellIds: row.cellIds.includes(id)
      ? row.cellIds.filter(cell => cell !== id) : [...row.cellIds, id] });
  }
  function save(row: FishingReserve) {
    setSaved(items => items.some(item => item.id === row.id) ? items.map(item => item.id === row.id ? row : item) : [...items, row]);
    select(row.id);
    setDraft(undefined);
  }
  function remove(id: string) {
    setSaved(items => items.filter(item => item.id !== id));
    if (selectedId === id) select('');
  }
  return { saved, configuration, draft, setDraft, selectedId, select, visible, setVisible, start, toggleCell, save, remove };
}

export type Reserves = ReturnType<typeof useGuiersReserves>;

export function useReserveView(editor: Reserves, observed: ReserveConfiguration | undefined, hasResult: boolean) {
  const [preview, setPreview] = useState(false);
  const showDraft = Boolean(editor.draft) || preview || !hasResult;
  const rows = showDraft ? editor.saved : observed?.reserves ?? empty;
  const displayed = editor.draft ? [...rows.filter(row => row.id !== editor.draft!.id), editor.draft] : rows;
  return { rows: displayed, showDraft, preview, setPreview };
}

type View = ReturnType<typeof useReserveView>;

function ReserveEditor({ editor, reference }: { editor: Reserves; reference: GuiersReference }) {
  const draft = editor.draft!;
  const [duration, setDuration] = useState(draft.endDay === null ? '' : String(draft.endDay - draft.startDay));
  const [start, setStart] = useState(String(draft.startDay));
  const [timing, setTiming] = useState(draft.endDay === null
    ? draft.startDay === 0 ? 'permanent' : 'future' : 'temporary');
  const [error, setError] = useState('');
  const update = (patch: Partial<FishingReserve>) => editor.setDraft({ ...draft, ...patch });
  const startDay = timing === 'permanent' ? 0 : Number(start);
  const endDay = timing === 'temporary' ? startDay + Number(duration) : null;
  function schedule(kind: string, from: string, days: string) {
    const first = kind === 'permanent' ? 0 : Number(from);
    update({ startDay: first, endDay: kind === 'temporary' ? first + Number(days) : null });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const memberships = editor.saved.filter(row => row.id !== draft.id).reduce((sum, row) => sum + row.cellIds.length, draft.cellIds.length);
    if (!draft.cellIds.length || memberships > reserveLimits.memberships || !draft.name.trim() ||
        !Number.isFinite(startDay) || startDay < 0 || startDay > reserveLimits.endDay ||
        (endDay !== null && (!Number.isFinite(endDay) || endDay <= startDay || endDay > reserveLimits.endDay))) {
      setError('Choisissez au moins une population, un nom et des dates valides dans les limites indiquées.');
      return;
    }
    const { description, ...row } = draft;
    editor.save({ ...row, name: row.name.trim(), startDay, endDay,
      ...(description?.trim() ? { description: description.trim() } : {}) });
  }
  return <form className={styles.reserveEditor} onSubmit={submit}>
    <p>Cliquez sur les cellules de la carte pour les ajouter ou les retirer.</p>
    <div className={styles.reserveButtons}>
      <button type="button" onClick={() => update({ cellIds: reference.cells.map(cell => cell.id) })}>Sélectionner tout le lac</button>
      <button type="button" disabled={!draft.cellIds.length} onClick={() => update({ cellIds: [] })}>Effacer la sélection</button>
    </div>
    <p aria-live="polite"><strong>{draft.cellIds.length} population(s) sélectionnée(s)</strong>
      {' · '}<GuiersValue value={reserveArea(draft.cellIds, reference.byId)} unit="km²" /></p>
    <div className={styles.reserveFields}>
      <label>Nom de la réserve<input required value={draft.name} maxLength={reserveLimits.name}
        onChange={event => update({ name: event.target.value })} /></label>
      <label>Fermeture<select value={timing} onChange={event => {
        const kind = event.target.value;
        setTiming(kind);
        schedule(kind, start, duration || '30');
        if (!duration) setDuration('30');
      }}>
        <option value="permanent">Toute la simulation</option><option value="temporary">Durée définie</option>
        <option value="future">À partir d’un jour donné, sans réouverture</option>
      </select></label>
      {timing !== 'permanent' && <label>Début (jour simulé)<input type="number" required min={0}
        max={reserveLimits.endDay} step="any" value={start} onChange={event => {
          setStart(event.target.value);
          schedule(timing, event.target.value, duration);
        }} /></label>}
      {timing === 'temporary' && <label>Durée (jours)<input type="number" required min={0}
        max={reserveLimits.endDay} step="any" value={duration} onChange={event => {
          setDuration(event.target.value);
          schedule(timing, start, event.target.value);
        }} /></label>}
      <label>Politique<select value={draft.policy} onChange={event => update({ policy: event.target.value as FishingReserve['policy'] })}>
        {Object.entries(policies).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
    </div>
    {timing === 'temporary' && <div className={styles.reserveButtons}>
      {reserveDurations.map(days => <button type="button" key={days} onClick={() => {
        setDuration(String(days));
        schedule(timing, start, String(days));
      }}>{days} jours</button>)}
      <small>Un mois équivaut à 30 jours simulés.</small>
    </div>}
    <details><summary>Description et motif</summary>
      <div className={styles.reserveFields}>
        <label>Description<input value={draft.description ?? ''} maxLength={reserveLimits.description}
          onChange={event => update({ description: event.target.value })} /></label>
        <label>Motif<select value={draft.pattern} onChange={event => update({ pattern: event.target.value as FishingReserve['pattern'] })}>
          <option value="diagonal">Hachures</option><option value="crosshatch">Hachures croisées</option>
        </select></label>
      </div>
    </details>
    <div className={styles.reserveButtons}>
      <button type="submit">Valider la réserve</button>
      <button type="button" onClick={() => editor.setDraft(undefined)}>Annuler l’édition</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function GuiersReserveControls({ editor, view, reference, hasResult }: {
  editor: Reserves; view: View; reference: GuiersReference; hasResult: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = editor.saved.find(row => row.id === editor.selectedId);
  return <details className={styles.reserveBox} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Gestion des réserves {editor.saved.length > 0 && '· ' + editor.saved.length}</summary>
    <div className={styles.reserveButtons}>
      <label><input type="checkbox" checked={editor.visible} onChange={event => editor.setVisible(event.target.checked)} /> Réserves</label>
      {hasResult && <label><input type="checkbox" checked={view.showDraft} disabled={Boolean(editor.draft)}
        onChange={event => view.setPreview(event.target.checked)} /> Aperçu de la prochaine configuration</label>}
      <button type="button" disabled={Boolean(editor.draft) || editor.saved.length >= reserveLimits.count} onClick={editor.start}>Créer une réserve</button>
    </div>
    {editor.saved.length > 0 && <div className={styles.reserveButtons}>
      <label>Réserve configurée <select value={editor.selectedId} onChange={event => editor.select(event.target.value)}>
        <option value="">Choisir</option>
        {editor.saved.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <button type="button" disabled={!selected || Boolean(editor.draft)} onClick={() => editor.setDraft(selected)}>Modifier</button>
      <button type="button" disabled={!selected || Boolean(editor.draft)} onClick={() => selected && editor.remove(selected.id)}>Supprimer</button>
    </div>}
    {hasResult && <small>{view.showDraft ? 'Aperçu de la configuration préparée.' : 'Réserves du résultat affiché.'}</small>}
    {editor.visible && view.rows.length > 0 && <p><small>Violet hachuré · active. Contour tireté · programmée.
      Pointillé · terminée. Hachures croisées · superposition ou motif choisi. Contour épais · sélection.</small></p>}
    {editor.draft && <ReserveEditor key={editor.draft.id} editor={editor} reference={reference} />}
  </details>;
}

export function reserveMapLayer(editor: Reserves, view: View, day: number) {
  if (!editor.visible || !view.rows.length) return undefined;
  return view.rows.map(row => ({ id: row.id, name: row.name, cells: row.cellIds,
    state: row.id === editor.draft?.id ? 'draft' as const : reserveState(row, day), pattern: row.pattern,
    selected: row.id === (editor.draft?.id ?? editor.selectedId) }));
}

export function GuiersReserveReadings({ editor, view, reference, day, cell }: {
  editor: Reserves; view: View; reference: GuiersReference; day: number; cell?: string | undefined;
}) {
  if (!view.rows.length) return null;
  const effective = view.rows.filter(row => row.id !== editor.draft?.id);
  const stateAt = (row: FishingReserve) => row.id === editor.draft?.id ? 'draft' : reserveState(row, day);
  const active = effective.filter(row => reserveState(row, day) === 'active');
  const cells = new Set(active.flatMap(row => row.cellIds));
  const area = reserveArea(cells, reference.byId);
  const relevant = cell ? effective.filter(row => row.cellIds.includes(cell)) : [];
  const navigation = relevant.filter(row => row.policy === 'fishing-and-navigation');
  const fishingOpen = !relevant.some(row => reserveState(row, day) === 'active');
  const navigationOpen = !navigation.some(row => reserveState(row, day) === 'active');
  const chosen = view.rows.find(row => row.id === (editor.draft?.id ?? editor.selectedId)) ?? relevant[0];
  const reopening = (rows: FishingReserve[]) => {
    const date = reserveReopening(rows, day);
    return date === null ? 'Sans réouverture prévue' : <>Réouverture au jour <GuiersValue value={date} /></>;
  };
  return <section className={styles.reserveReadings} aria-label="Inspection des réserves">
    <p><strong>{active.length} réserve(s) active(s)</strong> · {cells.size} population(s) protégée(s)
      {' · '}<GuiersValue value={area} unit="km²" /> · <GuiersValue value={100 * area / reference.areaKm2} unit="%" /></p>
    {cell && <div aria-label={'Autorisations de la cellule ' + cell}>
      <p>Pêche {fishingOpen ? 'autorisée' : 'interdite'}{!fishingOpen && <> · {reopening(relevant)}</>}<br />
        Navigation {navigationOpen ? 'autorisée' : 'interdite'}{!navigationOpen && <> · {reopening(navigation)}</>}</p>
      {relevant.map(row => <button type="button" className={styles.reserveChoice} key={row.id} onClick={() => editor.select(row.id)}>
        {row.name} · {states[reserveState(row, day)]}</button>)}
    </div>}
    {chosen && <div data-reserve-status={stateAt(chosen)}>
      <h3>{chosen.name || 'Sélection en cours'}</h3>
      <p>{states[stateAt(chosen)]} · {policies[chosen.policy]}</p>
      <p>{chosen.cellIds.length} population(s) · <GuiersValue value={reserveArea(chosen.cellIds, reference.byId)} unit="km²" />
        {' · '}<GuiersValue value={100 * reserveArea(chosen.cellIds, reference.byId) / reference.areaKm2} unit="%" /></p>
      <p>Début <GuiersValue value={chosen.startDay} unit="j" /> · {chosen.endDay === null ? 'Sans réouverture' :
        <>Fin <GuiersValue value={chosen.endDay} unit="j" /> · Durée <GuiersValue value={chosen.endDay - chosen.startDay} unit="j" /></>}</p>
      <details><summary>Provenance et statut</summary>
        {chosen.description && <p>{chosen.description}</p>}
        <p>{chosen.provenance} · {chosen.status === 'experimental' ? 'Expérimental' : 'Source institutionnelle déclarée'}</p>
      </details>
    </div>}
  </section>;
}

export function GuiersReserveConflict({ conflict }: { conflict: ReserveConflict }) {
  return <section className={styles.reserveReadings} aria-label="Restrictions de la dernière demande">
    <p>Pirogue {conflict.boatId}{conflict.netId ? ' · Filet ' + conflict.netId : ''}
      {conflict.siteId ? ' · Lieu ' + conflict.siteId : ''}</p>
    <p>Refus préalable du programme{conflict.tripId ? ' · 1 sortie identifiée' : ''}
      {conflict.operation === 'deploy' && (conflict.reason === 'destination' || conflict.reason === 'net-operation') && ' · 1 pose refusée'}.</p>
  </section>;
}

export function GuiersNavigationDetours({ result, boatId }: { result?: ReserveResult | undefined; boatId: string }) {
  const detours = result?.navigationDetours?.filter(item => item.boatId === boatId);
  if (!detours?.length) return null;
  return <details><summary>Restrictions à l’origine des détours</summary>
    <ul>{detours.map((item, i) => <li key={i}>{item.tripId && item.tripId + ' · '}Passage {item.edgeId}
      {' · '}{item.reserves.map(row => row.name).join(', ')} · entre <GuiersValue value={item.fromDay} unit="j" />
      {' et '}<GuiersValue value={item.toDay} unit="j" /></li>)}</ul>
  </details>;
}

