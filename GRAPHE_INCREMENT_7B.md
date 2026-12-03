# Incrément Graphe 7B — Carte de diffusion native du lac de Guiers

Recette du 3 décembre 2026 sur Windows x64. La navigation d’Irritator Web ouvre **Carte de diffusion** à l’adresse `/guiers-natif`. Le scénario de diffusion pure affiche les observations natives sur 100 jours. La carte utilise les 449 portions aquatiques de la campagne 7A.

## Départ et audit

La branche active était `diffusion`, avec le HEAD `a780cfc83ad6c1a450b503eefeb8bb6360f51d0a` et un index et une copie de travail propres. Ce commit ajoute le bilan doctoral et n’introduit aucun changement de code depuis `d8c375b0ff43ba53007798a185b63ad6c6a6a87d` (**7A Final**). La référence locale `origin/diffusion` et la branche `diffusion` consultée via le connecteur GitHub concordaient sur ce dernier commit. Le réseau du terminal refusait la connexion de `git ls-remote` vers GitHub. [Commit 7A-FINAL](https://github.com/Edouard1er/irritator/commit/d8c375b0ff43ba53007798a185b63ad6c6a6a87d)

| Travail examiné | Élément réutilisé ou retenu |
| --- | --- |
| [6D](GRAPHE_INCREMENT_6D.md) | Route Graphe, lecteur temporel, courbes SVG et session conservée des niveaux historiques. |
| [GRAPH-GENERIC](GRAPHE_INCREMENT_GENERIC.md) | Contrat de graphe natif, construction des Cell et Edge et gestion des processus Fastify. |
| [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) | Audit de l’archive HydroLAKES, correspondance des identifiants, surfaces, connexions et requêtes de la campagne H. |
| [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) | Entrées Q-RHO à 0,001 kg/km², références BDF et critères de qualification. |
| [7A-TER](GRAPHE_INCREMENT_7A_TER_QUALIFICATION.md) | Convention de lecture après fermeture physique et cas C0083, C0132 et C0234. |
| [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) | Observations de biomasse par port QSS, densité par gain natif et provenance de la réponse. Le candidat QSS-7 v2 reste écarté. |

L’examen de l’arborescence et du différentiel de `modelisation-spatiale` (`49cb3a74`) a retrouvé l’atlas et les ateliers du Niveau 2 déjà intégrés à `diffusion`. L’historique d’`anim-simu` (`3f6bae9b`) a servi à repérer les travaux d’animation. `for-web-ui` porte les premières intégrations du runner et de l’éditeur Web. L’audit des branches a utilisé les références Git locales.

## Données géographiques et modèle

La source est **HydroLAKES v1.0, objet 1520**, attribuée à Messager et al. (2016), DOI `10.1038/ncomms13603`, sous CC BY 4.0 selon l’audit 7A. L’archive `experience7-guiers-modele-natif-1000m-observations.zip` a l’empreinte `ade2582e68f37134ca738042337fd71305675f1c598ea855261e5ad37b19874b`. Le contour canonique présent dans le dépôt a l’empreinte `787f3c25e836c2dc773ab92d6e352fad71db01b0d77e1f2b16736f3e6a4f50ce`. [Audit vérifié en 7A](build-graphe-7a-bis/campaign/geography/audit.json)

| Actif servi par Next.js | Fichier de campagne réutilisé octet pour octet | SHA-256 |
| --- | --- | --- |
| `guiers-native-parts.geojson` | `campaign/geography/geo_water_parts.geojson` | `cb78bf45ff3d7d483679581a6f550ea2d91c329a7b00a94f748c67311d0f70c9` |
| `guiers-native-pure.json` | `campaign/pure-qrho-0.001/grid-1/request.json` | `af5451267ef4ec8b83a89b3d3e5fc1a7b081f347883c0fa4342aaf7201331f42` |

Le maillage H à 1 km et les surfaces scientifiques proviennent du système métrique **EPSG:32628**, WGS84 / UTM zone 28N. L’actif GeoJSON est l’export **WGS84 longitude, latitude** existant. Les longitudes vont de −15,97116 à −15,71471 et les latitudes de 15,83445 à 16,38166. Le projecteur SVG de l’atlas utilise ces coordonnées en corrigeant l’aspect sur la latitude centrale. Le navigateur conserve les surfaces métriques d’origine. L’actif conserve les identifiants canoniques, les identifiants des portions et mailles, les positions UTM, la surface et le degré. La table d’identifiants historiques et les géométries de liaisons restent dans les preuves 7A. [Identifiants](build-graphe-7a-bis/campaign/geography/identifiers.json) · [Interfaces](build-graphe-7a-bis/campaign/geography/geo_graph_links.geojson)

Le contrôle valide les anneaux et la topologie polygonale avec le validateur de l’atlas. Les 449 géométries de la campagne sont des Polygon, pour 3 737 positions. La recette unitaire couvre aussi MultiPolygon et les axes intervertis. Les identifiants sont uniques et le degré de chaque cellule correspond aux 679 interfaces de la requête. La somme des surfaces vaut **220,12220797308348 km²**. C0083 mesure **4,2566996459800475 m²** et conserve son polygone et son unique voisin. La recherche permet de centrer cette portion à fort zoom.

## Architecture et association

1. Next.js sert les actifs géographiques et la configuration, avec vérification d’intégrité des deux ressources au chargement. Le sélecteur de pas modifie uniquement le pas de collecte de la prochaine requête.
2. Le client soumet la configuration à `POST /api/v2/graph-generic/run` via la réécriture Next.js. Fastify valide et transmet au runner existant, qui hydrate le graphe natif, exécute le scénario et collecte les observations du profil Spatial. Les variables d’activation et de budget sont des réglages des processus serveur. Le schéma HTTP reste celui de 7A-FINAL.
3. Le frontend valide la provenance et les séries à l’aide du contrat partagé. Il identifie chaque portion par `node_id`, la population par `id`, puis l’instance par `nativeInstances[id]`. Les clés de séries sont `root/<id>/B` et `root/<id>/density`. La table `observationSources` vérifie les chemins de modèles. Les voisins viennent des arêtes de la requête.
4. L’association est insensible à l’ordre des portions, tableaux de configuration et clés de séries. L’index conserve les tableaux numériques reçus et calcule les indicateurs de chaque date en un passage. Les absences, doublons d’identifiants, longueurs erronées, valeurs non finies ou négatives et grilles incompatibles bloquent l’affichage de la réponse concernée.
5. L’atlas réutilise les chemins SVG mis en cache à partir des géométries auditées. Le lecteur commun pilote la couleur et les marqueurs des courbes via un indice entier. L’API décrit une grille régulière par ses bornes, le pas et le nombre d’échantillons. Le client calcule les dates sous la forme `i / 10` en mode fin ou `i` en journalier, puis lit l’échantillon à cet indice.

La densité principale représente le gain natif quantifié. Les détails affichent également `B/A` et `|ρᵠ − B/A|`. La densité moyenne du lac est `ΣB / ΣA`. Les minima et maxima de densité affichés sont ceux du gain natif à la date courante. La légende utilise des classes séquentielles entre le minimum positif et le maximum de la variable sur toute la simulation. Zéro dispose d’une teinte dédiée et l’indisponibilité d’une trame. Une série positive uniforme utilise une seule teinte.

## Interface et fichiers

La carte locale fournit le zoom, le déplacement, le recentrage, le masque des limites, la sélection et la recherche. Le mode Densité est actif à l’ouverture. Le passage à Biomasse ou le déplacement temporel réutilisent la même réponse et les mêmes géométries. Le lecteur dispose de lecture, pause, retour au début, vitesses de 1, 5, 20 et 50 j/s, dates précédente et suivante et curseur par observation. Chaque fiche affiche la surface, les deux trajectoires et leurs marqueurs synchronisés. La provenance globale et les détails scientifiques de la cellule sont dans des sections dépliables.

| Emplacement | Changement |
| --- | --- |
| `app/guiers-natif/page.tsx`, `components/navigation/level-navigation.tsx`, `next.config.ts` | Route, lien d’atelier et proxy du point d’entrée existant. |
| `public/geography/guiers-native-*`, `public/geography/.gitattributes` | Actifs de référence et préservation des octets sous Git. |
| `lib/graph-lab/guiers-native.ts` | Contrôles géographiques, index par identifiant, statistiques et palette. |
| `components/graph-lab/guiers-native-{workspace,readings}.tsx`, `guiers-native.module.css` | Carte, panneau de commande, fiche de cellule et provenance. |
| `components/territory/geo-atlas-map.tsx` | Couche polygonale de simulation avec géométries projetées mises en cache. |
| `components/graph-lab/{simulation-view,readings}.tsx`, `lib/graph-lab/use-playback.ts` | Réutilisation du lecteur et du tracé de trajectoires. |
| `lib/api/client.ts`, `lib/graph-lab/native.ts` | Réutilisation du client JSON. Ajustement de type de l’adaptateur historique au contrat 7A-FINAL, qui avait élargi `observationStepDay` à `number`. |
| `tests/guiers-native.test.ts`, `tests/e2e/guiers-native.spec.ts`, `scripts/guiers/verify_experiment_7b.mjs` | Cas limites, recette navigateur et vérification des observations face à 7A-FINAL et BDF. |
| `tests/e2e/graph-lab.spec.ts` | Vérification du quatrième lien et du retour aux ateliers avec leur état. |

Le code C++, Fastify et le protocole d’observation restent ceux de 7A-FINAL. La qualification affichée exige la configuration de diffusion pure vérifiée, le profil Spatial daté et l’empreinte QSS3 de la recette, avec contrôle des compteurs et diagnostics disponibles. Un calcul avec une autre empreinte s’affiche comme exploratoire. Le scénario logistique historique garde son statut hors qualification scientifique en production.

## Qualification scientifique

Le rejeu TCP sur Fastify utilise les entrées de la campagne. Les observations, chemins, gains, compteurs physiques, configuration native et provenance concordent avec 7A-FINAL. La comparaison avec BDF utilise les 101 dates communes aux grilles de référence et de réponse. La cohérence interne et la dérive sont vérifiées sur toutes les dates collectées. [Mesures et contrôles du rejeu Fastify](build-graphe-7b/science-http.json)

| Contrôle | Journalier | Fin | Critère 7A-BIS |
| --- | ---: | ---: | ---: |
| Dates par cellule et variable, jours 0 et 100 inclus | 101 | 1 001 | Grilles exactes |
| Valeurs égales à 7A-FINAL | 90 698 / 90 698 | 898 898 / 898 898 | Égalité exacte |
| Erreur locale maximale de densité (kg/km²) | 0,00167011523 | 0,00167011523 | ≤ 0,10 |
| Pic RMS de densité pondéré par la surface (kg/km²) | 0,00030060731 | 0,00030060731 | ≤ 0,01 |
| Erreur maximale de biomasse (kg) | 0,00066620038 | 0,00066620038 | ≤ 0,10 |
| Écart maximal densité native et B/A (kg/km²) | 0,00099996231 | 0,00099998059 | ≤ 0,10 |
| Dérive maximale de masse (kg) | 1,36424 × 10⁻¹² | 1,36424 × 10⁻¹² | ≤ 10⁻⁶ de la masse initiale |
| Échantillons non finis ou négatifs | 0 | 0 | 0 |

Les **90 698 valeurs communes** sont identiques entre les deux grilles. La masse initiale vaut **3 493,759238072793 kg** et la dérive maximale relative **3,905 × 10⁻¹⁶**. La réponse déclare **12 987 atomes développés** et **16 601 couplages physiques**. La densité de C0083 évolue de 20 à 17,8593548684 kg/km², celle de C0132 de 5 à 5,0182084078 kg/km² et celle de C0234 vaut 20 kg/km² aux deux bornes. La qualification porte sur ce calcul numérique de référence. Les sorties sont des valeurs simulées.

## Mesures Fastify

Mesures ponctuelles en local sous Node 24.22.3 avec le runner 7A-FINAL MSVC x64 Release, SHA-256 `1ff928ba5ebccf3967aa75b46e320f7e815e8ddf51063fe93700db682ca10e5b`. Le temps TCP inclut la réponse complète, avec d’autres suites en cours sur la machine. Les tailles sont les octets JSON décodés. [Mesures HTTP](build-graphe-7b/http-api/metrics.json)

| Grille | Taille HTTP | Temps TCP | Collecte native | Sérialisation Fastify |
| --- | ---: | ---: | ---: | ---: |
| 1 j | 1 365 070 o | 3,96 s | 209 ms | 19 ms |
| 0,1 j | 11 498 091 o | 5,51 s | 825 ms | 144 ms |

## Recette navigateur et captures

La recette finale a traversé Chrome, le build Next.js de production, Fastify et le runner 7A-FINAL. Les deux réponses capturées dans le navigateur ont été vérifiées par le même script que le rejeu TCP. Les valeurs concordent exactement avec 7A-FINAL. [Vérification des réponses navigateur](build-graphe-7b/science-browser-delivery.json)

| Grille | Taille de la réponse | Clic à réponse complète | Clic au lecteur visible |
| --- | ---: | ---: | ---: |
| 1 j | 1 365 070 o | 3,30 s | 3,48 s |
| 0,1 j | 11 498 089 o | 4,74 s | 4,91 s |

Ces intervalles incluent les opérations et les vérifications Playwright. Le test observe exactement deux requêtes de calcul pour les deux exécutions explicites. La lecture, les sauts de date, le choix du prochain pas, le changement de vitesse, le basculement Densité/Biomasse et l’inspection réutilisent le résultat chargé. Les chemins SVG de la cellule témoin restent identiques pendant l’animation. Le navigateur a chargé toutes les ressources sur la boucle locale. [Mesures Chrome](build-graphe-7b/browser-metrics.json)

- Les 449 portions aquatiques avant exécution. [Capture de la carte](build-graphe-7b/captures/01-geographie.png)
- Densité, sélection de C0083 et marqueurs des deux courbes au jour 6. [Capture de l’inspection](build-graphe-7b/captures/02-densite-et-cellule-c0083.png)
- Biomasse au jour 100, trajectoires de C0234 et provenance sur la grille fine. [Capture du jour final](build-graphe-7b/captures/03-biomasse-et-provenance-jour-100.png)

## Tests et non-régression

| Suite | Résultat |
| --- | --- |
| Frontend TypeScript et production | Le build Next.js 16.4.6 et son contrôle TypeScript réussissent. [Journal](build-graphe-7b/frontend-production-delivery.log) |
| Frontend Vitest | 694/694 dans 54 fichiers, dont huit tests 7B. La référence a donné 686/686. Un rejeu intermédiaire sous charge a dépassé le délai de 5 s sur un test logistique historique, puis le rejeu intégral final a réussi. [Référence](build-graphe-7b/frontend-reference-workers2.log) · [Livraison](build-graphe-7b/frontend-delivery.log) |
| Chrome Playwright | 19/19, dont deux scénarios 7B et 17 contrôles des niveaux 1 et 2, de Graphe, de 6D natif et du graphe générique. L’assertion de navigation vérifie désormais les quatre liens et la restauration de l’atelier après visite de la carte. [Journal](build-graphe-7b/browser-delivery.log) |
| Moteur et QSS historiques | Les cinq exécutables exercés par 7A-FINAL terminent avec un code de sortie nul. [Journal](build-graphe-7b/engine-core.log) |
| Observation native | Échantillonnage et observation datée réussis. [Codes de sortie](build-graphe-7b/native-suites.log) |
| PDEVS | 12/13. Même trace physique hexadécimale divergente face à la référence historique. [Journal](build-graphe-7b/pdevs.log) |
| Graphes natifs et 6D | 22/22. [Journal](build-graphe-7b/graph-runner.log) |
| Runner historique | 88/91. `hierarchy-sum` et `hierarchy-nested` retrouvent 9 appels sur 14 et l’oracle 7 appels sur 10. [Journal](build-graphe-7b/runner-history-final.log) |
| Fastify, processus et TCP | 66/67 sur le périmètre 7A-FINAL. Même oracle TCP à 7 appels sur 10. Annulation TCP, délai, concurrence et libération des créneaux réussis. [Journal](build-graphe-7b/api-final.log) |
| Profil SIG local de Fastify | 2/2 après création du répertoire de test SIG dans la copie isolée. [Journal](build-graphe-7b/api-local-sig.log) |

Le rejeu HTTP des campagnes exerce les deux pas, les requêtes concurrentes et les rejets de 7A-FINAL. Les paramètres de budget et d’observation proposés dans le corps sont refusés. Les limites de requête v1, de grille native et de calcul produisent leurs codes d’erreur attendus. [Mesures et rejets](build-graphe-7b/http-api/metrics.json)

Le rejeu de diffusion pure avec les deux réglages serveur désactivés livre les 90 698 valeurs du parcours passif, toutes exactes face à 7A-BIS. L’adaptateur de la carte exige la provenance native. Le test unitaire vérifie ce refus, ainsi que l’ordre des séries, les dates incompatibles, les doublons, les séries incomplètes, les valeurs invalides et les cas nul et uniforme. Le navigateur vérifie les messages d’erreur et l’annulation et le test TCP exerce l’arrêt du processus natif lors d’une déconnexion. [Parité passive](build-graphe-7b/passive-parity.json)

## Reproduction

Utiliser Node 24 et un runner Release qui passe le précontrôle 7A-FINAL. Depuis la racine, la session locale peut être démarrée avec les deux réglages serveur. Puis ouvrir **Carte de diffusion**, exécuter la grille à 1 jour, choisir le pas de 0,1 jour et cliquer à nouveau sur **Simuler**.

```powershell
$env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
$env:IRRITATOR_GUIERS_7A_BIS = '1'
./scripts/start-local-guiers.ps1 -RunnerPath ./build-graphe-7a-final/runner/irritator-runner.exe
```

Les commandes suivantes utilisent la même configuration de serveur sur `http://127.0.0.1:3000`. Pour un autre port, renseigner `FRONTEND_URL`. Préparer un répertoire de recette neuf.

```powershell
$proof = Join-Path (Get-Location) 'build-graphe-7b-rejeu'
New-Item -ItemType Directory -Path $proof | Out-Null
$env:IRRITATOR_PLAYWRIGHT_REPORT = Join-Path $proof 'playwright.json'
Push-Location web/apps/frontend
npm run typecheck
npm test -- --configLoader runner --no-cache --maxWorkers 2
npm run test:e2e -- tests/e2e/guiers-native.spec.ts --output (Join-Path $proof 'browser')
Pop-Location

$daily = Get-ChildItem (Join-Path $proof 'browser') -Recurse -Filter 'native-pure-1.json' | Select-Object -First 1
node scripts/guiers/verify_experiment_7b.mjs $daily.DirectoryName `
    build-graphe-7a-final/http-node24 build-graphe-7a-bis/source/graph-guiers-1000m
```

Le rejeu Fastify indépendant utilise le vérificateur HTTP conservé par 7A-FINAL. Compiler l’API dans une nouvelle sortie sous `web/` pour la résolution des dépendances Node. Réutiliser le dossier de recette créé ci-dessus.

```powershell
$runner = './build-graphe-7a-final/runner/irritator-runner.exe'
$apiBuild = './web/build-graphe-7b-rejeu-api'
node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir $apiBuild
node build-graphe-7a-final/verify-http.mjs $runner `
    (Join-Path $apiBuild 'apps/api/src/app.js') build-graphe-7a-bis/campaign (Join-Path $proof 'http-api')
node scripts/guiers/verify_experiment_7b.mjs (Join-Path $proof 'http-api') `
    build-graphe-7a-final/http-node24 build-graphe-7a-bis/source/graph-guiers-1000m
```

## Limites et suite

Le contrat de résultat fournit les identifiants d’instances et les chemins des modèles. Les identifiants atomiques internes au moteur ne sont pas transmis. Les deux pas correspondent à deux exécutions distinctes. La palette reste fixe pour une variable et une réponse et dépend du minimum positif et du maximum réellement reçus. Les courbes relient les échantillons pour la lecture graphique et le marqueur reste sur un échantillon collecté. Les différences de temps entre rejeux dépendent de la charge hôte.

La qualification logistique, QSS-7 v3, IO-7, les flux, les activités et décisions de pêche ainsi que la simulation imbriquée restent dans le périmètre des incréments ultérieurs.

Le build et les rejeux natifs ont utilisé l’environnement Windows x64 du dépôt. Les mesures navigateur sont propres à Chrome local. Les autres navigateurs, les suites de simulation imbriquée et le profil SIG Web avec un paquet tiers réel sortent de cette recette ciblée.

## État Git final

La livraison est locale sur `diffusion`. Le HEAD est `a780cfc83ad6c1a450b503eefeb8bb6360f51d0a`, avec un commit d’avance sur `origin/diffusion` avant intégration de ces modifications. L’index est vide. `git diff --check` et `git diff --cached --check` réussissent. Les sorties, binaires et captures de recette sont dans `build-graphe-7b/`, ignoré par Git. [État Git](build-graphe-7b/git-final.txt)
