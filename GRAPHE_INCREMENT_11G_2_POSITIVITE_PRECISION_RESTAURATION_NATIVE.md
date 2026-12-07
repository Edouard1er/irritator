# Irritator Guiers · 11G.2 · Positivité, précision et restauration native

Travail sur `atelier01` depuis `c5658578edf50c3286dbeaab319862cd124d8a01`. La référence 10F-R.1 est `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Les expériences reprennent le référentiel H, ses 449 populations et 679 interfaces. Les charges, exécutables et résultats historiques restent consultables dans leurs emplacements d’origine. [11G](GRAPHE_INCREMENT_11G_SIMULATION_INTERACTIVE_INTERVENTIONS_CONTINUATION.md) · [11G.1](GRAPHE_INCREMENT_11G_1_QUALIFICATION_NUMERIQUE_OBSERVATIONS_QSS.md)

**GO sous réserves** pour le domaine expérimental mesuré, la restauration locale avec un runner d’empreinte identique et les interventions sur le programme nautique qualifié. Le transfert d’instantanés entre catalogues reste en attente de validation du périmètre de l’export. Les trajets vers des zones absentes de la configuration de départ restent à traiter.

## A · Noyau QSS et trajectoires

Les coordonnées d’un jet d’intégrateur QSS3 sont `X, u, μ/2, p/3` depuis sa dernière origine physique. Le jet d’écart a pour coefficients `X−q, u−mq, μ/2−pq, p/3`. Les gains multiplient le jet publié, les sommes pondérées réancrent les entrées non remplacées et les produits transmettent les termes jusqu’au degré deux. Le gain de densité transmet `Q/A`. Les intégrateurs de captures reçoivent le même débit que celui soustrait au stock. Les deux extrémités d’une interface reçoivent le même flux avec des signes opposés. Les observations ne pilotent pas le calendrier. [Intégrateurs et opérateurs](lib/include/irritator/core.hpp) · [Ordonnanceur et racines](lib/src/simulation.cpp) · [Couplages d’observation](lib/src/observer-couplings.hpp) · [Graphe natif](web/engine/runner/guiers-coupled.hpp)

### Racines et calendrier

Le profil 11G.2 conserve le chemin monotone de C0190. Le test historique vérifie les deux signes, avec un résidu de l’ordre de `2,20 × 10⁻¹⁶ kg` et une racine à environ `2,89 × 10⁻¹⁶ j`. La sonde de campagne suit la publication et le gain en sortie d’intégrateur. La recherche des cas mixtes découpe le demi-axe aux extrema du polynôme d’écart. Elle retient la première sortie de l’intervalle admissible. Un contact qui revient dans la bande est ignoré. Un départ exactement sur la frontière et dirigé vers l’extérieur conserve un délai nul. Si une durée positive est absorbée dans l’addition à la date absolue, le calendrier emploie la date représentable suivante. Les transitions confluentes conservent l’ordre du coordinateur PDEVS.

L’essai multiprécision utilise `Decimal` à 85 chiffres et les valeurs binaires exactes des coefficients d’entrée. Il couvre 270 cas déterministes, dont les racines tangentes, une inflexion stationnaire, les deux frontières, des racines près de zéro et un délai subnormal. La plus grande erreur relative mesurée vaut `1,82 × 10⁻¹²`. La certification garde une enveloppe d’arrondi à l’extremum. Les excursions inférieures à cette enveloppe relèvent de la résolution de binary64. [Banc multiprécision](scripts/guiers/qualifier-11g-2.py) · [Tests C++](test/qss-crossings.cpp) · [Résultats](build-atelier-11g-2/racines-final.log)

Le choix du profil reste attaché aux paramètres des intégrateurs Guiers. Un IRTD conserve ces paramètres et les échéances. La version historique de 6D continue à utiliser son profil établi. Une généralisation à tout le moteur exige encore une comparaison des dates et trajectoires 6D avec oracle indépendant, puisque l’essai global de 11G.1 déplaçait ses références. [Qualification QSS-7 v5](QSS7_V5_QUALIFICATION.md) · [Qualification du quantum 7D.1-Q](GRAPHE_INCREMENT_7D_1_Q_QUALIFICATION_QUANTUM.md) · [Flux 7D.2-F](GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md)

### Positivité et conservation

Les trois charges originales ont été rejouées octet pour octet avec le runner 11G.1, SHA-256 `8278427fa8a71472d652cf50449a4e446cc163f875c4f8bedd640a591ed3072e`. Les minima ci-dessous sont ceux du jet de densité publié sur l’intervalle inspecté. Les dates de passage à zéro ont été recalculées à partir des jets historiques.

| Cas | Origine du jet, j | Premier zéro du signal, j | Échéance historique, j | Minimum du signal, kg/km² | Minimum continu sur le segment, kg |
| --- | ---: | ---: | ---: | ---: | ---: |
| P01 · J pêche | 0,967132681126462 | 1,002000066559349 | 1,013391045316700 | −7,85386843 × 10⁻⁵ | 7,07718 × 10⁻¹⁰ |
| P02 · J avec croissance | 0,971943673901323 | 1,008023099120939 | 1,018618643949957 | −7,32251702 × 10⁻⁵ | 7,33416 × 10⁻¹⁰ |
| P03 · H100, C0134 | 2,742123013270480 | 2,857786279785977 | 2,874970297091199 | −4,17406562 × 10⁻⁵ | 2,06471 × 10⁻⁴ |

Les jets de densité au début des segments sont respectivement `(0,000210978, −0,00541473, −0,01824430)`, `(0,000220126, −0,00547517, −0,01734973)` et `(0,000280951, −0,00242904, 0)`. Les quanta de stock valent `1,0641749115 × 10⁻⁹ kg` pour J et `2,4982147816 × 10⁻⁴ kg` pour C0134. Les jets transmis au gain ainsi que les coefficients de dérivée du stock sont dans la sonde. À l’origine, le prélèvement J vaut environ `1,055 × 10⁻⁸ kg/j` et `1,101 × 10⁻⁸ kg/j` pour les deux variantes. Le filet J fait `0,001 km`, avec une capturabilité de `0,05 km/j` et une pression nominale. À l’origine du jet de C0134 le débit vaut `0,0012844 kg/j`. La sonde interactive montre ensuite une réduction de longueur effective à `91,4324 km`, avec un débit de `0,0006422 kg/j`, à une date distincte de la charge batch. Les trois charges ont une diffusion nulle. [Rejets reproduits](build-atelier-11g-2/historique) · [Calcul des zéros](build-atelier-11g-2/historique/frontieres.log) · [P01](build-atelier-11g-1/J-r0-sonde.json) · [P02](build-atelier-11g-1/J-r0.1-sonde.json) · [C0134](build-atelier-11g-1/C0134-sonde.json)

La référence indépendante applique `k = βL/A` sur chaque intervalle d’activité. Pour un stock de départ `B₀`, `a = r−k`, `b = r/K` et `H(t) = expm1(at)/a`, on obtient `B(t) = B₀ exp(at)/(1+bB₀H(t))`. Au cas `a=0`, `H(t)=t`. Si `b=0`, l’intégrale de stock vaut `B₀H(t)`. Sinon elle vaut `log1p(bB₀H(t))/b`. Les ruptures viennent des étapes nautiques et des périodes réglementaires. Le banc compare les deux densités, les débits, les captures, les stocks, les bilans et les minima entre événements.

| Stratégie | Conclusion de l’essai ou propriété |
| --- | --- |
| Échéances robustes | Répare les franchissements numériques. Les trois jets historiques peuvent passer sous zéro tout en restant dans la bande absolue. |
| Quantum adapté | Pour un stock isolé exploité, le budget local est au plus `min(dQ, q·dQ/K, q/4)` depuis l’origine de jet, avec la granularité minimale de binary64. Le rapport `dQ/K` préserve la résolution relative lorsque le stock est faible. La norme de référence du banc reste le quantum historique. |
| Publication près de la frontière | Tant que `Q ≥ 2dQ`, respecter la bande implique `X ≥ dQ`. Dans la zone basse, publier avant `Q = q/2` avec `|X−Q| ≤ q/4` implique `X ≥ q/4`, dans l’arithmétique exacte de ce segment. Cette garde concerne les stocks isolés soumis au prélèvement. |
| Limitation conservative du débit | Exigerait un débit commun resynchronisé avec le récepteur ou le filet. L’expérience ne le requiert pas sur les trois cas isolés. Les tests conservent les flux et contrôles de bilan à chaque reprise. |

La garde se déclenche par publication DEVS, avec le stock continu et ses dérivées. Pour un prélèvement proportionnel constant, loin des limites de représentation, le changement d’échelle du stock multiplie les coefficients et le quantum par le même facteur. La durée des franchissements relatifs garde alors l’échelle caractéristique `1/k`. Les 22 cas livrés couvrent J nul, faible, comparable au quantum, deux filets, arrêt et reprise de l’effort, croissance, le cas `r=k`, deux apports diffusifs, surfaces et conductances différentes. Un stock nul avec diffusion remonte sous l’effet des apports et recommence à alimenter le débit de capture. La garantie de segment ci-dessus et la réussite de ces essais concernent des domaines différents. [Résultats de positivité](build-atelier-11g-2/positivite-livree.jsonl)

| Cas | Stock continu minimal après correction, kg | Erreur maximale de densité, kg/km² | Sacs |
| --- | ---: | ---: | ---: |
| P01 | 1,6632 × 10⁻⁴⁰ | 3,9575 × 10⁻⁶ | 16 332 |
| P02 | 3,3435 × 10⁻⁴⁰ | 3,9327 × 10⁻⁶ | 19 429 |
| P03 | 5,8954 × 10⁻⁷ | 9,2622 × 10⁻⁷ | 22 551 |

### Précision des horizons longs

Les valeurs historiques ont été reproduites avant intervention. Au couplage complet, l’erreur en densité est `0,0174190 kg/km²` à J30. À J60, les maxima valent `0,0230242 kg/km²`, `0,0188027 kg` et `0,00109693 kg/j`. Les localisations historiques à examiner sont C0012 vers J21, C0316, C0322 et E0439 vers J32. [Rejeux historiques](build-atelier-11g-2/historique/horizons.jsonl) · [Localisation 11G.1](build-atelier-11g-1/horizons-localisation.log)

L’isolation des racines seule laissait un maximum d’écart de bande de `1,00000000000077` quantum sur les extrema des segments, avec une erreur de densité `0,025752 kg/km²`. À J31, le défaut du terme de réaction atteint `0,0124450 kg/j` en C0322. Le carré d’un jet quadratique omet `2·mq·pq·h³` et `pq²·h⁴`. Pendant un segment long, ces termes peuvent devenir significatifs lorsque croissance et diffusion se compensent dans la dérivée du stock. Le correctif fait republier le carré après réancrage du même jet, en bornant la somme des valeurs absolues des termes omis par `K·dQ`. Une modification de capacité actualise ce budget à la date fermée. Le produit logistique étant pondéré par `r/K`, la contribution de cette troncature au débit est bornée par `r·dQ` sous ces hypothèses. Le témoin réaction-diffusion confirme que la correction agit sur la trajectoire. [Mesure racines seules](build-atelier-11g-2/rd-diagnostic.jsonl) · [Matrice corrigée](build-atelier-11g-2/horizons-finaux.jsonl)

Le banc RK4 conserve les familles et seuils historiques, en comparant deux pas. Une pêche très raide suivie de repousse peut amplifier une erreur de référence RK4. La solution analytique par morceaux donne dans ces configurations une référence supplémentaire indépendante, avec les deux résultats dans le journal. La matrice longue distingue les trois cycles initiaux et l’activité réellement maintenue. Le témoin prolongé réutilise le programme hebdomadaire d’une pirogue du programme H100, sur la même écologie. [Matrice prolongée](build-atelier-11g-2/peche-prolongee-finale.jsonl)

Le budget historique de 2 000 000 sacs a été atteint avant J365, par exemple à J325,601542 pour la pêche prolongée. Les expériences finales réservent 4 000 000 sacs par runner, sous le budget mémoire Windows de 1 610 612 736 octets. Les journaux mesurent les sacs réellement demandés, la mémoire résidente maximale et les temps. Le plafond de configuration du compteur est désormais celui de son type natif. Le budget d’atelier par défaut reste distinct de ce banc expérimental. [Premier essai prolongé](build-atelier-11g-2/prolongee.jsonl)

| Famille à J365 | Référence du verdict | Erreur maximale de densité, kg/km² | Sacs |
| --- | --- | ---: | ---: |
| Croissance | RK4 raffiné | 0,000285 | 369 839 |
| Diffusion | RK4 raffiné | 0,000441 | 721 094 |
| Pêche | Analytique par morceaux | 0,000000926 | 22 551 |
| Réaction-diffusion | RK4 raffiné | 0,000445 | 2 051 546 |
| Croissance et pêche | Analytique par morceaux | 0,000415 | 418 494 |
| Diffusion et pêche | RK4 raffiné | 0,000440 | 790 995 |
| Couplage complet avec trois cycles initiaux | RK4 raffiné | 0,000442 | 2 059 244 |
| Couplage complet avec pêche hebdomadaire | RK4 raffiné | 0,000487 | 2 211 784 |

Les 49 combinaisons de famille et d’horizon satisfont les seuils applicables avec la référence indiquée. La campagne prolongée se clôt à J365 après 468 opérations dont la dernière a lieu à J360,6392. La capture cumulée est de 1 264,50 kg. La mémoire résidente maximale mesurée vaut 99,1 Mo sur ce témoin prolongé et 149,0 Mo pour le H100 complet à J365 avec trois cycles initiaux. Dans le témoin réaction-diffusion à J60, les quanta de 0,001 à 0,0000625 kg/km² font descendre l’erreur de 0,001622 à 0,000102 kg/km² et font passer le coût de 406 706 à 758 110 sacs. La recette conserve 0,00025 kg/km². Ce choix concerne le référentiel H et ces familles. Les limites démontrées sont opérationnelles, numériques ou de périmètre expérimental. Aucune taille maximale intrinsèque du moteur ou du matériel n’a été établie. [Convergence](build-atelier-11g-2/convergence-finale.jsonl) · [J365 rejoué sur la livraison](build-atelier-11g-2/horizons-d365-livres.jsonl) · [Pêche maintenue sur la livraison](build-atelier-11g-2/peche-d365-livree.jsonl)

## B · Instantanés et reprise

Un instantané Guiers IRTG v1 contient un dump IRTD v15, les tailles des deux blocs, l’empreinte du noyau et un bloc de collecteurs. IRTD conserve les intégrateurs et jets, le graphe, les connexions, les modèles HSM, les paramètres, les sources, les dates et l’ordonnanceur. Les collecteurs conservent les jets et cumuls de production, flux et effort, les captures, les inventaires et registres de récupération, les états nautiques, les émissions, les opérations, les compteurs, les observations et leurs curseurs, les politiques et le condensat des transitions. Les références statiques aux modèles sont reconstruites depuis la charge immuable puis contrôlées avec les modèles du dump. Les sources de fichier sont refusées pour ce parcours Guiers, dont les sources sont natives au graphe. [Binaire moteur](lib/include/irritator/binary-simulation.hpp) · [Format et validation](web/engine/runner/guiers-checkpoint.hpp)

La sauvegarde intervient après fermeture complète de la date. L’API vérifie la stabilité de la trame et du calendrier, l’en-tête, les tailles et l’empreinte du fichier. Elle adopte le fichier dans le stockage adressé par empreinte et publie le manifeste par renommage atomique. Le catalogue conserve la charge, le profil, la chronologie acquittée, le SHA-256 du runner, l’identité du moteur, la date et la filiation. À la restauration, le processus neuf charge l’IRTD avant toute initialisation globale, restaure les collecteurs et compare la première observation à l’acquittement sauvegardé. La continuation en mémoire, le rejeu historique et le branchement natif possèdent des filiations distinctes. [Transaction HTTP](web/apps/api/src/services/guiers-interactive-sessions.ts) · [Session native](web/engine/runner/guiers-interactive.hpp)

La recette compare les trames, dates, stocks, flux, captures, cumuls, émissions, opérations et condensats futurs après arrêt du processus. Le témoin H100 reprend avant pose, à J0,288920 en navigation avec zéro filet immergé, à J0,75 avec 100 filets immergés, après la première relève à J0,827840 et sous pression résiduelle nulle à J1,15. Les fichiers vont de 21,9 à 24,3 Mo. L’effort nominal est recalculé à partir des poses et retraits conservés. L’effort évité est la différence avec l’intégrale d’effort effectif conservée par les collecteurs. Un fichier au noyau incompatible est rejeté avec `SNAPSHOT_ERROR`. [Témoin réduit](build-atelier-11g-2/instantanes-natifs.log) · [Reprises H100](build-atelier-11g-2/instantanes-livres.log) · [Rejet vérifié](build-atelier-11g-2/instantanes-incompatibles.log)

| Pirogues | Fichier, octets | Sauvegarde, ms | Restauration, ms | Mémoire maximale à la sauvegarde, octets |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 4 253 616 | 17 | 628 | 35 930 112 |
| 100 | 22 513 374 | 175 | 672 | 148 529 152 |
| 200 | 42 802 074 | 203 | 1 067 | 279 703 552 |
| 306 | 64 327 688 | 301 | 1 506 | 414 629 888 |
| 500 | 103 668 174 | 393 | 1 895 | 585 465 856 |
| 1 000 | 205 111 674 | 702 | 2 770 | 1 178 890 240 |

Les mesures portent sur des sauvegardes à J0,75 suivies de l’arrêt du processus. Le deuxième essai H1000, sur le runner livré, restaure 205 395 746 octets, dont 199 745 610 pour IRTD et 5 650 044 pour les collecteurs. Le pic à la restauration est de 1 153 822 720 octets sous un budget de 1 610 612 736 octets. Le temps de restauration est mesuré jusqu’au premier acquittement rétabli. Les processus conservent chaque flotte sur un seul graphe écologique. Un fichier H1000 dépasse déjà le budget de réponse JSON de 167 772 160 octets avant son encodage. Ce constat concerne un futur transport de fichier, alors que la sauvegarde locale écrit sur disque. Le rejeu H100 à J0,75 a pris 1,72 s sur le catalogue isolé et la reprise native 1,95 s jusqu’à l’acquittement. Dans la variante à 75 % de pression, la capture à J2 atteint 13,88951 kg, contre 11,21653 kg dans la poursuite de référence. [Mesures par flotte](build-atelier-11g-2/flottes-natives) · [H1000 livré](build-atelier-11g-2/flottes-natives/H1000-livre.log) · [Comparaison des branchements](build-atelier-11g-2/branchements-couts-rejeu.log)

## C · Interventions

Le calendrier d’un cycle entièrement futur peut changer de date de départ ou prolonger son immersion. Les dates de pose, de relève et de retrait restent cohérentes avec les étapes nautiques qualifiées. Les chevauchements de trajets, les filets déjà immergés et les réserves strictes à la date du nouveau programme sont vérifiés avant toute modification. Deux interventions écologiques publient à date fermée le facteur de diffusion d’une interface et la capturabilité d’une portion de filet. Le gain diffusif est commun aux deux écritures de bilan. Le gain de capturabilité alimente à la fois l’équation de population et l’intégrateur de capture. [Commandes natives](web/engine/runner/guiers-interactive.hpp) · [Témoins de calendrier, diffusion et capture](build-atelier-11g-2/interventions.log)

La redistribution réutilise un trajet déjà exécuté par la même pirogue vers un autre secteur. Le témoin à deux secteurs déplace la pose, la relève et le retrait à J8, J10 et J12 dans le secteur de destination. Le stock du secteur quitté reste à 100 kg, celui du secteur de destination atteint 67,03199 kg, pour une référence continue à 67,03200 kg et un résidu de récupération nul. Les trajets aux destinations absentes du programme et l’ajout structurel de bateaux ou d’équipements restent ouverts. Le point d’intégration est la construction des chaînes de trajet et des connexions aux filets dans `run_guiers_mobility`. [Construction nautique](web/engine/runner/guiers-mobility.cpp) · [Mesures livrées](build-atelier-11g-2/interventions-livrees.log)

## Matrice G2-01 à G2-28

| ID | Statut et preuve |
| --- | --- |
| G2-01 | Qualifié. Récupération C0190 avec les deux signes et sonde de publication. |
| G2-02 | Qualifié. Racines monotones et résidu multiprécision. |
| G2-03 | Qualifié. Premières sorties à signes mixtes, contacts et inflexions. |
| G2-04 | Qualifié dans la matrice. Racines dans les queues d’exposant, subnormal et date absolue absorbée. |
| G2-05 | Qualifié. P01 et exponentielle de référence. |
| G2-06 | Qualifié. P02 et solution logistique avec prélèvement. |
| G2-07 | Qualifié. P03 sur la charge H100 originale. |
| G2-08 | Qualifié. Stock nul sans apport avec filet actif. |
| G2-09 | Qualifié. Réapprovisionnement par diffusion et reprise de capture. |
| G2-10 | Qualifié. Deux filets actifs et inventaires équilibrés. |
| G2-11 | Qualifié. Pression nulle temporaire et réouverture près de l’épuisement. |
| G2-12 | Qualifié. Réaction-diffusion à J30. |
| G2-13 | Qualifié. Réaction-diffusion à J60. |
| G2-14 | Qualifié. Couplage H100 jusqu’à J365. |
| G2-15 | Qualifié sur une pirogue avec trois cycles hebdomadaires et écologie H. |
| G2-16 | Qualifié. Navigation H100 à J0,288920. |
| G2-17 | Qualifié. Immersion H100 à J0,75. |
| G2-18 | Qualifié. Reprise après relève à J0,827840. |
| G2-19 | Qualifié. Pression résiduelle nulle lors de la reprise à J1,15. |
| G2-20 | Qualifié. Nouveau PID après arrêt, avec continuation exacte du calendrier. |
| G2-21 | Qualifié. Reprise et variante natives depuis le même instantané H100. |
| G2-22 | Qualifié pour la redistribution vers un trajet de la même pirogue déjà desservi. |
| G2-23 | Qualifié. J0,75 sur 10 à 1 000 pirogues, avec reprise exacte sur le même moteur. |
| G2-24 | Non exécuté. Revue automatique défavorable à un paquet API contenant l’historique et les annotations privées. La portabilité demeure en attente d’un périmètre de transfert autorisé. |
| G2-25 | Qualifié. Un noyau altéré est rejeté par le lecteur. |
| G2-26 | Qualifié. 18 tests 8J et instantanés imbriqués. |
| G2-27 | Qualifié par l’oracle sur 324 états et 116 émissions. Le différentiel hexadécimal historique continue à signaler la divergence connue de 11G.1. |
| G2-28 | Qualifié. Identité des trames et condensats futurs en continu, suspendu et restauré. |

## Non-régression et données de travail

Les seuils restent `0,01 kg/km²` en densité maximale, `0,003 kg/km²` en RMS, `0,01 kg` en stock, `0,001 kg/j` en flux et `0,01 kg` en capture totale. La conservation, la bande et la positivité sont contrôlées indépendamment. Les essais de navigateur et d’erreur utilisent un catalogue distinct. Le catalogue participatif demeure `.guiers-experiments` ou le répertoire défini par `GUIERS_EXPERIMENTS_DIR`. [Moteur et sérialisation](build-atelier-11g-2/ctest-moteur-final.log) · [SIG](build-atelier-11g-2/sig.log) · [Observateurs](build-atelier-11g-2/ctest-observateurs.log)

Le moteur passe 22 tests. Le runner passe 76 tests dans la copie isolée, après un premier essai où le répertoire TypeScript de production refusait l’écriture. Node, API et TCP passent 137/138 au premier essai isolé, puis le test du runner historique passe avec le binaire de référence explicitement indiqué. Vitest passe 737 tests après changement du chargeur de configuration pour contourner un répertoire de cache Vite en lecture seule. Les 26 tests SIG sont exécutés avec les six versions exigées. La recette Chrome sur les trois dimensions vérifie notamment la projection, le plein écran, le clavier, les cartes, les légendes, la restauration après arrêt et la modification du calendrier après reprise. Un premier essai du calendrier bloquait sur le localisateur de test du sélecteur. La recette finale adresse ce sélecteur par son rôle accessible. [CTest runner isolé](build-atelier-11g-2/ctest-runner-isole.log) · [Node et TCP](build-atelier-11g-2/node-api-isole.log) · [Runner historique](build-atelier-11g-2/node-api-historique.log) · [Vitest](build-atelier-11g-2/vitest-rejeu.log) · [Chrome, rejeu final](build-atelier-11g-2/desktop-valide.log)

Le passage en batch et le passage interactif sans intervention donnent des écarts exactement nuls sur les observations communes des stocks, densités, captures, flux et intégrales. Ils conservent les 81 900 émissions nautiques et les 900 opérations. Le parcours interactif garde son condensat lorsqu’on intercale des pauses et des observations. L’oracle confirme 324 états et 116 émissions pour 8P-Bis. Les 18 cas 8J passent, y compris les deux occurrences distinctes, les critères et compteurs de campagnes. [Parité](build-atelier-11g-2/parite/parite.json) · [Oracle 8P-Bis](build-atelier-11g-2/oracle-8p-bis.json) · [8J](build-atelier-11g-2/8j-final.log)

Les six flottes de 10 à 1 000 pirogues livrées reprennent les programmes initiaux de trois cycles et leurs décisions réglementaires. Les émissions et opérations datées coïncident avec les archives originales. L’oracle indépendant valide les six trajectoires de sept jours. [Rejeux livrés](build-atelier-11g-2/flottes-livrees.log) · [Oracle des six flottes](build-atelier-11g-2/oracle-flottes-livrees.jsonl)

## Lancement et utilisation

Le frontend de production est ouvert sur le témoin restauré `f66097c4-7eb9-4e47-aaf8-cb587744dda1`. Les services Windows restent actifs sur les ports **4420** et **4421**, session `11g-2-20261207-122408-964bc0e9`. Le frontend répond HTTP 200 et Fastify annonce un runner disponible. La lecture de cette archive et des diagnostics de C0190 est vérifiée sur Chrome Desktop aux trois dimensions. [Témoin restauré](http://127.0.0.1:4420/guiers-natif?interactive=1&session=f66097c4-7eb9-4e47-aaf8-cb587744dda1) · [Disponibilité API](http://127.0.0.1:4421/api/v1/health) · [Recette du témoin ouvert](build-atelier-11g-2/desktop-livraison.log)

Le SHA-256 du runner vaut `345ad8747969237fda3ed3f92c8171a06bbc34971768c350e24eeb57aaf4cde6`. Le SHA-256 du noyau exposé par le runner vaut `756592186c1310d72ac21c362361c23e8110d25f7fbaa59285a9356455ffffd1`. L’instantané `bab3f422-3721-485d-a441-77387cd055c0` contient 22 756 990 octets et porte l’empreinte `b0e52e3415a01027edcfd05e3c17109b8a580cc751055eccdea061bc08aed881`. Il a été sauvegardé pendant l’immersion de 100 filets à J0,75. La source `64d3e072-5106-46fc-ac96-234f35de9345` a été interrompue après sauvegarde. La reprise et la variante `b88c1136-af4c-4d58-8c53-b568638a5814` ont démarré depuis ce même état. [Vérification du lanceur](build-atelier-11g-2/verification-effective.log) · [Journaux API et Web](build-atelier-11g-2/sessions/20261207-122412-4420-3624) · [Acquittement de livraison](build-atelier-11g-2/sessions/20261207-122412-4420-3624/campagne-temoin.json)

La reprise à J7 donne 5 896,625102 kg de biomasse, 16,40610224 kg capturés et 9 627,267210 km·h d’effort effectif sur 14 400 km·h nominaux. L’effort évité vaut 4 772,732790 km·h. Le résidu est de −7,73 × 10⁻¹² kg. La trame et le condensat `1415356492178881333` coïncident avec l’exécution continue. Pour refaire le parcours dans l’atelier, avancer une session à une date fermée, sauvegarder l’instantané, puis utiliser « Fermer le processus sauvegardé » et « Reprendre la session interrompue ». Le volet « Instantanés natifs » expose également la création de variantes. Les archives et instantanés sont sous `D:\these\irritator\.guiers-experiments`. [Source et observations précoces](http://127.0.0.1:4420/guiers-natif?interactive=1&session=64d3e072-5106-46fc-ac96-234f35de9345) · [Lancement](build-atelier-11g-2/lancement-effectif.log)

```powershell
./scripts/guiers/atelier-11g-2.ps1 -Verifier
./scripts/guiers/atelier-11g-2.ps1 -Arreter -PortWeb 4420
./scripts/guiers/atelier-11g-2.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Le commutateur `-SansNavigateur` conserve la même procédure de démarrage et permet de choisir ensuite le navigateur. Les qualifications natives peuvent être reproduites avec `scripts/guiers/qualifier-11g-2.py`, `scripts/guiers/qualifier-instantanes-11g-2.mjs`, `scripts/guiers/qualifier-interventions-11g-2.mjs` et le banc d’horizons `scripts/guiers/qualifier-numerique-11g-1.py`. Les historiques réutilisent les charges listées plus haut. Pour J365, définir `GUIERS_END_DAY=365` et `GUIERS_PHYSICAL_STEPS=4000000`. L’option `--sustained-boats 1` sélectionne le témoin de pêche hebdomadaire, et `--analytical-harvest` ajoute la référence disponible pour les trajectoires de pêche sans diffusion.

## Recommandations pour 11H

Qualifier ensemble le quantum par surface et le budget du terme logistique sur des mailles réduites, avec les rapports `G/A` les plus raides du futur référentiel. Garder une référence analytique sur populations isolées et des solutions intégrées indépendantes sur réseaux. Examiner près de zéro les apports diffusifs, les reprises de pêche, les extrema continus et la sensibilité de la repousse aux faibles stocks. Mesurer les sacs, mémoire, snapshots et débit des collecteurs sur plusieurs tailles avant d’en déduire le budget d’atelier. Les référentiels complets de 11H restent hors de cet incrément.
