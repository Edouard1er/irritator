# Irritator · Expérience 7A-FINAL · Qualification locale du parcours Web

Recette du 3 décembre 2026, branche `diffusion`, base `8f9c50eb4d91a6a605b34eae9a43f9cb733fe27c`.

**La diffusion pure satisfait les critères 7A-BIS dans le runner Web et Fastify avec la lecture native après stabilisation. La logistique termine à 100 jours et reste hors qualification scientifique.** Le contrôle préalable de QSS-7 v2 a reproduit un dépassement flottant dans le domaine accepté par le patch. Le moteur utilisé dans cette recette reste celui de référence. Le nouveau mode s’active côté serveur avec `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1` pour Spatial v2. Les résultats par défaut gardent la restitution passive historique. [Résultats scientifiques](build-graphe-7a-final/science.json) · [Mesures HTTP](build-graphe-7a-final/http/metrics.json)

## Audit de QSS-7 v2

`git apply --check build-graphe-7a-ter/candidate-v2/qss7.patch` réussit. Le SHA-256 du patch exact est `422fc4f75594ad121f80ba61dc6a95918fdf20dfcf182705421579c1d7aac9f2`. Le diff ajoute une fonction et un appel dans le seul `abstract_integrator<3>::external()`. Le calcul historique est exécuté en premier. L’appel exige un résultat `+∞`, un terme cubique et `|X−q|<dQ`. Il forme directement `3(X−q−dQ)/pu` et `3(X−q+dQ)/pu`, puis retient le minimum des résultats. Le contact exact, la branche quadratique et les échéances historiques finies restent régis par le chemin existant. [Patch audité](build-graphe-7a-ter/candidate-v2/qss7.patch)

Pour des coefficients réels vérifiant `a≥0, b>0, c<0`, `P′(s)=3s²+2as+b>0` sur le demi-axe positif. `P(0)=c<0` et `P(−c/b)=s²(s+a)>0` en arithmétique exacte. Le patch exige une borne haute normale, la relève d’une ULP si le Horner y est négatif et s’arrête après au plus 56 itérations en binary64, ou à l’arrêt du progrès du milieu. La vérification de finitude porte sur les coefficients et la borne. Une évaluation de Horner à `+∞` passe le test de signe.

Le rejeu MSVC appelle directement la vraie transition `external()` des deux en-têtes. Il place `X=q=0` et `dQ=2⁻¹⁰⁰`, puis transmet `u=2⁻⁶⁰⁰`, `μ=0,875` et `pu=3`. Cela produit exactement `a=0,4375`, `b=2⁻⁶⁰⁰` et `c=−2⁻¹⁰⁰`, avec une borne normale de `2⁵⁰⁰`. Le Horner à cette borne renvoie `+∞`. La racine est dans `]2⁻⁵⁰, 2⁻⁴⁹[` jour. La transition historique rend `sigma=+∞` et v2 rend **`sigma=2⁴⁴⁴` jours**, après épuisement des 56 itérations. Ce résultat déclenche l’arrêt de l’intégration du patch exact. Le témoin utilise le candidat existant, dont le diff correspond au patch. [Témoin d’audit reproductible](build-graphe-7a-final/qss7-domain.cpp) · [Sortie moteur de référence](build-graphe-7a-final/domain-base.log) · [Sortie candidat v2](build-graphe-7a-final/domain-v2.log)

Les deux fixtures binaires de 7A-TER ont été rejouées. C0132 apporte le témoin trigonométrique, avec perte de l’échéance puis consommation de la traversée restaurée en v2. C0234 apporte le témoin Cardano, avec émission v2 à `0,0006250000000003789` j puis nouvelle échéance à `0,5816280010538443` j. La matrice d’audit couvre une racine ordinaire, une racine proche de zéro dont la borne doit avancer d’une ULP, un contact nul, un polynôme monotone à racine négative, un intégrateur stationnaire, une échéance historique valide et des coefficients ou bornes hors du domaine. Elle confirme que `t + sigma` peut s’arrondir à `t` et que `nextafter(t,t+1)` progresse d’une ULP à `t=2⁻⁹`. À `t=2⁵³`, `t+1` s’arrondit déjà à `t` dans la fonction historique. Les assertions de restauration géographique restent dans les bancs de preuve tant qu’un correctif admissible manque au moteur de production. La recette utilise MSVC 19.52.37029 x64 Release. Aucun deuxième compilateur C++ exécutable n’a été trouvé. [Fixture C0132](build-graphe-7a-ter/c0132.hpp) · [Rejeu C0132](build-graphe-7a-final/c0132-v2.log) · [Rejeu C0234 de référence](build-graphe-7a-final/c0234-base-replay.json) · [Rejeu C0234 v2](build-graphe-7a-final/c0234-v2-replay.json)

## Construction, collecte et provenance

