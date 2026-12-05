import assert from 'node:assert/strict';
import { route, sites } from './verify-9b-2.mjs';

const key = (accountId, zone) => JSON.stringify([accountId, zone]);

// 9B.2 rechecks the physical witness, admissibility and the full ledger. This
// oracle updates its state only from the independently summed 8C.2 transfers.
export function memoryOracle(request) {
  const { alpha, initial: seeds } = request.spatialChoice.knowledge;
  const state = new Map(seeds.map(s => [key(s.accountId, s.zone), {
    accountId: s.accountId, zone: s.zone, initialKg: s.expectedKg, provenance: s.provenance,
    currentKg: s.expectedKg, observationCount: 0, lastObservedKg: null, lastObservationDay: null,
  }]));
  const completed = new Map();
  return {
    read(op, a, decision, index) {
      const memory = state.get(key(op.accountId, a.zone));
      const row = decision.alternatives[index];
      const day = route(request.trips[a.trips.at(-1)]).finish;
      assert.equal(row.plannedReturnDay, day);
      assert.equal(row.cycleStatus, decision.selected === row.label ? 'completed' : 'cancelled');
      assert.equal(row.estimateProvenance, memory.provenance);
      assert.equal(row.observationCount, memory.observationCount);
      assert.equal(row.estimateOrigin, memory.observationCount && alpha !== 0 ? 'learned' : 'declared');
      assert.ok(decision.readMicrostep < row.estimateReadMicrostep && row.estimateReadMicrostep < decision.decisionMicrostep);
      assert.ok(memory.lastObservationDay === null || memory.lastObservationDay < decision.day);
      return memory.currentKg;
    },
    complete(op, a, realized) {
      const memory = state.get(key(op.accountId, a.zone));
      const previousKg = memory.currentKg;
      const observedKg = realized.recovered;
      const updatedKg = (1 - alpha) * previousKg + alpha * observedKg;
      const day = route(request.trips[a.trips.at(-1)]).finish;
      Object.assign(memory, { currentKg: updatedKg, lastObservedKg: observedKg, lastObservationDay: day,
        observationCount: memory.observationCount + 1 });
      const cycleId = op.id + ':' + sites[op.alternatives.indexOf(a)];
      completed.set(cycleId, { cycleId, opportunityId: op.id, accountId: op.accountId, zone: a.zone, day,
        previousKg, observedKg, updatedKg, errorKg: observedKg - previousKg, observationCount: memory.observationCount });
    },
    finish(knowledge) {
      assert.equal(knowledge.schemaVersion, 1);
      assert.equal(knowledge.mode, 'adaptive');
      assert.equal(knowledge.alpha, alpha);
      assert.deepEqual(new Map(knowledge.memories.map(m => [key(m.accountId, m.zone), m])), state);
      const seen = new Set();
      let previousDay = -1;
      for (const { observationMicrostep, updateMicrostep, ...entry } of knowledge.updates) {
        assert.ok(!seen.has(entry.cycleId));
        seen.add(entry.cycleId);
        assert.deepEqual(entry, completed.get(entry.cycleId));
        assert.ok(observationMicrostep > 0 && updateMicrostep > observationMicrostep);
        assert.ok(entry.day >= previousDay);
        previousDay = entry.day;
      }
      assert.equal(seen.size, completed.size);
    },
  };
}
