# Irritator · Graphe 9B.4 · Anticipation par simulation imbriquée

**Décision A-S.** Le décideur de Guiers initialise trois simulations candidates distinctes pendant une opportunité de pêche, compare leurs résultats, puis publie un seul choix dans le calendrier physique. La décision active le premier cycle du programme choisi. L’opportunité suivante réévalue les programmes avec la trésorerie clôturée et, en mode adaptatif, la mémoire révisée. [Critères préalables](scripts/guiers/CRITERES_9B_4.md) · [Résultats des fixtures](build-graphe-9b-4/fixtures-9b-4/qualification.json)

## Audit des travaux antérieurs

Le travail part de `4689626a75b6b052373f4a0c1670828eaabd8ce2`, identique dans les références locales `diffusion`, `origin/diffusion` et `avant-anticipation`. La branche `before-outcome` est à `2c68525a` (7D.2-UI). Les branches `nested-simulation` et `origin/nested-simulation` se terminent à `d7d28a8610933dda4f62b18bdd02ad29a470b3d5`. Cette lignée distincte implémente un plan d’expérience, son exécution et sa restitution dans l’éditeur et dans Julia. Les commits `2c1540e7`, `7e42ba39` et `366fc657` documentent les étapes de génération, d’exécution et d’analyse. Les fichiers `lib/include/irritator/experiment-plan.hpp`, `lib/src/experiment-runner.cpp` et `lib/test/integration-experiment-pipeline.cpp` y sont présents. Le plan et l’analyse factorielle sont réutilisables pour des campagnes hors ligne. [Journal d’audit](build-graphe-9b-4/audit-tstar.log)

| Mécanisme | Preuve disponible et réutilisation |
| --- | --- |
| A*c et B* sur Schaefer | Le modèle couplé `SchaeferPlant` publie les états demandés. Le couplé `ObserverDecision` transmet les conditions initiales, attend les résultats identifiés, calcule ΔC et applique une action à A*c. Le test 8F vérifie la chronologie des sacs et l’effet physique de l’action. 8N compare des représentations internes selon des erreurs mesurées. [8F](reports/bstar-generic-components-test-8F.md) · [8N](reports/bstar-generic-components-test-8N.md) |
| Simulation imbriquée | `9d37d774` ajoute un test de wrapper et appartient à `diffusion`. Le code actuel clone le petit prototype dans un coordinateur indépendant par scénario et isole les budgets d’exécution. Les jalons 8H–8O couvrent plans dynamiques, résultats par scénario, trajectoires et erreurs. 9B.4 appelle le même atome natif en mode complet `collect_only` avec un plan factoriel de trois modalités et des entrées à cardinalité un. [Moteur](lib/src/embedded-simulation.cpp) · [Plan Schaefer](web/examples/tstar-schaefer-dynamic-plan-v3.json) · [Sécurité d’exécution](web/examples/tstar-schaefer-execution-safety-v3.json) · [Trajectoires 8O](reports/bstar-generic-components-test-8O.md) |
| Agrégation et score | `embedded_model_observation::compute_result` fournit min, max et dernière valeur sur une série observée. Les critères historiques du wrapper comprennent aussi des mécanismes de normalisation et de sélection simple ou pondérée. Dans la composition Schaefer 8F, le score causal ΔC et le classement relèvent des opérateurs de B*. À Guiers, le wrapper collecte les dernières valeurs des prélèvements et des stocks de chaque cycle. B* agrège ces conséquences, applique les restrictions et sélectionne selon P2 ou P3. [Observations et optimisation](lib/src/embedded-simulation.cpp) · [Score ΔC et admissibilité](reports/bstar-generic-components-test-8F.md) |
| Socio-écosystème spatial | 9B.1 lit le solde natif avant de décider d’un départ. 9B.2 prépare les deux cycles spatiaux et conserve les portes exclusives. 9B.3 ajoute la mémoire par compte et zone, actualisée après le dernier retour à quai. Les données historiques fournissent les échéances, itinéraires, coûts, contraintes et observations réelles. [9B.1](GRAPHE_INCREMENT_9B_1_DECISION_DEPART.md) · [9B.2](GRAPHE_INCREMENT_9B_2_CHOIX_SPATIAL.md) · [9B.3](GRAPHE_INCREMENT_9B_3_MEMOIRE_APPRENTISSAGE.md) |

