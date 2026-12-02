import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ApiError, catalog, runnerCapabilities, validateRequest, type RunRequest } from '../../../../packages/contracts/index.js';
import { isGraph6dScenario } from '../../../../packages/contracts/graph6d.js';
import type { Engine } from '../services/engine.js';

export async function withClientSignal<T>(request: FastifyRequest, reply: FastifyReply,
  run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const close = () => { if (!reply.raw.writableEnded) abort(); };
  request.raw.once('aborted', abort);
  reply.raw.once('close', close);
  try {
    return await run(controller.signal);
  } finally {
    request.raw.removeListener('aborted', abort);
    reply.raw.removeListener('close', close);
  }
}

export function routes(app: FastifyInstance, engine: Engine): void {
  app.get('/api/v1/health',async(request,reply)=> {
    // A successful launch and exact catalogue handshake, not an existence check.
    try {
      const capabilities = await engine.capabilities?.();
      const description = capabilities ? catalog : await engine.describe();
      return { status:'ok',backend:'fastify',nodeVersion:process.version,runner:{available:true,adapterVersion:description.adapterVersion,engineVersion:description.engineVersion,...(capabilities ? {capabilities} : {})},schemaVersion:1 };
    } catch(error) {
      if(!(error instanceof ApiError)) throw error;
      return reply.code(error.httpStatus).send({schemaVersion:1,status:'failed',backend:'fastify',nodeVersion:process.version,runner:{available:false},error:{code:error.code,message:error.message},requestId:request.id});
    }
  });
  app.get('/api/v1/components',async()=>engine.describe());
  app.post<{ Body: RunRequest }>('/api/v1/simulations/run',async(request,reply)=>{
    validateRequest(request.body);
    return withClientSignal(request, reply, async signal => {
      const result = await engine.run(request.body,signal);
      const response = { ...result,runId:randomUUID() };
      if (result.schemaVersion === 2 && result.scenarioTrajectories && Buffer.byteLength(JSON.stringify(response), 'utf8') > runnerCapabilities.wrapper.trajectoryObservations.maxResponseBytes)
        throw new ApiError('LIMIT_EXCEEDED','HTTP trajectory response exceeds 4 MiB including runId',422);
      return response;
    });
  });
  app.post('/api/v1/graph6d/run', { bodyLimit: 256 }, async (request, reply) => {
    const body = request.body as { scenario?: unknown } | null | undefined;
    if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || !isGraph6dScenario(body.scenario))
      throw new ApiError('INVALID_MODEL', 'Expected a 6D scenario: pure or logistic', 400);
    if (!engine.runGraph6d) throw new ApiError('ENGINE_UNAVAILABLE', 'Native 6D runs are unavailable', 503);
    const scenario = body.scenario;
    const result = await withClientSignal(request, reply, signal => engine.runGraph6d!(scenario, signal));
    const serializationStart = performance.now();
    const json = JSON.stringify({ ...result, runId: randomUUID() });
    reply.header('server-timing', `json;dur=${(performance.now() - serializationStart).toFixed(2)}`);
    reply.header('cache-control', 'no-store');
    return reply.type('application/json; charset=utf-8').send(json);
  });
}
