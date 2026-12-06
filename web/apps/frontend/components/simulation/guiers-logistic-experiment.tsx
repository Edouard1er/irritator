'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { catalog } from '@contracts';
import referenceData from '@/data/geography/guiers-metric-reference.json';
import { errorText } from '@/lib/api/client';
import { hasLocalGuiersPerimeter, hasLocalGuiersProfile, localGuiersJson } from '@/lib/api/local-guiers';
import { runLakeBatch } from '@/lib/simulation/spatial-experiment';
import { GeoAtlasMap, type AtlasMapLayers } from '@/components/territory/geo-atlas-map';
import { PlaybackControls } from '@/components/graph-lab/playback-controls';
import { observationDates } from '@/lib/graph-lab/atelier-time';
import {
  guiersGrid, guiersIdentity, guiersResolutions, parseGuiersCandidate, type GuiersCandidate,
  type GuiersConfiguration, type GuiersExperimentPerimeter, type GuiersGrid, type GuiersReference,
  type GuiersResolution, type GuiersWaterParts,
} from '../../../../packages/contracts/guiers-spatial';
import type { GeoAtlasFeature, Position } from '../../../../packages/contracts/geo-atlas';
import {
  guiersDistributions, guiersLogisticCells, guiersLogisticDefaults, guiersLogisticPlan, runGuiersLogistic,
  type GuiersDistribution, type GuiersLogisticInputs, type GuiersLogisticResult,
} from '../../../../examples/guiers-logistic';
import { LogisticTrajectoryPlot } from './logistic-trajectories';
import styles from './guiers-logistic-experiment.module.css';

const hydro = referenceData as unknown as GuiersReference;
const noFeatures: GeoAtlasFeature[] = [];
type Configuration = GuiersConfiguration | 'HP';
type LocalProfile = { candidate: GuiersCandidate; sha: string; synthetic: boolean; mask: AtlasMapLayers['mask'] };
type Parameters = Required<GuiersLogisticInputs>;
type Domain = {
  configuration: Configuration; identity: string; grid: GuiersGrid; water: AtlasMapLayers['water'];
  mask?: AtlasMapLayers['mask']; removed?: AtlasMapLayers['removed']; cut?: AtlasMapLayers['cut'];
  graphQuery?: string; profile?: LocalProfile; perimeter?: GuiersExperimentPerimeter;
};
const labels: Record<Configuration, string> = {
  HP: 'HP · HydroLAKES tronqué',
  H: 'H · HydroLAKES complet',
  E: 'E · Contour d’Étienne Delay',
  H_PLUS: 'H_PLUS · HydroLAKES enrichi',
  HP_PLUS: 'HP_PLUS · Périmètre enrichi',
};
const distributionLabels: Record<GuiersDistribution, string> = {
  density: 'Densité uniforme',
  biomass: 'Biomasse uniforme par cellule',
  ratio: 'Rapport B/K uniforme',
  linear: 'Gradient linéaire nord-sud',
  sigmoid: 'Gradient sigmoïde nord-sud',
};
const themes = [
  ['villages', 'Villages candidats'], ['zoneExclusionPeche', 'Réserves candidates'], ['tipha_theoric', 'Typha théorique'],
] as const;
const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
const area = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 });
const ratioFormat = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });
const isLocal = (configuration: Configuration) => configuration !== 'HP' && configuration !== 'H';
const isGradient = (distribution: GuiersDistribution) => distribution === 'linear' || distribution === 'sigmoid';
const configurationLabel = (configuration: Configuration, synthetic?: boolean) =>
  synthetic && isLocal(configuration) ? configuration + ' · Jeu de test synthétique' : labels[configuration];

