# Irritator Web · Incrément 6D-PARAMETERS

Sur `/graphe`, le mode **Configuration** permet de régler les huit populations, les treize arêtes et la grille temporelle. **Simuler** lance un projet Irritator en QSS3 avec le registre `graph-6d-gain-observation`. Le mode **Résultats** attache la topologie pondérée, les inspecteurs, les courbes et le lecteur à la configuration relue dans Irritator. Les deux configurations historiques reproduisent chacune de leurs observations de 6D-GAIN-OBS-INTEGRATION.

## Audit initial

Le point de départ était `diffusion` à `d5d961eff1a9b5d2b219877fbc57f830d9d00e71`. Le rapport précédent et les changements publiés ont été relus. [6D-GAIN-OBS-INTEGRATION](GRAPHE_INCREMENT_6D_GAIN_OBS_INTEGRATION.md)

| Partie | Hypothèses au point de départ |
| --- | --- |
| Projets natifs | Les PIRT portent 53 paramètres par instance. B₀ vaut 140 kg sur C0 et zéro ailleurs. Les surfaces sont 1, 2, 1,5, 0,8, 2,5, 3, 1,2 et 2 km². κ vaut 100 kg/km², r vaut 0 ou 0,1 j⁻¹ selon le projet et les huit quanta valent 0,001 kg. Les treize G sont dans les projets et dans la topologie Web, entre 0,015 et 0,12 km²/j. |
| Runner | `--graph6d` choisit un scénario et un registre prédéfinis. Le gain de densité est déjà dérivé de A avant l’initialisation. Le début vaut 0 j, les horizons valent 1 000 et 300 j. Le groupe natif observe à 0,01 j, le collecteur restitue à 0,1 j et vérifie l’atteinte de l’horizon. Les 82 séries sont imposées par les abonnements. |
| Contrat et API | V1 accepte uniquement `{scenario}`, avec 256 octets pour le corps. Le service borne stdout à 24 Mio. Le contrat impose 10 001 ou 3 001 instants, le projet du scénario et les chemins logiques des 82 séries. Le délai par défaut est 10 s et le service accepte deux processus concurrents par défaut. |
| Frontend | Les dimensions, conductances, paramètres et coordonnées venaient de `topology-6d.json`. Le taux était uniforme et l’équilibre logistique affiché correspondait à κ homogène. La référence DOP853 était chargée à la demande. |

[Runner](web/engine/runner/graph6d.cpp) · [Entrée CLI](web/engine/runner/main.cpp) · [Contrats](web/packages/contracts/graph6d.ts) · [API v1](web/apps/api/src/routes/v1.ts) · [Topologie](web/apps/frontend/lib/graph-lab/topology-6d.json) · [Référence](web/apps/frontend/lib/graph-lab/reference.ts)

## Contrat et exécution

`POST /api/v2/graph6d/run` reçoit le scénario et un objet de la forme suivante. Les tableaux contiennent chacun des identifiants validés, exactement une fois. Le serveur normalise leur ordre avant transmission à Irritator.

```text
schemaVersion = 2
scenario = "pure" | "logistic"
simulation = { endDay, quantumKg, sampleStepDay }
populations[] = { id, initialBiomassKg, areaKm2, growthPerDay, capacityDensityKgKm2 }
edges[] = { id, conductanceKm2PerDay }
```

Le service transmet la configuration canonique sur stdin à `--graph6d-configured`. Le runner vérifie à nouveau les champs, les nombres, les identifiants, les cardinalités et le budget. Le scénario sélectionne le PIRT dans le registre autorisé. Un projet neuf est chargé en lecture dans chaque processus. Les valeurs sont écrites dans les paramètres d’instance de `B`, `A`, `r`, `kappa` et `G`. `prepare_density_gains` déduit `density.k = 1/A`, puis `project::simulation_init()` hydrate le projet. Le runner relit les constantes, les huit intégrateurs et les gains. Il contrôle les limites temporelles et la concordance avec la requête avant de démarrer `simulation_player`.

Les 29 gains d’observation terminaux sont vérifiés après hydratation. Chacun a un gain unitaire, une entrée depuis l’atome attendu et aucune destination en sortie. La collecte vérifie les valeurs finies, rétablit les constantes dédupliquées et exige un brut à l’horizon pour chaque voie. Les observations sont alignées sur la grille entière du pas demandé. Les projets et composants des deux registres restent disponibles au CLI. L’API v1 conserve sa requête et sa réponse historiques.

