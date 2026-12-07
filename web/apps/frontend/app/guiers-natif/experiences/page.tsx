import type { Metadata } from 'next';
import { GuiersExperiments } from '@/components/graph-lab/guiers-experiments';

export const metadata: Metadata = { title: 'Bibliothèque des expériences · Irritator Guiers' };

export default async function ExperimentsPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { run } = await searchParams;
  return <GuiersExperiments initialRun={typeof run === 'string' ? run : ''} />;
}
