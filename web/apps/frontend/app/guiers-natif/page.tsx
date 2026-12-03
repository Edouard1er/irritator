import type { Metadata } from 'next';
import { GuiersNativeWorkspace } from '@/components/graph-lab/guiers-native-workspace';

export const metadata: Metadata = {
  title: 'Irritator · Diffusion dans le lac de Guiers',
  description: 'Cartographie et lecture temporelle de la diffusion pure simulée par Irritator.',
};

export default function GuiersNativePage() {
  return <GuiersNativeWorkspace />;
}
