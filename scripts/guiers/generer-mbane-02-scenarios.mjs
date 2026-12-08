import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultFleetTemplate } from '../../web/packages/contracts/guiers-campaign.ts';
import { request } from './verifier-11d-1.mjs';

const [api, destination, evidenceD, evidenceF] = process.argv.slice(2);
const sessions = JSON.parse(readFileSync(evidenceD, 'utf8')).cases;
const reserves = JSON.parse(readFileSync(evidenceF, 'utf8')).reports;
const cases = [
  ['D01', 'Dix pirogues et affectations communes'],
  ['D03', 'Vingt pirogues et affectations aléatoires'],
  ['D02/D04', 'Dix pirogues et affectations personnalisées'],
  ['D14', 'Trente séances et changements de zones'],
  ['D08/D09', 'Attente au port et réimmersion'],
  ['RES01', 'Réserve stricte'],
  ['RES02', 'Fraude de 25 %'],
  ['RES03', 'Fraude de 50 %'],
  ['RES04', 'Fraude de 75 %'],
  ['RES05', 'Fraude de 100 %'],
  ['F09–F12', 'Réserves temporaires superposées'],
  ['RES00', 'Vingt pirogues sans réserve'],
];

mkdirSync(destination, { recursive: true });
const rows = [];
for (const [index, [source, name]] of cases.entries()) {
  const id = 'MB-C02-' + String(index + 1).padStart(2, '0');
  const { input, nativeSha256: expected, refused } = [...sessions, ...reserves].find(row => row.label === source);
  const { configuration, target } = structuredClone(input);
  configuration.name = name;
  const { actors, boats, blockedEdges, zones } = configuration;
  const preview = await request(api, 'guiers-campaign/preview', { configuration, target });
  assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
  assert.equal(preview.json.native.sha256, expected, id);
  const execution = await request(api, 'guiers-campaign/run', { token: preview.json.token });
  assert.equal(execution.status, 200, JSON.stringify(execution.json.error));
  const { result, campaignSha256, nativeSha256, runnerSha256 } = execution.json;
  assert.equal(nativeSha256, expected);
  const { ecology, reference } = target;
  assert.equal(ecology.distribution.mode, 'uniform');
  const description = refused ? `${refused.boatIds.length} pirogues écartées après vérification de la pose en réserve stricte.` : '';
  const scenario = {
    schemaVersion: 1, id, status: 'Archivé',
    tab: configuration.reserves ? 'Réserves' : 'Activités de pêche',
    updatedAt: new Date().toISOString(), interactiveFishing: true,
    settings: { name: id + ' · ' + name, description, author: 'Qualification Irritator',
      resolution: reference.id, epoch: configuration.epoch, horizon: configuration.endDay,
      distribution: 'uniform', seed: 42, zone: [], biomass: ecology.biomassKg,
      capacityMode: ecology.capacity.mode, capacity: ecology.capacity.value, growth: ecology.growthPerDay,
      diffusion: reference.diffusion.diffusivityKm2PerDay, quantum: reference.quantumDensityKgKm2,
      step: target.sampleStepDay, beta: target.betaKmPerDay, price: 1500, tripCost: 1000 },
    template: { ...defaultFleetTemplate, boatCount: boats.length, ownerCount: actors.length,
      activeCount: preview.json.resources.activeBoats, ...(configuration.portAssignments && { portAssignments: configuration.portAssignments }),
      ...(configuration.zoneAssignment && { zoneAssignment: configuration.zoneAssignment }) },
    fleet: { actors, boats, blockedEdges, zones }, strategy: configuration.strategy,
    ports: configuration.ports ?? [], reserves: configuration.reserves?.reserves ?? [],
    result: { kind: 'fishing', result, campaignSha256, nativeSha256, runnerSha256, assignments: preview.json.assignments },
  };
  const file = join(destination, id + '.mbane.json');
  writeFileSync(file + '.tmp', JSON.stringify({ format: 'irritator-atelier-mbane', scenario }));
  renameSync(file + '.tmp', file);
  rows.push({
    id, name, boats: preview.json.resources.activeBoats, cycles: preview.json.resources.cycles,
    reference: reference.id, runId: result.runId, runnerSha256, nativeSha256,
    captureKg: result.series.mass.at(-2), residualKg: result.diagnostics.maximumMassResidualKg,
    nominalKmHours: result.activity.pressure?.total.nominalKmHours ?? preview.json.resources.plannedEffortKmHours,
    effectiveKmHours: result.activity.pressure?.total.effectiveKmHours ?? preview.json.resources.plannedEffortKmHours,
    responseBytes: execution.outputBytes, ...(refused ? { refused } : {}),
  });
  console.log(id, result.runId, nativeSha256);
}
const manifest = join(destination, 'manifest.json');
writeFileSync(manifest + '.tmp', JSON.stringify(rows, null, 2));
renameSync(manifest + '.tmp', manifest);
