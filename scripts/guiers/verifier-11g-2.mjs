import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isolatedInput, localJson, qualifyHttp, qualifyNative } from './verifier-11g.mjs';
import { earlyDay, verifyAnalytical } from './verifier-11g-1.mjs';
import { scenario } from './verifier-11d-1.mjs';

const [path, api, evidence] = process.argv.slice(2);
const runner = resolve(path);
const runnerSha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');

if (api) {
  const reference = await qualifyHttp(api, runnerSha256, 100, { earlyDay, increment: '11G.2 · référence continue', replay: false });
  const early = reference.earlyObservation;
  assert.ok(Math.abs(early.stateDensityKgKm2 - early.quantizedDensityKgKm2) <= .00025 + 1e-9);
  assert.ok(Math.abs(early.nativeFluxKgDay - early.stateReconstructedFluxKgDay) <= .001);
  const input = scenario(100, 3);
  input.configuration.name = 'Qualification 11G.2 · 100 pirogues';
  let view = await localJson(api, '', { ...input, horizonDay: 2 });
  const sourceId = view.archive.id;
  const cells = view.configuration.cellIds.map((_, index) => index);
  async function send(type, parameters = {}) {
    view = await localJson(api, `/${view.archive.id}/commands`, { type,
      expectedSequence: view.last.sequence, ...parameters });
    assert.equal(view.last.status, 'accepted', view.last.diagnostic);
    return view.last;
  }
  const pressure = coefficient => send('applyIntervention', {
    actions: [{ kind: 'pressure', coefficient, cells }], provenance: 'Protocole 11G.2',
    annotation: { kind: 'reported', subject: 'proposal', private: false, text: `Pression à ${coefficient * 100} %.` },
  });
  await send('advanceUntil', { day: earlyDay });
  await send('advanceUntil', { day: .75 });
  const savedState = await pressure(.25);
  assert.equal(savedState.frame.immersedNets.length, 100);
  const saveBegan = performance.now();
  const { id: snapshotId } = await localJson(api, `/${sourceId}/snapshots`, { expectedSequence: savedState.sequence });
  const saveMs = performance.now() - saveBegan;
  const stopped = await localJson(api, `/${sourceId}/interrupt`, { snapshotId });
  assert.equal(stopped.live, false);
  assert.equal(stopped.archive.state, 'interrupted');
  const restoreBegan = performance.now();
  view = await localJson(api, `/snapshots/${snapshotId}/restore`, { mode: 'resume' });
  const restoreMs = performance.now() - restoreBegan;
  assert.notEqual(view.archive.id, sourceId);
  assert.equal(view.archive.lineage.kind, 'native-snapshot');
  assert.deepEqual(view.last.frame, savedState.frame);
  assert.equal(view.last.nextNativeDay, savedState.nextNativeDay);
  await send('advanceUntil', { day: 1.15 });
  await pressure(0);
  await send('extendHorizon', { day: 7 });
  await send('advanceUntil', { day: 2 });
  await pressure(1);
  const final = await send('advanceUntil', { day: 7 });
  assert.equal(final.frame.mass[0], reference.biomassKg);
  assert.equal(final.frame.mass[1], reference.catchKg);
  assert.deepEqual(final.frame.recovery, reference.recovery);
  assert.equal(final.frame.effectiveKmHours, reference.effectiveKmHours);
  assert.ok(final.frame.nominalKmHours > final.frame.effectiveKmHours);
  assert.ok(Math.abs(final.frame.nominalKmHours - final.frame.effectiveKmHours - final.frame.avoidedKmHours) < 1e-8);
  assert.equal(final.frame.physicalSteps, reference.physicalSteps);
  const continuous = await localJson(api, '/' + reference.id);
  assert.deepEqual(final.frame, continuous.last.frame);
  await send('finish');
  const restoredId = view.archive.id;
  view = await localJson(api, `/snapshots/${snapshotId}/restore`, { mode: 'branch' });
  const branchId = view.archive.id;
  assert.notEqual(branchId, restoredId);
  assert.deepEqual(view.last.frame, savedState.frame);
  await pressure(.75);
  const alternative = await send('advanceUntil', { day: 2 });
  assert.ok(alternative.frame.mass[1] > savedState.frame.mass[1]);
  await send('finish');
  const catalog = await localJson(api, '/snapshots');
  const snapshot = catalog.snapshots.find(item => item.id === snapshotId);
  assert.ok(snapshot.compatible);
  const proof = { ...reference, id: restoredId, referenceId: reference.id, sourceId, snapshotId,
    branchId, saveMs, restoreMs, snapshotBytes: snapshot.payload.bytes,
    snapshotSha256: snapshot.payload.sha256, coreSha256: final.coreSha256,
    nominalKmHours: final.frame.nominalKmHours, avoidedKmHours: final.frame.avoidedKmHours,
    physicalTrace: final.frame.physicalTrace };
  writeFileSync(evidence, JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof));
} else {
  const request = isolatedInput();
  const area = 4.256699646e-6;
  request.endDay = 7;
  request.trips = [{ ...request.trips[0], startDay: 0 }];
  request.ecology.sampleStepDay = .05;
  request.ecology.cells = [{
    areaKm2: area, initialBiomassKg: 8.513399292e-5, growthPerDay: 0, capacityDensityKgKm2: 100,
  }];
  request.ecology.shares = [{ net: 0, cell: 0, lengthKm: .001, beta: .05 }];
  request.ecology.bandDiagnostics = true;
  const { coupled } = JSON.parse(execFileSync(runner, ['--guiers-coupled'], {
    input: JSON.stringify(request), encoding: 'utf8', windowsHide: true,
  }));
  assert.ok(coupled.minimumBiomassKg > 0 && coupled.minimumDensityKgKm2 > 0);
  assert.ok(coupled.stockBands.maximumQuantumRatio <= 1 + 1e-9 / request.ecology.quantumDensity);
  for (const [i, day] of coupled.dates.entries()) {
    const reference = request.ecology.cells[0].initialBiomassKg * Math.exp(-.05 * .001 / area * day);
    assert.ok(Math.abs(coupled.cells[6 * i] - reference) / area <= .01);
  }
  console.log(JSON.stringify({ runnerSha256, isolatedMinimumStockKg: coupled.minimumBiomassKg,
    native: await qualifyNative(runner), errorsAnalytiquesKgKm2: await verifyAnalytical(runner) }, null, 2));
}
