import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withRunner } from './verifier-11g.mjs';
import { earlyDay } from './verifier-11g-1.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = path => JSON.parse(readFileSync(path));
const physical = reply => ({ trace: reply.frame.physicalTrace, frame: reply.frame,
  nextNativeDay: reply.nextNativeDay, lastNativeDay: reply.lastNativeDay });
const advance = (send, day) => send('advanceUntil', { day, maxBags: 1_000_000 });

function original(store, id) {
  const archive = read(join(store, 'interactive', `${id}.json`));
  const load = ({ sha256, bytes }) => {
    const payload = readFileSync(join(store, 'objects', sha256));
    assert.equal(payload.length, bytes);
    assert.equal(hash(payload), sha256);
    return JSON.parse(payload);
  };
  const input = load(archive.input);
  assert.equal(hash(JSON.stringify(input.native)), archive.nativeSha256);
  return { archive, input, steps: archive.entries.map(load) };
}

async function repeat(runner, store, id, output) {
  const { archive, input, steps } = original(store, id);
  const runnerSha256 = hash(readFileSync(runner));
  const previous = steps.filter(step => step.command.type !== 'finish');
  const replies = await withRunner(runner, input.native, input.horizonDay, async send => {
    for (const { command, reply } of previous.slice(1)) {
      const actual = archive.runnerSha256 !== runnerSha256 &&
        (command.type === 'advanceUntil' || command.type === 'advanceNextEvent')
        ? await advance(send, reply.simulatedDay)
        : await send(command.type, command.parameters);
      assert.equal(actual.status, reply.status, actual.diagnostic);
      assert.equal(actual.simulatedDay, reply.simulatedDay);
    }
  }, input.manualHorizon);
  assert.equal(replies.length, steps.length);
  let differentFrames = 0;
  const current = steps.map((step, i) => {
    const before = step.reply;
    const after = replies[i];
    for (const name of ['mobility', 'operations', 'policy', 'suspendedCycles'])
      assert.deepEqual(after[name], before[name], `${name}, commande ${i + 1}`);
    if (JSON.stringify(physical(before)) !== JSON.stringify(physical(after))) ++differentFrames;
    return { ...step, reply: after };
  });
  if (archive.runnerSha256 === runnerSha256) assert.equal(differentFrames, 0);
  const last = replies.at(-1);
  const source = { id, nativeSha256: archive.nativeSha256, originalRunnerSha256: archive.runnerSha256, runnerSha256 };
  const encoded = JSON.stringify({ source, request: input.native, steps: current });
  writeFileSync(join(output, `${id}.json`), encoded);
  console.log(JSON.stringify({ ...source, differentFrames, observations: replies.length, bytes: Buffer.byteLength(encoded),
    physicalSteps: last.frame.physicalSteps, transitions: last.frame.transitions, messages: last.frame.messages,
    calculationMs: last.calculationMs, mass: last.frame.mass, recovery: last.frame.recovery,
    effectiveKmHours: last.frame.effectiveKmHours }));
}

async function probe(runner, store, id, output) {
  const { archive, input } = original(store, id);
  assert.equal(input.cellIds[190], 'C0190');
  const native = structuredClone(input.native);
  native.ecology.observationProbeCell = 190;
  const observations = [];
  const report = reply => observations.push({ day: reply.simulatedDay, next: reply.nextNativeDay,
    steps: reply.frame.physicalSteps, values: reply.frame.cells.slice(6 * 190, 6 * 191), probe: reply.frame.qss3Probe });
  await withRunner(runner, native, 7, async (send, rows) => {
    report(rows[0]);
    let last = rows[0].frame.qss3Probe;
    await advance(send, rows[0].nextNativeDay / 2);
    report(rows.at(-1));
    for (let i = 0; rows.at(-1).nextNativeDay !== null && rows.at(-1).nextNativeDay <= earlyDay; ++i) {
      const reply = await send('advanceNextEvent', { day: rows.at(-1).simulatedDay, maxBags: 1_000_000 });
      const current = reply.frame.qss3Probe;
      if (i === 0 || last.lastTransitionDay !== current.lastTransitionDay) {
        report(reply);
        last = current;
      }
      rows.splice(0, rows.length - 1);
    }
    report(await advance(send, earlyDay));
  });
  const { cells, edges, quantumDensity } = native.ecology;
  const neighbors = edges.filter(edge => edge.from === 190 || edge.to === 190);
  writeFileSync(join(output, 'C0190.json'), JSON.stringify({ originalNativeSha256: archive.nativeSha256,
    runnerSha256: hash(readFileSync(runner)), cell: cells[190], quantumDensity,
    neighbors: neighbors.map(edge => ({ edge, cell: cells[edge.from === 190 ? edge.to : edge.from] })),
    observations }, null, 2));
}

