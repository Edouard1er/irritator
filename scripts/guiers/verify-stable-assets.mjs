import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const publicDir = resolve(process.argv[2] ?? resolve(root, 'web/apps/frontend/public'));
const sha256 = contents => createHash('sha256').update(contents).digest('hex');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const geography = resolve(publicDir, 'geography');
const reference = await json(resolve(root, 'web/packages/contracts/guiers-native-reference.json'));
assert.equal(sha256(await readFile(resolve(geography, 'guiers-native-parts.geojson'))), reference.partsSha256,
  'Empreinte des cellules géographiques de référence');
for (const file of ['guiers-native-links.geojson', 'guiers-native-pure.json'])
  assert.ok((await readFile(resolve(geography, file))).length, file);

const atelier = resolve(publicDir, 'guiers-atelier-archives');
const packet = await json(resolve(atelier, 'collectif-10c.json'));
assert.equal(packet.schemaVersion, 1);
assert.equal(packet.kind, 'irritator-guiers-10f');
assert.equal(packet.sha256, sha256(JSON.stringify(packet.data)), 'Intégrité complète du paquet collectif v1');
assert.equal(packet.data.request.variant, 'collectif');
assert.equal(packet.data.result.source, 'archive');
const index = await json(resolve(atelier, 'index.json'));
assert.equal(index.collective, true);
const maps = ['9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p', '10c', '10d'];
assert.deepEqual(index.maps, maps);
for (const id of maps) assert.ok((await readFile(resolve(atelier, `carte-${id}.html`))).length, id);

const catalog = await json(resolve(root, 'web/packages/contracts/guiers-archive-catalog.json'));
const published = catalog.experiments.filter(entry => entry.bundleSha256);
assert.equal(published.length, 24);
for (const entry of published) {
  const file = resolve(publicDir, 'build-guiers-7d-2-ui', entry.id + '.json');
  assert.equal(sha256(await readFile(file)), entry.bundleSha256, `Empreinte de ${entry.id}`);
}
console.log(`Ressources H, paquet collectif v1, ${maps.length} cartes et ${published.length} archives de croissance vérifiés.`);
