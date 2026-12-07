import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [apiDirectory, outputDirectory] = process.argv.slice(2);
if (!apiDirectory || !outputDirectory) throw new Error('Usage: preparer-11c.mjs REPERTOIRE_API_COMPILE REPERTOIRE_PREUVES');
const load = relative => import(pathToFileURL(resolve(apiDirectory, relative)).href);
const { planEcology } = await load('apps/api/src/services/guiers-ecology.js');
const { historicalInitialKg, prepareEcology, viablab } = await load('packages/contracts/guiers-ecology.js');
const pure = JSON.parse(await readFile(new URL('../../web/apps/frontend/public/geography/guiers-native-pure.json', import.meta.url)));
const directory = join(outputDirectory, 'inputs');
await mkdir(directory, { recursive: true });
const save = (key, data) => writeFile(join(directory, key + '.json'), JSON.stringify(data));

const ecological = {
  profile: 'historical', biomassKg: historicalInitialKg, distribution: { mode: 'historical' },
  capacity: { mode: 'density', value: 100 }, growthPerDay: 0.1, diffusionFactor: 1,
};
function plan(mechanisms, preset = 'reference', ecology = ecological, endDay = 7, betaKmPerDay = 0.05) {
  return planEcology({ schemaVersion: 1, endDay, sampleStepDay: 1, betaKmPerDay,
    ecology: { ...ecology, mechanisms }, ...(mechanisms.fishing ? { preset } : {}) }).nativeRequest;
}

for (let mask = 0; mask < 8; mask++) {
  await save(`H-${mask}`, plan({ growth: Boolean(mask & 1), diffusion: Boolean(mask & 2), fishing: Boolean(mask & 4) }));
}
for (const preset of ['S0', 'S1', 'S2'])
  await save(`H-complet-${preset}`, plan({ growth: true, diffusion: true, fishing: true }, preset));
for (const factor of [0, 0.5, 1, 2])
  await save(`H-diffusion-${factor}`, plan({ growth: false, diffusion: true, fishing: false }, undefined,
    { ...ecological, profile: 'custom', diffusionFactor: factor }));
const full = plan({ growth: true, diffusion: true, fishing: true });
await save('H-moderate', { ...full, ecology: { ...full.ecology, cells: full.ecology.cells.map(cell => ({
  ...cell, initialBiomassKg: cell.initialBiomassKg * 2, capacityDensityKgKm2: 200,
})) } });
await save('H-decroissance', plan({ growth: true, diffusion: false, fishing: false }, undefined, {
  ...ecological, profile: 'custom', biomassKg: 7800, distribution: { mode: 'uniform' },
  capacity: { mode: 'density', value: 20 },
}, 7));

const base = plan({ growth: true, diffusion: true, fishing: false }, 'reference', ecological, 1);
for (const tonnes of [1000, 3000, 5280, 8000]) {
  const config = { ...ecological, profile: 'viablab', biomassKg: tonnes * 1000,
    distribution: { mode: 'uniform' }, capacity: { mode: 'total', value: viablab.capacityKg },
    growthPerDay: viablab.ratePerYear / viablab.daysPerYear };
  const initial = prepareEcology(config, pure.populations);
  await save(`viablab-${tonnes}t-1j`, { ...base, ecology: { ...base.ecology, cells: initial.cells.map(cell => ({
    id: cell.id, areaKm2: cell.areaKm2, initialBiomassKg: cell.initialBiomassKg,
    capacityDensityKgKm2: initial.kappa, growthPerDay: config.growthPerDay,
  })) } });
}
