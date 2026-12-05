# Irritator · Graphe 10E.1 · Autonomisation progressive de B*

Référence `diffusion` à `89c4231fe30edb2d823f40126ef5cae66495d58c`, décision B-ARC. L’étude porte sur une pirogue, deux zones, A, B et Base, sous P2 à α = 0. Le classement scientifique, la dynamique et les parcours du lac suivent les références 10D et 10E. [Critères 10E.1](scripts/guiers/CRITERES_10E_1.md) · [10D](GRAPHE_INCREMENT_10D_SELECTION_ADAPTATIVE_MODELES.md) · [10E](GRAPHE_INCREMENT_10E_CONSOLIDATION_BSTAR.md)

## Audit préalable

| Référence | Contrat repris ou limite constatée |
| --- | --- |
| 8F | `ObserverDecision` reçoit un état et un contexte, assemble les résultats de campagne, calcule le critère et émet une commande vers le Plant. `candidate_filter` scelle les valeurs admissibles et leur nombre. `candidate_select` compare exactement les scores et départage par identifiant. [Rapport 8F](reports/bstar-generic-components-test-8F.md) |
| 8H | Chaque campagne porte ses observations `single`, ses domaines `fixed` indexés et ses métadonnées. Le `seal` vérifie les champs, valeurs et indices. `plan-ready` indique le nombre de scénarios et l’identité du plan. `run` déclenche la copie, le paramétrage et l’initialisation des enfants. Un champ absent au `seal` ou un `run` prématuré provoque une erreur de protocole. [Rapport 8H](reports/bstar-generic-components-test-8H.md) · [Wrapper](lib/src/embedded-simulation.cpp) |
| 8I | `BuildPlan` construit les domaines et synchronise leur transmission. Les résultats identifiés se regroupent avant l’évaluation, les contraintes et le repli. La conversion des résultats en critère dépend du domaine. [Rapport 8I](reports/bstar-generic-components-test-8I.md) |
| 8L | `selectionDefinition` produit le routage exclusif de l’état et du contexte avec une garde par branche. `branchPlanner` dirige les charges de plan correspondantes. `environment` instancie `ProspectiveLibrary`, soit un wrapper parent par définition et un couple `execute`–`runTag` sur chaque `ready`. Les wrappers partagent l’interface des résultats et allouent zéro enfant à l’initialisation en mode dynamique. [Rapport 8L](reports/bstar-generic-components-test-8L.md) · [Composition](web/engine/runner/decision-8l-fixture.mjs) |
| 8M et 8N | Les fenêtres de `temporal_pair` et les réductions streaming gardent les clés d’origine. 8N normalise les clés dans les registres de dernière performance, conserve une lecture causale et filtre les candidatures selon le nombre de lignes. Le sélecteur de Guiers ajoute la bande autour du minimum global et la mémoire du modèle courant. [Rapport 8M](reports/bstar-generic-components-test-8M.md) · [Rapport 8N](reports/bstar-generic-components-test-8N.md) · [Composition](web/engine/runner/decision-8n-fixture.mjs) |
| 8O et 10D | Le wrapper distingue progrès, statuts, résultats et trajectoires de synthèse. `experiment` réutilise cette ressource en collecte et `choices` alimente le prototype, évalue les programmes, gèle les prévisions et transmet l’activité aux portes historiques. [Rapport 8O](reports/bstar-generic-components-test-8O.md) · [Prototypes](web/engine/runner/guiers-anticipation.hpp) · [Superviseur](web/engine/runner/guiers-spatial-choice.hpp) |

## E1-A · Instantané et verdict

`GuiersAutonomy` compose les atomes de `GuiersEvidence` avec une admission commune. Trois erreurs de même clé provoquent une lecture des trois valeurs mises en attente sous cette clé. Les réductions streaming reçoivent ainsi les mêmes lignes dans le même ordre. Un second rendez-vous associe les trois MAE et le compteur. Une lecture des quatre valeurs mises en attente sous la clé d’origine alimente simultanément les quatre registres de la dernière publication. Le compteur initialise la cohorte vide et le port `used3` publie la valeur effectivement utilisée par le sélecteur. [Composition](web/engine/runner/guiers-bstar-autonomy.hpp)

