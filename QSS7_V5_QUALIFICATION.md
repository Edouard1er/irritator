# Irritator · Qualification expérimentale QSS-7 v5

**Décision du 3 décembre 2026. Proposer P2/E3 + T1 à la revue des mainteneurs.** T1 bloque le contre-exemple temporel de v4 et conserve les trajectoires P2/E3 des quatre campagnes du lac. Le moteur de production reste celui de 7B, sur `diffusion` au commit `afc336cc4e4dcfbde6dc61a3025962c9f848f781`, identique à la référence locale `origin/diffusion`. [Recette](build-qss7-v5/REPRODUCE.md) · [Note de revue](QSS7_V5_MAINTAINER_NOTE.md)

## Contrat observé dans le coordinateur

| Opération | Durée et effet |
| --- | --- |
| `physical_schedule(t)` | Pose `physical_origin=t`, puis `physical_deadline=fl(t+sigma)`. Le chemin historique conserve son repli `nextafter(t,t+1)` pour une durée absorbée et sa micro-étape pour `sigma=0`. |
| `next_event_time(t)` | Renvoie la date physique, ou `t` si une réponse de lecture reste à émettre. Le coordinateur reporte cette valeur dans `absolute_tn` puis `tn`. |
| `lambda()` et `physical_output()` | Émettent le jet physique à `sigma` si la date courante égale l’échéance physique. La troisième composante émise vaut la demi-courbure. Le coordinateur émet avant de traiter les sacs reçus à cette date. |
| `internal()` | Consomme `sigma`, avance `X,u,mu` et pose `q=X`, `mq=u`, `pq=mu/2`. La prochaine durée cubique est calculée à partir de `dQ` et `pu`. |
| `external()` avant l’échéance | Décale les polynômes de `t-physical_origin`, actualise le jet de dérivée et calcule la nouvelle échéance depuis `t`. |
| Confluence physique | Pour un sac de dérivée à échéance, émet l’ancien jet, consomme `sigma`, puis traite le sac à durée nulle. Un reset garde sa priorité historique et peut être suivi du sac de dérivée. |
| `observation()` et lecture datée | Le polynôme de gauche s’évalue à `t-physical_origin`. La lecture native exige la fermeture de la date physique et reçoit la valeur après les transitions de cette date. Les micro-étapes de lecture ne déplacent pas l’origine. |

Une confluence peut calculer une échéance cubique provisoire depuis le jet interne, puis la remplacer immédiatement dans `external()`. T1 ne contrôle que l’échéance publiée. Le rejeu au changement de binade montre un pas suivant absorbé si l’interne s’exécute seul. À la même date, le sac de dérivée sélectionne une échéance valide. T0 échoue sur la durée provisoire en confluence. T1 consomme le jet, réapplique le sac et ferme la date. L’ordre des sacs et la priorité du reset sont conservés. [Transitions natives](scripts/qss7/calendar-v5-native.cpp) · [Sortie T1](build-qss7-v5/calendar-t1.log)

## Contre-exemple et politiques

À `t=2⁻³⁴⁸`, `p=3·2⁸⁰⁰` et `dQ=(27/64)·2⁻⁴⁰⁰`, la traversée exacte arrive à `sigma=(3/4)·2⁻⁴⁰⁰`. T0 restaure `0x1.8000000000002p-401`. Le tas, `tn`, `absolute_tn` et `physical_deadline` concordent à `0x1.0000000000001p-348`, soit `h=2⁻⁴⁰⁰`. La valeur de gauche est `2⁻⁴⁰⁰`. Le coordinateur émet `0x1.b000000000007p-402`, puis la transition fixe `X=q` à cette valeur approximativement égale à `dQ`. La pente de gauche vaut `3` contre environ `1,6875` en sortie et la courbure complète `0x1.8p+402` contre environ `0x1.2p+402` dans l’état réancré. Le rapport exact des déplacements est `64/27`. La lecture datée après fermeture donne l’état consommé. Le jet émis reste celui de gauche selon `sigma` lorsque le sac externe est simultané. [Témoin v4](build-qss7-v5/calendar-v4-replay.log) · [Coordinateur T0](build-qss7-v5/calendar-t0.log)

