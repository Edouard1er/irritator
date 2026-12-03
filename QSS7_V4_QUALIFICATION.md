# Irritator · Qualification expérimentale QSS-7 v4

**Candidat retenu dans le banc isolé · P2/E3.** La restauration minimale et l’évaluation conditionnelle résolvent C0132, C0234, le contre-exemple v2 et les deux témoins natifs de consommation extrême. Les références des 22 tests graphes et 6D sont retrouvées. Les quatre campagnes spatiales satisfont les critères 7A‑BIS.

## 1. État de départ et preuves

Le dépôt était propre sur `diffusion`, au HEAD `bced52c30ffed7c474150f9603a1ef01810316c6`, en phase avec `origin/diffusion`. Le seul diff depuis `5ade668620b0bf70988b74b28c5aa85567ad15fc` ajoute les deux rapports QSS‑7 v3. Le moteur de référence a été reconstruit à partir du commit 7B. L’empreinte SHA‑256 du `core.hpp` de production est `a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4`. Les quatre sous-modules sont aux révisions déclarées. Git a émis un avertissement d’accès au fichier global d’exclusions Windows.

Les patches v2 et v3 ont été retrouvés, vérifiés avec `git apply --check` et recopiés avec l’oracle, la graine `0x137a2eb1` et les petits témoins sous [`scripts/qss7/`](scripts/qss7/). Leurs SHA‑256 respectifs sont `422fc4f75594ad121f80ba61dc6a95918fdf20dfcf182705421579c1d7aac9f2` et `c243afa73b1cc56c6fbd1903772697d0b0d5f53f0639e0ee7276459edb1a6043`. Les binaires v3 exacts ont fourni les témoins et le comparateur P1. Les résultats 7A‑BIS, 7A‑FINAL et v3, les fixtures d’origine et les CSV BDF ont été utilisés en lecture. [Banc v3](build-qss7-v3/REPRODUCE.md) · [Qualification 7A‑BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md)

## 2. Premières divergences 6D

Les deux replays instrumentés ont comparé les 30 000 premières transitions de chaque scénario. Chaque ligne contient date, identifiant, chemin et type. Pour QSS3, elle contient aussi le type de transition, les messages de chaque port et les états physiques avant et après. Les résultats des deux traces ont été comparés par ordinal. Le sac port 0, l’état continu, l’état quantifié, le quantum et l’ancienne date coïncident jusqu’à la première décision différente.

| Scénario | Premier écart | Atome et date de la transition externe | Première nouvelle date absolue en P0 → P1 | Première transition à une date différente | Premier sac différent sur le même atome |
| --- | ---: | --- | --- | ---: | ---: |
| Pur | 1 085 | `77309411345` · `root/C1/B` · `0x1.767bd5939ec92p-12` | `0x1.8c70881e9856dp-4` → `0x1.8c70881e9853ep-4` | 1 675 | 1 713 |
| Logistique | 852 | `150323855394` · `root/C2/B` · `0x1.767e7988aa7b0p-14` | `0x1.7fb7204ea11cap-4` → `0x1.7fb7204ea116dp-4` | 1 587 | 1 625 |

| Scénario | Crochet exact de la racine, encodages binary64 | Erreur relative P0 → P1 | Résidu normalisé par la somme des modules P0 → P1 |
| --- | --- | --- | --- |
| Pur | `3fb8afa0c4904b52` à `3fb8afa0c4904b53` | `6,59×10⁻¹⁵` → `1,70×10⁻¹⁶` | `6,62×10⁻¹⁵` → `1,71×10⁻¹⁶` |
| Logistique | `3fb7f5980b03eec2` à `3fb7f5980b03eec3` | `1,39×10⁻¹⁴` → `8,06×10⁻¹⁷` | `1,40×10⁻¹⁴` → `8,12×10⁻¹⁷` |

