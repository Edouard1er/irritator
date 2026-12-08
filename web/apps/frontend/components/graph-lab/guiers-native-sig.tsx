import { displayDiagnostic } from '@/lib/api/client';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { SimulationGeography } from '@/components/territory/geo-atlas-map';
import type { GuiersReference } from '@/lib/graph-lab/guiers-native';
import { parseGuiersNativeSig, type GuiersNativeSig } from '../../../../packages/contracts/guiers-native-sig';
import { maxGuiersCandidateBytes } from '../../../../packages/contracts/guiers-spatial';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import { GuiersValue } from './guiers-value';
import styles from './guiers-native.module.css';

const villageName = (village: NonNullable<GuiersNativeSig['villages']>[number]) => village.properties.name || village.id;
const coordinate = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 7, useGrouping: false });
const villageSearch = (name: string) => name.toLocaleLowerCase('fr').normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
const presentationFile = '/geography/guiers-sig-villages-presentation-corrige.json';
const presentationFileHash = 'b0489757f85cd47d66b3b1b6d1fd63554d0a8151c2d8dfd6f5a08b89c7757f9e';
const presentationPayloadHash = '061fc7c1393d96f385834cc08bb3d9788a4bdd0921e87b3dbd3da0b261e66895';
const indicativeVillages = 'Villages de présentation — positions indicatives.';

async function readPresentation(reference: GuiersReference) {
  const response = await fetch(presentationFile, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  if (hex !== presentationFileHash) throw new Error('Empreinte du fichier incorrecte.');
  return parseGuiersNativeSig(new TextDecoder('utf-8', { fatal: true }).decode(bytes), reference.byId);
}

export function useGuiersNativeSig(reference: GuiersReference | undefined, autoPresentation = false, showTyphaByDefault = true) {
  const [active, setActive] = useState<GuiersNativeSig>();
  const [preview, setPreview] = useState<GuiersNativeSig>();
  const [error, setError] = useState('');
  const [presentationError, setPresentationError] = useState(false);
  const [loadingPresentation, setLoadingPresentation] = useState(false);
  const [reading, setReading] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [focus, setFocus] = useState<{ center: Position; zoom: number }>();
  const [showPoints, setShowPoints] = useState(false);
  const [showAreas, setShowAreas] = useState(false);
  const [showNames, setShowNames] = useState(true);
  const version = useRef(0);
  const presentation = useRef<{ reference: GuiersReference; promise: Promise<GuiersNativeSig> } | undefined>(undefined);
  const sessionChoice = useRef(false);

  function applyPackage(next: GuiersNativeSig) {
    setActive(next);
    setPreview(undefined);
    setSelected(undefined);
    setFocus(undefined);
    setShowPoints(Boolean(next.villages));
    setShowAreas(visible => Boolean(next.typha) && (showTyphaByDefault || visible));
    setShowNames(true);
  }

  function presentationFor(ready: GuiersReference) {
    if (presentation.current?.reference !== ready) {
      const promise = readPresentation(ready).catch(error => {
        if (presentation.current?.promise === promise) presentation.current = undefined;
        throw error;
      });
      presentation.current = { reference: ready, promise };
    }
    return presentation.current.promise;
  }

  useEffect(() => {
    if (!reference || !autoPresentation || sessionChoice.current) return;
    const token = version.current;
    let current = true;
    setLoadingPresentation(true);
    void presentationFor(reference).then(next => {
      if (current && token === version.current) applyPackage(next);
    }).catch(() => {
      if (current && token === version.current) setPresentationError(true);
    }).finally(() => {
      if (current && token === version.current) setLoadingPresentation(false);
    });
    return () => { current = false; };
  }, [reference, autoPresentation]);

  useEffect(() => {
    function update() { setFullscreen(Boolean(document.fullscreenElement)); }
    document.addEventListener('fullscreenchange', update);
    return () => { document.removeEventListener('fullscreenchange', update); ++version.current; };
  }, []);

  const points = useMemo(() => active?.villages?.map(village => ({
    id: village.id, coordinates: village.geometry.coordinates,
    label: `Village · ${villageName(village)}`, name: village.properties.name ?? undefined,
  })), [active]);
  const areas = useMemo(() => active?.typha?.features.map(area => ({
    id: area.id, geometry: area.geometry, label: `Typha théorique · ${area.id}`,
  })), [active]);

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !reference) return;
    sessionChoice.current = true;
    const token = ++version.current;
    setLoadingPresentation(false);
    setPreview(undefined);
    setError('');
    setReading(true);
    try {
      if (file.size > maxGuiersCandidateBytes) throw new Error('Fichier SIG trop volumineux (5 Mio maximum).');
      const next = await parseGuiersNativeSig(await file.text(), reference.byId);
      if (token === version.current) setPreview(next);
    } catch (failure) {
      if (token === version.current) setError(failure instanceof SyntaxError ? 'JSON SIG illisible.' :
        failure instanceof Error ? displayDiagnostic(failure.message) : 'Fichier SIG illisible.');
    } finally {
      if (token === version.current) setReading(false);
    }
  }

  function activate() {
    if (!preview) return;
    applyPackage(preview);
    setPresentationError(false);
  }

  function remove() {
    sessionChoice.current = true;
    ++version.current;
    setLoadingPresentation(false);
    setPresentationError(false);
    setReading(false);
    setActive(undefined);
    setPreview(undefined);
    setSelected(undefined);
    setFocus(undefined);
    setShowPoints(false);
    setShowAreas(false);
    setError('');
  }

  async function restorePresentation() {
    if (!reference) return;
    sessionChoice.current = true;
    const token = ++version.current;
    setReading(false);
    setPreview(undefined);
    setError('');
    setPresentationError(false);
    setLoadingPresentation(true);
    try {
      const next = await presentationFor(reference);
      if (token === version.current) applyPackage(next);
    } catch {
      if (token === version.current) setPresentationError(true);
    } finally {
      if (token === version.current) setLoadingPresentation(false);
    }
  }

  return { active, preview, error, focus, selected, showNames, showPoints, showAreas, reading, fullscreen,
    points, areas, readFile, activate, remove, setSelected, setShowPoints, setShowAreas, setShowNames,
    presentationError, loadingPresentation, restorePresentation,
    clearFocus: () => setFocus(undefined), cancelPreview: () => setPreview(undefined),
    locateVillage: (village: NonNullable<GuiersNativeSig['villages']>[number]) => {
      setSelected(village.id);
      setShowPoints(true);
      setFocus({ center: village.geometry.coordinates, zoom: 4 });
    } };
}

