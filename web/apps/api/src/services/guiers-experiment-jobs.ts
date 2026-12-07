import { randomUUID } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { catalog, ApiError } from '../../../../packages/contracts/index.js';
import type { CampaignPreview } from '../../../../packages/contracts/guiers-campaign.js';
import type { ExperimentEntry, ExperimentLineage, ExperimentManifest,
  ScenarioRecord, WorkshopSession } from '../../../../packages/contracts/guiers-experiments.js';
import type { FishingReserve } from '../../../../packages/contracts/guiers-reserves.js';
import type { Engine, Graph6dFailure } from './engine.js';
import { guiersBudget, guiersFineArchiveTimeout } from './guiers-budget.js';
import type { PreparedCampaign } from './guiers-campaign.js';
import { archiveError, ExperimentStore, metadataDefaults } from './guiers-experiment-store.js';
import { pressureSummary, scientificReplayEqual, storeResult, summarizeCampaign, summarizeResult } from './guiers-experiment-results.js';
import { readEcologicalBundle } from './guiers-resolution.js';

type ArchivedJob = {
  prepared: PreparedCampaign;
  title?: string;
  session?: WorkshopSession | undefined;
  scenario?: ScenarioRecord | undefined;
  lineage?: ExperimentLineage;
  comparison?: { id: string; original: CampaignPreview; reserve: FishingReserve; coefficient: number | null };
  replay?: ExperimentManifest;
  exactInput?: string | undefined;
};

export class ExperimentJobs {
  private current?: { id: string; abort: AbortController; completion: Promise<void>; phase: string };
  private persistenceFailures = new Map<string, string>();

  constructor(readonly store: ExperimentStore, private readonly engine: Engine, private readonly report: (error: unknown) => void) {}

  checkAvailable() {
    if (this.current) throw archiveError('Une exécution archivée est déjà en cours.', 409);
    if (!this.engine.runGuiersCampaign) throw archiveError('Campagnes natives indisponibles.', 503);
  }

  start(job: ArchivedJob) {
    this.checkAvailable();
    const { preview } = job.prepared;
    const { token: _token, native, document, target, ...preparation } = preview;
    const ecologicalReference = job.prepared.simulation.mode === 'ecology' && target.mode === 'ecology' && target.reference
      ? job.prepared.simulation.plan.reference : undefined;
    const referenceBundle = ecologicalReference ? readEcologicalBundle(ecologicalReference.id) : [];
    const referenceBytes = referenceBundle.reduce((total, [, bytes]) => total + bytes.length, 0);
    this.store.ensureDisk(guiersBudget.responseBytes + 2 * preview.resources.nativeBytes + referenceBytes);
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const settings = this.store.put({ document, target });
    const scenarioId = job.scenario?.id ?? randomUUID();
    const title = job.title || job.session?.defaultTitle || document.configuration.name;
    if (!job.scenario) {
      this.store.save('metadata', scenarioId, metadataDefaults(title));
      this.store.save('scenarios', scenarioId, { id: scenarioId, version: 1, status: 'draft', createdAt,
        documentSha256: document.sha256, sessionId: job.session?.id, lineage: job.lineage, object: settings } satisfies ScenarioRecord);
    } else if (job.scenario.object.sha256 !== settings.sha256) throw archiveError('Le scénario enregistré diffère de la préparation.');
    const ref = this.store.putBytes(Buffer.from(job.exactInput ?? JSON.stringify(native.payload)));
    if (ref.sha256 !== native.sha256) throw archiveError('Empreinte de la charge native incohérente.');
    const { graphId, domainSha256, ecologicalGeometrySha256 } = document.configuration;
    const referenceObjects = Object.fromEntries(referenceBundle.map(([key, bytes]) => [key, this.store.putBytes(bytes)]));
    const manifest: ExperimentManifest = { format: 'guiers-experiment', schemaVersion: 1, id, scenarioId,
      ...(job.session ? { sessionId: job.session.id } : {}), ...(job.lineage ? { lineage: job.lineage } : {}),
      ...(job.comparison ? { comparisonId: job.comparison.id } : {}), createdAt, status: 'prepared',
      qualification: 'not-evaluated', completeness: 'configuration', summary: summarizeCampaign(preview),
      objects: { settings, preparation: this.store.put(preparation), native: ref, ...referenceObjects },
      provenance: { runnerSha256: null, nativeSha256: ref.sha256, campaignSha256: document.sha256, command: native.command,
        engineVersion: null, contractsSha256: process.env.GUIERS_CONTRACTS_SHA256 ?? null,
        gitCommit: process.env.GUIERS_BUILD_COMMIT ?? null, gitDirty: process.env.GUIERS_BUILD_DIRTY === undefined ? null :
          process.env.GUIERS_BUILD_DIRTY === '1', build: process.env.GUIERS_BUILD_ENVIRONMENT ?? null,
        runtime: process.version, platform: `${process.platform}-${process.arch}`,
        budgets: { ...guiersBudget, timeoutMs: guiersFineArchiveTimeout(preview) ?? guiersBudget.timeoutMs,
          archiveBytes: this.store.archiveBytes }, reference: { graphId, domainSha256, ecologicalGeometrySha256 },
        ...(ecologicalReference ? { ecologicalReference } : {}) } };
    this.store.save('metadata', id, metadataDefaults(title));
    const entry = this.store.saveRun(manifest);
    const abort = new AbortController();
    const task = { id, abort, phase: 'prepared', completion: Promise.resolve() };
    this.current = task;
    task.completion = this.execute(task, manifest, job).finally(() => { delete this.current; });
    return entry;
  }

