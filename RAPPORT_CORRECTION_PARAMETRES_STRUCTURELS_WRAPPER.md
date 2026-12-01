# Correction des paramètres structurels des `simulation_wrapper`

## Reproduction

La correction est réalisée sur `diffusion`, à partir de `adc6b5b7f2bee32f59242f9d61efa950fad3e828`. Ce commit intègre `a78c00164e291392a82781f7363fd7490dc3c040`, qui applique les paramètres propres à chaque instance. `77dddd29db2347176b338185c38c96faf77b98a5` est la référence avant cette intégration.

1. Enregistrer un `.pirt` parent avec un wrapper configurable dont le composant `.irt` définit `scenario-results=0`. Le wrapper a un facteur et une sélection, soit deux sorties.
2. Passer `scenario-results` à `1` dans le `.irt`, puis rouvrir le `.pirt` existant. Le projet se charge et le graphe compilé a six sorties. Le tableau enregistré dans le `.pirt` contient toujours `reals[0]=0`.
3. Initialiser le projet. Sur `adc6b5b7`, les exécutions Debug et Release du témoin `pirt-campaign edited` échouent avec `simulation_wrapper_output_error` (62). Le témoin `stable` aboutit à 230 et 240 à `t=10`. Sur `77dddd29`, le graphe à six sorties s’initialise, avec 30 et 40 dans le témoin, car le projet enfant utilise alors les valeurs d’origine de l’intégrateur.

## Cause et classification

Au chargement d’un `.pirt`, le lecteur résout le chemin du composant de tête et construit le graphe via `project::set()`. `make_tree_leaf()` copie d’abord les paramètres du composant. `make_tree_simulation_leaf()` résout la simulation embarquée, place son identifiant dans l’espace d’identifiants du moteur et dimensionne les ports. Les connexions du graphe sont ensuite établies sur ces ports. Le lecteur charge les surcharges du projet par chemin d’instance. Le sérialiseur `.pirt` écrit les quatre réels et les quatre entiers de chaque surcharge, y compris les champs structurels et l’identifiant capturés à la création du projet.

Pour `F` facteurs, `S` sélections et des indicateurs `R`, `D`, `E` valant zéro ou un, les tailles sont `entrées = 2 + F + D` et `sorties = (R ? 2(F + S) + 2 : F + S) + D + 5E`. `simulation_wrapper::initialize()` vérifie les deux tailles à partir du descripteur embarqué et des indicateurs que `parameter::copy_to()` a chargés dans le modèle.

| Champ | Nature et rôle | Source effective après correction |
| --- | --- | --- |
| `reals[0]` | Structurel. Active les résultats par scénario (`R`) et ajoute `F + S + 2` sorties. | Composant compilé |
| `reals[1]` | Comportemental, représenté par un entier de 0 à 1023 dans le tableau des réels. Le masque `required_inputs` détermine les valeurs de facteurs requises pour exécuter une campagne. Les ports de facteurs sont construits à partir de `F`. | Surcharge de l’instance, soumise aux validations du moteur |
| `reals[2]` | Structurel. Active le plan dynamique (`D`), avec une entrée et une sortie supplémentaires. | Composant compilé |
| `reals[3]` | Structurel. Active le statut d’exécution (`E`), avec cinq sorties supplémentaires. | Composant compilé |
| `integers[0]` | Comportemental. Mode `complete`, `bag`, `time`, `until` ou `during`. Il règle l’avancement des simulations filles. | Surcharge de l’instance, soumise aux validations du moteur |
| `integers[1]` | Référence. Désigne le composant de simulation dans le `.irt`, puis la ressource embarquée propre au graphe compilé. | Identifiant compilé |
| `integers[2]`, `integers[3]` | Métadonnées numériques historiques `factors` et `selections`. Le `.irt` les écrit à partir des listes de la simulation référencée. | Métadonnées recopiées sans effet sur le modèle. Listes du composant pour les ports. |

Les valeurs numériques simulées, comme `X`, `dQ` et les valeurs des facteurs, appartiennent aux modèles de la simulation enfant. Le nombre et l’ordre des facteurs et des sélections, ainsi que les connexions déclarées dans le composant, font partie de la structure. Les options et limites du descripteur embarqué participent à la validation et à l’exécution. En particulier, le statut doit correspondre à `execution.enabled`. Le plan dynamique et le statut imposent le mode `complete` et les résultats par scénario. Le plan dynamique vérifie également le masque des facteurs simples, les cardinalités et l’horizon.

Sur `adc6b5b7`, `apply_instance_parameters()` préserve l’identifiant embarqué, puis copie les réels du projet en bloc. L’appel suivant à `parameter::copy_to()` remplace les indicateurs du modèle alors que ses ports sont déjà construits. Dans le témoin, le calcul à l’initialisation passe de six sorties attendues à deux. Le même mécanisme touche le plan dynamique et le statut d’exécution, même lorsque deux configurations ont fortuitement le même nombre de sorties.

## Stratégies examinées

