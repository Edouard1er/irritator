import {
  coupledRecoveryColumns, coupledShareColumns,
  type CatchTransfer, type CoupledRecovery, type CoupledResult, type CoupledShare, type CoupledSeries,
} from '../../../../packages/contracts/guiers-coupled.js';

type Activity = CoupledResult['activity'];

export function readNativeRecovery(value: unknown, activity: Activity, series: CoupledSeries,
  shares: readonly CoupledShare[], initial: number, production?: readonly number[]): CoupledRecovery {
  const invalid = () => new Error('Transfert de captures natif incomplet ou incohérent.');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  const data = value as Record<string, unknown>;
  const boatsById = new Map(activity.boats.map((boat, i) => [boat.id, i]));
  const netsById = new Map(activity.nets.map((net, i) => [net.id, i]));
  const nets = activity.nets.map(({ id, ownerId, boatId }) => ({ netId: id, ownerId, beneficiaryId: boatId, boatId }));
  const beneficiaries = activity.boats.map(({ id }) => ({ id, boatId: id,
    netIds: nets.filter(net => net.beneficiaryId === id).map(net => net.netId) }));
  const netCount = nets.length, boatCount = beneficiaries.length;
  const { dates } = series;
  const width = coupledRecoveryColumns.length;
  function rows(key: string, columns: number): number[] {
    const array = data[key];
    if (!Array.isArray(array) || array.length !== dates.length * columns || !array.every(Number.isFinite)) throw invalid();
    return array;
  }
  function metric(key: string, integer = true) {
    const number = data[key];
    if (typeof number !== 'number' || !Number.isFinite(number) || number < 0 ||
        (integer && !Number.isSafeInteger(number))) throw invalid();
    return number;
  }
  const netStock = rows('netStock', netCount), boatStock = rows('boatStock', boatCount), mass = rows('mass', width);
  const events = activity.events.filter(event => event.kind !== 'deploy');
  const messages = data.transfers;
  if (!Array.isArray(messages) || messages.length !== events.length) throw invalid();
  const transfers: CatchTransfer[] = [];
  const operationBalances: CoupledRecovery['operationBalances'] = [];
  const debits = nets.map(() => 0), previousCatch = nets.map(() => 0), credits = beneficiaries.map(() => 0);
  const massTolerance = 1e-9 + 1e-11 * initial;
  const transferTolerance = (kg: number) => 1e-12 + 8 * Number.EPSILON * kg;
  const sum = (values: number[]) => values.reduce((total, kg) => total + kg, 0);
  let cursor = 0;
  for (const [frame, day] of dates.entries()) {
    const captured = nets.map(() => 0);
    for (const [i, share] of shares.entries())
      captured[share.net]! += series.shares[coupledShareColumns.length * (frame * shares.length + i) + 2]!;
    const previousCredits = frame === 0 ? beneficiaries.map(() => 0) :
      boatStock.slice((frame - 1) * boatCount, frame * boatCount);
    let moved = 0;
    const first = cursor;
    while (events[cursor]?.day === day) {
      const event = events[cursor]!;
      const net = netsById.get(event.netId)!;
      const row = messages[cursor++];
      if (!Array.isArray(row) || row.length !== 3 || row[0] !== day || row[1] !== net ||
          !Number.isFinite(row[2]) || row[2] < 0 || event.kind === 'deploy') throw invalid();
      const kg: number = row[2];
      const total = captured[net]!;
      if (Math.abs(kg - (total - previousCatch[net]!)) > transferTolerance(total)) throw invalid();
      previousCatch[net] = total;
      const account = nets[net]!;
      const boat = boatsById.get(account.beneficiaryId)!;
      debits[net]! += kg;
      credits[boat]! += kg;
      moved += kg;
      const netAfterKg = netStock[frame * netCount + net]!;
      if (netAfterKg !== 0) throw invalid();
      transfers.push({ ...account, id: 'transfer:' + event.tripId, operationId: event.tripId,
        operatorBoatId: event.boatId, day, kind: event.kind, quantityKg: kg,
        netBeforeKg: kg, netAfterKg, beneficiaryBeforeKg: previousCredits[boat]!,
        beneficiaryAfterKg: boatStock[frame * boatCount + boat]! });
    }
    const retained = netStock.slice(frame * netCount, (frame + 1) * netCount);
    const recovered = boatStock.slice(frame * boatCount, (frame + 1) * boatCount);
    if (retained.some((kg, j) => kg < 0 ||
        Math.abs(kg - (captured[j]! - debits[j]!)) > transferTolerance(captured[j]!)) ||
        recovered.some((kg, j) => kg < 0 || kg < (boatStock[(frame - 1) * boatCount + j] ?? 0) ||
        Math.abs(kg - credits[j]!) > transferTolerance(credits[j]!))) throw invalid();
    const [retainedKg, recoveredKg, residualKg] = mass.slice(frame * width, (frame + 1) * width) as [number, number, number];
    const freeKg = series.mass[frame * 3]!;
    const caughtKg = series.mass[frame * 3 + 1]!;
    const netProduction = production?.[frame] ?? 0;
    if ([retainedKg - sum(retained), recoveredKg - sum(recovered), caughtKg - retainedKg - recoveredKg,
      freeKg + retainedKg + recoveredKg - netProduction - initial - residualKg, residualKg]
      .some(error => Math.abs(error) > massTolerance)) throw invalid();
    if (cursor > first) {
      const retainedBefore = retainedKg + moved;
      const recoveredBefore = sum(previousCredits);
      const residualBefore = freeKg + retainedBefore + recoveredBefore - netProduction - initial;
      // Reconcile the amounts posted to individual accounts. Subtracting two
      // fleet totals compounds their rounding errors when many transfers share a date.
      const credited = recovered.reduce((kg, stock, i) => kg + (stock - previousCredits[i]!), 0);
      if (Math.abs(residualBefore) > massTolerance ||
          Math.abs(credited - moved) > transferTolerance(recoveredKg)) throw invalid();
      operationBalances.push({ day, before: { freeKg, retainedKg: retainedBefore, recoveredKg: recoveredBefore,
        residualKg: residualBefore }, after: { freeKg, retainedKg, recoveredKg, residualKg } });
    }
  }
  if (cursor !== events.length) throw invalid();
  return { beneficiaryKind: 'boat',
    provenance: { inventories: 'closed-native-ledgers-and-qss3', beforeTransfers: 'left-limit-from-native-postings' },
    nets, beneficiaries, transfers, operationBalances, series: { netStock, boatStock, mass },
    diagnostics: { modelCount: metric('modelCount'), connectionCount: metric('connectionCount'),
      protocolSteps: metric('protocolSteps'), maximumInventoryRoundoffKg: metric('maximumInventoryRoundoffKg', false) } };
}
