# Irritator · Graphe 8C-N.2 · Transferts conservatifs dans le calendrier natif

**Décision intermédiaire.** L’atome expérimental SSPRK(3,3) qualifie les fixtures N2-A à N2-H au plafond de Courant `0,02`. Il reçoit les émissions de pose, relève et retrait des HSM dans la simulation Irritator. Les campagnes sur les 449 populations et 679 interfaces qualifient les programmes testés aux réglages indiqués ci-dessous. À 65 jours, J expose une limite de précision dans les sous-normaux. La décision de production reste ouverte et le runner historique renvoie toujours `NUMERICAL_DOMAIN` sur J.

## Audit et décision technique

Le travail a commencé sur `diffusion`, copie de travail et index propres. HEAD, `origin/diffusion` et le HEAD de la branche lu via le connecteur GitHub concordaient sur `793d296614b92918ccfcb0d1eb05ad700b6df7f4`. La connexion Git directe au port 443 échoue dans le terminal. Les critères ont été écrits avant les essais. Le patch ne contient aucun changement aux transitions ou à la résolution des racines de QSS3. [Commit distant](https://github.com/Edouard1er/irritator/commit/793d296614b92918ccfcb0d1eb05ad700b6df7f4) · [Critères 8C-N.2](scripts/guiers/CRITERES_8C_N2.md)

| Référence auditée | Conséquence pour le prototype |
| --- | --- |
| [8C-N.1](GRAPHE_INCREMENT_8C_N_POSITIVITE.md) et [sources du banc](scripts/guiers/8c-n/) | J distingue l’instant de première sortie du domaine, l’échéance de publication et le moment où le runner détecte la violation. P4 et l’uniformisation restent des comparateurs indépendants. |
| [8C.1](GRAPHE_INCREMENT_8C_COUPLAGE_PECHE.md) et [parcours couplé](web/engine/runner/guiers-coupled.hpp) | QSS3 alimente un gain de densité, puis un produit effort–densité. Chaque débit de pêche rejoint le cumul et le stock avec les signes requis. Les interfaces construisent leur gradient à partir de deux jets reçus. |
| [8B-R](GRAPHE_INCREMENT_8B_R_RESERVES.md) et [feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md) | Les restrictions calendaires sont validées lors de la compilation du programme. Les bornes semi-ouvertes sont observées à date fermée. La relève conserve l’immersion. La restitution d’une capture récupérée relève de 8C.2. |
| [QSS-7 v3](QSS7_V3_QUALIFICATION.md), [v4](QSS7_V4_QUALIFICATION.md) et [v5](QSS7_V5_QUALIFICATION.md) | v3 expose des pertes de racine et des changements d’échéance finie. v4 conserve les durées finies et montre que progresser d’une ULP ne certifie pas la durée consommée. v5 traite une famille de restaurations avec des critères de calendrier propres à QSS3. Sur J, la perte de positivité précède une publication dont la racine est déjà précise. |

### Piste A · Garde et quantification QSS3

L’intégrateur possède le continu $X(s)=X_0+us+\mu s^2/2+p_us^3/3$, le jet publié $q(s)=q_0+m_qs+p_qs^2$, son quantum et une échéance absolue. Un sac de dérivée réancre le continu et déplace l’échéance. Un reset agit sur le stock, avec sa priorité historique. La sortie et la transition physique s’enchaînent à l’échéance, puis les messages de retour peuvent déclencher des micro-étapes supplémentaires. Les opérateurs aval gardent le dernier jet par entrée. Une lecture datée attend la fermeture physique de la date. [Intégrateur et échéances](lib/include/irritator/core.hpp) · [Coordinateur](lib/src/simulation.cpp)

Sur chaque morceau, une garde candidate prend le minimum entre la publication normale et les premières sorties de $q$, de $X$ et des signaux dirigés utilisés pour déterminer les sorties. Un flux net diffusif signé peut s’inverser. Sa garde porte sur la disponibilité aux deux extrémités et sur les transferts dirigés associés. Un zéro initial exige le signe du premier coefficient non nul à droite, ou l’attente d’une entrée si le jet est identiquement nul. Une tangence dont les deux côtés sont admissibles ne déclenche pas de garde de sortie. Pour un franchissement descendant, il faut borner la date au dernier instant représentable où le jet reste admissible. Si une durée positive est absorbée, une nouvelle publication admissible à date fixe ou un diagnostic est nécessaire. Les changements d’effort et de diffusion remplacent les polynômes concernés après consommation du morceau gauche. Une garde et une publication simultanées doivent partager cette consommation.

Ce contrôle de date ne définit pas la nouvelle quantification. À J, $q$ et le débit deviennent négatifs à **0,9191699145192552 j**, alors que $X=1,5685×10^{-9}$ kg reste positif. La détection historique intervient à **0,94290714671568754 j**. La racine finale de publication est correcte à environ **$9,42×10^{-16}$** en relatif. Couper le débit à zéro laisse une densité résiduelle de $3,6848×10^{-4}$ kg/km² avec un filet actif. Une autre fixture a un stock qui franchit zéro alors que le jet reste positif. La diminution fixe ou bornée du quantum retarde la violation. Le quantum relatif pur présente des écarts de trajectoire et atteint la limite de représentation. [Témoin historique](build-graphe-8c-n2/fixtures-final/P0-J.json) · [Contre-exemples de garde](build-graphe-8c-n/qualification/P3-garde.json) · [Quanta relatifs](build-graphe-8c-n/qualification/P2-quantum.json)

Les gains, produits, sommes et détecteurs existants permettent une composition qui observe ou coupe un jet. Ils ne fournissent pas de transaction pour réviser de façon appariée l’ensemble des flux déjà alimentés par ce jet ni pour arbitrer la disponibilité entre tous les donneurs et consommateurs. Une extension de A demanderait un contrat de validité des segments, une quantification qui poursuit la décroissance, une règle de redémarrage depuis zéro avec apport, ainsi qu’un protocole de fermeture des sacs de diffusion et d’effort. Le prototype retient B sur la base de cet audit et des résultats de 8C-N.1.

### Piste B · Atome natif isolé

La construction copie `lib/`, vérifie les empreintes des sources ciblées et applique le diff dans la copie. Irritator utilise une énumération, une liste de types C++ et deux tables de dispatch, dont une pour les métadonnées des ports. Le patch ajoute un type expérimental à la fin de la liste et un nom dans les métadonnées. Le modèle est alloué par `simulation::alloc`, chargé dans le vrai calendrier et utilisé par les appels ordinaires à `simulation::run`. Le coordinateur conserve son code et exploite le `next_event_time` absolu déjà disponible. Le banc reprend la construction historique des constantes, files de navigation et HSM, avec des ports reliés directement à l’atome. [Patch d’enregistrement](scripts/guiers/8c-n2/engine.patch) · [Préparation et contrôle](scripts/guiers/8c-n2/stage.mjs) · [Empreintes](build-graphe-8c-n2/native/isolated/fingerprints.json)

Le stockage de l’état est alloué par le banc pour la durée de vie de sa simulation et muté par l’atome. Un modèle copié perd la liaison vers cet état et échoue à l’initialisation. L’archive binaire refuse ce type et le chargeur JSON ne le propose pas. Le patch prévoit aussi l’instanciation des chemins génériques de paramètres et de sérialisation dans la copie. Un composant durable demanderait une ressource possédée par chaque simulation, son cycle de vie, un contrat de paramètres et de ports, ainsi que le support du clonage, des snapshots et des archives. Le parcours de production conserve ses types et contrats historiques.

## Équations et contrat DEVS

Pour chaque arête, poser $a_{ij}=G_{ij}/A_i$. Pour chaque couple filet–cellule, poser $k_{fi}=\beta_{fi}L_{fi}\chi_f/A_i$. Le taux sortant de $i$ est $\ell_i=\sum_j a_{ij}+\sum_f k_{fi}$. Les flux dirigés de diffusion valent $a_{ij}B_i$. Le débit de pêche commun au stock et au cumul vaut $H_{fi}=k_{fi}B_i$. Les lois restent $\dot B_i=\sum_j(a_{ji}B_j-a_{ij}B_i)-\sum_f H_{fi}$ et $\dot C_{fi}=H_{fi}$.

Pour un pas $h$ avec $h\max_i\ell_i\le1$, Euler donne $(1-h\ell_i)B_i+h\sum_j a_{ji}B_j$. Toutes ces contributions sont positives ou nulles. Les trois étapes SSPRK s’écrivent $U_1=E_h(B)$, $U_2=3B/4+E_h(U_1)/4$ et $B^+=B/3+2E_h(U_2)/3$. Le stock moyen qui sert aux transferts est $\overline B=(B+U_1+4U_2)/6$. Les accroissements sont $\Delta C_{fi}=hk_{fi}\overline B_i$ et $\Delta F_{ij}=h(a_{ij}\overline B_i-a_{ji}\overline B_j)$. En arithmétique réelle, le développement des trois étages produit exactement ce même débit de stock, avec un seul transfert par capture et un bilan opposé aux deux extrémités de l’arête. En binaire64, le stock est calculé par la forme positive et les cumuls par les transferts pondérés. Le défaut d’arrondi des identités est mesuré sur chaque pas et depuis l’origine. Il n’y a ni écrêtage de stock ni correction séparée des deux côtés d’un flux.

| Élément DEVS | Contrat expérimental |
| --- | --- |
| Entrées | Par filet, un port reçoit le `1` de pose ou le `0` de retrait fourni par le HSM. Un port commun reçoit les jetons de relève, qui coupent le pas sans modifier l’immersion. Un port d’essai reçoit un facteur diffusif commun à une date donnée. Il sert à tester la confluence dans la fixture G. |
| État | Stocks libres, cumuls de capture, intégrales de diffusion, efforts binaires, coefficients, dernière date consommée et échéance absolue. L’atome intègre le graphe écologique en entier sur une échéance commune. |
| Avance du temps | L’avance proposée est `c/max(ℓ)` bornée par l’horizon. La prochaine date est arrondie en binaire64 puis, si nécessaire, ramenée d’une valeur représentable vers l’origine. Si aucune date strictement future respecte le plafond, l’atome rend un diagnostic. Le calcul utilise toujours `date_de_fin − date_de_début`. |
| Transition interne | Avance SSPRK sur la durée réelle puis passage en phase de publication à durée nulle. Après publication, calcul de l’échéance suivante ou passivation à l’horizon. |
| Transition externe | Si un sac arrive avant l’échéance, consommation du morceau gauche avec l’ancien effort et le facteur diffusif précédent. Application du sac puis replanification. Les messages à durée nulle mettent à jour l’état droit sans seconde intégration. |
| Transition confluente | Une échéance et un sac à la même date consomment le morceau gauche une seule fois. Le sac remplace ensuite les entrées. Des valeurs contradictoires pour le même filet dans un sac sont diagnostiquées. La validation historique écarte les opérations incompatibles d’un même filet. |
| Sorties et lecture | L’émission native de validation porte le début et la fin du morceau consommé. Le mode fixture active deux ports de transfert dont chaque triplet contient masse, index et débit moyen. Les sacs sont reçus et comptés par un atome `counter`. Le banc audite chaque triplet émis. La lecture d’effort et de débit instantané prend l’état droit après drainage. Le lac mesure le mode avec émission de validation et lecture des états. |

Le débit moyen accompagne une intégrale déjà acquise. La référence indépendante l’évalue au milieu du pas selon le protocole P4. Les débits instantanés se calculent séparément avec la densité reconstruite. Les écarts lorsqu’on comparerait directement le débit moyen aux deux taux de bord sont conservés dans `servedRateEndpointRatio`. À J, ils atteignent 9,97 fois la tolérance ponctuelle à `0,02`. Pour une cellule vide qui se réalimente, le débit instantané démarre à zéro et le débit moyen du premier pas est déjà strictement positif. Les valeurs de stock et de cumul s’interpolent linéairement entre deux états acquis. Leur signe, leur monotonie et les identités de bilan sur la reconstruction se déduisent des extrémités. Une opération de navigation seule peut tomber sur une date de grille. La lecture attend alors le prochain intervalle écologique acquis pour interpoler à cette date. Un premier rejeu de R8 avait utilisé un état périmé à cette coïncidence. Le rejeu corrigé et la première sortie sont conservés. [Première campagne](build-graphe-8c-n2/lac/qualification.json) · [Rejeu corrigé](build-graphe-8c-n2/lac-final/qualification.json)

## Résultats des fixtures

Les lignes ci-dessous utilisent `c=0,02`. Le rapport d’erreur est le maximum des écarts rapportés à leurs tolérances locales de trajectoire. Les fichiers contiennent les intervalles consommés, leurs échéances proposées, les stocks, les cumuls et les débits, avec les sorties de P0 et P4 pour J. [Résultats N2-A à N2-H](build-graphe-8c-n2/fixtures-final/qualification.json)

| Fixture | Pas | Rapport d’erreur | Observation |
| --- | ---: | ---: | --- |
| A · J à 1 j | 588 | 0,0564 | $B=6,742113553×10^{-10}$ kg et $C=8,5133318709×10^{-5}$ kg. L’exponentielle donne $6,742140363×10^{-10}$ kg et P4 $6,742113553×10^{-10}$ kg. Écart natif–P4 aux dates communes ≤ $4,75×10^{-20}$ kg. |
| B · J à 3 / 7 / 30 j | 1 762 / 4 112 / 17 620 | 0,0564 | Erreurs relatives finales $1,19×10^{-5}$, $2,78×10^{-5}$ et $1,19×10^{-4}$. À 30 j, $B=7,77848×10^{-158}$ kg. |
| C · Stock nul | 588 | 0 | Stock, débit et cumul sont exactement nuls sur tous les pas malgré le filet actif. |
| D · Réalimentation | 823 | 0,482 | Le débit droit initial est nul. Le premier débit moyen positif vaut $2,833×10^{-6}$ kg/j. L’exponentielle matricielle à deux cellules et l’uniformisation concordent. À `0,04`, le rapport 1,601 dépasse le seuil. |
| D · Échelle propre | 588 | $2,89×10^{-11}$ | Une cellule de $10^{-14}$ kg jouxte une cellule de 10 kg. Son erreur relative maximale est $4,88×10^{-5}$ sous un apport très faible. |
| E · Deux filets | 1 762 | 0,0223 | Les captures sont $2,83780×10^{-5}$ et $5,67560×10^{-5}$ kg. La permutation des filets et du programme retrouve les mêmes stocks et cumuls après remise en ordre. |
| F · Diffusion et pêche | 589 | 0,0593 | Un seul transfert signé par arête et trois cumuls appariés. Le bilan global reste à $2,31×10^{-19}$ kg ou moins. |
| G · Calendriers d’effort | 566 / 707 | 0,0564 / 0,391 | La première variante encadre le franchissement historique. La seconde fait arriver une relève avant une échéance, un retrait et une émission diffusante à l’échéance recalculée, puis une pose par navigation au voisinage. Elle réalise une confluence de durée positive et deux coupures. À `0,04`, le rapport de la seconde variante est 1,158. |
| H · ULP et absorption | 62 | 0,0564 | Les deux dates adjacentes autour de 0,5 j sont consommées séparément. À $2^{53}$ j, les demandes de 0,5 j et 1,5 j produisent respectivement `ABSORBED_DURATION` et `NO_ADMISSIBLE_DATE` en un appel. Une demande de 2,1 j consomme huit pas de 2 j, avec $h\lambda≤0,03810$. |

À 65 j, les réglages `0,04` et `0,02` terminent mais échouent au contrôle de bilan propre par pas. À `0,02`, un résidu de stock de $1,235×10^{-322}$ kg subsiste lorsque la référence s’arrondit à zéro. Le défaut atteint 4 % de ce stock au niveau du pas, alors que le bilan global reste de l’ordre de $2×10^{-19}$ kg. Le résultat exclut la zone sous-normale de la qualification de précision et illustre l’intérêt d’un contrôle local. [J à 65 j](build-graphe-8c-n2/fixtures-final/N2-B-J65-0.02-native.json) · [Calendrier natif extrême](build-graphe-8c-n2/fixtures-final/N2-H-calendar.json)

## Campagnes sur le lac et réserves

La campagne a été lancée après la décision sur les fixtures. Elle reprend les configurations 8C-N.1 et les paramètres hydratés par le service de 8B-R pour les réserves. Les opérations émises et les étapes de navigation concordent avec le runner historique. Les dates d’observation interviennent dans la lecture. Les pas s’interrompent lors des changements d’activité transmis par les HSM. Une borne de réserve sans changement d’activité reste une date de lecture. [Configuration et résultats du lac](build-graphe-8c-n2/lac-final-verified/qualification.json)

| Programme sur H | Capture native à `0,04` (kg) | Résultat aux réglages essayés |
| --- | ---: | --- |
| Diffusion pure | 0 | `0,04` et `0,02` passent. |
| Une pirogue de référence | 0,489607 | Les deux passent. La grille affinée retrouve exactement les lectures communes. |
| S0 / S1 / S2 | 4,084628 / 2,254711 / 11,367631 | Les deux passent pour les trois scénarios. |
| Trois cycles | 1,421242 | Les deux passent. |
| Hebdomadaire 30 / 60 / 90 j | 2,357309 / 4,149653 / 5,914844 | `0,04` passe aux trois horizons. À `0,02`, le bilan par composante dépasse $10^{-11}$ à 30 et 60 j. À 90 j, le coordinateur atteint sa limite après 83,7608 j. |
| Réserves admissibles sur H | 0 à 1,962514 | Z2 temporaire avec activité en Z1, redistribution manuelle vers Z2, pose à la réouverture et retrait à la fermeture passent aux deux réglages. Le repos avec fermetures de 30 et 60 j passe à `0,04`. À `0,02`, son bilan par composante dépasse le seuil. |

À 90 j et `0,04`, les maxima face à l’uniformisation valent $6,46×10^{-9}$ kg pour le stock, $1,73×10^{-7}$ kg/km² pour la densité, $1,56×10^{-9}$ kg/km² en RMS surfacique, $7,53×10^{-10}$ kg pour les captures et $1,74×10^{-9}$ kg/j pour le flux. Le résidu global sur les pas atteint $2,25×10^{-9}$ kg et le résidu de cellule rapporté à sa composante environ $9,55×10^{-12}$, près du seuil de $10^{-11}$. Le cumul historique de 5,914897 kg sert de témoin. Le même réglage passe les programmes hebdomadaires à 30 et 60 j avec une marge supérieure sur le bilan local.

Le complément R8 à deux populations satisfait les bilans et l’absence d’effort dans la cellule fermée aux trois réglages. La reconstruction à la grille dépasse le seuil RMS à `0,04` puis `0,02`, avec des maxima de 0,01940 et 0,005503 kg/km². Le raffinement `0,01`, ajouté pour ce cas avec les mêmes critères, passe en 74 pas. Il donne un RMS maximal de 0,001427 kg/km² et une erreur maximale de flux de 0,000286 kg/j. [Entrée R8 et résultats](build-graphe-8c-n2/lac-final-verified/reserve-R8-deux-cellules-0.01.json)

## Mesures et décision d’intégration

Pour le programme hebdomadaire de 90 j à `0,04`, le banc compte 133 445 pas, 400 335 sous-étapes, 543 828 558 évaluations de transferts dirigés ou de pêche, 270 440 appels au coordinateur, 407 473 transitions et 137 033 messages livrés. Sur les 133 445 calculs d’échéance, 101 253 dates sont ajustées d’une valeur représentable vers le bas pour respecter le plafond. Trente-neuf changements d’effort coupent un pas. Les compteurs décrivent des opérations différentes de celles de P0.

Les deux exécutables C++ sont construits en Release. À 90 j, P0 rapporte 151,1 ms natifs avant sérialisation, dont 7,0 ms de collecte, 148 766 pas physiques, 576 211 transitions et 269 791 messages. Le relevé du prototype sur la même entrée est le suivant. [Temps et compteurs par scénario](build-graphe-8c-n2/lac-final-verified/qualification.json)

| Phase ou ressource du prototype à 90 j | Mesure |
| --- | ---: |
| Construction et initialisation | 3,34 ms |
| SSPRK et calcul des bilans par pas | 4 616,3 ms |
| Coordinateur hors SSPRK et bilans | 65,0 ms |
| Collecte des grilles et compteurs | 21,8 ms |
| Sérialisation en mémoire | 92,0 ms |
| Total natif instrumenté | 4 831,7 ms |
| Pic de mémoire résidente et réponse JSON | 32,7 Mio et 7,16 Mo |

P4 JavaScript a pris 24,5 s lors de la recette précédente, avec une mesure de tas Node en fin d’exécution. Les données de chronométrage incluent des passes instrumentées et des formats de sortie différents. Elles décrivent les exécutions de ce banc. Le banc natif du lac envoie la notification de validation par pas. L’activation des ports détaillés sur tout H ajouterait une émission par interface et par portion à chaque pas.

La synchronisation est collective. Le taux sortant le plus grand fixe l’avance du graphe entier, même quand l’essentiel du graphe évolue lentement. Pour des simulations imbriquées nombreuses, le budget de transitions, l’arrondi du bilan et la mémoire par exécution doivent être qualifiés ensemble. Le premier chantier de revue serait de séparer le calcul d’un pas admissible, le registre des transferts appariés et le stockage possédé par la simulation. Une phase interne avec un résultat préparé à l’avance pourrait publier à l’échéance physique et éviter une micro-étape par pas interne. Les entrées avant échéance doivent toujours invalider la préparation et terminer le morceau gauche à leur propre date. Une synchronisation par composante connexe gagnerait à être évaluée avant des stratégies localement asynchrones, qui demanderaient un protocole d’engagement des transferts aux frontières.

**Domaine retenu.** Le prototype établit la faisabilité native pour les fixtures minimales à `0,02` et pour les programmes listés avec leur profil qualifié. Les témoins à 65 j, la dérive du bilan avec davantage de pas sur H et l’arrêt à 90 j du profil `0,02` limitent cette décision. Le débit moyen publié est certifié comme valeur intégrée sur un morceau acquis. Un changement de formulation pour en faire un signal instantané demanderait sa propre qualification. Le rejet historique `NUMERICAL_DOMAIN` reste le comportement de production pour J.

## Non-régression

- Le rejeu de 7C retrouve exactement **159 277 valeurs**, les 449 populations, les 679 interfaces et les empreintes de trace. Les témoins 8A et 8B concordent avec leurs références, dont les 1 468 positions et 1 480 passages candidats. Les séries S0–S2 et les diagnostics de 8C.1 sont identiques après exclusion des grandeurs de temps et d’identifiant d’exécution. Les restrictions, scénarios admissibles et rejets 8B-R passent. [Égalité scientifique](build-graphe-8c-n2/egalite-scientifique.json) · [Réserves et rejets HTTP](build-graphe-8c-n2/reserves/qualification.json)
- Les quatre suites moteur ciblées, les deux exécutables d’observation native et les 22 tests graphes et 6D passent. Les tests Fastify de contrat et de processus passent 57/57 et les cinq tests complémentaires passent. Le runner historique retrouve 88/91 sur le banc à sortie isolée. Les deux échecs d’oracle de hiérarchie et l’oracle à 7 valeurs au lieu de 10 figurent déjà dans QSS-7 v3 et v4. Le premier rejeu direct a aussi échoué à écrire un fichier de preuve dans un ancien dossier, puis la redirection du seul artefact a permis de réussir ce cas. [Moteur](build-graphe-8c-n2/history-engine-replay.log) · [Graphes](build-graphe-8c-n2/history-graphs.log) · [Runner](build-graphe-8c-n2/history-runner-isolated.log) · [Fastify](build-graphe-8c-n2/history-api-protections.log) · [API complémentaire](build-graphe-8c-n2/history-api-web.log)
- Les **26 tests Python de géométrie et de SIG** passent après reconstruction locale du runtime avec les versions de la recette, dont Shapely 2.2.0, GEOS 3.14.1, pyproj 3.8.0, PROJ 9.8.1 et pyshp 3.1.9. Le premier runtime compatible avec les extensions Python, sous PROJ 9.5.1, donnait 24/26. Les deux écarts sur les coordonnées et les fractions d’eau disparaissent sous le runtime historique. Les journaux et le lanceur local permettent de distinguer ce problème d’environnement d’une régression géométrique. [SIG 26/26](build-graphe-8c-n2/history-sig-historical.log) · [Premier rejeu 24/26](build-graphe-8c-n2/history-sig-embedded.log) · [Lanceur](build-graphe-8c-n2/sig-historical-runtime/launcher.cpp) · [Recette SIG](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md)

## Reproduction

Depuis la racine sous PowerShell, avec MSVC x64 Release, Ninja, Node et les binaires et témoins déjà produits par 8B-R et 8C-N.1.

```powershell
$out = 'build-graphe-8c-n2'
$tc = 'build-graphe-7a-final/toolchain.cmd'
$p0 = 'build-graphe-8b-r/runner/irritator-runner.exe'
$probe = 'build-graphe-8b-r/runner/guiers-probe.exe'
$api = 'build-graphe-8b-r/api/apps/api/src/app.js'
git apply --check scripts/guiers/8c-n2/engine.patch
& $tc cmake -S scripts/guiers/8c-n2 -B "$out/native" -G Ninja -DCMAKE_BUILD_TYPE=Release
& $tc cmake --build "$out/native" --parallel 2
$native = "$out/native/guiers-8c-n2.exe"
node scripts/guiers/8c-n2/verify.mjs $native $p0 "$out/j" J
node scripts/guiers/8c-n2/verify.mjs $native $p0 "$out/fixtures-final"
node scripts/guiers/verify_experiment_7c.mjs $p0 $probe $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
node scripts/guiers/verify_experiment_8a.mjs $p0 $api "$out/replay-8a"
node scripts/guiers/verify_experiment_8b.mjs $p0 $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
node scripts/guiers/verify_experiment_8c.mjs $p0 "$out/fixtures-8c"
node scripts/guiers/verify_guiers_8c.mjs $p0 $api "$out/guiers"
node scripts/guiers/verify_experiment_8b_r.mjs $p0 $api "$out/reserves" build-graphe-8c/guiers
Copy-Item build-graphe-8c-n/verify-replay.mjs "$out/verify-replay.mjs"
node "$out/verify-replay.mjs"
node scripts/guiers/8c-n2/lake.mjs $native $p0 $api "$out/fixtures-final" build-graphe-8c-n/lac "$out/reserves" "$out/lac-final-verified"
ctest --test-dir build-graphe-7a-final/engine -C Release --output-on-failure -R 'test-(qss|sim-player|mod-to-sim|binary-sims)'
& "$out/sig-historical-runtime/sig-python.exe" -X utf8 -B -m unittest discover -s scripts/guiers -p 'test_*.py'
```

Le patch du moteur n’est appliqué que par la préparation de la copie expérimentale. Le HEAD de `diffusion` et l’index restent au commit de départ. Aucun commit ou push n’a été effectué. [Patch reproductible](scripts/guiers/8c-n2/engine.patch) · [Empreintes](build-graphe-8c-n2/native/isolated/fingerprints.json) · [Preuves locales](build-graphe-8c-n2/)
