import type { Metadata } from 'next';
import { LevelNavigation } from '@/components/navigation/level-navigation';
import '@xyflow/react/dist/style.css';
import './globals.css';
import './workshop.css';
import './territory.css';
import './level-two-workshop.css';
import './geo-atlas.css';
import './native-briefing.css';

export const metadata: Metadata = {
  title: 'Irritator · Atelier de modélisation',
  description: 'Construire et simuler des modèles DEVS avec libirritator.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body><LevelNavigation>{children}</LevelNavigation></body></html>;
}
