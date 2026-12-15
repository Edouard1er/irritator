import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { CampaignRun } from '../../../../packages/contracts/guiers-campaign.js';
import { checkGuiersAvailableMemory, checkGuiersBudget, guiersBudget } from '../services/guiers-budget.js';
import type { Engine } from '../services/engine.js';
import { campaignFishingCatalog, campaignNavigationGraph, fishingCatalog, parseFishingRequest } from '../services/guiers-fishing.js';
import { parseCoupledRequest } from '../services/guiers-coupled.js';
import { parseEcologyRequest } from '../services/guiers-ecology.js';
import { exportCampaign, importCampaign, prepareCampaign, preparePressureVariant, type PreparedCampaign } from '../services/guiers-campaign.js';
import { withClientSignal } from './v1.js';
import { guiersExperimentRoutes } from './guiers-experiments.js';
import { pressureSummary } from '../services/guiers-experiment-results.js';
import { ecologicalReference, listEcologicalReferences } from '../services/guiers-resolution.js';

function campaignResponseVolumes(run: CampaignRun) {
  const activity = run.mode === 'fishing' ? run.result : run.result.activity;
  const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
  const volumes = { segments: 0, tripEvents: 0, trips: 0, netEvents: bytes(activity.events),
    nets: bytes(activity.nets), effort: bytes(activity.effort), pressure: activity.pressure ? bytes(activity.pressure) : 0,
    scientificSeries: run.mode === 'fishing' ? 0 : bytes(run.result.series),
    recovery: run.mode !== 'fishing' && run.result.recovery ? bytes(run.result.recovery) : 0 };
  for (const boat of activity.boats) for (const { segments, events, ...trip } of boat.trips) {
    volumes.segments += bytes(segments);
    volumes.tripEvents += bytes(events);
    volumes.trips += bytes(trip);
  }
  return volumes;
}

