# IRRITATOR · Graphe 10C · Interactions entre acteurs réflexifs

Deux pêcheurs partagent le même lac et réévaluent leurs sorties à partir de leurs connaissances propres. Dans COL3, chacun rapporte moins de poissons en présence de l’autre. À programmes fixés, les écarts valent −0,033 kg et −0,084 kg. Sur H, un effet est aussi mesurable quand les deux pêcheurs occupent des zones différentes au même moment. [Critères préalables](scripts/guiers/CRITERES_10C.md) · [Témoins COL3](build-graphe-10c/temoins/COL3-appariement.json)

## Audit du contrat et responsabilités

Le travail part de `097d7b9b181f3392770b6fa3740913603ddcbed3` sur `diffusion`. Les parcours 8C.2, 9B.3, 9B.4, 10A, 10B et 10B-P servent respectivement de références pour les transferts, la mémoire, les cohortes, les modèles prospectifs, l’échange et la persistance. Les données natives d’une requête contiennent une flotte et un graphe écologique.

| Paramètre | Configuration historique | Configuration 10C |
| --- | --- | --- |
| Trésorerie initiale, tarifs, filets | Par pirogue et bénéficiaire natif | Contrat historique |
| P2 ou P3, estimations déclarées, seuil de départ, accessibilité | Par occasion | Contrat historique |
| Fraction η | Par compte et zone stable | Contrat historique |
| M1 ou M2, γ, reconstruction ou persistance, α | Globale | Surcharges facultatives par compte dans `spatialChoice.interactions` |
| Horizon demandé et ordre des programmes | Globaux | Contrat historique. Horizon effectif borné par les occasions restantes du compte. |
| Plafond enfant | Global | Un compte peut abaisser ce plafond pour un essai de repli. |

`spatialChoice.interactions: { schemaVersion: 1, accounts: [...] }` active le protocole 10C. Une entrée porte `accountId` et peut préciser `model`, `redistribution`, `prospectiveState` et `maxChildRunCalls`. M2 hérite de γ lorsque le plan global le définit. Depuis un plan M1, une surcharge M2 doit déclarer l’échange. Chaque compte garde son modèle et son mode de persistance pendant son calendrier. Le domaine utilise M1 ou M2 à connaissances déclarées, avec la correction observationnelle de 10B-P en mode persistant. Les traces donnent le modèle, la redistribution, le mode, α, η, les estimations, le seuil, le solde lu, la politique, les programmes et l’horizon réellement utilisés. Le compte, l’identifiant de l’occasion, le modèle et le nom du programme identifient le candidat. Le numéro de scénario est local à la cohorte. [Contrat](web/packages/contracts/guiers-spatial-choice.ts) · [Validation des plans](web/engine/runner/guiers-mobility.cpp)

| Responsabilité | Exécution |
| --- | --- |
| Déplacements, opérations de filet, prélèvements, stocks et transfert au bénéficiaire | Automates et modèles DEVS/QSS natifs d’A*c. Les prélèvements de plusieurs filets d’une cellule contribuent au même bilan. |
| Dépenses, ventes et confirmation du retour | Composition DEVS des comptes et des opérations 9A-N. |
| Évaluation des futurs | Un `simulation_wrapper` par occasion, avec ses enfants et ses stocks synthétiques propres. Les enfants n’imbriquent aucune autre prospective. |
| Lecture, propagation et correction des stocks courants, comparaison et préparation collective | Superviseur C++, avec mémoire indexée par compte et zone. Les publications passent par les portes DEVS natives. |

Chaque A** représente les seules activités envisagées par son pêcheur. L’autre pêcheur agit dans A*c. Ses activités futures, ses captures et ses connaissances n’entrent pas dans les cohortes voisines. Une observation faible peut être assimilée à une estimation plus basse sans que le pêcheur connaisse l’origine de l’écart. Les stocks synthétiques restent hors des bilans du lac. L’ensemble décisionnel B* combine des composants natifs et des fonctions du superviseur. [Superviseur](web/engine/runner/guiers-spatial-choice.hpp) · [Prospective](web/engine/runner/guiers-anticipation.hpp) · [Récupération](web/engine/runner/guiers-recovery.hpp) · [Économie](web/engine/runner/guiers-economy-native.hpp)

