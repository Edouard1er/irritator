# Irritator Web · Incrément GRAPH-GENERIC

Le mode **Graphe personnalisé** de `/graphe` permet de composer un réseau de populations et de l’exécuter avec Irritator QSS3. Il propose les modèles Deux populations, Graphe en croix, Graphe 6D et Grille 5 × 5, ainsi que l’import et l’export JSON. La configuration et le dernier calcul 6D restent disponibles après une bascule entre les deux modes.

Recette du 2 décembre 2026 sous Windows, sur `diffusion`, à partir de `4646abd7d6882c6ab982c4c7a416c8ea179c671a`.

## Audit de départ

| Élément | Hypothèse de 6D et portée de la généralisation |
| --- | --- |
| `graph6d.cpp` | Choix de deux PIRT fixes, 232 atomes développés et 53 paramètres. Les 82 abonnements sont construits à partir d’identifiants prédéfinis. Le collecteur, les chemins d’observation et le contrôle des gains terminaux sont partagés avec le nouveau runner. |
| `graph6d-config.{hpp,cpp}` et `graph6d.ts` | Tableaux fixes de huit cellules et treize arêtes, ordre canonique 6D, parseurs des réponses v1 et v2. Ces contrats gardent leurs cardinalités et leurs formats. |
| `graph-lab` | La vue 6D charge la topologie de référence et ses deux scénarios ODE. Le nouveau mode réutilise le réseau SVG, le lecteur, les inspecteurs et les courbes, avec sa propre topologie et son propre résultat. |
| Registre et CMake | `graph-6d-gain-observation` contient 17 atomes par Cell et six par Edge, soit 214 déclarés en 6D. Les ports de somme en ajoutent 18 après développement. CMake distribue les mêmes fichiers du registre avec le runner. |
| Préflight et démarrage | Le lanceur contrôlait le catalogue, les capacités et un calcul 6D configurable. Le nouveau test exécute aussi un graphe de deux populations et vérifie le flux initial, le degré, les 44 atomes développés et la présence d’événements natifs. |

Les générateurs expérimentaux de 6D construisaient et vérifiaient des fichiers de registre à partir des composants qualifiés. À l’autre extrémité, construire directement un réseau d’atomes via `simulation::connect` demanderait de reproduire le développement des ports de somme et de reconstruire les fichiers de modélisation pour le CLI et le GUI. La génération de fichiers temporaires par exécution permettrait de réutiliser le chargeur, au prix de la gestion d’un registre sur disque par processus, notamment après une annulation. Le runner construit les deux documents en mémoire, enregistre le composant en mémoire dans `modeling` et utilise les surcharges `irt::load_component` et `irt::load_project` sur `std::span`. L’export de recette livre ces mêmes documents au CLI et à Dear ImGui. [6D-GAIN-OBS](GRAPHE_INCREMENT_6D_GAIN_OBS.md) · [Intégration](GRAPHE_INCREMENT_6D_GAIN_OBS_INTEGRATION.md) · [Paramétrage](GRAPHE_INCREMENT_6D_PARAMETERS.md) · [Démarrage](GRAPHE_INCREMENT_6D_PARAMETERS_FIX.md)

## Contrat et interface

`POST /api/v1/graph-generic/run` accepte la description versionnée suivante. Les tableaux gardent leur ordre de construction. Les endpoints 6D restent accessibles aux adresses `/api/v1/graph6d/run` et `/api/v2/graph6d/run`. [Contrat](web/packages/contracts/graph-generic.ts) · [Route](web/apps/api/src/routes/graph-generic.ts)

```text
schemaVersion = 1
kind = "graph-generic"
simulation = { beginDay, endDay, quantumKg, sampleStepDay }
observationProfile = "complete" | "biomass"
populations[] = { id, position: { x, y }, initialBiomassKg, areaKm2,
                  growthPerDay, capacityDensityKgKm2 }
edges[] = { id, sourceId, targetId, conductanceKm2PerDay }
```

