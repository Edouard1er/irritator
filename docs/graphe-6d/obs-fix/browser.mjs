import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const [frontend, proof, url] = process.argv.slice(2);
assert(frontend && proof && url, 'Usage: node browser.mjs FRONTEND PROOF URL');
const require = createRequire(join(resolve(frontend), 'package.json'));
const { chromium } = require('@playwright/test');
const topology = JSON.parse(await readFile(new URL(
  '../../../web/apps/frontend/public/graphe/experience6d.json', import.meta.url)));
const browser = await chromium.launch({ channel: 'chrome' });

function format(value, decimals) {
  const formatter = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  });
  return formatter.format(Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value);
}

try {
  for (const [scenario, cell, day, edgeId] of [
    ['pure', 'C0', 1.8, 'E0_2'], ['logistic', 'C1', 15.4, 'E1_3'],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.goto(new URL('/graphe', url).href);
    if (scenario === 'logistic') await page.getByRole('button', { name: /6D-2/ }).click();
    const responsePromise = page.waitForResponse(
      response => new URL(response.url()).pathname === '/api/v1/graph6d/run');
    const started = performance.now();
    await page.getByRole('button', { name: 'Simuler', exact: true }).click();
    const response = await responsePromise;
    assert.equal(response.status(), 200);
    const slider = page.getByRole('slider', { name: 'Temps simulé' });
    await slider.waitFor();
    const clickToReadyMs = performance.now() - started;
    const body = await response.body();
    const { observations, ...metadata } = JSON.parse(body.toString('utf8'));
    const native = JSON.parse(await readFile(join(proof, scenario + '.json'), 'utf8'));
    assert.deepEqual(Object.keys(observations).sort(), Object.keys(native.observations).sort());
    assert.equal(metadata.steps, native.steps);
    let normalizedZeros = 0;
    for (const [path, values] of Object.entries(observations)) {
      const expected = native.observations[path];
      assert.equal(values.length, expected.length, path);
      for (let i = 0; i < values.length; ++i) {
        assert(values[i] === expected[i], path + ' at index ' + i);
        if (!Object.is(values[i], expected[i])) ++normalizedZeros;
      }
    }

    const frame = Math.round(day / metadata.sampleStepDay);
    const valueAt = (instance, output) => observations[`root/${instance}/${output}`][frame];
    const select = async id => {
      await page.getByRole('button', { name: 'Sélectionner ' + id }).click();
      return page.getByRole('complementary', { name: 'Cellule ' + id });
    };
    await slider.fill(String(day));
    const inspector = await select(cell);
    const readings = {};
    for (const [label, key, unit, decimals] of [
      ['Biomasse', 'B', 'kg', 2], ['Densité', 'density', 'kg/km²', 2],
      ['Croissance', 'growth', 'kg/j', 3], ['Diffusion nette', 'diffusion', 'kg/j', 3],
      ['Dérivée', 'derivative', 'kg/j', 3],
    ]) {
      const shown = await inspector.getByText(label, { exact: true })
        .locator('xpath=following-sibling::dd').innerText();
      const value = valueAt(cell, key);
      assert.equal(shown, format(value, decimals) + ' ' + unit, label);
      readings[key] = { value, shown };
    }
    const densityFromBiomass = readings.B.value / topology.nodes.find(n => n.id === cell).areaKm2;
    assert.notEqual(readings.density.value, densityFromBiomass);

    const edge = topology.edges.find(e => e.id === edgeId);
    const fluxes = {};
    for (const [id, other, key] of [
      [edge.sourceId, edge.targetId, 'reverse'], [edge.targetId, edge.sourceId, 'flux'],
    ]) {
      const panel = await select(id);
      const shown = await panel.getByRole('listitem').filter({
        hasText: new RegExp('^' + other + '\\s'),
      }).locator('strong').innerText();
      const value = valueAt(edgeId, key);
      const formatted = format(value, 3);
      assert.equal(shown, (value > 0 && formatted !== '0,000' ? '+' : '') + formatted + ' kg/j');
      fluxes[key] = { value, shown, cell: id };
    }
    assert.equal(fluxes.flux.value + fluxes.reverse.value, 0);
    await select(cell);
    await page.screenshot({ path: join(proof, scenario + '-corrected-browser.png'), fullPage: true });
    await writeFile(join(proof, scenario + '-corrected-browser.json'), JSON.stringify({
      ...metadata, cell, day, readings, edgeId, fluxes, densityFromBiomass,
      normalizedZeros, clickToReadyMs, responseBytes: body.length,
    }, null, 2));
    await page.close();
  }
} finally {
  await browser.close();
}