La bibliothèque complète, le CLI, Dear ImGui et le runner ont été reconstruits en Release dans `build-graphe-7a-final/engine` et `build-graphe-7a-final/runner`. Le runner est lié à l’archive de ce build complet. Les exports passifs et les composants Cell et Edge proviennent du registre Gain-OBS. Le modèle physique compte 449 cellules, 679 interfaces, 12 987 atomes développés et 16 601 couplages avant ajout des lectures. [Construction moteur, CLI et GUI](build-graphe-7a-final/build-engine.log) · [Construction runner](build-graphe-7a-final/build-dated-observation.log)

Le coordinateur avance le moteur avec `next_time() <= t` pour épuiser tous les sacs physiques de la date. Ce traitement couvre l’initialisation à zéro, les événements sur la grille, les messages simultanés, les changements de dérivée, les resets et le dernier jour. Entre deux événements, une date dans l’intervalle libre évalue le polynôme actif. Une borne exclusive `nextafter(fin,+∞)` rend le jour final exécutable. L’appel à `run()` reste soumis à la borne inclusive demandée. Un test place un événement exactement à la fin et un autre à l’ULP suivante et contrôle leurs échéances.

À une date fermée, le coordinateur déclenche un `state_observer` par intégrateur et draine les micro-étapes du protocole. Il valide le ticket, le propriétaire, la finitude, l’ordre requête-réponse-publication et l’intégralité des réponses avant de remplir la grille. La biomasse continue provient de la réponse `observation_reply` sur le port de QSS3. La densité quantifiée est évaluée au même instant via l’observation du gain natif `density`. `B/A` est calculé seulement dans les diagnostics de cohérence. La fermeture globale relève du coordinateur, car un observateur atomique répond à son sac courant. [Coordinateur et résultats](web/engine/runner/graph-generic.cpp) · [Lecture datée](web/engine/runner/dated-qss-observation.hpp) · [Tests permanents](web/engine/runner/dated-qss-observation-tests.cpp)

La réponse conserve le modèle natif, la version `0.1.0`, les chemins, la configuration relue après hydratation et les gains vérifiés. Le champ additif `observationProvenance` indique le profil, les mécanismes de biomasse et de densité, la convention temporelle, le SHA-256 de l’en-tête QSS3, le quantum hydraté par cellule et les compteurs physiques et de contrôle. Les compteurs historiques de bruts et de publications valent zéro dans ce mode, et `observationStepDay` décrit la grille datée réellement collectée. Les budgets du parcours historique et les schémas de requête restent applicables. [Validation de la réponse](web/packages/contracts/graph-generic.ts)

## Non-interférence et positivité

Un banc lié à l’archive moteur du nouveau build et utilisant la classe de lecture du runner compare chaque scénario sans lecture, puis à 1 j et à 0,1 j. Les traces projettent les mêmes atomes et ports physiques après retrait des événements de contrôle. Les empreintes ordonnées des dates, transitions, messages et états QSS3, échéances comprises, coïncident dans chaque scénario. À chaque date lue, le banc contrôle les onze champs natifs QSS3 et l’échéance avant et après lecture, ainsi que l’égalité bit à bit de la réponse avec l’évaluation ponctuelle native. Les quatre séries instrumentées sont exactement celles du runner de production. [Empreintes et résultats](build-graphe-7a-final/trace-summary.jsonl)

| Scénario | Micro-étapes physiques | Transitions physiques | Plus long groupe physique à date fixe | Segments B / densité contrôlés | Segments négatifs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Diffusion pure | 209 960 | 1 460 382 | 10 | 141 424 / 46 709 | 0 |
| Logistique | 670 160 | 5 318 634 | 227 | 495 398 / 144 513 | 0 |

Les extrema des segments sont évalués aux bornes et aux points critiques du polynôme. Les minima continus de biomasse sont 7,60212 × 10⁻⁵ kg en pur et 8,51340 × 10⁻⁵ kg en logistique. Certains gains valent zéro avant propagation initiale. La preuve produite ici couvre le moteur de référence. Les traces du candidat v2 sur le banc 7A-TER restent disponibles séparément. [Référence pure](build-graphe-7a-final/trace-direct-pure-0.1.json) · [Référence logistique](build-graphe-7a-final/trace-direct-logistic-0.1.json) · [Candidat expérimental](build-graphe-7a-ter/science-final.json)

## Résultats à 100 jours, Spatial, Q-RHO 0,001 kg/km²

Les quatre calculs préservent la surface totale de 220,122207973 km², la masse initiale de 3 493,759238073 kg et les conditions initiales de 7A-BIS. Les 898 898 valeurs fines et les 90 698 valeurs journalières de chaque scénario sont finies et non négatives. Les 90 698 valeurs communes concordent exactement dans chaque paire. Les erreurs BDF utilisent les 101 dates journalières. [Données, critères et comparaison HTTP/runner](build-graphe-7a-final/science.json)

