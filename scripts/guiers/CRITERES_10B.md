# Critères préalables de qualification 10B

Référence `diffusion` à `4abfc35c44e8144182e2c33eab4d793d7e38daba`. Les tolérances 10A de 10⁻⁷ kg et 10⁻⁷ FCFA s’appliquent par cycle et aux agrégats. L’admissibilité financière et le départage conservent les comparaisons exactes et l’ordre historique. À horizon effectif 1, le profil explicite emploie l’estimation Q pour le score exact et conserve les observations natives. Les plafonds sont de 64 sacs par enfant, 192 pour trois candidats et 576 pour neuf. Un essai à plafond réduit doit documenter le statut de chaque enfant et le repli à Base.

M2 initialise chaque candidat avec Q/η dans chaque zone et prélève ηS dans la seule zone exploitée. Après le premier prélèvement, l’échange signé entre A et B vaut γ(B − A) avec γ dans [0, 0,5]. L’hypothèse est celle de deux compartiments de capacité effective comparable. La redistribution intervient une fois entre deux occasions prospectives, y compris après Base. La référence expérimentale est γ = 0,25. Les analyses de sensibilité sont fixées à 0, 0,1, 0,25 et 0,5. Chaque décision initialise à nouveau l’ensemble des enfants à partir des estimations disponibles. Le coefficient a une provenance expérimentale et reste fixe dans chaque essai.

| Cas | Critère |
| --- | --- |
| RED1 | Identité M2 à γ = 0 et M1 par candidat, cycle, compte et verdict. |
| RED2 | Base conserve la capture et les dépenses à zéro. Les stocks 10 et 30 deviennent 15 et 25 kg. |
| RED3 | Après A, la capture vaut 8 kg, les stocks valent 2 et 30 kg, l’échange vaut +7 kg vers A et les stocks suivants valent 9 et 23 kg. |
| RED4 | Dans l’ordre A–A, A–B, A–Base, B–A, B–B, B–Base, Base–A, Base–B, Base–Base, les captures valent 15,2, 12,6, 8, 16,8, 10,1, 6, 12, 5 et 0 kg. P2 retient B–A en mixte et A–A en répété. |
| RED5–RED6 | Échange nul pour stocks égaux, égalisation à 0,5, non-négativité avec un compartiment vide, inversion du flux sous permutation, indépendance de l’ordre de construction des candidats et des étiquettes de zones. |
| RED7 | Identité des verdicts P2/P3 à horizon effectif 1, y compris pour estimations égales, et concordance des captures à 10⁻⁷ kg. |
| RED8 | Restrictions et trésorerie vérifiées à chaque date. Tester l’insuffisance à chaque étape et le financement du second cycle par la première vente. |
| RED9 | L’apprentissage utilise le poids effectivement ramené après clôture, et Base garde les mémoires et leurs compteurs. |
| RED10 | Isolation, contrôle de la complétude des sacs et repli à Base sans effets physiques en cas d’échec. |
| RED0 | Rejouer les références 9B.2, 9B.3, 9B.4 (33, 36, 20 exports) et 10A. Vérifier les 24 archives avec croissance et la compilation stricte. |

L’oracle de stocks et captures utilise les équations indépendamment du prototype DEVS. Il vérifie la masse avant et après l’échange et la masse totale des stocks restants et captures cumulées. L’ordre causal et l’identité des événements sont contrôlés dans le parent. L’ordre des sacs enfants est qualifié à partir des dépendances des atomes et des sacs observés. Pour chaque trajectoire choisie, les émissions, stocks, transferts et écritures de A*c concordent avec un témoin statique limité aux actions exécutées.

Après RED1 à RED4, utiliser les neuf témoins ANT3 à état initial commun. Vérifier les entrées, sorties physiques et provenance avant réutilisation. Comparer les trois modèles sur les mêmes programmes admissibles, en mixte et en répété. Rapporter erreurs par cycle et agrégées, classement et regret sur le programme initial. Le regret relatif est le regret divisé par la meilleure capture physique, si celle-ci est positive. Mesurer séparément la capture réalisée par la politique à horizon glissant. Les groupes d’égalité et inversions descriptifs de la sensibilité emploient 10⁻⁷ kg. Les verdicts gardent les scores exacts.

Sur H, reprendre les requêtes 10A à une pirogue, trois occasions, 220 000 FCFA, écologie sans croissance, mêmes itinéraires, tarifs et estimations initiales. Comparer M1 et M2 à γ = 0,25, horizon demandé 2, programmes mixtes, modes fixe et adaptatif, avec P2 puis P3 après qualification de P2. Conserver les décisions identiques observées. Comparer les erreurs de cycle appariées quand les actions et leur historique physique coïncident. Rapporter séparément les observations issues de choix différents, les changements dus à l’horizon effectif et les réinitialisations. Mesurer les modèles enfants, sacs, temps d’initialisation, d’exécution et d’agrégation, et le pic résident du processus natif.
