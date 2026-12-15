import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { nativeRequest, attachResultUnits } from '../../../../packages/contracts/units.js';
import { isDeepStrictEqual } from 'node:util';
import { ApiError, catalog, runnerCapabilities, parseResult, parseWrapperResult, validateRequest, type RunRequest, type RunResult, type RunResultV2 } from '../../../../packages/contracts/index.js';
import type { Config } from '../config/index.js';
import { isGraph6dScenario, parseGraph6dConfiguration, parseGraph6dConfiguredResult, parseGraph6dResult,
  type Graph6dConfiguration, type Graph6dConfiguredResult, type Graph6dResult, type Graph6dScenario } from '../../../../packages/contracts/graph6d.js';
import { genericGraphLimits, parseGenericGraph, parseGenericGraphV2, parseGenericGraphResult,
  type GenericGraphConfiguration, type GenericGraphResult } from '../../../../packages/contracts/graph-generic.js';
import type { MobilityRequest, MobilityResult } from '../../../../packages/contracts/guiers-mobility.js';
import { planMobility, readMobilityResult } from './guiers-mobility.js';
import { InteractiveProcess } from './guiers-interactive-process.js';
import type { FishingRequest, FishingResult } from '../../../../packages/contracts/guiers-fishing.js';
import { planFishing, readFishingResult } from './guiers-fishing.js';
import type { CoupledRequest, CoupledResult } from '../../../../packages/contracts/guiers-coupled.js';
import { planCoupled, readCoupledResult, readEcologyResult } from './guiers-coupled.js';
import { planEcology } from './guiers-ecology.js';
import { checkGuiersArchiveMemory, checkGuiersAvailableMemory, estimateGuiersMemory, guiersBudget, guiersFineArchiveTimeout } from './guiers-budget.js';
import type { PreparedCampaign } from './guiers-campaign.js';
import type { CampaignRun } from '../../../../packages/contracts/guiers-campaign.js';
import type { EcologyRequest, EcologyResult } from '../../../../packages/contracts/guiers-ecology.js';
import { planWorkshop, readWorkshopNative } from './guiers-workshop.js';
import workshopProbe from './guiers-workshop-probe.json' with { type: 'json' };
import { workshopArchiveBytes, workshopNativeBudgetMs, type WorkshopRequest, type WorkshopResult } from '../../../../packages/contracts/guiers-workshop.js';
import type { EngineStatus } from '../../../../packages/contracts/engine-status.js';
import { EngineSlots } from './engine-slots.js';

// 82 aligned series of up to 10,001 doubles. This budget applies only to 6D.
const graph6dStdoutLimit = 24 * 1024 * 1024;
const configuredGraph6dCommand = '--graph6d-configured';

type RunnerResult = { value: unknown; exitCode: number | null; stderr: string };
type NativeAdmission = { kind: 'probe' } | { kind: 'ecology'; memoryBytes?: number };
export type CampaignExecutionOptions = { runId: string; nativeOutputPath: string; input?: string };
export type Graph6dFailure = {
  runnerPath: string; command: string; exitCode: number | null; code: string;
  nativeCode?: string; nativeMessage?: string; engineCategory?: number; engineCode?: number;
  stderr: string;
};

class RunnerProcessError extends ApiError {
  constructor(error: ApiError, readonly exitCode: number | null, readonly stderr: string) {
    super(error.code, error.message, error.httpStatus);
    this.cause = stderr;
  }
}

function graph6dNativeError(result: RunnerResult) {
  const failure = result.value as { schemaVersion?: unknown; status?: unknown; error?: {
    code?: unknown; message?: unknown; engineCategory?: unknown; engineCode?: unknown;
  } } | null;
  const error = failure?.error;
  if (result.exitCode === 0 || failure?.schemaVersion !== 1 || failure.status !== 'failed' ||
      typeof error?.code !== 'string' || typeof error.message !== 'string') return;
  return {
    nativeCode: error.code.slice(0, 128),
    nativeMessage: error.message.slice(0, 1024),
    ...(Number.isInteger(error.engineCategory) && Number.isInteger(error.engineCode) ?
      { engineCategory: Number(error.engineCategory), engineCode: Number(error.engineCode) } : {}),
  };
}

