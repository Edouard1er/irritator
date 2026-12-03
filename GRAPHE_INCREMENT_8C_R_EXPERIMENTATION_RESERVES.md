# Graphe 8C-R · Expérimentation des réserves du lac de Guiers

Les campagnes sur le domaine H qualifient 57 configurations expérimentales à 7, 30, 60 et 90 jours. Les trois paires à programme identique retrouvent les mêmes séries natives aux dates communes. À 7 jours, la réduction de l’effort diminue les captures de 1,90 kg. La redistribution manuelle les augmente de 7,22 kg avec le même total de 480 km·h et des dates de pose différentes. Les horizons prolongés portent sur un programme hebdomadaire à une pirogue. [Critères préalables](scripts/guiers/CRITERES_8C_R.md) · [Campagne de 7 jours](build-graphe-8c-r/7/qualification.json)

## Audit et hypothèses

Au départ, HEAD, l’index et la copie de travail ont été contrôlés sur `diffusion`. L’index et la copie étaient propres. HEAD, `origin/diffusion` et la référence obtenue avec `git ls-remote` concordaient sur `d4de9dfd28e84d1897c4b42204832c3608270a10`. Le runner Release de 8B-R est utilisé pour chaque expérience principale. L’empreinte SHA-256 du binaire est `24bb281b4ebcbfa2ca454304e0cf7dcd3f25b5798db1e8062b6b1f4909e2e562`. Les sorties enregistrent aussi la version et l’empreinte du noyau. [8B-R](GRAPHE_INCREMENT_8B_R_RESERVES.md) · [Parcours de couplage](GRAPHE_INCREMENT_8C_COUPLAGE_PECHE.md)

Les observations de 7C et les intégrales de 8C.1 fournissent les séries de diffusion. Les plans de navigation et les opérations natives viennent de 8A et 8B. L’audit mobilise le plan expérimental et la matrice viabFishSng pour distinguer règle d’accès, programme et comportement. Le protocole préparatoire de Mbane disponible localement synthétise des comptes rendus dont la datation d’avril diverge. Les comptes rendus bruts sont absents du dossier de travail examiné. Les secteurs Z1 et Z2 proviennent du catalogue expérimental G1/G2. Ils ont le statut d’emprises expérimentales sur HydroLAKES H. [7C](GRAPHE_INCREMENT_7C.md) · [8A](GRAPHE_INCREMENT_8A_MOBILITE.md) · [8B](GRAPHE_INCREMENT_8B_ACTIVITES_PECHE.md) · [Plan expérimental](docs/PLAN_EXPERIMENTAL.md) · [Matrice de capitalisation](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)

Le domaine comprend 449 populations, 679 interfaces, 1 468 positions et 1 480 passages candidats. Les surfaces, conductances, états initiaux et géométries de filets proviennent des actifs versionnés. Les expériences principales utilisent le quantum de 0,001 kg/km² et la capturabilité de 0,05 km/j. Le modèle suit $\dot B_i=D_i-H_i$, avec croissance et mortalité naturelle nulles. La diffusion traverse les interfaces protégées. La politique de pêche A de 8B-R vérifie les destinations, opérations et immersions du programme préétabli. Elle autorise le transit. La recette de non-régression couvre également la politique B. [Contrats de pêche](web/packages/contracts/guiers-fishing.ts) · [Contrat des réserves](web/packages/contracts/guiers-reserves.ts)

## Sélection des réserves et programmes appariés

Z1 et Z2 ont pour cellules ancres une portion positive des filets G1 et G2, respectivement, hors cellule de destination. La progression s’effectue par distance en nombre d’interfaces depuis l’ancre, avec départage par l’index natif. Le secteur opposé exclut les cellules touchées par l’autre filet et sa destination. Les zones de densité extrême partent des minima et maxima initiaux, départagés par l’ordre natif. Pour chaque cible, le script choisit le préfixe connexe dont l’aire est la plus proche. Les emprises, déterminées avant les simulations, ont les surfaces aquatiques suivantes. [Définitions et intersections par filet](build-graphe-8c-r/7/zones.json)

