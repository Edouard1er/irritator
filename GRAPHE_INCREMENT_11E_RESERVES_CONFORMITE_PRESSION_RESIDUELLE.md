# Irritator · 11E · Réserves et pression de pêche résiduelle

## Verdict

**GO sous réserves** pour comparer l’effet de la pression résiduelle sur H. La qualification prioritaire porte sur les campagnes de 100, 200 et 306 pirogues à G1, avec trois cycles en navette, relèves et couplage complet sur sept jours. Les horizons longs et les navettes de plus de 306 pirogues font l’objet d’essais distincts. Le cas historique 8J reste ouvert.

## 1. Point de départ et audit

Branche `atelier01`, commit de départ `f44900cec00656668c9442092999edce1850dae0`. Référence scientifique historique 10F-R.1 au commit `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Les référentiels nautiques et écologiques sont ceux des qualifications 8B-R, 8C.2, 11C et 11D.1.

| Couche | Contrôle ou observation |
| --- | --- |
| Réserves et SIG | Le parseur valide schéma, identifiants, référentiel H, membres, champs et dates. L’index par cellule alimente le contrôle des trajets, des présences et des pratiques de pêche. |
| Pêche | Le planificateur valide destinations, opérations et intervalles d’immersion. Les arrivées des files nautiques commandent les HSM. Leurs émissions donnent les intervalles actifs, même après une relève. |
| Campagnes | Le planificateur teste chaque destination avant affectation. L’aperçu fige les destinataires, les trajets, les dates et la charge native. Le compte de collecte se fonde sur les dates distinctes. |
| Couplage | Chaque portion de filet avec une population fournit un gain de longueur, puis le gain de capturabilité et le produit avec la densité. Le prélèvement cumulé alimente la récupération native au moment de la relève ou du retrait. |
| Contrôles après exécution | L’API vérifie la causalité des émissions, la longueur effective par portion, les taux, les captures, la positivité, les flux, les résidus locaux et les inventaires. Elle vérifie aussi l’absence d’effort nominal, effectif et de prélèvement instantané dans les réserves strictes actives. |

[Réserves historiques](GRAPHE_INCREMENT_8B_R_RESERVES.md) · [Transferts](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [Écologie](GRAPHE_INCREMENT_11C_INITIALISATION_ECOLOGIQUE_COUPLAGE_COMPLET.md) · [Campagnes 11D](GRAPHE_INCREMENT_11D_CAMPAGNES_PECHE_FLOTTES_STRATEGIES.md) · [Passage à l’échelle 11D.1](GRAPHE_INCREMENT_11D_1_REVISION_BUDGETS_PASSAGE_ECHELLE.md)

## 2. Régimes et architecture native

La réglementation fixe l’interdiction de pêcher. Le régime strict la fait respecter dès la phase de préparation, avec le même code `ACTIVE_RESERVE`. L’application expérimentale peut admettre un programme nominal incompatible avec cette réglementation. Les interdictions nautiques, y compris les présences aux escales, continuent à s’appliquer à 100 % de pression résiduelle. Le coefficient décrit une hypothèse sur le prélèvement. Un programme expérimental à 0 % possède toujours sa chronologie d’immersion.

Pour une population `i` de surface humide `Aᵢ`, la densité `ρᵢ = Bᵢ/Aᵢ` est multipliée par `Σ βfᵢ × Lfᵢ × χf × φᵢ`. La variable `χf` vaut un pendant l’immersion, relèves comprises. La dynamique intégrée est `dBᵢ/dt = Rᵢ + Dᵢ − Hᵢ`. Les géométries et longueurs physiques sont conservées. La partie d’un filet dans chaque population est traitée indépendamment. Hors population, une portion non attribuée compte dans l’effort physique à coefficient un, sans source de poissons.

Le runner valide `reservePressure` v1, puis calcule les minimums actifs par population. Une pression constante passe par le gain de longueur existant. Pour une pression variable, les échéances sont des sources DEVS datées. Les échéanciers identiques partagent un seul signal. Un multiplicateur QSS3 supplémentaire par contribution variable applique le signal à l’état actif avant le gain de longueur. La capturabilité est appliquée ensuite. Les HSM des filets, les intégrateurs de captures et les registres de récupération restent en place pendant les ruptures. Les phases de calcul et d’observation restent sur la même horloge DEVS.

## 3. Contrats, dates et agrégats

| Élément | Convention |
| --- | --- |
| `ReserveConfiguration` v1 | Réserves historiques. Régime strict implicite. Les champs supplémentaires restent invalides. |
| `ReserveConfiguration` v2 | Champ `application` exigé pour chaque réserve. `strict` ou `residual-pressure` avec coefficient fini dans `[0, 1]`. |
| Charge native | `reservePressure` v1 identifie les réserves, leurs indices dans H, leurs dates et leur application. En couplage elle figure dans `ecology`. En pêche autonome elle documente et valide le calendrier qui sera intégré avec les émissions HSM. Le marqueur `pressureVersion` permet d’écarter un ancien runner. |
| Datation | Intervalle `[startDay, endDay[`. À la date de fermeture, le nouvel effort s’applique. À la réouverture, la prochaine règle applicable prend effet. Un retrait horodaté à l’ouverture d’une réserve coupe l’effort dès cette date. |
| Fermeture physique | Les observations sont lues après le dernier micro-pas de la date. La biomasse et les captures cumulées sont continues aux ruptures, tandis que les taux peuvent changer. Pour une relève concomitante, seules les captures présentes au moment du transfert sont récupérées. |
| Effort | `E_nominal = ∫ Lnominale dt`, `E_effectif = ∫ φ × Lnominale dt` et `E_évité = E_nominal − E_effectif`. Unités km·h. Le serveur intègre les émissions HSM et les bornes exactes et vérifie la longueur effective aux dates observées nativement. |
| Superpositions | Le minimum de toutes les pressions actives s’applique. La pression stricte vaut zéro et la prévalidation stricte reste prioritaire. La somme sur l’union compte chaque portion une seule fois. Les bilans individuels de réserves peuvent avoir un domaine commun. |

Le résultat conserve le calendrier simulé, les efforts par filet, pirogue, secteur, population et réserve, ainsi que le cumul global consultable dans le temps. Les surfaces correspondent à l’union des cellules H sélectionnées. Le rectangle retient les centres des cellules, frontières incluses, dans les coordonnées de la carte. Le périmètre reste constitué des cellules entières. L’éditeur propose la sélection du lac entier, l’inversion et la surface humide. Le dessin libre de polygone reste hors de cette livraison.

## 4. Aperçu, comparaisons et lecture

Les stratégies fixe, manuelle, aléatoire avec graine, équilibrée et pondérée utilisent le même planificateur. Les cycles physiquement réalisables et interdits par la réglementation sont signalés comme admissibles dans l’expérience lorsqu’ils ne rencontrent aucune interdiction stricte. Un changement de réserve, de coefficient ou de paramètre de simulation entraîne un nouvel aperçu côté interface. Les résultats déjà validés restent associés à leur configuration simulée. Les jetons serveur désignent chacun un programme immuable.

Le comparateur prend un aperçu couplé muni d’une seule réserve expérimentale interdisant la pêche. Il vérifie l’égalité du programme nominal et des étapes natives pour chaque variante. La référence sans réserve et les cinq coefficients proposés passent chacun par un calcul complet, avec la même biomasse initiale, les mêmes paramètres écologiques et le même horizon. L’option personnalisée peut être comparée avec la même série. La réponse de comparaison contient les bilans et empreintes de la variante. La restitution complète reste disponible par le parcours de campagne. La comparaison peut être annulée entre variantes et conserve les résultats déjà validés.

L’atelier distingue la pression nominale de l’équivalent effectif. La CPUE nominale et la CPUE effective utilisent l’effort cumulé à la date de la capture observée. Un dénominateur nul donne une valeur indisponible. Les bilans géographiques utilisent la zone fixe de la réserve pour les stocks, captures, production et flux, et les seules périodes de fermeture pour les efforts par réserve. L’attribution spatiale de la récupération est calculée à partir des captures natives de chaque portion à la dernière date de transfert du filet.

## 5. Traçabilité des témoins E01 à E14

| Témoin | Vérification |
| --- | --- |
| E01 · strict | `ACTIVE_RESERVE` avec un programme qui immerge pendant la fermeture. Une fermeture échue avant la première pose est admissible. Rejeu des tests 8B-R, 11C et 11D. |
| E02 · 0 % | 48 km·h nominaux, effort effectif et captures nuls sur la population fermée en permanence. |
| E03 · 100 % | Référence et variante unitaire à 48 km·h, captures concordantes à 10⁻¹² kg sur le témoin isolé. Les deux exécutions écologiques H concordent également. |
| E04 · intermédiaires | 12, 24 et 36 km·h pour 25, 50 et 75 %. Trajectoires comparées à l’exponentielle par intervalles. |
| E05 · fermeture pendant l’immersion | 48 km·h nominaux, 30 km·h effectifs, 18 km·h évités. Témoin additionnel sur une fermeture concomitante à la pose. |
| E06 · réouverture | Retour à la pression ouverte sans recréer le filet. Témoin additionnel sur une réouverture concomitante au retrait. |
| E07 · intersection partielle | 0,8 km fermé à 25 % et 1,2 km ouvert. 1,4 km effectif, 48 km·h nominaux, 33,6 km·h effectifs, 14,4 km·h évités. |
| E08 · superpositions | Pression minimale, priorité stricte et basculements à leur date. Le témoin de combinaison forcée dans le runner vérifie le garde-fou numérique à 9 km·h, indépendamment du rejet réglementaire de l’API. |
| E09 · relèves | 96 h, relèves à +24 h, +48 h et +72 h. Fermeture à la première relève, réouverture à la troisième. Quatre publications de transfert, inventaire final vide, 192 km·h nominaux et 120 km·h effectifs. |
| E10 · redistribution | Concentration de dix pirogues, réduction à cinq actives et répartition à dix sur G1/G2. Départ nominal à 6 h, même immersion, horizon et stock initial. Les dates de pose suivent les durées nautiques des destinations. |
| E11 · navigation | Une réserve « pêche et navigation » à 100 % produit `ACTIVE_RESERVE`. |
| E12 · couplage | Croissance, diffusion et pêche, vérifiées contre RK4 à 7, 14 et 30 jours avec trois instances successives. Série appariée sans réserve et à cinq coefficients. |
| E13 · échanges | Export et réimportation conservent dates et empreintes. Édition du coefficient change les empreintes. |
| E14 · validation | Coefficients négatifs, supérieurs à l’unité, chaînes numériques, cellule inconnue et coefficient sur régime strict rejetés par l’API. Le runner valide aussi les indices, versions, champs autorisés et identifiants. |

L’oracle analytique intègre `B(t) = B₀ exp(−β × ∫ φ L dt / A)` sur des intervalles homogènes. L’oracle RK4 utilise les étapes nautiques matérialisées et les bornes réglementaires pour calculer sa propre trajectoire, les captures par portion et les transferts. Le banc RK4 vérifie sa convergence entre deux pas et conserve les seuils scientifiques de 11D.1.

| E12, même programme de trois cycles | Effort nominal (km·h) | Effort effectif (km·h) | Captures (kg) |
| --- | ---: | ---: | ---: |
| Sans réserve | 144 | 144 | 1,710631 |
| 0 % | 144 | 20,263664 | 0,220144 |
| 25 % | 144 | 51,197748 | 0,607578 |
| 50 % | 144 | 82,131832 | 0,984956 |
| 75 % | 144 | 113,065916 | 1,352554 |
| 100 % | 144 | 144 | 1,710631 |

La variante E12 à 0 % prélève uniquement hors de la période de fermeture. E02, avec une réserve permanente, mesure un prélèvement nul sur tout le programme.

| E10 | Effort nominal | Effort effectif | Captures |
| --- | ---: | ---: | ---: |
| Concentration | 480 km·h | 271,977 km·h | 2,6807 kg |
| Réduction | 240 km·h | 135,989 km·h | 1,4214 kg |
| Redistribution | 480 km·h | 375,989 km·h | 11,45 kg |

Le bilan global vérifie `libre + retenu + récupéré − production = initial`. Par population, le calcul vérifie `B + C − D_cumulée − R_cumulée − B_initiale = 0`. Les flux et la production sont intégrés à partir des polynômes natifs. Les capsules de récupération vérifient indépendamment les transferts et les inventaires. La trajectoire RK4 et les minima natifs complètent les tests de bilan et de positivité.

[Témoins analytiques](build-atelier-11e/lanceur-verification-final.log) · [Campagnes et comparaisons](build-atelier-11e/scientifique-final.jsonl) · [Oracle 7, 14 et 30 jours](build-atelier-11e/oracle-horizons-11e.jsonl) · [Charges exactes](build-atelier-11e/programmes-banc)

## 6. Flottes, performance et mémoire

Les campagnes sur sept jours emploient trois filets natifs successifs par pirogue pour un même équipement physique, avec relèves à 12 h et fermeture expérimentale du jour 0,75 au jour 4,25. La première fermeture se produit avec la flotte en immersion. Les 100, 200 et 306 pirogues sont exécutées ensemble dans chaque cellule concernée.

| Pirogues | Nominal (km·h) | Effectif à 25 % | Effectif à 75 % | Transferts | Modèles / connexions à 25 % | Valeurs collectées |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 14 400 | 5 119,775 | 11 306,592 | 600 | 101 135 / 113 866 | 144 571 |
| 200 | 28 800 | 10 239,550 | 22 613,183 | 1 200 | 193 935 / 216 466 | 203 471 |
| 306 | 44 064 | 15 666,511 | 34 598,170 | 1 836 | 292 303 / 325 222 | 265 905 |

Les 19 dates distinctes incluent les deux bornes réglementaires. À 306 pirogues et 25 %, le banc mesure 58 133 pas physiques, 2 638 194 transitions, 1 211 180 messages et 224 micro-pas au maximum par date. Le rejeu RK4 du même cas mesure un écart maximal de biomasse de 0,00422 kg et un écart maximum de capture totale de 0,000107 kg. Le pic natif mesuré par `GetProcessMemoryInfo` est d’environ 344 Mo. Les bilans HTTP restent sous 10⁻⁸ kg sur la matrice. Les mêmes programmes en 11D.1 mobilisaient 100 231, 192 131 et 289 545 modèles. La pression variable ajoute 904, 1 804 et 2 758 modèles, dont quatre pour le calendrier partagé.

Les réponses HTTP intégrales atteignent environ 43,2, 84,9 et 129,2 Mo. À 306 pirogues, l’instrumentation isole environ 86,2 Mo d’événements de trajet, 35,4 Mo de segments, 2,7 Mo de séries scientifiques et 0,11 Mo pour les nouveaux agrégats de pression. Le profil `GUIERS_PROFILE_HTTP=1` relève le RSS et le tas avant calcul, après reconstruction du résultat et après sérialisation. Ces relevés ponctuels dépendent du ramasse-miettes. La réponse compacte du comparateur ne conserve que les bilans de chaque variante. Les résultats complets et exports historiques gardent leurs chronologies et géométries.

| Domaine | Mesure et portée |
| --- | --- |
| Profil de sécurité configurable | Les maxima du profil gardé sont passés à 850 000 étapes nautiques, 900 000 modèles nautiques, 32 Mio de charge et 1,5 Gio de garde mémoire Windows. L’atelier courant conserve les réglages 11D.1. |
| Plafond historique | Le premier dépassement reproductible demandait 285 030 étapes sur 285 000, à `N1056-O2`. Les charges suivantes ont effectivement été exécutées après relèvement. |
| Exploration 500 en navettes | 405 000 étapes, 13,10 Mo d’entrée et 547 Mo de pic natif. La comparaison compacte a retourné 25 598,874 km·h effectifs. Le rejeu natif passe RK4. |
| Exploration 1 000 en navettes | 810 000 étapes et 26,11 Mo d’entrée. Le premier essai avec 1 Gio rend un retour natif non décodable, code de sortie 3. La même charge avec 1,5 Gio passe en direct, en 129 s natives, pour un pic de 1 038 Mo, 936 335 modèles, 1 037 266 connexions et 674 671 valeurs. RK4 passe, avec un écart maximal de captures totales de 0,000124 kg. |
| Restitution intégrale | Qualification HTTP à 306 pirogues. Au-delà, les mesures exploratoires portent sur la comparaison compacte et l’exécution directe. Le budget de réponse de l’atelier est de 160 Mio. |
| Limitation numérique | À 60 jours, les écarts atteignent 0,02467 kg/km² en densité, 0,02457 kg en biomasse locale et 0,001160 kg/j en flux. Les seuils respectifs sont 0,01, 0,01 et 0,001. |

Le pic natif est une mesure de mémoire résidente. La garde Windows porte sur la mémoire engagée du processus. La première erreur du témoin à 1 000 pirogues ne permet pas à elle seule d’établir un minimum en mémoire engagée. Aucune limite intrinsèque du moteur ou de la machine n’est établie par ces essais.

[Banc de flottes TCP](build-atelier-11e/flottes-final.jsonl) · [Oracle et pics natifs](build-atelier-11e/oracle-rk4.jsonl) · [Exploration native](build-atelier-11e/oracle-exploration-final.jsonl) · [Instrumentation HTTP](build-atelier-11e/api-exploration.log)

## 7. Non-régression et limites numériques

Le noyau moteur et les contrôles de libération collective des files sont repris de 11D.1. La simulation complète doit avoir vidé les files nautiques avant leur libération. Le banc observateur couvre les déclarations sans source, les sources et ports réservés invalides, l’idempotence de la matérialisation, les graphes imbriqués, les clones et les cycles de vie des instantanés. Les tests API et TCP couvrent les horaires impossibles, les erreurs du moteur, l’annulation et la réutilisation de l’emplacement de calcul. La sélection Chromium se limite aux dimensions 1366 × 768, 1920 × 1080 et 2560 × 1440, avec l’appui de la matrice 11B. Les captures vérifient les légendes, la lecture, le plein écran et les noms de villages. La projection sur matériel physique reste à vérifier.

Le cas 8J reproduit sur 11D et 11E les huit appels prospectifs. Le diagnostic donne huit appels avec une occurrence et avec chacune des deux occurrences imbriquées du témoin `faultMinimal()`. Le témoin `faultMinimal({ budget: true })` emploie une autre dynamique et borne l’enfant à dix appels. Son total par campagne vaut treize dans les deux topologies. L’écart du test historique se situe dans l’attente de dix appels pour le premier témoin. Le diagnostic ne révèle aucun effet du passage à deux occurrences. Le test et les mécanismes réflexifs sont repris à l’identique.

Dans le rapport 11D.1, les trois cycles décrivent des charges de campagne effectuées en TCP. Le mode `--horizons` de l’oracle historique sélectionne explicitement le filet d’index zéro et les seules opérations de cette instance. Le rejeu 11E de 7, 14 et 30 jours utilise directement les charges à trois instances, sans ce filtre. Le test exploratoire à 60 jours reprend exactement les trois immersions du témoin 7 jours en prolongeant son horizon d’observation.

| Suite | Résultat |
| --- | --- |
| CTest moteur et runner C++ | 21/21 et 52/52. |
| CTest observateurs | 7/7, compilation contre le même noyau. |
| Node runner | 723/726 au passage complet. Les suites de diagnostic et du registre 6D passent au rejeu après correction des chemins locaux (15/15). Le désaccord 8J reste ouvert (17/18 dans son rejeu ciblé). |
| API / TCP | 134/136 au premier passage isolé. Les deux cas restants passent après ajout du répertoire de test SIG et de la référence native historique 6.1. |
| TypeScript et Vitest | TypeScript API et frontend validés. 736/737 au passage complet. Le test logistique temporisé passe au rejeu isolé, avec les 25 cas de son fichier. |
| SIG | 26/26 avec Python 3.12, PyProj 3.8.0 et Shapely 2.2.0. |
| Playwright historique | 16 scénarios Desktop 11B–11D.1 et quatre scénarios Desktop 11A/8B-R réussis. |
| Playwright 11E | Quatre scénarios réussis sur la session livrée. La première recette finale a croisé un calcul TCP en cours et rencontré `ENGINE_BUSY`, puis le rejeu sans autre calcul sur le même port est passé. |

[CTest moteur](build-atelier-11e/ctest-moteur.log) · [CTest natif](build-atelier-11e/ctest-natif.log) · [CTest observateurs](build-atelier-11e/observateurs.log) · [Node](build-atelier-11e/runner-node.log) · [Complément Node](build-atelier-11e/runner-node-complement.log) · [API](build-atelier-11e/api-rejeu-final.log) · [Complément API](build-atelier-11e/api-complement.log) · [Vitest](build-atelier-11e/vitest-runner.log) · [Rejeu Vitest](build-atelier-11e/vitest-rejeu.log) · [Cas 8J](build-atelier-11e/8j-final.log) · [Diagnostic 8J](build-atelier-11e/diagnostic-8j.json) · [SIG](build-atelier-11e/sig.log)

[Matrice Desktop 11B–11D.1](build-atelier-11e/playwright-livraison.log) · [Réserves historiques Desktop](build-atelier-11e/playwright-reserves-historiques.log) · [Desktop 11E](build-atelier-11e/playwright-isole.log) · [Captures Desktop 11E](build-atelier-11e/playwright-isole) · [Horizon exploratoire](build-atelier-11e/oracle-60j.jsonl)

## 8. Démonstration et lancement

Ouvrir [l’atelier 11E](http://127.0.0.1:4420/guiers-natif?pression=1). Dans **Gestion des réserves**, créer une réserve, sélectionner tout le lac, garder la politique **Pêche interdite**, puis choisir **Pression de pêche résiduelle** et 25 %. Valider la réserve et l’aperçu de la campagne. **Lancer la campagne native** affiche ses efforts et captures. **Comparer les pressions de pêche** permet de suivre les variantes à conditions identiques. Les résultats natifs de campagne restent consultables après une modification de l’éditeur. L’API est disponible sur le port 4421.

Pour reconstruire dans un shell Visual Studio x64 avec Node 24 et Ninja, reprendre le chemin de la bibliothèque moteur 11D.1. Les deux services utilisent les compilations propres à leur session Windows.

```powershell
cmake -S web/engine/runner -B build-atelier-11e/runner-livraison -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$((Resolve-Path build-atelier-11d-1/moteur).Path)"
cmake --build build-atelier-11e/runner-livraison --target irritator-runner
./scripts/guiers/atelier-11e.ps1 -Verifier
./scripts/guiers/atelier-11e.ps1 -Redemarrer
./scripts/guiers/atelier-11e.ps1 -Arreter
```

Le témoin natif de démarrage exécute 100 pirogues et trois cycles. Il vérifie 14 400 km·h nominaux, 5 119,775 km·h effectifs, 15,201178 kg capturés et récupérés, un inventaire retenu nul et un résidu d’environ 7,28 × 10⁻¹² kg. `-SansNavigateur` conserve la procédure de lancement sans ouverture de la page.

La session Windows `11e-20261207-042358-8a159cf6` écoute sur 4420 et 4421. La page répond HTTP 200 et reste ouverte dans le navigateur intégré. L’API confirme la disponibilité et le SHA-256 `0982c9f4c706e55e96dd98a610b6ef46ac6879cdd868b6419595b07363053c9f`. Les journaux des deux services, les compilations et le témoin TCP se trouvent dans `build-atelier-11e/sessions/20261207-042402-4420-8892`.

Pour le rejeu natif exploratoire, définir `GUIERS_PROCESS_MEMORY_BYTES=1610612736`, `GUIERS_NATIVE_BYTES=33554432`, `GUIERS_NAVIGATION_MODELS=900000` et `GUIERS_NAVIGATION_STAGES=850000` dans le processus de qualification. Les deux fichiers `exploration-500x3-0.25.json` et `exploration-1000x3-0.25.json` contiennent les charges utilisées par `scripts/guiers/oracle-11d-1.py`.

[Identité du moteur](build-atelier-11e/lanceur-verification-final.log) · [Session et journaux](build-atelier-11e/lancement-final.log)

## 9. Recommandations pour 11F

- Archiver les charges natives exactes, les empreintes et les journaux des comparaisons, y compris les exécutions partielles après annulation.
- Référencer des géométries nautiques communes et servir les chronologies par bateau, tout en maintenant un export intégral reconstructible.
- Conserver deux critères indépendants pour les horizons longs, les résidus de bilan et les écarts aux trajectoires de référence.
