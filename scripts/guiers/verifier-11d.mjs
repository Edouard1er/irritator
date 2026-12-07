import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import catalog from '../../web/packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };

const [runner, api, evidence] = process.argv.slice(2);
const sha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
const times = [0.25, 1.25, 2.25, 3.25, 4.25];
const trace = JSON.parse(execFileSync(runner, ['--guiers-fishing'], { encoding: 'utf8', timeout: 15000,
  input: JSON.stringify({ schemaVersion: 1, endDay: 5, netCount: 1, trips: times.map((startDay, i) => ({
    startDay, speedKmh: 6, stages: [], net: 0, operation: i === 0 ? 0 : i === 4 ? 2 : 1, arrivalStage: 0,
  })) }), windowsHide: true }));
assert.deepEqual(trace.netEmissions.map(row => row.slice(0, 3)), times.map((day, i) => [day, 0, i === 0 ? 0 : i === 4 ? 2 : 1]));
console.log(`Runner SHA-256 ${sha256} · pose, trois relèves, retrait vérifiés`);

if (api) {
  async function post(action, input) {
    const response = await fetch(`${api}/api/v2/guiers-campaign/${action}`, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(45000) });
    assert.equal(response.status, 200, await response.clone().text().then(text => text.slice(0, 400)));
    return response.json();
  }
  const configuration = { schemaVersion: 1, id: 'd4', name: 'Témoin 11D', provenance: 'Vérification du lancement',
    epoch: '2026-01-01', endDay: 7, graphId: catalog.graphId, ecologicalGeometrySha256: catalog.ecologicalGeometrySha256,
    domainSha256: catalog.domainSha256, blockedEdges: [], actors: ['U001'], strategy: { mode: 'fixed', geometryId: 'G1' },
    boats: [{ id: 'P001', ownerId: 'U001', startSite: 'X1', returnSite: 'X1', speedKmh: 6,
      equipment: [{ id: 'F001', lengthKm: 2 }], cycles: [{ id: 'C001', equipmentId: 'F001', departure: { startHour: 6 },
        immersionHours: 96, haulHours: [24, 48, 72], stayAtSite: false }] }] };
  const preview = await post('preview', { configuration, target: { mode: 'coupled', sampleStepDay: 1, betaKmPerDay: 0.05 } });
  const run = await post('run', { token: preview.token });
  assert.equal(run.runnerSha256, sha256);
  assert.equal(run.nativeSha256, preview.native.sha256);
  assert.equal(run.result.recovery.transfers.length, 4);
  assert.ok(Math.abs(run.result.activity.nets[0].cumulativeKmHours - 192) < 1e-9);
  assert.ok(run.result.diagnostics.maximumMassResidualKg < 1e-8);
  writeFileSync(evidence, JSON.stringify({ ...preview.resources, runnerSha256: sha256, nativeSha256: run.nativeSha256,
    transfers: run.result.recovery.transfers, mass: run.result.series.mass.slice(-3), residual: run.result.diagnostics.maximumMassResidualKg }, null, 2));
  console.log('Témoin natif TCP 11D · 192 km·h, quatre transferts, bilan vérifié');
}
