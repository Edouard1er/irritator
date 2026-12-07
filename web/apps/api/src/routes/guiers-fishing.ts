import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../../../packages/contracts/index.js';
import { fishingLimits } from '../../../../packages/contracts/guiers-fishing.js';
import type { Engine } from '../services/engine.js';
import { fishingCatalog, parseFishingRequest } from '../services/guiers-fishing.js';
import { parseCoupledRequest } from '../services/guiers-coupled.js';
import { parseEcologyRequest } from '../services/guiers-ecology.js';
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
}
