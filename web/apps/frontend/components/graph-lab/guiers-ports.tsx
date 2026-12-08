import { useEffect, useRef, useState, type FormEvent } from 'react';
import { downloadFile } from '@/lib/serialization/workspace';
import type { Position } from '../../../../packages/contracts/geo-atlas';
import type { NavigationGraph, NavigationSite } from '../../../../packages/contracts/guiers-mobility';
import type { GuiersNativeSig } from '../../../../packages/contracts/guiers-native-sig';
import {
  guiersPortAccess, guiersPortDistanceM, guiersPortOption, parseGuiersPorts, portLimits, portSources, portStatuses, portTypes,
  serializeGuiersPorts, validateGuiersPort, type GuiersPort,
} from '../../../../packages/contracts/guiers-ports';
import styles from './guiers-native.module.css';

const storageKey = 'irritator.guiers.ports.v1';
const formatPosition = (position: Position) => position.map(value => value.toFixed(7)).join(', ');
const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
type Draft = Omit<GuiersPort, 'coordinates'> & { coordinates: Position | undefined };

export function useGuiersPorts({ local = true }: { local?: boolean } = {}) {
  const [items, setItems] = useState<GuiersPort[]>([]);
  const latest = useRef(items);
  const [ready, setReady] = useState(false);
  const [persistenceError, setPersistenceError] = useState(false);
  const [visible, setVisible] = useState(true);
  const [names, setNames] = useState(true);
  const [selected, select] = useState<string>();
  const [draft, setDraft] = useState<Draft>();
  const [placing, setPlacing] = useState(false);
  const [focus, setFocus] = useState<{ center: Position; zoom: number }>();
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setItems(latest.current = parseGuiersPorts(saved));
    } catch { setPersistenceError(true); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!draft && !(persistenceError && items.length)) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft, persistenceError, items.length]);

  function store(next: GuiersPort[]) {
    const content = serializeGuiersPorts(next);
    parseGuiersPorts(content);
    setItems(latest.current = next);
    if (!local) return;
    try {
      localStorage.setItem(storageKey, content);
      setPersistenceError(false);
    } catch { setPersistenceError(true); }
  }

  function start() {
    const now = new Date().toISOString();
    setDraft({ id: 'P-' + crypto.randomUUID(), name: '', type: 'both', status: 'candidate', source: 'workshop',
      evidence: '', village: null, coordinates: undefined, precisionM: null, accessSiteId: null, createdAt: now, updatedAt: now });
    setError('');
    setVisible(true);
    setPlacing(true);
  }

  function edit(port: GuiersPort) {
    setDraft(port);
    setError('');
  }

  function cancel() {
    setDraft(undefined);
    setPlacing(false);
    setError('');
  }

  function place(coordinates: Position) {
    setDraft(row => row && { ...row, coordinates, precisionM: null, accessSiteId: null, status: 'candidate' });
    setPlacing(false);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft?.coordinates || placing) return;
    try {
      const updatedAt = new Date().toISOString();
      const row = validateGuiersPort({ ...draft, name: draft.name.trim(), evidence: draft.evidence.trim(),
        updatedAt: updatedAt < draft.updatedAt ? draft.updatedAt : updatedAt });
      const existing = latest.current;
      store(existing.some(port => port.id === row.id) ? existing.map(port => port.id === row.id ? row : port) : [...existing, row]);
      select(row.id);
      cancel();
    } catch (failure) { setError((failure as Error).message); }
  }

  async function importFile(file: File) {
    setError('');
    try {
      if (file.size > portLimits.bytes) throw new Error('Fichier des ports trop volumineux.');
      const incoming = parseGuiersPorts(await file.text());
      const existing = new Map(latest.current.map(port => [port.id, port]));
      for (const port of incoming) {
        const previous = existing.get(port.id);
        if (previous && JSON.stringify(previous) !== JSON.stringify(port)) throw new Error(`Identifiant déjà utilisé · ${port.id}.`);
        existing.set(port.id, port);
      }
      store([...existing.values()]);
      setVisible(true);
    } catch (failure) { setError(failure instanceof SyntaxError ? 'JSON des ports illisible.' : (failure as Error).message); }
  }

  function replace(next: GuiersPort[]) {
    store(next);
    cancel();
    select(undefined);
    setFocus(undefined);
  }

  return { items, ready, persistenceError, visible, setVisible, names, setNames, selected, select, draft, setDraft, placing, replace,
    setPlacing, place, cancel, start, edit, save, importFile, focus, error, clearFocus: () => setFocus(undefined),
    remove: (id: string) => { store(latest.current.filter(port => port.id !== id)); select(undefined); setFocus(undefined); },
    locate: (port: GuiersPort) => { select(port.id); setVisible(true); setFocus({ center: port.coordinates, zoom: 4 }); } };
}