Le port `opp` lit la dernière publication disponible. Il reçoit `[nouvelle occasion,0,nouvelle occasion]`. Le port `wait` reçoit `[nouvelle occasion,zone précédente,occasion précédente]` et attend le signal `settle` de cette clôture. Pour une ligne admise, ce signal suit le rassemblement des trois MAE et du compteur. Pour une ligne rejetée, il suit les trois statuts terminaux, y compris après le `seal` de la paire pour une prévision absente. Les décisions d’un même compte se succèdent après le verdict précédent et son écriture de mémoire. La barrière règle la coïncidence d’une clôture précédente et d’une nouvelle occasion à la même date. La réduction singleton de 8L rejette la répétition d’une occasion. Chaque compte dispose de sa propre occurrence.

Les opérateurs comparent la différence au minimum global à 10⁻⁷ kg. La garde traite tous les modèles comme admissibles en dessous de deux lignes communes. Le rang entier donne priorité au courant parmi les admissibles, puis aux indices M0, M1 et M2. Les inadmissibles reçoivent une pénalité supérieure à l’avantage du courant. Trois rangs et leur clôture arrivent dans `candidate_select`. Le verdict identifié alimente la mémoire du courant. `scores::challengers` est appelé par l’oracle après la décision et les ports de scores préparés de 10E sont absents de la définition étendue. [Transitions](lib/src/event.cpp) · [Oracle 10D](web/engine/runner/guiers-model-selection.hpp)

Le rechargement de la définition a révélé un contre-exemple minimal. Un `value_memory` sérialisé avec `r0 = 1` rechargeait `r0 = 0` dans la définition. Le lecteur appelait une recherche binaire avec les noms `r0` à `r3` placés avant `i0` à `i3`. Le correctif ordonne la table de lecture et conserve les correspondances entre champs et indices. Les paramètres d’instance de P1 et P2 sont vérifiés séparément. [Contre-exemple](build-graphe-10e-1/contre-exemple-rechargement.log) · [Lecteur](lib/src/json.cpp)

| Cas AUT | Résultat |
| --- | --- |
| AUT0–AUT1 | M1 initial conservé à zéro et une observation commune. |
| AUT2–AUT3 | Retours synthétiques SEL3 et SEL4. Après deux lignes, MAE de 3,2 / 0 / 2,8 kg et 0,4 / 2,8 / 0 kg. Verdicts M1 et M2. |
| AUT4–AUT6 | Le courant reste prioritaire en cas d’égalité et jusqu’à la borne inclusive. Le double immédiatement supérieur à 10⁻⁷ kg provoque le changement attendu. Deux challengers dans la bande donnent le premier indice. Avec `[1,5·tol, 0,75·tol, 0]`, M1 gagne malgré la proximité de M0 avec M1. |
| AUT7 | Six permutations de la livraison des MAE par des relais natifs sans changement de date. Les trois valeurs et le compte sortent dans le même sac dans chaque cas. |
| AUT8 | Une prévision absente ou négative laisse le compteur à une observation. La clé de clôture est conservée et débloque la demande en attente. |
| AUT9 | À J4, la lecture directe utilise le compteur 1 au micro-pas 14. La publication du compte 2 intervient au micro-pas 16. Une nouvelle lecture stabilisée utilise le compte 2 au micro-pas 44. Avec `wait`, les fixtures déclenchent la lecture après le signal `settle` de la clôture désignée à la même date. |
| AUT10 | Deux occurrences isolent les histoires avec les mêmes clés. La répétition d’une occasion est rejetée. Après réinitialisation, la sélection retrouve M1 avec un compte nul. Le projet rechargé exécute une occasion sur chaque occurrence et émet M2 pour P1 et M1 pour P2 selon leurs réglages. |

Deux lancements reproduisent les clés, verdicts, scores et micro-pas. Le projet E1-A comporte 109 atomes et 254 couplages internes par compte. Les entrées et sorties enregistrées ont des noms distincts de six caractères au plus. L’édition des paramètres de définition et d’occurrence, l’instanciation, l’initialisation et le rechargement ont été exercés avec l’API de modélisation. L’ouverture interactive reste à recetter. [Qualification](build-graphe-10e-1/qualification.json) · [Trace](build-graphe-10e-1/AUT.log) · [Définition](build-graphe-10e-1/projet-natif/GuiersAutonomy.irt) · [Projet](build-graphe-10e-1/projet-natif/GuiersAutonomyLab.pirt)

