# Irritator · Expérience 7A-BIS · Qualification numérique du lac de Guiers

Recette locale du 2 décembre 2026, branche `diffusion`, base `b390adddcf0fbf49579ec0d5fe1968965a8290ac`.

**La diffusion pure à Q-RHO 0,001 kg/km² est qualifiée pour commencer la restitution cartographique Spatial. La logistique à 100 jours reste à qualifier pour la carte de densité.** Les huit simulations Irritator terminent et les deux scénarios à Q-RHO 0,001 passent également via Fastify. En logistique, ce quantum réduit fortement l’erreur globale, mais une densité locale reste sous-estimée de 1,040 kg/km² face à BDF au jour 2. À cette date, l’erreur représente 17,22 % de la densité de référence de C0132. La valeur à 100 jours seule aurait donné une conclusion différente.

## Données, hydratation et budget

La campagne reprend les données auditées de 7A, soit 449 portions polygonales, 679 interfaces, 11 707 atomes déclarés, 12 987 atomes développés et 16 601 couplages. La surface totale est de 220,122207973 km². Les 35 portions sous 0,01 km² représentent 0,106896005 km². C0083 mesure 4,256699646 m². Le modèle part de 3 493,759238073 kg, avec des densités initiales de 20 ou 5 kg/km². La capacité surfacique vaut 100 kg/km² et les taux valent respectivement 0 et 0,1 j⁻¹. Les deux CSV BDF journaliers proviennent de l’archive de 7A dont le SHA-256 est `ade2582e68f37134ca738042337fd71305675f1c598ea855261e5ad37b19874b`. Les empreintes propres aux CSV sont consignées avec les mesures. [Audit 7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) · [Métadonnées, GeoJSON et identifiants](build-graphe-7a-bis/campaign/geography/) · [Mesures](build-graphe-7a-bis/campaign/metrics.json)

Pour chaque cellule, le runner calcule `dQ_B = A × dQρ` en double. La vérification après `simulation_init` compare les paramètres aux états des modèles natifs. Le rejeu instrumenté fournit les 449 quanta hydratés de chaque cas sous forme d’empreintes binaires IEEE 754, et le script les compare un par un au produit issu du JSON. C0083 reçoit 4,256699646 × 10⁻⁸ kg à Q-RHO 0,01 et 4,256699646 × 10⁻⁹ kg à Q-RHO 0,001. Les quatre exports conservent les fichiers Cell et Edge de Gain-OBS à l’octet près et associent les identifiants stables aux chemins `root/Cxxxx/B` et `root/Cxxxx/density`. [Preuves binaires](build-graphe-7a-bis/pieces-final/) · [Export pur à 0,001](build-graphe-7a-bis/campaign/pure-qrho-0.001/project/) · [Export logistique à 0,001](build-graphe-7a-bis/campaign/logistic-qrho-0.001/project/)

Le processus local ou le serveur Fastify active `IRRITATOR_GUIERS_7A_BIS=1` pour Spatial v2 à 100 j avec 449 populations et 679 arêtes. Le lecteur utilise alors le budget de 1 000 000 pas jusque dans la dernière tranche de 2 ms. Le réglage reste hors schéma HTTP. La protection historique de 500 000 pas conserve son contrôle de fin de tranche. Les compteurs distinguent le plafond de pas, les 8 millions de bruts et les 12 millions de publications. Le message natif précise le compteur dépassé, avec le jour et les trois compteurs. Les erreurs d’allocation natives identifiées remontent comme `MEMORY_LIMIT`, le délai Fastify comme `ENGINE_TIMEOUT` et le volume comme `OUTPUT_LIMIT`. Les budgets de grille native et de restitution restent respectivement à 12 millions de positions et 1 million de valeurs. Les réponses natives et HTTP sont bornées à 24 Mio. Le délai Fastify est de 10 s, la concurrence par défaut de deux et le processus s’annule à la déconnexion du client. [Runner](web/engine/runner/graph-generic.cpp) · [Processus Fastify](web/apps/api/src/services/engine.ts) · [Contrôles HTTP](build-graphe-7a-bis/http/metrics.json)

