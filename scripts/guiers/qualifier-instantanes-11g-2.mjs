import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isolatedInput, withRunner } from './verifier-11g.mjs';

const [runner, output, inputPath, only] = process.argv.slice(2);
const input = inputPath ? JSON.parse(readFileSync(inputPath)) : isolatedInput();
mkdirSync(output, { recursive: true });
const at = day => ({ day, maxBags: 500_000 });
const advance = async (send, day) => {
  let previousDay = -Infinity;
  for (;;) {
    const row = await send('advanceUntil', at(day));
    assert.equal(row.status, 'accepted', row.diagnostic);
    if (row.simulatedDay === day) return row;
    assert.ok(row.simulatedDay > previousDay && row.simulatedDay < day,
      `Avancement vers J${day} bloqué à J${row.simulatedDay}`);
    previousDay = row.simulatedDay;
  }
};
const physical = ({ simulatedDay, lastNativeDay, nextNativeDay, frame, policy,
  suspendedCycles, additionalCycles, ecologicalChanges, activeBoats, mobility, operations, transfers }) =>
  ({ simulatedDay, lastNativeDay, nextNativeDay, frame, policy, suspendedCycles,
    additionalCycles, ecologicalChanges, activeBoats, mobility, operations, transfers });
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const peak = pid => process.platform === 'win32'
  ? Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).PeakWorkingSet64`],
    { encoding: 'utf8', windowsHide: true }).trim())
  : undefined;
const arrival = trip => trip.stages.slice(0, trip.arrivalStage).reduce(
  (day, stage) => day + (stage.waitDay ?? stage.lengthM / (24000 * trip.speedKmh)), trip.startDay);
const firstTrip = input.trips.find(trip => trip.operation === 0);
const firstRelief = input.trips.find(trip => trip.operation === 1);
const dates = inputPath ? [...new Set([.01, .65, .75, 1.15, 1.6, 7,
  (firstTrip.startDay + arrival(firstTrip)) / 2, arrival(firstRelief)])].sort((a, b) => a - b)
  : [.5, 1, 2, 3, 4, 5, 10, 14];
const last = dates.at(-1);
const paths = new Map();
const decisions = new Map(inputPath ? [[.75, .25], [1.15, 0], [1.6, 1]] : [[2, .25], [3, 0], [4, 1]]);
const regulate = async (send, day) => {
  if (decisions.has(day)) {
    const reply = await send('applyIntervention', {
      actions: [{ kind: 'pressure', cells: [0], coefficient: decisions.get(day) }],
    });
    assert.equal(reply.status, 'accepted', reply.diagnostic);
  }
};
const continuous = await withRunner(runner, input, last, async send => {
  for (const day of dates) {
    await advance(send, day);
    await regulate(send, day);
  }
});
const stopped = await withRunner(runner, input, last, async (send, rows, pid) => {
  for (const day of dates.slice(0, -1)) {
    await advance(send, day);
    await regulate(send, day);
    if (only !== undefined && day !== Number(only)) continue;
    const path = resolve(join(output, `J${day}-${randomUUID()}.irtg`));
    const saveBegan = performance.now();
    const reply = await send('saveSnapshot', { path });
    assert.equal(reply.status, 'accepted', reply.diagnostic);
    const saveMs = performance.now() - saveBegan;
    paths.set(day, { path, reply, pid, saveMs, savePeakBytes: peak(pid) });
  }
}, false, { stop: true });
assert.ok(paths.size > 0);
for (const [day, { path, reply, pid, saveMs, savePeakBytes }] of paths) {
  const began = performance.now();
  let restoreMs, restorePeakBytes;
  const restored = await withRunner(runner, input, last, async (send, rows, restorePid) => {
    restoreMs = performance.now() - began;
    restorePeakBytes = peak(restorePid);
    assert.notEqual(pid, restorePid);
    assert.equal(rows[0].status, 'accepted', rows[0].diagnostic);
    assert.deepEqual(physical(rows[0]), physical(reply));
    for (const date of dates.filter(date => date > day)) {
      await advance(send, date);
      await regulate(send, date);
    }
  }, false, { restore: path });
  const after = continuous.slice(continuous.findLastIndex(row => row.simulatedDay === day) + 1);
  assert.deepEqual(restored.slice(1).map(physical), after.map(physical));
  const file = readFileSync(path);
  console.log(JSON.stringify({ day, pid, path, bytes: statSync(path).size, sha256: digest(file), saveMs, restoreMs,
    savePeakBytes, restorePeakBytes,
    activeBoats: reply.activeBoats, immersedNets: reply.frame.immersedNets.length, pressure: reply.policy,
    nativeBytes: Number(file.readBigUInt64LE(12)), collectorBytes: Number(file.readBigUInt64LE(20)),
    savedTrace: reply.frame.physicalTrace, finalTrace: restored.at(-1).frame.physicalTrace,
    restoreAndContinueMs: performance.now() - began }));
}
assert.ok(stopped.length > paths.size);

if (!inputPath) {
  const { path } = paths.values().next().value;
  const changed = readFileSync(path);
  changed[28] ^= 1;
  const incompatible = resolve(join(output, `incompatible-${randomUUID()}.irtg`));
  writeFileSync(incompatible, changed, { flag: 'wx' });
  await assert.rejects(withRunner(runner, input, last, () => {}, false, { restore: incompatible }),
    error => /SNAPSHOT_ERROR|checkpoint/.test(String(error)));
  console.log(JSON.stringify({ incompatible, rejection: 'SNAPSHOT_ERROR' }));
}
