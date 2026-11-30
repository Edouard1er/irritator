# Fusion du master upstream dans `diffusion`

## A. Résumé exécutif

La fusion contrôlée du master officiel d’Irritator a été ouverte sur `diffusion` le 30 novembre 2026. Le travail porte sur le moteur, ses interfaces natives et les adaptations du runner Web nécessaires à la non-régression scientifique. Le commit de fusion nécessite l’autorisation du propriétaire. La mission se déroule localement.

## B. État initial du dépôt

| Référence | Commit vérifié |
|---|---|
| `HEAD`, `diffusion`, `origin/diffusion` | `40ea7ff9fc96a83b8cedcfa1b105c2965f52afe0` |
| `master`, `origin/master` | `dc665c8cad2b7d5cd53b55a940c1c59237ec02cb` |
| `modelisation-spatiale`, `origin/modelisation-spatiale` | `49cb3a747c2a6c6f0e4b6e115f2dc40b59112305` |
| `upstream/master`, `FETCH_HEAD` après récupération | `5b1954e33246a63ab35ca1924c4523229b5780ac` |
| Ancêtre commun | `1e5658cbc6d1d5a63a5e99c45bf5117d3d919478` |

L’index et l’arbre de travail étaient propres, sous-modules compris. Les répertoires de construction et les autres fichiers ignorés préexistaient. Git a signalé que son fichier d’exclusions globales était inaccessible dans le bac à sable. Les références distantes du fork ont été vérifiées par `git ls-remote`.

- `origin` pointe vers `https://github.com/Edouard1er/irritator.git`.
- `upstream` pointe vers `https://github.com/vle-forge/irritator.git`.
- `git rev-list --left-right --count HEAD...upstream/master` a retourné **62 commits propres à diffusion et 257 propres au parent**.
- Depuis l’ancêtre commun, le parent modifie 122 fichiers, avec 41 139 insertions et 25 635 suppressions. `diffusion` modifie 612 fichiers, dont les bibliothèques d’expérimentation, les moteurs de scénario, le runner, les modèles, les cartes, l’API et le frontend.
- Les références complètes sont dans `build-fusion-upstream/refs-initial.txt`. Les journaux de commits et les inventaires des deux côtés sont dans `commits-upstream.txt`, `commits-diffusion.txt`, `stat-upstream.txt`, `files-upstream.txt` et `files-diffusion.txt` dans le même dossier.

| Sous-module | Commit initial |
|---|---|
| `external/fmt` | `1be298e1bd68957e4cd352e1f676f00e07dcfb57` |
| `external/imgui` | `b48d1afbe8ee8b238e2961dc363a949dd7304e23` |
| `external/rapidjson` | `24b5e7a8b27f42fa16b96fc70aade9106cf7102f` |
| `external/ut` | `f923e6fe4b7542d75e0c4ee54ad0af6a5382a87c` |

Outils repérés et utilisés selon les suites. Git 2.56.1 pour Windows, CMake et CTest 4.0.3, Ninja fourni par Visual Studio 2026, MSVC x64 19.52.37029, Node 26.13 dans le PATH initial et Node 24.22.3 dans `build-guiers-tools`. Le Web déclare Node 24. Les tests de référence et les erreurs initiales figurent en H et I.

## C. Analyse des évolutions upstream