## E1-B · Plan scellé et lancement exclusif

Le banc construit avant le verdict trois branches qui reprennent les prototypes scientifiques de `experiment`. L’adaptateur fournit les deux quantités de chaque représentation et le catalogue de programmes de l’occasion. Les couplages vérifient simultanément l’identité de la branche et de l’occasion. Seul le verdict correspondant ouvre le transport de cette branche. Une jointure des deux champs d’état déclenche le `seal` après transmission du domaine et de ses métadonnées. `plan-ready` déclenche `init`, puis `run` par un relais natif. L’horizon local utilise la borne inclusive déjà pratiquée par `experiment`. Les changements de micro-pas du parent se produisent à date constante. [Routage et banc](web/engine/runner/guiers-bstar-fixtures.cpp) · [Prototypes et wrapper](web/engine/runner/guiers-anticipation.hpp)

À J3,75 dans SEL5, l’adaptatif sélectionne M1 au micro-pas 25. Le plan est prêt au micro-pas 32. `init` puis `run` suivent aux micro-pas 33 et 34. Neuf résultats clôturent la cohorte au micro-pas 154. Les trois prévisions sont figées avant la publication du programme B–B par l’adaptateur. Les deux autres branches reçoivent zéro plan scellé et exécutent zéro enfant. Les branches M0 et M2 sont exercées par les autres occasions et les témoins. Les programmes répétés et mixtes conservent leurs identifiants. Chaque enfant a sa copie de l’état actif. [Trace détaillée](build-graphe-10e-1/AUT.log)

Le contre-exemple de complétude présente la quantité d’A pour l’occasion 1 et celle de B pour l’occasion 2. La branche conserve un plan incomplet et aucun enfant. L’arrivée de B pour l’occasion 1 complète le plan et trois enfants reprennent cette valeur. Dans la même simulation, une autre occurrence achève son propre plan d’identifiant 1 pendant que la première attend. Le test 8H rejoué couvre également le rejet natif du `seal` ou des commandes hors contrat. [Cas de complétude](build-graphe-10e-1/AUT.log) · [8H](build-graphe-10e-1/plans-8H.log)

| Preuve prospective | Résultat |
| --- | --- |
| SEL5 et M0 fixe | A–A–B–B avec M0–M0–M1–M1 en adaptatif. A–A–A–A avec M0 fixe. Dans les deux cas, horizon 2–2–2–1, 30 enfants et concordance des statuts, captures et comptes prospectifs avec le témoin. |
| Représentations inactives | Les trois mémoires du domaine sont comparées aux états 10D autour des candidats. M0 conserve Q. Une clôture confirmée provoque le prélèvement η × S de M1 et M2. M2 ajoute l’échange prévu entre occasions. Base valide autorise l’échange suivant. Le cycle ouvert et le repli ne déclenchent pas de prélèvement de cycle achevé. |
| SEL11 zéro | Le retour physique nul du témoin est apparié, admis dans les trois historiques et produit des MAE de 8 kg. |
| Programme inadmissible et repli | Les contraintes et les résultats par programme concordent avec 10D. Avec un sac par enfant, les statuts d’épuisement sont conservés et l’adaptateur publie une seule action Base par occasion. |

Les restrictions, disponibilités, seuils de trésorerie, recettes et dépenses alimentent encore l’adaptateur P2. La branche reçoit l’état, l’identité, l’horizon, les alternatives, η et γ nécessaires aux enfants. L’adaptateur évalue les contraintes à partir de leurs résultats et choisit le programme. Ce changement sépare le routage et le lancement effectif des enfants, qualifiés nativement, de la préparation du domaine, de l’évolution des mémoires et de la publication d’action. Les traces SEL3 et SEL4 reposent sur des retours synthétiques. Les traces SEL5 et SEL11 rejouent des retours issus de l’environnement de référence. [Entrées et témoins](build-graphe-10e-1/entrees.json) · [Vérification](scripts/guiers/verify-10e-1.mjs)