export type PortsState = ReturnType<typeof useGuiersPorts>;

export function portMapLayer(ports: PortsState, editing = false) {
  return { visible: ports.visible, showNames: ports.names, selected: ports.selected, onSelect: ports.select,
    points: ports.items.map(port => ({ id: port.id, label: `Port · ${port.name} · ${portStatuses[port.status]}`,
      name: port.name, coordinates: port.coordinates, status: port.status })),
    draft: editing ? ports.draft?.coordinates : undefined };
}

export function GuiersPortLayers({ ports }: { ports: PortsState }) {
  return <div className={styles.layerTools} role="group" aria-label="Couches des ports">
    <label className={styles.boundaries}><input type="checkbox" checked={ports.visible}
      onChange={event => ports.setVisible(event.target.checked)} /> Ports</label>
    <label className={styles.boundaries}><input type="checkbox" checked={ports.names}
      onChange={event => ports.setNames(event.target.checked)} /> Noms des ports</label>
  </div>;
}

export function GuiersPortLegend({ ports }: { ports: PortsState }) {
  if (!ports.visible || !ports.items.length) return null;
  return <div className={styles.layerLegend} aria-label="Légende des ports">
    <span><i className={styles.portKey} /> Ports candidats ou expérimentaux</span>
    {ports.items.some(port => port.status === 'confirmed') && <span>◆ Port confirmé sur le terrain</span>}
  </div>;
}

type Villages = Pick<GuiersNativeSig, 'villages' | 'sha256'> | undefined;
const labelOf = (village: NonNullable<GuiersNativeSig['villages']>[number]) => village.properties.name ?? village.id;
function villageOf(port: Pick<GuiersPort, 'village'>, sig: Villages) {
  return port.village?.packageSha256 === sig?.sha256 ? sig?.villages?.find(village => village.id === port.village?.id) : undefined;
}

