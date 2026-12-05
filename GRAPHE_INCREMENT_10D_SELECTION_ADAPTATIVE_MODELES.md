# Irritator · Graphe 10D · Sélection adaptative des représentations internes

Sur H sous P2, le pêcheur parti avec M0 réalise deux sorties en B. Il passe à M2 à la troisième occasion et choisit A, alors que M0 fixe retourne en B. Il ramène 4,354 kg contre 5,720 kg avec M0 fixe, avec 48 560 FCFA de dépenses en moins. Sur les deux premières sorties, M2 explique le mieux les retours parmi les modèles disponibles. Après la troisième sortie, M1 obtient la plus faible erreur moyenne sur le même historique. [Critères préalables](scripts/guiers/CRITERES_10D.md) · [Campagnes H](build-graphe-10d/lac/qualification-P2.json) · [Carte autonome](build-graphe-10d/carte-10d.html)

## Audit et réutilisation

Référence vérifiée `4ecfd22dde0b0faf89ca71915ea89996e97d528d` sur `diffusion`. Le parcours reprend les références suivantes.

| Référence | Composant réutilisé |
| --- | --- |
| 8F et 8L | `ObserverDecision` sépare lecture de l’état, contexte, choix du prototype, lancement et commande physique. Le projet natif fournit l’initialisation d’un modèle ajouté au cours d’une simulation. [8F](reports/bstar-generic-components-test-8F.md) · [8L](reports/bstar-generic-components-test-8L.md) · [Initialisation native](lib/src/project-simulation.cpp) |
| 8N (`8cf15a93`) | `SelectProspective` compare des scores sur un historique apparié et déclenche une seule branche opérationnelle. Les diagnostics 8N combinent `temporal_pair`, `campaign_aggregate` et `candidate_select`. 10D réemploie `candidate_select`, sa barrière de cohorte et son départage par identité. La clôture native de Guiers fournit déjà un événement commun pour les trois prévisions, avec un compte et un cycle identifiés. [Rapport 8N](reports/bstar-generic-components-test-8N.md) · [Graphe 8N](web/engine/runner/decision-8n-fixture.mjs) · [Rejeu natif 8N](build-graphe-10d/ctest-cible.log) |
| 9B.4 et 10A | Les candidats sont exécutés par `simulation_wrapper` sur des copies du prototype. Le superviseur compare les programmes admissibles. Les témoins ANT3 évaluent après coup le regret du premier programme. [9B.4](GRAPHE_INCREMENT_9B_4_SIMULATION_ANTICIPATIVE.md) · [10A](GRAPHE_INCREMENT_10A_COMPARAISON_MODELES_PROSPECTIFS.md) |
| 10B et 10B-P | M2 redistribue entre les deux stocks. Le superviseur réutilise le prélèvement `ηS` et l’échange signé `γ(SB − SA)`. Les états courants de 10D suivent le calendrier des confirmations, selon les conventions de persistance. [10B](GRAPHE_INCREMENT_10B_MODELE_PROSPECTIF_REDISTRIBUTION.md) · [10B-P](GRAPHE_INCREMENT_10B_P_PERSISTANCE_REPRESENTATIONS.md) · [Banc 10B-P](scripts/guiers/verify-10b-p.mjs) |
| 10C | Autorisation native avant les émissions, clôture d’un cycle autonome, annulation des alternatives et validation de l’effort comparable par compte et zone stable. [10C](GRAPHE_INCREMENT_10C_INTERACTIONS_ACTEURS_REFLEXIFS.md) · [Banc 10C](scripts/guiers/verify-10c.mjs) |

Le plan factoriel de la lignée `nested-simulation`, recensé dans 9B.4, concerne l’exécution et l’analyse de campagnes externes. Les composants natifs présents sur `diffusion` suffisent à la composition étudiée. Le protocole de la paire prévision–capture reste dans le superviseur, qui possède le calendrier et les identifiants de cycle. Le classement par cohorte et les simulations opérationnelles restent natifs. [Plan expérimental](docs/PLAN_EXPERIMENTAL.md) · [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)

## Bibliothèque, scores et causalité