P1 remplace dans les deux cas une durée positive et finie. Les résidus historiques dépassent `8 ε` avec la normalisation v3 par le maximum de la cible et de la somme positive. Les dates changent avant les sacs. Les 30 000 premières transitions gardent le même ordre d’identifiants sur les deux traces, avec des dates puis des messages différents. La décision se produit dans `external()` sur le sac physique, alors que le chemin passif lit des valeurs à partir d’états encore identiques à cet endroit. Les tests échouent ensuite sur le maximum de `|ρ−B/A|`, à `0,00131129209635` en pur et `0,00128903025721` en logistique sous P1. P2 préserve les durées positives et les deux tests d’origine passent. [États, sacs et calculs exacts](scripts/qss7/6d-first-divergences.json)

## 3. Politiques de racine et témoins

| Variante | Intervention | C0132, C0234, contre-exemple v2 | Consommation à `k=±400` | Graphes et 6D | Campagnes conformes |
| --- | --- | --- | --- | ---: | ---: |
| P0 | Résolution 7B | Échéances perdues | Externe historique `−0` / NaN | 22/22 | 2/4 |
| P1 | v3 exact, contrôle des durées finies dans le domaine monotone | Restaurés | États continu/quantifié nuls ou infinis | 20/22 | 4/4 |
| P2/E0 | Restauration sur résultat historique inutilisable | Restaurés | États continu/quantifié nuls ou infinis | 22/22 | 4/4 |
| P2/E3 | Même racine, évaluation conditionnelle | Restaurés et consommés | Jet fini, états cohérents, date suivante valide | 22/22 | 4/4 |

C0132 et C0234 restaurent des durées proches de `2,40106×10⁻¹⁶` et `3,79841×10⁻¹⁶`, puis émettent un jet et réinitialisent `q=X`. Le troisième témoin emploie le message `(2⁻⁶⁰⁰, 0,875, 3)` depuis `X=q=0` avec `dQ=2⁻¹⁰⁰`. Sa racine est entre `2⁻⁵⁰` et `2⁻⁴⁹`. La borne `2⁵⁰⁰` de v2 conduisait à `2⁴⁴⁴` après 56 bissections. Le solveur repris de v3 restreint son intervalle dans l’ordre des encodages binary64 et contrôle le signe à chaque décision. [Témoins P2/E3](build-qss7-v4/witness-p2-e3.log) · [Analyse exacte des trois témoins](build-qss7-v3/witness-roots.json)

Dans P2, `+∞`, NaN, une durée négative et `±0` arrivent au filtre du domaine. La restauration exige un état strictement intérieur, des coefficients finis et orientés valides, et un résultat représentable. Un zéro au contact exact, un état hors quantum ou un `sigma` d’entrée nul garde la sémantique historique. Une durée historique positive et finie passe directement. Le résultat scientifique et la comparaison 6D justifient de conserver P2 comme politique de racine. P3 reste une éventualité de recherche ciblée sur les anomalies finies recensées.

## 4. Domaine relatif et oracle explicite

Avec `p=|pu|>0`, orienter l’erreur `X−q` par le signe de `pu` et chercher `F(s)=p·s³/3+a·s²+b·s=g`. P2 exige `a≥0`, `b≥0`, `g>0` finis et une marge finie depuis l’intérieur. Il vérifie aussi que la mise à l’échelle initiale `mu/2` est réversible. Le domaine concerne les coefficients représentés après les calculs natifs. Dans ce domaine, `F` est strictement croissante pour `s>0` et l’inverse a une condition relative au plus égale à un car `sF′(s)≥F(s)`. Sous arrondi au plus proche et sous-normaux actifs, les signes hors enveloppe préservent le crochet. L’arrêt utilise une comparaison du résidu ou deux flottants adjacents. Le banc considère `32 ε` ou le crochet adjacent, et traite les racines hors plage et les signes indécidables aux bornes comme des diagnostics.

La campagne v3 a été réexécutée. P1 reproduit les 10 820 résultats acceptés, le maximum relatif `1,974247095439206×10⁻¹⁵` hors crochet, les 134 contrôles de raffinement et le diagnostic ambigu à la borne inférieure. L’oracle utilise des entiers exacts pour les coefficients dyadiques et une suite de Sturm pour les autres polynômes. La comparaison P2/E0 et P2/E3 donne les mêmes durées et les mêmes statuts sur cette campagne.

