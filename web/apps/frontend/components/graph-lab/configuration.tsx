import { graph6dBounds, graph6dFrameCount, graph6dSampleSteps, parseGraph6dConfiguration,
  type Graph6dConfiguration, type Graph6dPopulationParameters, type Graph6dSampleStep } from '../../../../packages/contracts/graph6d.js';
import { configuredTopology, initialConfiguration } from '@/lib/graph-lab/native';
import type { GraphFrame, ScenarioId } from '@/lib/graph-lab/reference';
import { Network } from './network';
import { formatParameter } from './readings';
import styles from './graph-lab.module.css';

type PopulationField = Exclude<keyof Graph6dPopulationParameters, 'id'>;
type DraftPopulation = { id: Graph6dPopulationParameters['id'] } & Record<PopulationField, string>;
type DraftEdge = { id: Graph6dConfiguration['edges'][number]['id']; conductanceKm2PerDay: string };
export type Draft = {
  scenario: ScenarioId;
  simulation: { endDay: string; quantumKg: string; sampleStepDay: Graph6dSampleStep };
  populations: DraftPopulation[];
  edges: DraftEdge[];
};
export type Selection = { kind: 'population'; index: number } | { kind: 'edge'; id: string };

const fields = {
  initialBiomassKg: 'B₀ (kg)',
  areaKm2: 'A (km²)',
  growthPerDay: 'r (j⁻¹)',
  capacityDensityKgKm2: 'κ (kg/km²)',
};
const populationFields = Object.keys(fields) as PopulationField[];

export function initialDraft(scenario: ScenarioId): Draft {
  const { simulation, populations, edges } = initialConfiguration(scenario);
  return {
    scenario,
    simulation: { ...simulation, endDay: String(simulation.endDay), quantumKg: String(simulation.quantumKg) },
    populations: populations.map(({ id, initialBiomassKg, areaKm2, growthPerDay, capacityDensityKgKm2 }) =>
      ({ id, initialBiomassKg: String(initialBiomassKg), areaKm2: String(areaKm2),
        growthPerDay: String(growthPerDay), capacityDensityKgKm2: String(capacityDensityKgKm2) })),
    edges: edges.map(({ id, conductanceKm2PerDay }) => ({ id, conductanceKm2PerDay: String(conductanceKm2PerDay) })),
  };
}

const numeric = (value: string) => value.trim() === '' ? NaN : Number(value);

export function validateDraft(draft: Draft): { configuration: Graph6dConfiguration; message?: never } |
  { configuration?: never; message: string } {
  try {
    const { scenario, simulation, populations, edges } = draft;
    return { configuration: parseGraph6dConfiguration({
      schemaVersion: 2, scenario,
      simulation: { ...simulation, endDay: numeric(simulation.endDay), quantumKg: numeric(simulation.quantumKg) },
      populations: populations.map(({ id, initialBiomassKg, areaKm2, growthPerDay, capacityDensityKgKm2 }) =>
        ({ id, initialBiomassKg: numeric(initialBiomassKg), areaKm2: numeric(areaKm2),
          growthPerDay: numeric(growthPerDay), capacityDensityKgKm2: numeric(capacityDensityKgKm2) })),
      edges: edges.map(({ id, conductanceKm2PerDay }) => ({ id, conductanceKm2PerDay: numeric(conductanceKm2PerDay) })),
    }) };
  } catch (error) {
    return { message: (error as Error).message };
  }
}