## Résultats à 100 jours

Les grilles de 0,1 et 1 j restituent respectivement 898 898 et 90 698 valeurs. Les **90 698 valeurs communes sont exactement égales dans chacun des quatre cas**. Les deux grilles contiennent uniquement des valeurs finies et aucune biomasse ou densité négative, soit zéro valeur négative sur chacune des huit restitutions. Les diagnostics exportent la masse `ΣB` à chaque date observée, les minima avec leur cellule et leur date, les erreurs journalières et les 35 séries de maxima locaux. Les erreurs BDF utilisent les 101 dates entières sans interpolation des CSV. La densité de référence est `B_BDF / A`. [Mesures et égalité des grilles](build-graphe-7a-bis/campaign/metrics.json) · [Séries, requêtes et diagnostics](build-graphe-7a-bis/campaign/)

### Erreurs à 100 jours

| Scénario | Q-RHO (kg/km²) | Masse native (kg) | Masse − BDF (kg) | Max. B (kg) | RMS B (kg) | Max. ρ (kg/km²) | RMS ρ (kg/km²) | RMS ρ pondéré par A (kg/km²) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur | 0,01 | 3 493,759238 | 0 | 0,005016 | 0,0004433 | 0,01190 | 0,002840 | 0,002705 |
| Pur | 0,001 | 3 493,759238 | −4,55 × 10⁻¹³ | 0,0004409 | 0,00005646 | 0,001233 | 0,0002883 | 0,0002553 |
| Logistique | 0,01 | 22 004,194018 | −0,03848 | 0,001725 | 0,0005108 | 0,01488 | 0,005308 | 0,005021 |
| Logistique | 0,001 | 22 004,218049 | −0,01445 | 0,0004708 | 0,00007109 | 0,001320 | 0,0005161 | 0,0004984 |

### Erreurs sur les 101 dates journalières

Les maxima sont en valeur absolue avec le jour entre parenthèses. Les RMS du tableau sont calculés sur toutes les cellules et toutes les dates. Le RMS pondéré utilise `sqrt(Σ Aᵢ eᵢ² / Σ Aᵢ)` par date, puis la moyenne quadratique de ces mesures. Les diagnostics détaillés donnent également le biais surfacique signé et les pics des RMS par jour.

| Scénario | Q-RHO (kg/km²) | Max. B (kg) | RMS B (kg) | Max. ρ (kg/km²) | RMS ρ (kg/km²) | RMS ρ pondéré (kg/km²) | Max. d’écart de masse BDF (kg) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur | 0,01 | 0,007770 (64) | 0,0004763 | 0,01532 (17) | 0,002265 | 0,002147 | 0,02211 (59) |
| Pur | 0,001 | 0,0008737 (84) | 0,00005184 | 0,001670 (40) | 0,0002480 | 0,0002300 | 0,001246 (89) |
| Logistique | 0,01 | 0,1245 (9) | 0,006884 | 1,612 (1) | 0,01829 | 0,01272 | 3,141 (24) |
| Logistique | 0,001 | 0,05563 (7) | 0,001375 | 1,040 (2) | 0,006339 | 0,002444 | 0,5303 (20) |

En pur, la dérive maximale de masse sur la grille à 0,1 j est de 0,02607 kg à Q-RHO 0,01 et de 0,001775 kg à Q-RHO 0,001, soit 7,46 × 10⁻⁶ et 5,08 × 10⁻⁷ de la masse initiale. Les deux trajectoires logistiques observées ont une masse totale croissante sous la capacité de 22 012,220797 kg. La référence BDF logistique atteint 22 004,232502 kg. Les écarts relatifs maximaux de masse logistique sur les dates BDF sont de 2,98 × 10⁻⁴ et 6,05 × 10⁻⁵. Les pics des RMS de densité pondérés par la surface sont respectivement de 0,002852 et 0,0003006 kg/km² en pur et de 0,02149 et 0,008824 kg/km² en logistique. [Diagnostics purs](build-graphe-7a-bis/campaign/pure-qrho-0.001/grid-0.1/diagnostics.json) · [Diagnostics logistiques](build-graphe-7a-bis/campaign/logistic-qrho-0.001/grid-0.1/diagnostics.json)