export function guiersFishingRoutes(app: FastifyInstance, engine: Engine): void {
  const prefix = '/api/v2/guiers-fishing';
  app.get('/api/v2/guiers-ecology/status', async (_request, reply) =>
    reply.header('cache-control', 'no-store').send({ engine: engine.status?.() ?? null,
      interactive: process.env.GUIERS_INTERACTIVE_LOCAL === '1' }));
  app.get('/api/v2/guiers-ecology/references', async (_request, reply) =>
    reply.header('cache-control', 'no-cache').send(listEcologicalReferences()));
  app.get<{ Params: { id: string; fingerprint: string } }>(
    '/api/v2/guiers-ecology/references/:id/:fingerprint/topology', async ({ params }, reply) => {
      const { manifest, cells, edges } = ecologicalReference(params.id);
      if (params.fingerprint !== manifest.graphSha256)
        throw new ApiError('INVALID_MODEL', 'Topologie indisponible pour cette empreinte.', 404);
      return reply.header('cache-control', 'public, max-age=31536000, immutable').send({
        cells: cells.map(({ id, areaKm2 }) => ({ id, areaKm2 })),
        edges: edges.map(({ id, from, to }) => ({ id, from, to })),
      });
    });
  app.get<{ Params: { id: string; fingerprint: string } }>(
    '/api/v2/guiers-ecology/references/:id/:fingerprint/map', async ({ params }, reply) => {
      const reference = ecologicalReference(params.id);
      if (params.fingerprint !== reference.manifest.graphSha256)
        throw new ApiError('INVALID_MODEL', 'Carte du référentiel indisponible pour cette empreinte.', 404);
      return reply.header('cache-control', 'public, max-age=31536000, immutable')
        .type('application/geo+json').send(createReadStream(reference.map));
    });
  app.get(prefix + '/catalog', async (_request, reply) =>
    reply.header('cache-control', 'no-cache').send(fishingCatalog));
  app.post(prefix + '/run', { bodyLimit: guiersBudget.requestBytes }, async (request, reply) => {
    const configuration = parseFishingRequest(request.body);
    if (!engine.runGuiersFishing) throw new ApiError('ENGINE_UNAVAILABLE', 'Activités natives indisponibles.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersFishing!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers fishing run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    checkGuiersBudget('octets de réponse de pêche', Buffer.byteLength(json), guiersBudget.responseBytes,
      'GUIERS_RESPONSE_BYTES', 'HTTP', 'OUTPUT_LIMIT');
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  app.post('/api/v2/guiers-coupled/run', { bodyLimit: guiersBudget.requestBytes }, async (request, reply) => {
    const configuration = parseCoupledRequest(request.body);
    if (!engine.runGuiersCoupled) throw new ApiError('ENGINE_UNAVAILABLE', 'Couplage pêche et diffusion indisponible.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersCoupled!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers coupled run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    checkGuiersBudget('octets de réponse couplée', Buffer.byteLength(json), guiersBudget.responseBytes,
      'GUIERS_RESPONSE_BYTES', 'HTTP', 'OUTPUT_LIMIT');
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  app.post('/api/v2/guiers-ecology/run', { bodyLimit: guiersBudget.requestBytes }, async (request, reply) => {
    const configuration = parseEcologyRequest(request.body);
    if (!engine.runGuiersEcology) throw new ApiError('ENGINE_UNAVAILABLE', 'Simulation écologique native indisponible.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersEcology!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers ecological run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    checkGuiersBudget('octets de réponse écologique', Buffer.byteLength(json), guiersBudget.responseBytes,
      'GUIERS_RESPONSE_BYTES', 'HTTP', 'OUTPUT_LIMIT');
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  const campaigns = '/api/v2/guiers-campaign';
  app.get(campaigns + '/catalog', async (_request, reply) => reply.header('cache-control', 'no-cache')
    .send({ catalog: campaignFishingCatalog, network: campaignNavigationGraph }));
  const mbaneExamples = process.env.GUIERS_MBANE_REFERENCE_DIR;
  const mbaneExamples03 = process.env.GUIERS_MBANE_03_REFERENCE_DIR;
  const mbaneExamples05 = process.env.GUIERS_MBANE_05_REFERENCE_DIR;
  const workshopLibrary = process.env.GUIERS_MBANE_WORKSHOP_LIBRARY;
  const interactiveLibrary = process.env.GUIERS_MBANE_INTERACTIVE_DIR;
  function workshopScenarios(): { id: string; name: string; boats: number; reference: string; file: string;
    status: string; question: string }[] {
    const index = workshopLibrary && join(workshopLibrary, 'index.json');
    return index && existsSync(index) ? JSON.parse(readFileSync(index, 'utf8')) : [];
  }
  app.get(campaigns + '/mbane-examples', async (_request, reply) => {
    const manifests = [mbaneExamples, mbaneExamples03, mbaneExamples05].flatMap(directory => {
      const manifest = directory && join(directory, 'manifest.json');
      return manifest && existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) as unknown[] : [];
    });
    const workshops = workshopScenarios().map(({ file: _file, ...scenario }) => scenario);
    return reply.header('cache-control', 'no-store').type('application/json').send([...workshops, ...manifests]);
  });
  app.get<{ Params: { id: string } }>(campaigns + '/mbane-examples/:id', async ({ params }, reply) => {
    const directory = /^MB-C02-(0[1-9]|1[0-2])$/.test(params.id) ? mbaneExamples :
      /^MB-C03-(0[1-6]|08)$/.test(params.id) ? mbaneExamples03 :
        /^MB-C05-R0[1-8]$/.test(params.id) ? mbaneExamples05 : undefined;
    const packaged = workshopLibrary && /^[LPDRTEI]\d{2}$/.test(params.id)
      ? workshopScenarios().find(scenario => scenario.id === params.id) : undefined;
    const filename = packaged && interactiveLibrary && /^I0[12]$/.test(params.id)
      ? join(interactiveLibrary, params.id + '.mbane.json')
      : packaged && workshopLibrary && /^[A-G]_[A-Z_]+\/[\p{L}\p{N}_]+\.mbane\.json$/u.test(packaged.file)
      ? join(workshopLibrary, packaged.file) : directory && join(directory, params.id + '.mbane.json');
    if (!filename || !existsSync(filename))
      throw new ApiError('INVALID_MODEL', 'Campagne témoin indisponible.', 404);
    checkGuiersBudget('octets de restitution de la campagne témoin', statSync(filename).size, guiersBudget.responseBytes,
      'GUIERS_RESPONSE_BYTES', 'HTTP', 'OUTPUT_LIMIT');
    return reply.header('cache-control', 'no-store').type('application/json').send(createReadStream(filename));
  });
  const prepared = new Map<string, { campaign: PreparedCampaign; expires: number; bytes: number }>();
  app.get(campaigns + '/budgets', async (_request, reply) => reply.header('cache-control', 'no-store').send({
    preparation: { boats: guiersBudget.campaignBoats, cycles: guiersBudget.campaignCycles,
      equipment: guiersBudget.campaignEquipment, bytes: guiersBudget.requestBytes },
    execution: { boats: guiersBudget.boats, nets: guiersBudget.nets, operations: guiersBudget.operations,
      observationValues: guiersBudget.observationValues, timeoutMs: guiersBudget.timeoutMs,
      endDay: guiersBudget.endDay, ecologyEndDay: Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay) },
  }));
  const clearExpired = () => {
    const now = Date.now();
    for (const [key, entry] of prepared) if (entry.expires <= now) prepared.delete(key);
    return now;
  };
  const tokenLookup = (token: unknown) => {
    if (typeof token !== 'string') throw new ApiError('INVALID_MODEL', 'Un identifiant d’aperçu est requis.', 400);
    clearExpired();
    const entry = prepared.get(token);
    if (!entry) throw new ApiError('INVALID_FISHING_PLAN', 'Aperçu absent ou expiré. Validez à nouveau la campagne.', 422);
    if (entry.campaign.preview.document.resolution?.plan.quota?.accepted === false)
      throw new ApiError('INVALID_FISHING_PLAN', 'Validez explicitement les écarts aux quotas avant l’exécution.', 422);
    return entry.campaign;
  };
  guiersExperimentRoutes(app, engine, tokenLookup);
  // An exported resolution carries the same route data as the bounded preview that produced it.
  app.post(campaigns + '/import', { bodyLimit: Math.max(guiersBudget.requestBytes, guiersBudget.previewBytes) }, async (request, reply) =>
    reply.header('cache-control', 'no-store').send(importCampaign(request.body)));
  app.post(campaigns + '/export', { bodyLimit: guiersBudget.requestBytes }, async (request, reply) =>
    reply.header('cache-control', 'no-store').send(exportCampaign(request.body)));
  app.post(campaigns + '/preview', { bodyLimit: guiersBudget.requestBytes }, async (request, reply) => {
    checkGuiersAvailableMemory();
    const body = request.body as { previousToken?: unknown; previous?: unknown } | null;
    let input = request.body;
    if (body && Object.hasOwn(body, 'previousToken')) {
      const { previousToken, ...parameters } = body;
      if (typeof previousToken !== 'string' || parameters.previous !== undefined)
        throw new ApiError('INVALID_MODEL', 'Référence de l’aperçu précédent invalide.', 400);
      clearExpired();
      const prior = prepared.get(previousToken)?.campaign.preview.document;
      input = { ...parameters, ...(prior && { previous: prior }) };
    }
    const campaign = prepareCampaign(input);
    const json = JSON.stringify(campaign.preview);
    const bytes = Buffer.byteLength(json);
    checkGuiersBudget('octets d’aperçu', bytes, guiersBudget.previewBytes, 'GUIERS_PREVIEW_BYTES');
    const now = clearExpired();
    let retained = [...prepared.values()].reduce((sum, entry) => sum + entry.bytes, 0);
    while (prepared.size >= guiersBudget.previewCount || retained + bytes > guiersBudget.previewBytes) {
      const [token, entry] = prepared.entries().next().value!;
      retained -= entry.bytes;
      prepared.delete(token);
    }
    prepared.set(campaign.preview.token, { campaign, expires: now + guiersBudget.previewTtlMs, bytes });
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  app.post(campaigns + '/run', { bodyLimit: 1024 }, async (request, reply) => {
    if (!engine.runGuiersCampaign) throw new ApiError('ENGINE_UNAVAILABLE', 'Campagnes natives indisponibles.', 503);
    const body = request.body as { token?: unknown } | null;
    if (!body || Object.keys(body).length !== 1 || typeof body.token !== 'string')
      throw new ApiError('INVALID_MODEL', 'Un identifiant d’aperçu est requis.', 400);
    const campaign = tokenLookup(body.token);
    const profiling = process.env.GUIERS_PROFILE_HTTP === '1';
    const beforeRun = profiling ? process.memoryUsage() : undefined;
    const result = await withClientSignal(request, reply, signal => engine.runGuiersCampaign!(campaign, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers campaign failed')));
    const afterRun = profiling ? process.memoryUsage() : undefined;
    const json = JSON.stringify(result);
    const responseBytes = Buffer.byteLength(json);
    checkGuiersBudget('octets de réponse de campagne', responseBytes, guiersBudget.responseBytes,
      'GUIERS_RESPONSE_BYTES', 'HTTP', 'OUTPUT_LIMIT');
    if (profiling) request.log.info({ beforeRun, afterRun, afterSerialization: process.memoryUsage(), responseBytes,
      volumes: campaignResponseVolumes(result) }, 'Guiers campaign response resource samples');
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  app.post(campaigns + '/compare-pressure', { bodyLimit: 1024 }, async (request, reply) => {
    if (!engine.runGuiersCampaign) throw new ApiError('ENGINE_UNAVAILABLE', 'Campagnes natives indisponibles.', 503);
    const body = request.body as { token?: unknown; coefficient?: unknown } | null;
    if (!body || Object.keys(body).length !== 2 || !Object.hasOwn(body, 'coefficient') || typeof body.token !== 'string')
      throw new ApiError('INVALID_MODEL', 'Un identifiant d’aperçu et un coefficient ou une référence nulle sont requis.', 400);
    clearExpired();
    const entry = prepared.get(body.token);
    if (!entry) throw new ApiError('INVALID_FISHING_PLAN', 'Aperçu absent ou expiré. Validez à nouveau la campagne.', 422);
    checkGuiersAvailableMemory();
    const { variant, reserve, coefficient } = preparePressureVariant(entry.campaign, body.coefficient);
    const run = await withClientSignal(request, reply, signal => engine.runGuiersCampaign!(variant, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers pressure variant failed')));
    return reply.header('cache-control', 'no-store').send(pressureSummary(run, entry.campaign.preview, reserve, coefficient));
  });
}