| Stratégie | Conséquence |
| --- | --- |
| Préserver les champs structurels et la référence compilée pendant l’application des surcharges | Le graphe et le wrapper utilisent la même configuration, tandis que les paramètres comportementaux et numériques gardent la portée de leur instance. Compatible avec les `.pirt` existants. |
| Déduire les indicateurs de la taille des ports | La formule peut donner le même nombre de sorties pour des indicateurs différents. Pour `F + S = 3`, les résultats de scénarios et le statut ajoutent chacun cinq sorties. La validité de ces combinaisons relève des contrôles sémantiques. |
| Donner la priorité aux champs structurels du `.pirt` et compiler ou reconstruire selon ces champs | Cela déplacerait vers le projet la définition des ports et des connexions, aujourd’hui issue du composant. Il faudrait définir le remappage des connexions et de la ressource embarquée. |
| Écarter toute surcharge d’un wrapper ou assouplir les vérifications à l’initialisation | La première variante perd les réglages propres à l’instance. La seconde laisserait le moteur interpréter les messages avec un contrat de ports incohérent. |

La première stratégie a été retenue. Dans `apply_instance_parameters()`, les réels 0, 2 et 3 sont recopiés depuis `simulation::parameters` dans la surcharge locale, comme l’identifiant compilé l’était déjà. Le même chemin sert à l’initialisation d’un projet et à la préparation du prototype d’une simulation embarquée. Le calcul des ports, les validations, les formats de fichiers et les données sauvegardées du projet restent tels qu’ils étaient.

La campagne clone le prototype enfant après l’application des surcharges du projet enfant. Elle écrit ensuite chaque facteur dans `reals[0]` du modèle enfant contrôlé, avant l’initialisation du clone. La configuration des facteurs prise en charge par `simulation_component::can_be_factor()` vise les modèles admissibles du projet enfant, dont les constantes et les intégrateurs. Dans le témoin, les pentes 3 et 4 remplacent la pente de base 99, pendant que l’intégrateur conserve `X=200` et `dQ=0,25`.

## Fichiers modifiés

- `lib/src/project.cpp` préserve les trois champs structurels lors de la fusion des paramètres du projet avec ceux du graphe.
- `test/project-wrapper-parameters.cpp` exerce les changements de structure et le paramétrage des campagnes sur des projets sauvegardés et rouverts.
- `test/CMakeLists.txt` enregistre le test permanent dans CTest.
- `RAPPORT_CORRECTION_PARAMETRES_STRUCTURELS_WRAPPER.md` consigne la reproduction, le diagnostic et la validation.

## Validation Debug et Release

Les témoins et le test sur les originaux ont été rejoués avec les binaires de `adc6b5b7` avant recompilation. Les résultats des suites de référence proviennent des journaux de l’intégration. Le nouveau test a été lié séparément aux bibliothèques archivées de `adc6b5b7`. Les validations corrigées utilisent les configurations MSVC x64 `x64-Debug` et `x64-Release` du dépôt. Chaque suite auxiliaire est liée à la bibliothèque du mode correspondant.

| Vérification | Avant, Debug et Release | Après, Debug et Release |
| --- | --- | --- |
| CTest du moteur | 20/20 dans chaque mode | 21/21 dans chaque mode (59,59 s en Debug, 21,24 s en Release) |
| Cas du test permanent `test-project-wrapper-parameters` | 3/11. Les 8 transitions structurelles échouent. | 11/11 |
| `test-project-parameters` en exécution directe | 124 assertions, 6 cas | 124 assertions, 6 cas |
| `test-project-parameters` sur les fichiers originaux | 84 assertions, 3 cas | 84 assertions, 3 cas |
| Témoin `pirt-campaign stable` | 230 et 240 à `t=10` | 230 et 240 à `t=10` |
| Témoin `pirt-campaign edited` | Erreur d’initialisation 62, 6 sorties compilées | 230 et 240 à `t=10`, 6 sorties compilées |
| Extensions natives | 49/49 | 49/49 |
| Observateur d’état 8P bis | 13/14 | 13/14 |
| Suites ciblées du protocole JSON | 273/276 | 273/276 |
| Comparaison directe des exemples JSON | 9 sorties de référence | 9 documents JSON identiques à la référence |

Le test permanent couvre la sauvegarde et la réouverture, deux configurations cohérentes, l’activation et la désactivation de chacun des trois indicateurs, ainsi que les transitions où les trois changent ensemble. Sur `adc6b5b7`, les transitions des résultats de scénarios et du statut échouent avec le code 62. Les transitions du plan dynamique, y compris les transitions combinées, échouent avec le code 61, car le moteur contrôle d’abord les entrées. Le test vérifie aussi deux wrappers partageant la même définition, avec leurs ressources distinctes et leurs campagnes déclenchées à des instants différents. Les campagnes sont rejouées après réinitialisation. Un cas dédié surcharge le mode `during` sur une instance et le masque des entrées requises sur l’autre.