function domainFor(configuration: Configuration, resolution: GuiersResolution,
  perimeter?: GuiersExperimentPerimeter, profile?: LocalProfile): Domain {
  if (configuration === 'HP' && perimeter) {
    return {
      configuration, identity: 'perimeter:1:' + resolution + ':' + perimeter.sha,
      grid: perimeter.grids[resolution], water: perimeter.geometry, mask: perimeter.mask,
      removed: perimeter.removed, cut: perimeter.cut, perimeter,
      graphQuery: 'perimeter/graph?' + new URLSearchParams({ configuration, resolution: String(resolution), sha: perimeter.sha }),
    };
  }
  if (configuration !== 'HP' && isLocal(configuration) && profile) {
    const { candidate, sha } = profile;
    const grid = guiersGrid(hydro, configuration, resolution, candidate);
    if (grid) {
      const fishing = configuration === 'HP_PLUS' ? candidate.fishingDomain : undefined;
      return {
        configuration, identity: guiersIdentity(configuration, resolution, hydro.hydroSha256, sha), grid,
        water: fishing?.geometry ?? (configuration === 'E' ? candidate.layers.lac?.[0]?.geometry : undefined) ?? hydro.geometry,
        mask: fishing ? profile.mask : undefined, removed: fishing?.removedGeometry ?? undefined,
        cut: fishing?.boundsCutWgs84, profile,
        graphQuery: 'graph?' + new URLSearchParams({ configuration, resolution: String(resolution), sha }),
      };
    }
  }
  return {
    configuration: 'H', identity: guiersIdentity('H', resolution, hydro.hydroSha256), grid: hydro.grids[resolution], water: hydro.geometry,
    graphQuery: perimeter ? 'perimeter/graph?' +
      new URLSearchParams({ configuration: 'H', resolution: String(resolution), sha: perimeter.sha }) : undefined,
  };
}