| Évolution | Fonctionnement et conséquence |
|---|---|
| `5b1954e3` · tas indexé à quatre branches | Le pairing heap reliait ses nœuds par des handles. Le tas contigu utilise une table de positions par handle et un index de modèle comme départage des dates dans le tas. Retrait par position, réinsertion d’un handle existant et réordonnancement en place. Le correctif local de retrait dans l’ancien tas devient sans objet, avec un test de retrait conservé. |
| `1993644d`, `b9841522` · passifs et avances nulles | Les modèles passifs restent en dehors du tas, avec un handle alloué. Les modèles à échéance immédiate passent par `zero_ta_models` et rejoignent les imminents du tas pour le pas courant. Un observateur peut réveiller une source QSS passive via livraison d’un message. |
| `962042b5`, `6f6cc2ef`, `7548fdb6`, `e11fe368` · Parallel DEVS | Le pas produit d’abord les sorties de tous les imminents, puis remplit les sacs à partir des tableaux de livraisons, puis exécute une transition par modèle. Plusieurs messages peuvent partager un port de sortie. Les transitions sont regroupées par type. L’ancien état en transit entre deux appels à `run()` devient un état de livraison à l’intérieur du pas. |
| `d721b65c`, `59bf0e00` · stockage | `data_array` place l’identifiant avant l’élément et calcule son décalage dans une fonction pour MSVC. Les compilations utilisent des répertoires neufs pour éviter tout mélange de disposition mémoire. |
| `2cd634f0`, `307e06a9`, `e9419029`, `1876a628` · restauration | `binary.hpp` fournit les codecs et contrôles de bornes, `binary-containers.hpp` couvre les conteneurs, et `binary-simulation.hpp` expose les instantanés et les dumps. `lib/src/binary.cpp` sérialise les champs et restaure les références. `simulation-player.hpp` et `simulation-player.cpp` remplacent la timeline du lecteur par des images clés et un journal de commandes. Le binaire scientifique étendu porte sa propre version. |
| `9a4d4900`, `1005df70`, `b2e2aefb`, `da33fcb7` · simulations enfants | Le code des wrappers se trouve dans `embedded-simulation.cpp`. Le parent valide l’objectif, mutualise la boucle des modes d’exécution, traite la fin du modèle et normalise les critères. Les variantes scientifiques ont leurs propres files de réponses, transactions de facteurs et budgets. |
| `4ff0bb17` · observation | Le moteur produit des lots bruts et rééchantillonnés. Les consommateurs détiennent désormais les séries cumulées. Le runner et les enfants consomment ces lots en conservant la règle de scellement du dernier point natif. |
| `898ab9f5`, `50e20371` · modèles catalogue | Le parent remplace `qssN_filter` par les composants saturation et franchissement et retire les ports de modulation du générateur. Les modèles scientifiques du Web s’appuient sur leur registre et leurs contrats de version. |
| `bedac381`, `783de2ca`, `bae1ab65` · construction | `fmt` est compilé dans la bibliothèque, Ninja limite les compilations MSVC simultanées, et les composants numériques sont générés par une cible de construction. Le parent ajoute le nouveau node editor et des suites de binaires, de simulation et du lecteur. |

## D. Inventaire des conflits

`git merge-tree --write-tree --name-only HEAD upstream/master` a prédit les huit conflits confirmés par `git merge --no-ff --no-commit 5b1954e33246a63ab35ca1924c4523229b5780ac`. Les stages 1, 2 et 3 correspondaient respectivement à l’ancêtre commun, à diffusion et au parent.

| Fichier | Nature du conflit | Modification upstream | Notre modification | Résolution retenue | Justification | Test associé |
|---|---|---|---|---|---|---|
| `lib/include/irritator/core.hpp` | Contenu | Tas indexé, liste de types, ports typés, dispatch table, resampler | QSS observables, types événementiels, snapshots et clonage | Inscription des types dans la nouvelle liste, portage des champs et des échéances, copie mémoire basée sur `simulation` | Une seule architecture de dispatch et d’ordonnancement | QSS, 8P bis, API native |
| `lib/include/irritator/error.hpp` | Contenu | Codes du lecteur et résultat `expected` généralisé | Codes de protocoles et propagation d’erreur | Fusion des codes. `expected<void>::and_then` propage les échecs et accepte les actions historiques retournant `void`. | Chaînage des préparations et diagnostics natifs | `test-expected`, API, validation structurelle |
| `lib/include/irritator/io.hpp` | Contenu | Noms des modèles logiques | Noms des douze atomes scientifiques | Noms alignés sur les valeurs de l’énumération | Cohérence catalogue, affichage et lecture JSON | Contrats et IO natifs |
| `lib/src/io.cpp` | Contenu | Table triée générée à partir des noms | Ajout manuel des atomes | Génération à partir de la nouvelle table commune | Garantit la couverture et le tri des recherches | Contrats et IO natifs |
| `lib/src/json.cpp` | Contenu | Nouvelle classe d’écriture et validation des ressources | Paramètres des atomes et option `scenario-results` | Surcharges scientifiques portées vers le lecteur et le writer du parent | Conservation des paramètres de modèles existants | Contrats, hiérarchie et wrappers |
| `lib/src/observer.cpp` | Contenu | Sorties de resampler transférées au consommateur | Scellement d’un point terminal natif unique | Portage du scellement aux sorties de lot | Évite deux points à la même date | `native-observation-sampling`, trajectoires |
| `lib/src/simulation.cpp` | Contenu et déplacement logique | Le moteur de pas est dans ce fichier, les wrappers sont déplacés | Travaux sur les wrappers et les campagnes dans l’ancien fichier | Moteur du parent avec adaptations des couplages et clones. Wrappers portés dans `embedded-simulation.cpp`. | Préserve le pipeline du parent et les campagnes scientifiques | Ordonnancement, wrappers et API |
| `lib/src/timeline.cpp` | Modification/suppression | Timeline supprimée au profit du lecteur et du format binaire | Copie des enfants, états événementiels et messages | Suppression dans l’arbre. Copie en mémoire complète et champs scientifiques ajoutés au binaire. | Réutilise la restauration du parent et préserve les données des checkpoints | Instantanés, lecteur, 8P bis |

