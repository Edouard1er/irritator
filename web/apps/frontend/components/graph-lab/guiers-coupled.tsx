'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { GeoAtlasMap } from '@/components/territory/geo-atlas-map';
import { errorText, requestApiJson } from '@/lib/api/client';
import { fluxStyle, type GuiersLink } from '@/lib/graph-lab/guiers-flux';
import { guiersColor, type GuiersReference } from '@/lib/graph-lab/guiers-native';
import { usePlayback } from '@/lib/graph-lab/use-playback';
import type { GeoAtlasFeature } from '../../../../packages/contracts/geo-atlas';
import {
  coupledFrameAt, coupledNetCapture, experimentalBetaKmPerDay,
  type CoupledRequest, type CoupledResult,
} from '../../../../packages/contracts/guiers-coupled';
import { effortAt, fishingPresets, type FishingCatalog, type FishingPreset } from '../../../../packages/contracts/guiers-fishing';
import { GuiersFishingOverlay, GuiersFishingReading, useGuiersFishing } from './guiers-fishing';
import graph from './graph-lab.module.css';
import styles from './guiers-native.module.css';

const presets = ['S0', 'S1', 'S2'] as const;
const display = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const small = new Intl.NumberFormat('fr-FR', { notation: 'scientific', maximumFractionDigits: 2 });
const number = (value: number) => value !== 0 && Math.abs(value) < 0.01 ? small.format(value) : display.format(value);
const dayLabel = (day: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 5 }).format(day) + ' j';
const measures = ['Biomasse (kg)', 'Densité (kg/km²)', 'Effort local (km actifs)',
  'Prélèvement (kg/j)', 'Captures cumulées (kg)'] as const;
const metricIndex = { biomass: 0, density: 1, effort: 2, harvest: 3, capture: 4 } as const;
type Metric = keyof typeof metricIndex;
const features: GeoAtlasFeature[] = [];

function indexResult(reference: GuiersReference, input: unknown): CoupledResult {
  const result = input as CoupledResult;
  const { cells, edges, shares, series, activity } = result ?? {};
  const count = series?.dates?.length;
  if (result?.kind !== 'guiers-coupled' || typeof result.runId !== 'string' || !count ||
      result.provenance.observations !== 'native-qss3-after-physical-closure' ||
      cells?.length !== reference.cells.length || cells.some(cell => reference.byId.get(cell.id)?.areaKm2 !== cell.areaKm2) ||
      new Set(cells.map(cell => cell.id)).size !== cells.length ||
      series.cells.length !== 6 * cells.length * count || series.flux.length !== edges.length * count ||
      series.shares.length !== 3 * shares.length * count || series.mass.length !== 3 * count ||
      ![series.dates, series.cells, series.flux, series.shares, series.mass].every(values => values.every(Number.isFinite)) ||
      series.dates[0] !== 0 || series.dates.at(-1) !== activity.endDay ||
      series.dates.some((day, i) => i > 0 && day <= series.dates[i - 1]!))
    throw new Error('Résultat couplé incomplet ou incompatible avec la carte.');
  return result;
}

function cellValue(result: CoupledResult, frame: number, cell: number, column: number) {
  return result.series.cells[(frame * result.cells.length + cell) * 6 + column]!;
}

function captureAtCell(result: CoupledResult, frame: number, cell: number) {
  return result.shares.reduce((total, share, i) => share.cell === cell
    ? total + result.series.shares[3 * (frame * result.shares.length + i) + 2]! : total, 0);
}

function comparisonSummary(runs: readonly [FishingPreset, CoupledResult][], catalog: FishingCatalog) {
  const zones = ['Z1', 'Z2'].map(id => ({
    id, cells: new Set(catalog.geometries.filter(item => item.zoneId === id)
      .flatMap(item => item.portions.map(part => part.cellId))),
  }));
  return runs.map(([preset, result]) => {
    const frame = result.series.dates.length - 1;
    const local = zones.map(zone => {
      const biomass = result.cells.reduce((sum, cell, i) =>
        zone.cells.has(cell.id) ? sum + cellValue(result, frame, i, 0) : sum, 0);
      const capture = result.activity.nets.reduce((sum, net, i) => catalog.geometries
        .some(geometry => geometry.id === net.geometryId && geometry.zoneId === zone.id)
        ? sum + coupledNetCapture(result, frame, i) : sum, 0);
      return { biomass, capture };
    });
    return { preset, local, biomass: result.series.mass[frame * 3]!, capture: result.series.mass[frame * 3 + 1]!,
      effort: effortAt(result.activity.effort.lake, result.activity.endDay).cumulativeKmHours };
  });
}

