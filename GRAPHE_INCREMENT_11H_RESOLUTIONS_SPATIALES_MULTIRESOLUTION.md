# Incrément 11H · Résolutions spatiales et modélisation multirésolution

## Verdict et périmètre

**GO sous réserves pour les expériences documentées.** La géométrie est validée de H‑500 à H‑50. La croissance homogène et la diffusion seule sur le lac ont des témoins numériques qualifiés à un jour jusqu’à H‑100. Les campagnes couplées de 100 pirogues sur sept jours ont terminé et leurs bilans ont été vérifiés jusqu’à H‑250. Le témoin H‑500 passe aussi l’oracle couplé indépendant. Les réserves géographiques natives à maille fine, la portabilité privée des instantanés et l’extension du domaine couplé restent ouvertes.

Branche `atelier01`, point de départ `8fbdee2bec2050c81e2da533b2c575cf3b9ba17d`. Référence historique 10F‑R.1 `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Les équations de 11C, les budgets de 11D.1, les règles réglementaires de 11E, le catalogue de 11F et les protocoles d’observation et de reprise de 11G à 11G.2 encadrent les essais.

## Audit et activation

| Couche | Hypothèse historique | Traitement 11H |
|---|---|---|
| SIG, `audit_sig.py` et `experiment_perimeter.py` | Grilles UTM, parties aquatiques et masque expérimental indépendant | Même contour HydroLAKES v1.0 objet 1520, EPSG:32628, origine métrique (0, 0), parties découpées par maille |
| Contrats spatial, SIG, écologie et couplage | Les identifiants C et les empreintes H désignent un graphe figé | Sélection explicite par identifiant et SHA‑256 du graphe. Un projet sans sélection continue de désigner H |
| Campagnes, filets, ports | Le graphe nautique et les géométries des filets sont communs au programme historique | Même programme, trajets, sites, ports et filets. Les portions de filet sont recalculées en mètres pour le graphe écologique sélectionné |
| Réserves | Listes de populations H, dictionnaires et indices historiques, pression native par cellule | Le parcours H conserve les règles de 11E. Les réserves historiques portent toujours leur maillage d’origine |
| Runner | 449 populations, 679 interfaces, surface minimale de 4 m² dans le parseur couplé | Le découpage garde les parties de surface positive. Le runner vérifie la représentabilité du gain de densité et du quantum de stock, puis les budgets de mémoire et de collecte |
| Archive et observations | Programmes, cartes d’archive et calendriers sur H, volumes proportionnels aux dates distinctes | Charge et sélection explicites, carte archivée vérifiée, lecture par date conservée. Le nombre de colonnes reste défini par les contrats et les longueurs sont calculées à partir du graphe |
| Instantanés | Identité de la charge native, du runner, du noyau et des collecteurs IRTG v1 | Même format. La charge identifie le graphe exact, le changement de résolution correspond à une nouvelle initialisation |

L’alias d’affichage H‑1000 désigne H historique. Les octets du contour canonique, des polygones et du résultat pur correspondent aux trois empreintes historiques. Sur ce poste, le contour a des fins de ligne CRLF dans la copie de travail. Le générateur vérifie l’empreinte canonique LF à la lecture. Les autres artefacts H sont vérifiés octet par octet. Les fichiers, identifiants et archives historiques n’ont fait l’objet d’aucune migration.

Le catalogue API charge les dossiers `H-<mètres>` de `GUIERS_REFERENTIALS_DIR`. Chaque dossier fournit un manifeste, un graphe, un fond de carte WGS84 et la géométrie scientifique métrique. Le serveur vérifie les trois empreintes, les dimensions, l’ordre des populations et l’identité des filets. Les dossiers séparés permettent de construire une résolution personnalisée hors ligne. L’activation se fait au redémarrage de l’API. La sélection parmi les référentiels actifs se fait à chaud dans le navigateur.

Une génération indépendante à 200 m a construit 6 704 populations et 12 205 interfaces. Elle utilise le même profil de construction et reste dans un répertoire d’essai séparé. [Génération personnalisée](build-atelier-11h/generation-personnalisee.log)

## Géométrie et graphe

Environnement mesuré sous Windows. Python 3.12.16, Shapely 2.2.0, GEOS 3.14.1, pyproj 3.8.0, PROJ 9.8.1 et pyshp 3.1.9. Un rejeu séparé de H‑500 reproduit le SHA‑256 de son manifeste, `90bf78493b3ceac2511782265d0af50e5b53dc978f9d07adb03378a49f1d07fc`. [Rapport de génération](build-atelier-11h/generation.log) · [Rejeu SIG](build-atelier-11h/reproductibilite.log)

Le générateur intersecte chaque carré métrique avec le lac. Il conserve chaque polygone de surface positive, avec l’identifiant de maille, les indices, la surface, la fraction humide, le centroïde et le point représentatif. L’identifiant de la partie comprend le condensat du WKB normalisé. Les contacts sont recherchés sur les côtés des carrés voisins et une interface exige une longueur commune supérieure à 1 µm, la tolérance SIG historique. Un contact ponctuel n’induit aucun échange. Le fichier métrique conserve les polygones et les géométries communes. Chaque arête est orientée de l’indice inférieur à l’indice supérieur.

Le contrôle compare la somme des surfaces, l’union des polygones et sa différence symétrique avec HydroLAKES. La tolérance est le maximum de 0,01 m² et de 10⁻⁹ fois l’aire du lac, soit environ 0,220 m². L’écart de somme reste inférieur à 10⁻⁶ m² pour les quatre maillages générés. Les manifestes contiennent les quantiles empiriques au rang le plus proche, le nombre de parties sous 4 m² ou sous 1 % de leur carré, les composantes du graphe, les statistiques de fraction humide, les rapports de rapidité et les proportions d’interfaces fragmentées. [Manifestes](build-atelier-11h/referentiels)

| Référentiel | Résolution | Surface humide (km²) | Populations | Interfaces | Surface minimale (m²) | max ΣG/A (j⁻¹) | Statut |
|---|---:|---:|---:|---:|---:|---:|---|
| H‑1000 | 1 000 m | 220,122207973 | 449 | 679 | 4,256700 | 59,2970 | Historique, témoin rejoué |
| H‑500 | 500 m | 220,122207973 | 1 335 | 2 209 | 0,00574204 | 3 762,895 | Géométrie, croissance, diffusion et témoin couplé indépendant |
| H‑250 | 250 m | 220,122207973 | 4 467 | 7 993 | 0,00574204 | 7 525,790 | Géométrie, croissance, diffusion et campagne témoin |
| H‑100 | 100 m | 220,122207973 | 24 430 | 46 434 | 0,00574204 | 18 814,474 | Géométrie, croissance et diffusion seule à un jour |
| H‑50 | 50 m | 220,122207973 | 92 914 | 180 958 | 0,000186596 | 1 074 430,872 | Géométrie validée, essais natifs exploratoires |

Les quatre maillages fins ont une composante connexe. Le maximum du tableau est `max_i Σ_j G_ij/A_i`, avec l’aire humide en km², le profil historique pour H et `D = 0,05 km²/j` pour les profils physiques. Dans les manifestes, les valeurs `fick-grid-normal` sont données par unité de diffusivité. Le maximum `maxFishingRatePerDayThreeNets` donne `Σ_f β L_fi/A_i` pour une occurrence simultanée de chacun des trois filets géométriques avec β = 0,05 km/j. Une flotte et ses calendriers peuvent produire d’autres valeurs. Les grandes valeurs de λ caractérisent les parties les plus rapides. Elles n’imposent aucun pas fixe au moteur.

## Diffusion, précision et conditions initiales

Le profil historique emploie `G = (0,05 km/j) × l`, où `l` est en km. Le facteur explicite de ce profil est sans dimension. Le profil de Fick expérimental emploie `G = D l/h`, avec `D` en km²/j et `l` et `h` dans la même unité. Les conductances sont symétriques. Le débit `G(ρ_i − ρ_j)` est inscrit dans les deux bilans avec signes opposés. À 1 km et avec les réglages cités, les deux expressions coïncident. À 500 m, 250 m et 100 m, à longueur commune identique, leur rapport vaut respectivement 2, 4 et 10. L’approximation emploie la distance normale des centres nominaux. Le manifeste mesure le désalignement des points représentatifs, les centroïdes hors polygone et les contacts fragmentés. La convergence de l’opérateur sur les cellules irrégulières reste à étudier séparément.

Le banc rectangulaire mesure les moyennes analytiques de cosinus sur les cellules. Il compare la décroissance exacte du mode discret à sa décroissance continue, puis QSS au mode discret. Le témoin à deux populations comprend une petite partie de chacun des maillages fins, initialement vide et alimentée par diffusion. Le même test H‑50 au quantum de 0,0000625 kg/km² atteint 855 410 sacs à J1 après modification du budget de 500 000 à 2 000 000. Le stock minimum observé est zéro, l’erreur maximale de densité est de 4,58 × 10⁻⁵ kg/km² et le bilan de masse est à 8,89 × 10⁻¹⁵ kg. [Solutions analytiques et quanta](build-atelier-11h/diffusion-budget.log)

Le témoin sur lac emploie une référence indépendante à opérateur creux. Elle résout par gradient conjugué un schéma de Crank–Nicolson en coordonnées symétrisées par l’aire, amorcé par deux demi-pas d’Euler implicite pour amortir les composantes rapides. Le doublement du nombre de pas donne une variation maximale ≤ 10⁻⁵ kg/km² pour le résultat de référence utilisé. À J1 les écarts QSS maximaux de densité pour `q = 0,00025` sont de l’ordre de 4 × 10⁻⁴ kg/km². Les erreurs maximales de stock et de flux, la RMS, le bilan local, les extrema et la bande de quantification sont conservés dans le journal. À H‑100, cette charge passe de l’arrêt à J0,852 sous 5 millions de sacs à 6 117 139 sacs sous un budget de 20 millions. Le quantum plus fin consomme 7 332 419 sacs. [Solveur indépendant et expériences](build-atelier-11h/lac-rannacher.log)

La référence discrète et la solution analytique continue répondent à deux questions différentes. Les essais du lac mesurent l’écart temporel de QSS pour chaque graphe fixé. Pour le mode 2D sur rectangle, l’erreur spatiale maximale du mode discret exact est de 0,02376, 0,007033 et 0,001833 kg/km² sur les côtés à 4, 8 et 16 cellules. Les ordres empiriques entre grilles consécutives valent 1,76 et 1,94. Ces valeurs découlent des solutions analytiques discrètes, sans contamination par l’erreur QSS. La géographie dérivée de HydroLAKES reste une donnée d’entrée. La validité écologique et l’incertitude empirique restent à qualifier séparément.

Le transfert utilise les intersections UTM. Sous l’hypothèse d’une densité uniforme par population source, un stock ou une capacité totale `X_i` contribue `X_i A_ij/A_i` à la cible. Les grandeurs intensives gardent leurs unités. Les passages H‑1000 → H‑500 et H‑500 → H‑250 donnent des résidus absolus de biomasse de 1,81 × 10⁻¹⁰ et 3,19 × 10⁻¹² kg. Les résidus de capacité sont de 2,07 × 10⁻⁹ et 2,18 × 10⁻¹¹ kg. Le fichier de transfert contient les deux empreintes et les poids de densité cibles. Le parcours Web permet une densité uniforme, une concentration dans le tiers nord, la distribution historique projetée et l’édition de poids par population. Le transfert arbitraire est disponible en ligne de commande. [Résultats des transferts](build-atelier-11h/transfert.log)

## Croissance, pêche et bilans

La croissance conserve `r B_i(1 − B_i/K_i)` et `K_i = κ_i A_i`. À densité et paramètres uniformes, l’analytique est indépendante du maillage. L’erreur maximale mesurée à un jour est de 3,32 × 10⁻⁵ kg/km² de H‑1000 à H‑100. Le même calcul de `δ_B = A_i δ_ρ` et du budget du carré `K_i δ_B` que dans 11G.2 est utilisé. La garde de positivité du noyau n’a pas changé. Les témoins de croissance seule sur H‑500 passent à 7, 14, 30, 60, 90, 180 et 365 jours. Les cas hétérogènes peuvent diverger car la production comprend un terme quadratique local.

Les quatre hypothèses documentaires Viablab de 1 000, 3 000, 5 280 et 8 000 t ont été essayées en croissance seule sur H‑500, à J1, avec capacité totale de 10 560 t, `r = 0,9/365 j⁻¹` et distribution uniforme. Elles satisfont le témoin analytique et restent des hypothèses documentaires. Les bornes de l’ancien parcours 11C s’appliquent aux configurations historiques implicites. Une configuration expérimentale explicite peut désormais être essayée et produire les diagnostics numériques correspondants. [Horizons et Viablab](build-atelier-11h/ecologie.log)

Les filets G1, G2 et G3 gardent leurs sommets métriques et leurs sites de pose. Le moteur associe chaque portion à une population par intersection. Sur les frontières, l’ordre lexicographique des identifiants fournit un propriétaire déterministe de chaque portion. Le bilan de longueur est vérifié à 1 µm, et la réintersection est enregistrée dans le graphe. Le prélèvement reste `ρ_i Σ_f β L_fi χ_f φ_fi`. Les campagnes de comparaison gardent trois cycles, navettes et relèves. Les graphes partagent les mêmes ports et trajets. Les moyens d’inspection nautiques historiques et le stockage local des ports restent disponibles à la même origine Web.

### Campagnes exécutées

Les lignes natives mesurées ci-dessous donnent un chronométrage par processus et le pic de working set Windows. Les témoins associés passent la positivité et les bilans globaux, locaux et d’inventaire. La validation indépendante intégrale des captures couplées reste ouverte. Les conditions initiales sont uniformes, la capturabilité est de 0,05 km/j, le profil Fick utilise D = 0,05 km²/j et le quantum vaut 0,00025 kg/km².

| Résolution | Pirogues | Cycles par pirogue | Horizon | Modèles | Connexions | Natif (s) | Pic mémoire (Mio) | Parcours |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| H‑1000 | 100 | 3 | 7 j | 100 231 | 112 063 | 1,420 | 119,9 | Couplé, archivé |
| H‑1000 | 500 | 3 | 7 j | 467 831 | 515 263 | 39,767 | 517,1 | Couplé natif, bilans vérifiés |
| H‑1000 | 1 000 | 3 | 7 j | 927 331 | 1 019 263 | 163,275 | 1 007,8 | Couplé natif, bilans vérifiés |
| H‑500 | 1 | 3 | 7 j | 26 698 | 36 133 | 2,157 | 34,9 | Couplé, bilans vérifiés |
| H‑500 | 10 | 3 | 7 j | 35 455 | 46 177 | 2,514 | 44,5 | Couplé, bilans vérifiés |
| H‑500 | 100 | 3 | 7 j | 123 025 | 146 617 | 5,059 | 139,9 | Couplé, archivé |
| H‑500 | 200 | 3 | 7 j | 220 325 | 258 217 | 19,549 | 246,1 | Couplé natif, bilans vérifiés |
| H‑500 | 306 | 3 | 7 j | 323 463 | 376 513 | 43,778 | 355,3 | Couplé natif, bilans vérifiés |
| H‑500 | 500 | 3 | 7 j | 512 225 | 593 017 | 76,548 | 564,4 | Couplé natif, bilans vérifiés |
| H‑250 | 100 | 3 | 7 j | 199 892 | 260 595 | 37,155 | 216,8 | Couplé, archivé |
| H‑250 | 200 | 3 | 7 j | 310 692 | 399 195 | 71,297 | 339,3 | Couplé natif, bilans vérifiés |
| H‑250 | 306 | 3 | 7 j | 428 140 | 546 111 | 120,023 | 469,1 | Couplé natif, bilans vérifiés |

[Mesures des flottes](build-atelier-11h/flottes-rejeu.log) · [Délai étendu](build-atelier-11h/flottes-delai-etendu.log) · [Rejeu des maillages fins](build-atelier-11h/flottes-fines-rejeu.log) · [H‑250 à 200 et 306 pirogues](build-atelier-11h/flottes-H-250-200-306.log) · [Charges et résultats archivés](build-atelier-11h/demonstration)

À 100 pirogues, les trois archives comptent 17 dates distinctes, 300 poses, 300 relèves et 300 retraits. L’effort nominal reste 14 400 km·h dans les trois cas. Les captures finales sont de 51,5610 kg sur H‑1000, 37,8129 kg sur H‑500 et 33,1157 kg sur H‑250. Le résidu maximal de masse est inférieur à 3 × 10⁻¹⁰ kg pour ces archives. Cette comparaison est une observation des discrétisations et de la redistribution des prélèvements. Le stock libre, les captures et la production du moteur participent au bilan, avec les inventaires détenus et récupérés suivis séparément.

Pour la campagne H‑500 à 100 pirogues, l’oracle indépendant RK4 a intégré les mêmes changements aux dates nautiques. La variation entre ses deux pas est de 6,88 × 10⁻¹². Sur les 17 dates, les écarts maximaux sont de 3,96 × 10⁻⁴ kg/km² en densité, 3,58 × 10⁻⁵ kg en stock, 2,52 × 10⁻⁵ kg/j en flux et 4,63 × 10⁻⁵ kg en capture totale. La RMS pondérée est de 1,32 × 10⁻⁴ kg/km². L’écart de transfert individuel ne dépasse pas 6,24 × 10⁻⁷ kg. [Comparaison couplée indépendante](build-atelier-11h/oracle-couple-H-500.log)

## Limites et ressources

| Catégorie | Expérience et preuve |
|---|---|
| Restriction historique levée | Le plafond de 449 populations et 679 interfaces venait du parseur couplé. H‑100 a exécuté 24 430 populations et 46 434 interfaces en diffusion seule |
| Restriction historique levée | La surface de 4 m² était une borne du parseur. Les témoins H‑500, H‑250 et H‑100 utilisent des populations de 0,005742 m² |
| Budget configurable de calcul | H‑500, 100 pirogues, demande 780 015 sacs. L’essai sous l’ancien plafond s’arrête à 500 001 à J4,39. Le rejeu de la même charge termine sous 5 millions, puis la livraison annonce un budget de 20 millions |
| Budget HTTP | H‑1000 à 500 pirogues demande 209 057 158 octets, avec 167 772 160 disponibles pour la réponse. Le rejeu natif conserve la même charge et termine avec 23 241 496 octets de sortie native |
| Délai et validation en grande flotte | H‑1000 à 1 000 pirogues a donné un rejet de validation HTTP `RUNNER_PROTOCOL_ERROR`, avec sortie native de code 0, et un premier rejeu direct a dépassé 180 s. Un rejeu en charge réduite avec un délai autorisé de 300 s a terminé en 165,5 s de bout en bout, avec les bilans vérifiés. La cause précise du rejet du lecteur HTTP reste à isoler. H‑250 à 500 pirogues est arrivé au délai HTTP de 180 s |
| Cas H‑100 couplé à 100 pirogues | Avec 5 millions de sacs, arrêt à J0,582220. Avec un budget de 20 millions et le même programme de sept jours, le processus atteint le délai de 180 s. Les charges conservent les trajets, les relèves et l’immersion de 24 h |
| Cas H‑50 en croissance homogène | L’API a d’abord rejeté le bilan initial. Une sommation compensée, utilisée quand la sommation historique dépasse la tolérance, corrige cette préparation. La même charge de 14 456 004 octets atteint le runner, qui s’arrête avec le code 3, sans sortie ni diagnostic, pour un pic de working set de 365 715 456 octets. Le pic ne mesure pas la mémoire engagée et cette observation n’établit pas un plafond du noyau |
| Réglementation | Le calendrier natif disponible applique la pression par cellule. Le découpage exact de deux portions différentes d’une même cellule demande une représentation réglementaire par portion et une qualification des inventaires |
| Domaine numérique | Les erreurs et extrema sont documentés pour chaque témoin. Aucune limite intrinsèque du noyau ou du matériel n’a été déduite d’un refus de budget ou d’un dépassement de délai |

Le contrôle H‑50 sans croissance termine sur les 92 914 populations. À 80 000 populations et r = 0,1 j⁻¹, le même sous-ensemble échoue sous 1 200 Mio et termine sous 1 536 Mio, avec un pic d’engagement de 1 575 714 816 octets. À 90 000 et 92 914 populations, les essais arrêtent sous la garde de 1 536 Mio. Le pic d’engagement observé sur H‑50 complet est de 1 377 415 168 octets avant l’arrêt. Le coût demandé à l’étape suivante reste à mesurer. La configuration livrée autorise au plus 1 536 Mio par processus natif et le scénario sans croissance indique un coût propre à la construction ou à l’exécution de la réaction à cette échelle. [Essais sans réaction et sous-ensembles](build-atelier-11h/ecologie-H-50-diagnostic.log) · [Pic d’engagement](build-atelier-11h/ecologie-H-50-memoire.log)

La production observe les dates distinctes, dimensionne la restitution avant génération et conserve les séries des expériences complètes. Les journaux donnent séparément la préparation, la construction, l’initialisation, la simulation, la collecte et la sérialisation lorsque le parcours les expose. Les grandes cartes utilisent Canvas, une préparation des chemins par référentiel et l’élimination du dessin hors du viewport. L’archive conserve des objets de géométrie et de graphe adressés par contenu et sert la carte par empreinte. Les archives scientifiques nouvelles restent lisibles sur leur carte initiale. La reconstruction du scénario pour le rejeu exact utilise le référentiel portant la même empreinte.

## Archivage, restauration et interventions

Le rejeu exact de l’archive H‑500 a produit l’archive `f60bc7fb-c576-4aae-83e0-211b15547ca9`. La charge et le runner ont les mêmes empreintes. Les résultats scientifiques sont égaux et les sorties brutes diffèrent. La carte de l’archive est effectivement servie derrière le frontend et le tableau de comparaison charge les trois archives de démonstration. [Manifeste du rejeu](build-atelier-11h/rejeu-exact.json) · [Comparaison dans Chrome](build-atelier-11h/comparaison-archives.png)

Le témoin H‑500 avec une pirogue a atteint J0,75, appliqué un facteur 0,75 à une interface et enregistré l’instantané IRTG v1 `65731b8b-2980-4c15-a8e5-65c985ef8213`. Le processus source `da09c300-d8e6-4503-af0e-99d23e1990a5` a été interrompu. La reprise `6beab339-aaab-44e1-83aa-897c2c59d0a2` a retrouvé exactement la dernière observation et la prochaine date native. Elle a avancé jusqu’à J1 avec un résidu d’inventaire de −3,37 × 10⁻¹¹ kg. Le fichier pèse 11 832 436 octets. La sauvegarde a pris 185 ms et la restauration 1 012 ms. Le même fichier soumis au runner avec la charge H‑250 a donné `SNAPSHOT_ERROR`, « Checkpoint models differ from the native programme ». [Sauvegarde et reprise](build-atelier-11h/snapshot-isole-rejeu.log) · [Rejet intermaillage](build-atelier-11h/instantane-incompatible-verifie.log)

La recette de restauration s’est terminée dans `build-atelier-11h/catalogue-qualification`. Le premier essai dans le catalogue d’atelier a rencontré un `EPERM` Windows lors du renommage atomique d’un manifeste interactif. Les archives batch ont abouti dans le catalogue d’atelier. Les cas d’import, de portabilité locale avec exclusion des annotations et de restauration sur plusieurs maillages restent ouverts. Un paquet technique de restauration devra limiter les métadonnées et les journaux aux états nécessaires, avec une revue explicite avant tout partage.

## Recette Desktop et non-régression

Chrome Desktop sous Windows aux trois tailles demandées. La recette a changé de résolution, agrandi et déplacé la carte, vérifié le clavier, le plein écran et le retour à la projection, lancé deux calculs et inspecté le comparateur. Le chargement vers H‑100 a pris environ 1,25 s à 1366 × 768, 1,49 s à 1920 × 1080 et 1,07 s à 2560 × 1440 sur les passages observés. Il inclut le transfert et le traitement de la carte, avec des conditions de cache et de charge locales. Les trois passages vérifient l’absence de débordement horizontal. La mesure fine des FPS, de la mémoire du navigateur et la matrice complète interactive fine restent à compléter. [Rapport Chrome](build-atelier-11h/playwright-bureau.json) · [Captures](build-atelier-11h/playwright-bureau)

À 1920 × 1080, H‑50 se charge en 3,94 s lors d’un essai sous charge. Le changement de zoom suivi de deux rafraîchissements a pris 8,83 s et le tas JavaScript indiqué par Chrome était de 83,5 Mo. Ces mesures ponctuelles laissent H‑50 au stade exploratoire pour la projection. La matrice historique 11B passe également aux trois tailles et vérifie les noms de villages et de ports, le Typha indicatif et les requêtes limitées à l’origine locale. [H‑50](build-atelier-11h/carte-H-50.log) · [Capture H‑50](build-atelier-11h/carte-H-50.png) · [Recette historique 11B](build-atelier-11h/playwright-11b.json)

Le moteur passe 22/22 CTest. Sur la copie isolée, le runner passe 75 essais au premier passage et le dernier, `runner-wrapper-7f`, passe après rejeu série. La première exécution depuis la racine a rencontré des droits d’écriture sur les zones historiques de sortie TypeScript et QSS. La suite SIG passe 26 tests. Les compilations TypeScript de l’API et du frontend en production sont vérifiées. La première recette Desktop concurrente a rencontré successivement le sémaphore natif puis le contrôle de mémoire disponible. Le rejeu sans campagne concurrente a passé les trois dimensions. [CTest moteur](build-atelier-11h/ctest-moteur.log) · [CTest runner isolé](build-atelier-11h/ctest-runner-isole.log) · [Rejeu série](build-atelier-11h/ctest-wrapper-rejeu.log) · [SIG](build-atelier-11h/sig.log)

Node, API et TCP passent 138/138 tests dans la copie isolée, avec le runner historique fourni au test de compatibilité. L’oracle multiprécision vérifie 270 racines avec une erreur relative maximale de 1,82 × 10⁻¹². La sonde 11G.2 repasse sur le runner livré. Vitest passe 734/737 tests au rejeu à deux travailleurs. Les trois tests sensibles au temps dans ce passage passent dans un rejeu ciblé à un travailleur, avec 33/33 dans les deux fichiers. [Node, API et TCP](build-atelier-11h/node-api-tcp.log) · [Racines](build-atelier-11h/racines-multiprecision.log) · [Sonde 11G.2](build-atelier-11h/non-regression-11g-2.log) · [Vitest](build-atelier-11h/vitest-rejeu.log) · [Vitest ciblé](build-atelier-11h/vitest-cibles.log)

Après la correction du bilan H‑50, les quatre tests écologiques API passent, dont le nouveau témoin à 50 000 populations et le rejeu historique TCP. La préparation de l’archive H‑500 de démonstration reproduit toujours exactement le SHA‑256 de sa charge native. [Recette du correctif](build-atelier-11h/ecologie-api-correctif.log) · [Empreinte de rejeu](build-atelier-11h/empreinte-rejeu-correctif.log)

## Traçabilité H01 à H40

| Témoin | Statut | Preuve ou limitation |
|---|---|---|
| H01 | Qualifiée | Empreintes et actifs de référence vérifiés |
| H02 | Qualifiée | H‑500, manifeste et reproduction inchangée |
| H03 | Qualifiée | H‑250, manifeste et validation métrique |
| H04 | Qualifiée | H‑100, manifeste et validation métrique |
| H05 | Partiellement qualifiée | H‑50 géométrique, paire réduite qualifiée, campagne écologique de croissance intégrale arrêtée par le runner |
| H06 | Qualifiée | Somme, union et différence symétrique |
| H07 | Qualifiée | Interfaces aquatiques métriques, connectivité et orientations |
| H08 | Qualifiée | Minima, quantiles de surface et λ, catalogue des parties |
| H09 | Qualifiée | Conditions uniformes et témoin homogène |
| H10 | Qualifiée | Transferts conservatifs sur deux paires de maillages |
| H11 | Qualifiée | Transferts de capacité totale avec les mêmes intersections |
| H12 | Qualifiée | Croissance analytique jusqu’à H‑100 à J1, H‑500 jusqu’à J365 |
| H13 | Qualifiée | Moyennes analytiques 1D et 2D, deux quanta |
| H14 | Partiellement qualifiée | Formules et unités comparées, effet du profil sur toutes les trajectoires à tester |
| H15 | Partiellement qualifiée | Mode exact discret, étude de convergence sur rectangle, domaine irrégulier à poursuivre |
| H16 | Qualifiée | Deux quanta sur rectangle et sur lac jusqu’à H‑100 |
| H17 | Partiellement qualifiée | Paires, extrema et bandes, domaine complet de pêche fine encore ouvert |
| H18 | Qualifiée | Réapprovisionnement depuis zéro sur les paires testées |
| H19 | Partiellement qualifiée | Trois géométries de référence réintersectées et longueurs vérifiées |
| H20 | Qualifiée | Effort de 14 400 km·h dans les trois campagnes comparées |
| H21 | Partiellement qualifiée | Pression historique préservée, pression par portion géographique à développer |
| H22 | Partiellement qualifiée | Superpositions historiques, réserves géographiques fines à qualifier |
| H23 | Partiellement qualifiée | Trois cycles et relèves sur H‑1000 à H‑250, H‑100 en essai |
| H24 | Partiellement qualifiée | Campagnes et bilans sur trois résolutions, oracle validé sur le témoin H‑500, H‑100 en essai |
| H25 | Partiellement qualifiée | 200 et 306 pirogues atteintes sur H, H‑500 et H‑250 après rejeu, H‑100 à prolonger |
| H26 | Partiellement qualifiée | 500 pirogues natives sur H et H‑500, 1 000 pirogues natives sur H, délais et écart HTTP mesurés |
| H27 | Partiellement qualifiée | 365 j croissance H‑500, autres mécanismes et grands graphes encore ouverts |
| H28 | Partiellement qualifiée | Matrice Desktop jusqu’à H‑100, chargement et zoom exploratoires sur H‑50 |
| H29 | Qualifiée | Trois campagnes archivées avec empreintes, carte originelle et charge |
| H30 | Qualifiée | Rejeu exact H‑500, égalité scientifique |
| H31 | Partiellement qualifiée | IRTG v1 historique et témoin à maille fine |
| H32 | Partiellement qualifiée | Reprise fine dans le parcours isolé, écriture interactive du catalogue d’atelier à diagnostiquer |
| H33 | Qualifiée | Le runner rejette la charge H‑250 appliquée à l’instantané H‑500 |
| H34 | Partiellement qualifiée | Interventions historiques rejouées, campagne réglementaire fine à qualifier |
| H35 | Partiellement qualifiée | Exercice d’intervention sur la diffusion fine dans le protocole de reprise |
| H36 | Qualifiée | Comparaison de simulations et de campagnes archivées dans l’interface |
| H37 | Non exécutée | Paquet IRTG technique et export local sans annotations à réaliser |
| H38 | Partiellement qualifiée | Quatre hypothèses documentaires en croissance homogène seule |
| H39 | Partiellement qualifiée | Moteur, runner, SIG, tests Web et sondes historiques exécutés |
| H40 | Qualifiée | Atelier 11H démarré, disponibilité HTTP et témoins natifs contrôlés |

## Démonstration et reproduction

Depuis la racine, avec `$Python` désignant l’exécutable 3.12.16 et l’environnement SIG déjà préparé.

```powershell
$env:PYTHONPATH = (Resolve-Path build-sig-guiers/venv/Lib/site-packages).Path
& $Python scripts/guiers/build_multiresolution.py --out build-atelier-11h/referentiels
& $Python scripts/guiers/transfer_multiresolution.py --references build-atelier-11h/referentiels --source H-1000 --target H-500 --output build-atelier-11h/transfert-H-500.json
$runner11h = 'build-atelier-11h/runner-livraison/irritator-runner.exe'
& $Python scripts/guiers/qualifier-diffusion-11h.py $runner11h build-atelier-11h/analytique build-atelier-11h/referentiels
./scripts/guiers/atelier-11h.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-11h.ps1 -Redemarrer
```

Pour arrêter la session active, exécuter `./scripts/guiers/atelier-11h.ps1 -Arreter`.

La livraison exploite Node v24.22.3 et les dépendances locales. Les artefacts historiques, binaires et journaux de session restent hors Git. Le catalogue d’atelier utilise `.guiers-experiments` ou `GUIERS_EXPERIMENTS_DIR`. Une sauvegarde locale peut être réalisée en copiant tout le catalogue après l’arrêt propre des services. Les archives de démonstration sont publiques au sein de l’atelier et contiennent des scénarios synthétiques. Éviter toute publication externe d’instantanés ou de données participatives.

| Campagne de démonstration | Archive |
|---|---|
| H‑1000 · 100 pirogues · 7 j | `a6a4f754-8bf4-40e7-8317-5faa10548ab9` |
| H‑500 · 100 pirogues · 7 j | `ec17ae75-a3f1-4dd5-a780-245c3f4a9b14` |
| H‑250 · 100 pirogues · 7 j | `1882cd9d-a7bc-4315-b306-e41ac2452f12` |

Frontend sur `http://127.0.0.1:4420/guiers-natif?resolution=H-500`, API sur `http://127.0.0.1:4421`. La session active est `11h-20261207-143823-b8dce371`. Le SHA‑256 du runner vérifié et annoncé par l’API est `21643853c6a4f9556fa22d2c9a818553c058f0c2ed29f9f3b6a61544f4b748a6`. [Lancement effectif](build-atelier-11h/lancement-correctif.log) · [Journaux de service](build-atelier-11h/sessions/20261207-143827-4420-24148) · [Sonde et empreintes](build-atelier-11h/verification-finale.log)

La prochaine qualification scientifique doit comparer les mêmes états initiaux par transfert conservatif et varier indépendamment le quantum, la résolution et la formulation d’interface. Le traitement des très petites parties doit préserver aire et masse. Toute agrégation exige sa propre définition et un différentiel avec le graphe intégral. Pour les pêcheries, le prochain oracle doit intégrer la pression par portion, avec des vérifications à chaque pose, relève et intervention. Les erreurs de représentation littorale, la validité écologique et les données de terrain appellent des études propres.
