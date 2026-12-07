import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCampaign, request, scenario } from './verifier-11d-1.mjs';
import geography from '../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };
import pure from '../../web/apps/frontend/public/geography/guiers-native-pure.json' with { type: 'json' };
import catalog from '../../web/packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };

const [api = 'http://127.0.0.1:4421', folder = 'build-atelier-11d-1', selection = 'prioritaire'] = process.argv.slice(2);
const programmes = join(folder, 'programmes-banc');
mkdirSync(programmes, { recursive: true });
const { preparation, execution } = await fetch(`${api}/api/v2/guiers-campaign/budgets`).then(response => response.json());
const trace = join(folder, `banc-${selection}.jsonl`);
writeFileSync(trace, '');
const record = row => { const line = JSON.stringify(row); appendFileSync(trace, line + '\n'); console.log(line); };
const timing = ({ json: _payload, ...metrics }) => metrics;

async function campaign(id, count, cycles, mode, options = {}, repeat = 1) {
  for (let repetition = 1; repetition <= repeat; repetition++) {
    const base = { id, count, cycles, mode, options, repetition };
    const keys = `${id}-${mode}-${repetition}`;
    try {
      const generationStart = performance.now();
      const input = scenario(count, cycles, options);
      if (options.reserve) input.configuration.reserves = options.reserve;
      const generationMs = performance.now() - generationStart;
      const { betaKmPerDay, sampleStepDay } = input.target;
      if (mode !== 'ecology') input.target = mode === 'fishing' ? { mode } : { mode, betaKmPerDay, sampleStepDay };
      writeFileSync(join(programmes, `${keys}-configuration.json`), JSON.stringify(input));
      const preview = await request(api, 'guiers-campaign/preview', input);
      const times = { generationMs, preview: timing(preview) };
      if (preview.status !== 200) { record({ ...base, ...times, phase: 'preview', error: preview.json.error }); break; }
      writeFileSync(join(programmes, `${keys}-native.json`), JSON.stringify(preview.json.native));
      const run = await request(api, 'guiers-campaign/run', { token: preview.json.token });
      const row = { ...base, ...times, resources: preview.json.resources, run: timing(run) };
      if (run.status !== 200) { record({ ...row, phase: 'native', error: run.json.error }); break; }
      try { record({ ...row, phase: 'checked', checks: checkCampaign(preview.json, run.json) }); }
      catch (error) { record({ ...row, phase: 'scientific-check', error: error.message }); break; }
    } catch (error) { record({ ...base, phase: 'transport', error: error.message }); break; }
  }
}

async function mobility(count) {
  const { configuration } = scenario(count, 1);
  const response = await request(api, 'guiers-mobility/run', { schemaVersion: 1, graphId: configuration.graphId,
    endDay: 7, blockedEdges: [], boats: configuration.boats.map(({ id }) => ({ id, origin: 'X1', destination: 'X2',
      startDay: 0.25, speedKmh: 6, waitDay: 0, roundTrip: true })) });
  record({ id: `MOB-${count}`, mode: 'mobility', count, ...timing(response),
    result: response.json.diagnostics ?? response.json.error });
}

record({ preparation, execution });
if (selection === 'prioritaire') {
  for (const count of [100, 200, 306]) {
    await mobility(count);
    for (const mode of ['fishing', 'coupled', 'ecology'])
      await campaign(`C-${count}`, count, 3, mode, {}, mode === 'ecology' ? 3 : 1);
    await campaign(`C-site-${count}`, count, 3, 'ecology', { stayAtSite: true, hauls: [] });
  }
} else if (selection === 'effectifs') {
  for (const [index, count] of [1, 10, 25, 50, 100, 200, 306, 500, 1000].entries())
    await campaign(`S0${index + 1}`, count, 1, 'ecology');
  for (const count of [10, 50, 500, 1000]) {
    await mobility(count);
    for (const mode of ['fishing', 'coupled', 'ecology']) await campaign(`C-${count}`, count, 3, mode);
    await campaign(`C-site-${count}`, count, 3, 'ecology', { stayAtSite: true, hauls: [] });
    if (count >= 500) {
      await campaign(`C-navettes-sans-releve-${count}`, count, 3, 'ecology', { hauls: [] });
      await campaign(`C-site-releves-${count}`, count, 3, 'ecology', { stayAtSite: true });
    }
  }
} else if (selection === 'variantes' || selection === 'spatial') {
  const spatial = selection === 'spatial';
  const calendar = spatial ? { endDay: 14, stayAtSite: true } : {};
  for (const count of spatial ? [] : [1, 10, 50, 100])
    await campaign(`M-${count}`, count, 1, 'ecology', { immersion: 96, hauls: [24, 48, 72] });
  for (const [index, strategy] of [{ mode: 'fixed', geometryId: 'G1' }, { mode: 'balanced', candidates: ['G1', 'G2'] },
    { mode: 'random', candidates: ['G1', 'G2'], seed: 42 }, { mode: 'manual' },
    { mode: 'weighted', unit: 'percent', weights: { G1: 60, G2: 40 } }].entries())
    await campaign(`D-${index + 1}`, 25, 3, 'ecology', { ...calendar, strategy });
  for (const cycles of spatial ? [] : [7, 15, 30])
    await campaign(`H-cycles-${cycles}`, 10, cycles, 'fishing', { endDay: 2 * cycles + 1 });
  if (!spatial) await campaign('H-30-TCP', 1, 3, 'ecology', { endDay: 30 });
  const cellIds = catalog.geometries[0].portions.filter(portion => portion.cellId).map(portion => portion.cellId);
  const protectedArea = { id: 'R1', name: 'Témoin strict', provenance: 'Recette 11D.1', status: 'experimental',
    cellIds: [cellIds[0]], startDay: 0, endDay: 0.2, pattern: 'diagonal', policy: 'fishing' };
  for (const [name, rules] of [['aucune', []], ['partielle', [{ ...protectedArea, endDay: null }]],
    ['temporaire', [protectedArea]], ['totale', [{ ...protectedArea, cellIds: pure.populations.map(cell => cell.id), endDay: null }]],
    ['navigation', [{ ...protectedArea, policy: 'fishing-and-navigation', cellIds: pure.populations.map(cell => cell.id), endDay: null }]]]) {
    const reserve = rules.length ? { schemaVersion: 1, partsSha256: geography.partsSha256, reserves: rules } : undefined;
    await campaign(`R-${name}`, 10, 3, 'ecology', { ...calendar, reserve,
      strategy: { mode: 'random', candidates: ['G1', 'G2'], seed: 42 } });
  }
}
