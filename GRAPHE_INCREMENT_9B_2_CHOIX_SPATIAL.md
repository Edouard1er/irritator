# Irritator · Graphe 9B.2 · Choix spatial de la pêche

Le banc natif qualifie quatre politiques de choix entre deux cycles autonomes précompilés et le maintien à la base. Sur H sans croissance, les quatre politiques ont été comparées à géographie et paramètres physiques appariés pour une, deux et cinq pirogues. L’argent disponible est lu pendant la simulation et seules les activités choisies alimentent le compte. [Critères préalables](scripts/guiers/CRITERES_9B_2.md) · [Carte hors ligne](build-graphe-9b-2/carte-9b-2.html)

## Audit et domaine

Le travail part de la branche `diffusion` au commit `ea0739feb86ce28c1608eb8b9ee25649c5ce681b`. La composition conserve la navigation par constantes et files, le HSM des filets, la récupération 8C.2 à la date native, la validation des réserves 8C-R et la chaîne économique 9A-N. Les critères 9B.1 continuent de s’appliquer à la décision binaire historique. Les sources du noyau, les paramètres biologiques, le graphe H, les surfaces et les conductances restent ceux du témoin. [Audit Git](build-graphe-9b-2/audit-final.json) · [9A](GRAPHE_INCREMENT_9A_ECONOMIE_PECHE.md) · [9A-N](GRAPHE_INCREMENT_9A_N_ECONOMIE_NATIVE.md) · [9B.1](GRAPHE_INCREMENT_9B_1_DECISION_DEPART.md) · [8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [8C-R](GRAPHE_INCREMENT_8C_R_EXPERIMENTATION_RESERVES.md)

Deux projections du même programme sont validées par le planificateur de pêche. Chaque alternative comprend les trajets aller-retour de pose, de relèves éventuelles et de retrait. Elle possède sa propre géométrie de filet, pour le même compte. Le choix porte sur le cycle entier. Deux opportunités successives du même compte sont séparées par la fin du plus long cycle précédent. Les identités, calendriers, bénéficiaires et retours à la base sont validés avant la simulation. Une fermeture de pêche connue peut rendre un seul cycle inadmissible. Les configurations contenant des fermetures de navigation restent soumises au contrôle préalable des projections par le planificateur historique. [Contrat spatial](web/packages/contracts/guiers-spatial-choice.ts) · [Préparation des programmes](web/apps/api/src/services/guiers-spatial-choice.ts) · [Fermeture temporaire](build-graphe-9b-2/lac-9b-2/fermeture-temporaire-bilan.json)

## Informations, économie et décision

Le couplé représente l’environnement réel simulé. Le décideur reçoit l’argent disponible, les disponibilités de la pirogue et du filet, l’autorisation, les distances et durées de navigation prévues. Les estimations de poids sont déclarées par pirogue, zone et opportunité, avec une provenance. Le prix anticipé et le prix réalisé prennent ici la même valeur configurée. Les biomasses et les captures futures restent dans le couplé physique. Le choix active le programme correspondant. Seuls les transferts constatés et les écritures effectuées entrent dans les conséquences et dans le solde transmis au prochain choix.

Les paramètres du banc sont l’argent disponible au départ, le prix de vente, le prix du carburant, la consommation par kilomètre ou par heure, les autres dépenses par trajet de sortie et la fraction vendue. Une consommation nulle couvre la pirogue non motorisée. Les dépenses prévues valent `(prix du carburant × consommation) × distance ou durée + autres dépenses`. Le financement reprend le test inclusif de 9B.1, `argent disponible ≥ dépenses prévues + réserve éventuelle`. Les frais sont facturés au départ de chaque trajet et le carburant aux fins de segment réalisées. La vente immédiate utilise la fraction réglée des poissons débarqués. L’argent obtenu vaut `kg vendus × prix du poisson`, le gain vaut `argent obtenu − dépenses` et l’argent restant vaut `argent initial + gain`. Les montants et estimations restent expérimentaux.

| Politique | Règle appliquée aux cycles admissibles |
| --- | --- |
| P0 · Habitude | Prend la zone habituelle si elle est admissible. Le maintien à la base s’applique sinon. |
| P1 · Proximité | Choisit le cycle avec le moins de kilomètres de navigation. |
| P2 · Poissons espérés | Choisit le plus grand poids déclaré, en kg sur le cycle complet. |
| P3 · Gain attendu | Compare `(kg espérés × part vendue) × prix anticipé − dépenses prévues` et le gain nul du maintien à la base. |

P1 et P2 restent à la base si la sélection est vide. Le départage est exact en binary64. A précède B à score égal. En P3, le maintien à la base précède les deux zones lorsqu’elles ont un gain nul. Cette règle et les quatre politiques sont des hypothèses de comportement.

## Composition Parallel DEVS et complétude

Le signal d’opportunité déclenche une lecture de `value_memory`. Quand le pêcheur a déjà choisi à une date précédente, un `event_operator` attend le solde terminal de l’une des deux branches ou le solde reporté après un maintien à la base. Chaque comparaison financière est un `event_operator` inclusif. Le filtre `candidate_filter` attend les deux candidats et émet les scores admissibles avec la cardinalité de clôture. P3 ajoute un candidat d’identité nulle à score nul. Le `candidate_select` attend les scores et leurs actions et publie une seule décision. Le maintien à la base est également l’action du sélecteur lorsque la cohorte est vide. [Composition native](web/engine/runner/guiers-spatial-choice.hpp)

Les signaux de la branche choisie autorisent les horloges de ses trajets et la chaîne de ses règlements. Les deux branches potentielles disposent de chaînes locales d’inventaire et de trésorerie. Elles débouchent sur les mêmes accumulateurs du compte. Le protocole émet une résolution pour chaque écriture attendue. Les opérations non retenues sont `cancelled`. Les opérations effectivement exécutées sont `realized` ou `realized-zero`. Une horloge interne conserve la date de contrôle de complétude, y compris lorsqu’une source physique manque. Les échéances des alternatives annulées peuvent faire avancer le coordinateur sans produire de trajet, de commande au filet ni d’écriture. L’espace alloué grandit avec les cycles candidats et les étapes prévues, indépendamment du nombre d’histoires possibles. [Exécution et contrôles](web/engine/runner/guiers-mobility.cpp) · [Protocole économique](web/engine/runner/guiers-economy-native.hpp)

## Qualification analytique

Vingt fixtures valides, un rejet structurel et la concordance de l’export synthétique sont vérifiés. L’oracle recalcule l’accessibilité et le classement à partir des déclarations, trajets et recettes des cycles antérieurs. Il reconstruit les comptes à partir des étapes des trajets et des transferts effectivement émis. Un témoin statique, composé après l’essai des seuls cycles attendus, contrôle les émissions, états écologiques, transferts, écritures et inventaires. L’égalité des tableaux natifs du témoin est exacte sur le banc. Les bilans indépendants sont vérifiés avec les tolérances inscrites avant les essais. [Vérificateur](scripts/guiers/verify-9b-2.mjs) · [Qualification analytique](build-graphe-9b-2/fixtures-9b-2/qualification.json)

| Cas | Résultat |
| --- | --- |
| A à 4 km, B à 16 km | Avec 3 kg espérés et 220 FCFA de dépenses prévues en A, 5 kg espérés et 820 FCFA en B, P0 et P2 choisissent B. P1 et P3 choisissent A. |
| Interdiction et matériel | Une interdiction de B fait rester P0 à la base si B est sa zone habituelle. P2 se reporte vers A. L’indisponibilité du filet écarte sa zone et celle de la pirogue peut bloquer les deux. |
| Financement et départage | A est finançable à 220 FCFA et refusée au flottant immédiatement inférieur. Une réserve de 1 FCFA suffit à l’écarter à ce solde. À égalité entre deux zones admissibles, P1, P2 et P3 choisissent A quand le gain P3 est positif. |
| Maintien à la base | Les gains nuls et négatifs déclenchent le maintien à la base sous P3. Le témoin retrouve les comptes initiaux et la physique sans effort. |
| Réalisé et prévu | P2 retient B sur 5 kg déclarés alors que le cycle ne ramène que 2,284 kg. Un essai horaire qualifie la pose, la relève et le retrait avec vente partielle. |
| Causalité et hétérogénéité | Un compte suit B, base, A. Un autre passe de 830 à 1 371,28 FCFA après le cycle A et sa vente. La seconde occasion peut alors financer B, qui coûte 820 FCFA. Deux pêcheurs avec des ressources et estimations distinctes sélectionnent A et B au même instant. |

## Expérience sur H sans croissance

Les alternatives utilisent la base X1, G1 en zone Z1 (A), G2 en zone Z2 (B), les 449 cellules et les 679 interfaces historiques. L’horizon est de sept jours. Le dispositif propose deux cycles par pirogue dans les groupes de une et deux pirogues, et un cycle par pirogue dans le groupe de cinq pour contenir le budget et le temps de construction du graphe. L’occasion unique à cinq pirogues conserve les mêmes conditions physiques et économiques que le premier cycle des groupes plus petits. Les quatre lois sont appariées au sein de chaque groupe. L’argent au départ varie de 130 000 à 8 000 FCFA selon la pirogue, avec 1 500 FCFA/kg, 1 000 FCFA/L, 0,22 L/km, 1 000 FCFA par trajet de sortie et 75 % du lot vendu. Les poids espérés du premier compte sont 12 kg en A et 12,5 kg en B. Les autres pirogues ont des estimations décalées. [Campagne et séries](build-graphe-9b-2/lac-9b-2/qualification.json)

Les décisions sont groupées par pirogue puis par date. L’effort est intégré sur les immersions effectives de filet. La biomasse libre de départ vaut 3 493,759 kg. Les preuves donnent aussi les ventes, les recettes, les dépenses par type, les soldes par compte, les distances par zone, l’effort par cellule et l’évolution échantillonnée de la biomasse.

| Pirogues et règle | Décisions | Distance (km) | Ramenés (kg) | Dépenses (FCFA) | Argent restant (FCFA) | Effort Z1 / Z2 (km·h) | Biomasse finale (kg) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 · P0 | B B | 531,13 | 3,865 | 120 848,12 | 13 499,71 | 0 / 96 | 3 489,894 |
| 1 · P1 | A A | 89,67 | 0,962 | 23 727,85 | 107 354,71 | 96 / 0 | 3 492,797 |
| 1 · P2 | B B | 531,13 | 3,865 | 120 848,12 | 13 499,71 | 0 / 96 | 3 489,894 |
| 1 · P3 | A A | 89,67 | 0,962 | 23 727,85 | 107 354,71 | 96 / 0 | 3 492,797 |
| 2 · P0 | B B A A | 620,80 | 4,827 | 144 575,98 | 60 854,42 | 96 / 96 | 3 488,932 |
| 2 · P1 | A A A A | 179,34 | 1,853 | 47 455,71 | 154 629,07 | 192 / 0 | 3 491,906 |
| 2 · P2 | B B B Base | 796,69 | 5,697 | 181 272,19 | 25 136,38 | 0 / 144 | 3 488,063 |
| 2 · P3 | A A A A | 179,34 | 1,853 | 47 455,71 | 154 629,07 | 192 / 0 | 3 491,906 |
| 5 · P0 | B A Base A Base | 355,24 | 2,922 | 84 151,92 | 187 134,86 | 96 / 48 | 3 490,838 |
| 5 · P1 | A A A A Base | 179,34 | 1,841 | 47 455,71 | 222 615,21 | 192 / 0 | 3 491,918 |
| 5 · P2 | B B A A Base | 620,80 | 4,811 | 144 575,98 | 128 836,63 | 96 / 96 | 3 488,948 |
| 5 · P3 | A A A A Base | 179,34 | 1,841 | 47 455,71 | 222 615,21 | 192 / 0 | 3 491,918 |

Pour une pirogue, le coût attendu d’un cycle est de 11 863,93 FCFA en A et de 60 424,06 FCFA en B. Le gain attendu du premier choix P3 est de 1 636,07 FCFA en A. Le retour de 0,490 kg donne 550,82 FCFA après vente partielle, soit un gain réalisé de −11 313,11 FCFA. La comparaison des politiques décrit cette configuration synthétique. Le plus grand résidu de masse étendue des douze essais est de 1,82 × 10⁻¹² kg. [Premier cycle P3](build-graphe-9b-2/lac-9b-2/1-P3-bilan.json)

La fermeture de Z2 jusqu’à J2 fait choisir A puis B sous P2, avec 2,452 kg ramenés sur les deux cycles. Le cas reproduit la trajectoire du programme statique apparié. [Fermeture et réouverture](build-graphe-9b-2/lac-9b-2/fermeture-temporaire-bilan.json)

## Performances

Mesures ponctuelles en MSVC Release et Node 24. La construction comprend le chargement de la configuration et le câblage natif. L’initialisation inclut les observateurs. L’exécution cumule les appels au coordinateur et la collecte couvre les relevés physiques et les contrôles de protocole. La sérialisation JSON se situe après le temps natif. Les nombres ci-dessous encadrent les quatre mesures de chaque groupe. [Mesures par campagne](build-graphe-9b-2/lac-9b-2/qualification.json)

| Pirogues / opportunités | Construction (ms) | Initialisation (ms) | Coordinateur (ms) | Collecte (ms) | Modèles de choix | Modèles économiques | Micro-pas max. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 / 2 | 4,8–5,8 | 1 578–1 942 | 6,7–9,5 | 5,8–8,3 | 44–46 | 9 631 | 19 |
| 2 / 4 | 8,6–9,4 | 11 855–14 663 | 28,5–42,4 | 12,4–30,7 | 87–91 | 19 261 | 19 |
| 5 / 5 | 10,8–16,2 | 21 255–25 606 | 33,8–76,4 | 13,5–19,3 | 106–111 | 24 101 | 18 |

La première recette H a révélé qu’il fallait réserver aussi un modèle par échéance économique conditionnelle potentielle dans le budget du runner. Après correction, les campagnes finales restent sous les plafonds historiques. L’écart entre le graphe du témoin et celui du choix provient surtout des réglages économiques de toutes les branches potentielles. L’initialisation reste le principal coût observé, comme en 9B.1. [Journal de qualification](build-graphe-9b-2/qualification-9b-2.log)

## Restitution et non-régressions

Le mode **Pêcheur** donne l’argent disponible au départ, les poissons ramenés et vendus, l’argent obtenu, les dépenses de carburant et les autres dépenses de sortie, le gain et l’argent restant. Le formulaire permet de modifier les prix et la consommation. Le mode **Scientifique** conserve les conventions de débarquement et de vente, les courbes, les flux détaillés et les transactions. La carte HTML locale présente les deux zones candidates, la décision par pirogue et date, les estimations et le résultat du cycle. Elle s’ouvre hors ligne et a été contrôlée à 390 et 1 040 pixels. L’exécution des expériences de choix passe par le banc natif. [Carte](build-graphe-9b-2/carte-9b-2.html) · [Contrôle Chrome](build-graphe-9b-2/carte-test.log)

| Rejeu | Résultat |
| --- | --- |
| 9A | ECO0 à ECO15, variantes et 37 traces physiques traitées. [Journal](build-graphe-9b-2/replay-9a.log) |
| 9A-N | EN0 à EN15 et 14 programmes H, dont les retraits et réouvertures et les programmes jusqu’à 90 jours. [Qualification](build-graphe-9b-2/qualification-native.json) |
| 9B.1 | DF0 à DF15 et variantes, onze campagnes H dont les programmes à dix pirogues. [Qualification](build-graphe-9b-2/qualification-9b-1.json) |
| 8C.2 et archives 7D.2-UI | Fixtures de transfert et 24 archives avec concordance JSON et CSV. [Transferts](build-graphe-9b-2/replay-8c-2/qualification.json) · [Archives](build-graphe-9b-2/concordance-archives-native.json) |
| Primitives et interface | `event-native` et 725 tests Vitest, contrôle TypeScript du front réussi. [Résultat natif](build-graphe-9b-2/event-native.log) · [Vitest](build-graphe-9b-2/vitest.log) |

Les contrats de choix et de départ compilent en mode strict avec `exactOptionalPropertyTypes`. La recette API utilise `--exactOptionalPropertyTypes false` en raison des quatre diagnostics TS2379 historiques du registre 9A. Le planificateur final reproduit à l’identique les requêtes des douze comparaisons sur H et du cas de fermeture. [Diagnostics stricts de l’API](build-graphe-9b-2/api-strict.log) · [Contrôle des requêtes](build-graphe-9b-2/controle-final.log)

## Suite scientifique

Le domaine porte sur des cycles indépendants précompilés, des disponibilités et fermetures connues et des paramètres synthétiques. La différence entre coût attendu et résultat réalisé, les distributions d’effort et les niveaux de trésorerie sont des variables d’expérience. La qualification des comportements et la calibration relèvent des observations de terrain. En 9B.3, la mémoire permettra d’actualiser les estimations à partir des conséquences observées. Les incréments 9B.4 et 10 pourront ensuite introduire le modèle interne et l’anticipation par simulation dans T*.

## Reproduction

Depuis la racine du dépôt, avec la chaîne MSVC et la bibliothèque historique 7A-FINAL. Les journaux et exports sont conservés dans `build-graphe-9b-2`.

```powershell
$out = 'build-graphe-9b-2'
$node24 = (Resolve-Path build-guiers-tools/node.exe).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
New-Item -ItemType Directory -Force -Path $out | Out-Null
if (-not (Test-Path "$out/node_modules")) {
    New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
}
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-departure-fixtures guiers-economy-fixtures guiers-probe event-native-tests
& $node24 web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --exactOptionalPropertyTypes false --outDir "$out/api"
& $node24 web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-departure.ts web/packages/contracts/guiers-economy-native.ts web/packages/contracts/guiers-spatial-choice.ts
& $node24 web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-economy-trace.ts
& $node24 scripts/guiers/verify-9b-2.mjs $out
& $node24 scripts/guiers/carte-9b-2.mjs $out
& $node24 scripts/guiers/verify-9b-1.mjs $out
& $node24 scripts/guiers/verify-9a-n.mjs $out
& $node24 scripts/guiers/verify-9a.mjs $out
& $node24 scripts/guiers/verify_experiment_8c_2.mjs "$out/runner/irritator-runner.exe" "$out/replay-8c-2"
& $node24 scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives-native.json"
ctest --test-dir "$out/runner" -R '^event-native$' --output-on-failure
Push-Location web/apps/frontend
& $node24 node_modules/typescript/bin/tsc --noEmit --incremental false
& $node24 node_modules/vitest/vitest.mjs run --configLoader runner --cache=false --maxWorkers 2
Pop-Location
```
