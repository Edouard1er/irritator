# Irritator · Expérience 7A-TER · Replanification QSS3 et observation continue

Recette locale du 2 décembre 2026 sur la branche `diffusion`, au commit `0359c4dcafc6a31ff52a370ed9525f783f50555e`.

**La logistique du lac de Guiers satisfait les critères scientifiques de 7A-BIS dans le banc isolé associant le candidat QSS-7 v2 et la lecture native de biomasse après stabilisation.** À 100 jours et Q-RHO 0,001 kg/km², l’erreur locale maximale aux dates BDF passe de **1,04015 à 0,04035 kg/km²**. L’écart maximal entre la densité quantifiée et la biomasse continue divisée par la surface passe de **1,09250 à 0,00100 kg/km²** sur la grille à 0,1 jour. Le patch du moteur attend validation. La diffusion pure conserve sa qualification cartographique sur le moteur de référence. [Mesures](build-graphe-7a-ter/science-final.json) · [Patch isolé](build-graphe-7a-ter/candidate-v2/qss7.patch)

Les deux scénarios gardent les 449 cellules, les 679 interfaces, les surfaces, les équations et les paramètres audités. Le banc réutilise les requêtes Spatial, les exports et les 101 dates journalières BDF de 7A-BIS. Les preuves nouvelles sont sous `build-graphe-7a-ter/`. La branche, l’index et les sources de production sont préservés. [Recette 7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) · [Recette 7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) · [Entrées et preuves réutilisées](build-graphe-7a-bis/)

## OBS-7 · Mécanismes et expérience minimale

| Source | Contenu et instant de validité |
| --- | --- |
| État continu de QSS3 | `X + uΔ + μΔ²/2 + puΔ³/3`, avec `Δ = t − physical_origin`. Une nouvelle dérivée change les coefficients après le sac qui la porte. |
| Représentation quantifiée | `q + mqΔ + pqΔ²`. La sortie physique `y0` livre les coefficients du nouveau quantifié. Le gain de densité les multiplie par `1/A`. |
| Brut passif | `make_transition` évalue avant la transition. Le brut contient date, valeur, pente et courbure. Sa valeur est une évaluation cubique ponctuelle. Son format ne contient aucun coefficient cubique. `variable_observer` souscrit à cet observateur et initialise le pas du resampler. |
| Resampler historique | À date égale, le dernier brut reçu remplace le brut en attente. Sur l’intervalle suivant, QSS3 évalue le Taylor quadratique du brut retenu à gauche. Un point exactement sur la grille peut encore être interpolé depuis le brut de l’intervalle précédent à sa fermeture. Le scellement d’horizon et la déduplication suivent leurs règles propres. |
| Réponse native | `state_observer` émet `[ticket, propriétaire, 0]`. QSS3 acquiert `X(t)` après le sac physique de la transition, puis publie `[X(t), ticket, propriétaire]` sur `y1` au drainage de sa réponse. Des sacs ultérieurs à cette même date peuvent encore changer l’état. |