async function parity(runner, store, id, output) {
  const { input, archive } = original(store, id);
  const native = structuredClone(input.native);
  const horizon = native.endDay;
  native.ecology.observationDays = [earlyDay];
  const coupled = JSON.parse(execFileSync(runner, ['--guiers-coupled'], { input: JSON.stringify(native),
    windowsHide: true, maxBuffer: 64 * 1024 * 1024 }));
  const grid = [earlyDay, 1, 3, horizon];
  async function interact(paused, extra) {
    return withRunner(runner, native, horizon, async send => {
      for (const day of grid) {
        if (extra) await advance(send, day / 2 + (day === 7 ? 1 : 0));
        const row = await advance(send, day);
        if (paused) assert.deepEqual(physical(await send('pause')), physical(row));
        if (extra) assert.deepEqual(physical(await send('observe')), physical(row));
      }
    });
  }
  const baseline = await interact(false, false);
  const continued = await interact(true, false);
  const observed = await interact(true, true);
  const find = (rows, day) => rows.find(row => row.simulatedDay === day &&
    (row.type === 'advanceUntil' || row.type === 'initialize'));
  const maxima = {};
  for (const day of [0, ...grid]) {
    const common = find(baseline, day);
    assert.deepEqual(physical(find(continued, day)), physical(common));
    assert.deepEqual(physical(find(observed, day)), physical(common));
    const index = coupled.coupled.dates.indexOf(day);
    assert.ok(index >= 0);
    for (const [key, field] of Object.entries({ cells: 'cells', shares: 'shares', mass: 'mass',
      fluxKgDay: 'flux', edgeIntegralsKg: 'edgeIntegralsKg', productionKg: 'productionTotalKg' })) {
      const values = common.frame[key];
      const historical = coupled.coupled[field].slice(index * values.length, (index + 1) * values.length);
      const maximum = values.reduce((result, value, i) => Math.max(result, Math.abs(value - historical[i])), 0);
      maxima[key] = Math.max(maxima[key] ?? 0, maximum);
    }
  }
  const ordered = rows => rows.map(row => row.slice(0, 3)).sort((a, b) => a[0]-b[0] || a[1]-b[1] || a[2]-b[2]);
  for (const rows of [baseline, continued, observed]) {
    assert.deepEqual(ordered(rows.flatMap(row => row.mobility)), ordered(coupled.emissions));
    assert.deepEqual(ordered(rows.flatMap(row => row.operations)), ordered(coupled.netEmissions));
    assert.deepEqual(rows.flatMap(row => row.transfers), baseline.flatMap(row => row.transfers));
  }
  writeFileSync(join(output, 'parite.json'), JSON.stringify({ source: archive.id, grid, maxima,
    physicalTrace: find(baseline, horizon).frame.physicalTrace, physicalSteps: {
      coupled: coupled.coupled.physicalSteps, interactive: find(baseline, horizon).frame.physicalSteps,
    }, navigationEmissions: coupled.emissions.length, netEmissions: coupled.netEmissions.length }, null, 2));
}

if (import.meta.main) {
  const [mode, runner, store, output, ...ids] = process.argv.slice(2);
  mkdirSync(output, { recursive: true });
  if (mode === 'probe') await probe(runner, store, ids[0], output);
  else if (mode === 'parity') await parity(runner, store, ids[0], output);
  else if (mode === 'repeat') for (const id of ids) await repeat(runner, store, id, output);
  else throw new Error('Mode attendu parmi probe, parity et repeat.');
}
