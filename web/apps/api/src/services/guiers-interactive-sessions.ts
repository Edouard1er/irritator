import { randomUUID } from 'node:crypto';
import { open, rm, stat } from 'node:fs/promises';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { Annotation } from '../../../../packages/contracts/guiers-experiments.js';
import type { InteractiveAction, InteractiveArchive, InteractiveCommand, InteractiveFleetFrame, InteractiveInput, InteractiveReply,
  InteractiveSnapshot, InteractiveStep, InteractiveView } from '../../../../packages/contracts/guiers-interactive.js';
import type { Engine } from './engine.js';
import { guiersBudget } from './guiers-budget.js';
import { archiveError, ExperimentStore, metadata, record, sha256, uuid } from './guiers-experiment-store.js';
import { prepareCampaign, type PreparedCampaign } from './guiers-campaign.js';
import type { InteractiveProcess } from './guiers-interactive-process.js';
import { campaignNavigationGraph } from './guiers-fishing.js';
import { segmentDays, segmentGeometry } from '../../../../packages/contracts/guiers-mobility.js';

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
const policy = ({ policy, suspendedCycles, additionalCycles, ecologicalChanges, futureCycles, rateChanges }: InteractiveReply) =>
  ({ policy, suspendedCycles, additionalCycles, ecologicalChanges,
    ...(futureCycles === undefined ? {} : { futureCycles }), ...(rateChanges === undefined ? {} : { rateChanges }) });
const stateHash = (reply: InteractiveReply) => hash({
  simulatedDay: reply.simulatedDay, frame: reply.frame, ...policy(reply),
});
const snapshotStateHash = (reply: InteractiveReply) => hash({
  state: stateHash(reply), lastNativeDay: reply.lastNativeDay, nextNativeDay: reply.nextNativeDay,
  horizonDay: reply.horizonDay, openHorizon: reply.openHorizon, activeBoats: reply.activeBoats,
});
function checkSnapshotHeader(bytes: Buffer, size: number, core: string) {
  if (bytes.length < 92 || bytes.toString('ascii', 0, 4) !== 'IRTG' ||
      bytes.readUInt32LE(4) !== 1 || bytes.readUInt32LE(8) !== 15 ||
      bytes.toString('ascii', 28, 92) !== core ||
      bytes.readBigUInt64LE(12) + bytes.readBigUInt64LE(20) + 92n !== BigInt(size))
    throw archiveError('En-tête de l’instantané natif incomplet ou incompatible.', 409);
}

interface Decision { annotation: Annotation; provenance: string }
type LiveSession = {
  process: InteractiveProcess;
  archive: InteractiveArchive;
  input: InteractiveInput;
  last?: InteractiveReply;
  busy: boolean;
  pause: boolean;
  cancelling: boolean;
  campaign?: PreparedCampaign;
};