| Politique | Résultat |
| --- | --- |
| T0 · P2/E3 exact | Accepte la date du témoin. Une ULP de progression est insuffisante. Le pas cubique suivant vaut `0x1.8p-401` et avance de nouveau d’une ULP. |
| T1 · Contrôle conditionnel | Renvoie `qss3_calendar_distortion_error` avant l’insertion de cette échéance. Un second témoin commence par une échéance admissible et déclenche le même diagnostic sur sa prochaine échéance robuste, alors que T0 publie une date strictement croissante. |
| T2 · Analyse à la durée de calendrier | Consommer `h` alignerait la valeur, les dérivées et `q←X(h)` avec la lecture de gauche du témoin cubique. Cela dépasserait le quantum de `37/27`, puis déplacerait le nouveau jet continu et quantifié sur lequel agirait un sac confluent. La durée cubique relative suivante est encore déterminée par `p` et `dQ`. À cette origine, la date précédente est l’origine elle-même et toute échéance positive représentable est trop tardive pour les budgets. |

Le diagnostic de T1 couvre le domaine corrigé avec des changements locaux. Le résultat de T2 sur le témoin ne justifie pas un nouveau mode de consommation. L’échec d’une échéance suivante peut intervenir après l’émission de la transition courante, selon la séquence du coordinateur. Un code d’erreur arrête le pas courant avant que cette nouvelle échéance soit publiée. [Oracle temporel](build-qss7-v5/calendar-oracle.json)

## Critères numériques arrêtés avant la campagne

Soit `F(s)=(p/3)s³+as²+bs`, avec `p>0`, `a,b≥0` et `g>0`, pour les coefficients orientés représentés. Si `h>0`, les poids `((p/3)sigma³, a·sigma², b·sigma)` normalisés par `F(sigma)` donnent `F(h)/F(sigma)` comme moyenne de `r³,r²,r` avec `r=h/sigma`. La monotonie des puissances de part et d’autre de `1` donne `|F(h)−F(sigma)|/F(sigma)≤|r³−1|`. Le test exact multiplie des dyadiques entiers. Pour le diagnostic flottant, la forme `|r−1|(r²+r+1)` est employée sur `[1/2,2]`. Hors de cette plage, les preuves conservent la comparaison exacte sans former de cube binary64. En particulier, la borne traite C0132 comme un cubique alors que le terme linéaire explique presque tout le déplacement.

| Grandeur | Critère de publication |
| --- | --- |
| Qualité de la racine relative | L’oracle estime l’erreur de `sigma` face à la racine encadrée. Le code exige `|F(sigma)−g|/g≤32 ε` avec une marge interne de `8 ε`, où `ε=2⁻⁵²`. La pente logarithmique `sF′(s)/F(s)≥1` lie le résidu à l’erreur de racine. |
| Date | La somme et la différence calculées en binary64 sont finies. La date et la durée effective sont strictement croissantes et positives, respectivement. |
| Franchissement daté | `R_g=|F(h)−g|/g≤1/16` et `R_Q=|F(h)−g|/dQ≤1/1024`. Les budgets préservent quinze seizièmes de la distance et dix bits sous le quantum. La marge interne couvre l’alignement des exposants, les produits, la somme et l’arrondi de la durée effective. |
| Jet | Valeurs finies et écarts de valeur `≤dQ/1024` entre émission, consommation et lecture de gauche, ainsi qu’entre les continuations du quantifié à `sigma` et à `h`. Pentes et courbures comparées à leur amplitude maximale avec un budget relatif `1/1024` ou un pas sous-normal. La demi-courbure émise est comparée au coefficient quantifié correspondant. |

Le contrôle aligne les termes de résidu et les seuils avant la soustraction. Il évite les produits hors plage des coefficients avec les puissances de `h` et la formation de `r³`. La différence exacte de dates et celle effectivement arrondie sont vérifiées séparément. Dans les restaurations du lac, la soustraction est exacte par proximité des dates. Les budgets du jet comparent les expressions réellement utilisées en binary64, avec l’ordre historique des opérations ordinaires. Ces conditions locales supposent l’arrondi au plus proche et les sous-normaux actifs. Elles n’établissent ni une erreur globale de trajectoire ni un arrondi correctement représenté pour chaque polynôme signé. [Critères préalables](build-qss7-v5/CRITERES.md) · [Contrôle T1](scripts/qss7/calendar-admissibility.inc)