Les incompatibilités découvertes à la compilation ou dans les preuves concernent en particulier les noms de ports vérifiés statiquement, le stockage des sorties multiples et les anciens appels à `read_history`. Elles sont distinctes des huit conflits Git.

## E. Analyse des adaptations

- **Ports et catalogue natif.** Les noms et paramètres historiques sont portés vers le dispatch et l’IO typés. Les nouveaux ports natifs de requête et réponse gardent leur usage interne. Les deux ports historiques de modulation du générateur restent utilisables pour les graphes Web déjà enregistrés. Le générateur conserve la validation et les sources séparées du parent. Le contrat Web continue de présenter ses ports et libellés déclarés dans ses fichiers JSON.
- **Copies.** Le checkpoint en mémoire encapsule la copie de `simulation`, en conservant les modèles, les sacs, les enfants, les files transitoires détenues, le tas, les échéances et les horloges. Les pointeurs du tableau temporaire de livraison ne sont pas copiés. Les abonnements aux événements observés du lecteur restent des données de son consommateur.
- **Format binaire.** La version passe de 14 à 15. Le codec enregistre les champs physiques des QSS, les atomes événementiels, les identités et files de réponses, les états de campagnes et leurs trajectoires. Les liens sont reconstruits et contrôlés suivant les règles du parent. Un instantané suppose les définitions des ressources de la simulation de destination, tandis qu’un dump transporte aussi ces définitions.
- **Enfants.** Les séries sont cumulées à partir des lots. La date terminale d’une série constante est conservée même si le dédoublonnage élimine son ultime valeur. Les transactions et réponses continuent d’être détenues par la ressource typée de chaque enfant. L’ordre natif des ports de résultat est celui du parent, facteurs puis critères. Le runner conserve les critères en tête ainsi que le délai historique du mode `until`. Le constructeur Web enregistre les chemins des atomes dans les tables de projet que le parent utilise pour copier les facteurs et les sélections.
- **Runner.** Le code C++ lit les messages par index dans les deux tableaux d’émission et accumule les points consommés sous le budget de sortie. Le registre, les formats JSON et les sources des applications Web ne changent pas d’interface. Le runner traduit les numéros des diagnostics scientifiques historiques à la frontière JSON. Les autres diagnostics natifs suivent les codes du parent.

## F. Nouvel ordonnanceur

```mermaid
flowchart LR
    A["Tas indexé · échéances futures"] --> C["Imminents du pas"]
    B["Liste des avances nulles"] --> C
    C --> D["Sorties de tous les imminents"]
    D --> E["Livraisons par port et sacs de messages"]
    E --> F["Une transition par modèle"]
    F --> G["Passif, avance nulle ou échéance future"]
    G --> A
    G --> B
```

Le tas compare la date, puis l’index du modèle pour ses échéances concurrentes. Les avances nulles viennent de la liste dédiée. Le résultat scientifique d’un modèle doit dépendre de son sac et de sa transition, y compris lorsque l’ordre local des appels change. La livraison des messages est interne au pas, tandis que les réponses différées sont un état détenu par les composants et peuvent franchir plusieurs micro-étapes.

```mermaid
flowchart LR
    Q["Intégrateur QSS · origine et échéance physiques"] -->|état quantifié| P["Dynamique du modèle"]
    O["État observateur"] -->|requête identifiée| Q
    Q -->|réponse identifiée en file| O
    O --> R["Valeur ou réponse manquante"]
```

Une transition de contrôle sans dérivée, reset ni échéance physique ne renouvelle pas le polynôme QSS. Une réponse prête rend le modèle imminent à la date de contrôle, puis le modèle retrouve l’échéance physique absolue mémorisée. Une transition physique confluente traite le cas de reset et le cas d’échéance exactement égale au temps courant. Une échéance de réponse n’est jamais utilisée pour calculer l’origine physique. Les enfants utilisent le même ordonnanceur. Les résultats de comparaison figurent en I et J.

