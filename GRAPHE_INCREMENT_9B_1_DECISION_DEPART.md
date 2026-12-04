# Irritator · Graphe 9B.1 · Décision native de départ

**Décision A-D.** Les primitives Parallel DEVS existantes qualifient une boucle native sur un ensemble fini de cycles de pêche précompilés. Le compte causal déclenche une décision qui active ou annule effectivement les activités 8C.2. Le domaine physique qualifié couvre une, deux, cinq et dix pirogues sur H sans croissance. [Qualification 9B.1](build-graphe-9b-1/qualification-9b-1.json)

## Audit initial

La branche `diffusion`, le HEAD et la référence locale `origin/diffusion` pointaient sur `38a7373c4d144e162cc8329f04cb86bb5b453d95`. L’index et la copie de travail étaient propres. Le connecteur GitHub a confirmé le même commit sur la branche distante après l’échec de Git par HTTPS dans le terminal isolé. Les essais utilisent Node 24.22.3 et le runner MSVC Release lié à la bibliothèque de 7A-FINAL. [Audit](build-graphe-9b-1/audit-initial.json)

8A compile les dates de départ et les délais des segments. En 8B, l’arrivée déclenche la transition du filet dans `hsm_wrapper`. Les états du filet gouvernent l’effort et les prélèvements. 8C.2 transforme une relève ou un retrait accepté en demande de lecture datée du cumul QSS3, agrège les portions et débite une seule fois la différence au filet. 8B-R et 8C-R contrôlent l’accès, les horaires et les retraits. 9A.1 valorise les événements effectivement observés. 9A-N compile les identités et l’ordre des écritures attendues, joint les valeurs natives aux confirmations et vérifie la fermeture par compte. [8A](GRAPHE_INCREMENT_8A_MOBILITE.md) · [8B](GRAPHE_INCREMENT_8B_ACTIVITES_PECHE.md) · [8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [8C-R](GRAPHE_INCREMENT_8C_R_EXPERIMENTATION_RESERVES.md) · [9A.1](GRAPHE_INCREMENT_9A_ECONOMIE_PECHE.md) · [9A-N](GRAPHE_INCREMENT_9A_N_ECONOMIE_NATIVE.md)

La lecture des sources et tests a confirmé que `value_memory` applique les écritures avant les lectures d’un même sac, que `event_operator` joint ses entrées par clé et propose la comparaison inclusive, et que `candidate_filter` émet séparément la valeur admise et le refus après clôture du groupe de candidats. `event_tag` conserve son rôle historique sur les transferts. `counter` reçoit les confirmations et alimente les cumuls. `event_calendar` sait déclencher des échéances identifiées, y compris simultanées. Ici les dates et les raccordements sont finis et connus, ce qui permet d’utiliser des constantes datées. Le HSM en place continue de gouverner le filet. [Primitives et transitions](lib/src/event.cpp) · [Tests des primitives](web/engine/runner/event-native-tests.cpp) · [Tests du calendrier](web/engine/runner/temporal-native-tests.hpp)

## Politique et domaine de la composition

Une opportunité physique commande un cycle autonome sur un filet associé à une pirogue. Il regroupe les trajets historiques de pose, de relève éventuelle et de retrait, chacun de retour à la base. La date de décision est le premier départ potentiel. Les autres départs du cycle gardent leurs dates préparées. Le cycle est engagé dans son ensemble lorsque le départ est autorisé. Les cycles d’un même compte sont séparés dans le temps physique. Le contrat et le runner rejettent un programme incomplet, un retrait dépendant d’une autre opportunité ou un chevauchement. Le planificateur 8C.2 valide le programme potentiel et ses restrictions avant sa transmission au runner. Dans le banc analytique, les disponibilités et l’admissibilité institutionnelle peuvent être variées explicitement. [Contrat version 1](web/packages/contracts/guiers-departure.ts) · [Construction dans le runner](web/engine/runner/guiers-mobility.cpp)

La politique financière exige $S \geq \widehat C + S_{min}$, en plus des conditions matérielles et institutionnelles. La politique historique applique ces conditions avec une admissibilité financière sans effet sur le départ. Le coût prospectif est $\widehat C=(p\,r)\,m+f$, où $m$ est la distance en km ou la durée de navigation en heures, selon le taux $r$ choisi. Le cas non motorisé impose un taux nul. Les frais prospectifs couvrent les trajets du cycle. Les variables numériques utilisent le format binary64 et le parenthésage indiqué, avec arrondi à chaque opération et comparateur natif inclusif. La comparaison n’utilise aucune tolérance. Les tolérances historiques s’appliquent aux bilans d’inventaire et à la comptabilité, où des ordres de calcul distincts peuvent entraîner un écart de quelques ulps.

Les paramètres prospectifs portent leur provenance et le plan potentiel détermine les longueurs et durées. Le décideur reçoit une réponse de trésorerie, la disponibilité déclarée pour le cycle et les conditions d’admission vérifiées à la préparation. La disponibilité entre cycles est garantie par la séparation des calendriers et par la fermeture du cycle précédent. Les opérations physiques et les écritures antérieures seules déterminent la réponse de trésorerie. Le décideur ne reçoit aucune donnée de biomasse ni de capture future. L’estimation ne crée aucune réservation comptable. Les dépenses de 9A-N sont déclenchées par les départs et fins de segments effectivement émis.

## Formalisation Parallel DEVS

Le couplé est une composition de primitives $M_i=(X_i,S_i,Y_i,\delta_{int,i},\delta_{ext,i},\delta_{conf,i},\lambda_i,ta_i)$ dans un coordinateur unique. Les liaisons ci-dessous transportent uniquement les valeurs nécessaires à l’étape suivante. Les modèles de décision d’une opportunité utilisent la clé locale zéro. L’identité externe est portée par la composition et ses ports distincts.

| Phase et atome | Entrées, état et sorties |
| --- | --- |
| Repos et opportunité, `constant` | Échéance préconfigurée. $ta$ vaut le délai initial. $\lambda$ émet la demande à la date prévue et $\delta_{int}$ passive le modèle. |
| Attente de stabilisation, `event_operator` | Une jointure attend la trésorerie terminale du prédécesseur au port 0 et l’échéance courante au port 1. L’état contient la valeur, la clé et le masque des entrées reçues. En cas d’annulation, le prédécesseur transmet son solde d’ouverture à la jointure. |
| Demande et réponse, `value_memory` | Le solde d’ouverture du premier cycle vient du même montant que le compte 9A-N. Ensuite le solde est alimenté par la fermeture native du cycle précédent sur l’une de ses deux issues. La jointure écrit au port 0 et demande une lecture au port 1 dans le même sac. $\delta_{ext}$ et $\delta_{conf}$ appliquent l’écriture avant la lecture. $\lambda$ publie la réponse. |
| Comparaison, `event_operator` | Le port 0 reçoit $S$ et la configuration fixe $\widehat C + S_{min}$. L’opérateur publie un booléen. Une condition matérielle ou institutionnelle bloquante force le refus. Le témoin historique force l’admission financière effective après vérification de ces conditions. |
| Publication, `candidate_filter` | Les ports 0, 1 et 2 reçoivent le solde, le signal d’opportunité et la condition. Le port 3 reçoit une attente de cardinalité un. L’atome attend les trois entrées utiles, publie le solde admis sur son port 0 ou le refus au port 3, puis purge le groupe à sa fermeture. |
| Activation et retour au repos | Chaque départ prévu joint son échéance au port 0 et l’autorisation au port 1. Sa sortie lance les files historiques. Les écritures de la sortie s’appuient sur le solde d’ouverture et restaurent la continuité du compte. Le dernier règlement ou la jointure du dernier règlement et de la dernière opération livre le solde de clôture. Le refus utilise une jointure distincte qui transmet le solde d’ouverture intact. |

Pour les atomes événementiels, $ta=0$ avec une sortie en file et $ta=\infty$ au repos. $\delta_{int}$ retire le message publié par $\lambda$. En confluence, le message émis est retiré avant de traiter les nouvelles entrées. Si la nouvelle échéance et la clôture antérieure ont la même date, la jointure attend les deux entrées, quel que soit leur ordre d’arrivée. DF14 exerce cette confluence dans le petit couplé avec un destinataire de la décision, un encaissement préalable et deux ordres de construction. Le banc H exige des dates distinctes pour les clôtures et départs d’un même compte. [Composition](web/engine/runner/guiers-departure.hpp) · [Fixtures natives](web/engine/runner/guiers-departure-fixtures.cpp)

## Complétude conditionnelle

Les opérations candidates gardent toutes leur clé de compte, trajet, étape, type et date. Le refus natif résout explicitement leurs attentes en `cancelled`. Une opération autorisée produit une publication `realized` ou `realized-zero` selon sa quantité. Une publication invalide déclenche une erreur de protocole ou de bilan native. Une échéance sans publication obligatoire échoue à sa première fermeture, même si la source prévue ne se met jamais au calendrier. Le collecteur audite l’exhaustivité, rejette toute publication annulée ou dupliquée et conserve une résolution par attente dans les deux exports économiques. La fermeture du cycle précédent constitue l’entrée du décideur suivant. Les attentes du cycle courant interviennent après la publication de sa décision. [Comptes et résolution](web/engine/runner/guiers-economy-native.hpp)

Le refus coupe l’entrée de chaque chaîne de navigation du cycle. Ni arrivée ni commande de pose, relève ou retrait n’atteignent alors le HSM. Le prélèvement et les transferts associés à un filet immergé lors d’un cycle autorisé suivent leurs événements historiques jusqu’au retrait. Le domaine initial exclut un retrait qui devrait être exécuté indépendamment de la décision. Une commande de retrait nécessaire à la conformité demeure dans le même cycle que sa pose.

## Qualification analytique

Les critères ont été inscrits avant les essais. Le banc compare les décisions aux verdicts manuels et à un oracle dont les entrées sont les termes prospectifs et un solde calculé à partir des activités antérieures. Les fixtures vérifient aussi les publications du destinataire, les montants, les dates de règlement et les états terminaux. [Critères préalables](scripts/guiers/CRITERES_9B_1.md) · [Oracle et vérificateur](scripts/guiers/verify-9b-1.mjs) · [Sorties des fixtures](build-graphe-9b-1/qualification-fixtures.json)

| Fixtures | Résultat analytique vérifié |
| --- | --- |
| DF0–DF4 | Témoin historique autorisé avec 5 000 FCFA. Financement à 20 000, refus à 5 000, autorisation à l’égalité de 9 400 et refus au flottant immédiatement inférieur. Avec 10 000 FCFA et une réserve de 1 000, le coût de 9 400 entraîne un refus. |
| DF5–DF8 | Le coût non motorisé se limite aux frais de 1 000 FCFA. DF6 autorise deux sorties puis refuse la troisième et termine à 1 200 FCFA dans la tolérance de bilan. Une recette antérieure de 7 500 FCFA fait passer le solde de 5 000 à 12 500. La même recette future ne finance pas le premier départ de DF8. |
| DF9–DF12 | Les conditions d’institution et de matériel bloquent le départ. DF11 isole deux comptes. DF12 annule six attentes et le destinataire ne reçoit aucun départ. Une quantité nulle d’une opération effectivement émise reste reconnue comme telle. |
| DF13–DF15 | Publication obligatoire absente rejetée à 1,25 j. DF14 lit 12 500 FCFA après un encaissement de même date physique. DF15 autorise au coût horaire prospectif de 9 400 FCFA et enregistre 11 500 FCFA réalisés. |

La variante DF13 avec transfert invalide échoue sur le bilan natif. DF14 atteint 16 micro-pas par date, le maximum observé dans le petit couplé. Les deux constructions de DF14 et le rejeu de DF6 retrouvent les mêmes résultats.

## Campagnes H et référence indépendante

La géographie, la biomasse initiale, les interfaces diffusives et le prélèvement 8C.2 proviennent du programme historique H sans croissance. Les programmes comptent trois opportunités par pirogue. Les campagnes appariées varient la politique, le solde initial, la réserve ou le coût anticipé. Le registre de référence 9A.1 est évalué à partir des événements réellement produits par le couplé. Il recalcule les écritures, les inventaires, les dépenses et recettes et le solde disponible avant chaque décision. Les conditions et le coût prospectif proviennent de la configuration. Le vérificateur reconstruit également un programme témoin statique des activités observées pour comparer les trajectoires après la simulation. Le résultat de ce témoin n’alimente aucune décision.

Avec une pirogue entièrement financée ou sous la politique historique, le banc retrouve les émissions, la biomasse, les flux, l’effort, les prélèvements, les stocks, les transferts et le registre 9A-N à l’identique. Avec 40 000 FCFA et sans réserve, le premier refus survient à 4,25 jours. Les dates et trajectoires physiques comparées avant cette décision sont identiques. Le troisième cycle est absent des sorties de navigation, des opérations des filets et des comptes. Les bilans détaillés enregistrent la biomasse libre minimale et finale, le stock dans les filets, les captures, les ventes, l’effort, les distances, les dépenses et recettes, et les trésoreries minimale et finale par compte.

| Essai apparié sur H | Cycles autorisés / proposés | Pirogues actives / configurées | Effort (km·h) | Captures récupérées (kg) | Trésorerie finale (FCFA) |
| --- | ---: | ---: | ---: | ---: | ---: |
| A, historique à 40 000 FCFA | 3 / 3 | 1 / 1 | 144 | 1,421 | −10 945,91 |
| B, trésorerie à 100 000 FCFA | 3 / 3 | 1 / 1 | 144 | 1,421 | 49 054,09 |
| B, trésorerie à 40 000 FCFA | 2 / 3 | 1 / 1 | 96 | 0,962 | 6 058,20 |
| C, réserve de 7 000 FCFA à trésorerie initiale égale | 1 / 3 | 1 / 1 | 48 | 0,490 | 23 041,82 |
| B, taux anticipé à 20 % du taux réalisé, trésorerie de 40 000 FCFA | 3 / 3 | 1 / 1 | 144 | 1,421 | −10 945,91 |
| A, deux pirogues | 6 / 6 | 2 / 2 | 288 | 2,697 | −76 110,12 |
| D, deux trésoreries hétérogènes | 1 / 6 | 1 / 2 | 48 | 0,490 | 9 041,82 |
| A, cinq pirogues | 15 / 15 | 5 / 5 | 720 | 5,805 | −53 681,10 |
| D, cinq trésoreries hétérogènes | 7 / 15 | 4 / 5 | 336 | 3,083 | 83 775,65 |
| A, dix pirogues | 30 / 30 | 10 / 10 | 1 440 | 9,275 | −120 866,18 |
| D, dix trésoreries hétérogènes | 15 / 30 | 7 / 10 | 720 | 5,788 | 139 292,22 |

Pour le cas B à 40 000 FCFA, la distance passe de 134,51 à 89,67 km par rapport au témoin historique. Les dépenses passent de 53 077,83 à 35 385,22 FCFA, les recettes de 2 131,92 à 1 443,42 FCFA et la biomasse libre finale de 3 492,34 à 3 492,80 kg. Pour dix comptes hétérogènes sous contrainte, l’effort moyen vaut 102,86 km·h par pirogue active et 72 km·h par pirogue configurée. Le résidu maximal du bilan de masse étendu est de $4,55\times10^{-13}$ kg sur les onze campagnes. Les ventes couvrent ici la totalité des captures récupérées. [Sorties et bilans H](build-graphe-9b-1/H)

## Performances

Mesures ponctuelles de la politique A par rapport au runner 9A-N avec les mêmes activités. L’exécution mesure le temps cumulé dans `sim.run()`. La collecte comprend la lecture des ports, l’audit des protocoles et les échantillons physiques. Le temps natif s’arrête avant la sérialisation JSON. Les durées de plusieurs runs ont été mesurées pendant la recette et sont sensibles à la charge du poste.

| Mesure | Une pirogue, trois cycles | Dix pirogues, trente cycles |
| --- | ---: | ---: |
| Modèles et couplages ajoutés sur 9A-N | 573 / 606 | 5 721 / 6 060 |
| Pas, transitions et messages ajoutés | 20 / 1 165 / 569 | 20 / 6 682 / 5 690 |
| Construction (ms) | 5,9 | 17,2 |
| Initialisation et pose des observateurs (ms) | 355,8 | 35 949,2 |
| Exécution du coordinateur (ms) | 7,5 | 122,3 |
| Collecte (ms) | 8,0 | 23,2 |
| Temps natif 9B.1 / 9A-N apparié (ms) | 378 / 345 | 36 130 / 65 605 |
| Maximum de micro-pas à une date | 15 | 15 |

La composition grandit avec les cycles et leurs étapes, et l’initialisation domine le temps observé. Les mesures ponctuelles 9A-N restent des témoins pour des programmes différents. La référence et S0 ajoutaient respectivement 1 689 et 11 261 modèles à la physique seule, avec 70 contre 7 ms et 3 610 contre 21 ms de temps natif. [Témoin 9A-N](GRAPHE_INCREMENT_9A_N_ECONOMIE_NATIVE.md#performances) · [Mesure une pirogue](build-graphe-9b-1/H/A1-historique-bilan.json) · [Mesure dix pirogues](build-graphe-9b-1/H/A10-historique-bilan.json)

L’export du cas B à 40 000 FCFA passe de 1 306 348 octets à 1 090 875 octets en mode synthétique lors de cette mesure. Les décisions, comptes et résolutions conditionnelles sont identiques au rejeu et dans le mode synthétique. [Qualification des exports](build-graphe-9b-1/qualification-9b-1.json)

## Non-régressions

La recette historique 7C retrouve les 159 277 valeurs. Les bancs 8A, 8B, 8B-R, 8C.1 et 8C.2 sont rejoués. 8C-R retrouve 57 qualifications et sept refus aux horizons de 7, 30, 60 et 90 jours avec égalité des résultats scientifiques. Les 24 archives 7D.2-UI concordent avec leurs JSON et CSV de référence. Les 35 évaluations 9A.1 et deux refus sont rejoués. Le banc 9A-N réexécute EN0–EN15 et les quatorze programmes appariés. Les 725 tests Vitest passent avec deux workers. [Égalité scientifique](build-graphe-9b-1/egalite-scientifique.json) · [Archives](build-graphe-9b-1/concordance-archives-native.json) · [9A.1](build-graphe-9b-1/replay-9a.log) · [9A-N](build-graphe-9b-1/qualification-native.json) · [Vitest](build-graphe-9b-1/vitest-final.log)

Le contrat de départ compile avec `--strict --exactOptionalPropertyTypes`. La compilation stricte de l’API relève les quatre diagnostics TS2379 documentés dans le registre 9A.1. Le banc utilise la compilation de recette avec `--exactOptionalPropertyTypes false` pour l’API. Le parcours `/guiers-natif` conserve la restitution existante. La restitution interactive des décisions 9B.1 est reportée. [Contrat strict](build-graphe-9b-1/departure-tsc.log) · [Diagnostics de l’API](build-graphe-9b-1/api-strict.log)

## Limites et préparation de 9B.2

Le domaine qualifié porte sur des opportunités statiques et des activités effectivement conditionnelles. Les résultats utilisent des données synthétiques et restent expérimentaux. Un coût réalisé peut dépasser le coût prévu et la trésorerie peut devenir négative. Une réduction de l’effort se lit avec les dépenses, recettes et soldes, selon la configuration. Les soldes hétérogènes du banc reflètent un facteur d’expérience. La calibration relève d’un chantier séparé. [Note de calibration](docs/NOTE_CALIBRATION_GUIERS.md) · [Matrice de capitalisation](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)

En 9B.2, la génération pourrait proposer plusieurs destinations et itinéraires aux mêmes dates. Le filtre d’admissibilité vérifierait séparément chaque alternative, puis l’évaluation prospective porterait sur ses coûts ou d’autres informations effectivement accessibles. Une règle de sélection choisirait une seule alternative à exécuter. Chaque alternative conserverait sa provenance et les écritures du compte resteraient attachées aux événements réalisés.

## Reproduction

Depuis la racine du dépôt, avec le moteur historique 7A-FINAL et les dépendances locales de `web`.

```powershell
$out = 'build-graphe-9b-1'
$node24 = (Resolve-Path build-guiers-tools/node.exe).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
New-Item -ItemType Directory -Force -Path $out | Out-Null
New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-departure-fixtures guiers-economy-fixtures guiers-probe
& $node24 web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-departure.ts web/packages/contracts/guiers-economy-native.ts
& $node24 web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-economy-trace.ts
& $node24 web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --exactOptionalPropertyTypes false --outDir "$out/api"
& $node24 scripts/guiers/verify-9b-1.mjs $out
& $node24 scripts/guiers/verify-9a-n.mjs $out
& $node24 scripts/guiers/verify-9a.mjs $out
Push-Location web/apps/frontend
& $node24 node_modules/vitest/vitest.mjs run --configLoader runner --cache=false --maxWorkers 2
Pop-Location
```

Pour les autres rejeux, utiliser les commandes historiques 7C à 8C-R et 7D.2-UI du rapport 9A-N en conservant `$out = 'build-graphe-9b-1'`. Les résultats scientifiques et les sorties brutes restent dans ce dossier ignoré par Git. [Commandes historiques](GRAPHE_INCREMENT_9A_N_ECONOMIE_NATIVE.md#reproduction)
