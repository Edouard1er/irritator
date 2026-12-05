import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { ApiError } from '../../../../packages/contracts/index.js';
import { readWorkshopRequest, workshopArchiveBytes, workshopEndpoint } from '../../../../packages/contracts/guiers-workshop.js';
import type { Engine } from '../services/engine.js';
import { withClientSignal } from './v1.js';

export function guiersWorkshopRoutes(app: FastifyInstance, engine: Engine) {
  app.get(workshopEndpoint + '/status', async (_request, reply) => {
    if (!engine.guiersWorkshopRunner) throw new ApiError('ENGINE_UNAVAILABLE', 'Moteur d’atelier indisponible.', 503);
    return reply.header('cache-control', 'no-store').send({ schemaVersion: 1, runner: await engine.guiersWorkshopRunner() });
  });
  app.post(workshopEndpoint + '/run', { bodyLimit: 8 * 1024 }, async (request, reply) => {
    let configuration;
    try {
      configuration = readWorkshopRequest(request.body);
    } catch (error) {
      throw new ApiError('INVALID_MODEL', (error as Error).message, 400);
    }
    if (!engine.runGuiersWorkshop) throw new ApiError('ENGINE_UNAVAILABLE', 'Moteur d’atelier indisponible.', 503);
    const result = await withClientSignal(request, reply, signal => engine.runGuiersWorkshop!(configuration, signal,
      diagnostic => request.log.error({ requestId: request.id, ...diagnostic }, 'Native Guiers workshop run failed')));
    const json = JSON.stringify({ ...result, source: 'live', physical: { ...result.physical, runId: randomUUID() } });
    if (Buffer.byteLength(json) > workshopArchiveBytes)
      throw new ApiError('OUTPUT_LIMIT', 'Trace complète trop volumineuse.', 502);
    return reply.header('cache-control', 'no-store').type('application/json; charset=utf-8').send(json);
  });
}