export function readInteractiveActions(value: unknown): InteractiveAction[] {
  if (!Array.isArray(value) || !value.length) throw archiveError('Au moins une action est nécessaire.', 400);
  return value.map(raw => {
    const data = record(raw);
    if (data.kind === 'redistributeCycle') {
      fields(data, ['kind', 'net', 'fromDay', 'destinationNet']);
      if (![data.net, data.destinationNet].every(item => Number.isSafeInteger(item) && Number(item) >= 0))
        throw archiveError('Indice de filet invalide.', 400);
      return { kind: data.kind, net: Number(data.net), destinationNet: Number(data.destinationNet),
        fromDay: number(data.fromDay, 0, limitDay, 'Départ programmé') };
    }
    if (data.kind === 'repeatCycle' || data.kind === 'moveCycle' || data.kind === 'extendCycle') {
      fields(data, data.kind === 'repeatCycle' ? ['kind', 'net', 'startDay'] :
        ['kind', 'net', 'fromDay', data.kind === 'moveCycle' ? 'startDay' : 'extraDay']);
      if (!Number.isSafeInteger(data.net) || Number(data.net) < 0)
        throw archiveError('Indice de filet invalide.', 400);
      const net = Number(data.net);
      if (data.kind === 'repeatCycle')
        return { kind: data.kind, net, startDay: number(data.startDay, 0, limitDay, 'Départ') };
      const fromDay = number(data.fromDay, 0, limitDay, 'Départ programmé');
      return data.kind === 'moveCycle'
        ? { kind: data.kind, net, fromDay, startDay: number(data.startDay, 0, limitDay, 'Nouveau départ') }
        : { kind: data.kind, net, fromDay, extraDay: number(data.extraDay, 0, limitDay, 'Prolongation') };
    }
    if (data.kind === 'diffusionFactor' || data.kind === 'catchability') {
      fields(data, ['kind', 'index', 'value']);
      if (!Number.isSafeInteger(data.index) || Number(data.index) < 0)
        throw archiveError('Indice de paramètre écologique invalide.', 400);
      return { kind: data.kind, index: Number(data.index), value: number(data.value, 0,
        data.kind === 'catchability' ? 1 : Number.MAX_VALUE, 'Coefficient') };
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
  private fleetPlan?: PreparedCampaign;
  private fleetTrace?: { id: string; sequence: number;
    moves: Map<number, InteractiveReply['mobility'][number]>;
    operations: Map<number, InteractiveReply['operations'][number]> };

  constructor(private readonly store: ExperimentStore, private readonly engine: Engine) {}

  private save(session: LiveSession) {
    session.archive.updatedAt = now();
    this.store.save('interactive', session.archive.id, session.archive);
  }

  private async open(input: InteractiveInput, title: string, expectedRunner?: string, nativeSnapshot = false) {
    if (this.closing || !this.engine.openGuiersInteractive)
      throw archiveError('Moteur interactif indisponible.', 503);
    const { process, runnerSha256 } = await this.engine.openGuiersInteractive();
    if (expectedRunner && expectedRunner !== runnerSha256) {
      process.stop();
      await process.closed;
      throw archiveError(nativeSnapshot ? 'Empreinte du moteur incompatible avec l’instantané natif.' :
        'Empreinte du moteur incompatible avec le rejeu contrôlé.', 409);
    }
    const createdAt = now();
    try {
      if (this.closing) throw archiveError('Moteur interactif en cours d’arrêt.', 503);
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
    } catch (error) { process.stop(); await process.closed; throw error; }
  }

  async initialize(prepared: PreparedCampaign, data: Record<string, unknown>) {
    if (prepared.simulation.mode === 'fishing') throw archiveError('Choisir un parcours couplé ou écologique.', 400);
    const { preview, simulation } = prepared;
    if (preview.program.reserves?.schemaVersion === 3)
      throw archiveError('Les réserves géométriques s’exécutent en campagne. Le protocole interactif utilise des interventions par population.', 422);
    this.fleetPlan = prepared;
    if (data.manualHorizon !== undefined && typeof data.manualHorizon !== 'boolean')
      throw archiveError('Mode d’horizon invalide.', 400);
    const input: InteractiveInput = { document: preview.document, target: preview.target, native: preview.native.payload,
      horizonDay: number(data.horizonDay ?? preview.program.endDay, 0.000001, limitDay, 'Horizon initial'),
      manualHorizon: data.manualHorizon === true, cellIds: simulation.plan.cells.map(cell => cell.id),
      boatIds: preview.program.boats.map(boat => boat.id), netIds: preview.program.nets.map(net => net.id) };
    const title = metadata({ title: data.title ?? input.document.configuration.name }).title;
    const session = await this.open(input, title);
    session.campaign = prepared;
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
      const reply = { ...await session.process.command(archive.id, command), sequence: archive.entries.length + 1 };
      if (session.cancelling) throw new ApiError('CANCELLED', 'Annulation pendant le calcul.', 499);
      const scientificSha256 = scientificHash(reply);
      const step: InteractiveStep = { command: command.type === 'initialize' ?
        { ...command, parameters: { ...command.parameters, native: null } } : command.type === 'restoreSnapshot' ?
          { ...command, parameters: { ...command.parameters, native: null, path: '' } } : command, reply, scientificSha256 };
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
      if (reply.numericalProfile) archive.numericalProfile = reply.numericalProfile;
      delete archive.pending;
      this.save(session);
      session.last = reply;
      if (reply.state === 'cancelled' || reply.state === 'finished') {
        session.process.stop();
        await session.process.closed;
      }
      return step;
    } catch (error) {
      archive.state = session.cancelling ? 'cancelled' :
        this.closing || (error instanceof ApiError && error.code === 'ENGINE_UNAVAILABLE') ? 'interrupted' : 'failed';
      archive.diagnostic = (error as Error).message;
      await this.stopAndSave(session);
      if (!session.cancelling) throw error;
    }
  }

  private async stopAndSave(session: LiveSession) {
    session.process.stop();
    try { this.save(session); }
    finally { await session.process.closed; }
  }

  private validateNauticalIntervention(session: LiveSession, actions: InteractiveAction[]) {
    const changes = actions.filter(action => action.kind === 'moveCycle' || action.kind === 'extendCycle' ||
      action.kind === 'redistributeCycle' || action.kind === 'repeatCycle' || action.kind === 'resumeBoat');
    if (!changes.length) return;
    const { configuration } = session.input.document;
    const prepared = session.campaign ??= prepareCampaign({ configuration, target: session.input.target });
    const { program } = prepared.preview;
    const reserves = program.reserves;
    if (reserves?.reserves.some(reserve => reserve.policy === 'fishing-and-navigation') ||
        (reserves?.schemaVersion === 1 && reserves.reserves.length))
      throw archiveError('Modifier ces calendriers exige de revalider les passages et les réserves datées dans une nouvelle campagne.', 422);
    const boats = new Map(program.boats.map(boat => [boat.id, boat]));
    const land = (trip: typeof program.boats[number]['trips'][number]) => trip.roundTrip ? trip.returnSite ?? trip.origin : trip.destination;
    function ports(netIndex: number) {
      const net = program.nets[netIndex];
      if (!net) return undefined;
      const boat = boats.get(net.boatId);
      const first = boat?.trips.find(trip => trip.netId === net.id && trip.operation === 'deploy');
      const last = boat?.trips.findLast(trip => trip.netId === net.id && trip.operation === 'remove');
      return first && last ? [first.origin, land(last)] as const : undefined;
    }
    for (const action of changes) {
      const boat = 'boat' in action ? program.boats[action.boat] :
        'net' in action ? boats.get(program.nets[action.net]?.boatId ?? '') : undefined;
      if (!boat) continue; // Native index validation remains authoritative.
      const stablePort = boat.trips.filter(trip => trip.operation !== 'haul').every(trip =>
        trip.operation === 'deploy' ? trip.origin === boat.initialSite : land(trip) === boat.initialSite);
      if (stablePort) continue;
      if (action.kind === 'extendCycle') continue;
      if (action.kind === 'redistributeCycle') {
        const source = ports(action.net);
        const destination = ports(action.destinationNet);
        if (source && destination && source[0] === destination[0] && source[1] === destination[1]) continue;
      }
      throw archiveError(`${boat.id} · la décision nécessite un nouveau raccordement entre les ports des cycles.`, 422);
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
      this.validateNauticalIntervention(session, command.parameters.actions);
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

  liveSessions() {
    return [...this.live.values()].filter(({ process }) => process.live)
      .map(({ archive, process, busy, last }) => ({ id: archive.id, title: archive.title, state: archive.state,
        pid: process.pid, busy, day: last?.simulatedDay }));
  }

  view(id: string): InteractiveView {
    const archive = this.row(id);
    const session = this.live.get(id);
    const input = session?.input ?? this.store.read<InteractiveInput>(archive.input);
    const ref = archive.entries.at(-1);
    const last = session?.last ?? (ref ? this.store.read<InteractiveStep>(ref).reply : undefined);
    const native = input.native as { ecology?: { shares?: { net: number; cell: number }[];
      recovery?: { netBoats?: number[] } } };
    const netBoatIndices = native.ecology?.recovery?.netBoats;
    return { archive, live: session?.process.live === true, ...(last ? { last } : {}), history: archive.timeline,
      configuration: { cellIds: input.cellIds, boatIds: input.boatIds, name: input.document.configuration.name,
        netIds: input.netIds,
        ...(native.ecology?.shares ? { shares: native.ecology.shares.map(({ net, cell }) => ({ net, cell })) } : {}),
        ...(netBoatIndices ? { netBoatIndices } : {}),
        programEndDay: input.document.configuration.endDay, mode: input.target.mode,
        graphId: input.document.configuration.graphId } };
  }

  observation(id: string, sequence: number) {
    const { entries } = this.row(id);
    if (!Number.isSafeInteger(sequence) || sequence < 1 || sequence > entries.length)
      throw archiveError('Séquence d’observation introuvable.', 404);
    return this.store.read<InteractiveStep>(entries[sequence - 1]);
  }

  fleet(id: string, sequence: number): InteractiveFleetFrame {
    const archive = this.row(id);
    const { reply } = this.observation(id, sequence);
    const input = this.live.get(id)?.input ?? this.store.read<InteractiveInput>(archive.input);
    const prepared = this.fleetPlan?.preview.native.sha256 === archive.nativeSha256 &&
      this.fleetPlan.preview.document.sha256 === input.document.sha256 ? this.fleetPlan
      : prepareCampaign({ configuration: input.document.configuration, target: input.target });
    if (prepared.simulation.mode === 'fishing' || prepared.preview.native.sha256 !== archive.nativeSha256)
      throw archiveError('La géométrie de navigation de cette session ne peut pas être vérifiée.', 409);
    this.fleetPlan = prepared;
    const { fishing } = prepared.simulation.plan;
    const configuration = input.document.configuration.boats;
    const indices = new Map(input.boatIds.map((boat, index) => [boat, index]));
    let trace = this.fleetTrace;
    if (!trace || trace.id !== id || trace.sequence > sequence) {
      trace = { id, sequence: 0, moves: new Map(), operations: new Map() };
      if (archive.lineage?.kind === 'native-snapshot') {
        const snapshot = this.snapshot(archive.lineage.snapshotId);
        for (const ref of snapshot.entries) collect(this.store.read<InteractiveStep>(ref).reply);
      }
    }
    function collect(observation: InteractiveReply) {
      for (const move of observation.mobility) {
        const [day, trip] = move;
        const owner = fishing.operations[trip]?.trip;
        if (!owner) continue;
        const boat = fishing.mobility.trips[trip]!.boat.id;
        const index = indices.get(boat)!;
        const previous = trace!.moves.get(index);
        if (!previous || day > previous[0] || (day === previous[0] && trip >= previous[1])) trace!.moves.set(index, move);
      }
      for (const operation of observation.operations) trace!.operations.set(operation[1], operation);
    }
    for (const ref of archive.entries.slice(trace.sequence, sequence)) collect(this.store.read<InteractiveStep>(ref).reply);
    trace.sequence = sequence;
    this.fleetTrace = trace;
    const immersed = new Set(reply.frame.immersedNets);
    const atSite = new Map(campaignNavigationGraph.sites.map(site => [site.id, site.coordinates]));
    const equipment = new Map(prepared.preview.assignments.map(row => [row.nativeNetId, row.equipmentId]));
    const owners = new Set<string>();
    const nets: InteractiveFleetFrame['nets'] = fishing.request.nets.map((net, index) => {
      const operation = trace.operations.get(index);
      const active = immersed.has(index);
      if (active) owners.add(net.boatId);
      const phase = active ? operation?.[2] === 1 ? operation[0] === reply.simulatedDay ? 'hauling' : 'retained' : 'active'
        : operation?.[2] === 2 ? 'removed' : 'undeployed';
      return { id: net.id, boatId: net.boatId, equipmentId: equipment.get(net.id) ?? net.id,
        geometryId: net.geometryId, geometry: fishing.nets.get(net.id)!.geometry.coordinates,
        phase, day: operation?.[0] ?? null };
    });
    const boats: InteractiveFleetFrame['boats'] = fishing.request.boats.map((boat, index) => {
      const move = trace.moves.get(index);
      const active = owners.has(boat.id);
      if (!move) return { id: boat.id, position: atSite.get(boat.initialSite) ?? null, location: 'port', active };
      const [day, tripIndex, stageIndex] = move;
      const trip = fishing.operations[tripIndex]!.trip;
      const motion = fishing.mobility.trips[tripIndex]!;
      const stage = motion.stages[stageIndex];
      if (stage && 'step' in stage) {
        const { step, returning } = stage;
        const part = (reply.simulatedDay - day) / segmentDays(step.edge.lengthM, motion.boat.speedKmh);
        return { id: boat.id, position: segmentGeometry(step.edge, step, part).at(-1) ?? null,
          location: 'navigation', active: true, operation: trip.operation, returning };
      }
      const site = trip.roundTrip && !stage ? trip.returnSite ?? trip.origin : trip.destination;
      return { id: boat.id, position: atSite.get(site) ?? null,
        location: trip.roundTrip && !stage ? 'port' : 'site', active: Boolean(stage) || active,
        ...(day === reply.simulatedDay ? { operation: trip.operation } : {}) };
    });
    return { configuration, boats, nets };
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
        const command = archived.command.type === 'initialize' ? this.initializeCommand(input) :
          archived.command.type === 'restoreSnapshot' && parent.lineage?.kind === 'native-snapshot'
            ? await this.restoreCommand(this.snapshot(parent.lineage.snapshotId), input)
            : archived.command;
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
      await this.stopAndSave(session);
      throw error;
    } finally { session.busy = false; }
    return this.view(session.archive.id);
  }

  private snapshot(id: string) {
    const envelope = this.store.require<{ manifest: InteractiveSnapshot; manifestSha256: string }>('snapshots', id);
    if (envelope.manifest.id !== id || hash(envelope.manifest) !== envelope.manifestSha256)
      throw archiveError('Manifeste de l’instantané altéré.');
    return envelope.manifest;
  }

  async snapshots() {
    const runner = await this.engine.guiersWorkshopRunner?.().catch(() => undefined);
    return this.store.list<{ manifest: InteractiveSnapshot; manifestSha256: string }>('snapshots')
      .filter(entry => hash(entry.manifest) === entry.manifestSha256)
      .map(({ manifest: { input: _input, entries: _entries, ...summary } }) =>
        ({ ...summary, compatible: runner ? runner.sha256 === summary.runnerSha256 : null }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveSnapshot(id: string, expectedSequence: unknown) {
    const session = this.live.get(id);
    const last = session?.last;
    if (!session?.process.live || !last || session.busy || last.sequence !== expectedSequence)
      throw archiveError('L’instantané doit viser la dernière date fermée d’une session active.', 409);
    const path = this.store.staging();
    session.busy = true;
    try {
      const reply = await session.process.command(id, { type: 'saveSnapshot', parameters: { path } });
      if (reply.status !== 'accepted') throw archiveError(reply.diagnostic ?? 'Sauvegarde native refusée.', 409);
      if (snapshotStateHash(reply) !== snapshotStateHash(last))
        throw archiveError('L’état physique a changé pendant la sauvegarde de l’instantané.', 409);
      const size = (await stat(path)).size;
      if (size > this.store.archiveBytes) throw archiveError(
        `Instantané natif · ${size} octets demandés, ${this.store.archiveBytes} disponibles.`, 413);
      const file = await open(path, 'r');
      try {
        const header = Buffer.alloc(92);
        await file.read(header, 0, header.length, 0);
        checkSnapshotHeader(header, size, reply.coreSha256);
      } finally { await file.close(); }
      const { sha256: digest, bytes } = await this.store.adopt(path);
      const { archive } = session;
      const manifest: InteractiveSnapshot = { schemaVersion: 1, id: randomUUID(), title: archive.title, createdAt: now(),
        sourceId: id, sequence: last.sequence, day: last.simulatedDay, runnerSha256: archive.runnerSha256,
        coreSha256: last.coreSha256, engineVersion: last.engineVersion, numericalProfile: 'guiers-qss3-11g-2',
        nativeSha256: archive.nativeSha256, dumpVersion: 15, externalFiles: [],
        payload: { encoding: 'irtg-v1', sha256: digest, bytes }, input: archive.input,
        entries: [...archive.entries], commonPastSha256: hash(archive.timeline.map(row => row.scientificSha256)),
        stateSha256: snapshotStateHash(last) };
      this.store.save('snapshots', manifest.id, { manifest, manifestSha256: hash(manifest) });
      return manifest;
    } finally {
      session.busy = false;
      await rm(path, { force: true });
    }
  }

  private async restoreCommand(manifest: InteractiveSnapshot, input: InteractiveInput): Promise<InteractiveCommand> {
    if (hash(input.native) !== manifest.nativeSha256) throw archiveError('Charge native de l’instantané altérée.');
    const path = await this.store.checkedObjectPath(manifest.payload);
    return { type: 'restoreSnapshot', parameters: { native: input.native,
      horizonDay: input.horizonDay, manualHorizon: input.manualHorizon, path } };
  }

  async restoreSnapshot(id: string, mode: unknown) {
    if (mode !== 'restore' && mode !== 'branch' && mode !== 'resume') throw archiveError('Mode de restauration inconnu.', 400);
    const manifest = this.snapshot(id);
    if (mode === 'resume' && this.live.get(manifest.sourceId)?.process.live)
      throw archiveError('La session d’origine est active. Créer une variante pour poursuivre en parallèle.', 409);
    const input = this.store.read<InteractiveInput>(manifest.input);
    const command = await this.restoreCommand(manifest, input);
    const label = { restore: 'restauration native', branch: 'variante native', resume: 'reprise native' }[mode];
    const session = await this.open(input, `${manifest.title} · ${label}`.slice(0, 200), manifest.runnerSha256, true);
    session.archive.lineage = { kind: 'native-snapshot', snapshotId: id, mode, executionId: manifest.sourceId,
      branchDay: manifest.day, branchSequence: manifest.sequence, commonPastSha256: manifest.commonPastSha256 };
    try {
      const step = await this.send(session, command);
      if (!step || step.reply.status !== 'accepted' || step.reply.coreSha256 !== manifest.coreSha256 ||
          snapshotStateHash(step.reply) !== manifest.stateSha256)
        throw archiveError('L’observation restaurée diffère de la date sauvegardée.', 409);
    } catch (error) {
      session.archive.state = 'failed';
      session.archive.diagnostic = (error as Error).message;
      await this.stopAndSave(session);
      throw error;
    } finally { session.busy = false; }
    return this.view(session.archive.id);
  }

  async interruptAtSnapshot(id: string, snapshotId: unknown) {
    const session = this.live.get(id);
    if (!session?.process.live || session.busy || !session.last || typeof snapshotId !== 'string')
      throw archiveError('La session doit être suspendue à la dernière date sauvegardée.', 409);
    const manifest = this.snapshot(snapshotId);
    if (manifest.sourceId !== id || manifest.sequence !== session.last.sequence ||
        manifest.stateSha256 !== snapshotStateHash(session.last))
      throw archiveError('Sauvegarder la date courante avant de fermer le processus.', 409);
    session.busy = true;
    try {
      await this.store.verify(manifest.payload);
      session.process.stop();
      await session.process.closed;
      session.archive.state = 'interrupted';
      session.archive.diagnostic = 'Processus arrêté après la sauvegarde de la date fermée.';
      this.save(session);
      return this.view(id);
    } finally { session.busy = false; }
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
