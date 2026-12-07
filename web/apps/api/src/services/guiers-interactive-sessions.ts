import { randomUUID } from 'node:crypto';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { Annotation } from '../../../../packages/contracts/guiers-experiments.js';
import type { InteractiveAction, InteractiveArchive, InteractiveCommand, InteractiveInput, InteractiveReply,
  InteractiveStep, InteractiveView } from '../../../../packages/contracts/guiers-interactive.js';
import type { Engine } from './engine.js';
import { guiersBudget } from './guiers-budget.js';
import { archiveError, ExperimentStore, metadata, record, sha256, uuid } from './guiers-experiment-store.js';
import { prepareCampaign, type PreparedCampaign } from './guiers-campaign.js';
import type { InteractiveProcess } from './guiers-interactive-process.js';

const liveStates = new Set(['initialized', 'running', 'suspended']);
const now = () => new Date().toISOString();
const limitDay = Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay);
const number = (value: unknown, minimum: number, maximum: number, label: string) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum)
    throw archiveError(`${label} hors du domaine [${minimum}, ${maximum}].`, 400);
  return value;
};
const hash = (value: unknown) => sha256(JSON.stringify(value));
const fields = (data: Record<string, unknown>, keys: string[]) => {
  if (Object.keys(data).some(key => !keys.includes(key)))
    throw archiveError('Champs inattendus dans la commande interactive.', 400);
};

export function scientificHash({ sessionId: _session, commandId: _command, calculationMs: _ms, ...reply }: InteractiveReply) {
  return hash(reply);
}
const policy = ({ policy, suspendedCycles, additionalCycles, ecologicalChanges }: InteractiveReply) =>
  ({ policy, suspendedCycles, additionalCycles, ecologicalChanges });
const stateHash = (reply: InteractiveReply) => hash({
  simulatedDay: reply.simulatedDay, frame: reply.frame, ...policy(reply),
});

interface Decision { annotation: Annotation; provenance: string }
type LiveSession = {
  process: InteractiveProcess;
  archive: InteractiveArchive;
  input: InteractiveInput;
  last?: InteractiveReply;
  busy: boolean;
  pause: boolean;
  cancelling: boolean;
};

export function readInteractiveActions(value: unknown): InteractiveAction[] {
  if (!Array.isArray(value) || !value.length) throw archiveError('Au moins une action est nécessaire.', 400);
  return value.map(raw => {
    const data = record(raw);
    if (data.kind === 'repeatCycle') {
      fields(data, ['kind', 'net', 'startDay']);
      if (!Number.isSafeInteger(data.net) || Number(data.net) < 0)
        throw archiveError('Indice de filet invalide.', 400);
      return { kind: data.kind, net: Number(data.net), startDay: number(data.startDay, 0, limitDay, 'Départ') };
    }
    if (data.kind === 'growth' || data.kind === 'capacity') {
      fields(data, ['kind', 'cell', 'value']);
      if (!Number.isSafeInteger(data.cell) || Number(data.cell) < 0)
        throw archiveError('Indice de maille invalide.', 400);
      return { kind: data.kind, cell: Number(data.cell),
        value: data.kind === 'growth' ? number(data.value, 0, 10, 'Taux de croissance') :
          number(data.value, .01, 1e5, 'Capacité de charge') };
    }
    if (data.kind === 'suspendBoat' || data.kind === 'resumeBoat') {
      fields(data, ['kind', 'boat']);
      if (!Number.isSafeInteger(data.boat) || Number(data.boat) < 0)
        throw archiveError('Indice de pirogue invalide.', 400);
      return { kind: data.kind, boat: Number(data.boat) };
    }
    if (data.kind !== 'pressure' && data.kind !== 'strict' && data.kind !== 'reopen')
      throw archiveError('Type d’intervention inconnu.', 400);
    fields(data, data.kind === 'pressure' ? ['kind', 'cells', 'coefficient'] : ['kind', 'cells']);
    if (!Array.isArray(data.cells) || !data.cells.length ||
        data.cells.some(cell => !Number.isSafeInteger(cell) || Number(cell) < 0))
      throw archiveError('Sélection de mailles invalide.', 400);
    return data.kind === 'pressure' ?
      { kind: data.kind, cells: data.cells as number[], coefficient: number(data.coefficient, 0, 1, 'Coefficient') } :
      { kind: data.kind, cells: data.cells as number[] };
  });
}