| Secteur | Cible 5 % | Cible 10 % | Cible 20 % | Densité initiale de l’emprise à cible 5 % |
| --- | ---: | ---: | ---: | ---: |
| Z1 | 11,03 km² · 5,01 % | 22,06 km² · 10,02 % | 44,31 km² · 20,13 % | 5,00 kg/km² |
| Z2 | 10,93 km² · 4,97 % | 21,88 km² · 9,94 % | 43,73 km² · 19,87 % | 20,00 kg/km² |
| Faible | 10,98 km² · 4,99 % | 22,03 km² · 10,01 % | 44,50 km² · 20,22 % | 5,00 kg/km² |
| Forte | 11,02 km² · 5,00 % | 21,74 km² · 9,88 % | 44,01 km² · 20,00 % | 20,00 kg/km² |

![Cartes des emprises expérimentales et filets G1 et G2](build-graphe-8c-r/cartes-reserves.svg)

| Expérience | Programme et comparaison |
| --- | --- |
| ER0 | Référence sans réserve. À 7 j, dix pirogues sur G1 en deux groupes, dont les départs sont espacés de deux jours. S0, S1 et S2 sont en plus rejoués avec leurs horaires historiques. |
| ER1 | Flotte inactive avec fermeture. Un témoin inactif sans réserve isole la diffusion. |
| ER2 et ER5 | Retrait explicite des cycles incompatibles, avec puis sans réserve. À 7 j, retrait du second groupe, qui rencontrait la fermeture de Z1-5 sur `[2, 4[`. |
| ER3 et ER4 | Déplacement manuel des activités incompatibles de G1 vers G2, avec puis sans réserve. Identités des pirogues et des filets, nombres d’opérations, longueurs de 2 km, immersions de 24 h et effort cumulé contrôlés. |
| ER6 | Fermeture de Z2 et des secteurs de densité extrême avec le programme réduit de ER2. Sur Z1, extension à 22,06 et 44,31 km². Une variante conserve le programme complet dans lequel la fermeture de Z2 est admissible. |
| ER7 | Fermetures courtes, réouverture, superposition, puis fermetures initiales de 7, 30 et 60 jours à horizon compatible. L’incrément de durée peut supprimer des cycles supplémentaires. |
| ER8 | Fermeture pendant tout l’horizon, avec retrait des cycles ou déplacement des cycles vers G2. |

Les expériences courtes utilisent une grille de 0,25 j, complétée par les événements natifs et les bornes de fermeture. Les expériences prolongées utilisent une grille de 1 j, avec les mêmes compléments. La seconde grille de 0,10 j d’ER3 retrouve exactement les 19 dates communes. Les programmes prolongés repris de 8C-N comportent une pose, une relève et un retrait par cycle hebdomadaire. À Z2, le trajet à 6 km/h rend la relève à 12 h incompatible. Le programme admis utilise 8 km/h sur le trajet X3–X4 et conserve la relève 12 h après la pose. Les poses décalent d’environ 3,70 h et la navigation cumulée d’environ 22,17 h par cycle. À 7 j, les cinq poses déplacées décalent de 5,55 h chacune, sans variation de vitesse. L’écart temporel $24\int |L_{ER3}(t)-L_{ER0}(t)|\,dt$ est de 111,01 km·h à 7 j, avec un écart cumulé signé nul. [Plan 7 j](build-graphe-8c-r/7/plan.json) · [Plan 30 j](build-graphe-8c-r/30/plan.json) · [Plan 60 j](build-graphe-8c-r/60/plan.json) · [Plan 90 j](build-graphe-8c-r/90/plan.json)

## Indicateurs et vérification indépendante