| Scénario / grille | Max. erreur ρ (kg/km²) | Pic RMS pondéré ρ (kg/km²) | Max. erreur B (kg) | Max. écart ρ et B/A (kg/km²) | Bilan | Masse finale (kg) |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Pur · 0,1 j | 0,00167012 | 0,000300607 | 0,000666200 | 0,000999981 | Dérive 1,36 × 10⁻¹² kg | 3 493,759238 |
| Pur · 1 j | 0,00167012 | 0,000300607 | 0,000666200 | 0,000999962 | Dérive 1,36 × 10⁻¹² kg | 3 493,759238 |
| Logistique · 0,1 j | 1,04015 | 0,00882399 | 0,0556008 | 1,66680 | Écart relatif 6,028 × 10⁻⁵ | 22 004,218049 |
| Logistique · 1 j | 1,04015 | 0,00882399 | 0,0556008 | 1,38084 | Écart relatif 6,028 × 10⁻⁵ | 22 004,218049 |
| Logistique · référence 7A-TER v2 + port | 0,04035 | 0,0042868 | 0,035284 | 0,00100 | Écart relatif 4,730 × 10⁻⁵ | 22 004,219453 |

Les seuils 7A-BIS restent à 0,10 kg pour B, à 0,10 kg/km² pour l’erreur locale et la cohérence, et à 0,01 kg/km² pour le pic RMS pondéré. Le bilan pur impose une dérive au plus égale à 10⁻⁶ de la masse initiale. Le bilan logistique impose un écart relatif au plus égal à 10⁻⁴ aux dates BDF et une masse croissante sous la capacité de 22 012,220797 kg. Le pur satisfait tous ces critères. La logistique échoue sur l’erreur locale et la cohérence. [Critères d’origine](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) · [Référence v2](GRAPHE_INCREMENT_7A_TER_QUALIFICATION.md)

En pur, la dynamique et la programmation physique concordent entre les modes. La dérive maximale de masse échantillonnée passe de 0,001775 kg avec le resampler à 1,36 × 10⁻¹² kg avec la lecture du continu. En logistique à 0,1 j, la biomasse de C0083 vaut 8,581713567 × 10⁻⁵ kg contre 8,379791180 × 10⁻⁵ kg avec la collecte passive. La cohérence de cette cellule s’améliore à 0,0004865 kg/km². Au jour 2, C0132 reste à 5 kg/km² pour une référence de 6,040148514 kg/km². À 0,1 j, C0234 livre 20 kg/km² pour un équivalent continu de 20,16155244 kg/km². [Détails par cellule et comparaison passive](build-graphe-7a-final/science.json)

## Recette HTTP et budgets

Les quatre requêtes sur `POST /api/v2/graph-generic/run` ont reçu HTTP 200. Les séries, les chemins, les paramètres, les gains et les compteurs concordent exactement avec les réponses directes du runner. Les mesures TCP ci-dessous utilisent Node.js 24.22.3. Le temps de simulation inclut les transitions passives des observateurs déclenchées par les émissions physiques. Le temps de collecte mesure les lectures sur demande et leur drainage. Les pics mémoire sont les pics de working set observés sur des rejeux directs distincts.

