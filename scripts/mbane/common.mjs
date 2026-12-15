import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

if (process.versions.node.split('.')[0] !== '24') throw Error('Node.js 24.x requis, version trouvée ' + process.version);
process.chdir(resolve(import.meta.dirname, '../..'));
export const win = process.platform === 'win32';
export const web = resolve('web');
export const front = join(web, 'apps/frontend');
export const build = resolve('build-mbane');
export const data = join(build, 'data');
export const kit = resolve('KIT_ATELIER_MBANE/01_SCENARIOS');
export const runner = join(build, 'runner/irritator-runner' + (win ? '.exe' : ''));
export const api = 'http://127.0.0.1:4421';
export const url = 'http://localhost:4420/guiers-natif/atelier-mbane?demo=atelier';
export const session = join(build, 'session.json');
export const server = join(web, 'dist/apps/api/src/server.js');
export const buildId = join(front, '.next/BUILD_ID');
export const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
export const read = file => readFileSync(file, 'utf8').trim();
export const node = process.execPath;
export function run(command, args, cwd = process.cwd(), capture = false) {
  const result = spawnSync(command, args, { cwd, windowsHide: true, encoding: 'utf8',
    stdio: capture ? ['ignore','pipe','inherit'] : 'inherit' });
  if (result.error || result.status !== 0)
    throw Error([command, ...args].join(' ') + ' : ' + (result.error?.message ?? result.signal ?? result.status));
  return result.stdout?.trim();
}
mkdirSync(join(build, 'tmp'), { recursive: true });
Object.assign(process.env, {
  TMP: join(build, 'tmp'), TEMP: join(build, 'tmp'), TMPDIR: join(build, 'tmp'),
  NEXT_TELEMETRY_DISABLED: '1', IRRITATOR_API_URL: api, GUIERS_10F_ARCHIVES_ONLY: '0',
  HOST: '127.0.0.1', PORT: '4421', IRRITATOR_RUNNER: runner,
  IRRITATOR_SPATIAL_NATIVE_OBSERVATION: '1', IRRITATOR_GUIERS_7A_BIS: '1',
  GUIERS_INTERACTIVE_LOCAL: '1', GUIERS_INTERACTIVE_WEB_ORIGIN: 'http://localhost:4420',
  GUIERS_11H1_FINE_ARCHIVE: '1', ENGINE_AUTO_CONCURRENT: '1',
  GUIERS_REFERENTIALS_DIR: join(data, 'referentiels'),
  GUIERS_HISTORICAL_MAP: join(front, 'public/geography/guiers-native-parts.geojson'),
  GUIERS_MBANE_WORKSHOP_LIBRARY: kit, GUIERS_MBANE_REFERENCE_DIR: join(data, '02'),
  GUIERS_MBANE_INTERACTIVE_DIR: join(data, 'interactive'),
  GUIERS_MBANE_INTERACTIVE_DIR: join(data, 'interactive'),
  GUIERS_MBANE_03_REFERENCE_DIR: join(data, '03'), GUIERS_MBANE_05_REFERENCE_DIR: join(data, '05'),
});
process.env.GUIERS_EXPERIMENTS_DIR ??= resolve('.guiers-experiments');
process.env.ENGINE_TIMEOUT_MS ??= '35000';
// Profil de production Mbane de scripts/guiers/atelier-11d-1.ps1.
const budgets = {
  PROCESS_MEMORY_BYTES: 1610612736, REQUEST_BYTES: 4194304, NATIVE_BYTES: 33554432,
  RESPONSE_BYTES: 167772160, OBSERVATION_VALUES: 8000000, TIMEOUT_MS: 180000,
  NAVIGATION_MODELS: 900000, NAVIGATION_STAGES: 850000, BOATS: 1100, NETS: 4000,
  OPERATIONS: 12000, CONTRIBUTIONS: 120000, PREPARED_BOATS: 1500, PREPARED_CYCLES: 12000,
  PREPARED_EQUIPMENT: 4000, PREVIEW_COUNT: 4, PREVIEW_BYTES: 67108864,
  PHYSICAL_STEPS: 100000000, END_DAY: 365, ECOLOGY_END_DAY: 365,
};
for (const [key, value] of Object.entries(budgets)) process.env['GUIERS_' + key] ??= String(value);
if (!process.env.GUIERS_PROCESS_MEMORY_BYTES) throw Error('Budget mémoire vide');

export function verifyRunner() {
  run(node, ['dist/apps/api/src/services/runner-preflight.js', runner], web);
  run(node, ['scripts/guiers/verifier-mbane.mjs', runner]);
}

export function identity() {
  return { runner: sha(runner), api: sha(server), frontend: read(buildId),
    contracts: run(node, ['scripts/guiers/fingerprint-11f.mjs', 'web/packages/contracts'], undefined, true) };
}
