'use client';

import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { adjacentDates, playbackRateLabel, playbackRates } from '@/lib/graph-lab/atelier-time';
import type { usePlayback } from '@/lib/graph-lab/use-playback';
import styles from './graph-lab.module.css';

type Clock = Pick<ReturnType<typeof usePlayback>, 'day' | 'playing' | 'seek' | 'toggle' | 'restart'>;

export function PlaybackControls({ clock, begin = 0, end, dates, navigationDay = clock.day, speed, nominal, historical,
  minutesPerUnit = 1440, onSpeed, label, play = 'Lecture', pause = 'Pause', beginLabel = 'Revenir au début', previous = 'Date précédente',
  following = 'Date suivante', toolbarClassName = styles.toolbar, className, children }: {
  clock: Clock; begin?: number; end: number; dates: readonly number[]; navigationDay?: number;
  speed: number; nominal: number; historical?: readonly number[]; minutesPerUnit?: number; onSpeed: (speed: number) => void;
  label: string; play?: string; pause?: string; beginLabel?: string; previous?: string; following?: string;
  toolbarClassName?: string; className?: string; children?: ReactNode;
}) {
  const helpId = useId();
  const rates = playbackRates(nominal, historical);
  const neighbors = adjacentDates(dates, navigationDay);
  const at = rates.indexOf(speed);
  const start = () => clock.seek(begin);
  const finish = () => clock.seek(end);
  const back = () => { if (neighbors.previous !== undefined) clock.seek(neighbors.previous); };
  const forward = () => { if (neighbors.next !== undefined) clock.seek(neighbors.next); };
  const changeSpeed = (offset: number) => {
    const rate = rates[at + offset];
    if (rate !== undefined) onSpeed(rate);
  };

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    const target = event.target;
    if (!(target instanceof Element) || target.closest('[data-playback]') !== event.currentTarget ||
        target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]') ||
        event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (event.key === ' ' && target.closest('button, a, summary, [role="button"]')) return;
    const shortcuts: Record<string, () => void> = {
      ' ': clock.toggle, arrowleft: back, arrowright: forward, home: start, end: finish,
      s: start, r: clock.restart, '+': () => changeSpeed(1), '-': () => changeSpeed(-1),
    };
    const action = Object.hasOwn(shortcuts, event.key.toLowerCase()) ? shortcuts[event.key.toLowerCase()] : undefined;
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat || ![' ', 'r', 's'].includes(event.key.toLowerCase())) action();
  }

  return <section data-playback tabIndex={0} aria-label={label} aria-describedby={helpId} className={className}
    onKeyDown={keyboard} onClick={event => {
      const target = event.target;
      if (target instanceof Element && !target.closest('button, input, select, textarea, a, label, summary, [contenteditable]'))
        event.currentTarget.focus();
    }}>
    <div role="group" aria-label={label} className={toolbarClassName}>
      <button type="button" aria-label={beginLabel} onClick={start}>Début</button>
      <button type="button" disabled={neighbors.previous === undefined} onClick={back}>{previous}</button>
      <button type="button" className={styles.primary} disabled={end <= begin} onClick={clock.toggle}>{clock.playing ? pause : play}</button>
      <button type="button" disabled={neighbors.next === undefined} onClick={forward}>{following}</button>
      <button type="button" onClick={start}>Arrêt</button>
      <button type="button" aria-label="Aller à la fin" onClick={finish}>Fin</button>
      <button type="button" disabled={end <= begin} onClick={clock.restart}>Recommencer</button>
      <label>Vitesse de lecture <select value={speed} onChange={event => onSpeed(Number(event.currentTarget.value))}>
        {rates.map(rate => <option key={rate} value={rate}>{playbackRateLabel(rate, nominal, minutesPerUnit)}</option>)}
      </select></label>
    </div>
    {children}
    <details className={styles.note}>
      <summary>Raccourcis clavier</summary>
      <span id={helpId}>Placez le focus sur ce lecteur. Espace lance ou met en pause. ← et → changent de date.
        Home et End vont au début ou à la fin. S arrête, R recommence, + et − règlent la vitesse.</span>
    </details>
  </section>;
}
