# Atelier à Mbane · Correctif 05

Le générateur prépare les activités sur le graphe nautique qualifié, en tenant compte du calendrier réel des réserves et de la disponibilité de chaque pirogue. Les pirogues empêchées conservent leur identité, leur équipement, leur programme demandé et leur port. La campagne peut être exécutée avec les autres pirogues ou sans activité de pêche lorsque toute la flotte est immobilisée.

Le travail part de la branche `atelier01`, au correctif 04 `a9000e4d`. Les correctifs 02 `12162e00` et 03 `6949874c`, dont les mécanismes de pression résiduelle et le partage des destinations entre pirogues, servent de références. Les dossiers historiques restent utilisables dans « Scénarios enregistrés ».

## Planification nautique et calendrier

La version `guiers-adaptive-v1` résout les affectations dans l’API. Le navigateur transmet le programme nominal, les listes de candidats, les graines, les réserves et les paramètres imposés. Les affectations, le programme et les diagnostics retournés sont associés à une empreinte d’intégrité. L’exécution utilise le jeton de l’aperçu et renvoie les empreintes du programme natif, de la configuration et du runner.

1. Le premier essai utilise les affectations nominales. Les ports et les zones personnalisés, les listes de candidats et les programmes verrouillés bornent les choix.
2. Chaque déplacement utilise les arêtes du graphe qualifié. Le routeur examine les intervalles effectivement traversés dans les polygones. Les passages fermés depuis J0 sans réouverture sont écartés du graphe de recherche. Lors d’une fermeture temporaire, les chemins simples sont examinés par longueur croissante, en recalculant les dates à chaque tentative.
3. Les placements sont contrôlés sur leur géométrie physique, les contraintes du filet et les règles actives à la date de l’opération. Le planificateur examine les variantes dans les zones et les ports autorisés. Il peut revenir sur un choix de placement précédent lorsque celui-ci compromet une séance suivante.
4. L’API compare les programmes par pirogue. Le mode de proximité mesure la distance nautique cumulée, y compris les repositionnements, l’attente au port, les relèves et le débarquement. Le mode aléatoire classe les choix admissibles à partir des graines. Le mode de distance maximale impose une borne à chaque trajet du point d’embarquement ou d’attente au filet.
5. Sous quotas spatiaux, une recherche bornée réaffecte les choix disponibles à l’échelle de la flotte. Un écart proposé s’affiche avec les quantités demandées et retenues. Sa validation est liée à l’empreinte de la configuration et de l’écart présenté.
6. Le planificateur revalide le programme retenu avant de produire la requête native. Pour une pirogue empêchée, le programme retient l’identité et le port initial sans créer de trajet ni de filet natif.

Pour une arête de longueur `L` en kilomètres et à vitesse `v` en km/h, la durée vaut `L/v` heures. Une relève programmée après la pose doit laisser au moins la durée du retour précédent et de l’aller suivant. Dans le cas symétrique à 6 km/h, 12 h entre les opérations autorisent jusqu’à 36 km par trajet. Un trajet de 42 km implique 14 h aller-retour. Un intervalle symétrique de 48 h avec une immersion de 24 h donne une borne de 72 km entre port et filet. Le planificateur calcule les bornes à partir des trajets effectifs, de la dernière disponibilité et des ports de chaque opération.

## Réserves, séances et réévaluation

La pêche et la navigation sont contrôlées séparément. Une restriction de pêche stricte refuse les nouvelles poses incompatibles et les relèves en régime adaptatif. Les recouvrements partiels utilisent les portions du filet dans le domaine aquatique. Les coefficients de pression résiduelle sont transmis sans modification au calcul écologique. Leur combinaison applique le régime le plus restrictif sur la portion et la date concernées. Une fermeture nautique s’applique également lorsque le coefficient de pêche vaut 100 %.

Une fermeture qui survient après une pose peut laisser un filet immergé si une opération suivante devient interdite. Les opérations précédentes et les stocks natifs sont conservés. Un filet encore immergé reste indisponible pour un nouveau cycle. Une séance ultérieure peut reprendre à la dernière position atteinte si ses opérations sont admissibles.

