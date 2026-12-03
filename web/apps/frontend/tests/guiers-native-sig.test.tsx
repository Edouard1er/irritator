import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GuiersCellTypha } from '@/components/graph-lab/guiers-native-sig';
import { guiersRequest, prepareGuiersReference } from '@/lib/graph-lab/guiers-native';
import { parseGuiersNativeSig } from '../../../packages/contracts/guiers-native-sig';
import targetH from '../../../packages/contracts/guiers-native-reference.json';

const read = (name: string) => JSON.parse(readFileSync(`public/geography/guiers-native-${name}`, 'utf8'));
const version = 'fixture-8b-sig-v1';
const villageSource = 'synthetic:villages', typhaSource = 'synthetic:tipha_theoric';
const villageId = `villages:${version}:001`, typhaId = `tipha_theoric:${version}:001`;
const source = (id: string) => ({ id, version, sha256: '1'.repeat(64), attribution: 'Fixture synthétique Irritator 8B-SIG' });
let reference: ReturnType<typeof prepareGuiersReference>;

beforeAll(() => {
  vi.stubGlobal('crypto', webcrypto);
  reference = prepareGuiersReference(read('parts.geojson'), read('pure.json'));
});
afterAll(() => vi.unstubAllGlobals());

function payload() {
  return {
    target: { ...targetH }, metricCrs: 'EPSG:32628', displayCrs: 'EPSG:4326',
    authorization: { mode: 'synthetic', localUseProof: null, presentationProof: null },
    sources: { villages: source(villageSource), tipha_theoric: source(typhaSource) },
    layers: {
      villages: [{ id: villageId, type: 'Feature', geometry: { type: 'Point', coordinates: [-16.11, 16.4] },
        properties: { sourceId: villageSource, name: null, population: null } }],
      tipha_theoric: [{ id: typhaId, type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[[-16, 16], [-15.9, 16], [-15.9, 16.1], [-16, 16.1], [-16, 16]]] },
        properties: { sourceId: typhaSource } }],
    },
    villages: [{ id: villageId, insideH: false, accessPoint: null, accessPoints: [] }],
    typha: {
      areas: [{ id: typhaId, areaM2: 100, insideHM2: 20 }],
      populations: reference.cells.map(c => ({ id: c.id, theoreticalTyphaAreaM2: c.id === 'C0000' ? 20 : 0,
        theoreticalTyphaFraction: c.id === 'C0000' ? 20 / (c.areaKm2 * 1e6) : 0 })).reverse(),
      summary: { unionAreaM2: 100, insideHM2: 20, sumPopulationM2: 20, balanceErrorM2: 0,
        fractionOfH: 20 / (reference.areaKm2 * 1e6), positivePopulations: 1 },
    },
  };
}

function wrap(p: unknown) {
  const data = JSON.stringify(p);
  return { kind: 'irritator.guiers.native-enrichment', version: 1,
    sha256: createHash('sha256').update(data).digest('hex'), payload: data };
}
const parse = (p: unknown) => parseGuiersNativeSig(JSON.stringify(wrap(p)), reference.byId);

describe('Paquet SIG local pour H natif', () => {
  it('joint une couverture réordonnée par ID et préserve la requête native', async () => {
    const request = JSON.stringify(guiersRequest(reference, 1, true));
    const active = await parse(payload());
    expect(active.villages?.[0]).toMatchObject({ id: villageId, insideH: false, accessPoint: null,
      geometry: { coordinates: [-16.11, 16.4] }, properties: { name: null, population: null } });
    expect(active.typha?.coverage.size).toBe(449);
    expect(active.typha?.coverage.get('C0000')?.theoreticalTyphaAreaM2).toBe(20);
    expect(active.typha?.coverage.get('C0448')?.theoreticalTyphaAreaM2).toBe(0);
    expect(JSON.stringify(guiersRequest(reference, 1, true))).toBe(request);
  });

  it('distingue couverture nulle, positive et inconnue dans la fiche', async () => {
    const p = payload();
    const active = await parse(p);
    const view = { active, geography: undefined, restricted: false, protectedMode: false };
    const { rerender } = render(<GuiersCellTypha id="C0448" view={view} />);
    expect(screen.getByText('0,00 m²')).toBeInTheDocument();
    rerender(<GuiersCellTypha id="C0000" view={view} />);
    expect(screen.getByText('20,00 m²')).toBeInTheDocument();
    expect(screen.getByText('Provenance géographique')).toBeInTheDocument();
    const villagesOnly = await parse({ ...p, layers: { villages: p.layers.villages },
      sources: { villages: p.sources.villages }, typha: null });
    expect(villagesOnly.typha).toBeNull();
    const typhaOnly = await parse({ ...p, layers: { tipha_theoric: p.layers.tipha_theoric },
      sources: { tipha_theoric: p.sources.tipha_theoric }, villages: [] });
    expect(typhaOnly.villages).toBeUndefined();
    rerender(<GuiersCellTypha id="C0448" view={{ ...view, active: villagesOnly }} />);
    const cell = within(screen.getByRole('region', { name: 'Couverture théorique du Typha' }));
    expect(cell.getByText(/Couverture inconnue/)).toBeInTheDocument();
    expect(cell.queryByText('0,00 m²')).not.toBeInTheDocument();
  });

  it('rejette empreinte, cible, version et droits incohérents', async () => {
    const p = payload();
    const w = wrap(p);
    await expect(parseGuiersNativeSig(JSON.stringify({ ...w, payload: w.payload + ' ' }), reference.byId)).rejects.toThrow(/empreinte/i);
    await expect(parseGuiersNativeSig(JSON.stringify({ ...w, version: 2 }), reference.byId)).rejects.toThrow(/version/i);
    await expect(parse({ ...p, target: { ...p.target, pureSha256: '2'.repeat(64) } })).rejects.toThrow(/Référentiel H/);
    await expect(parse({ ...p, authorization: { ...p.authorization, mode: 'local' } })).rejects.toThrow(/autorisation/);
    await expect(parse({ ...p, authorization: { ...p.authorization, presentationProof: 'Essai' } })).rejects.toThrow(/fixture/);
  });

  it('rejette géométrie invalide, population inconnue, fraction et bilan faux', async () => {
    const p = payload();
    p.layers.tipha_theoric[0]!.geometry.coordinates[0]![2] = [-16, 16];
    await expect(parse(p)).rejects.toThrow();
    const incompatible = payload();
    incompatible.typha.populations[0]!.id = 'C0499';
    await expect(parse(incompatible)).rejects.toThrow(/identifiant/);
    incompatible.typha.populations[0]!.id = incompatible.typha.populations[1]!.id;
    await expect(parse(incompatible)).rejects.toThrow(/identifiant/);
    const coverage = payload();
    coverage.typha.populations.at(-1)!.theoreticalTyphaFraction = 1.2;
    await expect(parse(coverage)).rejects.toThrow(/fraction/);
    const balance = payload();
    balance.typha.summary.insideHM2 = 10;
    await expect(parse(balance)).rejects.toThrow(/Bilan/);
  });
});