## E1-C · Boucle physique et H

Le dernier couplage à l’environnement manque au banc. La sortie d’action utilisée dans la trace est une émission observée, construite après `experiment::complete` par l’adaptateur. Le prochain retour provient de `observed` dans l’entrée du banc. La chaîne prouvée va du verdict à la cohorte, puis au classement et au gel des prévisions. La capture d’un cycle commandé par cette sortie reste à produire et à observer dans le même projet.

Le départage P2 donne un contre-exemple à l’emploi direct de `candidate_select` sur les codes de programme. Avec Base et A–A admissibles, deux scores exactement nuls et des codes respectifs 0 et 4, le sélecteur de plus petit identifiant désigne Base. La règle P2 privilégie A–A. Une composition ultérieure doit exprimer les contraintes par `candidate_filter`, transformer la priorité P2 en un ordre explicite et associer l’identité de l’action à la clôture de la cohorte. Elle pourra relier ensuite cette sortie aux portes d’activité et attendre la clôture concordante de la récupération et du compte. [Classement P2](web/engine/runner/guiers-anticipation.hpp) · [Sélecteur natif](lib/src/event.cpp)

E1-C est non réalisée. Le raccordement optionnel à H est reporté. Les exécutions de H concernent la non-régression des quatre politiques du parcours historique et le rejeu d’interface 10E. [Concordance H](build-graphe-10e-1/arc/H-concordance-10d.json)

```mermaid
flowchart LR
    O[Occasion] --> S[GuiersAutonomy]
    S -->|Verdict| W[Wrapper de la branche choisie]
    W -->|Cohorte clôturée| P[Adaptateur P2]
    P -->|Prévisions figées| S
    P -->|Action publiée| T[Trace du banc]
    R[Retours des témoins] -->|Observation appariée| S
```

## Matrice des responsabilités

| Responsabilité | Composition native | Adaptateur du domaine | Banc et superviseur |
| --- | --- | --- | --- |
| Projet, configuration, temps | Coordinateur Parallel DEVS, définitions, deux occurrences et horodatage des sorties | Association des identifiants de compte et de zone | Construit et initialise le projet, fournit le catalogue, injecte les occasions et avance le coordinateur |
| Retours et prévisions | `temporal_pair`, admission commune et historiques MAE | Alimente la prévision avant départ et transmet confirmation, récupération et clé de cycle | Lit les retours des témoins ou les valeurs synthétiques documentées |
| Lecture et modèle | Instantané, garde, minimum, bande, choix, conservation du modèle courant et rejet des occasions rejouées | Désigne la clôture préalable requise pour une lecture par `wait` | Vérifie les verdicts après émission par comparaison à 10D |
| États M0–M2 | Registres de sélection et états privés des enfants | Possède les trois états courants et applique prélèvement, échange ou suspension | Compare les états avant et après les candidats |
| Préparer et exécuter les plans | Routage exclusif, clé d’occasion, `seal`, `ready`, `init`, `run` et résultats typés du wrapper | Fournit l’état, les horizons, les paramètres et les alternatives avant la décision | Alloue trois prototypes par occasion, vérifie que seuls les enfants de la branche retenue sont initialisés |
| Calcul et publication de l’action | Emission observée de l’action fournie au banc | Applique P2, l’admissibilité, le repli et l’extraction de la première activité | Injecte la commande de publication. Le retour du témoin reste une entrée séparée |

## Mesures

Les deux parcours SEL5 mobilisent 519 modèles parents, dont les 109 atomes de sélection, 620 liaisons ajoutées au parent et 12 prototypes préconfigurés totalisant 320 atomes. Les 12 prototypes correspondent à quatre configurations successives de trois branches. Les enfants effectivement initialisés sont au nombre de 30. Aucun enfant ne s’exécute dans les branches inactives. [Mesures brutes](build-graphe-10e-1/AUT.log)