| Classe | Entrées directes du solveur, durée historique fournie au banc | Transition externe avec solution historique réelle |
| --- | ---: | ---: |
| Racine restaurée | 5 535 | 248 |
| Historique positif satisfaisant le contrôle | 4 097 | 52 |
| Anomalie finie historique conservée | 1 | 51 |
| Hors domaine, chemin historique | 0 | 175 |
| Diagnostic attendu | 623 | 38 |
| Nouvel échec | 0 | 0 |

Le défaut du banc v2 et les deux anomalies 6D sont expliqués par des comparaisons à l’oracle, même lorsque P2 privilégie le comportement historique. Les cas à signes mixtes, quadratiques, au contact et hors état fini restent en dehors de la garantie de restauration. [Rejeu P1](build-qss7-v4/roots-campaign-p1.log) · [Classement par entrée](build-qss7-v4/factorial-roots.json)

## 5. Évaluation et consommation

`external()` forme les puissances de `e` pour `X` et `q`, puis décale `mq`. `internal()` forme `sigma²` et `sigma³` pour `X`, `u`, `mu` et les coefficients quantifiés copiés. `lambda()` appelle `physical_output()`, qui calcule le jet avant la transition. L’observation native appelle le polynôme depuis `physical_origin`. Historiquement, elle multiplie certains coefficients avant de former toutes les puissances. C’est pourquoi elle garde une valeur finie sur les deux témoins `k=±400` même quand la sortie physique et l’état interne échouent. L’évaluation d’interpolation générale en aval n’entre pas dans la garantie de ce banc.

E3 garde l’expression et l’ordre historiques pour une durée nulle ou comprise en magnitude dans `[2⁻¹²⁸,2¹²⁸]`, avec chaque coefficient nul ou de magnitude dans `[2⁻²⁵⁶,2²⁵⁶]`. Les produits non nuls de ces chemins, jusqu’au cubic et à ses facteurs `1/3`, `1/2` et `2`, sont dans la plage normale. Les entrées finies en dehors de cette enveloppe assemblent les exposants des termes avant conversion finale, ce qui protège des dépassements et sous-dépassements intermédiaires. Les termes sont additionnés en alignant les exposants des plus grands aux plus petits. Les mantisses sont arrondies en binary64. L’enveloppe historique protège la plage des produits, et les annulations restent conditionnées par la somme des modules.

Le banc de consommation comprend 1 535 entrées avec durées, puissances, sous-normaux, signes et compensations. Il contrôle les rationnels exacts des coefficients et durées réellement employés. Une erreur est jugée à l’échelle de la somme des termes ou du dernier demi-pas sous-normal. La perte d’un résultat non nul dans l’arrondi historique est relevée séparément. Le test de l’échéance interne suivante utilise l’oracle indépendant de racine.

| Évaluation de `X(s)` | Zéros incorrects | Infinis intermédiaires classés incorrects | NaN | Vrais dépassements rendus infinis |
| --- | ---: | ---: | ---: | ---: |
| E0, puissances historiques | 162 | 181 | 101 | 1 |
| E1, Horner | 1 | 0 | 0 | 2 |
| E2, mise à l’échelle systématique | 0 | 0 | 0 | 2 |
| E3, observation et décalage continu | 0 | 0 | 0 | 2 |

E1 résout les deux puissances extrêmes mais divise `pu` trop tôt sur un autre témoin sous-normal. Sur 512 jets ordinaires synthétiques, E1 et E0 diffèrent bit à bit pour 218 valeurs de `X` et 174 valeurs de `u`. La courbure est identique dans ce jeu. E3 conserve l’ordre historique dans le chemin ordinaire. Deux valeurs réellement hors plage sont diagnostiquées à `internal()` sous E3. Sept cas synthétiques de décalage quantifié ordinaire gardent une perte historique par annulation dans `q += mq·e + pq·e²`. Le terme `pq·e²` est normal, mais il disparaît dans la somme avant la compensation avec `q`. Ces cas délimitent la garantie et restent reproductibles dans la campagne. Pour la famille `s=dQ=2^k`, le replay natif de `k=±400` vérifie le jet réellement émis, `X`, `q`, `u`, `mu`, le polynôme quantifié et la prochaine échéance. [Oracle de consommation](build-qss7-v4/consumption-oracle.json) · [Comparaison ordinaire Horner](build-qss7-v4/horner-ordinary.json) · [Témoins E0](build-qss7-v4/witness-p2-e0.log) · [Témoins E3](build-qss7-v4/witness-p2-e3.log)

