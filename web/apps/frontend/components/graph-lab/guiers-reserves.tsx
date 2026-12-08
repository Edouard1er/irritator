'use client';

import { useState, type FormEvent } from 'react';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import target from '../../../../packages/contracts/guiers-native-reference.json';
import {
  isExperimentalReserve, reserveArea, reserveDurations, reserveLimits, reservePressure, reserveReopening, reserveState, residualPressurePresets,
  type FishingReserve, type ReserveConfiguration, type ReserveConflict, type ReserveResult,
} from '../../../../packages/contracts/guiers-reserves';
import { coupledFrameAt, type CoupledResult } from '../../../../packages/contracts/guiers-coupled';
import type { EcologyResult } from '../../../../packages/contracts/guiers-ecology';
import { validateAtlasGeometry, type Position } from '../../../../packages/contracts/geo-atlas';
import { mbaneSpatial } from '../../../../packages/contracts/guiers-mbane-spatial';
import { physicalReserveScienceAt, reserveScienceAt } from '../../../../packages/contracts/guiers-reserve-observations';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';

const empty: FishingReserve[] = [];
const policies = { fishing: 'Pêche interdite', 'fishing-and-navigation': 'Pêche et navigation interdites' };
const states = { scheduled: 'Programmée', active: 'Active', expired: 'Terminée', draft: 'Sélection en cours' };

export function reserveConfiguration(saved: FishingReserve[]): ReserveConfiguration | undefined {
  const version = saved.some(row => row.geometry || row.enabled !== undefined) ? 3 : saved.some(isExperimentalReserve) ? 2 : 1;
  return saved.length ? { schemaVersion: version, partsSha256: target.partsSha256,
    reserves: version >= 2 ? saved.map(row => ({ ...row, application: row.application ?? { mode: 'strict' } })) : saved } : undefined;
}

