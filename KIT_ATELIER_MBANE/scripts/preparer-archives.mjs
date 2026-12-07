import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = process.env.MBANE_ARCHIVES_SOURCE ?? 'http://127.0.0.1:4421';
const target = process.env.MBANE_API ?? 'http://127.0.0.1:4431';
if (source === target || ![source, target].every(url => new URL(url).hostname === '127.0.0.1')) {
  throw new Error('Utiliser deux API locales distinctes.');
}
const api = '/api/v2/guiers-experiments';
const known = [
  ['c4713bfe-82d7-4520-8f53-4300c315e146', '11H · H-100 · 100 pirogues · 3 cycles'],
  ['5470ab65-87e8-4683-b387-dc722a46e7a1', '11F · 306 pirogues, trois cycles, navettes et relèves'],
  ['7e62dbab-e436-4805-a1f3-fbd66e15d6ff', '11F · 1000 pirogues, trois cycles, navettes et relèves'],
];
const outcomes = [];
for (const [id, title] of known) {
  try {
    const url = `${api}/runs/${id}`;
    const info = await (await fetch(source + url)).json();
    if (info.manifest?.status !== 'completed' || info.metadata?.title !== title ||
      info.metadata.annotations.some(note => !note.private) || info.metadata.description || info.metadata.hypothesis) {
      throw new Error('Les métadonnées ne correspondent pas au témoin public attendu.');
    }
    const downloaded = await fetch(source + url + '/export');
    if (!downloaded.ok) throw new Error('Export HTTP ' + downloaded.status);
    const imported = await fetch(target + api + '/import', {
      method: 'POST', headers: { 'content-type': downloaded.headers.get('content-type') },
      body: downloaded.body, duplex: 'half', signal: AbortSignal.timeout(240000),
    });
    const data = await imported.json();
    if (!imported.ok) throw new Error(JSON.stringify(data));
    const verification = await (await fetch(target + `${api}/runs/${data.manifest.id}/verify`)).json();
    outcomes.push({ sourceId: id, id: data.manifest.id, title, summary: data.manifest.summary,
      reference: data.manifest.provenance.ecologicalReference?.id, verification });
    console.log(title, data.manifest.id, verification.status);
  } catch (error) {
    outcomes.push({ sourceId: id, title, diagnostic: String(error.message) });
    console.error(title, error.message);
  }
}
await writeFile(resolve(import.meta.dirname, '../resultats/archives-reprises.json'), JSON.stringify(outcomes, null, 2) + '\n');
