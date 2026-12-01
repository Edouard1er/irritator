# Validation de l’intégration du correctif des paramètres dans `diffusion`

## Contexte Git

Validation du 1er décembre 2026 sous Windows x64 dans `D:\these\irritator`. Au début, l’arbre de travail et l’index étaient propres.

| Référence | Commit |
|---|---|
| `HEAD`, `diffusion`, référence de suivi locale `origin/diffusion` | `adc6b5b7f2bee32f59242f9d61efa950fad3e828` |
| Premier parent de la fusion, utilisé comme référence avant intégration | `77dddd29db2347176b338185c38c96faf77b98a5` |
| Second parent de la fusion, porteur du correctif | `a78c00164e291392a82781f7363fd7490dc3c040` |

Le diff du premier parent vers la fusion et le patch de `a78c0016` ont la même empreinte `git patch-id --stable`, `a99df766de4cac91eb221ddfe5c8c0861892829a`. La comparaison des lignes ajoutées et supprimées, sans contexte de diff, donne également le même résultat par fichier. Les cinq chemins concernés sont `lib/include/irritator/modeling.hpp`, `lib/src/project-simulation.cpp`, `lib/src/project.cpp`, `test/CMakeLists.txt` et `test/project-parameters.cpp`. Les quatre sous-modules pointent sur les mêmes commits dans les deux révisions.

Les résultats de master cités dans la demande servent de repère (20 tests CTest, 124 assertions générales et 84 assertions sur les fichiers de reproduction). La recherche du rapport `RAPPORT_CORRECTION_PARAMETRES_INSTANCES.md` à la racine de l’arbre de travail et dans l’historique Git local n’a renvoyé aucun fichier. La référence avant fusion a donc été reconstruite directement depuis `77dddd29` avec `git archive`, sous `out/build/idiff/pre`. Les sources des sous-modules y ont été extraites aux commits enregistrés par Git. Le dépôt est resté sur `diffusion`.

## Mécanisme vérifié

- Le lecteur JSON résout chaque chemin d’instance du `.pirt` et charge la surcharge dans `project::parameters`. À chaque `project::simulation_init()`, `apply_instance_parameters()` écrit la surcharge dans `simulation::parameters` avant l’initialisation des observations, des sources et des modèles. La correspondance utilise l’identifiant complet du modèle, ce qui préserve l’indépendance de deux occurrences d’un même composant.
- L’application conserve les identifiants compilés des `hsm_wrapper` et `simulation_wrapper`. Elle recalcule les constantes dérivées du nombre de connexions à partir de la structure du composant.
- Pour un projet embarqué, `project_to_simulation::get()` copie le descripteur et applique les surcharges au prototype de simulation copié. Le wrapper clone ce prototype pour chaque scénario. La campagne écrit les facteurs dans les paramètres des clones avant de les initialiser, ce qui conserve la priorité des facteurs sur la coordonnée qu’ils contrôlent.
- Le runner existant construit ses graphes et lie les wrappers via son adaptateur natif, puis initialise directement la simulation. Ses suites complètent le test des fichiers `.pirt`, qui emprunte l’entrée `project::simulation_init()` également utilisée par l’éditeur Dear ImGui.

## Nouvelle régression de compatibilité

Le témoin natif `pirt-campaign` enregistre un projet parent avec un `simulation_wrapper` configurable et `scenario-results=0`. Il active ensuite cette option dans le fichier de composant `.irt`, puis rouvre le `.pirt` existant. Le graphe compilé possède alors six ports de sortie pour un facteur et une sélection. Le `.pirt` contient toujours la valeur zéro enregistrée à la création.

Sur `77dddd29`, le même projet s’initialise et exécute ses deux scénarios en Debug et Release. Il conserve la configuration compilée avec six sorties. Sur `adc6b5b7`, le chargement du projet aboutit en Debug et Release, puis `project::simulation_init()` échoue avec `simulation_wrapper_output_error` (code 62). `make_tree_simulation_leaf()` dimensionne les ports d’après la définition du composant. Ensuite, `apply_instance_parameters()` conserve l’identifiant de la simulation embarquée mais réécrit `reals[0]` avec la valeur enregistrée dans le `.pirt`. `simulation_wrapper::initialize()` attend alors deux ports, alors que le graphe en contient six. Le témoin a utilisé le sérialiseur normal du projet pour produire le `.pirt`.

Le scénario témoin où la configuration du composant et celle du projet concordent passe après fusion dans les deux modes. Il lance une campagne à deux scénarios à partir d’un projet enfant `.pirt`. L’intégrateur conserve `X=200` et `dQ=0,25`, pendant que les facteurs 3 et 4 prennent la priorité sur la pente de base 99. À `t=10`, les valeurs observées sont respectivement 230 et 240, à `10⁻⁸` près.