## G. Préservation de nos contributions

| Contribution | Traitement |
|---|---|
| `event_tag`, `value_memory`, `event_operator`, `candidate_filter`, `candidate_select`, `campaign_aggregate`, `campaign_broadcast`, `selection_priority`, `state_observer`, `group_aggregate`, `event_calendar`, `temporal_pair` | Adaptés au catalogue natif, au stockage des types et à la sérialisation. Les algorithmes scientifiques restent dans les fichiers événementiels de diffusion. |
| Simulation imbriquée, campagnes, plans dynamiques, facteurs identifiés, budgets, isolation, résultats et trajectoires | Adaptés au déplacement des wrappers et à la collecte des séries dans les consommateurs. |
| QSS1, QSS2, QSS3 | Adaptés au tas indexé et aux micro-étapes. Ports historiques, transport de contrôle et état physique sont conservés. Les traces historiques restent des oracles de comparaison. |
| Copies et instantanés | Adaptés à la copie complète en mémoire et au binaire versionné. |
| Graphes, modèles, exemples, données SIG, apps API et frontend, niveaux 1 et 2 | Sources historiques conservées. La compatibilité d’exécution dépend des résultats synthétisés en I. |

## H. Résultats de compilation

Les journaux sous `build-fusion-upstream/` sont conservés localement. Le moteur de référence a été extrait avec `git archive HEAD` dans `build-fusion-upstream/initial`. Il a été configuré avec `cmake -S … -B … -G Ninja -DCMAKE_BUILD_TYPE=Release -DWITH_GUI=ON` et la configuration Debug avec `-DWITH_GUI=OFF`. La compilation parallèle a rencontré `C1060`. Une reprise en série a isolé des erreurs `C2244` dans l’ancien `data_array` sous la version courante de MSVC. Les preuves de référence sur binaires existants sont identifiées comme telles. En cours de validation, `ninja -t deps test/CMakeFiles/test-qss.dir/qss.cpp.obj` a confirmé zéro dépendance d’en-tête enregistrée. Le préfixe de `/showIncludes` de MSVC en français était mal lu par Ninja. Les répertoires `validated-Release` et `validated-Debug` ont été configurés à neuf pour écarter les objets des itérations précédentes.

## I. Résultats des tests

| Suite | Configuration | Total | Réussites | Échecs | Ignorés | Durée |
|---|---|---:|---:|---:|---:|---:|
| Frontend de référence, Vitest, Node 24 | Sources Web initiales | 678 | 678 | 0 | 0 | 88,57 s |
| Natif historique 8P bis, CTest | Release, binaires existants | 13 | 13 | 0 | 0 | 5,69 s |
| Moteur natif historique, CTest | Release, binaires existants du lot 8P bis | 10 | 10 | 0 | 0 | 11,38 s |
| Runner étendu de référence, Node 24 | Exécutable existant de `build-diffusion` | 703 | 685 | 18 | 0 | 870,19 s |
| API de référence, Node 24 | TypeScript neuf et runner existant | 112 | 108 | 4 | 0 | 193,49 s |
| Playwright de référence, reprise ciblée | Chrome et runner existant | 3 | 0 | 3 | 0 | voir le journal |
| Playwright après portage des chemins | Chrome, 5 cas sélectionnés | 5 | 2 | 3 | 0 | 3,3 min |

Le premier passage de l’API a chargé deux tests JavaScript résiduels d’un prototype retiré dans un ancien dossier `dist`. Les deux cas ont échoué avant de lancer une simulation, faute de leur fichier de données. La compilation de référence a été refaite avec `node node_modules/typescript/bin/tsc -p apps/api/tsconfig.json --outDir web/build-fusion-api`, en donnant à `--outDir` son chemin absolu. Le premier lot API dans ce dossier a exécuté 112 cas. Quatre ont rencontré un délai d’attente sous la charge des builds parallèles, dont deux cas du lanceur de processus. Les anciens fichiers générés ont été conservés.

Dans la suite runner de référence, 17 cas de distribution 7F ne trouvent pas `runner-wrapper-tests.exe` dans le dossier du runner historique. Le cas du témoin structurel 8K échoue également avant une sortie d’exécutable valide. Les journaux nomment les fixtures concernées.

Playwright a validé les deux niveaux et la grille de neuf cellules après le portage. Les deux tests de hiérarchie ont atteint les valeurs natives 10, 110 et 1 110 avant un délai sur les boutons de navigation. Le scénario 8O a atteint un graphe Plotly présent mais masqué. Ces trois échecs ont été reproduits avec le runner de référence en gardant le même frontend de production. Les exports navigateur de ces trois cas restent à vérifier.

