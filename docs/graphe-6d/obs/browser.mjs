import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const [frontend, proof, url = 'http://127.0.0.1:3000'] = process.argv.slice(2);
assert(frontend && proof, 'Usage: node browser.mjs FRONTEND PROOF [URL]');
const require = createRequire(join(resolve(frontend), 'package.json'));
const { chromium } = require('@playwright/test');
const browser = await chromium.launch({ channel: 'chrome' });

try {
  for (const { id, cell, day, area } of [
    { id: 'pure', cell: 'C0', day: 1.8, area: 1 },
    { id: 'logistic', cell: 'C1', day: 15.4, area: 2 },
  ]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.goto(new URL('/graphe', url).href);
    if (id === 'logistic') await page.getByRole('button', { name: /6D-2/ }).click();
    const responsePromise = page.waitForResponse(
      response => new URL(response.url()).pathname === '/api/v1/graph6d/run',
    );
    await page.getByRole('button', { name: 'Simuler', exact: true }).click();
    const response = await responsePromise;
    assert.equal(response.status(), 200);
    const { observations, sampleStepDay } = await response.json();
    const cli = JSON.parse(await readFile(join(proof, id + '.json'), 'utf8'));
    assert.deepEqual(Object.keys(observations).sort(), Object.keys(cli.observations).sort());
    let normalizedZeros = 0;
    for (const [path, values] of Object.entries(observations)) {
      const baseline = cli.observations[path];
      assert.equal(values.length, baseline.length, path);
      for (let i = 0; i < values.length; ++i) {
        assert(values[i] === baseline[i], path + ' at index ' + i);
        if (!Object.is(values[i], baseline[i])) ++normalizedZeros;
      }
    }
    const slider = page.getByRole('slider', { name: 'Temps simulé' });
    await slider.fill(String(day));
    await page.getByRole('button', { name: 'Sélectionner ' + cell }).click();
    const inspector = page.getByRole('complementary', { name: 'Cellule ' + cell });
    const displayed = {};
    for (const label of ['Biomasse', 'Densité']) {
      displayed[label] = await inspector.getByText(label, { exact: true })
        .locator('xpath=following-sibling::dd').innerText();
    }
    const frame = Math.round(day / sampleStepDay);
    const density = observations['root/' + cell + '/density'][frame];
    const biomass = observations['root/' + cell + '/B'][frame];
    const format = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    assert.equal(displayed.Biomasse, format.format(biomass) + ' kg');
    assert.equal(displayed.Densité, format.format(density) + ' kg/km²');
    await writeFile(join(proof, id + '-obs-browser.json'), JSON.stringify({
      id, cell, day, area, frame, density, biomass, displayed, normalizedZeros, endpoint: response.url(),
    }, null, 2));
    await page.screenshot({ path: join(proof, id + '-obs-browser.png'), fullPage: true });
    await page.close();
  }
} finally {
  await browser.close();
}