Le [plan expérimental](docs/PLAN_EXPERIMENTAL.md) décrit aussi la comparaison systématique de plusieurs perceptions spatiales et plusieurs modèles prospectifs. La preuve présente un seul modèle agrégé de deux zones, un niveau d’imbrication et trois programmes répétés. Schaefer fournit une référence pour les transactions et la causalité. Sa dynamique continue, sa représentation de l’effort et ses critères de stock couvrent une autre question expérimentale.

L’intégrale de capture est un état cumulatif produit et observé dans le prospectif Schaefer. Le banc d’origine a aussi exercé un intégrateur QSS1 à débit imposé. Les critères natifs courants de `diffusion` se limitent aux extrema et à la valeur terminale. Le commit `6c58b172` fournit une autre implémentation historique de la moyenne temporelle, avec des tests dans `test/dama.cpp`. La somme de prélèvements discrets à Guiers suffit d’après le modèle retenu. [Banc historique](reports/nested-test-2.md#6-observations-critères-optimisation-et-intégrale) · [Composants Schaefer](web/examples/decision-feedback-schaefer-v3.json)

## Répartition des responsabilités

La formalisation conserve $T=(A,B,A_b^*)$, $T'=(T,C,T^*)$ et $T^*=(A_c^*,B^*,A^{**})$.

- **A*c** est le couplage physique 8C.2 et économique 9A-N. Il contient le calendrier, les cellules, la diffusion, la navigation, les filets, les captures et les comptes.
- **B\*** lit les soldes, les estimations déclarées ou apprises, les itinéraires et les restrictions connues. Il prépare le plan et les paramètres, ordonne l’initialisation, lance le wrapper, attend son signal de fin, interprète les résultats et sélectionne. Il publie la décision avec `simulation::send_value` au prochain micro-pas de la même date. Les portes natives de 9B.2 arment le cycle retenu. Les transferts effectivement ramenés alimentent la mémoire 9B.3.
- **A\*\*** instancie et exécute le prototype DEVS agrégé. Le wrapper possède un coordinateur, ses états, son calendrier et ses observateurs par scénario. Le registre de trésorerie anticipée de B* est une variable locale à chaque résultat. Il est initialisé avec le compte lu et suit la chronologie des recettes et dépenses prévues.

Les étapes correspondent à 9B.4a pour le prototype et l’indépendance des instances, 9B.4b pour la lecture, les verdicts et la publication, et 9B.4c pour l’activation exclusive, le compte, le retour à quai et l’apprentissage. [Prototype et résultats natifs](web/engine/runner/guiers-anticipation.hpp) · [Séquence de décision](web/engine/runner/guiers-spatial-choice.hpp) · [Préparation et raccordement](web/engine/runner/guiers-mobility.cpp)

## Modèle expérimental et échéances

Pour chaque zone $z$, le stock interne initial est $S_{0,z}=\widehat Q_z/\eta_z$. $\widehat Q_z$ provient de l’estimation déclarée ou de la lecture de mémoire 9B.3. $\eta_z$ est fourni avec provenance par compte et zone, dans $]0,1]$. La configuration rejette η = 0. Un quotient non fini active le repli explicite. Les stocks sont des variables synthétiques de représentation. Les seules variables lues dans A*c pour créer l’expérience sont le solde et, en mode adaptatif, la mémoire individuelle.

Pour le cycle $j$, $q_{j,z}=\mathbf{1}_{z=P}\eta_z S_{j-1,z}$ et $S_{j,z}=S_{j-1,z}-q_{j,z}$. Les coûts physiques anticipés sont préparés à partir des itinéraires et tarifs déclarés. La dynamique interne comprend deux stocks, avec le prélèvement pour seul flux. Le prototype utilise une mémoire par zone au début du cycle, des opérateurs de multiplication et de soustraction, puis transmet le stock restant à la mémoire lue au cycle suivant.