`spatialChoice.anticipation.modelSelection` active 10D avec `schemaVersion: 1`, `mode: 'adaptive'`, `initialModel` et la configuration `redistribution` de M2. Les fractions `eta` et leur provenance sont déclarées dans `spatialChoice.anticipation.fractions`. Le profil utilise des connaissances déclarées, une pirogue et au plus quatre occasions. Sur H, trois occasions gardent les horizons effectifs 2, 2 et 1. Les entrées fixes historiques conservent leurs profils de reconstruction, de persistance et d’assimilation. [Contrat](web/packages/contracts/guiers-spatial-choice.ts) · [Validation](web/engine/runner/guiers-mobility.cpp)

| Représentation | Quantité conservée par compte et zone | Prévision du cycle | Propagation après action confirmée |
| --- | --- | --- | --- |
| M0 | Capture Q, avec l’estimation déclarée comme valeur initiale | Q | Q reste constant |
| M1 | Stock synthétique S, initialisé à Q/η | ηS | Soustraire ηS dans la zone pêchée |
| M2 | Stock synthétique distinct, initialisé à Q/η | ηS | Soustraire ηS dans la zone pêchée et appliquer l’échange avant la prochaine lecture |

Le superviseur lit les MAE avant de choisir le modèle. La garde de deux observations s’applique à la cohorte des trois prévisions. Si le courant est à 10⁻⁷ kg ou moins du minimum, il est conservé. Sinon, le superviseur présente une même valeur aux modèles dans la bande du minimum et `candidate_select` choisit dans l’ordre M0, M1, M2. L’entrée du sélecteur est une cohorte scellée de trois scores. Cette représentation de l’égalité évite un départage dépendant de l’ordre des comparaisons successives. Le seuil de deux observations permet de tester la causalité dans le calendrier prévu et ne fournit aucune garantie statistique. [Bibliothèque et scores](web/engine/runner/guiers-model-selection.hpp) · [Événements du sélecteur](lib/src/event.cpp)

Une fois ce verdict disponible, B* lit le modèle choisi et installe le prototype historique correspondant par `simulation::make_initialize`. `simulation_wrapper` crée le coordinateur de chaque candidat, reçoit la même copie initiale et exécute la cohorte. La sélection de programme utilise les contraintes et comparaisons de 10A à 10C. Les trois prévisions analytiques du cycle retenu sont ensuite figées avant le verdict d’autorisation. La trace associe compte, occasion, zone, trajets qui identifient les engins, date et micro-pas. Les valeurs des modèles inactifs n’entrent ni dans le classement des programmes, ni dans les portes d’A*c. Chaque état courant est vérifié autour de l’exécution des candidats. [Superviseur](web/engine/runner/guiers-spatial-choice.hpp) · [Prototype](web/engine/runner/guiers-anticipation.hpp)

Le cycle est observé à sa date de clôture, indiquée par `plannedReturnDay` et confirmée par `observationMicrostep`. La capture est la somme des quantités récupérées au cours de ce cycle. Les erreurs absolues comparent le retour à la prévision conservée. En cas de prévision manquante, négative ou non finie, la ligne entière est écartée des trois scores. Les modèles propagent tout de même l’action clôturée. Une capture nulle et clôturée entre dans le calcul. Base valide n’ajoute aucune observation et permet l’échange M2 à la lecture suivante. Un cycle ouvert peut avoir produit des transferts physiques, le prélèvement interne attend sa clôture. Un échec de candidat entraîne un repli à Base avec les statuts natifs et suspend la propagation entre cette occasion et la suivante, comme dans 10B-P. Une erreur du coordinateur parent interrompt l’exécution. Chaque changement de modèle réutilise l’état propre du modèle choisi.

## Fixtures et oracles