  private async execute(task: NonNullable<ExperimentJobs['current']>, preparedManifest: ExperimentManifest, job: ArchivedJob) {
    const { abort, id } = task;
    const manifest: ExperimentManifest = { ...preparedManifest, startedAt: new Date().toISOString(), status: 'running',
      objects: { ...preparedManifest.objects }, provenance: { ...preparedManifest.provenance } };
    const nativeOutputPath = this.store.staging();
    let nativeDiagnostic: Graph6dFailure | undefined;
    let calculated = false;
    try {
      this.store.saveRun(manifest);
      task.phase = 'native';
      const runner = await this.engine.guiersWorkshopRunner?.();
      if (runner) {
        if (job.exactInput && runner.sha256 !== job.replay?.provenance.runnerSha256)
          throw archiveError('Le runner actif ne correspond pas à l’empreinte d’origine.');
        manifest.provenance.runnerSha256 = runner.sha256;
        manifest.provenance.engineVersion = catalog.engineVersion;
        this.store.saveRun(manifest);
      }
      const run = await this.engine.runGuiersCampaign!(job.prepared, abort.signal, diagnostic => { nativeDiagnostic = diagnostic; },
        { runId: id, nativeOutputPath, ...(job.exactInput === undefined ? {} : { input: job.exactInput }) });
      calculated = true;
      if (run.result.runId !== id || run.campaignSha256 !== manifest.provenance.campaignSha256 ||
          run.nativeSha256 !== manifest.provenance.nativeSha256 ||
          (runner && runner.sha256 !== run.runnerSha256)) throw archiveError('Identité du résultat natif incohérente.');
      if (abort.signal.aborted) throw new ApiError('CANCELLED', 'Exécution annulée.', 499);
      task.phase = 'persisting';
      manifest.provenance.runnerSha256 = run.runnerSha256;
      manifest.provenance.engineVersion = catalog.engineVersion;
      manifest.summary = { ...manifest.summary, ...summarizeResult(run),
        ...(job.comparison ? { pressure: pressureSummary(run, job.comparison.original, job.comparison.reserve, job.comparison.coefficient) } : {}) };
      manifest.objects.nativeOutput = await this.store.adopt(nativeOutputPath);
      storeResult(this.store, run, manifest.objects);
      if (job.replay?.status === 'completed') {
        const scientificEqual = scientificReplayEqual(this.store, job.replay, manifest);
        manifest.replay = { binaryEqual: manifest.objects.nativeOutput.sha256 === job.replay.objects.nativeOutput?.sha256,
          scientificEqual, toleranceAssessment: scientificEqual ? 'equal' : 'not-evaluated' };
      }
      this.store.saveRun({ ...manifest, status: 'completed', finishedAt: new Date().toISOString(),
        qualification: 'exploratory', completeness: 'complete' });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'GUIERS_ARCHIVE_WRITE';
      const message = error instanceof Error ? error.message : String(error);
      const cancelled = abort.signal.aborted || code === 'CANCELLED';
      if (calculated && !cancelled) this.rememberFailure(id, `Calcul natif réussi. Échec d’archivage : ${message}`);
      if (nativeDiagnostic) {
        // Only portable fields go into the archive.
        const { runnerPath: _machinePath, ...portable } = nativeDiagnostic;
        nativeDiagnostic = portable as Graph6dFailure;
      }
      const objects = { ...preparedManifest.objects };
      try {
        if (existsSync(nativeOutputPath) && nativeDiagnostic?.nativeCode && !cancelled)
          objects.nativeOutput = await this.store.adopt(nativeOutputPath);
        this.store.saveRun({ ...manifest, objects, summary: preparedManifest.summary, completeness: 'configuration',
          status: cancelled ? 'cancelled' : 'failed', finishedAt: new Date().toISOString(),
          qualification: code === 'NUMERICAL_DOMAIN' ? 'numerical-criteria-failed' : 'not-evaluated',
          diagnostic: { code: cancelled ? 'CANCELLED' : code,
            message: this.persistenceFailures.get(id) ?? message, ...(nativeDiagnostic ? { native: nativeDiagnostic } : {}) } });
      } catch (writeError) {
        this.rememberFailure(id, `${calculated ? 'Calcul natif réussi. ' : ''}Échec de persistance : ${message}`);
        this.report(writeError);
      }
      if (!cancelled) this.report(error);
    } finally {
      try { rmSync(nativeOutputPath, { force: true }); } catch (error) { this.report(error); }
    }
  }

  private rememberFailure(id: string, message: string) {
    this.persistenceFailures.set(id, message);
    if (this.persistenceFailures.size > 32) this.persistenceFailures.delete(this.persistenceFailures.keys().next().value!);
  }

  entry(id: string): ExperimentEntry {
    const entry = this.store.run(id);
    if (this.current?.id === id || !['prepared', 'running'].includes(entry.manifest.status)) return entry;
    const message = this.persistenceFailures.get(id);
    const recovered: ExperimentManifest = { ...entry.manifest, status: 'failed',
      diagnostic: { code: message ? 'GUIERS_ARCHIVE_WRITE' : 'INTERRUPTED',
        message: message ?? 'L’exécution n’a pas été finalisée avant l’arrêt du service.' } };
    try { return this.store.saveRun(recovered); }
    catch { return { manifest: recovered, manifestSha256: entry.manifestSha256 }; }
  }

  progress(id: string) {
    return this.current?.id === id ? this.current.phase : undefined;
  }

  cancel(id: string) {
    if (this.current?.id !== id) return this.entry(id);
    if (this.current.phase !== 'persisting') this.current.abort.abort();
    return this.store.run(id);
  }

  async close() {
    const task = this.current;
    if (!task) return;
    if (task.phase !== 'persisting') task.abort.abort();
    await task.completion;
  }
}