### Critères proposés pour la carte Spatial

| Critère | Seuil et motif | Pur 0,01 | Pur 0,001 | Logistique 0,01 | Logistique 0,001 |
| --- | --- | --- | --- | --- | --- |
| Horizon et intégrité | 100 j, valeurs finies et non négatives, grilles concordantes | Oui | Oui | Oui | Oui |
| Bilan pur | Dérive ≤ 10⁻⁶ de la masse initiale, soit 0,003494 kg. La masse BDF est conservée à l’arrondi près | Échec | Oui | — | — |
| Bilan logistique | Masse croissante sous la capacité et écart journalier au plus 10⁻⁴ de la masse BDF du jour | — | — | Échec | Oui |
| Erreur de biomasse sur les dates BDF | Maximum de 0,10 kg, qui correspond à 0,10 kg/km² sur une maille nominale entière | Oui | Oui | Échec | Oui |
| Erreur de densité sur les dates BDF | Maximum de 0,10 kg/km² et pic RMS pondéré ≤ 0,01 kg/km². Cela représente 2 % et 0,2 % du niveau initial le plus faible | Oui | Oui | Échec | Échec sur le maximum |
| Cohérence de restitution sur la grille à 0,1 j | Le maximum de l’écart absolu `density − B/A` est ≤ 0,10 kg/km², à l’échelle de l’erreur locale admissible | Oui | Oui | Échec | Échec |

Le passage de 0,01 à 0,001 réduit d’environ neuf fois l’erreur maximale journalière de densité en pur et réduit de plus de cinq fois le RMS pondéré logistique. Le maximum logistique reste dix fois supérieur au seuil local. Les seuils proposés fixent la résolution numérique de la carte de cette expérience et laissent les paramètres écologiques au statut d’hypothèses. Q-RHO 0,001 est la politique surfacique recommandée. Les résultats logistiques et leur configuration restent disponibles pour le diagnostic, avec la qualification cartographique en attente.

## Petites cellules et mécanismes observés

Le rejeu relève les maxima à 0,1 j pour les 35 petites cellules et ajoute le maximum global s’il tombe sur une autre cellule. Pour chacune de ces dates, il relève les polynômes actifs, la prochaine échéance native, les bruts et publications qui encadrent la date, les micro-étapes dans une fenêtre de ±0,011 j et les messages adjacents des ports `B`, `density`, `growth`, `derivative`, `diffusion` et des interfaces incidentes. L’état continu utilise `X + uΔ + (μ/2)Δ² + (pu/3)Δ³`. L’état de `density` utilise le polynôme quadratique transmis au gain. Sur ces cibles, les dates réelles des publications alignées s’écartent au plus de 1,39 × 10⁻¹¹ j du jour nominal. La densité publiée et son polynôme diffèrent au plus de 5,23 × 10⁻¹² kg/km². [Polynômes, bruts, échéances, publications et messages](build-graphe-7a-bis/pieces-final/) · [Résumé par cellule](build-graphe-7a-bis/pieces-final/summary.json)

| Scénario | Q-RHO | Cellule et jour | `density − B/A` publié (kg/km²) | Même écart avec les polynômes (kg/km²) | `(B/A)` publié − continu (kg/km²) |
| --- | ---: | --- | ---: | ---: | ---: |
| Pur | 0,01 | C0083, 100 | −0,005078 | −0,005078 | < 10⁻¹⁴ |
| Pur | 0,01 | C0109, 25,5, maximum global | +0,03484 | +0,009083 | −0,02576 |
| Pur | 0,001 | C0083, 23,5 | −0,0006885 | −0,0007151 | −0,00002656 |
| Pur | 0,001 | C0136, 14,5, maximum global | −0,004312 | −0,0003154 | +0,003997 |
| Logistique | 0,01 | C0083, 0,4, maximum global | +7,580 | −0,008094 | −7,589 |
| Logistique | 0,001 | C0083, 0,1 | +0,4739 | −0,0004865 | −0,4744 |
| Logistique | 0,001 | C0132, 2,3, maximum global | −1,0925 | −1,6668 | −0,5743 |