| Scénario / grille | Génération / charge / init (ms) | Physique / collecte (ms) | Pas de contrôle | Transitions de contrôle | Pic direct (Mio) | Réponse HTTP (octets) | TCP (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur · 1 j | 6 / 119 / 990 | 92 / 78 | 505 | 295 628 | 40,3 | 1 365 065 | 2,24 |
| Pur · 0,1 j | 6 / 85 / 758 | 95 / 371 | 5 005 | 2 723 828 | 71,4 | 11 498 087 | 2,23 |
| Logistique · 1 j | 5 / 74 / 658 | 407 / 76 | 505 | 344 530 | 40,3 | 1 871 498 | 1,81 |
| Logistique · 0,1 j | 5 / 79 / 833 | 468 / 431 | 5 005 | 2 772 730 | 78,1 | 16 563 825 | 2,76 |

Le budget de 1 000 000 de pas reste activé par `IRRITATOR_GUIERS_7A_BIS=1` dans les conditions 7A-BIS. Les 5 005 pas de contrôle s’ajoutent aux 670 160 pas physiques dans le plus long calcul. Le coût reste sous le plafond de pas et sous les 24 Mio de réponse. La limite de 500 000 pas sans cette activation vaut HTTP 422 sur la logistique fine. Le budget et le mode proposés dans le corps, ainsi que la grille native excessive du profil Spatial avec flux, donnent HTTP 400. Le même corps v2 dépasse la limite historique de v1 et donne HTTP 413. Les essais d’annulation, de délai, de volume, de concurrence et de réutilisation du créneau réussissent dans la suite API. Les deux requêtes fines concurrentes ont donné 200 en 2,41 et 2,91 s sur Node.js 24. [HTTP et rejets](build-graphe-7a-final/http-node24/metrics.json) · [Séries et mesures du premier rejeu](build-graphe-7a-final/http/metrics.json) · [Mémoire du runner](build-graphe-7a-final/native/metrics.json) · [Suite API](build-graphe-7a-final/api-tests-complete.log)

## Interopérabilité et non-régression

Le CLI reconstruit charge et exécute les deux PIRT exportés sur 100 j et écrit leurs archives d’observation passive. Sur 90 698 valeurs journalières comparées au runner passif réhydraté, les écarts maximaux B / densité sont de 0,000761 kg / 0,002467 kg/km² en pur et de 0,051764 kg / 0,074314 kg/km² en logistique. Ils reproduisent le différentiel disque/réhydratation étudié en 7A-BIS. IO-7 reste ouvert. [Résultats CLI](build-graphe-7a-final/cli-metrics.json) · [Analyse des paramètres PIRT](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md#parité-native-et-traçabilité)

Dear ImGui reconstruit démarre et affiche la bibliothèque du profil Windows courant. Ce profil référence le registre utilisateur existant. L’ajout d’un registre de recette par l’interface déclenche la sauvegarde automatique de ses réglages. L’exécution des deux nouveaux exports dans Dear ImGui reste à vérifier avec un profil isolé. La recette CLI ci-dessus utilise la restitution passive. La lecture sur demande est intégrée au parcours Web. [Sauvegarde automatique du profil](app/gui/settings-window.cpp)

| Vérification | Résultat |
| --- | --- |
| QSS, simulation, simulation_player et paramètres d’instance | 5 suites sur 5, dont QSS avec 17 tests et 475 assertions. |
| Tests permanents de lecture datée et échantillonnage natif | 2 suites sur 2. Traces physiques exactes, resets, grille et horizon, budget, réponse manquante et ticket répété. |
| Protocole d’observation PDEVS | 12/13. Même échec historique face au moteur 8P figé. |
| Graphe générique et 6D | 22/22. |
| Runner historique | 88/91 en sortie isolée. Mêmes écarts sur `hierarchy-sum`, `hierarchy-nested` et l’oracle à 7/10 appels. |
| Fastify, processus et intégration TCP | 66/67. Même oracle TCP historique à 7/10 appels. |
| Précontrôle du lanceur | Le runner reconstruit passe avec le mode natif actif. Le runner 7A-BIS reçoit `RUNNER_INCOMPATIBLE` avec ce mode et passe quand le mode est désactivé. |
| Démarrage local | Le lanceur protège la session active sur les ports 3000 et 3001. La recette Fastify séparée a utilisé un port de boucle locale libre. |

[Suites du moteur](build-graphe-7a-final/engine-tests.log) · [Observation datée](build-graphe-7a-final/observation-tests.log) · [PDEVS](build-graphe-7a-final/protocol-tests.log) · [Graphes et 6D](build-graphe-7a-final/graphs.log) · [Runner historique](build-graphe-7a-final/historical-isolated.log) · [API](build-graphe-7a-final/api-tests-complete.log) · [Lanceur](build-graphe-7a-final/launcher.log)

## Reproduction locale

La recette TCP rejoue les quatre configurations sur un port libre avec un dossier de sortie neuf. Les deux variables restent internes aux processus locaux. Le script de mesure directe relève la mémoire via Windows et conserve les réponses du runner pour la comparaison scientifique. [Recette TCP](build-graphe-7a-final/verify-http.mjs) · [Rejeu direct et mémoire](build-graphe-7a-final/measure-native.ps1) · [Calcul des seuils](build-graphe-7a-final/science.mjs)

```powershell
git apply --check build-graphe-7a-ter/candidate-v2/qss7.patch
ctest --test-dir build-graphe-7a-final/runner -R 'native-(dated-observation|observation-sampling)' --output-on-failure
$runner = 'build-graphe-7a-final/runner/irritator-runner.exe'
$api = 'build-graphe-7a-final/api/apps/api/src/app.js'
& .\build-guiers-tools\node.exe build-graphe-7a-final/verify-http.mjs $runner $api build-graphe-7a-bis/campaign build-graphe-7a-final/http-rejeu
```

## État final

`HEAD` et `origin/diffusion` restent à `8f9c50eb4d91a6a605b34eae9a43f9cb733fe27c`. L’index est vide. La recette est locale et les preuves 7A-TER restent à leur emplacement d’origine. Les sources modifiées concernent la collecte du runner, la validation additive de ses résultats et le précontrôle. La qualification logistique par le parcours de production dépend encore d’un correctif QSS3 qui respecte le contrôle de finitude et les critères de replanification.