Les champs de plan dynamique et de statut d’exécution participent eux aussi au dimensionnement des ports et figurent dans le même tableau de réels. Le cas reproduit ici porte sur `scenario-results`.

## Compilation et suites

CMake 4.0.3, Ninja de Visual Studio 2026 et MSVC x64 19.52.37029. Les configurations `x64-Debug` et `x64-Release` du dépôt ont servi à compiler la bibliothèque native et Dear ImGui sur `adc6b5b7`, respectivement dans `out/build/idiff/post-Debug/engine` et `out/build/idiff/post-Release/engine`. La référence utilise les répertoires `pre-Debug` et `pre-Release`, avec la bibliothèque et les 19 cibles natives requises par son CTest. Chaque suite d’extensions est liée à la bibliothèque de la révision et de la configuration correspondantes.

| Vérification | `77dddd29` Debug | `77dddd29` Release | `adc6b5b7` Debug | `adc6b5b7` Release |
|---|---:|---:|---:|---:|
| CTest du moteur | 19/19 (81,74 s) | 19/19 (24,41 s) | 20/20 (106,59 s) | 20/20 (41,67 s) |
| Nouveau test, exécution directe | 21 assertions en échec | 21 assertions en échec | 124 assertions réussies | 124 assertions réussies |
| Nouveau test sur les copies exactes | 15 assertions en échec | 15 assertions en échec | 84 assertions réussies | 84 assertions réussies |
| Campagne `.pirt`, composant inchangé | 2 scénarios, 30 et 40 | 2 scénarios, 30 et 40 | 2 scénarios, 230 et 240 | 2 scénarios, 230 et 240 |
| Campagne `.pirt`, sorties du composant modifiées après sauvegarde | 2 scénarios, 30 et 40 | 2 scénarios, 30 et 40 | Erreur 62 | Erreur 62 |

Le nouveau test a été lié séparément aux bibliothèques de `77dddd29` pour qualifier les échecs attendus sur la référence. Dans le cas de reproduction, `X=200` est présent dans le projet mais la simulation de référence suit la trajectoire 0 → 20. Le témoin de campagne de référence conserve également `dQ=0,01` et `X=0` pour le projet enfant. Ces écarts précèdent la fusion. Les durées CTest ont été relevées sur la même machine, pendant des compilations concurrentes.

Les exécutions directes de `test-project-parameters` valident les changements répétés des paramètres, la sauvegarde et la réouverture, le rembobinage, deux instances indépendantes, le calcul des constantes structurelles et la préservation de l’identifiant de simulation embarquée. L’exécution avec les copies de reproduction vérifie notamment la trajectoire `X(0)=200` et `X(10)=220`.

| Copie de reproduction | SHA-256 |
|---|---|
| `param-test.irt` | `729CE0D9B5072EEA4E7FA8C6F6346FA1A9515E81CADD89E1016CBA7B7C9AE3BB` |
| `param-test-project.pirt` | `CF0626E94700183B928140DB93E3951EF4A84D32578DB71B5331CCDEA839B1C9` |

Les copies se trouvent dans `out/build/parametres-fixtures/mestests`. Le test travaille dans son propre répertoire temporaire et y réenregistre ses variantes.

## Non-régression des extensions de diffusion

| Vérification | `77dddd29` Debug | `77dddd29` Release | `adc6b5b7` Debug | `adc6b5b7` Release |
|---|---:|---:|---:|---:|
| CTest des extensions natives | 49/49 (18,04 s) | 49/49 (16,96 s) | 49/49 (58,89 s) | 49/49 (37,17 s) |
| CTest 8P bis | 13/14 (6,54 s) | 13/14 (4,49 s) | 13/14 (17,99 s) | 13/14 (16,87 s) |

Les 49 cas natifs comprennent 21 cas propres aux wrappers. Ils couvrent les simulations couplées et les deux occurrences indépendantes, les réinitialisations, les facteurs simples, fixes et aléatoires, les variantes additives et multiplicatives, le produit cartésien, les critères de sélection et les objectifs pondérés. Les autres cas couvrent notamment les campagnes à plan dynamique, les trajectoires filles, la rétroaction et les limites d’exécution.

Les neuf exemples JSON ont produit des réponses identiques par scénario avant et après la fusion, en Debug et Release. La comparaison porte sur tout le document de sortie du runner, y compris les dates, les compteurs, les observations et les événements de campagne lorsque présents. Elle couvre la hiérarchie imbriquée, les wrappers affine et Schaefer, la rétroaction Schaefer, la triade T*, le plan dynamique, les limites d’exécution, la validation prospective et les six trajectoires filles 8O. Les empreintes et les nombres d’événements sont dans `direct-comparison-Debug.json` et `direct-comparison-Release.json`.

