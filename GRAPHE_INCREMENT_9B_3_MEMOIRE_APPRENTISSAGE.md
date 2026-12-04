# Irritator · Graphe 9B.3 · Mémoire individuelle et apprentissage

L’apprentissage modifie les décisions dans un seul calendrier Parallel DEVS. Dans MEM8, P2 choisit A avec 12 kg espérés devant les 9 kg de B. La pirogue ramène 4 kg, sa mémoire d’A passe à 8 kg et la décision suivante lance effectivement B. Sur H sans croissance, P2 passe de B–B–B en mode fixe à B–A–B à α = 0,5. P3 passe de A–A–A à A–Base–Base, avec assez d’argent pour refaire le cycle A. [Critères préalables](scripts/guiers/CRITERES_9B_3.md) · [Fixtures](build-graphe-9b-3/fixtures-9b-3/qualification.json) · [Campagnes H](build-graphe-9b-3/lac-9b-3/qualification.json) · [Carte hors ligne](build-graphe-9b-3/carte-9b-3.html)

## Audit et contrat

La branche locale `diffusion` part du commit `1fca9672acada1a416ecd27da06365492d9b62b3`, également pointé par la référence locale `origin/diffusion`. La composition reprend la navigation et les opérations de filet, les transferts 8C.2, les écritures 9A-N, la lecture stabilisée du compte et les alternatives conditionnelles 9B.2. L’empreinte de `core.hpp` reste `a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4`. [8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [9A-N](GRAPHE_INCREMENT_9A_N_ECONOMIE_NATIVE.md) · [9B.1](GRAPHE_INCREMENT_9B_1_DECISION_DEPART.md) · [9B.2](GRAPHE_INCREMENT_9B_2_CHOIX_SPATIAL.md)

Le champ optionnel `spatialChoice.knowledge` porte son propre `schemaVersion: 1`. L’absence du champ et le mode explicite `fixed` empruntent la composition 9B.2 et conservent son export historique. Le mode `adaptive` prend un coefficient fini α ∈ [0,1] et une estimation initiale documentée par couple `accountId` et identifiant de zone stable. Le planificateur réutilise les deux projections historiques. Le runner valide les identités, l’effort comparable et la complétude des cycles. L’ordre local A/B peut changer entre deux opportunités d’un compte. [Contrat](web/packages/contracts/guiers-spatial-choice.ts) · [Planificateur](web/apps/api/src/services/guiers-spatial-choice.ts) · [Validation native](web/engine/runner/guiers-mobility.cpp)

L’export adaptatif fournit l’état final de chaque mémoire, y compris les zones sans visite, la dernière quantité et sa date, le compteur et la provenance initiale. Chaque alternative indique la valeur effectivement lue, son origine déclarée ou apprise, les coûts prévus et le gain calculé. Chaque décision donne le solde, le motif et le choix. Chaque apprentissage indique le compte, la zone, le cycle, la date native, les micro-pas d’observation et d’écriture, les quantités avant et après, l’observation et l’erreur signée \(Q_{\mathrm{ramené}}-\widehat Q_{\mathrm{avant}}\).

## Composition native et causalité

À l’opportunité, la réponse de trésorerie demande la lecture des deux estimations. Les opérations natives de produit et de différence calculent le gain attendu sur chaque lecture, \((\widehat Q \times f_{\mathrm{vendue}})\times p - C_{\mathrm{prévu}}\). P2 transmet le poids lu au filtre, P3 transmet le gain publié. P0 et P1 conservent l’habitude et la distance comme règles de choix. Le seuil financier inclusif, l’autorisation, le matériel, l’ordre de départage A puis B et la priorité du maintien à la base à gain nul sous P3 restent ceux de 9B.2.

| Étape | Signal causal |
| --- | --- |
| Lecture | `value_memory` répond à la demande envoyée après la disponibilité du solde antérieur. |
| Classement | `event_operator` transmet la valeur lue ou son gain, `candidate_filter` ferme la cohorte et `candidate_select` émet une seule action. |
| Action | L’autorisation active les horloges de navigation du cycle choisi. Les alternatives annulées résolvent leurs attentes sans émettre de trajets, de transferts ou d’écritures. |
| Conséquence | Les quantités de récupération validées par 8C.2 et l’économie alimentent une somme par cycle. La publication de l’observation attend aussi le retour final et la dernière clôture économique du cycle. |
| Apprentissage | Le calcul natif produit \(\widehat Q_{\mathrm{après}}=(1-\alpha)\widehat Q_{\mathrm{avant}}+\alpha Q_{\mathrm{ramené}}\). Une mémoire écrit la valeur calculée et publie sa confirmation. Le solde terminal devient alors disponible pour la prochaine décision. |

La mémoire logique compte-zone est matérialisée par des cellules `value_memory` reliées le long des opportunités du compte. Une lecture propage les valeurs des deux zones aux cellules de l’opportunité suivante. La confirmation d’écriture remplace la valeur de la seule zone exploitée. Après un maintien à la base, le solde d’ouverture et les deux valeurs lues sont simplement reportés. L’ordonnancement précompilé apporte une taille linéaire dans le nombre de cycles potentiels et de relèves. Le collecteur vérifie les dates, les valeurs et l’unicité des confirmations. Les écritures qui commandent les lectures suivantes proviennent des atomes.

Les récupérations nulles déclenchent la même chaîne de complétude. À α = 0, la confirmation conserve exactement la valeur déclarée et compte l’expérience. À α = 1, elle écrit exactement la quantité ramenée. Les valeurs intermédiaires et traces natives utilisent binary64. Une campagne peut se terminer avant le retour final. Le runner adaptatif clôture alors les échéances effectuées avant l’horizon et exporte les opérations futures autorisées comme `pending` et le cycle comme `in-progress`. Les transferts de relèves déjà réalisées restent comptabilisés. La mémoire attend la clôture du cycle complet. [Composition du choix et de la mémoire](web/engine/runner/guiers-spatial-choice.hpp) · [Signal économique de complétude](web/engine/runner/guiers-economy-native.hpp)

## Qualification analytique

Le banc commence par MEM1, MEM2 et MEM8. Dans la petite fixture physique, la biomasse initiale synthétique d’A et d’une cellule voisine ainsi que leur conductance permettent un apport diffusif entre deux immersions identiques. Les valeurs d’entrée sont figées dans la fixture. Les transferts proviennent du profil QSS3 historique et valent 4 et 10 kg dans la tolérance de \(10^{-7}\) kg. Les densités du domaine H proviennent des données historiques.

| Cas | Résultat vérifié |
| --- | --- |
| MEM0 | P0 B, P1 A, P2 B et P3 A sur les deux occasions de référence. L’activation explicite du mode fixe reproduit les sorties du mode implicite. |
| MEM1 · MEM2 | 12 → 8 kg après 4 kg. Un deuxième retour de 10 kg en A porte l’estimation à 9 kg. |
| MEM3 · MEM4 | Une récupération nulle clôturée ramène 10 à 5 kg. Deux décisions de rester à la base laissent les mémoires à leur état initial. |
| MEM5 | Les deux bornes conservent respectivement 12 kg ou la valeur exacte du transfert. Le compteur vaut un dans les deux essais. |
| MEM6 · MEM7 | A est révisée. B conserve 9 kg et zéro observation. Sur A, le second compte garde ses 7 kg alors que le premier apprend. La variante P1 continue à choisir la zone la plus proche et apprend après chaque retour. |
| MEM8 | P2 lance A puis B. Le premier retour en A fait descendre sa prévision à 8 kg sous les 9 kg de B, que la pirogue peut financer. |
| MEM9 | La baisse du poids espéré, avec vente de la moitié du lot, fait passer le meilleur gain accessible sous zéro. P3 lance A puis reste à la base. |
| MEM10 | Deux relèves et un retrait produisent trois transferts et une seule observation au retour final. |
| MEM11 | La lecture et le classement précèdent les transferts et la mise à jour. Une permutation des étiquettes A/B laisse la mémoire attachée à la zone stable. |
| MEM12 | A est exploitée, fermée puis réouverte. La lecture à la réouverture utilise la première estimation apprise. |
| MEM13 | Le compteur reste nul après deux relèves et pendant le retour final, même avec l’intégralité des prises à bord. Un horizon égal à la date du retour valide déclenche une observation. |
| MEM14 | Une durée d’immersion modifiée pour la même zone et le même compte est rejetée. |

L’oracle recalcule la trésorerie, les candidats, les quantités par cycle et la mise à jour à partir des mouvements et des transferts observés. Il contrôle les dates, les compteurs et la provenance. Le témoin statique rejoue uniquement les cycles attendus sur les mêmes cellules et filets. Les dates, trajectoires physiques, stocks et écritures concordent exactement. Ces témoins sont utilisés pour le contrôle des résultats et la politique native est exécutée dans le premier run. [Vérificateur](scripts/guiers/verify-9b-3.mjs) · [MEM8 brut](build-graphe-9b-3/fixtures-9b-3/MEM8-natif.json) · [MEM13 brut](build-graphe-9b-3/fixtures-9b-3/MEM13-natif.json)

## Campagnes appariées sur H sans croissance

Le banc réutilise X1, G1/Z1 (A), G2/Z2 (B), 449 cellules et 679 interfaces sur sept jours. Les coûts et la physique sont appariés entre modes à opportunités identiques. Une pirogue dispose de trois occasions à J0,25, J2,25 et J4,25, avec 220 000 FCFA ou 20 000 FCFA. Deux pirogues disposent de deux occasions chacune, de 220 000 et 160 000 FCFA et de couples d’estimations différents (12/12,5 et 13/8 kg). Le prix est de 1 500 FCFA/kg, la part vendue de 75 %, le carburant à 1 000 FCFA/L et 0,22 L/km et les autres frais à 1 000 FCFA par trajet de sortie.

| Pirogues et conditions | Mode | Décisions par compte | Ramenés (kg) | Dépenses (FCFA) | Gain (FCFA) | Solde final (FCFA) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1, P2, solde suffisant | Fixe | B B B | 5,720 | 181 272,19 | −174 837,33 | 45 162,67 |
| 1, P2, solde suffisant | α = 0,5 | B A B | 4,366 | 132 712,05 | −127 800,74 | 92 199,26 |
| 1, P3, solde suffisant | Fixe | A A A | 1,421 | 35 591,78 | −33 992,84 | 186 007,16 |
| 1, P3, solde suffisant | α = 0,5 | A Base Base | 0,490 | 11 863,93 | −11 313,11 | 208 686,89 |
| 1, P2 et P3, solde contraint | Fixe ou α = 0,5 | A Base Base | 0,490 | 11 863,93 | −11 313,11 | 8 686,89 |
| 2, P2 | Fixe | B B / A A | 4,827 | 144 575,98 | −139 145,58 | 240 854,42 |
| 2, P2 | α = 0,5 | B A / A B | 4,827 | 144 575,98 | −139 145,58 | 240 854,42 |
| 2, P3 | Fixe | A A / A A | 1,853 | 47 455,71 | −45 370,93 | 334 629,07 |
| 2, P3 | α = 0,5 | A Base / A Base | 0,959 | 23 727,85 | −22 648,92 | 357 351,08 |

Pour P2 sur une pirogue, le premier cycle B ramène 1,963 kg et l’estimation de B passe de 12,5 à 7,231 kg. Le cycle A ramène ensuite 0,490 kg et révise A de 12 à 6,245 kg. Le troisième cycle revient en B. L’effort passe de 0/144 à 48/96 km·h en Z1/Z2. Pour P3, le gain anticipé de la zone A passe de 1 636,07 à −4 838,52 FCFA après le premier retour. À J2,25 le compte dispose encore de 208 686,89 FCFA, et les deux gains espérés sont négatifs. B reste à 12,5 kg déclarés et l’arrêt de la pêche empêche une nouvelle observation. Avec le solde contraint, la trésorerie de 8 686,89 FCFA après le premier retour est inférieure au coût prévu de chaque cycle.

À solde suffisant, α = 0 reproduit exactement les décisions, les estimations de classement, les trajectoires et les comptes du mode fixe. α = 1 donne les mêmes suites de choix que α = 0,5 dans ces deux essais, avec des estimations différentes. Le retrait temporaire de l’autorisation sur Z1 entraîne A–Base–A et conserve l’estimation de 6,245 kg pendant la fermeture. Le bilan de masse étendue présente un résidu maximal de \(1,37\times10^{-12}\) kg sur les 17 essais. Les bilans détaillés contiennent les séries de biomasse libre, l’effort par zone et par cellule, les ventes, les erreurs, les refus et les soldes. L’erreur absolue moyenne porte sur les seuls cycles achevés de chaque compte. La sélection conditionne l’échantillon des expériences. [Résultats H](build-graphe-9b-3/lac-9b-3/qualification.json) · [P2 adaptatif](build-graphe-9b-3/lac-9b-3/1-suffisant-P2-alpha-0,5-bilan.json) · [P3 adaptatif](build-graphe-9b-3/lac-9b-3/1-suffisant-P3-alpha-0,5-bilan.json) · [Fermeture](build-graphe-9b-3/lac-9b-3/fermeture-temporaire-bilan.json)

## Restitution et performances

La carte HTML conserve le lac, la base et les deux zones candidates. Le mode Pêcheur présente l’espéré, le ramené et la nouvelle estimation dans la zone, puis la prochaine décision et son motif. Le mode Scientifique donne la formule, les quantités non arrondies, les dates et micro-pas ainsi qu’une courbe par zone et par compte. La carte et ses données fonctionnent hors ligne. [Carte](build-graphe-9b-3/carte-9b-3.html) · [Graphique P2](build-graphe-9b-3/estimations-P2.png) · [Graphique P3](build-graphe-9b-3/estimations-P3.png) · [Contrôle Chrome](build-graphe-9b-3/carte-test.log)

| Pirogues / occasions appariées | Mode | Construction (ms) | Initialisation (ms) | Coordinateur (ms) | Collecte (ms) | Modèles de mémoire | Micro-pas max. |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 / 3 · P2, solde suffisant | Fixe | 11,2 | 8 619,5 | 42,3 | 40,8 | 0 | 17 |
| 1 / 3 · P2, solde suffisant | α = 0,5 | 7,8 | 8 411,3 | 42,9 | 29,9 | 60 | 21 |
| 1 / 3 · P3, solde suffisant | Fixe | 13,5 | 5 989,9 | 21,5 | 18,6 | 0 | 19 |
| 1 / 3 · P3, solde suffisant | α = 0,5 | 12,4 | 8 407,3 | 19,7 | 15,4 | 60 | 22 |
| 2 / 4 · P2 | Fixe | 18,8 | 18 436,5 | 64,5 | 43,0 | 0 | 17 |
| 2 / 4 · P2 | α = 0,5 | 12,2 | 16 136,4 | 87,4 | 37,8 | 80 | 21 |

Les temps MSVC Release incluent la charge variable de la recette locale. L’initialisation domine. Les valeurs de construction incluent le chargement et les couplages, celles du coordinateur cumulent les appels à `run`, et celles de collecte cumulent les observations et contrôles. Les plafonds de 500 000 pas écologiques, 2 000 micro-pas par date et un million de valeurs observées s’appliquent. Les essais H atteignent au plus 23 micro-pas à une même date. [Mesures complètes](build-graphe-9b-3/lac-9b-3/qualification.json)

## Limites et suite scientifique

Chaque compte conserve deux zones candidates stables. Pour une zone donnée, le runner exige la réutilisation du même filet physique, dont les portions, longueurs et coefficients de capturabilité sont constants, avec le même nombre de relèves et les mêmes dates relatives à la pose à l’arrondi calendaire près. L’effort associé à une mémoire garde ainsi la même signification. Les trajets peuvent varier. La normalisation par l’effort, le traitement des fermetures imprévues, l’exploration et la calibration des hypothèses relèvent de travaux ultérieurs. α = 0,5 est un réglage expérimental.

| Composante | Contenu en 9B.3 |
| --- | --- |
| Environnement simulé | Populations libres, diffusion, accès, navires, filets, transferts et comptes. |
| Observation accessible | Poids réellement débarqué dans le cycle choisi et trésorerie stabilisée. |
| Mémoire | Historique élémentaire du compte et de la zone, quantité observée, date, compteur et provenance. |
| Estimation | Une anticipation scalaire du poids rapporté par cycle comparable. |
| Décision | Application de P0–P3 aux alternatives admissibles avec les informations disponibles à la date. |
| Action | Exécution de l’unique cycle autorisé ou maintien à la base. |
| Conséquence observée | Quantité du cycle achevé et compte résultant, disponibles pour la suite. |

La mémoire est une représentation individuelle élémentaire en vue de T*. A*c, B* et A** restent à formaliser. L’étude suivante pourra examiner comment une représentation interne sert à anticiper les conséquences de plusieurs programmes candidats dans des simulations internes.

## Non-régressions

| Vérification | Preuve |
| --- | --- |
| 9A | ECO0–ECO15, variantes et 37 cas physiques. [Journal](build-graphe-9b-3/replay-9a.log) |
| 9A-N | EN0–EN15 et 14 programmes H appariés jusqu’à 90 jours. [Qualification](build-graphe-9b-3/qualification-native.json) |
| 9B.1 | DF0–DF15 et onze campagnes historiques. [Journal](build-graphe-9b-3/replay-9b-1.log) |
| 9B.2 | 33 exports historiques identiques sur décisions, émissions, séries physiques, transferts et registre. [Concordance](build-graphe-9b-3/concordance-9b-2.json) |
| 8C.2 et croissance | Fixtures des transferts et concordance des JSON/CSV des 24 archives 7D.2-UI. [Transferts](build-graphe-9b-3/replay-8c-2/qualification.json) · [Archives](build-graphe-9b-3/concordance-archives-native.json) |
| Primitives et interface | Suites natives événementielles, 725 tests Vitest et contrôle TypeScript du front. [Primitives](build-graphe-9b-3/event-native.log) · [Vitest](build-graphe-9b-3/vitest.log) · [TypeScript front](build-graphe-9b-3/frontend-tsc.log) |

Le témoin statique de dix pirogues 9B.1 a dépassé les 90 s du lanceur. Une copie locale du banc laisse le processus terminer avec les mêmes assertions, le même exécutable et les plafonds natifs historiques. [Lanceur local](build-graphe-9b-3/replay-9b-1-local.mjs) · [Premier délai dépassé](build-graphe-9b-3/replay-9b-1-premier-essai.log)

### Diagnostics stricts du registre 9A

La compilation isolée des contrats passe avec `strict`, `exactOptionalPropertyTypes` et `noUncheckedIndexedAccess`. La compilation habituelle de l’API conserve exactement les quatre diagnostics TS2379 ci-dessous et émet le JavaScript utilisé par le banc avec sa configuration existante. [Journal API](build-graphe-9b-3/api-strict.log) · [Registre 9A](web/packages/contracts/guiers-economy.ts)

| Ligne | Écriture | Incompatibilité |
| ---: | --- | --- |
| 191 | Départ | Le champ optionnel `netId` est fourni avec un type `string \| undefined`. |
| 205 | Navigation | Le champ optionnel `netId` est fourni avec un type `string \| undefined`. |
| 213 | Récupération | Le champ optionnel `netId` est fourni avec un type `string \| undefined`. |
| 217 | Débarquement | Le champ optionnel `netId` est fourni avec la valeur explicite `undefined`. |

## Reproduction

Depuis la racine, réutiliser la bibliothèque MSVC Release 7A-FINAL et les dépendances locales de `web`. Le dossier de preuves est local et ignoré par Git.

```powershell
$out = 'build-graphe-9b-3'
$node = (Resolve-Path build-guiers-tools/node.exe).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
New-Item -ItemType Directory -Force -Path $out | Out-Null
if (-not (Test-Path "$out/node_modules")) {
    New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
}
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-departure-fixtures guiers-economy-fixtures guiers-probe event-native-tests
& $node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
& $node web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-departure.ts web/packages/contracts/guiers-economy-native.ts web/packages/contracts/guiers-spatial-choice.ts
& $node web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-economy-trace.ts
& $node scripts/guiers/verify-9b-3.mjs $out
& $node scripts/guiers/carte-9b-2.mjs $out --learning
& $node scripts/guiers/verify-carte-9b-3.mjs $out
```

L’option `--fixtures-only` exécute les cas analytiques. Les commandes de rejeu 9B.2 s’appliquent avec ce même dossier de sortie. Le contrôle de concordance compare les exports après le rejeu 9B.2 aux preuves déjà présentes dans `build-graphe-9b-2/`. [Commandes des rejeux](GRAPHE_INCREMENT_9B_2_CHOIX_SPATIAL.md#reproduction) · [Comparateur](build-graphe-9b-3/compare-9b-2.mjs)