### Composition Parallel DEVS

Chaque atome suit $M=(X,S,Y,\delta_{int},\delta_{ext},\delta_{conf},\lambda,ta)$.

| Atome | Entrées (X), état (S) et sorties (Y) | Transitions et avance |
| --- | --- | --- |
| Constante de programme ou horloge | Programme à l’échéance 0, requête de lecture aux échéances 1 et 2 selon l’horizon. | `λ` émet à l’échéance préconfigurée. `δint` passive. |
| `value_memory` | Reçoit les écritures de stock et les commandes de lecture. L’état porte la quantité. La sortie retourne le stock courant. | `δext` applique les écritures puis traite les lectures. `δconf` retire la sortie publiée puis applique le nouveau sac. `λ` émet les réponses. (ta=0) avec une réponse en file, (∞) au repos. |
| `event_operator` | Reçoit les valeurs et identités des entrées. Calcule activation, fraction effective, prélèvement, stock restant ou somme des prélèvements. | `δext` joint les entrées puis prépare la sortie. `δconf` retire la publication précédente avant de traiter le sac entrant. `λ` émet la valeur calculée. (ta=0) avec une sortie en file, (∞) au repos. |
| `simulation_wrapper` | Reçoit les stocks du plan et les commandes d’initialisation et d’exécution. Conserve les instances, observations, résultats et statuts. | `δext` initialise ou exécute les simulations indépendantes. `λ` publie les résultats et l’événement de clôture. Les micro-pas du wrapper restent au jour de la demande pour un délai de publication nul. |

Les échéances internes 1 et 2 sont des numéros de cycle. Les micro-pas natifs ordonnent les transitions à chacune de ces échéances. Les quantités du cycle sont lues dans les observations terminales de ses atomes. Le pas d’échantillonnage de l’écologie sert aux séries physiques. Les dates physiques des sorties et retours demeurent celles du programme de navigation. Le coût informatique est mesuré par horloge monotone pendant la construction, les appels natifs et le traitement des résultats.

## Plan, admissibilité et choix

L’identifiant d’opportunité, le compte et le jour identifient la campagne. L’action et l’indice de scénario identifient l’expérience. Le manifeste fixe A, B et Base pour un cycle, puis A–A, B–B et Base–Base pour deux cycles. Les programmes mixtes restent hors du périmètre expérimental. Pour l’horizon 2, la seconde activité reprend la zone stable à l’opportunité suivante déjà déclarée du même compte. Si cette occasion manque, le dernier choix utilise un horizon effectif de 1, indiqué dans la trace.

Les dépenses prévues, carburant et autres frais, sont engagées au début du cycle. Le contrôle inclusif porte sur le solde d’ouverture, la dépense et le seuil minimal. La recette anticipée arrive à la clôture du cycle. Elle vaut le produit de la capture, de la fraction vendue et du prix. Cette convention prudente regroupe au retour final les ventes d’un cycle comportant des relèves. Le gain et le solde s’actualisent à chaque cycle. Les trajectoires d’un candidat inadmissible restent disponibles comme scénarios conditionnels. Les disponibilités et restrictions s’appliquent à chaque date préparée. B* classe les programmes admissibles par captures cumulées (P2) ou par gain cumulé (P3). P2 départage A, B puis Base à captures égales. P3 place Base devant un gain nul et A devant B à gain positif égal.

Le budget par défaut est de 64 sacs natifs par candidat et de 192 par campagne. Les statuts d’instance et le nombre d’appels sont exportés. Un statut d’échec dans la cohorte déclenche Base avec motif et sans score pour le candidat en échec. Une erreur fatale du coordinateur interrompt le run avant publication. [Contrat d’entrée et de sortie](web/packages/contracts/guiers-spatial-choice.ts)

## Preuves natives