- Le runner fournit les stocks continus, densités de couplage, efforts et débits instantanés, cumuls filet–population et intégrales diffusives par population. L’effort en km·h intègre la longueur active entre opérations natives. La CPUE vaut $C(T)/E(T)$ en kg/(km·h) quand $E(T)>0$ et reste indéfinie à effort nul. Le minimum de biomasse libre publié porte sur les dates observées et les gardes historiques contrôlent les segments.
- Pour la zone fixe $R$, $A_R=\sum_{i\in R} A_i$, $M_R=\sum_{i\in R}B_i$ et $\rho_R=M_R/A_R$. Le complément et le voisinage de premier ordre sont construits avec les mêmes identifiants pour les témoins. Tout transfert de frontière arrive au voisinage ouvert de $R$ lorsque les membres extérieurs restent accessibles. La condition d’accès s’interprète avec les autres fermetures éventuellement actives.
- Une interface frontière contribue une seule fois. $J_R=\sum_e s_eJ_e$ avec $s_e=+1$ si l’arête va de $R$ vers son complément, et $-1$ dans l’autre orientation. Les débits entrants et sortants additionnent séparément les parties négative et positive de chaque débit orienté. Leur cumul est estimé par l’intégrale de l’interpolant linéaire de chaque débit observé, scindé à zéro. Les inversions entre observations peuvent échapper à cette grille.
- Le transfert net cumulé natif est $Q_R=-\sum_{i\in R} I_i$, où $I_i$ intègre la diffusion entrante nette par morceaux polynomiaux. Les flux internes se compensent dans cette somme. Les résidus $M_R+C_R+Q_R-M_R(0)$ et $M_{lac}+C_{lac}-M_{lac}(0)$ sont contrôlés séparément à chaque observation. Les cumuls avant, pendant et après fermeture sont calculés par différence aux bornes natives. Pour une union variable, les observations suivent uniquement le statut et la surface active.
- La variance spatiale utilise la densité de stock $B_i/A_i$, la moyenne $M_{lac}/A_{lac}$ et la contribution $A_i(\rho_i-\bar\rho)^2/A_{lac}$. Les contributions de la zone, du voisinage et du reste s’additionnent. $P_A(T)=\int_0^T A_{\mathrm{prot}}(t)\,dt$ en km²·j et $P_{rel}=P_A/(A_{lac}T)$. L’intégrale avance entre bornes calendaires semi-ouvertes sur l’union des cellules actives.

Sur la fixture à deux populations de 100 et 40 kg, d’aire 1 km² chacune et de conductance 0,1 km²/j, $Q_A(t)=30(1-e^{-0,2t})$ kg. Le résidu local maximal vaut $1,42\times10^{-14}$ kg. L’écart maximal au transfert analytique vaut $3,72\times10^{-5}$ kg pour l’intégrale native et $2,28\times10^{-4}$ kg pour la quadrature à 0,10 j. L’uniformisation retrouve la solution à $5,42\times10^{-14}$ kg près. L’essai vérifie également orientation opposée, flux nul, changement de signe synthétique, calendrier inactif, superposition et réouverture. Sur ER3 à 7 j, l’écart maximal entre le net natif et le net issu de la quadrature passe de $1,38\times10^{-5}$ kg à $6,90\times10^{-6}$ kg avec le raffinement. [Fixture et séries natives](build-graphe-8c-r/7/fixtures.json)

L’uniformisation de Poisson compare ER0 et ER3 aux quatre horizons. Les maxima de l’écart de stock, de densité et de densité RMS pondérée valent respectivement $6,25\times10^{-4}$ kg, $1,72\times10^{-3}$ kg/km² et $4,20\times10^{-4}$ kg/km². L’écart maximal de capture est de $1,26\times10^{-4}$ kg, celui de débit de $9,91\times10^{-5}$ kg/j et celui de transfert final de $3,26\times10^{-4}$ kg. Les seuils 8C.1 sont respectés. La comparaison supplémentaire à conductances nulles utilise l’oracle seul et conserve les mêmes opérations. [Qualification du témoin à 90 j](build-graphe-8c-r/90/qualification.json)

## Résultats et attribution

| Horizon | ER0 · captures / effort | ER2 · captures / effort | ER3 · captures / effort | Résidu global maximal | Résidu local maximal |
| --- | ---: | ---: | ---: | ---: | ---: |
| 7 j | 4,15 kg / 480,00 km·h | 2,25 kg / 240,00 km·h | 11,37 kg / 480,00 km·h | 1,82 × 10⁻¹² kg | 5,68 × 10⁻¹³ kg |
| 30 j | 2,36 kg / 240,00 km·h | 0,00 kg / 0,00 km·h | 9,55 kg / 240,00 km·h | 1,82 × 10⁻¹² kg | 4,55 × 10⁻¹³ kg |
| 60 j | 4,15 kg / 432,00 km·h | 1,92 kg / 192,00 km·h | 16,95 kg / 432,00 km·h | 2,73 × 10⁻¹² kg | 4,55 × 10⁻¹³ kg |
| 90 j | 5,91 kg / 624,00 km·h | 3,78 kg / 384,00 km·h | 24,24 kg / 624,00 km·h | 4,09 × 10⁻¹² kg | 6,82 × 10⁻¹³ kg |

