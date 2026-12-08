# Passation Irritator — Atelier à Mbane 1.1

État au 8 décembre 2026. Source principale [Mise à jour technique](https://chatgpt.com/c/6b10ae47-3f4c-83ea-af90-05a30be3a7f5), en particulier la demande d’un espace unique et l’audit qui suit le push d’Atelier Mbane 1. Cette passation synthétise les messages, les rapports présents dans le dépôt et les vérifications locales indiquées ci-dessous. Les pièces jointes de la conversation ne sont pas incluses dans l’historique accessible.

## Demande à reprendre

Finaliser **Atelier à Mbane** pour qu’il serve de point d’entrée unique pendant l’atelier participatif. Conserver l’entrée du menu, la route `/guiers-natif/atelier-mbane`, la carte commune, le scénario partagé, les lecteurs temporels et les sept onglets existants. Intégrer les fonctions manquantes à cette route, sans ajouter d’écran d’atelier ni de bibliothèque supplémentaire. Réutiliser les composants qualifiés et préserver les expériences historiques et les annotations.

Dépôt Windows `D:\these\irritator`, branche `atelier01`. Le `HEAD` local et la référence locale `origin/atelier01` pointaient vers `961b4eaf4607b89116eb48e03c4de4b71b85858a` au moment de la passation. La base spatiale dont il faut préserver les acquis est `eaaefc88572d3ab919c8b6d419aaf4818f73cb9a`. [Atelier Mbane 1](https://github.com/Edouard1er/irritator/commit/961b4eaf4607b89116eb48e03c4de4b71b85858a) · [Campagnes spatialisées](https://github.com/Edouard1er/irritator/commit/eaaefc88572d3ab919c8b6d419aaf4818f73cb9a)

## État et critères d’acceptation par onglet

| Onglet | Livré ou qualifié sur les témoins de la V1 | Travail à reprendre pour la 1.1 |
| --- | --- | --- |
| **Biomasse du lac** | Croissance logistique et diffusion sans pêche, trois distributions, H-500 exécutée, carte avec villages, plein écran, fiche et courbe par cellule. Le tirage localisé conserve la graine et les cellules choisies une à une. | Vérifier les trois distributions sur H-1000 et H-500. Ajouter une sélection multiple rapide par rectangle ou polygone. Contrôler que toutes les cellules hors zone sont à zéro à J0 et suivre leur évolution sous l’effet de la diffusion. Garder les commandes cartographiques et temporelles. |
| **Activités de pêche** | Flotte individualisée, plusieurs cycles, aperçu et lecture sur la carte commune. Le témoin Mbane couvre trois pirogues et six cycles sur H-500. Sur les grilles fines, les placements restent G1–G3. Le scénario neuf propose G1 fixe. | Intégrer l’éditeur spatial antérieur, dont les polygones sur la carte, la sélection individuelle des destinations, l’affectation collective et la répartition aléatoire, équilibrée ou pondérée. Conserver ports de départ et de débarquement distincts, édition individuelle, verrouillage et régénération sélective. Proposer puis exécuter dix pirogues, deux cycles chacune et plusieurs zones. Vérifier tous les segments nautiques avec un contrôle géographique indépendant. Étendre le catalogue de filets à H-500 en recalculant les intersections écologiques à géométrie physique constante. |
| **Réserves** | Réserves et pression résiduelle utilisables sur H-1000, partagées avec la pêche. Les sélections actuelles sont liées aux identifiants de cellules. | Qualifier les réserves sur H-500. Conserver une géométrie physique de référence, calculer ses intersections avec le référentiel et documenter les approximations. Préserver les fermetures strictes et temporaires, les restrictions nautiques et la mesure des efforts nominal et effectif. Le pourcentage désigne la pression de pêche maintenue. La conformité individuelle est une mesure distincte. |
| **Ports** | Gestion des ports d’atelier partagée avec la flotte. Le raccordement fonctionnel reste lié aux accès expérimentaux X1 à X4. | Créer de nouveaux accès admissibles distincts de X1–X4. Raccorder chaque accès au graphe dans le domaine aquatique et le rendre utilisable dans une campagne. Conserver les coordonnées, le raccordement, la provenance et le statut réel de la validation de terrain. |
| **Revenus** | Après campagne, comptes par pirogue, pêcheur et flotte à partir des débarquements et sorties, avec prix de vente et coût déclaré par sortie. | Calculer aussi les comptes en interactif à la date lue, avec la quantité réellement débarquée, les sorties effectuées, le revenu brut, les coûts déclarés et la marge. Les prises en filet ou non débarquées restent hors revenu. Les interventions modifient les revenus futurs et préservent les revenus acquis. Sauvegarder les hypothèses économiques. |
| **Simulation interactive** | Session native, pause, reprise, lecteur temporel, interventions sur les cycles futurs, certaines réserves et les paramètres écologiques. Le témoin de livraison sans flotte a atteint J0,25. | Garder la même session en changeant d’onglet. Aligner les données écologiques, halieutiques, réglementaires et économiques à une même date. Rendre distinctes la pause du calcul et la consultation d’une date passée. Vérifier qu’une intervention s’applique au dernier point natif admissible même si le lecteur est revenu dans le passé. |
| **Scénarios enregistrés** | Bibliothèque IndexedDB propre à l’origine du navigateur, avec ouverture, duplication, archivage, export et réimport `.mbane.json`. La bibliothèque des expériences natives historiques reste séparée. | Ouvrir ou importer de manière contrôlée les expériences historiques compatibles dans cet onglet. Préserver la cohérence entre configuration, résultats et références. Réutiliser l’exécution archivée quand le budget de réponse synchrone est dépassé, et lire les grandes archives par parties avec les lecteurs existants. Vérifier l’export, le réimport et le rejeu. |

### Points de vigilance issus de l’historique

- « Je vois une seule pirogue » a deux causes documentées. Dans la livraison antérieure, plusieurs symboles pouvaient recouvrir une même position physique. Le correctif sépare les symboles ou affiche un groupe inspectable en conservant leurs coordonnées. Dans un autre essai décrit dans le chat, la flotte enregistrée ne contenait que P001. Vérifier le nombre configuré, le nombre actif, la génération du programme, les identités natives et les trajectoires. Une séparation visuelle ne prouve pas que les itinéraires diffèrent. [Correctif de visualisation](CORRECTIF_VISUALISATION_FLOTTE_MBANE.md)
- Le parcours spatial historique à 4520/4521 propose trois zones polygonales, 80 placements expérimentaux sur 24 nœuds nautiques et un témoin de dix séquences nautiques distinctes. L’[archive historique de dix pirogues](http://127.0.0.1:4520/guiers-natif/experiences?run=2cf8fd2d-90ca-4115-bbb1-e6a4e03ae15c) sert de référence de reprise. La démonstration unifiée utilise 4420/4421, avec une origine IndexedDB différente. La disponibilité de 4520 et de cette archive reste à vérifier au besoin. [Rapport des campagnes spatialisées](GRAPHE_CAMPAGNES_PECHE_SPATIALES.md)
- Le rapport spatial signale 7 039,643 km cumulés pour dix pirogues et vingt cycles dans le scénario de concentration au nord, soit environ 352 km par cycle en moyenne. Garder ce cas pour vérifier les distances, les navettes et la plausibilité des programmes. Les destinations libres de filets et le changement interactif de port ou de destination non desservie restent des points ouverts de l’ancien audit. [Rapport des campagnes spatialisées](GRAPHE_CAMPAGNES_PECHE_SPATIALES.md)

## Sept scénarios à préparer et à exécuter

Ils doivent être ouverts directement depuis **Scénarios enregistrés**, avec des paramètres rejouables et des résultats natifs réellement produits. Les identifiants ci-dessous désignent les livrables attendus de la 1.1.

| Identifiant | Scénario | Résultat à contrôler |
| --- | --- | --- |
| MB01 | Biomasse uniforme sans pêche, H-500 | Densité initiale uniforme rapportée à la surface aquatique et courbe d’une cellule. |
| MB02 | Biomasse aléatoire sur tout le lac, H-500 | Initialisation reproductible pour une même graine. |
| MB03 | Biomasse initialement localisée, H-500 | Cellules extérieures vides à J0, puis diffusion observable dans les cellules atteintes. |
| MB04 | Dix pirogues, plusieurs itinéraires, deux cycles par pirogue | Dix identités, vingt cycles, plusieurs zones et segments nautiques aquatiques. |
| MB05 | Dix pirogues et réserve | Comparaison à configuration commune des pressions résiduelles et des efforts nominal et effectif. |
| MB06 | Revenus après sorties | Débarquements, sorties et comptes cohérents par pirogue, pêcheur et flotte. |
| MB07 | Session interactive courte | Pause, décision, reprise, lecteur accessible et passé conservé. Clore les sessions de recette qui ne servent plus à la démonstration. |

Pour reproduire rapidement les cas de biomasse, le chat propose H-500 pendant 2 jours, une biomasse initiale de 3 493,759 kg, une capacité surfacique de 100 kg/km², `r = 0,1 j⁻¹`, une diffusivité de 0,05 km²/j, un quantum de 0,001 kg/km² et un pas d’observation de 0,25 j. La graine proposée est `42`. Pour la flotte de départ, retenir dix pirogues actives, dix pêcheurs, deux cycles chacune, un filet de 2 km par pirogue, 24 h d’immersion, relève à 12 h, vitesse de 10 km/h, plusieurs ports et un horizon de 7 jours. Le paramétrage spatial se vérifie d’abord sur H-1000 avec **Flotte individualisée par zones**, **Générer la flotte**, **Aperçu**, puis **Lancer la campagne**. Les pressions résiduelles proposées pour la comparaison sont 0 %, 25 %, 50 %, 75 % et 100 %.

## Repères dans le dépôt

| Besoin | Points d’entrée |
| --- | --- |
| Route et orchestration | [`page.tsx`](web/apps/frontend/app/guiers-natif/atelier-mbane/page.tsx), [`mbane-workshop.tsx`](web/apps/frontend/components/graph-lab/mbane-workshop.tsx), `mbane-controls.tsx`, `mbane-scenario.ts` |
| Carte, lecteurs et économie | `mbane-map.tsx`, `mbane-readings.tsx`, `mbane-interactive.tsx`, sous `web/apps/frontend/components/graph-lab/` |
| Composants historiques à réutiliser | `guiers-campaign.tsx`, `guiers-campaign-zones.tsx`, `guiers-ports.tsx`, `guiers-reserves.tsx`, `guiers-experiment-reader.tsx`, sous `web/apps/frontend/components/graph-lab/` |
| Préparation, calcul et archives | `web/apps/api/src/services/guiers-campaign.ts`, `guiers-ecology.ts`, `guiers-experiment-results.ts`, `guiers-interactive-sessions.ts`, `web/apps/api/src/routes/guiers-experiments.ts`, contrats dans `web/packages/contracts/` |
| Catalogue de filets et géographie | [`build_campaign_geometries.py`](scripts/guiers/build_campaign_geometries.py), `web/packages/contracts/guiers-campaign-geometries.json` et `guiers-campaign-placements.ts` |
| Recette | [`atelier-mbane.spec.ts`](web/apps/frontend/tests/e2e/atelier-mbane.spec.ts), `guiers-11b.spec.ts`, `guiers-11h.spec.ts`, `guiers-fleet-mbane.spec.ts`, `guiers-campagnes-spatiales.spec.ts`, [`verifier-mbane.mjs`](scripts/guiers/verifier-mbane.mjs) |
| Rapports existants | [Livraison Mbane 1](ATELIER_MBANE_INTERFACE.md), [campagnes spatialisées](GRAPHE_CAMPAGNES_PECHE_SPATIALES.md), [qualification multirésolution 11H.1](GRAPHE_INCREMENT_11H_1_QUALIFICATION_MULTIRESOLUTION_PECHE_RESERVES.md), [guide du kit d’atelier](KIT_ATELIER_MBANE/GUIDE_SOURCE_ATELIER_MBANE.md) |

## Qualification et livraison attendues

- Lire [AGENTS.md](AGENTS.md) et les consignes du [frontend](web/apps/frontend/AGENTS.md). Recette sur Chrome ou Chromium Desktop Windows, à **1366 × 768**, **1920 × 1080** et **2560 × 1440**. Examiner les redimensionnements internes des anciens scénarios avant de les rejouer. Vérifier cartes, légendes, noms de villages et ports, indicateurs scientifiques, accès aux paramètres, clavier, souris, plein écran, projection et débordement horizontal. Le périmètre est l’ordinateur.
- Conserver les qualifications scientifiques, géographiques, numériques et de performance pertinentes. Documenter séparément les garde-fous configurables, les plafonds historiques non justifiés, le domaine expérimental qualifié, les limites techniques démontrées et les limites numériques. Pour chaque blocage, garder la configuration de reproduction, identifier la couche et la ressource, relever le demandé et le disponible, puis rejouer avec les contrôles du bilan.
- Cas de référence pour la voie archivée. Le témoin spatial de 200 pirogues demandait **83 170 957 octets** pour la réponse synchrone avec **67 108 864 octets** disponibles. La même configuration a terminé via l’archive. Cette mesure concerne la restitution HTTP de ce cas. Elle ne fixe pas un plafond de flotte. [Mesures des campagnes spatialisées](GRAPHE_CAMPAGNES_PECHE_SPATIALES.md)
- Livrer `ATELIER_MBANE_INTERFACE_1_1.md` avec les résultats et preuves des sept scénarios, les limites restantes et des captures réelles des sept onglets. Joindre un aide-mémoire pratique par scénario avec l’onglet, les paramètres, le bouton et le résultat à observer.
- Après le travail sur l’application, reconstruire le frontend et l’API, vérifier l’identité et la compatibilité du runner, exécuter le script de vérification de l’incrément, vérifier la disponibilité des deux services et exécuter au minimum le témoin natif H-500 et une campagne de dix pirogues. Ouvrir la route Mbane dans le navigateur, laisser les services actifs et donner les URL, les journaux et les commandes d’arrêt et de relance.

## Démarrage et preuves disponibles

- Le 8 décembre, pendant la passation, la [route Mbane sur le frontend 4420](http://127.0.0.1:4420/guiers-natif/atelier-mbane) et la [disponibilité de l’API 4421](http://127.0.0.1:4421/api/v1/health) ont répondu HTTP 200. L’API a déclaré le runner disponible avec le protocole 1 et les requêtes v1, v2 et v3. La passation a consulté les services existants et les preuves de lancement.
- Session locale repérée dans `build-atelier-mbane/sessions/port-4420.json`. Journaux dans `build-atelier-mbane/sessions/20261208-020205-4420-23344/` (`api.log`, `api.stderr`, `web.log`, `web.stderr`, `compilation-api.log`, `compilation-web.log`). Le `campagne-temoin.json` de cette session donne **1 335 populations en H-500**, un calcul de biomasse et une campagne de **3 pirogues et 6 cycles**, avec un résidu maximal de **3,37 × 10⁻¹¹ kg**. SHA-256 du runner `7ca44f97eabd016b5e926e53c658fcaff145f40105d86763713685f78031c92c`.
- Le rapport de livraison V1 indique 7 tests Playwright Mbane, 6 contrôles de projection 11B/11H, 33 contrôles frontend et 12 contrôles API réussis. Le rapport Playwright référencé est `build-atelier-mbane/sessions/20261208-014924-4420-22720/playwright-mbane.json`. Ces résultats proviennent de la qualification de la V1. [Rapport de livraison](ATELIER_MBANE_INTERFACE.md)

Commandes PowerShell depuis `D:\these\irritator`. Le lanceur encapsule la reconstruction, la vérification du runner, les témoins et l’ouverture du navigateur.

```powershell
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Arrêt de la session Mbane.

```powershell
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
```

## Message à joindre dans la nouvelle conversation

> Lis `PASSATION_ATELIER_MBANE.md` et les `AGENTS.md` applicables dans `D:\these\irritator`. Reprends Atelier à Mbane 1.1 sur la branche `atelier01` à partir de l’état réel du dépôt. Finalise les sept onglets sur la route existante avec la carte et le scénario partagés. Conserve les acquis du configurateur spatial et des archives. Exécute les scénarios MB01 à MB07, documente les preuves et les limites dans `ATELIER_MBANE_INTERFACE_1_1.md`, puis livre une session testable sur 4420/4421.