Le changement d’une réserve invalide l’aperçu. À la réévaluation, les placements et les affectations précédemment admissibles sont essayés à nouveau. Le bilan distingue les séances annulées et en cours à l’horizon. Les itinéraires rejetés restent dans les diagnostics. La carte affiche les trajets retenus en bleu, les détours en tirets violets, les pirogues empêchées en orange et les périmètres nautiques avec un contour orange.

L’effort nominal empêché se calcule sur les cycles non retenus. L’effort réglementaire supprimé se calcule à partir de la différence entre l’effort immergé et l’effort effectif. Les comptes économiques sont alimentés par les sorties et les transferts natifs, avec les coûts fixes du jeu de paramètres économique.

## Capacité de charge par défaut

Les nouveaux scénarios utilisent une biomasse uniforme de 100 000 kg et une capacité surfacique de 800 kg/km². Les autres réglages écologiques par défaut sont la croissance de 0,1 j⁻¹, la diffusion de 0,05 km²/j, le quantum de 0,001 kg/km², le pas de 1 jour et la graine 42. La capacité locale vaut `800 × surface aquatique de la cellule`. À 220,122207973 km², la somme vaut environ 176 097,77 kg. La valeur de 800 kg/km² est une hypothèse d’atelier.

| Résolution | Capacité du domaine (kg) | Biomasse à J7 (kg) | Valeur analytique à J7 (kg) | Écart absolu (kg) |
| --- | ---: | ---: | ---: | ---: |
| H-1000 | 176 097,77 | 127 802,43 | 127 802,46 | 0,02 |
| H-500 | 176 097,77 | 127 802,45 | 127 802,46 | 0,01 |

Le témoin uniforme suit la référence logistique `B(t) = K / (1 + (K/B(0) - 1) exp(-r t))`. Sur les deux grilles, les deux tirages de graine 42 donnent les mêmes masses initiales par cellule à empreinte identique et une biomasse totale de 100 000 kg. Sur H-500, la concentration des 100 000 kg dans les trois premières cellules déclenche encore le diagnostic de densité négative à J2,95 pour 100 kg/km² et à J2,30 pour 800 kg/km². Les réponses natives complètes sont référencées dans `qualification-ecologique.json`.

## Campagnes natives

| Témoin | Pirogues parties | Cycles retenus | Détours par pirogue | Captures (kg) |
| --- | ---: | ---: | ---: | ---: |
| MB-C05-R01 · tirage sans réserve | 20 | 40 | 0 | 1 128,54 |
| MB-C05-R02 · réserve de pêche stricte | 20 | 40 | 0 | 1 129,93 |
| MB-C05-R03 · port fermé à la navigation | 20 | 40 | 0 | 1 096,72 |
| MB-C05-R04 · détours nautiques | 4 | 8 | 4 | 339,30 |
| MB-C05-R05 · flotte partielle | 17 | 34 | 0 | 1 002,68 |
| MB-C05-R06 · flotte immobilisée | 0 | 0 | 0 | 0 |
| MB-C05-R07 · réactivation | 20 | 40 | 0 | 1 269,91 |
| MB-C05-R08 · fermeture de la seconde séance | 4 | 4 | 0 | 173,35 |
| 05-H18 · témoin R01 sur H-500 | 20 | 40 | 0 | 827,85 |

Le témoin R01 utilise vingt pirogues, six km/h, un filet de deux kilomètres, deux immersions de 24 h, une relève à 12 h et un départ toutes les 48 h. L’horizon est de cinq jours. Les ports candidats sont PORT01, PORT02 et PORT03. Les zones candidates sont ZP06 à ZP09. Le témoin R05 conserve vingt pirogues dans le scénario et 17 programmes opérationnels. R06 conserve les vingt identités, avec zéro sortie, zéro pose et zéro capture. La biomasse libre finale de R06 est de 120 486,46 kg. Le témoin R07 conserve les itinéraires des 17 pirogues déjà opérationnelles. Le rejeu de R05 après import reproduit l’empreinte native.

R01 et H-500 utilisent les mêmes itinéraires physiques. Les contributions sont réintersectées sur la grille écologique de chaque résolution. Le résidu de masse maximal observé sur ces témoins est inférieur à 1,5 × 10⁻⁹ kg.