## Restaurations logistiques

Les deux grilles reproduisent les mêmes 164 restaurations dans le même ordre, sur 103 cellules. L’instrumentation T0 exécute le contrôle T1 en observation et enregistre son résultat, les paramètres du polynôme et la date programmée. Elle retrouve les séries T0 et T1 à l’identique, avec 164 contrôles acceptés et zéro diagnostic par grille. La diffusion pure déclenche zéro contrôle. Les quatre entrées géographiques ne déclenchent aucun calcul d’échéance par le chemin interne robuste d’E3. [Entrées hexadécimales et chemins](scripts/qss7/restorations-v5.tsv) · [Détails des 164 cas](build-qss7-v5/restorations-v5.json)

| Grandeur | Médiane | 95e centile | Maximum |
| --- | ---: | ---: | ---: |
| `abs(h−sigma)/sigma` | `9,930×10⁻⁵` | `2,574×10⁻³` | `6,009×10⁻³` |
| `abs(F(sigma)−g)/g` | `5,822×10⁻¹⁶` | `1,640×10⁻¹⁵` | `1,789×10⁻¹⁵` |
| `R_g` | `9,930×10⁻⁵` | `2,574×10⁻³` | `6,009×10⁻³` |
| `R_Q` | `4,959×10⁻¹⁷` | `9,648×10⁻¹⁷` | `1,015×10⁻¹⁶` |
| Borne cubique | `2,979×10⁻⁴` | `7,743×10⁻³` | `1,813×10⁻²` |

L’écart exact entre les deux jets continus atteint au plus `8,739×10⁻²⁰` en `X`, `1,137×10⁻²⁰` en `u` et `1,087×10⁻²¹` en `mu`. Le polynôme quantifié est constant sur ces cas et ses champs de gauche ont un écart nul. C0132 figure dans la trace à l’ordinal 110 en commençant à zéro. Son `R_g` est `6,390×10⁻⁴` et son `R_Q` `7,295×10⁻¹⁷`. C0234 est présent dans le modèle mais ne restaure aucune échéance dans cette trajectoire. Son sac historique, rejoué en fixture indépendante, est accepté et consommé avec `R_g=5,521×10⁻⁵` et `R_Q=3,356×10⁻¹⁷`. [Témoins historiques sous T1](build-qss7-v5/witness-t1.log)

## Oracles et non-régression

- La matrice compare addition, arrondi au plus proche avec départage au pair, différence exacte et différence native, ainsi que résidus et jets aux deux durées. Sur 183 entrées, elle retrouve 104 échéances admissibles, 14 durées nulles historiques, 23 absorptions, deux débordements, 39 refus par le résidu et un refus par le jet malgré un franchissement numériquement admissible. Elle couvre les fractions d’ULP, les demi-ULP, les changements de binade et les sous-normaux, à `2⁻⁹`, `2⁵³`, `2⁻³⁴⁸` et aux bornes du format. Les franchissements linéaires et quadratiques essaient le contrôle mathématique seul. La restauration de production P2 reste cubique. Les témoins du coordinateur couvrent l’interne, le sac simultané, les échéances robustes suivantes et la lecture après fermeture. [Matrice et représentations hexadécimales](build-qss7-v5/calendar-matrix.json) · [Preuves compactes](scripts/qss7/qss7-v5-evidence.json)
- Sur 10 820 résultats, 10 814 concordent exactement avec T0. Les six changements sont des diagnostics au seuil de qualité de racine de publication. T0 acceptait dans chacun des cas une durée sous-normale située dans le crochet de deux flottants adjacents. Les résidus exacts relatifs à `g` sont compris entre `3,22×10⁻⁹` et `0,6053`. Le calcul de la racine et les 52 anomalies historiques positives finies sont conservés. Les 1 535 cas de consommation ont exactement les catégories E3 de v4, avec deux vrais dépassements internes diagnostiqués et sept pertes ordinaires par annulation quantifiée. [Résultats et six entrées](build-qss7-v5/verification.json) · [Consommation](build-qss7-v5/consumption-oracle.json)
- C0132, C0234 et v2 restaurent une échéance consommée. Les deux témoins `k=±400` conservent leurs jets finis, l’égalité `q=X`, la pente et la demi-courbure émises ainsi qu’une prochaine échéance valide. Le cas historique d’absorption à `2⁻⁹` replie encore à une ULP et à `2⁵³` le repli historique reste immobile. Au même endroit, les restaurations absorbées reçoivent un diagnostic. [Témoins natifs](build-qss7-v5/witness-t1.log)
- Moteur 21/21 et graphes/6D 22/22. Les deux divergences historiques P0/P1 sont reproduites aux transitions 1 085 et 852 sur 30 000, avec les mêmes dates et chemins. Les deux tests 6D T1 passent les assertions historiques. Les suites d’observation native et datée passent. Les replays d’arbitrage, cycle de vie, simulation imbriquée et protocole rendent 0. Le banc d’échéance et celui de snapshot rendent 2, comme v4, car leurs assertions attendent un ancien blocage. [CTest](build-qss7-v5/t1/ctest.log) · [Graphes et 6D](build-qss7-v5/t1/graph-tests.log) · [Divergences](build-qss7-v5/6d-traces/6d-first-divergences.json) · [PDEVS](build-qss7-v5/protocol-results.json)