export function GuiersPortEditor({ ports, sig, graph, open, setOpen, workshopAccess = false }: {
  ports: PortsState; sig: Villages; graph: NavigationGraph | undefined; open: boolean; setOpen: (open: boolean) => void;
  workshopAccess?: boolean;
}) {
  const [query, setQuery] = useState('');
  const port = ports.items.find(item => item.id === ports.selected);
  const matched = ports.items.filter(item => {
    const village = villageOf(item, sig);
    return item.id === ports.selected || normalize(`${item.name} ${village ? labelOf(village) : ''}`).includes(normalize(query.trim()));
  });
  return <section aria-label="Ports d’embarquement et de débarquement" className={styles.sigControls}>
    <details open={open} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Ports d’embarquement et de débarquement</summary>
      <GuiersPortLayers ports={ports} />
      {ports.persistenceError && <p role="alert">Le stockage local est indisponible ou son contenu est illisible. Exportez les ports avant de quitter.</p>}
      <div className={styles.layerTools}>
        <button type="button" disabled={!ports.ready || !!ports.draft || ports.items.length >= portLimits.count} onClick={ports.start}>Ajouter un port</button>
        <button type="button" disabled={!ports.items.length} onClick={() => downloadFile(serializeGuiersPorts(ports.items), 'guiers-ports-v1.json')}>Exporter les ports</button>
      </div>
      <label>Importer un fichier de ports <input type="file" accept=".json,application/json" disabled={!ports.ready || !!ports.draft}
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void ports.importFile(file); }} /></label>
      {ports.error && <p role="alert">{ports.error}</p>}
      {ports.draft ? <PortForm ports={ports} sig={sig} graph={graph} draft={ports.draft} workshopAccess={workshopAccess} /> : <>
        {ports.items.length > 0 && <div className={styles.layerTools}>
          <label>Rechercher un port <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <label>Port <select value={port?.id ?? ''} onChange={event => ports.select(event.target.value || undefined)}>
            <option value="">Choisir un port</option>
            {matched.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select></label>
          {matched.length === 0 && <p role="status">Aucun port trouvé.</p>}
        </div>}
        {port && <article aria-label="Fiche du port">
          <strong>{port.name} · {portStatuses[port.status]}</strong>
          <p>{portTypes[port.type]} · {formatPosition(port.coordinates)} (WGS84)</p>
          <p>{portSources[port.source]}{port.evidence && ` · ${port.evidence}`} · {port.precisionM === null ? 'Précision inconnue' : `Précision déclarée ${port.precisionM} m`}</p>
          {port.village && <p>Village associé · {villageOf(port, sig) ? labelOf(villageOf(port, sig)!) : 'paquet d’origine indisponible'}</p>}
          <PortAccess port={port} graph={graph} />
          <div className={styles.layerTools}>
            <button type="button" onClick={() => ports.locate(port)}>Recentrer sur ce port</button>
            <button type="button" onClick={() => ports.edit(port)}>Modifier le port</button>
            <button type="button" onClick={() => { if (window.confirm(`Supprimer le port « ${port.name} » ?`)) ports.remove(port.id); }}>Supprimer le port</button>
          </div>
        </article>}
      </>}
    </details>
  </section>;
}

