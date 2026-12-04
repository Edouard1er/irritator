import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(new URL('../../web/apps/frontend/package.json', import.meta.url));
const { chromium } = require('playwright');
const out = resolve(process.argv[2] ?? 'build-graphe-9b-3');
const url = pathToFileURL(resolve(out, 'carte-9b-3.html')).href;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [390, 1040]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(url);
    assert.equal(await page.locator('#mode').inputValue(), 'fisher');
    assert.equal(await page.locator('#trial').inputValue(), '1-suffisant-P2-alpha-0,5');
    assert.match(await page.locator('#experienceLines').innerText(), /Je pensais ramener.*J’ai ramené.*La prochaine fois/s);
    assert.match(await page.locator('#next').innerText(), /Zone A/);
    assert.equal(await page.locator('#science').isVisible(), false);
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(hasOverflow, false, 'Débordement à ' + width + ' px');
    const drawings = page.locator('#map');
    assert.ok(await drawings.evaluate(canvas => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      .data.some(value => value !== 0)));
    await page.screenshot({ path: resolve(out, width === 390 ? 'carte-mobile.png' : 'carte-ordinateur.png'), fullPage: true });
  }
  await page.selectOption('#mode', 'scientist');
  assert.match(await page.locator('#formula').innerText(), /α = 0\.5/);
  assert.match(await page.locator('#nativeUpdate').innerText(), /Jour natif.*Micro-pas/);
  for (const policy of ['P2', 'P3']) {
    await page.selectOption('#trial', '1-suffisant-' + policy + '-alpha-0,5');
    await page.locator('#history').screenshot({ path: resolve(out, 'estimations-' + policy + '.png') });
  }
  await page.selectOption('#mode', 'fisher');
  await page.selectOption('#decision', '1');
  assert.equal(await page.locator('#choice').innerText(), 'Maintien à la base');
  assert.match(await page.locator('#why').innerText(), /gain attendu.*zéro/);
  assert.match(await page.locator('#experienceLines').innerText(), /resté à la base/);
  await page.selectOption('#trial', 'fermeture-temporaire');
  await page.selectOption('#decision', '1');
  assert.match(await page.locator('#forecasts').innerText(), /Zone fermée/);
  assert.deepEqual(errors, []);
  console.log('Chrome hors ligne · carte, expérience, choix suivant, fermeture, modes Pêcheur et Scientifique, graphiques P2 et P3, 390 et 1040 px.');
} finally {
  await browser.close();
}

