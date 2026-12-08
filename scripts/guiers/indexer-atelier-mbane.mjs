import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [working, destination] = process.argv.slice(2);
assert.ok(destination, 'Usage : indexer-atelier-mbane.mjs DOSSIER_PREUVES DOSSIER_KIT');
const qualification = JSON.parse(readFileSync(join(working, 'qualification.json'), 'utf8'));
const root = '01_SCENARIOS';
const statuses = { natif: 'Calcul natif vérifié', comptable: 'Variante comptable', interactif: 'Session native vérifiée',
  'campagne-seulement': 'Campagne de remplacement' };
const library = [];
for (const [prefix, count] of [['L', 5], ['P', 6], ['D', 3], ['R', 9], ['T', 2], ['E', 3], ['I', 3]]) {
  for (let i = prefix === 'R' ? 0 : 1; i <= (prefix === 'R' ? count - 1 : count); ++i) {
    const id = prefix + String(i).padStart(2, '0');
    const { name, question, reference, file, boats, status, runId, sha256 } = qualification[id] ?? {};
    assert.ok(file && statuses[status], id + ' doit être disponible avant l’indexation.');
    const source = join(working, root, file);
    assert.equal(createHash('sha256').update(readFileSync(source)).digest('hex'), sha256, id);
    const target = join(destination, root, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
    const qualificationLabel = id === 'I01' ? 'Session native · revenus en campagne' : statuses[status];
    library.push({ id, name, question, reference, file, boats: boats ?? 0, status: qualificationLabel, runId });
  }
}
writeFileSync(join(destination, root, 'index.json'), JSON.stringify(library, null, 2) + '\n');
console.log(`${library.length} scénarios copiés et indexés.`);
