'use client';

import { useEffect, useMemo, useState } from 'react';
import { SpatialFullscreen } from '@/components/simulation/spatial-fullscreen';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { GuiersSigControls, GuiersSigInspection, GuiersSigLegend, guiersSigView, type SigState } from './guiers-native-sig';
import { GuiersPortLayers, GuiersPortLegend, portMapLayer, type PortsState } from './guiers-ports';
import {
  archiveCatalog, archiveCell, archiveReadings, fetchArchive, indexArchive, productionMagnitude, readArchive, signedProductionColor,
  workshopCatalog, type IndexedArchive, type LoadedArchive,
} from '@/lib/graph-lab/guiers-archive';
import { coupledCapturesByCell, coupledMapScales, guiersMeasures } from '@/lib/graph-lab/guiers-coupled-display';
import { guiersColor } from '@/lib/graph-lab/guiers-display';
import { fluxStyle, type GuiersLink } from '@/lib/graph-lab/guiers-flux';
import type { GuiersReference, GuiersCell } from '@/lib/graph-lab/guiers-native';
import { usePlayback, type PlaybackSpeed } from '@/lib/graph-lab/use-playback';
import navigationData from '../../../../packages/contracts/guiers-navigation.json';
import type { NavigationGraph } from '../../../../packages/contracts/guiers-mobility';
import type { GeoAtlasFeature } from '../../../../packages/contracts/geo-atlas';
import { coupledFrameAt, coupledNetCapture } from '../../../../packages/contracts/guiers-coupled';
import { reserveState } from '../../../../packages/contracts/guiers-reserves';
import { economicTraceFromArchive } from '../../../../packages/contracts/guiers-economy-trace';
import type { EconomicParameters } from '../../../../packages/contracts/guiers-economy-parameters';
import { ArchiveCharts, ArchivePopulation, ArchiveReadings, ArchiveReserves, ArchiveScience } from './guiers-archive-science';
import { GuiersFishingOverlay, GuiersFishingReading } from './guiers-fishing';
import { GuiersLegend } from './guiers-native-readings';
import { GuiersValue } from './guiers-value';
import { GuiersEconomy, workshopEconomy } from './guiers-economy';
import { PlaybackPanel } from './simulation-view';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';
import archive from './guiers-archive.module.css';

const features: GeoAtlasFeature[] = [];
const navigation = navigationData as unknown as NavigationGraph;
const edges = new Map(navigation.edges.map(edge => [edge.id, edge]));
const sites = new Map(navigation.sites.map(site => [site.id, site]));
const nodes = new Map(navigation.nodes.map(node => [node.id, node.coordinates]));
const byId = new Map(workshopCatalog.map(entry => [entry.id, entry]));
const horizons = [1, 7, 30, 60];
const fleet = ['H-S0', 'H-S1', 'H-S2'];
const labels = { strict: 'Qualification stricte', ecological: 'Qualification écologique',
  rejected: 'Résultat rejeté', unqualified: 'Configuration non qualifiée' };

