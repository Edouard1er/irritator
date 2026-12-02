import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [exe, destination, registry = fileURLToPath(new URL('./registry', import.meta.url))] = process.argv.slice(2);
assert(exe && destination, 'Usage: node run.mjs <probe.exe> <new results directory> [experimental registry root]');
const results = resolve(destination);
mkdirSync(results);
const modes = ['baseline', 'silent', 'full', 'replace'];
const scenarios = ['pure', 'logistic'];
const baseline = resolve('build-graphe-6d-inverse/assets/gain');
const variant = resolve(registry);
const write = (name, bytes) => writeFileSync(join(results, name), bytes, { flag: 'wx' });
function invoke(args) {
  const result = spawnSync(resolve(exe), args, {
    maxBuffer: 64 * 1024 * 1024, timeout: 60_000, windowsHide: true,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, args.join(' ') + '\n' + result.stderr.toString() + '\n' +
    result.stdout.toString().slice(-1000));
  return result.stdout;
}
write('minimal.csv', invoke(['minimal']));
console.log('Analytic checks passed');

const proofs = new Map();
for (const scenario of scenarios) {
  for (const mode of modes) {
    const key = mode + '-' + scenario;
    const bytes = invoke([mode, scenario, mode === 'baseline' ? baseline : variant, join(results, key + '.csv')]);
    write(key + '.json', bytes);
    const proof = JSON.parse(bytes);
    proofs.set(key, proof);
    console.log(key, proof.steps, proof.subscriptions, proof.events);
  }
}

// Each block runs all configurations in fresh processes. Scenario order alternates.
// Four balanced sequences rotate both the first position and the neighbors.
const order = [
  ['baseline', 'silent', 'replace', 'full'],
  ['silent', 'full', 'baseline', 'replace'],
  ['full', 'replace', 'silent', 'baseline'],
  ['replace', 'baseline', 'full', 'silent'],
];
const timings = [];
for (let repeat = 0; repeat < 9; ++repeat) {
  for (const scenario of repeat % 2 === 0 ? scenarios : [...scenarios].reverse()) {
    for (const mode of order[repeat % order.length]) {
      const { steps, volumes, prepareMs, simulationMs } =
        JSON.parse(invoke([mode, scenario, mode === 'baseline' ? baseline : variant]));
      const proof = proofs.get(mode + '-' + scenario);
      assert.equal(steps, proof.steps);
      assert.deepEqual(volumes, proof.volumes, mode + ' ' + scenario + ': trace vs timed volume');
      timings.push({ repeat: repeat + 1, scenario, mode, prepareMs, simulationMs });
    }
  }
}
write('timings.json', JSON.stringify(timings, null, 2) + '\n');