| Mesure | SEL5 adaptatif | SEL5 M0 fixe |
| --- | ---: | ---: |
| Sacs parents | 605 | 563 |
| Plus grand nombre de micro-pas à une date | 171 | 135 |
| Sacs enfants | 384 | 372 |
| Sélection native cumulée, de la lecture au verdict | ≈ 0,11 ms | ≈ 0,11 ms |
| Préparation des branches et de leurs entrées | ≈ 6,7 ms | ≈ 7,4 ms |
| Du `run` à la clôture des résultats | ≈ 0,075 ms | ≈ 0,054 ms |
| Pic résident du processus de banc | ≈ 25 Mio | ≈ 26 Mio |

Sur le parcours historique H, chaque lancement garde trois occasions et 21 enfants. Les quatre politiques mobilisent au plus 330 sacs enfants, 19 814 sacs du coordinateur principal et 161 micro-pas à une date. La mesure du processus natif donne 6,32 à 7,13 s par lancement et un pic maximal de 52 445 184 octets. Le pic résident du banc deux zones inclut l’exécutable et les cas précédents du processus. [Mesures historiques H](build-graphe-10e-1/arc/H-concordance-10d.json) · [Pic résident H](build-graphe-10e-1/memoire-H/memoire-processus.json)

## Décisions

- **E1-A qualifiée.** Le couplé porte la sélection et la mémoire du courant avec un instantané commun et une barrière identifiée.
- **E1-B partiellement qualifiée.** Le verdict route, scelle et lance une seule cohorte native. Les états du domaine, P2 et la publication restent dans l’adaptateur.
- **E1-C non réalisée.** Le banc vérifie le protocole jusqu’au gel des prévisions, puis rejoue les retours physiques. Le raccordement du nouveau couplé à l’environnement relève d’un incrément séparé.

La décision reste B-ARC. La feuille de route donne la priorité à l’intégration opérationnelle des comportements réflexifs dans Irritator Web, à la modélisation des gestionnaires et aux données du terrain.

## Non-régressions

| Contrôle | Preuve |
| --- | --- |
| ARC0, plans 8H | 55 tests 8F, 8L et 8N, ainsi que 19 tests 8H sur le moteur recompilé. [ARC0](build-graphe-10e-1/ARC0-final.log) · [8H](build-graphe-10e-1/plans-8H.log) |
| ARC1–ARC10 | Fixtures natives et rejeu d’interface H. Concordance scientifique des publications historiques et des 26 décisions du banc étendu. [Fixtures](build-graphe-10e-1/arc-fixtures-final.log) · [H](build-graphe-10e-1/arc-H-final.log) · [Comparaison](build-graphe-10e-1/qualification.json) |
| 9B.2 à 10B-P | 248 exports rejoués avec les comparaisons historiques hors chronométrage, soit 33, 36, 20, 55, 44 et 60. [9B.2](build-graphe-10e-1/concordance-9b-2.json) · [9B.3](build-graphe-10e-1/concordance-9b-3.json) · [9B.4](build-graphe-10e-1/concordance-9b-4.json) · [10A](build-graphe-10e-1/concordance-10a.json) · [10B](build-graphe-10e-1/concordance-10b.json) · [10B-P](build-graphe-10e-1/concordance-10b-p.json) |
| 10C | 21 exports de fixtures et 18 campagnes P2 concordants, avec exécution du banc COL. [Concordances](build-graphe-10e-1/concordance-10c.json) · [Banc COL](build-graphe-10e-1/regression-10c-fixtures.log) |
| 10D | Fixtures synthétiques et physiques, témoins ANT3 et quatre politiques H sous P2. [Synthétiques](build-graphe-10e-1/SEL-synthetic-final.log) · [Fixtures](build-graphe-10e-1/regression-10d-fixtures-final.log) · [ANT3](build-graphe-10e-1/temoins/ANT3.json) · [H](build-graphe-10e-1/arc/H-concordance-10d.json) |
| Événements et redistribution | 17 groupes événementiels et le test natif de redistribution. [Événements](build-graphe-10e-1/event-native-final.log) · [Redistribution](build-graphe-10e-1/redistribution-native-final.log) |
| Archives à croissance | 24 vérifications des bundles archivés contre leurs JSON natifs, CSV et sommes de contrôle. [Concordance](build-graphe-10e-1/concordance-archives.json) |
| Frontend et contrats | 725 tests Vitest sur 57 fichiers, compilation TypeScript stricte du contrat spatial et typage du frontend. Les cartes d’atelier conservent leur parcours et leur recette 10E. [Vitest](build-graphe-10e-1/vitest.log) · [Contrats](build-graphe-10e-1/contracts.log) · [Frontend](build-graphe-10e-1/frontend-tsc.log) · [Carte 10E](build-graphe-10e/carte-test.log) |

