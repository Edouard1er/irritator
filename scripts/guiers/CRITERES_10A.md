# Critères préalables de qualification 10A

La référence est `aee9caf862746c866a8c6fcfa74825ca2a7767bb` sur `diffusion`. Les tolérances de 9B.4 s’appliquent à chaque cycle et à chaque agrégat (10⁻⁷ kg et 10⁻⁷ FCFA). Les seuils financiers et les départages s’appliquent par comparaison exacte. L’horloge interne compte un ou deux cycles. Sur l’horloge physique, la lecture du compte et des estimations précède la demande, puis viennent l’initialisation, l’exécution, la clôture et l’unique publication de la décision. Seule la première action est publiée. Un nouveau rendez-vous réévalue les programmes avec le compte clôturé et la mémoire disponible.

## Représentations et décision

- M0 relit une estimation de capture constante par zone. L’oracle donne `Q` à chaque exploitation.
- M1 conserve `S₀ = Q / η` avec les fractions historiques. Après `n` exploitations de la même zone, l’oracle donne `S₀(1 − η)ⁿ`. Au premier passage, la capture vaut `Q` à l’arrondi près. Dans le profil explicite 10A, à horizon effectif 1, le départage utilise la valeur commune `Q` et les coûts du cycle. Cela rend le verdict invariant au produit flottant `(Q / η) × η`. Les captures et les comptes prospectifs natifs restent disponibles pour le contrôle de l’oracle. Le profil implicite 9B.4 garde ses comparaisons d’origine.
- Le profil répété garde A–A, B–B, Base–Base, ainsi que ses départages historiques. Le profil mixte à deux cycles parcourt A–A, A–B, A–Base, B–A, B–B, B–Base, Base–A, Base–B, Base–Base pour départager des scores égaux. A et B se rapportent aux zones du rendez-vous de décision. Chaque zone est ensuite suivie par son identifiant stable. À horizon effectif 1, les deux profils évaluent A, B et Base.
- P2 maximise les kg cumulés parmi les programmes admissibles et favorise un premier départ admissible à égalité nulle selon l’ordre prévu. P3 maximise le gain cumulé et privilégie Base–Base à gain nul. Une recette de cycle augmente le solde disponible au cycle suivant. Le maintien à la base ne produit ni capture ni dépense. Les limites de trésorerie, les restrictions et la disponibilité sont vérifiées à leur propre date.
- Par défaut le plafond est de 64 sacs par candidat. À deux cycles le profil mixte dispose de 576 sacs par campagne contre 192 pour le profil répété. Les campagnes à horizon effectif 1 gardent 192 sacs. Le plafond effectif est le nombre de candidats multiplié par le plafond individuel, y compris dans les fixtures à budget réduit. Un échec individuel entraîne un repli à Base avec diagnostic, sans activité physique déclenchée.

## Banc et comparaisons

| Cas | Contrôle |
| --- | --- |
| T0 | Comparer les exports 9B.2, 9B.3 et 9B.4 à leurs sorties de référence, hors durées. |
| T1 | Mêmes captures à un cycle et mêmes verdicts P2/P3, y compris au dernier rendez-vous et pour des estimations égales. |
| T2 | ANT3. M0 donne 16 et 12 kg et choisit A. M1 donne 9,6 et 10,8 kg et choisit B pour P2 et P3 à coût égal. |
| T3 | M1 donne 9,6, 14, 8, 14, 10,8, 6, 8, 6 et 0 kg dans l’ordre mixte. Vérifier aussi M0 et la correspondance des zones après permutation des étiquettes. |
| T4 | Fermer une zone à chacune des deux dates et comparer les verdicts par cycle. |
| T5 | Tester l’insuffisance au second cycle et la couverture des dépenses par la première vente. |
| T6 | Permuter les candidats et comparer les trajectoires par suite de zones stables. |
| T7 | Vérifier la révision par la quantité réellement débarquée et son utilisation à l’opportunité suivante. |
| T8 | Comparer émissions, captures, stocks et écritures à un témoin statique limité aux actions réalisées. |
| T9 | Réduire à un sac par enfant. Vérifier statuts, plafond et repli sans départ ni écritures. |

Sur H, utiliser les entrées 9B.3 `1-suffisant` et les η de 9B.4. Faire varier un seul facteur par paire dans chacun des modes fixe et adaptatif, pour P2 puis P3. La série A compare M0 et M1 à deux cycles répétés. La série B compare les horizons 1 et 2 à modèle constant, pour M0 et M1 avec programmes répétés. La série C compare répétés et mixtes pour M0 et M1 à deux cycles. Garder un témoin sans prospective par mode et par politique. Les entrées, tarifs et paramètres sont fixés par cette recette. Une décision identique constitue un résultat. Le premier palier porte sur une pirogue et trois opportunités.

Le rejeu à deux pirogues utilise la paire P2 adaptative M1 de la série C et l’entrée 9B.3 `2-suffisant`. Il est activé après qualification des trois sorties de la pirogue du cas P2 adaptatif mixte et vérification de ses plafonds. Il sert à vérifier la séparation des comptes et le budget avec deux pirogues.

Le contrefactuel utilise la fixture ANT3 à deux opportunités et la capture totale de P2. Chaque suite admissible est exécutée sans réoptimisation par un processus natif indépendant reconstruit depuis la même requête initiale. Le regret utilise le meilleur résultat de référence à deux cycles et le programme sélectionné à la première opportunité. Les données de ces témoins servent à l’évaluation externe.

Les verdicts distinguent exécution interne, exactitude face à l’oracle, erreur face à A*c, effet sur le premier choix et conséquences physiques et économiques. L’erreur signée vaut « ramené − anticipé » pour le premier cycle sélectionné et clôturé. Conserver son absolu et le nombre de cycles observés. Pour les comparaisons de trajectoires complètes, utiliser les exécutions statiques appariées. Relever construction, initialisation, modèles, candidats, sacs, agrégation, sélection, collecte et mémoire. Les limites physiques des vérifications 9B.2–9B.4 et les 24 archives avec croissance restent les références.
