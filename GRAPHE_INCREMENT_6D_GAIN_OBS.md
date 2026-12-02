# Irritator · Expérience 6D-GAIN-OBS

## Conclusion

**Irritator Web peut utiliser cette architecture 6D avec la bibliothèque native actuelle.** En sélectionnant les trois sorties des gains terminaux à la place des observations directes de `growth`, `derivative` et `flux`, on reproduit les **1 066 164 valeurs numériques** du build corrigé de 6D-OBS-FIX sur la grille à 0,1 j. Vingt zéros de `reverse` diffèrent par leur signe dans les exports JSON historiques. Les huit trajectoires de biomasse et les triplets des messages physiques sont identiques au témoin `graph-6d-gain`. La recette a été exécutée dans une sonde autonome avec le collecteur 6D existant. Une intégration Web ultérieure devra sélectionner les nouveaux chemins de sortie. La production est restée en l’état.

## Registre natif et chargement

Les nouveaux projets `WeightedPure.pirt` et `Weighted.pirt` chargent `Graph.irt` dans le dossier `graph-6d-gain-observation` du registre `user`, déclaré sur le dossier expérimental `components`. Les 21 références de composants pointent vers ce registre. Les 271 couplages physiques développés sont identiques à ceux de `graph-6d-gain`. Le nouveau graphe ajoute exclusivement les 29 couplages terminaux énumérés ci-dessous. La sonde a contrôlé leur destination, l’absence de connexion sortante et la valeur effective `k = 1`. Les 82 abonnements historiques et les 29 nouveaux abonnements sont déclarés dans chacun des deux projets. [Registre et audit](docs/graphe-6d/gain-observation/registry/audit.json) · [Projet de diffusion pure](docs/graphe-6d/gain-observation/registry/WeightedPure.pirt) · [Projet logistique](docs/graphe-6d/gain-observation/registry/Weighted.pirt)

| Composant | Gains ajoutés | Observations directes conservées pour la comparaison |
| --- | --- | --- |
| 8 cellules | `growth → obs_growth`, `derivative → obs_derivative` pour chaque cellule | `B`, `density`, `K`, `degree`, `diffusion`, `growth`, `derivative` |
| 13 arêtes | `flux → obs_flux` pour chaque arête | `flux`, `reverse` |

Les 53 paramètres configurés par projet ont été vérifiés dans les PIRT et relus après `project::simulation_init()`. Les surfaces de C0 à C7 valent `[1, 2, 1,5, 0,8, 2,5, 3, 1,2, 2]` km². Chaque `density` reste un `qss3_gain` avec `k = 1/A`. Les treize conductances, les biomasses initiales `[140, 0, 0, 0, 0, 0, 0, 0]` kg et la capacité surfacique de 100 kg/km² concordent avec les données DOP853. Les projets s’exécutent à `r = 0` jusqu’à 1 000 j et à `r = 0,1 j⁻¹` jusqu’à 300 j. Pour les deux, le quantum vaut 0,001 kg et le resampler 0,01 j. Le collecteur emploie la grille à 0,1 j du runner, conserve la dernière publication alignée à ±10⁻⁶ j et prolonge la dernière valeur publiée pour remplir les points dédupliqués. [Sonde](docs/graphe-6d/gain-observation/probe.cpp) · [Jeu DOP853](web/apps/frontend/public/graphe/experience6d.json)

## Essais analytiques

La sonde a exécuté trois réseaux simples avec un `qss3_multiplier`, un `qss3_sum_2` et un `qss3_wsum_2` de poids 2 et −3. Dans chaque réseau les deux sources envoient simultanément des constantes à 0 j, des affines à 1 j et des quadratiques à 2 j. À 2,5 j, une seule source change de pente et la deuxième entrée est translatée depuis son ancrage à 2 j. La clôture intervient à 2,75 j, avant le prochain événement à 3 j. Une écoute native rend le port terminal visible dans ces seuls essais pour comparer les triplets émis. [Sonde analytique](docs/graphe-6d/gain-observation/minimal.hpp) · [Trace complète](build-graphe-6d-gain-observation/results/minimal.csv)

Les 24 triplets émis, soit quatre par source et quatre par gain sur trois réseaux, concordent avec les coefficients calculés analytiquement. Pour un message `(v,s,q)`, le brut du gain à l’âge `e` restitue `(v+s·e+q·e², s+2q·e, 2q)`. Le resampler divise la courbure brute par deux pour reconstruire le coefficient quadratique. Les 69 valeurs rééchantillonnées testées sur la grille analytique de 0,125 j concordent avec les polynômes attendus, en tenant compte du côté choisi à une discontinuité.

