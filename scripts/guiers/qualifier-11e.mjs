import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { experimentalConfiguration } from './verifier-11e.mjs';
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';

const [api, directory, batch = 'scientific'] = process.argv.slice(2);
mkdirSync(directory, { recursive: true });
const send = (action, input) => request(api, `guiers-campaign/${action}`, input);
const write = (name, data) => writeFileSync(join(directory, name + '.json'), JSON.stringify(data));
const log = row => console.log(JSON.stringify(row));
const accepted = (response) => {
  assert.equal(response.status, 200, JSON.stringify(response.json.error));
  return response.json;
};
const preview = async (input, label) => {
  const prepared = accepted(await send('preview', input));
  if (label) write(label, { configuration: input.configuration, target: input.target, ...prepared.native });
  return prepared;
};

async function simulate(label, input) {
  const plan = await preview(input, label);
  const started = performance.now();
  const response = await send('run', { token: plan.token });
  const run = accepted(response);
  const checks = checkCampaign(plan, run);
  const activity = run.result.activity;
  const { nominalKmHours, effectiveKmHours, avoidedKmHours } = activity.pressure.total;
  assert.ok(Math.abs(nominalKmHours - checks.effort) < 1e-8);
  const [reserve] = input.configuration.reserves.reserves;
  const byCell = new Set(reserve.cellIds);
  const geometry = new Map(activity.geometries.map(row => [row.id, row]));
  const expected = activity.nets.reduce((sum, net) => sum + net.immersions.reduce((value, period) =>
    value + Math.max(0, Math.min(reserve.endDay ?? input.configuration.endDay, period.toDay ?? input.configuration.endDay) -
      Math.max(reserve.startDay, period.fromDay)) * 24, 0) * geometry.get(net.geometryId).portions.reduce((length, portion) =>
    length + (byCell.has(portion.cellId) ? portion.lengthKm : 0), 0) * (1 - reserve.application.coefficient), 0);
  assert.ok(Math.abs(avoidedKmHours - expected) < 1e-8);
  assert.ok(Math.abs(nominalKmHours - avoidedKmHours - effectiveKmHours) < 1e-8);
  assert.equal(run.nativeSha256, plan.native.sha256);
  assert.equal(run.result.recovery.transfers.length, plan.resources.haul + plan.resources.remove);
  const row = { label, status: 'checked', elapsedMs: performance.now() - started, responseBytes: response.outputBytes,
    nativeSha256: run.nativeSha256, runnerSha256: run.runnerSha256, ...checks, resources: plan.resources,
    nominalKmHours, effectiveKmHours, avoidedKmHours, transfers: run.result.recovery.transfers.length };
  log(row);
  return row;
}

