import type { Metadata } from 'next';
import { MbaneWorkshop } from '@/components/graph-lab/mbane-workshop';
import reference from '@/data/geography/guiers-metric-reference.json';
import type { GuiersReference } from '../../../../../packages/contracts/guiers-spatial';

export const metadata: Metadata = {
  title: 'Atelier à Mbane · Irritator',
  description: 'Scénarios de biomasse, de pêche et de réserves pour l’atelier participatif du lac de Guiers.',
};

export default async function MbanePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <MbaneWorkshop water={reference.geometry as GuiersReference['geometry']}
    demo={demo === '02' || demo === '03' || demo === '04' || demo === '05' || demo === 'atelier' ? demo : undefined} />;
}
