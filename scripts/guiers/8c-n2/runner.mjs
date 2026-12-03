import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

export function run(program, args, config, timeout = 60_000) {
  const proc = spawnSync(resolve(program), args, { input: config === undefined ? undefined : JSON.stringify(config),
    encoding: 'utf8', maxBuffer: 96 * 1024 ** 2, timeout });
  let value;
  try { value = JSON.parse(proc.stdout); } catch { /* Preserve failures with their stderr. */ }
  return { code: proc.status, value, diagnostic: proc.error?.message ?? proc.stderr, bytes: Buffer.byteLength(proc.stdout ?? '') };
}
