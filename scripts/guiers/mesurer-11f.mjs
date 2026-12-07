import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGzip } from 'node:zlib';
import { Readable } from 'node:stream';
import { json, prefix, waitForRun } from './verifier-11f.mjs';
import { experimentalConfiguration } from './verifier-11e.mjs';
import { scenario } from './verifier-11d-1.mjs';

const [api, mode, input, destination] = process.argv.slice(2);
const mediaType = 'application/vnd.guiers.experiment';
const check = async response => {
  assert.ok(response.ok, `${response.status} ${response.url}`);
  return response;
};
const streamFor = async path => Readable.fromWeb((await check(await fetch(api + path))).body);
const elapsed = start => performance.now() - start;
const row = (value) => console.log(JSON.stringify(value));

if (mode === 'read') {
  const entries = JSON.parse(readFileSync(input, 'utf8')).filter(value => value.summary);
  for (const { id, summary } of entries) {
    const path = `${prefix}/runs/${id}`;
    for (let read = 1; read <= 3; read++) {
      const values = {};
      for (const part of ['', '/dates', '/map', '/frame?day=7', `/boats/${summary.boats - 1}`]) {
        const start = performance.now();
        const response = await check(await fetch(api + path + part));
        const data = await response.arrayBuffer();
        values[part || 'manifest'] = { bytes: data.byteLength, ms: elapsed(start) };
      }
      row({ id, boats: summary.boats, read, values });
    }
    const start = performance.now();
    let raw = 0;
    let gzip = 0;
    const source = await streamFor(path + '/export');
    source.on('data', chunk => { raw += chunk.length; });
    for await (const chunk of source.pipe(createGzip())) gzip += chunk.length;
    row({ id, boats: summary.boats, packetBytes: raw, gzipBytes: gzip, exportAndCompressionMs: elapsed(start) });
  }
} else if (mode === 'transfer') {
  const path = `${prefix}/runs/${input}`;
  const initial = await json(api, path);
  const start = performance.now();
  const archive = await check(await fetch(api + path + '/export'));
  const response = await fetch(destination + prefix + '/import', { method: 'POST', duplex: 'half',
    headers: { 'content-type': mediaType }, body: archive.body });
  const result = await response.json();
  assert.ok(response.ok, JSON.stringify(result));
  assert.equal(result.manifestSha256, initial.manifestSha256);
  const verify = await json(destination, path + '/verify');
  const source = await json(api, path + '/boats/' + (initial.manifest.summary.boats - 1));
  const restored = await json(destination, path + '/boats/' + (initial.manifest.summary.boats - 1));
  assert.deepEqual(restored, source);
  row({ id: input, boats: initial.manifest.summary.boats, elapsedMs: elapsed(start), manifest: verify.manifestSha256, objects: verify.objects });
} else if (mode === 'pressure') {
  const workshop = await json(api, prefix + '/sessions', { title: '11F · Comparaison des pressions', autoSave: true });
  const prepared = await json(api, '/api/v2/guiers-campaign/preview', experimentalConfiguration(scenario(1, 3)));
  const group = await json(api, prefix + '/comparisons', { kind: 'pressure', token: prepared.token, sessionId: workshop.id,
    title: 'Pression résiduelle · six variantes et trajectoires' });
  const results = [];
  for (const coefficient of [null, 0, 0.25, 0.5, 0.75, 1]) {
    const { manifest } = await json(api, `${prefix}/comparisons/${group.id}/variant`, { token: prepared.token, coefficient });
    const { manifest: saved, manifestSha256 } = await waitForRun(api, manifest.id);
    assert.equal(saved.status, 'completed', JSON.stringify(saved.diagnostic));
    assert.equal(saved.summary.pressure.coefficient, coefficient);
    assert.equal(saved.summary.pressure.nativeSha256, saved.objects.native.sha256);
    assert.equal(saved.summary.pressure.runnerSha256, saved.provenance.runnerSha256);
    results.push(saved.summary.pressure);
    row({ comparison: group.id, run: manifest.id, manifestSha256, pressure: saved.summary.pressure });
  }
  assert.equal(new Set(results.map(item => item.runId)).size, 6);
  assert.ok(results.every(item => item.nominalKmHours === results[0].nominalKmHours));
  assert.ok(Math.abs(results[0].catchesKg - results.at(-1).catchesKg) < 1e-9);
  assert.ok(results.slice(2).every((item, i) => item.catchesKg > results[i + 1].catchesKg));
  const stored = await json(api, `${prefix}/comparisons/${group.id}`);
  assert.equal(stored.executions.length, 6);
  const csv = await check(await fetch(api + `${prefix}/comparisons/${group.id}/csv`));
  assert.equal((await csv.text()).trim().split('\n').length, 7);
}
