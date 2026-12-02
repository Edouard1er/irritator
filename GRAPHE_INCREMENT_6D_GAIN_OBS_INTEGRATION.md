# Irritator Web · Incrément 6D-GAIN-OBS-INTEGRATION

Sur `/graphe`, **Simuler** exécute les deux scénarios QSS3 avec le registre `graph-6d-gain-observation`. Les réponses Fastify et Chrome concordent sur **1 066 164 valeurs numériques** avec chacune des deux références expérimentales, dont **104 016 valeurs de biomasse**. Le lecteur, les animations, les courbes et les inspecteurs utilisent ces observations. **Comparer à la référence ODE** ouvre toujours DOP853 à la demande. Une erreur native reste affichée et le bouton permet de relancer.

## Audit et registre natif

Les six rapports ont été relus et le registre expérimental a été comparé aux fichiers de production. Le dépôt a été ouvert sur `diffusion`, à `0d9064ef1a814da07f271826c30914e1848650fd`. La comparaison avec la révision expérimentale `2630fa79a35563def655bdc8c40cd7db75c375f0` confirme l’identité des sources du moteur et du parcours Web au début de l’incrément. [6D](GRAPHE_INCREMENT_6D.md) · [6D-Natif](GRAPHE_INCREMENT_6D_NATIVE.md) · [6D-OBS](GRAPHE_INCREMENT_6D_OBS.md) · [6D-OBS-FIX](GRAPHE_INCREMENT_6D_OBS_FIX.md) · [6D-INVERSE](GRAPHE_INCREMENT_6D_INVERSE.md) · [6D-GAIN-OBS](GRAPHE_INCREMENT_6D_GAIN_OBS.md)

- Les trois composants de production correspondent octet pour octet aux composants qualifiés. Les deux PIRT reprennent leurs chemins, identifiants et 53 paramètres configurés. Leur groupe d’observation conserve 56 abonnements cellulaires et 26 abonnements d’arêtes. Les copies expérimentales conservent leurs 111 abonnements. [Registre de production](web/engine/runner/graph6d/graph-6d-gain-observation/) · [Registre expérimental et empreintes](docs/graphe-6d/gain-observation/registry/)
- Le graphe compte 8 populations, 13 arêtes et 214 atomes déclarés. Le runner vérifie **232 atomes développés** dans chacun des deux projets. Les 29 couplages terminaux relient les sorties `growth`, `derivative` et `flux` à leurs gains dédiés. Après `project::simulation_init()`, le runner contrôle leur type, leur entrée, leur gain unitaire et l’absence de destinataire en sortie. [Runner](web/engine/runner/graph6d.cpp) · [Tests du registre](web/engine/runner/graph6d-tests.mjs)
- Les huit biomasses initiales valent `[140, 0, 0, 0, 0, 0, 0, 0]` kg et les surfaces `[1, 2, 1,5, 0,8, 2,5, 3, 1,2, 2]` km². La capacité surfacique vaut 100 kg/km², le quantum 0,001 kg et les taux de croissance valent 0 ou 0,1 j⁻¹ selon le projet. Un test recoupe ces paramètres et les treize conductances avec la topologie. Le runner relit les valeurs hydratées dans les atomes après l’initialisation. [Topologie](web/apps/frontend/lib/graph-lab/topology-6d.json)
- Avant l’initialisation Web, le runner dérive `density.k` de la surface positive et finie, avec une réciproque finie. Le PIRT conserve aussi les réciproques explicites requises pour une ouverture autonome. Dans la copie de test, changer uniquement C0/A de 1 à 2 km² produit une densité initiale de 70 kg/km² pour 140 kg. Le test couvre aussi les surfaces nulle, négative et trop petite pour une réciproque finie. [Validation du runner](web/engine/runner/graph6d-tests.mjs)
- CMake distribue les deux registres à côté du binaire. L’API accepte toujours seulement `pure` et `logistic`. Le runner lance par défaut le registre à gains et conserve l’accès explicite au registre historique avec `--graph6d pure graph-density-weighted`. Les limites de 256 octets pour la requête et 24 Mio pour stdout sont conservées. [Construction](web/engine/runner/CMakeLists.txt) · [Endpoint et mesure de sérialisation](web/apps/api/src/routes/v1.ts)

## Chemins et provenance

Le contrat v1 conserve les 82 clés d’observation historiques. Le champ `nativeVariant` identifie le registre et `observationSources` associe chacune des clés au chemin natif réellement abonné. Le frontend propage ces métadonnées et accepte les anciennes réponses v1. [Contrat](web/packages/contracts/graph6d.ts) · [Adaptateur Graphe](web/apps/frontend/lib/graph-lab/native.ts)

