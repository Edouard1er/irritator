import type { Metadata } from 'next';
import { GuiersNativeWorkspace } from '@/components/graph-lab/guiers-native-workspace';
import { GuiersInteractive } from '@/components/graph-lab/guiers-interactive';
import { GuiersResolution } from '@/components/graph-lab/guiers-resolution';

export const metadata: Metadata = {
  title: 'Irritator · Diffusion dans le lac de Guiers',
  description: 'Cartographie et lecture temporelle de la diffusion pure simulée par Irritator.',
};

export default async function GuiersNativePage({ searchParams }: { searchParams: Promise<{
  atelier?: string; campagne?: string; pression?: string; interactive?: string; session?: string; token?: string; scenario?: string;
  resolution?: string; comparaison?: string;
}> }) {
  const { atelier, campagne, pression, interactive, session, token, scenario, resolution, comparaison } = await searchParams;
  if (typeof resolution === 'string') return <GuiersResolution initialReference={resolution}
    initialArchives={typeof comparaison === 'string' ? comparaison : ''} />;
  if (interactive === '1') return <GuiersInteractive initialSession={typeof session === 'string' ? session : ''}
    campaignToken={typeof token === 'string' ? token : ''} />;
  return <GuiersNativeWorkspace workshopOpen={atelier === '1'} archivesOnly={process.env.GUIERS_10F_ARCHIVES_ONLY === '1'}
    campaignOpen={campagne === '1'}
    pressureOpen={pression === '1'}
    initialScenario={typeof scenario === 'string' ? scenario : ''}
    autoPresentation={process.env.GUIERS_11B_DISABLE_DEFAULT_SIG !== '1'} />;
}