## Causalité à date commune

Le calendrier d’un compte chaîné attend la clôture économique du précédent cycle autorisé ou la confirmation de maintien à Base. À la date de l’occasion, le superviseur lit le solde et les deux estimations, prépare les simulations indépendantes, puis enregistre leurs verdicts. La lecture et les cohortes peuvent finir à des micro-pas différents. Une fois tous les verdicts de la date préparés, le superviseur programme les publications dans le même sac, dans l’ordre des identifiants de compte. Au sac suivant, les sélecteurs émettent les verdicts. Les portes autorisent les départs et annulent les alternatives. Les seules conséquences physiques et économiques des nouveaux départs suivent ces publications. Le protocole utilise les micro-pas de la date exacte.

Dans COL7 à J2,25, le compte P1 est à sa deuxième occasion et P2 à sa première. Les lectures se font aux micro-pas 3 et 2 et les préparations aux micro-pas 39 et 152. Les verdicts sortent ensemble au micro-pas 153 et les départs au micro-pas 156. COL8 inverse les comptes, les filets et l’ordre des candidats. Les comparaisons associent les choix, écritures et émissions à des identifiants stables et aux dates physiques. L’ordre de sérialisation, les identifiants générés par le moteur et les micro-pas des opérations indépendantes peuvent varier. [Trace COL7](build-graphe-10c/fixtures/COL7-natif.json) · [Trace COL8](build-graphe-10c/fixtures/COL8-natif.json)

## Fixtures et référence analytique

Dans COL1, la population de 20 kg occupe 2 km². Chaque filet de 1,2 km applique `β = 0,2 km/j` pendant un jour. Le coefficient de prélèvement de l’ODE vaut `k = β × longueur / aire = 0,12 j⁻¹`. Avec N filets, la biomasse suit `20 exp(−NkT)`. Le complément à 20 kg donne la capture cumulée, répartie analytiquement à parts égales entre filets. Les captures mesurées sont celles des transferts natifs identifiés par filet et bénéficiaire.

η et γ sont propres à la prospective. Le premier donne la fraction capturable par cycle et le second règle l’échange entre les stocks synthétiques.

| Filets | Capture analytique par filet | Transfert natif par filet | Écart maximal de stock | Écart maximal de débit |
| --- | ---: | ---: | ---: | ---: |
| 1 | 2,261591 kg | 2,261622 kg | 0,0000323 kg | 0,000162 kg/j |
| 2 | 2,133721 kg | 2,133756 kg | 0,0000689 kg | 0,000160 kg/j |

Les deux filets transfèrent exactement la même quantité sur le témoin symétrique. Le plus grand résidu étendu est de 3,6 × 10⁻¹⁵ kg. La fixture reprend le quantum 0,001 de la référence analytique 8C.2. Un essai préparatoire avec le quantum 0,01 du banc spatial a dépassé le seuil de débit. Les seuils de trajectoire, de transfert et de conservation restent ceux de 8C.2. [Oracle et séries](build-graphe-10c/fixtures/COL1-oracle.json)

