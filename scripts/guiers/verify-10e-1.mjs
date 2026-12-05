import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'build-graphe-10e-1');
const runDir = resolve(process.argv[3] ?? resolve(out, 'runner'));
const arc = resolve(out, 'arc');
const binary = resolve(runDir, process.platform === 'win32' ? 'guiers-bstar-fixtures.exe' : 'guiers-bstar-fixtures');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const lines = output => output.trim().split(/\r?\n/);

const cases = read(resolve(arc, 'fixtures-entrees.json'));
const zero = read(resolve(out, 'fixtures', 'SEL11-zero-natif.json'));
const [opening] = zero.request.spatialChoice.opportunities;
const [row] = zero.data.nativeSpatialChoice.decisions;
const { anticipation, modelSelection } = row;
const cycle = modelSelection.cycle;
assert.equal(cycle.observedKg, 0);
assert.equal(anticipation.horizon, 1);
const labels = [null, ...opening.alternatives.map(a => a.zone)];
const steps = labels.map(label => {
  const { cycles: [t] } = anticipation.candidates.find(c => c.zoneSequence[0] === label);
  const returned = label === cycle.zone ? cycle.plannedReturnDay : t.returnDay;
  return [t.departureDay, returned, t.minimumCash, t.fuel, t.other, t.fishPrice,
    t.soldFraction, t.permitted, t.available];
});
const policy = zero.request.spatialChoice.anticipation;
cases.push({
  id: 'E1B-SEL11-zero', q: opening.alternatives.map(a => a.expectedKg),
  eta: opening.alternatives.map(a => policy.fractions.find(f => f.zone === a.zone).eta),
  gamma: policy.modelSelection.redistribution.gamma, initialModel: 0, fixed: false,
  budget: anticipation.maxChildRunCalls, maxChildren: 30, maxChildCalls: 1920, failure: false,
  opportunities: [{
    date: row.day, model: 0, action: labels.indexOf(row.selected), cash: row.cashBefore, steps: [steps],
    before: modelSelection.representations.map(r => r.maeBeforeKg),
    after: modelSelection.representations.map(r => r.maeAfterKg),
    prediction: modelSelection.representations.map(r => r.predictionKg),
    confirmed: true, observed: cycle.observedKg, candidates: anticipation.candidates,
    program: anticipation.selectedProgram,
  }],
});
const input = resolve(out, 'entrees.json');
writeFileSync(input, JSON.stringify(cases, null, 2) + '\n');
const project = resolve(out, 'projet-natif');
const launch = (log) => {
  const result = spawnSync(binary, [input, project, '--autonomous'], { encoding: 'utf8', timeout: 30_000 });
  writeFileSync(resolve(out, log), (result.stdout ?? '') + (result.stderr ?? ''));
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return lines(result.stdout);
};

const first = launch('AUT.log');
const replay = launch('AUT-rejeu.log');
const scientific = rows => rows.filter(line => !line.includes(' measure_ms '));
assert.deepEqual(scientific(replay), scientific(first), 'Reproduction des verdicts et des micro-pas');
const decisions = rows => rows.filter(line => line.includes(' cycle='))
  .map(line => line.replace(/ bags=\d+/, ''));
const historical = lines(readFileSync(resolve(arc, 'fixtures-natif.log'), 'utf8'));
assert.deepEqual(decisions(first).filter(line => !line.startsWith('E1B-SEL11-zero')),
  decisions(historical), 'Programmes, actions et cohortes de 10E');

const component = read(resolve(project, 'GuiersAutonomy.irt'));
const ports = {};
for (const side of ['x', 'y']) {
  const names = component[side].map(port => port.name);
  assert.equal(new Set(names).size, names.length, `Ports natifs ${side}`);
  assert.ok(names.every(name => name.length <= 6));
  ports[side] = names;
}
assert.ok(ports.x.includes('opp') && ports.x.includes('wait'));
assert.ok(!ports.x.includes('score') && !ports.x.includes('seal'));
writeFileSync(resolve(out, 'qualification.json'), JSON.stringify({
  reproducible: true,
  decisions: decisions(first),
  ports,
  atoms: component.children.length,
  internalCouplings: component.connections.filter(connection => connection.type === 'internal').length,
}, null, 2) + '\n');
console.log(`${decisions(historical).length} décisions comparées à 10E. AUT et E1B reproduits, dont le retour zéro de SEL11.`);