Les témoins complémentaires ont confirmé qu’un détour géographiquement admissible peut dépasser le délai de relève et qu’un port candidat peut rétablir la faisabilité. Une réserve de pêche seule laisse passer les itinéraires existants. La superposition d’une réserve stricte et d’une réserve à pression résiduelle de 100 % bloque les nouvelles poses dans le périmètre commun. Dans le cas de fermeture après pose, le filet reste immergé à l’horizon avec le stock natif conservé. Les trois comptes empêchés de R05 ont une distance, un temps de navigation, un nombre de sorties, un revenu et un coût variable nuls. Le résidu du bilan physique et économique est de 1,16 × 10⁻¹⁰ kg.

## Recherche et mesures

| Pirogues | Combinaisons essayées | Placements inspectés | Temps HTTP d’aperçu (ms) | Opérationnelles |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 132 | 984 | 47 | 3 |
| 10 | 440 | 3 280 | 82 | 10 |
| 20 | 880 | 6 560 | 139 | 20 |
| 50 | 2 200 | 16 400 | 337 | 50 |
| 100 | 4 400 | 32 800 | 646 | 100 |

Les empreintes des aperçus répétés sont identiques pour chaque effectif. Les mesures correspondent à deux cycles et à 36 combinaisons nominales par pirogue, auxquelles s’ajoutent les variantes de placement. Elles qualifient la génération jusqu’à 100 pirogues dans ce domaine expérimental. L’exécution native comparative sur les deux grilles porte sur vingt pirogues. Le maximum échantillonné de mémoire résidente de l’API après sérialisation est de 382 Mio sur 14 réponses natives.

En H-500, la première exécution témoin hors du profil d’atelier a atteint 500 001 pas pour un budget de 500 000 à J4,128672. La même expérience s’exécute dans le profil d’atelier, qui configure un budget plus élevé. L’exécution simultanée des suites native et Chromium a également déclenché la garde mémoire de Windows, avec 4 831 838 208 octets demandés pour 3 193 106 432 disponibles. Les campagnes de qualification ont ensuite été exécutées en série.

| Graine | Générateur historique | Aléatoire admissible (km) | Proximité (km) |
| ---: | --- | ---: | ---: |
| 42 | Refus de planification | 4 022,79 | 2 236,58 |
| 73 | Refus de planification | 4 427,86 | 2 236,58 |
| 117 | Refus de planification | 3 498,25 | 2 236,58 |

Les mesures de distance portent sur les programmes proposés avec les mêmes horaires, candidats, longueurs et vitesses. Le choix de proximité converge ici vers les mêmes affectations de distance minimale. Les modes aléatoire et pondéré permettent d’autres répartitions.

## Reproduction

- Démonstration sur [l’atelier de Mbane](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=05). Les huit témoins sont disponibles dans « Scénarios enregistrés ».
- Vérification du runner avec `./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur`. Runner `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d`.
- Recette native et données complètes dans `build-atelier-mbane/correctif-05/scenarios`. Le script `scripts/guiers/verifier-mbane-05.mjs` accepte le runner, l’URL de l’API et un dossier de preuves.
- Contrôle indépendant avec `scripts/guiers/qualifier-geographie-mbane-05.py`. Il projette les polygones avec PROJ, vérifie les arêtes avec GEOS et vérifie l’intersection datée de chaque trajet natif avec les périmètres actifs.
- Recette Chromium Desktop avec `atelier-mbane-05.spec.ts`, `atelier-mbane-04.spec.ts` et `guiers-11b.spec.ts`. Les dimensions qualifiées sont 1366 × 768, 1920 × 1080 et 2560 × 1440.
- Arrêt par `./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420`. Redémarrage par `./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421`.

## Qualification et captures

Le contrôle indépendant a vérifié 21 462 traversées de tronçons sur les 13 campagnes natives, ainsi que les poses de filets et la continuité des déplacements. [Résultats géographiques](<D:/these/irritator/build-atelier-mbane/correctif-05/geographie.json>)

