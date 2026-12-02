import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const [frontend, runner, divisionWeb, gainWeb, output] = process.argv.slice(2);
assert(output, 'Usage: node benchmark.mjs <frontend directory> <runner> <division Web URL> <gain Web URL> <new output.json>');
const { chromium } = createRequire(resolve(frontend, 'package.json'))('@playwright/test');
const variants = [
  { id: 'graph-density-weighted', web: divisionWeb },
  { id: 'graph-6d-gain-observation', web: gainWeb },
];
const endpoint = '/api/v1/graph6d/run';
const samples = [];

function measureNative(scenario, variant) {
  const { prepareMs, simulationMs, serializationMs } = JSON.parse(execFileSync(resolve(runner),
    ['--graph6d', scenario, variant], { timeout: 15000, maxBuffer: 24 * 1024 * 1024, windowsHide: true }));
  return { prepareMs, simulationMs, serializationMs };
}

async function measureWeb(page, scenario, variant) {
  await page.goto(variant.web + '/graphe');
  if (scenario === 'logistic') await page.getByRole('button', { name: /6D-2/ }).click();
  await page.getByRole('button', { name: 'Simuler', exact: true }).waitFor();
  const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === endpoint);
  const started = performance.now();
  await page.getByRole('button', { name: 'Simuler', exact: true }).click();
  const response = await responsePromise;
  assert.equal(response.status(), 200);
  await page.getByRole('slider', { name: 'Temps simulé' }).waitFor();
  const clickToReadyMs = performance.now() - started;
  const transfer = await page.evaluate(url => {
    const resource = performance.getEntriesByName(url, 'resource').at(-1);
    return { downloadMs: resource.responseEnd - resource.responseStart,
      waitForFirstByteMs: resource.responseStart - resource.requestStart,
      encodedBodySize: resource.encodedBodySize, decodedBodySize: resource.decodedBodySize };
  }, response.url());
  const { nativeModelCount } = await response.json();
  assert.equal(nativeModelCount, variant.id === 'graph-density-weighted' ? 203 : 232);
  const apiJsonMs = Number(/^json;dur=(.+)$/.exec(await response.headerValue('server-timing'))?.[1]);
  assert.ok(Number.isFinite(apiJsonMs));
  return { clickToReadyMs, ...transfer, apiJsonMs };
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  for (let pass = 0; pass <= 5; pass++) {
    const scenarios = pass % 2 ? ['logistic', 'pure'] : ['pure', 'logistic'];
    const order = pass % 2 ? variants.toReversed() : variants;
    for (const scenario of scenarios) {
      for (const variant of order) {
        const native = measureNative(scenario, variant.id);
        const web = await measureWeb(page, scenario, variant);
        if (pass) samples.push({ pass, scenario, variant: variant.id, ...native, ...web });
      }
    }
  }
} finally {
  await browser.close();
}

writeFileSync(output, JSON.stringify(samples, null, 2) + '\n', { flag: 'wx' });
