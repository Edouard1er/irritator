import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(new URL('../../web/apps/frontend/package.json', import.meta.url));
const { chromium } = require('playwright');
const out = resolve(process.argv[2] ?? 'build-graphe-9b-4');
const redistribution = process.argv.includes('--10b');
const comparison = redistribution || process.argv.includes('--10a');
const increment = redistribution ? '10b' : comparison ? '10a' : '9b-4';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const errors = [], external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
  for (const width of [390, 1040]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(pathToFileURL(resolve(out, 'carte-' + increment + '.html')).href);
    assert.equal(await page.locator('#trial').inputValue(), redistribution ? 'P2-adaptatif-M2-h2-mixed' :
      comparison ? 'P2-adaptatif-M1-h2-mixed' : 'adaptatif-h2');
    assert.equal(await page.locator('#mode').inputValue(), 'fisher');
    assert.equal(await page.locator('#candidates > tr').count(), comparison ? 9 : 3);
    assert.match(await page.locator('#candidates').innerText(), /A–A.*B–B.*Base/s);
    if (comparison) {
      assert.match(await page.locator('#prospectiveModel').innerText(), redistribution ?
        /les poissons peuvent revenir dans cette zone/ : /il restera moins de poissons/);
      assert.match(await page.locator('#selectedProgram').innerText(), /Programme retenu/);
      assert.equal(await page.locator('#candidates tr[aria-current=true]').count(), 1);
    }
    if (redistribution) {
      assert.equal(await page.locator('#forecastError').isVisible(), false);
      assert.equal(await page.locator('#exchangeScience').isVisible(), false);
      assert.match(await page.locator('#movement').innerText(), /Déplacement supposé/);
      assert.match(await page.locator('#forecasts').innerText(), /Poissons espérés/);
      assert.match(await page.locator('#choice').innerText(), /Zone choisie/);
      assert.match(await page.locator('#realized').innerText(), /Poissons ramenés.*Argent obtenu.*Dépenses/s);
    } else {
      assert.match(await page.locator('#forecastError').innerText(), /ramené moins anticipé/);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    for (const selector of ['#map', '#anticipationChart'])
      assert.ok(await page.locator(selector).evaluate(canvas => canvas.getContext('2d')
        .getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0)));
    await page.screenshot({ path: resolve(out, width === 390 ? 'carte-mobile.png' : 'carte-ordinateur.png'),
      fullPage: true });
  }
  await page.locator('#anticipationChart').screenshot({ path: resolve(out, 'trajectoires.png') });
  await page.selectOption('#mode', 'scientist');
  if (redistribution) {
    assert.equal(await page.locator('#forecastError').isVisible(), true);
    assert.match(await page.locator('#forecastError').innerText(), /ramené moins anticipé/);
    await page.locator('#exchangeScience summary').click();
    assert.match(await page.locator('#exchangeParameters').innerText(), /γ = 0.25.*capacités effectives comparables/i);
    assert.match(await page.locator('#exchangeBalances').innerText(), /Écart de masse de l’échange/);
    assert.equal(await page.locator('#exchangeBalances li').count(), 9);
  }
  await page.locator('#history').screenshot({ path: resolve(out, 'memoire.png') });
  await page.locator('#biomass').screenshot({ path: resolve(out, 'biomasse.png') });
  await page.selectOption('#decision', '2');
  assert.match(await page.locator('#horizon').innerText(), /en un cycle/);
  if (redistribution) {
    assert.equal(await page.locator('#candidates > tr').count(), 3);
    assert.equal(await page.locator('#movement').isVisible(), false);
    await page.selectOption('#trial', 'P2-fixe-M1-h2-mixed');
    assert.match(await page.locator('#prospectiveModel').innerText(), /il restera moins de poissons/);
    assert.equal(await page.locator('#exchangeScience').isVisible(), false);
  } else if (comparison) {
    assert.equal(await page.locator('#candidates > tr').count(), 3);
    await page.selectOption('#trial', 'P3-fixe-M0-h2-repeated');
    assert.match(await page.locator('#prospectiveModel').innerText(), /autant de poissons à chaque sortie/);
  }
  if (!redistribution) {
    await page.selectOption('#trial', comparison ? 'P2-fixe' : 'fixe');
    assert.equal(await page.locator('#programs').isVisible(), false);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('Carte et graphiques Chrome hors ligne à 390 et 1040 px, aucun appel réseau.');
} finally {
  await browser.close();
}
