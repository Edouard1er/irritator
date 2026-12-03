# Irritator · Incrément Graphe 8A · Mobilité des pirogues

L’expérience ajoute un graphe de navigation de **1 468 positions et 1 480 passages candidats** sur le contour HydroLAKES H. Irritator simule les sorties avec une chaîne événementielle native par pirogue. La carte `/guiers-natif` restitue cette trace dans une couche facultative, avec son propre lecteur. La qualification porte sur la géométrie et le calcul des déplacements. La navigabilité nautique reste une hypothèse.

## 1. État de départ et audit

Le 3 décembre 2026, `diffusion`, son HEAD, `origin/diffusion` et la branche distante vérifiée sur GitHub pointaient tous sur `b505caf32b3cec4682aef014af5ef62992748180`. L’index et la copie de travail étaient propres. L’état initial conserve les empreintes des trois actifs de la carte et de `core.hpp`. [État initial](build-graphe-8a/git-initial.txt) · [Commit 7C](https://github.com/Edouard1er/irritator/commit/b505caf32b3cec4682aef014af5ef62992748180)

| Travail examiné | Conséquence pour 8A | Référence |
| --- | --- | --- |
| GRAPH-GENERIC et 6D | Le runner natif et la couche de supervision Fastify sont réutilisables. Le modèle PIRT de diffusion et ses profils d’observation restent spécialisés dans les populations et leurs échanges. | [GRAPH-GENERIC](GRAPHE_INCREMENT_GENERIC.md) · [6D](GRAPHE_INCREMENT_6D.md) |
| 7A et 7A-BIS | Le contour H, le CRS EPSG:32628 et les portions écologiques géoréférencées constituent un référentiel commun. Les quanta, aires, conductances et conditions initiales de la diffusion restent ceux de la campagne qualifiée. | [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) · [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) |
| 7A-FINAL, 7B et 7C | La collecte QSS3 à date fermée et les profils de diffusion sont conservés. Le canevas de la carte, le zoom, le déplacement et le mécanisme de lecture temporelle sont réutilisés. | [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) · [7B](GRAPHE_INCREMENT_7B.md) · [7C](GRAPHE_INCREMENT_7C.md) |
| Ateliers, Niveau 2 et modélisation territoriale | Les déclarations de lieux, les sorties et l’effort par groupe, les scénarios d’accès, les couches locales et le protocole de présentation ont déjà des parcours. La mobilité individuelle native géoréférencée est un nouvel objet d’expérience. | [Atelier Niveau 1](web/apps/frontend/ATELIER_NIVEAU1.md) · [Niveau 2](web/apps/frontend/NIVEAU2_INCREMENT_2_1.md) · [Activités de pêche](web/apps/frontend/NIVEAU2_INCREMENT_2_2_A.md) · [Présentation native](NIVEAU2_INCREMENT_2_3_C.md) |
| Plan doctoral et SIG | L’étude par paliers, les sources et droits de H, E, H+ et Hₚ+, et l’absence d’embarcadères confirmés guident le scénario. La carte reprend le support public H. | [Plan expérimental](docs/PLAN_EXPERIMENTAL.md) · [SIG V1](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md) · [SIG V2](docs/SIG_HYBRIDE_GUIERS_V2.md) |

Les branches `two-modes`, `anim-simu` et `modelisation-spatiale` ont servi à retrouver les parcours historiques. Elles portent respectivement le kit pêcheur, la présentation animée et les expériences spatiales. La branche locale `conservation-masse` pointe sur le même 7C. Aucun historique de ces branches n’a été fusionné.

La copie locale de viabFishSng au commit `e17bc25f18b11d7fa6074ec411749ad606767a76` a été consultée en lecture. Dans `modelv0.nlogo`, `setup` déplace les villages au patch d’eau admissible, puis répartit les bateaux. `modelv0_viab.nlogo` dispose aussi de `createBoatsDelta`, qui ajoute des bateaux dans les villages retenus. Les deux variantes choisissent un patch de pêche par `move-to one-of`, filtré par `excluPeche`. `moveForward` modifie le cap et examine le patch suivant pendant les relèves. `test.nlogo` contient également ce déplacement local avec un cap différent. Ces mécanismes n’établissent pas de chaîne de passages datés entre un départ et une destination imposée. L’expérience 8A reformalise cette chaîne, avec une commande exogène pour la destination. [Audit viabFishSng](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)

## 2. Référentiel et qualification géographique

Le scénario public utilise l’objet **1520 de HydroLAKES v1.0**, sur H, sous CC BY 4.0. Le générateur utilise l’extrait original versionné et reprojette le contour et les portions écologiques en UTM 28N. Il transforme ses positions d’affichage en WGS84. Le JSON contient les empreintes des deux sources. Les quatre points X1 à X4 sont des positions intérieures expérimentales issues de la triangulation. Ils portent le statut, le type, les coordonnées, le nœud, la provenance et la liste de contraintes. Le champ `accessPoint` des villages reste nul dans les données historiques. [Registre HydroLAKES](web/apps/frontend/data/geography/README.md) · [Graphe produit](web/packages/contracts/guiers-navigation.json)

H correspond à la géométrie aquatique de référence, H+ à son enrichissement, et E au contour d’Étienne Delay. `HP_PLUS` représente une hypothèse de périmètre de pêche de **184,524930 km²**. Son exploitation réelle reste soumise à l’autorisation documentée et au pipeline SIG d’import local. 8A ne charge que H et les portions 7C publiées. Aucune géométrie locale de viabFishSng, de village, d’exclusion ou de Typha n’est intégrée à la livraison. [Droits et activation SIG](docs/SIG_HYBRIDE_GUIERS_V2.md)

| Dimension | Statut 8A |
| --- | --- |
| Eau de référence | HydroLAKES H, contour historique. |
| Connectivité géométrique | Géométries couvertes par H et côtés partagés de longueur positive. |
| Navigabilité | Hypothétique pour chaque passage. La longueur du côté partagé est une grandeur de maillage. |
| Validation terrain | Aucune route, profondeur, largeur utile ni obstacle actuel qualifié. |
| Accès selon la catégorie de pirogue | À renseigner par une qualification dédiée. |
| Navigation et pêche | Autorisations distinctes, toutes deux non évaluées. Les interdictions de pêche ne ferment aucun passage dans ce scénario. |

## 3. Graphe, passages et recherche d’itinéraire

`G_E=(V_E,E_E)` conserve les 449 populations et les 679 interfaces d’échange. `G_N=(V_N,E_N)` provient d’une triangulation de Delaunay **contrainte** des polygones de H en mètres. Chaque triangle fournit une position intérieure. Un côté partagé entre deux triangles fournit un passage via son milieu. Une arête est la polyligne qui joint les deux positions en passant par ce milieu. GEOS vérifie la couverture de chaque triangle et de chaque polyligne par H et le caractère intérieur du point de passage. Aucune modification du contour, des trous ou des cellules de diffusion n’intervient.

Les arêtes publiques sont bidirectionnelles. Chacune a un identifiant déterministe pour cet actif, des extrémités, des coordonnées métriques et géographiques, les longueurs métriques de la polyligne et de ses deux branches, la longueur d’interface, le statut d’accessibilité, les contraintes et la provenance. Les identifiants sont obtenus par tri des coordonnées des triangles et des côtés. Une régénération avec d’autres versions du triangulateur nécessite une nouvelle vérification des identifiants et des itinéraires.

Chaque élément d’un MultiPolygon est triangulé séparément. Les trous et concavités sont traités par les contraintes de triangulation et le contrôle de couverture. Un contact par sommet est insuffisant, y compris si le point appartient à la frontière des deux polygones. Un côté partagé de longueur inférieure ou égale à 1 µm est écarté par tolérance numérique. Les connexions étroites conservées restent hypothétiques. La composante unique de H établit la connectivité du graphe à cette résolution géométrique.

Le serveur utilise **Dijkstra** avec le coût métrique positif de chaque arête accessible. Même coût binaire signifie priorité au nœud d’identifiant ASCII inférieur. Le premier prédécesseur établi est conservé en cas d’égalité. L’aller et le retour sont recherchés indépendamment, ce qui fonctionne également avec un graphe orienté. Le cache est local à la requête et indexé par couple de nœuds. Les cas analytiques couvrent une arête bloquée, une composante inaccessible, des arcs orientés, un trajet vide et deux chemins de coût égal. Sur H, un calcul indépendant Bellman–Ford confirme la distance de l’aller X1→X2. [Générateur](scripts/guiers/build_navigation.py) · [Tests géométriques](scripts/guiers/test_navigation.py) · [Recherche](web/packages/contracts/guiers-mobility.ts)

## 4. Pirogue comme modèle DEVS

L’entrée expérimentale est une commande `(id, départ, destination, v, t₀, attente, retour)`. Le serveur valide la commande, résout l’itinéraire et compile une chaîne d’étapes positives de marche et éventuellement d’attente. Une seule sortie est compilée par pirogue.

| Élément DEVS | Définition et réalisation |
| --- | --- |
| État | Configuration fixe, phase, nœud courant ou segment actif, échéance et distance cumulée. L’état natif est porté par le jeton et sa position dans la chaîne. Le nœud et la distance sont décodés à partir du rang et de la géométrie. |
| Entrée et transition externe | La constante émet le jeton à `t₀`. La file du segment suivant reçoit le message, le conserve et programme sa prochaine sortie à `t + τ`. L’attente utilise une file du même type. |
| Avancement du temps | Le jour est l’unité du moteur. Une file vide est passive. La file occupée programme `τ = L / (24000 × v)`, avec L en mètres et v en km/h, ou le délai d’attente demandé en jours. |
| Sortie | La constante émet le départ. La file arrivée à échéance émet le jeton natif sur le port 0. Le rang de l’émetteur identifie la fin de segment ou d’attente. |
| Transition interne | La constante se passive après émission. La file retire le message émis. Le coordinateur livre la sortie à la file suivante dans le même pas. La dernière file termine la sortie. |
| Confluence | Parallel DEVS exécute les sorties imminentes, route les sacs, puis exécute une transition par modèle impliqué. `queue` retire la tête émise avant d’insérer les entrées du sac. Dans cette composition acyclique à jeton unique, une même file ne reçoit pas un autre jeton à son échéance. |

Le runner `--guiers-mobility` alloue et relie des `irt::constant` et `irt::queue` existants au moyen de `irt::simulation`. La simulation déroule les échéances natives jusqu’à l’horizon inclusif. `simulation::watch` collecte les émissions des ports, y compris celle du dernier modèle, et produit des identifiants natifs entiers représentés en chaînes décimales pour conserver leurs 64 bits. Le collecteur contrôle l’exhaustivité, les identifiants et la valeur du jeton. L’adaptateur vérifie les dates et le rang de chaque émission avant de restituer les événements métier.

L’audit a aussi examiné `generator`, qui peut lire des délais externes, et `dynamic_queue`, qui consomme des délais d’une source. Chaque étape 8A possède déjà une durée calculable lors de la compilation. La composition de files fixes rend le lien entre un segment, son délai et son port observable direct. Le cycle d’une sortie tient dans les primitives existantes et ne requiert aucune extension du noyau.

Un même port peut dater plusieurs événements métier simultanés. La sortie d’un segment précède alors l’entrée dans le suivant. L’arrivée précède l’attente ou le retour instantané. Le départ précède l’arrivée et la fin dans le cas d’un trajet vide. À date égale, les émissions des différentes pirogues sont triées par identifiant de pirogue. Le lecteur montre l’état après les événements de la date, et la chronologie conserve les phases avant et après. Les étapes positives ont des dates strictement croissantes par pirogue. [Runner natif](web/engine/runner/guiers-mobility.cpp) · [Adaptateur et lectures](web/apps/api/src/services/guiers-mobility.ts)

## 5. Contrats, observations et association écologique

- `GET /api/v2/guiers-mobility/graph` livre l’actif H 8A. `POST /api/v2/guiers-mobility/run` reçoit le numéro de schéma, l’identifiant du graphe, un horizon en jours, les arêtes bloquées expérimentalement et les commandes de pirogues. L’origine et la destination sont des identifiants de points déclarés dans le graphe.
- La requête est bornée à 32 Kio, 100 pirogues, 10 000 étapes et 100 jours. Les vitesses de démonstration sont bornées de 0,01 à 100 km/h et les durées sont finies. Le processus accepte 512 Kio de configuration compilée. Les sorties suivent un budget de 8 Mio et le nombre de pas natifs est borné par le nombre de modèles alloués. Les trajets dont la fin dépasse l’horizon sont refusés avant exécution.
- Le processus et ses protections sont ceux de `ProcessEngine`. La recette vérifie HTTP 400, 413 et 422 selon l’erreur, HTTP 504 au délai et HTTP 503 en cas de concurrence au-delà de la capacité. La déconnexion ferme un enfant natif réellement lancé et le créneau est réutilisable.
- La réponse contient les dates simulées, les transitions de phases, les segments orientés, les distances, le runId et les identifiants natifs. La provenance `constant-queue-output-watch` est indépendante de la collecte de diffusion. [Routes Fastify](web/apps/api/src/routes/guiers-mobility.ts) · [Contrat partagé](web/packages/contracts/guiers-mobility.ts)

Les chemins sont intersectés avec les géométries des portions écologiques 7C. L’association utilise leur propriété `node_id` (par exemple C0123), qui identifie chaque population native. Chaque arête conserve une suite d’intervalles métriques ordonnés et leurs points d’entrée et de sortie. Une portion en frontière est attribuée à la cellule admissible d’identifiant ASCII le plus petit à la tolérance de 1 µm, avec un indicateur de partage possible. Les intervalles sans attribution restent explicites. Sur H, les 3 607 intervalles ont tous une attribution, qui couvre 372 cellules distinctes. Dans le sens retour, l’ordre des intervalles et les couples entrée-sortie sont inversés. La fiche calcule la durée de chaque portion à partir de sa longueur et de la vitesse commandée. Cette correspondance ne produit aucun changement d’état écologique. [Bilan des associations](build-graphe-8a/association.json)

## 6. Expériences et qualification

Tolérances fixées avant recette. GEOS doit couvrir intégralement les chemins en métrique. Les longueurs et l’association sont vérifiées à 10⁻⁶ m près. Les dates natives sont comparées aux oracles à 10⁻¹² j près. Les données synthétiques sont séparées des trajectoires H. [Critères](build-graphe-8a/CRITERES.md) · [Six tests géométriques](build-graphe-8a/geometry-tests-delivery.log)

| Cas | Résultat |
| --- | --- |
| A · segment synthétique de 6 km à 6 km/h | Départ 0,25 j, arrivée 0,2916666666666667 j, durée de 1 h. La borne finale est incluse. |
| B · trois segments synthétiques de 1,5, 3 et 6 km | Sorties à 1/96, 3/96 et 7/96 j après le départ, pour 10,5 km. |
| C · aller-retour synthétique de 12 km | Arrivée à 4/96 j, reprise à 5/96 j, fin à 9/96 j. |
| D · trois pirogues synthétiques | Trois départs simultanés et deux arrivées à la même date. Les dates et l’ordre des émissions concordent. |
| E · destination inaccessible | Les arêtes incidentes au point X2 sont désactivées par la requête. HTTP 422 `DESTINATION_UNREACHABLE`. Le cas de composantes disjointes est aussi exercé sur la fixture. |
| F · HydroLAKES H | Aller X1→X2 de 11 209,008149 m, confirmé par Bellman–Ford. Aller-retour de 22 418,016298 m à 6 km/h avec dix minutes d’attente. Fin à 0,1626251131812078 j. La répétition du même scénario restitue les mêmes trajectoires et identifiants natifs. |
| Origine identique à la destination | Zéro distance, aucun segment et trois événements métier à la date du départ. |

La recette vérifie également les vitesses non positives ou non finies, les identifiants uniques, le budget de taille, la continuité des segments, l’ordre des phases, le blocage de passages et l’horizon. L’expérience F emploie la même géométrie métrique à l’aller et au retour, en sens opposés sur ce cas. [Mesures et réponses](build-graphe-8a/qualification-delivery/qualification.json) · [Témoin H](build-graphe-8a/qualification-delivery/H-witness.json) · [Script de qualification](scripts/guiers/verify_experiment_8a.mjs)

## 7. Restitution cartographique et lecteur

Dans **Carte de diffusion**, activer **Pirogues et déplacements** puis sélectionner les points et lancer **Simuler les déplacements**. Le formulaire de démonstration utilise un horizon fixe de sept jours, les quatre points expérimentaux et une vitesse initiale de 6 km/h. Le graphe peut être affiché séparément. Le trajet prévu est ocre en tirets, le trajet parcouru vert, et les destinations sont marquées d’un losange. La pirogue s’inspecte depuis son symbole ou le sélecteur. La fiche montre la phase, les points de la sortie, le temps écoulé, la vitesse, les distances, la durée et les détails scientifiques de la trace.

Le lecteur utilise les dates d’événements et les intervalles entre elles. Il propose lecture, pause, retour au départ, pas précédent et suivant, curseur continu et vitesse en minutes simulées par seconde. La restitution parcourt la polyligne suivant la fraction de longueur métrique entre deux sorties. Le tracé WGS84 interpole linéairement entre ses sommets projetés. Les positions aux nœuds viennent de l’actif et les positions intermédiaires sont étiquetées. Aucune position n’est une mesure GPS. Les instantanés écologiques conservent leur date et la carte indique les deux exécutions indépendantes. [Restitution](web/apps/frontend/components/graph-lab/guiers-mobility.tsx)

### Captures Chrome

La recette utilise le build Next.js de production, le proxy Fastify et le runner 8A. Chrome affiche le graphe en **1 387 ms** après la navigation et la première sortie en **562 ms** après le lancement. Le passage à un instant intermédiaire prend **28,2 ms** entre l’entrée et deux rappels d’animation. Le test vérifie l’absence d’appel natif supplémentaire pendant la lecture. [Mesures Chrome](build-graphe-8a/browser-metrics.json) · [Recette de mobilité](build-graphe-8a/playwright-captures.log)

1. [Graphe de navigation et points expérimentaux](build-graphe-8a/captures/01-graphe.png)
2. [Pirogue au point de départ](build-graphe-8a/captures/02-depart.png)
3. [Position intermédiaire et trajet parcouru](build-graphe-8a/captures/03-en-navigation.png)
4. [Pirogue en attente à destination](build-graphe-8a/captures/04-destination.png)
5. [Plusieurs pirogues et sélection sur la carte](build-graphe-8a/captures/05-plusieurs-pirogues.png)
6. [Fiche avec chronologie, itinéraire et cellules](build-graphe-8a/captures/06-fiche-mobilite.png)
7. [Pirogues, densité et flux de biomasse](build-graphe-8a/captures/07-couches-ecologiques.png)

## 8. Dimensionnement

La génération de l’actif H, y compris l’association écologique, a pris **912 ms** sous Shapely 2.2.0 et pyproj 3.8.0. Le GET renvoie 1 690 814 octets. Les mesures suivantes ont été prises sous Windows x64, MSVC Release et Node 24.22.3. Les sorties sont simultanées pour les flottes. Chaque trajet utilise 90 segments et une attente. L’aller et le retour sont comptabilisés ensemble.

| Pirogues | Émissions natives | Événements métier | Pas natifs | Itinéraires et préparation | Natif total | Collecte native | API locale | Réponse |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 92 | 185 | 92 | 1,47 ms | 0,26 ms | 0,005 ms | 505 ms | 44 687 o |
| 10 | 920 | 1 850 | 92 | 1,44 ms | 2,22 ms | 0,084 ms | 839 ms | 445 770 o |
| 100 | 9 200 | 18 500 | 92 | 2,85 ms | 60,68 ms | 2,449 ms | 830 ms | 4 473 231 o |

Le relevé API inclut le lancement d’un processus, la validation des résultats et la sérialisation Fastify avec `inject`. Les valeurs sont des mesures ponctuelles sur la même machine que les autres recettes. La flotte d’essai est un paramètre de dimensionnement. [Construction](build-graphe-8a/graph-build-delivery.json) · [Mesures natives et HTTP](build-graphe-8a/qualification-delivery/qualification.json)

## 9. Non-régression et limites

La mobilité et la diffusion s’exécutent indépendamment. Le rejeu complet de 7C retrouve les **1 577 séries et 159 277 valeurs** aux 101 dates quotidiennes, et ces valeurs concordent exactement avec l’archive 7C. La configuration écologique, ses identifiants, ses sources d’observation, ses gains et sa provenance sont égaux. Le témoin retrouve **209 960 pas physiques, 1 460 382 transitions et 550 913 messages**, avec les mêmes digests. Les empreintes de `core.hpp` et des trois actifs 7B/7C concordent. Cette vérification couvre la conservation de la trajectoire écologique pour des exécutions distinctes. [Égalité des résultats](build-graphe-8a/ecology-equality.json) · [Rejeu complet 7C](build-graphe-8a/replay-7c/qualification.json)

| Suite | Résultat |
| --- | --- |
| Runner générique et 6D | 22/22. [Journal](build-graphe-8a/graphs.log) |
| Noyau et lectures datées | Sept exécutables terminés avec le code 0. [Synthèse](build-graphe-8a/engine-tests.json) |
| Vitest | 695/695 sur 54 fichiers. [Journal](build-graphe-8a/frontend-vitest.log) |
| Next.js et Chrome | Build de production et TypeScript réussis. 17/17 sur l’ensemble rejoué, dont mobilité, 7B, 7C, générique, 6D, SIG et niveaux historiques. [Build](build-graphe-8a/frontend-build-delivery.log) · [Recette groupée](build-graphe-8a/playwright-regression.log) |
| Pipeline SIG | 9/9 avec données synthétiques et contrôles d’import. [Journal](build-graphe-8a/sig-tests.log) |
| API, contrats et SIG natif | 130/131 après correction de trois dépendances du dossier de recette. Le test historique comparant 7 appels à un oracle de 10 reproduit l’écart consigné en 7B et 7C. [Journal Node 24](build-graphe-8a/api-tests-node24.log) · [Rejeu des trois tests](build-graphe-8a/api-tests-recheck.log) |
| Précontrôle du runner | Code 0 pour les sondes historiques et la collecte à date fermée. [Résultat](build-graphe-8a/preflight.log) |

Cette composition native couvre une commande unique à itinéraire fixé par pirogue. La solution est minimale parmi les arêtes du graphe candidat. Une recherche de chemin optimal dans le domaine aquatique continu demanderait une qualification dédiée. Les commandes dynamiques en route, les collisions, la manœuvre et la cosimulation avec le stock restent hors du scénario. Les conclusions empiriques dépendent de futurs relevés et qualifications de terrain. Le traitement des ports et états QSS3 du moteur de production demeure celui de 7C.

## 10. Reproduction

Les commandes partent de la racine du dépôt. Choisir un dossier de preuve neuf. La campagne utilise Python avec les dépendances SIG existantes, Node 24 et MSVC x64 Release. Le lanceur MSVC et la bibliothèque qualifiée de 7A-FINAL sont réutilisés.

```powershell
$out = 'build-graphe-8a-rejeu'
New-Item -ItemType Directory $out | Out-Null
python -B scripts/guiers/build_navigation.py --out "$out/guiers-navigation.json"
python -B scripts/guiers/test_navigation.py
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-probe observation-native-tests dated-qss-observation-tests
New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
node scripts/guiers/verify_experiment_8a.mjs "$out/runner/irritator-runner.exe" "$out/api/apps/api/src/app.js" "$out/qualification"
node scripts/guiers/verify_experiment_7c.mjs "$out/runner/irritator-runner.exe" "$out/runner/guiers-probe.exe" `
  "$out/api/apps/api/src/app.js" build-graphe-7a-bis/source/graph-guiers-1000m `
  build-graphe-7a-final/http-node24 "$out/replay-7c"
```

Pour la recette Chrome, lancer Fastify avec `IRRITATOR_RUNNER` pointant sur le runner 8A et `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1`, `IRRITATOR_GUIERS_7A_BIS=1`. Construire et démarrer Next.js depuis `web/apps/frontend` avec `IRRITATOR_API_URL` pointant sur Fastify. Définir `FRONTEND_URL` et `IRRITATOR_PLAYWRIGHT_REPORT` si nécessaire et exécuter `npm run test:e2e -- tests/e2e/guiers-mobility.spec.ts tests/e2e/guiers-native.spec.ts tests/e2e/guiers-flux.spec.ts`.

## 11. État Git final

Livraison locale sur `diffusion`, HEAD `b505caf32b3cec4682aef014af5ef62992748180`, index vide. Le code, le graphe dérivé de H et le rapport sont dans la copie de travail. Les résultats, captures et binaires 8A sont conservés dans le dossier de preuves ignoré. Aucun commit ni push. [État final](build-graphe-8a/git-final.txt)