| Vérification | Résultat |
| --- | --- |
| ANT1–ANT3 | A produit 8 kg puis 1,6 kg, avec 2 kg puis 0,4 kg restants. B produit 6 kg puis 4,8 kg. À prix et dépenses identiques, P2 et P3 choisissent A à un cycle puis B à deux cycles. L’ordre Base–B–A reproduit les résultats de chaque programme de l’ordre A–B–Base. |
| ANT4–ANT6 | P3 choisit Base quand les gains de pêche sont négatifs. Les essais isolent le manque de fonds au premier ou au deuxième cycle, les recettes du premier cycle et une fermeture à chacun des deux cycles. |
| ANT7–ANT9 | Le signal de clôture précède la décision et les départs autorisés au même jour physique. Quand Base est retenue, les émissions, transferts et dépenses des sorties restent vides. Pour chaque essai, un témoin statique construit avec les seuls cycles attendus reproduit exactement les calendriers, les trajectoires physiques et écritures réelles. |
| ANT10–ANT12 | Après un écart d’anticipation, la mémoire emploie le retour effectif. Le choix suivant lit la mémoire révisée et le solde clôturé. Deux comptes à la même date choisissent chacun avec leurs propres stocks et états. |
| ANT13 | Avec un plafond d’un sac par candidat, la cohorte produit des états `budget-exceeded` et le décideur reste à la base. |

Dans ANT10–11, au jour physique 0,25, le solde est lu au micro-pas 2, la demande est préparée au 6, l’initialisation et l’exécution ont lieu aux 7 et 8, le wrapper clôt au 50 et la décision est publiée au 51. Les trois instances exécutent 12 sacs chacune. B prévoit 6 kg et la pirogue ramène 2,283906 kg. La mémoire de B passe à 4,141953 kg. Le jour 2,25, B* lit cette valeur et les 2 008,390568 FCFA du compte clôturé, puis décide A. [Trace ANT10–11](build-graphe-9b-4/fixtures-9b-4/ANT10-ANT11-bilan.json)

L’oracle fermé calcule $S_j=S_0(1-\eta)^j$ et $q_j=\eta S_{j-1}$ pour la zone exploitée. Les contrôles s’appliquent aux observations natives de chaque cycle, aux agrégats et au choix. Les témoins statiques comparent les conséquences physiques après l’essai. [Oracle et protocoles](scripts/guiers/verify-9b-4.mjs) · [ANT2 ordre permuté](build-graphe-9b-4/fixtures-9b-4/ANT2-natif.json) · [ANT10–11 mémoire et compte](build-graphe-9b-4/fixtures-9b-4/ANT10-ANT11-bilan.json) · [ANT13 repli](build-graphe-9b-4/fixtures-9b-4/ANT13-natif.json)

## Campagne H et restitution

Le banc reprend les deux programmes 9B.3 à une pirogue, P2, avec 220 000 FCFA au départ. Les opportunités, G1/Z1, G2/Z2, le SIG, l’écologie H sans croissance, les tarifs et l’effort par cycle sont appariés. Les valeurs de η sont 0,8 et 0,2 et le mode adaptatif conserve α = 0,5. Le protocole compare fixe, adaptatif, fixe anticipatif et adaptatif anticipatif pour les horizons 1 et 2. Les écarts comparent toujours le premier cycle du programme retenu et sa réalisation. Les preuves conservent l’effort par zone et cellule, les soldes, le gain et la série de biomasse libre. [Campagnes H](build-graphe-9b-4/lac-9b-4/qualification.json) · [Carte interactive hors ligne](build-graphe-9b-4/carte-9b-4.html)

| Décideur | Choix | Ramené (kg) | Dépenses (FCFA) | Gain (FCFA) | Erreur absolue moyenne (kg) |
| --- | --- | ---: | ---: | ---: | ---: |
| Fixe | B–B–B | 5,720 | 181 272 | −174 837 | 10,593 |
| Fixe et anticipation à 1 cycle | B–B–B | 5,720 | 181 272 | −174 837 | 10,593 |
| Fixe et anticipation à 2 cycles | B–B–B | 5,720 | 181 272 | −174 837 | 10,593 |
| Adaptatif | B–A–B | 4,366 | 132 712 | −127 801 | 9,122 |
| Adaptatif et anticipation à 1 cycle | B–A–B | 4,366 | 132 712 | −127 801 | 9,122 |
| Adaptatif et anticipation à 2 cycles | B–A–B | 4,366 | 132 712 | −127 801 | 9,122 |