## Campagnes spatiales et Fastify

Les quatre entrées 7A‑BIS couvrent 449 cellules, 679 interfaces et 100 jours, avec le même quantum de densité `0,001 kg/km²`, les mêmes paramètres et conditions initiales. Les 101 dates journalières servent à la comparaison avec BDF. La grille fine comporte 1 001 dates. Les valeurs suivantes sont les maxima absolus, sauf bilan relatif pour la logistique.

| Scénario | Erreur locale `ρ` kg/km² | Pic RMS kg/km² | Erreur `B` kg | Cohérence `ρ−B/A` kg/km² | Bilan |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pur · 1 j | 0,00167012 | 0,000300607 | 0,000666200 | 0,000999962 | dérive `1,364×10⁻¹² kg` |
| Pur · 0,1 j | 0,00167012 | 0,000300607 | 0,000666200 | 0,000999981 | dérive `1,364×10⁻¹² kg` |
| Logistique · 1 j | 0,0304140 | 0,00300111 | 0,0276567 | 0,000999993 | erreur relative `3,405×10⁻⁵` |
| Logistique · 0,1 j | 0,0304140 | 0,00300111 | 0,0276567 | 0,000999999 | erreur relative `3,405×10⁻⁵` |

Les valeurs sont finies et positives ou nulles. Les seuils 7A‑BIS restent `0,10 kg/km²` pour la densité locale et la cohérence, `0,01 kg/km²` pour le pic RMS pondéré, `0,10 kg` pour la biomasse, `10⁻⁶` de dérive relative en pur et `10⁻⁴` d’erreur relative du bilan en logistique. La masse logistique croît jusqu’à `22 004,216115 kg` sous une capacité de `22 012,220797 kg`. P0 satisfait les deux campagnes pures. Ses deux campagnes logistiques dépassent les seuils de densité et de cohérence, avec des maxima fins de `1,04015` et `1,66680 kg/km²`. [Critères](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) · [Science T1](build-qss7-v5/t1/science.json) · [Science P0](build-qss7-v4/p0/science.json)

T1 égale T0 bit à bit sur les séries complètes et conserve les 90 698 valeurs communes à chaque paire de grilles. Les traces ordonnées concordent dans les triplets sans lecture datée, grille journalière et grille fine, et concordent avec T0, sur 209 960 pas physiques en pur et 670 744 en logistique. Les quatre requêtes réelles Fastify répondent HTTP 200, avec égalité des observations, provenance, configuration hydratée, gains, chemins et compteurs face au runner. Les deux fines concurrentes répondent aussi 200. Le contrôle de budget standard donne 422 en logistique fine et les entrées interdites donnent les codes 400 et 413 attendus. [Traces](build-qss7-v5/traces/summary.json) · [Vérification de parité](build-qss7-v5/verification.json) · [Fastify](build-qss7-v5/t1/http-replay/metrics.json)