function NumberField({ name, label, value, onChange, disabled }: {
  name: keyof typeof graph6dBounds;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [min, max] = graph6dBounds[name];
  return <input className={styles.numberField} type="number" aria-label={label} min={min} max={max}
    step={name === 'endDay' ? 1 : 'any'} value={value} disabled={disabled}
    onChange={event => onChange(event.currentTarget.value)} />;
}

function preview(configuration: Graph6dConfiguration) {
  const topology = configuredTopology(configuration);
  const biomassKg = topology.populations.map(node => node.initialBiomassKg);
  const densityKgKm2 = topology.populations.map(node => node.initialBiomassKg / node.areaKm2);
  const totalKg = biomassKg.reduce((total, value) => total + value, 0);
  const capacityKg = topology.populations.map(node => node.areaKm2 * node.capacityDensityKgKm2);
  const diffusionKgPerDay = biomassKg.map(() => 0);
  const exchangeKgPerDay = topology.exchanges.map(({ source, target, conductanceKm2PerDay }) => {
    const flux = conductanceKm2PerDay * (densityKgKm2[source]! - densityKgKm2[target]!);
    diffusionKgPerDay[source]! -= flux;
    diffusionKgPerDay[target]! += flux;
    return flux;
  });
  const frame: GraphFrame = {
    day: 0, biomassKg, densityKgKm2, capacityKg, totalKg, meanDensityKgKm2: totalKg / topology.areaKm2,
    exchangeKgPerDay, diffusionKgPerDay, diffusionBalanceKgPerDay: 0,
    growthKgPerDay: topology.populations.map((node, index) =>
      node.growthPerDay! * node.initialBiomassKg * (1 - node.initialBiomassKg / capacityKg[index]!)),
  };
  return { topology, frame };
}

export function ConfigurationView({ draft, configuration, selected, onSelect, onChange, onRestore, showFlows, onToggleFlows }: {
  draft: Draft;
  configuration?: Graph6dConfiguration;
  selected: Selection;
  onSelect: (selection: Selection) => void;
  onChange: (draft: Draft) => void;
  onRestore: () => void;
  showFlows: boolean;
  onToggleFlows: (checked: boolean) => void;
}) {
  const initial = configuration && preview(configuration);
  const isPure = draft.scenario === 'pure';
  const selectedPopulation = selected.kind === 'population' ? draft.populations[selected.index] : undefined;
  const selectedEdge = selected.kind === 'edge' ? draft.edges.find(edge => edge.id === selected.id) : undefined;
  const simulation = draft.simulation;
  const updateSimulation = (settings: Partial<Draft['simulation']>) =>
    onChange({ ...draft, simulation: { ...simulation, ...settings } });
  const populationInput = (cell: DraftPopulation, field: PopulationField) =>
    <NumberField name={field} label={cell.id + ' ' + fields[field]} value={cell[field]}
      disabled={isPure && field === 'growthPerDay'}
      onChange={value => onChange({ ...draft, populations: draft.populations.map(node =>
        node.id === cell.id ? { ...node, [field]: value } : node) })} />;
  const edgeInput = (edge: DraftEdge) =>
    <NumberField name="conductanceKm2PerDay" label={edge.id + ' G (km²/j)'} value={edge.conductanceKm2PerDay}
      onChange={value => onChange({ ...draft, edges: draft.edges.map(link =>
        link.id === edge.id ? { ...link, conductanceKm2PerDay: value } : link) })} />;
  return <>
    <section className={styles.panel} aria-labelledby="graph-settings">
      <div className={styles.spread}>
        <h2 id="graph-settings">Paramètres de simulation</h2>
        <button type="button" onClick={onRestore}>Restaurer les paramètres du scénario</button>
      </div>
      <div className={styles.settings}>
        <label>Horizon (j)
          <NumberField name="endDay" label="Horizon (j)" value={simulation.endDay} onChange={endDay => updateSimulation({ endDay })} />
        </label>
        <label>Quantum global (kg)
          <NumberField name="quantumKg" label="Quantum global (kg)" value={simulation.quantumKg} onChange={quantumKg => updateSimulation({ quantumKg })} />
        </label>
        <label>Pas de restitution (j)
          <select value={simulation.sampleStepDay} onChange={event => updateSimulation({ sampleStepDay: Number(event.currentTarget.value) as Graph6dSampleStep })}>
            {graph6dSampleSteps.map(step => <option key={step} value={step}>{formatParameter(step)}</option>)}
          </select>
        </label>
      </div>
      <p className={styles.note}>Départ à 0 j · Observation native à 0,01 j
        {configuration && <> · {formatParameter(graph6dFrameCount(configuration.simulation.endDay, configuration.simulation.sampleStepDay))} instants restitués</>}
        {isPure && <> · r = 0 pour toutes les populations</>}
      </p>
    </section>
    {initial && <dl className={styles.stats} aria-label="Conditions initiales">
      {[
        ['Surface totale', formatParameter(initial.topology.areaKm2) + ' km²'],
        ['Biomasse totale initiale', formatParameter(initial.frame.totalKg) + ' kg'],
        ['Densité moyenne initiale', formatParameter(initial.frame.meanDensityKgKm2) + ' kg/km²'],
      ].map(([label, value]) => <div className={styles.stat} key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
    <div className={styles.layout}>
      {initial ? <Network topology={initial.topology} frame={initial.frame} phase={0} showFlows={showFlows} onToggleFlows={onToggleFlows}
        selected={selected.kind === 'population' ? selected.index : -1} onSelect={index => onSelect({ kind: 'population', index })}
        selectedEdge={selectedEdge?.id} onSelectEdge={id => onSelect({ kind: 'edge', id })} /> :
        <p className={styles.panel}>Corrigez la configuration pour visualiser les conditions initiales.</p>}
      <aside className={styles.panel} id="graph-population" aria-labelledby="graph-population-title">
        {selectedPopulation && <>
          <h2 id="graph-population-title">Paramètres de {selectedPopulation.id}</h2>
          <div className={styles.fields}>
            {populationFields.map(field => <label key={field}>{fields[field]}{populationInput(selectedPopulation, field)}</label>)}
          </div>
          {initial && selected.kind === 'population' && <dl className={styles.detail}>
            <div className={styles.detailRow}><dt>Densité initiale</dt><dd>{formatParameter(initial.frame.densityKgKm2[selected.index]!)} kg/km²</dd></div>
            <div className={styles.detailRow}><dt>Capacité K</dt><dd>{formatParameter(initial.frame.capacityKg![selected.index]!)} kg</dd></div>
            <div className={styles.detailRow}><dt>Gain de densité 1/A</dt><dd>{formatParameter(1 / numeric(selectedPopulation.areaKm2))} km⁻²</dd></div>
          </dl>}
        </>}
        {selectedEdge && <>
          <h2 id="graph-population-title">Paramètres de {selectedEdge.id}</h2>
          <div className={styles.fields}><label>G (km²/j){edgeInput(selectedEdge)}</label></div>
          {initial && <p className={styles.note}>Flux initial orienté · {formatParameter(initial.frame.exchangeKgPerDay[initial.topology.exchanges.find(edge => edge.id === selectedEdge.id)!.index]!)} kg/j</p>}
        </>}
      </aside>
    </div>
    <details className={styles.panel}>
      <summary>Édition tabulaire</summary>
      <div className={styles.tableScroll}>
        <table className={styles.parameterTable}>
          <caption>Populations</caption>
          <thead><tr><th scope="col">Cellule</th>{populationFields.map(field => <th key={field} scope="col">{fields[field]}</th>)}
            <th scope="col">K (kg)</th></tr></thead>
          <tbody>{draft.populations.map((cell, index) => <tr key={cell.id}>
            <th scope="row">{cell.id}</th>
            {populationFields.map(field => <td key={field}>{populationInput(cell, field)}</td>)}
            <td>{initial ? formatParameter(initial.frame.capacityKg![index]!) : '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className={styles.tableScroll}>
        <table className={styles.parameterTable}>
          <caption>Échanges</caption>
          <thead><tr><th scope="col">Arête</th><th scope="col">G (km²/j)</th></tr></thead>
          <tbody>{draft.edges.map(edge => <tr key={edge.id}><th scope="row">{edge.id}</th><td>{edgeInput(edge)}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  </>;
}