| Cas | Vérification réalisée |
| --- | --- |
| COL0 | Concordance individuelle avec l’entrée 10B-P équivalente. |
| COL2–COL3 | Concordance en zones indépendantes. Effet négatif pour chaque pêcheur sur la ressource commune quand les programmes sont fixés. |
| COL4 | Le retour assimilé de P1 laisse les deux stocks de P2 identiques entre ses lectures. Le prélèvement apparaît dans A*c. |
| COL5–COL6 | Choix différents avec des estimations différentes. η individualisé, M1/M2, P2/P3, γ personnalisé et mélange reconstruction/persistance. |
| COL7–COL8 | Préparations d’ordres distincts, autorisation conjointe à même date et invariance des verdicts et des résultats par identifiant stable. |
| COL9 | Deux captures différentes alimentent deux corrections. Comparaison à α = 0 et retour nul valide à α = 1. |
| COL10 | Seuil financier inclusif pour P1 et refus pour P2. Une autre branche est fermée. Les branches refusées restent sans émission ni dépense. |
| COL11 | Avec un seul sac autorisé par enfant, P1 reçoit un repli `candidate-failed`. Ses stocks restent inchangés. La trajectoire de P2 concorde avec le témoin où P1 reste à Base par restriction. Une erreur du parent reste une erreur d’exécution globale. |
| COL12 | Les deux relèves transfèrent du poisson avant la coupure. Les cycles restent ouverts et ne déclenchent aucune correction ni aucun prélèvement interne. |
| COL13 | Reproduction des décisions, séries physiques, comptes et écritures sur deux exécutions. |

Les oracles indépendants contrôlent les scores, bilans, seuils d’admissibilité et transitions à 10⁻⁷ kg et FCFA. Les instantanés courants encadrant une cohorte persistante concordent exactement. Les témoins statiques de la suite choisie comparent à l’identique les séries physiques, émissions, transferts et écritures. [Banc](scripts/guiers/verify-10c.mjs) · [Journal des fixtures](build-graphe-10c/fixtures.log)

## Campagnes sur H

Le lac H conserve les populations, les arêtes, le quantum et la capturabilité de 10B-P. L’horizon physique est de sept jours, à croissance nulle. Les deux pirogues partent de la base expérimentale X1, avec la trésorerie historique de 220 000 FCFA chacune et trois occasions. P001 conserve G1 et G2. P002 utilise les trois premières portions de G1 et la géométrie historique G3. Le tronçon de G1 et G3 permettent des prélèvements communs en Z1 et Z2, avec des longueurs propres. Les cycles et trajets historiques vers les sites X2 et X4 restent la référence. Le calendrier de P001 est J0,25, J2,25 et J4,25. Le calendrier décalé de P002 commence six heures après celui de P001.

L’horizon demandé est de deux cycles, avec neuf programmes mixtes aux deux premières occasions et trois actions à la dernière. La série A rejoue les six variantes P2 de 10B-P à une pirogue. B compare M1 ou M2 pour les deux comptes. C associe M1 et M2. D change les estimations initiales de P002. E compare α = 0 à α = 0,5 à hypothèses initiales identiques. Les références statiques isolées conservent les mêmes états initiaux, les dates, les engins et la suite effectivement exécutée par chaque pêcheur. Les écarts des témoins mesurent l’effet de la coexistence à programme fixé. [Indicateurs et références décalés](build-graphe-10c/lac/qualification-decale.json)

| P2 décalé | Suites P001 / P002 | Poissons ramenés P001 / P002 | Effet ensemble moins seul P001 / P002 | Gain P001 / P002 |
| --- | --- | ---: | ---: | ---: |
| B · M1 | A–B–B / A–B–B | 4,308 / 2,191 kg | −0,046 / −0,075 kg | −127 865 / −130 247 FCFA |
| B · M2 | B–A–A / B–A–A | 2,898 / 1,601 kg | −0,026 / −0,049 kg | −80 891 / −82 351 FCFA |
| C · M1/M2 | A–B–B / B–A–A | 4,305 / 1,631 kg | −0,049 / −0,019 kg | −127 868 / −82 317 FCFA |
| D · Estimations différentes | B–A–A / B–A–A | 2,898 / 1,601 kg | −0,026 / −0,049 kg | −80 891 / −82 351 FCFA |

