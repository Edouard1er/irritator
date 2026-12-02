import { useMemo, useState } from 'react';
import { genericGraphLimits, type GenericGraph, type GenericPopulation } from '../../../../packages/contracts/graph-generic.js';
import { genericTopology } from '@/lib/graph-lab/generic';
import type { GenericSelection } from './generic-workspace';
import { Network } from './network';
import styles from './graph-lab.module.css';

const populationFields = [
  { key: 'initialBiomassKg', label: 'B₀ (kg)', min: 0, max: 1_000_000 },
  { key: 'areaKm2', label: 'A (km²)', min: 0.01, max: 10_000 },
  { key: 'growthPerDay', label: 'r (j⁻¹)', min: 0, max: 10 },
  { key: 'capacityDensityKgKm2', label: 'κ (kg/km²)', min: 0.01, max: 100_000 },
] as const;

function Numeric({ label, value, min, max, step = 'any', onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number | 'any';
  onChange: (value: number) => void;
}) {
  return <input className={styles.numberField} type="number" aria-label={label} aria-invalid={!Number.isFinite(value) || value < min || value > max}
    value={Number.isFinite(value) ? value : ''} min={min} max={max} step={step}
    onChange={event => onChange(event.currentTarget.valueAsNumber)} />;
}

type EditorProps = {
  draft: GenericGraph;
  selection: GenericSelection;
  onSelect: (value: GenericSelection) => void;
  onChange: (value: GenericGraph) => void;
  onPopulation: (id: string, values: Partial<GenericPopulation>) => void;
  onAddPopulation: () => void;
  onAddEdge: (source: string, target: string) => void;
  onRemovePopulation: (id: string) => void;
  onRemoveEdge: (id: string) => void;
  idPrefix: string;
};