Les témoins corrigés confirment `X(0)=200` et `dQ=0,25` dans les deux modes. Les tests sur fichiers ont lu les originaux sous `C:/Users/cedouard/AppData/Local/irritator-0.1/components/mestests`. Le test crée ses variantes dans un dossier temporaire. Les empreintes SHA-256 des originaux sont restées identiques avant et après l’exécution.

| Original | SHA-256 |
| --- | --- |
| `param-test.irt` | `729CE0D9B5072EEA4E7FA8C6F6346FA1A9515E81CADD89E1016CBA7B7C9AE3BB` |
| `param-test-project.pirt` | `CF0626E94700183B928140DB93E3951EF4A84D32578DB71B5331CCDEA839B1C9` |

Les comparaisons directes couvrent les réponses entières du runner, y compris les compteurs, les événements, les observations et les trajectoires. Les neuf cas sont la hiérarchie imbriquée, le wrapper affine, le wrapper Schaefer, la rétroaction Schaefer, la triade T*, le plan dynamique, les budgets d’exécution, la validation prospective et les trajectoires filles 8O.

Les suites ciblées ont été exécutées avec Node.js 24.22.3. Chaque total est identique avant et après correction en Debug et Release.

| Suite | Réussites |
| --- | --- |
| Hiérarchies | 20/22 |
| Wrapper v3 | 70/70 |
| Facteurs et distributions 7F | 87/87 |
| Trajectoires et objectifs 7G | 35/35 |
| Plans dynamiques 8H | 19/19 |
| Limites et budgets 8J | 17/18 |
| Trajectoires et scénarios 8O | 25/25 |

### Écarts historiques

- **8P bis.** Le cas `exact-historical-and-instrumented-qss-traces` reste en échec face à l’oracle historique. La trace produite garde le SHA-256 `3CA3D8223228E0E52DCA6020F8E21ADBA1C5F67207BDA01F17BCB2D5A441D376`, identique sur `77dddd29`, `adc6b5b7` et le moteur corrigé, en Debug et Release. Le contrôle qui compare les traces physiques avec et sans observation réussit.
- **Hiérarchies JSON.** Les cas `hierarchy-sum` et `hierarchy-nested` produisent 9 appels au moteur pour une attente historique de 14, dans les deux modes et avec les deux bibliothèques. La réponse complète de `hierarchy-nested` est identique dans la comparaison directe.
- **8J.** Le cas de deux wrappers couplés produit 8 appels enfants par campagne pour une attente historique de 10. Le même compteur est observé en Debug et Release avant et après correction.

## Limites du format actuel

Le `.irt` du wrapper sérialise `scenario-results`, `run-type`, la référence `sim` et les comptes `factors` et `selections`. Le test permanent couvre la modification de `scenario-results` sur disque. Il injecte le plan dynamique et le statut d’exécution dans le composant en mémoire avant la compilation du graphe, puis rouvre un vrai `.pirt` avec les anciens indicateurs. Le test renseigne `execution.enabled` sur la ressource compilée pour les cas qui le requièrent. Les suites natives et JSON exercent aussi ces modes via l’adaptateur existant. La sérialisation binaire de l’état de simulation, distincte du `.pirt`, conserve ses propres champs et contrôles de ports.

Après modification du composant, une surcharge comportementale peut toujours déclencher les contrôles existants du plan dynamique ou du statut d’exécution, par exemple avec un mode `during` alors que le plan exige `complete`. Les anciens indicateurs peuvent rester présents dans les données sauvegardées du projet. L’initialisation utilise les indicateurs issus de la compilation.

## Rejouer les vérifications

Ces commandes s’exécutent depuis la racine du dépôt dans une console MSVC x64 avec les répertoires de compilation préparés pour cette recette.

```powershell
$mode = 'Debug'  # ou 'Release'
$engine = "out/build/idiff/post-$mode/engine"
cmake --build $engine --parallel 2
ctest --test-dir $engine --output-on-failure --timeout 180 -j 2
ctest --test-dir $engine --output-on-failure -R '^test-project-wrapper-parameters$'
& "$engine/test/test-project-parameters.exe"
& "$engine/test/test-project-parameters.exe" 'C:/Users/cedouard/AppData/Local/irritator-0.1/components'
& "out/build/idiff/post-$mode/probe/pirt-campaign.exe" post stable
& "out/build/idiff/post-$mode/probe/pirt-campaign.exe" post edited
ctest --test-dir "out/build/idiff/post-$mode/runner" --output-on-failure -E '^runner-' -j 2
ctest --test-dir "out/build/idiff/post-$mode/8p-bis" --output-on-failure -j 2
```

Les journaux du moteur sont sous `out/build/structural-wrapper/{Debug,Release}`. Les témoins, les extensions natives, les originaux, les sept suites JSON et `direct-comparison.json` sont sous `out/build/structural-wrapper/validation`. Les échecs du test permanent lié à la référence sont dans `out/build/structural-wrapper/test-harness/baseline-{Debug,Release}.log`.

`diffusion` et sa référence de suivi locale `origin/diffusion` pointent toujours sur `adc6b5b7`. Les changements de cette intervention sont dans l’arbre de travail. `git diff --check` et `git diff --cached --check` réussissent.