- Les IDs sont globaux, stables et sensibles à la casse. Ils commencent par une lettre ASCII et comportent au plus 24 caractères parmi les lettres ASCII, chiffres, tirets et tirets bas. Le serveur et le runner vérifient les champs, bornes, références, doublons d’IDs et de connexions, boucles, ainsi que les valeurs non finies.
- Chaque connexion est orientée du plus petit ID au plus grand dans l’ordre lexicographique ASCII. Un flux positif `flux` apporte de la biomasse à `targetId`. La contribution à `sourceId` est `reverse`. Les coordonnées X et Y contrôlent uniquement le placement graphique. Le rejeu de GENERIC-A avec la cellule A déplacée donne les mêmes valeurs natives.
- `nativeInstances` associe chaque ID à `root/<id>`. `observationSources` donne le chemin de l’atome natif pour chaque clé logique. La réponse contient aussi la configuration dont les paramètres ont été vérifiés après hydratation, les gains effectifs, les compteurs de simulation et les mesures de durée.
- L’inspecteur et les tables éditent le même brouillon. Une population se déplace par glisser-déposer ou par ses champs X et Y. La suppression d’une population avec des connexions incidentes demande une confirmation. Le JSON décrit la configuration, et l’affichage des résultats utilise la configuration du calcul terminé, y compris sa topologie, ses positions et ses réglages.
- L’API borne le corps et stdout, limite les processus simultanés et tue le processus natif au délai ou à la déconnexion. Un échec ou une annulation laisse le dernier calcul disponible. Les erreurs natives, catégories et codes du moteur restent corrélés côté serveur.

## Construction et observations natives

Le composant racine déclare une instance de Cell par population et d’Edge par connexion. Chaque arête relie les deux densités aux entrées `rho_i` et `rho_j`. Elle envoie `to_i` et `to_j` aux ports `flux` et son signal `one` aux deux ports `degree`. Le développement natif réalise la somme de toutes les contributions orientées avec ses propres `qss3_sum_4`. Une constante native à zéro alimente les deux ports d’une population isolée. Une arête de conductance nulle compte dans le degré structurel et ne relie pas les composantes actives. Le même composant Cell couvre les deux cas. [Générateur et vérifications](web/engine/runner/graph-generic.cpp) · [Développement des sommes](lib/src/project.cpp)

Le PIRT contient B₀, A, r, κ, G, le quantum par intégrateur et `density.k = 1/A`. Le runner écrit ces mêmes paramètres d’instance via `project::get_parameter` avant `project::simulation_init`. Il relit les constantes, l’état et le quantum de chaque intégrateur QSS3 et les gains de densité. Il vérifie les entrées des arêtes et traverse les sommes natives pour vérifier chaque contribution de flux et de degré. Les gains `obs_growth`, `obs_derivative` et `obs_flux` sont unitaires et terminaux. Un processus neuf porte l’état de chaque simulation. Le chemin d’entrée est JSON sur stdin et les noms d’export sont générés par le runner. Aucun fichier temporaire n’est créé par la simulation.

Le profil **Complet** observe B, density, K, degree, growth, diffusion et derivative par population, puis flux et reverse par arête, soit **7N + 2E** séries. Les trois sorties sensibles utilisent les gains terminaux qualifiés. Le profil **Biomasse** n’abonne que les intégrateurs B. Le resampler conserve le pas de **0,01 j** et les conventions de 6D-GAIN-OBS, dont le segment gauche aux dates intérieures coïncidentes et la clôture native à l’horizon. Le collecteur retient la dernière publication sur la grille à ±10⁻⁶ j, rétablit les répétitions dédupliquées et vérifie le dernier brut et la finitude des valeurs rendues. Le lecteur du graphe personnalisé affiche les échantillons de la grille. Les courbes représentent des points de cette grille et les indicateurs agrègent les mesures reçues. [Collecteur partagé](web/engine/runner/graph-observations.hpp)

| Limite | Domaine |
| --- | --- |
| Topologie | 1 à 100 populations, 0 à 300 connexions, sans boucle ni connexion parallèle. Les composantes distinctes et les sommets isolés sont pris en charge. |
| Paramètres | B₀ de 0 à 10⁶ kg, A de 0,01 à 10 000 km², r de 0 à 10 j⁻¹, κ de 0,01 à 10⁵ kg/km², G de 0 à 100 km²/j, quantum de 10⁻⁶ à 10 000 kg. |
| Temps | Début à 0 j, horizon entier de 1 à 1 000 j. Restitution à 0,1, 0,5 ou 1 j. |
| Collecte native | Au plus 12 millions de positions potentielles `séries × (100 × horizon + 1)`. En exécution, plafonds de 12 millions de publications livrées au collecteur, 8 millions de bruts et 500 000 pas du lecteur, avec contrôle du compteur de pas après chaque tranche du lecteur. |
| Restitution | 1 million de valeurs, 24 Mio de JSON natif et HTTP, 128 Kio d’entrée. Les contraintes natives s’appliquent aussi quand le pas de restitution est grand. |