export class InteractiveSessions {
  private readonly live = new Map<string, LiveSession>();
  private closing = false;

  constructor(private readonly store: ExperimentStore, private readonly engine: Engine) {}

  private save(session: LiveSession) {
    session.archive.updatedAt = now();
    this.store.save('interactive', session.archive.id, session.archive);
  }

  private async open(input: InteractiveInput, title: string, expectedRunner?: string) {
    if (this.closing || !this.engine.openGuiersInteractive)
      throw archiveError('Moteur interactif indisponible.', 503);
    const { process, runnerSha256 } = await this.engine.openGuiersInteractive();
    if (expectedRunner && expectedRunner !== runnerSha256) {
      process.stop();
      await process.closed;
      throw archiveError('Empreinte du moteur incompatible avec le rejeu contrôlé.', 409);
    }
    const createdAt = now();
    try {
      const archive: InteractiveArchive = { schemaVersion: 1, id: randomUUID(), title, createdAt, updatedAt: createdAt,
        state: 'initialized', input: this.store.put(input), nativeSha256: hash(input.native), runnerSha256,
        entries: [], timeline: [] };
      const session: LiveSession = { process, archive, input, busy: true, pause: false, cancelling: false };
      this.save(session);
      this.live.set(archive.id, session);
      void process.closed.then(() => {
        if (this.live.get(archive.id) === session) this.live.delete(archive.id);
      });
      return session;
    } catch (error) { process.stop(); throw error; }
  }

  async initialize(prepared: PreparedCampaign, data: Record<string, unknown>) {
    if (prepared.simulation.mode === 'fishing') throw archiveError('Choisir un parcours couplé ou écologique.', 400);
    const { preview, simulation } = prepared;
    if (data.manualHorizon !== undefined && typeof data.manualHorizon !== 'boolean')
      throw archiveError('Mode d’horizon invalide.', 400);
    const input: InteractiveInput = { document: preview.document, target: preview.target, native: preview.native.payload,
      horizonDay: number(data.horizonDay ?? preview.program.endDay, 0.000001, limitDay, 'Horizon initial'),
      manualHorizon: data.manualHorizon === true, cellIds: simulation.plan.cells.map(cell => cell.id),
      boatIds: preview.program.boats.map(boat => boat.id), netIds: preview.program.nets.map(net => net.id) };
    const title = metadata({ title: data.title ?? input.document.configuration.name }).title;
    const session = await this.open(input, title);
    try { await this.send(session, this.initializeCommand(input)); }
    finally { session.busy = false; }
    return this.view(session.archive.id);
  }

  private initializeCommand(input: InteractiveInput): InteractiveCommand {
    return { type: 'initialize', parameters: { native: input.native, horizonDay: input.horizonDay, manualHorizon: input.manualHorizon } };
  }