- **C0083 en logistique.** À Q-RHO 0,001, le brut de biomasse à 0,000625 j porte une courbure de −4,03446 × 10⁻⁴ kg/j² issue de l’état avant transition. Après propagation des messages à la même date, l’état actif porte une courbure d’environ +4,08747 × 10⁻⁷ kg/j². L’intégrateur émet au pas 29, le gain de densité au pas 30, le flux retour `E0121/reverse` au pas 40 et la dérivée au pas 43. Jusqu’au prochain événement de l’intégrateur à 0,142961 j, le resampler QSS3 prolonge par un Taylor quadratique le brut du début d’intervalle. À 0,1 j il restitue 8,37979 × 10⁻⁵ kg face à 8,58171 × 10⁻⁵ kg pour le polynôme actif. À Q-RHO 0,01, l’intervalle entre 0,006250 et 0,443367 j produit le même mécanisme et un écart plus important. L’erreur provient principalement de la restitution de `B` dans ces deux cas. [Trace Q-RHO 0,001](build-graphe-7a-bis/pieces-final/logistic-qrho-0.001/stdout.json) · [Trace Q-RHO 0,01](build-graphe-7a-bis/pieces-final/logistic-qrho-0.01/stdout.json)
- **C0132 en logistique à 0,001.** Le gain émet `[5, 0, 0]` au jour 0. Un flux incident `E0194/reverse` atteint la somme puis la dérivée aux pas 1186, 1188 et 1189 à 0,002105263 j. Après cette transition, l’intégrateur n’a plus d’échéance finie programmée. Au jour 2,3, l’état continu vaut 6,666797 kg/km², le gain vaut 5 et la biomasse restituée correspond à 6,0925 kg/km². Le prochain message de l’interface, à 2,348963 j, propage la chaîne jusqu’à l’émission intégrateur au pas 19617 et la densité au pas 19618. Au jour 0,002105263, `X − q − dQ` est voisin de −1,79 × 10⁻¹⁸ kg et la racine positive attendue est d’environ 2,4 × 10⁻¹⁶ j après la transition. Le recalcul trigonométrique en double à partir des coefficients tracés arrondit cette racine à zéro. La trace établit le défaut de replanification sur cette cellule, dont l’arrondi précis dans l’intégrateur reste à isoler. [Chronologie et témoin de calcul](build-graphe-7a-bis/pieces-final/summary.json)

Ces exemples distinguent l’écart dynamique entre quantifié et continu de l’écart de reconstruction de `B` entre deux états bruts. Une différence de date due aux arrondis de la grille est plusieurs ordres de grandeur en dessous des deux écarts mesurés sur ces fenêtres. Le quantum donne le seuil utilisé par l’intégrateur pour planifier, avec des cas observés où l’écart physique au gain et l’écart restitué dépassent ce seuil.

