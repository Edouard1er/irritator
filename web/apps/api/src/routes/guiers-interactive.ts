import type { FastifyInstance, FastifyRequest } from 'fastify';
import { interactiveApi } from '../../../../packages/contracts/guiers-interactive.js';
import { guiersBudget } from '../services/guiers-budget.js';
import type { PreparedCampaign } from '../services/guiers-campaign.js';
import { prepareCampaign } from '../services/guiers-campaign.js';
import { archiveError, record } from '../services/guiers-experiment-store.js';
import type { InteractiveSessions } from '../services/guiers-interactive-sessions.js';

type Id = { Params: { id: string } };
const loopback = /^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/;

// The workshop API remains bound to loopback. The explicit request header
// also keeps ordinary navigations and cross-origin forms out of this catalog.
function localRequest(request: FastifyRequest) {
  const { host, origin, 'sec-fetch-site': fetchSite, 'x-guiers-workshop': workshop } = request.headers;
  if (!host || !loopback.test(host) || workshop !== 'interactive-v1' || fetchSite === 'cross-site' ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.ip) ||
      (origin && origin !== process.env.GUIERS_INTERACTIVE_WEB_ORIGIN && origin !== `http://${host}`))
    throw archiveError('Accès réservé à l’atelier local Guiers.', 403);
}

export function guiersInteractiveRoutes(app: FastifyInstance, sessions: InteractiveSessions,
  tokenLookup: (token: unknown) => PreparedCampaign, archiveLimit: number) {
  if (process.env.GUIERS_INTERACTIVE_LOCAL !== '1') return;
  void app.register(async local => {
    local.addHook('onRequest', async (request, reply) => {
      localRequest(request);
      reply.header('cache-control', 'no-store');
    });
    local.get(interactiveApi, async () => ({ sessions: sessions.list(),
      horizonLimitDay: Math.min(guiersBudget.ecologyEndDay, guiersBudget.endDay) }));
    local.get(interactiveApi + '/live', async () => ({ sessions: sessions.liveSessions() }));
    local.post(interactiveApi, { bodyLimit: guiersBudget.requestBytes }, async ({ body }, reply) => {
      const data = record(body);
      const prepared = data.token !== undefined ? tokenLookup(data.token) :
        prepareCampaign({ configuration: data.configuration, target: data.target });
      return reply.code(201).send(await sessions.initialize(prepared, data));
    });
    local.get<Id>(interactiveApi + '/:id', async ({ params }) => sessions.view(params.id));
    local.get<{ Params: { id: string; sequence: string } }>(interactiveApi + '/:id/observations/:sequence',
      async ({ params }) => sessions.observation(params.id, Number(params.sequence)));
    local.get<{ Params: { id: string; sequence: string } }>(interactiveApi + '/:id/fleet/:sequence',
      async ({ params }) => sessions.fleet(params.id, Number(params.sequence)));
    local.post<Id>(interactiveApi + '/:id/commands', { bodyLimit: guiersBudget.requestBytes },
      async ({ params, body }) => sessions.command(params.id, body));
    local.post<Id>(interactiveApi + '/:id/replay', async ({ params, body }, reply) =>
      reply.code(201).send(await sessions.replay(params.id, record(body ?? {}).sequence)));
    local.get(interactiveApi + '/snapshots', async () => ({ snapshots: await sessions.snapshots() }));
    local.post<Id>(interactiveApi + '/:id/snapshots', async ({ params, body }, reply) => {
      const snapshot = await sessions.saveSnapshot(params.id, record(body).expectedSequence);
      return reply.code(201).send({ id: snapshot.id });
    });
    local.post<Id>(interactiveApi + '/snapshots/:id/restore', async ({ params, body }, reply) =>
      reply.code(201).send(await sessions.restoreSnapshot(params.id, record(body).mode)));
    local.post<Id>(interactiveApi + '/:id/interrupt', async ({ params, body }) =>
      sessions.interruptAtSnapshot(params.id, record(body).snapshotId));
    // Exchange uses the same local origin checks as session creation. The
    // catalog validates hashes and refuses to replace a different archive.
    local.get<Id>(interactiveApi + '/:id/export', async ({ params }) => sessions.export(params.id));
    local.post(interactiveApi + '/import', { bodyLimit: Math.min(archiveLimit, guiersBudget.responseBytes) },
      async ({ body }, reply) => reply.code(201).send(sessions.import(body)));
  });
}