Les diagnostics API TS2379 sont reproduits pour le départ, la navigation et la récupération aux lignes 191, 205 et 213 de `guiers-economy.ts`, où `netId` peut être `string | undefined`. Le débarquement fournit explicitement `undefined` à la ligne 217. L’option `exactOptionalPropertyTypes` exige une chaîne si la propriété est fournie. Les dépassements simultanés 10C à α = 0,5 de 30,239 s et 34,657 s restent des preuves historiques. La garde P3 collective reste active. [Diagnostics](build-graphe-10e-1/api-strict.log) · [Premier dépassement](build-graphe-10e-1/reference-10c/E-simultane-alpha-0.5-essai-hors-budget.json) · [Second dépassement](build-graphe-10e-1/reference-10c/E-simultane-alpha-0.5-indicateurs.json) · [Garde P3](build-graphe-10e-1/reference-10c/P3.log)

Les concordances 9B.2 à 10C sont les rejeux effectués avec le runner de référence reconstruit au début de 10E.1. Le moteur corrigé est utilisé pour ARC0, 8H, la redistribution, les groupes événementiels, les fixtures SEL, ANT3 et les quatre campagnes H. Les mesures ou recettes conservées d’un incrément antérieur sont signalées comme telles.

## Reproduction

Exécuter depuis la racine avec MSVC Release, le Node local et les archives des incréments cités. Les fichiers `.irt` et `.pirt` étendus sont créés sous `build-graphe-10e-1/projet-natif/` avec l’alias `arc-10e-1`. Le projet contient la sélection E1-A. Les transactions E1-B du banc sont construites en mémoire à partir du catalogue et de l’état de l’occasion.

```powershell
$out = 'build-graphe-10e-1'
New-Item -ItemType Directory -Force $out | Out-Null
$tc = 'build-graphe-7a-final/toolchain.cmd'
$node = (Resolve-Path 'build-guiers-tools/node.exe').Path
& $tc cmake -S . -B "$out/engine" -G Ninja -DCMAKE_BUILD_TYPE=Release -DWITH_GUI=OFF
& $tc cmake --build "$out/engine" --parallel 3 --target libirritator
$engine = (Resolve-Path "$out/engine").Path
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-bstar-fixtures guiers-selection-fixtures event-native-tests guiers-redistribution-tests
$env:IRRITATOR_RUNNER = (Resolve-Path "$out/runner/irritator-runner.exe").Path
& $node --test web/engine/runner/decision-8f-tests.mjs web/engine/runner/decision-8l-tests.mjs web/engine/runner/decision-8n-tests.mjs
& $node --test web/engine/runner/decision-8h-tests.mjs
& "$out/runner/guiers-selection-fixtures.exe"
& "$out/runner/event-native-tests.exe"
& "$out/runner/guiers-redistribution-tests.exe"
& $node scripts/guiers/verify-10d.mjs $out fixtures
& $node scripts/guiers/verify-10e.mjs $out fixtures
& $node scripts/guiers/verify-10e-1.mjs $out
& $node scripts/guiers/verify-10d.mjs $out H
& $node scripts/guiers/verify-10e.mjs $out H
& $node scripts/guiers/verify-10d.mjs $out ANT3
& scripts/guiers/measure-10a-memory.ps1 -Output $out -Increment 10d
& $node scripts/guiers/verify-10c.mjs $out fixtures
foreach ($version in @('9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p', '10c')) {
    & $node scripts/guiers/replay-9b-4-history.mjs $out $version
}
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json"
& $node web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-spatial-choice.ts
& $node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
& $node web/node_modules/typescript/bin/tsc -p web/apps/frontend/tsconfig.json --noEmit --incremental false
Push-Location web/apps/frontend
& $node node_modules/vitest/vitest.mjs run --configLoader runner --maxWorkers 2 --no-cache
Pop-Location
```
