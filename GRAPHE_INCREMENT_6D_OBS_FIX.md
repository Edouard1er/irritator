# Irritator · Qualification 6D-OBS-FIX

## Décision d’intégration

Le patch exact corrige les observations des deux projets 6D et conserve leur exécution DEVS. **Son intégration locale reste bloquée par OBS-H.** Deux divisions terminales à entrées constantes, finies et non nulles, passent d’une courbe constante égale à 1 à une série de `NaN`. Dans un troisième essai, les trois coefficients émis sont finis et l’observation renvoie néanmoins `NaN` à l’événement. Les scénarios 6D et les suites historiques couvrent des échelles moins extrêmes et n’exposent pas cette régression.

La qualification a utilisé le patch proposé sans adaptation dans une copie isolée. Le contrôle `git apply --check build-graphe-6d-obs/proposed-core.patch` réussit sur `2630fa79a35563def655bdc8c40cd7db75c375f0`, avant et après les essais. Le dépôt de travail contient toujours l’en-tête de référence. Le diff candidat comporte 39 ajouts et 17 suppressions dans `core.hpp`. Les essais reproductibles restent hors des suites de production tant que la condition d’intégration échoue. [Patch exact](build-graphe-6d-obs/proposed-core.patch) · [Identifiants Git des deux en-têtes](build-graphe-6d-obs-fix/core-hashes.txt) · [Tests analytiques](docs/graphe-6d/obs-fix/qss-observation.cpp)

## Audit du diff

L’audit a repris les trois rapports, le générateur de proposition, la sonde native et les preuves 6D précédentes. La comparaison des cinq régions modifiées confirme que l’intégralité du diff se situe dans les fonctions `observation()`. Les versions QSS1 des cinq familles et l’observation QSS3 du gain conservent leur calcul. [6D](GRAPHE_INCREMENT_6D.md) · [6D-Natif](GRAPHE_INCREMENT_6D_NATIVE.md) · [6D-OBS](GRAPHE_INCREMENT_6D_OBS.md) · [Générateur](docs/graphe-6d/obs/propose.mjs) · [Sonde native](docs/graphe-6d/obs/probe.cpp)

| Famille | QSS1 | QSS2 | QSS3 |
| --- | --- | --- | --- |
| `abstract_sum` | Somme scalaire | Somme des pentes transmise | Branche d’ordre 3 atteinte et courbure égale au double de la somme des coefficients quadratiques |
| `abstract_wsum` | Somme pondérée scalaire | Pente pondérée transmise | Courbure égale au double du coefficient quadratique pondéré |
| `abstract_multiplier` | Produit scalaire | Pente `a₀b₁ + a₁b₀` transmise | Courbure `2(a₀b₂ + a₁b₁ + a₂b₀)` |
| `abstract_gain` | Gain scalaire | Pente `k a₁` transmise | Courbure `2k a₂` déjà correcte |
| `abstract_division` | Division scalaire | Quotient tronqué d’ordre 1 évalué à l’âge demandé | Quotient tronqué d’ordre 2 évalué à l’âge demandé |