| Clé logique | Source native |
| --- | --- |
| `root/Ci/growth` | `root/Ci/obs_growth` |
| `root/Ci/derivative` | `root/Ci/obs_derivative` |
| `root/Ei_j/flux` | `root/Ei_j/obs_flux` |
| `B`, `density`, `K`, `degree`, `diffusion`, `reverse` | Le chemin natif reste celui de la clé. |

## Comparaison numérique HTTP et navigateur

Les deux scénarios ont été lancés en HTTP direct et avec **Simuler** dans Chrome, via le build Next.js de production et Fastify. Le quantum est de 0,001 kg, le resampler natif est à 0,01 jour, la restitution à 0,1 jour et les horizons sont de 1 000 et 300 jours. Les réponses capturées sont comparées aux sélections de 82 séries de 6D-GAIN-OBS et aux JSON du candidat 6D-OBS-FIX. [Programme de comparaison](docs/graphe-6d/gain-integration/compare.mjs) · [Résultats détaillés](build-graphe-6d-gain-integration/comparisons.json)

| Mesure sur la grille à 0,1 jour | Diffusion pure | Croissance logistique |
| --- | ---: | ---: |
| Instants | 10 001 | 3 001 |
| Valeurs égales à chacune des deux références | 820 082 sur 820 082 | 246 082 sur 246 082 |
| Valeurs de biomasse égales dans cette comparaison | 80 008 | 24 008 |
| Maximum absolu de `density − B/A` (kg/km²) | 0,001306394 | 0,001286963 |
| Maximum absolu de `flux + reverse` (kg/j) | 0 | 0 |
| Maximum absolu de `derivative − growth − diffusion` (kg/j) | 0 | 3,55 × 10⁻¹⁵ |
| Maximum absolu de la somme des diffusions (kg/j) | 4,56 × 10⁻¹⁵ | 4,95 × 10⁻¹⁵ |
| Écart maximal de masse à 140 kg, diffusion pure (kg) | 0,000957060 | — |
| Masse finale (kg) | 139,9999999999999 | 1 400,0005798585905 |
| Pas du lecteur natif, clôture comprise | 25 974 | 13 692 |

Les exports autonomes de 6D-GAIN-OBS contiennent dix zéros de signe opposé par scénario dans `reverse` après la sérialisation Fastify. Ces vingt valeurs sont égales numériquement. Le JSON HTTP de 6D-OBS-FIX utilise les mêmes signes de zéro que cette livraison.

Chrome affiche **108,15 kg/km²** pour C0 à 1,8 j et **27,81 kg/km²** pour C1 à 15,4 j, à partir des valeurs natives **108,146086080** et **27,805653265**. Le résidu à `B/A` compare l’observation des coefficients quantifiés et l’état continu de l’intégrateur. Les tests navigateur vérifient également la dérivée initiale de C0 et le sens des flux. [Recette Playwright](web/apps/frontend/tests/e2e/graph-6d-native.spec.ts)

### Inversion de E1_3

| Scénario | Encadrement sur la grille (j) | Estimation par flux et reverse (j) | Racine du polynôme émis, preuve 6D-GAIN-OBS (j) |
| --- | --- | ---: | ---: |
| Pur | 22,8 à 22,9 | 22,83652981 | 22,83637540 |
| Logistique | 16,4 à 16,5 | 16,49136586 | 16,49133404 |

Les estimations sont obtenues à partir des deux échantillons encadrants. Le décompte scientifique au seuil de 10⁻⁸ kg/j donne 728 et 239 changements de signe. Après la première inversion, les suivants commencent à 262,4–262,5 j et 104,8–104,9 j, avec des flux de l’ordre de 10⁻⁵ kg/j. Le seuil visuel historique de **0,001 kg/j** maintient ces oscillations invisibles dans l’animation. Les mesures restent disponibles dans les séries. [Détail des inversions](build-graphe-6d-gain-integration/comparisons.json)

## Convention temporelle