export type SigState = ReturnType<typeof useGuiersNativeSig>;

export function guiersSigView(sig: SigState, presentation = false) {
  const protectedMode = presentation || sig.fullscreen;
  const restricted = protectedMode && sig.active?.authorization.mode === 'local' && !sig.active.authorization.presentationProof;
  const active = restricted ? undefined : sig.active;
  const geography: SimulationGeography | undefined = active && {
    points: sig.points, areas: sig.areas, selected: sig.selected, onSelect: sig.setSelected,
    showPoints: sig.showPoints, showAreas: sig.showAreas, showNames: sig.showNames,
  };
  return { active, geography, restricted, protectedMode };
}

type SigView = ReturnType<typeof guiersSigView>;

export function GuiersSigControls({ sig, view, ready }: { sig: SigState; view: SigView; ready: boolean }) {
  const { active, restricted, protectedMode } = view;
  return <section className={styles.sigControls} aria-label="Référentiel SIG complémentaire">
    <div className={styles.layerTools} role="group" aria-label="Couches géographiques locales">
      <label className={styles.boundaries}><input type="checkbox" checked={Boolean(active?.villages && sig.showPoints)}
        disabled={!active?.villages} onChange={event => sig.setShowPoints(event.target.checked)} /> Villages</label>
      <label className={styles.boundaries}><input type="checkbox" checked={Boolean(active?.villages && sig.showNames)}
        disabled={!active?.villages} onChange={event => sig.setShowNames(event.target.checked)} /> Noms des villages</label>
      <label className={styles.boundaries}><input type="checkbox" checked={Boolean(active?.typha && sig.showAreas)}
        disabled={!active?.typha} onChange={event => sig.setShowAreas(event.target.checked)} /> Zones de Typha</label>
    </div>
    {restricted ? <p>Présentation des couches locales non autorisée pour ce paquet.</p>
      : active ? <p>{active.sha256 === presentationPayloadHash ? indicativeVillages :
        active.authorization.mode === 'synthetic' ? 'Données synthétiques · recette 8B-SIG.' : 'Données candidates · usage local.'}
        {!active.villages && ' Villages indisponibles.'}{active.typha ? ' Typha théorique · géométries illustratives.' : ' Typha indisponible.'}</p>
        : <p>Couches complémentaires non chargées.</p>}
    {sig.loadingPresentation && <p role="status">Vérification des couches de présentation…</p>}
    {sig.presentationError && <p role="alert">Couches de présentation indisponibles. Les simulations restent accessibles.</p>}
    {active?.typha && <details><summary>Provenance de la végétation</summary>
      <p>Typha théorique · couche illustrative fournie avec le paquet SIG.</p>
      <p>Végétation aquatique générique · fonds documentaires, couche vectorielle indisponible.</p>
      <p>Typha identifié sur le terrain ou par une source spécifique · couche indisponible.</p>
      <SourceReading source={active.sources.tipha_theoric!} />
    </details>}
    {!protectedMode && <button type="button" disabled={!ready || sig.loadingPresentation}
      onClick={() => void sig.restorePresentation()}>Revenir aux couches de présentation par défaut</button>}
    {!protectedMode && <details>
      <summary>Importer les couches locales</summary>
      <label>Paquet SIG pour le référentiel H <input type="file" accept=".json,application/json" disabled={!ready}
        onChange={event => void sig.readFile(event)} /></label>
      {sig.reading && <p role="status">Vérification du paquet SIG…</p>}
      {sig.error && <p role="alert">{sig.error}</p>}
      {sig.preview && <div className={styles.sigPreview} aria-label="Aperçu du paquet SIG">
        <strong>Aperçu avant activation</strong>
        <p>{sig.preview.authorization.mode === 'synthetic' ? 'Fixture synthétique.' : 'Consultation locale documentée.'}
          {' '}{sig.preview.villages ? `${sig.preview.villages.length} villages.` : 'Villages absents.'}
          {' '}{sig.preview.typha ? `${sig.preview.typha.features.length} zones de Typha théorique.` : 'Typha absent.'}
          {' '}Référentiel H · 449 populations.</p>
        <details><summary>Provenance et empreinte du paquet</summary>
          {Object.values(sig.preview.sources).map(source => <p key={source.id}>{source.attribution} · {source.version}</p>)}
          <p><code>{sig.preview.sha256}</code></p>
          {sig.preview.authorization.localUseProof && <p>Usage local · {sig.preview.authorization.localUseProof}.</p>}
          {sig.preview.authorization.mode === 'local' && <p>Présentation · {sig.preview.authorization.presentationProof ?? 'autorisation absente'}.</p>}
        </details>
        <button type="button" onClick={sig.activate}>Activer le paquet SIG</button>{' '}
        <button type="button" onClick={sig.cancelPreview}>Annuler l’aperçu</button>
      </div>}
      {sig.active && <button type="button" onClick={sig.remove}>Retirer le paquet de la session</button>}
    </details>}
  </section>;
}

