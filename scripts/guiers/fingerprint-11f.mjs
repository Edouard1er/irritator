import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [directory] = process.argv.slice(2);
const hash = createHash('sha256');
for (const file of readdirSync(directory, { withFileTypes: true }).filter(row => row.isFile()).map(row => row.name).sort()) {
  hash.update(file + '\0');
  hash.update(readFileSync(join(directory, file)));
  hash.update('\0');
}
console.log(hash.digest('hex'));