export function GuiersLogisticExperiment({ active }: { active: boolean }) {
  const [references, setReferences] = useState<{ perimeter?: GuiersExperimentPerimeter; profile?: LocalProfile; warnings: string[] }>();
  const [configuration, setConfiguration] = useState<Configuration>('H');
  const [resolution, setResolution] = useState<GuiersResolution>(1000);
  const [parameters, setParameters] = useState<Parameters>({ ...guiersLogisticDefaults, distribution: 'density', intensity: 0.3 });
  useEffect(() => {
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]);
    const perimeterRequest = hasLocalGuiersPerimeter() ? localGuiersJson('perimeter/reference', signal).then(data => {
      if (data.kind !== 'irritator.guiers.experiment-perimeter' || data.version !== 1 ||
        data.hydroSha256 !== hydro.hydroSha256 || !/^[a-f0-9]{64}$/.test(data.sha)) throw new Error('Périmètre incohérent.');
      return data as GuiersExperimentPerimeter;
    }) : Promise.resolve(undefined);
    const profileRequest = hasLocalGuiersProfile() ? localGuiersJson('reference', signal).then(data => {
      const candidate = parseGuiersCandidate(data.raw, hydro);
      if (candidate.version !== 2 || !candidate.fishingDomain || !/^[a-f0-9]{64}$/.test(data.sha))
        throw new Error('Référentiel enrichi incohérent.');
      return { candidate, sha: data.sha, synthetic: data.synthetic === true, mask: data.mask } as LocalProfile;
    }) : Promise.resolve(undefined);
    void Promise.allSettled([perimeterRequest, profileRequest]).then(([open, local]) => {
      if (abort.signal.aborted) return;
      const perimeter = open.status === 'fulfilled' ? open.value : undefined;
      const profile = local.status === 'fulfilled' ? local.value : undefined;
      const warnings = [
        open.status === 'rejected' && 'Le périmètre HydroLAKES tronqué est indisponible.',
        local.status === 'rejected' && 'Le référentiel enrichi local est indisponible.',
      ].filter((value): value is string => Boolean(value));
      setConfiguration(profile && !profile.synthetic ? 'HP_PLUS' : perimeter ? 'HP' : 'H');
      setReferences({ ...(perimeter && { perimeter }), ...(profile && { profile }), warnings });
    });
    return () => abort.abort();
  }, []);

  const domain = useMemo(() => domainFor(configuration, resolution, references?.perimeter, references?.profile),
    [configuration, resolution, references]);
  if (!references) return <p role="status">Chargement du référentiel du lac…</p>;
  return <div className={styles.experiment}>
    <section className={styles.card} aria-labelledby="guiers-domain-heading">
      <h2 id="guiers-domain-heading">Configuration spatiale</h2>
      <div className={styles.fields}>
        <label>Référentiel actif<select value={configuration} onChange={event => setConfiguration(event.target.value as Configuration)}>
          <option value="HP" disabled={!references.perimeter}>{labels.HP}</option>
          <option value="H">{labels.H}</option>
          {(['HP_PLUS', 'E', 'H_PLUS'] as const).map(key => <option key={key} value={key}
            disabled={!guiersGrid(hydro, key, resolution, references.profile?.candidate)}>
            {configurationLabel(key, references.profile?.synthetic)}
          </option>)}
        </select></label>
        <label>Résolution métrique<select value={resolution} onChange={event => setResolution(Number(event.target.value) as GuiersResolution)}>
          {guiersResolutions.map(value => <option key={value} value={value}>{value === 1000 ? '1 000 m' : '500 m'}</option>)}
        </select></label>
        <dl className={styles.metrics} aria-label="Domaine géographique">
          <div><dt>Surface en eau</dt><dd data-area-m2={domain.grid.areaM2}>{area.format(domain.grid.areaM2 / 1e6)} km²</dd></div>
          <div><dt>Nombre total de cellules</dt><dd data-active-cells={domain.grid.cells.length}>{format.format(domain.grid.cells.length)}</dd></div>
        </dl>
      </div>
      {references.warnings.map(message => <p key={message} role="alert">{message}</p>)}
      {domain.profile?.synthetic && <p className={styles.notice}>Jeu de test logiciel · périmètre et couches complémentaires synthétiques.</p>}
      {configuration === 'HP' && <p>Limite sud candidate · couches complémentaires selon disponibilité et autorisation.</p>}
      <details className={styles.provenance}>
        <summary>Provenance et métadonnées</summary>
        <p><a href={hydro.source.url}>HydroLAKES 1.0 · objet 1520</a> · {hydro.source.attribution} · {hydro.source.license}.
          {' '}{hydro.source.observationContext} · extrait le {hydro.source.acquiredAt}.</p>
        <p>Grille EPSG:32628 · origine UTM [0, 0] · empreinte du domaine <code>{domain.identity}</code>.</p>
        {domain.perimeter && <p>{domain.perimeter.provenance.method} · {domain.perimeter.provenance.source}.
          {' '}Seuil nord UTM {String(domain.perimeter.provenance.southNorthingM).replace('.', ',')} m ·
          {' '}{area.format(domain.perimeter.provenance.removedKm2)} km² retirés au sud.</p>}
        {domain.profile && <>
          {configuration === 'HP_PLUS' && <p>{domain.profile.candidate.fishingDomain?.mask.justification}</p>}
          <ul>{Object.values(domain.profile.candidate.sources).map(source => <li key={source.id}>
            {source.attribution} · {source.id} · {source.version} · acquis le {source.acquiredAt} · {source.permittedUse}
          </li>)}</ul>
        </>}
      </details>
    </section>
    <ExperimentRun key={domain.identity} active={active} domain={domain} parameters={parameters} setParameters={setParameters} />
  </div>;
}

type ModelCell = ReturnType<typeof guiersLogisticCells>[number];
type Run = { data: GuiersLogisticResult; totals: number[] };
type ResultState = {
  current?: Run; comparison?: Run; running?: 'current' | 'comparison'; error?: string;
};
const sampling = 1;
function sampleAt(run: Run, index: number, day: number) {
  return run.data.cells[index]!.samples[day]!.value;
}