## 6. Date absolue et admissibilité

À `t=2⁻⁹` avec `sigma=2⁻⁶³`, la somme historique s’arrondit à `t`. Le calendrier 7B avance alors d’une ULP qui vaut quatre fois la durée demandée. À `t=2⁵³`, `sigma=1` et `sigma=2⁻⁶³` sont absorbés. `t+1` y vaut aussi `t`, ce qui rend le `nextafter(t,t+1)` historique immobile. Une durée nulle garde `t` dans les deux cas.

Dans le chemin restauré, P2 exige que `date + sigma` soit finie et strictement supérieure à `date`. Sinon, la transition renvoie `qss3_crossing_date_error`. Les témoins natifs vérifient ce diagnostic pour une racine perdue de taille `2⁻⁴⁰⁰` aux deux dates. Une somme acceptée garde l’arrondi natif au plus proche. La durée `sigma` sert à l’émission et à l’évolution interne, tandis que l’observation emploie la date effectivement représentée. E3 réévalue aussi la durée cubique suivante à partir de mantisses et d’exposants quand il consomme un pas sur son chemin robuste et contrôle cette date. La règle historique globale de planification et les micro-étapes restent en place. [Rejeu des dates et états](build-qss7-v4/witness-p2-e3.log)

La progression de la date est une condition nécessaire. Le témoin isolé à `t=2⁻³⁴⁸`, `pu=3·2⁸⁰⁰` et `dQ=(27/64)·2⁻⁴⁰⁰` montre qu’elle est insuffisante. La racine exacte vaut `¾·2⁻⁴⁰⁰`, la date programmée avance d’une ULP entière `2⁻⁴⁰⁰` et l’observation à gauche de l’événement vaut `2⁻⁴⁰⁰`. L’état interne consomme la durée restaurée et vaut environ `(27/64)·2⁻⁴⁰⁰`. Le prototype accepte encore cette date et laisse un écart physique d’un facteur `64/27`. Ces cas sont exclus de la garantie de consommation cohérente. L’extension de cette garantie demande un contrôle numérique de l’effet de l’arrondi de la date en plus du diagnostic d’absorption. [Témoin de progression insuffisante](build-qss7-v4/calendar-probe.log)

Pour une durée effective positive `h`, écrire `r=h/sigma`. Dans le domaine monotone, `F(h)/F(sigma)` est une moyenne pondérée de `r`, `r²` et `r³` avec des poids non négatifs. L’arrondi du calendrier peut donc ajouter une erreur relative jusqu’à `|r³−1|` sur la traversée, en plus de l’erreur de racine au temps relatif. L’égalité `h=sigma` supprime cette contribution. Pour `h≠sigma`, la borne permet de vérifier une tolérance physique explicite. Le prototype ne l’impose pas à l’exécution. Dans le témoin pur cubique, la borne est atteinte.

## 7. Requalification spatiale et non-interférence

Les quatre entrées originales ont conservé 449 cellules, 679 interfaces, les surfaces et la topologie, le quantum Q‑RHO `0,001 kg/km²` et l’horizon de 100 jours. Le contrôle confronte les séries natives aux BDF sur les 101 dates communes journalières. Les grilles fines contiennent 1 001 dates. Les valeurs ci-dessous sont les écarts maximaux absolus sous P2/E3.

