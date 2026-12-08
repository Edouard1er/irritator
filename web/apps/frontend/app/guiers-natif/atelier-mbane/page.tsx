import type { Metadata } from 'next';
import { MbaneWorkshop } from '@/components/graph-lab/mbane-workshop';

export const metadata: Metadata = {
  title: 'Atelier à Mbane · Irritator',
  description: 'Scénarios de biomasse, de pêche et de réserves pour l’atelier participatif du lac de Guiers.',
};

export default async function MbanePage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <MbaneWorkshop demo={demo === '02' || demo === '03' || demo === '04' || demo === '05' || demo === 'atelier' ? demo : undefined} />;
}
