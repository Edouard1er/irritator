import type { Metadata } from 'next';
import { GraphWorkspace } from '@/components/graph-lab/workspace';

export const metadata: Metadata = {
  title: 'Irritator · Graphe',
  description: 'Explorer l’expérience 6D ou simuler un graphe de populations personnalisé.',
};

export default function GraphPage() {
  return <GraphWorkspace />;
}