| Scénario et grille | `ρ` local, kg/km² | RMS `ρ`, kg/km² | `B`, kg | `ρ−B/A`, kg/km² | Bilan |
| --- | ---: | ---: | ---: | ---: | --- |
| Pur · 1 j | 0,00167012 | 0,000300607 | 0,000666200 | 0,000999962 | Dérive `1,364×10⁻¹² kg` |
| Pur · 0,1 j | 0,00167012 | 0,000300607 | 0,000666200 | 0,000999981 | Dérive `1,364×10⁻¹² kg` |
| Logistique · 1 j | 0,0304140 | 0,00300111 | 0,0276567 | 0,000999993 | Écart relatif maximal `3,405×10⁻⁵` |
| Logistique · 0,1 j | 0,0304140 | 0,00300111 | 0,0276567 | 0,000999999 | Écart relatif maximal `3,405×10⁻⁵` |

Les grandeurs sont finies et non négatives. Les seuils sont `0,10 kg/km²` en erreur locale et en cohérence, `0,01 kg/km²` en RMS, `0,10 kg` pour la biomasse, `10⁻⁶` de dérive relative en diffusion pure et `10⁻⁴` en erreur relative du bilan logistique. La masse logistique croît et atteint `22 004,216115 kg`, sous la capacité de `22 012,220797 kg`. Sur la grille fine, les maxima historiques en logistique étaient `1,04015 kg/km²` pour `ρ` et `1,66680 kg/km²` en cohérence. P1 donnait respectivement `0,0577815` et `0,0010000 kg/km²`. [Science P2/E3](build-qss7-v4/p2-e3/science.json) · [P2/E0](build-qss7-v4/p2-e0/science.json) · [P1](build-qss7-v4/p1/science.json) · [P0](build-qss7-v4/p0/science.json)

Chaque scénario donne 90 698 valeurs communes identiques bit à bit entre les deux grilles. Les sorties P2/E0 et P2/E3 sont identiques sur les quatre séries complètes. Le banc de non-interférence 7A‑FINAL donne 209 960 pas physiques en pur et 670 744 en logistique dans chacun des triplets sans lecture datée, sur grille journalière et sur grille fine. Après projection des contrôles, les empreintes des dates et transitions physiques ordonnées, des messages et des onze champs QSS3 coïncident au sein de chaque triplet. Les quatre séries du banc concordent aussi avec celles du runner. Le changement de trajectoire logistique face à P0 relève du changement de moteur. [Non-interférence](build-qss7-v4/traces/summary.json) · [Parité du runner](build-qss7-v4/parity.json)

## 8. Suites historiques, API et carte 7B

| Vérification | Résultat du rejeu |
| --- | --- |
| CTest du moteur | 21/21 sous P0, P2/E0 et P2/E3. P1 avait 21/21 dans le banc v3. |
| Graphes génériques et 6D | 22/22 sous P0 et les deux P2, 20/22 sous P1. Références d’assertion intactes. |
| Observation native et datée | Deux suites réussies sous P2/E3. |
| Bancs PDEVS et simulation imbriquée | Arbitrage, cycle de vie, protocole et imbriqué réussis. Échéance et snapshot rendent 2, comme les deux références, car les cas attendent un ancien blocage. |
| Runner historique | 88/91 sous P2/E3. Mêmes cas `hierarchy-sum`, `hierarchy-nested` et oracle à 7/10 que le rejeu de référence apparié v3. |
| Fastify historique | 66/67 sur le rejeu séquentiel. Le scénario scientifique TCP à 7/10 reproduit l’échec de référence. |
| Carte 7B | 8/8, preuve de provenance 7B et 90 698 valeurs communes revérifiées. |