export function useGuiersReserves({ physical = false }: { physical?: boolean } = {}) {
  const [saved, setSaved] = useState<FishingReserve[]>([]);
  const [draft, setDraft] = useState<FishingReserve>();
  const [selectedId, select] = useState('');
  const [visible, setVisible] = useState(true);
  const [rectangle, setRectangle] = useState<{ first?: string }>();
  const [vertices, setVertices] = useState<Position[]>();
  const configuration = reserveConfiguration(saved);
  function start() {
    const row: FishingReserve = { id: 'R-' + crypto.randomUUID().slice(0, 16), name: '', cellIds: [],
      startDay: 0, endDay: null, policy: 'fishing', pattern: 'diagonal', status: 'experimental',
      provenance: 'Sélection sur HydroLAKES H · hypothèse d’atelier', ...(physical ? { enabled: true } : {}) };
    setDraft(row);
    setRectangle(undefined);
    setVisible(true);
  }
  function toggleCell(id: string, reference: GuiersReference) {
    if (draft?.geometry || !reference.byId.has(id)) return;
    if (draft && rectangle) {
      if (!rectangle.first) { setRectangle({ first: id }); return; }
      const [x0, y0] = reference.byId.get(rectangle.first)!.center;
      const [x1, y1] = reference.byId.get(id)!.center;
      const cellIds = reference.cells.filter(({ center: [x, y] }) =>
        Math.min(x0, x1) <= x && x <= Math.max(x0, x1) && Math.min(y0, y1) <= y && y <= Math.max(y0, y1)).map(cell => cell.id);
      setDraft({ ...draft, cellIds });
      setRectangle(undefined);
      return;
    }
    setDraft(row => row && { ...row, cellIds: row.cellIds.includes(id)
      ? row.cellIds.filter(cell => cell !== id) : [...row.cellIds, id] });
  }
  function save(row: FishingReserve) {
    setSaved(items => items.some(item => item.id === row.id) ? items.map(item => item.id === row.id ? row : item) : [...items, row]);
    select(row.id);
    setDraft(undefined);
    setRectangle(undefined);
    setVertices(undefined);
  }
  function remove(id: string) {
    setSaved(items => items.filter(item => item.id !== id));
    if (selectedId === id) select('');
  }
  function replace(rows: FishingReserve[]) {
    setSaved(rows);
    setDraft(undefined);
    setRectangle(undefined);
    setVertices(undefined);
    select('');
  }
  return { saved, configuration, draft, setDraft, selectedId, select, visible, setVisible, start, toggleCell, save, remove, replace,
    rectangle, setRectangle, physical, vertices, setVertices };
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
  const [mode, setMode] = useState(draft.application?.mode ?? 'strict');
  const [percentage, setPercentage] = useState(String(draft.application?.mode === 'residual-pressure' ? 100 * draft.application.coefficient : 25));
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
    if ((!draft.cellIds.length && !draft.geometry) || editor.vertices || memberships > reserveLimits.memberships || !draft.name.trim() || !draft.provenance.trim() ||
        !Number.isFinite(startDay) || startDay < 0 || startDay > reserveLimits.endDay ||
        (endDay !== null && (!Number.isFinite(endDay) || endDay <= startDay || endDay > reserveLimits.endDay))) {
      setError('Choisissez au moins une population, un nom et des dates valides dans les limites indiquées.');
      return;
    }
    if (mode === 'residual-pressure' && (!percentage.trim() || !Number.isFinite(Number(percentage)) || Number(percentage) < 0 || Number(percentage) > 100)) {
      setError('Saisissez une pression de pêche comprise entre 0 et 100 %.');
      return;
    }
    const { description, application: _application, ...row } = draft;
    editor.save({ ...row, name: row.name.trim(), provenance: row.provenance.trim(), startDay, endDay,
      ...(mode === 'residual-pressure' && (!editor.physical || Number(percentage) !== 0) ?
        { application: { mode, coefficient: Number(percentage) / 100 } } : {}),
      ...(description?.trim() ? { description: description.trim() } : {}) });
  }
  return <form className={styles.reserveEditor} onSubmit={submit}>
    {!draft.geometry && <p>Cliquez sur les cellules H-1000 de la carte pour les ajouter ou les retirer.</p>}
    {editor.physical && <div className={styles.reserveButtons}>
      <button type="button" aria-pressed={editor.vertices !== undefined} onClick={() => {
        editor.setVertices(draft.geometry?.type === 'Polygon' ? draft.geometry.coordinates[0]?.slice(0, -1) ?? [] : []);
        editor.setRectangle(undefined);
      }}>Tracer le périmètre sur la carte</button>
      {editor.vertices && <>
        <button type="button" disabled={!editor.vertices.length} onClick={() => editor.setVertices(editor.vertices?.slice(0, -1))}>Retirer le dernier sommet</button>
        <button type="button" disabled={editor.vertices.length < 3} onClick={() => {
          const vertices = editor.vertices!;
          const geometry = { type: 'Polygon' as const, coordinates: [[...vertices, vertices[0]!]] };
          try {
            validateAtlasGeometry(geometry);
            update({ geometry, cellIds: [], enabled: draft.enabled ?? true }); editor.setVertices(undefined); setError('');
          } catch (failure) { setError((failure as Error).message); }
        }}>Fermer le polygone</button>
        <button type="button" onClick={() => editor.setVertices(undefined)}>Annuler le tracé</button>
      </>}
      <label>Périmètre d’une zone de pêche<select value="" onChange={event => {
        const zone = mbaneSpatial.zones.find(row => row.id === event.currentTarget.value);
        if (zone) {
          update({ geometry: { type: 'Polygon', coordinates: [zone.polygon] }, cellIds: [], enabled: draft.enabled ?? true });
          editor.setVertices(undefined);
        }
      }}><option value="">Choisir une zone</option>
        {mbaneSpatial.zones.map(zone => <option key={zone.id} value={zone.id}>{zone.id} · {zone.name}</option>)}
      </select></label>
      <label><input type="checkbox" checked={draft.enabled !== false}
        onChange={event => update({ enabled: event.currentTarget.checked })} /> Réserve active</label>
      {draft.geometry && <button type="button" onClick={() => update({ geometry: undefined, cellIds: [] })}>Revenir à la sélection de cellules</button>}
    </div>}
    {!draft.geometry && <>
    <div className={styles.reserveButtons}>
      <button type="button" onClick={() => update({ cellIds: reference.cells.map(cell => cell.id) })}>Sélectionner tout le lac</button>
      <button type="button" aria-pressed={Boolean(editor.rectangle)} onClick={() => editor.setRectangle(editor.rectangle ? undefined : {})}>Sélectionner par rectangle</button>
      <button type="button" onClick={() => {
        const selected = new Set(draft.cellIds);
        update({ cellIds: reference.cells.map(cell => cell.id).filter(id => !selected.has(id)) });
      }}>Inverser la sélection</button>
      <button type="button" disabled={!draft.cellIds.length} onClick={() => update({ cellIds: [] })}>Effacer la sélection</button>
    </div>
    {editor.rectangle && <p role="status">{editor.rectangle.first ? 'Choisissez la population du coin opposé.' : 'Choisissez la population du premier coin.'}
      {' '}La sélection inclut les populations dont le centre est dans le rectangle.</p>}
    <p aria-live="polite"><strong>{draft.cellIds.length} population(s) sélectionnée(s)</strong>
      {' · '}<GuiersValue value={reserveArea(draft.cellIds, reference.byId)} unit="km²" /></p>
    </>}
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
    <fieldset className={styles.reserveFields}>
      <legend>Application expérimentale des règles de pêche</legend>
      <label>Régime d’application<select value={mode} onChange={event => {
        const next = event.target.value as typeof mode;
        setMode(next);
        if (next === 'strict') {
          const { application: _application, ...row } = draft;
          editor.setDraft(row);
        } else if (percentage !== '') update({ application: { mode: next, coefficient: Number(percentage) / 100 } });
      }}><option value="strict">Régime strict</option><option value="residual-pressure">Pression de pêche résiduelle</option></select></label>
      {editor.physical && mode === 'strict' && <p>Réserve stricte · Aucun effort de pêche autorisé dans le périmètre.</p>}
      {mode === 'residual-pressure' && <>
        <label>Pression de pêche maintenue dans la réserve (%)<input type="number" min={0} max={100} step="any" required
          value={percentage} onChange={event => {
            const value = event.target.value;
            setPercentage(value);
            if (value !== '' && Number(value) >= 0 && Number(value) <= 100)
              update({ application: { mode, coefficient: Number(value) / 100 } });
          }} /></label>
        <div className={styles.reserveButtons}>{residualPressurePresets.map(value => <button key={value} type="button" onClick={() => {
          setPercentage(String(value));
          update({ application: { mode, coefficient: value / 100 } });
        }}>{value} %</button>)}</div>
        {editor.physical ? Number(percentage) === 0 ?
          <p>Réserve stricte · Aucun effort de pêche autorisé dans le périmètre.</p> :
          <p>Fraude de <GuiersValue value={Number(percentage)} unit="%" /> ·
            {' '}<GuiersValue value={Number(percentage)} unit="%" /> de l’effort nominal subsiste dans le périmètre.</p> :
          <p>Réduction de pression <GuiersValue value={percentage === '' ? undefined : 100 - Number(percentage)} unit="%" /></p>}
        <small>Le pourcentage s’applique à l’effort nominal situé dans la réserve.</small>
      </>}
    </fieldset>
    <details><summary>Description et motif</summary>
      <div className={styles.reserveFields}>
        <label>Description<input value={draft.description ?? ''} maxLength={reserveLimits.description}
          onChange={event => update({ description: event.target.value })} /></label>
        <label>Provenance<input required value={draft.provenance} maxLength={reserveLimits.source}
          onChange={event => update({ provenance: event.target.value })} /></label>
        <label>Motif<select value={draft.pattern} onChange={event => update({ pattern: event.target.value as FishingReserve['pattern'] })}>
          <option value="diagonal">Hachures</option><option value="crosshatch">Hachures croisées</option>
        </select></label>
      </div>
    </details>
    <div className={styles.reserveButtons}>
      <button type="submit">Valider la réserve</button>
      <button type="button" onClick={() => { editor.setDraft(undefined); editor.setRectangle(undefined); editor.setVertices(undefined); }}>Annuler l’édition</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function GuiersReserveControls({ editor, view, reference, hasResult, initiallyOpen = false }: {
  editor: Reserves; view: View; reference: GuiersReference; hasResult: boolean; initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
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
    {editor.visible && view.rows.length > 0 && <p><small>Violet · régime strict. Turquoise · pression résiduelle. Bordure orange · navigation interdite.
      Hachures · active. Tirets · programmée. Pointillés · terminée. Hachures croisées · superposition ou motif choisi.</small></p>}
    {editor.draft && <ReserveEditor key={editor.draft.id} editor={editor} reference={reference} />}
  </details>;
}

export function reserveMapLayer(editor: Reserves, view: View, day: number, reference?: GuiersReference) {
  if (!editor.visible || !view.rows.length) return undefined;
  return view.rows.map(row => ({ id: row.id, name: row.name, cells: row.cellIds,
    geometry: row.geometry,
    shapes: row.enabled !== undefined && reference ? row.cellIds.flatMap(id => reference.byId.get(id)?.geometry ?? []) : undefined,
    state: row.id === editor.draft?.id ? 'draft' as const : reserveState(row, day), pattern: row.pattern,
    experimental: isExperimentalReserve(row), navigationRestricted: row.policy === 'fishing-and-navigation',
    selected: row.id === (editor.draft?.id ?? editor.selectedId) }));
}

export function GuiersReserveReadings({ editor, view, reference, day, cell, result }: {
  editor: Reserves; view: View; reference: GuiersReference; day: number; cell?: string | undefined;
  result?: CoupledResult | EcologyResult | undefined;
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
  const physical = result?.activity.reserves?.configuration.schemaVersion === 3;
  const physicalScience = physical && chosen && result && !view.showDraft ? physicalReserveScienceAt(result, day, chosen) : undefined;
  const science = !physical && chosen && result && !view.showDraft && result.activity.pressure ?
    reserveScienceAt(result, coupledFrameAt(result.series.dates, day), chosen) : undefined;
  const reopening = (rows: FishingReserve[]) => {
    const date = reserveReopening(rows, day);
    return date === null ? 'Sans réouverture prévue' : <>Réouverture au jour <GuiersValue value={date} /></>;
  };
  return <section className={styles.reserveReadings} aria-label="Inspection des réserves">
    <p><strong>{active.length} réserve(s) active(s)</strong>
      {!physical && cells.size > 0 && <> · {cells.size} population(s) protégée(s) · <GuiersValue value={area} unit="km²" /></>}</p>
    {cell && !physical && <div aria-label={'Autorisations de la cellule ' + cell}>
      <p>Pêche {fishingOpen ? 'autorisée' : 'interdite'}{!fishingOpen && <> · {reopening(relevant)}</>}<br />
        Navigation {navigationOpen ? 'autorisée' : 'interdite'}{!navigationOpen && <> · {reopening(navigation)}</>}</p>
      {relevant.some(isExperimentalReserve) && <p>Pression applicable à la population <GuiersValue value={100 * reservePressure(relevant, day)} unit="%" /></p>}
      {relevant.map(row => <button type="button" className={styles.reserveChoice} key={row.id} onClick={() => editor.select(row.id)}>
        {row.name} · {states[reserveState(row, day)]}</button>)}
    </div>}
    {chosen && <div data-reserve-status={stateAt(chosen)}>
      <h3>{chosen.name || 'Sélection en cours'}</h3>
      <p>{states[stateAt(chosen)]} · {policies[chosen.policy]}</p>
      <p>{chosen.application?.mode === 'residual-pressure' ? <>Application expérimentale · <GuiersValue value={100 * chosen.application.coefficient} unit="%" />
        {' '}maintenus · <GuiersValue value={100 * (1 - chosen.application.coefficient)} unit="%" /> évités</> : 'Application stricte'}</p>
      {!physicalScience && !!chosen.cellIds.length && <p>{chosen.cellIds.length} population(s) ·
        {' '}<GuiersValue value={reserveArea(chosen.cellIds, reference.byId)} unit="km²" /></p>}
      <p>Début <GuiersValue value={chosen.startDay} unit="j" /> · {chosen.endDay === null ? 'Sans réouverture' :
        <>Fin <GuiersValue value={chosen.endDay} unit="j" /> · Durée <GuiersValue value={chosen.endDay - chosen.startDay} unit="j" /></>}</p>
      <details><summary>Provenance et statut</summary>
        {chosen.description && <p>{chosen.description}</p>}
        <p>{chosen.provenance} · {chosen.status === 'experimental' ? 'Expérimental' : 'Source institutionnelle déclarée'}</p>
      </details>
      {science && <details open><summary>Bilan de la réserve</summary>
        <p>Zone suivie depuis le début de la simulation. Efforts comptés pendant la fermeture.</p>
        <dl>{([
          ['Biomasse', science.biomassKg, 'kg'], ['Production nette', science.productionKg, 'kg'],
          ['Captures', science.catchesKg, 'kg'], ['Retenu', science.retainedKg, 'kg'], ['Récupéré', science.recoveredKg, 'kg'],
          ['Effort nominal', science.nominalKmHours, 'km·h'], ['Effort effectif', science.effectiveKmHours, 'km·h'],
          ['Pression évitée', science.avoidedKmHours, 'km·h'], ['Flux net sortant cumulé', science.netKg, 'kg'],
          ['Flux net sortant', science.netKgDay, 'kg/j'], ['Résidu de bilan', science.residualKg, 'kg'],
        ] as const).map(([label, value, unit]) => <div key={label}><dt>{label}</dt><dd><GuiersValue value={value ?? undefined} unit={unit} /></dd></div>)}</dl>
      </details>}
      {physicalScience && <details open><summary>Bilan de la réserve</summary>
        <dl>{([
          ['Surface aquatique protégée', physicalScience.areaKm2, 'km²'],
          ['Biomasse dans la réserve', physicalScience.biomassKg, 'kg'],
          ['Biomasse hors de la réserve', physicalScience.outsideKg, 'kg'],
          ['Biomasse totale du lac', physicalScience.freeKg, 'kg'],
          ['Capture de la période', physicalScience.periodKg, 'kg'],
          ['Captures cumulées', physicalScience.catchesKg, 'kg'],
          ['Quantité débarquée depuis la réserve', physicalScience.landedKg, 'kg'],
          ['Effort nominal', physicalScience.nominalKmHours, 'km·h'],
          ['Effort effectif', physicalScience.effectiveKmHours, 'km·h'],
          ['Effort supprimé', physicalScience.avoidedKmHours, 'km·h'],
          ['Pression résiduelle mesurée', physicalScience.residualPressure === undefined ? undefined : 100 * physicalScience.residualPressure, '%'],
          ['Pirogues concernées', physicalScience.boats, ''], ['Filets concernés', physicalScience.nets, ''],
        ] as const).map(([label, value, unit]) => <div key={label}><dt>{label}</dt>
          <dd><GuiersValue value={value} unit={unit} count={!unit} /></dd></div>)}</dl>
      </details>}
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