Le contrôle de positivité examine aussi les extrémités et les racines réelles de la dérivée de chaque polynôme, sur l’intervalle où il s’applique. Il couvre les 449 intégrateurs et les 449 gains de densité sur 100 j. Les nombres de segments cumulés `B / density` sont 127 162 / 42 495 (pur 0,01), 141 424 / 46 709 (pur 0,001), 427 627 / 129 317 (logistique 0,01) et 495 398 / 144 513 (logistique 0,001), avec zéro segment négatif dans les quatre cas. Le minimum continu de biomasse pur à 0,001 apparaît à C0083 au jour 99,991525, à 7,60212 × 10⁻⁵ kg. En logistique, le minimum continu de biomasse des deux cas vaut 8,51340 × 10⁻⁵ kg à C0083 au jour 0. Le polynôme du gain peut valoir zéro avant réception du premier message lors des micro-étapes initiales. Toutes les publications natives à 0,01 j ont aussi été contrôlées, avec zéro négatif dans chaque cas. Le minimum de biomasse publié en logistique est de 4,90850 × 10⁻⁵ kg au jour 0,44 pour Q-RHO 0,01 et de 8,21338 × 10⁻⁵ kg au jour 0,14 pour Q-RHO 0,001, chaque fois sur C0083. [Minima et publications natives](build-graphe-7a-bis/pieces-final/summary.json)

## Parité native et traçabilité

Sur les deux PIRT Spatial à 1 j de 7A, trois exécutions séparent le chargement du calcul. Le premier rejeu charge le PIRT exporté depuis le disque par `irt::load_project` et garde les valeurs chargées. Le deuxième charge les mêmes fichiers puis applique les valeurs du JSON. Le troisième génère les documents en mémoire, puis applique le JSON comme le runner. Les empreintes des séquences d’instances et de connexions sont identiques pour les trois rejeux. Le mode disque réhydraté et le mode mémoire ont les mêmes ordres d’événements, les mêmes coefficients de messages et les mêmes observations. [Résumé des rejeux](build-graphe-7a-bis/parity-final/summary.json) · [PIRT et résultats CLI 7A](build-graphe-7a-guiers-native/cli/) · [Archives Dear ImGui 7A](build-graphe-7a-guiers-native/gui/profile/irritator-0.1/components/)

| Scénario à 1 j | Pas, valeurs natives / JSON | Rejeu avec valeurs PIRT, égalité CLI et GUI | Rejeu réhydraté, égalité CLI et GUI | Max. B / ρ après réhydratation |
| --- | ---: | ---: | ---: | --- |
| Pur | 426 / 437 | 9 878 / 9 878 | 8 756 / 9 878 | 0,0003968 kg / 0,03893 kg/km² |
| Logistique | 8 930 / 8 921 | 9 878 / 9 878 | 3 585 / 9 878 | 0,0012000 kg / 0,003860 kg/km² |

Les archives CLI et Dear ImGui de 7A ont des SHA-256 identiques dans chaque scénario. Le rejeu sans réhydratation retrouve leurs valeurs exactes aux dates communes. Le chargement natif change de 1 ULP 41 surfaces, 35 biomasses initiales, 35 conductances et 34 gains de densité face au JSON sur ces PIRT. Ces changements suffisent à reproduire les divergences de 7A dans l’expérience contrôlée. Pour les deux PIRT surfaciques à 100 j, les rejeux chargés sans réécriture atteignent respectivement 209 488 et 669 102 pas. Les écarts maximaux face au runner sur les comparaisons journalières sont de 0,000761 kg et 0,002467 kg/km² en pur, et de 0,05176 kg et 0,07431 kg/km² en logistique. Les 39 quanta individuels qui diffèrent entre chargement natif et double issu de la requête sur ces PIRT sont aussi consignés. L’égalité CLI/GUI a été contrôlée sur les deux archives à un jour, et les comparaisons longues portent sur deux modes de rejeu. [Empreintes, doubles et comparaisons](build-graphe-7a-bis/parity-final/)

Une contribution distincte pourra étudier la lecture pleine précision des paramètres et une preuve de round-trip bit à bit sur les PIRT. Ce contrôle concerne la parité des entrées. La tenue du seuil de densité local en logistique demande également de traiter la replanification et la restitution mises en évidence par les traces.

## Observation native des flux