Le rejeu HTTP des quatre campagnes P2/E3 réussit sur `POST /api/v2/graph-generic/run`, avec les observations, chemins, paramètres hydratés, provenance et compteurs identiques aux réponses natives. Les deux requêtes fines concurrentes répondent en HTTP 200. Les réglages injectés par le client et la grille native incompatible donnent les rejets attendus. La logistique fine sans activation 7A‑BIS donne HTTP 422. Le premier passage, pendant les compilations et d’autres tests, a rencontré HTTP 504. Le passage séquentiel a réussi avec les mêmes budgets. L’empreinte expérimentale de P2/E3 est `d9484eb68cb5f78743322751c305042c8289122a47e78f067f7c25a451473baa`. [CTest P2/E3](build-qss7-v4/p2-e3/ctest.log) · [Graphes P2/E3](build-qss7-v4/p2-e3/graph-tests.log) · [Protocole](build-qss7-v4/protocol-results.json) · [Runner](build-qss7-v4/p2-e3/historical-runner.log) · [API](build-qss7-v4/api-tests-replay.log) · [HTTP](build-qss7-v4/p2-e3/http-replay/metrics.json) · [Tests carte](build-qss7-v4/7b-frontend.log) · [Provenance de production](build-qss7-v4/7b-reference.log)

## 9. Performances répétées

Les quatre runners ont les mêmes options flottantes MSVC x64 Release et rejouent les mêmes requêtes avec la collecte 7A‑FINAL. La campagne est séquentielle, un échauffement par couple scénario-variante puis dix répétitions avec rotation des variantes et inversion de l’ordre des scénarios un tour sur deux. Le temps affiché comme calcul est `simulationMs`, soit le temps d’avancement diminué de la collecte mesurée par le runner. Il inclut le reste du coût de contrôle DEVS. Chaque cellule donne la médiane `[minimum–maximum]` et le MAD, en millisecondes.

| Scénario | P0 | P1 | P2/E0 | P2/E3 |
| --- | --- | --- | --- | --- |
| Pur · 1 j | 73,7 [64,5–120,1] · 6,2 | 134,6 [105,6–261,6] · 15,2 | 74,7 [65,8–183,9] · 6,6 | 83,9 [68,7–136,4] · 13,5 |
| Pur · 0,1 j | 92,3 [69,0–178,5] · 14,3 | 142,3 [126,2–206,0] · 14,4 | 93,2 [70,0–159,6] · 12,5 | 85,9 [72,4–151,8] · 8,1 |
| Logistique · 1 j | 323,9 [261,9–765,9] · 38,6 | 707,1 [600,0–1 669,0] · 99,4 | 378,0 [255,6–659,2] · 82,1 | 377,1 [262,6–537,6] · 86,4 |
| Logistique · 0,1 j | 342,1 [288,1–684,2] · 40,2 | 764,5 [597,3–1 391,5] · 167,1 | 396,3 [301,5–1 012,6] · 71,6 | 369,5 [308,5–897,2] · 36,7 |

P1 coûte de 1,54 à 2,23 fois P0 sur l’avancement médian. P2/E3 se situe de 0,93 à 1,16 fois P0. Les dispersions et les compteurs de trajectoire limitent l’interprétation d’un écart faible entre les deux P2. En ordre de tableau, les médianes P2/E3 de collecte valent 73,5, 375,1, 83,7 et 401,4 ms. Les médianes de sérialisation native valent 5,8, 47,3, 9,2 et 82,5 ms. Le détail inclut la génération, le chargement, l’initialisation et le temps de bout en bout du processus. [Mesures brutes](build-qss7-v4/performance-raw.json) · [Statistiques](build-qss7-v4/performance.json)

Le profilage a recompilé l’unité de simulation dans un exécutable séparé et revérifié l’égalité des observations avec chaque runner ordinaire. Les décomptes ci-dessous se répètent sur les deux grilles. Les appels historiques incluent les degrés réduits. La colonne mise à l’échelle compte les évaluations de la valeur continue et les décalages quantifiés sur le chemin E3.

| Scénario | Variante | Appels historiques | Appels robustes | Recherches avec crochet | Finies remplacées | Restaurées | Diagnostics | Mises à l’échelle E3 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pur | P0 | 117 845 | 0 | 0 | 0 | 0 | 0 | 0 |
| Pur | P1 | 117 686 | 69 834 | 27 740 | 27 740 | 0 | 0 | 0 |
| Pur | P2/E0 et P2/E3 | 117 845 | 0 | 0 | 0 | 0 | 0 | 0 |
| Logistique | P0 | 422 930 | 0 | 0 | 0 | 0 | 0 | 0 |
| Logistique | P1 | 422 513 | 262 601 | 164 975 | 164 823 | 152 | 0 | 0 |
| Logistique | P2/E0 et P2/E3 | 423 116 | 164 | 164 | 0 | 164 | 0 | 0 |