  private async send(session: LiveSession, command: InteractiveCommand, decision?: Decision) {
    const { archive, last } = session;
    archive.pending = { type: command.type, sequence: archive.entries.length + 1 };
    archive.state = 'running';
    try {
      this.save(session);
      const reply = await session.process.command(archive.id, command);
      if (session.cancelling) throw new ApiError('CANCELLED', 'Annulation pendant le calcul.', 499);
      const scientificSha256 = scientificHash(reply);
      const step: InteractiveStep = { command: command.type === 'initialize' ?
        { ...command, parameters: { ...command.parameters, native: null } } : command, reply, scientificSha256 };
      if (command.type === 'applyIntervention' && decision && last) {
        step.intervention = { schemaVersion: 1, id: randomUUID(), sequence: reply.sequence, decidedAt: now(),
          effectiveDay: reply.simulatedDay, actions: command.parameters.actions, ...decision, status: reply.status,
          previous: policy(last), next: policy(reply), beforeSha256: stateHash(last), afterSha256: stateHash(reply),
          ...(reply.diagnostic ? { diagnostic: reply.diagnostic } : {}) };
      }
      archive.entries.push(this.store.put(step));
      archive.timeline.push({ sequence: reply.sequence, day: reply.simulatedDay, type: reply.type, scientificSha256,
        biomassKg: reply.frame.mass[0], catchKg: reply.frame.mass[1], effectiveKmHours: reply.frame.effectiveKmHours,
        ...(step.intervention ? { intervention: step.intervention } : {}) });
      archive.state = reply.state;
      delete archive.pending;
      this.save(session);
      session.last = reply;
      if (reply.state === 'cancelled' || reply.state === 'finished') await session.process.closed;
      return step;
    } catch (error) {
      archive.state = session.cancelling ? 'cancelled' :
        this.closing || (error instanceof ApiError && error.code === 'ENGINE_UNAVAILABLE') ? 'interrupted' : 'failed';
      archive.diagnostic = (error as Error).message;
      session.process.stop();
      this.save(session);
      await session.process.closed;
      if (!session.cancelling) throw error;
    }
  }

  async command(id: string, value: unknown) {
    const data = record(value);
    const session = this.live.get(id);
    if (!session?.process.live) throw archiveError('Ouvrir une variante par rejeu pour reprendre cette archive.', 409);
    const { last } = session;
    if (session.busy) {
      if (data.type === 'pause') {
        session.pause = true;
        return this.view(id);
      }
      if (data.type === 'cancel') {
        session.cancelling = true;
        session.process.stop();
        await session.process.closed;
        return this.view(id);
      }
      throw archiveError('Une commande interactive est en cours.', 409);
    }
    if (!last || data.expectedSequence !== last.sequence) throw archiveError('La commande doit viser la dernière date acquittée.', 409);
    const type = data.type;
    let command: InteractiveCommand;
    let decision: Decision | undefined;
    if (type === 'advanceUntil' || type === 'advanceNextEvent') {
      fields(data, ['type', 'expectedSequence', 'day']);
      const day = number(type === 'advanceUntil' ? data.day : last.nextNativeDay, last.simulatedDay, limitDay, 'Date cible');
      command = { type, parameters: { day, maxBags: 2048 } };
    } else if (type === 'extendHorizon') {
      fields(data, ['type', 'expectedSequence', 'day']);
      command = { type, parameters: { day: number(data.day, last.horizonDay, limitDay, 'Horizon') } };
    } else if (type === 'validateIntervention' || type === 'applyIntervention') {
      fields(data, ['type', 'expectedSequence', 'actions', 'annotation', 'provenance']);
      command = { type, parameters: { actions: readInteractiveActions(data.actions) } };
      if (type === 'applyIntervention') {
        const annotation = metadata({ title: 'Intervention', annotations: [data.annotation] }).annotations[0]!;
        if (typeof data.provenance !== 'string' || !data.provenance.trim() || data.provenance.length > 200)
          throw archiveError('Renseigner la provenance de la décision.', 400);
        decision = { annotation, provenance: data.provenance.trim() };
      }
    } else if (type === 'pause' || type === 'observe' || type === 'status' || type === 'finish' || type === 'cancel') {
      fields(data, ['type', 'expectedSequence']);
      command = { type, parameters: {} };
    } else throw archiveError('Commande interactive inconnue.', 400);

    session.busy = true;
    session.pause = false;
    try {
      let step = await this.send(session, command, decision);
      while (type === 'advanceUntil' && step?.reply.status === 'accepted' && !step.reply.reachedTarget && !session.pause)
        step = await this.send(session, command);
      if (session.pause && session.process.live && !session.cancelling)
        await this.send(session, { type: 'pause', parameters: {} });
    } finally { session.busy = false; }
    return this.view(id);
  }

