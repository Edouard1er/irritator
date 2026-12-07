import { freemem } from 'node:os';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { EngineStatus } from '../../../../packages/contracts/engine-status.js';
import { guiersBudget, workshopMemoryMargin } from './guiers-budget.js';

type ProcessStatus = EngineStatus['processes'][number];
type Slot = {
  status: ProcessStatus;
  bytes: number;
  interactiveState?: () => ProcessStatus['state'];
};
type Waiting = { slot: Slot; start: () => void; reject: (error: ApiError) => void };
const unavailable = () => new ApiError('ENGINE_UNAVAILABLE', 'Le moteur de simulation s’arrête.', 503);
const cancelled = () => new ApiError('CANCELLED', 'Exécution annulée.', 499);

export class EngineSlots {
  private readonly slots = new Set<Slot>();
  private readonly waiting: Waiting[] = [];
  private closed = false;
  private retry?: ReturnType<typeof setInterval>;

  constructor(private readonly maxConcurrent: number) {}

  status(): EngineStatus {
    const processes = [...this.slots].map(({ status, interactiveState }) =>
      ({ ...status, state: interactiveState?.() ?? status.state }));
    return {
      maxConcurrent: this.maxConcurrent, occupied: processes.length, queued: this.waiting.length,
      activeSimulations: processes.filter(p => p.kind !== 'probe' && p.state === 'running').length,
      waitingSessions: processes.filter(p => p.kind === 'interactive' && p.state === 'waiting').length,
      processes,
      ...(guiersBudget.processMemoryBytes ? { memory: { reservedBytes: this.reservedBytes(),
        availableBytes: freemem(), marginBytes: workshopMemoryMargin } } : {}),
    };
  }

  private reservedBytes() {
    return [...this.slots].reduce((sum, slot) => sum + slot.bytes, 0);
  }

  private slot(command: string, kind: ProcessStatus['kind'], stdoutBytes: number, memoryBytes?: number): Slot {
    return { status: { command, kind, state: 'starting' },
      bytes: guiersBudget.processMemoryBytes ? memoryBytes ?? guiersBudget.processMemoryBytes + 4 * stdoutBytes : 0 };
  }

  private busy(reason: string) {
    const { activeSimulations, waitingSessions, occupied, maxConcurrent, queued } = this.status();
    return new ApiError('ENGINE_BUSY', `${reason} Calculs actifs : ${activeSimulations}. Sessions interactives en attente : ${waitingSessions}. Places occupées : ${occupied}/${maxConcurrent}. Demandes en file : ${queued}. Consultez les sessions de l’atelier.`, 503);
  }

  private blocked(slot: Slot) {
    if (slot.status.kind === 'interactive' &&
        [...this.slots].filter(s => s.status.kind === 'interactive').length >= Math.max(1, this.maxConcurrent - 1))
      return this.busy('La limite de sessions interactives ouvertes est atteinte.');
    if (this.slots.size >= this.maxConcurrent) return this.busy('Toutes les places de calcul sont occupées.');
    if (!slot.bytes) return;
    const requested = this.reservedBytes() + slot.bytes + workshopMemoryMargin;
    const available = freemem();
    if (requested > available)
      return new ApiError('MEMORY_LIMIT',
        `Mémoire de calcul : ${requested} octets demandés (réservations et marge comprises), ${available} disponibles.`, 422);
  }

  openInteractive(stdoutBytes: number) {
    if (this.closed) throw unavailable();
    if (this.waiting.length) throw this.busy('Des calculs écologiques sont déjà en file.');
    const slot = this.slot('--guiers-interactive', 'interactive', stdoutBytes);
    const blocked = this.blocked(slot);
    if (blocked) throw blocked;
    this.slots.add(slot);
    return slot;
  }

  run<T>(command: string, stdoutBytes: number, start: (slot: Slot) => Promise<T>,
    signal?: AbortSignal, admission?: { waitMs: number; memoryBytes?: number }): Promise<T> {
    if (this.closed) return Promise.reject(unavailable());
    if (signal?.aborted) return Promise.reject(cancelled());
    const slot = this.slot(command, ['--describe', '--capabilities', '--guiers-interactive-version', 'sonde atelier'].includes(command)
      ? 'probe' : 'simulation', stdoutBytes, admission?.memoryBytes);
    const waitMs = admission?.waitMs;
    const begin = async () => {
      this.slots.add(slot);
      try { return await start(slot); }
      finally { this.release(slot); }
    };
    const blocked = this.blocked(slot);
    if (!blocked && !this.waiting.length) return begin();
    if (!waitMs || (blocked?.code === 'MEMORY_LIMIT' && !this.slots.size && !this.waiting.length))
      return Promise.reject(blocked ?? this.busy('Des calculs écologiques sont déjà en file.'));
    if (this.waiting.length >= this.maxConcurrent)
      return Promise.reject(this.busy('La file d’attente des calculs écologiques est pleine.'));
    return new Promise((resolve, reject) => {
      const remove = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        const index = this.waiting.indexOf(entry);
        if (index >= 0) this.waiting.splice(index, 1);
        if (!this.waiting.length && this.retry) {
          clearInterval(this.retry);
          delete this.retry;
        }
      };
      const abort = () => { entry.reject(cancelled()); this.drain(); };
      const entry: Waiting = { slot, start: () => { remove(); void begin().then(resolve, reject); },
        reject: error => { remove(); reject(error); } };
      const timer = setTimeout(() => {
        const blocker = this.blocked(slot);
        entry.reject(blocker?.code === 'MEMORY_LIMIT' ? blocker : this.busy('Le délai d’attente d’une place est dépassé.'));
        this.drain();
      }, waitMs);
      signal?.addEventListener('abort', abort, { once: true });
      this.waiting.push(entry);
      this.retry ??= setInterval(() => this.drain(), 1000);
    });
  }

  release(slot: Slot) {
    this.slots.delete(slot);
    this.drain();
  }

  private drain() {
    if (this.closed) return;
    while (this.waiting[0] && !this.blocked(this.waiting[0].slot)) this.waiting[0].start();
  }

  close() {
    this.closed = true;
    for (const entry of [...this.waiting]) entry.reject(unavailable());
  }
}