À 7 j, par rapport à ER0, ER2 enlève 50,00 % de l’effort et 45,69 % des captures. ER3 garde le même effort cumulé et fournit 173,79 % de captures supplémentaires. Les CPUE d’ER0, ER2 et ER3 valent respectivement $8,65\times10^{-3}$, $9,39\times10^{-3}$ et $2,37\times10^{-2}$ kg/(km·h). Les stocks finaux sont 3 489,61, 3 491,50 et 3 482,39 kg, à partir de 3 493,76 kg. L’écart de biomasse globale est l’opposé de l’écart de captures au résidu près. La variance finale diminue de 0,20 (kg/km²)² dans ER2 et de 0,48 (kg/km²)² dans ER3. Ces écarts accompagnent ici des prélèvements et des distributions d’effort différents. [Contrastes absolus, relatifs et profils d’effort](build-graphe-8c-r/7/qualification.json)

Les paires ER1, ER2/ER5 et ER3/ER4 donnent des séries natives identiques, respectivement sur 29, 31 et 33 dates communes à 7 j et sur 91, 115 et 130 dates à 90 j. La fermeture filtre les programmes. À programme conforme donné, la solution du couplage est la même avec ou sans objet de réserve. L’essai ER6 le confirme pour les différentes emprises. À cible 5 %, Z1 et Z2 diffèrent de 0,10 km². La fermeture de Z2 est compatible avec le programme de référence sur G1, tandis que celle de Z1 impose de retirer ou de déplacer les cycles tardifs. En programme réduit commun, les séries du lac sont identiques en variant emplacement, surface et durée. Le déplacement des limites change les stocks et flux agrégés dont le périmètre a changé. [Comparaisons ER6](build-graphe-8c-r/7/qualification.json)

Dans Z1-5, ER0 et ER3 donnent respectivement des transferts nets de −0,17 et −0,17 kg à deux décimales. Le contraste ER3−ER0 vaut $+2,78\times10^{-3}$ kg. La zone reçoit un transfert net dans les deux cas. Dans ER3, sa sortie directionnelle estimée vaut 0,01 kg et son entrée 0,19 kg. Son voisinage passe de 21,42 kg dans ER0 à 21,43 kg dans ER3, sans effort ni captures dans cet anneau. Pour le même programme réduit, la frontière de Z1-20 donne un transfert net sortant de 1,67 kg, sur un périmètre comprenant davantage de cellules et des gradients différents. Ces flux sont des échanges pondérés de biomasse simulée. [Séries par zone et voisinage](build-graphe-8c-r/7/ER3.json)

Dans ER2 et ER3 à 7 j, 2,25 kg avaient été capturés dans Z1-5 avant fermeture. Le cumul produit pendant la fermeture vaut zéro. Dans le témoin de réouverture, 1,90 kg sont capturés après la réouverture. Deux jours de fermeture de Z1-5 couvrent 22,07 km²·j. L’essai superposé donne 49,64 km²·j en comptant chaque cellule active une fois. À 90 j, les fermetures initiales de 7, 30 et 60 jours laissent respectivement 576,00, 384,00 et 192,00 km·h. Les captures correspondantes sont 5,50, 3,78 et 1,96 kg. La fermeture intégrale avec retrait de tous les cycles donne zéro capture et une CPUE indéfinie. Avec déplacement, la fermeture permanente donne 24,24 kg pour 624,00 km·h. [Réouverture et superposition](build-graphe-8c-r/7/qualification.json) · [Fermetures prolongées](build-graphe-8c-r/90/qualification.json)

Dans l’oracle, l’écart ER3−ER0 de captures change de −0,06 kg à 7 j et de +2,88 kg à 90 j quand on ajoute la diffusion au contrefactuel sans conductances. Ces valeurs concernent deux familles de programmes différentes. Elles mesurent la sensibilité du contraste à la diffusion sous calendriers imposés, dans le modèle sans renouvellement biologique. [Oracles et paramètres](build-graphe-8c-r/7/ER3-oracle-input.json) · [Sensibilité à 90 j](build-graphe-8c-r/90/qualification.json)