function aggregate(data: GuiersLogisticResult): Run {
  const totals = Array<number>(data.parameters.days + 1).fill(0);
  for (const { samples } of data.cells) {
    for (const sample of samples) totals[sample.time]! += sample.value;
  }
  return { data, totals };
}

function cellCorners(grid: GuiersGrid, cell: GuiersGrid['cells'][number]) {
  const [west, south] = grid.displayBoundsIndices;
  const x = cell.xIndex - west, y = cell.yIndex - south;
  return [grid.gridLines[x]![y]!, grid.gridLines[x+1]![y]!, grid.gridLines[x+1]![y+1]!, grid.gridLines[x]![y+1]!];
}

function fill(ratio: number) {
  return ratio > 1 + 1e-9 ? '#773e74' : 'hsl(203 76% ' + (94 - 62 * Math.min(ratio, 1)) + '%)';
}

function ExperimentRun({ active, domain, parameters, setParameters }: {
  active: boolean; domain: Domain; parameters: Parameters; setParameters: (parameters: Parameters) => void;
}) {
  const { grid, identity, configuration, graphQuery } = domain;
  const [graph, setGraph] = useState<GuiersWaterParts>();
  const [graphError, setGraphError] = useState('');
  const [result, setResult] = useState<ResultState>({});
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [restartCount, setRestartCount] = useState(0);
  const [selected, setSelected] = useState('');
  const [showGrid, setShowGrid] = useState(true);
  const [showParts, setShowParts] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [showCut, setShowCut] = useState(false);
  const [shownThemes, setShownThemes] = useState<string[]>([]);
  const controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!graphQuery) return;
    const abort = new AbortController();
    void localGuiersJson(graphQuery, AbortSignal.any([abort.signal, AbortSignal.timeout(15000)])).then(data => {
      if (!abort.signal.aborted) setGraph(data as GuiersWaterParts);
    }).catch(() => { if (!abort.signal.aborted) setGraphError('Sous-composantes aquatiques indisponibles.'); });
    return () => abort.abort();
  }, [graphQuery]);

  const preview = useMemo(() => {
    try { return { cells: guiersLogisticCells(grid, parameters), error: '' }; }
    catch (cause) { return { cells: undefined, error: errorText(cause) }; }
  }, [grid, parameters]);
  const current = result.current, comparison = result.comparison;
  const horizon = current?.data.parameters.days;
  const calculated = current?.data.parameters;
  const stale = calculated && (Object.keys(parameters) as (keyof Parameters)[]).some(key =>
    calculated[key] !== parameters[key]);
  const displayedCells = useMemo(() => calculated && guiersLogisticCells(grid, calculated), [grid, calculated]) ?? preview.cells;
  useEffect(() => { if (!active) setPlaying(false); }, [active]);
  useEffect(() => {
    if (!active || !playing || horizon === undefined || day >= horizon) return;
    const timer = window.setTimeout(() => {
      setDay(day + 1);
      if (day + 1 === horizon) setPlaying(false);
    }, 300 / speed);
    return () => window.clearTimeout(timer);
  }, [active, day, horizon, playing, speed, restartCount]);
  function seek(nextDay: number) {
    setPlaying(false);
    setDay(nextDay);
  }
  function restart() {
    setDay(0);
    setPlaying(true);
    setRestartCount(count => count + 1);
  }

  const index = grid.cells.findIndex(cell => cell.id === selected);
  const cell = grid.cells[index];
  const biology: ModelCell | undefined = displayedCells?.[index];
  const localMass = biology && (current ? sampleAt(current, index, day) : biology.initial);
  const initialMass = useMemo(() => preview.cells?.reduce((sum, member) => sum + member.initial, 0), [preview.cells]);
  const total = current?.totals[day] ?? initialMass;
  const hasGradient = isGradient(parameters.distribution);
  const layers = domain.profile && configuration !== 'E' ? domain.profile.candidate.layers : undefined;
  const villageStatuses = domain.profile?.candidate.fishingDomain?.villages;
  const selectedParts = graph?.nodes.filter(node => node.cellId === selected);
  const shapes = useMemo(() => {
    const byCell = new Map<string, Position[][][]>();
    for (const part of graph?.nodes ?? []) {
      const polygons = byCell.get(part.cellId) ?? [];
      polygons.push(...(part.geometry.type === 'Polygon' ? [part.geometry.coordinates] : part.geometry.coordinates));
      byCell.set(part.cellId, polygons);
    }
    return grid.cells.map(member => {
      const polygons = byCell.get(member.id);
      return { id: member.id, corners: cellCorners(grid, member),
        ...(polygons && { geometry: { type: 'MultiPolygon' as const, coordinates: polygons } }) };
    });
  }, [graph, grid]);
  const links = useMemo(() => {
    if (!showLinks || !graph) return undefined;
    const positions = new Map(graph.nodes.map(node => [node.id, node.labelPoint]));
    return graph.edges.map(edge => [positions.get(edge.a)!, positions.get(edge.b)!]);
  }, [graph, showLinks]);
  const mapLayers: AtlasMapLayers = {
    frame: showCut ? hydro.geometry : domain.water, water: domain.water, grid: showGrid ? grid.gridLines : undefined,
    removed: showCut ? domain.removed : undefined, cut: showCut ? domain.cut : undefined,
    mask: showCut ? domain.mask : undefined, clipAreasToWater: configuration === 'HP_PLUS',
    cells: shapes, waterParts: showParts ? graph?.nodes : undefined, waterLinks: links,
    density: displayedCells && shapes.map((shape, i) => {
      const member = displayedCells[i]!;
      const mass = current ? sampleAt(current, i, day) : member.initial;
      return { ...shape, fill: fill(mass / member.capacity), kgM2: mass / grid.cells[i]!.waterAreaM2 };
    }),
    points: shownThemes.includes('villages') ? (layers?.villages ?? []).map(village => ({
      id: village.id, coordinates: village.geometry.coordinates, label: village.properties.name ?? 'Village sans nom renseigné',
      outside: configuration === 'HP_PLUS' && villageStatuses?.find(status => status.id === village.id)?.insideWater === false,
    })) : [],
    villageNames: shownThemes.includes('villages'),
    areas: [
      ...((shownThemes.includes('zoneExclusionPeche') && layers?.zoneExclusionPeche) || []).map(zone =>
        ({ id: zone.id, geometry: zone.geometry, kind: 'reserve' as const, label: 'Réserve candidate' })),
      ...((shownThemes.includes('tipha_theoric') && layers?.tipha_theoric) || []).map(zone =>
        ({ id: zone.id, geometry: zone.geometry, kind: 'typha' as const, label: 'Typha théorique' })),
    ],
    legend: ['Rapport biomasse / capacité (B/K)', showCut && 'Ocre · eau exclue au sud',
      showLinks && 'Liens · interfaces aquatiques', ...themes.filter(([key]) => shownThemes.includes(key)).map(([, label]) => label)]
      .filter(Boolean).join(' · '),
  };

  function reset() {
    controller.current?.abort();
    controller.current = undefined;
    setDay(0);
    setPlaying(false);
    setResult({});
  }

  function edit(next: Partial<Parameters>) {
    controller.current?.abort();
    controller.current = undefined;
    setPlaying(false);
    setResult(({ current, comparison }) => ({ current, comparison }));
    setParameters({ ...parameters, ...next });
  }

  function exportModel() {
    try {
      const batches = guiersLogisticPlan(grid, parameters, sampling);
      const blob = new Blob([JSON.stringify({ identity, parameters, batches }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'guiers-' + configuration.toLowerCase() + '-' + grid.resolutionM + '-devs.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setResult(value => ({ ...value, error: errorText(cause) })); }
  }

  async function simulate(target: 'current' | 'comparison') {
    if (controller.current || !preview.cells || (target === 'comparison' && stale)) return;
    const abort = new AbortController();
    controller.current = abort;
    setPlaying(false);
    setResult(value => ({ ...value, running: target, error: undefined }));
    const inputs = target === 'current' ? parameters : { ...parameters, distribution: 'density' as const };
    try {
      const data: GuiersLogisticResult = domain.profile ? await localGuiersJson('run',
        AbortSignal.any([abort.signal, AbortSignal.timeout(120000)]),
        { configuration, resolution: grid.resolutionM, sha: domain.profile.sha, parameters: inputs }) :
        await runGuiersLogistic(grid, identity, inputs, batch => runLakeBatch(batch, abort.signal), sampling);
      if (abort.signal.aborted) return;
      if (data.identity !== identity || data.parameters.days !== inputs.days || data.cells.length !== grid.cells.length ||
        data.cells.some((series, i) => series.id !== grid.cells[i]!.id || series.samples.length !== inputs.days + 1 ||
          series.samples.some((sample, day) => sample.time !== day)))
        throw new Error('Les observations natives ne correspondent pas au maillage actif.');
      const run = aggregate(data);
      setResult(value => target === 'current' ? { current: run } : { current: value.current, comparison: run });
      if (target === 'current') setDay(inputs.days);
    } catch (cause) {
      if (!abort.signal.aborted) setResult(value => ({ ...value, running: undefined, error: errorText(cause) }));
    } finally {
      if (controller.current === abort) controller.current = undefined;
    }
  }

  return <>
    <section className={styles.card} aria-labelledby="guiers-ecology-heading">
      <h2 id="guiers-ecology-heading">Configuration écologique</h2>
      <div className={styles.fields}>
        <label>Distribution initiale<select value={parameters.distribution}
          onChange={event => edit({ distribution: event.target.value as GuiersDistribution })}>
          {guiersDistributions.map(value => <option key={value} value={value}>{distributionLabels[value]}</option>)}
        </select></label>
        {([
          ['initialKgM2', 'Densité initiale moyenne (kg/km²)', 0, undefined, 'any', 1e6],
          ['capacityKgM2', 'Capacité de charge (kg/km²)', 0, undefined, 'any', 1e6],
          ['growthPerDay', 'Taux de croissance (j⁻¹)', 0, undefined, 'any', 1],
          ['days', 'Horizon de simulation (jours)', 1, 365, 1, 1],
        ] as const).map(([key, label, min, max, step, scale]) => <label key={key}>{label}
          <input type="number" min={min} max={max} step={step} value={Number.isFinite(parameters[key]) ? parameters[key] * scale : ''}
            onChange={event => edit({ [key]: event.target.valueAsNumber / scale })} />
        </label>)}
        {hasGradient && <label>Intensité du gradient <output>{format.format(parameters.intensity)}</output>
          <input aria-label="Intensité du gradient" type="range" min="0" max="0.6" step="0.01" value={parameters.intensity}
            onChange={event => edit({ intensity: event.target.valueAsNumber })} />
        </label>}
      </div>
      <p>{parameters.distribution === 'biomass' ? 'La biomasse totale est répartie également entre les cellules. Les petites surfaces peuvent dépasser leur capacité locale.' :
        parameters.distribution === 'ratio' ? 'Toutes les cellules démarrent au même rapport B/K. Avec une capacité par km² constante, la densité est aussi uniforme.' :
        hasGradient ? 'Gradient biologique expérimental non calibré · biomasse initiale totale conservée.' :
        'La densité est uniforme. La biomasse initiale et la capacité locale sont proportionnelles à la surface en eau.'}</p>
      {preview.error && <p className={styles.notice} role="alert">{preview.error}</p>}
      <div className={styles.actions}>
        <button className="primary" disabled={!preview.cells || !!result.running} onClick={() => void simulate('current')}>
          <Play size={16} aria-hidden="true" /> Lancer la simulation native
        </button>
        {(current || result.running) && <button onClick={reset}>Réinitialiser la simulation</button>}
        <span role="status">{result.running ? 'Calcul natif en cours…' : current ? 'Simulation native terminée' : 'Distribution initiale'}</span>
      </div>
      {result.error && <p className={styles.notice} role="alert">{result.error}{current && ' Le dernier résultat valide reste affiché.'}</p>}
      {stale && <p role="status">Résultat précédent sur {horizon} jours. Relancez la simulation pour appliquer la configuration modifiée.</p>}
    </section>

    <div className={styles.workspace}>
      <section className={styles.card} aria-labelledby="guiers-map-heading">
        <h2 id="guiers-map-heading">Carte de biomasse</h2>
        <p>{configurationLabel(configuration, domain.profile?.synthetic)} ·
          {' '}{format.format(grid.resolutionM)} m · {area.format(grid.areaM2 / 1e6)} km² en eau.</p>
        <div className={styles.actions} role="group" aria-label="Couches géographiques">
          <label><input type="checkbox" checked={showGrid} onChange={event => setShowGrid(event.target.checked)} /> Grille métrique</label>
          {domain.removed && <label><input type="checkbox" checked={showCut} onChange={event => setShowCut(event.target.checked)} /> Coupe sud</label>}
          {graphQuery && <>
            <label><input type="checkbox" checked={showParts} disabled={!graph} onChange={event => setShowParts(event.target.checked)} /> Parties aquatiques</label>
            <label><input type="checkbox" checked={showLinks} disabled={!graph} onChange={event => setShowLinks(event.target.checked)} /> Voisinage</label>
          </>}
          {themes.map(([key, label]) => layers?.[key] && <label key={key}>
            <input type="checkbox" checked={shownThemes.includes(key)} onChange={event => setShownThemes(previous =>
              event.target.checked ? [...previous, key] : previous.filter(value => value !== key))} /> {label}
          </label>)}
        </div>
        {graphError && <p role="status">{graphError}</p>}
        <div className={styles.map} data-domain={identity} data-configuration={configuration} data-resolution={grid.resolutionM}>
          <GeoAtlasMap key={String(showCut)} features={noFeatures} selected={selected} onSelect={setSelected} layers={mapLayers} />
        </div>
        <ul className={styles.legend} aria-label="Échelle du rapport biomasse sur capacité">
          {[0, 0.5, 1, 1.1].map(value => <li key={value}><i style={{ background: fill(value) }} />
            {value > 1 ? '> 100 %' : ratioFormat.format(value)}</li>)}
        </ul>
        {horizon !== undefined ? <PlaybackControls label="Lecture temporelle de la croissance" end={horizon}
          dates={observationDates(0, horizon, 1)} speed={speed} nominal={1} minutesPerUnit={4800} onSpeed={setSpeed}
          play="Lire" beginLabel="Remettre au jour 0" toolbarClassName={styles.actions}
          clock={{ day, playing, seek, restart, toggle: () => {
            if (!playing && day === horizon) restart();
            else setPlaying(!playing);
          } }}>
          <label className={styles.scrubber}>Jour de simulation <input aria-label="Jour de simulation" type="range" min="0"
            max={horizon} value={day} onChange={event => seek(event.target.valueAsNumber)} /></label>
          <output data-day={day}>Jour {day} / {horizon}</output>
        </PlaybackControls> : <label className={styles.scrubber}>Jour de simulation
          <input type="range" min={0} max={1} value={0} disabled />
        </label>}
      </section>

      <section className={styles.card} aria-labelledby="guiers-results-heading">
        <h2 id="guiers-results-heading">Résultats scientifiques</h2>
        <dl className={styles.metrics}>
          <div><dt>Biomasse totale</dt><dd data-total-biomass={total}>{total === undefined ? '—' : format.format(total) + ' kg'}</dd></div>
          <div><dt>Densité moyenne</dt><dd>{total === undefined ? '—' : format.format(total * 1e6 / grid.areaM2) + ' kg/km²'}</dd></div>
        </dl>
        <label className={styles.cellPicker}>Cellule active<select value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">Choisir une cellule sur la carte</option>
          {grid.cells.map(member => <option key={member.id}>{member.id}</option>)}
        </select></label>
        {cell && <section className={styles.cell} aria-label="Détails de la cellule" data-cell={cell.id}>
          <h3>{cell.id}</h3>
          <p data-water-m2={cell.waterAreaM2}>{format.format(cell.waterAreaM2)} m² d’eau · {ratioFormat.format(cell.waterFraction)} de la cellule.</p>
          {biology && localMass !== undefined && <dl className={styles.metrics}>
            <div><dt>Biomasse locale</dt><dd data-local-biomass={localMass}>{format.format(localMass)} kg</dd></div>
            <div><dt>Densité locale</dt><dd>{format.format(localMass * 1e6 / cell.waterAreaM2)} kg/km²</dd></div>
            <div><dt>Biomasse initiale</dt><dd>{format.format(biology.initial)} kg</dd></div>
            <div><dt>Capacité locale</dt><dd>{format.format(biology.capacity)} kg</dd></div>
            <div><dt>B/K</dt><dd>{ratioFormat.format(localMass / biology.capacity)}</dd></div>
          </dl>}
          <p>{cell.waterComponentCount} partie(s) aquatique(s).</p>
          {cell.candidateProtectedFraction !== null && <p>Réserves candidates · {ratioFormat.format(cell.candidateProtectedFraction)} de l’eau.</p>}
          {cell.theoreticalTyphaFraction !== null && <p>Typha théorique · {ratioFormat.format(cell.theoreticalTyphaFraction)} de l’eau.</p>}
          {selectedParts && <details><summary>Parties et connexions aquatiques</summary>
            <ul>{selectedParts.map(part => <li key={part.id}>{part.id} · {format.format(part.waterAreaM2)} m² ·
              {' '}{part.neighbors.join(', ') || 'aucun voisin'}</li>)}</ul>
          </details>}
        </section>}
        {graph && <p data-water-parts={graph.nodes.length} data-water-edges={graph.edges.length}>
          {graph.version} · {format.format(graph.nodes.length)} parties · {format.format(graph.edges.length)} interfaces.
        </p>}
        {current && <div className={styles.series}>
          <LogisticTrajectoryPlot label="Trajectoire de biomasse totale" start={0} end={current.data.parameters.days} time={day}
            tokenMass="kg" tokenTime="j" series={[current, ...(comparison ? [comparison] : [])].map((run, i) => ({
              name: distributionLabels[run.data.parameters.distribution ?? 'density'], current: run.totals[day],
              points: run.totals.map((value, time) => ({ time, value })), color: i === 0 ? '#17655e' : '#9d4a16',
              dash: i === 0 ? 'solid' : 'dash',
            }))} />
          {cell && <LogisticTrajectoryPlot label="Trajectoire de biomasse locale" start={0} end={current.data.parameters.days} time={day}
            tokenMass="kg" tokenTime="j" series={[{ name: cell.id, current: localMass, points: current.data.cells[index]!.samples,
              color: '#17655e', dash: 'solid' }]} />}
          {comparison ? <p data-comparison-total={comparison.totals[day]}>Densité uniforme au jour {day} ·
            {' '}{format.format(comparison.totals[day]!)} kg (courbe en tirets).</p> :
            parameters.distribution !== 'density' && <button disabled={!!result.running || stale} onClick={() => void simulate('comparison')}>
              Comparer à la densité uniforme
            </button>}
        </div>}
        <details className={styles.provenance}>
          <summary>Modèle natif DEVS/QSS3</summary>
          <p>{grid.cells.length} populations autonomes · Irritator {catalog.engineVersion} · observation quotidienne.
            {' '}dB/dt = rB(1 − B/K), avec K = capacité surfacique × surface en eau. Frontière fermée.</p>
          <button disabled={!preview.cells} onClick={exportModel}>Exporter les lots DEVS</button>
        </details>
      </section>
    </div>
  </>;
}
