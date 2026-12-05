# Critères préalables de qualification 10D

Référence `diffusion` à `4ecfd22dde0b0faf89ca71915ea89996e97d528d`. Les critères de [10B-P](CRITERES_10B_P.md), [10C](CRITERES_10C.md) et [8C.2](CRITERES_8C_2.md) restent applicables. Les comparaisons prospectives utilisent 10⁻⁷ kg et 10⁻⁷ FCFA. Les verdicts d’admissibilité et leur ordre canonique restent exacts. Les essais physiques conservent les seuils historiques.

## Politique et admission

- Le compte ouvre une bibliothèque M0, M1, M2 avec les mêmes estimations initiales déclarées et α = 0. L’ordre canonique est M0, M1, M2. Les mémoires de zone suivent des identifiants stables.
- Une ligne commune a une identité d’occasion, une zone, les mêmes trajets et engins, une date et un micro-pas de prévision et une observation native du cycle achevé. La valeur effectivement récupérée vaut éventuellement zéro. Les trois valeurs prévues sont conservées avant le départ. Une ligne qui manque d’une prévision finie et non négative est exclue en entier des scores.
- Après deux lignes communes, la moyenne des erreurs absolues donne le score en kg. À chaque décision, déterminer le minimum global. Garder le modèle courant si son score est à 10⁻⁷ kg ou moins du minimum. Sinon, prendre le premier modèle canonique à 10⁻⁷ kg ou moins du minimum. Le seuil de deux observations est une garde expérimentale.
- Base valide permet à M2 d’appliquer son échange à la prochaine lecture, sans capture, score ni écriture. Une sortie clôturée entraîne le prélèvement interne dans M1 et M2, même si la ligne de score est écartée. Une sortie ouverte suspend ces prélèvements. Un repli technique conserve la trace des échecs, n’ajoute aucun score et suspend le prélèvement et l’échange de l’occasion, selon 10B-P. Une défaillance du protocole parent reste une erreur d’exécution.
- Comparer les décisions par occasion. Vérifier la causalité par dates et micro-pas, l’identité du cycle, les instantanés de la bibliothèque autour des candidats et l’égalité des émissions, transferts, séries physiques et écritures avec le témoin statique lorsque disponible.

## Bancs et plafonds

| Cas | Critère |
| --- | --- |
| SEL0 | Rejouer les parcours fixes et les preuves historiques hors temps d’exécution. |
| SEL1–SEL2 | Avec Q(A) = 8 kg, Q(B) = 6 kg, η(A) = 0,8, η(B) = 0,2 et γ = 0,25, retrouver 8/8/8 à la première sortie A et 8/1,6/7,2 à la lecture suivante. Une première observation commune conserve le modèle initial. |
| SEL3–SEL4 | Injecter uniquement dans le banc de sélection synthétique les retours appariés 8/1,6 et 8/7,2 kg. Exiger M1 et M2 respectivement, avec des MAE de 3,2/0/2,8 et 0,4/2,8/0 kg. |
| SEL5, SEL7, SEL9 | Autoriser seulement A lors des deux premières occasions d’un banc à quatre occasions. Sur les deux dernières, ouvrir A et B. Partir de M0 et chercher un vrai changement de zone contre M0 fixe après deux retours natifs. Prouver la continuité de M1 et M2 et que les prévisions ont précédé les départs. |
| SEL6, SEL8 | Vérifier Base valide et échange. Tester la priorité du modèle courant, puis l’ordre canonique avec deux modèles strictement meilleurs. |
| SEL10–SEL11 | Comparer les instantanés autour de chaque cohorte. Distinguer une capture nulle clôturée, une sortie ouverte et un repli avec budget enfant forcé à un sac. |
| SEL12 | Phase d’assimilation conditionnelle, après qualification de α = 0. |
| SEL13 | Vérifier la reproduction hors temps d’exécution et confronter les états, scores, prévisions et choix prospectifs à des calculs indépendants. |

Le plafond reste de 64 sacs par enfant, de 192 ou 576 par cohorte selon l’horizon, de 500 000 sacs écologiques et de 2 000 micro-pas à une date. Le banc à quatre occasions est limité à 30 enfants et 1 920 sacs enfants. Sur H, conserver trois occasions et au plus 21 enfants et 1 344 sacs enfants. Chaque expérience H (témoin compris) dispose de 30 secondes murales par lancement et de 1 Gio de mémoire résidente si mesurable. Les témoins statiques de suites exécutées sont plafonnés à quatre lancements sur H, avec mutualisation si les routes coïncident. Les neuf témoins ANT3 existants servent quand les requêtes physiques appariées concordent. Le banc peut rejouer ces neuf programmes pour vérifier cette concordance, sans retour vers le décideur.

L’ordre de passage est SEL1–SEL3, puis SEL5, SEL7 et SEL9 avant H. Sur H, P2 à α = 0 compare M0 fixe, M1 persistant fixe, M2 persistant fixe et la sélection initialisée en M0. Le classement des prévisions porte sur la seule trajectoire commune de l’adaptatif. Les comptes, captures, décisions et changements des quatre politiques sont comparés en boucle fermée. Un résultat sans changement ou sans amélioration reste recevable. P3 dépend du budget et les campagnes collectives H restent suspendues.
