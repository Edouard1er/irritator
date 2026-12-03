# Irritator · Incrément Graphe 8C · Diffusion et pêche couplées

Recette locale du 3 décembre 2026. **8C.1 qualifie le prélèvement et le cumul natifs sur les scénarios expérimentaux de Guiers.** Les captures des filets sont mesurées pendant l’immersion, y compris en l’absence de la pirogue. La relève et le retrait donnent des attributions par différence du cumul lu à la date native. Le transfert physique vers un stock récupéré relève de 8C.2. Une fixture d’épuisement délimite le domaine qualifié. Elle provoque un rejet numérique reproductible.

## 1. Audit et référence

La copie de travail et l’index étaient propres au départ. `HEAD`, la référence locale `origin/diffusion` et la branche distante consultée via GitHub pointaient sur `a3702294968e3bd457f05133043b4a3eff46828a`. Le terminal refuse la connexion à GitHub sur le port 443. La lecture distante a utilisé le connecteur GitHub en lecture seule. La livraison reste dans la copie de travail sur `diffusion`, sans commit ni push. [Référence GitHub](https://github.com/Edouard1er/irritator/commit/a3702294968e3bd457f05133043b4a3eff46828a)

| Référence | Élément repris |
| --- | --- |
| [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md), [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) | Domaine HydroLAKES H, contrôles géographiques, petits supports et quantum de biomasse proportionnel à l’aire. |
| [7A-TER](GRAPHE_INCREMENT_7A_TER_QUALIFICATION.md), [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) | Distinction entre l’état continu de QSS3, le jet quantifié et les erreurs du resampler. Fermeture des sacs physiques avant observation. |
| [7B](GRAPHE_INCREMENT_7B.md), [7C](GRAPHE_INCREMENT_7C.md) | Carte `/guiers-natif`, identifiants canoniques, conductances, orientation et comparaison des flux. |
| [8A](GRAPHE_INCREMENT_8A_MOBILITE.md), [8B](GRAPHE_INCREMENT_8B_ACTIVITES_PECHE.md) | Graphe candidat de navigation, compilation de trajectoires, machines hiérarchiques des filets, géométries versionnées et oracle d’effort. |
| [Plan expérimental](docs/PLAN_EXPERIMENTAL.md), [viabFishSng](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md), [SIG](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md), [SIG V2](docs/SIG_HYBRIDE_GUIERS_V2.md) | Attribution des prélèvements aux populations, hypothèses de mélange local, provenance et limites d’utilisation des couches locales. |

La Cell historique reçoit les flux incidents et publie le stock quantifié et le gain de densité. L’Edge historique reçoit deux densités par ses ports `rho_i` et `rho_j`. Il applique le gradient pondéré et la conductance, puis émet les deux signes sur `to_i` et `to_j`. Le parcours couplé ajoute une composition native réduite de la diffusion pure avec ces mêmes opérations et paramètres. Le registre historique, ses PIRT et ses routes restent disponibles. Les deux graphes conservent leurs usages et leurs identifiants. Le lien filet–population vient des segments intersectés et versionnés en 8B. [Composants historiques](web/engine/runner/graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/) · [Composition 8C](web/engine/runner/guiers-coupled.hpp)

Le niveau 1 applique Schaefer avec une capturabilité exprimée en inverse d’une unité d’effort et d’un mois. L’effort du niveau historique peut dériver de la flotte ou de conventions de pratique. Le niveau 2 permet de spatialiser ce type d’effort et de documenter les périmètres, tandis que viabFishSng applique des prélèvements instantanés répétés comme fractions du stock du patch, avec des plafonds déclaratifs propres au modèle. Une longueur de portion de filet actif en km et un débit journalier exigent leur propre coefficient. La maille du filet reste descriptive. [Unités et paramètres historiques](web/packages/contracts/temporal.ts) · [Dérivation de l’effort](web/apps/frontend/lib/simulation/fishing-effort.ts) · [Prélèvements viabFishSng](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)

## 2. Équations et schéma natif

Pour une population de surface $A_i$, $\rho_i=B_i/A_i$ en kg/km². L’interface orientée par identifiant ASCII transmet $F_{ij}=G_{ij}(\rho_i-\rho_j)$ à $j$, et son opposé à $i$. Si $\chi_f$ est l’état binaire d’immersion et $L_{fi}$ la longueur attribuée à la cellule, les équations continues sont

$$
E_{fi}=L_{fi}\chi_f,\qquad E_i=\sum_f E_{fi},\qquad
H_{fi}=\beta E_{fi}\rho_i,\qquad
\dot B_i=D_i-\sum_f H_{fi},\qquad \dot C_{fi}=H_{fi}.
$$

$D_i$ somme les flux signés. Les unités sont le jour, le kg et le km. $E_{fi}$ s’exprime en km de filet actif, $H_{fi}$ en kg/j et $\beta$ en km/j. Le coefficient homogène des scénarios est de **0,05 km/j**, valeur illustrative configurable. Pour une loi exprimée directement sur le stock, $H_{fi}=\alpha_{fi}E_{fi}B_i$ avec $\alpha_{fi}=\beta/A_i$, en km⁻¹ j⁻¹. Un même stock divisé sur des surfaces différentes peut donc donner des débits différents. À densité identique, la réponse instantanée dépend de la longueur locale. Deux découpages géométriquement cohérents peuvent ensuite diverger lorsque la subdivision change les échanges ou le mélange dans les cellules. Croissance et mortalité naturelle valent zéro.

Le coordinateur Irritator construit les 449 populations et les 679 interfaces dans **la même simulation** que les sources de départ, les files d’étapes et les HSM. Les files fixes conviennent aux délais calculés lors de la compilation du programme. Une source à délai variable ou un générateur de nouvelles sorties demanderait un autre cas d’usage.

| Mécanisme | État, transition et émission |
| --- | --- |
| Navigation | La source constante produit un jeton. Chaque file reçoit un jeton et devient imminente après le délai du segment. Sa sortie transmet le jeton et la transition interne vide la file. Le port d’arrivée alimente l’opération du filet. |
| Filet | En pose, le HSM entre dans l’immersion et son port de pose émet 1. Après une relève, il reste dans le super-état d’immersion. Le port de retrait émet 0 dans le parcours couplé et le filet devient inactif. Les deux ports alimentent une entrée par couple filet–cellule. Les opérations incompatibles ou simultanées d’un même filet sont rejetées par le programme, dont les émissions natives sont contrôlées. |
| Effort | Le gain par couple applique $L_{fi}$ au message scalaire. Le format QSS3 est $[E_{fi},0,0]$, et chaque gain remplace sa valeur. Une somme native par cellule conserve une entrée par contribution et remplace les jets par port, y compris lors de changements simultanés. |
| Débit et stocks | Le produit natif reçoit $\beta E_{fi}$ et le gain de densité quantifiée. Comme l’effort est constant entre opérations, le produit conserve le degré deux de la densité. Le même débit alimente l’intégrateur du cumul et, via somme puis signe négatif, l’intégrateur de la population partagée. Les messages incidents de diffusion continuent à agir. La boucle passe par l’état de l’intégrateur de biomasse. |

Parallel DEVS émet les sorties imminentes, route les sacs et traite les transitions confluentes. Plusieurs micro-étapes propagent un changement à temps physique identique. Un observateur lit la dernière valeur après drainage complet. Les opérations d’un filet sont ordonnées dans son programme. Pour plusieurs filets simultanés, le résultat est l’état après toutes les opérations. Une relève conserve l’effort. Au retrait le débit à droite est nul, et l’intégrale acquise jusqu’à cette date est conservée.

Le quantum de B est $A_i\,0{,}001$ kg pour Guiers. Le quantum du cumul vaut 0,001 kg et sa sortie quantifiée ne commande aucun prélèvement. La lecture utilise l’évaluation de l’état continu de QSS3, $X+u\Delta+\mu\Delta^2/2+p_u\Delta^3/3$, à la date fermée. Les gains sont lus dans leur polynôme d’ordre deux. La somme de plusieurs captures est lue avec les coefficients réellement émis. Le chemin générique `qss3_sum_2::observation` passe par sa branche d’ordre deux et omet le terme quadratique. L’écart a été observé sur E, puis résolu dans la lecture 8C. Le calcul du moteur et `core.hpp` conservent leur version de référence.

## 3. Conservation, attribution et non-négativité

Le bilan principal est $\sum_i B_i+\sum_{fi} C_{fi}=M(0)$. Le bilan local compare le stock initial à $B_i+\sum_f C_{fi}-\int D_i$. L’intégrale de diffusion est une observation calculée par intégration analytique des jets effectivement émis aux dates natives, avec signe opposé à chaque extrémité. Les agrégats par filet, pirogue, secteur et lac sont des sommes des mêmes observations. L’oracle indépendant d’effort reconstruit les intervalles 8B et contrôle les valeurs de chaque cellule aux dates de grille et d’opération. Entre changements, l’effort est constant.

Le cumul à la relève est comparé à celui de la dernière opération de récupération. Au retrait, la même règle attribue le reste. Le cumul physique est monotone dans les cas qualifiés. Le modèle a deux catégories au bilan, poissons libres et cumul capturé. Un futur bilan de trois stocks distribuera les captures entre filets et récupérations. La qualification de D vérifie l’attribution à la relève, la poursuite de l’immersion et l’absence de double comptage au retrait.

Le runner vérifie les minima des polynômes de biomasse, de densité et de taux de capture sur les intervalles actifs, aux extrémités et points critiques intérieurs. Les courtes propagations à la même date ont une durée nulle. Les limites à droite des opérations sont également testées sur la grille. La tolérance de signe est de $10^{-12}$ dans l’unité de chaque variable. Au-delà, le runner renvoie `NUMERICAL_DOMAIN`. Cette protection signale un calcul hors domaine.

La fixture J d’épuisement prend $A=4{,}256699646\times10^{-6}$ km², $B(0)=20A$, $E=0{,}001$ km, $\beta=0{,}05$ km/j et une immersion d’un jour. Le coefficient local $k=\beta E/A$ vaut environ 11,75 j⁻¹. Le jet natif de densité sur l’intervalle [0,896627898649, 0,942907146716] j part de 0,000427217 kg/km² avec pente −0,01676436 et coefficient quadratique −0,09704861. Son minimum vérifié est −0,000556481 kg/km² alors que l’exponentielle continue reste positive. Une limitation qui s’appuierait seulement sur le signe à la publication laisserait subsister les passages à zéro entre publications. Une solution native demanderait une qualification de l’événement de garde, du débit servi à l’épuisement et des bilans. Le contre-exemple est conservé avec ses paramètres et sa trace sous `build-graphe-8c/fixtures/J-depletion.json`. [Critères fixés avant les essais](scripts/guiers/CRITERES_8C.md)

## 4. Fixtures et référence indépendante

L’oracle 8C calcule l’ODE linéaire par segments à effort constant. Il exponentie le générateur par uniformisation de Poisson, en sous-intervalles de moyenne au plus un. Les états de capture sont absorbants. Chaque application de la matrice normalisée redistribue la masse et la série se termine à l’ordre 22, avec un reste inférieur à $10^{-22}$ pour une moyenne de un. Ce calcul reçoit les mêmes paramètres et dates d’opération, avec sa propre intégration et ses branches d’effort. Le BDF archivé de diffusion pure est déjà comparé lors du rejeu 7C. Aucun BDF historique n’intègre la pêche. Les erreurs ODE, le résidu de masse et la différence densité quantifiée − B/A sont mesurés séparément. [Banc de fixtures](scripts/guiers/verify_experiment_8c.mjs)

| Cas | Résultat |
| --- | --- |
| A · cellule intacte | 20 kg sur l’horizon, capture nulle. |
| B · un filet | À 1 j, 18,09673540 kg libres et 1,90326460 kg capturés. Valeurs continues 18,09674836 et 1,90325164 kg. Erreur maximale de B de 0,00001324 kg. |
| C · effort par morceaux | Pose à 0,2 j, retrait à 0,7 j. Stock constant aux deux périodes inactives. À la fin, 19,02458664 kg libres. |
| D · relève | Effort de 2 km maintenu à 0,4 j, nul après le retrait à 0,8 j. Le total de 1,53768610 kg se décompose en deux attributions non superposées. |
| E · concurrence | 0,8 et 1,2 km avec $\beta_f$ de 0,07 et 0,09 km/j. Les deux débits partagent le même stock, bilan final de 3,02518700 kg capturés. |
| F · deux cellules | Échanges et capture convergent vers la référence. Écart maximal de flux de 0,0000568 kg/j. |
| G · trois longueurs | 0,8, 0,7 et 0,5 km sur trois populations. Les contributions concordent avec l’oracle. Le filet atteint 1,96589841 kg. |
| H · subdivision | Aires de 0,25 et 0,75 km², avec 0,5 et 1,5 km de filet. Les débits initiaux valent 0,5 et 1,5 kg/j. La décroissance homogène retrouve B à moins de 10⁻⁶ kg au bout d’un jour. |
| I · simultanéité | Deux poses initiales. Une relève, un retrait et deux poses à la première échéance théorique de quantification. La lecture ferme le sac et les propagations avant de vérifier efforts et débits. |
| J · cas limites | Effort nul, coefficient nul et stock nul conservent les masses. Des cycles rapprochés sur 0,01 km² passent. Une petite cellule sous exploitation prolongée déclenche le rejet documenté. |

Sur F, le quantum de densité de 0,001 kg/km² donne un RMS pondéré maximal de 0,000709 kg/km². À 0,01 kg/km², il atteint 0,00763 kg/km² et échoue au critère de trajectoire. Les bilans de masse passent dans les deux cas. Sur S2, les pas de 0,25 j et 0,1 j retrouvent exactement toutes les valeurs aux dates communes, y compris les opérations. Cette égalité caractérise la collecte à date fermée.

## 5. Scénarios de Mbane et répétition programmée

Les dix pirogues et les filets de 2 km viennent des programmes 8B. Les immersions durent 24 h. Le scénario de référence active une pirogue avec relève. Un autre programme réutilise cette séquence tous les deux jours, trois fois, sur sept jours. Il atteint 144 km·h et 1,42128 kg de capture. Le même contrat accepte une répétition compacte, toujours soumise au budget de sorties et de segments. Le maximum qualifié ici est de dix pirogues sur sept jours et de trois cycles sur sept jours pour une pirogue.

| Scénario | Effort (km·h) | Captures (kg) | Biomasse libre finale (kg) | Z1 · captures / biomasse (kg) | Z2 · captures / biomasse (kg) |
| --- | ---: | ---: | ---: | ---: | ---: |
| S0 | 480 | 4,08474 | 3489,67450 | 4,08474 / 9,40901 | 0 / 78,37209 |
| S1 | 240 | 2,25477 | 3491,50447 | 2,25477 / 10,51218 | 0 / 78,37209 |
| S2 | 480 | 11,36776 | 3482,39148 | 2,25477 / 10,51218 | 9,11299 / 72,71861 |

Le stock de secteur agrège les cellules traversées par les géométries du catalogue dans le secteur. Les captures sectorielles suivent le secteur du filet. À Z1, les filets opèrent sur des densités initiales de 5 kg/km². Les portions de Z2 opèrent dans le secteur de densité initiale 20 kg/km². La diffusion compense une partie de la baisse des cellules exploitées et continue à faire évoluer leurs gradients. L’écart entre S0 et S2 à effort total égal dépend donc de ces densités et de la distribution des longueurs sur les supports. Les variances surfaciques finales des densités sont de 44,5102, 44,3196 et 44,0270 (kg/km²)² pour S0, S1 et S2. Ces scénarios illustrent des hypothèses non calibrées, sur des itinéraires expérimentaux.

Sur les scénarios S0–S2, à 0,25 j, les plus grands écarts observés à l’oracle sont 0,000209 kg de biomasse, 0,00149 kg/km² de densité, 0,000230 kg/km² en RMS pondéré, 0,000127 kg de captures et 0,0000880 kg/j de flux. L’écart de représentation entre densité quantifiée et B/A culmine à 0,001 kg/km². Le bilan maximal est de $1{,}37\times10^{-12}$ kg sur le lac et de $2{,}31\times10^{-14}$ kg par cellule pour ces trois scénarios. Les quatre séries de comparaisons, les captures par filet et pirogue et les flux à toutes les dates se retrouvent dans le dossier de qualification. [Campagne Guiers](build-graphe-8c/guiers/qualification.json)

## 6. API, carte et coûts

`POST /api/v2/guiers-coupled/run` reçoit le numéro de schéma, un coefficient homogène, un pas d’observation et soit un scénario compact, soit le programme 8B. Le service hydrate les cellules, les interfaces et les portions versionnées. Il vérifie l’exhaustivité des dates, la concordance des efforts, les débits, les métadonnées et les bilans. Les tableaux indexés par date contiennent les observations natives. Les intégrales diffusives et les résidus sont des indicateurs de bilan. L’activité conserve ses événements, identifiants et la provenance 8B de l’effort reconstruit. Les limites restent à 32 Kio de requête HTTP, 512 Kio de programme natif et 8 Mio de réponse. Le plafond de collecte est d’un million de valeurs et le plafond du lecteur de 500 000 pas physiques. Les créneaux, délais et annulations s’appuient sur `ProcessEngine`. Le programme détaillé à 100 pirogues reste documenté sous 8B avec un rejet HTTP 413.

Dans `/guiers-natif`, activer **Diffusion et pêche couplées**. La carte et les fiches partagent une horloge. Les cellules utilisent le dernier échantillon fermé. Les pirogues progressent sur les polylignes animées et les états de filet changent aux dates natives. Le lecteur inclut les dates écologiques et les événements de trajet. Les fiches donnent la diffusion nette et le prélèvement pour la cellule, le cumul et les attributions pour le filet, puis les opérations et les captures associées pour la pirogue. La comparaison S0–S2 conserve une même échelle de couleur et une même date en changeant de carte. L’écart d’épuisement est signalé si le calcul le rencontre.

Chrome a exécuté les trois scénarios, contrôlé l’état d’un filet immergé à un instant intermédiaire, inspecté une population et vérifié la carte et les captures à la fin de S2. La comparaison a pris 3,28 s sur ce passage. Le déplacement du lecteur a pris 15,6 ms entre la mise à jour et deux rappels d’animation. Les trois appels de simulation sont ceux du lancement de la comparaison. Le défilement et le changement de scénario affiché réutilisent les données reçues. Le build de production a utilisé les options d’optimisation de mémoire de Webpack dans une copie de recette. [Filet actif et bilan cellulaire](build-graphe-8c/captures/01-couplage-filet-actif.png) · [Comparaison à sept jours](build-graphe-8c/captures/02-comparaison-mbane.png) · [Recette Chrome](build-graphe-8c/chrome-8c.json)

| Cas | Atomes | Couplages | Pas physiques | Transitions | Messages émis | Réponse Fastify |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Une pirogue | 4 136 | 5 732 | 8 860 | 42 666 | 20 287 | 1,05 Mo |
| S0 | 5 881 | 7 576 | 9 428 | 52 730 | 24 955 | 1,82 Mo |
| S1 | 4 971 | 6 666 | 9 136 | 48 169 | 22 814 | 1,36 Mo |
| S2 | 6 058 | 7 750 | 10 596 | 59 717 | 28 231 | 2,04 Mo |
| Trois cycles | 4 682 | 6 278 | 9 803 | 46 635 | 22 168 | 1,48 Mo |

Les compteurs de messages concernent les sorties émises. Les mesures indicatives du runner incluent construction et simulation. Le passage final occupe environ 7 à 19 ms, dont environ 1 à 3 ms de collecte. Les mesures de la boucle Fastify via injection, incluant la création du processus, se situent entre 0,42 et 0,68 s. À 0,1 j, la réponse S2 occupe 3,29 Mo. [Mesures](build-graphe-8c/guiers/qualification.json)

Le pic de working set échantillonné toutes les 2 ms est de 14,7 Mio pour une pirogue, 17,1 Mio pour S2 et 15,0 Mio pour trois cycles. La réponse directe du runner S2 pèse environ 1,20 Mo. Le contrat rejette les séries tronquées et les efforts falsifiés. En HTTP, la recette reçoit 400 pour une capturabilité négative, 413 pour un corps trop grand et 504 avec un délai forcé à 10 ms. Un horizon égal à trois pas de 0,1 j produit quatre dates distinctes, borne finale incluse. [Mémoire](build-graphe-8c/guiers/memory.json) · [Contrôles HTTP](build-graphe-8c/guiers/qualification.json)

## 7. Non-régression et reproduction

### Diffusion 7C

Les 159 277 valeurs sur 101 dates sont identiques à la référence 7C rejouée avec 8B. Les quatre digests physiques concordent. Avec le nouveau graphe à effort nul, les huit dates journalières de la campagne à sept jours s’écartent d’au plus $2{,}85\times10^{-14}$ kg pour B, $1{,}32\times10^{-13}$ kg/km² en densité et $2{,}96\times10^{-15}$ kg/j pour les flux. La comparaison porte sur les valeurs datées. [Rapport de rejeu](build-graphe-8c/replay-7c/qualification.json)

### Mobilité 8A

Le rejeu reprend les fixtures, la navigation H et les tests de rejet, de concurrence et d’annulation. La configuration et les trajectoires du témoin H sont exactement celles de la référence exécutée avec 8B. [Rapport de rejeu](build-graphe-8c/replay-8a/qualification.json)

### Activités de pêche 8B

Les fixtures, les activités, les cumuls et les scénarios sont rejoués avec le contrat historique. Le banc conserve le témoin détaillé à 100 pirogues et son plafond HTTP. [Rapport de rejeu](build-graphe-8c/replay-8b/qualification.json)

### Runner et contrats Web

Les deux tests d’observation native passent, ainsi que les 22 tests des graphes génériques et 6D. Les tests CLI historiques réussissent à 88/91. Les trois écarts déjà enregistrés en 8B sont identiques, avec 9 appels contre 14 pour chacun des deux modèles hiérarchiques et 7 contre 10 pour l’oracle. Fastify passe 126/127 après rejeu des trois tests dont les données de recette manquaient dans l’arborescence isolée. L’oracle historique à 7 contre 10 reste le seul écart Fastify. [Observation](build-graphe-8c/native-tests.log) · [Graphes](build-graphe-8c/graph-tests.log) · [CLI historique](build-graphe-8c/runner-historical.log) · [Fastify](build-graphe-8c/api-tests-serial.log) · [Rejeu des trois tests](build-graphe-8c/api-tests-fixtures.log)

### Vitest et Chrome

Vitest passe **695/695 sur 54 fichiers** en exécution série, y compris le cas de comparaison logistique intermittent en 8B. Chrome valide le nouveau mode, les cinq tests Guiers historiques et douze parcours de niveaux, d’atelier, de graphe générique et de 6D. Les deux exports Chrome sont qualifiés avec un répertoire de téléchargement dans la copie de recette. Un test supplémentaire du graphique Plotly du niveau 1 affiche une série de longueur zéro au lieu de 201, avec le même résultat en utilisant le runner 8B. [Vitest](build-graphe-8c/vitest-final.log) · [Chrome Guiers historique](build-graphe-8c/chrome-production.log) · [Niveaux et graphes](build-graphe-8c/chrome-levels.log) · [Rejeu des exports](build-graphe-8c/chrome-downloads.log) · [Témoin de l’atelier 8B](build-graphe-8c/chrome-workshop-baseline.log)

### Commandes de rejeu

Depuis la racine, avec Node 24, MSVC Release et la bibliothèque qualifiée de 7A-FINAL. Les fichiers de preuve 7C et 8B servent de référence historique. Les scripts 8C portent les configurations synthétiques et l’oracle continu.

```powershell
$out = 'build-graphe-8c'
New-Item -ItemType Directory -Force $out | Out-Null
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-probe observation-native-tests dated-qss-observation-tests
New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
$runner = "$out/runner/irritator-runner.exe"
$api = "$out/api/apps/api/src/app.js"
node scripts/guiers/verify_experiment_8c.mjs $runner "$out/fixtures"
node scripts/guiers/verify_guiers_8c.mjs $runner $api "$out/guiers"
& scripts/guiers/measure_experiment_8c.ps1 $runner "$out/guiers"
node scripts/guiers/verify_experiment_7c.mjs $runner "$out/runner/guiers-probe.exe" $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
node scripts/guiers/verify_experiment_8a.mjs $runner $api "$out/replay-8a"
node scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
```

Pour Chrome, lancer l’API compilée avec `IRRITATOR_RUNNER` pointant sur le runner 8C. Démarrer Next.js avec `IRRITATOR_API_URL` vers Fastify et régler `FRONTEND_URL`. Lancer `npm run test:e2e -- tests/e2e/guiers-coupled.spec.ts` depuis `web/apps/frontend`.
