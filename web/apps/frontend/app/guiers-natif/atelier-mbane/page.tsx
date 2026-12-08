import type { Metadata } from 'next';
import { MbaneWorkshop } from '@/components/graph-lab/mbane-workshop';

export const metadata: Metadata = {
  title: 'Atelier à Mbane · Irritator',
  description: 'Scénarios de biomasse, de pêche et de réserves pour l’atelier participatif du lac de Guiers.',
};

export default function MbanePage() {
  return <MbaneWorkshop />;
}