function SourceReading({ source }: { source: NonNullable<GuiersNativeSig['sources']['villages']> }) {
  return <details><summary>Provenance géographique</summary>
    <p>{source.attribution} · {source.version}</p>
    {'acquiredAt' in source && <p>Copie acquise le {source.acquiredAt} · {source.permittedUse}.</p>}
  </details>;
}

export function GuiersSigLegend({ sig, view }: { sig: SigState; view: SigView }) {
  if (!(view.active?.villages && sig.showPoints) && !(view.active?.typha && sig.showAreas)) return null;
  return <div className={styles.layerLegend} aria-label="Légende des couches géographiques">
    {view.active?.villages && sig.showPoints && <span><i className={styles.villageKey} />
      {view.active.sha256 === presentationPayloadHash ? 'Villages · positions indicatives' : 'Villages'}</span>}
    {view.active?.typha && sig.showAreas && <span><i className={styles.typhaKey} /> Typha théorique</span>}
  </div>;
}

export function GuiersSigInspection({ sig, view }: { sig: SigState; view: SigView }) {
  const { active } = view;
  const villages = active?.villages;
  const village = villages?.find(v => v.id === sig.selected);
  const [query, setQuery] = useState('');
  const sortedVillages = useMemo(() => villages && [...villages]
    .sort((a, b) => villageName(a).localeCompare(villageName(b), 'fr', { sensitivity: 'base' })), [villages]);
  if (!active) return null;
  const search = villageSearch(query);
  const matches = sortedVillages?.filter(v => villageSearch(villageName(v)).includes(search) || villageSearch(v.id).includes(search));
  const area = active.typha?.features.find(p => p.id === sig.selected);
  return <section className={styles.sigInspection} aria-label="Inspection des couches géographiques">
    {villages && <>
      <label>Rechercher un village <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Village <select value={village?.id ?? ''} onChange={event => sig.setSelected(event.target.value || undefined)}>
        <option value="">Choisir un village</option>
        {village && !matches?.includes(village) && <option value={village.id}>{villageName(village)}</option>}
        {matches?.map(v => <option key={v.id} value={v.id}>{villageName(v)}{v.properties.name ? ` · ${v.id.slice(-3)}` : ''}</option>)}
      </select></label>
      {matches?.length === 0 && <p role="status">Aucun village trouvé.</p>}
    </>}
    {active.typha && <label>Polygone de Typha
      <select value={area?.id ?? ''} onChange={event => sig.setSelected(event.target.value || undefined)}>
        <option value="">Choisir un polygone</option>
        {active.typha.features.map(p => <option value={p.id} key={p.id}>Zone {p.id.split(':').at(-1)}</option>)}
      </select>
    </label>}
    {village && <article aria-label="Fiche du village">
      <h2>{villageName(village)}</h2>
      <p>{village.insideH ? 'Point source dans H' : 'Point source hors du contour aquatique'} · Accès nautique non documenté.</p>
      <button type="button" onClick={() => sig.locateVillage(village)}>Recentrer sur ce village</button>
      <details><summary>Coordonnées et attributs du village</summary>
        <p><code>{village.id}</code></p>
        <p title={village.geometry.coordinates.join(', ')}>Longitude {coordinate.format(village.geometry.coordinates[0])}° ·
          latitude {coordinate.format(village.geometry.coordinates[1])}° (WGS84)</p>
        <p>Population {village.properties.population == null ? 'inconnue' : <GuiersValue value={village.properties.population} count />}.</p>
      </details>
      <SourceReading source={active.sources.villages!} />
    </article>}
    {area && <article aria-label="Fiche du polygone de Typha">
      <h2>Typha théorique · zone {area.id.split(':').at(-1)}</h2>
      <p>Surface totale <GuiersValue value={area.areaM2 / 1e6} unit="km²" /> · Dans H <GuiersValue value={area.insideHM2 / 1e6} unit="km²" /></p>
      <SourceReading source={active.sources.tipha_theoric!} />
    </article>}
  </section>;
}

export function GuiersCellTypha({ id, view }: { id: string; view: SigView }) {
  const coverage = view.active?.typha?.coverage.get(id) ?? null;
  return <section className={styles.sigCell} aria-label="Couverture théorique du Typha">
    <strong>Typha théorique</strong>
    {coverage ? <><p>Surface couverte <GuiersValue value={coverage.theoreticalTyphaAreaM2} unit="m²" /> ·
      Couverture <GuiersValue value={coverage.theoreticalTyphaFraction * 100} unit="%" />.</p>
      <SourceReading source={view.active!.sources.tipha_theoric!} /></>
      : <p>{view.restricted ? 'Couverture indisponible en présentation.' : 'Couverture inconnue · couche non chargée.'}</p>}
  </section>;
}
