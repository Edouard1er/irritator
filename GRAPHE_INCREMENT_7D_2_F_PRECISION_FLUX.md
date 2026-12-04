# Irritator · 7D.2-F · Précision des flux diffusifs

**Décision B-F.** Le profil expérimental P1-7D.2-F à 0,00025 kg/km² étend la qualification sur H. À sept jours, la réaction-diffusion et les programmes de pêche testés passent au niveau strict. Les familles prolongées passent au niveau écologique à 30 jours et ER3 avec son témoin apparié passe à 60 jours. Le profil initial P1-7D.2 à 0,0005 kg/km² conserve sa qualification expérimentale limitée sur le programme court à un jour. Son rejet de flux à sept jours est reproduit à l’identique. [Critères préalables](scripts/guiers/CRITERES_7D_2_F.md) · [Rejeu initial](build-graphe-7d-2-f/rejeu/result.json) · [Progression](build-graphe-7d-2-f/lac-raffine/qualification.json)

## Audit initial et rejeu exact

La branche `diffusion`, le HEAD et `origin/diffusion` pointaient sur `79b55fa088822b1eaf0f77da3b06a0cfa93d520e`, avec index et copie de travail propres. Git HTTPS échouait à se connecter. Le connecteur GitHub a comparé la branche distante au commit avec le statut `identical` et zéro commit d’écart. L’audit a repris les protocoles 7D.2, 7D.1-Q, 8C et 8C.2, les rapports 7C, 8C-N.1, 8C-N.2, QSS-7 v5, la note mainteneurs et la feuille de route. La recette réutilise le générateur de couplage, la qualification, le BDF et les bilans de 7D.2, ainsi que l’observation de jets fermés de 7C et la logique de décomposition de 7D.1-Q. [Commit](https://github.com/Edouard1er/irritator/commit/79b55fa088822b1eaf0f77da3b06a0cfa93d520e) · [Vérification du dépôt](build-graphe-7d-2-f/audit-initial.json)

Les deux archives demandées étaient présentes. La requête rejouée a conservé son empreinte SHA‑256 `f942f1ed…ef4a9b`. L’exécutable archivé, lié au moteur P1 `56948a73…d9455`, retrouve exactement les séries, les compteurs, les diagnostics et les verdicts hors mesures de temps et mémoire. Les tableaux du BDF fin concordent valeur pour valeur. À J6 le flux natif d’E0572 vaut **−0,0018871599443888874 kg/j** et la référence vaut **0 kg/j**. Les deux verdicts sont rejetés. Les erreurs maximales de densité, RMS et biomasse valent respectivement 0,0436629 kg/km², 0,00476897 kg/km² et 0,0399046 kg. Elles satisfont le niveau écologique et dépassent les seuils stricts. Le flux dépasse le seuil des deux niveaux. [Empreintes complètes](build-graphe-7d-2-f/rejeu/empreintes.json) · [Réponse rejouée](build-graphe-7d-2-f/rejeu/native.json) · [Témoin de 7D.2](build-graphe-7d-2/revue-mainteneurs/E0572.json)

## Géographie d’E0572

H contient 449 populations, 679 interfaces et 220,122208 km² de surface humide. E0572 se situe dans la partie nord, entre deux populations de 1 km² initialisées à 20 kg et 20 kg/km². Elles utilisent chacune `r = 0,1 j⁻¹`, `κ = 100 kg/km²` et une capacité de 100 kg. Le linéaire commun du référentiel SIG vaut 1 000 m et la conductance vaut 0,05 km²/j. La flèche montre le sens positif du flux entre les points représentatifs. La frontière commune est le côté partagé des deux polygones. [Géographie et empreintes SIG](build-graphe-7d-2-f/E0572-geographie.json)

| Population | Identifiant SIG | Centre UTM 28N (m) | Longitude, latitude WGS84 (°) |
| --- | --- | --- | --- |
| C0370 | `utm28n:h1000:x413:y1802:pac456a616660df84` | 413 500, 1 802 500 | −15,809678963 ; 16,301882732 |
| C0391 | `utm28n:h1000:x414:y1802:pb8466ef8ce563de3` | 414 500, 1 802 500 | −15,800319176 ; 16,301918383 |

Autour de C0370, les autres interfaces sont E0538 vers C0350, E0569 vers C0369 et E0571 vers C0371. Autour de C0391, ce sont E0597 vers C0390, E0599 vers C0392 et E0600 vers C0405. Dans le banc, C0370 et C0391 portent les intégrateurs natifs 3182570767076 et 3362959393550. Les identifiants de toutes les étapes figurent dans le témoin. [Témoin natif](build-graphe-7d-2-f/revue-mainteneurs/E0572.json)

![E0572 et ses populations voisines](build-graphe-7d-2-f/figures/E0572-carte.png)

## Décomposition et borne de quantification

L’interface reçoit les sorties quantifiées des intégrateurs, converties par les gains `1/A`. Le gradient applique `+1, −1` aux densités et le gain de conductance transmet `G(ρᵢ − ρⱼ)` à C0391. C0370 reçoit l’opposé. La référence emploie le même signe et les mêmes paramètres. À J6, le flux négatif va donc de C0391 vers C0370. Les deux densités de référence valent 31,29648952319625 kg/km². Les stocks continus natifs aux deux extrémités valent 31,298833948320684 et 31,3363941700713 kg. [Constructeur natif](web/engine/runner/guiers-coupled.hpp) · [Table complète](build-graphe-7d-2-f/P1/interfaces.csv)

Posons `D(v) = G(vᵢ − vⱼ)`, `ρq = q/A` et `ρX = X/A`. Les termes `F_N − D(ρq)`, `D(ρq − ρX)` et `D(ρX − ρref)` reconstituent `F_N − F_ref`. `F_N` vient des messages routés. Le CSV conserve les termes signés et absolus à chaque restitution pour toutes les interfaces. Sur les 5 432 couples, le plus grand résidu de fermeture vaut 8,89 × 10⁻¹⁷ kg/j, dans l’enveloppe de 32 ε calculée sur les opérandes. [Données numériques](build-graphe-7d-2-f/P1/graphe.npz) · [Diagnostics](build-graphe-7d-2-f/P1/diagnostic.json)

| E0572 à J6 | P1-7D.2 (kg/j) | P1-7D.2-F (kg/j) |
| --- | ---: | ---: |
| Erreur totale | −0,0018871599443888874 | +0,00001367378219568303 |
| Opérateurs | −1,5959455978986625 × 10⁻¹⁶ | −8,361909255294453 × 10⁻¹⁷ |
| Quantification directe | −0,000009148856857876808 | +0,000011013274639815052 |
| Trajectoire continue | −0,001878011087530851 | +0,000002660507555951597 |
| Résidu de fermeture | 0 | 1,6940658945086007 × 10⁻²¹ |
| Borne de quantification avec tolérance de bande | 0,0000500031317850744 | 0,000025003129680990204 |

La borne hors tolérance vaut `2 × 0,05 × 0,0005 = 0,00005 kg/j`. Chaque tolérance de bande ajoute `G × 10⁻⁹ × max(1, |ρq|)`. L’écart de flux dépasse cette borne d’un facteur 37,7, avec une contribution directe mesurée d’environ 0,49 % de l’écart. Le diagnostic relève de **C, erreur accumulée de trajectoire**. La décomposition identifie l’endroit où l’erreur apparaît dans les valeurs calculées. Le bilan local la relie surtout à l’écart de production cumulée de C0391. Le terme de trajectoire agrège les effets antérieurs de la réaction et de la diffusion dans le même calendrier. Il permet de motiver un essai unique de sensibilité au quantum.

## Calendrier natif et indépendance de la référence

Le témoin enregistre les transitions des deux intégrateurs, les publications de biomasse, leurs gains de densité, la différence, le gain de conductance et le gain inverse. Un jet émis est ancré à la date du message. Le jet stocké d’un opérateur utilise sa propre date de référence. La lecture évalue chacun à la date physique commune une fois le sac et toutes ses micro-étapes traités. Le témoin conserve la date physique, la micro-étape, l’origine et l’échéance des changements d’état. La comparaison sur 68 dates natives fermées d’E0572 donne un écart lecture–message de 2,17 × 10⁻¹⁹ kg/j. L’antisymétrie est exacte sur les valeurs et les trois coefficients réancrés. Sur le graphe à la grille journalière, l’écart lecture–message atteint au plus 1,12 × 10⁻¹⁶ kg/j. Le plus fort écart observé aux dates natives fermées d’E0572 vaut −0,0019951949141160915 kg/j à 6,099919159084967 j. Cette grille locale complète le maximum journalier de J6. [Jets bruts](build-graphe-7d-2-f/P1/jets-E0572.npz) · [Séquence autour de J6](build-graphe-7d-2-f/revue-mainteneurs/E0572.json)

Avant J6, la dernière publication de biomasse de C0370 est à 5,494940729212326 j. Pour C0391, elle remonte à 0,24850342398401887 j et la suivante survient à 6,089925074703272 j. À chacune de ces publications, le banc observe successivement la biomasse, le gain de densité, le gradient, le flux vers C0391 et le flux inverse aux micro-étapes 1 à 5 de la même date. Des transitions intermédiaires réancrent l’état continu sans émission de biomasse. Cette chronologie rend compte de l’âge distinct des deux jets au jour 6 et vérifie leur propagation jusqu’aux deux signes. [Dates et coefficients archivés](build-graphe-7d-2-f/revue-mainteneurs/E0572.json)

Les BDF `(10⁻⁹, 10⁻¹¹)` et `(10⁻¹¹, 10⁻¹³)` démarrent des paramètres et conditions initiales de H. La différence entre leurs résultats aux deux populations à la grille historique atteint 2,28 × 10⁻⁹ kg/km² et celle du flux 4,44 × 10⁻¹⁶ kg/j. Radau au réglage fin donne respectivement 7,06 × 10⁻¹¹ kg/km² et 2,23 × 10⁻¹⁶ kg/j d’écart avec le BDF fin. Le maximum de convergence BDF des débits sur le graphe vaut 4,05 × 10⁻⁹ kg/j. Les opérateurs, l’orientation et le calendrier contrôlés expliquent le flux par les états natifs observés, avec les résidus d’arrondi ci-dessus. [Convergence détaillée](build-graphe-7d-2-f/P1/diagnostic.json)

## Transferts intégrés et bilans

L’intégrale native est celle du jet quadratique réellement émis, cumulée analytiquement. Le résultat indépendant intègre l’état de transfert du BDF. Sur E0572, l’intégrale absolue de l’écart est calculée par Gauss-Legendre à 8 puis 16 points sur les intervalles découpés par les publications natives et les pas de la solution dense. L’écart des deux ordres vaut 1,74 × 10⁻¹⁸ kg pour P1 et 5,05 × 10⁻¹⁰ kg pour le raffinement. La reconstruction analytique du cumul natif diffère de l’export d’au plus 1,36 × 10⁻²⁰ kg pour P1. La quadrature donne la compensation en masse. Le décompte exact des inversions de signe reste hors de ce calcul. [Intégrales et dates de découpe](build-graphe-7d-2-f/P1/integrales-E0572.npz)

| E0572 sur 7 jours (kg) | P1-7D.2 | P1-7D.2-F |
| --- | ---: | ---: |
| Transfert natif final | −0,003997797765946515 | +0,000008111500598374349 |
| Transfert de référence final | −2,212454669487886 × 10⁻¹⁸ | −2,212454669487886 × 10⁻¹⁸ |
| Erreur signée finale | −0,003997797765946513 | +0,000008111500598376561 |
| Maximum absolu de l’erreur cumulée aux nœuds | 0,00399780 | 0,00000845337 |
| Intégrale absolue de l’erreur | 0,00400383144 | 0,00001840890 |
| Intégrale de la partie positive | 0,00000301684 | 0,00001326020 |
| Intégrale absolue de la partie négative | 0,00400081460 | 0,00000514870 |

À J7 sous P1, C0370 présente une erreur de stock de +0,00399613 kg, égale à +0,000476604 kg de production et +0,00351952 kg de diffusion nette. Pour C0391, les termes valent respectivement +0,0378306 kg, +0,0521410 kg et −0,0143105 kg. Les contributions d’E0572 s’annulent dans le bilan des deux populations réunies et dans celui de la zone nord. Les bilans de zones ferment sous 3 × 10⁻¹² kg pour les deux profils sur H à 7 j. Le transfert net sortant du nord de 9,5293764 kg selon le BDF est reproduit avec une erreur finale de +0,00008438 kg en P1 et +0,00005342 kg en P1-7D.2-F. L’erreur instantanée garde son verdict même lorsque le transfert cumulé est faible. [Zones et référence](build-graphe-7d-2-f/bilans-zones-reference.json)

![Flux, erreur, décomposition et transfert cumulé d’E0572](build-graphe-7d-2-f/figures/E0572-flux-et-transfert.png)

## Distribution sur le graphe

Les statistiques en kg/j portent sur l’erreur absolue, sur 679 interfaces par date et sur les 5 432 couples interface–jour de J0 à J7. Chaque couple a le même poids. La carte représente le maximum de chaque interface sur ces huit dates. Les valeurs et coordonnées de chaque dépassement sont joignables par identifiant d’interface. [Interfaces et dates](build-graphe-7d-2-f/P1/interfaces.csv) · [Coordonnées des interfaces](build-graphe-7d-2-f/interfaces-geographie.json)

| P1-7D.2 | Maximum | RMS | Médiane | Q95 | Q99 | Interfaces au-dessus du seuil |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 5 432 couples | 0,00188716 | 0,000114181 | 0,00000401534 | 0,0000646441 | 0,000362068 | 13 distinctes |
| J5 | 0,000903654 | 0,000125638 | 0,00000551763 | 0,000147092 | 0,000815592 | 0 |
| J6 | 0,00188716 | 0,000218966 | 0,00000660248 | 0,000149073 | 0,00135795 | 13 |
| J7 | 0,00177972 | 0,000188608 | 0,00000635767 | 0,000168983 | 0,00110251 | 11 |

À J6, les dépassements concernent E0404, E0436, E0438, E0439, E0532, E0563, E0565, E0566, E0572, E0597, E0598, E0599 et E0600. E0404 et E0600 repassent sous le seuil à J7. Le maximum du cumul sur la grille vaut 0,00415019 kg sur E0598, à J7. Les 679 cumuls finaux ont une médiane absolue de 0,00000735949 kg. La corrélation de Pearson du pic absolu par interface vaut 0,210 avec G, 0,203 avec la plus petite aire adjacente, −0,027 avec le gradient absolu de référence au pic et 0,9992 avec le terme de trajectoire absolu au pic. G et l’aire minimale sont corrélés à 0,832. La dernière corrélation avec la trajectoire est attendue de la décomposition algébrique. Ces statistiques décrivent la localisation et la structure de l’écart. [Matrice et cumuls](build-graphe-7d-2-f/P1/diagnostic.json)

![Distribution spatiale des maxima](build-graphe-7d-2-f/figures/distribution-spatiale.png)

## Comparaison avec et sans pêche

Sous P1-7D.2, la diffusion pure à 7 jours donne zéro d’écart sur E0572 et un maximum sur le graphe de 0,00002869 kg/j. Le témoin croissance seule coupe les couplages diffusifs, donc E0572 y est structurellement absente. En réaction-diffusion, l’écart à J6 apparaît sans pêche. Le programme court à un jour donne un maximum de 0,000007242 kg/j sur E0572 et de 0,00003381 kg/j sur l’ensemble des interfaces. À 7 j, les programmes historiques avec croissance reproduisent l’écart d’E0572 à au plus 3,34 × 10⁻¹³ kg/j près sur les témoins S0–S2, ER0, ER2, ER3, les trois cycles et la réouverture comparés. Ceux-ci sont des témoins de rejet sous P1-7D.2. [Comparaison par programme](build-graphe-7d-2-f/programmes.json)

Les traces de pêche réutilisent les entrées archivées. Elles donnent le débit d’E0572 aux dates exactes de pose, relève et retrait, et retrouvent zéro publication locale concomitante sur 68 opérations échantillonnées. Une récupération peut déplacer les inventaires à la date native, alors que le flux diffusif dépend des deux densités locales. La comparaison des programmes et le témoin sans prélèvement établissent que les prélèvements sont facultatifs pour reproduire le dépassement. [Confluences locales](build-graphe-7d-2-f/peche-historique/confluence-E0572.json)

## Raffinement unique et domaine qualifié

P1-7D.2-F utilise le même moteur P1 et un quantum de 0,00025 kg/km². Le profil et le quantum sont validés ensemble dans le banc isolé. Chaque intégrateur vérifie `dQ_B = A × dQρ` après initialisation. Sur H à 7 j en réaction-diffusion, le maximum journalier passe de 0,0018871599443888874 à **0,000171754906235407 kg/j** sur E0547 à J4. Les 679 interfaces passent le seuil et l’écart de trajectoire sur E0572 à J6 chute à 2,66 × 10⁻⁶ kg/j. Le maximum d’erreur de densité passe de 0,0436629 à 0,00500784 kg/km² et celui de biomasse de 0,0399046 à 0,00381436 kg. Les bilans, les bandes, le calendrier et la production passent. [Comparaison des résultats](build-graphe-7d-2-f/P1-7D.2-F/result.json) · [Données du profil raffiné](build-graphe-7d-2-f/P1-7D.2-F/diagnostic.json)

Le quantum a été fixé avant la validation. Les 20 essais de qualification 7D.2 sont stricts, dont RDH3 à 90 j et la confluence RDH13, avec deux publications de biomasse à la date de récupération. Les 16 fixtures L0–L11 et V1–V4 passent également sous le protocole et la sonde indépendants 7D.1-Q. J passe à un jour et reste un contre-exemple à sept jours. Le jet perd le signe à 1,002000059 j sans croissance et à 1,008023099 j avec croissance. Les détections natives suivent à 1,013391035 j et 1,018618644 j. [Protocole fixé](build-graphe-7d-2-f/protocole-raffine.json) · [Qualification 7D.2](build-graphe-7d-2-f/validation-7d-2/qualification.json) · [Qualification indépendante 7D.1-Q](build-graphe-7d-2-f/validation-7d-1-q/qualification.json)

| Horizon | Configurations qualifiées avec croissance | Arrêts |
| --- | --- | --- |
| 1 j, strict | Programme court, une pirogue et un filet, avec les variantes A et B et le témoin sans réserve | — |
| 7 j, strict | Réaction-diffusion. Une pirogue à sept jours, trois cycles, fermeture/réouverture et témoin apparié. S0, S1, S2, ER0, ER2, ER3 et témoins appariés | — |
| 30 j, écologique | Réaction-diffusion, ER0, ER2, ER3 et témoins appariés | La densité dépasse le seuil strict |
| 60 j, écologique | ER3 et son témoin apparié | Réaction-diffusion, ER0 et ER2 avec et sans réserve dépassent le seuil de flux sur E0439 à J32, environ 0,00109711 kg/j |
| 90 j | — | Les deux variantes ER3 s’arrêtent à 70,444737977471576 j au plafond de 500 000 pas |

S0, S2, ER0 et ER3 à sept jours activent 10 des 10 pirogues configurées, S1 et ER2 en activent 5 sur 10. À 30 jours, ER0 et ER3 activent chacun l’unique pirogue configurée, et ER2 en configure une sans pose productive. ER3 à 60 jours configure et active une pirogue. Les paires reprennent exactement les programmes planifiés, avec égalité aux dates communes pour les témoins appariés admis. Sur les scénarios de sept jours comparés avec l’ancien profil, le changement de quantum modifie les captures finales et les inventaires récupérés de 0,000034 kg au plus parmi ces programmes de flotte. L’écart de capture au BDF atteint au plus 0,000272 kg pour ces programmes, sur ER3. Les 29 cas progressifs comprennent 15 cas stricts, 8 autres écologiques et 6 rejets. Le cas préalable H en réaction-diffusion à 7 j s’ajoute aux cas stricts. [Effectifs, captures et compteurs](build-graphe-7d-2-f/programmes-raffines.json) · [Égalité des paires](build-graphe-7d-2-f/lac-raffine/comparaisons.json)

![Comparaison des deux quanta](build-graphe-7d-2-f/figures/comparaison-quanta.png)

## Performances et non-régressions

Sur H sans pêche à 7 j, P1 et le raffinement exécutent respectivement 48 014 et 53 613 pas, 373 901 et 420 360 transitions, 184 901 et 207 468 messages, pour les mêmes 8 334 modèles et 11 269 liens. Le maximum de micro-pas par date passe de 98 à 224. Les réponses de base font environ 731 et 727 ko, et celles avec trace locale environ 953 et 963 ko. Sur cinq paires après échauffement en alternant leur ordre, l’exécution sans la trace ajoutée prend 119 et 127 ms en médiane, avec 17,1 et 17,3 Mio de pic mémoire. La collecte locale instrumentée prend 17,5 et 17,8 ms en médiane, mesurés dans la boucle. La série brute distingue la construction, la collecte, l’exécution et la sérialisation. À profil et lectures identiques, les sorties physiques et les compteurs concordent avec et sans trace. [Mesures brutes et médianes](build-graphe-7d-2-f/performances.json)

- Les 159 277 valeurs de diffusion 7C sont identiques. Les recettes mobilité 8A, activité 8B, couplage 8C.1, réserves 8B-R, 57 configurations 8C-R et transferts 8C.2 passent. Le SIG donne 26/26. Le runner historique conserve les trois écarts d’oracle connus, 7 valeurs contre 10 pour la référence et 9 contre 14 pour chacun des deux tests de hiérarchie. [Égalité scientifique](build-graphe-7d-2-f/non-regression/egalite-scientifique.json) · [Journaux historiques](build-graphe-7d-2-f/non-regression/retours.log) · [SIG](build-graphe-7d-2-f/non-regression/sig.log) · [Oracles](build-graphe-7d-2-f/non-regression/runner-oracles.log)
- Les témoins natifs archivés de 7D.1-Q et de 7D.2 concordent avec leurs rejeux hors chronométrage et mémoire. Les résultats J d’origine, les confluences et les verdicts antérieurs restent consultables. [Rejeu 7D.1-Q](build-graphe-7d-2-f/temoins/rejeu.json) · [Rejeu 7D.2](build-graphe-7d-2-f/fixtures-7d-2/rejeu.json)
- Chrome donne **12/13** sur ce rejeu. L’échec de métadonnées attendu subsiste avec `nativeRecovery: true` dans la configuration 8B-UI. Les assertions d’origine ont été conservées et le parcours des niveaux historiques réussit lors de ce passage. Le résultat de 7D.2 demeure **11/13** au premier passage, suivi d’un succès isolé du parcours des niveaux après les instabilités consignées. [Rejeu présent](build-graphe-7d-2-f/chrome/chrome-original.log) · [Empreintes des assertions](build-graphe-7d-2-f/chrome/chrome-original-sources.log) · [Rapport précédent](GRAPHE_INCREMENT_7D_2_COUPLAGE_REACTION_DIFFUSION_PECHE.md#budgets-et-non-régression)

## Portée scientifique et arrêt

Le seuil commun de 0,001 kg/j correspond à un gramme par jour sur chaque interface, comparé à une résolution numérique indépendante des mêmes équations. Dans H sans pêche, l’écart instantané d’E0572 dépasse cette limite et produit environ 4 g de transfert net d’erreur à sept jours. Les bilans locaux et globaux vérifient la conservation par le schéma. La comparaison à l’ODE mesure la précision des stocks et des flux conservés. Ces contrôles fixent la portée numérique du banc. L’exactitude empirique dépend des données de biomasse, de conductance et de capturabilité disponibles. Pour comparer des politiques de pêche, les cumuls capturés, stocks de zones et récupérations doivent disposer de marges numériques rapportées aux écarts entre politiques. Pour une simulation imbriquée, un débit utilisé dans un déclenchement local et un stock agrégé sur une semaine répondent à des sensibilités différentes. Les seuils historiques encadrent cette étude, tandis que la sensibilité des décisions écologiques et économiques appelle une évaluation sur les usages retenus.

La qualification B-F concerne les programmes et horizons ci-dessus. Les écarts instantanés à 60 jours, le plafond de pas à 90 jours et la perte de positivité de J délimitent son domaine. Le parcours historique et le profil de référence gardent leurs verdicts. Le banc expérimental reste séparé du moteur de production, du contrat public et de l’interface historique. La suite scientifique prévue est l’étude des habitats et de l’accessibilité liés au Typha si les données le permettent, ou l’économie de la pêche sur les inventaires natifs de 8C.2. [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)

La [recette PowerShell](scripts/guiers/7d-2-f/replay.ps1) reproduit les essais à partir des archives locales. Le [dossier de revue](scripts/guiers/7d-2/revue-mainteneurs/README.md) donne accès aux petits témoins et le [répertoire de preuves](build-graphe-7d-2-f/) contient les requêtes, réponses, oracles, tables et figures.
