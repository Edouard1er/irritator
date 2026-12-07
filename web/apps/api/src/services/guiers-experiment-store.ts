import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync,
  rmSync, statfsSync, statSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { ApiError } from '../../../../packages/contracts/index.js';
import { canonicalCampaignJson } from '../../../../packages/contracts/guiers-campaign.js';
import { restoreBoat, type CompactBoat, type ExperimentEntry, type ExperimentManifest, type ExperimentMetadata,
  type ObjectReference, type RoutePattern, type ScenarioInput, type ScenarioRecord } from '../../../../packages/contracts/guiers-experiments.js';

export const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const digest = /^[0-9a-f]{64}$/;
const objectKey = /^(settings|preparation|native|nativeOutput|science|activity|navigation|fleet|routes|referenceMap|referenceMetric|referenceGraph|boat-[1-9][0-9]*)$/;
const headerBytes = 4 * 1024 * 1024;
const mib = 1024 * 1024;
const settingsBudget = (name: string, fallback: number) => {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Budget invalide pour ${name}.`);
  return value;
};

export function archiveError(message: string, status = 422) {
  return new ApiError('GUIERS_ARCHIVE', message, status);
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw archiveError('Objet JSON attendu.', 400);
  return value as Record<string, unknown>;
}

function str(value: unknown, max: number, label: string) {
  if (typeof value !== 'string' || value.length > max) throw archiveError(`${label} invalide.`, 400);
  return value.trim();
}

export const metadataDefaults = (title: string): ExperimentMetadata =>
  ({ title, description: '', hypothesis: '', tags: [], annotations: [] });

export function metadata(value: unknown, previous = metadataDefaults('')): ExperimentMetadata {
  const { title = previous.title, description = previous.description, hypothesis = previous.hypothesis,
    tags = previous.tags, annotations = previous.annotations } = record(value);
  if (!Array.isArray(tags) || !Array.isArray(annotations) || tags.length > 100 || annotations.length > 1000)
    throw archiveError('Étiquettes ou annotations invalides.', 400);
  const name = str(title, 200, 'Titre');
  if (!name) throw archiveError('Le titre est obligatoire.', 400);
  return { title: name, description: str(description, 12000, 'Description'), hypothesis: str(hypothesis, 12000, 'Hypothèse'),
    tags: [...new Set(tags.map(tag => str(tag, 100, 'Étiquette')).filter(Boolean))],
    annotations: annotations.map(value => {
      const { kind, subject, text, private: confidential, day, sector } = record(value);
      if (!['reported', 'observation', 'interpretation'].includes(String(kind)) ||
          !['question', 'hypothesis', 'proposal', 'reason', 'result', 'disagreement', 'decision', 'open'].includes(String(subject)) ||
          typeof confidential !== 'boolean' ||
          (day !== undefined && (typeof day !== 'number' || !Number.isFinite(day) || day < 0)))
        throw archiveError('Annotation invalide.', 400);
      const note = str(text, 12000, 'Annotation');
      if (!note) throw archiveError('Annotation vide.', 400);
      return { kind, subject, text: note, private: confidential, ...(day === undefined ? {} : { day }),
        ...(sector === undefined ? {} : { sector: str(sector, 200, 'Secteur') }) } as ExperimentMetadata['annotations'][number];
    }) };
}

export function validateLineage(value: unknown) {
  const { kind, scenarioId, executionId, branchDay, interventions } = record(value);
  const isId = (id: unknown) => typeof id === 'string' && uuid.test(id);
  const isDay = (day: unknown): day is number => typeof day === 'number' && Number.isFinite(day) && day >= 0;
  if (!['duplicate', 'variant', 'exact-replay', 'current-replay', 'intervention'].includes(String(kind)) ||
      (scenarioId !== undefined && !isId(scenarioId)) || (executionId !== undefined && !isId(executionId)) ||
      (!scenarioId && !executionId) || (branchDay !== undefined && !isDay(branchDay)))
    throw archiveError('Filiation invalide.');
  if (kind === 'intervention' && (!executionId || branchDay === undefined || !Array.isArray(interventions)))
    throw archiveError('Parent, date et liste d’interventions requis.');
  if (interventions !== undefined) {
    if (!Array.isArray(interventions)) throw archiveError('Liste d’interventions invalide.');
    let last = Number(branchDay ?? 0);
    for (const intervention of interventions) {
      const { day, before, after, beforeSha256, afterSha256, reason, provenance } = record(intervention);
      if (!isDay(day) || day < last || before === undefined || after === undefined ||
          sha256(canonicalCampaignJson(before)) !== beforeSha256 || sha256(canonicalCampaignJson(after)) !== afterSha256 ||
          typeof reason !== 'string' || typeof provenance !== 'string') throw archiveError('Intervention incohérente.');
      last = day;
    }
  }
}

type Collection = 'sessions' | 'scenarios' | 'runs' | 'comparisons' | 'metadata' | 'interactive' | 'snapshots';
interface PackageHeader extends ExperimentEntry { metadata: ExperimentMetadata }

export class ExperimentStore {
  readonly directory: string;
  readonly archiveBytes = settingsBudget('GUIERS_ARCHIVE_BYTES', 1024 * mib);
  private readonly diskReserve = settingsBudget('GUIERS_ARCHIVE_DISK_RESERVE_BYTES', 512 * mib);
  private initialized = false;
  private owner?: string;

  constructor(directory = process.env.GUIERS_EXPERIMENTS_DIR ?? join(homedir(), 'Irritator', 'guiers-experiments')) {
    this.directory = resolve(directory);
  }

  private ensure() {
    if (this.initialized) return;
    for (const folder of ['objects', 'sessions', 'scenarios', 'runs', 'comparisons', 'metadata', 'staging', 'interactive', 'snapshots'])
      mkdirSync(join(this.directory, folder), { recursive: true });
    const path = join(this.directory, 'writer.lock');
    const owner = JSON.stringify({ pid: process.pid, token: randomUUID() });
    const acquire = () => writeFileSync(path, owner, { flag: 'wx', flush: true });
    try { acquire(); }
    catch (failure) {
      if ((failure as NodeJS.ErrnoException).code !== 'EEXIST') throw failure;
      const old = JSON.parse(readFileSync(path, 'utf8')) as { pid: number };
      if (!Number.isSafeInteger(old.pid) || old.pid < 1) throw archiveError('Verrou de stockage invalide.', 503);
      try { process.kill(old.pid, 0); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw archiveError('Verrou de stockage actif.', 503);
        rmSync(path);
        acquire();
        this.owner = owner;
        this.initialized = true;
        return;
      }
      throw archiveError('Un autre service utilise déjà ce répertoire d’expériences.', 503);
    }
    this.owner = owner;
    this.initialized = true;
  }

  close() {
    if (!this.owner) return;
    const path = join(this.directory, 'writer.lock');
    if (readFileSync(path, 'utf8') === this.owner) rmSync(path);
    delete this.owner;
    this.initialized = false;
  }

  ensureDisk(requested: number) {
    this.ensure();
    const { bavail, bsize } = statfsSync(this.directory);
    const available = Math.max(0, bavail * bsize - this.diskReserve);
    if (requested > available) throw archiveError(
      `Disque des expériences : ${requested} octets demandés, ${available} disponibles après la réserve de ${this.diskReserve} octets.`, 507);
  }

  private catalogPath(collection: Collection, id: string) {
    this.ensure();
    if (!uuid.test(id)) throw archiveError('Identifiant invalide.', 400);
    return join(this.directory, collection, `${id}.json`);
  }

  staging() {
    this.ensure();
    return join(this.directory, 'staging', randomUUID());
  }

  private atomic(path: string, bytes: Buffer | string) {
    const temp = this.staging();
    try {
      this.ensureDisk(typeof bytes === 'string' ? Buffer.byteLength(bytes) : bytes.length);
      writeFileSync(temp, bytes, { flag: 'wx', flush: true });
      renameSync(temp, path);
    } finally { rmSync(temp, { force: true }); }
  }

  get<T>(collection: Collection, id: string): T | undefined {
    const path = this.catalogPath(collection, id);
    try { return JSON.parse(readFileSync(path, 'utf8')) as T; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
  }

  require<T>(collection: Collection, id: string): T {
    const row = this.get<T>(collection, id);
    if (!row) throw archiveError('Entrée introuvable.', 404);
    return row;
  }

  list<T>(collection: Collection): T[] {
    this.ensure();
    return readdirSync(join(this.directory, collection)).filter(file => file.endsWith('.json'))
      .map(file => this.get<T>(collection, file.slice(0, -5))!);
  }

  save(collection: Collection, id: string, value: unknown) {
    this.atomic(this.catalogPath(collection, id), JSON.stringify(value));
  }

  getMetadata(id: string, fallback: string) {
    return this.get<ExperimentMetadata>('metadata', id) ?? metadataDefaults(fallback);
  }

  private objectPath(hash: string) {
    this.ensure();
    if (!digest.test(hash)) throw archiveError('Empreinte d’objet invalide.');
    return join(this.directory, 'objects', hash);
  }

  put(value: unknown) {
    return this.putBytes(Buffer.from(JSON.stringify(value)));
  }

  putBytes(value: Buffer): ObjectReference {
    const sha = sha256(value);
    const path = this.objectPath(sha);
    if (!existsSync(path)) this.atomic(path, value);
    else if (sha256(readFileSync(path)) !== sha) throw archiveError('Objet partagé altéré.');
    return { sha256: sha, bytes: value.length, encoding: 'json-utf8' };
  }

  async adopt(path: string) {
    const bytes = statSync(path).size;
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    const ref: ObjectReference = { sha256: hash.digest('hex'), bytes, encoding: 'json-utf8' };
    const target = this.objectPath(ref.sha256);
    if (!existsSync(target)) {
      const file = await open(path, 'r+');
      try { await file.sync(); } finally { await file.close(); }
      renameSync(path, target);
    } else await this.verify(ref);
    return ref;
  }

  bytes(ref: Pick<ObjectReference, 'sha256' | 'bytes'>): Buffer {
    let bytes: Buffer;
    try { bytes = readFileSync(this.objectPath(ref.sha256)); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw archiveError(`Objet absent : ${ref.sha256}.`);
      throw error;
    }
    if (bytes.length !== ref.bytes || sha256(bytes) !== ref.sha256) throw archiveError(`Objet altéré : ${ref.sha256}.`);
    return bytes;
  }

  read<T>(ref: ObjectReference | undefined): T {
    if (!ref) throw archiveError('Objet absent du manifeste.', 404);
    return JSON.parse(this.bytes(ref).toString('utf8')) as T;
  }

  async verify(ref: Pick<ObjectReference, 'sha256' | 'bytes'>) {
    const hash = createHash('sha256');
    let size = 0;
    try {
      for await (const chunk of createReadStream(this.objectPath(ref.sha256))) {
        size += chunk.length;
        hash.update(chunk);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw archiveError(`Objet absent : ${ref.sha256}.`);
      throw error;
    }
    if (size !== ref.bytes || hash.digest('hex') !== ref.sha256) throw archiveError(`Objet altéré : ${ref.sha256}.`);
  }

  async checkedObjectPath(ref: Pick<ObjectReference, 'sha256' | 'bytes'>) {
    await this.verify(ref);
    return this.objectPath(ref.sha256);
  }

  saveRun(manifest: ExperimentManifest) {
    const envelope = { manifest, manifestSha256: sha256(JSON.stringify(manifest)) };
    this.save('runs', manifest.id, envelope);
    return envelope;
  }

  run(id: string) {
    const entry = this.require<ExperimentEntry>('runs', id);
    if (entry.manifest.id !== id || sha256(JSON.stringify(entry.manifest)) !== entry.manifestSha256)
      throw archiveError('Manifeste altéré.');
    return entry;
  }

  remove(collection: 'runs' | 'scenarios', id: string, refs: ObjectReference[]) {
    rmSync(this.catalogPath(collection, id));
    rmSync(this.catalogPath('metadata', id), { force: true });
    const retained = new Set([
      ...this.list<ExperimentEntry>('runs').flatMap(({ manifest }) => Object.values(manifest.objects)),
      ...this.list<ScenarioRecord>('scenarios').map(row => row.object),
    ].map(ref => ref.sha256));
    for (const ref of refs) if (!retained.has(ref.sha256)) rmSync(this.objectPath(ref.sha256), { force: true });
  }

  async export(entry: ExperimentEntry, notes: ExperimentMetadata) {
    const refs = Object.values(entry.manifest.objects);
    for (const ref of refs) await this.verify(ref);
    const header = Buffer.from(JSON.stringify({ ...entry, metadata: notes }) + '\n');
    if (header.length > headerBytes) throw archiveError('En-tête d’archive trop grand.');
    const store = this;
    return Readable.from((async function* () {
      yield header;
      for (const ref of refs)
        yield* createReadStream(store.objectPath(ref.sha256));
    })());
  }

  async import(input: Readable) {
    const path = this.staging();
    try {
      let count = 0;
      await pipeline(input, new Transform({ transform: (chunk: Buffer, _encoding, done) => {
        count += chunk.length;
        try {
          if (count > this.archiveBytes)
            throw archiveError(`Paquet : ${count} octets demandés, ${this.archiveBytes} disponibles (GUIERS_ARCHIVE_BYTES).`, 413);
          this.ensureDisk(chunk.length);
          done(null, chunk);
        } catch (error) { done(error as Error); }
      } }), createWriteStream(path, { flags: 'wx' }));
      const file = await open(path, 'r');
      try {
        const prefix = Buffer.alloc(Math.min(count, headerBytes));
        await file.read(prefix, 0, prefix.length, 0);
        const separator = prefix.indexOf(10);
        if (separator < 0) throw archiveError('En-tête d’archive absent ou trop grand.');
        const header = parseJson<PackageHeader>(prefix.subarray(0, separator));
        if (!Buffer.from(JSON.stringify(header)).equals(prefix.subarray(0, separator)))
          throw archiveError('Encodage d’en-tête non canonique ou entrée dupliquée.');
        const { manifest, manifestSha256 } = validateHeader(header);
        const notes = metadata(header.metadata);
        const refs = Object.entries(manifest.objects);
        if (count !== separator + 1 + refs.reduce((total, [, ref]) => total + ref.bytes, 0))
          throw archiveError('Taille totale du paquet incohérente.');
        const offsets = new Map<string, number>();
        let offset = separator + 1;
        for (const [key, ref] of refs) {
          offsets.set(key, offset);
          const hash = createHash('sha256');
          for await (const chunk of createReadStream(path, { start: offset, end: offset + ref.bytes - 1 })) hash.update(chunk);
          if (hash.digest('hex') !== ref.sha256) throw archiveError(`Empreinte incorrecte pour ${key}.`);
          offset += ref.bytes;
        }
        const object = async <T>(key: string): Promise<T> => {
          const bytes = Buffer.alloc(manifest.objects[key]!.bytes);
          if ((await file.read(bytes, 0, bytes.length, offsets.get(key))).bytesRead !== bytes.length)
            throw archiveError(`Objet incomplet : ${key}.`);
          return parseJson<T>(bytes);
        };
        try { await validateContents(manifest, object); }
        catch (error) { if (error instanceof ApiError) throw error; throw archiveError('Structure scientifique invalide.'); }
        const existing = this.get<ExperimentEntry>('runs', manifest.id);
        if (existing && existing.manifestSha256 !== manifestSha256) throw archiveError('Identifiant déjà utilisé.', 409);
        if (existing) return this.run(manifest.id);
        const scenario = this.get<ScenarioRecord>('scenarios', manifest.scenarioId);
        if (scenario && scenario.object.sha256 !== manifest.objects.settings?.sha256)
          throw archiveError('Identifiant de scénario déjà utilisé avec une autre configuration.', 409);
        for (const [key, ref] of refs) {
          const target = this.objectPath(ref.sha256);
          if (existsSync(target)) await this.verify(ref);
          else {
            this.ensureDisk(ref.bytes);
            const temp = this.staging();
            try {
              const start = offsets.get(key)!;
              await pipeline(createReadStream(path, { start, end: start + ref.bytes - 1 }), createWriteStream(temp, { flags: 'wx', flush: true }));
              renameSync(temp, target);
            } finally { rmSync(temp, { force: true }); }
          }
        }
        if (!scenario) {
          this.save('metadata', manifest.scenarioId, metadataDefaults(notes.title));
          this.save('scenarios', manifest.scenarioId, { id: manifest.scenarioId, version: 1, status: 'draft', createdAt: manifest.createdAt,
            documentSha256: manifest.provenance.campaignSha256, object: manifest.objects.settings!, sessionId: manifest.sessionId } satisfies ScenarioRecord);
        }
        this.save('metadata', manifest.id, notes);
        return this.saveRun(manifest);
      } finally { await file.close(); }
    } finally { rmSync(path, { force: true }); }
  }
}

function parseJson<T>(bytes: Buffer) {
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as T; }
  catch { throw archiveError('JSON UTF-8 invalide dans le paquet.'); }
}

function validateHeader(value: PackageHeader) {
  record(value);
  const { manifest, manifestSha256 } = value;
  record(manifest);
  if (manifest.format !== 'guiers-experiment' || manifest.schemaVersion !== 1 ||
      sha256(JSON.stringify(manifest)) !== manifestSha256 || !uuid.test(manifest.id) || !uuid.test(manifest.scenarioId) ||
      (manifest.sessionId !== undefined && !uuid.test(manifest.sessionId)) ||
      (manifest.comparisonId !== undefined && !uuid.test(manifest.comparisonId)) ||
      !['completed', 'failed', 'cancelled'].includes(manifest.status) ||
      !['qualified-witness', 'exploratory', 'not-evaluated', 'numerical-criteria-failed'].includes(manifest.qualification))
    throw archiveError('Format, version, identité ou état du manifeste invalide.');
  if (manifest.lineage) validateLineage(manifest.lineage);
  const refs = Object.entries(record(manifest.objects)) as [string, ObjectReference][];
  for (const [key, ref] of refs) if (!objectKey.test(key) || !ref || ref.encoding !== 'json-utf8' ||
      !digest.test(ref.sha256) || !Number.isSafeInteger(ref.bytes) || ref.bytes < 1)
    throw archiveError(`Référence d’objet invalide : ${key}.`);
  const complete = manifest.status === 'completed';
  if (manifest.completeness !== (complete ? 'complete' : 'configuration') ||
      !['settings', 'preparation', 'native'].every(key => Object.hasOwn(manifest.objects, key)) ||
      (complete && !['science', 'activity', 'routes', 'navigation', 'fleet', 'nativeOutput'].every(key => Object.hasOwn(manifest.objects, key))))
    throw archiveError('Complétude du manifeste incohérente.');
  return value;
}

async function validateContents(manifest: ExperimentManifest, read: <T>(key: string) => Promise<T>) {
  const { document, target } = await read<ScenarioInput>('settings');
  const provenance = manifest.provenance;
  const config = document?.configuration;
  if (document?.format !== 'guiers-campaign' || document.schemaVersion !== 1 || !config ||
      sha256(canonicalCampaignJson(config)) !== document.sha256 || document.sha256 !== provenance?.campaignSha256 ||
      manifest.objects.native!.sha256 !== provenance.nativeSha256 || config.id !== manifest.summary?.campaignId ||
      config.endDay !== manifest.summary.horizonDays || config.graphId !== provenance.reference?.graphId ||
      config.domainSha256 !== provenance.reference.domainSha256 ||
      config.ecologicalGeometrySha256 !== provenance.reference.ecologicalGeometrySha256 ||
      !['fishing', 'coupled', 'ecology'].includes(target?.mode) ||
      provenance.command !== (target.mode === 'fishing' ? '--guiers-fishing' : '--guiers-coupled'))
    throw archiveError('Configuration, référentiel ou provenance incohérents.');
  if (target.mode === 'ecology' && target.reference) {
    const reference = provenance.ecologicalReference;
    if (!reference || target.reference.id !== reference.id || target.reference.graphSha256 !== reference.graphSha256 ||
        (reference.id !== 'H-1000' && (!manifest.objects.referenceMap ||
          manifest.objects.referenceMetric?.sha256 !== reference.geometrySha256 ||
          manifest.objects.referenceGraph?.sha256 !== reference.graphSha256)))
      throw archiveError('Empreintes du référentiel écologique archivé incohérentes.');
  }
  const native = await read<Record<string, unknown>>('native');
  if (native.schemaVersion !== 1 || native.endDay !== config.endDay) throw archiveError('Charge native incohérente.');
  const preparation = await read<{ program: { graphId: string; endDay: number }; resources: { boats: number; cycles: number } }>('preparation');
  if (preparation.program?.graphId !== config.graphId || preparation.program.endDay !== config.endDay ||
      preparation.resources?.boats !== config.boats?.length || preparation.resources.boats !== manifest.summary.boats ||
      preparation.resources.cycles !== manifest.summary.cycles) throw archiveError('Programme ou effectifs incohérents.');
  if (manifest.completeness !== 'complete') return;
  const science = await read<{ mode: string; runId: string }>('science');
  const navigation = await read<{ id: string; ecologicalGeometrySha256: string; domainSha256: string; edges: { id: string }[] }>('navigation');
  const activity = await read<{ graphId: string; endDay: number }>('activity');
  const routes = await read<Record<string, RoutePattern>>('routes');
  if (!digest.test(provenance.runnerSha256 ?? '') || science.runId !== manifest.id || science.mode !== target.mode ||
      activity.graphId !== config.graphId || activity.endDay !== config.endDay || navigation.id !== config.graphId ||
      navigation.ecologicalGeometrySha256 !== config.ecologicalGeometrySha256 || navigation.domainSha256 !== config.domainSha256)
    throw archiveError('Résultat ou référentiel incohérent.');
  const edgeIds = new Set(navigation.edges.map(edge => edge.id));
  for (const [id, route] of Object.entries(routes)) {
    if (sha256(JSON.stringify(route)) !== id || route.segments.some(segment => !edgeIds.has(segment.edgeId)))
      throw archiveError('Motif nautique incohérent.');
  }
  const boatKeys = Object.keys(manifest.objects).filter(key => key.startsWith('boat-'));
  const fleet = await read<import('../../../../packages/contracts/guiers-experiments.js').ArchivedFleet>('fleet');
  const boatIds = new Set(config.boats.map(boat => boat.id));
  if (boatKeys.length !== boatIds.size || fleet.boats.length !== boatKeys.length) throw archiveError('Chronologies incomplètes.');
  for (let i = 0; i < boatKeys.length; i++) {
    const key = `boat-${i + 1}`;
    if (!Object.hasOwn(manifest.objects, key)) throw archiveError('Ordre des chronologies incomplet.');
    const boat = await read<CompactBoat>(key);
    const outline = fleet.boats[i]!;
    if (!boatIds.delete(boat.id) || outline.id !== boat.id || outline.initialSite !== boat.initialSite ||
        outline.trips.length !== boat.trips.length || outline.trips.some((trip, j) => {
          const detail = boat.trips[j]!;
          return trip.route !== detail.route || trip.startDay !== detail.startDay || trip.finishDay !== detail.finishDay ||
            trip.returnSite !== detail.returnSite || trip.destination !== detail.destination ||
            sha256(JSON.stringify(detail.dates)) !== trip.timing ||
            JSON.stringify(fleet.timings[trip.timing]) !== JSON.stringify(detail.dates);
        })) throw archiveError('Identifiant de pirogue ou index de lecture incohérent.');
    try { restoreBoat(boat, routes); } catch { throw archiveError('Chronologie incomplète.'); }
  }
  const output = await read<{ schemaVersion: number; source: string }>('nativeOutput');
  if (output.schemaVersion !== 1 || output.source !== 'irritator-native') throw archiveError('Sortie native incohérente.');
}