Le plafond topologique a été exercé avec un graphe synthétique de degré six et des conductances uniformes sur 10 j, avec le profil Complet. Les combinaisons raides ou les longs horizons peuvent atteindre les limites d’observation, d’exécution ou de délai. Le profil Biomasse affiche les trajectoires de stock et leurs agrégats. En diffusion pure, l’équilibre théorique global est affiché lorsque le graphe actif est connexe. Pour des composantes distinctes, le calcul livre les trajectoires et la recette vérifie l’équilibre par composante. L’éditeur s’utilise dans une vue SVG commune, avec les tables accessibles lorsque les symboles se chevauchent.

## Validation scientifique

Les écarts sont calculés à partir des observations Irritator. Les seuils d’assertion sont indiqués dans le test. Les pas du lecteur incluent la clôture. [Tests natifs](web/engine/runner/graph-generic-tests.mjs) · [Mesures individuelles](build-graphe-generic/native-metrics.json)

| Cas | Configuration et résultats |
| --- | --- |
| **GENERIC-A** | Deux surfaces de 1 et 3 km², B₀ de 100 kg chacune, G = 0,05. Sur 180 j, écart maximal de **0,00126401 kg** aux lois `50 + 50 exp(−t/15)` et `150 − 50 exp(−t/15)`. Masse totale à 200 kg à **5,68 × 10⁻¹⁴ kg** près. Densités finales **50,0001664** et **49,9999445 kg/km²**. Le flux utilise l’orientation canonique même lorsque l’entrée est inversée. |
| **GENERIC-B** | Centre à 100 kg, quatre périphéries à 0 kg, surfaces 1, G = 0,05. Sur 60 j, écart maximal de **0,00194062 kg** aux lois `20 + 80 exp(−0,25t)` et `20 − 20 exp(−0,25t)`. Écart de masse **0,000876746 kg**, degré central exactement 4. |
| **GENERIC-C** | Les deux topologies 6D dynamiques produisent **820 082** valeurs égales aux références sur 1 000 j en diffusion et **246 082** sur 300 j en croissance. Les 82 chemins natifs, 300 couplages et 232 atomes développés concordent. La construction conserve l’ordre des populations, des arêtes et des couplages de 6D. Les sommes natives reçoivent donc leurs entrées dans le même ordre. Le test évalue les écarts numériques sur toutes les séries, y compris lorsque des zéros signés se rencontrent. |
| **GENERIC-D** | Grille 5 × 5, 40 arêtes, 100 kg au centre, surfaces unitaires et G = 0,05. Sur 400 j, écart maximal de masse **0,00527051 kg**, écart de symétrie (réflexions et transposition) **0,00109436 kg**, densités finales à **0,000804301 kg/km²** de 4. La quantification QSS3 autorise de petits écarts sur les biomasses continues de cellules symétriques. |
| **GENERIC-E** | A–B et C–D diffusent séparément, B–C a G = 0, et S est isolée. Deux composantes structurelles et trois actives. Degrés natifs 1, 2, 2, 1 et 0. Les écarts maximaux aux masses 100 kg, 60 kg et 7 kg sont **0,000936443**, **0,000942495** et **0 kg**. Les équilibres sont 50, 20 et 7 kg/km² à **0,000433447 kg/km²** près. Flux des deux sens de B–C nul, diffusion et dérivée de S nulles. Le runner rejette référence absente, connexion dupliquée, boucle, ID partagé, surface nulle et position non finie. |
| **GENERIC-F** | A = 2 et 3 km², κ = 160 et 70 kg/km², r = 0,25 et 0,04 j⁻¹. Les dérivées initiales **16,7875** et **4,093142857 kg/j** concordent avec croissance plus diffusion à la précision du calcul. À 150 j, B vaut **306,84563** et **271,06528 kg** pour des capacités locales de 320 et 210 kg. |
| **Synthétique** | 100 populations et 300 arêtes de conductance 0,05, anneau avec liaisons décalées de 1, 2 et 10, 100 kg au départ sur une population. Sur 10 j, degré vérifié de 6 pour la population initiale et dérive maximale de masse **0,00366376 kg**. |