Les couplages de requête et de réponse sont matérialisés avant l’initialisation à partir de la liaison déclarative sur `y0`. Le protocole corrèle les réponses par propriétaire et ticket. Le drainage ne remplace pas le `sigma` physique sauvegardé. Les rapports 8P et 8P bis décrivent le blocage historique de l’accès direct puis l’implémentation du protocole. [Intégrateur](lib/include/irritator/core.hpp#L3405) · [Resampler](lib/src/observer.cpp) · [Abonnements](lib/src/variable-observer.cpp) · [Protocole QSS](lib/include/irritator/qss-probe.hpp) · [Corrélation](lib/src/state-observer-protocol.hpp) · [Couplages](lib/src/observer-couplings.hpp) · [8P](reports/state-observer-pdevs-conformity-8P.md) · [8P bis](reports/state-observer-pdevs-conformity-8P-bis.md) · [Sonde 7A-BIS](web/engine/runner/guiers-probe.hpp)

### Témoin indépendant

Le banc natif démarre avec `X=4`, `dQ=1000` et une dérivée `[1,2,3]`. Trois sacs de dérivée successifs à `t=1` portent `[2,4,6]`, `[4,8,12]` et `[8,16,24]`. La valeur continue au point de jonction vaut 7. Les bruts successifs à cette date enregistrent `(X,u,μ) = (7,6,8), (7,2,4), (7,4,8)`. Le dernier brut précède donc le dernier changement de dérivée. [Banc C++](build-graphe-7a-ter/minimal.cpp) · [Trace hexadécimale](build-graphe-7a-ter/minimal-second.log)

| Diagnostic à 1,5 j | Valeur |
| --- | ---: |
| Taylor du dernier brut, effectivement publié | 10 |
| Taylor du jet continu après la dernière transition | 13 |
| Cubique actif `7 + 8Δ + 8Δ² + 8Δ³` et réponse du port | 14 |

Le choix du brut explique 3 unités et l’omission du terme cubique explique 1 unité supplémentaire. Les lectures à 0,5, 1, 1,25, 1,5 et 2 j renvoient 4,875, 7, 9,625, 14 et 31 sur la variante sans reset. La variante avec reset reçoit deux requêtes à 1 j dont les captures encadrent le reset. Le port répond 7 puis 8, avec deux tickets distincts. Les états et échéances physiques ainsi que les sorties `y0` concordent avec les témoins sans lecture. Les six demandes ajoutent dix transitions de l’intégrateur, deux se superposant à des transitions physiques. Le nombre d’appels au coordinateur, clôture comprise, passe de 7 à 34 sans reset et de 11 à 34 avec reset. [Micro-étapes, bruts et réponses](build-graphe-7a-ter/minimal-second.log)

### C0083 à Q-RHO 0,001

À `0x1.47ae147ae1184p-11` j, l’intégrateur émet au pas 29, le gain de densité au pas 30 et le retour de `E0121` au pas 40. Les sacs de dérivée atteignent l’intégrateur aux pas 32, 33, 36 et 43 à la même date. Le brut retenu avant le pas 43 contient `μ = −4,03446 × 10⁻⁴ kg/j²`. Après le sac 43, le jet actif a `μ = +4,08747 × 10⁻⁷ kg/j²` et `pu ≈ 8,304 × 10⁻⁸ kg/j³`. L’échéance suivante vaut 0,14296139 j. À 0,1 j, le port restitue **8,581713567 × 10⁻⁵ kg**, contre **8,379791180 × 10⁻⁵ kg** dans l’historique. L’écart de biomasse représente 0,47436 kg/km² après division par la surface. Le Taylor du dernier brut explique l’essentiel de l’erreur dans cette cellule. [Sacs et états binaires](build-graphe-7a-ter/opening-logistic-0.1.hex.txt) · [Bruts, publications et messages de 7A-BIS](build-graphe-7a-bis/pieces-final/logistic-qrho-0.001/stdout.json)

### Convention de la campagne

À chaque date explicite `t`, la sonde laisse le coordinateur vider les sacs physiques jusqu’à `next_time() > t`. Entre deux événements, elle place l’horloge à la date demandée dans l’intervalle libre. Une constante envoie alors la lecture aux 449 `state_observer`. La biomasse provient des réponses. La densité est la valeur au même instant du gain natif de QSS3, évaluée côté C++ à partir de son état quantifié. La borne exclusive du banc est `nextafter(100,+∞)` pour permettre le drainage du jour 100. Aucun événement physique des rejeux n’est dû exactement à cette borne journalière. [Banc d’observation](build-graphe-7a-ter/grid.hpp)

Chaque réponse de biomasse égale bit à bit l’évaluation ponctuelle native `observation()` après fermeture. Avec et sans lectures sur le même moteur, les empreintes ordonnées des transitions physiques, des messages et des onze champs physiques de QSS3 sont identiques. Le banc vérifie également ces champs et l’échéance de chacun des 449 intégrateurs avant et après chaque lecture. Aucun message physique n’est émis pendant le drainage. Les 90 698 valeurs Spatial communes aux deux grilles concordent pour chaque moteur. [Empreintes, compteurs et comparaisons](build-graphe-7a-ter/science-final.json)

## QSS-7 · Reproduction exacte de C0132

Le flux `E0194/reverse` émet au pas 1186, la somme au pas 1188, puis la dérivée au pas 1189. À ce dernier pas, `B` reçoit exactement un message sur `x0` et aucun reset ou probe. La date du sac précède de quatre ULP l’échéance précédente. La transition locale est donc externe et l’intégrateur n’émet aucun `y0`. Le banc indépendant amorce l’état du tableau puis un gain natif unitaire route le triplet exact à la date du sac. Il retrouve tous les champs de sortie à l’identique. [Sacs et chronologie](build-graphe-7a-ter/opening-logistic-0.1.hex.txt) · [Chronologie amont 7A-BIS](build-graphe-7a-bis/pieces-final/summary.json) · [Fixture binaire](build-graphe-7a-ter/c0132.hpp) · [Rejeu C++](build-graphe-7a-ter/roots.cpp)

| Champ binary64 hexadécimal | Avant pas 1189 | Après pas 1189 |
| --- | --- | --- |
| `X` | `0x1.40f2d3caf2a35p-4` | `0x1.410342878ed8bp-4` |
| `q` | `0x1.40f2d3caf2a35p-4` | `0x1.40f2d3caf2a35p-4` |
| `u` | `0x1.e7d77f5d70cf4p-8` | `0x1.e8486edf61961p-8` |
| `mu` | `0x0p+0` | `0x1.a32bb42473b91p-9` |
| `pu` | `0x0p+0` | `0x1.18a45c86b65a2p-13` |
| `mq` | `0x0p+0` | `0x0p+0` |
| `pq` | `0x0p+0` | `0x0p+0` |
| `dQ` | `0x1.06ebc9c356210p-16` | `0x1.06ebc9c356210p-16` |
| `sigma` | `0x1.13f0e8d344724p-9` | `+inf` |
| `physical_origin` | `0x0p+0` | `0x1.13f0e8d344720p-9` |
| `physical_deadline` et `model.tn` | `0x1.13f0e8d344724p-9` | `+inf` |

### Chemin de calcul dans `external()`

Le moteur décale `X`, `q` et `mq` jusqu’au sac puis forme `(pu/3)s³ + (μ/2−pq)s² + (u−mq)s + (X−q∓dQ) = 0`. Les trois premiers coefficients valent environ `4,4606850 × 10⁻⁵`, `1,5990094 × 10⁻³` et `7,4506064 × 10⁻³`. Les constantes sont `−1,7889335846010823 × 10⁻¹⁸ kg` et `+3,134263126963922 × 10⁻⁵ kg`. Le rejeu C++ respecte la normalisation `a=3a₀/pu`, `b=3b₀/pu`, `c=3c₀/pu` et l’incrément `c += 6dQ/pu` de la seconde équation. Un calcul indépendant à 340 bits en virgule fixe reçoit les mêmes états binary64, sépare les intervalles monotones par les racines de la dérivée, puis résout chaque crochet par dichotomie. Cette référence qualifie uniquement les racines. [Trace des opérations en double](build-graphe-7a-ter/roots-reference.hex.txt) · [Six racines et résidus](build-graphe-7a-ter/roots-340bit.json) · [Calcul indépendant](build-graphe-7a-ter/roots-reference.mjs)

| Frontière | Discriminant intermédiaire `i2` | Racines MSVC dans l’ordre `y1,y2,y3` (j) | Racine maximale à 340 bits (j) | Résidu physique de `y1` (kg) |
| --- | ---: | --- | ---: | ---: |
| `+dQ` | −159 350,36 | `−2⁻⁴⁸, −30,3418385554, −5,5048839580` | **+2,401057693572157585 × 10⁻¹⁶** | −2,826 × 10⁻¹⁷ |
| `−dQ` | −158 852,68 | `−0,00421052654, −30,3427708733, −5,4997411135` | −0,00421052653963436 | −8,440 × 10⁻¹⁸ |

Les deux discriminants négatifs mènent à la branche trigonométrique, où `y1` est la plus grande racine. La soustraction finale de `a/3` donne `−2⁻⁴⁸` pour la petite racine positive avec la bibliothèque mathématique du rejeu MSVC. Le recalcul 7A-BIS obtenait zéro. Ici, les deux tests `y1 < 0` renvoient l’infini et la comparaison entre frontières conserve cette valeur. Le garde `abs(X−q)>dQ` est faux. `physical_schedule` ajoute donc une durée infinie et l’ordonnanceur retire l’intégrateur du tas. Une racine exactement nulle passerait le test du chemin trigonométrique et serait programmée à la date courante. Le signe effectivement calculé explique la perte d’échéance. [Trace C++](build-graphe-7a-ter/roots-reference.hex.txt)

### Corrections expérimentales et progression

La v1 restaure le franchissement de C0132 dans la branche trigonométrique. Le rejeu trouve `sigma=0x1.14d2b7003adf6p-52` et l’échéance absolue `0x1.13f0e8d34494ap-9`. Le coordinateur consomme cette échéance, émet une fois, pose `q=X` et programme un rendez-vous ultérieur. La durée représente environ 554 ULP de la date. Un témoin plus petit, de durée `2⁻⁶³` j, disparaît à l’addition flottante et `physical_schedule` avance à l’ULP suivante via `std::nextafter`. Le témoin de durée strictement nulle garde la date courante. [Rejeu v1](build-graphe-7a-ter/roots-candidate.hex.txt) · [Rejeu v2](build-graphe-7a-ter/roots-candidate-v2.hex.txt)

La v1 laisse un écart dynamique de 0,16155 kg/km² dans C0234 au jour 0,1, y compris avec l’oracle ponctuel de biomasse. Au pas 252, `i2≈304790,70` est positif. Dans le diagnostic en double, Cardano forme `i1−sqrt(i2)` à partir de deux quantités proches et livre environ `−3,00 × 10⁻¹³` j pour la frontière supérieure. Le rapport local `−c/b` donne environ `+3,80 × 10⁻¹⁶` j. L’intégrateur perd son échéance et le gain reste à 20 kg/km² jusqu’à environ 0,12775 j dans la v1. La v2 programme `0,0006250000000003789` j puis émet au pas 536 à cette date. [Entrée de C0234](build-graphe-7a-ter/c0234-opening.json) · [Trace v1](build-graphe-7a-ter/c0234-candidate.json) · [Échéance et émission v2](build-graphe-7a-ter/c0234-v2-opening.json)

La v2 conserve d’abord la sélection historique. Elle intervient pour un résultat infini du calcul cubique et un état strictement intérieur au quantum. Elle reforme le terme constant de chaque frontière directement à partir de `X−q`. Pour une cubique monique vérifiant `a≥0, b>0, c<0`, la fonction croît strictement sur le demi-axe positif et possède un unique franchissement encadré entre 0 et `−c/b`. La sonde vérifie le signe de la borne haute par un Horner utilisant `fma`, l’avance d’une ULP si nécessaire et resserre le crochet par dichotomie bornée. Elle garde le plus petit résultat admissible. Cette stratégie est limitée aux coefficients finis et à une borne normale et finie. Elle conserve les échéances existantes, les contacts exacts et les autres branches. [Patch séparé, applicabilité vérifiée sans application](build-graphe-7a-ter/candidate-v2/qss7.patch)

Le rejeu v2 atteint 100 jours en 669 931 pas du lecteur avec la collecte historique. La sonde compte 669 930 micro-étapes physiques. Le plus long groupe à date constante compte 227 micro-étapes, comme en référence. Des gardes bornent le nombre de pas total et par date dans les sondes. Ces résultats couvrent le cas monotone de récupération et le scénario testé. Les tangences, autres familles de racines, coefficients extrêmes, très grandes dates et différences entre bibliothèques mathématiques restent en dehors de cette qualification. [Traces et compteurs](build-graphe-7a-ter/science-final.json)

## Campagne scientifique

Les erreurs BDF utilisent les dates journalières communes. Le tableau donne des maxima absolus. La cohérence est mesurée à 0,1 j. Les seuils 7A-BIS sont de 0,10 kg/km² pour l’erreur locale et la cohérence, de 0,01 kg/km² pour le pic RMS pondéré et de 0,10 kg pour l’erreur de biomasse. La logistique exige une masse croissante sous la capacité et un écart journalier relatif ≤ 10⁻⁴. Le pur exige une dérive ≤ 10⁻⁶ de la masse initiale. Les deux cas exigent des échantillons finis et non négatifs et l’égalité des grilles. [Diagnostics par cas](build-graphe-7a-ter/science-final.json)

| Logistique, 100 j | Erreur max. ρ kg/km² | Pic RMS pondéré kg/km² | Erreur max. B kg | Cohérence max. kg/km² | Écart relatif max. du bilan |
| --- | ---: | ---: | ---: | ---: | ---: |
| Référence et resampler historique | 1,04015 | 0,0088240 | 0,055635 | 1,09250 | 6,051 × 10⁻⁵ |
| Référence et port natif fermé | 1,04015 | 0,0088240 | 0,055601 | 1,66680 | 6,028 × 10⁻⁵ |
| Candidat v1 et resampler historique | 0,05776 | 0,0054098 | 0,055635 | 0,47388 | 5,939 × 10⁻⁵ |
| Candidat v2 et resampler historique | 0,04035 | 0,0042868 | 0,035282 | 0,47388 | 4,775 × 10⁻⁵ |
| Candidat v2 et port natif fermé | **0,04035** | **0,0042868** | **0,035284** | **0,00100** | **4,730 × 10⁻⁵** |

Le port seul corrige C0083 et rend visible la totalité de l’écart dynamique de C0132. Remplacer uniquement la biomasse historique par la réponse native donne le même maximum d’incohérence. Le candidat v2 avec collecte historique satisfait le seuil BDF et conserve l’écart de restitution de C0083 à 0,1 j. L’oracle ponctuel v2 confirme que la cohérence physique respecte le seuil. La combinaison a été exécutée après ces contrôles séparés. Au jour 2, C0132 passe de 5 à 6,040185918 kg/km² pour une référence BDF de 6,040148514 kg/km². La plus grande erreur journalière de la combinaison est à C0274 au jour 6. La plus grande erreur de biomasse est à C0278 au même jour. [Essais séparés](build-graphe-7a-ter/science-v2-separate.json) · [Combinaison](build-graphe-7a-ter/science-final.json)

La combinaison termine à **22 004,219453 kg** face à **22 004,232502 kg** en BDF. La masse croît sur les deux grilles et reste sous la capacité de 22 012,220797 kg. Le contrôle d’extrema couvre 495 168 segments de biomasse et 144 421 segments du gain, avec zéro segment négatif. Le minimum continu de biomasse est 8,513399292 × 10⁻⁵ kg. La densité vaut zéro avant propagation de certaines entrées initiales. Les 898 898 valeurs fines et les 90 698 valeurs journalières sont finies et non négatives. À 1 j, la cohérence maximale combinée vaut 0,000999982 kg/km². La diffusion pure reste identique à 7A-BIS pour la référence et la v2 avec collecte historique, avec 209 961 pas, une erreur de densité maximale de 0,001670 kg/km² et une dérive maximale de masse de 0,001775 kg. [Extrema, grilles et bilan](build-graphe-7a-ter/science-final.json)

### Coût des 449 lectures

| Banc logistique 100 j | 0,1 j | 1 j |
| --- | ---: | ---: |
| Réponses de biomasse | 449 449 | 45 349 |
| Micro-étapes globales ajoutées | 5 005 | 505 |
| Transitions de contrôle supplémentaires des intégrateurs | 898 898 | 90 698 |
| Transitions supplémentaires de tous les atomes, référence | 2 772 730 | 344 530 |
| Transitions supplémentaires de tous les atomes, v2 | 2 772 684 | 344 484 |
| Temps de drainage des demandes, référence / v2 | 522 / 479 ms | 83 / 91 ms |
| Pic mémoire de la sonde port, référence / v2 | 77,5 / 82,8 Mio | 37,1 / 37,5 Mio |
| Pic mémoire du runner à collecte historique, référence / v2 | 208,0 / 208,6 Mio | 167,6 / 165,0 Mio |
| Taille JSON collecte historique v2 / sonde combinée v2 | 16 553 603 / 16 390 402 o | 1 860 606 / 1 696 989 o |

La préparation du graphe de lecture prend environ 0,86 à 0,96 s, matérialisation des liaisons comprise. La sonde avec le port prend environ 2,8 à 3,7 s de bout en bout lors de ces exécutions ponctuelles, transfert et sérialisation inclus. Le runner v2 avec resampler garde les plafonds 7A-BIS, avec 640 487 bruts et 8 980 898 publications. Les pics mesurent le working set Windows. Le runner et la sonde effectuent des collectes et des traçages différents. Les mesures établissent le coût sur ce graphe et montrent le surcoût plus faible à 1 j. Le coût du candidat sous Fastify et en concurrence reste à mesurer. [Sonde](build-graphe-7a-ter/science-final.json) · [Runner](build-graphe-7a-ter/bench-legacy/metrics.json)

## Non-régression, IO-7 et livraison

| Vérification | Résultat |
| --- | --- |
| Témoins minimaux | Observation et reset réussis. C0132 reproduit, échéance récupérée puis consommée en v1 et v2. |
| QSS natif v2 et référence actuelle | 17 tests, 475 assertions réussies dans chaque build Release recompilé. |
| Protocole PDEVS | 12/13 sur chacun des deux builds actuels. La comparaison au moteur 8P figé échoue aussi sur la référence actuelle, dès des cas QSS1 avec reset. Le pilote recompilé contre les deux moteurs actuels donne des traces identiques bit à bit sur les 36 cas avec et sans sondes. Les cinq tests ciblés du protocole réussissent. |
| Graphe générique et 6D | 22/22 pour la référence et pour le candidat v2, avec les comparaisons analytiques à deux et cinq cellules. |
| Runner historique | 88/91 sur la référence et la v2. Mêmes écarts sur `hierarchy-sum`, `hierarchy-nested` (9/14) et l’oracle (7/10). |
| Géographie | Pur et logistique rejoués sur deux grilles. La référence et 7A-BIS concordent sur 989 596 valeurs pour chaque scénario. Le pur v2 conserve cette égalité. |

[QSS et protocole actuels de référence](build-graphe-7a-ter/reference-matched-native-tests.log) · [QSS et protocole candidat](build-graphe-7a-ter/candidate-v2-native-tests.log) · [Différentiel apparié](build-graphe-7a-ter/matched-differential.log) · [Graphe et 6D de référence](build-graphe-7a-ter/reference-graphs.log) · [Graphe et 6D candidat](build-graphe-7a-ter/candidate-v2-graphs.log) · [Runner historique de référence](build-graphe-7a-ter/reference-historical-91.log) · [Runner historique candidat](build-graphe-7a-ter/candidate-v2-historical-91.log)

**IO-7.** Les contrôles 7A-BIS expliquent la divergence de parité par la lecture des derniers bits et la réhydratation dans le runner. Les PIRT courts changent de 1 ULP pour 41 surfaces, 35 biomasses initiales, 35 conductances et 34 gains de densité. Les PIRT surfaciques longs présentent aussi 39 quanta différents selon la lecture. 7A-TER tient ce facteur constant en réhydratant les valeurs exactes du JSON. La lecture PIRT pleine précision, la recette API et l’intégration cartographique logistique dans le moteur de production restent des travaux distincts. [Preuves IO-7 de 7A-BIS](build-graphe-7a-bis/parity-final/)

**Reproduction.** Les preuves sont MSVC x64 Release, `real=double`, Windows. Le banc d’ouverture est une copie locale de la sonde 7A-BIS augmentée du journal hexadécimal. Les deux variantes ont été compilées dans des copies des en-têtes avec recompilation de `simulation.cpp` et remplacement de cet objet dans une copie de l’archive Release. Le patch v2 et ses tests sont prêts pour revue avant toute modification de `lib/`. [Construction des sondes](build-graphe-7a-ter/build-grid.cmd) · [Construction v2](build-graphe-7a-ter/roots-v2-build.cmd) · [Rejeu des requêtes](build-graphe-7a-ter/run.mjs) · [Calcul des critères](build-graphe-7a-ter/science.mjs)

Pour refaire la campagne, copier les sources et scripts de preuve dans un nouveau sous-répertoire de la racine, en gardant les chemins de 7A-BIS. Les scripts de capture utilisent de nouveaux fichiers de sortie. Le bloc suivant rejoue la référence, le correctif avec la collecte historique et la combinaison pour les deux grilles, après construction des binaires.

```powershell
foreach ($dt in @('0.1', '1')) {
    node run.mjs legacy logistic $dt ../build-graphe-7a-bis/runner/irritator-runner.exe
    node run.mjs direct logistic $dt ./guiers-ter-grid.exe
    node run.mjs filtered-port logistic $dt ./guiers-ter-grid.exe
    node run.mjs candidate-v2-legacy logistic $dt ./candidate-v2/irritator-runner.exe
    node run.mjs candidate-v2-direct logistic $dt ./guiers-candidate-v2-grid.exe
    node run.mjs candidate-v2-port logistic $dt ./guiers-candidate-v2-grid.exe
}
node science.mjs science-rejeu.json
```
