# Irritator · Expérience 7A · Lac de Guiers natif

Recette locale du 2 décembre 2026, sur `diffusion` au commit `20128859df722eb7e9df1b9621ead05fa7bbfcf0`. Le graphe H à 1 km tourne dans Irritator QSS3 avec **449 populations, 679 interfaces, 12 987 atomes développés et 16 601 couplages**. La diffusion pure atteint 100 j. Le scénario logistique historique atteint 50 j et dépasse le plafond du lecteur vers 54 j. Les petites cellules révèlent un défaut de précision locale du quantum historique, malgré les bons bilans globaux. Les paramètres de croissance, de capacité, de diffusion et de biomasse initiale sont des hypothèses de l’expérience.

## Audit géographique

L’archive `experience7-guiers-modele-natif-1000m-observations.zip`, retrouvée dans Téléchargements, a été extraite dans un répertoire temporaire indépendant. Son SHA-256 est `ade2582e68f37134ca738042337fd71305675f1c598ea855261e5ad37b19874b`. Le SHA-256 canonique de l’extrait HydroLAKES v1.0, objet 1520, est `787f3c25e836c2dc773ab92d6e352fad71db01b0d77e1f2b16736f3e6a4f50ce` avec fins de ligne LF. Il correspond à `geo_audit.json` et à la référence H du Niveau 2. Les empreintes des fichiers de l’archive, de l’extrait et du GeoJSON d’affichage sont dans l’audit. HydroLAKES est sous CC BY 4.0. Le domaine dérive du contour SWBD de l’objet de Messager et al. (2016), reprojeté, intersecté avec une grille puis décomposé en portions connexes. [Audit et empreintes](build-graphe-7a-guiers-native/data/audit.json) · [HydroSHEDS](https://www.hydrosheds.org/products/hydrolakes) · [Messager et al.](https://doi.org/10.1038/ncomms13603) · [Licence CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Contrôle | Résultat |
| --- | --- |
| Projection et résolution | GeoJSON en longitude/latitude WGS84, calcul en EPSG:32628, carrés nominaux de 1 000 m |
| Mailles, portions, interfaces et composantes | 405 mailles intersectées, 449 portions polygonales connexes, 679 interfaces, une composante |
| Histogramme des degrés 1 à 6 | 34, 127, 97, 178, 11, 2 |
| Surface totale et minimum | 220,122207973 km² et 4,256699646 m² |
| Petites portions | 35 sous 0,01 km², dont deux sous 100 m². Surface cumulée de 0,106896005 km² |
| Reprojection des polygones fournis | Écart maximal de surface de 1,17 × 10⁻⁶ m² face au CSV. Écart symétrique maximal de 8,06 × 10⁻⁷ m² face au recalcul |
| Interfaces | Paires, longueurs et degrés concordants avec les frontières aquatiques intersectées en UTM. Interface minimale de 5,048187517 m et écart maximal de longueur nul sur ce rejeu |
| Paramètres et anciens projets | 4 074 connexions explicites dans `Graph.irt`. Paramètres de cellule et conductances recoupés avec les deux PIRT historiques et les CSV |

Le recalcul utilise la même procédure SIG que le Niveau 2, avec GEOS 3.14.1 et PROJ 9.5.1. Trois empreintes WKB de portions diffèrent malgré une correspondance géométrique univoque dans la même maille et des voisinages identiques. La table conserve les deux empreintes, l’ID canonique de l’archive `C0000…C0448` et l’ID historique `C0…C448`. Les liens GeoJSON joignent les points représentatifs pour l’affichage. Les interfaces du modèle sont exclusivement les 679 paires contrôlées dans les CSV. Une valeur positive de `flux` alimente l’extrémité de plus grand ID ASCII. Les coordonnées schématiques des scénarios servent au placement. Le Niveau 2 garde son workspace, ses références et ses couches tels qu’ils étaient à l’ouverture de la recette. Les preuves géographiques portent uniquement sur H. [Identifiants](build-graphe-7a-guiers-native/data/identifiers.json) · [Portions](build-graphe-7a-guiers-native/data/geo_water_parts.geojson) · [Liens](build-graphe-7a-guiers-native/data/geo_graph_links.geojson) · [Audit du Niveau 2](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md)

## Scénarios, contrat et construction

Le seuil nord est à 1 781 074,472788653 m UTM. Les densités initiales sont de 20 et 5 kg/km² au nord et au sud, avec `B₀=A×ρ₀` et une masse totale de **3 493,759238073 kg**. Les deux scénarios fixent κ à 100 kg/km², soit une capacité totale de **22 012,220797308 kg**. Le taux de croissance vaut 0 en diffusion pure et 0,1 j⁻¹ en logistique. La formule `G = 0,05 × L / 1 000` est vérifiée avec L en mètres. Les requêtes reprennent les 679 doubles du fichier `edges.csv`, que le runner hydrate et relit. [Diffusion pure](build-graphe-7a-guiers-native/data/guiers-pure.json) · [Logistique](build-graphe-7a-guiers-native/data/guiers-logistic.json)

- `POST /api/v2/graph-generic/run` accepte `schemaVersion: 2` et `simulation.quantum: { unit, value }`. Les unités sont `kg` et `kg/km2`. Le plafond de 449 populations et 679 arêtes a été exercé sur le modèle réel. Le corps est borné à 192 Kio. Les requêtes Guiers utilisent environ 132–133 kO et franchissent déjà les 128 Kio de v1. Les contrats v1 et 6D gardent leurs endpoints et leurs limites.
- En v2, le minimum de surface est 4 m². L’inverse de `A`, `K = A × κ` et le quantum effectif sont vérifiés. Pour Q-RHO, le minimum de quantum demandé est 0,001 kg/km², d’où un minimum dérivé de 4 × 10⁻⁹ kg dans le contrat. Les trois valeurs testées donnent à C0083 des quanta de 4,2567 × 10⁻⁷, 4,2567 × 10⁻⁸ et 4,2567 × 10⁻⁹ kg. Le CLI a également exécuté une sonde sous 10⁻⁶ kg avant l’extension. La conversion conserve le produit `A × dQρ` tel quel. Le test automatisé vérifie le seuil de surface, le quantum exporté et la provenance du flux.
- Les Cell et Edge de `graph-6d-gain-observation` restent les composants qualifiés d’origine. **GUIERS-A** développe les documents IRT et PIRT en mémoire. Le runner vérifie après `simulation_init` les 2 924 paramètres d’instance, les 1 577 gains terminaux, les gains de densité et les entrées des sommes natives de diffusion et de degré. Les 11 707 atomes déclarés se répartissent en 17 atomes par Cell et 6 par Edge. Le développement du moteur ajoute 1 280 sommes. Les deux dossiers ci-dessous contiennent les PIRT à 100 j, la racine IRT, les chemins d’observation et les composants qualifiés, dont les SHA-256 correspondent aux originaux. [Export pur](build-graphe-7a-guiers-native/exports-final/pure-100d-spatial-QB-0.001-export/) · [Export logistique](build-graphe-7a-guiers-native/exports-final/logistic-100d-spatial-QB-0.001-export/) · [Empreintes des exports](build-graphe-7a-guiers-native/exports-final/SHA256SUMS) · [Runner](web/engine/runner/graph-generic.cpp)

## Observations et budgets

| Profil | Séries et provenance | Positions natives potentielles à 100 j | Valeurs restituées à 1 j |
| --- | --- | ---: | ---: |
| Biomasse | 449 (B) | 4 490 449 | 45 349 |
| Spatial | 449 (B) + 449 `density` | 8 980 898 | 90 698 |
| Spatial avec flux | Spatial + 679 `flux` issues de `obs_flux` | 15 771 577 | 159 277 |
| Complet | (7N+2E), dont `reverse`, `growth`, `diffusion` et `derivative` | 45 014 501 | 454 601 |

Le plafond de grille native reste à 12 millions de positions potentielles. Le profil Spatial avec flux a été exécuté à 1 j sur les deux scénarios. À 100 j, il est rejeté avant calcul, comme le profil Complet. La grille de restitution garde son plafond indépendant de 1 million de valeurs, et les corps de réponse natif et HTTP restent sous un plafond de 24 Mio. Le collecteur garde les plafonds de 8 millions de bruts et 12 millions de publications. Les processus HTTP ont un délai par défaut de 10 s, une concurrence par défaut de deux et une annulation liée à la connexion client.

Le pas natif reste à 0,01 j. À titre de dimensionnement, 0,02 j donnerait 7 886 577 positions pour Spatial avec flux sur 100 j et 0,05 j en donnerait 9 006 501 pour Complet. Le PIRT actuel initialise le groupe à 0,01 j et le collecteur vérifie ce pas. Une future option devrait propager le même pas à l’initialisation des observateurs natifs, au budget et à l’alignement de la grille. Ces calculs ne qualifient ni la fidélité d’une collecte plus rare ni son coût réel. Le plafond du lecteur dépend des événements de simulation et a été atteint alors que les plafonds d’observation restaient loin.

## GUIERS-B, C et D · Quantum historique Q-B

Les références proviennent des deux CSV BDF livrés dans l’archive. Les comparaisons à l’ODE utilisent les dates journalières communes, sans interpolation de référence. Les minima, maxima, résidus et valeurs négatives utilisent la grille restituée de chaque essai. Le diagnostic `B/A` repose sur l’état continu échantillonné. `density` observe les coefficients quantifiés transmis au gain de densité. Leur écart ne mesure pas à lui seul l’erreur de simulation par rapport à BDF.

| Scénario | Jour | Masse native (kg) | Écart de masse à BDF (kg) | Écart cellulaire maximal de biomasse (kg) | Écart maximal de densité (kg/km²) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pur | 1 | 3 493,759238 | 0 | 0,0004964 | 0,3721 |
| Pur | 10 | 3 493,759238 | < 10⁻¹² | 0,0004591 | 0,7093 |
| Pur | 20 | 3 493,759238 | < 10⁻¹² | 0,0003598 | 127,756 |
| Pur | 100 | 3 493,759238 | < 10⁻¹² | 0,0007647 | 35,338 |
| Logistique | 1 | 3 786,830070 | +0,000814 | 0,0007396 | 2,503 |
| Logistique | 10 | 7 217,791664 | +0,587025 | 0,025915 | 147,917 |
| Logistique | 20 | 12 066,525351 | +0,832653 | 0,013900 | 121,596 |
| Logistique | 50 | 20 920,803959 | +0,038073 | 0,004480 | 190,504 |
| Logistique | 100 | Interrompu | Référence de 22 004,232502 kg | — | — |

- **GUIERS-B**, Complet à 1 j et restitution à 0,1 j. Les 449 degrés, densités et capacités initiales ainsi que les 679 flux initiaux concordent avec le modèle. `flux + reverse` est nul sur les deux grilles. Les résidus maximaux de `derivative − growth − diffusion` sont respectivement 0 et 5,08 × 10⁻¹⁶ kg/j. La somme des diffusions atteint au plus 2,33 × 10⁻¹⁶ et 2,77 × 10⁻¹⁶ kg/j. Les biomasses observées restent positives sur ces deux grilles à 1 j.
- **GUIERS-C**, Spatial à 10 et 20 j. Les séries contiennent déjà des biomasses négatives à 10 j. Les horizons à 20 j, puis 50 et 100 j sous Q-B, ont servi à caractériser ce défaut et les limites opérationnelles. À 20 j en pur, la densité native de C0083 vaut −108,35 kg/km² contre 19,40 dans BDF. En logistique à 10 j, elle vaut 188,09 kg/km² contre 40,17. L’écart maximal natif à `B/A` atteint 198,50 kg/km² sur la grille logistique à 10 j. C0083 a un gain de densité de 234 923,787 km⁻² et un taux d’échange de 59,30 j⁻¹. Son quantum historique est environ 2,35 fois sa capacité de 0,00042567 kg.
- **GUIERS-D**, 100 j. Le pur termine en Biomasse et Spatial avec les mêmes biomasses aux dates communes. La dérive maximale de masse sur les grilles journalières est de 0,003359 kg et la densité moyenne pondérée finale `ΣB / ΣA` est de 15,871907 kg/km². Spatial livre 51 biomasses et 50 densités négatives sur la grille. Les densités natives de cette grille s’étendent de −184,35 à 222,93 kg/km². À 100 j, C0083 atteint 53,20 kg/km² contre 17,86 dans BDF. Le scénario logistique dépasse le plafond avant 100 j sous les deux profils. Les réponses de dépassement contiennent le jour, les compteurs et le code d’erreur, sans séries.

Les diagnostics de flux opposés, de dérivée et de bilan diffusif sont calculés uniquement pour Complet. Biomasse dérive ses densités de `B/A` et Spatial restitue les densités natives. Les dossiers de preuve contiennent les deux diagnostics, les extrêmes et les séries des 35 petites portions. [GUIERS-B](build-graphe-7a-guiers-native/court/) · [GUIERS-C](build-graphe-7a-guiers-native/medium/) · [Jour 50](build-graphe-7a-guiers-native/boundary/) · [GUIERS-D](build-graphe-7a-guiers-native/long/)

## GUIERS-E · Comparaison des quanta

Q-B fixe le quantum à 0,001 kg quelle que soit la surface. Q-RHO applique `dQ_B = A × dQρ` pour tester trois ordres de précision surfacique. Le plus petit quantum améliore fortement l’erreur de densité sur la grille de comparaison. Les grandes cellules de Q-RHO 0,1 ont un quantum de biomasse plus grand qu’en Q-B et peuvent contribuer plus fortement à l’erreur de masse ou de biomasse. Les deux mesures d’erreur sont utiles ensemble.

| Scénario et horizon | dQρ (kg/km²) | Pas du lecteur | Écart de masse à BDF (kg) | Écart cellulaire maximal de biomasse (kg) | Écart cellulaire relatif maximal de biomasse | Écart maximal de densité (kg/km²) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur, 100 j | 0,1 | 164 891 | < 10⁻¹² | 0,026976 | 1,095 % | 0,09924 |
| Pur, 100 j | 0,01 | 190 289 | < 10⁻¹² | 0,005016 | 0,0877 % | 0,01190 |
| Pur, 100 j | 0,001 | 209 961 | < 10⁻¹² | 0,000441 | 0,0196 % | 0,001233 |
| Logistique, 50 j | 0,1 | 274 495 | +2,91714 | 0,148086 | 0,325 % | 0,31995 |
| Logistique, 50 j | 0,01 | 294 610 | −1,46709 | 0,069359 | 0,125 % | 0,10946 |
| Logistique, 50 j | 0,001 | 363 374 | −0,12821 | 0,032915 | 0,0448 % | 0,03970 |
| Logistique, 80 j | 0,1 | 455 329 | −0,21106 | 0,032896 | 0,0621 % | 0,12751 |
| Logistique, 80 j | 0,01 | 474 980 | −0,25237 | 0,005889 | 0,0115 % | 0,01251 |

Le pur Q-RHO termine à 100 j pour les trois valeurs avec biomasses et densités positives sur les grilles. À 50 j, Q-RHO 0,1 en logistique donne sept biomasses négatives sur la grille à 0,1 j. Les séries logistiques testées avec 0,01 et 0,001 restent positives sur leurs grilles. Leurs écarts natifs `density − B/A` atteignent encore 7,58 et 1,09 kg/km² sur certains instants restitués. Le quantum surfacique ne constitue donc pas une borne globale de ces écarts ni de l’erreur ODE.

À proximité de la capacité logistique, la densité native de C0083 avec Q-RHO 0,01 évolue entre environ 98,84 et 99,83 kg/km² sur 60–80 j et présente 153 inversions du signe des variations à 0,1 j, après filtrage des incréments d’amplitude ≤ 10⁻⁸ kg/km². La densité BDF de C0083 augmente sur cet intervalle aux dates journalières. À 80 j, la densité native y vaut 99,82194 contre 99,83270 kg/km² dans BDF. En pur sur 80–100 j, C0083 présente 31, 28 et 0 inversions à 0,5 j pour les trois quanta Q-RHO décroissants. Les nombres dépendent de la résolution de la grille et décrivent des variations numériques échantillonnées, sans estimation du nombre de renversements entre deux observations. [Essais courts](build-graphe-7a-guiers-native/quantum-short/) · [Essais longs](build-graphe-7a-guiers-native/quantum-long/) · [Grille à 0,1 j](build-graphe-7a-guiers-native/boundary/)

## Performances et limites

Mesures ponctuelles sous Windows, MSVC Release, en processus neufs. La génération inclut la validation et la construction JSON des deux documents natifs. Le chargement comprend le registre et le développement. L’initialisation comprend l’hydratation, la souscription et les contrôles après `simulation_init`. Le temps du lecteur inclut le resampler, avec le coût mesuré du collecteur déduit. Le pic mémoire est le pic de working set Windows échantillonné toutes les 10 ms, en Mio.

| Cas | Génération / charge / init (ms) | Lecteur / collecte / JSON (ms) | Pas | Bruts / publications | Pic mémoire (Mio) | JSON (o) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur 1 j, Complet Q-B | 5,12 / 89,68 / 56,00 | 15,94 / 1,14 / 2,09 | 437 | 29 272 / 19 166 | 89,1 | 970 403 |
| Logistique 1 j, Complet Q-B | 4,75 / 92,76 / 54,00 | 23,65 / 4,93 / 4,83 | 8 921 | 74 382 / 359 095 | 99,2 | 1 354 458 |
| Pur 100 j, Biomasse Q-B | 4,40 / 92,28 / 25,83 | 174,69 / 8,80 / 4,51 | 299 834 | 246 594 / 1 011 621 | 58,4 | 954 502 |
| Pur 100 j, Spatial Q-B | 5,23 / 104,02 / 43,63 | 163,41 / 14,56 / 4,88 | 299 834 | 311 180 / 1 924 890 | 78,8 | 1 408 497 |
| Logistique 50 j, Spatial Q-B | 5,03 / 85,32 / 39,42 | 353,99 / 43,89 / 41,77 | 467 133 | 481 476 / 4 489 173 | 141,7 | 8 441 193 |
| Logistique 80 j, Spatial Q-RHO 0,01 | 4,12 / 74,20 / 30,14 | 349,71 / 62,66 / 73,97 | 474 980 | 446 103 / 7 182 854 | 184,8 | 13 307 281 |

| Calcul demandé | Progression au rejet | Pas observés | Publications |
| --- | ---: | ---: | ---: |
| Logistique 100 j, Biomasse Q-B | 54,033 j | 503 605 | 1 821 757 |
| Logistique 100 j, Spatial Q-B | 53,676 j | 500 495 | 2 192 022 |
| Logistique 100 j, Spatial Q-RHO 0,1 | 87,613 j | 501 429 | 3 490 745 |
| Logistique 100 j, Spatial Q-RHO 0,01 | 84,236 j | 500 821 | 3 592 463 |
| Logistique 100 j, Spatial Q-RHO 0,001 | 72,282 j | 501 364 | 2 700 941 |
| Pur 260 j, Biomasse Q-RHO 0,001 | 208,831 j | 502 764 | 2 485 101 |

Le contrôle des pas s’effectue après les tranches de 2 ms. La date et le dépassement observés varient avec le découpage de ces tranches. Le premier essai logistique Q-B à 100 j reste sous une seconde côté processus local, donc le délai n’explique pas son arrêt. Le budget exact pour achever 100 j reste indéterminé. La pente mesurée entre 20 et 50 j donne un ordre de grandeur de **940 000 pas** pour Q-B. Une extrapolation des derniers intervalles qualifiés donne environ **580 000 à 720 000 pas** selon Q-RHO. Ces projections ne sont ni des mesures au jour 100 ni des changements de plafond. [Mesures courtes](build-graphe-7a-guiers-native/court/metrics.json) · [Mesures à 100 j](build-graphe-7a-guiers-native/long/metrics.json) · [Limites ciblées](build-graphe-7a-guiers-native/limits/metrics.json)

## GUIERS-F · CLI, Dear ImGui et HTTP

Les deux PIRT exportés à 1 j, profil Spatial, ont été exécutés en CLI et dans Dear ImGui sous un profil de recette isolé. Dear ImGui affiche 100 % à 1 j, avec 426 pas en pur et 8 930 en logistique. Les `.irb` et leurs manifestes ont des SHA-256 identiques entre CLI et GUI pour chaque scénario. Le fichier de correspondance relie les identifiants d’atomes aux chemins natifs dans `observations-map.json`. La comparaison avec le runner alignée à 0,1 j porte sur les 9 878 valeurs de chaque scénario. [Archives GUI](build-graphe-7a-guiers-native/gui/profile/irritator-0.1/components/) · [Résultats CLI](build-graphe-7a-guiers-native/cli/) · [Comparaisons](build-graphe-7a-guiers-native/interop-release/interop-http.json)

| Scénario | GUI et CLI | Égalité exacte avec le runner | Écart maximal de biomasse | Écart maximal de densité | Écart maximal de masse |
| --- | --- | ---: | ---: | ---: | ---: |
| Pur | Archives et manifestes identiques | 8 756 / 9 878 | 0,000397 kg | 0,03893 kg/km² | 0,000311 kg |
| Logistique | Archives et manifestes identiques | 3 585 / 9 878 | 0,001200 kg | 0,00386 kg/km² | 0,003308 kg |

Les PIRT sont exécutables dans les deux applications natives. La parité numérique stricte avec le runner reste ouverte. La sonde de lecture RapidJSON trouve des écarts de dernier bit entre la lecture native du PIRT et celle en précision complète, sur 41 surfaces, 35 biomasses initiales, 35 conductances et 34 gains de densité. Le runner réhydrate ces valeurs à partir de la requête. Cette différence de lecture est établie, et sa part dans la divergence des trajectoires reste à isoler. [Sonde de lecture](build-graphe-7a-guiers-native/pirt-precision.log)

En HTTP TCP sur loopback, Fastify a restitué exactement les 9 878 valeurs natives par scénario à 1 j, puis 90 698 valeurs en pur à 100 j. Les chemins d’observation concordent avec le runner. Les trois réponses font environ 322 ko, 391 ko et 1,34 Mo, avec des durées de sérialisation HTTP de 2,33, 3,17 et 6,20 ms sur le dernier rejeu. La même entrée géographique sur v1 obtient HTTP 413. Le profil Spatial avec flux à 100 j obtient HTTP 400 au contrôle de grille native. La logistique Spatial à 100 j retourne HTTP 422 `COMPUTATION_LIMIT`. [Preuve HTTP](build-graphe-7a-guiers-native/interop-release/interop-http.json) · [Réponse du scénario pur à 100 j](build-graphe-7a-guiers-native/interop-release/http-pure-100d-spatial.json)

## Non-régression

| Vérification | Résultat |
| --- | --- |
| Runner 6D et graphe générique | 22 réussites, dont les 8 tests génériques historiques, le test v2 et les 13 tests 6D. [Journal](build-graphe-7a-guiers-native/graph-release.log) |
| Fastify, processus et Guiers local | 59 réussites, dont les tests de délai, d’annulation TCP et de réutilisation du créneau. [Journal](build-graphe-7a-guiers-native/api-release.log) |
| Frontend | Vérification TypeScript réussie. 686 tests Vitest dans 53 fichiers. [TypeScript](build-graphe-7a-guiers-native/frontend-ts.log) · [Vitest](build-graphe-7a-guiers-native/frontend-vitest-runner.log) |
| Contrôle du lanceur | Le binaire générique précédent est rejeté avec `RUNNER_INCOMPATIBLE` au test v2. Le binaire 7A passe le contrôle. [Journal](build-graphe-7a-guiers-native/preflight-release.log) |
| Runner historique | 88 réussites sur 91 avec chacun des deux binaires. `hierarchy-sum` et `hierarchy-nested` comptent 9 appels sur 14 attendus, l’oracle de référence en compte 7 sur 10. [7A](build-graphe-7a-guiers-native/historical-isolated-new.log) · [Témoin](build-graphe-7a-guiers-native/historical-isolated-previous.log) |
| API TCP historique | 9 réussites sur 10 avec chacun des deux binaires. Même écart de 7 appels sur 10 dans l’oracle historique. [7A](build-graphe-7a-guiers-native/tcp-final.log) · [Témoin](build-graphe-7a-guiers-native/tcp-previous.log) |

## Reproduction et état de Git

Le contrôle du lanceur exerce le 6D configurable, le graphe générique v1 et un graphe v2 avec une surface de 4 m², un quantum surfacique et le chemin natif de flux. Le runner de recette peut être sélectionné à l’aide de `-RunnerPath`. L’intégration cartographique est laissée à l’incrément suivant.

Depuis la racine du dépôt, dans des dossiers de preuve neufs, exécuter avec un Python équipé des dépendances SIG du dépôt. La campagne exécute les groupes `short`, `medium`, `long`, `quantum-short`, `quantum-long`, `boundary` et `limits`. Le script de vérification recoupe les sorties du runner, les binaires et CSV CLI, les fichiers GUI et Fastify local.

```powershell
python scripts/guiers/audit_experiment_7a.py $sourceExtraite $archive $preuves/data
python scripts/guiers/run_experiment_7a.py $runner $sourceExtraite $preuves/data $preuves/court --group short
python scripts/guiers/run_experiment_7a.py $runner $sourceExtraite $preuves/data $preuves/medium --group medium
```

Pour le rejeu natif, installer les IRT exportés sous le registre `user` dans Dear ImGui et sous `share/irritator-0.1/components/` à côté du CLI. Utiliser les PIRT Spatial à un jour avec l’export natif d’observations activé. Le CLI peut produire le CSV par `--csv --output` et Dear ImGui écrit les archives après activation de **Write on disk**. Le script `verify_experiment_7a.mjs` compare les archives et les grilles dans l’organisation des dossiers de preuve et accepte le chemin du module API compilé.

Les preuves volumineuses sont sous `build-graphe-7a-guiers-native/`, ignoré par Git. `HEAD` et `origin/diffusion` sont à `20128859df722eb7e9df1b9621ead05fa7bbfcf0`. Les modifications sont locales et hors index. Les contrôles `git diff --check` et `git diff --cached --check` passent. Le diff de `lib/`, du registre qualifié et du frontend est vide. La recette est locale. [État de Git](build-graphe-7a-guiers-native/git-final.txt)