La surcharge `qss_observation(X,u,t,e)` fournit `X+ue` et laisse la pente à zéro dans le brut. La surcharge à cinq arguments reçoit une dérivée seconde `mu` et renvoie `(t, X+ue+mu·e²/2, u+mu·e, mu)`. Le candidat lui passe `mu=0` en QSS2 et `mu=2a₂` en QSS3. La surcharge à six arguments ajoute le terme cubique de l’intégrateur et reste intacte. Le choix de l’interpolateur reste fixé par le type natif. [Surcharges](lib/include/irritator/core.hpp#L2882) · [Resampler](lib/src/observer.cpp)

## OBS-G · Discontinuité QSS2

Le gain natif reçoit le polynôme constant 0 à 0 j, puis `1−16e` à 1 j. Les deux messages de sortie sont `(0, 0, 0)` et `(1, −16, 0)` dans les deux builds. À 1 j, le brut de la transition externe vaut 0, puis le brut de la micro-étape suivante vaut 1. La limite gauche physique est 0 et la valeur droite est 1. Le candidat transmet aussi la pente droite −16. À la finalisation de 1,125 j, la valeur brute et le point scellé valent −1 dans les deux builds. La pente brute finale vaut 0 sur le témoin et −16 sur le candidat.

| Date (j) | Valeur analytique côté gauche | Hermite témoin | Hermite candidat |
| --- | ---: | ---: | ---: |
| 0,25 | 0 | 0,15625 | 0,90625 |
| 0,5 | 0 | 0,5 | 2,5 |
| 0,75 | 0 | 0,84375 | 3,09375 |
| 1, valeur droite | 1 | 1 | 1 |

Le resampler historique garde le dernier brut à une même date et interpole avec les deux extrémités. Le témoin lisse déjà le saut par anticipation. Avec la pente restaurée, le même Hermite amplifie le lissage et dépasse les deux valeurs du saut. Les valeurs candidates suivent exactement le cubique `19u²−18u³` sur l’intervalle. Le dépassement est nouveau dans cette courbe. Sa cause est l’usage historique d’un segment unique au travers du saut, avec une pente désormais conforme au message. Les deux états bruts, les limites du modèle et les messages permettent de distinguer ces phénomènes. [Trace témoin](build-graphe-6d-obs-fix/analytical-baseline-edge.log) · [Trace avec le candidat](build-graphe-6d-obs-fix/analytical-proposal-edge.log)

## OBS-H · Division à dénominateur variable

Les messages émis sont comparés à des coefficients calculés analytiquement, puis les bruts à la valeur, à la pente et à la courbure du polynôme d’ordre correspondant. Pour `a=(6,4,2)`, la table donne les trois coefficients du cas QSS3. Les cas QSS2 et QSS1 retiennent respectivement les deux premiers coefficients et le premier. Pour la réciproque de `b`, `c₀=1/b₀`, `c₁=−b₁/b₀²` et `c₂=b₁²/b₀³−b₂/b₀²`. Les coefficients du quotient sont la convolution de `a` avec `c`, tronquée à l’ordre du message.

| Dénominateur | Coefficients QSS3 attendus et mesurés |
| --- | --- |
| Constant `2` | `(3, 2, 1)` |
| Affine `2+e` | `(3, 0.5, 0.75)` |
| Quadratique `2+e−0,5e²` | `(3, 0.5, 1.5)` |
| Proche de zéro `2⁻³⁰ + 2⁻³¹e` | `(6 442 450 944, 1 073 741 824, 1 610 612 736)` |
| Traverse zéro à `e=0,5` pour `2−4e` | `(3, 8, 17)` |
| Touche zéro à `e=1` pour `2−4e+2e²` | `(3, 8, 14)` |

Le candidat réussit ces six essais aux âges 0, 0,25, 0,5, 0,75 et 1. Dans le cas traversant, le polynôme QSS3 donne 11,25 à `e=0,5`. Dans le cas tangent, il atteint 25 à `e=1`. Ces valeurs finies sont celles de l’approximation locale déjà émise. Un zéro entre événements ne déclenche aucun test de singularité. Pour `b₀=+0` et `b₀=−0`, les trois niveaux conservent le même statut `abstract_division_by_zero_error` sans émission et le brut `(t,+∞,0,0)`.

### Cas bloquants

| Cas reproductible | Témoin | Candidat |
| --- | --- | --- |
| QSS2 terminal, `a=b=2⁻⁶⁰⁰`, entrées constantes | Brut stabilisé et final à 1. Un point publié, puis déduplication. | `b₀²` sous-déborde à zéro. Le calcul `−0/0` contamine le brut stabilisé, le brut final et les six publications. |
| QSS3 terminal, `a=b=2⁻⁴⁰⁰`, entrées constantes | Même courbe à 1. | `b₀³` sous-déborde à zéro. Le calcul `0/0` contamine le brut stabilisé, le brut final et les six publications. |
| QSS3 avec port connecté, `a₀=b₀=2⁻³⁴⁰`, `a₂=2⁶⁸³`, autres coefficients nuls | Message fini `(1,0,2¹⁰²³)` et brut d’ancrage à 1. | Même message. `2z₂` déborde à `+∞`. Le brut d’ancrage devient `NaN` par multiplication par zéro. À l’âge 0,25, il vaut `+∞` alors que la valeur du polynôme reste finie. |

Les deux divisions terminales atteignent 1,125 j dans les deux builds. La régression est observable sans destinataire du message, puisque seule la collecte lit leur résultat. Les puissances de `b₀` existaient déjà dans la fonction d’émission. Le patch les réutilise dans l’observation, ce qui étend leur sous-débordement à une courbe précédemment finie. Le troisième essai isole un problème supplémentaire de conversion même lorsque les coefficients de sortie restent finis. [Cas et assertions](docs/graphe-6d/obs-fix/qss-observation.cpp) · [Trace témoin](build-graphe-6d-obs-fix/analytical-baseline-edge.log) · [Trace candidat reconstruit](build-graphe-6d-obs-fix/analytical-candidate-fresh.log)

Une qualification ultérieure devra fixer le comportement des bruts lorsque le quotient est fini mais que les formules intermédiaires ou la courbure débordent. La récurrence `z₀=a₀/b₀`, `z₁=(a₁−b₁z₀)/b₀`, `z₂=(a₂−b₁z₁−b₂z₀)/b₀` évite les puissances explicites de `b₀` dans les cas constants. Toute évolution de l’émission ou de la représentation d’une courbure non représentable exige une validation distincte.

## OBS-I · Temps écoulé, simultanéité et finalisation

Les quatre autres familles arithmétiques ont été vérifiées à `e=0` et `e=0,5` aux trois ordres. La division a aussi été vérifiée à plusieurs âges dans OBS-H. Dans la simulation dédiée, deux micro-étapes à 0 j produisent les messages `(5, 1, 0.25)` puis `(2.5, 0.5, 0.125)`. Les bruts stabilisés du candidat portent la valeur 2,5, la pente 0,5 et la courbure 0,25. L’horizon de 2,25 j précède le prochain événement prévu à 3 j. La dernière observation est datée de 2,25 j et porte `valeur=4,2578125`, `pente=1,0625` et `courbure=0,25`. Le dernier point publié est également à 2,25 j. Le témoin conserve la valeur 2,5 et le resampler déduplique toute la suite. [Traces et assertions](docs/graphe-6d/obs-fix/qss-observation.cpp)

## OBS-J · Conservation de l’exécution DEVS

Sur les modèles minimaux OBS-G et OBS-I, la trace complète est égale avec et sans observation dans chaque build. Les dates, modèles imminents, listes de transitions, ports et coefficients sont comparés par micro-étape. Sur chaque projet complet, quatre essais croisés combinent build témoin ou candidat et 0 ou 82 observateurs. L’empreinte d’émission inclut les dates, modèles imminents, ports et les trois coefficients au niveau binaire. Une seconde empreinte inclut les dates et les modèles effectivement en transition, groupés par type et dans l’ordre d’exécution. Les deux empreintes, les horizons et les nombres de pas concordent dans chaque groupe de quatre.

| Projet | Pas | Empreinte des émissions | Empreinte des transitions |
| --- | ---: | ---: | ---: |
| `WeightedPure.pirt` | 23 278 | `17959365682150612569` | `8845280620777717770` |
| `Weighted.pirt` | 12 261 | `9495741704219000682` | `5084990288091139368` |

Les empreintes d’émission concordent aussi avec 6D-OBS. Les trajectoires des huit biomasses sont identiques avant et après à chacune des dates de la grille commune, soit 80 008 valeurs en diffusion pure et 24 008 en croissance logistique. [Configurations et empreintes](build-graphe-6d-obs-fix/parity.json) · [Sonde augmentée](build-graphe-6d-obs-fix/probe-transitions.cpp)

## Résultats 6D

Quantum de **0,001 kg** sur les huit intégrateurs, resampler à **0,01 j**, restitution à **0,1 j**, horizons de **1 000 j** et **300 j**. Les binaires autonomes rejouent les projets d’origine. Les 82 trajectoires candidates concordent valeur par valeur avec le build expérimental 6D-OBS. Le témoin reconstruit reproduit également les 82 trajectoires de sa référence antérieure. Tous les diagnostics et toutes leurs dates extrêmes concordent avec le calcul 6D-OBS.

| Mesure sur la grille commune | Pure, témoin | Pure, candidat | Logistique, témoin | Logistique, candidat |
| --- | ---: | ---: | ---: | ---: |
| Densité au contrôle C0 à 1,8 j ou C1 à 15,4 j (kg/km²) | 111,387783374 | **108,146086080** | 20,674534765 | **27,805653265** |
| Maximum absolu de densité − B/A (kg/km²) | 3,242175574 | 0,001306394 | 7,131590649 | 0,001286963 |
| Maximum absolu de flux + reverse (kg/j) | 0,003452070 | 0 | 0,002886807 | 0 |
| Maximum absolu de dérivée − croissance − diffusion (kg/j) | 0,468681470 | 0 | 0,659005541 | 3,55 × 10⁻¹⁵ |
| Dérive maximale par rapport à 140 kg (kg) | 0,000957060 | 0,000957060 | — | — |
| Écart maximal de biomasse cellulaire à l’ODE (kg) | 0,000853263 | 0,000853263 | 0,011352959 | 0,011352959 |
| Écart maximal de densité à l’ODE (kg/km²) | 3,242558610 | 0,001492861 | 7,127626920 | 0,004771295 |

Les résidus sont propres à ces scénarios, à leur quantum et aux conventions d’observation. Les maxima complets comprennent aussi les comparaisons à l’ODE pour la croissance, la diffusion, les deux sens du flux, la dérivée et la masse totale. [Diagnostics intégraux](build-graphe-6d-obs-fix/diagnostics/diagnostics.json) · [Parité avec 6D-OBS](build-graphe-6d-obs-fix/parity.json)

## Comparaison CLI, Web et Dear ImGui

**CLI et Web.** Les exécutions CLI indépendantes associent les 82 chemins aux identifiants du manifeste par des essais à un seul abonnement. La comparaison lit les dates numériques des publications, retient la dernière à ±10⁻⁶ j de chaque instant cible, et reconstruit les valeurs dédupliquées à partir de l’export complet au pas de 0,01 j. Les doublons alignés passent de 42 à 58 en diffusion pure et de 50 à 65 en croissance. L’écart maximal entre le CLI et le JSON HTTP reste **zéro pour chacune des neuf sorties**, sur 1 066 164 valeurs appariées. [Comparaison témoin](build-graphe-6d-obs-fix/baseline-proof/comparison.json) · [Comparaison candidat](build-graphe-6d-obs-fix/candidate-proof/comparison.json)

**Bouton Simuler.** Le navigateur a soumis les deux scénarios à Fastify, configuré avec le runner candidat. Les 82 séries HTTP concordent avec le runner autonome. La sérialisation normalise dix zéros signés par scénario. À 1,8 j, Chrome affiche pour C0 **108,15 kg/km²**, **108,15 kg** et **−14,822 kg/j** de dérivée. À 15,4 j, il affiche pour C1 **27,81 kg/km²**, **55,61 kg** et **4,299 kg/j**. Les deux extrémités de E0_2 affichent −7,775 et +7,775 kg/j à 1,8 j. Celles de E1_3 affichent +0,054 et −0,054 kg/j à 15,4 j. Les mesures de densité dans les réponses restent distinctes de B/A à pleine précision. Le contrôle vérifie leur affichage ainsi que les contributions natives de croissance et de diffusion. Les tests Playwright ont aussi vérifié l’animation des particules et leur disparition à l’équilibre. [Chrome, diffusion](build-graphe-6d-obs-fix/candidate-proof/pure-corrected-browser.json) · [Chrome, croissance](build-graphe-6d-obs-fix/candidate-proof/logistic-corrected-browser.json)

**Dear ImGui.** Le binaire standard a été compilé avec la bibliothèque candidate et lancé. La fenêtre issue du lancement isolé en ligne de commande était inaccessible au pilotage visuel. La recette interactive a donc utilisé un second exécutable, avec les mêmes objets GUI et la même bibliothèque d’observation. Seuls la résolution du profil Windows, redirigée vers le dossier de preuve, et le sous-système de lancement ont été adaptés pour cette recette. Le registre utilisateur de preuve contient des copies des composants et des deux projets avec leurs 82 abonnements. Les deux projets ont été ouverts depuis cette bibliothèque, exécutés par le bouton Run en mode continu et contrôlés dans l’onglet Observations. L’interface affichait 100 %, 23 278 pas à 1 000 j et 12 261 pas à 300 j. [Build du binaire interactif](build-graphe-6d-obs-fix/gui-interactive/build.cmd)

Les fichiers `.irb` produits par Dear ImGui et leurs manifestes sont identiques octet pour octet aux sorties du CLI candidat. Leur conversion indépendante par `--convert` donne aussi les mêmes CSV. Cette comparaison porte sur les 82 observations, y compris `B`, `density`, `growth`, `diffusion`, `derivative`, `flux` et `reverse`. Les valeurs sur la grille Web découlent du même rapprochement temporel que pour le CLI. Les points de contrôle à pleine précision proviennent des fichiers d’observation. [Contrôle des bruts et manifestes](build-graphe-6d-obs-fix/gui-parity.json) · [Contrôle CSV](build-graphe-6d-obs-fix/gui-csv-parity.json)

## Volumes et temps

Mesures locales en Release. Les durées d’un seul passage incluent des charges de compilation et de test différentes selon les exécutions. Elles décrivent les runs observés. Le temps du CLI inclut la conversion. Le temps du runner inclut l’exécution native et la collecte. Le navigateur mesure du clic à l’apparition du lecteur.

| Mesure | Pure, témoin | Pure, candidat | Logistique, témoin | Logistique, candidat |
| --- | ---: | ---: | ---: | ---: |
| CSV CLI (octets) | 227 080 916 | 310 219 096 | 81 173 555 | 105 773 869 |
| Publications du CSV, hors en-tête | 4 216 424 | 5 800 026 | 1 508 019 | 1 979 962 |
| Durée CLI (s) | 3,85 | 4,44 | 1,63 | 1,44 |
| Préparation du runner autonome (ms) | 37,76 | 10,88 | 14,81 | 4,58 |
| Simulation et collecte du runner autonome (ms) | 190,11 | 97,26 | 66,29 | 34,33 |
| Valeurs JSON à 0,1 j | 820 082 | 820 082 | 246 082 | 246 082 |
| JSON HTTP Chrome, témoin 6D-Natif et candidat (octets) | 13 406 965 | 13 395 023 | 4 412 146 | 4 410 361 |
| Clic à lecteur, témoin 6D-Natif et candidat (s) | 3,05 | 2,51 | 1,21 | 1,51 |

La hausse de volume CSV provient de valeurs interpolées distinctes qui étaient auparavant répétées puis supprimées. La grille HTTP conserve sa taille et les deux réponses tiennent dans la limite 6D de 24 Mio. [Mesures CLI témoin](build-graphe-6d-obs-fix/baseline-proof/cli-execution.json) · [Mesures CLI candidat](build-graphe-6d-obs-fix/candidate-proof/cli-execution.json) · [Comptage des lignes](build-graphe-6d-obs-fix/cli-row-counts.json) · [Runner témoin](build-graphe-6d-obs-fix/baseline-proof/runner-metrics.json) · [Runner candidat](build-graphe-6d-obs-fix/candidate-proof/runner-metrics.json)

## Suites de non-régression

| Vérification | Résultat |
| --- | --- |
| OBS-A à OBS-F | Les deux exécutions reproduisent les comportements attendus pour chaque build. |
| Essais analytiques OBS-G à OBS-J | Les assertions de restauration des pentes, courbures et valeurs échouent sur le témoin et passent avec le candidat. Les trois cas bloquants d’OBS-H réussissent le contrôle de finitude sur le témoin et échouent avec le candidat. |
| `test-api`, `test-qss`, `test-sim-player`, `test-project-parameters`, `test-project-wrapper-parameters` | 5 réussites dans chaque build Release MSVC 19.52. |
| `observation-native-tests` | Réussite dans les deux builds, y compris la clôture et l’ordre des points. |
| Runner historique `tests.mjs` | 88 réussites et les 3 mêmes échecs dans chaque build. |
| API | Compilation TypeScript réussie. 43 réussites pour `backend.test` et `process.test`. En TCP réel, 9 réussites et un échec historique reproduit avec le témoin. |
| Frontend | Build Next.js 16.4.6 et contrôle TypeScript réussis. 686 tests Vitest dans 53 fichiers sous Node 24.22.3, comme au premier passage sous Node 26.13.0. |
| Playwright Chrome | 11 réussites sur le Graphe natif, le Graphe ODE et les niveaux historiques, plus les deux parcours ciblés des densités et des flux. La recette réussit sous Node 24.22.3 et 26.13.0. |

Les assertions historiques du runner portent sur `simulation.runCalls`. **`hierarchy-sum`** renvoie 9 appels au lieu de 14 après avoir validé les valeurs attendues et leur parité avec le modèle plat. **`hierarchy-nested`** renvoie aussi 9 appels au lieu de 14 après les mêmes contrôles. **`reference oracle`** renvoie 7 appels au lieu de 10 après avoir validé l’horizon et les trois observations `10, 110, 1110`. Les réponses JSON complètes des deux runners sont égales pour chacun des trois cas. Le test d’intégration TCP rencontre le même écart de 7 à 10 et interrompt sa campagne à cette assertion, sur les deux builds. [Runner témoin](build-graphe-6d-obs-fix/baseline-runner-tests.log) · [Runner candidat](build-graphe-6d-obs-fix/candidate-runner-tests.log) · [Réponses identiques](build-graphe-6d-obs-fix/historical-runCalls.json) · [API témoin TCP](build-graphe-6d-obs-fix/api-integration-baseline.log) · [API candidat](build-graphe-6d-obs-fix/api-tests-node24.log)

Les deux builds conservent leurs bibliothèques, exécutables et preuves propres. Le runner candidat est configuré avec `IRRITATOR_BUILD_DIR` vers `candidate-engine`. Le frontend et l’API ont été compilés dans les copies Web de preuve, puis servis localement avec les limites d’origine. [Build candidat](build-graphe-6d-obs-fix/candidate-build.log) · [CTest candidat](build-graphe-6d-obs-fix/candidate-ctest.log) · [Build frontend Node 24](build-graphe-6d-obs-fix/frontend-build-node24.log) · [Vitest Node 24](build-graphe-6d-obs-fix/frontend-unit-node24.log) · [Runner Node 24](build-graphe-6d-obs-fix/candidate-runner-tests-node24.log) · [Playwright Node 24](build-graphe-6d-obs-fix/playwright-node24.log)

## Reproduction et état Git

- Les scripts de compilation Release, les deux dossiers natifs, le profil Dear ImGui, les copies Web et les sorties JSON, CSV et IRB sont sous `build-graphe-6d-obs-fix/`. Le fichier `core-hashes.txt` identifie les deux variantes. La copie candidate de `core.hpp` correspond au blob de destination du patch. [Build natif](build-graphe-6d-obs-fix/build-native.cmd) · [Build de la sonde](build-graphe-6d-obs-fix/build-trace.cmd) · [Build des tests analytiques](build-graphe-6d-obs-fix/build-analytical.cmd)
- Depuis la racine du dépôt, la sonde augmentée accepte `pure|logistic`, `0|100` et le chemin d’un CSV neuf pour réexécuter OBS-J. `verify-parity.mjs` compare les empreintes, les séries de biomasse et tous les diagnostics au build précédent. [Vérification](build-graphe-6d-obs-fix/verify-parity.mjs)
- Le script `compare-native.mjs` accepte les modes `cli` et `compare` pour exécuter et rapprocher les résultats avec `pure-web.json` et `logistic-web.json` dans un dossier de preuve neuf. La recette ciblée accepte le dossier frontend, le dossier de preuve contenant les JSON autonomes du runner et l’URL du frontend. [Comparateur CLI](docs/graphe-6d/compare-native.mjs) · [Recette Chrome](docs/graphe-6d/obs-fix/browser.mjs)

La branche locale est `diffusion` à `2630fa79a35563def655bdc8c40cd7db75c375f0`. Les fichiers suivis et l’index Git sont identiques à l’état initial. Les fichiers 6D-OBS déjà présents hors index sont conservés. Les ajouts visibles de cette qualification sont le présent rapport et les deux sources de preuve sous `docs/graphe-6d/obs-fix/`. Les projets et composants d’origine, le moteur, le resampler et le Web de production restent intacts. `git diff --check` et `git diff --cached --check` réussissent. Aucun commit ou changement distant.
