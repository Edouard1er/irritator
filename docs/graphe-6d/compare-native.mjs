import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, createReadStream, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline';

const [cliBinary, proofDirectory, mode] = process.argv.slice(2);
assert(cliBinary && proofDirectory, 'Usage: node compare-native.mjs <CLI> <proof directory> [cli|compare]');
const proof = resolve(proofDirectory);
const assets = new URL('../../web/engine/runner/graph6d/', import.meta.url);
const reference = JSON.parse(readFileSync(new URL('../../web/apps/frontend/public/graphe/experience6d.json', import.meta.url)));
const projects = { pure: 'WeightedPure', logistic: 'Weighted' };
const group = 'graph-density-weighted';
const cliRoot = join(proof, 'cli-proof');
const bin = process.platform === 'win32' ? cliRoot : join(cliRoot, 'bin');
const cli = join(bin, basename(cliBinary));
const output = join(cliRoot, 'results');
const componentDir = join(cliRoot, 'share', 'irritator-0.1', 'components', group);
const cellOutputs = ['B', 'density', 'K', 'degree', 'growth', 'diffusion', 'derivative'];
const paths = [
  ...reference.nodes.flatMap(({ id }) => cellOutputs.map(key => `root/${id}/${key}`)),
  ...reference.edges.flatMap(({ id }) => ['flux', 'reverse'].map(key => `root/${id}/${key}`)),
];

function runCli(args) {
  const started = performance.now();
  const result = spawnSync(cli, args, { cwd: cliRoot, encoding: 'utf8', timeout: 30_000, windowsHide: true });
  assert.equal(result.status, 0, String(result.error ?? result.stderr));
  return { exitCode: result.status, wallMs: performance.now() - started, stdout: result.stdout.trim(), stderr: result.stderr.trim() };
}

function instrument(source, observedPaths) {
  const models = observedPaths.map(path => {
    const identity = JSON.stringify({ name: path, access: path.split('/') }).slice(0, -1);
    return identity + ',"color":[0.5,0.5,0.5,0.0],"type":"line"}';
  });
  const withObservations = source.replace(/"observations"\s*:\s*\{\s*\}/,
    () => `"observations": {"global":[{"name":"6D","models":[${models.join(',')}]}]}`);
  assert.notEqual(withObservations, source);
  return withObservations;
}

function manifest(name, folder = output) {
  return readFileSync(join(folder, name + '-0-0000.manifest.jsonl'), 'utf8').trim()
    .split(/\r?\n/).map(line => JSON.parse(line)).filter(event => 'created_at' in event);
}

if (mode !== 'compare') {
  mkdirSync(bin, { recursive: true });
  mkdirSync(output, { recursive: true });
  mkdirSync(componentDir, { recursive: true });
  const singletons = join(cliRoot, 'singletons');
  mkdirSync(singletons, { recursive: true });
  copyFileSync(cliBinary, cli);
  for (const component of ['Cell.irt', 'Edge.irt', 'Graph.irt'])
    copyFileSync(new URL(`components/${group}/${component}`, assets), join(componentDir, component));
  const cliRuns = {};
  const mapping = {};
  const pure = readFileSync(new URL('WeightedPure.pirt', assets), 'utf8');
  for (const [index, path] of paths.entries()) {
    const name = 'probe-' + index;
    writeFileSync(join(cliRoot, name + '.pirt'), instrument(pure, [path]));
    runCli(['--output', singletons, '--time=0,0.21', name + '.pirt']);
    const events = manifest(name, singletons);
    assert.equal(events.length, 1, path);
    assert(!mapping[events[0].model_id], path);
    mapping[events[0].model_id] = path;
  }
  for (const [scenario, name] of Object.entries(projects)) {
    const filename = name + '.pirt';
    const original = readFileSync(new URL(filename, assets), 'utf8');
    writeFileSync(join(cliRoot, filename), instrument(original, paths));
    cliRuns[scenario] = runCli(['--csv', '--output', output, filename]);
    cliRuns[scenario].csvBytes = statSync(join(output, name + '-0-0000.csv')).size;
  }
  writeFileSync(join(proof, 'cli-execution.json'), JSON.stringify({
    version: runCli(['--version']).stdout, runs: cliRuns, mapping,
  }, null, 2));
}