function PortForm({ ports, sig, graph, draft, workshopAccess }: {
  ports: PortsState; sig: Villages; graph: NavigationGraph | undefined; draft: Draft; workshopAccess: boolean;
}) {
  const update = (patch: Partial<Draft>) => ports.setDraft({ ...draft, ...patch });
  const villageId = draft.village?.packageSha256 === sig?.sha256 ? draft.village?.id ?? '' : '';
  const site = graph?.sites.find(item => item.id === draft.accessSiteId);
  const nearby = workshopAccess && draft.coordinates ? (graph?.sites ?? []).flatMap(item =>
    item.type === 'workshop-shore-access' && item.shore
      ? [{ item, distance: guiersPortDistanceM(draft.coordinates!, item.shore) }] : [])
    .sort((a, b) => a.distance - b.distance).slice(0, 5) : [];
  const legacy = (graph?.sites ?? []).filter(item => /^X[1-4]$/.test(item.id));
  return <form className={styles.portForm} onSubmit={ports.save} aria-label="Édition du port">
    {ports.placing && <p role="status">Choisissez une position sur la carte. Au clavier, utilisez les flèches et validez avec Entrée.</p>}
    {draft.coordinates && <>
      <p>Longitude, latitude · <output>{formatPosition(draft.coordinates)}</output> (WGS84)</p>
      {(workshopAccess || draft.status !== 'confirmed') && !ports.placing &&
        <button type="button" onClick={() => ports.setPlacing(true)}>Déplacer le port sur la carte</button>}
      <div className={styles.layerTools}>
        <label>Nom du port <input required maxLength={100} value={draft.name} onChange={event => update({ name: event.target.value })} /></label>
        <label>Village associé <select value={villageId || (draft.village ? 'retained' : '')} onChange={event => update({
          village: event.target.value && sig ? { id: event.target.value, packageSha256: sig.sha256 } : null,
        })}>
          <option value="">Aucun village associé</option>
          {draft.village && !villageOf(draft, sig) && <option value={villageId || 'retained'} disabled>Village du paquet d’origine</option>}
          {sig?.villages?.map(village => <option key={village.id} value={village.id}>{labelOf(village)}</option>)}
        </select></label>
        <label>Type de port <select value={draft.type} onChange={event => update({ type: event.target.value as GuiersPort['type'] })}>
          {Object.entries(portTypes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Statut du port <select value={draft.status} onChange={event => update({ status: event.target.value as GuiersPort['status'] })}>
          {Object.entries(portStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Provenance du port <select value={draft.source} onChange={event => update({ source: event.target.value as GuiersPort['source'] })}>
          {Object.entries(portSources).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <label>Note de provenance <input required={draft.status === 'confirmed'} maxLength={500} value={draft.evidence}
          onChange={event => update({ evidence: event.target.value })} /></label>
        <label>Précision déclarée (m) <input type="number" step="any" min={0.001} value={draft.precisionM ?? ''}
          onChange={event => update({ precisionM: event.target.value ? event.target.valueAsNumber : null })} /></label>
        <label>Point d’accès expérimental <select value={draft.accessSiteId ?? ''}
          onChange={event => update({ accessSiteId: event.target.value || null })}>
          <option value="">Aucun accès associé</option>
          {nearby.map(({ item, distance }) => <option key={item.id} value={item.id}>{item.name} · {Math.round(distance)} m</option>)}
          {legacy.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          {site && !legacy.includes(site) && !nearby.some(row => row.item === site) && <option value={site.id}>{site.name}</option>}
          {!site && draft.accessSiteId && <option value={draft.accessSiteId}>{draft.accessSiteId} (indisponible)</option>}
        </select></label>
      </div>
      <PortAccess port={{ ...draft, coordinates: draft.coordinates }} graph={graph} />
      {workshopAccess && site?.shore && <button type="button" onClick={() => update({ coordinates: site.shore,
        status: 'experimental', precisionM: null })}>Adopter cette position de rive</button>}
      {site && !site.shore && draft.status !== 'confirmed' && <button type="button" onClick={() => update({ coordinates: site.coordinates,
        status: 'experimental', source: 'experimental', evidence: '', precisionM: null })}>Adopter la position expérimentale {site.id}</button>}
    </>}
    <div className={styles.layerTools}>
      <button disabled={!draft.coordinates || ports.placing}>Enregistrer le port</button>
      <button type="button" onClick={ports.cancel}>Annuler l’édition du port</button>
    </div>
  </form>;
}

function PortAccess({ port, graph }: { port: Pick<GuiersPort, 'coordinates' | 'status' | 'accessSiteId'>; graph: NavigationGraph | undefined }) {
  const { site, node, reason } = guiersPortAccess(port, graph);
  return <p>{reason ? `Indisponible pour le calcul · ${reason}.` : 'Accès nautique utilisable dans le calcul.'}
    {site && ` ${site.id}${node ? ` · ${node.id}` : ''} · ${formatPosition(site.coordinates)} (WGS84).`}
    {site?.type === 'workshop-shore-access' ? ' Départ et arrivée au point navigable à 2 m de la rive HydroLAKES.'
      : site && ` Distance à vol d’oiseau ${Math.round(guiersPortDistanceM(port.coordinates, site.coordinates))} m.`}
    {site && reason && ' Aucun segment qualifié.'}</p>;
}

export function campaignPortOptions(ports: readonly GuiersPort[], usage: GuiersPort['type'], graph: NavigationGraph,
  sites: readonly NavigationSite[]) {
  return [
    ...sites.map(site => ({ id: site.id, name: `${site.id} · ${site.name}` })),
    ...ports.filter(port => !guiersPortOption(port, usage, graph, sites).reason),
  ];
}

export function GuiersPortOptions({ ports, usage, graph, sites }: {
  ports: readonly GuiersPort[]; usage: GuiersPort['type']; graph: NavigationGraph; sites: readonly NavigationSite[];
}) {
  if (!ports.length) return null;
  return <optgroup label="Ports d’atelier">{ports.map(port => {
    const { reason } = guiersPortOption(port, usage, graph, sites);
    return <option key={port.id} value={port.id} disabled={Boolean(reason)}>{port.name}{reason ? ` · ${reason}` : ''}</option>;
  })}</optgroup>;
}
