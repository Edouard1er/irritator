# Irritator Web · Incrément 6D-Natif

Sur `/graphe`, **Simuler** ouvre et exécute le projet `.pirt` du scénario sélectionné avec Irritator **0.1.0**. Les observations QSS3 pilotent les disques, les flèches, les particules, les indicateurs, l’inspecteur et les courbes de la maquette. **Lecture** pilote le temps de restitution après le calcul. **Comparer à la référence ODE** charge le jeu DOP853 à la demande. Le bouton **Irritator natif** retrouve le résultat de la dernière exécution réussie du scénario dans la page. Une erreur de simulation est affichée avec la possibilité de relancer.

## Audit

Le rapport [GRAPHE_INCREMENT_6D.md](GRAPHE_INCREMENT_6D.md) a été lu intégralement. Le fichier `D:\these\PROMPT_CODEX_GRAPHE_6D_MOTEUR_NATIF.md` était absent du chemin indiqué et n’a pas été retrouvé sous `D:\these`. L’implémentation suit la demande transmise et s’appuie sur le cahier 6D d’origine et les fichiers du kit `D:\these\Codex_Irritator_Graphe_6D`.

- **Dear ImGui** ouvre un projet depuis le registre via `project::load`. L’éditeur appelle `project::simulation_init`, puis son `simulation_player` démarre et avance selon le mode de lecture choisi. [Ouverture](app/gui/application.cpp#L542) · [Initialisation](app/gui/project-editor.cpp#L34) · [Contrôle du lecteur](app/gui/project-settings-editor.cpp#L407)
- **CLI natif** charge le même format avec `load_project`, initialise le projet et fait avancer le même lecteur par budgets de 100 ms. Son collecteur écrit les observations brutes dans l’IRB et le convertisseur CSV utilise le resampler natif. [CLI](app/src/main.cpp#L249) · [Export CSV](lib/src/project-simulation.cpp#L931)
- **Runner Web** réutilise le même registre de composants, `load_project`, `project::simulation_init` et `simulation_player`. Les 82 abonnements passent par `project::get_model_path` et `variable_observer`. Le collecteur remplace la sortie fichier du CLI pour cet appel. Il associe les séries à des chemins publics comme `root/C0/B` et `root/E0_2/flux`. [Runner 6D](web/engine/runner/graph6d.cpp)

Le registre livré avec le runner contient les cinq fichiers d’origine. Leurs SHA-256 ont été comparés au kit et concordent tous. CMake les copie sous `graph6d/` à côté du binaire. Le projet déclare 185 atomes. Le développement natif mesure 203 modèles exécutés et le code de développement du projet introduit des modèles de somme QSS3 pour agréger les entrées. Aucun changement dans `lib/` ni dans Dear ImGui ou le CLI. [Raccordement des ports de somme](lib/src/project.cpp#L1736)

## Contrat Web et restitution

`POST /api/v1/graph6d/run` accepte `{"scenario":"pure"}` ou `{"scenario":"logistic"}`. Le service lance le runner configuré avec `--graph6d pure` ou `--graph6d logistic`. Le processus partage les délais, l’annulation et les limites de concurrence des exécutions existantes. La réponse 6D a sa propre limite stdout de 24 Mio et porte un identifiant de run généré par l’API. La requête est limitée à 256 octets. Le choix des chemins natifs et des horizons est fixé côté runner. [Route](web/apps/api/src/routes/v1.ts) · [Gestion des processus](web/apps/api/src/services/engine.ts) · [Contrat](web/packages/contracts/graph6d.ts)

Les séries contiennent les sorties `B`, `density`, `K`, `degree`, `growth`, `diffusion` et `derivative` des cellules, ainsi que `flux` et `reverse` des arêtes. Le resampler travaille nominalement à 0,01 j. Le collecteur Web aligne la restitution à 0,1 j, avec une fenêtre de 10⁻⁶ j autour de chaque instant et la dernière valeur en cas de doublon. Il récupère les valeurs consécutives identiques omises par le resampler et vérifie que les observations brutes atteignent l’horizon. Le navigateur interpole uniquement entre instants alignés. Les flèches utilisent `flux`, l’inspecteur affiche séparément `flux` ou `reverse` selon l’extrémité, et le bilan additionne les huit sorties `diffusion`. [Déduplication native](lib/src/observer.cpp#L161) · [Adaptateur Graphe](web/apps/frontend/lib/graph-lab/native.ts)

## Preuve d’exécution Web et performances

Mesures sur le poste Windows en Release, avec Next.js 16.4.6 en production locale, Fastify et Chrome. Les deux requêtes ont été déclenchées par le bouton **Simuler**. La mesure navigateur s’arrête quand le lecteur apparaît. Elle inclut le clic Playwright, le passage par Next.js et Fastify, la sérialisation, le transfert et l’affichage. Le temps moteur couvre `player.start()` et les appels `advance`, avec collecte des observations. Le temps CLI inclut le processus et la conversion CSV. Les valeurs correspondent à une exécution mesurée par scénario.

| Mesure | Diffusion pure | Croissance + diffusion |
| --- | ---: | ---: |
| Projet exécuté | `WeightedPure.pirt` | `Weighted.pirt` |
| Horizon | 1 000 j | 300 j |
| HTTP | 200 | 200 |
| Identifiant de run | `d813e1e1-97a5-4da4-a729-e2030fae51f9` | `e8404392-583e-4871-b9d7-330e1ffaa3ef` |
| Pas du lecteur natif | 23 278 | 12 261 |
| Préparation native | 10,71 ms | 6,68 ms |
| Exécution native et collecte | 93,46 ms | 40,36 ms |
| Clic jusqu’au lecteur | 3,05 s | 1,21 s |
| JSON reçu par Chrome | 13 406 965 octets | 4 412 146 octets |
| CLI avec conversion CSV | 1,67 s | 0,64 s |
| CSV natif | 227 080 916 octets | 81 173 555 octets |

Les deux recettes vérifient le sens et le mouvement des particules, la dérivée initiale de C0 (−21 et −26,6 kg/j), la biomasse finale, l’arrêt visuel des flux à l’équilibre, et l’accès explicite à l’ODE. Les données ODE demeurent absentes des requêtes réseau pendant la simulation et l’animation natives. Le test d’échec injecte un délai dépassé puis effectue une relance réelle. [Recette native](web/apps/frontend/tests/e2e/graph-6d-native.spec.ts)

## Comparaison avec le CLI natif

Le CLI et le runner Web ont été compilés contre la même bibliothèque Release depuis `diffusion` au commit `9c78a692`. Le CLI a reçu des copies des projets avec le seul bloc `observations.global` renseigné. Les manifestes du CLI laissent vides les noms. Une observation par exécution courte a associé les 82 chemins aux identifiants des deux manifestes complets. Les exports CLI ont été alignés selon la même convention temporelle que la restitution Web.

| Vérification | Diffusion pure | Croissance + diffusion |
| --- | ---: | ---: |
| Code de sortie CLI | 0 | 0 |
| Instants communs | 10 001 | 3 001 |
| Valeurs appariées sur 82 séries | 820 082 | 246 082 |
| Doublons alignés dans le CSV | 42 | 50 |
| Écart maximal absolu Web–CLI, chacune des 9 sorties | **0** | **0** |

SHA-256 du runner `5ae288f7720957ea02ce4442e6fbc86ae7921d109ae1005c4447ad7703bcd4ab`. SHA-256 du CLI `a9df9a85550b5f05fcdc1dbcebd072e33f854a0fc7201a3a688b65af3cab9665`. Les réponses brutes, les mesures navigateur, les manifestes, les exports CLI et les résultats détaillés sont dans `build-graphe-6d-native/`. [Script de comparaison](docs/graphe-6d/compare-native.mjs)

## Comparaison avec la référence ODE

Les mesures Web sont comparées aux données DOP853 d’origine utilisées par la maquette. Le quantum de 0,001 kg est le paramètre du QSS3. Il n’intervient pas comme seuil d’acceptation de ces écarts.

| Mesure sur la grille à 0,1 j | Diffusion pure | Croissance + diffusion |
| --- | ---: | ---: |
| Masse finale native | 139,9999999999999 kg | 1 400,0005798585905 kg |
| Masse finale ODE | 139,99999999999 kg | 1 399,9999999988 kg |
| Écart maximal de masse totale avec l’ODE | 0,000957 kg | 0,042707 kg |
| Écart maximal de biomasse par cellule | 0,000853 kg | 0,011353 kg |
| Écart maximal de `density` sur la grille complète | 3,242559 kg/km² | 7,127627 kg/km² |
| Écart maximal de `density` sur les points CLI directement publiés et alignés | 0,034506 kg/km² | 0,162287 kg/km² |
| Écart maximal si l’on divise la biomasse observée par la surface, diagnostic | 0,000733 kg/km² | 0,004541 kg/km² |
| Maximum absolu de la somme des huit sorties `diffusion` | 4,56 × 10⁻¹⁵ kg/j | 4,95 × 10⁻¹⁵ kg/j |
| Maximum absolu de la somme `flux + reverse` d’une arête | 0,003452 kg/j | 0,002887 kg/j |

Les plus grands écarts de densité se produisent à des dates sans nouvelle valeur `density` publiée par le resampler. En diffusion pure à 1,8 j, C0 conserve 111,388 kg/km² sur la série native, contre 108,145 kg/km² dans l’ODE, avec 108,146 kg de biomasse observée sur 1 km². En croissance à 15,4 j, C1 conserve 20,675 kg/km² contre 27,802 kg/km² dans l’ODE, avec 55,612 kg sur 2 km². Le Graphe utilise la sortie native `density` elle-même. La division `B/A` sert ici de diagnostic. Le maximum absolu de la dérive de masse pure par rapport à 140 kg est de 0,000957 kg. Le bilan cellulaire et les résidus aux extrémités des arêtes sont mesurés indépendamment.

## Captures

| Vue native issue de Chrome | Capture |
| --- | --- |
| Diffusion pure à 1 j, desktop 1 440 px, cellule C3 | [Capture desktop diffusion](docs/graphe-6d/desktop-pure-qss3.png) |
| Croissance + diffusion à 45 j, desktop 1 440 px, cellule C3 | [Capture desktop croissance](docs/graphe-6d/desktop-logistic-qss3.png) |
| Croissance + diffusion à 45 j, mobile 390 px | [Capture mobile](docs/graphe-6d/mobile-logistic-qss3.png) |

## Tests et régressions

| Vérification | Résultat |
| --- | --- |
| CMake Release MSVC 19.52 et Ninja | Bibliothèque, CLI et runner reconstruits |
| CTest `test-project-parameters`, `test-project-wrapper-parameters`, `test-sim-player` | 3 réussites |
| Compilation TypeScript API et suites `backend.test` / `process.test` | 43 réussites |
| TypeScript frontend | Réussi |
| Vitest frontend sur Node 24.22.3 | 686 réussites, 53 fichiers |
| Build Next.js webpack | Réussi, route `/graphe` générée |
| `npm run lint --if-present` côté frontend | Aucun script de lint déclaré |
| Playwright Chrome, Graphe natif, Graphe ODE, niveaux historiques et Guiers | 11 réussites |
| Runner historique `tests.mjs` avant et après | 88 réussites et les 3 mêmes échecs sur 91 |
| `git diff --check` | Réussi |

Le témoin du runner est recompilé depuis `HEAD` sur la même bibliothèque native. `hierarchy-sum` et `hierarchy-nested` observent 9 points au lieu de 14. `reference oracle` observe 7 points au lieu de 10. Les trois assertions échouent avec les deux binaires. Les recettes historiques ciblées de niveau 1 et du lac de Guiers passent avec le nouveau runner.

## Reproduire

Depuis un terminal MSVC où Ninja et Node 24 sont disponibles, construire le CLI et le runner avec la même bibliothèque. Pour servir le frontend et l’API sur les ports par défaut, lancer chacun dans son propre terminal.

```powershell
# Depuis la racine du dépôt
cmake -S . -B build-graphe-6d-native/engine -G Ninja -DCMAKE_BUILD_TYPE=Release -DWITH_GUI=OFF -DWITH_NATIVE_ARCH=OFF
cmake --build build-graphe-6d-native/engine --target app test-project-parameters test-project-wrapper-parameters test-sim-player -j 2
$engine = (Resolve-Path build-graphe-6d-native/engine).Path
cmake -S web/engine/runner -B build-graphe-6d-native/runner -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
cmake --build build-graphe-6d-native/runner --target irritator-runner -j 2

# Terminal API, depuis la racine
$env:IRRITATOR_RUNNER = (Resolve-Path build-graphe-6d-native/runner/irritator-runner.exe).Path
Set-Location web
npm run build
npm start

# Terminal frontend, depuis la racine
Set-Location web/apps/frontend
npm run build
npm start
```

Le navigateur est accessible à [http://127.0.0.1:3000/graphe](http://127.0.0.1:3000/graphe). Pour reproduire les preuves, utiliser un répertoire neuf pour les exports CLI et les réponses reçues par Chrome. Les commandes de recette exécutées lors de la livraison utilisaient des copies de travail pour préserver les sorties déjà présentes.

```powershell
# Depuis la racine, avec Fastify et Next.js en cours d’exécution
$proof = (New-Item -ItemType Directory -Path build-graphe-6d-proof).FullName
$env:IRRITATOR_GRAPH6D_PROOF = $proof
$env:IRRITATOR_PLAYWRIGHT_REPORT = Join-Path $proof 'playwright.json'
Push-Location web/apps/frontend
npm run test:e2e -- graph-6d-native.spec.ts graph-lab.spec.ts levels-territory.spec.ts guiers-spatial.spec.ts --output "$proof/e2e"
Pop-Location
node docs/graphe-6d/compare-native.mjs build-graphe-6d-native/engine/app/irritator-cli-0.1.exe "$proof"
```

## État du dépôt

Branche `diffusion`, sur `9c78a692`. Les fichiers suivis modifiés se trouvent dans le runner, l’API, le Graphe et leurs tests. Le contrat, le collecteur natif, le registre 6D, le script de preuve, les captures et ce rapport sont des ajouts hors index. L’index Git et l’historique sont restés intacts.