function nativeProjectError(code?: string, label = '6D'): ApiError {
  switch (code) {
    case 'INVALID_ARGUMENT':
      return new ApiError('RUNNER_INCOMPATIBLE', `Runner does not support configured native ${label} runs`, 502);
    case 'INVALID_JSON':
    case 'INVALID_MODEL':
      return new ApiError(code, `Native runner rejected the ${label} configuration`, 400);
    case 'NATIVE_PROJECT_NOT_FOUND':
      return new ApiError(code, `Native ${label} project or component registry is unavailable`, 502);
    case 'NATIVE_PROJECT_LOAD_ERROR':
      return new ApiError(code, `Native ${label} project could not be loaded`, 502);
    case 'INITIALIZATION_ERROR':
      return new ApiError(code, `Native ${label} project could not be initialized`, 502);
    case 'EXECUTION_ERROR':
    case 'OBSERVATION_ERROR':
    case 'INTERNAL_ERROR':
      return new ApiError(code, `Native ${label} simulation failed`, 502);
    case 'COMPUTATION_LIMIT':
      return new ApiError(code, 'Native graph exceeded its observation or event budget', 422);
    case 'MEMORY_LIMIT':
      return new ApiError(code, `Native ${label} memory allocation failed`, 502);
    case 'LIMIT_EXCEEDED':
      return new ApiError('OUTPUT_LIMIT', `Native ${label} response exceeds the size limit`, 502);
    default:
      return new ApiError('RUNNER_PROTOCOL_ERROR', `Invalid configured native ${label} response`, 502);
  }
}

