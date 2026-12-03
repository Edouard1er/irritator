# Irritator · Incrément Graphe 8C-N

Le rejeu exact de J situe la première sortie du domaine à **0,9191699145192552 j**. Le jet quantifié et le débit de capture deviennent négatifs ensemble, alors que la biomasse continue vaut encore **1,5685124713275929 × 10⁻⁹ kg**. Le runner renvoie `NUMERICAL_DOMAIN` à **0,94290714671568754 j**. Les cinq quanta fixes étudiés reproduisent une sortie du domaine quand l’immersion dépasse un jour. Le candidat conservatif externe passe les critères des fixtures avec le raffinement documenté de N4. **L’acceptation d’une correction native reste ouverte.**

## 1. Audit et référence

Au départ, l’index et la copie de travail étaient propres. `HEAD`, la référence de suivi `origin/diffusion` et la branche distante lue par le connecteur GitHub pointaient sur `c70ce918cd86301af5990695bcc08960c65170ba`. La connexion Git directe au port 443 échouait dans le terminal. Le moteur Release et le runner de 8B-R servent de référence. Les empreintes du moteur, du runner, de la sonde et du candidat externe sont conservées avec leurs paramètres. [Commit distant vérifié](https://github.com/Edouard1er/irritator/commit/c70ce918cd86301af5990695bcc08960c65170ba) · [Empreintes et profils](build-graphe-8c-n/qualification/profils.json)

| Audit | Mécanisme repris |
| --- | --- |
| [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md), [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) | Surface et état initial par population, très petits supports et quantum surfacique. |
| [7A-TER](GRAPHE_INCREMENT_7A_TER_QUALIFICATION.md), [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) | Séparation de l’état continu, du jet quantifié et des observations, fermeture physique avant lecture, contre-exemples QSS-7 v1 et v2. |
| [7B](GRAPHE_INCREMENT_7B.md), [7C](GRAPHE_INCREMENT_7C.md) | Cell historique avec intégrateur QSS3 et gain $1/A$. Edge historique avec gradient, gain $G$ et branche de signe opposé. Bilans de flux et identité attendue du parcours pur. |
| [8C.1](GRAPHE_INCREMENT_8C_COUPLAGE_PECHE.md), [critères 8C](scripts/guiers/CRITERES_8C.md) | Le produit effort–densité nourrit le cumul et le bilan de population. Le runner initialise et inspecte les polynômes de stock, de densité et de taux de capture. L’oracle de référence et le fichier J sont disponibles. |
| [8B-R](GRAPHE_INCREMENT_8B_R_RESERVES.md), [critères 8B-R](scripts/guiers/CRITERES_8B_R.md) | Réserves semi-ouvertes, validation du programme avant les opérations, bornes observées après drainage. |
| [QSS-7 v3](QSS7_V3_QUALIFICATION.md), [v4](QSS7_V4_QUALIFICATION.md), [v5](QSS7_V5_QUALIFICATION.md) | Sélection de racines, réévaluation des jets et consommation des durées, dépendance aux ULP de la date, conservation des trajectoires historiques. |

Les critères 8C-N ont été fixés avant les campagnes de sensibilité et de qualification. Ils conservent les seuils 8C.1 et ajoutent des échelles locales pour les petits stocks. Le contrôle des trajectoires et le contrôle de signe ont des critères distincts. [Critères 8C-N](scripts/guiers/CRITERES_8C_N.md)

## 2. Positivité du modèle continu

À effort constant, poser $k_{fi}=\beta_{fi}L_{fi}\chi_f/A_i$. Si $G_{ij}=G_{ji}\ge0$ représente une interface, le flux signé de $i$ vers $j$ vaut $G_{ij}(B_i/A_i-B_j/A_j)$. Pour le vecteur colonne $Z=(B,C)$, la colonne $i$ de la matrice $K$ contient $G_{ij}/A_i$ à la ligne du stock $j$, $k_{fi}$ à la ligne de la capture $fi$, et $-\sum_jG_{ij}/A_i-\sum_fk_{fi}$ à la diagonale. Les colonnes des états de capture sont nulles. Les termes hors diagonale sont non négatifs et $\mathbf{1}^{\mathsf T}K=0$.

Si $\lambda$ majore les taux de sortie et est strictement positif, $P=I+K/\lambda$ est stochastique par colonnes. L’exponentielle $\exp(hK)=e^{-h\lambda}\sum_{m\ge0}(h\lambda)^mP^m/m!$ a des coefficients non négatifs et conserve la somme des composantes pour $h\ge0$. Pour $\lambda=0$, le propagateur est l’identité. Un calendrier fini d’effort par morceaux compose ces propagateurs et conserve leurs deux propriétés. À la frontière $B_i=0$, le débit de pêche local est nul et $\dot B_i=\sum_j G_{ij}B_j/A_j\ge0$. Avec $C_{fi}(0)=0$, $\dot C_{fi}=k_{fi}B_i\ge0$. Localement $B_i+\sum_f C_{fi}-\int_0^t D_i=B_i(0)$. Globalement $M+C=M(0)$ car chaque débit diffusif apparaît aux deux signes.

Ces résultats établissent le signe de l’ODE et la monotonie de ses captures. Le signe de la biomasse intégrée par le moteur, celui de la densité quantifiée et celui du débit réellement servi se vérifient séparément sur chaque intervalle. La précision, les bilans et l’admissibilité temporelle se mesurent indépendamment. J associe un bilan correct à un cumul temporairement décroissant.

## 3. Rejeu exact et chronologie de J

Le fichier local `build-graphe-8c/fixtures/J-depletion.json` a été retrouvé. Les binaires 8C.1 et 8B-R renvoient chacun le code de sortie 2 et le même objet JSON que le témoin archivé. La surface vaut $4{,}256699646\times10^{-6}$ km², le stock initial $8{,}513399292\times10^{-5}$ kg, la longueur $0{,}001$ km et $\beta=0{,}05$ km/j. Le quantum de biomasse vaut $4{,}256699646\times10^{-9}$ kg. La diffusion est nulle et la pose native intervient à 0 j pour l’horizon de 1 j. [Témoin source](build-graphe-8c/fixtures/J-depletion.json) · [Résultats et empreintes des deux runners](build-graphe-8c-n/J-runners-historiques.json) · [Copie versionnée](scripts/guiers/8c-n/J.json)

| Date (j) | Observation |
| ---: | --- |
| 0,8506280417707331 | Dernière publication dont le jet reste admissible sur tout son intervalle. Stock $4{,}531754819522052\times10^{-9}$ kg, densité publiée $0{,}0010646170029357182$ kg/km². |
| 0,89662789864896941 | Dernière publication avant la sortie du domaine. Le jet commence avec un signe admissible. $X=1{,}8185345304382953\times10^{-9}$ kg. |
| 0,9191699145192552 | Racine descendante de la densité et du débit, à $s\simeq0{,}0225420158702858$ j. Dernier instant admissible conjointement. La dérivée du cumul devient négative immédiatement après. |
| 0,94290714671568754 | Échéance interne physique de B et détection au micro-pas 233 dans la sonde. La limite gauche du jet vaut $-0{,}00055648069454583093$ kg/km². |
| 1 | Dans la trace d’analyse prolongée, B reste positif pendant tout l’horizon avec un minimum de $2{,}672716072118846\times10^{-10}$ kg. Le rejeu officiel reste rejeté. |

Le jet rejeté est $0{,}00042721701827075429-0{,}016764361324058924s-0{,}097048605929392379s^2$. Ses pentes sont négatives sur l’intervalle. Le débit est le même polynôme multiplié par $\beta E=5\times10^{-5}$, avec un minimum de $-2{,}782403472729155\times10^{-8}$ kg/j. La biomasse atteint un minimum local au franchissement puis remonte jusqu’à la prochaine publication. Le bilan reste inférieur à $2{,}72\times10^{-20}$ kg alors qu’une baisse de cumul de $3{,}19416\times10^{-10}$ kg est observée entre le franchissement et l’échéance. Le code compare les variations aux bornes analytiques et contrôle séparément $\dot C$ entre événements. [Diagnostic complet et valeurs non arrondies](build-graphe-8c-n/qualification/N0-diagnostic.json) · [Trace native](build-graphe-8c-n/qualification/N0-native.jsonl)

![Franchissement du jet et date de détection](build-graphe-8c-n/graphiques/02-premier-franchissement.png)

## 4. Jets, échéances et distinction avec QSS-7

Au micro-pas 228, le stock émet son triplet quantifié vers le gain de densité. Au 229, le gain émet le jet ci-dessus vers le multiplicateur. Les micro-pas 230 et 231 propagent le produit et son gain de débit. Ce dernier envoie le même triplet vers le cumul et la somme pondérée de la population. Au 232, B reçoit le triplet opposé. L’intégrateur utilise $X+us+\mu s^2/2+p_us^3/3$ et transmet $q+m_qs+p_qs^2$. La durée provisoire de l’interne mène à $1{,}0074079522992798$ j. Le sac de dérivée reçu à la même date la remplace par $0{,}0462792480667181$ j à partir de l’origine, soit l’échéance de détection.

Le programme isole les racines par partition aux extrema puis dichotomie. L’oracle dyadique exact de QSS-7 confirme la première racine de $X-q=+\Delta Q_B$ dans $[0{,}04627924806671805,0{,}04627924806671806]$ j. L’erreur relative en durée est $9{,}42\times10^{-16}$ et le résidu en unités de quantum est de l’ordre de $10^{-15}$. La durée consommée est $0{,}046279248066718126$ j. Une publication à la racine exacte laisserait toujours passer le zéro de $q$ environ $0{,}02374$ j auparavant. Le minimum de $X$ dans cet intervalle correspond au changement de signe de $\dot X=-H$.

Une erreur de racine distincte dépasse le seuil au micro-pas 17, à $0{,}0008513505708825932$ j. La durée annoncée est $0{,}004854124561351249$ j et le crochet exact vaut $[0{,}004854127737158605,0{,}004854127737158606]$ j. Cardano obtient zéro pour $i_1-\sqrt{i_2}$ par annulation. L’erreur relative vaut $6{,}54\times10^{-7}$ et le résidu de bande $1{,}68\times10^{-6}$. Ce témoin partage un mécanisme numérique avec C0234. La racine est ici positive, finie et consommée. C0132 en v1 et C0234 en v2 concernaient des échéances perdues. Les v3–v4 documentent l’effet de remplacer des racines finies sur les trajectoires 6D. La v5 teste aussi la consommation et la représentation des dates après confluence. Le calcul scalaire à racines indépendantes retrouve la violation à $0{,}9191699267016524$ j, environ $1{,}22\times10^{-8}$ j après la violation historique. L’écart de racine précoce et la limite de domaine de QSS3 sont donc deux constats reproductibles. [Racines et sacs de J](build-graphe-8c-n/qualification/N0-diagnostic.json) · [Rejeu scalaire](build-graphe-8c-n/qualification/P2-quantum.json)

## 5. Sensibilité au quantum fixe

Les essais fixent $\Delta Q_{B,i}=A_i\Delta Q_\rho$. Les deux plus grands quanta empruntent aussi le contrat officiel. Les trois plus petits exigent le binaire de sonde isolé, dont le seul élargissement de validation est la borne inférieure du quantum. Les preuves conservent les erreurs absolues et relatives, les minima, les dates, l’intégration des flux, les bilans, les variations de capture et les coûts. Le mode de trace poursuit les transitions après un rejet pour mesurer la conséquence sur un horizon défini. Les temps de lancement, de traçage et de collecte des traces ne mesurent pas le seul coût du noyau.

| Quantum de densité (kg/km²) | Premier $\rho_q<0$ (j) | Premier $B<0$ (j) | Minimum de $\rho_q$ à 1 j (kg/km²) | Erreur max de B à 1 j (kg) | Micro-pas à 1 / 30 j |
| ---: | ---: | ---: | ---: | ---: | ---: |
| $10^{-2}$ | 0,671189379 | 0,898982652 | $-8{,}4813\times10^{-3}$ | $1{,}069\times10^{-8}$ | 152 / 3 297 |
| $10^{-3}$ | 0,919169915 | 1,075435995 | $-5{,}5648\times10^{-4}$ | $9{,}936\times10^{-10}$ | 242 / 3 387 |
| $10^{-4}$ | 1,114812850 | 1,271032910 | $1{,}4889\times10^{-4}$ | $1{,}116\times10^{-10}$ | 472 / 3 617 |
| $10^{-5}$ | 1,310312402 | 1,466412256 | $1{,}5817\times10^{-4}$ | $9{,}892\times10^{-12}$ | 1 002 / 4 147 |
| $10^{-6}$ | 1,453572237 | 1,680804213 | $1{,}5813\times10^{-4}$ | $1{,}023\times10^{-12}$ | 2 172 / 5 317 |

Le débit franchit zéro aux mêmes instants que la densité, à l’arrondi des racines près. Les trois quanta fins améliorent la trajectoire sur un jour. Sur trois jours ils présentent tous un débit puis un stock négatifs. Les essais à 30 jours mesurent le coût et les violations persistantes de l’extrapolation native. [Métriques complètes](build-graphe-8c-n/qualification/sensibilite.json) · [Coûts](build-graphe-8c-n/graphiques/07-couts.png)

## 6. Candidats

| Famille | Résultat et coût | Intégration |
| --- | --- | --- |
| P0 · QSS3 historique | J rejeté, bilan correct, captures temporairement décroissantes. Coûts natifs mesurés sur le lac. | Diagnostic et parcours actuels. |
| P1 · fixe plus fin | Trois quanta finissent le jour 1 sans violation de signe. Tous échouent avant 1,46 j. La diminution ajoute des événements tôt dans la simulation. | Aucun changement du noyau. Contrat de production limité à partir de $10^{-3}$ kg/km². |
| P2 · adaptatif | Borné, le scalaire sort du domaine à 1,457109886 j. Relatif pur à 1 %, il conserve le signe sur 30 j en 890 intervalles. Il dépasse le seuil de trajectoire et échoue à 63,399093277 j au sous-flux du quantum en binaire64. | Expérience scalaire à racines exactes. Une intégration native demanderait une politique de mise à jour du quantum et une qualification du calendrier. |
| P3 · garde | L’instant de garde de J est calculable avant la publication. La coupure seule peut figer un stock résiduel ou laisser B franchir zéro en premier. | Spécification étudiée. La sonde suit les événements du moteur et le candidat P4 suit son propre calendrier. |
| P4 · transferts conservatifs SSPRK(3,3) | Positivité aux sous-étapes, densité reconstruite et cumuls positifs sur les intervalles. N4 échoue au réglage initial sur la précision et passe au raffinement. Coût à 90 j détaillé ci-dessous. | Solveur externe expérimental. Il reçoit le calendrier validé ou les émissions natives et les paramètres des cellules, arêtes et filets. |

Dans P2, le quantum est recalculé à la publication de stock et maintenu jusqu’à la suivante. Le profil borné utilise $\min(10^{-3},\max(10^{-6},0{,}01\rho))$ kg/km². Selon la densité publiée, il diminue en décroissance et augmente en réalimentation, à l’intérieur des bornes. Le profil relatif pur conserve seulement le facteur 0,01. Sur les bornes des intervalles, les maxima d’erreur de trajectoire rapportés au seuil sont 4,64 pour le quantum fixe de référence avec racines indépendantes, 3,53 pour le quantum relatif borné et 18,80 pour le relatif pur. Le passage du jet sortant et du retour de dérivée appartient à la même date. Une variante native devrait fixer le quantum une seule fois par publication, refermer le sac d’effort et de diffusion puis recalculer l’échéance à partir du quantum en vigueur. Une succession de durées positives non minorées demanderait un critère de terminaison. Le sous-flux constaté dans le profil relatif impose aussi une décision sur la représentation près de zéro. [Trajectoires et quanta](build-graphe-8c-n/qualification/P2-quantum.json) · [Graphiques](build-graphe-8c-n/graphiques/04-quanta.png)

Pour P3, la garde de domaine appartiendrait à la population, qui possède le stock et publie le jet de densité alimentant toutes ses arêtes et tous ses filets. Le signal testé serait à la fois le jet de densité et le polynôme continu de stock issu de la somme des entrées. Le temps d’avance serait le minimum de la prochaine publication et des premières racines sortantes, avec une convention explicite pour zéro initial, contact tangent et date arrondie. Une nouvelle entrée annulerait les racines devenues caduques. Lors d’une confluence, il faudrait valoriser l’intégrale à gauche, traiter le sac de changement d’effort et de diffusion, puis recalculer le débit commun admissible à droite. Au stock nul sans apport, l’émission disponible est nulle. Avec apport, une nouvelle transition recalcule l’avance et peut rouvrir le débit. Toute réduction de capture doit alimenter les deux ports du bilan et toute réduction de diffusion doit être transmise aux deux voisins avec des signes opposés.

Une coupure du jet de J à zéro laisserait $B/A=0{,}000368480889367310$ kg/km² avec filet actif et diffusion nulle. Au jour 3 la densité de l’ODE est de l’ordre de $10^{-14}$ kg/km². Un second témoin prend $X(s)=0{,}1-0{,}5s+0{,}05s^2$ et $q(s)=0{,}5-0{,}1s$ avec un quantum de 1. Il satisfait $X'=-q$ et $X$ sort du domaine vers 0,204 j alors que $q>0$. Ce témoin motive une garde sur les stocks et les transferts sortants en plus des jets servis. [Contre-exemples P3](build-graphe-8c-n/qualification/P3-garde.json)

## 7. Architecture et preuve du candidat conservatif

Sur un intervalle à effort constant, P4 décompose chaque interface $ij$ en termes dirigés $G_{ij}B_i/A_i$ et $G_{ij}B_j/A_j$. La somme des taux de sortie de $i$ est $\ell_i$, diffusion et tous filets compris. Pour $h\max_i\ell_i\le1$, Euler écrit le stock nouveau sous la forme $(1-h\ell_i)B_i+h\sum_{j\ne i}G_{ji}B_j/A_j$. Chaque contribution est non négative. L’intégration SSPRK(3,3) réalise trois applications d’Euler et des combinaisons convexes. Le débit moyen de chaque transfert est celui des trois états de départ de ces applications, pondérés par $(1/6,1/6,2/3)$. Le transfert de pêche unique sert au stock et au cumul. Les deux termes d’une interface produisent un seul transfert net signé, utilisé aux deux extrémités. Les cumuls et les intégrales d’arêtes sont incrémentés des mêmes débits pondérés. Cette identité est exacte en arithmétique réelle, avec les résidus d’arrondi mesurés en binaire64.

Le banc utilise $h\lambda\le0{,}04$ par construction avant projection sur la date binaire64, et divise par deux dans l’essai raffiné de N4. Chaque pas se termine au plus tard au prochain changement d’effort ou à la prochaine borne de réserve. Le débit servi est constant sur le pas et les stocks et cumuls ont une reconstruction affine. Leurs extrémités certifient leur signe et l’affinité conserve le bilan entre elles. À une date de calendrier, le pas gauche termine d’abord ses intégrales, puis l’état actif est mis à jour par les opérations déjà compilées. Les observations intérieures interpolent les états. Les observations après les opérations lisent le nouvel effort et le taux physique associé au stock interpolé ou final. Le débit moyen servi et le taux ponctuel restitué restent identifiables dans les preuves.

Le banc P4 porte ses propres états $B$, $C$, flux intégrés et filets actifs. Il n’alloue aucun atome Irritator. Il reprend les dates de 8C sans créer de ports natifs, d’événements DEVS ou de couplages supplémentaires. Les poids, le plafond de pas, le jeu de paramètres et l’empreinte de la source sont reproductibles. Les seuils du modèle physique, les coefficients $G$, les surfaces et la loi de prélèvement restent ceux de l’ODE. [Code du candidat](scripts/guiers/8c-n/conservative.mjs) · [Profils](build-graphe-8c-n/qualification/profils.json)

La sonde est compilée à part. Son script prépare deux copies du runner avec des points d’insertion vérifiés. Elle lit les états QSS3, les échéances, les origines et les messages de sortie avec leurs destinations. Elle enregistre l’erreur de la validation historique avant de continuer la trace. Le runner standard, ses protections HTTP et ses fichiers de production conservent leur chemin de compilation et d’exécution. [Sonde](scripts/guiers/8c-n/trace.hpp) · [Préparation isolée](scripts/guiers/8c-n/stage.mjs)

## 8. Oracles et qualification

À effort constant sur une cellule, $B(t)=B_0\exp(-\beta Et/A)$ et $C(t)=B_0-B(t)$. L’expression de C emploie aussi `expm1` pour les temps courts. Avec effort par morceaux, on propage le stock intervalle par intervalle. L’oracle 8C.1 réutilise l’uniformisation de Poisson, avec moyenne au plus un et une troncature à l’ordre 22. La positivité de chaque terme évite une annulation artificielle des stocks. Sur J, l’erreur relative des stocks représentables mesurés jusqu’à 30 j est au plus $6{,}58\times10^{-14}$. À 90 j J s’arrondit à zéro en binaire64. À $k=12,500$ j⁻¹ et $t=0{,}01$ j, l’oracle retrouve $2{,}0665682531351\times10^{-68}$ kg. Pour N4, l’exponentielle indépendante de la matrice de stock $2\times2$, calculée par ses deux modes propres, s’accorde avec l’uniformisation à $5{,}56\times10^{-19}$ kg au plus. Les captures de cette fixture se déduisent aussi du bilan. [Comparaison des références](build-graphe-8c-n/qualification/oracles.json)

| Fixture | QSS3 tracé avec contrôles historiques | P4 au réglage indiqué |
| --- | --- | --- |
| N0 · J | Rejet exact à 0,942907147 j. | 294 pas. Maximum de l’erreur divisée par sa tolérance 0,211. |
| N1 · décroissance positive | Termine à 0,5 j. Dépassement du seuil local de trajectoire. | 147 pas. Accord exponentiel. |
| N2 · vide et exploité | Exactement zéro. | Stock, débit et captures exactement nuls. |
| N3 · immersion prolongée | Rejet. Le stock passe aussi en négatif dans la trace prolongée. | 8 810 pas à 30 j, minimum de B $7{,}77\times10^{-158}$ kg. |
| N4 · réalimentation | Termine. Dépassement du seuil local de trajectoire. | Débit repris. À 0,04, rapport 1,601 et échec conservé. À 0,02, rapport 0,482 en 823 pas. |
| N5 · filets concurrents | Rejet. Les deux débits changent de signe. | Les deux cumuls augmentent dans les mêmes pas conservatifs. |
| N6 · diffusion et pêche | Termine. Dépassement du seuil local de trajectoire. | Flux entrants et sortants simultanés, même transfert aux deux signes. |
| N7 · effort autour du zéro | Rejet. La relève, le retrait et la nouvelle pose sont séparés de $10^{-8}$ j. | Opérations consommées et débits nuls après retrait pour le filet concerné. |
| N8 · réserve temporaire | Rejet numérique après réouverture. Le parcours réserve est aussi rejoué sur H. | Débit nul sur $[0{,}8,1{,}1[$ et réactivé à 1,1 j. Le maintien illégal de l’immersion est rejeté par le banc. |
| N9 · simultanéité | Publication de B, émissions des filets et diffusion à 0,8945304875462506 j, en huit micro-étapes. Rejet de la trajectoire sur l’horizon. | Les opérations coïncidentes partagent la date. Le test à quatre événements avec garde native reste ouvert. |
| N10 · valeurs extrêmes | Rejet du calcul avec petite surface, intensité forte et quantum $10^{-6}$. | 3 125 pas, zéro exact pour la capturabilité nulle et le filet inactif. |
| N11 · binaire64 | Dates à une et deux ULP autour de 0,5 j consommées. La fonction native replie une durée absorbée à une ULP à $2^{-9}$ j et reste immobile à $2^{53}$ j. | Les événements distincts sont traités à leurs dates et le solveur contrôle les durées qui n’avancent pas. |

Les fixtures N0 et N8 ont les mêmes valeurs P4 aux dates communes après densification de la grille. En natif, le cas historique S2 à 0,25 j et 0,1 j retrouve les mêmes champs aux dates communes, opérations incluses. Les tests d’observation native vérifient la fermeture. N10 et le test de date à $2^{53}$ sont des essais numériques. [Résultats N0–N11](build-graphe-8c-n/qualification/fixtures.json) · [Rejeu des grilles et cas historiques](build-graphe-8c-n/guiers/qualification.json)

## 9. Campagnes du lac et coûts

Les campagnes reprennent H, soit 449 populations et 679 interfaces, avec les aires, les conductances, les stocks initiaux et les longueurs de filet épinglés. La croissance est désactivée. Les sorties sans pêche, avec une pirogue, S0–S2, trois cycles et les réserves admissibles ont été rejouées. Les essais prolongés reprennent un cycle de 24 h d’immersion et un retour programmé chaque semaine, avec une seule pirogue. Les programmes à 7, 30, 60 et 90 jours contiennent respectivement 1, 5, 9 et 13 cycles. Les budgets du serveur et du runner sont appliqués, dont 8 Mio pour la réponse, un million de valeurs collectées et 500 000 pas natifs. [Campagne du lac](build-graphe-8c-n/lac/qualification.json) · [Réserves R0–R9](build-graphe-8c-n/reserves/qualification.json)

| Horizon (j) | Captures P0 / P4 (kg) | Pas P0 / P4 | Transitions / messages natifs P0 | Réponse HTTP |
| ---: | ---: | ---: | ---: | ---: |
| 7 | 0,489619 / 0,489607 | 8 860 / 10 379 | 42 666 / 20 287 | 0,50 Mo |
| 30 | 2,357338 / 2,357309 | 43 690 / 44 483 | 171 969 / 80 788 | 2,07 Mo |
| 60 | 4,149692 / 4,149653 | 94 563 / 88 964 | 366 528 / 171 753 | 3,95 Mo |
| 90 | 5,914897 / 5,914844 | 148 766 / 133 445 | 576 211 / 269 791 | 5,88 Mo |

À 90 j le moteur natif construit 7 412 modèles et 9 008 couplages. Il a pris environ 76 ms, dont 5,2 ms de collecte. L’appel Fastify local a pris environ 0,62 s. P4 a compté 544 millions d’évaluations de transferts dirigés ou de capture dans ses trois sous-étapes, environ 24,5 s de calcul avec vérifications, 9,3 ms de collecte et 77,7 Mo de tas Node mesuré en fin de calcul. Sa série sérialisée occupe 3,94 Mo. Les compteurs de pas, de transitions et de transferts décrivent des opérations différentes. La mémoire du runner a été échantillonnée pour les scénarios courts en working set, de 16,2 Mo pour la référence à 20,4 Mo pour S2. Les compteurs de garde et de changement de quantum sont à zéro pour P0/P4. [Mesures complètes](build-graphe-8c-n/lac/qualification.json) · [Mémoire native](build-graphe-8c-n/guiers/memory.json)

Les essais du lac à effort hebdomadaire respectent les tolérances 8C.1 aux dates collectées. À 90 j, l’erreur maximale de densité face à l’oracle vaut $1{,}72\times10^{-3}$ kg/km² pour P0 et $1{,}73\times10^{-7}$ kg/km² pour P4. Le minimum P4 sur les intervalles reste à 4,13839 kg/km². Le bilan global P0 à 90 j est à $9{,}10\times10^{-13}$ kg au plus. Le maximum P4 est $4{,}07\times10^{-9}$ kg globalement et $2{,}00\times10^{-10}$ kg par cellule. Le plus grand résidu local rapporté à l’échelle de la composante atteint $9{,}973\times10^{-12}$, proche du seuil $10^{-11}$. Les essais analytiques à l’épuisement portent sur les fixtures. Le programme hebdomadaire illustre ici un domaine d’effort limité.

## 10. Non-régression, décision et limites

- Diffusion pure 7C, **159 277 valeurs identiques**. Les empreintes de trace, 449 cellules et 679 interfaces sont retrouvées. Les trajectoires et configurations 8A et 8B concordent. Les 1 468 positions et 1 480 passages candidats restent ceux du référentiel. S0–S2 sont identiques aux témoins de 8C.1. [Égalité scientifique](build-graphe-8c-n/egalite-scientifique.json)
- Les deux exécutables natifs d’observation, les cinq suites moteur disponibles de la construction historique et les 22 tests des graphes génériques et 6D passent. Les contrats runner obtiennent 32/33, avec l’oracle historique à 7 valeurs contre 10. Fastify et les tests de processus passent 57/57 depuis le répertoire Web. [Moteur](build-graphe-8c-n/engine-relevant.log) · [Graphes](build-graphe-8c-n/graph-tests.log) · [Contrats](build-graphe-8c-n/runner-contract-web.log) · [API](build-graphe-8c-n/api-tests-web.log)
- Vitest réussit 724/724 et les 11 parcours Chrome Guiers passent, dont 8B-UI, 8B-SIG et 8B-R. Les 25 parcours historiques produisent 24 réussites et reproduisent l’écart Plotly de niveau 1, 0 point contre 201 attendus. Le rejeu SIG Python est bloqué au chargement de Shapely dans le runtime disponible. [Vitest](build-graphe-8c-n/vitest.log) · [Chrome Guiers](build-graphe-8c-n/chrome-final.log) · [Chrome historique](build-graphe-8c-n/chrome-historique.log) · [SIG Python](build-graphe-8c-n/sig-tests.log)

Le domaine retenu pour P4 est le banc externe N0–N11 aux pas documentés et les configurations précises du lac ci-dessus. La garde, la reprise et la confluence natives restent à spécifier et qualifier ensemble. Un quantum adaptatif relatif perd son quantum représentable sur l’essai à 90 j. Le coût et le résidu local de P4 à 90 j demandent une qualification supplémentaire pour des programmes plus denses ou un portage natif. L’API historique conserve le rejet de J, les résultats bruts et la restitution scientifique des petites valeurs. La feuille de route tient compte de la qualification partielle. [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)

## 11. Graphiques et commandes reproductibles

[Décroissance exacte](build-graphe-8c-n/graphiques/01-decroissance.png) · [Passage à zéro et détection](build-graphe-8c-n/graphiques/02-premier-franchissement.png) · [Erreurs près de zéro](build-graphe-8c-n/graphiques/03-erreurs.png) · [Quanta](build-graphe-8c-n/graphiques/04-quanta.png) · [Captures cumulées](build-graphe-8c-n/graphiques/05-captures.png) · [Bilans](build-graphe-8c-n/graphiques/06-bilans.png) · [Coûts](build-graphe-8c-n/graphiques/07-couts.png) · [Candidats P2–P3](build-graphe-8c-n/graphiques/08-candidats.png)

Depuis la racine avec MSVC x64 Release, Ninja, Node.js et les dépendances Web de la recette 8B-R.

```powershell
$out = 'build-graphe-8c-n'
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
$runner = 'build-graphe-8b-r/runner/irritator-runner.exe'
$probe = 'build-graphe-8b-r/runner/guiers-probe.exe'
$api = 'build-graphe-8b-r/api/apps/api/src/app.js'
& $tc cmake -S scripts/guiers/8c-n -B "$out/trace" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/trace" --parallel 2
node scripts/guiers/8c-n/verify.mjs $runner "$out/trace/guiers-8c-n-trace.exe" "$out/qualification" build-graphe-8c/fixtures/J-depletion.json
node scripts/guiers/8c-n/lake.mjs $runner $api "$out/lac"
node scripts/guiers/8c-n/plots.mjs "$out/qualification" "$out/graphiques"
node scripts/guiers/verify_experiment_7c.mjs $runner $probe $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
node scripts/guiers/verify_experiment_8a.mjs $runner $api "$out/replay-8a"
node scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
node scripts/guiers/verify_experiment_8c.mjs $runner "$out/fixtures-8c"
node scripts/guiers/verify_guiers_8c.mjs $runner $api "$out/guiers"
node scripts/guiers/verify_experiment_8b_r.mjs $runner $api "$out/reserves" build-graphe-8c/guiers
Copy-Item build-graphe-8b-r/verify-replay.mjs "$out/verify-replay.mjs"
node "$out/verify-replay.mjs"
```

Sans l’archive locale de J, la dernière option de `verify.mjs` peut être omise. Le banc utilise la copie versionnée de l’entrée et de la sortie de référence. Pour le navigateur, reprendre les variables de la recette 8B-R avec le témoin 7C et les séries S0–S2 de ce dossier. La construction Next.js réutilisée ici encode le port Fastify 3129. [Procédure Web 8B-R](GRAPHE_INCREMENT_8B_R_RESERVES.md#reproduction)
