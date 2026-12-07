import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../../../packages/contracts/index.js';
import { checkGuiersBudget, guiersBudget } from '../services/guiers-budget.js';
import type { Engine } from '../services/engine.js';
import { navigationGraph, parseMobilityRequest } from '../services/guiers-mobility.js';
import { withClientSignal } from './v1.js';

export function guiersMobilityRoutes(app: FastifyInstance, engine: Engine): void {
  const prefix = '/api/v2/guiers-mobility';
  const graphJson = JSON.stringify(navigationGraph);
  app.get(`${prefix}/graph`, async (_request, reply) => reply
    .header('cache-control', 'no-cache').type('application/json; charset=utf-8').send(graphJson));
  app.post(`${prefix}/run`, { bodyLimit: guiersBudget.requestBytes }, async (request, reply) => {
    const configuration = parseMobilityRequest(request.body);
    if (!engine.runGuiersMobility) throw new ApiError('ENGINE_UNAVAILABLE', 'Mobilité native indisponible.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersMobility!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers mobility run failed')));
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    checkGuiersBudget('octets de réponse de mobilité', Buffer.byteLength(json), guiersBudget.responseBytes,
      'GUIERS_RESPONSE_BYTES', 'HTTP', 'OUTPUT_LIMIT');
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
}
