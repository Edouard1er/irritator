import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import catalog from '../../web/packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };

export function scenario(count, cycles, { endDay = 7, stayAtSite = false, hauls = [12], immersion = 24,
  strategy = { mode: 'fixed', geometryId: 'G1' }, sampleStepDay = 1 } = {}) {
  const actors = Array.from({ length: count }, (_, index) => `U${index + 1}`);
  const configuration = { schemaVersion: 1, id: `b${count}-c${cycles}`, name: 'Témoin Guiers 11D.1',
    provenance: 'Banc reproductible 11D.1', epoch: '2026-01-01', endDay, graphId: catalog.graphId,
    ecologicalGeometrySha256: catalog.ecologicalGeometrySha256, domainSha256: catalog.domainSha256,
    blockedEdges: [], actors, strategy, boats: actors.map((ownerId, index) => ({ id: `P${index + 1}`, ownerId,
      startSite: 'X1', returnSite: 'X1', speedKmh: 6, equipment: [{ id: `F${index + 1}`, lengthKm: 2 }],
      cycles: Array.from({ length: cycles }, (_, i) => ({ id: `C${i + 1}`, equipmentId: `F${index + 1}`,
        departure: i ? { restHours: 0 } : { startHour: 6 }, immersionHours: immersion, haulHours: hauls, stayAtSite,
        ...(strategy.mode === 'manual' ? { geometryId: i % 2 ? 'G2' : 'G1' } : {}) })) })) };
  const target = { mode: 'ecology', betaKmPerDay: 0.05, sampleStepDay, ecology: {
    profile: 'historical', biomassKg: 3493.759238072793, distribution: { mode: 'historical' },
    capacity: { mode: 'density', value: 100 }, growthPerDay: 0.1, diffusionFactor: 1,
    mechanisms: { growth: true, diffusion: true, fishing: true },
  } };
  return { configuration, target };
}

export async function request(api, path, input) {
  const start = performance.now();
  const body = JSON.stringify(input);
  const serialized = performance.now();
  const response = await fetch(`${api}/api/v2/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body, signal: AbortSignal.timeout(210_000) });
  const headers = performance.now();
  const text = await response.text();
  const received = performance.now();
  const json = JSON.parse(text);
  return { status: response.status, json, inputBytes: Buffer.byteLength(body), outputBytes: Buffer.byteLength(text),
    serializationMs: serialized - start, headersMs: headers - serialized, transmissionMs: received - headers,
    deserializationMs: performance.now() - received };
}

export function checkCampaign(preview, run) {
  assert.equal(run.nativeSha256, preview.native.sha256);
  assert.equal(run.campaignSha256, preview.document.sha256);
  const { result } = run;
  const activity = run.mode === 'fishing' ? result : result.activity;
  const expected = preview.resources.plannedEffortKmHours;
  const effort = activity.nets.reduce((sum, net) => sum + net.cumulativeKmHours, 0);
  assert.ok(Math.abs(effort - expected) <= 1e-8 * Math.max(1, expected), `${effort} != ${expected}`);
  assert.equal(activity.events.length, preview.resources.trips);
  assert.ok(activity.nets.every(net => net.immersions.every(interval => interval.toDay !== null)));
  if (run.mode === 'fishing') return { effort, events: activity.events.length, activity: activity.diagnostics };
  const { recovery, series, diagnostics } = result;
  assert.ok(diagnostics.maximumMassResidualKg < 1e-8);
  assert.ok(diagnostics.maximumLocalResidualKg < 1e-8);
  assert.equal(recovery.transfers.length, preview.resources.haul + preview.resources.remove);
  const [free, caught] = series.mass.slice(-3);
  const [retained, recovered, residual] = recovery.series.mass.slice(-3);
  const production = series.productionTotalKg?.at(-1) ?? 0;
  assert.ok(Math.abs(retained) < 1e-8 && Math.abs(caught - recovered) < 1e-8);
  assert.ok(Math.abs(free + retained + recovered - production - 3493.759238072793) < 1e-8);
  const values = ['dates', 'cells', 'shares', 'flux', 'mass', 'productionKg', 'productionTotalKg', 'edgeIntegralsKg']
    .reduce((sum, key) => sum + (series[key]?.length ?? 0), 0) +
    Object.values(recovery.series).reduce((sum, array) => sum + array.length, 0);
  return { effort, free, caught, retained, recovered, production, residual, diagnostics, values, dates: series.dates.length,
    activity: activity.diagnostics };
}

async function verify([runner, api, evidence]) {
  const sha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
  if (!api) {
    const boats = Array.from({ length: 101 }, () => ({ startDay: 0.25, speedKmh: 6, stages: [] }));
    const trace = JSON.parse(execFileSync(runner, ['--guiers-mobility'], { encoding: 'utf8', timeout: 15000,
      input: JSON.stringify({ schemaVersion: 1, endDay: 1, boats }), windowsHide: true }));
    assert.equal(trace.emissions.length, 101);
    assert.equal(typeof trace.serializationMs, 'number');
    assert.equal(typeof trace.stdoutWriteMs, 'number');
    console.log(`Runner SHA-256 ${sha256} · garde mémoire et 101 pirogues natives vérifiés`);
    return;
  }
  const attempts = [];
  for (const [count, cycles] of [[100, 3], [50, 3], [25, 3], [10, 3], [1, 3]]) {
    const input = scenario(count, cycles);
    const preview = await request(api, 'guiers-campaign/preview', input);
    if (preview.status !== 200) { attempts.push({ count, cycles, error: preview.json.error }); continue; }
    const run = await request(api, 'guiers-campaign/run', { token: preview.json.token });
    if (run.status !== 200) { attempts.push({ count, cycles, error: run.json.error }); continue; }
    assert.equal(run.json.runnerSha256, sha256);
    const checks = checkCampaign(preview.json, run.json);
    writeFileSync(evidence, JSON.stringify({ input, attempts, resources: preview.json.resources, checks,
      runnerSha256: sha256, nativeSha256: preview.json.native.sha256 }, null, 2));
    console.log(`Témoin natif TCP 11D.1 · ${count} pirogues × ${cycles} cycles · ${checks.effort} km·h · résidu ${checks.residual} kg`);
    return;
  }
  writeFileSync(evidence, JSON.stringify({ runnerSha256: sha256, attempts }, null, 2));
  throw new Error('Aucun témoin de couplage complet conforme.');
}

if (import.meta.main) await verify(process.argv.slice(2));
