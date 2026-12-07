import type { Metadata } from 'next';
import { GuiersNativeWorkspace } from '@/components/graph-lab/guiers-native-workspace';

export const metadata: Metadata = {
  title: 'Irritator · Diffusion dans le lac de Guiers',
  description: 'Cartographie et lecture temporelle de la diffusion pure simulée par Irritator.',
};

export default async function GuiersNativePage({ searchParams }: { searchParams: Promise<{ atelier?: string; campagne?: string; pression?: string }> }) {
  const { atelier, campagne, pression } = await searchParams;
  return <GuiersNativeWorkspace workshopOpen={atelier === '1'} archivesOnly={process.env.GUIERS_10F_ARCHIVES_ONLY === '1'}
    campaignOpen={campagne === '1'}
    pressureOpen={pression === '1'}
    autoPresentation={process.env.GUIERS_11B_DISABLE_DEFAULT_SIG !== '1'} />;
}
