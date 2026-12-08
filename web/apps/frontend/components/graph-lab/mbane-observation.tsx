import { useEffect, useState, type ReactNode } from 'react';
import styles from './mbane-workshop.module.css';

const panelIds = ['options', 'assignments', 'fleet-model', 'spatial', 'generation', 'calendar', 'validation',
  'suggestions', 'quotas', 'fleet-table', 'map-selection', 'boat-diagnostics', 'boat-program', 'science', 'pressure', 'interventions'] as const;
export type MbanePanelId = typeof panelIds[number];
type Preferences = { mapOnly: boolean; interactiveMapOnly: boolean; afterRun: boolean; panels: Partial<Record<MbanePanelId, boolean>> };
const storageKey = 'irritator:mbane:observation:v1';
const defaults: Preferences = { mapOnly: false, interactiveMapOnly: false, afterRun: false, panels: {} };

export function useMbaneObservation() {
  const [preferences, setPreferences] = useState(defaults);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Partial<Preferences> | null;
      if (saved && typeof saved === 'object') setPreferences({ ...defaults, ...saved, panels: saved.panels ?? {} });
    } catch { /* Preferences are optional when storage is unavailable. */ }
  }, []);
  function update(next: Partial<Preferences>) {
    const value = { ...preferences, ...next };
    setPreferences(value);
    try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Keep the in-memory preferences. */ }
  }
  return { ...preferences, update,
    panel: (id: MbanePanelId, open: boolean) => update({ panels: { ...preferences.panels, [id]: open } }),
    all: (open: boolean) => update({ panels: Object.fromEntries(panelIds.map(id => [id, open])) }),
  };
}

export function MbanePanel({ id, title, open, toggle, children, className }: {
  id: MbanePanelId; title: string; open: boolean; toggle: (id: MbanePanelId, open: boolean) => void;
  children: ReactNode; className?: string;
}) {
  return <section id={`mbane-${id}`} className={`${styles.panel} ${styles.disclosure} ${className ?? ''}`}>
    <h2><button type="button" aria-expanded={open} aria-controls={`mbane-${id}-body`} onClick={() => toggle(id, !open)}>
      <span aria-hidden="true">{open ? '▾' : '▸'}</span> {title}
    </button></h2>
    <div id={`mbane-${id}-body`} hidden={!open}>{children}</div>
  </section>;
}
