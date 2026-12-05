import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(new URL('../../web/apps/frontend/package.json', import.meta.url));
const { chromium } = require('playwright');
const out = resolve(process.argv[2] ?? 'build-graphe-9b-4');
const modelSelection = process.argv.includes('--10d');
const interactions = process.argv.includes('--10c');
const persistence = process.argv.includes('--10b-p');
const redistribution = persistence || process.argv.includes('--10b');
const comparison = redistribution || process.argv.includes('--10a');
const increment = modelSelection ? '10d' : interactions ? '10c' : persistence ? '10b-p' : redistribution ? '10b' : comparison ? '10a' : '9b-4';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const errors = [], external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
  if (modelSelection) {
    for (const width of [390, 1040]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(pathToFileURL(resolve(out, 'carte-10d.html')).href);
      assert.equal(await page.locator('#trial').inputValue(), 'adaptatif');
      assert.equal(await page.locator('#trial option').count(), 4);
      assert.equal(await page.locator('#modelPredictions tr').count(), 3);
      assert.match(await page.locator('#modelPredictions').innerText(), /autant de poissons.*moins de poissons.*autre zone/s);
      assert.match(await page.locator('#realized').innerText(), /Poissons ramenés/);
      assert.equal(await page.locator('#modelScores').isVisible(), false);
      assert.equal(await page.locator('#programs').isVisible(), false);
      await page.selectOption('#decision', '2');
      assert.match(await page.locator('#selectionReason').innerText(), /J’ai changé d’idée/);
      assert.match(await page.locator('#activeModel').innerText(), /autre zone/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: resolve(out, width === 390 ? 'carte-mobile.png' : 'carte-ordinateur.png'),
        fullPage: true });
      await page.selectOption('#mode', 'scientist');
      await page.locator('#modelScores summary').click();
      assert.match(await page.locator('#selectionParameters').innerText(), /α = 0.*γ = 0.25.*2 \/ 3/);
      assert.equal(await page.locator('#modelErrors tr').count(), 3);
      assert.equal(await page.locator('#candidates tr').count(), 3);
      await page.screenshot({ path: resolve(out, 'carte-scientifique.png'), fullPage: true });
      await page.selectOption('#trial', 'M0-fixe');
      assert.equal(await page.locator('#modelScores').isVisible(), false);
      assert.match(await page.locator('#selectionReason').innerText(), /toute la campagne/);
      assert.equal(await page.locator('#candidates tr').count(), 9);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log('Carte 10D hors ligne à 390 et 1040 px, prévisions appariées, changement et scores vérifiés.');
  } else if (interactions) {
    for (const width of [390, 1040]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(pathToFileURL(resolve(out, 'carte-10c.html')).href);
      assert.equal(await page.locator('#trial').inputValue(), 'B-simultane-M1');
      assert.equal(await page.locator('#mode').inputValue(), 'fisher');
      assert.equal(await page.locator('#fleet tr').count(), 6);
      assert.match(await page.locator('#fleetAccounts').innerText(), /P001.*P002/s);
      assert.match(await page.locator('#mapStatus').innerText(), /Z1 · P001, P002/);
      assert.match(await page.locator('#realized').innerText(), /Poissons ramenés.*Argent obtenu.*Dépenses/s);
      assert.equal(await page.locator('#programs').isVisible(), false);
      assert.equal(await page.locator('#biomass').isVisible(), false);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.ok(await page.locator('#map').evaluate(canvas =>
        canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0)));
      await page.screenshot({ path: resolve(out, width === 390 ? 'carte-mobile.png' : 'carte-ordinateur.png'),
        fullPage: true });
      await page.locator('#mapDay').fill('0');
      assert.match(await page.locator('#mapStatus').innerText(), /aucun filet à l’eau/);
      await page.selectOption('#mode', 'scientist');
      await page.selectOption('#trial', 'E-simultane-alpha-0.5');
      assert.match(await page.locator('#formula').innerText(), /α = 0.5/);
      assert.match(await page.locator('#paired').innerText(), /programme fixé/);
      assert.match(await page.locator('#biomass figcaption').innerText(), /Lac simulé/);
      assert.match(await page.locator('#legend').innerText(), /Connaissances du pêcheur/);
      assert.equal(await page.locator('#candidates > tr').count(), 9);
      await page.selectOption('#decision', '5');
      assert.equal(await page.locator('#candidates > tr').count(), 3);
    }
    await page.screenshot({ path: resolve(out, 'carte-scientifique.png'), fullPage: true });
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log('Carte 10C hors ligne à 390 et 1040 px, simultanéité, comparaison et modes vérifiés.');
  } else {
  for (const width of [390, 1040]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(pathToFileURL(resolve(out, 'carte-' + increment + '.html')).href);
    assert.equal(await page.locator('#trial').inputValue(), persistence ? 'P3-M2-persistance' :
      redistribution ? 'P2-adaptatif-M2-h2-mixed' :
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
      assert.match(await page.locator('#choice').innerText(), persistence ? /Maintien à la base/ : /Zone choisie/);
      assert.match(await page.locator('#realized').innerText(), /Poissons ramenés.*Argent obtenu.*Dépenses/s);
    } else {
      assert.match(await page.locator('#forecastError').innerText(), /ramené moins anticipé/);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (persistence) {
      const text = await page.locator('#experienceLines').innerText();
      assert.match(text, /Ce que je pensais trouver avant de pêcher.*Ce que je pense qu’il est arrivé aux poissons.*Ce que j’ai réellement ramené.*Ce que je pense trouver maintenant/s);
      assert.match(text, /21,5 kg/);
      assert.equal(await page.locator('#science').isVisible(), false);
      assert.equal(await page.locator('#biomass').isVisible(), false);
    }
    for (const selector of ['#map', '#anticipationChart'])
      assert.ok(await page.locator(selector).evaluate(canvas => canvas.getContext('2d')
        .getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0)));
    await page.screenshot({ path: resolve(out, width === 390 ? 'carte-mobile.png' : 'carte-ordinateur.png'),
      fullPage: true });
  }
  await page.locator('#anticipationChart').screenshot({ path: resolve(out, 'trajectoires.png') });
  await page.selectOption('#mode', 'scientist');
  if (persistence) {
    assert.match(await page.locator('#formula').innerText(), /γ = 0.25/);
    assert.match(await page.locator('#formula').innerText(), /α = 0\./);
    assert.match(await page.locator('#nativeUpdate').innerText(), /Transfert signé vers A.*Résidu de redistribution/s);
    assert.match(await page.locator('#legend').innerText(), /Connaissances du pêcheur/);
    assert.match(await page.locator('#biomass figcaption').innerText(), /Lac simulé/);
    await page.selectOption('#trial', 'P2-M2-assimilation');
    assert.match(await page.locator('#formula').innerText(), /α = 0.5/);
    assert.match(await page.locator('#nativeUpdate').innerText(), /Variation de croyance.*Résidu de propagation/s);
  }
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
    await page.selectOption('#trial', persistence ? 'P2-M1-persistance' : 'P2-fixe-M1-h2-mixed');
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
  }
} finally {
  await browser.close();
}
