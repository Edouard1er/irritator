import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';

const [api, evidence] = process.argv.slice(2);
const references = await fetch(api + '/api/v2/guiers-ecology/references').then(response => response.json());
const published = await fetch(api + '/api/v2/guiers-campaign/catalog').then(response => response.json());
assert.equal(spatial.ports.length, 20);
assert.equal(spatial.zones.length, 20);
assert.equal(new Set(spatial.ports.map(port => JSON.stringify(port.coordinates))).size, 20);
assert.equal(new Set(spatial.zones.map(zone => JSON.stringify(zone.polygon))).size, 20);
assert.ok(spatial.ports.every(port => port.fieldStatus === 'unverified' &&
  published.catalog.sites.some(site => site.id === port.id) && published.network.edges.some(edge => edge.id === port.approachEdgeId)));
let coarse;
const report = [];
for (const id of ['H-1000', 'H-500']) {
  const input = scenario(20, 1, { endDay: 8, stayAtSite: true, hauls: [], immersion: 12, sampleStepDay: 3 });
  const { configuration, target } = input;
  configuration.strategy = { mode: 'manual' };
  configuration.zones = spatial.zones.map(({ id, name, polygon }) => ({ id, name, polygon }));
  configuration.boats = configuration.boats.map((boat, i) => ({
    ...boat, startSite: spatial.ports[i].id, returnSite: spatial.ports[(i + 7) % 20].id, speedKmh: 16,
    cycles: [{ ...boat.cycles[0], geometryId: spatial.zones[i].id + '-F2K', zoneId: spatial.zones[i].id }],
  }));
  target.reference = { id, graphSha256: references.find(row => row.id === id).graphSha256, quantumDensityKgKm2: .001,
    diffusion: { kind: 'fick-grid-normal', diffusivityKm2PerDay: .05 } };
  Object.assign(target.ecology, { profile: 'custom', distribution: { mode: 'uniform' } });
  const planned = await request(api, 'guiers-campaign/preview', input);
  assert.equal(planned.status, 200, JSON.stringify(planned.json.error));
  const executed = await request(api, 'guiers-campaign/run', { token: planned.json.token });
  assert.equal(executed.status, 200, JSON.stringify(executed.json.error));
  const run = executed.json;
  const { activity, runId, cells, diagnostics } = run.result;
  const { effort, residual, caught } = checkCampaign(planned.json, run);
  assert.equal(activity.boats.length, 20);
  assert.equal(activity.geometries.length, 20);
  assert.equal(new Set(activity.boats.map(boat => boat.initialSite)).size, 20);
  const routes = activity.boats.map(({ id, trips }) => ({ id, trips: trips.map(({ segments, startDay, finishDay, destination }) =>
    ({ segments, startDay, finishDay, destination })) }));
  const geometry = activity.geometries.map(({ id, metric, lengthKm, portions }) => {
    assert.ok(Math.abs(portions.reduce((sum, part) => sum + part.lengthKm, 0) - lengthKm) < 1e-9);
    assert.ok(portions.every(part => part.cellId !== null));
    return { id, metric, lengthKm, cells: portions.map(part => part.cellId) };
  });
  if (coarse) {
    assert.deepEqual(routes, coarse.routes);
    const physical = geometries => geometries.map(({ id, metric, lengthKm }) => ({ id, metric, lengthKm }));
    assert.deepEqual(physical(geometry), physical(coarse.geometry));
    assert.notDeepEqual(geometry.map(net => net.cells), coarse.geometry.map(net => net.cells));
  }
  const arrivals = activity.boats.map(boat => boat.trips.at(-1).events.at(-1).nodeId);
  assert.deepEqual(new Set(arrivals), new Set(spatial.ports.map(port => port.nodeId)));
  const result = { input, runId, runnerSha256: run.runnerSha256, nativeSha256: run.nativeSha256, geometry,
    effort, residual, caught, populations: cells.length, routes, outputBytes: executed.outputBytes,
    elapsedMs: executed.headersMs, maximumBalanceResidualKg: diagnostics.maximumMassResidualKg };
  coarse ??= result;
  report.push(result);
}
writeFileSync(evidence, JSON.stringify(report, null, 2));
console.log(`02C · 20 ports et 20 zones exécutés sur H-1000 et H-500 · ${evidence}`);