## Performances en Release

Le protocole v4 est repris pour les trois variantes, avec un échauffement, dix répétitions séquentielles, rotation des variantes et inversion de l’ordre des scénarios à chaque tour alterné. Le temps `simulationMs` exclut la collecte mesurée par le runner. Les résultats donnent la médiane `[min–max]` et le MAD en millisecondes.

| Scénario | P0 | T0 | T1 |
| --- | --- | --- | --- |
| Pur · 1 j | 63,31 [58,42–69,45] · 1,80 | 67,17 [63,18–77,67] · 1,72 | 64,84 [61,94–70,01] · 0,99 |
| Pur · 0,1 j | 74,06 [69,30–93,82] · 1,89 | 77,30 [72,52–125,17] · 2,40 | 76,63 [69,77–95,96] · 3,03 |
| Logistique · 1 j | 265,18 [250,44–364,33] · 5,37 | 260,92 [247,54–357,95] · 11,35 | 268,72 [252,88–463,91] · 11,11 |
| Logistique · 0,1 j | 295,45 [285,52–542,35] · 5,47 | 305,06 [292,94–427,58] · 10,46 | 300,31 [290,06–575,13] · 4,43 |

Les médianes T1 par rapport à T0 vont de −3,5 % à +3,0 %, dans la dispersion du rejeu. Le chronométrage du contrôle dans T0 instrumenté, horloge comprise, donne une médiane de `1,7 µs` et un 95e centile de `2,0 µs` sur les deux grilles logistiques. Cent soixante-quatre appels représentent un ordre de grandeur de `0,28 ms`. Les échéances historiques positives et finies traversent le chemin de référence. [Mesures brutes](build-qss7-v5/performance-raw.json) · [Statistiques](build-qss7-v5/performance.json)

Le benchmark TCP Fastify T1 donne les médianes HTTP suivantes en millisecondes sur dix appels après échauffement. Les réponses font de `1,37` à `16,56` Mo, sous le plafond de `24 Mio`. [Mesures HTTP répétées](build-qss7-v5/performance-http.json)

| Scénario | HTTP médian `[min–max]` · MAD | JSON Fastify médian |
| --- | --- | ---: |
| Pur · 1 j | 1 048,47 [1 022,57–1 197,12] · 17,44 | 5,79 |
| Pur · 0,1 j | 1 589,14 [1 454,72–1 674,61] · 55,25 | 45,09 |
| Logistique · 1 j | 1 291,79 [1 228,11–1 514,99] · 61,86 | 8,16 |
| Logistique · 0,1 j | 1 812,11 [1 746,01–2 116,71] · 49,93 | 71,49 |

## Patch, garanties et décision

Le patch cumulatif porte sur `core.hpp` et `error.hpp`. Le delta à partir de P2/E3 est également fourni. Les deux passent `git apply --check` sur leurs bases respectives. L’application cumulative sur l’archive, en fins de ligne LF, reproduit les en-têtes compilés. Les empreintes SHA‑256 du patch cumulatif et du delta sont `131e64de0ff4a0038370794186a51d2aa3a53f726049f7fee360f7d7e3501bc1` et `fe458017d7d1f2b4548cd1bc78b2b1d6c3d695e0f2996a024ca7331a794f5acb`. Le moteur 7B conserve `a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4` pour `core.hpp`. [Patch depuis 7B](scripts/qss7/qss7-v5-t1.patch) · [Delta depuis P2/E3](scripts/qss7/qss7-v5-t1-from-p2-e3.patch)

T1 suppose le modèle monotone représenté du correctif et vérifie les écarts aux deux durées avec un diagnostic explicite. En dehors de ce chemin, les anomalies historiques de racines finies, les annulations quantifiées ordinaires, les horizons non représentables, la sélection générale des racines à signes mixtes et l’ordre global du coordinateur restent des sujets séparés. Les six diagnostics sous-normaux documentent le compromis de publication et demandent une décision de mainteneur si une politique de consommation de ce domaine devient nécessaire. Les replays et les seuils justifient une proposition de revue pour le domaine étudié. Aucun changement des sources de production, commit, push ou PR n’a été effectué.