La sonde locale affecte `variable_observer::timestep` avant `simulation_init`, comme la configuration native des observateurs. Le pas sert aussi au calcul de la grille admissible, et les séries sont alignées sur la grille de restitution à un multiple entier de ce pas. Le script vérifie le pas effectivement vu par chacun des resamplers, le dernier brut à l’horizon et les 679 chemins `obs_flux`. Le PIRT natif sérialise le nom et les abonnements du groupe. La valeur expérimentale reste portée par les options de la sonde. [Rejeux et mesures de flux](build-graphe-7a-bis/flux-final/) · [Sonde](web/engine/runner/guiers-probe.hpp)

Sur la logistique à 10 j, les quatre essais retrouvent les mêmes 75 924 pas, 124 908 bruts, ordre d’événements et messages. Les résultats aux dates communes à 0,1 j concordent à moins de 5,41 × 10⁻¹³ kg/km² pour la densité, 4,20 × 10⁻¹³ kg pour la biomasse et 4,39 × 10⁻¹⁵ kg/j pour les flux.

| Pas natif (j) | Publications sur 10 j | Changements de signe échantillonnés | Interfaces au nombre de changements différent de 0,01 j | Écart max. de date de détection sur les interfaces à même compte (j) |
| ---: | ---: | ---: | ---: | ---: |
| 0,01 | 1 578 529 | 12 274 | 0 | 0 |
| 0,02 | 790 873 | 11 796 | 29 | 0,01 |
| 0,05 | 316 685 | 11 091 | 154 | 0,04 |
| 0,10 | 160 741 | 9 992 | 281 | 0,09 |

Les intervalles de signe encadrent des changements entre valeurs natives publiées successives après retrait des zéros. Les retards ci-dessus apparient les changements dans l’ordre de leur détection pour les interfaces qui conservent le même nombre de changements. Le pas 0,02 j est adapté aux valeurs sur la grille commune dans ce test. Il détecte 478 changements de moins qu’à 0,01 j. La datation des inversions de flux reste donc expérimentale. À 100 j, le pas natif de 0,02 j et la grille de sortie de 1 j donnent 7 886 577 positions potentielles et 159 277 valeurs par scénario. Le pur livre 266 971 bruts et 1 883 177 publications, la logistique 958 137 bruts et 7 887 221 publications. Les deux simulations de flux longues utilisent le binaire de sonde, avec les plafonds d’observation de 7A. Le profil utilisé pour la recette Fastify reste Spatial. [Mesures 10 j et 100 j](build-graphe-7a-bis/flux-final/summary.json)

## Coûts et recette Fastify

Mesures ponctuelles MSVC Release sous Windows. Le temps de simulation du lecteur déduit la collecte. Le pic mémoire est le peak working set relevé via Windows pendant l’exécution. Le tableau exprime les deux colonnes doubles dans l’ordre **0,1 j / 1 j**.

| Scénario | Q-RHO | Pas | Bruts | Publications | Lecteur (ms) | Pic mémoire (Mio) | Réponse runner (octets) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur | 0,01 | 190 289 | 170 555 | 1 724 200 | 144 / 143 | 115,7 / 78,2 | 11 885 573 / 1 393 855 |
| Pur | 0,001 | 209 961 | 189 031 | 2 123 948 | 177 / 142 | 120,7 / 83,3 | 12 153 059 / 1 420 783 |
| Logistique | 0,01 | 596 441 | 557 842 | 8 978 854 | 445 / 497 | 217,1 / 171,0 | 16 550 994 / 1 860 365 |
| Logistique | 0,001 | 670 161 | 640 809 | 8 980 066 | 596 / 621 | 190,3 / 161,3 | 16 552 142 / 1 860 432 |

Les volumes sont sous 24 Mio. À 0,1 j, la logistique utilise environ 66 % du plafond de réponse native et 90 % du nombre de valeurs de restitution autorisé. Les 670 161 pas logistiques à 0,001 utilisent environ 67 % du budget expérimental. Les publications utilisent 75 % de leur budget. Les temps de collecte, de chargement et de sérialisation figurent dans les mesures par cas. [Métriques brutes](build-graphe-7a-bis/campaign/metrics.json)

