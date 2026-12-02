# Irritator · Expérience 6D-INVERSE

## Résultat

**Le gain natif `qss3_gain` avec `k = 1/A` reproduit les densités du précédent build expérimental corrigé aux 104 016 points contrôlés, avec la bibliothèque actuelle.** L’association `qss3_inverse` puis `qss3_multiplier` supprime les paliers artificiels de la division, mais ne restitue que la moitié du terme quadratique de la densité. Son écart maximal à `B/A` atteint **0,046409 kg/km²** en diffusion pure et **0,184276 kg/km²** avec croissance, contre **0,001306** et **0,001287 kg/km²** pour le gain. Les deux variantes laissent les défauts d’observation des flux et de la dérivée intacts.

Pour 6D, les surfaces sont fixes et strictement positives. Le gain est la variante à retenir pour une éventuelle intégration de la **densité** dans ces conditions. Les résultats de la composition inverse restent trop éloignés du polynôme réellement émis pour atteindre la même précision. Les six simulations ont atteint leur horizon. Ce rapport qualifie les variantes en isolation sur `diffusion` à `2630fa79a35563def655bdc8c40cd7db75c375f0`. [6D-OBS](GRAPHE_INCREMENT_6D_OBS.md) · [6D-OBS-FIX](GRAPHE_INCREMENT_6D_OBS_FIX.md) · [Diagnostics](build-graphe-6d-inverse/runs/diagnostics.json) · [Comparaison aux densités du build expérimental antérieur](build-graphe-6d-inverse/runs/trace-parity.json)

## Composants et paramètres par instance

Le dossier annoncé sous `D:\these` a été retrouvé dans `C:\Users\cedouard\Downloads\6D_comparaison_division_inverse\6D_comparaison_division_inverse`. Le README décrit les modèles livrés et identifie son CSV comme un essai de formules. Les résultats ci-dessous proviennent des simulations natives. Les quinze fichiers `.irt` et `.pirt` des trois architectures ont été copiés octet pour octet dans trois registres de preuve distincts. Le script contrôle toutes les connexions de `Graph.irt`, la parité binaire de `Edge.irt` et l’identité des atomes et connexions hors de la branche de densité. Les divisions internes `r_over_K` et `r_over_kappa` restent présentes dans les trois variantes. [Copie du README fourni](build-graphe-6d-inverse/README-fourni.md) · [Audit des chemins, fichiers et empreintes](build-graphe-6d-inverse/audit.json) · [Script de préparation](build-graphe-6d-inverse/stage.mjs)

| Architecture | Connexions de densité par cellule | Atomes déclarés / développés | Paramètres par projet | Observations |
| --- | --- | ---: | ---: | ---: |
| Division | `B → density[0]`, `A → density[1]` | 185 / 203 | 45 | 82 |
| Inverse | `A → inv_A → density[1]`, `B → density[0]` | 193 / 211 | 45 | 90 |
| Gain | `B → density[0]`, `density.k = 1/A` | 185 / 203 | 53 | 82 |

L’audit compare les paramètres des projets à la géométrie DOP853. La sonde relit ensuite les valeurs natives **après** `project::simulation_init()` pour les huit intégrateurs, les constantes des cellules et les treize conductances. Les huit biomasses initiales valent `[140, 0, 0, 0, 0, 0, 0, 0]` kg, les huit quanta valent **0,001 kg**, les capacités surfaciques valent **100 kg/km²** et les taux `r` valent **0** ou **0,1 j⁻¹** selon le scénario. Les horizons arrivent à **1 000 j** et **300 j**. La capacité `K=Aκ` et le degré de chaque cellule sont aussi contrôlés dans les observations.

