import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../../../packages/contracts/index.js';
import { fishingLimits } from '../../../../packages/contracts/guiers-fishing.js';
import { campaignLimits } from '../../../../packages/contracts/guiers-campaign.js';
import type { Engine } from '../services/engine.js';
import { fishingCatalog, parseFishingRequest } from '../services/guiers-fishing.js';
import { parseCoupledRequest } from '../services/guiers-coupled.js';
import { parseEcologyRequest } from '../services/guiers-ecology.js';
import { exportCampaign, importCampaign, prepareCampaign, type PreparedCampaign } from '../services/guiers-campaign.js';
import { withClientSignal } from './v1.js';

export function guiersFishingRoutes(app: FastifyInstance, engine: Engine): void {
  const prefix = '/api/v2/guiers-fishing';
  app.get(prefix + '/catalog', async (_request, reply) =>
    reply.header('cache-control', 'no-cache').send(fishingCatalog));
  app.post(prefix + '/run', { bodyLimit: fishingLimits.bodyBytes }, async (request, reply) => {
    const configuration = parseFishingRequest(request.body);
    if (!engine.runGuiersFishing) throw new ApiError('ENGINE_UNAVAILABLE', 'Activités natives indisponibles.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersFishing!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers fishing run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    if (Buffer.byteLength(json) > fishingLimits.responseBytes)
      throw new ApiError('OUTPUT_LIMIT', 'Réponse de pêche trop volumineuse.', 502);
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  app.post('/api/v2/guiers-coupled/run', { bodyLimit: fishingLimits.bodyBytes }, async (request, reply) => {
    const configuration = parseCoupledRequest(request.body);
    if (!engine.runGuiersCoupled) throw new ApiError('ENGINE_UNAVAILABLE', 'Couplage pêche et diffusion indisponible.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersCoupled!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers coupled run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    if (Buffer.byteLength(json) > fishingLimits.responseBytes)
      throw new ApiError('OUTPUT_LIMIT', 'Réponse couplée trop volumineuse.', 502);
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  app.post('/api/v2/guiers-ecology/run', { bodyLimit: fishingLimits.bodyBytes }, async (request, reply) => {
    const configuration = parseEcologyRequest(request.body);
    if (!engine.runGuiersEcology) throw new ApiError('ENGINE_UNAVAILABLE', 'Simulation écologique native indisponible.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersEcology!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers ecological run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    if (Buffer.byteLength(json) > fishingLimits.responseBytes)
      throw new ApiError('OUTPUT_LIMIT', 'Réponse écologique trop volumineuse.', 502);
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
  const campaigns = '/api/v2/guiers-campaign';
  const prepared = new Map<string, { campaign: PreparedCampaign; expires: number }>();
  const clearExpired = () => {
    const now = Date.now();
    for (const [key, entry] of prepared) if (entry.expires <= now) prepared.delete(key);
    return now;
  };
  app.post(campaigns + '/import', { bodyLimit: campaignLimits.bytes }, async (request, reply) =>
    reply.header('cache-control', 'no-store').send(importCampaign(request.body)));
  app.post(campaigns + '/export', { bodyLimit: campaignLimits.bytes }, async (request, reply) =>
    reply.header('cache-control', 'no-store').send(exportCampaign(request.body)));
  app.post(campaigns + '/preview', { bodyLimit: campaignLimits.bytes }, async (request, reply) => {
    const campaign = prepareCampaign(request.body);
    const now = clearExpired();
    if (prepared.size >= 8) prepared.delete(prepared.keys().next().value!);
    prepared.set(campaign.preview.token, { campaign, expires: now + 30 * 60_000 });
    return reply.header('cache-control', 'no-store').send(campaign.preview);
  });
  app.post(campaigns + '/run', { bodyLimit: 1024 }, async (request, reply) => {
    if (!engine.runGuiersCampaign) throw new ApiError('ENGINE_UNAVAILABLE', 'Campagnes natives indisponibles.', 503);
    const body = request.body as { token?: unknown } | null;
    if (!body || Object.keys(body).length !== 1 || typeof body.token !== 'string')
      throw new ApiError('INVALID_MODEL', 'Un identifiant d’aperçu est requis.', 400);
    clearExpired();
    const entry = prepared.get(body.token);
    if (!entry) throw new ApiError('INVALID_FISHING_PLAN', 'Aperçu absent ou expiré. Validez à nouveau la campagne.', 422);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersCampaign!(entry.campaign, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers campaign failed')));
    const json = JSON.stringify(result);
    if (Buffer.byteLength(json) > fishingLimits.responseBytes)
      throw new ApiError('OUTPUT_LIMIT', 'Réponse de campagne trop volumineuse.', 502);
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
}
