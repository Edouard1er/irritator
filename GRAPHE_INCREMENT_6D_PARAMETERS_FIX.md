# Irritator Web · Correction de l’exécution native 6D configurable

Recette du 2 décembre 2026 sous Windows, sur `diffusion` à `9cfe245509c65aab1847169888d9e349c4198074`. Le bouton **Simuler** fonctionne en diffusion pure, en croissance logistique et avec les paramètres personnalisés sur les ports habituels. [Rapport de l’incrément](GRAPHE_INCREMENT_6D_PARAMETERS.md)

## Reproduction et cause

Avant intervention, Next.js écoutait sur `127.0.0.1:3000` (PID 27504). Son parent, PID 5904, lançait `next dev --webpack --hostname 127.0.0.1 --port 3000`. Fastify écoutait sur `127.0.0.1:3001` (PID 7128), lancé par `node dist/apps/api/src/server.js`. Les deux utilisaient `C:\Program Files\nodejs\node.exe` v26.13.0. L’inspection du processus Fastify a donné la valeur effective d’`IRRITATOR_RUNNER` et son répertoire de travail `D:\these\irritator\web`, hérité par le runner.

Le clic dans Chrome sur [Graphe](http://127.0.0.1:3000/graphe) a produit un POST v2 de 1 400 octets. La requête portait les huit populations et treize arêtes aux valeurs historiques, sur 1 000 j, avec un quantum de 0,001 kg et une restitution à 0,1 j. Le navigateur a reçu HTTP **502** et `NATIVE_PROJECT_FAILED` pour `req-4`, en 708 ms du clic à la lecture complète du corps. Le rejeu du même corps directement sur Fastify a donné le même 502 pour `req-7` en 292 ms. Les requêtes v1 pure et logistique ont aussi rendu 502 (`req-5`, `req-6`). [Corps du POST capturé dans Chrome](build-graphe-6d-parameters-fix/before-browser-request.json) · [Réponse et message à l’écran](build-graphe-6d-parameters-fix/before-browser-response.json)

| Exécution directe du binaire en service | Sortie | Durée | Stdout et stderr |
| --- | ---: | ---: | --- |
| `--capabilities` | 0 | 267 ms | JSON de capacités générales v1 (1 526 octets), stderr vide |
| `--graph6d pure` | 2 | 273 ms | Enveloppe d’échec v1 `INVALID_ARGUMENT`, même code et message sur stderr |
| `--graph6d logistic` | 2 | 378 ms | Enveloppe d’échec v1 `INVALID_ARGUMENT`, même code et message sur stderr |
| `--graph6d-configured` avec le POST complet sur stdin | 2 | 381 ms | Enveloppe d’échec v1 `INVALID_ARGUMENT`, même code et message sur stderr |

Les trois commandes 6D renvoyaient `Only --describe and --capabilities are supported`. Le binaire passait le contrôle général du lanceur et l’API de santé le déclarait disponible. Il s’arrêtait au traitement des arguments CLI, avant tout chargement de PIRT ou démarrage du moteur. L’API transformait le code natif en `NATIVE_PROJECT_FAILED`. Le lanceur proposait exactement ce binaire dans ses candidats historiques et exigeait encore la branche `modelisation-spatiale`. [Résultats natifs initiaux](build-graphe-6d-parameters-fix/before-native-summary.json) · [Rejeu HTTP v2](build-graphe-6d-parameters-fix/before-http-v2-pure-meta.json)

## Binaires et redémarrage

| Mesure | Avant | Après |
| --- | --- | --- |
| `IRRITATOR_RUNNER` effectif | `D:\these\irritator\build-web-test8p-bis\Release\runner\irritator-runner.exe` | `D:\these\irritator\build-guiers-native-graph6d-v2\runner\irritator-runner.exe` |
| Édition de liens, horodatage PE, heure de Paris | 12 novembre 2026 à 20:22:53 | 2 décembre 2026 à 18:48:00 |
| SHA-256 | `A919DFDFB99B83242E42FB7C023D4AFCCC94C53B0E0DDC7B308F59D40EEF902B` | `5121B858AB1A8B66F9FD8DADCD6786F3CF5884766EAF83F670300403F79773C2` |
| Registres 6D à côté de l’exécutable | Aucun dossier `graph6d` | `graph-density-weighted` et `graph-6d-gain-observation` |
| Répertoire de travail Fastify et runner | `D:\these\irritator\web` | `D:\these\irritator\web` |
| Version Node | v26.13.0 | v24.22.3 |

La bibliothèque et le runner Release ont été reconstruits à partir des sources locales dans `build-guiers-native-graph6d-v2`. Chacun des deux registres contient `WeightedPure.pirt`, `Weighted.pirt`, `Cell.irt`, `Edge.irt` et `Graph.irt`. Les dix fichiers copiés ont le SHA-256 de leur source. Le SHA-256 du binaire initial a été vérifié après la reconstruction. [Empreintes et inventaire avant](build-graphe-6d-parameters-fix/before-runner.json) · [Empreintes et inventaire après](build-graphe-6d-parameters-fix/after-runner.json)

Le lanceur vérifie les ports avant toute préparation et de nouveau avant le démarrage. La vérification a refusé la session tant que les serveurs précédents occupaient les ports. Après leur arrêt, la recette a placé le binaire ancien en tête des candidats via `-RunnerPath`. Le lanceur a affiché `RUNNER_INCOMPATIBLE`, l’a écarté et a affiché le chemin absolu du binaire reconstruit. Son contrôle vérifie le catalogue et les capacités générales, puis exécute une journée de diffusion native avec une surface personnalisée. Il valide la réponse v2 complète, y compris les paramètres hydratés, les gains de densité, les 82 séries et la grille temporelle. Si aucun candidat ne convient, le lanceur prévoit une compilation isolée puis répète le contrôle. Il utilise un nouveau dossier si le dossier de compilation existe déjà. [Refus des ports occupés](build-graphe-6d-parameters-fix/ports-occupied.log) · [Journal du lancement de recette](build-graphe-6d-parameters-fix/launcher.log)

Pour la recette, le superviseur était le PID 5696, Next.js le PID 19272 et Fastify le PID 24704. Le superviseur a lancé `build-guiers-tools\node.exe --import file:///D:/these/irritator/scripts/guiers/local-servers.mjs D:\these\irritator\web\build-guiers-api\apps\api\src\server.js` pour Fastify. Le script peut être utilisé depuis `diffusion`. [Lignes de commande de recette](build-graphe-6d-parameters-fix/launcher-processes.json) · [Configuration effective de Fastify](build-graphe-6d-parameters-fix/after-process.json)

Le redémarrage suivant, sans `-RunnerPath`, a sélectionné le même runner et laissé la session active. Le superviseur est le PID 18448, Next.js le PID 22760 et Fastify le PID 19944. Le lancement de recette et cette relance ont utilisé `-NoBrowser` pour laisser Playwright piloter Chrome. Trois tests Chrome ont rejoué avec succès les deux scénarios historiques, les deux réglages personnalisés et la validation de la surface nulle après ce dernier redémarrage. [Journal du lancement quotidien](build-graphe-6d-parameters-fix/launcher-default.log) · [Configuration effective après redémarrage](build-graphe-6d-parameters-fix/default-process.json) · [Rejeu Chrome](build-graphe-6d-parameters-fix/playwright-default.log)

## Diagnostics v2

Fastify corrèle avec l’identifiant de requête le chemin du runner, la commande, le code de sortie, le code et le message natifs, ainsi que les codes du moteur lorsqu’ils existent. Le journal limite l’extrait stderr à 4 096 caractères. Les réponses publiques contiennent un code stable, un message et l’identifiant de requête. Le détail brut du processus reste dans les journaux serveur.

| Situation | Code public API | Effet dans Graphe |
| --- | --- | --- |
| Commande CLI non prise en charge | `RUNNER_INCOMPATIBLE` | Invite à relancer avec le lanceur local |
| PIRT ou registre inaccessible | `NATIVE_PROJECT_NOT_FOUND` | Signale le projet ou registre introuvable |
| PIRT ou composants impossibles à charger | `NATIVE_PROJECT_LOAD_ERROR` | Signale l’échec du chargement |
| Paramètres ou JSON invalides | `INVALID_MODEL`, `INVALID_JSON` | Identifie le champ invalide quand la validation publique le permet |
| Préparation ou initialisation native en échec | `INITIALIZATION_ERROR` | Signale l’initialisation du projet |
| Calcul ou observation en échec | `EXECUTION_ERROR`, `OBSERVATION_ERROR`, `INTERNAL_ERROR` | Signale l’échec de la simulation |
| Délai dépassé | `ENGINE_TIMEOUT` | Signale le délai dépassé |
| Budget d’entrée ou de sortie dépassé | `BODY_TOO_LARGE`, `OUTPUT_LIMIT` | Précise si la limite concerne la requête ou la sortie |
| JSON ou contrat de résultat invalide | `RUNNER_PROTOCOL_ERROR` | Signale la réponse native invalide |

La recette avec des exécutables réels a obtenu `RUNNER_INCOMPATIBLE` côté public pour l’ancien binaire. Une copie isolée du nouveau binaire, avec le registre IRT présent et le PIRT absent, a renvoyé `NATIVE_PROJECT_NOT_FOUND`, avec le code de sortie 2 et les détails natifs `engineCategory=1`, `engineCode=4` journalisés. Une copie dépourvue du registre a renvoyé le même code public. Les tests de processus couvrent aussi les erreurs d’initialisation, d’exécution, de volume et de protocole. Les plafonds de requête, de stdout, de stderr, de concurrence et de délai continuent de s’appliquer. La comparaison ODE reste une action explicite et les résultats natifs précédents restent disponibles après un échec. [Réponses et journaux corrélés](build-graphe-6d-parameters-fix/after-results.json) · [Tests API](build-graphe-6d-parameters-fix/api-tests-web-cwd.log)

## Recette sur les ports habituels

| Cas Chrome sur `127.0.0.1:3000/graphe` | Résultat |
| --- | --- |
| Diffusion pure historique | HTTP 200, QSS3, `WeightedPure.pirt`, 10 001 instants, 820 082 valeurs égales à la référence native |
| Croissance logistique historique | HTTP 200, QSS3, `Weighted.pirt`, 3 001 instants, 246 082 valeurs égales à la référence native |
| A(C0) = 2 km² avec les autres valeurs historiques | HTTP 200, gain relu de 0,5 km⁻² et densité initiale de **70 kg/km²**, lue dans la réponse et affichée dans l’inspecteur |
| G(E0_2) = 0,04 km²/j avec les autres valeurs historiques | HTTP 200, flux initial de **5,6 kg/j**, lu dans la réponse et affiché dans l’inspecteur |
| A(C0) = 0 km² | Champ C0 · A signalé et bouton désactivé. Envoi direct du corps invalide depuis Chrome, HTTP 400 `INVALID_MODEL` et message donnant l’intervalle accepté |

| Exécution directe après reconstruction | Sortie | Durée | Réponse |
| --- | ---: | ---: | --- |
| `--capabilities` | 0 | 351 ms | Capacités générales v1 |
| `--graph6d pure` / `--graph6d logistic` | 0 / 0 | 447 / 341 ms | Résultats v1, 10 001 / 3 001 instants |
| `--graph6d-configured` pure / logistique historiques | 0 / 0 | 450 / 326 ms | Résultats v2, 10 001 / 3 001 instants |
| `--graph6d-configured` avec surface nulle | 2 | 424 ms | `INVALID_MODEL` |
| `--graph6d-configured` sur copie sans PIRT / sans registre | 2 / 2 | 88 / 299 ms | `NATIVE_PROJECT_NOT_FOUND` |

Stderr est vide pour les commandes réussies et contient le code et le message natifs pour les échecs. Les deux endpoints Fastify ont rendu HTTP 200 pour les deux scénarios historiques. La comparaison sur chaque observation et chaque chemin natif a donné l’égalité numérique entre le CLI, ces réponses HTTP, Chrome et les captures de 6D-GAIN-OBS-INTEGRATION. [Comparaison détaillée](build-graphe-6d-parameters-fix/after-results.json) · [Suite Chrome complète](build-graphe-6d-parameters-fix/playwright.log)

| Vérification | Résultat |
| --- | --- |
| Runner scientifique, incluant la comparaison de référence et PARAM-A à PARAM-H | 13 réussites |
| Routes Fastify et gestion des processus | 55 réussites, dont le rejet d’un runner qui passe les contrôles généraux |
| Chrome, Graphe et navigation des niveaux 1 et 2 | 13 réussites sur les serveurs du lanceur |
| TypeScript frontend | Vérification réussie |
| API TCP, niveaux et simulation native | 9 réussites sur 10. L’oracle historique attend 10 appels de simulation et en observe 7. Le runner témoin de l’incrément précédent reproduit cet écart |

Le journal de Next.js en mode développement signale également des avertissements d’hydratation autour des titres SVG du graphe. Les scénarios Chrome aboutissent après l’hydratation de la page. [Suite scientifique](build-graphe-6d-parameters-fix/native-science.log) · [Suite API TCP](build-graphe-6d-parameters-fix/api-tcp.log) · [Rejeu avec le runner témoin](build-graphe-6d-parameters-fix/api-tcp-baseline.log)

## Fichiers modifiés

| Partie | Fichiers |
| --- | --- |
| Démarrage et compilation | `scripts/start-local-guiers.ps1`, `web/build-runner.ps1` |
| Contrôle v2, traitement des erreurs et journalisation | `web/apps/api/src/{app.ts,server.ts,routes/graph6d.ts,services/engine.ts,services/runner-preflight.ts}` |
| Codes d’erreur du CLI | `web/engine/runner/{main.cpp,graph6d.cpp,graph6d-config.hpp}` |
| Messages dans Graphe | `web/apps/frontend/components/graph-lab/workspace.tsx` |
| Régression | `web/apps/api/tests/{mock-runner.ts,process.test.ts}`, `web/apps/frontend/tests/e2e/graph-6d-native.spec.ts` |
| Rapport | `GRAPHE_INCREMENT_6D_PARAMETERS_FIX.md` |

Le diff de `lib/`, des composants écologiques et des projets PIRT de référence est vide. Les équations et l’exécution QSS3 sont celles du moteur. `HEAD` et la branche restent au point de départ. Les journaux, captures et binaires de recette se trouvent dans des dossiers locaux ignorés par Git.

## Lancement quotidien

Depuis `D:\these\irritator`, lancer la commande habituelle puis ouvrir [Graphe](http://127.0.0.1:3000/graphe).

```powershell
pwsh -NoProfile -File .\scripts\start-local-guiers.ps1 -Background
```

Le lanceur choisit le runner compatible et affiche son chemin. Pour redémarrer une session qu’il gère, exécuter d’abord la même commande avec `-Stop` à la place de `-Background`.