## J. Comparaison avant/après fusion

Les requêtes ont été passées sur stdin au runner historique de `build-diffusion` et au runner Release construit après le portage des chemins de projet. Les observations sont comparées à dates exactement communes. Les douze exécutions atteignent leur date de fin, avec les mêmes dates et nombres de points. Les nombres de pas baissent lorsque le moteur livre et consomme les messages dans la même micro-étape.

| Modèle | Pas avant → après | Points communs | Écart absolu maximal |
|---|---:|---:|---:|
| QSS1, dY/dt = 2 | 26 → 25 | 31 | 0 |
| QSS2, dY/dt = 2 | 4 → 3 | 31 | 0 |
| QSS3, dY/dt = 2 | 4 → 3 | 30 | 0 |
| Logistique monocellulaire | 225 → 113 | 201 | 1,71 × 10⁻¹³ |
| Logistique trois cellules | 785 → 393 | 603 | 2,84 × 10⁻¹³ |
| Logistique neuf cellules | 1 777 → 889 | 1 409 | 2,84 × 10⁻¹³ |
| Hiérarchie imbriquée | 14 → 9 | 3 | 0 |
| Rétroaction Schaefer | 280 → 171 | 275 | 3,41 × 10⁻¹³ |
| Schaefer prospectif 8O | 47 → 42 | 300 | 3,41 × 10⁻¹³ |
| Triade T* Schaefer | 284 → 173 | 277 | 3,41 × 10⁻¹³ |
| T* avec plan dynamique | 355 → 225 | 304 | 1,14 × 10⁻¹³ |
| T* avec validation prospective | 529 → 366 | 156 | 5,68 × 10⁻¹⁴ |

Les cinq modèles de campagne gardent respectivement 48, 42, 48, 51 et 134 événements de résultat. Les numéros de lot changent. Les traces JSON sont disponibles dans `build-fusion-upstream/direct-initial.json` et `direct-merged-paths.json`.

La comparaison historique hexadécimale 8P bis reste en échec avec son oracle inchangé. Sur 36 configurations, 10 traces sont identiques aux anciennes. Les 24 configurations qui combinent remise à zéro et dérivée changent, car le parent conserve la dérivée du sac et applique la transition confluente au même pas. Parmi les 12 configurations sans reset, les deux cas QSS3 avec dérivée polynomiale changent aussi de quelques ULP. La première échéance passe de `0x1.58515ef407f8ap-1` à `0x1.58515ef407f8cp-1`. Les traces instrumentées et non instrumentées du nouveau moteur restent exactement égales pour les 36 configurations. Les observations identifiées ne déplacent donc pas les échéances physiques lors de ces essais.

## K. Inventaire final des fichiers

L’inventaire exhaustif par chemin se trouve dans `build-fusion-upstream/inventaire-final.tsv`. Un fichier peut apparaître dans plusieurs catégories, par exemple un nouveau fichier du parent repris sans adaptation.

- **Repris du parent.** Les nouveaux conteneurs, binaires, lecteur de simulation, fichiers d’éditeur natif et tests numériques sont répertoriés dans `build-fusion-upstream/files-upstream.txt`.
- **Fusionnés automatiquement.** `lib/CMakeLists.txt`, `lib/include/irritator/macros.hpp`, `lib/src/parameter.cpp` et `lib/src/project.cpp`. `helpers.hpp` a également fusionné automatiquement puis a été corrigé pour le contrôle du nombre de noms de ports.
- **Résolution manuelle.** Les huit chemins de D.
- **Compatibilité.** `lib/src/embedded-simulation.cpp`, `lib/src/binary.cpp`, `lib/include/irritator/binary-simulation.hpp`, `event.hpp`, les sources et fixtures du runner et les preuves 8P/8P bis.
- **Suppressions du parent.** `timeline.hpp`, `timeline.cpp` et `archiver.cpp`. Le node editor du parent remplace les anciens fichiers `imnodes*`.
- **Scientifique historique.** Les données du lac de Guiers, les modèles spatiaux, les exemples de graphes du HEAD initial, les expériences Web et leurs contrats restent dans les emplacements historiques.

## L. État final et recommandations

Les validations de compilation et de non-régression sont en cours. Le dépôt ne doit être enregistré qu’après examen des écarts chiffrés et des limites restantes.