Dans C, les activités se superposent environ 2,10 jours dans des zones différentes. Les témoins montrent que partager le lac peut changer les captures même quand l’occupation simultanée d’une même zone est nulle. Sous D, les estimations de départ différentes produisent les mêmes choix que B M2 sur cet échantillon. Les pertes de biomasse libre, la capture, la révision des stocks internes et l’économie sont exportées séparément. Le bilan de flotte additionne les six indicateurs économiques de ses comptes. Un gain agrégé ne suffit pas à comparer les intérêts individuels. [Témoin C décalé](build-graphe-10c/temoins/C-decale-M1-M2-appariement.json)

À date commune, les séries B, C, D et E sous P2 conservent les suites de zones des calendriers décalés. Sous M1, les deux pêcheurs ont leurs filets à l’eau dans la même zone pendant trois jours cumulés. P001 rapporte 4,293 kg et P002 2,206 kg. L’effet du partage vaut environ −0,061 kg chacun. Sous M2, ils rapportent 2,887 et 1,612 kg, avec un effet d’environ −0,038 kg chacun. Les seuls effets H à programme fixé sont ceux calculés avec les témoins isolés de chaque calendrier. [Série B M1 simultanée](build-graphe-10c/lac/B-simultane-M1-indicateurs.json) · [Série B M2 simultanée](build-graphe-10c/lac/B-simultane-M2-indicateurs.json)

Dans la série E simultanée, α = 0,5 réduit les erreurs de prévision aux deuxième et troisième cycles pour les deux pêcheurs. Au dernier cycle, l’erreur absolue de P001 passe de 10,64 à 5,77 kg et celle de P002 de 10,79 à 5,58 kg. Les zones, les captures et les comptes restent identiques dans cette paire. [Comparaison E décalée](build-graphe-10c/lac/comparaison-assimilation-decale.json) · [Comparaison E simultanée](build-graphe-10c/lac/comparaison-assimilation-simultane.json)

## Coûts et portée de la qualification

Sur H, chaque exécution P2 à deux pirogues lance six cohortes et 42 enfants. M1/M1 utilise 552 sacs, M1/M2 606 et M2/M2 660, pour un plafond global de 2 688. Le maximum observé à une date est de 161 micro-pas sur le parent. Le graphe physique et de mobilité compte 8 033 modèles et 9 714 couplages. L’économie compte 28 881 modèles et 49 640 couplages. Le choix et son protocole comptent 137 modèles et 266 couplages. Les exports détaillent les messages, les transitions et les sacs parents. Dans B simultané, M1 compte 47 020 messages et 18 948 sacs parents. M2 en compte 41 687 et 16 864. La mesure de pic résident atteint 82,2 Mio sur les cinq passages instrumentés, sous le plafond de 1 Gio. [Mesures de mémoire](build-graphe-10c/memoire-processus.json)

E simultané avec α = 0,5 dépasse le plafond de 30 s lors de deux passages, à 30,24 et 34,66 s. Le passage instrumenté pour la mémoire mesure 29,58 s. Les deux dépassements se concentrent dans l’initialisation globale. Pour le plus long, celle-ci prend 34,54 s, la construction du graphe écologique 0,71 ms et la boucle de simulation 93 ms. Les résultats scientifiques des dix-huit essais H sous P2 sont disponibles, avec les deux dépassements et les mesures résidentes. Le budget temporel de la série simultanée reste dépassé et le passage à P3 sur H est suspendu. P3 est exercé dans la fixture de politique mixte. Les conclusions portent sur l’interaction en sept jours, sous les hypothèses expérimentales de H sans croissance. [Synthèse de budget](build-graphe-10c/lac/qualification-simultane.json) · [Premier dépassement](build-graphe-10c/lac/E-simultane-alpha-0.5-essai-hors-budget.json) · [Garde P3](build-graphe-10c/P3.log)

## Restitution hors ligne

