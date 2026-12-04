# Critères préalables de qualification 9B.3

L’unité de mémoire est le couple compte et zone stable. Le programme conserve le même filet, les mêmes conditions de capturabilité et les mêmes intervalles d’immersion entre pose, relèves et retrait pour ce couple. Les dates de décision d’un compte sont séparées des fins possibles du cycle précédent. Les plafonds 9B.2 restent applicables.

| Cas | Résultat attendu |
| --- | --- |
| MEM0 | Les quatre politiques fixes reproduisent les décisions et trajectoires 9B.2. |
| MEM1 | 12 kg, retour de 4 kg, α = 0,5, estimation de 8 kg. |
| MEM2 | 12 kg, retours de 4 et 10 kg dans la même zone, estimations de 8 et 9 kg. |
| MEM3 | 10 kg, retour valide sans poisson, estimation de 5 kg et un cycle observé. |
| MEM4 | Refus ou maintien à la base, aucune observation et aucune écriture physique ou économique de la branche annulée. |
| MEM5 | À α = 0 l’estimation conserve sa valeur et à α = 1 elle prend exactement la valeur observée. Les observations sont comptées dans les deux cas. |
| MEM6 | A est mise à jour et B conserve sa valeur initiale et un compteur nul. |
| MEM7 | Deux comptes de la même zone gardent des états indépendants. |
| MEM8 | P2 choisit A à 12 kg devant B à 9 kg, puis B après un retour de 4 kg en A. Le solde permet les deux parcours. |
| MEM9 | P3 utilise le gain recalculé avec la part vendue, le prix et les coûts. Une prévision dégradée peut faire rester à la base. |
| MEM10 | Plusieurs relèves et le retrait cumulent leurs transferts dans une observation unique après le retour final. |
| MEM11 | La lecture native précède le choix, le retour et l’écriture. La lecture suivante voit l’écriture et la trésorerie clôturée. |
| MEM12 | Une fermeture empêche les observations dans la zone concernée et la réouverture conserve la mémoire. |
| MEM13 | Une sortie en cours, même si une relève a déjà été ramenée, conserve son état de mémoire jusqu’au retour final. |
| MEM14 | Une différence d’effort au sein d’une mémoire entraîne un rejet explicite. |

L’oracle indépendant détermine la décision avec les stocks de mémoire déclarés puis avec les seuls transferts antérieurs du cycle sélectionné. Il utilise les dates de débarquement et reproduit la mise à jour après le dernier retour. Il vérifie les dépenses, les inventaires, les soldes et les branches annulées selon les critères 9B.2. Les comparaisons de bilans utilisent 10⁻⁷ kg et 10⁻⁷ FCFA. Les comparateurs financiers et les départages natifs restent exacts. Les calculs de moyenne et les graphiques excluent les cycles refusés ou incomplets.

Sur H sans croissance, comparer les quatre combinaisons P2/P3 et fixe/adaptatif à paramètres appariés. Comparer aussi α = 0 et α = 1, un solde suffisant et un solde contraint, ainsi que deux comptes hétérogènes, dans les limites historiques. Rejouer les références 9A, 9A-N, 9B.1, 9B.2 et les archives avec croissance.