Fastify a livré exactement les séries, les chemins, les configurations et les compteurs de pas du runner pour les deux scénarios à 0,001, sur les deux grilles. Les réponses HTTP pèsent 11 452 964 / 1 349 575 octets en pur et 16 550 096 / 1 858 897 en logistique. Les quatre temps TCP sont de 1,05 à 2,00 s. Sans activation serveur, la requête logistique reçoit HTTP 422 `COMPUTATION_LIMIT`. Le rejeu natif sans activation s’arrête au jour 72,269 après 501 274 pas au contrôle de fin de tranche, avec 383 232 bruts et 2 700 941 publications. Un budget `maxSteps` dans le corps reçoit HTTP 400, la requête v2 adressée à v1 dépasse la limite historique du corps et Spatial avec flux à 0,01 j natif dépasse le plafond natif de grille. [Réponses et contrôles TCP](build-graphe-7a-bis/http/) · [Rejet natif sans activation](build-graphe-7a-bis/baseline-budget/stdout.json)

## Non-régression et reproduction

| Vérification | Résultat |
| --- | --- |
| Graphe générique et 6D | 22/22. [Journal](build-graphe-7a-bis/graph-final-tests.log) |
| API Fastify, processus et Guiers local | 59/59, y compris délai, annulation, concurrence et réutilisation du créneau. [Journal](build-graphe-7a-bis/api-staged-tests.log) |
| Lanceur local | Précontrôle réussi avec le runner 7A-BIS. Le témoin antérieur à v2 est rejeté avec `RUNNER_INCOMPATIBLE`. [Journal](build-graphe-7a-bis/preflight.log) |
| Runner historique | 88/91. Les trois écarts historiques de 7A se reproduisent avec les mêmes compteurs, 9/14 sur `hierarchy-sum` et `hierarchy-nested`, 7/10 sur l’oracle. [7A-BIS](build-graphe-7a-bis/runner-historical.log) · [Témoin 7A](build-graphe-7a-guiers-native/historical-isolated-new.log) |
| API TCP historique | 9/10. L’oracle compte encore 7 appels sur 10. [7A-BIS](build-graphe-7a-bis/tcp-tests.log) · [Témoin 7A](build-graphe-7a-guiers-native/tcp-final.log) |

En Release x64, compiler `irritator-runner` et la cible indépendante `guiers-probe` via CMake avec une archive moteur appariée. Préparer une sortie neuve pour chaque commande. Pour Fastify, compiler `web/apps/api/tsconfig.json` dans une arborescence locale de test avec ses dépendances Node. Les chemins ci-dessous désignent le module `apps/api/src/app.js` généré, la racine des preuves 7A et le répertoire extrait contenant les deux CSV BDF.

```powershell
python scripts/guiers/run_experiment_7a_bis.py $runner $csvDir "$prior/data" "$proof/campaign"
python scripts/guiers/probe_experiment_7a_bis.py $probe $prior "$proof/campaign" "$proof/pieces-final" pieces
python scripts/guiers/probe_experiment_7a_bis.py $probe $prior "$proof/campaign" "$proof/parity-final" parity
python scripts/guiers/probe_experiment_7a_bis.py $probe $prior "$proof/campaign" "$proof/flux-final" flux
node scripts/guiers/verify_experiment_7a_bis_http.mjs $runner $apiModule "$proof/campaign" "$proof/http"
```

Les deux références d’entrée Q-RHO 0,001 et leurs sorties natives figurent dans les dossiers ci-dessous. Chaque dossier contient le projet PIRT, le composant racine, le registre qualifié et la table de chemins. Les GeoJSON et les identifiants historiques et canoniques sont dans `campaign/geography`. Toutes les preuves sont locales sous `build-graphe-7a-bis/`. `HEAD` est au commit de référence. [Diffusion pure](build-graphe-7a-bis/campaign/pure-qrho-0.001/) · [Logistique](build-graphe-7a-bis/campaign/logistic-qrho-0.001/) · [Métadonnées géographiques](build-graphe-7a-bis/campaign/geography/)