Les 29 cas Chromium ont été validés sur le build livré, dont un cas historique 03C rejoué isolément après déclenchement de la garde mémoire. Les cinq cas du correctif 05 couvrent la projection, la lecture du bilan, la génération de la flotte témoin, le diagnostic et le rejeu d’une flotte partielle ainsi que la conservation de la capacité personnalisée. [Recette Chromium](<D:/these/irritator/build-atelier-mbane/correctif-05/playwright-final.json>) [Reprise 03C](<D:/these/irritator/build-atelier-mbane/correctif-05/playwright-reprise-03.json>)

Les recettes natives 02F et 04 sont passées. La première couvre notamment les quatre coefficients résiduels, le recouvrement de périmètres et les réserves temporaires. Le scénario historique MB-C03-01 a été rejoué avec sa capacité de 100 kg/km², son empreinte initiale et sa série de masse identiques à l’archive. [Recette 02F](<D:/these/irritator/build-atelier-mbane/correctif-05/non-regression-02f.json>) [Routes de la recette 04](<D:/these/irritator/build-atelier-mbane/correctif-05/non-regression-04/routes-natives.json>) [Rejeu historique](<D:/these/irritator/build-atelier-mbane/correctif-05/non-regression-05-G09.json>)

- 1366 × 768. [Bilan](<D:/these/irritator/build-atelier-mbane/correctif-05/chromium-final/atelier-mbane-05-05H-·-génération-et-projection-1366-×-768/bilan-1366.png>) [Plein écran](<D:/these/irritator/build-atelier-mbane/correctif-05/chromium-final/atelier-mbane-05-05H-·-génération-et-projection-1366-×-768/projection-1366.png>)
- 1920 × 1080. [Bilan](<D:/these/irritator/build-atelier-mbane/correctif-05/chromium-final/atelier-mbane-05-05H-·-génération-et-projection-1920-×-1080/bilan-1920.png>) [Plein écran](<D:/these/irritator/build-atelier-mbane/correctif-05/chromium-final/atelier-mbane-05-05H-·-génération-et-projection-1920-×-1080/projection-1920.png>)
- 2560 × 1440. [Bilan](<D:/these/irritator/build-atelier-mbane/correctif-05/chromium-final/atelier-mbane-05-05H-·-génération-et-projection-2560-×-1440/bilan-2560.png>) [Plein écran](<D:/these/irritator/build-atelier-mbane/correctif-05/chromium-final/atelier-mbane-05-05H-·-génération-et-projection-2560-×-1440/projection-2560.png>)

Le build Next.js de production et la compilation TypeScript de l’API ont abouti. La copie exécutée du frontend correspond aux sources livrées. Le frontend a répondu en HTTP 200 sur le port 4420 et l’API en HTTP 200 avec runner disponible sur le port 4421. Les huit scénarios comparatifs figurent dans la bibliothèque de l’atelier. [Journal de livraison](<D:/these/irritator/build-atelier-mbane/correctif-05/livraison.log>) [Journal du frontend](<D:/these/irritator/build-atelier-mbane/sessions/20261208-065014-4420-14948/web.log>) [Journal de l’API](<D:/these/irritator/build-atelier-mbane/sessions/20261208-065014-4420-14948/api.log>)

## Domaine et limites

Les limites de recherche de l’API sont configurables. Les valeurs de base sont de 12 000 combinaisons, 60 000 placements et 30 000 nœuds de recherche des quotas. La recherche nautique teste jusqu’à 16 chemins simples après un conflit. Un budget atteint produit un état de recherche interrompue. Ces valeurs délimitent le travail de recherche et les preuves obtenues.

Les recherches de calendrier couplées à plusieurs détours successifs restent bornées. Les essais de placement réévaluent les cycles depuis leur dernière position retenue. La présence d’une solution au-delà des itinéraires et des combinaisons examinés reste possible. Les performances rapportées portent sur le domaine de la recette, les réserves et les référentiels utilisés. Les simulations sur une grille différente ou sur un horizon plus long restent soumises à leur propre qualification numérique.

L’assistance affiche les heures nécessaires et les écarts pour les incompatibilités observées. Les bornes globales telles que la vitesse minimale théorique et le nombre maximal de relèves sur l’ensemble du programme restent à exposer. Les réserves polygonales sont évaluées lors de la préparation d’une nouvelle campagne.
