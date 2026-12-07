import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { InteractiveCommand, InteractiveReply } from '../../../../packages/contracts/guiers-interactive.js';
import { guiersBudget } from './guiers-budget.js';

export class InteractiveProcess {
  private sequence = 0;
  private pending?: { receive: (value: unknown) => void; fail: (error: ApiError) => void };
  private alive = true;
  private chunks: Buffer[] = [];
  private bytes = 0;
  readonly closed: Promise<void>;

  constructor(private readonly child: ChildProcessWithoutNullStreams, private readonly maxStderr: number) {
    this.closed = new Promise(resolve => child.once('close', () => {
      this.stop(new ApiError('ENGINE_UNAVAILABLE', 'Le processus natif interactif est fermé.', 503));
      resolve();
    }));
    child.once('error', () => this.stop(new ApiError('ENGINE_UNAVAILABLE', 'Impossible de démarrer le runner interactif.', 503)));
    child.stdin.on('error', () => this.stop(new ApiError('RUNNER_PROTOCOL_ERROR', 'Canal d’entrée du runner fermé.', 502)));
    let stderrBytes = 0;
    child.stderr.on('data', (chunk: Buffer) => {
      stderrBytes += chunk.length;
      if (stderrBytes > this.maxStderr)
        this.stop(new ApiError('OUTPUT_LIMIT', `Runner stderr · ${stderrBytes} octets pour ${this.maxStderr} disponibles.`, 502));
    });
    child.stdout.on('data', (chunk: Buffer) => this.collect(chunk));
  }

  get pid() { return this.child.pid; }
  get live() { return this.alive; }
  get calculating() { return this.pending !== undefined; }

  private collect(chunk: Buffer) {
    if (!this.alive) return;
    const newline = chunk.indexOf(10);
    this.bytes += newline < 0 ? chunk.length : newline;
    if (this.bytes > guiersBudget.responseBytes)
      return this.stop(new ApiError('OUTPUT_LIMIT',
        `Réponse interactive · ${this.bytes} octets pour ${guiersBudget.responseBytes} disponibles.`, 502));
    if (newline < 0) { this.chunks.push(chunk); return; }
    if (newline !== chunk.length - 1 || !this.pending)
      return this.stop(new ApiError('RUNNER_PROTOCOL_ERROR', 'Réponse interactive non sollicitée ou multiple.', 502));
    this.chunks.push(chunk.subarray(0, newline));
    let value: unknown;
    try { value = JSON.parse(Buffer.concat(this.chunks, this.bytes).toString('utf8')); }
    catch { return this.stop(new ApiError('RUNNER_PROTOCOL_ERROR', 'Réponse interactive JSON invalide.', 502)); }
    this.chunks = [];
    this.bytes = 0;
    this.pending.receive(value);
  }

  async command(sessionId: string, command: InteractiveCommand): Promise<InteractiveReply> {
    if (!this.alive || this.pending) throw new ApiError('ENGINE_BUSY', 'Le canal natif est indisponible.', 409);
    const commandId = randomUUID();
    const sequence = this.sequence + 1;
    const line = JSON.stringify({ schemaVersion: 1, sessionId, commandId, sequence, ...command }) + '\n';
    const bytes = Buffer.byteLength(line);
    if (bytes > guiersBudget.nativeBytes)
      throw new ApiError('LIMIT_EXCEEDED', `Commande native · ${bytes} octets pour ${guiersBudget.nativeBytes} disponibles.`, 422);
    this.sequence = sequence;
    return new Promise((resolve, reject) => {
      const done = () => { clearTimeout(timer); delete this.pending; };
      const timer = setTimeout(() => this.stop(new ApiError('ENGINE_TIMEOUT', 'Budget de calcul actif du segment dépassé.', 504)),
        guiersBudget.timeoutMs);
      this.pending = {
        receive: value => {
          const reply = value as InteractiveReply & { error?: { code?: string; message?: string } };
          if (reply?.error?.code && reply.error.message)
            return this.stop(new ApiError(reply.error.code, reply.error.message, 422));
          if (reply?.schemaVersion !== 1 || reply.sessionId !== sessionId || reply.commandId !== commandId ||
              reply.sequence !== sequence || reply.type !== command.type ||
              !['accepted', 'rejected'].includes(reply.status) || !Number.isFinite(reply.simulatedDay) ||
              !reply.frame || reply.frame.day !== reply.simulatedDay)
            return this.stop(new ApiError('RUNNER_PROTOCOL_ERROR', 'Acquittement interactif incohérent.', 502));
          done();
          resolve(reply);
        },
        fail: error => { done(); reject(error); },
      };
      this.child.stdin.write(line);
    });
  }

  stop(error = new ApiError('CANCELLED', 'Session interactive interrompue.', 499)) {
    if (!this.alive) return;
    this.alive = false;
    this.pending?.fail(error);
    this.child.stdin.destroy();
    if (this.child.exitCode === null && this.child.signalCode === null) this.child.kill('SIGKILL');
  }
}