// An interface boundary for future asynchronous jobs; no scientific logic here.
export interface Engine {
  describe(signal?: AbortSignal): Promise<typeof catalog>;
  capabilities?(signal?: AbortSignal): Promise<typeof runnerCapabilities>;
  run(request: RunRequest, signal?: AbortSignal): Promise<RunResult | RunResultV2>;
  runGraph6d?(scenario: Graph6dScenario, signal?: AbortSignal): Promise<Graph6dResult>;
  runConfiguredGraph6d?(configuration: Graph6dConfiguration, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Graph6dConfiguredResult>;
  runGenericGraph?<Graph extends GenericGraphConfiguration>(configuration: Graph, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<GenericGraphResult<Graph>>;
  runGuiersMobility?(configuration: MobilityRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Omit<MobilityResult, 'runId'>>;
  runGuiersFishing?(configuration: FishingRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Omit<FishingResult, 'runId'>>;
  runGuiersCoupled?(configuration: CoupledRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Omit<CoupledResult, 'runId'>>;
  runGuiersEcology?(configuration: EcologyRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Omit<EcologyResult, 'runId'>>;
  runGuiersCampaign?(prepared: PreparedCampaign, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void, options?: CampaignExecutionOptions): Promise<CampaignRun>;
  guiersWorkshopRunner?(): Promise<{ sha256: string }>;
  openGuiersInteractive?(): Promise<{ process: InteractiveProcess; runnerSha256: string }>;
  status?(): EngineStatus;
  runGuiersWorkshop?(configuration: WorkshopRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Omit<WorkshopResult, 'source' | 'physical'> &
      { physical: Omit<CoupledResult, 'runId'> }>;
  close(): Promise<void>;
}
export type LaunchProcess = (executable: string, args: string[]) => ChildProcessWithoutNullStreams;
const launchRunner: LaunchProcess = (executable,args) => spawn(executable,args,{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
export class ProcessEngine implements Engine {
  private readonly children = new Set<ChildProcessWithoutNullStreams>();
  private readonly pending = new Set<Promise<unknown>>();
  private readonly slots: EngineSlots;
  private workshopHandshake?: Promise<{ sha256: string }>;
  constructor(private readonly config: Config, private readonly launch: LaunchProcess = launchRunner) {
    this.slots = new EngineSlots(config.maxConcurrent);
  }

  status() { return this.slots.status(); }

  async openGuiersInteractive() {
    const { sha256: runnerSha256 } = await this.guiersWorkshopRunner();
    if (createHash('sha256').update(await readFile(this.config.runnerPath)).digest('hex') !== runnerSha256)
      throw new ApiError('RUNNER_INCOMPATIBLE', 'Le binaire du runner a changé. Redémarrer l’atelier.', 503);
    const { value, exitCode } = await this.invoke(['--guiers-interactive-version'], '');
    if (exitCode !== 0 || !isDeepStrictEqual(value, { schemaVersion: 1, protocol: 'guiers-interactive' }))
      throw new ApiError('RUNNER_INCOMPATIBLE', 'Le runner ne prend pas en charge le protocole interactif 11G.', 503);
    const slot = this.slots.openInteractive(guiersBudget.responseBytes);
    let child: ChildProcessWithoutNullStreams;
    try { child = this.launch(this.config.runnerPath, ['--guiers-interactive']); }
    catch {
      this.slots.release(slot);
      throw new ApiError('ENGINE_UNAVAILABLE', 'Impossible de démarrer le runner interactif.', 503);
    }
    this.children.add(child);
    const process = new InteractiveProcess(child, this.config.maxStderrBytes);
    if (child.pid !== undefined) slot.status.pid = child.pid;
    slot.interactiveState = () => !process.live ? 'stopping' : process.calculating ? 'running' : 'waiting';
    const closed = process.closed.then(() => {
      this.children.delete(child);
      this.pending.delete(closed);
      this.slots.release(slot);
    });
    this.pending.add(closed);
    return { process, runnerSha256 };
  }

  private async invoke(args: string[], input: string, signal?: AbortSignal,
    maxStdoutBytes = this.config.maxStdoutBytes, timeoutMs = this.config.timeoutMs,
    nativeOutputPath?: string, admission?: NativeAdmission): Promise<RunnerResult> {
    const command = admission?.kind === 'probe' ? 'sonde atelier' : args[0] ?? 'simulation';
    const queue = admission?.kind === 'ecology' ? { ...admission, waitMs: this.config.timeoutMs } : undefined;
    return this.slots.run(command, maxStdoutBytes, async slot => {
      const pending = new Promise<RunnerResult>((resolve,reject) => {
        // The executable path comes only from trusted server configuration.
        let child: ChildProcessWithoutNullStreams;
        try { child = this.launch(this.config.runnerPath,args); }
        catch { throw new ApiError('ENGINE_UNAVAILABLE','Cannot start configured runner',503); }
        this.children.add(child);
        if (child.pid !== undefined) slot.status.pid = child.pid;
        child.once('spawn', () => { if (slot.status.state === 'starting') slot.status.state = 'running'; });
        let error: ApiError | undefined;
        let inputFailed = false;
        const out: Buffer[] = [];
        const diagnostics: Buffer[] = [];
        let stdoutBytes=0, stderrBytes=0;
        const stop = (reason: ApiError) => {
          if (error) return;
          error = reason;
          slot.status.state = 'stopping';
          child.kill('SIGKILL');
        };
        const abort = () => stop(new ApiError('CANCELLED','Exécution annulée.',499));
        const timer=setTimeout(()=>stop(new ApiError('ENGINE_TIMEOUT','Runner deadline exceeded',504)),timeoutMs);
        signal?.addEventListener('abort',abort,{once:true});
        child.on('error',()=>{error ??= new ApiError('ENGINE_UNAVAILABLE','Cannot start configured runner',503);});
        child.stdin.on('error',()=>{inputFailed = true;});
        const collect = (chunk: Buffer) => {
          stdoutBytes+=chunk.length;
          if (stdoutBytes > maxStdoutBytes) stop(new ApiError('OUTPUT_LIMIT',
            `Runner stdout: ${stdoutBytes} octets demandés, ${maxStdoutBytes} disponibles.`, 502));
          return !error;
        };
        const spool = nativeOutputPath && pipeline(child.stdout, new Transform({
          transform(chunk: Buffer, _encoding, done) { done(null, collect(chunk) ? chunk : undefined); },
        }), createWriteStream(nativeOutputPath, { flags: 'wx' })).catch(() => {
          stop(new ApiError('GUIERS_ARCHIVE_WRITE', 'Échec de l’écriture de la sortie native.', 507));
        });
        if (!nativeOutputPath) child.stdout.on('data', (chunk: Buffer) => { if (collect(chunk)) out.push(chunk); });
        // stderr is diagnostic data, never parsed as JSON or returned as a success.
        child.stderr.on('data',(chunk: Buffer)=>{
          const remaining = this.config.maxStderrBytes - stderrBytes;
          if (remaining > 0) diagnostics.push(chunk.subarray(0, remaining));
          stderrBytes+=chunk.length;
          if(stderrBytes>this.config.maxStderrBytes) stop(new ApiError('OUTPUT_LIMIT','Runner stderr limit exceeded',502));
        });
        child.once('close', async (code)=>{
          clearTimeout(timer); signal?.removeEventListener('abort',abort); this.children.delete(child);
          delete slot.status.pid;
          slot.status.state = 'finalizing';
          await spool;
          const stderr = Buffer.concat(diagnostics).toString('utf8');
          if (signal?.aborted) error ??= new ApiError('CANCELLED', 'Exécution annulée.', 499);
          if(error) return reject(new RunnerProcessError(error, code, stderr));
          const protocolError = (message: string) =>
            reject(new RunnerProcessError(new ApiError('RUNNER_PROTOCOL_ERROR', message, 502), code, stderr));
          if (inputFailed && code === 0) return protocolError('Runner input stream failed');
          let value: unknown;
          try { value=JSON.parse(nativeOutputPath ? await readFile(nativeOutputPath, 'utf8') : Buffer.concat(out).toString('utf8')); }
          catch { return protocolError(inputFailed ? 'Runner input stream failed' : 'Runner returned invalid JSON'); }
          if (signal?.aborted) return reject(new RunnerProcessError(new ApiError('CANCELLED', 'Exécution annulée.', 499), code, stderr));
          resolve({value,exitCode:code,stderr});
        });
        // A metadata probe can exit before Node writes even an empty chunk
        // to the POSIX pipe. Only send a payload when the command takes one.
        if (input.length === 0) child.stdin.end();
        else child.stdin.end(input);
      });
      this.pending.add(pending);
      try { return await pending; } finally { this.pending.delete(pending); }
    }, signal, queue);
  }
  async describe(signal?: AbortSignal): Promise<typeof catalog> {
    const { value, exitCode } = await this.invoke(['--describe'],'',signal);
    if(exitCode!==0 || !isDeepStrictEqual(value,catalog)) throw new ApiError('RUNNER_PROTOCOL_ERROR','Runner catalogue/version mismatch; rebuild runner and API together',502);
    return catalog;
  }
  async capabilities(signal?: AbortSignal): Promise<typeof runnerCapabilities> {
    try {
      // The historical atomic catalogue remains a separate, exact handshake.
      await this.describe(signal);
      const { value, exitCode } = await this.invoke(['--capabilities'],'',signal);
      if (exitCode !== 0 || !isDeepStrictEqual(value,runnerCapabilities)) {
        throw new ApiError('RUNNER_INCOMPATIBLE','Runner lacks the matching JSON v3/result v2 capabilities; rebuild the Test 8O runner with the API',502);
      }
      return runnerCapabilities;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'RUNNER_PROTOCOL_ERROR') {
        throw new ApiError('RUNNER_INCOMPATIBLE','Runner catalogue or capability protocol does not match the API; rebuild runner and API together',502);
      }
      throw error;
    }
  }
  async run(request: RunRequest, signal?: AbortSignal): Promise<RunResult | RunResultV2> {
    validateRequest(request);
    const effective = structuredClone(request);
    effective.limits = { ...this.config.engineLimits };
    for(const key of Object.keys(this.config.engineLimits) as (keyof Config['engineLimits'])[]) {
      effective.limits[key] = Math.min(request.limits?.[key] ?? this.config.engineLimits[key],this.config.engineLimits[key]);
    }
    if (effective.schemaVersion >= 2) {
      effective.limits.maxDepth = Math.min(request.limits?.maxDepth ?? 8, this.config.maxDepth ?? 8);
      effective.limits.maxInstances = Math.min(request.limits?.maxInstances ?? 512, this.config.maxInstances ?? 512);
    }
    if (effective.schemaVersion === 3) {
      for (const key of Object.keys(this.config.wrapperLimits) as (keyof Config['wrapperLimits'])[]) {
        effective.limits[key] = Math.min(request.limits?.[key] ?? this.config.wrapperLimits[key],this.config.wrapperLimits[key]);
      }
    }
    validateRequest(effective);
    if (effective.schemaVersion === 3) await this.capabilities(signal);
    const compiled = nativeRequest(effective);
    validateRequest(compiled);
    const { value, exitCode } = await this.invoke([],JSON.stringify(compiled),signal);
    if(exitCode!==0) {
      const failure = value as { schemaVersion?: unknown; status?: unknown; error?: { code?: unknown; message?: unknown; engineCategory?: unknown; engineCode?: unknown; diagnostics?: import('../../../../packages/contracts/index.js').StructuralDiagnostic[] } } | null;
      if(!failure || failure.schemaVersion!==1 || failure.status!=='failed' || typeof failure.error?.code!=='string' || typeof failure.error.message!=='string') throw new ApiError('RUNNER_PROTOCOL_ERROR','Runner failed without a valid error envelope',502);
      const allowed = new Set(['INVALID_JSON','INVALID_MODEL','UNKNOWN_COMPONENT','INVALID_PARAMETER','INVALID_REFERENCE','INVALID_CONNECTION','INVALID_TIME','INITIALIZATION_ERROR','EXECUTION_ERROR','LIMIT_EXCEEDED','OBSERVATION_ERROR','INTERNAL_ERROR','SERIALIZATION_ERROR','DEFINITION_NOT_FOUND','INVALID_EXTERNAL_PORT','INVALID_SCOPE','RECURSIVE_DEFINITION','HIERARCHY_DEPTH','EXPANSION_LIMIT','NATIVE_CONSTRUCTION_ERROR','INVALID_EXPERIMENT','UNSUPPORTED_EXPERIMENT','INVALID_FACTOR','INVALID_SELECTION','STRUCTURAL_INCOMPATIBILITY']);
      const detail = failure.error;
      if(!allowed.has(detail.code as string) || (detail.message as string).length>1024) throw new ApiError('RUNNER_PROTOCOL_ERROR','Unknown runner error',502);
      const status = detail.code==='LIMIT_EXCEEDED' ? 422 : ['INTERNAL_ERROR','SERIALIZATION_ERROR'].includes(detail.code as string) ? 502 : 422;
      const engine = Number.isInteger(detail.engineCategory) && Number.isInteger(detail.engineCode) ? { engineCategory:Number(detail.engineCategory),engineCode:Number(detail.engineCode) } : undefined;
      throw new ApiError(detail.code as string,detail.message as string,status,engine,detail.diagnostics);
    }
    return attachResultUnits(effective.schemaVersion === 3 ? parseWrapperResult(value,effective) : parseResult(value,effective), effective);
  }
  async runGraph6d(scenario: Graph6dScenario, signal?: AbortSignal): Promise<Graph6dResult> {
    if (!isGraph6dScenario(scenario)) throw new ApiError('INVALID_MODEL', 'Unknown 6D scenario', 400);
    const { value, exitCode } = await this.invoke(['--graph6d', scenario], '', signal, graph6dStdoutLimit);
    if (exitCode !== 0) throw new ApiError('NATIVE_PROJECT_FAILED', 'Native 6D run failed', 502);
    try {
      return parseGraph6dResult(value, scenario);
    } catch {
      throw new ApiError('RUNNER_PROTOCOL_ERROR', 'Invalid native 6D result', 502);
    }
  }
  async runConfiguredGraph6d(configuration: Graph6dConfiguration, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<Graph6dConfiguredResult> {
    let effective;
    try {
      effective = parseGraph6dConfiguration(configuration);
    } catch (error) {
      throw new ApiError('INVALID_MODEL', (error as Error).message, 400);
    }
    return this.runNativeProject(configuredGraph6dCommand, effective, graph6dStdoutLimit, '6D',
      value => parseGraph6dConfiguredResult(value, effective), signal, reportFailure);
  }
  async runGenericGraph<Graph extends GenericGraphConfiguration>(configuration: Graph, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void): Promise<GenericGraphResult<Graph>> {
    let effective;
    const dated = process.env.IRRITATOR_SPATIAL_NATIVE_OBSERVATION === '1';
    try {
      effective = (configuration.schemaVersion === 2 ? parseGenericGraphV2(configuration, dated)
        : parseGenericGraph(configuration)) as Graph;
    } catch (error) {
      throw new ApiError('INVALID_MODEL', (error as Error).message, 400);
    }
    const nativeSpatialRequested = dated && effective.schemaVersion === 2 &&
      (effective.observationProfile === 'spatial' || effective.observationProfile === 'spatial-flux');
    const result = await this.runNativeProject('--graph-generic', effective, genericGraphLimits.responseBytes, 'generic graph',
      value => parseGenericGraphResult(value, effective), signal, reportFailure);
    if (nativeSpatialRequested && !result.observationProvenance)
      throw new ApiError('RUNNER_INCOMPATIBLE', 'Runner lacks native Spatial observation', 502);
    return result;
  }
  async runGuiersMobility(configuration: MobilityRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void) {
    checkGuiersAvailableMemory();
    const plan = planMobility(configuration);
    return this.runNativeProject('--guiers-mobility', plan.nativeRequest, guiersBudget.responseBytes, 'Guiers mobility',
      value => readMobilityResult(value, plan), signal, reportFailure, this.guiersTimeout());
  }
  async runGuiersFishing(configuration: FishingRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void) {
    checkGuiersAvailableMemory();
    const plan = planFishing(configuration);
    return this.runNativeProject('--guiers-fishing', plan.nativeRequest, guiersBudget.responseBytes, 'Guiers fishing',
      value => readFishingResult(value, plan), signal, reportFailure, this.guiersTimeout());
  }
  async runGuiersCoupled(configuration: CoupledRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void) {
    checkGuiersAvailableMemory();
    const plan = planCoupled(configuration);
    return this.runNativeProject('--guiers-coupled', plan.nativeRequest, guiersBudget.responseBytes, 'Guiers coupled',
      value => readCoupledResult(value, plan), signal, reportFailure, this.guiersTimeout());
  }
  async runGuiersEcology(configuration: EcologyRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void) {
    const plan = planEcology(configuration);
    const admission: NativeAdmission = { kind: 'ecology' };
    if (!configuration.ecology.mechanisms.fishing && !configuration.ecology.mechanisms.diffusion) {
      admission.memoryBytes = estimateGuiersMemory({ estimatedNativeModels: plan.biologicalModels, stages: 0,
        estimatedObservationValues: plan.estimatedObservationValues, nativeBytes: plan.bytes });
    }
    return this.runNativeProject('--guiers-coupled', plan.nativeRequest, guiersBudget.responseBytes, 'Guiers 11C',
      value => readEcologyResult(value, plan), signal, reportFailure, this.guiersTimeout(), undefined, admission);
  }
  private guiersTimeout() {
    return guiersBudget.processMemoryBytes ? guiersBudget.timeoutMs : this.config.timeoutMs;
  }
  async runGuiersCampaign({ preview, simulation }: PreparedCampaign, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void, options?: CampaignExecutionOptions): Promise<CampaignRun> {
    if (options) checkGuiersArchiveMemory(preview.resources);
    else checkGuiersAvailableMemory();
    const runner = await this.guiersWorkshopRunner();
    const provenance = { runnerSha256: runner.sha256, nativeSha256: preview.native.sha256,
      campaignSha256: preview.document.sha256 };
    const runId = options?.runId ?? randomUUID();
    const { payload, command } = preview.native;
    const { mode, plan } = simulation;
    const { responseBytes } = guiersBudget;
    const archiveTimeout = options?.nativeOutputPath ? guiersFineArchiveTimeout(preview) : undefined;
    const timeout = archiveTimeout ?? this.guiersTimeout();
    if (mode === 'fishing') {
      const result = await this.runNativeProject(command, payload, responseBytes, 'Guiers campaign',
        value => readFishingResult(value, plan), signal, reportFailure, timeout, options);
      return { ...provenance, mode, result: { ...result, runId } };
    }
    if (mode === 'ecology') {
      const result = await this.runNativeProject(command, payload, responseBytes, 'Guiers campaign 11C',
        value => readEcologyResult(value, plan), signal, reportFailure, timeout, options);
      return { ...provenance, mode, result: { ...result, runId } };
    }
    const result = await this.runNativeProject(command, payload, responseBytes, 'Guiers coupled campaign',
      value => readCoupledResult(value, plan), signal, reportFailure, timeout, options);
    return { ...provenance, mode, result: { ...result, runId } };
  }
  guiersWorkshopRunner() {
    return this.workshopHandshake ??= this.checkWorkshopRunner().catch(error => {
      delete this.workshopHandshake;
      throw error;
    });
  }
  private async checkWorkshopRunner() {
    const executable = await readFile(this.config.runnerPath).catch(() => {
      throw new ApiError('ENGINE_UNAVAILABLE', 'Binaire du moteur local introuvable.', 503);
    });
    await this.runNativeProject('--guiers-coupled', workshopProbe, 2 * 1024 * 1024, 'Guiers 10D', value => {
      const trace = (value as { nativeSpatialChoice?: { anticipation?: { provenance?: string }; modelSelection?: { alpha?: number } } })
        ?.nativeSpatialChoice;
      if (trace?.anticipation?.provenance !== 'native-simulation-wrapper-guiers-10d-v1' || trace.modelSelection?.alpha !== 0)
        throw new ApiError('RUNNER_INCOMPATIBLE', 'Le moteur local doit prendre en charge le superviseur 10D.', 503);
    }, undefined, undefined, undefined, undefined, { kind: 'probe' });
    return { sha256: createHash('sha256').update(executable).digest('hex') };
  }
  async runGuiersWorkshop(request: WorkshopRequest, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void) {
    const started = performance.now();
    const runner = await this.guiersWorkshopRunner();
    const workshop = planWorkshop(request);
    const result = await this.runNativeProject('--guiers-coupled', workshop.nativeRequest, workshopArchiveBytes, 'Guiers 10F',
      value => readWorkshopNative(value, workshop), signal, reportFailure,
      Math.min(this.config.timeoutMs, workshopNativeBudgetMs + 5_000));
    return { schemaVersion: 1 as const, request, runner, ...result,
      inputs: { accounts: workshop.accounts, trips: workshop.trips, plan: workshop.nativeRequest,
        ...(workshop.choice ? { choice: workshop.choice } : {}), ...(workshop.reserves ? { reserves: workshop.reserves } : {}) },
      timing: { nativeMs: result.physical.diagnostics.nativeMs, serviceMs: performance.now() - started } };
  }
  private async runNativeProject<Result>(command: string, effective: unknown, stdoutLimit: number, label: string,
    parse: (value: unknown) => Result, signal?: AbortSignal,
    reportFailure?: (diagnostic: Graph6dFailure) => void, timeoutMs?: number, options?: CampaignExecutionOptions,
    admission?: NativeAdmission): Promise<Result> {
    let result: RunnerResult | undefined;
    try {
      result = await this.invoke([command], options?.input ?? JSON.stringify(effective), signal, stdoutLimit, timeoutMs,
        options?.nativeOutputPath, admission);
      if (result.exitCode !== 0) {
        const failure = graph6dNativeError(result);
        if (label.startsWith('Guiers') && failure?.nativeCode && failure.nativeMessage &&
            ['COMPUTATION_LIMIT', 'OUTPUT_LIMIT', 'MEMORY_LIMIT'].includes(failure.nativeCode))
          throw new ApiError(failure.nativeCode, failure.nativeMessage, 422);
        if (command === '--guiers-coupled' && failure?.nativeCode === 'NUMERICAL_DOMAIN')
          throw new ApiError(failure.nativeCode, failure.nativeMessage, 422);
        if (command === '--guiers-coupled' && failure?.nativeCode === 'OUTPUT_LIMIT')
          throw nativeProjectError('LIMIT_EXCEEDED', label);
        throw nativeProjectError(failure?.nativeCode, label);
      }
      try {
        return parse(result.value);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (label === 'Guiers 10F' && error instanceof Error)
          throw new ApiError('RUNNER_PROTOCOL_ERROR', error.message, 502);
        throw nativeProjectError(undefined, label);
      }
    } catch (error) {
      if (error instanceof ApiError && error.code !== 'CANCELLED' && error.code !== 'ENGINE_BUSY') {
        const process = error instanceof RunnerProcessError ? error : result;
        reportFailure?.({
          runnerPath: this.config.runnerPath, command,
          exitCode: process?.exitCode ?? null, code: error.code, stderr: process?.stderr.slice(0, 4096) ?? '',
          ...(result && graph6dNativeError(result)),
        });
      }
      throw error;
    }
  }
  async close(): Promise<void> {
    this.slots.close();
    for(const child of this.children) child.kill('SIGKILL');
    await Promise.allSettled(this.pending);
  }
}