| Source | Message source et gain à 2 j | Brut stabilisé du gain à 2 j | Valeur publiée à 2,125 j, direct / gain | Valeur finale à 2,75 j, direct / gain |
| --- | --- | --- | --- | --- |
| `qss3_multiplier` | `(6, 5, 9)` | `(6, 5, 18)` | 6,6640625 / **6,765625** | 15,0703125 / **15,703125** |
| `qss3_sum_2` | `(5, 3, 5)` | `(5, 3, 10)` | 5 / **5,453125** | 8 / **8,25** |
| `qss3_wsum_2` | `(0, 11, −5)` | `(0, 11, −10)` | 1,3359375 / **1,296875** | 2,03125 / **1,8125** |

À une date intérieure exactement sur la grille native, QSS3 évalue le polynôme du segment gauche. À 2 j, le gain après le multiplicateur publie donc 5, tandis que le dernier brut de la date vaut 6. À 2,5 j, ces deux valeurs sont respectivement 10,75 et 13,5. La finalisation utilise le dernier brut à l’horizon, sous réserve de déduplication. Les trois derniers points ont bien été publiés à 2,75 j. Cette convention est celle du resampler existant et s’applique aussi aux gains terminaux.

## Fidélité des observations sur les projets complets

Les 29 gains ajoutés ont été vérifiés individuellement à partir des trois coefficients réellement transmis par leur modèle source. Les 37 gains observés directement (`density`, `degree`, `diffusion`, `reverse`) ont subi le même contrôle à partir du message reçu et du gain configuré. Les comparaisons couvrent les derniers bruts de chaque date, les dates réelles de publication native et la grille commune. La pente et la courbure des 29 gains terminaux correspondent exactement à celles du polynôme attendu pour tous les bruts stabilisés. L’écart maximal sur la valeur brute est inférieur à 1,7 × 10⁻²⁰ kg/j. Les deux scénarios ne présentent aucune publication exactement à la date d’un changement de segment d’un gain observé, hors démarrage et clôture. L’écart plus grand à 0,1 j s’explique par l’alignement des dates accumulées du resampler sur celles de la grille commune. [Contrôles par chemin, compteurs et dates](build-graphe-6d-gain-observation/results/diagnostics.json)

| Gain terminal | Publications vérifiées pur / logistique | Écart maximal à la date de publication (kg/j), pur / logistique | Écart maximal au temps de la grille commune (kg/j), pur / logistique |
| --- | ---: | ---: | ---: |
| `obs_growth` | 8 / 239 945 | 0 / 8,88 × 10⁻¹⁶ | 0 / 4,12 × 10⁻¹³ |
| `obs_derivative` | 800 012 / 240 012 | 3,55 × 10⁻¹⁵ / 3,55 × 10⁻¹⁵ | 4,36 × 10⁻¹³ / 4,67 × 10⁻¹³ |
| `obs_flux` | 1 300 012 / 390 012 | 1,78 × 10⁻¹⁵ / 1,78 × 10⁻¹⁵ | 1,30 × 10⁻¹³ / 9,91 × 10⁻¹⁴ |

Sur la grille commune, le maximum de l’écart observation directe − gain terminal est de **0 / 0,028423438** kg/j pour la croissance, **0,468681470 / 0,654451086** kg/j pour la dérivée et **0,003452070 / 0,002886807** kg/j pour le flux. Dans la variante complète, les 82 séries directes sont identiques à celles du témoin gain, y compris les séries directes dont les défauts sont reproduits par le témoin.

## Validation numérique et références

Les références division, inverse et gain proviennent des deux exécutions archivées de 6D-INVERSE pour chaque architecture. Le témoin gain a été réexécuté et reproduit exactement ses 82 séries. Les 82 sorties de 6D-OBS-FIX proviennent du JSON archivé du build candidat. Les résidus ci-dessous sont les maxima absolus calculés, sans seuil hérité de ce build. [6D-OBS](GRAPHE_INCREMENT_6D_OBS.md) · [6D-OBS-FIX](GRAPHE_INCREMENT_6D_OBS_FIX.md) · [6D-INVERSE](GRAPHE_INCREMENT_6D_INVERSE.md)