| Cas | Résultat vérifié |
| --- | --- |
| SEL0 | Les profils fixes reproduisent les références historiques. Les entrées 10D incompatibles sont rejetées. |
| SEL1–SEL2 | Premier cycle A à 8 kg pour chaque modèle. Après ce cycle, les trois prévisions pour A valent 8, 1,6 et 7,2 kg. Le modèle initial reste actif après une observation. |
| SEL3–SEL4 | Banc C++ avec **observations synthétiques** de 8/1,6 puis 8/7,2 kg. Les MAE sont respectivement 3,2/0/2,8 et 0,4/2,8/0 kg. Le minimum désigne M1 et M2. Ces valeurs sont réservées au banc. |
| SEL5, SEL7, SEL9–SEL10 | Sur quatre occasions, seules les deux premières sont contraintes à A. Les deux retours natifs sont 1,523 et 1,378 kg. M1 devient actif, lit 0,4/30 kg et retient B–B à horizon 2. M2 lit 7,1/17,7 kg au même instant. La suite adaptative A–A–B–B diffère de A–A–A–A avec M0 et chacun reproduit les conséquences de sa propre suite statique. La permutation des étiquettes conserve la route et les captures physiques. |
| SEL6, SEL8 | Base conserve le compteur et les scores pendant que M2 évolue. Avec trois erreurs nulles, M2 courant est conservé. Quand M1 et M2 sont strictement meilleurs que M0 et à égalité, le sélecteur natif retient M1. |
| SEL11 | Un retour zéro clôturé alimente les trois scores. La coupure après récupération conserve les prévisions et l’état courant de la bibliothèque. Le budget d’un sac déclenche le repli avec statuts de candidats, sans observation ni échange après le repli. Le banc C++ contrôle aussi l’exclusion commune de prévisions manquantes ou invalides. |
| SEL12 | Phase d’assimilation adaptative reportée. Le profil 10D est qualifié à α = 0. |
| SEL13 | Un rejeu reproduit tous les champs scientifiques, temps de mesure exclus. L’oracle du banc recalcule indépendamment les états par zone, les MAE, les prévisions, les programmes, les scores de décision et les comptes. L’appariement statique contrôle les émissions, les trajectoires, les transferts et les écritures. |

[Banc C++ synthétique](web/engine/runner/guiers-selection-fixtures.cpp) · [Journal synthétique](build-graphe-10d/synthetic.log) · [Banc natif et oracle](scripts/guiers/verify-10d.mjs) · [Journal des fixtures](build-graphe-10d/fixtures.log) · [Trace SEL5](build-graphe-10d/fixtures/SEL5-SEL7-SEL9-SEL10-natif.json)

## H · Prévisions du même cycle

Les campagnes reprennent une pirogue, J0,25/J2,25/J4,25, 220 000 FCFA initiaux, G1/Z1 et G2/Z2, sept jours d’écologie sans croissance et les quanta et tarifs de 10B-P. Q vaut initialement 12 kg en A et 12,5 kg en B, avec η de 0,8 et 0,2 et γ de 0,25. L’évaluation ci-dessous porte sur les **seules sorties de la politique adaptative**, de sorte que chaque colonne est confrontée aux mêmes retours. [Trace native H](build-graphe-10d/lac/adaptatif-natif.json)

| Occasion | Zone | Modèle actif | M0 prévu (kg) | M1 prévu (kg) | M2 prévu (kg) | Ramené (kg) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| J0,25 | B | M0 | 12,500 | 12,500 | 12,500 | 1,963 |
| J2,25 | B | M0 | 12,500 | 10,000 | 8,250 | 1,902 |
| J4,25 | A | M2 | 12,000 | 12,000 | 20,850 | 0,490 |
| MAE disponible à J4,25 | | | 10,568 | 9,318 | **8,443** | |
| MAE après le dernier retour | | | 10,882 | **10,049** | 12,415 | |

À J4,25, les scores sont lus au micro-pas 4 et M2 est sélectionné au micro-pas 8. A est choisi par la cohorte à horizon 1. Les prévisions sont enregistrées au micro-pas 43 et le départ intervient au micro-pas 47. La meilleure MAE finale de M1 est calculée après le retour à J5,406, lorsque le calendrier des décisions est terminé. Les observations de départ concernent B et la dernière décision mène à A. Le classement disponible avant le départ ne garantit donc ni la qualité du transfert d’une zone à l’autre, ni le gain. [Prévisions et scores appariés](build-graphe-10d/lac/adaptatif-indicateurs.json)

## H · Politiques en boucle fermée

| Politique | Suite exécutée | Ramené (kg) | Dépenses (FCFA) | Gain (FCFA) | Solde (FCFA) | Changements |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| M0 fixe | B–B–B | 5,720 | 181 272 | −174 837 | 45 163 | 0 |
| M1 persistant fixe | A–B–B | 4,354 | 132 712 | −127 813 | 92 187 | 0 |
| M2 persistant fixe | B–A–A | 2,925 | 84 152 | −80 862 | 139 138 | 0 |
| Sélection initialisée en M0 | B–B–A | 4,354 | 132 712 | −127 813 | 92 187 | 1 |

