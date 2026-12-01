import type { Metadata } from 'next';
import { GraphWorkspace } from '@/components/graph-lab/workspace';

export const metadata: Metadata = {
  title: 'Irritator · Graphe · Expérience 6D',
  description: 'Explorer la diffusion pondérée de biomasse entre les populations du graphe expérimental 6D.',
};

export default function GraphPage() {
  return <GraphWorkspace />;
}
