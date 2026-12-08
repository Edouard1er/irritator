'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorText } from '@/lib/api/client';
import { interactiveRequest } from '@/lib/api/guiers-interactive';
import type { FishingReserve } from '../../../../packages/contracts/guiers-reserves';
import type { InteractiveAction, InteractiveCommand, InteractiveFleetFrame, InteractiveStep,
  InteractiveView } from '../../../../packages/contracts/guiers-interactive';
import { GuiersValue } from './guiers-value';
import styles from './mbane-workshop.module.css';

export function useMbaneInteractive(setError: (message: string) => void) {
  const [session, setSession] = useState<InteractiveView>();
  const [sequence, setSequence] = useState<number>();
  const [reading, setReading] = useState<InteractiveStep>();
  const [previousReading, setPreviousReading] = useState<InteractiveStep>();
  const [fleet, setFleet] = useState<{ path: string; frame: InteractiveFleetFrame }>();
  const [busy, setBusy] = useState('');
  const [playing, setPlaying] = useState(false);
  const current = useRef<InteractiveView | undefined>(undefined);
  const pending = useRef('');
  const follow = useRef(true);
  const reply = sequence === undefined || session?.last?.sequence === sequence ? session?.last
    : reading?.reply.sessionId === session?.archive.id && reading?.reply.sequence === sequence ? reading?.reply : undefined;
  const path = session && reply && session.configuration.boatIds.length ? `/${session.archive.id}/fleet/${reply.sequence}` : '';
  const previous = reply && session?.history.findLast(row => row.day < reply.simulatedDay);
  const previousSequence = previous?.sequence;
  const previousSession = session?.configuration.shares?.length ? session.archive.id : undefined;

  useEffect(() => {
    if (!session || !sequence || sequence === session.last?.sequence) return;
    let active = true;
    void interactiveRequest<InteractiveStep>(`/${session.archive.id}/observations/${sequence}`)
      .then(value => { if (active) setReading(value); })
      .catch(failure => { if (active) setError(errorText(failure)); });
    return () => { active = false; };
  }, [sequence, session, setError]);

  useEffect(() => {
    if (!path) return;
    let active = true;
    void interactiveRequest<InteractiveFleetFrame>(path).then(frame => { if (active) setFleet({ path, frame }); })
      .catch(failure => { if (active) setError(errorText(failure)); });
    return () => { active = false; };
  }, [path, setError]);

  const update = useCallback((next?: InteractiveView) => {
    current.current = next;
    setSession(next);
    if (follow.current) setSequence(undefined);
  }, []);

  useEffect(() => {
    if (!previousSession || previousSequence === undefined) return;
    let active = true;
    void interactiveRequest<InteractiveStep>(`/${previousSession}/observations/${previousSequence}`)
      .then(value => { if (active) setPreviousReading(value); })
      .catch(failure => { if (active) setError(errorText(failure)); });
    return () => { active = false; };
  }, [previousSession, previousSequence, setError]);

  function select(next?: InteractiveView, pinned?: number) {
    follow.current = pinned === undefined || pinned === next?.last?.sequence;
    setPlaying(false);
    setReading(undefined);
    setSequence(follow.current ? undefined : pinned);
    update(next);
  }

  const command = useCallback(async (type: InteractiveCommand['type'], parameters: Record<string, unknown> = {}) => {
    const view = current.current;
    if (!view?.last || !view.live || pending.current) return;
    pending.current = type;
    setBusy(type);
    setError('');
    try {
      const next = await interactiveRequest<InteractiveView>(`/${view.archive.id}/commands`,
        { type, expectedSequence: view.last.sequence, ...parameters });
      update(next);
      if (next.last?.status === 'rejected') throw new Error(next.last.diagnostic ?? 'Commande refusée.');
      return next;
    } catch (failure) {
      setPlaying(false);
      setError(errorText(failure));
    } finally { pending.current = ''; setBusy(''); }
  }, [setError, update]);

  useEffect(() => {
    const last = session?.last;
    if (!playing || busy || !session?.live || !last || last.simulatedDay >= last.horizonDay) return;
    const timer = window.setTimeout(() => {
      void command('advanceUntil', { day: Math.min(last.horizonDay, last.simulatedDay + .25) }).then(next => {
        if (!next?.live || (next.last && next.last.simulatedDay >= next.last.horizonDay)) setPlaying(false);
      });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [session, playing, busy, command]);

  function seek(target: number) {
    follow.current = target === session?.last?.sequence;
    setSequence(follow.current ? undefined : target);
  }

  async function pause() {
    setPlaying(false);
    const view = current.current;
    if (!view?.last || !view.live) return;
    if (pending.current === 'advanceUntil') {
      try {
        await interactiveRequest(`/${view.archive.id}/commands`, { type: 'pause', expectedSequence: view.last.sequence });
      } catch {
        // The advance may have closed before the pause reached Fastify.
        if (!pending.current) await command('pause');
        else {
          try {
            const next = await interactiveRequest<InteractiveView>(`/${view.archive.id}`);
            const last = next.last;
            if (last && next.live && last.state !== 'suspended') {
              const paused = await interactiveRequest<InteractiveView>(`/${view.archive.id}/commands`,
                { type: 'pause', expectedSequence: last.sequence });
              if (paused.last && paused.last.sequence > (current.current?.last?.sequence ?? 0)) update(paused);
            }
          } catch (failure) { setError(errorText(failure)); }
        }
      }
    } else await command('pause');
  }

  function resume() {
    follow.current = true;
    setSequence(undefined);
    setPlaying(true);
  }

  async function intervene(actions: InteractiveAction[]) {
    const checked = await command('validateIntervention', { actions });
    if (!checked) return;
    return command('applyIntervention', { actions, provenance: 'Atelier à Mbane',
      annotation: { kind: 'reported', subject: 'proposal', text: 'Décision appliquée pendant l’atelier à Mbane.',
        private: false, day: checked.last?.simulatedDay } });
  }

  return { session, reply, sequence, previous,
    previousFrame: previousReading?.reply.sessionId === previousSession && previousReading?.reply.sequence === previousSequence
      ? previousReading?.reply.frame : undefined, fleet: fleet?.path === path ? fleet?.frame : undefined,
    busy, playing, select, seek, pause, resume, command, intervene };
}

export type MbaneInteractive = ReturnType<typeof useMbaneInteractive>;

export function MbaneInteractiveTime({ live }: { live: MbaneInteractive }) {
  const history = live.session?.history ?? [];
  const index = Math.max(0, history.findIndex(row => row.sequence === (live.sequence ?? live.session?.last?.sequence)));
  const go = (i: number) => { const frame = history[i]; if (frame) live.seek(frame.sequence); };
  return <div className={styles.timeline} role="group" aria-label="Lecture interactive">
    <button type="button" disabled={!index} onClick={() => go(0)}>Début</button>
    <button type="button" disabled={!index} onClick={() => go(index - 1)}>Précédent</button>
    <label>Observations <input aria-label="Curseur temporel interactif" type="range" min={0}
      max={Math.max(0, history.length - 1)} value={index} disabled={history.length < 2}
      onChange={event => go(event.currentTarget.valueAsNumber)} /></label>
    <button type="button" disabled={index >= history.length - 1} onClick={() => go(index + 1)}>Suivant</button>
    <button type="button" disabled={index >= history.length - 1} onClick={() => go(history.length - 1)}>
      Dernière date calculée
    </button>
    <output>Jour <GuiersValue value={history[index]?.day ?? 0} /> / <GuiersValue value={live.session?.last?.horizonDay} /></output>
  </div>;
}

type Decision = 'activate' | 'deactivate' | 'suspendBoat' | 'resumeBoat' | 'moveCycle' | 'redistributeCycle' | 'growth' | 'capacity';
const decisions: [Decision, string][] = [
  ['activate', 'Activer une réserve'], ['deactivate', 'Désactiver une réserve'],
  ['suspendBoat', 'Suspendre les cycles d’une pirogue'], ['resumeBoat', 'Réactiver les cycles d’une pirogue'],
  ['moveCycle', 'Décaler un départ futur'], ['redistributeCycle', 'Réaffecter un cycle à un autre filet de la pirogue'],
  ['growth', 'Ajuster la croissance d’une cellule'], ['capacity', 'Ajuster la capacité d’une cellule'],
];

export function MbaneIntervention({ live, reserves, selected, boatId, onApplied }: {
  live: MbaneInteractive; reserves: FishingReserve[]; selected: string; boatId?: string; onApplied: () => void;
}) {
  const [decision, setDecision] = useState<Decision>('suspendBoat');
  const [chosenReserve, setReserve] = useState('');
  const [chosenBoat, setBoat] = useState('');
  const [choice, setChoice] = useState('');
  const [destination, setDestination] = useState('');
  const [value, setValue] = useState(.1);
  const view = live.session;
  const last = view?.last;
  const configuration = view?.configuration;
  const reserve = reserves.find(item => item.id === chosenReserve);
  const cell = configuration?.cellIds.indexOf(selected) ?? -1;
  const boat = configuration?.boatIds.indexOf(chosenBoat || boatId || '') ?? -1;
  const cycles = last?.futureCycles ?? [];
  const future = cycles.find(([net, start]) => `${net}/${start}` === choice);
  const owners = configuration?.netBoatIndices ?? [];
  const options = future && owners[future[0]] !== undefined ? owners.flatMap((owner, i) =>
    i !== future[0] && owner === owners[future[0]] ? [i] : []) : [];
  const forReserve = decision === 'activate' || decision === 'deactivate';
  const forBoat = decision === 'suspendBoat' || decision === 'resumeBoat';
  const forCycle = decision === 'moveCycle' || decision === 'redistributeCycle';
  let action: InteractiveAction | undefined;
  if (forReserve && reserve && configuration) {
    const cells = reserve.cellIds.map(id => configuration.cellIds.indexOf(id)).filter(index => index >= 0);
    if (cells.length === reserve.cellIds.length && cells.length && reserve.policy === 'fishing') action =
      decision === 'deactivate' ? { kind: 'reopen', cells } : reserve.application?.mode === 'residual-pressure'
        ? { kind: 'pressure', cells, coefficient: reserve.application.coefficient } : { kind: 'strict', cells };
  } else if (forBoat && boat >= 0) action = { kind: decision, boat };
  else if (decision === 'moveCycle' && future && last && value > last.simulatedDay)
    action = { kind: decision, net: future[0], fromDay: future[1], startDay: value };
  else if (decision === 'redistributeCycle' && future && destination !== '' && options.includes(Number(destination)))
    action = { kind: decision, net: future[0], fromDay: future[1], destinationNet: Number(destination) };
  else if ((decision === 'growth' || decision === 'capacity') && cell >= 0 && Number.isFinite(value) && value >= 0)
    action = { kind: decision, cell, value };
  const paused = last?.state === 'suspended' && !live.playing && live.reply?.sequence === last.sequence;
  return <form className={styles.panel} aria-label="Intervention future" onSubmit={event => {
    event.preventDefault();
    if (paused && action) void live.intervene([action]).then(result => { if (result) onApplied(); });
  }}>
    <h2>Intervenir à la date courante</h2>
    {!paused && <p>Mettez le calcul en pause sur la dernière observation pour appliquer une décision.</p>}
    <div className={styles.fields}>
      <label>Intervention <select value={decision} onChange={event => {
        const next = event.currentTarget.value as Decision;
        setDecision(next); setChoice(''); setDestination('');
        setValue(next === 'moveCycle' ? (last?.simulatedDay ?? 0) + 1 : next === 'capacity' ? 100 : .1);
      }}>{decisions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {forReserve && <label>Réserve à modifier <select value={chosenReserve} onChange={event => setReserve(event.currentTarget.value)}>
        <option value="">Choisir…</option>{reserves.filter(row => row.policy === 'fishing').map(row =>
          <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>}
      {forBoat && <label>Pirogue concernée <select value={chosenBoat || boatId || ''} onChange={event => setBoat(event.currentTarget.value)}>
        <option value="">Choisir…</option>{configuration?.boatIds.map(id => <option key={id}>{id}</option>)}
      </select></label>}
      {forCycle && <label>Cycle futur <select value={choice} onChange={event => { setChoice(event.currentTarget.value); setDestination(''); }}>
        <option value="">Choisir…</option>{cycles.map(([net, start]) => <option key={`${net}/${start}`} value={`${net}/${start}`}>
          {configuration?.netIds[net]} · J{start.toFixed(3)}</option>)}
      </select></label>}
      {decision === 'redistributeCycle' && <label>Filet de destination <select value={destination} onChange={event => setDestination(event.currentTarget.value)}>
        <option value="">Choisir…</option>{options.map(index => <option key={index} value={index}>{configuration?.netIds[index]}</option>)}
      </select></label>}
      {(decision === 'moveCycle' || decision === 'growth' || decision === 'capacity') &&
        <label>{decision === 'moveCycle' ? 'Nouveau jour de départ' : decision === 'growth' ? 'Croissance (j⁻¹)' : 'Capacité (kg/km²)'}
          <input type="number" min={0} step="any" value={Number.isFinite(value) ? value : ''}
            onChange={event => setValue(event.currentTarget.valueAsNumber)} /></label>}
    </div>
    {(forReserve || forCycle) && <p>{forReserve ? 'Les décisions portent sur la pêche. Les règles de navigation restent celles du programme validé.'
      : 'Le moteur vérifie le calendrier et la continuité du trajet avant d’appliquer la décision.'}</p>}
    {(decision === 'growth' || decision === 'capacity') && <p>Cellule sélectionnée · {selected || 'choisissez une cellule sur la carte'}</p>}
    <button type="submit" disabled={!paused || !action || !!live.busy}>Appliquer l’intervention</button>
  </form>;
}