Sur H, les trois modes fixes concentrent 144 km·h de filet en Z2. Les trois modes adaptatifs répartissent 48 km·h en Z1 et 96 en Z2. La biomasse libre passe de 3 493,759 kg à 3 488,039 kg (fixe) ou 3 489,394 kg (adaptatif). Le résidu maximal de masse étendue est de 1,37 × 10⁻¹² kg. L’horizon modifie les trajectoires évaluées dans cette campagne. Les décisions et l’effort observés dépendent ici du mode de connaissance. Le changement de classement sous l’effet de l’horizon est établi par ANT3. [Trajectoires](build-graphe-9b-4/trajectoires.png) · [Mémoire](build-graphe-9b-4/memoire.png) · [Biomasse libre](build-graphe-9b-4/biomasse.png) · [Contrôle Chrome hors ligne](build-graphe-9b-4/carte-test.log)

Les différences entre les horizons concernent le classement des programmes étudiés. Les paramètres synthétiques et la comparaison sur trois occasions suffisent à établir un mécanisme causal. L’estimation d’un avantage sur une saison, la calibration, l’extension à d’autres géométries, les programmes mixtes et les interactions d’une flotte restent des questions expérimentales.

## Performances

Chaque scénario à un cycle exécute huit sacs internes et chaque scénario à deux cycles, douze. Chaque campagne H anticipative exécute neuf expériences. Les temps ci-dessous sont mesurés en millisecondes par le runner MSVC Release pendant les rejeux locaux.

| Configuration | Construction du graphe complet | Initialisation du graphe complet | Construction A** | Sacs d’initialisation A** | Sacs d’exécution A** | Agrégation B* | Sélection B* | Total | Micro-pas max. par date physique |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixe | 19,62 | 19 471,63 | — | — | — | — | — | 19 666,14 | 17 |
| Fixe, 1 cycle | 19,71 | 18 697,72 | 0,861 | 0,305 | 0,158 | 0,0055 | 0,0002 | 18 886,72 | 47 |
| Fixe, 2 cycles | 24,54 | 17 464,16 | 1,561 | 0,434 | 0,535 | 0,0118 | 0,0003 | 17 660,75 | 56 |
| Adaptatif | 22,17 | 25 511,65 | — | — | — | — | — | 25 705,52 | 21 |
| Adaptatif, 1 cycle | 22,26 | 26 765,72 | 0,664 | 2,757 | 0,254 | 0,0060 | 0,0004 | 27 043,83 | 50 |
| Adaptatif, 2 cycles | 29,43 | 38 003,72 | 0,815 | 0,521 | 0,392 | 0,0102 | 0,0003 | 38 318,84 | 59 |

Le total dépend de la charge simultanée. La construction de A** est incluse dans celle du graphe. L’initialisation globale inclut l’allocation anticipée des petits enfants par le wrapper. Les sacs d’initialisation et d’exécution comptent le temps de `simulation::run` portant la commande correspondante. Ils comprennent le routage de ces sacs et regroupent les trois instances. Le moteur exporte le nombre d’appels et le statut de chacun des trois enfants. La durée par enfant et la préparation interne des images de résultat par le wrapper restent incluses dans cette mesure de cohorte. [Mesures brutes](build-graphe-9b-4/lac-9b-4/qualification.json)

Les plafonds physiques historiques de 500 000 pas écologiques, 2 000 micro-pas au même jour et un million de valeurs observées s’appliquent. Le total natif précède la sérialisation de la réponse.

## Non-régressions

