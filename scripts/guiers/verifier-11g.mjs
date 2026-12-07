import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { scenario } from './verifier-11d-1.mjs';

const sha256 = value => createHash('sha256').update(value).digest('hex');
export const prefix = '/api/v2/guiers-experiments/interactive';
export const workshopHeaders = { 'x-guiers-workshop': 'interactive-v1' };
const closeTo = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected} à ${tolerance} près`);
const pressure = (coefficient, cells = [0]) => ({ kind: 'pressure', cells, coefficient });
const actions = (...actions) => ({ actions });
const at = day => ({ day, maxBags: 1_000_000 });
const change = (send, coefficient, cells) => send('applyIntervention', actions(pressure(coefficient, cells)));

export function isolatedInput() {
  const trip = (startDay, net, operation) => ({ startDay, net, operation, arrivalStage: 0, speedKmh: 6, stages: [] });
  return { schemaVersion: 1, endDay: 14, netCount: 1,
    trips: [trip(1, 0, 0), trip(3, 0, 1), trip(5, 0, 2), trip(8, 0, 0), trip(10, 0, 2)],
    ecology: { cells: [{ areaKm2: 1, initialBiomassKg: 100, growthPerDay: 0, capacityDensityKgKm2: 100 }],
      edges: [], shares: [{ net: 0, cell: 0, lengthKm: 2, beta: 0.025 }],
      reactionVersion: 1, quantumDensity: 0.00025, sampleStepDay: 1,
      recovery: { boatCount: 1, netBoats: [0] } } };
}

export async function withRunner(exe, input, horizon, callback, manualHorizon = false, snapshot = {}) {
  const child = spawn(exe, ['--guiers-interactive'], { windowsHide: true });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', value => { stderr += value; });
  const exited = new Promise((resolve, reject) => { child.once('close', resolve); child.once('error', reject); });
  const protocol = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let sequence = 0;
  const rows = [];
  async function send(type, parameters = {}) {
    const id = ++sequence;
    child.stdin.write(JSON.stringify({ schemaVersion: 1, sessionId: 'verification-11g',
      commandId: String(id), sequence: id, type, parameters }) + '\n');
    const received = await protocol.next();
    assert.ok(!received.done, stderr);
    const row = JSON.parse(received.value);
    assert.equal(row.sequence, id, JSON.stringify(row.error ?? row));
    assert.equal(row.commandId, String(id));
    assert.equal(row.type, type);
    rows.push(row);
    return row;
  }
  try {
    const parameters = { native: input, horizonDay: horizon, manualHorizon };
    if (snapshot.restore) await send('restoreSnapshot', { ...parameters, path: snapshot.restore });
    else await send('initialize', parameters);
    await callback(send, rows, child.pid);
    if (snapshot.stop) {
      child.kill();
      await exited;
      return rows;
    }
    await send('finish');
    child.stdin.end();
    assert.equal(await exited, 0, stderr);
    return rows;
  } finally {
    child.stdin.end();
    if (child.exitCode === null) child.kill();
    await exited;
  }
}

function physical(rows) {
  return { frame: rows.findLast(row => row.type === 'advanceUntil').frame,
    mobility: rows.flatMap(row => row.mobility), operations: rows.flatMap(row => row.operations) };
}

export async function qualifyNative(runner) {
  const version = JSON.parse(execFileSync(runner, ['--guiers-interactive-version'], { encoding: 'utf8' }));
  assert.deepEqual(version, { schemaVersion: 1, protocol: 'guiers-interactive' });
  const input = isolatedInput();
  const continuous = await withRunner(runner, input, 14, send => send('advanceUntil', at(14)));
  const paused = await withRunner(runner, input, 14, async send => {
    for (const day of [0.5, 1, 2.5, 3, 5, 8, 14]) {
      const row = await send('advanceUntil', at(day));
      const stopped = await send('pause');
      assert.equal(stopped.state, 'suspended');
      assert.deepEqual(stopped.frame, row.frame);
      if (day === 0.5) assert.ok(row.lastNativeDay < row.simulatedDay && row.nextNativeDay > row.simulatedDay);
    }
  });
  assert.deepEqual(physical(continuous), physical(paused));
  const extended = await withRunner(runner, input, 2, async send => {
    assert.equal((await send('advanceUntil', at(2))).frame.immersedNets.length, 1);
    assert.equal((await send('extendHorizon', { day: 7 })).horizonDay, 7);
    await send('advanceUntil', at(7));
    assert.equal((await send('extendHorizon', { day: 14 })).horizonDay, 14);
    await send('advanceUntil', at(14));
  });
  assert.deepEqual(physical(continuous), physical(extended));
  const manual = await withRunner(runner, input, 2, async send => {
    const row = await send('advanceUntil', at(30));
    assert.equal(row.status, 'accepted', row.diagnostic);
    assert.equal(row.horizonDay, 30);
    assert.equal(row.openHorizon, true);
    assert.equal(row.frame.immersedNets.length, 0);
  }, true);
  assert.deepEqual(physical(continuous).operations, physical(manual).operations);
  closeTo(physical(continuous).frame.mass[1], physical(manual).frame.mass[1], 1e-10);
  const tolerance = 0.002;
  let analytic;
  const revised = await withRunner(runner, input, 14, async send => {
    const before = await send('advanceUntil', at(2));
    const conflict = await send('applyIntervention', actions({ kind: 'strict', cells: [0] }));
    assert.equal(conflict.status, 'rejected');
    assert.deepEqual(conflict.frame, before.frame);
    const atomic = await send('applyIntervention', actions({ kind: 'suspendBoat', boat: 0 }, { kind: 'strict', cells: [0] }));
    assert.equal(atomic.status, 'rejected');
    assert.deepEqual(atomic.suspendedCycles, []);
    const invalid = await send('applyIntervention', actions(pressure(0.25), pressure(0, [99])));
    assert.equal(invalid.status, 'rejected');
    assert.deepEqual(invalid.frame, before.frame);
    const reduction = await change(send, .25);
    assert.equal(reduction.status, 'accepted');
    closeTo(reduction.frame.netStockKg[0], before.frame.netStockKg[0], 1e-10);
    closeTo(reduction.frame.mass[0], before.frame.mass[0], 1e-10);
    closeTo(reduction.frame.shares[0], .5, 1e-10);
    const haul = await send('advanceUntil', at(3));
    assert.deepEqual(haul.operations, [[3, 0, 1]]);
    assert.equal(haul.frame.transfersAtDate.length, 1);
    const stopped = await change(send, 0);
    assert.deepEqual(stopped.operations, []);
    assert.deepEqual(stopped.frame.transfersAtDate, haul.frame.transfersAtDate);
    assert.equal(stopped.frame.netStockKg[0], 0);
    assert.equal(stopped.frame.shares[0], 0);
    const beforeReopen = await send('advanceUntil', at(4));
    const reopen = await change(send, 1);
    closeTo(reopen.frame.mass[1], beforeReopen.frame.mass[1], 1e-10);
    const withdrawn = await send('advanceUntil', at(5));
    const expectedEffort = 2 * 24 * (1 + .25 + 0 + 1);
    const expectedMass = 100 * Math.exp(-0.025 * expectedEffort / 24);
    closeTo(withdrawn.frame.effectiveKmHours, expectedEffort, 1e-9);
    closeTo(withdrawn.frame.mass[0], expectedMass, tolerance);
    closeTo(withdrawn.frame.mass[1], 100 - expectedMass, tolerance);
    closeTo(withdrawn.frame.recovery[2], 0, 1e-8);
    analytic = { expectedMass, observedMass: withdrawn.frame.mass[0], tolerance, expectedEffort, observedEffort: withdrawn.frame.effectiveKmHours };
    const suspended = await send('applyIntervention', actions({ kind: 'suspendBoat', boat: 0 }, { kind: 'strict', cells: [0] }));
    assert.equal(suspended.status, 'accepted');
    assert.equal(suspended.suspendedCycles.length, 1);
    const incompatible = await send('applyIntervention', actions({ kind: 'resumeBoat', boat: 0 }));
    assert.equal(incompatible.status, 'rejected');
    const end = await send('advanceUntil', at(14));
    assert.deepEqual(end.operations, []);
    closeTo(end.frame.mass[1], withdrawn.frame.mass[1], 1e-10);
  });
  // Reopening a suspended future programme before its first departure
  // preserves the same native outputs and transfer schedule.
  const restoredProgramme = await withRunner(runner, input, 14, async send => {
    await send('advanceUntil', at(6));
    await send('applyIntervention', actions({ kind: 'suspendBoat', boat: 0 }));
    await send('applyIntervention', actions({ kind: 'resumeBoat', boat: 0 }));
    await send('advanceUntil', at(14));
  });
  assert.deepEqual(physical(continuous), physical(restoredProgramme));
  const repeated = await withRunner(runner, input, 7, async send => {
    await send('advanceUntil', at(7));
    await send('extendHorizon', { day: 20 });
    await send('advanceUntil', at(14));
    const scheduled = await send('applyIntervention', actions({ kind: 'repeatCycle', net: 0, startDay: 15 }));
    assert.equal(scheduled.status, 'accepted', scheduled.diagnostic);
    assert.deepEqual(scheduled.additionalCycles, [[0, 15, 17]]);
    const end = await send('advanceUntil', at(20));
    assert.deepEqual(end.operations, [[15, 0, 0], [17, 0, 2]]);
    assert.equal(end.transfers.length, 1);
    closeTo(end.frame.effectiveKmHours, 384, 1e-8);
    closeTo(end.frame.recovery[2], 0, 1e-8);
  });
  const biology = isolatedInput();
  biology.trips = [];
  biology.netCount = 0;
  biology.ecology.shares = [];
  biology.ecology.recovery.netBoats = [];
  biology.ecology.cells[0] = { areaKm2: 1, initialBiomassKg: 30, growthPerDay: .1, capacityDensityKgKm2: 100 };
  const logistic = (initial, rate, capacity, elapsed) => capacity / (1 + (capacity / initial - 1) * Math.exp(-rate * elapsed));
  const changedEcology = await withRunner(runner, biology, 7, async send => {
    const before = await send('advanceUntil', at(2));
    const set = await send('applyIntervention',
      actions({ kind: 'capacity', cell: 0, value: 50 }, { kind: 'growth', cell: 0, value: .2 }));
    assert.equal(set.status, 'accepted', set.diagnostic);
    closeTo(before.frame.mass[0], set.frame.mass[0], 1e-10);
    const end = await send('advanceUntil', at(7));
    closeTo(end.frame.mass[0], logistic(logistic(30, .1, 100, 2), .2, 50, 5), tolerance);
    closeTo(end.frame.recovery[2], 0, 1e-8);
  });
  return { runnerSha256: sha256(readFileSync(runner)), protocol: version, analytic,
    witnesses: ['G01', 'G02', 'G03', 'G04', 'G05', 'G06', 'G08', 'G09', 'G10', 'G17', 'G18'],
    repeatedEffortKmHours: repeated.at(-1).frame.effectiveKmHours,
    logisticBiomassKg: changedEcology.at(-1).frame.mass[0],
    openHorizonDay: manual.at(-1).horizonDay,
    steps: continuous.at(-1).frame.physicalSteps, interventions: revised.filter(row => row.type === 'applyIntervention').length };
}

export async function localJson(api, path, data) {
  const response = await fetch(api + prefix + path, { headers: { ...workshopHeaders,
    ...(data === undefined ? {} : { 'content-type': 'application/json' }) },
  method: data === undefined ? 'GET' : 'POST', ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  signal: AbortSignal.timeout(210_000) });
  const body = await response.json();
  assert.ok(response.ok, `${response.status} ${path} ${JSON.stringify(body.error)}`);
  return body;
}

export async function qualifyHttp(api, runnerSha256, count, { replay = true, earlyDay, increment = '11G' } = {}) {
  const started = performance.now();
  const input = scenario(count, 3);
  input.configuration.name = `Qualification ${increment} · ${count} pirogues`;
  const initialized = await localJson(api, '', { ...input, horizonDay: 2 });
  const { id } = initialized.archive;
  assert.equal(initialized.archive.runnerSha256, runnerSha256);
  let view = initialized;
  const timings = {};
  async function send(type, fields = {}) {
    const start = performance.now();
    view = await localJson(api, `/${id}/commands`, { type, expectedSequence: view.last.sequence, ...fields });
    assert.equal(view.last.status, 'accepted', view.last.diagnostic);
    (timings[type] ??= []).push(performance.now() - start);
    return view.last;
  }
  const intervene = coefficient => send('applyIntervention', { ...actions(pressure(coefficient,
    initialized.configuration.cellIds.map((_, index) => index))),
  provenance: `Protocole de qualification ${increment}`, annotation: { kind: 'reported', subject: 'proposal',
    text: `Appliquer ${coefficient * 100} % de pression résiduelle dans les mailles H.`, private: false } });
  try {
    const early = earlyDay === undefined ? undefined : await send('advanceUntil', { day: earlyDay });
    if (early) {
      const diagnostic = early.frame.ecologyObservations;
      assert.equal(early.simulatedDay, earlyDay);
      assert.equal(early.frame.mass[1], 0);
      assert.equal(diagnostic?.version, 1);
      assert.equal(diagnostic.stateDensityKgKm2.length, initialized.configuration.cellIds.length);
      assert.equal(diagnostic.stateReconstructedFluxKgDay.length, early.frame.fluxKgDay.length);
      assert.ok(diagnostic.stateDensityKgKm2.every(Number.isFinite));
      assert.ok(early.frame.fluxKgDay.every(Number.isFinite));
    }
    const before = await send('advanceUntil', { day: 0.75 });
    assert.equal(before.frame.immersedNets.length, count);
    const stopped = await send('pause');
    assert.equal(stopped.state, 'suspended');
    assert.deepEqual(stopped.frame, before.frame);
    const applied = await intervene(.25);
    closeTo(applied.frame.mass[1], before.frame.mass[1], 1e-8);
    assert.equal(applied.frame.immersedNets.length, count);
    const branchSequence = applied.sequence;
    await send('advanceUntil', { day: 1.15 });
    await intervene(0);
    await send('extendHorizon', { day: 7 });
    await send('advanceUntil', { day: 2 });
    await intervene(1);
    const final = await send('advanceUntil', { day: 7 });
    assert.equal(final.frame.immersedNets.length, 0);
    assert.ok(final.frame.effectiveKmHours > 0 && final.frame.mass[1] > 0);
    closeTo(final.frame.recovery[2], 0, 1e-7);
    await send('finish');
    const saved = await localJson(api, '/' + id);
    assert.equal(saved.archive.state, 'finished');
    assert.equal(saved.history.filter(row => row.intervention?.status === 'accepted').length, 3);
    assert.deepEqual(saved.last.frame, final.frame);
    const packaged = await localJson(api, `/${id}/export`);
    const imported = await localJson(api, '/import', packaged);
    assert.deepEqual(imported.archive, saved.archive);
    let branch;
    if (replay) {
      const began = performance.now();
      const replayed = await localJson(api, `/${id}/replay`, { sequence: branchSequence });
      assert.deepEqual(replayed.history.map(row => row.scientificSha256),
        saved.history.slice(0, branchSequence).map(row => row.scientificSha256));
      assert.deepEqual(replayed.last.frame, applied.frame);
      const branchChange = await localJson(api, `/${replayed.archive.id}/commands`, {
        type: 'applyIntervention', expectedSequence: replayed.last.sequence,
        ...actions(pressure(0.75, initialized.configuration.cellIds.map((_, index) => index))),
        provenance: `Protocole de qualification ${increment}`, annotation: { kind: 'reported', subject: 'proposal',
          text: 'Comparer une pression résiduelle de 75 % à la branche parente.', private: false },
      });
      const branchEnd = await localJson(api, `/${branchChange.archive.id}/commands`, {
        type: 'advanceUntil', expectedSequence: branchChange.last.sequence, day: 2,
      });
      assert.ok(branchEnd.last.frame.mass[1] > applied.frame.mass[1]);
      const cancelled = await localJson(api, `/${branchEnd.archive.id}/commands`, {
        type: 'cancel', expectedSequence: branchEnd.last.sequence,
      });
      assert.equal(cancelled.archive.state, 'cancelled');
      assert.equal(cancelled.live, false);
      branch = { id: replayed.archive.id, ...replayed.archive.lineage, elapsedMs: performance.now() - began };
    }
    const cell = initialized.configuration.cellIds.indexOf('C0190');
    return { id, runnerSha256, count, nativeSha256: saved.archive.nativeSha256, timings, branch,
      earlyObservation: early && { day: early.simulatedDay, population: 'C0190',
        stateDensityKgKm2: early.frame.ecologyObservations.stateDensityKgKm2[cell],
        quantizedDensityKgKm2: early.frame.cells[6 * cell + 1],
        nativeFluxKgDay: early.frame.fluxKgDay[632],
        stateReconstructedFluxKgDay: early.frame.ecologyObservations.stateReconstructedFluxKgDay[632] },
      archivedBytes: Buffer.byteLength(JSON.stringify(packaged)), elapsedMs: performance.now() - started,
      biomassKg: final.frame.mass[0], catchKg: final.frame.mass[1], recovery: final.frame.recovery,
      effectiveKmHours: final.frame.effectiveKmHours, physicalSteps: final.frame.physicalSteps, calculationMs: final.calculationMs };
  } catch (error) {
    if (view.live) await localJson(api, `/${id}/commands`, { type: 'cancel', expectedSequence: view.last.sequence }).catch(() => {});
    throw error;
  }
}

if (import.meta.main) {
  const [runner, api, evidence, sizes] = process.argv.slice(2);
  if (!api) console.log(JSON.stringify(await qualifyNative(runner), null, 2));
  else {
    const sha = sha256(readFileSync(runner));
    const counts = sizes ? sizes.split(',').map(Number) : [100];
    const rows = [];
    for (const count of counts) {
      try {
        const row = await qualifyHttp(api, sha, count, { replay: count <= 306 });
        rows.push(row);
        console.log(JSON.stringify(row));
      } catch (error) {
        rows.push({ count, error: String(error) });
        console.error(error);
        process.exitCode = 1;
      }
      writeFileSync(evidence, JSON.stringify(sizes ? rows : rows[0], null, 2));
    }
  }
}