Le chronométrage échantillonne un appel sur 127 et inclut le coût de l’horloge. Pour P1, le solveur robuste avec sa certification prend en moyenne de `0,74` à `0,81 µs` par appel en pur et de `1,09` à `1,24 µs` en logistique. Le bloc de vérification inclut ce solveur quand il est appelé. Sous P2, le bloc de décision est échantillonné autour de `21 à 38 ns` par appel cubique selon la variante et la grille. Les appels robustes P2 en logistique sont trop rares pour une estimation fine avec deux échantillons par configuration. Les compteurs indiquent d’où vient la baisse du coût, avec 164 recherches et aucun remplacement fini contre 164 975 recherches sous P1. Aucun chemin polynomial mis à l’échelle n’est déclenché sur les quatre campagnes. [Compteurs et temps échantillonnés](build-qss7-v4/profile.json)

Un second chronométrage mesure la latence TCP réelle de P2/E3 sur Fastify, avec échauffement et dix appels séquentiels par scénario. Le temps HTTP inclut l’API et le sous-processus. La colonne JSON Fastify vient de `Server-Timing`. Les temps sont en millisecondes.

| Scénario | HTTP médian `[min–max]` · MAD | JSON Fastify médian |
| --- | --- | ---: |
| Pur · 1 j | 1 111,4 [1 030,3–1 403,8] · 46,6 | 6,2 |
| Pur · 0,1 j | 1 581,8 [1 448,0–1 986,8] · 56,3 | 45,0 |
| Logistique · 1 j | 1 359,3 [1 250,7–1 694,6] · 67,7 | 8,3 |
| Logistique · 0,1 j | 1 943,5 [1 738,8–2 192,5] · 17,3 | 68,8 |

Les quatre réponses de qualification HTTP font `1 365 070`, `11 498 090`, `1 871 363` et `16 564 237` octets, sous la limite de 24 Mio. [Campagne HTTP appariée](build-qss7-v4/performance-http.json)

## 10. Décision

Conserver P2/E3 en banc isolé. Il rétablit les trois échéances et leurs transitions natives, retrouve les références graphes et 6D, satisfait les quatre campagnes et réduit nettement le coût de v3. Le témoin à trois quarts d’ULP établit une incohérence physique sur une échéance que le prototype accepte. La correction relative et le contrôle de progression ne suffisent donc pas à proposer l’intégration de cette version. Les anomalies finies historiques et les sept annulations ordinaires restent des limites de périmètre distinctes. [Note mainteneur](QSS7_V4_MAINTAINER_NOTE.md)

Les journaux détaillés et la décision sont indexés dans la [recette de reproduction](build-qss7-v4/REPRODUCE.md).

## 11. Différentiel, reproduction et état Git

Le patch exact de P2/E3 touche `core.hpp` et `error.hpp` dans la copie de laboratoire, avec 274 insertions et 13 suppressions. Sa somme SHA‑256 est `1669dc2e7e70bf5f23bd758a6aa0cd4ac57d825bfa13d35eb0f926c8085bf2d7`. Le patch P2/E0 est fourni pour isoler le changement de résolution et le contrôle de date. Les scripts exportent les deux à partir des copies sources. Les rapports et témoins durables sont les seuls ajouts visibles par Git. La branche, le HEAD, l’index, les données et sources de production ainsi que l’empreinte 7B restent à l’état initial. Aucun commit ni push n’a été effectué. [Patch P2/E3 exact](scripts/qss7/qss7-p2-e3.patch) · [Patch P2/E0](build-qss7-v4/qss7-p2-e0.patch) · [Empreintes des entrées](build-qss7-v4/hashes.json) · [Commandes](build-qss7-v4/REPRODUCE.md)