| Scénario | Architecture | `density − B/A` (kg/km²) | `flux + reverse` (kg/j) | `derivative − growth − diffusion` (kg/j) |
| --- | --- | ---: | ---: | ---: |
| Pur | Division | 3,242175574 | 0,003452070 | 0,468681470 |
| Pur | Inverse | 0,046408560 | 0,003452070 | 0,468681470 |
| Pur | Gain, sorties directes | 0,001306394 | 0,003452070 | 0,468681470 |
| Pur | Gains terminaux et 6D-OBS-FIX | 0,001306394 | **0** | **0** |
| Logistique | Division | 7,131590649 | 0,002886807 | 0,659005541 |
| Logistique | Inverse | 0,184276076 | 0,002886807 | 0,659005541 |
| Logistique | Gain, sorties directes | 0,001286963 | 0,002886807 | 0,659005541 |
| Logistique | Gains terminaux et 6D-OBS-FIX | 0,001286963 | **0** | **3,55 × 10⁻¹⁵** |

Le maximum de `density − B/A` est atteint à C3 à 976 j en diffusion pure et à 176,9 j en croissance. La densité est reconstruite à partir du polynôme quantifié émis par l’intégrateur. `B/A` utilise l’état continu de l’intégrateur. En diffusion pure, l’écart maximal à la masse initiale de 140 kg est **0,000957060 kg** à 18,9 j. À 1 000 j la masse vaut 139,9999999999999 kg. À 300 j avec croissance, elle vaut 1 400,000580 kg. La somme des huit diffusions s’annule à l’arrondi près dans les deux scénarios.

| Maximum absolu avec gains terminaux | Unité | Pur | Logistique |
| --- | --- | ---: | ---: |
| Biomasse cellulaire − DOP853 | kg | 0,000853263 | 0,011352959 |
| Masse totale − DOP853 | kg | 0,000957060 | 0,042706631 |
| Densité − DOP853 | kg/km² | 0,001492861 | 0,004771295 |
| `B/A` − densité DOP853 | kg/km² | 0,000733418 | 0,004541184 |
| `obs_flux` ou `reverse` − flux signé DOP853 | kg/j | 0,000179694 | 0,000402066 |
| `obs_growth` − taux DOP853 | kg/j | 0 | 0,008931107 |
| `diffusion` − taux DOP853 | kg/j | 0,000671861 | 0,000765315 |
| `obs_derivative` − taux DOP853 | kg/j | 0,000671861 | 0,008601623 |
| Somme des diffusions cellulaires | kg/j | 4,56 × 10⁻¹⁵ | 4,95 × 10⁻¹⁵ |

Les taux DOP853 sont évalués sur les états de référence avec les paramètres des deux projets. La comparaison aux mêmes états donne des écarts sur la dérivée directe de 0,468844273 et 0,654743418 kg/j. Sur les 82 séries sélectionnées, les résultats des gains terminaux sont numériquement égaux à ceux de 6D-OBS-FIX sur toute la grille, soit 820 082 valeurs en diffusion pure et 246 082 en croissance.

### Changements de signe de E1_3

Le premier changement de sens va du flux négatif au flux positif. L’interpolation linéaire de `obs_flux` donne exactement la même date que celle de `reverse`, dont les valeurs sont opposées sur toute la grille. La racine du polynôme est calculée à partir des triplets émis par `flux`.

| Scénario | Encadrement à 0,1 j | `flux` direct, j | `obs_flux` et `reverse`, j | Polynôme émis, j | DOP853, j |
| --- | --- | ---: | ---: | ---: | ---: |
| Pur | 22,8 à 22,9 j | 22,83632100 | 22,83652981 | 22,83637540 | 22,83935236 |
| Logistique | 16,4 à 16,5 j | 16,47480560 | 16,49136586 | 16,49133404 | 16,49757457 |

Le diagnostic conserve aussi les changements de signe tardifs. Sur la grille, après exclusion des valeurs de module inférieur ou égal à 10⁻⁸ kg/j, `obs_flux` et `reverse` ont les mêmes 728 changements de signe en diffusion pure et 239 en croissance. Après le premier renversement, les suivants commencent entre 262,4 et 262,5 j et entre 104,8 et 104,9 j, autour de l’équilibre, avec des flux de l’ordre de 10⁻⁵ kg/j aux bornes de ces deux intervalles. Dans DOP853, la diffusion pure montre un changement avec ce seuil. La croissance en montre trois, dont deux correspondent à des valeurs voisines de 10⁻⁸ kg/j. Le seuil sert au décompte des signes à proximité de zéro. [Intervalles et valeurs](build-graphe-6d-gain-observation/results/diagnostics.json)

## Non-interférence avec la dynamique