Les micro-étapes DEVS peuvent partager une date physique. Le resampler garde le dernier brut de la date tant qu’elle reste en attente. En QSS3, pour un point intérieur placé exactement sur un événement, il évalue le segment gauche. À l’horizon il utilise le dernier brut, sous réserve de déduplication. Les essais analytiques illustrent, à 2 j, une publication de 5 et un dernier brut de 6 sur le même gain. Cette convention reste celle du moteur pour les gains terminaux. [Essais analytiques 6D-GAIN-OBS](GRAPHE_INCREMENT_6D_GAIN_OBS.md#essais-analytiques)

Le collecteur conserve la dernière publication alignée à ±10⁻⁶ j sur la grille de restitution et rétablit les valeurs répétées retirées par le resampler. Il contrôle l’atteinte de l’horizon par les échantillons bruts. Le lecteur conserve l’interpolation visuelle existante entre deux points de la grille. Les gains conservent les coefficients émis et la convention du resampler aux sauts. [Collecteur](web/engine/runner/graph6d.cpp) · [Restitution](web/apps/frontend/lib/graph-lab/native.ts)

## Performances Web

Médianes de cinq passages par scénario et variante, après un passage de chauffe et en alternant l’ordre. Le même runner Release mesure la préparation, la simulation avec collecte et la sérialisation RapidJSON en mémoire pour les deux registres. Le chronomètre RapidJSON s’arrête avant l’écriture sur stdout. Pour le parcours complet, le même build frontend et la même API ont été servis avec le binaire Web historique puis le nouveau runner. Fastify mesure séparément son `JSON.stringify`. Chrome mesure l’attente du premier octet, le transfert du premier au dernier octet et le délai du clic à l’affichage du lecteur. [Mesures individuelles](build-graphe-6d-gain-integration/timings-final.json) · [Script de mesure](docs/graphe-6d/gain-integration/benchmark.mjs)

| Mesure | Pur, division | Pur, gains | Logistique, division | Logistique, gains |
| --- | ---: | ---: | ---: | ---: |
| Préparation native (ms) | 7,24 | 7,86 | 5,17 | 6,05 |
| Simulation et collecte (ms) | 79,22 | 96,17 | 29,30 | 36,20 |
| Sérialisation JSON du runner (ms) | 59,55 | 66,84 | 20,01 | 20,81 |
| Sérialisation JSON de l’API (ms) | 99,54 | 103,08 | 36,56 | 38,21 |
| Réponse décodée (octets) | 13 406 964 | 13 398 065 | 4 412 146 | 4 413 402 |
| Corps HTTP compressé (octets) | 3 914 379 | 5 041 896 | 1 444 153 | 1 761 370 |
| Attente du premier octet (ms) | 1 162 | 844 | 680 | 578 |
| Transfert HTTP (ms) | 554 | 709 | 187 | 240 |
| Clic à lecteur (ms) | 2 006 | 1 678 | 1 047 | 913 |

La collecte des observations améliorées et le transfert compressé prennent davantage de temps dans les deux scénarios. Le délai total médian diminue dans cette campagne, avec des plages de 1 598 à 2 884 ms en diffusion pure et de 889 à 996 ms en croissance avec les gains. Le coût total inclut aussi le démarrage du processus, le passage par Next.js, la décompression et le rendu. Le corps décodé reste sous 24 Mio. Les réponses contiennent uniquement la grille Web de 82 séries et leurs métadonnées.

## CLI et Dear ImGui

Les deux PIRT de production ont tourné en CLI Release, chacun avec 82 observations au pas de 0,01 jour. Le build Dear ImGui a été reconstruit avec les sources inchangées de `lib/`. L’exécutable de recette utilise les mêmes objets GUI et la même bibliothèque, avec la résolution du profil Windows redirigée vers le dossier de preuve. Les deux projets ont été ouverts dans la bibliothèque de ce profil et exécutés avec **Run** en mode continu. Après sélection du dossier de sortie du profil, le GUI a terminé à 100 %, en 25 974 pas à 1 000 j et 13 692 pas à 300 j. Pour les deux projets, les fichiers bruts `.irb` et leurs manifestes correspondent octet pour octet à ceux du CLI. [Exécution CLI](build-graphe-6d-gain-integration/cli.log) · [Recette GUI et CLI](build-graphe-6d-gain-integration/gui-cli-parity.json)

## Tests de non-régression

| Vérification | Résultat |
| --- | --- |
| CTest natif `test-api`, `test-qss`, `test-sim-player`, `test-project-parameters`, `test-project-wrapper-parameters` | 5 réussites avec la bibliothèque Release de référence. |
| `observation-native-tests` | Réussite, y compris clôture, tri et doublons. |
| Runner 6D | 5 réussites. Registres, paramètres, gains, chemins, 82 séries et résidus. |
| Runner historique `tests.mjs` | 88 réussites et les 3 mêmes échecs avec les deux binaires. |
| API `backend.test` et `process.test` | 43 réussites après compilation TypeScript. |
| API historique en TCP | 9 réussites et le même écart de `simulation.runCalls` avec les deux binaires. |
| Frontend | 686 réussites Vitest dans 53 fichiers. Build Next.js 16.4.6 et contrôle TypeScript réussis. |
| Playwright Chrome | 11 réussites. Graphe natif et ODE, échec et relance, interfaces des niveaux 1 et 2, navigation, écran mobile et animation. |
| CLI et Dear ImGui | Les deux projets atteignent leurs horizons avec des observations brutes identiques. |

Les échecs historiques du runner concernent `hierarchy-sum` et `hierarchy-nested` avec 9 appels au lieu de 14, et `reference oracle` avec 7 appels au lieu de 10. Les binaires du témoin et de l’incrément reproduisent ces écarts. La recette TCP historique retrouve l’écart de 7 à 10. [Runner témoin](build-graphe-6d-gain-integration/runner-baseline.log) · [Runner livré](build-graphe-6d-gain-integration/runner-historical.log) · [API TCP témoin](build-graphe-6d-gain-integration/api-integration-baseline.log) · [API TCP livrée](build-graphe-6d-gain-integration/api-integration.log) · [Playwright](build-graphe-6d-gain-integration/playwright.log)

## Captures

| Vue après une simulation native | Capture |
| --- | --- |
| Diffusion pure à 1 j, C3 et courbes globales, 1 440 px | [Desktop diffusion](docs/graphe-6d/gain-integration/desktop-pure-qss3.png) |
| Croissance et diffusion à 45 j, C3 et courbes globales, 1 440 px | [Desktop croissance](docs/graphe-6d/gain-integration/desktop-logistic-qss3.png) |
| Même scénario à 45 j, 390 px | [Mobile croissance](docs/graphe-6d/gain-integration/mobile-logistic-qss3.png) |

## Reproduction

Construire la bibliothèque et le CLI en Release dans un dossier de build neuf. Configurer le CMake du runner avec `IRRITATOR_BUILD_DIR` sur ce build. Exécuter le test CMake `runner-graph6d` pour contrôler les deux registres et la dépendance de `density.k` à la surface. [Commandes de construction 6D](GRAPHE_INCREMENT_6D_NATIVE.md#reproduire)

Pour le CLI Windows, placer une copie du binaire à côté des deux PIRT et copier le dossier de composants `graph-6d-gain-observation` sous `share/irritator-0.1/components/` dans ce même dossier. Lancer `irritator-cli-0.1.exe --csv --output results WeightedPure.pirt` et la même commande avec `Weighted.pirt`. Dans Dear ImGui, enregistrer le parent du dossier de composants et ouvrir les deux projets dans la bibliothèque. [Registre de production](web/engine/runner/graph6d/graph-6d-gain-observation/)

Relancer Fastify avec `IRRITATOR_RUNNER` pointant sur le nouveau binaire, puis servir le build de production Next.js. Pour rejouer la comparaison, créer un dossier de preuve neuf. L’exemple suppose que Fastify et Next écoutent aux ports 3001 et 3000.

```powershell
$proof = (New-Item -ItemType Directory -Path build-graphe-6d-gain-reprise).FullName
$env:FRONTEND_URL = 'http://127.0.0.1:3000'
$env:IRRITATOR_GRAPH6D_PROOF = $proof
$env:IRRITATOR_PLAYWRIGHT_REPORT = Join-Path $proof 'playwright.json'
foreach ($scenario in @('pure', 'logistic')) {
    Invoke-WebRequest -Method Post -Uri 'http://127.0.0.1:3001/api/v1/graph6d/run' `
        -ContentType 'application/json' -Body (@{scenario=$scenario} | ConvertTo-Json -Compress) `
        -OutFile (Join-Path $proof "$scenario-http.json")
}
Push-Location web/apps/frontend
npm run test:e2e -- graph-6d-native.spec.ts graph-lab.spec.ts levels-territory.spec.ts guiers-spatial.spec.ts --output "$proof/e2e"
Pop-Location
node docs/graphe-6d/gain-integration/compare.mjs $proof build-graphe-6d-gain-observation/results build-graphe-6d-obs-fix/candidate-proof
```

## Fichiers et état de Git

| Partie | Ajouts et modifications |
| --- | --- |
| Registre | Deux PIRT et trois composants `.irt` sous `web/engine/runner/graph6d/graph-6d-gain-observation/`. |
| Runner | `graph6d.cpp`, `main.cpp`, `CMakeLists.txt` et nouveau `graph6d-tests.mjs`. |
| API et contrat | `web/apps/api/src/routes/v1.ts` et `web/packages/contracts/graph6d.ts`. |
| Frontend | `lib/graph-lab/{native,reference}.ts`, `tests/graph-lab.test.ts` et `tests/e2e/graph-6d-native.spec.ts`. |
| Preuves | Rapport, scripts de comparaison et de mesure, trois captures Chrome. Les réponses complètes, les exports CLI et les journaux sont conservés dans le dossier de build ignoré. |

La branche locale `diffusion` et son index restent à la révision initiale. La bibliothèque `lib/`, les projets historiques à division et les preuves expérimentales restent intacts. Les changements sont locaux et hors index. Les contrôles `git diff --check` et `git diff --cached --check` passent. [Dossier de preuves locales](build-graphe-6d-gain-integration/)