La carte réutilise les modes Pêcheur et Scientifique. Elle associe chaque pirogue à sa base et à ses filets, indique les zones et les activités qui se chevauchent et compare les estimations, retours et dépenses. Le mode Scientifique ajoute les cohortes, les stocks internes et l’erreur de prévision. La biomasse libre d’A*c possède son propre graphique. La recette Chrome vérifie les deux modes à 390 et 1 040 px en mode hors ligne, avec zéro requête réseau. [Carte](build-graphe-10c/carte-10c.html) · [Journal de recette](build-graphe-10c/carte-test.log)

## Non-régression

| Contrôle | Résultat |
| --- | --- |
| 9B.2, 9B.3, 9B.4 et 10A | 33, 36, 20 et 55 exports rejoués sur le runner 10C. Concordance des événements, séries, choix et comptes. [9B.2](build-graphe-10c/concordance-9b-2.json) · [9B.3](build-graphe-10c/concordance-9b-3.json) · [9B.4](build-graphe-10c/concordance-9b-4.json) · [10A](build-graphe-10c/concordance-10a.json) |
| 10B et 10B-P | 44 exports 10B et 60 exports 10B-P rejoués, dont les douze campagnes H de 10B-P. Concordance hors chronométrage. [10B](build-graphe-10c/concordance-10b.json) · [10B-P](build-graphe-10c/concordance-10b-p.json) |
| Archives avec croissance | 24 archives vérifiées par concordance avec les sources natives et leurs CSV, sur leur profil historique. [Contrôle des archives](build-graphe-10c/concordance-archives.json) |
| Modèles événementiels et redistribution | Les 17 groupes natifs et le test natif de redistribution passent. [Événements](build-graphe-10c/event-native.log) · [Redistribution](build-graphe-10c/redistribution-native.log) |
| Frontend et contrats | 725 tests Vitest. Contrats TypeScript stricts et compilation du frontend réussis. [Vitest](build-graphe-10c/vitest.log) · [Contrats](build-graphe-10c/contracts.log) · [Frontend](build-graphe-10c/frontend-tsc.log) |

Le contrôle strict de l’API retrouve les quatre diagnostics historiques TS2379 dans `guiers-economy.ts`. Aux lignes 191, 205 et 213, une écriture transmet `netId` de type chaîne ou indéfini. La ligne 217 écrit explicitement `netId: undefined`. Ces valeurs ne respectent pas le type optionnel exact du registre. [Journal du contrôle API](build-graphe-10c/api-strict.log)

## Reproduction

Le protocole part des entrées et preuves locales de 10B-P et du runner Release lié au noyau historique. La commande `--reprendre` reprend les essais H qui disposent d’un bilan qualifié pour une requête identique. Les répertoires `fixtures`, `lac` et `temoins` sous `build-graphe-10c` contiennent les entrées, sorties natives, bilans et témoins. Le protocole est accessible dans le contrat natif du runner et via le banc expérimental. La carte autonome exploite les sorties qualifiées.

```powershell
$out = 'build-graphe-10c'
$node = (Resolve-Path 'build-guiers-tools/node.exe').Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-redistribution-tests event-native-tests
& $node scripts/guiers/verify-10c.mjs $out fixtures
& $node scripts/guiers/verify-10c.mjs $out decale
& $node scripts/guiers/verify-10c.mjs $out simultane
& scripts/guiers/measure-10a-memory.ps1 -Output $out -Increment 10c
$decale = Get-Content -Raw "$out/lac/qualification-decale.json" | ConvertFrom-Json
$simultane = Get-Content -Raw "$out/lac/qualification-simultane.json" | ConvertFrom-Json
if ($decale.budgetsRespected -and $simultane.budgetsRespected) {
    & $node scripts/guiers/verify-10c.mjs $out P3
}
& $node scripts/guiers/carte-9b-2.mjs $out --10c
& $node scripts/guiers/verify-carte-9b-4.mjs $out --10c
foreach ($version in @('9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p')) {
    & $node scripts/guiers/replay-9b-4-history.mjs $out $version
}
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json"
& "$out/runner/event-native-tests.exe"
& "$out/runner/guiers-redistribution-tests.exe"
```