![Biomasse, captures, effort, transferts, variance et protection pendant la campagne de 7 jours](build-graphe-8c-r/courbes-7j.svg)

[Courbes à 30 j](build-graphe-8c-r/courbes-30j.svg) · [Courbes à 60 j](build-graphe-8c-r/courbes-60j.svg) · [Courbes à 90 j](build-graphe-8c-r/courbes-90j.svg)

## Rejets, performances et limites

Le programme d’origine sous fermeture Z1-5 donne `ACTIVE_RESERVE` à chaque horizon. La tentative de trajet Z2 à 6 km/h avec relève à 12 h donne `INVALID_FISHING_PLAN` aux trois horizons hebdomadaires. Le banc conserve les sept rejets attendus, les premières variantes d’horaires à 30 j et le rejet historique `NUMERICAL_DOMAIN` de J. Les campagnes écologiques n’utilisent que les programmes acceptés. Le prototype 8C-N.2 reste isolé. Son échec de bilan propre à 65 j pour J, ses échecs de bilan au pas raffiné et sa limite de coordinateur restent des limites de qualification. [Rejets à 30 j](build-graphe-8c-r/30/qualification.json) · [Essais initiaux](build-graphe-8c-r/tentatives-initiales/30/) · [J historique](build-graphe-8c-r/fixtures-8c/J-depletion.json) · [8C-N.1](GRAPHE_INCREMENT_8C_N_POSITIVITE.md) · [8C-N.2](GRAPHE_INCREMENT_8C_N2_NATIF.md)

Le runner Release reste sous 0,20 s de temps natif dans les campagnes. Les réponses couplées atteignent environ 6,92 Mo pour l’horizon le plus long. Les durées observées de la requête locale, de la collecte et des oracles figurent dans les qualifications par horizon. Ce sont des mesures de la machine de recette. Les plafonds de calcul et de sortie restent ceux du parcours 8B-R. [Mesures à 7 j](build-graphe-8c-r/7/qualification.json) · [30 j](build-graphe-8c-r/30/qualification.json) · [60 j](build-graphe-8c-r/60/qualification.json) · [90 j](build-graphe-8c-r/90/qualification.json)

La conservation globale implique $M_{lac}+C_{lac}=M_0$ à l’erreur numérique près. La croissance biologique est nulle. Une variation locale de stock vient du bilan des échanges et des prélèvements. Les contrastes restent propres aux distributions initiales, aux conductances, aux possibilités d’accès et aux programmes expérimentés. Le scénario de redistribution décrit une décision manuelle. La CPUE est un rapport calculé sur ces simulations. Les coûts, revenus, adaptations et paramètres calibrés sont hors du périmètre. Les résultats déterministes s’interprètent avec les écarts numériques et les conditions d’appariement.

## Interface et non-régression

La comparaison existante conserve l’échelle commune de densité, la carte, les limites, filets, pirogues et le lecteur partagé. Le tableau apparié ajoute, sur la même zone géographique, le statut à la date du lecteur, la durée, l’étendue de protection en km²·j, les deux lectures du transfert net et la CPUE. L’export JSON reprend les résultats associés à la comparaison. Les valeurs de carte et d’interface gardent les conventions de formatage existantes. Les trois scénarios S0–S2 gardent leur comparaison et leur échelle communes. Le banc fournit le trio ER0/ER2/ER3 en parallèle. Les calques et le lecteur restent indépendants de toute exécution du moteur. [Comparaison dans Chrome](build-graphe-8c-r/captures/05-comparaison-avec-et-sans-reserve.png) · [Réserve et flux](build-graphe-8c-r/captures/08-reserve-et-flux.png)

