# Irritator Guiers 11D.1 — Budgets et passage à l’échelle

Branche `atelier01`, départ `2281a8c611226116b5e302e6b2ed495070814d4b`. Référence scientifique `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Le programme conserve une instance native par épisode d’immersion et relie toutes les pirogues à la même ressource écologique. Les cas principaux emploient X1–X2, G1, 2 km, 24 h par immersion, relève à 12 h et navettes. Les variantes sur site sont des expériences distinctes. Le catalogue G1–G3 couvre des sites expérimentaux du référentiel H.

## Inventaire des restrictions

Les appels de référence sont conservés avec la matrice dans `build-atelier-11d-1`. Le rejeu de la campagne 100 × 3 sur la version 11D a donné 422 pour 300 instances et 900 trajets. À 200 et 306, le contrat a rejeté le dépassement des 306 cycles. À 500 et 1 000, le premier rejet a concerné la liste des pêcheurs. Voir [rejeu HTTP 11D](build-atelier-11d-1/reference-11d.jsonl).

| ID et classe | Couche et origine | Quantité historique et conséquence | Décision et vérification |
| --- | --- | --- | --- |
| P01 A→B | Contrat et éditeur [campagne](web/packages/contracts/guiers-campaign.ts#L6), 11D `dbfee5e6` | 306 pirogues, 306 cycles et 1 000 équipements à la préparation | Politique annoncée par `/budgets`, utilisée par le générateur et le serveur. Profil livré 1 500 pirogues, 12 000 cycles, 4 000 équipements. |
| P02 A→B | [Mobilité native](web/engine/runner/guiers-mobility.cpp#L18), [contrat mobilité](web/packages/contracts/guiers-mobility.ts#L4), 8A | 100 pirogues | Budget opérationnel `GUIERS_BOATS`, 1 100 en atelier. Dépassement vérifié par la sonde native de 101 pirogues. |
| P03 A→B | [Pêche native](web/engine/runner/guiers-mobility.cpp#L791), [contrat pêche](web/packages/contracts/guiers-fishing.ts#L5), 8B et 11D | 100 instances et 300 trajets, indépendamment du nombre de filets physiques | Budgets `GUIERS_NETS` et `GUIERS_OPERATIONS`, 4 000 et 12 000 en atelier. Compter chaque cycle et chacune de ses opérations. |
| P04 B/C | [Plan pêche](web/apps/api/src/services/guiers-fishing.ts#L125), [runner](web/engine/runner/guiers-mobility.cpp#L792), 8A–8B | 10 000 étapes, budget combiné de 10 100 modèles nautiques avec départs et filets | Profil 285 000 étapes et 300 000 modèles nautiques sous garde mémoire. Une chaîne conserve une file native par segment ou attente et une émission observable par étape. |
| P05 A→B | [Compilation couplée](web/apps/api/src/services/guiers-coupled.ts#L116), [validation native](web/engine/runner/guiers-mobility.cpp#L113), 8C | 1 000 contributions filet–population | `GUIERS_CONTRIBUTIONS`, 12 000 en atelier. Les contributions gardent leur index et leur longueur. |
| P06 A→B | [Devis couplé](web/apps/api/src/services/guiers-coupled.ts#L65), [collecte native](web/engine/runner/guiers-coupled.hpp#L234), héritage GRAPH-GENERIC `20128859df722eb7e9df1b9621ead05fa7bbfcf0` | 1 000 000 de valeurs. L’estimation additionnait toutes les opérations, y compris simultanées | Union exacte avec la grille et les dates de réserve. `GUIERS_OBSERVATION_VALUES`, 5 millions en atelier. Contrôle avant allocation de la collecte et à chaque date fermée. |
| P07 B | [Contrôle du flux d’entrée](web/engine/runner/main.cpp#L382), contrat pêche et API | 512 Kio JSON natif | `GUIERS_NATIVE_BYTES`, 16 Mio sous garde mémoire. JSON UTF-8, clés uniques et validation complète. |
| P08 B/C | [Routes d’exécution](web/apps/api/src/routes/guiers-fishing.ts#L14), [processus](web/apps/api/src/services/engine.ts#L120), 8A–11D | 8 Mio pour le retour natif/API Guiers, 32 Kio de corps en mobilité, 512 Kio en campagne | Atelier 4 Mio en entrée et 160 Mio en sortie. Comptage des octets sur stdout, garde avant calcul, HTTP et conservation du diagnostic. Sérialisation intégrale. |
| P09 B | [GRAPH-GENERIC](web/engine/runner/graph-generic.cpp#L25), [contrat](web/packages/contracts/graph-generic.ts#L39), `20128859` | Retour 24 Mio, 100 populations, 300 interfaces, corps 128 Kio et 192 Kio en v2 natif, 1 M de valeurs Web et 12 M de candidats | Le parcours campagne utilise `--guiers-coupled`, avec un autre contrat. Les budgets GRAPH-GENERIC restent en vigueur sur ses routes propres. |
| P10 B/F | [Boucle native](web/engine/runner/guiers-mobility.cpp#L999), GRAPH-GENERIC et 8C | 500 000 appels d’ordonnanceur, 2 000 micro-pas à une même date | `GUIERS_PHYSICAL_STEPS` extensible dans le banc gardé. Protection de micro-pas conservée. Le diagnostic donne la date, le type de budget et, pour le total, la demande et la capacité. |
| P11 B | [Lanceur stable](scripts/guiers/atelier-stable.ps1#L142), [configuration](web/apps/api/src/config/index.ts#L37), [proxy](web/apps/frontend/next.config.ts), 10F–11D | Processus 35 s dans la démonstration, configuration générale 10 s par défaut, proxy 45 s, navigateur 65 s | Profil 11D.1 à 180 s moteur, 195 s proxy, 210 s pour le client campagne. Le nombre de runners simultanés du lanceur est 1. Annulation par fermeture de la requête et terminaison du processus possédé. |
| P12 F/B | [Contrat mobilité](web/packages/contracts/guiers-mobility.ts#L4), [API écologie](web/apps/api/src/services/guiers-ecology.ts#L55) et éditeurs, 8A et 11C | 100 j en mobilité/pêche, 7 j écologiques interactifs, borne basse de 0,1 j. Domaine H complémentaire en fonction de densité, capacité, quanta et capturabilité | `GUIERS_END_DAY` et `GUIERS_ECOLOGY_END_DAY` configurables sous garde. Le domaine numérique de 11C et le statut Viablab restent contrôlés. Les résultats longs sont détaillés dans le banc H. |
| P13 B/C | [Cache](web/apps/api/src/routes/guiers-fishing.ts#L46), 11D | 8 plans, 30 minutes de conservation | Éviction FIFO par taille sérialisée et cardinalité, expiration à l’accès. Profil 4 plans, 32 Mio cumulés, 30 minutes. La taille sérialisée sert de compteur de cache et diffère de la mémoire résidente. |
| P14 F/B | [Réserves](web/packages/contracts/guiers-reserves.ts#L1), [runner](web/engine/runner/guiers-mobility.cpp#L120), 11A | 16 réserves, 1 800 appartenances de cellules, 32 dates natives, calendrier 1 000 j, identifiants et libellés bornés | Maintien des règles strictes et du rapport entre les 16 réserves et leurs deux bornes. Vérification des rejets géographiques et temporels. |
| P15 F | [Catalogue][catalogue], [topologie](web/engine/runner/guiers-mobility.cpp#L113), 7A/8B/11C | 449 populations, 679 interfaces, 3 géométries, ports raccordés, vitesse 0,01–100 km/h, longueur physique 0–100 km avec égalité à la géométrie, pas Web 0,1/0,25/0,5/1 j | Référentiels, bornes numériques, causalité et disponibilité conservés. Le pas natif de collecte peut descendre à 0,001 j dans le banc. |
| P16 C | [Restitution](web/apps/frontend/components/graph-lab/guiers-campaign.tsx#L257), stockage mémoire et DOM, 11D | Représentation JSON complète, table des opérations entière, recherche répétée de toutes les contributions pour chaque filet | Pagination de 100 lignes et recherche des équipements. Index des filets par pirogue et agrégation des captures en une passe par date. Séries et export complets disponibles. |
| P17 C | [Couplages d’observation](lib/src/observer-couplings.hpp), [initialisation](lib/src/event.cpp#L103), stockage natif | Relecture du graphe par observateur et par lien réservé. Sur le témoin 100 × 3, initialisation 19,66 s, boucle 0,36 s | Liaisons indexées par logement de modèle et lecture de la liaison de requête matérialisée. L’ordre de création des liens, la validation et les transitions physiques sont conservés. |
| P18 B/F | [Types et allocation du noyau](lib/include/irritator/core.hpp#L522), [garde de processus](web/engine/runner/guiers-memory.hpp) | Identifiants modèles, connexions et messages sur 64 bits, HSM sur 32 bits, identité exacte d’observation dans le transport à 53 bits | Les capacités des modèles et connexions sont dimensionnées avant initialisation. Contrôle de la mémoire engagée par Windows Job Object. Le test d’identité exacte est conservé. |
| P19 B/F | [Parcours réflexifs](web/apps/api/src/services/guiers-spatial-choice.ts#L118), [interface API atelier](web/apps/api/src/services/engine.ts#L335), 10D–10F | Budgets dédiés des comptes, décisions, anticipation, archives, profils 10F et choix adaptatifs | Conserver les budgets de ces contrats et leurs scénarios propres. Le passage à l’échelle des campagnes ne les utilise pas. |

[catalogue]: web/packages/contracts/guiers-fishing-geometries.json

La classe A désigne une validation historique sans preuve de capacité. B désigne une protection d’exploitation. C désigne un coût d’architecture. F désigne une contrainte de géométrie, physique ou numérique. Les classes D et E exigent une reproduction isolant une limite intrinsèque du moteur ou un manque de ressource du poste. Le budget du Job Object est un choix opérationnel B.

## Méthode de qualification

Le poste est un Windows x64 10.0.26200 avec Intel Core Ultra 5 125U, 12 cœurs, 14 processeurs logiques, 16 605 523 968 octets de RAM et environ 15,3 Go d’espace libre sur D au relevé initial. La mémoire libre variait entre 3,1 et 3,7 Go avant les premiers essais. Node 24.22.3, MSVC 14.52.37025 et CMake/Ninja en Release. Le runner et l’API sont compilés dans des répertoires distincts des anciennes sorties.

Les devis conservent le majorant combinatoire, l’union des dates planifiées et le nombre de valeurs estimées. Le runner observe après quiescence physique. Les séries restituent la biomasse, la densité, la croissance, les captures, les flux, les stocks et les transferts. Les changements d’observation préservent l’ordonnancement DEVS/QSS. Une valeur occupe 8 octets dans les tableaux de doubles avant capacités, structures et texte JSON.

Le banc TCP conserve la configuration, la charge native et son SHA-256. Il relève le coût de génération, de planification, de sérialisation et de lecture du client, le délai jusqu’aux en-têtes et la réception du corps. Les diagnostics natifs donnent construction, initialisation, boucle, collecte, pas, transitions et messages. Le rejeu direct mesure le pic de mémoire résidente par `GetProcessMemoryInfo`. Une lecture des valeurs réellement affichées et du tas JavaScript complète le banc Desktop. Certains coûts sont inclus dans une phase plus large, notamment la validation de contrat dans la planification et le traitement serveur dans le délai aux en-têtes.

Le contrôle TCP vérifie les épisodes fermés, l’effort total, la conservation libre + retenu + récupéré − production, la fermeture locale et l’attribution des transferts. L’oracle indépendant intègre `dB/dt = R + D − H` par RK4 avec deux pas et des ruptures exactes aux dates d’opération. Il représente la pression agrégée par cellule, compare densité, stock, flux, production, captures et transferts, et utilise les seuils historiques 7D.2/11C. Les simulations natives conservent les épisodes et contributions individuels.

## Coûts natifs et restitution

- **Initialisation.** La validation des observateurs parcourait toutes les liaisons par observateur puis par connexion réservée. La liaison est désormais indexée pendant deux parcours linéaires. L’instance native retrouve la source dans son lien de requête matérialisé. Dans le témoin 100 × 3, l’initialisation est passée de 19,66 s (mesure TCP initiale) à 0,22 s après indexation. Le rejeu de l’oracle conserve les écarts et les compteurs physiques. [Rejeu avant](build-atelier-11d-1/oracle-avant.jsonl) · [Rejeu livré](build-atelier-11d-1/oracle-livraison.jsonl)
- **Fermeture des itinéraires.** À 306 × 3, le rejeu a mesuré 73,88 s natives pour 2,94 s d’initialisation et 5,30 s de boucle. La libération une à une des files alimentait la liste libre triée de `data_array::free`, avec un coût quadratique. Les itinéraires inconditionnels ont un message par étape. La fermeture vérifie leurs files vides et les libère en bloc. La mesure livrée est de 4,40 s natives, dont 15,36 ms de finalisation, avec un pic de 341 549 056 octets contre 601 919 488 auparavant. [Mesures intermédiaires](build-atelier-11d-1/oracle-flottes.jsonl) · [Rejeu livré](build-atelier-11d-1/oracle-livraison.jsonl)
- **Navigation.** Le cache d’itinéraires d’un plan réemploie la géométrie pour un graphe et des passages bloqués donnés. Le calcul des dates, le contrôle des réserves et les chaînes natives restent propres à chaque trajet. Les temps de planification sont inférieurs aux principaux coûts de calcul et de restitution des grandes flottes. Aucun recyclage d’instance de filet en cours d’immersion.
- **Sérialisation.** Avec le tampon JSON initial, le palier 20 M a arrêté le processus avec `0xC0000005` et zéro octet transmis sous la garde mémoire de 768 Mio. Le parcours a ensuite utilisé un tampon de sortie de 64 Kio. Un deuxième essai a produit 286 009 342 octets avant un échec d’écriture. Il utilisait le volume système C, avec environ 265 Mo libres au contrôle. Le banc final écrit sur D et compte les tableaux via mappage de fichier. Il a achevé ce même palier. [Échec initial](build-atelier-11d-1/volumes.jsonl) · [Essai sur C](build-atelier-11d-1/volumes-flux-disque.jsonl) · [Banc final](build-atelier-11d-1/volumes-livraison.jsonl)

| Palier | Valeurs produites | Octets JSON natifs | Pic du runner | Durée native et écriture sur D |
| ---: | ---: | ---: | ---: | ---: |
| 1 M | 1 080 478 | 19 237 008 | 136 577 024 o | 1,62 s |
| 2 M | 2 077 257 | 33 582 386 | 156 123 136 o | 1,73 s |
| 5 M | 5 082 812 | 76 853 619 | 178 348 032 o | 2,08 s |
| 10 M | 10 081 925 | 148 831 435 | 242 774 016 o | 3,12 s |
| 20 M | 20 080 151 | 292 743 903 | 299 401 216 o | 4,93 s |

Les cinq paliers conservent 57 772 appels d’ordonnanceur, 1 098 819 transitions et 515 145 messages. Au dernier palier, les doubles représentent environ 161 Mo. Le JSON approche 293 Mo. Les durées séparées de collecte, de sérialisation, d’écriture et de lecture du banc figurent dans le journal. Ces essais d’observation fine s’exécutent directement dans le runner. L’API atelier garde 5 M de valeurs et 160 Mio par réponse, avec validation et restitution intégrales. Les profils partiels ou la pagination des séries scientifiques nécessiteraient un contrat Web propre. Le besoin prioritaire est couvert par le profil complet et les dates distinctes.

## Horizons et échelles de biomasse

| Horizon | Croissance seule | Diffusion seule | Croissance + diffusion | Pêche seule | Couplage complet |
| ---: | --- | --- | --- | --- | --- |
| 7 j | Validé | Validé | Validé | Validé | Validé |
| 14 j | Validé | Validé | Validé | Validé | Validé |
| 30 j | Validé | Validé | Validé | Validé | Validé |
| 60 j | Validé | Validé | Écarts | Validé | Écarts |
| 90 j | Validé | Validé | Écarts | Validé | Écarts |
| 180 j | Validé | Validé | Écarts | Validé | Écarts |
| 365 j | Validé | Validé | Écarts | Validé | Écarts |

Les cas avec pêche sur H à horizon long emploient une pirogue et trois cycles fermés tôt dans le calendrier. Les parcours horaires prolongés sont testés séparément avec 7, 15 et 30 cycles. La croissance couplée à la diffusion dépasse les seuils historiques de densité, de stock et de flux à partir de 60 j. À 180 j, croissance et diffusion sans pêche donnent environ 0,02467 kg/km² (seuil 0,01), 0,02457 kg (0,01) et 0,001160 kg/j (0,001). Les petites populations, le gradient de densité et la quantification QSS3 restent à étudier à ces horizons. Le domaine interactif proposé s’étend à 30 jours et indique l’exploration au-delà de 7 jours. [Banc H](build-atelier-11d-1/horizons.jsonl)

Les quatre témoins documentaires uniformes Viablab sur un jour passent le rejeu direct croissance et diffusion. Ils utilisent K = 10 560 t, r = 0,9 an⁻¹ et B₀ = 1 000, 3 000, 5 280 ou 8 000 t. À 1 000 t, les témoins supplémentaires passent en croissance seule à 30 j, en croissance et diffusion uniformes à 7, 30 et 60 j, avec le gradient historique remis à l’échelle à 7 j, ainsi qu’avec 1 et 10 pirogues à 7 j. Les cas de pêche emploient la capturabilité spatiale H, explicitement exploratoire à cette biomasse. Ces résultats couvrent les paramètres testés. Le profil reste disponible en aperçu pour la route interactive. [Échelles initiales](build-atelier-11d-1/viablab.jsonl) · [Progression](build-atelier-11d-1/viablab-progression.jsonl)

Le diagnostic J est reproduit avec le même marqueur de réaction que le banc 11C. Le minimum calculé sur le premier compartiment est de −7,85 × 10⁻⁵ kg/km² pour J–r0 vers le jour 1 et de −7,32 × 10⁻⁵ kg/km² pour J–r0,1. Le runner renvoie `NUMERICAL_DOMAIN` avec le segment et le jet polynomial. [Diagnostic J](build-atelier-11d-1/diagnostic-j-11c.jsonl)

## Matrice de montée en charge

Une exécution indiquée « TCP » a franchi la validation, le runner natif et la lecture API. Pour les cas couplés complets 100, 200 et 306, l’oracle de trajectoire a aussi passé. La mobilité seule exécute une navigation aller-retour X1–X2 par pirogue et le budget des trois cycles s’applique aux trois parcours de pêche. Les temps du tableau sont des délais HTTP jusqu’aux en-têtes, dominés par l’exécution et le traitement du résultat. Les pics mémoire du runner sont ceux d’un rejeu indépendant de la configuration complète.

| Pirogues | Cycles | Horizon | Mobilité | Pêche | Diffusion + pêche | Couplage complet | Temps complet, min / méd. / max | Pic runner | Statut |
| ---: | ---: | ---: | --- | --- | --- | --- | ---: | ---: | --- |
| 100 | 3 | 7 j | TCP | TCP | TCP | TCP + oracle | 1,32 / 1,44 / 1,53 s | 126,4 Mo | Qualifié |
| 200 | 3 | 7 j | TCP | TCP | TCP | TCP + oracle | 3,09 / 3,18 / 3,33 s | 228,4 Mo | Qualifié |
| 306 | 3 | 7 j | TCP | TCP | TCP | TCP + oracle | 7,06 / 7,35 / 7,79 s | 341,5 Mo | Qualifié |
| 500 | 3 | 7 j | TCP | Budget étapes | Budget étapes | Budget étapes | — | — | Navettes avec relève arrêtées à la validation |
| 1 000 | 3 | 7 j | TCP | Budget étapes | Budget étapes | Budget étapes | — | — | Navettes avec relève arrêtées à la validation |
| 500 | 3 | 7 j | Voir la ligne 500 | — | — | TCP + oracle | 16,55 s | 398,6 Mo | Navettes sans relève |
| 500 | 3 | 7 j | Voir la ligne 500 | — | — | TCP, oracle avec relève | 14,46 s / 16,17 s | 259,6 Mo avec relève | Sur site sans puis avec relève |
| 1 000 | 3 | 7 j | Voir la ligne 1 000 | — | — | TCP, oracle sans relève | 116,59 s / 111,30 s | 471,4 Mo sans relève | Sur site sans puis avec relève |

Les neuf effectifs S, de 1 à 1 000, ont exécuté un cycle complet en navettes. À 1 000 pirogues, S09 a construit 315 331 modèles, retourné 139 416 789 octets HTTP et atteint les en-têtes en 8,43 s. Les cas C10 et C50 ont exécuté les trois parcours de pêche en navettes, ainsi qu’un couplage complet sur site. Les variantes de maintien ont conservé la pose, la durée d’immersion, le retrait, le retour et les relèves quand elles étaient prévues. [Matrice prioritaire](build-atelier-11d-1/qualification-livraison/banc-prioritaire.jsonl) · [Séries S et C](build-atelier-11d-1/qualification-livraison/banc-effectifs.jsonl)

| Témoin H navettes | Filets physiques | Épisodes | Opérations | Étapes | Modèles réels | Dates planifiées et observées | Valeurs | Effort | Réponse HTTP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C03 | 100 | 300 | 900 | 81 000 | 100 231 | 17 | 129 353 | 14 400 km·h | 42,75 Mo |
| C04 | 200 | 600 | 1 800 | 162 000 | 192 131 | 17 | 182 053 | 28 800 km·h | 84,23 Mo |
| C05 | 306 | 918 | 2 754 | 247 860 | 289 545 | 17 | 237 915 | 44 064 km·h | 128,25 Mo |

À 306 pirogues, l’oracle relève au maximum 0,00843 kg/km² en densité, 0,00422 kg en stock, 0,000190 kg/j en flux et 0,000086 kg en captures totales d’écart. Pour 100, 200 et 306, les résidus libre + retenu + récupéré − production sont de l’ordre de 10⁻¹¹ kg. La comparaison conserve des bénéficiaires distincts, la fermeture de chaque stock et toutes les relèves. [Oracle des flottes](build-atelier-11d-1/oracle-livraison.jsonl)

Les campagnes en navettes avec relève de 500 et 1 000 pirogues demandent respectivement 405 000 et 810 000 étapes pour ce calendrier. Le premier dépassement mesuré vaut 285 030 étapes à l’opération `N1056-O2`, contre 285 000 configurées. Cette preuve localise le rejet dans la planification de pêche. Les navettes de 1 000 pirogues restent au-delà du même budget avec deux opérations par cycle. Une architecture de trajets et de restitution moins coûteuse permettrait d’étendre ce domaine. Le cas C-site-1000 a exécuté 384 331 modèles, 476 263 connexions, 19 077 716 transitions et 8 277 378 messages. Ses coûts dominants sont l’initialisation (41,29 s) et la boucle (72,16 s) pour 113,74 s natives. La réponse atteint 147,24 Mo. Les limites logicielles de ces cas relèvent des classes B et C.

Le témoin sur site de 1 000 pirogues avec relèves a exécuté 9 000 opérations, 387 331 modèles et 19 194 716 transitions. L’effort vaut 144 000 km·h. La masse récupérée vaut 16,64456 kg, le résidu de fermeture environ 6,37 × 10⁻¹² kg et la réponse HTTP 153,52 Mo. Le pic résidant du processus API pendant la session de la matrice a atteint 1 254 461 440 octets, contre 150 478 848 octets pour Next. Ces pics portent sur la session, avec plusieurs réponses successives. Le pic par cas et la décomposition du traitement interne à Fastify restent à instrumenter. [Oracle exploratoire](build-atelier-11d-1/oracle-exploration.jsonl) · [Pics des services](build-atelier-11d-1/memoire-services-matrice.json)

## Non-régression et domaine de livraison

| Vérification | Résultat |
| --- | --- |
| TypeScript API et Web, compilation Release MSVC et build de production Next | Réussis dans le répertoire 11D.1. `web/dist` historique conservé. |
| CTest moteur et CTest natif du runner | 21/21 et 46/46. |
| Node runner | 715/722 au premier passage. Les échecs de répertoires et de bancs logistiques sont couverts par le complément isolé 52/52. Le cas 8J exige 10 appels prospectifs et en observe 8, également avec le binaire livré de 11D. |
| API / TCP | 136/136 dans le rejeu final avec actifs SIG et journaux isolés. Inclut les annulations, la réutilisation des emplacements moteur, les transferts, les réserves et les grands volumes de la matrice. |
| Vitest | 737/737 au rejeu complet et 49/49 pour les suites Guiers de clôture. |
| SIG | 26/26 sous Python 3.12, NumPy 2.5.5 et PyProj 3.8.0. Deux comparaisons exactes d’actifs échouent sous le premier environnement PyProj 3.7.2. Les tests et actifs de référence sont conservés. |
| Chromium Desktop | 3/3 en 11D.1 et 12/12 pour la recette 11B–11D sélectionnée. Dimensions 1366 × 768, 1920 × 1080 et 2560 × 1440. |

Journaux [CTest moteur](build-atelier-11d-1/ctest-moteur.log) · [CTest runner](build-atelier-11d-1/ctest-runner-final.log) · [Node](build-atelier-11d-1/runner-node-final.log) · [complément Node](build-atelier-11d-1/runner-complement-final.log) · [8J sur 11D](build-atelier-11d-1/8j-11d.log) · [API](build-atelier-11d-1/api-complet-livraison.log) · [Vitest](build-atelier-11d-1/vitest-isole.log) · [SIG](build-atelier-11d-1/sig-312.log).

Une première recette Desktop a enregistré un refus numérique pour 100 pirogues sous croissance et pêche avec diffusion désactivée. La densité de la population d’index natif 105 atteint −2,22 × 10⁻⁵ kg/km² entre les jours 3,279 et 3,382. Le message est visible dans le configurateur. La recette du témoin complet active explicitement les trois mécanismes et sélectionne le calendrier enchaîné. [Journaux API](build-atelier-11d-1/sessions/20261207-031902-4420-23808/api.log)

À 1920 × 1080, la recette lance 100 pirogues, reçoit le résultat natif, émet douze positions de lecture sur 190,5 ms et observe 74 525 752 octets de tas JavaScript après cette séquence. Elle annule une nouvelle requête et contrôle que le résultat précédent reste visible. À 1366 × 768 et 2560 × 1440, la recette prépare 200 et 306 pirogues, recherche un équipement, ouvre la fiche d’une pirogue et projette la carte au clavier. Les accès aux cartes, aux villages et aux ports sont également vérifiés dans le rejeu historique. La mesure du tas concerne un instant de lecture. Les grands paliers de 5 à 20 M ont été mesurés dans le runner seul. [Recette 11D.1](build-atelier-11d-1/playwright-livraison.log) · [Captures](build-atelier-11d-1/playwright-livraison) · [Recette historique](build-atelier-11d-1/playwright-historique.log)

Les témoins M à 1, 10, 50 et 100 pirogues ferment leurs immersions de 96 heures avec trois relèves. La série D utilise ensuite un calendrier commun physiquement admissible de 14 jours sur site pour concentrer, équilibrer, tirer avec graine, affecter manuellement et répartir par quotas entre G1 et G2. Les cinq configurations s’exécutent. Les navettes de la première série spatiale sont conservées avec leurs refus d’horaires. En réserve, les cas sans fermeture, de fermeture partielle avec destination admissible et de réouverture temporaire s’exécutent. La fermeture totale et la fermeture à la navigation rejettent le programme aux dates et passages indiqués. [Variantes](build-atelier-11d-1/qualification-livraison/banc-variantes.jsonl) · [Comparatif spatial et réserves](build-atelier-11d-1/qualification-livraison/banc-spatial.jsonl)

Les parcours historiques `collectif` et `selection` concordent entre le moteur direct et le service 10F-R.1. Les empreintes des entrées, les diagnostics et les preuves du comparatif sont conservés dans la livraison. [Comparatif 10F-R.1](build-atelier-11d-1/rejeu-10f-r-1/concordance-web-native.json)

## Utilisation de la livraison

Ouvrir [le configurateur de campagne](http://127.0.0.1:4420/guiers-natif?campagne=1). Sélectionner **Configuration écologique du lac**, puis activer **Croissance biologique**, **Diffusion** et **Pêcherie** pour reproduire le couplage complet. Générer la flotte avec trois cycles par pirogue, fréquence « Nombre fixe · enchaînement dès le retour », G1, une immersion de 24 h et une relève à 12 h. Valider et ouvrir **Empreintes et ressources** pour consulter le budget, les dates distinctes et les volumes prévus. Lancer la campagne, utiliser la lecture native et retrouver une pirogue ou un équipement par son identifiant. L’annulation du run conserve le dernier résultat valide. Le programme exporté contient la configuration, les affectations, l’empreinte et la charge native.

La session de clôture est `11d1-20261207-031858-3259130b`, avec les ports 4420 (frontend) et 4421 (API). Le runner Release a pour SHA-256 `d11a5a76414b093f1886c5108d5b617c3f80a371fefef06a10b92d7c4c69e772`. Le lanceur a vérifié les archives hors connexion, le runner de 101 pirogues, la compatibilité avec le superviseur historique, le frontend HTTP 200 et l’[endpoint de disponibilité de l’API](http://127.0.0.1:4421/api/v1/health). La campagne native finale de 100 pirogues en navettes, trois cycles, croissance + diffusion + pêche, a fourni 14 400 km·h, 600 transferts attendus et un résidu de fermeture de 5,91 × 10⁻¹² kg. Le même témoin a été confirmé après la recette Desktop. [Journaux de session](build-atelier-11d-1/sessions/20261207-031902-4420-23808) · [Preuve finale](build-atelier-11d-1/sessions/20261207-031902-4420-23808/campagne-temoin-confirmee.json)

Depuis la racine du dépôt sous PowerShell

```powershell
./scripts/guiers/atelier-11d-1.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-11d-1.ps1 -Arreter
./scripts/guiers/atelier-11d-1.ps1 -Redemarrer
```

`-SansNavigateur` peut s’ajouter au redémarrage. Les options `-PortWeb` et `-PortApi` permettent une autre origine. Le lanceur indique les journaux et vérifie l’identité du processus avant de l’arrêter. Les budgets déclarés `GUIERS_*` s’appliquent au processus de session. Le dossier temporaire de la livraison est sur D pour conserver la marge disque du système.

Pour rejouer les matrices sur l’API en cours

```powershell
& ./build-guiers-tools/node.exe scripts/guiers/qualifier-11d-1.mjs http://127.0.0.1:4421 build-atelier-11d-1/rejeu prioritaire
& ./build-guiers-tools/node.exe scripts/guiers/qualifier-11d-1.mjs http://127.0.0.1:4421 build-atelier-11d-1/rejeu effectifs
& ./build-guiers-tools/node.exe scripts/guiers/qualifier-11d-1.mjs http://127.0.0.1:4421 build-atelier-11d-1/rejeu variantes
& ./build-guiers-tools/node.exe scripts/guiers/qualifier-11d-1.mjs http://127.0.0.1:4421 build-atelier-11d-1/rejeu spatial
```

| Exigence | Trace principale |
| --- | --- |
| 100, 200, 306 et parcours séparés | Matrice prioritaire, trois répétitions du couplage complet, oracle et volumes HTTP |
| 500, 1 000, cycles, relèves et effort | Séries S, C, M, calendriers 7/15/30 cycles et oracle exploratoire |
| Réserves, distribution et géographie | Série D/R sur calendrier commun, essais des configurations rejetées et tests SIG |
| Collecte, mémoire et coûts | Rejeu avant/après, banc de 1–20 M, mesures natives et mesures de session |
| Horizons, seuils numériques et Viablab | Banc distinct par mécanisme, diagnostic J et progression documentaire |
| Interface ordinateur | Chromium à 1366 × 768, 1920 × 1080 et 2560 × 1440, import/export, recherche, lancement et projection |
| Reproductibilité et service effectif | Charges natives SHA-256, sonde du runner et session persistante vérifiée |

## Verdict et suites proposées

**GO sous réserves.** Le domaine prioritaire à sept jours couvre les navettes multipériodes de 100, 200 et 306 pirogues en couplage complet. Les variantes à 500 et 1 000 sur site offrent des cas exploratoires exécutés. Les navettes avec relève à ces effectifs restent limitées par le budget opérationnel et par le coût des chronologies HTTP. Les horizons en croissance et diffusion dépassant les seuils à 60 jours restent hors domaine interactif validé. Le cas de régression historique 8J est reproductible à la référence 11D et reste ouvert.

Pour 11E, prioriser une représentation de restitution qui partage les géométries et permet de consulter l’historique par blocs, puis mesurer la mémoire de l’API par requête. Maintenir les seuils scientifiques en étudiant les jets de flux aux horizons longs et la sensibilité du coût des couplages aux nombreuses contributions concentrées sur une petite zone. Le régime strict des réserves est le point de comparaison.