export function GuiersArchiveWorkspace({ reference, links, economyOpen, sig, ports }: {
  reference: GuiersReference; links: GuiersLink[] | undefined; economyOpen: boolean; sig: SigState; ports: PortsState;
}) {
  const [selected, setSelected] = useState('H-S0');
  const [comparison, setComparison] = useState<string[]>();
  const [cache, setCache] = useState<Record<string, LoadedArchive>>({});
  const [error, setError] = useState<string>();
  const [fileError, setFileError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const [scientific, setScientific] = useState(false);
  const [economicParameters, setEconomicParameters] = useState(workshopEconomy);
  const entry = byId.get(selected)!;
  const ids = useMemo(() => comparison ?? [selected], [comparison, selected]);
  const archives = useMemo(() => ids.flatMap(id => cache[id] ? [cache[id]] : []), [ids, cache]);
  const loaded = ids.length === archives.length;
  const pairing = entry.pair ?? workshopCatalog.find(row => row.pair === selected)?.id;

  useEffect(() => {
    const missing = ids.filter(id => !cache[id]);
    if (!missing.length) return;
    const controller = new AbortController();
    Promise.all(missing.map(id => fetchArchive(byId.get(id)!, reference, controller.signal))).then(rows => {
      if (!controller.signal.aborted) {
        setCache(previous => ({ ...previous, ...Object.fromEntries(rows.map(row => [row.entry.id, row])) }));
      }
    }).catch(failure => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : String(failure));
    });
    return () => controller.abort();
  }, [ids, cache, reference, retry]);

  function choose(id: string, group?: string[]) {
    setError(undefined);
    setSelected(id);
    setComparison(group);
  }

  async function importFile(file: File) {
    setFileError(undefined);
    try {
      if (file.size > 24 * 1024 * 1024) throw new Error('Le fichier dépasse la taille maximale d’une archive.');
      const next = await readArchive(await file.arrayBuffer(), reference);
      setCache(previous => ({ ...previous, [next.entry.id]: next }));
      choose(next.entry.id);
    } catch (failure) {
      setFileError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  return <SpatialFullscreen exclusive active label="Espace des expériences" className={styles.fullWorkspace}
    toolbarClassName={styles.fullscreenToolbar}>
    <header className={styles.header}>
      <div><h1>Expériences avec renouvellement des poissons</h1>
        <p><strong>Résultat d’une expérience simulée et qualifiée</strong></p>
        <p>Modèle expérimental et non calibré. Les quantités présentées proviennent de simulations archivées.</p></div>
      <div className={graph.toolbar} role="group" aria-label="Mode de lecture">
        <button type="button" aria-pressed={!scientific} onClick={() => setScientific(false)}>Pêcheur</button>
        <button type="button" aria-pressed={scientific} onClick={() => setScientific(true)}>Scientifique</button>
      </div>
    </header>
    <div className={`${styles.runControls} ${archive.controls}`}>
      <label>Expérience archivée
        <select value={selected} onChange={event => choose(event.target.value)}>
          {horizons.map(days => <optgroup key={days} label={`${days} j · ${days > 7 ? 'précision écologique' : 'précision stricte'}`}>
            {workshopCatalog.filter(row => row.horizon === days).map(row =>
              <option key={row.id} value={row.id}>{row.title}</option>)}
          </optgroup>)}
        </select>
      </label>
      <button type="button" onClick={() => choose(fleet.includes(selected) ? selected : fleet[0]!, fleet)}>Comparer S0, S1 et S2</button>
      {[7, 30].includes(entry.horizon) && <button type="button" onClick={() => {
        const group = ['ER0', 'ER2', 'ER3'].map(key => `H-${key}-${entry.horizon}`);
        choose(group.includes(selected) ? selected : group[0]!, group);
      }}>Comparer ER0, ER2 et ER3</button>}
      {pairing && <button type="button" onClick={() => choose(selected, [selected, pairing])}>Comparer avec et sans réserve</button>}
      {comparison && <button type="button" onClick={() => choose(selected)}>Fermer la comparaison</button>}
    </div>
    <div className={archive.selection}>
      <strong>{labels[entry.status]} · {entry.horizon} {entry.horizon === 1 ? 'jour' : 'jours'}</strong>
      <p>{entry.description} {entry.status === 'ecological' && 'Cette qualification admet un écart numérique de densité jusqu’à 0,10 kg/km².'}</p>
      <details>
        <summary>Comparer avec et sans renouvellement</summary>
        <p>Le banc P1-7D.2-F ne fournit aucune paire sur H où seul le taux de croissance varie.
          Le parcours historique reste accessible pour explorer ses propres simulations sans croissance.</p>
      </details>
    </div>
    <details className={styles.coupledScience}><summary>Importer une expérience préparée</summary>
      <label>Paquet local au format JSON <input type="file" accept=".json,application/json" onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void importFile(file);
      }} /></label>
      {fileError && <p role="alert">{fileError}</p>}
    </details>
    {!loaded && (error ? <p role="alert">{error} <button type="button" onClick={() => {
      setError(undefined);
      setRetry(value => value + 1);
    }}>Réessayer</button></p> : <p role="status">Ouverture des archives locales…</p>)}
    {loaded && <ArchiveView key={ids.join('/')} archives={archives} selected={selected}
      select={setSelected} scientific={scientific} reference={reference} links={links} sig={sig} ports={ports}
      economyOpen={economyOpen} economicParameters={economicParameters} setEconomicParameters={setEconomicParameters} />}
    {scientific && <details className={styles.coupledScience}>
      <summary>Diagnostic scientifique · configurations écartées</summary>
      <ul>{archiveCatalog.filter(row => row.status === 'rejected' || row.status === 'unqualified').map(row => <li key={row.id}>
        <code>{row.id}</code> · {row.horizon} j · {labels[row.status]}
        {row.status === 'rejected' ? row.horizon === 90 ? ' · plafond de pas' : ' · seuil de flux dépassé' : ' · sans résultat archivé'}
      </li>)}</ul>
    </details>}
  </SpatialFullscreen>;
}

