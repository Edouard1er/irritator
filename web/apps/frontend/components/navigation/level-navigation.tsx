'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ModelEditor } from '@/components/editor/model-editor';
import { LevelTwoWorkspace } from '@/components/territory/level-two-workspace';

export function LevelNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const atWorkshop = pathname === '/';
  const [level, setLevel] = useState<1 | 2>(1);
  const [visitedWorkshop, setVisitedWorkshop] = useState(atWorkshop);
  const [visitedLevelTwo, setVisitedLevelTwo] = useState(false);
  const levelOneActive = atWorkshop && level === 1;
  const levelTwoActive = atWorkshop && level === 2;

  useEffect(() => {
    if (atWorkshop) setVisitedWorkshop(true);
  }, [atWorkshop]);

  function goToLevel(nextLevel: 1 | 2) {
    setLevel(nextLevel);
    if (nextLevel === 2) setVisitedLevelTwo(true);
    if (!atWorkshop) router.push('/');
  }

  return <div className={`level-application${atWorkshop ? '' : ' level-application--routed'}`}>
    <nav className="level-navigation" aria-label="Niveaux de l’atelier">
      <button aria-current={levelOneActive ? 'page' : undefined} aria-controls="level-one" onClick={() => goToLevel(1)}>Niveau 1 — Atelier actuel</button>
      <button aria-current={levelTwoActive ? 'page' : undefined} aria-controls="level-two" onClick={() => goToLevel(2)}>Niveau 2 — Lac de Guiers</button>
      <Link href="/graphe" prefetch={false} aria-current={pathname === '/graphe' ? 'page' : undefined}>Graphe</Link>
      <Link href="/guiers-natif" prefetch={false} aria-current={pathname === '/guiers-natif' ? 'page' : undefined}>Carte de diffusion</Link>
      <Link href="/guiers-natif/atelier-mbane" prefetch={false} aria-current={pathname === '/guiers-natif/atelier-mbane' ? 'page' : undefined}>Atelier à Mbane</Link>
    </nav>
    {(atWorkshop || visitedWorkshop) && <div id="level-one" className="level-workspace" hidden={!levelOneActive} inert={!levelOneActive} aria-label="Niveau 1 — Atelier actuel"><ModelEditor active={levelOneActive}/></div>}
    {visitedLevelTwo && <div id="level-two" className="level-workspace" hidden={!levelTwoActive} inert={!levelTwoActive} aria-label="Niveau 2 — Lac de Guiers"><LevelTwoWorkspace active={levelTwoActive}/></div>}
    {children}
  </div>;
}
