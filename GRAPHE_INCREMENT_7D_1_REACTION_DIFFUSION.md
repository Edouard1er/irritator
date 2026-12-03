# Irritator · Graphe 7D.1 · Réaction-diffusion

**Décision C au 4 décembre 2026. Aucun des deux profils ne satisfait tous les critères 7D.1.** P0 et P1 réussissent chacun 11 des 12 fixtures. Dans L6, les deux donnent le même écart de production nette à 7 j, **+0,002752662 kg** pour une limite de **0,002500000 kg**. Le bilan global ferme à **1,42 × 10⁻¹⁴ kg**. QSS-7 v5 retrouve sa qualification historique de trajectoire à 100 j sur H, sur les critères 7A-BIS. Cette preuve et le résultat L6 portent sur des critères scientifiques distincts. Le mode cartographique de réaction-diffusion et le couplage 7D.2 restent en attente de qualification. [Critères préalables](scripts/guiers/CRITERES_7D_1.md) · [Résultats détaillés](build-graphe-7d-1/qualification.json)

## Audit et provenance

Sur `diffusion`, `HEAD`, `origin/diffusion` et la branche distante lue via le connecteur GitHub correspondaient à `79cd43c4cab227ebde7c90cd2bde878fc8edcac6`. L’index et la copie de travail étaient propres. Le terminal ne rejoignait pas GitHub en HTTPS. Le moteur de production, les données du lac, les services et l’interface sont restés à cette référence. [Commit distant](https://github.com/Edouard1er/irritator/commit/79cd43c4cab227ebde7c90cd2bde878fc8edcac6)

| Travaux audités | Élément repris |
| --- | --- |
| 6D, gain et observation | `Cell` et `Edge` en composition QSS3, avec gains terminaux pour observer les polynômes linéaires en leurs coefficients. [6D](GRAPHE_INCREMENT_6D.md) · [Intégration du gain](GRAPHE_INCREMENT_6D_GAIN_OBS_INTEGRATION.md) |
| 7A et 7A-BIS | Domaines HydroLAKES, paramètres surfaciques hydratés en double, CSV BDF de 101 dates. Le quantum fixe en kg amplifiait l’erreur dans les plus petites populations. [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) · [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) |
| 7A-TER, 7A-FINAL et 7B | Les témoins des premières propositions QSS-7 v1 et v2 sont repris via le rapport 7A-TER et l’audit v3. La lecture après fermeture sépare l’erreur de restitution de la racine perdue. 7A-FINAL écarte v2 après dépassement de Horner dans son domaine déclaré. 7B fixe le profil de référence. [7A-TER](GRAPHE_INCREMENT_7A_TER_QUALIFICATION.md) · [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) · [7B](GRAPHE_INCREMENT_7B.md) |
| QSS-7 v3 à v5 | v3 restaure C0132 et C0234 et modifie certaines échéances positives ordinaires de 6D. v4 P2/E3 conserve ces échéances et traite les consommations extrêmes dans son domaine. v5 T1 contrôle la racine, la date publiée et le jet consommé sous les conditions de son protocole. [v3](QSS7_V3_QUALIFICATION.md) · [v4](QSS7_V4_QUALIFICATION.md) · [v5](QSS7_V5_QUALIFICATION.md) |
| 7C et 8C.1 | En 7C les sorties orientées peuvent être tracées par morceaux après fermeture. En 8C.1 les flux diffusifs sont intégrés sur les messages réellement émis, et le débit de prélèvement alimente à la fois la dérivée et le cumul. Cette dualité est reprise pour la réaction. [7C](GRAPHE_INCREMENT_7C.md) · [8C.1](GRAPHE_INCREMENT_8C_COUPLAGE_PECHE.md) |
| 8C-N.1, 8C-N.2 et 8C.2 | En J, le jet devient négatif avant son échéance. Le schéma SSPRK expérimental contrôle sa version linéaire sous une borne de pas, avec limites aux sous-normaux et sur les budgets. 8C.2 lie le moteur de référence et clôture le sac avant les lectures de stock et d’inventaires. Les captures et leurs transferts conservent leurs recettes propres. [8C-N.1](GRAPHE_INCREMENT_8C_N_POSITIVITE.md) · [8C-N.2](GRAPHE_INCREMENT_8C_N2_NATIF.md) · [8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) |
| Schaefer et plan expérimental | Le témoin analytique historique Schaefer utilise un taux mensuel, une capacité totale et un prélèvement proportionnel à l’effort. La nouvelle comparaison reprend l’idée des témoins analytiques, avec une capacité locale surfacique et des unités journalières propres. [Schaefer](oracles/schaefer_8o_oracle.py) · [Plan expérimental](docs/PLAN_EXPERIMENTAL.md) |

Le domaine H compte 449 populations, 679 interfaces et 220,122207973 km². Les requêtes 7A-BIS conservent les identifiants, les doubles des surfaces et des conductances. La densité initiale vaut 5 kg/km² au sud et 20 au nord, pour 3 493,759238073 kg. Le seuil de séparation est 1 781 074,472788653 m en UTM. La capacité surfacique commune de 100 kg/km² donne 22 012,220797308 kg. Le taux vaut 0,1 j⁻¹ et le quantum surfacique 0,001 kg/km². Le rejeu historique porte sur 100 j. À C0083, l’aire vaut 4,256699646 m² et le quantum vaut 4,256699646 × 10⁻⁹ kg. Ces valeurs sont des paramètres expérimentaux. [Requête historique conservée](build-graphe-7a-bis/campaign/logistic-qrho-0.001/grid-1/request.json) · [Empreintes des références](build-graphe-7d-1/historique/comparaison.json)

## Système continu

Pour une population, $\rho_i=B_i/A_i$, $K_i=A_i\kappa_i$ et

$$
\dot R_i = r_i B_i(1-B_i/K_i) = A_i r_i\rho_i(1-\rho_i/\kappa_i),
\qquad D_i=\sum_j G_{ij}(\rho_j-\rho_i),
\qquad \dot B_i=\dot R_i+D_i .
$$

Les biomasses et capacités locales sont en kg, les surfaces en km², les densités et capacités surfaciques en kg/km², les taux en j⁻¹, les conductances en km²/j et les débits en kg/j. Le contrat générique valide les nombres finis, $A_i>0$, $r_i\geq0$, $\kappa_i>0$ et les capacités, gains et quanta dérivés. Le terme logistique est une production nette. Les paramètres peuvent varier par population sans relation postulée avec les habitats.

Le champ est localement lipschitzien. Sur la face $B_i=0$ de l’orthant positif, $\dot R_i=0$ et $D_i=\sum_j G_{ij}B_j/A_j\geq0$. Cette condition sur chaque face rend l’orthant invariant. La symétrie $G_{ij}=G_{ji}$ annule la diffusion dans $\dot M=\sum_i\dot R_i$. Comme $\dot M\leq(\max_i r_i) M$ dans l’orthant, un état initial fini admet une solution sur tout horizon fini.

Pour une cellule isolée avec $r>0$, zéro est un équilibre instable aux perturbations positives et $K$ attire tout stock initial strictement positif. Pour $B_0>0$, $B(t)=K/[1+(K/B_0-1)e^{-rt}]$. Avec $B_0=0$ elle reste vide. Avec $r=0$ tout stock isolé est stationnaire. Entre 0 et $K$ la réaction est positive, à $K$ elle s’annule et au-dessus elle est négative. La diffusion peut faire franchir localement $K$. La somme signée des réactions décide du sens de variation de la masse globale. Un excédent sur certaines cellules peut compenser la production des autres.

Avec $\kappa$ commune, $\rho_i=\kappa$ est un équilibre et $\rho_i=0$ en est un autre. En diffusion pure sur une composante connexe, toute densité uniforme est un équilibre, fixé asymptotiquement par la masse et la surface. Si les capacités diffèrent, $B_i=K_i$ annule les réactions, mais laisse des échanges entre densités différentes. À l’équilibre, la réaction locale peut être compensée par la divergence des flux, et la somme des réactions est nulle.

## Composition native et bilans

Le banc réemploie le constructeur de `graph-generic.cpp`, la vérification des couplages et les fichiers IRT historiques. L’intégrateur `B` publie son jet quantifié en kg, et `density` applique le gain $1/A_i$. La branche `rB` calcule $rB$, `r_over_kappa` puis `r_over_K` donnent $r/(\kappa A)$, et `B_squared` et `limitation` forment $(r/K)B^2$. `growth` soustrait cette limitation. `K` forme aussi $A\kappa$ pour l’observation historique. La composition évalue ainsi la partie $B/K$ sous forme développée. `derivative` somme l’émission de `growth` et la diffusion puis alimente le port physique de `B`. Pour une arête orientée de l’ID inférieur vers l’ID supérieur, `Edge/flux` émet $G(\rho_mathrm{source}-\rho_mathrm{cible})$ et `reverse` le jet opposé. [Cell](web/engine/runner/graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/Cell.irt) · [Edge](web/engine/runner/graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/Edge.irt) · [Sonde](scripts/guiers/7d-1/main.cpp)

Les ports physiques transportent des triplets $(a,b,c)$ de polynômes $a+bh+ch^2$ ancrés à la date d’émission. Le gain multiplie les coefficients, les sommes les alignent à la même date et les produits retiennent les termes jusqu’au degré 2. Pour des entrées $(a,b,c)$ et $(d,e,f)$, le produit émet $(ad,ae+bd,af+be+cd)$. L’état continu de `B` est $X+uh+mu h^2/2+p_u h^3/3$ jusqu’à la prochaine transition physique. Le moteur QSS3 cherche un contact entre ce continu et le jet quantifié à distance $dQ_B=A_i dQ_\rho$. Deux horloges restent observables, la prochaine échéance physique du modèle et la date réelle de chaque transition du coordinateur.

La sonde lit les émissions de `growth`, `flux` et `reverse` sur leurs ports routés. Pour chaque changement de jet, elle ajoute $h(a+bh/2+ch^2/3)$ au cumul, puis repart au même instant avec le nouveau triplet. Plusieurs émissions à la même date ont un intervalle de durée nulle. À la date restituée, les sacs physiques ont été épuisés. Le stock continu est évalué avec son état courant et les cumuls prolongés jusqu’à la date. Cette collecte passive ajoute zéro atome et zéro message. Elle évite l’approximation d’un intégrateur supplémentaire de production. Le bilan est également comparé à l’intégrale de la dérivée active lue dans `B`.

Le résidu local est $B_i(t)-B_i(0)-R_i(t)-I_{D,i}(t)$. Le bilan du lac retranche $\sum_i R_i$ à la variation de masse. Pour une zone fixe, le bilan ajoute le transfert cumulé sortant $Q_R$ et retranche la production de ses cellules. Les deux émissions opposées servent aux bilans locaux, et l’orientation des seules arêtes qui coupent le masque sert au bilan de zone. Les minima et maxima des segments de biomasse, de densité et de réaction sont évalués aux bornes et aux points critiques intérieurs. La densité quantifiée et le continu ramené à la surface sont aussi comparés sur leurs intervalles communs. La production négative reste une valeur physique.

## Références et rejeu à 100 jours

L’oracle utilise la solution exacte pour les stocks indépendants et un BDF creux SciPy 1.18.1 pour les autres configurations. Il reçoit les paramètres et dates, et intègre les densités, la production par unité d’aire et les flux orientés. Les tolérances $(10^{-9},10^{-11})$ puis $(10^{-11},10^{-13})$ contrôlent relative et absolue respectivement. L’absolue des cumuls d’arête est proportionnelle à la plus petite aire incidente. Les comparaisons de convergence et les références fines sont archivées séparément des réponses natives. Sur L6, l’écart de production totale entre les deux références est $1,67\times10^{-8}$ kg. [Oracle](scripts/guiers/7d-1/qualify.py) · [L6](build-graphe-7d-1/campagne/p0/L6/result.json)

Les quatre grilles fines retrouvent chacune exactement leur archive. Dans chaque paire journalière et fine, les 90 698 valeurs communes coïncident exactement. Les erreurs de trajectoire du tableau utilisent les dates BDF historiques. L’écart de cohérence utilise les 1 001 dates fines.

| Profil et scénario | Erreur locale ρ (kg/km²) | Pic RMS pondéré (kg/km²) | Erreur max. B (kg) | Écart max. ρ − B/A (kg/km²) |
| --- | ---: | ---: | ---: | ---: |
| P0 et P1, diffusion pure | 0,00167012 | 0,00030061 | 0,00066620 | 0,00099998 |
| P0, logistique | 1,04014851 | 0,00882399 | 0,05560078 | 1,66679718 |
| P1, logistique | 0,03041396 | 0,00300111 | 0,02765671 | 0,00100000 |

Sur P0, C0132 reste à 5 kg/km² au jour 2 contre 6,040148514 en BDF. La transition externe proche de 0,002105263 j perd la racine positive de l’ordre de $2,4\times10^{-16}$ j et retire l’échéance du tas. À 2,3 j, le jet quantifié reste à 5 tandis que le continu vaut 6,666797 kg/km². C0234 reproduit l’écart historique précoce de calendrier. Au jour 0,1, la lecture à date fermée ramène l’écart de cohérence de C0083 à 0,0004865 kg/km². La restitution passive prolongeait un brut antérieur au dernier sac et donnait un écart de 0,4739 kg/km². Les rapports historiques documentent les sacs exacts et isolent les motifs de calcul des racines de C0132 et C0234. Les restaurations T1 distinguent la qualité de la racine de sa conversion en date absolue et appliquent les budgets documentés. Le contrôle v5 rejoue 10 820 entrées de racines, retrouve six diagnostics supplémentaires proches des sous-normaux et compare les 1 535 cas de consommation archivés. [Parité 7D.1](build-graphe-7d-1/historique/comparaison.json) · [Diagnostic 7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) · [Corpus v5](build-graphe-7d-1/historique/corpus-v5/verification.json)

Les trajectoires P0 et P1 de L6 sont égales et leurs jets respectent la bande QSS. Les stocks et densités restent positifs. Le même écart existe donc avec et sans restaurations v5. La conservation, la convergence BDF, l’égalité des deux profils et l’effet du quantum sont compatibles avec une erreur de trajectoire du modèle quantifié.

## Fixtures L0 à L11

Tous les résultats indiqués sont communs aux deux profils. La répétition de chaque exécution retrouve les valeurs, segments et compteurs à l’identique hors mesures de processus. [Mesures non arrondies](build-graphe-7d-1/qualification.json)

| Cas | Résultat |
| --- | --- |
| L0 · croissance nulle | Production exactement nulle et dérive maximale de masse $3,55\times10^{-15}$ kg. |
| L1 · croissance isolée | À 20 j, 64,879081147 kg en natif et 64,878564428 kg en analytique. Erreur maximale de stock 0,000657916 kg. |
| L2 et L3 · équilibres | Stocks exactement égaux à 0 et à 100 kg respectivement à toutes les dates. Production exactement nulle. |
| L4 · stock au-dessus de K | De 150 à 104,723989920 kg à 20 j. Production nette −45,276010080 kg, débit initial −7,5 kg/j. |
| L5 et L7 · égalité des densités | Flux nul et passage du rapport d’échelle à deux aires. |
| L6 · deux densités, deux cellules de 1 km² | **Échec de production totale.** Stocks initiaux 5 et 20 kg, $G=0,05$ km²/j. À 7 j, 18,863026251 kg de production native contre 18,860273589 kg par BDF. Erreur maximale de stock 0,002139355 kg et pic RMS de densité 0,002140624 kg/km². Résidu local maximal $9,77\times10^{-15}$ kg, global $1,42\times10^{-14}$ kg, zone de la première cellule $4,44\times10^{-15}$ kg. |
| L8 · réalimentation | La cellule vide acquiert du stock par diffusion et sa production cumulée devient positive. |
| L9 · petite surface | Aire historique C0083, conductance synthétique reproduisant un taux sortant de 59,2969664 j⁻¹. Min. continu $2,15766\times10^{-5}$ kg, 7 173 micro-pas et bilan C0083 à $6,78\times10^{-20}$ kg. |
| L10 · hétérogénéité | Trois capacités et trois taux synthétiques, dont un nul. Validation contre BDF et bilans appariés. |
| L11 · frontières | Biomasse minimale $10^{-8}$ kg. La réaction de la cellule proche de $K$ traverse zéro lorsque la diffusion la fait passer au-dessus de $K$. La production totale à 7 j vaut −1,622559356 kg. |

Le contre-exemple L6 se rejoue avec [cette requête](build-graphe-7d-1/campagne/p0/L6/request.json). À 0,01 kg/km², le même cas réduit la charge de 126 à 81 micro-pas mais porte l’écart de production à **0,007334973 kg**, pour le même seuil. Les deux résultats rejetés sont conservés. Un raffinement sous 0,001 kg/km² sortirait du contrat générique historique et demanderait une décision expérimentale distincte. [Sensibilité](build-graphe-7d-1/campagne/p0/L6-qrho-0.01/result.json)

## Campagnes sur H et mesures

Les deux témoins indépendants passent leurs critères. En diffusion pure à 100 j et en croissance seule à 7 j, la masse et les résidus coïncident entre P0 et P1. En pur, le flux sortant cumulé de la zone nord atteint 31,569121512 kg et la zone sud reçoit la même quantité. Le plus grand résidu de zone vaut $1,53\times10^{-12}$ kg. En croissance seule, l’écart de production totale à la référence analytique vaut 0,065866502 kg à 7 j, sous la tolérance de 0,349375924 kg. Le plus grand résidu de zone vaut $6,37\times10^{-12}$ kg. L’échec de L6 ferme la progression de la nouvelle campagne combinée à 7, 30, 60 et 100 j. Le rejeu historique à 100 j reste disponible avec ses propres critères. [Diffusion seule](build-graphe-7d-1/campagne/p0/H-pure/result.json) · [Croissance seule](build-graphe-7d-1/campagne/p0/H-growth/result.json)

| Témoin | Masse finale (kg) | Production native (kg) | Modèles / connexions | Transitions / messages / micro-pas |
| --- | ---: | ---: | ---: | ---: |
| L6, 7 j | 43,863026 | 18,863026 | 44 / 52 | 763 / 289 / 126 |
| H, croissance seule, 7 j | 5 923,026564 | 2 429,267326 | 8 532 / 10 327 | 103 720 / 37 717 / 11 299 |
| H, diffusion seule, 100 j | 3 493,759238 | 0 | 12 987 / 16 601 | 1 460 382 / 550 913 / 209 960 |

Au passage P0 présenté, la construction, le natif avec suivi des segments et la collecte prennent respectivement 139, 126 et 34 ms en pur, contre 60, 20 et 2,6 ms en croissance seule. Les pics de working set du processus sont de 50,3 et 29,4 Mio. Les réponses occupent 5 958 093 et 402 601 octets. Ce sont des mesures par exécution instrumentée. La qualification historique utilise un autre protocole de collecte et ses temps ne sont pas comparés à ces mesures. Les CSV, JSON et tableaux de référence conservent les valeurs avant arrondi. Les courbes relient les dates observées, sans lissage. [Trajectoires, production, variance et flux](build-graphe-7d-1/figures/trajectoires.png) · [Comparaison des profils, bilans et calendrier](build-graphe-7d-1/figures/profils-et-bilans.png)

## Non-régression

- La recette 7C retrouve exactement **159 277 valeurs**, les témoins 8A et 8B sont identiques, et S0–S2 conservent leurs séries d’écologie et de pêche. Les fixtures 8C.1, les réserves 8B-R et les transferts 8C.2 sont rejoués. Le banc 8C.2 vérifie l’égalité des 57 configurations admissibles 8C-R avec les archives. [Égalité scientifique](build-graphe-7d-1/non-regression/egalite-scientifique.json) · [8C.1](build-graphe-7d-1/non-regression/fixtures-8c/qualification.json) · [8B-R](build-graphe-7d-1/non-regression/reserves/qualification.json) · [8C.2 et 8C-R](build-graphe-7d-1/non-regression/lac/qualification.json)
- Les quatre tests moteur ciblés et les 26 tests du runtime SIG historique passent. Node 24.22.3 vérifie TypeScript API et frontend. Les 57 tests Fastify et ProcessEngine et les 724 tests Vitest passent. [Moteur](build-graphe-7d-1/non-regression/moteur.log) · [SIG](build-graphe-7d-1/non-regression/sig.log) · [API](build-graphe-7d-1/non-regression/api.log) · [Vitest](build-graphe-7d-1/non-regression/vitest.log)
- Le runner passe 110 tests sur 113, dont les 22 tests 6D et graphe générique. Les trois écarts d’oracle historiques réapparaissent, deux à 9 contre 14 et un à 7 contre 10. La copie locale du test de catalogue redirige ses écritures vers les preuves 7D.1. [Runner](build-graphe-7d-1/non-regression/runner-final.log)
- Les 13 parcours Chrome ont un passage réussi sur l’ensemble des relectures. La première passe en réussit 11. Le rejeu UI retire la comparaison facultative de configuration avec un témoin antérieur à l’activation de `nativeRecovery`. L’égalité scientifique S0–S2 est contrôlée séparément par le runner. La recette des niveaux 1 et 2 réussit dans une copie de test qui attend la fin de l’import JSON avant de renommer le modèle. Cette attente lève la concurrence entre l’import et la saisie observée dans les replays du test original. [Premier passage](build-graphe-7d-1/non-regression/chrome-final.log) · [Rejeu UI](build-graphe-7d-1/non-regression/chrome-target.log) · [Rejeu des niveaux](build-graphe-7d-1/non-regression/chrome-levels-ready.log)

## Décision pour 7D.2

La réutilisation de `Cell` est faisable. Dans le parcours couplé, un incrément ultérieur devra relier le même débit biologique natif à l’intégrateur de stock et au bilan. La dérivée deviendra $\dot B_i=\dot R_i+D_i-\sum_f H_{fi}$. Le registre de 8C.2 conservera la responsabilité du cumul de prélèvement par portion, du stock dans les filets et du crédit aux pirogues en confluence. Le bilan attendu sera $M_mathrm{libre}+M_mathrm{filets}+M_mathrm{récupérée}=M_mathrm{initiale}+\sum_i R_i$ à date fermée. Les réserves continueront à contrôler l’admissibilité du programme, avec échange diffusif à travers leurs limites. Le contrat de signes et les frontières physiques devront être requalifiés avec capture. La borne SSPRK de 8C-N.2 a été démontrée pour le système linéaire diffusion–capture.

La décision sur le moteur reste à prendre séparément. Le dossier v5 soutient une revue de ses restaurations ciblées. Le contre-exemple L6 exige aussi de décider si un nouveau protocole de quantum peut être étudié avant un nouveau cycle de qualification. Les seuils de cette campagne restent ceux publiés avant les essais.

## Reproduction

Depuis la racine, avec MSVC x64 et Ninja, Node 24 et Python 3.12. Installer NumPy 2.5.5, SciPy 1.18.1 et Matplotlib 3.11.2 dans un environnement de recette. Le lanceur utilise les archives moteur 7A-FINAL et v5 déjà qualifiées et les requêtes et CSV BDF de 7A-BIS. Pour reconstituer P1 à partir des sources, suivre le protocole isolé v5 et vérifier l’empreinte du core **a4a6d93cda1f5a6fb24beeff7684592862711f9eb009e23a2d03862ebca6e87d**. Celle de P0 vaut **a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4**. Le résultat JSON conserve aussi l’empreinte de chaque archive binaire. [Lanceur](scripts/guiers/7d-1/replay.ps1) · [Construction isolée v5](build-qss7-v5/REPRODUCE.md)

Le lanceur complet a été rejoué depuis un dossier neuf, avec compilation des deux sondes, reprise des archives, exécution des fixtures et génération des graphiques. Les verdicts obtenus sont identiques. [Journal du lanceur](build-graphe-7d-1/rejeu.log)

```powershell
$python = (Get-Command python.exe).Source
& scripts/guiers/7d-1/replay.ps1 -Python $python -Output build-graphe-7d-1-rejeu
$node24 = (Resolve-Path build-guiers-tools/node.exe).Path
$runner = (Resolve-Path build-graphe-8c-2/runner/irritator-runner.exe).Path
$probe = (Resolve-Path build-graphe-8c-2/runner/guiers-probe.exe).Path
$api = (Resolve-Path build-graphe-8c-2/api/apps/api/src/app.js).Path
$out = 'build-graphe-7d-1-rejeu/non-regression'
& $node24 scripts/guiers/verify_experiment_7c.mjs $runner $probe $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
& $node24 scripts/guiers/verify_experiment_8a.mjs $runner $api "$out/replay-8a"
& $node24 scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
& $node24 scripts/guiers/verify_experiment_8c.mjs $runner "$out/fixtures-8c"
& $node24 scripts/guiers/verify_guiers_8c.mjs $runner $api "$out/guiers"
& $node24 scripts/guiers/verify_experiment_8b_r.mjs $runner $api "$out/reserves" build-graphe-8c/guiers
& $node24 scripts/guiers/verify_experiment_8c_2.mjs $runner "$out/fixtures-8c-2"
& $node24 scripts/guiers/verify_guiers_8c_2.mjs $runner $api "$out/lac" build-graphe-8c-r
& build-graphe-8c-n2/sig-historical-runtime/sig-python.exe -X utf8 -B -m unittest discover -s scripts/guiers -p 'test_*.py'
```
