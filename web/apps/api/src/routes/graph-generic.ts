import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { FastifyInstance } from 'fastify';
import { genericGraphLimits, genericGraphV2Limits, parseGenericGraph, parseGenericGraphV2 }
  from '../../../../packages/contracts/graph-generic.js';
import { ApiError } from '../../../../packages/contracts/index.js';
import type { Engine } from '../services/engine.js';
import { withClientSignal } from './v1.js';

export function genericGraphRoutes(app: FastifyInstance, engine: Engine): void {
  const run = engine.runGenericGraph?.bind(engine);
  for (const [version, limits] of [
    [1, genericGraphLimits], [2, genericGraphV2Limits],
  ] as const) app.post(`/api/v${version}/graph-generic/run`, { bodyLimit: limits.bodyBytes }, async (request, reply) => {
    let configuration;
    try {
      configuration = version === 1 ? parseGenericGraph(request.body)
        : parseGenericGraphV2(request.body, process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION === '1');
    } catch (error) {
      throw new ApiError('INVALID_MODEL', (error as Error).message, 400);
    }
    if (!run) throw new ApiError('ENGINE_UNAVAILABLE', 'Native generic graph runs are unavailable', 503);
    const result = await withClientSignal(request, reply, signal => run(configuration, signal, diagnostic =>
      request.log.error({ requestId: request.id, ...diagnostic }, 'Native generic graph run failed')));
    const started = performance.now();
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    if (Buffer.byteLength(json) > limits.responseBytes)
      throw new ApiError('OUTPUT_LIMIT', 'Generic graph response exceeds the size limit', 502);
    reply.header('server-timing', `json;dur=${(performance.now() - started).toFixed(2)}`);
    reply.header('cache-control', 'no-store');
    return reply.type('application/json; charset=utf-8').send(json);
  });
}