async function scientific() {
  const input = experimentalConfiguration(scenario(1, 3));
  const reserve = input.configuration.reserves.reserves[0];
  const strict = { ...reserve, application: { mode: 'strict' } };
  const withReserve = (row) => ({ ...input, configuration: { ...input.configuration,
    reserves: { ...input.configuration.reserves, reserves: [row] } } });
  for (const [label, rejected] of [
    ['E01-regime-strict', withReserve(strict)],
    ['E11-navigation-100', experimentalConfiguration(scenario(1, 3), 1, { startDay: 0, endDay: null, policy: 'fishing-and-navigation' })],
  ]) {
    const response = await send('preview', rejected);
    assert.equal(response.status, 422);
    assert.equal(response.json.error.code, 'ACTIVE_RESERVE');
    write(label, rejected);
    log({ label, status: 'checked', code: response.json.error.code });
  }
  await preview(withReserve({ ...strict, startDay: 0, endDay: 0.125 }));
  const document = accepted(await send('export', input.configuration));
  const imported = accepted(await send('import', document));
  assert.deepEqual(imported, document);
  const first = await preview(input, 'E12-complet-7j');
  const second = await preview({ ...input, configuration: imported.configuration });
  assert.equal(first.native.sha256, second.native.sha256);
  const changed = await preview(withReserve({ ...reserve, application: { mode: 'residual-pressure', coefficient: 0.5 } }));
  assert.notEqual(first.native.sha256, changed.native.sha256);
  assert.notEqual(first.document.sha256, changed.document.sha256);
  const fishing = await preview({ ...input, target: { mode: 'fishing' } });
  const changedFishing = await preview({ ...withReserve({ ...reserve, application: { mode: 'residual-pressure', coefficient: 0.5 } }),
    target: { mode: 'fishing' } });
  assert.notEqual(fishing.native.sha256, changedFishing.native.sha256);
  const autonomous = accepted(await send('run', { token: fishing.token }));
  assert.equal(autonomous.mode, 'fishing');
  assert.ok(autonomous.result.pressure.total.effectiveKmHours < autonomous.result.pressure.total.nominalKmHours);
  log({ label: 'E13', status: 'checked', campaignSha256: document.sha256, nativeSha256: first.native.sha256 });
  const invalid = [withReserve({ ...reserve, application: { mode: 'residual-pressure', coefficient: -0.01 } }),
    withReserve({ ...reserve, application: { mode: 'residual-pressure', coefficient: 1.01 } }),
    withReserve({ ...reserve, application: { mode: 'residual-pressure', coefficient: '0.25' } }),
    withReserve({ ...reserve, cellIds: ['UNKNOWN'] }),
    withReserve({ ...reserve, application: { mode: 'strict', coefficient: 0.5 } })];
  for (const bad of invalid) {
    const response = await send('preview', bad);
    assert.equal(response.status, 400);
    assert.equal(response.json.error.code, 'INVALID_RESERVES');
  }
  log({ label: 'E14', status: 'checked', rejected: invalid.length });
  const variants = [];
  const comparison = await preview(input);
  for (const coefficient of [null, 0, 0.25, 0.5, 0.75, 1])
    variants.push(accepted(await send('compare-pressure', { token: comparison.token, coefficient })));
  assert.equal(new Set(variants.map(row => row.runId)).size, 6);
  assert.ok(variants.every(row => row.nominalKmHours === variants[0].nominalKmHours));
  assert.ok(Math.abs(variants[0].catchesKg - variants.at(-1).catchesKg) < 1e-9);
  assert.ok(variants.slice(2).every((row, index) => row.catchesKg > variants[index + 1].catchesKg));
  log({ label: 'E12-comparaison', status: 'checked', variants });
  for (const [label, count, strategy] of [['concentrée', 10, undefined], ['réduite', 5, undefined],
    ['répartie', 10, { mode: 'balanced', candidates: ['G1', 'G2'] }]]) {
    const comparison = scenario(count, 1, { strategy, stayAtSite: true });
    if (label === 'réduite') {
      const roster = scenario(10, 1);
      comparison.configuration.actors = roster.configuration.actors;
      comparison.configuration.boats.push(...roster.configuration.boats.slice(5).map(boat => ({ ...boat, cycles: [] })));
    }
    await simulate('E10-' + label, experimentalConfiguration(comparison));
  }
  await simulate('E12-complet-7j', input);
  for (const endDay of [14, 30]) await simulate(`E12-complet-${endDay}j`, experimentalConfiguration(scenario(1, 3, { endDay })));
}

async function scale() {
  for (const count of [100, 200, 306]) for (const coefficient of [0.25, 0.75]) {
    const label = `E12-${count}x3-${coefficient}`;
    try { await simulate(label, experimentalConfiguration(scenario(count, 3), coefficient)); }
    catch (error) { log({ label, status: 'failed', error: String(error) }); process.exitCode = 1; }
  }
  for (const count of [500, 1000]) {
    const label = `exploration-${count}x3-0.25`;
    const plan = await send('preview', experimentalConfiguration(scenario(count, 3)));
    if (plan.status !== 200) { log({ label, status: 'preview-refused', error: plan.json.error }); continue; }
    write(label, plan.json.native);
    const result = await send('compare-pressure', { token: plan.json.token, coefficient: 0.25 });
    log({ label, status: result.status === 200 ? 'checked-compact' : 'native-refused',
      resources: plan.json.resources, evidence: result.json });
  }
}

if (batch === 'scale') await scale();
else await scientific();
