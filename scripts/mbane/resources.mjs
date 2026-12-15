import assert from 'node:assert/strict';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createGunzip } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { createHash } from 'node:crypto';

async function matches(path, entry) {
  if (!existsSync(path) || statSync(path).size !== entry.bytes) return false;
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex') === entry.sha256;
}

const json = path => JSON.parse(readFileSync(path, 'utf8'));

export async function prepareResources(data, kit) {
  const inventory = json('resources/mbane/inventory.json');
  for (const [name, entry] of Object.entries(inventory)) {
    const workshop = name.startsWith('kit/');
    const archive = name.startsWith('archives/');
    const path = workshop ? join(kit, name.slice(4)) : archive ?
      join('web/apps/frontend/public', entry.directory, name.slice(9)) : join(data, name);
    if (await matches(path, entry)) continue;
    if (!entry.compressed || ((workshop || archive) && existsSync(path)))
      throw Error('Ressource absente ou modifiée, vérifier le fichier sans écraser votre travail : ' + path);
    mkdirSync(dirname(path), { recursive: true });
    const temp = path + '.' + process.pid + '.tmp';
    try {
      await pipeline(createReadStream('resources/mbane/' + name + '.gz'), createGunzip(),
        createWriteStream(temp, { flags: 'wx' }));
      assert.ok(await matches(temp, entry), 'SHA-256 incorrect pour ' + name);
      renameSync(temp, path);
    } finally { rmSync(temp, { force: true }); }
  }
  for (const row of json(join(kit, 'index.json'))) assert.ok(inventory['kit/' + row.file], row.id);
  for (const id of ['02', '03', '05']) for (const row of json(join(data, id, 'manifest.json')))
    assert.ok(inventory[id + '/' + row.id + '.mbane.json'], row.id);
  for (const id of ['H-500', 'H-250', 'H-100', 'H-50']) {
    const dir = join(data, 'referentiels', id);
    const m = json(join(dir, 'manifest.json'));
    const { cells, edges } = json(join(dir, 'graph.json'));
    assert.equal(m.id, id);
    assert.equal(cells.length, m.populationCount);
    assert.equal(edges.length, m.interfaceCount);
    const area = cells.reduce((sum, cell) => sum + cell.areaKm2, 0);
    assert.ok(Math.abs(area - m.areaKm2) <= m.diagnostics.toleranceM2 / 1e6);
    const roots = cells.map((_, i) => i);
    function root(i) {
      assert.ok(Number.isInteger(i) && i >= 0 && i < cells.length);
      while (roots[i] !== i) i = roots[i] = roots[roots[i]];
      return i;
    }
    for (const edge of edges) roots[root(edge.from)] = root(edge.to);
    assert.equal(new Set(roots.map(root)).size, m.components);
    console.log(id, cells.length, 'populations,', edges.length, 'interfaces,', area, 'km²,', m.components, 'composante(s)');
  }
  console.log(Object.keys(inventory).length, 'fichiers vérifiés par SHA-256');
}