export function GenericEditor({ draft, selection, onSelect, onChange, onPopulation,
  onAddPopulation, onAddEdge, onRemovePopulation, onRemoveEdge, idPrefix }: EditorProps) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [deleteId, setDeleteId] = useState<string>();
  const [showFlows, setShowFlows] = useState(true);
  const { simulation, populations, edges } = draft;
  const cellIndex = selection.kind === 'population' ? populations.findIndex(cell => cell.id === selection.id) : -1;
  const node = populations[cellIndex];
  const edge = selection.kind === 'edge' ? edges.find(link => link.id === selection.id) : undefined;
  const source = populations.some(cell => cell.id === from) ? from : populations[0]?.id;
  const target = populations.some(cell => cell.id === to && cell.id !== source) ? to :
    populations.find(cell => cell.id !== source)?.id;
  const duplicate = edges.some(link => (source === link.sourceId && target === link.targetId) ||
    (source === link.targetId && target === link.sourceId));
  const incidents = node ? edges.filter(link => link.sourceId === node.id || link.targetId === node.id).length : 0;

  const preview = useMemo(() => {
    if (!draft.populations.length) return;
    const within = (value: number, min: number, max: number, fallback: number) =>
      Number.isFinite(value) && value >= min && value <= max ? value : fallback;
    const topology = genericTopology({
      ...draft,
      simulation: { ...draft.simulation, quantumKg: within(draft.simulation.quantumKg, 0.000001, 10_000, 0.001) },
      populations: draft.populations.map(cell => ({ ...cell,
        initialBiomassKg: within(cell.initialBiomassKg, 0, 1_000_000, 0),
        areaKm2: within(cell.areaKm2, 0.01, 10_000, 1),
        capacityDensityKgKm2: within(cell.capacityDensityKgKm2, 0.01, 100_000, 100),
        position: { x: within(cell.position.x, 0, 660, 330), y: within(cell.position.y, 0, 450, 225) },
      })),
      edges: draft.edges.map(link => ({ ...link, conductanceKm2PerDay: within(link.conductanceKm2PerDay, 0, 100, 0) })),
    });
    const densityKgKm2 = topology.populations.map(cell => cell.initialBiomassKg / cell.areaKm2);
    const exchangeKgPerDay = topology.exchanges.map(link =>
      link.conductanceKm2PerDay * (densityKgKm2[link.source]! - densityKgKm2[link.target]!));
    return { topology, frame: { densityKgKm2, exchangeKgPerDay } };
  }, [draft]);

  function select(next: GenericSelection) {
    setDeleteId(undefined);
    onSelect(next);
  }

  const populationInput = (cell: GenericPopulation, field: typeof populationFields[number]) =>
    <Numeric label={cell.id + ' ' + field.label} min={field.min} max={field.max} value={cell[field.key]}
      onChange={value => onPopulation(cell.id, { [field.key]: value })} />;
  const positionInput = (cell: GenericPopulation, coordinate: 'x' | 'y') =>
    <Numeric label={cell.id + ' ' + coordinate.toUpperCase()} min={0} max={coordinate === 'x' ? 660 : 450}
      value={cell.position[coordinate]} onChange={value => onPopulation(cell.id, { position: { ...cell.position, [coordinate]: value } })} />;
  const conductanceInput = (id: string, conductance: number) =>
    <Numeric label={id + ' G (km²/j)'} value={conductance} min={0} max={100}
      onChange={value => onChange({ ...draft, edges: edges.map(link =>
        link.id === id ? { ...link, conductanceKm2PerDay: value } : link) })} />;

  return <>
    <section className={styles.panel} aria-label="Modifier la topologie">
      <div className={styles.toolbar}>
        <button type="button" disabled={populations.length >= genericGraphLimits.populations}
          onClick={() => { setDeleteId(undefined); onAddPopulation(); }}>Ajouter une population</button>
        <label>Première population <select value={source ?? ''} disabled={populations.length < 2}
          onChange={event => setFrom(event.currentTarget.value)}>
          {populations.map(cell => <option key={cell.id}>{cell.id}</option>)}
        </select></label>
        <label>Seconde population <select value={target ?? ''} disabled={populations.length < 2}
          onChange={event => setTo(event.currentTarget.value)}>
          {populations.filter(cell => cell.id !== source).map(cell => <option key={cell.id}>{cell.id}</option>)}
        </select></label>
        <button type="button" disabled={!source || !target || duplicate || edges.length >= genericGraphLimits.edges}
          onClick={() => { if (source && target) { setDeleteId(undefined); onAddEdge(source, target); } }}>
          Ajouter la connexion
        </button>
      </div>
      {duplicate && <small>Ces populations sont déjà reliées.</small>}
    </section>
    {preview && <div className={styles.layout}>
      <Network {...preview} selected={cellIndex} selectedEdge={edge?.id} phase={0}
        onSelect={index => select({ kind: 'population', id: populations[index]!.id })}
        onSelectEdge={id => select({ kind: 'edge', id })} showFlows={showFlows} onToggleFlows={setShowFlows}
        onMove={(id, position) => onPopulation(id, { position })} idPrefix={idPrefix} initial />
      <aside className={styles.panel} id={idPrefix + '-population'} aria-label="Paramètres de la sélection">
        {node ? <>
          <h2>Population {node.id}</h2>
          <div className={styles.fields}>
            {populationFields.map(field => <label key={field.key}>{field.label}{populationInput(node, field)}</label>)}
            <div className={styles.genericCoordinates}>
              <label>X graphique{positionInput(node, 'x')}</label>
              <label>Y graphique{positionInput(node, 'y')}</label>
            </div>
          </div>
          {deleteId === node.id && incidents > 0 ? <div className={styles.genericDelete} role="group" aria-label="Confirmer la suppression">
            <p>Supprimer {node.id} et {incidents} connexion(s) incidente(s) ?</p>
            <div className={styles.toolbar}>
              <button type="button" onClick={() => { onRemovePopulation(node.id); setDeleteId(undefined); }}>Confirmer la suppression</button>
              <button type="button" onClick={() => setDeleteId(undefined)}>Garder la population</button>
            </div>
          </div> : <button className={styles.genericDelete} type="button"
            onClick={() => incidents ? setDeleteId(node.id) : onRemovePopulation(node.id)}>Supprimer la population</button>}
        </> : edge ? <>
          <h2>Connexion {edge.id}</h2>
          <p>{edge.sourceId} → {edge.targetId}</p>
          <div className={styles.fields}><label>G (km²/j){conductanceInput(edge.id, edge.conductanceKm2PerDay)}</label></div>
          <button className={styles.genericDelete} type="button" onClick={() => onRemoveEdge(edge.id)}>Supprimer la connexion</button>
        </> : <p>Sélectionnez une population ou une connexion.</p>}
      </aside>
    </div>}
    <details className={styles.panel}>
      <summary>Édition tabulaire</summary>
      <div className={styles.tableScroll}>
        <table className={styles.parameterTable}>
          <caption>Populations</caption>
          <thead><tr><th scope="col">ID</th>{populationFields.map(field => <th scope="col" key={field.key}>{field.label}</th>)}
            <th scope="col">X</th><th scope="col">Y</th></tr></thead>
          <tbody>{populations.map(cell => <tr key={cell.id}>
            <th scope="row"><button type="button" onClick={() => select({ kind: 'population', id: cell.id })}>{cell.id}</button></th>
            {populationFields.map(field => <td key={field.key}>{populationInput(cell, field)}</td>)}
            <td>{positionInput(cell, 'x')}</td><td>{positionInput(cell, 'y')}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className={styles.tableScroll}>
        <table className={styles.parameterTable}>
          <caption>Connexions</caption>
          <thead><tr><th scope="col">ID</th><th scope="col">Origine</th><th scope="col">Destination</th><th scope="col">G (km²/j)</th></tr></thead>
          <tbody>{edges.map(link => <tr key={link.id}>
            <th scope="row"><button type="button" onClick={() => select({ kind: 'edge', id: link.id })}>{link.id}</button></th>
            <td>{link.sourceId}</td><td>{link.targetId}</td><td>{conductanceInput(link.id, link.conductanceKm2PerDay)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>
    <section className={styles.panel}>
      <h2>Paramètres de simulation</h2>
      <div className={styles.settings}>
        <label>Horizon (j)<Numeric label="Horizon (j)" min={1} max={1000} step={1} value={simulation.endDay}
          onChange={endDay => onChange({ ...draft, simulation: { ...simulation, endDay } })} /></label>
        <label>Quantum (kg)<Numeric label="Quantum (kg)" min={0.000001} max={10_000} value={simulation.quantumKg}
          onChange={quantumKg => onChange({ ...draft, simulation: { ...simulation, quantumKg } })} /></label>
        <label>Pas restitué (j)<select value={simulation.sampleStepDay}
          onChange={event => onChange({ ...draft, simulation: { ...simulation,
            sampleStepDay: Number(event.currentTarget.value) as GenericGraph['simulation']['sampleStepDay'] } })}>
          <option value={0.1}>0,1</option><option value={0.5}>0,5</option><option value={1}>1</option>
        </select></label>
        <label>Observations<select value={draft.observationProfile}
          onChange={event => onChange({ ...draft, observationProfile: event.currentTarget.value as GenericGraph['observationProfile'] })}>
          <option value="complete">Complet</option><option value="biomass">Biomasse</option>
        </select></label>
      </div>
    </section>
  </>;
}