- 7C retrouve exactement les 159 277 valeurs de diffusion pure. 8A et 8B retrouvent leurs témoins. Les séries et contrats historiques de S0–S2 et les restrictions 8B-R sont reproduits. [Égalité scientifique](build-graphe-8c-r/egalite-scientifique.json) · [Réserves historiques](build-graphe-8c-r/reserves/qualification.json)
- Les 26 tests de géométrie et SIG passent avec le runtime historique reconstruit lors de 8C-N.2. Le moteur passe quatre suites ciblées. Le runner CLI retrouve 88/91 avec les trois écarts historiques d’oracle de calendrier, deux à 9/14 et un à 7/10. [SIG](build-graphe-8c-r/sig.log) · [Moteur](build-graphe-8c-r/engine-tests.log) · [Runner](build-graphe-8c-r/runner-tests.log)
- TypeScript API et interface passent. Fastify passe les 57 tests de contrat et processus et les cinq cas complémentaires. Vitest passe 724 tests sur 56 fichiers. Chrome passe 11 parcours Guiers et le parcours historique des niveaux 1 et 2. Le rejeu couvre l’export, la protection avant et après réouverture, les pleins écrans et les couches SIG synthétiques. [API](build-graphe-8c-r/api-protections.log) · [Cas complémentaires](build-graphe-8c-r/api-complement.log) · [Vitest](build-graphe-8c-r/vitest.log) · [Chrome Guiers](build-graphe-8c-r/chrome-final.log) · [Chrome niveaux 1 et 2](build-graphe-8c-r/chrome-niveaux.log)

Le lancement exploratoire de toutes les suites API depuis la racine sous Node 26 a donné des échecs. Les résultats API ci-dessus portent sur le rejeu sous Node 24 depuis `web`, dans le périmètre de la recette historique. [Lancement exploratoire](build-graphe-8c-r/api-tests.log)

## Reproduction

Depuis la racine, avec Node 24 et la construction historique Release de 8B-R. Les exports résultants contiennent les paramètres, géométries de pêche utilisées, programmes, identifiants des populations, séries sans arrondi, indicateurs dérivés, qualification et empreintes. Les cartes du banc utilisent les seules géométries publiques du support H et des filets expérimentaux.

```powershell
$out = 'build-graphe-8c-r'
$p0 = 'build-graphe-8b-r/runner/irritator-runner.exe'
$probe = 'build-graphe-8b-r/runner/guiers-probe.exe'
$api = 'build-graphe-8b-r/api/apps/api/src/app.js'
foreach ($h in 7, 30, 60, 90) {
    node scripts/guiers/8c-r/run.mjs $p0 $api $out $h
    if ($LASTEXITCODE) { throw "Palier $h non qualifié" }
}
node scripts/guiers/8c-r/figures.mjs $out
node scripts/guiers/verify_experiment_7c.mjs $p0 $probe $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
node scripts/guiers/verify_experiment_8a.mjs $p0 $api "$out/replay-8a"
node scripts/guiers/verify_experiment_8b.mjs $p0 $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
node scripts/guiers/verify_experiment_8c.mjs $p0 "$out/fixtures-8c"
node scripts/guiers/verify_guiers_8c.mjs $p0 $api "$out/guiers"
node scripts/guiers/verify_experiment_8b_r.mjs $p0 $api "$out/reserves" build-graphe-8c/guiers
Copy-Item build-graphe-8c-n2/verify-replay.mjs "$out/verify-replay.mjs"
node "$out/verify-replay.mjs"
& build-graphe-8c-n2/sig-historical-runtime/sig-python.exe -X utf8 -B -m unittest discover -s scripts/guiers -p 'test_*.py'
```

Pour Chrome, démarrer Fastify sur le runner 8B-R avec `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1` et `IRRITATOR_GUIERS_7A_BIS=1`, puis Next.js avec `IRRITATOR_API_URL` pointant sur Fastify. Définir `FRONTEND_URL`, `IRRITATOR_PLAYWRIGHT_REPORT` et `IRRITATOR_GUIERS_RESERVE_CAPTURES`, puis exécuter depuis `web/apps/frontend` `npm run test:e2e -- tests/e2e/guiers-8b-r.spec.ts tests/e2e/guiers-8b-sig.spec.ts tests/e2e/guiers-8b-ui.spec.ts tests/e2e/guiers-coupled.spec.ts tests/e2e/guiers-fishing.spec.ts tests/e2e/guiers-flux.spec.ts tests/e2e/guiers-mobility.spec.ts tests/e2e/guiers-native.spec.ts`. [Feuille de route actualisée](docs/FEUILLE_DE_ROUTE_GUIERS.md)