La réponse v2 contient un `runId`, la configuration hydratée, les huit `densityGains`, le projet, le registre, la version du moteur, les pas natif et restitué, le nombre d’instants, le nombre d’atomes natifs, le nombre de pas du lecteur natif et les durées de préparation, simulation et sérialisation. Les 82 observations restent adressées par leur clé logique. `observationSources` conserve le lien `growth → obs_growth`, `derivative → obs_derivative` et `flux → obs_flux`. Les autres chemins conservent le nom logique.

## Configuration et résultats

L’inspecteur s’ouvre en sélectionnant une cellule ou une arête, au pointeur ou au clavier. L’édition tabulaire utilise le même brouillon. La vue calcule les conditions à t = 0, dont K = Aκ, B₀/A et la densité moyenne pondérée ΣB₀/ΣA. Les brouillons de diffusion pure et de croissance restent en mémoire indépendamment. La restauration s’applique au scénario choisi. La diffusion pure fixe tous les r à zéro. Le scénario logistique permet des r hétérogènes.

La vue native utilise les observations de la réponse et interpole linéairement entre deux points pour la lecture visuelle. Elle taille les cellules et les arêtes d’après les surfaces et conductances du calcul terminé. Le dessin borne les tailles pour préserver la lisibilité et marque G = 0 par un trait discontinu. Les inspecteurs affichent les valeurs exactes à la précision du format d’affichage. Une modification du brouillon signale l’ancienneté des résultats natifs, et un échec laisse le dernier résultat disponible. Les références DOP853 sont accessibles depuis les paramètres historiques. Le résultat personnalisé affiche un rappel sur leur domaine de comparaison. L’équilibre de densité commune est affiché en diffusion pure quand le graphe actif est connexe. Les résultats logistiques personnalisés n’affichent pas d’équilibre calculé à partir des capacités locales.

## Validation scientifique

| Vérification | Mesure |
| --- | --- |
| **PARAM-A** | **820 082** valeurs en diffusion pure et **246 082** en croissance, identiques numériquement aux captures HTTP de 6D-GAIN-OBS-INTEGRATION. Concordance vérifiée avec le runner, les endpoints v1 et v2 et les réponses reçues par Chrome. Les 82 chemins natifs concordent. |
| **PARAM-B** | Avec A(C0) = 2 km², B₀ = 140 kg et κ = 100 kg/km², le gain relu vaut **0,5 km⁻²**. Les séries natives commencent à **70 kg/km²** et **200 kg** pour la densité et K. |
| **PARAM-C** | Pour B₀(C0) = 280 kg sur 14 km² en diffusion pure, l’équilibre théorique vaut **20 kg/km²**. À 1 000 j, la densité native est comprise entre **19,9995130** et **20,0005753 kg/km²**, selon la cellule. La masse finale vaut **279,9999999999998 kg** et l’écart maximal sur la grille à 1 j est **0,00100744 kg**. |
| **PARAM-D** | Le flux initial sur E0_2 vaut **11,2**, puis **5,6 kg/j** quand G passe de 0,08 à 0,04 km²/j. Avec G = 0, les deux séries orientées valent zéro sur tout le test de 4 j. |
| **PARAM-E** | Avec r = 0,25, 0,04 et 0,15 j⁻¹ ainsi que κ = 160, 70 et 120 kg/km² pour C0, C1 et C3, les huit dérivées initiales concordent avec la somme de la croissance logistique et des échanges orientés à 10⁻¹⁰ kg/j près. C0, C1 et C3 donnent respectivement **−15,8**, **3,2357143** et **3,78125 kg/j**. À 150 j, les biomasses observées en C0 et C1 valent **138,5850** et **187,9849 kg**, pour des capacités locales de 160 et 140 kg. |
| **PARAM-F** | Horizons **1, 17 et 47 j**, avec quanta respectifs **0,005, 0,0007 et 0,002 kg**. Pour chaque horizon et quantum, les séries sont finies, débutent à zéro et incluent l’horizon. Les pas de **0,5 et 1 j** concordent exactement avec les sous-grilles de **0,1 j** sur les 82 séries. |
| **PARAM-G** | Résultats identiques à configuration égale en série et en concurrence dans le runner et via HTTP. Les deux exécutions concurrentes ont des identifiants distincts. Les SHA-256 des dix PIRT et composants de référence des deux registres sont identiques avant et après le test. |
| **PARAM-H** | Le runner et le serveur rejettent notamment les nombres non finis, surfaces nulles ou à réciproque non finie, identifiants inconnus et en double, paramètres absents, r non nul en diffusion pure, valeurs négatives interdites, horizons non entiers ou hors bornes et pas trop fin. Le refus du pas hors grille et la limite d’horizon bornent le budget d’instants. Le corps v2 supérieur à 4 Kio est refusé. Chrome vérifie le message de surface invalide, le blocage de la simulation et la conservation des résultats après un échec. |

