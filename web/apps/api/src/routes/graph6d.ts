import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { FastifyInstance } from 'fastify';
import { graph6dConfiguredBodyLimit, parseGraph6dConfiguration } from '../../../../packages/contracts/graph6d.js';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { Engine } from '../services/engine.js';
import { withClientSignal } from './v1.js';

export function graph6dConfiguredRoutes(app: FastifyInstance, engine: Engine): void {
  app.post('/api/v2/graph6d/run', { bodyLimit: graph6dConfiguredBodyLimit }, async (request, reply) => {
    let configuration;
    try {
      configuration = parseGraph6dConfiguration(request.body);
    } catch (error) {
      throw new ApiError('INVALID_MODEL', (error as Error).message, 400);
    }
    if (!engine.runConfiguredGraph6d)
      throw new ApiError('ENGINE_UNAVAILABLE', 'Configured native 6D runs are unavailable', 503);
    const result = await withClientSignal(request, reply, signal => engine.runConfiguredGraph6d!(
      configuration, signal, diagnostic =>
        request.log.error({ requestId: request.id, ...diagnostic }, 'Configured native 6D run failed')));
    const serializationStart = performance.now();
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    reply.header('server-timing', `json;dur=${(performance.now() - serializationStart).toFixed(2)}`);
    reply.header('cache-control', 'no-store');
    return reply.type('application/json; charset=utf-8').send(json);
  });
}