| Qualification | Preuve |
| --- | --- |
| ANT0 et 9B.2 | 33 exports natifs concordants sur les décisions P0–P3, émissions, observations physiques, transferts et registre. [Concordance](build-graphe-9b-4/concordance-9b-2.json) |
| ANT0 et 9B.3 | 36 rejeux concordants, dont mémoires, modes fixe et adaptatif, états à retour incomplet et fermetures. La carte historique régénérée passe la recette Chrome hors ligne. [Concordance](build-graphe-9b-4/concordance-9b-3.json) · [Carte historique](build-graphe-9b-4/carte-historique-9b-3/test.log) |
| 8C.2 et croissance | Fixtures natives de transfert rejouées. Concordance des JSON et des CSV de 24 archives avec croissance, dont leurs empreintes et bilans. [Transferts](build-graphe-9b-4/replay-8c-2/qualification.json) · [Archives](build-graphe-9b-4/concordance-archives.json) |
| 9A | ECO0–ECO15 avec variantes et 37 cas physiques. [Journal](build-graphe-9b-4/replay-9a.log) |
| 9A-N | EN0–EN15 et 14 programmes H appariés. Le cas 90-ER3 dépasse les 90 s du lanceur puis passe avec un délai local de 240 s, le même exécutable et les mêmes assertions. [Qualification](build-graphe-9b-4/qualification-native.json) · [Premier rejeu](build-graphe-9b-4/replay-9a-n.log) · [Reprise](build-graphe-9b-4/replay-9a-n-local.log) |
| 9B.1 | DF0–DF15, variantes et onze campagnes. Le témoin à dix pirogues dépasse les 90 s du lanceur. La reprise à 240 s qualifie les deux cas à dix pirogues avec le même exécutable et les mêmes assertions. [Qualification](build-graphe-9b-4/qualification-9b-1.json) · [Premier rejeu](build-graphe-9b-4/replay-9b-1.log) · [Reprise](build-graphe-9b-4/replay-9b-1-local.log) |
| Primitives natives | 7 groupes historiques et 10 groupes de campagne passent. [Journal](build-graphe-9b-4/event-native.log) |
| Interface | Le contrôle TypeScript du front passe. La suite Vitest passe 716 tests au premier tour. Les reprises ciblées en valident sept autres. Les deux échecs persistants se reproduisent à l’identique dans une copie extraite de `4689626a`, avec les mêmes dépendances et contrôles. Le test de lecture à trois vitesses atteint 5 000 ms. Le test de réutilisation des scènes ne trouve pas le statut du gradient. [Suite initiale](build-graphe-9b-4/vitest.log) · [Deux tests isolés](build-graphe-9b-4/vitest-logistique-isole.log) · [Référence 9B.3](build-graphe-9b-4/vitest-reference.log) |

Les contrats concernés passent la compilation stricte avec `exactOptionalPropertyTypes` et `noUncheckedIndexedAccess`. La compilation habituelle de l’API émet les mêmes quatre TS2379 que 9B.3. Dans `guiers-economy.ts`, aux lignes 191, 205 et 213, l’objet contient un `netId` de type `string | undefined`. À la ligne 217, il contient explicitement `netId: undefined`. Le type de réservation attend une chaîne lorsque la propriété optionnelle est présente. [Contrat strict](build-graphe-9b-4/contracts.log) · [Diagnostics API](build-graphe-9b-4/api-strict.log)

## Reproduction

Reprendre la configuration MSVC de 9B.3 dans `build-graphe-9b-4/runner`, avec la bibliothèque 7A-FINAL. Les deux requêtes H de référence sont celles de `build-graphe-9b-3/lac-9b-3`. Les fichiers de référence nécessaires aux rejeux s’obtiennent à partir des qualifications des incréments précédents.

```powershell
$out = 'build-graphe-9b-4'
$node = 'build-guiers-tools/node.exe'
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-departure-fixtures guiers-economy-fixtures guiers-probe event-native-tests
& $node scripts/guiers/verify-9b-4.mjs $out
& $node scripts/guiers/carte-9b-2.mjs $out --anticipation
& $node scripts/guiers/verify-carte-9b-4.mjs $out
& $node scripts/guiers/replay-9b-4-history.mjs $out
```