Le résidu maximal de `flux + reverse` est zéro dans cette campagne. Le résidu maximal de `derivative − growth − diffusion` vaut **5,33 × 10⁻¹⁵ kg/j** et le bilan diffusif global est inférieur à **7,33 × 10⁻¹⁵ kg/j**. L’observation de densité utilise la sortie quantifiée de B. Le résidu à B/A (état continu) peut donc être non nul.

## Export, CLI et Dear ImGui

`--graph-generic-export` livre `CustomGraph.pirt`, `components/graph-6d-gain-observation/{CustomGraph,Cell,Edge}.irt` et `observations-map.json`. Le PIRT et le graphe racine sont générés. Cell et Edge sont copiés depuis le registre qualifié. Le fichier de correspondance associe les clés Web aux chemins et aux IDs d’atomes de cette instance développée, pour relier les publications du CLI aux séries Web. Les jeux A à F sont disponibles dans le dossier de recette, avec les deux variantes de C. [Projets générés](build-graphe-generic/native-projects/)

| Rejeu, profil Complet | Comparaison numérique |
| --- | --- |
| A en CLI | **28 816** valeurs de la grille, écart maximal 0. |
| E en CLI | **13 161** valeurs, écart maximal 0, y compris les deux sens de l’arête inactive et les observations de la cellule isolée. |
| F en CLI | **24 016** valeurs, écart maximal 0, croissance et capacités hétérogènes comprises. |
| A dans Dear ImGui | Projet ouvert depuis un profil de recette isolé. Calcul continu terminé à **180 j, 559 pas, 44 atomes et 52 couplages**. Le fichier `.irb` et le manifeste binaire sont identiques à ceux du CLI par SHA-256. |

La comparaison CLI aligne les publications de 0,01 j avec le même critère temporel que le runner et rétablit les répétitions dédupliquées. Le GUI et le CLI ont utilisé les exécutables Release constitués pour la recette 6D-GAIN-OBS-INTEGRATION. Pour le GUI, le build de recette redirige uniquement l’emplacement du profil vers le nouveau dossier. Les empreintes sont `b34d5541ba29220e0911630b50445a938863898e606bc3261d18273f2196df81` pour le brut et `a2f3826eefaa2829b95880dcf9026fe5f2f3799dc62034216961d11c4880228f` pour le manifeste.

## Performances

Mesures ponctuelles sous Windows, runner Release MSVC 19.52 et Node 24.22.3. La génération inclut la validation et la construction des deux documents. Le chargement inclut le registre et le développement du projet. L’initialisation inclut la vérification du câblage et des paramètres. La mesure **simulation** inclut les événements et le resampler natif. La mesure **collecte** isole le temps du collecteur de grille et ses contrôles finaux. La sérialisation native précède l’écriture sur stdout et le lancement du processus est hors des mesures natives. [Données brutes](build-graphe-generic/native-metrics.json)

| Cas | N / E | Atomes déclarés / développés | Couplages | Pas | Bruts / publications | Séries × instants | JSON runner (octets) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 2 / 1 | 40 / 44 | 52 | 559 | 2 285 / 180 025 | 16 × 1 801 | 415 995 |
| B | 5 / 4 | 109 / 121 | 147 | 1 201 | 8 274 / 168 070 | 43 × 601 | 392 020 |
| C diffusion | 8 / 13 | 214 / 232 | 300 | 25 974 | 152 108 / 5 800 026 | 82 × 10 001 | 13 881 206 |
| C croissance | 8 / 13 | 214 / 232 | 300 | 13 692 | 74 415 / 1 979 962 | 82 × 3 001 | 4 512 430 |
| D | 25 / 40 | 665 / 733 | 943 | 25 827 | 137 782 / 7 197 315 | 255 × 401 | 1 737 298 |
| E | 5 / 3 | 104 / 114 | 137 | 1 816 | 6 489 / 320 057 | 41 × 321 | 165 453 |
| F | 2 / 1 | 40 / 44 | 52 | 1 927 | 5 414 / 180 016 | 16 × 1 501 | 373 364 |
| Synthétique | 100 / 300 | 3 500 / 3 900 | 5 300 | 7 621 | 65 927 / 802 894 | 1 300 × 21 | 519 751 |