export function GuiersCoupledWorkspace({ reference, links }: {
  reference: GuiersReference; links: GuiersLink[] | undefined;
}) {
  const fishing = useGuiersFishing(reference.cells, true);
  const [results, setResults] = useState<[FishingPreset, CoupledResult][]>([]);
  const [preset, setPreset] = useState<FishingPreset>('reference');
  const [active, setActive] = useState<FishingPreset>('reference');
  const [beta, setBeta] = useState(String(experimentalBetaKmPerDay));
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [metric, setMetric] = useState<Metric>('density');
  const [selected, setSelected] = useState<string>();
  const [selectedExchange, setSelectedExchange] = useState<string>();
  const [focus, setFocus] = useState<{ center: GuiersReference['cells'][number]['center']; zoom: number }>();
  const [flux, setFlux] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const result = results.find(([key]) => key === active)?.[1];
  const clock = usePlayback(0, result?.activity.endDay ?? 0, 0.2);
  const dates = useMemo(() => result ? [...new Set([...result.series.dates, ...result.activity.boats.flatMap(boat =>
    boat.trips.flatMap(trip => trip.events.map(event => event.day)))])].sort((a, b) => a - b) : [], [result]);
  const frame = result ? coupledFrameAt(result.series.dates, clock.day) : 0;
  const index = useMemo(() => new Map(result?.cells.map((cell, i) => [cell.id, i])), [result]);
  const edgeIndex = useMemo(() => new Map(result?.edges.map((edge, i) => [edge.id, i])), [result]);
  const geometries = useMemo(() => new Map(result?.activity.geometries.map(item => [item.id, item])), [result]);
  const netIndex = useMemo(() => new Map(result?.activity.nets.map((item, i) => [item.id, i])), [result]);
  const summary = useMemo(() => fishing.assets && comparisonSummary(results, fishing.assets.catalog),
    [results, fishing.assets]);
  const column = metricIndex[metric];
  const maximum = useMemo(() => {
    let max = 0;
    for (const [, run] of results) {
      if (column === 4) {
        const last = run.series.dates.length - 1;
        run.cells.forEach((_, i) => { max = Math.max(max, captureAtCell(run, last, i)); });
      } else {
        for (let i = column; i < run.series.cells.length; i += 6)
          max = Math.max(max, run.series.cells[i]!);
      }
    }
    return max;
  }, [results, column]);
  const fluxMaximum = useMemo(() => result?.series.flux.reduce((max, value) => Math.max(max, Math.abs(value)), 0) ?? 0, [result]);
  const selectedIndex = selected === undefined ? undefined : index.get(selected);
  const exchangeIndex = selectedExchange === undefined ? undefined : edgeIndex.get(selectedExchange);
  const exchange = exchangeIndex === undefined ? undefined : result?.edges[exchangeIndex];
  const exchangeRate = result && exchangeIndex !== undefined
    ? result.series.flux[frame * result.edges.length + exchangeIndex]! : undefined;
  const activity = useMemo(() => result && { ...result.activity, runId: result.runId }, [result]);
  const overlay = { ...fishing, result: activity, geometries, clock };
  const netCapture = (netId: string, day: number) => result
    ? coupledNetCapture(result, coupledFrameAt(result.series.dates, day), netIndex.get(netId)!) : 0;

  useEffect(() => () => pending.current?.abort(), []);

  function choose(key: FishingPreset, next: CoupledResult) {
    setActive(key);
    fishing.selectNet(next.activity.nets[0]?.id);
    fishing.selectBoat(next.activity.boats[0]?.id);
  }

  async function simulate(scenarios: readonly FishingPreset[]) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(undefined);
    clock.pause();
    const updates: [FishingPreset, CoupledResult][] = [];
    try {
      for (const preset of scenarios) {
        const request: CoupledRequest = { schemaVersion: 1, preset, betaKmPerDay: Number(beta), sampleStepDay: 0.25 };
        const payload = await requestApiJson('/api/v2/guiers-coupled/run', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(65000)]),
        });
        if (controller.signal.aborted) return;
        const next = indexResult(reference, payload);
        if (next.activity.graphId !== fishing.assets?.network.id || next.activity.boats.some(boat =>
          !fishing.sites.has(boat.initialSite) || boat.trips.some(trip =>
            trip.segments.some(segment => !fishing.edges.has(segment.edgeId)))))
          throw new Error('La trace de navigation ne concorde pas avec le référentiel.');
        updates.push([preset, next]);
      }
      setResults(updates);
      choose(...updates[0]!);
      clock.seek(0);
    } catch (failure) {
      if (!controller.signal.aborted) setError(errorText(failure));
    } finally {
      pending.current = null;
      setLoading(false);
    }
  }

  function locate(id: string) {
    const cell = reference.byId.get(id);
    if (!cell) return;
    setSelected(id);
    setFocus({ center: cell.center, zoom: cell.areaKm2 < 0.001 ? 64 : 8 });
  }

  const position = dates.length ? coupledFrameAt(dates, clock.day) : 0;
  return <>
    <div className={styles.runControls}>
      <label>Scénario <select value={preset} onChange={event => setPreset(event.target.value as FishingPreset)}>
        {Object.entries(fishingPresets).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Capturabilité expérimentale (km/j)
        <input type="number" min={0} max={1} step="any" value={beta}
          onChange={event => setBeta(event.target.value)} />
      </label>
      <button type="button" className={graph.primary} disabled={loading || !fishing.assets || beta === ''}
        onClick={() => void simulate([preset])}>Simuler le couplage</button>
      <button type="button" disabled={loading || !fishing.assets || beta === ''}
        onClick={() => void simulate(presets)}>Comparer S0, S1 et S2</button>
      {loading && <button type="button" onClick={() => pending.current?.abort()}>Annuler le couplage</button>}
    </div>
    <p>Capturabilité non calibrée. Les valeurs illustrent les effets des scénarios simulés.</p>
    {(error || fishing.error) && <p role="alert" className={graph.notice}>{error ?? fishing.error}</p>}
    {loading && <p role="status">Simulation native couplée en cours…</p>}
    {summary && summary.length > 1 && <section aria-label="Comparaison des scénarios de pêche">
      <h2>Scénarios à la fin de la simulation</h2>
      <table className={styles.coupledTable}>
        <thead><tr><th>Scénario</th><th>Captures (kg)</th><th>Biomasse restante (kg)</th><th>Effort (km·h)</th>
          <th>Z1 · captures / biomasse (kg)</th><th>Z2 · captures / biomasse (kg)</th></tr></thead>
        <tbody>{summary.map((row, i) => <tr key={row.preset}>
          <th><button type="button" aria-pressed={active === row.preset} onClick={() => choose(...results[i]!)}>
            {fishingPresets[row.preset]}</button></th>
          <td>{number(row.capture)}</td><td>{number(row.biomass)}</td><td>{number(row.effort)}</td>
          {row.local.map((zone, i) => <td key={i}>{number(zone.capture)} / {number(zone.biomass)}</td>)}
        </tr>)}</tbody>
      </table>
    </section>}
    {result && <section className={styles.coupledPlayback} aria-label="Lecture de la simulation couplée">
      <div className={graph.toolbar}>
        <button type="button" onClick={() => clock.seek(0)}>Début</button>
        <button type="button" disabled={position < 1 && clock.day === 0}
          onClick={() => clock.seek(dates[clock.day > dates[position]! ? position : position - 1] ?? 0)}>Date précédente</button>
        <button type="button" onClick={clock.toggle}>{clock.playing ? 'Pause' : 'Lire le couplage'}</button>
        <button type="button" disabled={position >= dates.length - 1}
          onClick={() => clock.seek(dates[position + 1]!)}>Date suivante</button>
        <button type="button" onClick={() => clock.seek(result.activity.endDay)}>Fin</button>
      </div>
      <label>Temps simulé · {dayLabel(clock.day)}
        <input type="range" min={0} max={result.activity.endDay} step="any" value={clock.day}
          onChange={event => clock.seek(Number(event.target.value))} />
      </label>
      <p>Dernières valeurs écologiques observées à {dayLabel(result.series.dates[frame]!)} puis maintenues.
        Les opérations sont lues à leur date native. Les pirogues sont interpolées sur leurs segments de navigation.</p>
      <p>Biomasse libre <strong>{number(result.series.mass[frame * 3]!)} kg</strong> ·
        Captures cumulées <strong>{number(result.series.mass[frame * 3 + 1]!)} kg</strong></p>
    </section>}
    <div className={styles.layout}>
      <section className={styles.mapCard} aria-label="Carte du couplage">
        <div className={styles.mapTools}>
          <label>Variable cartographiée <select value={metric} onChange={event => setMetric(event.target.value as Metric)}>
            {Object.entries(metricIndex).map(([key, i]) => <option key={key} value={key}>{measures[i]}</option>)}
          </select></label>
          <label><input type="checkbox" checked={flux} disabled={!result || !links} onChange={event => setFlux(event.target.checked)} />
            Flux de biomasse</label>
        </div>
        <GeoAtlasMap features={features} selected={selected} onSelect={setSelected} simulation={{
          cells: reference.cells, showBoundaries: true, focus,
          fill: id => {
            const i = index.get(id);
            return result && i !== undefined
              ? guiersColor(column === 4 ? captureAtCell(result, frame, i) : cellValue(result, frame, i, column),
                { minPositive: 0, max: maximum }) : undefined;
          },
          overlay: (project, zoom) => <GuiersFishingOverlay fishing={overlay} project={project} zoom={zoom} />,
          exchanges: result && links && flux ? { links, selected: selectedExchange, onSelect: setSelectedExchange, style: id => {
            const i = edgeIndex.get(id);
            const value = i === undefined ? undefined : result.series.flux[frame * result.edges.length + i];
            return value === 0 ? undefined : fluxStyle(value, fluxMaximum);
          } } : undefined,
        }} />
        {result && <p>Échelle commune · 0 à {number(maximum)} · {measures[column]}. Filets actifs en rose.</p>}
      </section>
      <aside className={graph.panel} aria-label="Inspection du couplage">
        {result && <>
          <label>Cellule <select value={selected ?? ''} onChange={event => locate(event.target.value)}>
            <option value="">Choisir une cellule</option>
            {result.cells.map(cell => <option key={cell.id}>{cell.id}</option>)}
          </select></label>
          {selectedIndex !== undefined && <section aria-label="Bilan couplé de la cellule">
            <h2>Cellule {selected}</h2>
            <dl className={styles.coupledDetails}>
              {measures.map((label, i) => <div key={label}><dt>{label}</dt>
                <dd>{number(i === 4 ? captureAtCell(result, frame, selectedIndex) : cellValue(result, frame, selectedIndex, i))}</dd></div>)}
              <div><dt>Diffusion nette cumulée (kg)</dt><dd>{number(cellValue(result, frame, selectedIndex, 4))}</dd></div>
            </dl>
            <p>Stock initial {number(result.cells[selectedIndex]!.initialBiomassKg)} kg,
              plus la diffusion nette cumulée, moins les captures cumulées.</p>
          </section>}
          {flux && exchange && exchangeRate !== undefined && <section aria-label="Flux couplé de l’interface">
            <h2>Interface {exchange.id}</h2>
            <p>{result.cells[exchange.from]!.id} → {result.cells[exchange.to]!.id} · {number(exchangeRate)} kg/j</p>
          </section>}
          <GuiersFishingReading fishing={overlay} locate={locate} netCapture={netCapture} />
        </>}
      </aside>
    </div>
    {result && <details><summary>Détails scientifiques et provenance</summary>
      <p>Irritator {result.provenance.engineVersion}, lecture QSS3 après fermeture physique.
        Quantum de densité {number(result.parameters.quantumDensityKgKm2)} kg/km² ·
        capturabilité {number(result.parameters.betaKmPerDay)} km/j · croissance nulle.</p>
      <p>Résidu maximal global {number(result.diagnostics.maximumMassResidualKg)} kg ·
        résidu maximal local {number(result.diagnostics.maximumLocalResidualKg)} kg.</p>
      <p>Les relèves et retraits attribuent des différences du cumul natif à leur date.
        Le modèle 8C.1 représente le stock libre et le cumul des captures.</p>
      <p>Les cellules presque épuisées peuvent produire un rejet numérique du calcul.</p>
    </details>}
  </>;
}