M0 fixe réalise la plus grande capture et M2 fixe obtient le meilleur gain net de ces quatre campagnes. L’adaptatif rejoint M1 fixe aux arrondis affichés avec un autre ordre de sorties. P2 choisit sur les captures prévues et le gain décrit une conséquence économique observée. Les comparaisons de MAE de la section précédente et les bilans de ce tableau répondent à des questions distinctes. Les sorties statiques appariées reproduisent les conséquences dans A*c pour chacune des quatre politiques. [Bilans natifs et appariements](build-graphe-10d/lac/qualification-P2.json) · [Témoin statique B–B–A](build-graphe-10d/temoins/H-adaptatif-natif.json)

## ANT3 · Regret de la première décision

Les neuf requêtes statiques de 10B-P sont identiques aux programmes reconstruits à partir de la fixture ANT3. Le regret mesure l’écart entre le meilleur témoin physique admissible et le témoin du programme choisi à la première occasion. Chaque politique à horizon glissant est aussi comparée au témoin de sa suite réalisée. Les témoins servent uniquement à ces calculs externes. [Témoins et calcul](build-graphe-10d/temoins/ANT3.json)

| Politique | Programme initial | Regret initial (kg) | Suite exécutée | Ramené (kg) |
| --- | --- | ---: | --- | ---: |
| M0 fixe | A–A | 1,450 | A–A | 2,900 |
| M1 persistant | A–B | 0,544 | A–B | 3,806 |
| M2 persistant | B–A | 0,544 | B–A | 3,806 |
| Sélection initialisée en M0 | A–A | 1,450 | A–A | 2,900 |

ANT3 offre deux occasions. Avec la garde commune, aucun changement n’y est possible. Le regret porte sur ANT3, où les états initiaux et les programmes statiques sont appariés exactement. Sur H, les témoins vérifient les suites réalisées.

## Coûts et domaine

| P2 sur H | Instanciations | Atomes dans les instances | Sacs enfants | Pic résident (Mio) | Temps mural instrumenté (s) |
| --- | ---: | ---: | ---: | ---: | ---: |
| M0 fixe | 21 | 477 | 255 | 49,3 | 5,91 |
| M1 fixe | 21 | 633 | 276 | 49,8 | 5,36 |
| M2 fixe | 21 | 705 | 330 | 47,4 | 5,87 |
| Adaptatif | 21 | 489 | 258 | 48,9 | 6,09 |

L’adaptatif ajoute six états de zone, trois cumuls d’erreur et un compteur commun. Il ajoute huit atomes parent par occasion, soit 24 sur H. Une sélection effective mobilise quatre sacs parent entre la lecture des scores et le verdict du sélecteur. Le passage natif H adaptatif mesure 0,009 ms de préparation du sélecteur, 0,478 ms de construction des prototypes choisis et 6,566 ms d’initialisation différée de leurs instances. L’initialisation globale prend 4 858 ms, la propagation et les lectures 0,016 ms, et le choix structurel 0,039 ms au total, de la lecture des scores à la réception du verdict. Le wrapper utilise 0,514 ms de sacs d’initialisation de cohorte, 0,360 ms de sacs d’exécution et 0,001 ms de classement des programmes. La mesure résidente et murale est un autre passage, avec échantillonnage toutes les 20 ms et charge locale variable. [Indicateurs natifs](build-graphe-10d/lac/adaptatif-indicateurs.json) · [Mesures de processus](build-graphe-10d/memoire-processus.json)

La carte autonome présente les trois idées du pêcheur, leurs prévisions pour le même cycle, le retour et le motif du modèle en usage. Le mode Scientifique affiche l’erreur, les MAE et les paramètres. La recette passe hors ligne dans Chrome à 390 et 1 040 px. Les cartes 10B-P et 10C générées avec le même script passent leurs recettes. [Carte](build-graphe-10d/carte-10d.html) · [Recette 10D](build-graphe-10d/carte-test.log) · [Rejeu 10B-P](build-graphe-10d/replay-carte-10b-p/test.log) · [Rejeu 10C](build-graphe-10d/replay-carte-10c/test.log)

Le domaine qualifié porte sur un acteur, deux zones, α = 0 et P2 sur H sans croissance. Le pilote P3 à une pirogue reste secondaire. La phase α = 0,5 demande une qualification appariée avec assimilation du stock de M1/M2 selon 10B-P et correction de Q dans M0 selon 9B.3. Les trois modèles devront disposer des mêmes observations antérieures à chaque décision, avec conservation de l’erreur calculée avant correction et coefficients η et γ fixes. Le nombre de cycles et les hypothèses du pilote limitent l’inférence à ces trajectoires.

## Non-régressions