  row(id: string) {
    const archive = this.store.require<InteractiveArchive>('interactive', id);
    const live = this.live.get(id);
    if (live?.process.live || !liveStates.has(archive.state)) return archive;
    return { ...archive, state: 'interrupted' as const,
      diagnostic: 'Le processus natif a été perdu. Les acquittements archivés restent consultables.' };
  }

  list() {
    return this.store.list<InteractiveArchive>('interactive')
      .map(({ id, title, createdAt, state }) => ({ id, title, createdAt,
        state: liveStates.has(state) && !this.live.get(id)?.process.live ? 'interrupted' : state }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  view(id: string): InteractiveView {
    const archive = this.row(id);
    const session = this.live.get(id);
    const input = session?.input ?? this.store.read<InteractiveInput>(archive.input);
    const ref = archive.entries.at(-1);
    const last = session?.last ?? (ref ? this.store.read<InteractiveStep>(ref).reply : undefined);
    return { archive, live: session?.process.live === true, ...(last ? { last } : {}), history: archive.timeline,
      configuration: { cellIds: input.cellIds, boatIds: input.boatIds, name: input.document.configuration.name,
        netIds: input.netIds,
        programEndDay: input.document.configuration.endDay, mode: input.target.mode,
        graphId: input.document.configuration.graphId } };
  }

  observation(id: string, sequence: number) {
    const { entries } = this.row(id);
    if (!Number.isSafeInteger(sequence) || sequence < 1 || sequence > entries.length)
      throw archiveError('Séquence d’observation introuvable.', 404);
    return this.store.read<InteractiveStep>(entries[sequence - 1]);
  }

  async replay(id: string, requestedSequence: unknown) {
    const parent = this.row(id);
    if (this.live.get(id)?.busy) throw archiveError('Attendre la fermeture du segment courant.', 409);
    const refs = parent.entries;
    const cap = ['finish', 'cancel'].includes(parent.timeline.at(-1)?.type ?? '') ? refs.length - 1 : refs.length;
    const sequence = number(requestedSequence ?? cap, 1, cap, 'Séquence de branchement');
    if (!Number.isSafeInteger(sequence)) throw archiveError('Séquence de branchement invalide.', 400);
    const input = this.store.read<InteractiveInput>(parent.input);
    if (hash(input.native) !== parent.nativeSha256) throw archiveError('La charge native est altérée.');
    const session = await this.open(input, `${parent.title} · variante par rejeu`.slice(0, 200), parent.runnerSha256);
    try {
      for (const ref of refs.slice(0, sequence)) {
        const archived = this.store.read<InteractiveStep>(ref);
        const command = archived.command.type === 'initialize' ? this.initializeCommand(input) : archived.command;
        const result = await this.send(session, command, archived.intervention);
        if (result?.scientificSha256 !== archived.scientificSha256)
          throw archiveError(`Le passé commun diverge à la séquence ${archived.reply.sequence}.`, 409);
      }
      session.archive.lineage = { kind: 'interactive-replay', executionId: id, branchDay: session.last!.simulatedDay,
        branchSequence: sequence, commonPastSha256: hash(session.archive.timeline.map(step => step.scientificSha256)) };
      this.save(session);
    } catch (error) {
      session.archive.state = 'failed';
      session.archive.diagnostic = (error as Error).message;
      session.process.stop();
      this.save(session);
      await session.process.closed;
      throw error;
    } finally { session.busy = false; }
    return this.view(session.archive.id);
  }

  export(id: string) {
    const archive = this.row(id);
    if (archive.pending && this.live.get(id)?.process.live) throw archiveError('Attendre la fermeture du segment avant l’export.', 409);
    const { entries, input } = archive;
    const bytes = entries.reduce((total, ref) => total + ref.bytes, input.bytes) + Buffer.byteLength(JSON.stringify(archive));
    const limit = Math.min(this.store.archiveBytes, guiersBudget.responseBytes);
    if (bytes > limit) throw archiveError(`Export interactif · ${bytes} octets demandés, ${limit} disponibles.`, 413);
    return { format: 'guiers-interactive', schemaVersion: 1, archive, manifestSha256: hash(archive),
      input: this.store.read<InteractiveInput>(input), entries: entries.map(ref => this.store.read<InteractiveStep>(ref)) };
  }

  import(value: unknown) {
    const data = record(value);
    const manifest = record(data.archive);
    const initial = record(data.input);
    const document = record(initial.document);
    if (data.format !== 'guiers-interactive' || data.schemaVersion !== 1 || manifest.schemaVersion !== 1 ||
        !uuid.test(String(manifest.id)) || hash(manifest) !== data.manifestSha256 ||
        !Array.isArray(data.entries) || !Array.isArray(manifest.entries) || !Array.isArray(manifest.timeline) ||
        data.entries.length !== manifest.entries.length || data.entries.length !== manifest.timeline.length)
      throw archiveError('Manifeste de session interactive invalide.');
    const archive = manifest as unknown as InteractiveArchive;
    const refMatches = (ref: InteractiveArchive['input'], value: unknown) =>
      ref?.encoding === 'json-utf8' && ref.sha256 === hash(value) && ref.bytes === Buffer.byteLength(JSON.stringify(value));
    if (!refMatches(archive.input, initial) || hash(initial.native) !== archive.nativeSha256 ||
        !/^[a-f0-9]{64}$/.test(archive.runnerSha256))
      throw archiveError('Empreintes de configuration interactive invalides.');
    const prepared = prepareCampaign({ configuration: document.configuration, target: initial.target });
    if (prepared.simulation.mode === 'fishing' || prepared.preview.native.sha256 !== archive.nativeSha256 ||
        prepared.preview.document.sha256 !== document.sha256 ||
        hash(prepared.simulation.plan.cells.map(cell => cell.id)) !== hash(initial.cellIds) ||
        hash(prepared.preview.program.boats.map(boat => boat.id)) !== hash(initial.boatIds) ||
        hash(prepared.preview.program.nets.map(net => net.id)) !== hash(initial.netIds))
      throw archiveError('La configuration importée ne correspond pas à sa charge native.');
    number(initial.horizonDay, 0.000001, limitDay, 'Horizon');
    metadata({ title: archive.title });
    if (typeof initial.manualHorizon !== 'boolean') throw archiveError('Mode d’horizon invalide.');
    for (const [index, value] of data.entries.entries()) {
      const step = record(value) as unknown as InteractiveStep;
      if (!refMatches(archive.entries[index]!, step) || step.reply?.sequence !== index + 1 ||
          step.reply.sessionId !== archive.id || step.reply.type !== step.command?.type ||
          scientificHash(step.reply) !== step.scientificSha256 ||
          archive.timeline[index]?.scientificSha256 !== step.scientificSha256)
        throw archiveError(`Acquittement interactif invalide à la séquence ${index + 1}.`);
    }
    const existing = this.store.get<InteractiveArchive>('interactive', archive.id);
    if (existing) {
      if (hash(this.row(archive.id)) !== hash(archive)) throw archiveError('Une archive différente possède déjà cet identifiant.', 409);
      return this.view(archive.id);
    }
    this.store.put(initial);
    for (const value of data.entries) this.store.put(value);
    this.store.save('interactive', archive.id, liveStates.has(archive.state) ? { ...archive, state: 'interrupted' } : archive);
    return this.view(archive.id);
  }

  async close() {
    this.closing = true;
    const sessions = [...this.live.values()];
    for (const session of sessions) session.process.stop();
    await Promise.all(sessions.map(session => session.process.closed));
  }
}
