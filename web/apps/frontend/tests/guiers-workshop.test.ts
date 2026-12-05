import { describe, expect, it } from 'vitest';
import { readWorkshopRequest, workshopAccounts, workshopVariants } from '../../../packages/contracts/guiers-workshop';
import { exportWorkshop, importWorkshop, comparableWorkshopErrors, workshopDifferences } from '@/lib/graph-lab/guiers-workshop';
import type { WorkshopResult } from '../../../packages/contracts/guiers-workshop';

describe('contrat Guiers 10F', () => {
  it('offre uniquement des variantes déclarées et les limites de leur profil', () => {
    expect(new Set(workshopVariants.map(v => v.id)).size).toBe(workshopVariants.length);
    for (const { id } of workshopVariants) {
      const request = { schemaVersion: 1, variant: id, accounts: workshopAccounts(id) };
      expect(readWorkshopRequest(request)).toEqual(request);
    }
    for (const request of [
      { schemaVersion: 1, variant: 'collectif-P3' },
      { schemaVersion: 1, variant: 'selection', alpha: .5 },
      { schemaVersion: 1, variant: 'collectif', accounts: workshopAccounts('selection') },
      { schemaVersion: 1, variant: 'zone-P2', trajectory: [] },
      { schemaVersion: 1, variant: 'zone-P2', accounts: [{ ...workshopAccounts('zone-P2')[0], soldFraction: 1.25 }] },
    ]) expect(() => readWorkshopRequest(request)).toThrow();
  });

  it('préserve les paramètres et rejette une archive altérée lors du rechargement', async () => {
    const request = readWorkshopRequest({ schemaVersion: 1, variant: 'selection', accounts: workshopAccounts('selection') });
    const archive = await exportWorkshop({ request });
    const asFile = (data: string) => ({ size: new TextEncoder().encode(data).length, text: async () => data });
    expect(await importWorkshop(asFile(archive))).toEqual({ request, result: undefined });
    await expect(importWorkshop(asFile(archive.replace('220000', '200000')))).rejects.toThrow('empreinte');
  });

  it('traite la trésorerie comme un facteur et exclut les erreurs de cycles non appariés', () => {
    const result = {
      inputs: { accounts: workshopAccounts('selection'), plan: {}, trips: ['A', 'B'] },
      physical: { provenance: { coreSha256: 'core' }, activity: { graphId: 'H' } },
      choice: { decisions: [{ id: '1', day: 1, accountId: 'compte/P001', selected: 'A',
        anticipation: { firstCycleErrorKg: 2 }, alternatives: [{ zone: 'Z1', trips: [0], cycleStatus: 'completed' }] }] },
    } as unknown as WorkshopResult;
    const current = structuredClone(result);
    current.inputs.accounts[0]!.initialCash = 10;
    expect(workshopDifferences(result, current).map(item => item.name)).toEqual(['Conditions économiques']);
    expect(comparableWorkshopErrors(result, current)).toEqual([{ id: '1', day: 1, before: 2, after: 2 }]);
    current.inputs.trips[0] = 'other';
    expect(comparableWorkshopErrors(result, current)).toEqual([]);
  });
});
