import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import catalog from '../../web/packages/contracts/guiers-fishing-geometries.json' with { type: 'json' };
import reference from '../../web/packages/contracts/guiers-native-reference.json' with { type: 'json' };
import { scenario, request, checkCampaign } from './verifier-11d-1.mjs';

const near = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance,
  `${actual} ≠ ${expected} (tolérance ${tolerance})`);
const rule = (coefficient, startDay = 0, endDay = null, cells = [0, 1], id = 'R1') =>
  ({ id, mode: 'residual-pressure', coefficient, startDay, endDay, cells });

export function analytic(runner) {
  function run(label, rules, expected, { deploy = 0.25, remove = 1.25, hauls = [], lengths = [0.8, 1.2] } = {}) {
    const trips = [[deploy, 0], ...hauls.map(day => [day, 1]), [remove, 2]].map(([startDay, operation]) =>
      ({ startDay, operation, net: 0, speedKmh: 6, stages: [], arrivalStage: 0 }));
    const ecology = { quantumDensity: 0.001, sampleStepDay: 0.25,
      cells: lengths.map(() => ({ areaKm2: 10, initialBiomassKg: 100 })), edges: [],
      shares: lengths.map((lengthKm, cell) => ({ net: 0, cell, lengthKm, beta: 0.05 })),
      recovery: { boatCount: 1, netBoats: [0] },
      ...(rules.length ? { reservePressure: { schemaVersion: 1, reserves: rules } } : {}) };
    const payload = { schemaVersion: 1, endDay: remove + 0.25, netCount: 1, trips, ecology };
    const result = JSON.parse(execFileSync(runner, ['--guiers-coupled'], { encoding: 'utf8', timeout: 15000,
      input: JSON.stringify(payload), windowsHide: true }));
    const { dates, shares, cells, mass, recovery, pressureVersion } = result.coupled;
    assert.equal(pressureVersion, rules.length ? 1 : undefined);
    const n = lengths.length;
    let numericalError = 0, effective = 0;
    for (let i = 0; i < dates.length; ++i) {
      const day = dates[i];
      const active = deploy <= day && day < remove;
      const changes = [...new Set([deploy, Math.min(day, remove), ...rules.flatMap(({ startDay, endDay }) => [startDay, endDay])])]
        .filter(time => time !== null && deploy <= time && time <= Math.min(day, remove)).sort((a, b) => a - b);
      const coefficient = (cell, date) => rules.reduce((value, row) => row.cells.includes(cell) && row.startDay <= date &&
        (row.endDay === null || date < row.endDay) ? Math.min(value, row.coefficient ?? 0) : value, 1);
      for (const [cell, length] of lengths.entries()) {
        const integral = changes.reduce((sum, from, index) => index + 1 === changes.length ? sum :
          sum + (changes[index + 1] - from) * coefficient(cell, from) * length, 0);
        const stock = 100 * Math.exp(-0.005 * integral);
        const offset = (i * n + cell) * 3;
        near(shares[offset], active ? length * coefficient(cell, day) : 0);
        near(shares[offset + 2], 100 - stock, 3e-5);
        numericalError = Math.max(numericalError, Math.abs(cells[(i * n + cell) * 6] - stock));
        near(cells[(i * n + cell) * 6], stock, 3e-5);
        if (i + 1 < dates.length) effective += shares[offset] * (dates[i + 1] - day) * 24;
      }
      near(mass[i * 3 + 2], 0);
    }
    near(effective, expected);
    assert.deepEqual(recovery.transfers.map(row => row[0]), [...hauls, remove]);
    near(recovery.mass.at(-3), 0);
    near(recovery.mass.at(-2), mass.at(-2));
    if (effective === 0) assert.equal(mass.at(-2), 0);
    return { label, nominal: (remove - deploy) * 24 * lengths.reduce((a, b) => a + b, 0), effective,
      caught: mass.at(-2), numericalError, transfers: recovery.transfers, observations: dates };
  }
  const rows = [run('E03-reference', [], 48), run('E02', [rule(0)], 0), run('E03-100', [rule(1)], 48),
    ...[0.25, 0.5, 0.75].map(phi => run(`E04-${phi}`, [rule(phi)], 48 * phi)),
    run('E05', [rule(0.25, 0.75)], 30), run('E06', [rule(0.25, 0, 0.75)], 30),
    run('E07', [rule(0.25, 0, null, [0])], 33.6),
    run('E08', [rule(0.5), rule(0.25, 0.5, 1, [0, 1], 'R2'),
      { id: 'S', startDay: 0.75, endDay: 1.25, cells: [0, 1], mode: 'strict' }], 9),
    run('E09', [rule(0.25, 1.25, 3.25)], 120, { remove: 4.25, hauls: [1.25, 2.25, 3.25] }),
    run('E05-E06-coincidences', [rule(0.25, 0.25, 1.25)], 12)];
  near(rows[0].caught, rows[2].caught, 1e-12);
  return rows;
}

export function experimentalConfiguration(input, coefficient = 0.25, options = {}) {
  const { startDay = 0.75, endDay = 4.25, policy = 'fishing' } = options;
  const geometry = catalog.geometries.find(row => row.id === 'G1');
  return { ...input, configuration: { ...input.configuration, reserves: { schemaVersion: 2,
    partsSha256: reference.partsSha256, reserves: [{ id: 'R1', name: 'Réserve témoin G1',
      cellIds: [...new Set(geometry.portions.map(portion => portion.cellId).filter(Boolean))], startDay, endDay, policy,
      pattern: 'diagonal', provenance: 'Hypothèse numérique 11E', status: 'experimental',
      application: { mode: 'residual-pressure', coefficient } }] } } };
}

async function verify([runner, api, evidence]) {
  const sha256 = createHash('sha256').update(readFileSync(runner)).digest('hex');
  if (!api) {
    console.log(JSON.stringify({ sha256, analytic: analytic(runner) }, null, 2));
    return;
  }
  const input = experimentalConfiguration(scenario(100, 3));
  const preview = await request(api, 'guiers-campaign/preview', input);
  assert.equal(preview.status, 200, JSON.stringify(preview.json.error));
  const run = await request(api, 'guiers-campaign/run', { token: preview.json.token });
  assert.equal(run.status, 200, JSON.stringify(run.json.error));
  assert.equal(run.json.runnerSha256, sha256);
  const checks = checkCampaign(preview.json, run.json);
  const { pressure } = run.json.result.activity;
  near(pressure.total.nominalKmHours, 14400);
  assert.ok(pressure.total.effectiveKmHours > 0 && pressure.total.effectiveKmHours < 14400);
  near(pressure.total.nominalKmHours - pressure.total.effectiveKmHours, pressure.total.avoidedKmHours);
  writeFileSync(evidence, JSON.stringify({ input, resources: preview.json.resources, checks, pressure: pressure.total,
    runnerSha256: sha256, nativeSha256: preview.json.native.sha256 }, null, 2));
  console.log(`Témoin natif TCP 11E · 100 pirogues × 3 cycles · ${checks.effort} km·h nominaux · ` +
    `${pressure.total.effectiveKmHours} km·h effectifs · résidu ${checks.residual} kg`);
}

if (import.meta.main) await verify(process.argv.slice(2));
