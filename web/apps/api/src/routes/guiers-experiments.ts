import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { canonicalCampaignJson, type CampaignTarget } from '../../../../packages/contracts/guiers-campaign.js';
import { experimentApi, experimentMediaType, type ArchivedFleet, type CatalogItem, type ExperimentComparison,
  type ExperimentEntry, type ExperimentLineage, type ScenarioInput, type ScenarioRecord, type WorkshopSession } from '../../../../packages/contracts/guiers-experiments.js';
import type { Engine } from '../services/engine.js';
import { guiersBudget } from '../services/guiers-budget.js';
import { exportCampaign, prepareCampaign, preparePressureVariant, type PreparedCampaign } from '../services/guiers-campaign.js';
import { ExperimentJobs } from '../services/guiers-experiment-jobs.js';
import { archiveError, ExperimentStore, metadata, metadataDefaults, record, sha256, uuid } from '../services/guiers-experiment-store.js';
import { observationFrame, readActivity, readBoat, readScience, selectionDay } from '../services/guiers-experiment-results.js';
import { experimentCsv } from '../services/guiers-experiment-csv.js';
import { InteractiveSessions } from '../services/guiers-interactive-sessions.js';
import { guiersInteractiveRoutes } from './guiers-interactive.js';

type Id = { Params: { id: string } };
type TokenLookup = (value: unknown) => PreparedCampaign;

function targetFrom(value: unknown): CampaignTarget {
  const target = record(value);
  if (!['fishing', 'coupled', 'ecology'].includes(String(target.mode)) ||
      (target.mode !== 'fishing' && (typeof target.betaKmPerDay !== 'number' || ![0.1, 0.25, 0.5, 1].includes(Number(target.sampleStepDay)))))
    throw archiveError('Parcours ou pas d’observation invalide.', 400);
  if (target.mode === 'ecology') record(target.ecology);
  return target as unknown as CampaignTarget;
}

function optionalText(value: unknown, label: string) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > 200) throw archiveError(`${label} invalide.`, 400);
  return value.trim();
}