type Layer = 'density' | 'biomass' | 'effort' | 'capture' | 'production';
const layerLabels: Record<Layer, string> = {
  density: 'Densité', biomass: 'Biomasse libre', effort: 'Effort de pêche', capture: 'Captures cumulées',
  production: 'Production biologique nette cumulée',
};

function ArchiveView({ archives, selected, select, scientific, reference, links, economyOpen, economicParameters, setEconomicParameters, sig, ports }: {
  archives: LoadedArchive[]; selected: string; select: (id: string) => void; scientific: boolean;
  reference: GuiersReference; links: GuiersLink[] | undefined;
  economyOpen: boolean; economicParameters: EconomicParameters; setEconomicParameters: (value: EconomicParameters) => void;
  sig: SigState; ports: PortsState;
}) {
  const sigView = guiersSigView(sig);
  const runs = useMemo(() => archives.map(indexArchive), [archives]);
  const run = runs.find(row => row.entry.id === selected)!;
  const raw = archives.find(row => row.entry.id === selected)!;
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const clock = usePlayback(0, run.entry.horizon, speed);
  const dates = useMemo(() => [...new Set(runs.flatMap(row => row.dates))].sort((a, b) => a - b), [runs]);
  const index = coupledFrameAt(dates, clock.day);
  const day = dates[index]!;
  const economyScenarios = useMemo(() => economyOpen ? archives.map(({ bundle, entry }) => ({ title: entry.title,
    trace: economicTraceFromArchive(bundle, entry), initialKg: bundle.native.coupled.mass[0]!, series: bundle.native.coupled,
  })) : [], [archives, economyOpen]);
  const totals = archiveReadings(run, day);
  const { frame } = totals;
  const [layer, setLayer] = useState<Layer>('density');
  const [cellId, selectCell] = useState<string>();
  const [exchangeId, selectExchange] = useState<string>();
  const [focus, setFocus] = useState<{ center: GuiersCell['center']; zoom: number }>();
  const [showReserves, setShowReserves] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showNets, setShowNets] = useState(true);
  const [showFlux, setShowFlux] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);
  const [netId, selectNet] = useState<string>();
  const [boatId, selectBoat] = useState<string>();
  const { scales, fluxMaximum } = useMemo(() => coupledMapScales(runs), [runs]);
  const productionMaximum = useMemo(() => productionMagnitude(runs), [runs]);
  const catches = useMemo(() => coupledCapturesByCell(run, frame), [run, frame]);
  const activity = run.bundle.activity;
  const geometries = useMemo(() => new Map(activity?.geometries.map(item => [item.id, item])), [activity]);
  const fishing = { result: activity ?? undefined, clock, geometries, edges, nodes, sites, selectNet, selectBoat,
    selectedNetId: activity?.nets.find(net => net.id === netId)?.id ?? activity?.nets[0]?.id,
    selectedBoatId: activity?.boats.find(boat => boat.id === boatId)?.id ?? activity?.boats[0]?.id };
  const isComparing = runs.length > 1;

  function locate(id: string) {
    const cell = reference.byId.get(id);
    if (!cell) return;
    sig.clearFocus();
    selectCell(id);
    setFocus({ center: cell.center, zoom: cell.areaKm2 < 0.001 ? 64 : 8 });
  }

  function fill(id: string) {
    const cell = run.cellIndex.get(id);
    if (cell === undefined) return undefined;
    const values = archiveCell(run, frame, cell);
    if (layer === 'production') return signedProductionColor(values.production, productionMaximum);
    return guiersColor(layer === 'capture' ? catches[cell] : values[layer], scales[layer], layer);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([raw.bytes], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = run.entry.id + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const format = (value: number, unit = 'kg') => scientific ? `${value} ${unit}` : <GuiersValue value={value} unit={unit} />;
  const reserveLayers = showReserves ? run.reserveRows.map(row => ({
    id: row.id, name: row.name, cells: row.cellIds, pattern: row.pattern, state: reserveState(row, day),
    selected: Boolean(cellId && row.cellIds.includes(cellId)),
  })) : [];
  const edge = exchangeId ? run.edgeIndex.get(exchangeId) : undefined;
  const row = edge === undefined ? undefined : run.edges[edge];
  const eventLabels = [...(run.events.get(day) ?? [])];
  return <>
    {economyOpen && <GuiersEconomy scenarios={economyScenarios} selected={selected} day={Math.min(clock.day, run.entry.horizon)}
      scientific={scientific} parameters={economicParameters} setParameters={setEconomicParameters} seek={clock.seek} />}
    {isComparing && <ArchiveComparison runs={runs} day={day} active={selected} select={select} scientific={scientific} />}
    <SpatialFullscreen exclusive active label="Carte" className={`${styles.fullMap} ${styles.coupledMap} ${archive.fullMap}`}
      toolbarClassName={styles.fullscreenToolbar}>
      <PlaybackPanel clock={clock} result={{ beginDay: 0, endDay: run.entry.horizon, observationStepDay: 1,
        equilibriumKg: undefined, equilibriumDensityKgKm2: undefined }} speed={speed} onSpeed={setSpeed}
        grid={{ days: dates, index }} formatDay={value => scientific ? String(value) : formatDay(value)} />
      <p className={archive.date} data-current-day={day}><strong>J{scientific ? day : formatDay(day)}</strong>
        {' · '}{eventLabels.join(' · ') || 'Date d’une expérience comparée'}
        {totals.sampledDay !== day && <> · Stocks et flux de la dernière observation à J{formatDay(totals.sampledDay)}</>}
      </p>
      <ArchiveReadings entries={[
        ['Poissons libres dans le lac', format(totals.free)],
        ['Captures cumulées', format(totals.captured)],
        ['Poissons dans les filets', format(totals.retained)],
        ['Poissons récupérés', format(totals.recovered)],
        ['Pirogues actives sur le programme', `${run.bundle.activeBoats} / ${run.recovery.boatCount}`],
        ['Effort cumulé', format(totals.effort, 'km·h')],
      ]} />
      <div className={styles.layout}>
        <section className={styles.mapCard} aria-label="Restitution cartographique">
          <div className={styles.mapTools}>
            <label>Couche cartographique <select value={layer} onChange={event => setLayer(event.target.value as Layer)}>
              {Object.entries(layerLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            {!!activity?.nets.length && <>
              <label className={styles.boundaries}><input type="checkbox" checked={showNets}
                onChange={event => setShowNets(event.target.checked)} /> Filets actifs</label>
              <label className={styles.boundaries}><input type="checkbox" checked={showRoutes}
                onChange={event => setShowRoutes(event.target.checked)} /> Pirogues et trajets</label>
            </>}
            {!!run.reserveRows.length && <label className={styles.boundaries}><input type="checkbox" checked={showReserves}
              onChange={event => setShowReserves(event.target.checked)} /> Réserves</label>}
            {links && <label className={styles.boundaries}><input type="checkbox" checked={showFlux}
              onChange={event => setShowFlux(event.target.checked)} /> Flux diffusifs</label>}
            {scientific && activity && <label className={styles.boundaries}><input type="checkbox" checked={showNetwork}
              onChange={event => setShowNetwork(event.target.checked)} /> Graphe de navigation</label>}
          </div>
          <GuiersSigControls sig={sig} view={sigView} ready />
          <GuiersPortLayers ports={ports} />
          <GeoAtlasMap features={features} {...(cellId && { selected: cellId })}
            onSelect={id => { selectCell(id); selectExchange(undefined); }} simulation={{
              cells: reference.cells, fill, showBoundaries: true, focus: (sigView.active && sig.focus) ?? focus, reserves: reserveLayers,
              geography: sigView.geography, geographyRestricted: sigView.restricted, ports: portMapLayer(ports),
              ...(showFlux && links && { exchanges: { links, onSelect: selectExchange,
                ...(exchangeId && { selected: exchangeId }),
                style: id => {
                  const edgeIndex = run.edgeIndex.get(id);
                  if (edgeIndex === undefined) return undefined;
                  const native = run.edges[edgeIndex]!;
                  const link = linksById(links).get(id)!;
                  const sign = run.cells[native.from]!.id === link.sourceId ? 1 : -1;
                  const value = sign * run.series.flux[frame * run.edges.length + edgeIndex]!;
                  return value === 0 && id !== exchangeId ? undefined : fluxStyle(value, fluxMaximum);
                },
              } }),
              overlay: activity ? (project, zoom) => <GuiersFishingOverlay fishing={fishing} project={project} zoom={zoom}
                layers={{ boats: showRoutes, routes: showRoutes, nets: showNets, network: scientific && showNetwork }}
                technical={scientific} /> : undefined,
            }} />
          {layer === 'production' ? <div className={styles.legend}>
            <strong>Production nette cumulée (kg)</strong>
            <div className={archive.signedRamp} aria-hidden="true" />
            <div className={styles.bounds}>
              <GuiersValue value={-productionMaximum} /><span>0</span><GuiersValue value={productionMaximum} />
            </div>
          </div> : <GuiersLegend variable={layer} scale={scales[layer]} measure={guiersMeasures[layer]} common={isComparing} />}
          <GuiersSigLegend sig={sig} view={sigView} />
          <GuiersPortLegend ports={ports} />
          {showFlux && <p className={archive.date}>Les flèches indiquent le sens des flux · échelle fixe jusqu’à
            {' '}<GuiersValue value={fluxMaximum} unit="kg/j" />.</p>}
          {showRoutes && activity && <p className={archive.date}>
            Les positions entre deux étapes de navigation sont interpolées à partir des trajets et des dates calculés.
          </p>}
        </section>
        <aside className={`${graph.panel} ${archive.inspection}`} aria-label="Inspection de la carte">
          <GuiersSigInspection sig={sig} view={sigView} />
          {scientific && <label className={styles.exchangeSearch}>Population
            <select aria-label="Population" value={cellId ?? ''} onChange={event => {
              if (event.target.value) locate(event.target.value);
              else { selectCell(undefined); setFocus(undefined); }
            }}>
              <option value="">Choisir une population</option>
              {run.cells.map(cell => <option key={cell.id}>{cell.id}</option>)}
            </select>
          </label>}
          {cellId ? <ArchivePopulation run={run} frame={frame} scientific={scientific} selected={cellId}
            captured={catches[run.cellIndex.get(cellId)!]!} /> : <p>Sélectionnez une zone sur la carte.</p>}
          {scientific && showFlux && <label className={styles.exchangeSearch}>Interface
            <select aria-label="Interface" value={exchangeId ?? ''} onChange={event => selectExchange(event.target.value || undefined)}>
              <option value="">Choisir une interface</option>
              {run.edges.map(item => <option key={item.id}>{item.id}</option>)}
            </select>
          </label>}
          {showFlux && row && edge !== undefined && <p>
            {scientific && <>{row.id} · {run.cells[row.from]!.id} → {run.cells[row.to]!.id} · </>}
            Flux {format(run.series.flux[frame * run.edges.length + edge]!, 'kg/j')} ·
            transfert cumulé {format(run.series.edgeIntegralsKg[frame * run.edges.length + edge]!)}.
          </p>}
          <ArchiveReserves run={run} reference={reference} scientific={scientific} day={day} frame={frame}
            {...(cellId && { selected: cellId })} />
          {!!activity?.nets.length && <GuiersFishingReading fishing={fishing} locate={locate} technical={scientific}
            netCapture={id => coupledNetCapture(run, frame, activity.nets.findIndex(net => net.id === id))}
            recovery={{ data: run.inventories, dates: run.series.dates, frame, sampled: true }} />}
        </aside>
      </div>
    </SpatialFullscreen>
    <ArchiveEvents run={run} day={day} seek={clock.seek} scientific={scientific} />
    <ArchiveCharts run={run} day={day} />
    {scientific && <ArchiveScience run={run} day={day} />}
    <button type="button" onClick={download}>Exporter l’expérience (JSON)</button>
  </>;
}

function formatDay(day: number) {
  return String(day).replace('.', ',');
}

function ArchiveComparison({ runs, day, active, select, scientific }: { runs: IndexedArchive[]; day: number; active: string;
  select: (id: string) => void; scientific: boolean }) {
  return <section aria-label="Comparaison des expériences" className={styles.comparison}>
    <h2>Comparaison à J{formatDay(day)}</h2>
    <p>Choisissez un scénario pour afficher sa carte au même jour. La couleur de densité garde la même échelle.</p>
    <div className={styles.tableScroll}><table className={styles.coupledTable}>
      <thead><tr>{['Scénario', 'Pirogues actives¹', 'Poissons libres (kg)', 'Captures (kg)', 'Récupérés (kg)',
        'Effort (km·h)', 'Production nette cumulée (kg)'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{runs.map(run => {
        const totals = archiveReadings(run, day);
        const show = (value: number | undefined) => scientific && value !== undefined ? value : <GuiersValue value={value} />;
        const native = totals.sampledDay === day;
        return <tr key={run.entry.id} data-active={active === run.entry.id}>
          <th scope="row"><button type="button" aria-pressed={active === run.entry.id}
            onClick={() => select(run.entry.id)}>{run.entry.title}</button></th>
          <td>{run.bundle.activeBoats} / {run.recovery.boatCount}</td>
          <td>{show(native ? totals.free : undefined)}</td><td>{show(native ? totals.captured : undefined)}</td>
          <td>{show(totals.recovered)}</td><td>{show(totals.effort)}</td><td>{show(native ? totals.production : undefined)}</td>
        </tr>;
      })}</tbody>
    </table></div>
    <p className={graph.note}>¹ Au moins une pose productive pendant le programme. Certaines valeurs ne sont disponibles
      qu’aux dates collectées pour chaque expérience.</p>
  </section>;
}

function ArchiveEvents({ run, day, seek, scientific }: { run: IndexedArchive; day: number; seek: (day: number) => void; scientific: boolean }) {
  if (!run.eventLog.length) return null;
  return <details className={styles.coupledScience}><summary>Opérations et fermetures</summary>
    <ol className={archive.eventLog}>{[...run.eventLog].sort((a, b) => a.day - b.day).map((item, i) => {
      const transfer = item.id && run.inventories.transfers.find(row => row.netId === item.id && row.day === item.day);
      return <li key={i}><button type="button" aria-current={day === item.day ? 'time' : undefined}
        onClick={() => seek(item.day)}>{item.label} · J{formatDay(item.day)}</button>
        {scientific && item.id && ' · ' + item.id}
        {transfer && <> · Récupéré <GuiersValue value={transfer.quantityKg} unit="kg" /></>}
      </li>;
    })}</ol>
  </details>;
}

const linkIndexes = new WeakMap<GuiersLink[], Map<string, GuiersLink>>();
function linksById(links: GuiersLink[]) {
  const previous = linkIndexes.get(links);
  if (previous) return previous;
  const index = new Map(links.map(link => [link.id, link]));
  linkIndexes.set(links, index);
  return index;
}
