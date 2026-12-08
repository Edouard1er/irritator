import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import { ApiError } from '../../../packages/contracts/index.js';
import { ReservePlanError } from './services/guiers-reserves.js';
import { CampaignPlanError } from './services/guiers-campaign.js';
import { FishingPlanConflict } from './services/guiers-fishing.js';
import { readConfig, type Config } from './config/index.js';
import { ProcessEngine, type Engine } from './services/engine.js';
import { routes } from './routes/v1.js';
import { graph6dConfiguredRoutes } from './routes/graph6d.js';
import { genericGraphRoutes } from './routes/graph-generic.js';
import { localGuiersRoutes } from './routes/local-guiers.js';
import { guiersMobilityRoutes } from './routes/guiers-mobility.js';
import { guiersFishingRoutes } from './routes/guiers-fishing.js';
import { guiersWorkshopRoutes } from './routes/guiers-workshop.js';

export function buildApp(config: Config = readConfig(), engine: Engine = new ProcessEngine(config),
  logger: FastifyServerOptions['logger'] = false) {
  const app=Fastify({logger,bodyLimit:config.bodyLimit,requestTimeout:config.timeoutMs+5000,
    ajv:{customOptions:{coerceTypes:false,removeAdditional:false,useDefaults:false,strictNumbers:true}}});
  app.setErrorHandler((error,request,reply)=>{
    if (error instanceof CampaignPlanError || error instanceof FishingPlanConflict)
      return reply.code(error.httpStatus).send({ schemaVersion: 1, status: 'failed', requestId: request.id,
        error: { code: error.code, message: error.message,
          ...(error instanceof CampaignPlanError ? { campaignValidation: error.validation, restriction: error.restriction }
            : { fishingConflict: error.conflict }) } });
    if (error instanceof ReservePlanError) return reply.code(error.httpStatus).send({ schemaVersion: 1,
      status: 'failed', error: { code: error.code, message: error.message, restriction: error.restriction }, requestId: request.id });
    if(error instanceof ApiError) return reply.code(error.httpStatus).send({schemaVersion:1,status:'failed',error:{code:error.code,message:error.message,...error.engine,...(error.diagnostics ? {diagnostics:error.diagnostics} : {})},requestId:request.id});
    const err = error as FastifyError;
    const code = err.validation ? 'INVALID_MODEL' : err.code==='FST_ERR_CTP_BODY_TOO_LARGE' ? 'BODY_TOO_LARGE' : err.statusCode===400 ? 'INVALID_JSON' : 'INTERNAL_ERROR';
    const status = err.validation ? 400 : err.statusCode ?? 500;
    if(status>=500) request.log.error({err:error},'API error');
    const message=status<500 ? err.message : 'Backend internal failure';
    return reply.code(status).send({schemaVersion:1,status:'failed',error:{code,message},requestId:request.id});
  });
  routes(app,engine);
  graph6dConfiguredRoutes(app, engine);
  genericGraphRoutes(app, engine);
  guiersMobilityRoutes(app, engine);
  guiersFishingRoutes(app, engine);
  guiersWorkshopRoutes(app, engine);
  if (config.localGuiers || config.guiersPerimeter) localGuiersRoutes(app, engine, config);
  app.addHook('preClose',async()=>engine.close());
  return app;
}