export function guiersExperimentRoutes(app: FastifyInstance, engine: Engine, tokenLookup: TokenLookup) {
  const store = new ExperimentStore();
  const jobs = new ExperimentJobs(store, engine, error => app.log.error({ err: error }, 'Guiers experiment job'));
  const interactive = new InteractiveSessions(store, engine);
  guiersInteractiveRoutes(app, interactive, tokenLookup, store.archiveBytes);
  let imported = false;
  let exports = 0;
  const base = experimentApi;
  const bodyLimit = guiersBudget.requestBytes;
  const session = (id: unknown) => id === undefined ? undefined : store.require<WorkshopSession>('sessions', String(id));
  const catalog = (id: string, createdAt: string, title: string, sessionId?: string): CatalogItem =>
    ({ id, createdAt, sessionId, metadata: store.getMetadata(id, title) });
  const createScenario = (input: ScenarioInput, title: string, sessionId?: string, lineage?: ExperimentLineage) => {
    const row: ScenarioRecord = { id: randomUUID(), version: 1, status: 'draft', createdAt: new Date().toISOString(),
      documentSha256: input.document.sha256, sessionId, lineage, object: store.put(input) };
    store.save('metadata', row.id, metadataDefaults(title));
    store.save('scenarios', row.id, row);
    return row;
  };
  const loaded = (id: string) => {
    const entry = jobs.entry(id);
    if (entry.manifest.completeness !== 'complete') throw archiveError('Résultat scientifique indisponible.', 409);
    return entry.manifest;
  };
  const noActiveChanges = () => {
    jobs.checkAvailable();
    if (imported || exports) throw archiveError('Un transfert d’archive est en cours.', 409);
  };
  const recent = <T extends { createdAt: string }>(rows: T[]) => rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  app.addHook('preClose', async () => { await Promise.all([jobs.close(), interactive.close()]); });
  app.addHook('onClose', () => store.close());
  app.addContentTypeParser(experimentMediaType, (_request, payload, done) => done(null, payload));

  app.get(base, async () => {
    const sessions = recent(store.list<WorkshopSession>('sessions'));
    const scenarios = recent(store.list<ScenarioRecord>('scenarios').map(row => ({
      ...catalog(row.id, row.createdAt, row.documentSha256, row.sessionId), status: row.status, lineage: row.lineage,
    })));
    const executions = recent(store.list<ExperimentEntry>('runs').map(({ manifest: { id } }) => {
      const { manifest: row } = jobs.entry(id);
      return { ...catalog(id, row.createdAt, row.summary.campaignId, row.sessionId), status: row.status,
        qualification: row.qualification, summary: row.summary, bytes: Object.values(row.objects).reduce((sum, ref) => sum + ref.bytes, 0) };
    }));
    const comparisons = recent(store.list<ExperimentComparison>('comparisons').map(row => ({
      ...row, metadata: store.getMetadata(row.id, row.metadata.title),
    })));
    return { sessions, scenarios, executions, comparisons, archiveBytes: store.archiveBytes };
  });

  app.post(base + '/sessions', async (request, reply) => {
    const data = record(request.body);
    const now = new Date().toISOString();
    const date = optionalText(data.date, 'Date') || now.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date) throw archiveError('Date de session invalide.', 400);
    const row: WorkshopSession = { ...metadata(data), id: randomUUID(), createdAt: now, date,
      place: optionalText(data.place, 'Lieu'), objective: optionalText(data.objective, 'Objectif'),
      defaultTitle: optionalText(data.defaultTitle, 'Titre par défaut'), autoSave: data.autoSave === true };
    store.save('sessions', row.id, row);
    return reply.code(201).send(row);
  });
  app.patch<Id>(base + '/sessions/:id', async ({ params, body }) => {
    const row = store.require<WorkshopSession>('sessions', params.id);
    const data = record(body);
    const updated = { ...row, ...metadata(data, row), autoSave: typeof data.autoSave === 'boolean' ? data.autoSave : row.autoSave,
      defaultTitle: data.defaultTitle === undefined ? row.defaultTitle : optionalText(data.defaultTitle, 'Titre par défaut') };
    store.save('sessions', row.id, updated);
    return updated;
  });

  app.post(base + '/scenarios', { bodyLimit }, async ({ body }, reply) => {
    const data = record(body);
    const document = exportCampaign(data.configuration);
    const target = targetFrom(data.target);
    const parent = data.parentScenarioId === undefined ? undefined : store.require<ScenarioRecord>('scenarios', String(data.parentScenarioId));
    return reply.code(201).send(createScenario({ document, target }, optionalText(data.title, 'Titre') || document.configuration.name,
      session(data.sessionId)?.id, parent ? { kind: 'variant', scenarioId: parent.id } : undefined));
  });
  app.get<Id>(base + '/scenarios/:id', async ({ params }) => {
    const scenario = store.require<ScenarioRecord>('scenarios', params.id);
    return { scenario, ...store.read<ScenarioInput>(scenario.object), metadata: store.getMetadata(scenario.id, scenario.documentSha256) };
  });
  app.post<Id>(base + '/scenarios/:id/duplicate', async ({ params, body }, reply) => {
    const row = store.require<ScenarioRecord>('scenarios', params.id);
    const input = store.read<ScenarioInput>(row.object);
    return reply.code(201).send(createScenario(input, optionalText(record(body ?? {}).title, 'Titre') || `${input.document.configuration.name} · copie`,
      row.sessionId, { kind: 'duplicate', scenarioId: row.id }));
  });
  app.delete<Id>(base + '/scenarios/:id', async ({ params }, reply) => {
    noActiveChanges();
    const row = store.require<ScenarioRecord>('scenarios', params.id);
    if (store.list<ExperimentEntry>('runs').some(entry => entry.manifest.scenarioId === row.id))
      throw archiveError('Ce scénario est référencé par une exécution.', 409);
    store.remove('scenarios', row.id, [row.object]);
    return reply.code(204).send();
  });

  app.post(base + '/runs', { bodyLimit }, async ({ body }, reply) => {
    jobs.checkAvailable();
    const data = record(body);
    const scenario = data.scenarioId === undefined ? undefined : store.require<ScenarioRecord>('scenarios', String(data.scenarioId));
    const workshop = session(data.sessionId ?? scenario?.sessionId);
    const input = scenario ? store.read<ScenarioInput>(scenario.object) : undefined;
    const prepared = data.token !== undefined ? tokenLookup(data.token) : prepareCampaign(input ?
      { configuration: input.document.configuration, target: input.target } : { configuration: data.configuration, target: data.target });
    const entry = jobs.start({ prepared, scenario, session: workshop, title: optionalText(data.title, 'Titre') });
    return reply.code(202).send(entry);
  });
  app.get<Id>(base + '/runs/:id', async ({ params }) => {
    const entry = jobs.entry(params.id);
    return { ...entry, metadata: store.getMetadata(params.id, entry.manifest.summary.campaignId), phase: jobs.progress(params.id) };
  });
  app.get<Id>(base + '/runs/:id/reference-map', async ({ params }, reply) => {
    const reference = jobs.entry(params.id).manifest.objects.referenceMap;
    if (!reference) throw archiveError('Carte écologique absente de cette archive.', 404);
    return reply.type('application/geo+json').send(createReadStream(await store.checkedObjectPath(reference)));
  });
  app.post<Id>(base + '/runs/:id/cancel', async ({ params }) => jobs.cancel(params.id));
  app.post<Id>(base + '/runs/:id/replay', async ({ params, body }, reply) => {
    jobs.checkAvailable();
    const { manifest } = jobs.entry(params.id);
    const data = record(body);
    if (data.mode !== 'exact' && data.mode !== 'current') throw archiveError('Mode de rejeu invalide.', 400);
    const original = store.read<ScenarioInput>(manifest.objects.settings);
    const prepared = prepareCampaign({ configuration: original.document.configuration, target: original.target });
    const exact = data.mode === 'exact';
    let exactInput: string | undefined;
    if (exact) {
      const runner = await engine.guiersWorkshopRunner?.();
      if (!runner || runner.sha256 !== manifest.provenance.runnerSha256 ||
          prepared.preview.native.command !== manifest.provenance.command || prepared.preview.native.sha256 !== manifest.provenance.nativeSha256)
        throw archiveError('Rejeu exact indisponible : moteur ou charge incompatibles. Le rejeu courant reste accessible.', 409);
      exactInput = store.bytes(manifest.objects.native!).toString('utf8');
      if (sha256(exactInput) !== prepared.preview.native.sha256) throw archiveError('Charge native altérée.');
    }
    const scenario = store.get<ScenarioRecord>('scenarios', manifest.scenarioId);
    const entry = jobs.start({ prepared, replay: manifest, exactInput,
      session: manifest.sessionId ? store.get<WorkshopSession>('sessions', manifest.sessionId) : undefined,
      scenario: scenario?.documentSha256 === prepared.preview.document.sha256 ? scenario : undefined,
      title: `${store.getMetadata(params.id, manifest.summary.campaignId).title} · ${exact ? 'rejeu exact' : 'rejeu courant'}`.slice(0, 200),
      lineage: { kind: exact ? 'exact-replay' : 'current-replay', executionId: params.id, scenarioId: manifest.scenarioId } });
    return reply.code(202).send(entry);
  });
  app.delete<Id>(base + '/runs/:id', async ({ params }, reply) => {
    noActiveChanges();
    if (store.list<ExperimentComparison>('comparisons').some(row => row.executions.includes(params.id) ||
        row.variants?.some(variant => variant.executionId === params.id))) throw archiveError('Exécution référencée par une comparaison.', 409);
    const { manifest } = jobs.entry(params.id);
    store.remove('runs', params.id, Object.values(manifest.objects));
    return reply.code(204).send();
  });
  app.patch<{ Params: { type: 'runs' | 'scenarios' | 'comparisons'; id: string } }>(base + '/:type/:id/metadata',
    { bodyLimit }, async ({ params, body }) => {
      if (!['runs', 'scenarios', 'comparisons'].includes(params.type)) throw archiveError('Collection inconnue.', 404);
      store.require(params.type, params.id);
      const value = metadata(body, store.getMetadata(params.id, 'Expérience'));
      store.save('metadata', params.id, value);
      return value;
    });

  app.get<Id>(base + '/runs/:id/settings', async ({ params }) =>
    store.read<ScenarioInput>(jobs.entry(params.id).manifest.objects.settings));
  app.get<Id>(base + '/runs/:id/preparation', async ({ params }) =>
    store.read(jobs.entry(params.id).manifest.objects.preparation));
  app.get<Id>(base + '/runs/:id/diagnostics', async ({ params }) => {
    const { manifest } = jobs.entry(params.id);
    const science = manifest.objects.science ? readScience(store, manifest.objects) : undefined;
    return { failure: manifest.diagnostic, activity: manifest.objects.activity ? readActivity(store, manifest.objects).diagnostics : undefined,
      science: science && science.mode !== 'fishing' ? science.diagnostics : undefined };
  });
  app.get<Id>(base + '/runs/:id/dates', async ({ params }) => {
    const manifest = loaded(params.id);
    const science = readScience(store, manifest.objects);
    return science.mode === 'fishing' ? { dates: [0, manifest.summary.horizonDays] } :
      { dates: science.series.dates, mass: science.series.mass, recovery: science.recovery?.series.mass };
  });
  app.get<Id & { Querystring: { day: string } }>(base + '/runs/:id/frame', async ({ params, query }) => {
    const manifest = loaded(params.id);
    return observationFrame(store, manifest.objects, selectionDay(query.day, manifest.summary.horizonDays));
  });
  app.get<Id>(base + '/runs/:id/map', async ({ params }) => {
    const { objects } = loaded(params.id);
    const activity = readActivity(store, objects);
    const { document } = store.read<ScenarioInput>(objects.settings);
    return { navigation: store.read(objects.navigation), fleet: store.read(objects.fleet), routes: store.read(objects.routes),
      equipment: document.configuration.boats, ports: document.configuration.ports, zones: document.configuration.zones,
      nets: activity.nets.map(({ id, boatId, geometryId, events }) => ({ id, boatId, geometryId, events })),
      geometries: activity.geometries, reserves: activity.reserves, effort: activity.effort.lake, pressure: activity.pressure?.lake };
  });
  app.get<{ Params: { id: string; index: string } }>(base + '/runs/:id/boats/:index', async ({ params }) => {
    const { objects, summary } = loaded(params.id);
    const index = Number(params.index);
    if (!Number.isSafeInteger(index) || index < 0 || index >= summary.boats) throw archiveError('Pirogue introuvable.', 404);
    const boat = readBoat(store, objects, index);
    const activity = readActivity(store, objects);
    const science = readScience(store, objects);
    const recovery = science.mode === 'fishing' ? undefined : science.recovery;
    const beneficiary = recovery?.beneficiaries.findIndex(item => item.boatId === boat.id) ?? -1;
    return { boat, nets: activity.nets.filter(net => net.boatId === boat.id), pressure: activity.pressure?.boats[boat.id],
      ...(beneficiary < 0 || !recovery || science.mode === 'fishing' ? {} : {
        transfers: recovery.transfers.filter(transfer => transfer.beneficiaryId === recovery.beneficiaries[beneficiary]!.id),
        stockKg: science.series.dates.map((_, i) => recovery.series.boatStock[i * recovery.beneficiaries.length + beneficiary]),
      }) };
  });
  app.get<Id & { Querystring: { from: string; to: string; net?: string } }>(base + '/runs/:id/events', async ({ params, query }) => {
    const { objects, summary } = loaded(params.id);
    const from = selectionDay(query.from, summary.horizonDays);
    const to = selectionDay(query.to, summary.horizonDays);
    if (to < from) throw archiveError('Intervalle inversé.', 400);
    const activity = readActivity(store, objects);
    const science = readScience(store, objects);
    const includes = (event: { day: number; netId: string }) => event.day >= from && event.day <= to && (!query.net || query.net === event.netId);
    return { events: activity.events.filter(includes), net: query.net ? activity.nets.find(net => net.id === query.net) : undefined,
      transfers: science.mode === 'fishing' ? undefined : science.recovery?.transfers.filter(includes) };
  });

  app.get<Id>(base + '/runs/:id/verify', async ({ params }) => {
    const entry = jobs.entry(params.id);
    for (const ref of Object.values(entry.manifest.objects)) await store.verify(ref);
    return { status: 'verified', manifestSha256: entry.manifestSha256, objects: Object.keys(entry.manifest.objects).length };
  });
  app.get<Id & { Querystring: { private?: string } }>(base + '/runs/:id/export', async ({ params, query }, reply) => {
    const entry = jobs.entry(params.id);
    if (['prepared', 'running'].includes(entry.manifest.status)) throw archiveError('L’exécution est en cours.', 409);
    const notes = store.getMetadata(params.id, entry.manifest.summary.campaignId);
    if (query.private !== '1') notes.annotations = notes.annotations.filter(note => !note.private);
    exports++;
    try {
      const stream = await store.export(entry, notes);
      stream.once('close', () => { exports--; });
      return reply.type(experimentMediaType).header('content-disposition', `attachment; filename="${params.id}.guiers-experiment"`).send(stream);
    } catch (error) { exports--; throw error; }
  });
  app.post(base + '/import', { bodyLimit: store.archiveBytes }, async ({ body }, reply) => {
    noActiveChanges();
    if (!(body instanceof Readable)) throw archiveError('Paquet Guiers natif attendu.', 415);
    imported = true;
    try { return reply.code(201).send(await store.import(body)); }
    finally { imported = false; }
  });
  app.get<Id & { Querystring: { table?: string } }>(base + '/runs/:id/csv', async ({ params, query }, reply) => {
    const manifest = loaded(params.id);
    const table = query.table ?? 'global';
    const stream = experimentCsv(table, manifest, store);
    return reply.type('text/csv; charset=utf-8').header('content-disposition', `attachment; filename="${params.id}-${table}.csv"`).send(stream);
  });
  app.get<Id>(base + '/runs/:id/summary', async ({ params }, reply) => {
    const { manifest, manifestSha256 } = jobs.entry(params.id);
    const { title, hypothesis, description, annotations } = store.getMetadata(params.id, manifest.summary.campaignId);
    const { document, target } = store.read<ScenarioInput>(manifest.objects.settings);
    const text = [title, '', `Création ${manifest.createdAt}`, `Exécution ${manifest.id} · ${manifest.status}`,
      `Qualification ${manifest.qualification}`, '', hypothesis, description, '',
      'Hypothèses et paramètres scientifiques', JSON.stringify({ target, strategy: document.configuration.strategy,
        reserves: document.configuration.reserves, horizonDays: document.configuration.endDay }, null, 2),
      '', 'Indicateurs', JSON.stringify(manifest.summary, null, 2),
      '', `Manifeste SHA-256 ${manifestSha256}`, 'Provenance', JSON.stringify(manifest.provenance, null, 2),
      '', 'Notes partageables', ...annotations.filter(row => !row.private).map(row => `${row.kind} · ${row.subject} · ${row.text}`),
      '', 'Le résumé omet les observations détaillées et les chronologies individuelles. Le paquet scientifique les conserve selon sa complétude.'].join('\r\n');
    return reply.type('text/plain; charset=utf-8').header('content-disposition', `attachment; filename="${params.id}-resume.txt"`).send(text);
  });

  app.post(base + '/comparisons', async ({ body }, reply) => {
    const input = record(body);
    const workshop = session(input.sessionId);
    const id = randomUUID();
    const common = { id, sessionId: workshop?.id, createdAt: new Date().toISOString(),
      metadata: metadataDefaults(optionalText(input.title, 'Titre') || 'Comparaison des expériences') };
    let row: ExperimentComparison;
    if (input.kind === 'pressure') {
      const { preview } = tokenLookup(input.token);
      const coefficient = preview.program.reserves?.reserves[0]?.application;
      const variants = [null, ...new Set([0, 0.25, 0.5, 0.75, 1, ...(coefficient?.mode === 'residual-pressure' ? [coefficient.coefficient] : [])])];
      row = { ...common, kind: 'pressure', executions: [], variants: variants.map(coefficient => ({ coefficient })),
        nominal: { campaignSha256: preview.document.sha256, nativeSha256: preview.native.sha256 } };
    } else {
      if (!Array.isArray(input.executions) || !input.executions.every(id => typeof id === 'string' && uuid.test(id)) ||
          new Set(input.executions).size !== input.executions.length || input.executions.length < 2)
        throw archiveError('Sélectionnez au moins deux exécutions distinctes.', 400);
      for (const id of input.executions) loaded(id);
      row = { ...common, kind: 'selection', executions: input.executions };
    }
    store.save('comparisons', row.id, row);
    return reply.code(201).send(row);
  });
  app.post<Id>(base + '/comparisons/:id/variant', async ({ params, body }, reply) => {
    jobs.checkAvailable();
    const row = store.require<ExperimentComparison>('comparisons', params.id);
    const data = record(body);
    const slot = row.variants?.find(item => item.coefficient === data.coefficient);
    if (!slot) throw archiveError('Variante absente de la comparaison.', 400);
    if (slot.executionId) {
      const entry = jobs.entry(slot.executionId);
      if (entry.manifest.status === 'completed') return reply.send(entry);
    }
    const original = tokenLookup(data.token);
    if (row.nominal?.campaignSha256 !== original.preview.document.sha256 ||
        row.nominal.nativeSha256 !== original.preview.native.sha256) throw archiveError('Le programme nominal de la comparaison a changé.', 409);
    const { variant, reserve, coefficient } = preparePressureVariant(original, slot.coefficient);
    const entry = jobs.start({ prepared: variant, session: row.sessionId ? session(row.sessionId) : undefined,
      title: `${row.metadata.title} · ${coefficient === null ? 'sans réserve' : `${100 * coefficient} %`}`.slice(0, 200),
      comparison: { id: row.id, original: original.preview, reserve, coefficient } });
    slot.executionId = entry.manifest.id;
    row.executions.push(entry.manifest.id);
    store.save('comparisons', row.id, row);
    return reply.code(202).send(entry);
  });
  app.get<Id>(base + '/comparisons/:id', async ({ params }) => {
    const row = store.require<ExperimentComparison>('comparisons', params.id);
    const executions = row.executions.map(id => jobs.entry(id).manifest);
    const settings = executions.map(item => store.read<ScenarioInput>(item.objects.settings));
    const conditions = settings.map(({ document: { configuration }, target }) => ({
      horizon: configuration.endDay, reference: [configuration.graphId, configuration.ecologicalGeometrySha256, configuration.domainSha256],
      observation: target.mode === 'fishing' ? null : target.sampleStepDay,
      ecology: target, fleet: configuration.boats, strategy: configuration.strategy, reserves: configuration.reserves ?? null,
    }));
    const differences = Object.keys(conditions[0] ?? {}).filter(key => new Set(conditions.map(condition =>
      canonicalCampaignJson(condition[key as keyof typeof condition]))).size > 1);
    return { ...row, metadata: store.getMetadata(row.id, row.metadata.title), differences, executions: executions.map(item => ({
      id: item.id, title: store.getMetadata(item.id, item.summary.campaignId).title, summary: item.summary, provenance: item.provenance,
      status: item.status, qualification: item.qualification, completeness: item.completeness,
    })) };
  });
  app.get<Id>(base + '/comparisons/:id/csv', async ({ params }, reply) => {
    const row = store.require<ExperimentComparison>('comparisons', params.id);
    const stream = Readable.from((function* () {
      yield 'execution_id,status,qualification,native_sha256,runner_sha256,pressure_coefficient,horizon_days,boats,free_kg,caught_kg,nominal_km_h,effective_km_h\r\n';
      for (const id of row.executions) {
        const { manifest: value } = jobs.entry(id);
        const { provenance, summary } = value;
        yield [id, value.status, value.qualification, provenance.nativeSha256, provenance.runnerSha256, summary.pressure?.coefficient,
          summary.horizonDays, summary.boats, summary.biomassKg, summary.catchesKg, summary.nominalKmHours, summary.effectiveKmHours].join(',') + '\r\n';
      }
    })());
    return reply.type('text/csv; charset=utf-8').header('content-disposition', `attachment; filename="${params.id}-comparaison.csv"`).send(stream);
  });
}
