import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import { analytic, experimentalConfiguration } from './verifier-11e.mjs';
import { scenario } from './verifier-11d-1.mjs';

export const prefix = '/api/v2/guiers-experiments';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export async function json(api, path, data, method = data === undefined ? 'GET' : 'POST') {
  const response = await fetch(api + path, { method,
    ...(data === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }) });
  if (response.status === 204) return;
  const body = await response.json();
  assert.ok(response.ok, `${response.status} ${path} ${JSON.stringify(body.error)}`);
  return body;
}

export async function waitForRun(api, id) {
  const deadline = Date.now() + 240000;
  while (Date.now() < deadline) {
    const row = await json(api, `${prefix}/runs/${id}`);
    if (['completed', 'failed', 'cancelled'].includes(row.manifest.status)) return row;
    await setTimeout(500);
  }
  throw new Error(`Délai de qualification dépassé pour ${id}.`);
}

export async function qualify(api, runnerSha256, boats, input, sessionId) {
  const started = performance.now();
  const { manifest: submitted } = await json(api, prefix + '/runs', {
    ...input, sessionId, title: `11F · ${boats} pirogues, trois cycles, navettes et relèves`,
  });
  console.error(`Exécution ${submitted.id} · ${boats} pirogues · SHA-256 ${submitted.provenance.nativeSha256}`);
  const entry = await waitForRun(api, submitted.id);
  const runMs = performance.now() - started;
  const { manifest, manifestSha256 } = entry;
  assert.equal(manifest.status, 'completed', JSON.stringify(manifest.diagnostic));
  assert.equal(manifest.provenance.runnerSha256, runnerSha256);
  assert.equal(manifest.provenance.nativeSha256, manifest.objects.native.sha256);
  assert.equal(manifest.summary.boats, boats);
  assert.equal(manifest.summary.cycles, 3 * boats);
  assert.ok(manifest.summary.maxResidualKg < 1e-7);
  assert.ok(Math.abs(manifest.summary.nominalKmHours - 144 * boats) < 1e-6);
  assert.ok(manifest.summary.effectiveKmHours > 0 && manifest.summary.effectiveKmHours < manifest.summary.nominalKmHours);
  const path = `${prefix}/runs/${manifest.id}`;
  const transferred = {};
  async function measure(key, suffix) {
    const before = performance.now();
    const result = await fetch(api + path + suffix);
    assert.equal(result.status, 200);
    const bytes = await result.text();
    transferred[key] = { bytes: Buffer.byteLength(bytes), ms: performance.now() - before };
    return JSON.parse(bytes);
  }
  const [dates, map, boat, verify] = await Promise.all([
    measure('dates', '/dates'), measure('map', '/map'), measure('boat', `/boats/${boats - 1}`), measure('verify', '/verify'),
  ]);
  const frame = await measure('frame', '/frame?day=7');
  assert.equal(dates.dates.at(-1), 7);
  assert.equal(map.fleet.boats.length, boats);
  assert.equal(boat.boat.trips.length, 9);
  assert.equal(boat.transfers.length, 6);
  assert.ok(frame.populations.length > 0);
  assert.equal(frame.mass[0], manifest.summary.biomassKg);
  assert.ok(Math.abs(frame.mass[0] + frame.recovery[0] + frame.recovery[1] - frame.productionKg -
    frame.populations.reduce((sum, cell) => sum + cell.initialBiomassKg, 0)) < 1e-7);
  assert.equal(verify.manifestSha256, manifestSha256);
  assert.ok(Object.keys(map.routes).length < boats * 9);
  const bytes = Object.fromEntries(Object.entries(manifest.objects).filter(([key]) => !key.startsWith('boat-'))
    .map(([key, ref]) => [key, ref.bytes]));
  bytes.boats = Object.entries(manifest.objects).filter(([key]) => key.startsWith('boat-')).reduce((sum, [, ref]) => sum + ref.bytes, 0);
  bytes.manifest = Buffer.byteLength(JSON.stringify(manifest));
  return { id: manifest.id, sessionId, manifestSha256, provenance: manifest.provenance, runMs, summary: manifest.summary,
    variantsOfRoute: Object.keys(map.routes).length, bytes, transferred };
}

async function main([runner, api, evidence, option]) {
  const runnerSha256 = sha256(readFileSync(runner));
  if (!api) {
    console.log(JSON.stringify({ runnerSha256, pressureWitnesses: analytic(runner) }, null, 2));
    return;
  }
  if (option === 'reopen') {
    const { id, manifestSha256, summary } = JSON.parse(readFileSync(evidence, 'utf8'));
    const result = await json(api, `${prefix}/runs/${id}`);
    assert.equal(result.manifestSha256, manifestSha256);
    assert.equal(result.manifest.provenance.runnerSha256, runnerSha256);
    assert.deepEqual(result.manifest.summary, summary);
    const frame = await json(api, `${prefix}/runs/${id}/frame?day=7`);
    assert.equal(frame.mass[0], summary.biomassKg);
    console.log(`Archive ${id} relue après redémarrage · ${manifestSha256}`);
    return;
  }
  const counts = option ? option.split(',').map(Number) : [100];
  const session = await json(api, prefix + '/sessions', { title: 'Qualification Guiers 11F', autoSave: true,
    objective: 'Vérifier la restitution de la campagne 11E en navettes avec pression résiduelle' });
  const rows = [];
  for (const boats of counts) {
    const historical = boats === 100 || boats === 200 || boats === 306
      ? `E12-${boats}x3-0.25.json` : `exploration-${boats}x3-0.25.json`;
    const input = experimentalConfiguration(scenario(boats, 3));
    try {
      const result = await qualify(api, runnerSha256, boats, input, session.id);
      const fixture = new URL(`../../build-atelier-11e/programmes-banc/${historical}`, import.meta.url);
      if (existsSync(fixture)) assert.equal(result.provenance.nativeSha256, JSON.parse(readFileSync(fixture, 'utf8')).sha256);
      rows.push(result);
      console.log(JSON.stringify(result));
    } catch (error) {
      rows.push({ boats, error: String(error) });
      console.error(error);
      process.exitCode = 1;
    }
    writeFileSync(evidence, JSON.stringify(option ? rows : rows[0], null, 2));
  }
}

if (import.meta.main) await main(process.argv.slice(2));
