# Irritator · 11G.1 · Qualification numérique des observations QSS

## Verdict

**GO sous réserves pour la démonstration et le domaine mesuré de l’atelier.** Les trois échecs précoces de 11G disparaissent sur le témoin H original à 100 pirogues. Les six campagnes interactives H à trois cycles passent les critères historiques observés sur sept jours. La croissance seule et la diffusion seule passent sur les grilles essayées jusqu’à J365. Le couplage complet et la réaction-diffusion passent à J7 et J14. Ils dépassent le seuil de densité à J30 et ceux de densité, de stock et de flux à J60. La pêche seule sur le témoin H, ainsi que les deux cas J, conservent leur rejet de positivité.

Travail sur `atelier01`, depuis `56e68770b2229fd200a8ad065f58db1536f29bdf`, après l’implémentation `0c785f10`. La référence 10F-R.1 est `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Le référentiel reste H (`guiers-H-8a`, 449 populations et 679 interfaces) avec les empreintes `55c430ce2cd58dcb79b5580ec5b94403470d24f9ff6bd57e68685fb9fbb27169` et `cb78bf45ff3d7d483679581a6f550ea2d91c329a7b00a94f748c67311d0f70c9`. [11G](GRAPHE_INCREMENT_11G_SIMULATION_INTERACTIVE_INTERVENTIONS_CONTINUATION.md) · [10F-R.1](GRAPHE_INCREMENT_10F_R_1_QUALIFICATION_FINALE.md) · [7D.1-Q](GRAPHE_INCREMENT_7D_1_Q_QUALIFICATION_QUANTUM.md) · [7D.2-F](GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md)

## Reproduction et correction de C0190

Le témoin source `eb510e2c-ab6c-4b7e-b1bf-0276d6fad554` a été rejoué avec sa charge SHA-256 `f0092c0239a4c9c0478f94fc01597a5cbc3091acdc88acc7cadd8e7918077ef4` et le runner 11G `f731221cb96bec8f4b517ac1bf23c26118bbf58bdcbdfef1fef08fbd5cac515b`. Les 36 observations, les trames physiques et les opérations du rejeu d’origine coïncident exactement. L’oracle retrouve les trois maxima en échec à J0,04813531056166123. La charge batch d’origine relue à cette date reproduit la même observation. [Rejeu 11G](build-atelier-11g-1/rejeu-original.log) · [RK4 11G](build-atelier-11g-1/oracle-11g-original-detail.jsonl) · [Charge batch](build-atelier-11g/oracle-baseline-native.json) · [Sortie native](build-atelier-11g-1/original-coupled.json)

| Mesure sur la grille originale | 11G | Correctif 11G.1 | Seuil historique |
| --- | ---: | ---: | ---: |
| Stock maximal, kg | 0,00430886 | 0,00407321 | 0,01 |
| Densité quantifiée maximale, kg/km² | 0,07712772 | 0,00493630 | 0,01 |
| Densité quantifiée RMS pondérée par l’aire, kg/km² | 0,00910195 | 0,00079368 | 0,003 |
| Flux natif instantané, kg/j | 0,00386009 | 0,00019066 | 0,001 |
| Captures totales, kg | 0,00008731 | 0,00009520 | 0,01 |
| Densité issue de l’état, kg/km² | 0,02557492 | 0,00472317 | 0,01 |
| Densité issue de l’état, RMS kg/km² | 0,00072270 | 0,00074604 | 0,003 |
| Écart maximal entre état et signal, kg/km² | 0,08597970 | 0,00025000 | Quantum 0,00025, avec enveloppe d’arrondi |
| Flux reconstruit depuis le stock, kg/j | 0,00019781 | 0,00019094 | Diagnostic |
| Intégrale d’interface, kg | 0,00064073 | 0,00064345 | Diagnostic |
| Production cumulée du lac, kg | 0,11024080 | 0,10887511 | Diagnostic |

C0190 a une aire de 0,47501662821590995 km², un stock initial de 9,5003325643182 kg, une croissance de 0,1 j⁻¹ et une capacité de 100 kg/km². L’interface E0279 la relie à C0189 avec 0,04126872411092045 km²/j. L’interface E0280 la relie à C0207 avec 0,026107660968531857 km²/j. Son quantum de stock vaut 0,00011875415705397748 kg. La sonde ferme J0 en 18 sacs et voit le stock quantifié initial parvenir au gain, puis une dérivée de 0,760026605145456 kg/j annoncer le premier franchissement à 0,00015625 j.

Juste avant cette échéance, les apports des autres mailles modifient la dérivée. À J0,00015624999999999998, le jet continu commence à 9,500451318475253 kg, avec des coefficients 0,7600434492417258, 0,05390130975070578 et 0,00043026922950571727. Le signal émis reste à 9,5003325643182 kg. Il manque environ 2,199 × 10⁻¹⁶ kg pour toucher le quantum. La racine positive est à environ 2,893 × 10⁻¹⁶ j de l’origine du jet. La formule cubique historique perd cette racine et rend l’échéance infinie. La mise au carré et les changements d’échelle de la forme déprimée font intervenir des termes très grands devant le petit résidu qui détermine la racine. À J0,04813531056166123, l’intégrateur a évolué à 20,077279510798 kg/km² et le gain se trouve encore à 20. L’écart représente 309,1 quanta. Sur E0632, orientée C0410 → C0421, les gains historiques valent 20,077201858 et 20 kg/km², avec une échéance infinie pour C0421. Le flux natif passe de 0,003860093 à 0,000003732 kg/j quand C0421 publie son jet corrigé. [Sondes E0632](build-atelier-11g-1/E0632.json)

Le correctif reprend la méthode de recherche monotone de QSS-7. Lorsque le coefficient cubique et les deux coefficients de plus bas degré ont le même signe après orientation, la différence de jets croît sur le demi-axe positif et admet un seul franchissement sortant. Le code certifie d’abord le résultat historique par le résidu relatif de la forme à termes positifs. Si nécessaire, il encadre la racine sur les durées représentables avec une évaluation mise à l’échelle. Le test C++ rejoue les jets minimaux de C0190 avec les deux signes. L’essai d’activation générale a déplacé les valeurs de référence 6D. La livraison active la correction par les paramètres des intégrateurs QSS3 construits par le couplage Guiers. [Noyau](lib/include/irritator/core.hpp) · [Graphe couplé](web/engine/runner/guiers-coupled.hpp) · [Régression C0190](test/qss.cpp) · [Sonde avant](build-atelier-11g-1/c0190-sonde-avant.jsonl) · [Sonde après](build-atelier-11g-1/rejeu-11g-1/C0190.json)

Sur la même date, l’état corrigé est de 20,07712791616295 kg/km² et le gain vaut 20,077118372953592 kg/km². L’écart est d’environ 9,54 × 10⁻⁶ kg/km². La correction agit sur l’événement physique et donc sur les échanges, avant le premier filet. [Oracle après](build-atelier-11g-1/oracle-temoin-livraison.jsonl)

## Contrats, flux et références

`read_stock` évalue `X + u h + μh²/2 + ph³/3`, avec `h = t − physical_origin`. Le polynôme quantifié est `q + mq h + pq h²`. Une transition externe peut réancrer ce polynôme sans nouvelle émission. Le gain reçoit le jet QSS3 `(q, mq, pq)` publié sur le port physique, conserve sa propre origine `tl` et multiplie les trois coefficients par `1/A`. À une date physiquement fermée, la sonde compare le jet stocké, le dernier jet réellement émis et le jet du gain. Les observations ne déplacent aucune échéance. La matrice E8 inclut J0, la moitié du premier délai positif, la première échéance fermée et une date intermédiaire. Le démarrage passe par le stock puis le gain, les réacteurs, les sommes et les gains d’interface. Les sources de régulation agissent après fermeture des événements préexistants. [Sonde passive versionnée](scripts/guiers/qualifier-11g-1.mjs) · [Ordonnanceur](lib/src/simulation.cpp) · [Couplages d’observation](lib/src/observer-couplings.hpp)

`cells[6*i]` reste le stock et `cells[6*i+1]` le gain QSS. `fluxKgDay` reste le flux natif instantané. `edgeIntegralsKg` conserve l’intégrale du jet natif publié. Le nouveau bloc facultatif `ecologyObservations` v1 donne `stateDensityKgKm2 = X/A` et `stateReconstructedFluxKgDay = G(ρXᵢ − ρXⱼ)` dans l’ordre natif. Le signal QSS, son écart par rapport à l’état et les deux flux sont lisibles dans les observations scientifiques. La couche de densité utilise `X/A`. L’ancien nom de densité et son sens sont conservés dans les parcours historiques. [Contrat](web/packages/contracts/guiers-interactive.ts) · [Lecteur et carte](web/apps/frontend/components/graph-lab/guiers-interactive.tsx)

La décomposition du flux garde l’orientation native. Sur le témoin de 100 pirogues, `F_natif − G(ρQᵢ − ρQⱼ)` reste sous 7,1 × 10⁻¹⁶ kg/j. Le bilan par population `B + C − D − R − B₀` ferme sous 2,85 × 10⁻¹⁴ kg et le bilan global sous 6 × 10⁻¹² kg sur la grille originale. L’oracle intègre aussi la densité sans masque de pression pour vérifier séparément les cumuls d’interface. Les intégrales RK4 utilisent les surfaces et conductances de la charge, rétablissent les opérations à partir des étapes nautiques et placent les ruptures aux dates des décisions. La différence entre les pas RK4 0,40 et 0,20, mis à l’échelle selon le modèle, est de 1,97 × 10⁻⁸ sur les états intégrés. Les seuils historiques sont conservés sur les signaux et les flux natifs. Les nouveaux critères de densité appliquent les mêmes valeurs à `X/A` et la borne d’écart état–signal vaut le quantum avec une enveloppe de 10⁻⁹ kg/km². La production cumulée est vérifiée par maille à 0,10 kg, conformément à 11D.1. L’écart global reste indiqué séparément. [Oracle interactif](scripts/guiers/oracle-11g.py) · [Intégrateur RK4](scripts/guiers/oracle-11d-1.py)

| Témoin | Référence et résultat |
| --- | --- |
| E1, E2, E7 | Stock constant exact. Logistique analytique à 0,1 j⁻¹. Plus grand écart de densité continue 0,00014965 kg/km², y compris sur la petite aire de 4,2567 m². Deux petites trajectoires avec pêche restent rejetées dans J. |
| E3 | Formule exponentielle pour le gradient entre 0,4750 et 0,04 km². Écart d’état inférieur à 0,00007759 kg/km². Conservation globale contrôlée à 10⁻⁷ kg. |
| E4, E5 | Banc isolé G01–G05. Le prélèvement respecte l’exponentielle par morceaux aux pressions 100, 25, 0 puis 100 %. Stock final 89,3597293695 kg contre 89,3597347109 kg, effort 108 km·h. |
| E6 | Réaction-diffusion H, RK4 raffiné et témoins de croissance/diffusion séparés. L’erreur longue reste mesurable avec un gain à l’intérieur du quantum. |
| E8 | Observations précoces de la sonde, reprise après clôture et invariance du condensat physique vérifiée. |

Une quadrature indépendante par trapèzes du flux échantillonné d’E3 converge vers le cumul natif de 0,5533543167 kg. L’écart diminue de 1,52 × 10⁻⁶ à 4,23 × 10⁻⁷ puis 1,13 × 10⁻⁷ kg aux pas de 0,004, 0,002 puis 0,001 j. L’intégrale analytique du flux exponentiel est de 0,5533560868 kg. [Quadrature E3](build-atelier-11g-1/diffusion-quadrature.jsonl)

## Trajectoires, convergence et ressources

En batch et en interactif sans intervention, les lectures aux cinq dates communes donnent une différence exactement nulle pour les stocks, les densités quantifiées, les flux, les captures et les cumuls contrôlés. Les 81 900 émissions de navigation et les 900 opérations datées coïncident. Les graphes batch et interactif comptent 57 970 et 57 980 sacs. Le second contient les atomes supplémentaires du dispositif de régulation. Dans le graphe interactif, l’avance continue, les pauses et les observations supplémentaires donnent le même condensat des dates, transitions et messages, `6662857129404531325`. [Preuve de parité](build-atelier-11g-1/rejeu-livraison/parite.json)

| Quantum surfacique, kg/km² | Erreur max densité QSS, kg/km² | Écart état–signal, kg/km² | Erreur stock, kg | Flux natif, kg/j | Sacs physiques |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0,001 | 0,0377173 | 0,00099975 | 0,0371402 | 0,00175936 | 46 712 |
| 0,0005 | 0,0436382 | 0,00050000 | 0,0399255 | 0,00187463 | 51 634 |
| 0,00025 | 0,0050078 | 0,00024978 | 0,0039823 | 0,00018210 | 57 970 |
| 0,000125 | 0,0104367 | 0,00012491 | 0,0103770 | 0,00047722 | 66 658 |
| 0,0000625 | 0,0058788 | 0,00006248 | 0,0058336 | 0,00027687 | 76 683 |

Les cinq quanta ont été essayés trois fois sur la même charge de couplage 100 pirogues sans décision additionnelle. L’écart entre état et signal suit le quantum sur la grille. Les erreurs de trajectoire présentent une convergence non monotone à cette résolution. Le quantum de 0,00025 kg/km² conserve le meilleur compromis éprouvé. L’ancien plancher du lecteur natif a été levé pour permettre la comparaison, sous les gardes de positivité, de temps et de ressources. Le paramètre d’atelier reste à sa valeur historique. Les erreurs de production, captures et transferts ainsi que la taille et les ressources figurent dans le journal. [Convergence](build-atelier-11g-1/convergence.jsonl) · [Charges et sorties](build-atelier-11g-1/convergence)

Au quantum historique, le batch compte 100 231 modèles, 112 063 connexions, 18 observations et au plus 224 micro-sacs par date avant et après. Les sacs passent de 57 772 à 57 970, les transitions de 1 098 819 à 1 097 726 et les messages de 515 145 à 514 547. En trois répétitions par version, les pics médians de mémoire résidente valent 125,9 et 126,8 Mo. Les tailles des sorties sont de 5,63 Mo. Sous la charge concurrente du poste, les médianes mesurées sont de 867 et 952 ms pour la simulation et de 349 et 340 ms pour l’initialisation. Ces temps décrivent la recette locale. [Mesures avant](build-atelier-11g-1/cout-original.jsonl) · [Mesures après](build-atelier-11g-1/convergence-livraison.jsonl)

| Flotte H, trois cycles avec décisions datées | Capture 11G, kg | Capture 11G.1, kg | Effort km·h | Sacs après |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 8,577776 | 8,577789 | 962,727 | 55 854 |
| 100 | 16,406078 | 16,406101 | 9 627,267 | 58 077 |
| 200 | 16,545085 | 16,545108 | 19 254,534 | 59 041 |
| 306 | 16,587101 | 16,587124 | 29 459,438 | 59 772 |
| 500 | 16,619768 | 16,619790 | 48 136,336 | 61 493 |
| 1 000 | 16,646095 | 16,646117 | 96 272,672 | 65 865 |

La matrice reprend les charges complètes et les interventions originales à leurs dates acquittées, y compris les arrêts intermédiaires d’archivage. Pour chaque flotte, les émissions nautiques et les opérations concordent avec l’archive. Les résidus de récupération sont inférieurs à 4,1 × 10⁻¹² kg en fin de campagne. Les archives expérimentales consomment entre 4,0 et 63,6 Mo, et les journaux conservent les compteurs et la charge de référence de chaque exécution. [Archives 11G](build-atelier-11g/matrice-flottes) · [Matrice 11G.1](build-atelier-11g-1/flottes-livraison.log) · [Oracle de la matrice](build-atelier-11g-1/oracle-flottes-livraison.jsonl)

| Horizon en jours | Complet H100 | Réaction-diffusion H | Croissance seule | Diffusion seule | Pêche seule H100 |
| ---: | --- | --- | --- | --- | --- |
| 7 | Passe | Passe | Passe | Passe | Rejet C0134 |
| 14 | Passe | Passe | Passe | Passe | Rejet C0134 |
| 30 | Densité | Densité | Passe | Passe | Rejet C0134 |
| 60 | Densité, stock, flux | Densité, stock, flux | Passe | Passe | Rejet C0134 |
| 90 | Densité, stock, flux | Densité, stock, flux | Passe | Passe | Rejet C0134 |
| 180 | Densité, stock, flux | Densité, stock, flux | Passe | Passe | Rejet C0134 |
| 365 | Densité, stock, flux | Densité, stock, flux | Passe | Passe | Rejet C0134 |

Les horizons prolongés gardent les trois cycles des sept premiers jours. À J30, le pic de densité QSS est de 0,017419 kg/km² et celui d’état de 0,017435. De J60 à J365 les maxima historiques persistent à 0,023024 kg/km², 0,018803 kg et 0,001097 kg/j. Les essais sans pêche isolent l’interaction croissance–diffusion. À J21, C0012 porte le maximum de densité d’état de l’essai J30. À J32, C0316, C0322 et E0439 portent respectivement les maxima de densité d’état, de stock et de flux de l’essai J60. La proximité entre `F_natif` et le flux reconstruit à partir de l’état, et le respect de la bande sur la grille, indiquent que l’erreur restante vient principalement de la trajectoire continue calculée. Le partage précis de cette erreur entre la troncature des opérateurs et les changements de calendrier à signes mixtes reste ouvert. [H avant](build-atelier-11g-1/horizons-avant.jsonl) · [H après](build-atelier-11g-1/horizons-livraison.jsonl) · [Localisation](build-atelier-11g-1/horizons-localisation.log) · [Reproductions](build-atelier-11g-1/horizons-livraison)

## Positivité

| Cas | Aire km² | Stock initial kg | Croissance j⁻¹ | Racine du jet de densité | Minimum natif |
| --- | ---: | ---: | ---: | ---: | ---: |
| J, pêche à filet constant | 4,256699646 × 10⁻⁶ | 8,513399292 × 10⁻⁵ | 0 | J1,00609634 | −7,85386843 × 10⁻⁵ kg/km² |
| J, avec réaction | 4,256699646 × 10⁻⁶ | 8,513399292 × 10⁻⁵ | 0,1 | J1,01214801 | −7,32251702 × 10⁻⁵ kg/km² |
| H100, pêche seule, C0134 | 0,999285913 | 4,99642956 | 0 | J2,85778628 | −4,17406562 × 10⁻⁵ kg/km² |

Les charges J portent un filet de 0,001 km avec β de 0,05 et un quantum de stock de 1,0641749115 × 10⁻⁹ kg. La diffusion est nulle. La référence analytique de J sans réaction décroît exponentiellement et reste positive. Le gain natif conserve un jet linéaire décroissant jusqu’au franchissement de zéro, tandis que le contrôle observe l’extremum du segment. La sonde avant rejet donne, pour J sans réaction puis J avec réaction, des stocks de 8,98 × 10⁻¹⁰ et 9,37 × 10⁻¹⁰ kg et des taux de prélèvement de 1,055 × 10⁻⁸ et 1,101 × 10⁻⁸ kg/j. À l’origine du jet invalide de C0134, le stock vaut 2,808 × 10⁻⁴ kg pour un quantum de 2,498 × 10⁻⁴ kg. Le taux de prélèvement vaut 0,0012844 kg/j. La prochaine investigation doit relier les publications à la longueur effective instantanée et aux racines à signes mixtes près de zéro. [Charge J sans réaction](build-atelier-11g/J-r0-7j-entree.json) · [Charge J avec réaction](build-atelier-11g/J-r0.1-7j-entree.json) · [Verdict J](build-atelier-11g-1/J-r0.stderr) · [Verdict J réaction](build-atelier-11g-1/J-r0.1.stderr) · [Charge C0134](build-atelier-11g-1/horizons/fishing-J7-q0.00025.input.json) · [Sonde J](build-atelier-11g-1/J-r0-sonde.json) · [Sonde J réaction](build-atelier-11g-1/J-r0.1-sonde.json) · [Sonde C0134](build-atelier-11g-1/C0134-sonde.json)

## Traces QSS 8P-Bis et simulation imbriquée 8J

L’oracle analytique intègre les dérivées constantes ou polynomiales des 36 configurations du driver 8P-Bis, impose `X=3` aux deux dates de réinitialisation possibles et applique les dérivées 2 puis −1 aux dates des commandes. Il autorise la sortie de l’état précédent dans le sac confluent. Il couvre les 324 observations et les 116 émissions actuelles, avec un résidu maximal de 1,78 × 10⁻¹⁵. Dans la référence historique, 96 observations et 8 émissions violent cette sémantique. Les tests avec instrumentation et sans instrumentation donnent les mêmes traces physiques. [Rapport 8P-Bis](reports/state-observer-pdevs-conformity-8P-bis.md) · [Oracle](scripts/guiers/oracle-traces-11g-1.py) · [Comparaison](build-atelier-11g-1/oracle-traces.json)

Le diff Git de `core.hpp` isole deux changements amont. Le témoin réduit compile les mêmes méthodes QSS1 extraites de `a9d25bbf`, `0d6bd5d5` et `79ecc0de` sous MSVC avec le même pilote. À J0,75 les valeurs publiées valent respectivement `0x1.0000000000001p+1`, `0x1.8000000000002p+1` et `0x1.8000000000000p+1`. Le premier changement est `0d6bd5d5139f8a47cd107f6fc0dd612a77a8ed19`, qui conserve les dérivées au reset et traite le message simultané. `X(1)` passe de 3 à 3,5. `79ecc0de5e924aa86ca60d0a58db3e5650d2534c` fait ensuite émettre 3 exactement. Sur le premier parent de la branche de livraison, l’intégration des deux modifications est dans `087afd90`. La comparaison de bout en bout conserve les traces 8P-Bis et 10F/11G. Le test d’égalité historique reste exécutable et signale cette divergence. L’oracle analytique vérifie les deux traces sans réécrire l’ancienne. [Pilote réduit](build-atelier-11g-1/historique-qss/same-reset-driver.cpp) · [Trois compilations dans le même pilote](build-atelier-11g-1/historique-qss/trace.log) · [Différentiel natif](build-atelier-11g-1/ctest-observateurs.log) · [Trace historique](build-atelier-11g-1/observateurs/differential-before.txt) · [Trace courante](build-atelier-11g-1/observateurs/differential-after.txt)

En 8J, chaque occurrence reçoit deux requêtes logiques à J1 et J3. Chaque requête exécute deux candidats, avec `u=0,5` et `u=2`, initialisés à `X=7`, `dQ=10⁻⁵`, et à horizon enfant J2. Le critère `u²⁰⁰⁰` est fini pour 0,5 et déborde pour 2. Le compteur port 9 compte les appels à `simulation::run` par candidat. Le port 11 les additionne par campagne. Le port 7 donne le nombre de résultats valides, le nombre de candidats et l’identité de campagne. Le driver réduit, compilé avec les deux libirritators, donne cinq appels anciens et quatre actuels par enfant. La différence est un sac à J0 qui livrait autrefois le message émis dans le sac précédent. Le coordinateur depuis `962042b5` livre pendant le sac émetteur. Dans les deux versions, le critère émet à J0, le stock franchit le quantum à `dQ/u` et un appel clôt l’horizon. Le résultat invalide provoque la réinitialisation de chaque occurrence au nouvel appel logique. L’oracle 8J vérifie le calendrier, les statuts, les identités et les compteurs avec une et deux occurrences. La trace 8J originale conserve `[[10,0,1],[10,0,2]]` et le moteur actuel donne `[[8,0,1],[8,0,2]]`. [Driver commun](test/state-observer-8p-bis/reflexive-calendar.cpp) · [Calendrier 8J](build-atelier-11g-1/historique-8j/ancien.log) · [Calendrier actuel](build-atelier-11g-1/historique-8j/courant.log) · [Résultat 8J original](build-atelier-11g-1/8j/original-8j.json) · [Test qualifié](build-atelier-11g-1/8j-courant.log)

## Instantanés et archives

| Élément | IRTS v15 | IRTD v15 |
| --- | --- | --- |
| Dynamique des modèles, identifiants et connexions | Oui, dans une structure compatible | Oui |
| Paramètres initiaux, bornes et définition des HSM | Fournis par l’instance d’accueil. L’état courant du modèle HSM est sérialisé parmi les dynamiques | Inclus |
| Ordonnanceur, dates, ports, messages et sorties actives | Inclus aux frontières publiques du moteur | Inclus |
| Observateurs, resamplers, lectures datées et réponses | Inclus | Inclus |
| Simulations intégrées | Copies courantes, états de campagne, critères, réponses et générateur de facteurs. Les prototypes viennent de l’instance d’accueil | Prototypes, facteurs, objectifs et copies courantes |
| Sources | Paramétrage des sources fourni par l’instance d’accueil | Définitions, états et références aux fichiers. Le contenu externe est rouvert au chargement |
| Collecteurs Guiers | Extérieurs au format | Extérieurs au format |

Les tests `snapshot-lifecycle`, `nested-snapshot`, `protocol-snapshots` et `test-binary-sims` exercent la sauvegarde et la restauration du moteur. Pour 11G.2, la restauration Guiers complète exige une transaction à date fermée enregistrant un dump IRTD, son empreinte et le SHA-256 du runner, la charge native et le référentiel. Ajouter les jets et cumuls de flux, de production et d’effort, les registres et inventaires de pêche, les états et compteurs nautiques, les observations et leurs curseurs, l’état des interventions et la chronologie durable, ainsi que le condensat cumulatif de la trace. Les références externes doivent avoir une identité vérifiable. La recette doit reprendre depuis le milieu d’une immersion et d’une pression puis vérifier la trace future et les transferts face à une instance jamais interrompue. [Contrats binaires](lib/include/irritator/binary-simulation.hpp) · [Sérialisation](lib/src/binary.cpp) · [Recette](build-atelier-11g-1/ctest-observateurs.log)

Les exécutables et les archives 11F/11G gardent leur empreinte et leur lecture. Le rejet en rejeu exact par un runner d’une autre empreinte reste actif. Le banc de 11G.1 peut exécuter une charge archivée à ses dates originales et publie un nouvel objet de preuve lié par l’ID source, le SHA-256 natif et les deux identités de runner. Une archive issue de la démonstration courante peut être branchée par rejeu de ce même runner. Le catalogue persistant garde son emplacement `.guiers-experiments` ou `GUIERS_EXPERIMENTS_DIR`. Les tests de confidentialité et leurs écritures utilisent le catalogue de qualification 4430. [Rejeu et filiation](web/apps/api/src/services/guiers-interactive-sessions.ts)

## Recette et limites

| Exigence | Preuve et résultat |
| --- | --- |
| A–D, F–G · Références, observations et flux | Rejeux originaux, sonde C0190, références RK4, décomposition et contrat versionné |
| E · Témoins réduits | Vérificateur et valeurs analytiques, cas J archivés et sonde des premières dates |
| H · Équivalence | Cinq dates communes identiques en batch et interactif, condensat conservé lors de lectures supplémentaires |
| I · 8P-Bis | Égalité historique en échec, référence des états et valeurs publiées validée pour le moteur courant |
| J · 8J | Cause reproduite par les deux versions de la bibliothèque. Oracle de compteurs mis à jour |
| K–M · Horizons, flottes et positivité | Matrices complètes, rejet documenté de J et de la pêche seule sur H100 |
| N · Instantanés | Restauration moteur qualifiée, extension des collecteurs spécifiée pour 11G.2 |
| O · SIG | Python 3.12.16, Shapely 2.2.0, GEOS 3.14.1, pyproj 3.8.0, PROJ 9.8.1, pyshp 3.1.9. Les 26 tests passent avec les données H versionnées. [Vérificateur](scripts/guiers/verifier-sig-11g-1.ps1) · [Journal](build-atelier-11g-1/sig-versions.log) |
| Moteur, runner et observateurs | 21/21 CTest moteur et 76/76 CTest runner en copie isolée. La référence 6D retrouve ses valeurs historiques après activation ciblée du profil. L’oracle 8P-Bis complète les 13/14 tests observateurs. [Moteur](build-atelier-11g-1/ctest-moteur-livraison.log) · [Runner](build-atelier-11g-1/ctest-runner-livraison.log) · [Observateurs](build-atelier-11g-1/ctest-observateurs-livraison.log) |
| Node, HTTP et TCP | 138/138 sur la livraison. Première copie isolée à 136/138, puis 2/2 ciblés après remise en place du dossier SIG et du runner historique. [Initial](build-atelier-11g-1/node-api.log) · [Compléments](build-atelier-11g-1/node-api-complements.log) · [Livraison](build-atelier-11g-1/node-api-livraison.log) |
| TypeScript, production Web et Vitest | Vérification TypeScript et production Next. Vitest 736/737 puis 25/25 sur le fichier relancé. [Vitest](build-atelier-11g-1/vitest-runner.log) · [Rejeu](build-atelier-11g-1/vitest-rejeu.log) |
| Desktop | Chromium/Chrome sous Windows aux 1366 × 768, 1920 × 1080 et 2560 × 1440. Interaction, reprise, décisions, carte de densité, diagnostics, lecture d’archives, variante, plein écran, projection et absence de débordement. 19/20 initialement, test 11F réussi après ajout de la configuration archivée au catalogue isolé. Les trois lectures de l’archive finale sont validées aux mêmes dimensions. [Matrice](build-atelier-11g-1/desktop.log) · [Confidentialité](build-atelier-11g-1/desktop-confidentialite.log) · [Captures](build-atelier-11g-1/playwright) · [Clôture](build-atelier-11g-1/desktop-livraison-final.log) |

Le plafond de pas historique de 500 000 est un budget opérationnel. Le banc long réserve 2 000 000 sacs et 365 jours au runner. À J365, H100 utilise 1 953 547 sacs sur 2 000 000 disponibles. Les gardes d’atelier restent configurables, notamment 1,5 Gio par processus Windows et 160 Mio par réponse. Le plafond de 30 jours dans l’atelier relève du profil d’exploitation. Le résultat long retire la qualification scientifique même lorsque la simulation s’achève. La limite de restauration complète tient à l’état des collecteurs détenu par le runner. Aucune limite intrinsèque maximale de durée ou de flotte n’est établie par ces campagnes.

### Reproduction en ligne de commande

Depuis la racine du dépôt, les budgets suivants reproduisent le témoin de 100 pirogues et la matrice longue. Le banc s’appuie sur le Python 3.12.16 vérifié par le lanceur SIG avec les dépendances du dossier `build-sig-guiers/venv/Lib/site-packages`.

```powershell
$env:GUIERS_NATIVE_BYTES = '33554432'
$env:GUIERS_PROCESS_MEMORY_BYTES = '1610612736'
$env:GUIERS_OBSERVATION_VALUES = '5000000'
$env:GUIERS_BOATS = '1100'
$env:GUIERS_NETS = '4000'
$env:GUIERS_OPERATIONS = '12000'
$env:GUIERS_CONTRIBUTIONS = '12000'
$env:GUIERS_NAVIGATION_MODELS = '900000'
$env:GUIERS_NAVIGATION_STAGES = '850000'
$runner11g1 = 'build-atelier-11g-1/runner-livraison/irritator-runner.exe'
$temoin11g = 'eb510e2c-ab6c-4b7e-b1bf-0276d6fad554'
./build-guiers-tools/node.exe scripts/guiers/qualifier-11g-1.mjs repeat $runner11g1 .guiers-experiments build-atelier-11g-1/reproduction $temoin11g
./build-guiers-tools/node.exe scripts/guiers/qualifier-11g-1.mjs probe $runner11g1 .guiers-experiments build-atelier-11g-1/reproduction $temoin11g
$env:GUIERS_END_DAY = '365'
$env:GUIERS_PHYSICAL_STEPS = '2000000'
$env:PYTHONPATH = (Resolve-Path build-sig-guiers/venv/Lib/site-packages).Path
& $Python scripts/guiers/oracle-11g.py --repeated build-atelier-11g-1/reproduction $temoin11g
& $Python scripts/guiers/qualifier-numerique-11g-1.py $runner11g1 build-atelier-11g/oracle-baseline-native.json build-atelier-11g-1/reproduction-horizons --horizons 7 14 30 60 90 180 365 --families full reactionDiffusion growth diffusion fishing
```

## Démonstration

Le [témoin final des 100 pirogues](http://127.0.0.1:4420/guiers-natif?interactive=1&session=51996fe4-cda1-4430-b3ae-9ab9e83946df) est ouvert dans le navigateur. La lecture n°3 affiche l’observation précoce de C0190. Les services Windows restent actifs sur **4420** pour le Web et **4421** pour l’[API](http://127.0.0.1:4421/api/v1/health), sous la session `11g-1-20261207-072245-13410497`. Le SHA-256 du runner vaut `8278427fa8a71472d652cf50449a4e446cc163f875c4f8bedd640a591ed3072e` et celui du noyau inscrit dans l’acquittement vaut `69b5d65976194f52e7fd7a149a8840efd41cda65ec9078c98a9774326002508c`. Le frontend et l’API de production ont été reconstruits pour cette session. [Vérification du lanceur](build-atelier-11g-1/verification-livraison.log) · [Lancement](build-atelier-11g-1/lancement-livraison.log) · [Journaux](build-atelier-11g-1/sessions/20261207-072257-4420-25188) · [Oracle du témoin HTTP](build-atelier-11g-1/oracle-demonstration-livraison.jsonl)

La carte permet de superposer la densité issue du stock et de garder les villages et ports visibles. Sélectionner C0190 dans une lecture du premier acquittement ou retrouver la séquence d’observation à J0,04813531056166123. Le volet scientifique donne le gain, l’écart de quantification et les flux natifs et reconstruits. Pour une variante, partir de la décision à J0,75 avec 100 filets immergés ou réutiliser le formulaire sur une nouvelle session. À la clôture, vérifier 16,4061010913 kg capturés, 9 627,26720994 km·h et la publication de l’archive.

```powershell
./scripts/guiers/atelier-11g-1.ps1 -Verifier
./scripts/guiers/atelier-11g-1.ps1 -Arreter -PortWeb 4420
./scripts/guiers/atelier-11g-1.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Ajouter `-SansNavigateur` pour démarrer sans ouvrir la page. L’incrément 11G.2 peut traiter la restauration des collecteurs et la décomposition des jets de réaction-diffusion longs. Le passage à 11H reste hors du périmètre de ces travaux.