if (mode !== 'cli') {
  const cliExecution = JSON.parse(readFileSync(join(proof, 'cli-execution.json')));
  const metrics = {};
  for (const [scenario, name] of Object.entries(projects)) {
    const web = JSON.parse(readFileSync(join(proof, scenario + '-web.json')));
    const ode = reference.scenarios[scenario];
    const n = ode.timesDay.length;
    assert.equal(web.frameCount, n);
    const declared = manifest(name);
    assert.deepEqual(declared.map(event => cliExecution.mapping[event.model_id]).sort(), paths.toSorted());
    assert.deepEqual([...new Set(declared.map(event => event.dt))], [0.01]);
    const cliSeries = Object.fromEntries(paths.map(path => [path, new Float64Array(n).fill(NaN)]));
    const directSamples = Object.fromEntries(paths.map(path => [path, new Uint8Array(n)]));
    const cursors = Object.fromEntries(paths.map(path => [path, { next: 0, last: NaN }]));
    const fillBefore = (values, cursor, time) => {
      while (Number.isFinite(cursor.last) && cursor.next < n && ode.timesDay[cursor.next] < time - 1e-6)
        values[cursor.next++] = cursor.last;
    };
    let duplicates = 0;
    for await (const line of createInterface({ input: createReadStream(join(output, name + '-0-0000.csv')), crlfDelay: Infinity })) {
      const first = line.indexOf(',');
      const time = Number(line.slice(0, first));
      if (!Number.isFinite(time)) continue;
      const index = Math.round(time * 10);
      const model = line.slice(first + 1, line.indexOf(',', first + 1));
      const value = Number(line.slice(line.lastIndexOf(',') + 1));
      const path = cliExecution.mapping[model];
      const values = cliSeries[path];
      assert(values && Number.isFinite(value), line);
      const cursor = cursors[path];
      fillBefore(values, cursor, time);
      cursor.last = value;
      if (index < 0 || index >= n || Math.abs(time - ode.timesDay[index]) > 1e-6) continue;
      if (Number.isFinite(values[index])) duplicates++;
      values[index] = value;
      directSamples[path][index] = 1;
      cursor.next = Math.max(cursor.next, index + 1);
    }
    const cliMaxByOutput = {};
    for (const path of paths) {
      fillBefore(cliSeries[path], cursors[path], ode.endDay + 2e-6);
      const values = web.observations[path];
      assert.equal(values?.length, n);
      const output = path.split('/').at(-1);
      let maximum = 0;
      for (let i = 0; i < n; ++i) {
        assert(Number.isFinite(values[i]) && Number.isFinite(cliSeries[path][i]), `${path} @ ${ode.timesDay[i]}`);
        maximum = Math.max(maximum, Math.abs(values[i] - cliSeries[path][i]));
      }
      cliMaxByOutput[output] = Math.max(cliMaxByOutput[output] ?? 0, maximum);
    }
    assert(Math.max(...Object.values(cliMaxByOutput)) <= 1e-10, `CLI and Web disagree for ${scenario}`);
    const odeMax = { cellBiomassKg: 0, cellDensityKgKm2: 0, directlyPublishedDensityKgKm2: 0,
      densityFromBiomassKgKm2: 0, totalBiomassKg: 0 };
    let maxDensityAt;
    let finalMassKg = 0, maxInitialMassDriftKg = 0, diffusionBalanceKgPerDay = 0, oppositeFluxSumKgPerDay = 0;
    for (const [i, odeBiomass] of ode.biomassKg.entries()) {
      let mass = 0, balance = 0;
      for (const [j, { id, areaKm2 }] of reference.nodes.entries()) {
        const biomass = web.observations[`root/${id}/B`][i];
        const density = web.observations[`root/${id}/density`][i];
        mass += biomass;
        balance += web.observations[`root/${id}/diffusion`][i];
        odeMax.cellBiomassKg = Math.max(odeMax.cellBiomassKg, Math.abs(biomass - odeBiomass[j]));
        const odeDensity = ode.densityKgKm2[i][j];
        const densityError = Math.abs(density - odeDensity);
        const directlyPublished = Boolean(directSamples[`root/${id}/density`][i]);
        if (directlyPublished)
          odeMax.directlyPublishedDensityKgKm2 = Math.max(odeMax.directlyPublishedDensityKgKm2, densityError);
        if (densityError > odeMax.cellDensityKgKm2) {
          odeMax.cellDensityKgKm2 = densityError;
          maxDensityAt = { id, day: ode.timesDay[i], nativeDensityKgKm2: density, odeDensityKgKm2: odeDensity,
            biomassKg: biomass, areaKm2, directlyPublished };
        }
        odeMax.densityFromBiomassKgKm2 = Math.max(odeMax.densityFromBiomassKgKm2, Math.abs(biomass / areaKm2 - odeDensity));
      }
      finalMassKg = mass;
      maxInitialMassDriftKg = Math.max(maxInitialMassDriftKg, Math.abs(mass - 140));
      odeMax.totalBiomassKg = Math.max(odeMax.totalBiomassKg, Math.abs(mass - odeBiomass.reduce((a, b) => a + b, 0)));
      diffusionBalanceKgPerDay = Math.max(diffusionBalanceKgPerDay, Math.abs(balance));
      for (const { id } of reference.edges) {
        const sum = web.observations[`root/${id}/flux`][i] + web.observations[`root/${id}/reverse`][i];
        oppositeFluxSumKgPerDay = Math.max(oppositeFluxSumKgPerDay, Math.abs(sum));
      }
    }
    metrics[scenario] = {
      runId: web.runId, alignedFrames: n, alignedValues: n * paths.length, cliDuplicates: duplicates,
      cliMaxByOutput, odeMax, maxDensityAt, finalMassKg, ...(scenario === 'pure' ? { maxInitialMassDriftKg } : {}),
      diffusionBalanceKgPerDay, oppositeFluxSumKgPerDay,
    };
  }
  writeFileSync(join(proof, 'comparison.json'), JSON.stringify(metrics, null, 2));
  console.log(JSON.stringify(metrics, null, 2));
}