`qss_gain_tag::k` vaut `0`. Lors de l’instanciation, `model_init` affecte à `dyn.k` le `real[0]` de chaque chemin `root/Ci/density`. Les huit valeurs relevées dans chaque projet gain concordent exactement avec les réciproques des surfaces. Ce contrôle couvre les cellules dont `B(0)=0`, pour lesquelles la densité du jour 0 seule ne permettrait pas de détecter un gain oublié. Les huit `inv_A` du projet inverse émettent chacune un seul triplet au jour 0, et leurs observations stabilisées conservent la valeur de la première composante sur toute la grille. [Slot du gain](lib/include/irritator/helpers.hpp#L122) · [Application du paramètre](lib/src/parameter.cpp#L26) · [Valeurs contrôlées](build-graphe-6d-inverse/runs/diagnostics.json)

| Cellule | Surface (km²) | `k` appliqué et `inv_A` stable (km⁻²) |
| --- | ---: | ---: |
| C0 | 1 | 1 |
| C1 | 2 | 0,5 |
| C2 | 1,5 | 0,66666666666666663 |
| C3 | 0,8 | 1,25 |
| C4 | 2,5 | 0,40000000000000002 |
| C5 | 3 | 0,33333333333333331 |
| C6 | 1,2 | 0,83333333333333337 |
| C7 | 2 | 0,5 |

## Exécution et grille commune

La sonde Release utilise la bibliothèque statique témoin de 6D-OBS-FIX, dont le SHA-256 est `36524eb2fd2c49ec44115a66b780136e90b009e226be53483fdc1c166e26d9d4`, et les en-têtes courants. Elle ouvre les projets avec `load_project` et les exécute avec `simulation_player`. La division reçoit les 82 abonnements d’origine du collecteur 6D. Pour les deux variantes, la sonde vérifie et réutilise les abonnements déjà déclarés dans les PIRT. Les observateurs utilisent **0,01 j** et le collecteur de référence restitue les publications natives sur une grille à **0,1 j**, avec un alignement à ±10⁻⁶ j et la dernière valeur publiée pour les points dédupliqués. Chaque série est finie et son dernier brut atteint l’horizon. La densité lue est la série native `root/Ci/density`. La division `B/A` sert uniquement au calcul des résidus. [Sonde autonome](build-graphe-6d-inverse/proof.cpp) · [Collecteur de référence](web/engine/runner/graph6d.cpp)

Les **82 séries de la division** sont identiques, valeur par valeur, à celles du témoin 6D-OBS-FIX aux **10 001** instants du scénario pur et aux **3 001** instants du scénario logistique. La référence DOP853 provient du jeu 6D livré, identique par SHA-256 à celui du kit `Codex_Irritator_Graphe_6D`. Pour les taux de référence, le calcul applique aux états DOP853 le flux `G(ρᵢ−ρⱼ)`, l’opposé `−F`, la somme des flux incidents signés et la croissance `rB(1−B/K)`. Les sorties natives de flux, de croissance, de diffusion et de dérivée proviennent de leurs observateurs respectifs. [Jeu DOP853](web/apps/frontend/public/graphe/experience6d.json) · [Calcul des diagnostics](build-graphe-6d-inverse/analyze.mjs)

## Densités à C0 et C1

| Contrôle | Division observée (kg/km²) | Inverse observée (kg/km²) | Gain observé (kg/km²) | B natif (kg) | B/A (kg/km²) | DOP853 (kg/km²) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Diffusion pure, C0 à 1,8 j | 111,387783374 | 108,112654601 | **108,146086080** | 108,145607800 | 108,145607800 | 108,145224764 |
| Croissance et diffusion, C1 à 15,4 j | 20,674534765 | 27,651189745 | **27,805653265** | 55,612250827 | 27,806125413 | 27,802161685 |

Les trois modèles émettent les mêmes triplets de densité aux deux contrôles. En diffusion pure, la dernière émission de C0 avant la cible a lieu à **1,585604169 j**. Le coefficient quadratique vaut **1,454631248**. En croissance, pour C1, elle a lieu à **11,937990083 j** et ce coefficient vaut **0,025775038**. Pour un message `(z₀,z₁,z₂)`, le brut à l’ancrage porte `(z₀,0,0)` en division, `(z₀,z₁,z₂)` pour le produit par l’inverse constant et `(z₀,z₁,2z₂)` pour le gain. Le resampler attend une **dérivée seconde** dans le troisième champ brut et la divise par deux pour évaluer le terme quadratique. La division prolonge donc une valeur constante, le produit garde la pente avec la moitié du terme quadratique et le gain restitue le polynôme complet. Les deux points cible sont publiés nativement pour les variantes. En division, ils sont rétablis par maintien de la dernière publication, après déduplication du palier. [Division](lib/include/irritator/core.hpp#L6624) · [Multiplicateur](lib/include/irritator/core.hpp#L4513) · [Gain](lib/include/irritator/core.hpp#L4759) · [Traces des publications](build-graphe-6d-inverse/runs/trace-parity.json)

| Contrôle, commun aux trois architectures | Flux / reverse (kg/j) | Croissance (kg/j) | Diffusion (kg/j) | Dérivée (kg/j) |
| --- | ---: | ---: | ---: | ---: |
| E0_2 et C0 à 1,8 j | +7,772138940 / −7,774901314 | 0 | −14,822134944 | −15,290816414 |
| E1_3 et C1 à 15,4 j | −0,053521217 / +0,053811788 | +4,051866493 | +0,275607653 | +4,285752701 |

## Écarts de densité et convergence

Les valeurs sont les maxima absolus sur huit cellules et la grille commune. À l’échelle du calcul flottant et de l’alignement, chacune des trois séries de densité suit sa formule d’observation ci-dessus. Dans le cas du gain, l’écart entre la valeur observée et le polynôme émis reste inférieur à **6,4 × 10⁻¹² kg/km²** sur les deux grilles. La comparaison `density − B/A` juxtapose deux observations natives de grandeurs distinctes. Le gain agit sur les coefficients envoyés par l’intégrateur, alors que `B` observe son état continu. L’écart résiduel tient notamment à cette quantification. [Maxima, dates et cellules](build-graphe-6d-inverse/runs/diagnostics.json)

| Écart (kg/km²) | Scénario | Division | Inverse | Gain |
| --- | --- | ---: | ---: | ---: |
| `density − B/A` | Pur | 3,242175574 | 0,046408560 | 0,001306394 |
| `density − B/A` | Logistique | 7,131590649 | 0,184276076 | 0,001286963 |
| Densité observée − DOP853 | Pur | 3,242558610 | 0,046342011 | 0,001492861 |
| Densité observée − DOP853 | Logistique | 7,127626920 | 0,181269322 | 0,004771295 |
| Densité observée − polynôme émis | Pur | 3,241697294 | 0,046684312 | 9,84 × 10⁻¹³ |
| Densité observée − polynôme émis | Logistique | 7,131118500 | 0,183936356 | 6,38 × 10⁻¹² |

À **1 000 j**, la masse vaut 140 kg à l’arrondi près et les densités des trois variantes sont comprises entre **9,999545** et **10,000949 kg/km²**, autour de l’équilibre de 10. À **300 j**, la masse vaut **1 400,000580 kg**, pour **1 400 kg** dans DOP853. Les densités des trois variantes sont comprises entre **99,999618** et **100,000499 kg/km²**, autour de l’équilibre de 100. Le plus grand flux absolu des deux sens à l’horizon vaut **1,10 × 10⁻⁴ kg/j** en diffusion pure et **4,75 × 10⁻⁵ kg/j** en croissance, à quantum constant.

## Biomasses, flux, dérivées et conservation

Les 104 016 valeurs de biomasse sont égales entre les trois architectures. Les sept autres familles communes hors densité `K`, `degree`, `growth`, `diffusion`, `derivative`, `flux` et `reverse` concordent aussi sur toute la grille. En diffusion pure, la masse totale observée s’écarte au plus de **0,000957060 kg** des 140 kg initiaux, à 18,9 j. En croissance, la masse évolue sous l’effet du terme logistique. Dans les deux scénarios, la somme des huit diffusions observées s’annule à l’arrondi près. La somme des dérivées observées moins la croissance totale présente cependant des écarts pouvant atteindre **0,227321201 kg/j** en diffusion pure et **0,592191053 kg/j** en croissance. Les courbes de dérivée héritent du défaut de l’observateur de la somme. [Diagnostics complets, communs hors densité](build-graphe-6d-inverse/runs/diagnostics.json)

| Maximum absolu sur la grille, commun aux trois variantes | Unité | Pur | Logistique |
| --- | --- | ---: | ---: |
| Biomasse cellulaire − DOP853 | kg | 0,000853263 | 0,011352959 |
| Masse totale − DOP853 | kg | 0,000957060 | 0,042706631 |
| `B/A` − densité DOP853 | kg/km² | 0,000733418 | 0,004541184 |
| Flux − flux DOP853 | kg/j | 0,003368493 | 0,002882253 |
| Reverse − reverse DOP853 | kg/j | 0,000179694 | 0,000402066 |
| Croissance − taux DOP853 | kg/j | 0 | 0,037354545 |
| Diffusion − taux DOP853 | kg/j | 0,000671861 | 0,000765315 |
| Dérivée − taux DOP853 | kg/j | 0,468844273 | 0,654743418 |
| `flux + reverse` | kg/j | 0,003452070 | 0,002886807 |
| `derivative − growth − diffusion` | kg/j | 0,468681470 | 0,659005541 |
| Somme des diffusions cellulaires | kg/j | 4,56 × 10⁻¹⁵ | 4,95 × 10⁻¹⁵ |

### Inversion de l’arête E1_3

Les deux sens changent de signe entre **22,8 et 22,9 j** en diffusion pure et entre **16,4 et 16,5 j** en croissance, pour toutes les variantes. Les zéros estimés par interpolation linéaire des deux observations encadrantes sont séparés de **0,00021 j** en diffusion pure et de **0,01656 j** en croissance. Pour les messages DEVS, le dernier triplet émis à chaque date physique est exactement opposé coefficient par coefficient, aux **1 371** et **495** dates contrôlées. Le polynôme de flux émis donne un changement de signe à **22,83638 j** et **16,49133 j**. Les dates de la colonne DOP853 sont également des estimations entre deux points de la grille. [Contrôle des messages par date physique](build-graphe-6d-inverse/runs/trace-parity.json) · [Signes aux points de la grille](build-graphe-6d-inverse/runs/diagnostics.json)

| Scénario | Flux observé (j) | Opposé observé (j) | Polynôme du message (j) | DOP853 sur la grille (j) |
| --- | ---: | ---: | ---: | ---: |
| Pur | 22,83632 | 22,83653 | 22,83638 | 22,83935 |
| Logistique | 16,47481 | 16,49137 | 16,49133 | 16,49757 |

## Initialisation et événements DEVS

Les trois variantes émettent `B=140` et `A=1` pour C0 à la micro-étape 1. En inverse, la réception de `B` active le produit alors que son entrée réciproque est encore nulle. Il émet donc **0 en micro-étape 2**, pendant que `inv_A` émet **1**. Selon la sémantique DEVS parallèle, le produit traite le réciproque après les émissions de cette micro-étape, puis émet **140 en micro-étape 3**. Division et gain émettent 140 dès la micro-étape 2. Pour E0_2, le flux initial de +11,2 kg/j et son opposé sont émis aux micro-étapes **5 et 6** avec l’inverse, contre **4 et 5** dans les deux autres architectures. La dérivée stabilisée de C0, **−21 kg/j** en pur et **−26,6 kg/j** en croissance, est émise une micro-étape plus tard elle aussi. Ces messages restent tous à **t = 0**.

Avant la réception de `A`, les bruts de `inv_A` valent `(+∞,+∞,+∞)`. Au même instant physique, les derniers bruts deviennent `(1/A,0,0)` et le collecteur reçoit seulement la valeur publiée finie du jour 0. Pour la division d’origine, les bruts provisoires de `density` valent `(+∞,0,0)` et cèdent la place à la valeur stable de la même date. La grille garde pour C0 une densité de **140 kg/km²** dans les trois cas. Les CSV horodatent séparément les observations et le dépilage du tampon. La micro-étape de dépilage d’un brut peut donc être très postérieure à l’événement qui l’a produit. [CSV pur, division](build-graphe-6d-inverse/runs/division-pure.csv) · [CSV pur, inverse](build-graphe-6d-inverse/runs/inverse-pure.csv) · [CSV pur, gain](build-graphe-6d-inverse/runs/gain-pure.csv) · [Détail de l’initialisation](build-graphe-6d-inverse/runs/diagnostics.json)

Chaque total de pas du lecteur inclut **un pas de clôture** sans événement, à l’horizon. Les colonnes « imminents » et « transitions » additionnent les participations des modèles par micro-étape. Les messages sont comptés à l’émission. Les livraisons comptent chacun de leurs destinataires.

| Scénario | Architecture | Pas lecteur | Micro-étapes à t=0 | Dates DEVS distinctes | Imminents | Transitions | Messages | Livraisons |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur | Division | 23 278 | 9 | 2 696 | 107 703 | 224 712 | 107 686 | 132 588 |
| Pur | Inverse | 23 279 | 10 | 2 696 | 107 786 | 224 809 | 107 769 | 132 702 |
| Pur | Gain | 23 278 | 9 | 2 696 | 107 703 | 224 712 | 107 686 | 132 580 |
| Logistique | Division | 12 261 | 9 | 1 431 | 52 947 | 109 913 | 52 930 | 64 919 |
| Logistique | Inverse | 12 262 | 10 | 1 431 | 53 030 | 110 010 | 53 013 | 65 033 |
| Logistique | Gain | 12 261 | 9 | 1 431 | 52 947 | 109 913 | 52 930 | 64 911 |

En inverse, le calcul des huit réciproques et la propagation des sorties intermédiaires représentent **83 émissions, 97 transitions et 114 livraisons supplémentaires** à t=0. Avec le gain, la liaison `A → density` disparaît dans chaque cellule, d’où **huit livraisons en moins** au démarrage. Après t=0, les trois architectures présentent les mêmes dates et comptages à chaque micro-étape, soit 23 268 et 12 251 micro-étapes, et les **2 695** et **1 430** messages de densité comparés ont exactement les mêmes coefficients numériques. Les empreintes globales des émissions diffèrent. Le calcul de ces empreintes inclut l’ordre des émissions, les identifiants internes du graphe développé et les bits des coefficients. L’expérience compare les dates, les décomptes et les valeurs pertinentes, indépendamment des numéros de ports. [Comparaison après t=0](build-graphe-6d-inverse/runs/trace-parity.json) · [CSV logistique, division](build-graphe-6d-inverse/runs/division-logistic.csv) · [CSV logistique, inverse](build-graphe-6d-inverse/runs/inverse-logistic.csv) · [CSV logistique, gain](build-graphe-6d-inverse/runs/gain-logistic.csv)

## Temps de simulation

Chaque case résume neuf passages successifs sur le même poste, dans des processus neufs et en faisant tourner l’ordre des architectures. La simulation chronométrée comprend le démarrage du lecteur, les avancées et la collecte des publications. Les traces détaillées et la sérialisation du JSON complet sont hors de la période chronométrée. Le gain et l’inverse publient des densités variables là où la division déduplique ses paliers. L’inverse collecte aussi huit séries supplémentaires. Les mesures portent donc sur le coût du modèle **avec sa collecte native**. [Neuf mesures par configuration](build-graphe-6d-inverse/runs/timings.json)

| Scénario | Architecture | Préparation médiane (ms) | Simulation et collecte médianes (ms) | Min.–max. simulation (ms) |
| --- | --- | ---: | ---: | ---: |
| Pur | Division | 6,56 | 69,99 | 65,10–79,26 |
| Pur | Inverse | 7,23 | 82,29 | 73,37–87,55 |
| Pur | Gain | 6,50 | 76,07 | 73,06–86,86 |
| Logistique | Division | 4,72 | 27,80 | 26,86–30,72 |
| Logistique | Inverse | 5,29 | 30,76 | 28,69–34,90 |
| Logistique | Gain | 5,47 | 29,82 | 27,90–34,16 |

## Défauts résiduels et portée de la variante

- **Multiplicateurs.** Pour le produit de deux messages QSS3, la courbure attendue est `2(a₀b₂+a₁b₁+a₂b₀)`. L’observateur double le terme croisé `a₁b₁` seulement. Avec un facteur constant, comme `1/A` dans la variante inverse ou `G` dans `flux`, la courbure brute vaut la moitié de celle du message. Le gain −1 de `reverse` observe correctement les coefficients reçus. Ces conventions différentes expliquent le décalage entre les flux observés des deux sens, même lorsque leurs messages sont exactement opposés. [Multiplicateur](lib/include/irritator/core.hpp#L4513) · [Composant d’arête](web/engine/runner/graph6d/components/graph-density-weighted/Edge.irt)
- **Sommes.** La branche `QssLevel >= 2` de `abstract_sum::observation()` renvoie avant d’atteindre la branche QSS3. Elle évalue la partie affine à l’âge demandé et laisse à zéro les deux champs dérivés du brut. La courbe de la somme `derivative` perd des contributions entre événements, alors que son émission garde les trois coefficients. Les agrégations internes continuent de fournir leurs messages QSS3 à `diffusion`, un gain dont l’observateur restitue le polynôme reçu. [Somme](lib/include/irritator/core.hpp#L4072) · [Raccordement des ports de somme](lib/src/project.cpp#L1736)
- **Sommes pondérées.** `abstract_wsum::observation()` transmet le coefficient quadratique pondéré dans le champ de dérivée seconde, sans le doubler. Le défaut touche notamment la courbe de `growth`. Les gradients des arêtes transmettent toujours leurs trois coefficients aux multiplicateurs. Considérer simultanément `growth`, `diffusion` et `derivative` aide à localiser les incohérences de restitution. [Somme pondérée](lib/include/irritator/core.hpp#L4251) · [Composant cellulaire](web/engine/runner/graph6d/components/graph-density-weighted/Cell.irt)
- **Réciproque.** Pour une surface constante et les valeurs du graphe, `inv_A` donne une constante exacte au sens flottant. Pour un dénominateur quadratique, son observation omet le facteur 2 sur le terme de courbure dérivé de `−A₂/A₀²`. L’émission utilise aussi les puissances du dénominateur, dont les limites numériques ont été illustrées en 6D-OBS-FIX. La composition étudiée ne fournit donc pas une division générique robuste. [Inverse](lib/include/irritator/core.hpp#L4302) · [Cas analytiques OBS-H](GRAPHE_INCREMENT_6D_OBS_FIX.md#obs-h--division-à-dénominateur-variable)

Le gain convient aux surfaces fixes de l’application si chaque modification de `A` est accompagnée de la mise à jour de `density.k`. Un dénominateur variable et les autres sorties affectées demandent une intervention distincte sur la robustesse des formules et la convention d’observation. Le cas OBS-H continue de bloquer l’intégration du patch générique précédemment qualifié. L’expérience utilise des composants natifs existants et fournit une option de modélisation pour la densité 6D.

## Reproduction et état du dépôt

Les six traces CSV et les six grilles JSON sont conservées avec les mesures et les diagnostics. Pour rejouer la campagne depuis la racine du dépôt, utiliser un dossier de résultats neuf. La préparation et la compilation alimentent le dossier de preuve lors d’une installation neuve. Les étapes de collecte comparent le nouveau témoin à l’archive 6D-OBS-FIX et conservent leurs sorties sous le dossier passé en argument. [Préparation et audit](build-graphe-6d-inverse/stage.mjs) · [Compilation Release](build-graphe-6d-inverse/build.cmd) · [Campagne](build-graphe-6d-inverse/run.mjs) · [Diagnostics](build-graphe-6d-inverse/analyze.mjs) · [Vérification des traces](build-graphe-6d-inverse/trace-parity.mjs)

```powershell
# $pack désigne le dossier du README fourni, qui contient components\.
node build-graphe-6d-inverse/stage.mjs $pack
cmd /c build-graphe-6d-inverse\build.cmd
node build-graphe-6d-inverse/run.mjs build-graphe-6d-inverse/reprise
node build-graphe-6d-inverse/analyze.mjs build-graphe-6d-inverse/reprise
node build-graphe-6d-inverse/trace-parity.mjs build-graphe-6d-inverse/reprise
```

Les six grilles complètes sont archivées par scénario. [Pur, division](build-graphe-6d-inverse/runs/division-pure.json) · [Pur, inverse](build-graphe-6d-inverse/runs/inverse-pure.json) · [Pur, gain](build-graphe-6d-inverse/runs/gain-pure.json) · [Logistique, division](build-graphe-6d-inverse/runs/division-logistic.json) · [Logistique, inverse](build-graphe-6d-inverse/runs/inverse-logistic.json) · [Logistique, gain](build-graphe-6d-inverse/runs/gain-logistic.json)

Les ajouts de cette expérience sont le présent rapport et le dossier ignoré `build-graphe-6d-inverse/`. Les sources de production et l’index Git sont intacts. Le blob de `core.hpp` est toujours `e75ca5146ec7f240d3f8eb63f5648545308b1200`. Le registre utilisateur, les sources du dossier fourni et les preuves des expériences précédentes ont été préservés. Le patch proposé n’a pas été appliqué. Aucune branche ni aucun commit n’ont été créés et aucune opération distante n’a été exécutée.