### Suites du protocole JSON

Les sept suites ciblées, exécutées avec Node.js 24.22.3 et les mêmes contrats, donnent chacune les résultats ci-dessous dans les quatre combinaisons révision et configuration. Le total est de 273 réussites sur 276. Les trois échecs sont détaillés dans les écarts préexistants.

| Suite | Réussites / total |
|---|---:|
| Hiérarchies | 20/22 |
| Wrapper v3 | 70/70 |
| Facteurs et distributions 7F | 87/87 |
| Trajectoires et objectifs 7G | 35/35 |
| Plans dynamiques 8H | 19/19 |
| Limites et budgets 8J | 17/18 |
| Trajectoires et scénarios 8O | 25/25 |

### Écarts préexistants

- **8P bis.** `exact-historical-and-instrumented-qss-traces` échoue dans les quatre exécutions vis-à-vis du même oracle historique hexadécimal. Les traces produites par `77dddd29` et `adc6b5b7` ont le même SHA-256 en Debug et Release, `3CA3D8223228E0E52DCA6020F8E21ADBA1C5F67207BDA01F17BCB2D5A441D376`. Le test qui compare la simulation instrumentée à la simulation sans observation passe sur les 36 cas dans les deux révisions. Le rapport `RAPPORT_FUSION_UPSTREAM_MASTER_DIFFUSION.md` décrit l’origine de l’écart historique sur les remises à zéro et la transition confluente.
- **Hiérarchies JSON.** Les assertions de `hierarchy-sum` et `hierarchy-nested` attendent 14 appels au moteur. Les deux révisions en produisent 9, dans les deux modes. Le scénario imbriqué donne une réponse identique dans la comparaison directe.
- **Campagnes 8J.** Le cas des deux wrappers couplés attend 10 appels enfants par campagne et en reçoit 8, avec les mêmes identifiants de scénarios dans les deux révisions. Le cas a été rejoué isolément sur `77dddd29` dans les deux configurations.

## Périmètre et état final

Les vérifications portent sur le moteur natif Windows x64, les exécutables Dear ImGui compilés et les suites de calcul ciblées. Les binaires du runner ont été testés localement via stdin. Le parcours manuel Dear ImGui, les services HTTP, le frontend et l’exécution de l’expérience 4 restent hors du périmètre de cette recette.

Le journal d’allocations `irt-mem.txt`, généré par le moteur pendant les tests, a été rétabli à son contenu initial. Les empreintes des deux fichiers de reproduction sont inchangées. `git status --short --branch` relève uniquement ce nouveau rapport, `git diff --stat` est vide et les contrôles `git diff --check` et `git diff --cached --check` passent. `diffusion` et sa référence de suivi locale pointent toujours sur `adc6b5b7`. Aucun commit, push, changement de branche ou fusion n’a été effectué.

## Reproduction locale

Les journaux de compilation et les résultats CTest au format JUnit sont sous `out/build/idiff/{pre,post}-{Debug,Release}`. Depuis la racine, après chargement de `vcvars64.bat`, remplacer `<mode>` par `Debug` ou `Release` et `<dossier>` par le répertoire de validation voulu.

```powershell
cmake --preset x64-<mode> -B out/build/idiff/post-<mode>/engine -DCMAKE_MAKE_PROGRAM=<ninja>
cmake --build out/build/idiff/post-<mode>/engine --parallel 3
ctest --test-dir out/build/idiff/post-<mode>/engine --output-on-failure --timeout 180 -j 2
& out/build/idiff/post-<mode>/engine/test/test-project-parameters.exe
& out/build/idiff/post-<mode>/engine/test/test-project-parameters.exe out/build/parametres-fixtures
ctest --test-dir <dossier>/runner --output-on-failure -E '^runner-' -j 2
ctest --test-dir <dossier>/8p-bis --output-on-failure -j 2
& <dossier>/probe/pirt-campaign.exe post stable
& <dossier>/probe/pirt-campaign.exe post edited
```

Le témoin est dans `out/build/idiff/probe/pirt-campaign.cpp`. Pour rejouer la référence, utiliser le binaire lié à `77dddd29` et le premier argument `pre`. Les paramètres compilés, le nombre de sorties, les facteurs, les valeurs de l’intégrateur et l’erreur d’initialisation sont consignés dans `pirt-campaign-stable.log` et `pirt-campaign-edited.log`.