Le quantum règle la quantification des intégrateurs. Les écarts de masse et de densité sont mesurés sur la grille et restent des diagnostics empiriques. [Tests du runner](web/engine/runner/graph6d-tests.mjs) · [Tests API](web/apps/api/tests/backend.test.ts) · [Journal PARAM-A à PARAM-H](build-graphe-6d-parameters/runner-graph6d-current.log) · [Tests navigateur](web/apps/frontend/tests/e2e/graph-6d-native.spec.ts)

## Non-régression

| Suite | Résultat |
| --- | --- |
| CTest de la bibliothèque, API, QSS, lecteur et paramètres de projet | 5 réussites avec le build Release de référence. |
| Observation native et tests 6D | CTest observation réussi. Runner 6D, 13 réussites, dont PARAM-A à PARAM-H. |
| Runner historique | 88 réussites et les 3 échecs historiques de comptage. |
| API, validation et gestion des processus | 44 réussites avec Node 24.22.3. |
| API TCP historique | 9 réussites, un écart historique de `simulation.runCalls` (7 au lieu de 10). |
| Vitest frontend | 686 réussites dans 53 fichiers. |
| Build Next.js | Production 16.4.6 et contrôle TypeScript réussis. |
| Playwright Chrome | 12 réussites, dont configuration personnalisée, reprise après échec, animation et navigation de Graphe. Les tests des niveaux 1 et 2 passent. |