| Cas | Génération (ms) | Chargement (ms) | Initialisation (ms) | Simulation (ms) | Collecte (ms) | Sérialisation (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0,15 | 5,92 | 0,57 | 4,67 | 2,59 | 3,21 |
| B | 0,11 | 4,41 | 0,50 | 3,34 | 1,21 | 1,76 |
| C diffusion | 0,30 | 7,42 | 5,84 | 76,42 | 64,92 | 91,15 |
| C croissance | 0,22 | 6,04 | 2,13 | 30,60 | 19,15 | 27,05 |
| D | 0,51 | 7,38 | 2,25 | 73,31 | 55,80 | 9,83 |
| E | 0,20 | 4,48 | 0,34 | 4,11 | 2,39 | 0,68 |
| F | 0,08 | 4,01 | 0,23 | 2,34 | 1,31 | 1,69 |
| Synthétique | 2,18 | 20,79 | 11,25 | 22,78 | 8,53 | 1,88 |

La grille D restitue environ huit fois moins de valeurs que C diffusion et le collecteur reçoit environ 1,24 fois plus de publications natives. Les mesures tabulées dépendent aussi des horizons, des paramètres et du profil. Elles délimitent la campagne mesurée.

Sur Chrome, les temps vont du clic à la présence de l’identifiant du nouveau calcul dans le lecteur. Le corps est mesuré après décompression. Les variantes navigateur Deux populations et Graphe en croix restituent à 0,5 j et le premier s’arrête à 120 j. En HTTP direct, Fastify a sérialisé C diffusion et C croissance en 134,16 et 44,57 ms sur ce passage. [Mesures Chrome](build-graphe-generic/browser-verified/browser-metrics.json) · [Vérification HTTP](build-graphe-generic/http-parity.json)

| Modèle dans Chrome | Premier octet (ms) | Transfert (ms) | Clic à nouveau résultat (ms) | Corps décodé (octets) |
| --- | ---: | ---: | ---: | ---: |
| Deux populations | 537 | 1 | 688 | 53 293 |
| Graphe en croix | 673 | 30 | 964 | 78 106 |
| Graphe 6D | 1 061 | 1 194 | 3 124 | 13 400 840 |
| Grille 5 × 5 | 904 | 98 | 1 276 | 1 677 038 |

## Démarrage et non-régression

Le lanceur `scripts/start-local-guiers.ps1` a d’abord refusé les ports occupés par la session existante. Après son arrêt via `-Stop`, la recette a présenté le runner 6D configurable précédent via `-RunnerPath`. Le catalogue, les capacités et le projet 6D passaient. Le calcul générique a obtenu `RUNNER_INCOMPATIBLE`. Le lanceur a écarté ce binaire, sélectionné le runner Release sous `build-guiers-native-graph-generic/runner` et démarré Next.js sur le port **3000** et Fastify sur le port **3001**. La session de recette est active. [Sondes natives](build-graphe-generic/preflight.json) · [Journal des services](local-sig-guiers/runtime/servers.log)

| Vérification | Résultat |
| --- | --- |
| Runner GRAPH-GENERIC | **8 réussites**, dont GENERIC-A à F, rejets de validation, deux budgets de grille et configuration synthétique. |
| Runner 6D | **13 réussites**, références archivées et PARAM-A à H inclus. |
| HTTP sur le port 3001 | HTTP 200 pour chaque variante pure et croissance, via v1, v2 et le contrat générique. Écart numérique zéro sur les **1 066 164 valeurs** face aux références historiques. |
| API, erreurs et processus | **57 réussites**, dont erreur de budget natif 422, déconnexion TCP du client, terminaison du processus et réutilisation du créneau. |
| Isolation sous concurrence | Deux calculs parallèles avec A = 1 et 2 km² portent des identifiants distincts et rendent des densités initiales de 100 et 50 kg/km². Rejouer le premier reproduit ses séries. Une requête dotée d’un champ de chemin supplémentaire est refusée à HTTP 400. |
| TCP historique | **9 réussites sur 10**. L’oracle de la campagne historique observe 7 appels pour 10 attendus, avec chacun des deux binaires. |
| Runner historique | **88 réussites sur 91**. Le runner 6D précédent reproduit les trois écarts de comptage, 9 au lieu de 14 dans `hierarchy-sum` et `hierarchy-nested`, 7 au lieu de 10 dans `reference oracle`. |
| TypeScript et Vitest | TypeScript frontend et API validés. **686 réussites** dans 53 fichiers au rejeu Vitest avec quatre workers. |
| Chrome sur le port 3000 | **17 réussites** dont les niveaux 1 et 2, les parcours 6D et ODE, l’éditeur de graphe, les quatre modèles natifs, la navigation, le rejet d’une référence, l’annulation et la relance. Les quatre tests du graphe personnalisé passent aussi lors du rejeu final. |

Les titres SVG des arêtes 6D produisaient un avertissement d’hydratation signalé dès 6D-PARAMETERS-FIX et reproduit au début de la recette. Le titre est maintenant un seul texte dans le groupe SVG de l’arête. Le rejeu Chrome vérifie l’absence d’erreur d’hydratation sur l’ouverture de Graphe, puis les quatre calculs génériques. [Tests Chrome](build-graphe-generic/playwright-final.log) · [Rejeu final](build-graphe-generic/browser-verified/playwright.log) · [Runner historique](build-graphe-generic/runner-historical-final.log) · [Runner témoin](build-graphe-generic/runner-historical-baseline.log) · [API](build-graphe-generic/api-tests.log)

## Captures

| Vue | Capture |
| --- | --- |
| Édition du graphe en croix, sélection du centre | [Configuration Chrome](docs/graphe-generic/configuration.png) |
| Grille 5 × 5 à 35 j, cellule centrale et courbes globales | [Résultats Chrome](docs/graphe-generic/resultats.png) |
| Projet A terminé à 180 j et sauvegarde des observations | [Dear ImGui](docs/graphe-generic/dear-imgui-completed.jpg) |

## Reproduction

Depuis la racine du dépôt, construire la bibliothèque et le runner en Release dans un dossier neuf, ou lier le runner à une bibliothèque de même révision. Le test CMake `runner-graph-generic` lance les expériences et le test synthétique. Pour ajouter l’export des projets et la comparaison CLI, indiquer un exécutable CLI Release et un dossier de preuve neuf.

```powershell
$env:IRRITATOR_RUNNER = (Resolve-Path 'build-guiers-native-graph-generic/runner/irritator-runner.exe').Path
$env:IRRITATOR_GRAPH6D_BASELINE = (Resolve-Path 'build-graphe-6d-gain-integration').Path
$env:IRRITATOR_GENERIC_CLI = (Resolve-Path 'build-graphe-6d-gain-integration/cli/irritator-cli-0.1.exe').Path
$env:IRRITATOR_GENERIC_PROOF = (New-Item -ItemType Directory -Path 'build-graphe-generic-rejeu').FullName
& .\build-guiers-tools\node.exe --test web/engine/runner/graph-generic-tests.mjs
pwsh -NoProfile -File .\scripts\start-local-guiers.ps1 -Background -NoBrowser
```

Dans Dear ImGui, enregistrer `components` du projet exporté sous le nom `user`, puis ouvrir `CustomGraph.pirt` depuis la bibliothèque. Le test CLI place le binaire à côté du PIRT et copie les composants sous `share/irritator-0.1/components`. Les trois fichiers `.irt` du projet sont compatibles avec ces deux dispositions éprouvées.

## État final de Git

`diffusion`, `HEAD` et `origin/diffusion` pointent sur `4646abd7d6882c6ab982c4c7a416c8ea179c671a`. Les modifications sont locales et hors index. `git diff --check` et `git diff --cached --check` passent. Le diff de `lib/`, des composants qualifiés, des PIRT 6D et de la topologie 6D de référence est vide. Les binaires et les résultats de recette détaillés sont sous les dossiers de build ignorés. Les changements concernent le contrat, l’API, le runner, le lanceur, l’interface Graphe et leurs tests. L’intégration géographique et les pirogues restent hors de cet incrément.