La comparaison utilise les chemins des atomes et les numéros locaux de port, y compris pour les 18 sommes générées par le développement des ports du graphe. Pour chaque micro-étape, elle compare les modèles imminents, les transitions, les messages (trois coefficients et port émetteur) et les livraisons (source, destination, ports et coefficients). Après filtrage des lignes propres aux gains, les micro-étapes vides sont retirées. Les événements physiques, y compris les multiplicités, sont identiques micro-étape par micro-étape. Après la dernière micro-étape de chaque date physique et à l’horizon, les empreintes des états numériques et des échéances des 203 atomes historiques coïncident. Les huit biomasses continues ont aussi été comparées valeur par valeur à ces dates, soit **21 576** valeurs en diffusion pure et **11 456** en croissance. Les **104 016** valeurs observées sur la grille commune sont identiques au témoin gain.

Les gains ajoutent une micro-étape contenant exclusivement des observateurs à chacune des **2 696 / 1 431** dates DEVS. L’ordre interne des atomes historiques change lors de **2 695 / 1 430** dates. Le premier cas survient aux jours 0,00004761905 et 0,00003759398. Dans la quatrième micro-étape physique de cette date, `C0/obs_growth` est imminent. Il inscrit le type `qss3_gain` dans la liste des transitions avant la distribution des messages. Les transitions étant groupées par type dans l’ordre de première insertion, les gains historiques `reverse` de E0_1, E0_2 et E0_3 passent devant les sommes d’entrée de C1, C2 et C3. Ces deux groupes émettent ensuite dans cet ordre à la micro-étape suivante. Irritator collecte les sorties des imminents et constitue les sacs par port avant les transitions. Les sacs physiques et les coefficients restent identiques. Le réordonnancement est présent avec les gains silencieux, avec les 111 abonnements et avec la sélection de 82 sorties. [Moteur DEVS](lib/src/simulation.cpp#L328) · [Ordre des types de transition](lib/include/irritator/core.hpp#L2239) · [Trace du témoin pur](build-graphe-6d-gain-observation/results/baseline-pure.csv) · [Trace complète pure](build-graphe-6d-gain-observation/results/full-pure.csv)

## Performances

La campagne mesure quatre configurations dans des processus Release neufs, neuf fois par scénario. L’ordre des scénarios alterne et celui des configurations tourne à chaque répétition. Le témoin collecte les 82 observations de `graph-6d-gain`. La configuration silencieuse ajoute les atomes et garde les 82 abonnements historiques. La configuration complète collecte les 111 séries. La configuration de remplacement collecte 82 séries en substituant les 29 sorties des gains aux 29 sorties directes correspondantes. Les durées de préparation couvrent le chargement du projet, les abonnements et le raccordement au lecteur. Les durées de simulation couvrent le démarrage du lecteur, les événements, la clôture et la collecte sur la grille. Les traces et la sérialisation des séries sont hors chronométrage. [Mesures individuelles](build-graphe-6d-gain-observation/results/timings.json)

| Scénario | Configuration | Déclarés / développés | Micro-étapes DEVS | Transitions | Messages | Livraisons |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Pur | Témoin | 185 / 203 | 23 277 | 224 712 | 107 686 | 132 580 |
| Pur | Avec les 29 gains | 214 / 232 | 25 973 | 293 962 | 107 686 | 170 584 |
| Logistique | Témoin | 185 / 203 | 12 260 | 109 913 | 52 930 | 64 911 |
| Logistique | Avec les 29 gains | 214 / 232 | 13 691 | 143 851 | 52 930 | 83 697 |

Les gains cumulent **38 004 / 18 786** participations en tant qu’imminents et reçoivent autant de livraisons supplémentaires. Ils effectuent **69 250 / 33 938** transitions externes, internes ou confluentes supplémentaires. Leurs ports de sortie ne sont couplés à aucun destinataire, donc les trois configurations ajoutent zéro message au tableau natif des émissions. Les pas du lecteur comptent en plus un pas de clôture pour chaque exécution.

| Scénario | Configuration | Séries | Bruts | Publications natives | Volume numérique brut et publié (Mo) |
| --- | --- | ---: | ---: | ---: | ---: |
| Pur | Témoin ou gains silencieux | 82 | 152 108 | 5 013 666 | 85,09 |
| Pur | Complète | 111 | 221 416 | 7 113 698 | 120,90 |
| Pur | Remplacement | 82 | 152 108 | 5 800 026 | 97,67 |
| Logistique | Témoin ou gains silencieux | 82 | 74 415 | 1 746 525 | 30,33 |
| Logistique | Complète | 111 | 108 411 | 2 616 494 | 45,33 |
| Logistique | Remplacement | 82 | 74 415 | 1 979 962 | 34,06 |

Le volume est la charge numérique cumulée, à quatre doubles par brut et deux doubles par publication. La grille complète contient 1 110 111 valeurs en diffusion pure et 333 111 en croissance. Les configurations à 82 séries contiennent respectivement 820 082 et 246 082 valeurs.

| Scénario | Configuration | Préparation médiane (ms) | Simulation et collecte médianes (ms) | Min.–max. simulation et collecte (ms) |
| --- | --- | ---: | ---: | ---: |
| Pur | Témoin | 10,22 | 85,12 | 75,03–125,76 |
| Pur | Gains silencieux | 10,49 | 84,10 | 77,12–86,67 |
| Pur | Complète | 10,02 | 118,84 | 103,05–135,79 |
| Pur | Remplacement | 10,28 | 96,93 | 85,36–118,53 |
| Logistique | Témoin | 9,21 | 33,05 | 30,85–51,50 |
| Logistique | Gains silencieux | 6,25 | 33,20 | 30,39–42,49 |
| Logistique | Complète | 6,82 | 47,55 | 43,72–53,56 |
| Logistique | Remplacement | 7,45 | 35,47 | 33,42–42,72 |

Les écarts appariés par répétition isolent les deux coûts. Entre le témoin et les gains silencieux, l’écart médian en simulation et collecte est de −0,90 ms en pur et −0,14 ms en logistique. Les mesures fluctuent de part et d’autre de zéro. Le surcoût des atomes seuls reste sous la résolution pratique de cette campagne. À graphe égal, la collecte parallèle des 29 nouvelles séries ajoute **34,93 ms** et **14,13 ms** en médiane. Le surcoût est positif dans les neuf paires de chaque scénario. La substitution des 29 sorties ajoute **11,81 ms** et **1,91 ms** en médiane par rapport au témoin. Les temps de préparation varient de quelques millisecondes d’une répétition à l’autre.

### Sélection des gains à créer

Les familles qui bénéficient du gain sont la dérivée et le flux dans les deux scénarios, ainsi que la croissance en logistique. En diffusion pure, `r=0` fixe la croissance à zéro et les 80 008 observations directes et terminales sont égales. Pour un projet spécifiquement consacré à la diffusion pure, le gain de croissance est donc superflu. Ses huit instances représentent 5 414 livraisons, 8 117 transitions et 8 133 bruts supplémentaires dans la variante complète, avec seulement huit publications. Ces compteurs donnent le coût observé de la famille dans le graphe complet. Un projet à 21 gains pourrait conserver la croissance directe. Son temps et son éventuelle économie de micro-étapes restent à mesurer. La densité, le degré, la diffusion et `reverse` utilisent déjà des gains natifs, et `B` et `K` disposent de leurs observations directes. La sélection de 82 séries est vérifiée ici sur les deux scénarios. Elle offre les valeurs corrigées avec le même nombre de séries livrées que le témoin.

## Reproduction

Depuis la racine du dépôt, ces commandes créent des sorties dans des chemins nouveaux. La sonde a été compilée avec MSVC 19.52 en Release et liée au témoin natif déjà construit de 6D-OBS-FIX, SHA-256 `36524eb2fd2c49ec44115a66b780136e90b009e226be53483fdc1c166e26d9d4`. Le script de préparation vérifie ce hash et enregistre celui de l’en-tête courant. La branche est `diffusion` à `2630fa79a35563def655bdc8c40cd7db75c375f0`.

```powershell
node docs/graphe-6d/gain-observation/stage.mjs build-graphe-6d-gain-observation/registre-rejoue
cmd /d /c 'docs\graphe-6d\gain-observation\build.cmd "D:\Mes Programmes\Microsoft Visual Studio\2026\VC\Auxiliary\Build\vcvars64.bat" build-graphe-6d-gain-observation\release-rejoue'
node docs/graphe-6d/gain-observation/run.mjs build-graphe-6d-gain-observation/release-rejoue/probe.exe build-graphe-6d-gain-observation/resultats-rejoues build-graphe-6d-gain-observation/registre-rejoue
node docs/graphe-6d/gain-observation/analyze.mjs build-graphe-6d-gain-observation/resultats-rejoues
```

Le lanceur accepte le registre régénéré et utilise par défaut le registre expérimental livré. Le script d’analyse compare les résultats aux archives de 6D-INVERSE et de 6D-OBS-FIX. Les CSV des projets complets conservent le câblage, les paramètres natifs, tous les événements, les bruts, les biomasses continues aux dates stabilisées et les publications de E1_3 autour de l’inversion. Les JSON des exécutions détaillent les grilles, le volume par voie et les écarts aux messages sources. [Traces et diagnostics](build-graphe-6d-gain-observation/results/) · [Campagne](docs/graphe-6d/gain-observation/run.mjs) · [Analyse](docs/graphe-6d/gain-observation/analyze.mjs)