Les suites historiques du runner attendent 14 appels de simulation pour `hierarchy-sum` et `hierarchy-nested` alors que le moteur en renvoie 9. L’oracle historique attend 10 appels et en obtient 7. Le rapport 6D-GAIN-OBS-INTEGRATION reproduit ces écarts avec les deux binaires témoins de cet incrément. La suite API de gestion des processus a dépassé le seuil de 2 s dans six cas pendant une compilation concurrente. La relance en série sous Node 24 a réussi avec les assertions et délais d’origine. [Référence non-régression](GRAPHE_INCREMENT_6D_GAIN_OBS_INTEGRATION.md#tests-de-non-régression) · [Journal API final](build-graphe-6d-parameters/api-tests-node24-final.log) · [Journal Playwright final](build-graphe-6d-parameters/playwright-final.log)

## Performance

Médianes de trois passages par configuration en HTTP direct local sous Windows, avec le runner Release et Node 24.22.3. Les durées natives sont mesurées dans le runner, la sérialisation Fastify dans le serveur et le temps total depuis avant `fetch` jusqu’à lecture complète du corps. Le cas personnalisé utilise C0 à 2 km², E0_2 à 0,04 km²/j, 40 j, 0,002 kg de quantum et un pas de restitution de 0,5 j.

| Mesure | Diffusion pure | Croissance logistique | Personnalisé |
| --- | ---: | ---: | ---: |
| Instants × séries | 10 001 × 82 | 3 001 × 82 | 81 × 82 |
| Corps HTTP (octets) | 13 399 617 | 4 414 971 | 102 556 |
| Préparation native (ms) | 13,40 | 6,85 | 4,76 |
| Simulation et collecte (ms) | 180,65 | 51,69 | 6,52 |
| Sérialisation native (ms) | 119,91 | 25,66 | 0,59 |
| Sérialisation Fastify (ms) | 126,45 | 28,85 | 0,85 |
| HTTP jusqu’aux en-têtes (ms) | 1 181,29 | 663,66 | 410,39 |
| HTTP corps terminé (ms) | 1 259,52 | 675,58 | 411,16 |

En Chrome, les deux passages de la recette finale mesurent 2,09 s du clic à l’affichage du lecteur en diffusion et 1,19 s en croissance. Les transferts encodés font respectivement 5 042 260 et 1 761 772 octets. [Mesures individuelles HTTP](build-graphe-6d-parameters/http-performance.json) · [Comparaison et mesures Chrome](build-graphe-6d-parameters/chrome-comparison.log) · [Recette HTTP locale](build-graphe-6d-parameters/http-check.mjs)

## Captures

| Vue Chrome à 1 440 px | Capture |
| --- | --- |
| Configuration de C0, conditions initiales et réglages de simulation | [Configuration](docs/graphe-6d/parameters/configuration.png) |
| Résultat natif à 8,5 j, arête E0_2 sélectionnée et courbes globales ouvertes | [Résultats](docs/graphe-6d/parameters/resultats.png) |

## Limites opérationnelles

| Paramètre | Domaine accepté |
| --- | --- |
| B₀, kg | De 0 à 1 000 000 |
| A, km² | De 0,01 à 10 000, avec 1/A fini |
| r, j⁻¹ | De 0 à 10, égal à zéro en diffusion pure |
| κ, kg/km² | De 0,01 à 100 000, avec K = Aκ strictement positif et fini |
| G, km²/j | De 0 à 100 |
| Quantum, kg | De 0,000001 à 10 000 |
| Temps | Départ 0 j, horizon entier de 1 à 1 000 j, pas natif 0,01 j, restitution à 0,1, 0,5 ou 1 j |
| Budgets | 10 001 instants, 82 séries, 4 Kio pour la requête v2 et 24 Mio pour stdout natif |

Les bornes scalaires maintiennent 1/A au plus à 100 km⁻² et K entre 0,0001 et 10⁹ kg. Elles écartent les valeurs extrêmes en virgule flottante dès la requête. Le stock, les taux et les conductances ont des plafonds pour borner les ordres de grandeur initiaux. Le quantum minimal écarte des demandes de résolution arbitrairement fine. Des configurations raides peuvent encore dépasser le délai configuré et les combinaisons admises ne sont pas toutes qualifiées scientifiquement. Fastify conserve la limite de concurrence, le délai de processus, la limite de stdout et l’annulation par signal du client. L’endpoint historique garde son plafond de 256 octets en entrée.

## Reproduction

Construire le runner en Release contre une bibliothèque de même révision. Exécuter le test CMake `runner-graph6d` ou lancer `node --test web/engine/runner/graph6d-tests.mjs` depuis le dépôt avec `IRRITATOR_RUNNER` pointant sur le binaire. Fournir `IRRITATOR_GRAPH6D_BASELINE` avec le dossier des deux captures historiques `pure-http.json` et `logistic-http.json` pour activer la comparaison avec la livraison précédente.

Servir l’API et le build de production Next.js. Les quatre suites Playwright `graph-6d-native.spec.ts`, `graph-lab.spec.ts`, `levels-territory.spec.ts` et `guiers-spatial.spec.ts` couvrent Graphe et les deux niveaux. Définir `FRONTEND_URL` selon le port Next.js et `IRRITATOR_GRAPH6D_PROOF` vers un dossier de preuve pour enregistrer les réponses et les captures.

## Fichiers et état de Git

| Partie | Fichiers |
| --- | --- |
| Contrat et API | `web/packages/contracts/graph6d.ts`, `web/apps/api/src/{app.ts,routes/graph6d.ts,routes/v1.ts,services/engine.ts}`, `web/apps/api/tests/backend.test.ts`. |
| Runner | `web/engine/runner/{CMakeLists.txt,main.cpp,graph6d.cpp,graph6d-config.hpp,graph6d-config.cpp,graph6d-tests.mjs}`. |
| Frontend | `web/apps/frontend/next.config.ts`, `components/graph-lab/{configuration.tsx,workspace.tsx,network.tsx,readings.tsx,graph-lab.module.css}`, `lib/graph-lab/{geometry.ts,native.ts,reference.ts}`, `tests/e2e/graph-6d-native.spec.ts`. |
| Preuves | Ce rapport, les captures sous `docs/graphe-6d/parameters/` et les journaux de recette dans le dossier de build ignoré. |

La vérification a commencé à `d5d961ef`. Pendant la recette, l’utilisateur a créé et poussé `290f43ff2354037be1a194199429ebcd16510166` sur `diffusion`. En fin de recette, `HEAD` et `origin/diffusion` pointent sur ce commit. Les ajustements d’interface, le test navigateur, ce rapport et les captures restent locaux, hors index. `git diff --check` et `git diff --cached --check` passent. La comparaison avec `d5d961ef` confirme l’intégrité de `lib/`, des deux registres natifs et de la topologie de référence.