| Contrôle | Preuve |
| --- | --- |
| 9B.2, 9B.3, 9B.4, 10A, 10B et 10B-P | 248 exports concordants hors chronométrage, répartis en 33, 36, 20, 55, 44 et 60 rejeux. [9B.2](build-graphe-10d/concordance-9b-2.json) · [9B.3](build-graphe-10d/concordance-9b-3.json) · [9B.4](build-graphe-10d/concordance-9b-4.json) · [10A](build-graphe-10d/concordance-10a.json) · [10B](build-graphe-10d/concordance-10b.json) · [10B-P](build-graphe-10d/concordance-10b-p.json) |
| 10C | Banc COL et rejeu scientifique de 21 exports de fixtures et 18 campagnes P2. [Fixtures](build-graphe-10d/fixtures-10c.log) · [Campagnes et fixtures](build-graphe-10d/concordance-10c.json) |
| Moteur et archives | 24 archives à croissance, 17 groupes événementiels et test natif de redistribution. [Archives](build-graphe-10d/concordance-archives.json) · [Événements](build-graphe-10d/event-native.log) · [Redistribution](build-graphe-10d/redistribution-native.log) |
| Frontend et contrat | 725 tests Vitest sur 57 fichiers, TypeScript du front et contrat strict. [Vitest](build-graphe-10d/vitest.log) · [TypeScript front](build-graphe-10d/frontend-tsc.log) · [Contrat](build-graphe-10d/contracts.log) |

Les deux dépassements historiques à 30,239 s et 34,657 s dans E simultané à α = 0,5 restent ouverts. Les preuves originales et l’échec de la garde P3 collective sont conservés. Le rejeu compare les sorties scientifiques hors temps de mesure. [Premier dépassement](build-graphe-10d/reference-10c/E-simultane-alpha-0.5-essai-hors-budget.json) · [Second dépassement](build-graphe-10d/reference-10c/E-simultane-alpha-0.5-indicateurs.json) · [Garde P3](build-graphe-10d/reference-10c/P3.log)

L’API retrouve les quatre TS2379 historiques dans `guiers-economy.ts`. Aux lignes 191, 205 et 213, les écritures départ, navigation et récupération fournissent `netId` de type `string | undefined`. À la ligne 217, le débarquement fournit `undefined` explicitement. `exactOptionalPropertyTypes` exige une chaîne dès que le champ est présent. [Journal strict de l’API](build-graphe-10d/api-strict.log)

## Reproduction

Depuis la racine, utiliser les outils locaux Node et MSVC Release ainsi que les sorties qualifiées 7A-FINAL, 7D.2-UI et 9B.2 à 10C. Les fichiers de preuve sont générés dans le répertoire de build ignoré par Git.

```powershell
$out = 'build-graphe-10d'
$node = (Resolve-Path 'build-guiers-tools/node.exe').Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-selection-fixtures guiers-redistribution-tests event-native-tests
& "$out/runner/guiers-selection-fixtures.exe"
& $node scripts/guiers/verify-10d.mjs $out fixtures
& $node scripts/guiers/verify-10d.mjs $out H
& $node scripts/guiers/verify-10d.mjs $out ANT3
& scripts/guiers/measure-10a-memory.ps1 $out -Increment 10d
& $node scripts/guiers/carte-9b-2.mjs $out --10d
& $node scripts/guiers/verify-carte-9b-4.mjs $out --10d
& $node scripts/guiers/verify-10c.mjs $out fixtures
foreach ($version in @('9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p', '10c')) {
    & $node scripts/guiers/replay-9b-4-history.mjs $out $version
}
$reference = New-Item -ItemType Directory -Force "$out/reference-10c"
$preuves = @('lac/E-simultane-alpha-0.5-essai-hors-budget.json', 'lac/E-simultane-alpha-0.5-indicateurs.json',
    'lac/qualification-simultane.json', 'P3.log')
foreach ($preuve in $preuves) {
    Copy-Item -LiteralPath "build-graphe-10c/$preuve" -Destination $reference.FullName
}
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json"
& "$out/runner/guiers-redistribution-tests.exe"
& "$out/runner/event-native-tests.exe"
& $node web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-spatial-choice.ts
& $node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
& $node web/node_modules/typescript/bin/tsc -p web/apps/frontend/tsconfig.json --noEmit --incremental false
Push-Location web/apps/frontend
& $node node_modules/vitest/vitest.mjs run --configLoader runner --maxWorkers 2 --no-cache
Pop-Location
```
