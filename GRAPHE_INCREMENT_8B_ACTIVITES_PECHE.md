# Irritator · Incrément Graphe 8B · Activités de pêche et effort spatialisé

Sur la fixture de référence, Irritator date la pose de F001 au jour 1 à 07 h et son retrait au jour 2 à 07 h. La pirogue P001 navigue quatre heures et le filet reste actif pendant son absence. Deux kilomètres de filet immergés 24 heures produisent **48 km·h**, soit **2 km·j**. Sur le lac de Guiers, les scénarios d’atelier donnent **480 km·h en S0, 240 en S1 et 480 en S2**. La couche « Activités de pêche et filets » de `/guiers-natif` affiche les traces natives et leurs contributions aux populations. La diffusion pure et la pêche s’exécutent indépendamment.

## 1. État de départ

Le travail a commencé sur `diffusion`, au HEAD `c070cf817fb3b5a079d374c9e9afa9a19a6593b2`, avec un index et une copie de travail propres. La référence locale `origin/diffusion` et la branche distante comparée via GitHub concordaient. Le terminal isolé ne joignait pas le port 443 de GitHub. [État initial](build-graphe-8b/git-initial.txt) · [Commit de départ](https://github.com/Edouard1er/irritator/commit/c070cf817fb3b5a079d374c9e9afa9a19a6593b2)

## 2. Travaux réutilisés

| Travaux examinés | Apport à 8B |
| --- | --- |
| [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md), [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md), [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md), [7B](GRAPHE_INCREMENT_7B.md) et [7C](GRAPHE_INCREMENT_7C.md) | Les 449 populations, 679 interfaces, conditions initiales, aires, conductances, profils d’observation et collecte à date fermée constituent la référence écologique. 7B et 7C fournissent la carte, les fiches et le contrôle de fidélité. |
| [8A](GRAPHE_INCREMENT_8A_MOBILITE.md) | Réemploi du graphe candidat de 1 468 positions et 1 480 passages, de Dijkstra, des chaînes natives, des identifiants de ports et de la restitution métrique des segments. Les commandes de mobilité simple conservent leurs routes HTTP. |
| [SIG V1](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md), [SIG V2](docs/SIG_HYBRIDE_GUIERS_V2.md) et [plan expérimental](docs/PLAN_EXPERIMENTAL.md) | H et les portions publiques 7C sont la base géographique. Les périmètres V2 et les géométries d’enquête restent régis par le parcours d’import local. La qualification procède de la fixture à la géographie réelle. |
| [Niveau 2.1](web/apps/frontend/NIVEAU2_INCREMENT_2_1.md), [2.2.A](web/apps/frontend/NIVEAU2_INCREMENT_2_2_A.md) et [2.3.C](NIVEAU2_INCREMENT_2_3_C.md) | Les déclarations d’activités, l’effort par groupe et la présentation D1/I/D2 fournissent un précédent pour les unités, la lisibilité et la provenance. Ils conservent leur propre modèle. |

Les parcours de `two-modes` (`578b9527`), `anim-simu` (`3f6bae9b`) et `modelisation-spatiale` (`49cb3a74`) ont été consultés en lecture. Ils portent le kit pêcheur, la présentation animée et les expériences territoriales et SIG. Le travail est resté sur `diffusion`.

## 3. Sources sur les pratiques

- Dans la copie locale de **viabFishSng** au commit `e17bc25f18b11d7fa6074ec411749ad606767a76`, les variantes M0 et V distinguent des équipes avec longueurs et plafonds paramétrés. `move` tire un patch de pêche hors des exclusions. `moveForward` étend le parcours de relève sur les patches. La boucle `ReleveFilet < L/250` applique des retraits de biomasse et `SortieSemaine` apparaît dans les campagnes sans commande active de la fréquence dans les procédures examinées. Ces mécanismes sont des hypothèses et des comportements du code historique. Ils ne constituent pas une mesure de la fréquence, des captures ou des pratiques de chaque groupe. [Matrice de capitalisation](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)
- La communication JFMS 2024 de Raphaël Duboz et Étienne Delay décrit des sorties journalières dans un exemple de modèle pour la simulation participative. Cette fréquence appartient à l’exemple formalisé. [Communication, p. 2](../viabFishSng/presentations/2024_jfsma/JFMS2024-1.pdf)
- Le dossier local du Niveau 2 contient le **Plan de pêche CLPA Dagana 2026**, le **Protocole des ateliers de Mbane 2026** et l’**Analyse scientifique CLPA Dagana, triade DEVS**. Le plan décrit une programmation institutionnelle et des moyens de gestion et de surveillance. Le protocole aborde les zones et la discussion sur l’étude ou le balisage de la réserve, notamment aux pages 9, 13 et 43. Le bilan doctoral du 3 décembre donne le statut numérique du modèle écologique. Aucun de ces textes n’établit une calibration individuelle des paramètres de 8B. [Dossier de sources du Niveau 2](build-geo-source/kit-source-2-3-c/kit-2-3-c/references) · [Bilan doctoral](Bilan_these_Lac_de_Guiers_2026-12-03.docx)
- Le cahier des charges 8B rapporte des filets longs, rectilignes ou en zigzag, des relèves et retraits de fréquences différentes, et des changements de lieu. Le modèle expose ces dimensions comme des choix expérimentaux individuels. L’inspiration de S0–S2 vient de la discussion de Mbane du 20 novembre 2026, telle que décrite dans le cahier des charges. Les effectifs 10 et 5, les 2 km, les 24 h, la relève d’illustration à 12 h, les points d’opération et les 6 km/h sont des hypothèses de scénario.

## 4. Entités et hypothèses

L’unité de pêche a un identifiant. Elle est associée à des pirogues, et chaque filet est associé à une pirogue et à son propriétaire. Une pirogue conserve son identité à travers plusieurs sorties. Chaque sortie a son identifiant, son origine, sa destination sur le graphe de navigation, sa vitesse, un programme horaire et une opération sur un filet. Le point d’opération, le secteur d’activité, le tracé du filet et les identifiants des populations sont distincts. Les deux graphes restent `G_E` pour l’écologie et `G_N` pour la navigation. Les secteurs et filets sont des objets géographiques.

Le filet dormant a une géométrie fixe lors de l’immersion. La pose, la relève et le retrait sont instantanés. La relève laisse le filet immergé et actif. Les phases observables sont non déployé, actif, maintenu après relève et retiré. Une même identité peut être redéployée après retrait. L’arrêt ou le départ de la pirogue est indépendant de l’activité du filet. La maille éventuelle est une donnée descriptive.

Le départ peut être daté explicitement. Pour une relève ou un retrait, l’utilisateur peut aussi spécifier l’heure recherchée en heures écoulées depuis la dernière pose. Le serveur calcule alors une heure de départ compatible avec la durée prévisionnelle du trajet. La durée d’immersion réalisée provient de la différence des dates natives. Un écart entre durée souhaitée et réalisée peut subsister dans une configuration à heures de départ imposées.

## 5. Formalisation et exécution Parallel DEVS

| Responsabilité | Entrée, état et transition | Sortie et avancement du temps |
| --- | --- | --- |
| FishingPlan | Configuration préprogrammée. Le compilateur vérifie les identités, le site du filet, la position finale de chaque sortie, les horaires, l’horizon et la compatibilité des opérations. | Une constante de départ et une file par passage constituent la chaîne de chaque sortie. Le registre rassemble les chaînes par pirogue. |
| Pirogue | Un jeton arrive dans une file vide. La transition externe programme la fin du passage après `L/(24 000 v)` jours, avec `L` en mètres et `v` en km/h. | À l’échéance, la file émet le jeton et retire sa tête. Une file vide se passive. Le port de fin de l’aller est l’arrivée. Pour une origine égale à la destination, le port de la constante assure cette fonction. |
| FishingNet | Un `irt::hsm_wrapper` par filet reçoit l’arrivée sur le port 0 pour la pose, 1 pour la relève ou 2 pour le retrait. La machine passe à immergé, maintenu ou retiré. La branche immergée permet au parent de traiter le retrait depuis ses deux sous-états. | La transition autorisée prépare une émission au même instant, lors du pas suivant. La transition interne vide cette sortie. Entre deux opérations, `ta = ∞`, y compris quand le filet est actif au sens halieutique. |
| FishingEffort | L’adaptateur vérifie l’exhaustivité des ports natifs et l’égalité exacte entre date d’arrivée et date de sortie du filet. Il applique les changements par sacs de même date et par identifiant de filet. | Les changements de longueur active par cellule et les cumuls sont des résultats déterministes dérivés des émissions. Les ports de longueur active destinés aux futurs couplages Cell restent à définir dans 8C. |

Par confluence, les modèles imminents émettent avant le routage des sacs, puis les modèles destinataires exécutent leur transition. Les files de chaque chaîne reçoivent un jeton unique. Les opérations d’un même filet sont strictement séparées dans le temps. Les événements simultanés de filets distincts sont appliqués à la même date. Une relève conserve les contributions. Une activation ou désactivation invalide est rejetée lors de la compilation. Le runner vérifie en plus que la machine a accepté chaque opération prévue. [Témoin natif des ports](build-graphe-8b/native-net-output.json)

Le runner `--guiers-fishing` réutilise la simulation, le suivi des ports et les constantes et files de 8A dans le même coordinateur Irritator. Les chaînes de sorties sont préprogrammées. L’arrivée y est **couplée** au filet par une connexion native, sans échéance indépendante de pose ni recalcul de chronologie côté navigateur. Un essai direct a exercé deux relèves et une nouvelle pose avec le même identifiant de modèle. `generator` et `dynamic_queue` sont utiles pour des délais déterminés à l’exécution. Ici chaque segment a un délai fixe. Les compteurs et accumulateurs seuls ne représentent pas les phases d’un filet. La machine générique couvre ces phases dans le noyau actuel. [Runner](web/engine/runner/guiers-mobility.cpp) · [Compilation et lecture](web/apps/api/src/services/guiers-fishing.ts)

## 6. Géométrie et affectation aux cellules

Les géométries du catalogue sont définies indépendamment des itinéraires. La qualification GEOS utilise H de HydroLAKES v1.0, objet 1520, et les polygones 7C, reprojetés en **EPSG:32628**. Un segment ou une polyligne ouverte de 2 à 64 points doit être entièrement couvert par le domaine. Les entailles, trous et parties disjointes sont rejetés si le tracé traverse de la terre. Les frontières couvertes sont admissibles. Les segments de longueur inférieure ou égale à 1 µm, les auto-intersections, recouvrements et polylignes fermées sont rejetés. Une extrémité doit coïncider avec la position d’arrivée à 1 µm près.

Par intersection, chaque portion enregistre sa longueur, sa géométrie d’affichage, sa cellule et son statut de frontière. `CellIndex` reprend la convention de 8A. Le plus petit identifiant ASCII admissible reçoit l’intervalle à la tolérance de 1 µm, avec marqueur d’ambiguïté. Les portions sans cellule sont conservées et comptées dans un bilan distinct. La somme des longueurs attribuées et non attribuées est égale à la longueur métrique à 1 µm près. La longueur déclarée doit correspondre à la géométrie à cette même tolérance.

| Géométrie | Lieu | Forme et longueur | Cellules concernées |
| --- | --- | --- | --- |
| G1 | X2, secteur central Z1 | Polyligne de 2 km | C0134, C0133, C0105 |
| G2 | X4, secteur nord Z2 | Segment de 2 km | C0317, C0318, C0319 |
| G3 | X4, secteur nord Z2 | Segment de 1 km | C0317, C0293 |

Les trois filets qualifiés sont intégralement attribués. Les points X1 à X4 et les tracés sont expérimentaux. La couverture géométrique de H établit la compatibilité avec le domaine de calcul. La faisabilité nautique d’une pose réelle reste à vérifier. [Générateur géométrique](scripts/guiers/build_fishing_geometry.py) · [Catalogue versionné](web/packages/contracts/guiers-fishing-geometries.json) · [Six tests GEOS](build-graphe-8b/fishing-geometry-tests.log)

## 7. Effort et traçabilité

Pour un filet `f`, l’activité vaut 1 sur chaque intervalle **[pose, retrait[**, et 0 ailleurs. Une immersion sans retrait se prolonge jusqu’à l’horizon observé. Si `L_fi` est la longueur du filet dans la cellule `i` en km, l’effort instantané est `E_i(t) = Σ_f L_fi × χ_f(t)`. Son unité est le **km de filet actif**. Son intégrale temporelle donne les **km·j**. En multipliant par 24, on obtient les **km·h**. Le calcul intègre la longueur constante entre deux dates natives consécutives, y compris entre le dernier changement et l’instant demandé. La densité d’effort `E_i/A_i` s’exprime en **km⁻¹** et conserve les valeurs élevées des petites cellules.

La contribution d’un cycle entier est attribuée à sa sortie de pose, même après le retour de la pirogue et pendant ses autres sorties. Les relèves et retraits restent des opérations distinctes. Les résultats distinguent le nombre de pirogues, de sorties et de filets actifs, la distance, le temps de navigation, l’immersion, la longueur active et le cumul. Les bilans cumulatifs sont disponibles par filet, pirogue, sortie, cellule, secteur et pour le lac. Le lac inclut les portions sans attribution écologique. Une traversée de navigation seule apporte zéro effort.

Le résultat porte un identifiant d’exécution. Une opération identifie la pirogue, le filet, la sortie, le point d’opération, l’émission native d’arrivée et le port de sortie de la machine. Les états avant et après sont décodés à partir des transitions autorisées. Le tracé, la longueur et les cellules sont rattachés par identifiant de géométrie. Les positions intermédiaires sont interpolées sur les segments natifs. Les cumuls et les contributions spatiales se distinguent des observations de ports par leur provenance `exact-integration-between-native-events`. [Contrat partagé](web/packages/contracts/guiers-fishing.ts)

## 8. Qualification analytique et au lac

Tolérances de qualification. Couverture GEOS intégrale, écart de longueur maximal **10⁻⁶ m**, écart de date maximal **10⁻¹² j** contre l’oracle et écart de cumul maximal **10⁻⁹ km·h** sur les fixtures. L’arrivée et le port du filet doivent être à la même date native.

| Cas | Observation |
| --- | --- |
| A · P001 et F001 de 2 km | Aller de 6 km à 6 km/h. Jour 1 départ 06 h, pose 07 h, retour 08 h. Jour 2 départ 06 h, retrait 07 h, retour 08 h. 24 km navigués en 4 h, 24 h immergées et 48 km·h. |
| B · Trois cellules | GEOS retrouve 0,8, 0,7 et 0,5 km. Les intégrales valent 19,2, 16,8 et 12 km·h. |
| C–E · Cycle | Le filet reste actif au retour à terre. La relève conserve sa phase active au sens halieutique et son cumul. Le retrait ramène la longueur active à zéro en conservant le cumul. Le banc exerce aussi le redéploiement et l’immersion encore ouverte à l’horizon. |
| F · Recouvrement temporel | Trois filets se recouvrent partiellement. Une activation et un retrait de filets différents à la même date conservent une longueur instantanée de 4 km et deux contributions distinctes. Les sommes par filet, cellule et lac concordent. Une autre fixture vérifie quatre sorties et deux filets actifs à la fois pour une seule pirogue, avec 96 km·h attribués. |
| G · Rejets | Hors H, trou, concavité, rupture, recouvrement, auto-intersection, longueur nulle ou négative, durée non finie, retrait précoce, filet inconnu, double pose, indisponibilité, position discontinue et destination inaccessible sont exercés. Une trace native falsifiée à une date différente de l’arrivée est rejetée. |
| H · Lac de Guiers | L’aller X1→X2 vaut 11 209,008149 m, comme en 8A. La pose a lieu au jour 1 à environ 07 h 52, le retrait au jour 2 à la même heure. Les trois cellules de G1 reçoivent environ 0,914324, 0,475505 et 0,610171 km. Le bilan est de 48 km·h. |

[Fixtures et traces](build-graphe-8b/qualification-final) · [Une pirogue et deux filets](build-graphe-8b/qualification-final/fixture-one-boat-two-nets.json) · [Témoin H](build-graphe-8b/qualification/H-witness.json) · [Oracles exécutables](scripts/guiers/verify_experiment_8b.mjs)

## 9. Scénarios de Mbane

Chaque unité active utilise un filet de 2 km et une immersion de 24 h. Les longueurs et les durées sont identiques dans les trois configurations. Les routes et dates d’arrivée dépendent du secteur.

| Scénario | Pirogues actives | Z1, km·h | Z2, km·h | Lac, km·h |
| --- | ---: | ---: | ---: | ---: |
| S0 · Concentration | 10 | 480 | 0 | 480 |
| S1 · Réduction | 5 | 240 | 0 | 240 |
| S2 · Redistribution | 10 | 240 | 240 | 480 |

S1 divise par deux l’effort à Z1 et à l’échelle du lac. S2 conserve l’effort du lac et en déplace la moitié vers d’autres populations. Le bilan d’un secteur additionne les contributions des filets qui lui sont associés par leur lieu d’opération. Les configurations [S0](build-graphe-8b/qualification/S0-configuration.json), [S1](build-graphe-8b/qualification/S1-configuration.json) et [S2](build-graphe-8b/qualification/S2-configuration.json) sont les programmes transmis à l’API. Leur constructeur commun reste disponible dans le contrat versionné pour le rejeu et pour 8C.

## 10. HTTP et préparation de 8C

`GET /api/v2/guiers-fishing/catalog` fournit les lieux et géométries. `POST /api/v2/guiers-fishing/run` reçoit le programme et utilise le même superviseur que 8A. Les plafonds sont 100 pirogues, 100 filets, 300 sorties, 10 000 segments au plus, 10 100 modèles au total et 100 jours. Les échanges sont bornés par 32 Kio de requête HTTP, 512 Kio de configuration native et 8 Mio de réponse. Les émissions du runner sont bornées par les modèles de navigation et une publication par opération. Les plafonds historiques sur les délais, la concurrence et les sorties conservent leur rôle. La recette a observé HTTP 400, 413 et 422 sur les entrées invalides, 504 au délai et 503 sur un créneau occupé. Une déconnexion a tué l’enfant natif et libéré le créneau.

Pour 8C, chaque clé de `effort.cells` est un `node_id` géographique de population 7C. Chaque entrée donne `day`, `beforeKm`, `afterKm`, `activated` et `deactivated`. `activeUnit` fixe le km de filet actif. L’association géographique reste explicite par filet et cellule. Un futur adaptateur pourra retrouver l’instance Cell par ce même identifiant et transmettre des changements d’effort dans le coordinateur. La biomasse libre, celle capturée dans le filet et celle récupérée à la relève devront avoir leurs propres états et observations. Leur bilan de masse et les deux familles de lois, biomasse locale ou densité locale, relèvent de la qualification 8C.

## 11. Carte et lecture temporelle

Activer « Activités de pêche et filets » dans `/guiers-natif`. Le formulaire pilote une pirogue et un filet avec départ, lieu, vitesse, immersion, relève et retour après pose. Les variantes S0–S2 sont disponibles séparément ou en comparaison. L’API accepte des programmes individuels de plusieurs sorties, y compris des opérations à dates explicites et plusieurs cycles. Les filets actifs sont en rose, les routes de pêche en tirets bleus et les lieux d’opération en carrés. Les lecteurs et couches 7C et 8A restent accessibles.

La couleur de cellule peut représenter la biomasse ou la densité écologique, la longueur de filet active, l’effort cumulé ou sa densité. Les bornes de la légende de pêche sont calculées sur le résultat entier et restent fixes pendant la lecture. Zéro et indisponibilité ont des couleurs distinctes. Les fiches donnent la chronologie de la pirogue et du filet, les longueurs par cellule, les filets contributeurs et l’historique de l’effort. Le curseur commun à la pêche et à ses déplacements accepte les instants intermédiaires et conserve la convention semi-ouverte. La diffusion a son propre lecteur, avec une commande pour placer sa carte à la date de pêche sur la grille d’observation disponible. Le curseur et les filtres ne relancent aucune simulation et ne modifient aucun bilan.

La recette Chrome a vérifié la lecture à un instant intermédiaire, l’accès à une date native exacte par le bouton d’opération, l’inspection des cellules et le passage de S0 à S2. La carte et ses catalogues ont été prêts en 1 912 ms. La simulation de référence avec relève a demandé 583 ms côté navigateur et transmis 136 980 octets. L’interaction avec le curseur a pris 21,2 ms entre la modification de la valeur et deux rappels d’animation. [Recette Chrome](build-graphe-8b/chrome-8b-delivery.log) · [Mesures Chrome](build-graphe-8b/browser-metrics.json)

1. [Pirogue en route](build-graphe-8b/captures/01-pirogue-vers-le-filet.png)
2. [Filet actif](build-graphe-8b/captures/02-filet-actif.png)
3. [Filet actif pendant l’absence de la pirogue](build-graphe-8b/captures/03-pirogue-absente.png)
4. [Relève](build-graphe-8b/captures/04-releve.png)
5. [Carte d’effort](build-graphe-8b/captures/05-carte-effort.png)
6. [Fiche du filet](build-graphe-8b/captures/06-fiche-filet.png)
7. [Comparaison des scénarios](build-graphe-8b/captures/07-comparaison.png)
8. [Plusieurs filets et pirogues](build-graphe-8b/captures/08-plusieurs-filets.png)

## 12. Performance

Mesures ponctuelles sous Windows x64, MSVC Release, Node 24.22.3, Shapely 2.2.0 et pyproj 3.8.0. La construction du catalogue public et ses intersections ont pris environ 56 ms. Le temps natif couvre construction, planification et simulation dans le runner. La collecte est mesurée à l’intérieur de ce temps.

| Cas | Modèles | Émissions | Pas | Préparation | Natif | Collecte | Temps total | Octets du résultat |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| H · 1 pirogue, aller-retour | 183 | 184 | 184 | 2,90 ms | 0,47 ms | 0,015 ms | 403 ms HTTP | 92 446 |
| S0 · 10 pirogues, aller-retour | 1 830 | 1 840 | 184 | 2,30 ms | 3,57 ms | 0,142 ms | 352 ms HTTP | 901 306 |
| 1 pirogue, maintien sur place | 48 | 49 | 49 | 2,07 ms | 0,21 ms | 0,003 ms | 315 ms HTTP | 27 197 |
| 10 pirogues, maintien sur place | 480 | 490 | 49 | 0,96 ms | 0,80 ms | 0,032 ms | 318 ms HTTP | 246 431 |
| 100 pirogues, maintien sur place | 4 800 | 4 900 | 49 | 3,09 ms | 13,52 ms | 0,474 ms | 363 ms local | 2 450 647 |

Le programme détaillé à 100 pirogues occupe 45 135 octets. L’API le refuse avec HTTP 413 au plafond de 32 Kio. Le banc le qualifie par compilation, exécution directe et lecture du résultat, avec **4 800 km·h** attendus et vérifiés. [Mesures 8B](build-graphe-8b/qualification/qualification.json) · [Mesures SIG](build-graphe-8b/geometry-metrics.json)

## 13. Préservation écologique et non-régression

Le rejeu 7C à 100 jours retrouve exactement les **1 577 séries et 159 277 valeurs**, les profils de collecte, les conditions initiales, les identifiants natifs et les gains. Le témoin retrouve **209 960 pas physiques, 1 460 382 transitions et 550 913 messages** et les quatre digests de référence. Les SHA-256 de `core.hpp`, de la configuration de diffusion pure, des portions, des interfaces et du graphe de navigation concordent. L’exécutable a été reconstruit pour ajouter la commande de pêche, avec la bibliothèque moteur qualifiée de 7A-FINAL. Aucun correctif QSS3 ni patch QSS-7 v5 n’a été appliqué. [Égalité 7C et empreintes](build-graphe-8b/ecology-equality.json) · [Campagne 7C](build-graphe-8b/replay-7c/qualification.json)

Le rejeu 8A couvre les fixtures de mobilité, H à 1, 10 et 100 pirogues, les itinéraires inaccessibles et l’annulation native. Le témoin H reproduit à l’identique les trajectoires, événements et identifiants natifs archivés. Les sept exécutables de qualification du noyau et de ses observations se terminent avec le code 0. La campagne Graphes génériques et 6D réussit 22 tests. Les tests SIG et navigation géométrique en réussissent respectivement 9 et 6. [Rejeu 8A](build-graphe-8b/replay-8a/qualification.json) · [Témoin de mobilité comparé](build-graphe-8b/mobility-equality.json) · [Exécutables de qualification](build-graphe-8b/engine-tests.json) · [Graphes](build-graphe-8b/graphs.log) · [SIG](build-graphe-8b/sig-tests.log)

| Suite | Résultat et écarts |
| --- | --- |
| Chrome et Next.js | Build de production et TypeScript réussis. Parcours 8B complet et 17 parcours historiques réussis, dont 7C, 8A, niveaux 1 et 2, SIG et graphes. [Build](build-graphe-8b/frontend-build-final.log) · [Recette 8B](build-graphe-8b/chrome-8b-delivery.log) · [Recette historique](build-graphe-8b/chrome-final.log) |
| Vitest | 694 réussites sur 695 lors du passage groupé. Le fichier du test de comparaison logistique en échec est repassé à 25/25 en isolation. [Passage groupé](build-graphe-8b/frontend-vitest-final.log) · [Rejeu ciblé](build-graphe-8b/frontend-vitest-recheck.log) |
| Fastify et contrats | 125/127 en groupe. Le test exigeant l’ancien binaire réussit avec son chemin explicite, soit 126/127 après rejeu. L’écart historique du nombre d’appels, 7 contre 10, est reproduit. [Passage groupé](build-graphe-8b/api-tests-node24.log) · [Rejeu de l’ancien binaire](build-graphe-8b/api-legacy-recheck.log) |
| Runner CLI, catalogue et hiérarchie | Les runners 8A et 8B reproduisent les mêmes trois écarts historiques d’appels, deux à 9 contre 14 et un à 7 contre 10. Le test qui écrit un témoin QSS dans un dossier historique réussit en environnement isolé. [Runner 8B](build-graphe-8b/runner-contracts-tests.log) · [Runner 8A](build-graphe-8b/runner-contracts-baseline.log) · [Rejeu QSS](build-graphe-8b/runner-contracts-qss-recheck.log) |

## 14. Limites

Le formulaire porte sur une unité personnalisable et des scénarios prédéfinis de flotte. Le contrat porte sur plusieurs unités et leurs sorties ordonnées. Les tracés et points d’opération viennent d’un catalogue qualifié, extensible hors ligne. Le modèle fixe la géométrie pendant chaque cycle et utilise la même pirogue associée pour ses opérations. La résolution des plans est déterministe, avec navigation sur le graphe candidat. La circonscription des secteurs, les vitesses, la pratique de relève et la faisabilité nautique restent à documenter empiriquement.

8B qualifie les activités et l’effort. Les prélèvements, les captures, la capturabilité, les revenus, les règles d’accès et le couplage écologique appartiennent aux incréments ultérieurs. Le modèle historique de croissance présent dans d’autres parcours Web reste distinct.

## 15. Reproduction

Depuis la racine, avec Python équipé des dépendances SIG existantes, Node 24 et le lanceur MSVC x64 de 7A-FINAL.

```powershell
$out = 'build-graphe-8b-rejeu'
New-Item -ItemType Directory $out | Out-Null
python -B scripts/guiers/build_fishing_geometry.py --out "$out/guiers-fishing-geometries.json"
python -B scripts/guiers/test_fishing_geometry.py --out "$out/analytic-geometries.json"
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-probe observation-native-tests dated-qss-observation-tests
New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
node scripts/guiers/verify_experiment_8b.mjs "$out/runner/irritator-runner.exe" "$out/api/apps/api/src/app.js" "$out/analytic-geometries.json" "$out/qualification"
node scripts/guiers/verify_experiment_8a.mjs "$out/runner/irritator-runner.exe" "$out/api/apps/api/src/app.js" "$out/replay-8a"
node scripts/guiers/verify_experiment_7c.mjs "$out/runner/irritator-runner.exe" "$out/runner/guiers-probe.exe" "$out/api/apps/api/src/app.js" build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
```

Le générateur accepte un fichier JSON `--extra` composé de lignes `[id, zoneId, zoneName, siteId, offsetsEnMetres]`. La validation déduit les coordonnées des points d’opération versionnés. Le résultat qualifié peut alimenter le catalogue partagé de l’API.

Lancer l’API compilée avec `IRRITATOR_RUNNER` pointant sur le runner 8B et activer `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1` et `IRRITATOR_GUIERS_7A_BIS=1` pour rejouer la carte écologique. Construire et démarrer Next.js depuis `web/apps/frontend`, avec `IRRITATOR_API_URL` vers Fastify. La recette Chrome est `npm run test:e2e -- tests/e2e/guiers-fishing.spec.ts`. Régler `FRONTEND_URL` selon le port utilisé. Le dossier [build-graphe-8b](build-graphe-8b/) conserve les preuves locales, les campagnes et les mesures.

## 16. État Git final

Livraison locale sur `diffusion`, au HEAD `c070cf817fb3b5a079d374c9e9afa9a19a6593b2`. L’index est vide. Le code, le catalogue, les scripts de recette et ce rapport sont dans la copie de travail. Les binaires et résultats volumineux restent dans le dossier de preuves ignoré. Aucun commit ni push. [État final](build-graphe-8b/git-final.txt)
