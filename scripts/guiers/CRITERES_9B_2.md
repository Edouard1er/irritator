# Critères préalables de qualification 9B.2

## Domaine et décisions

Le banc propose deux cycles autonomes A et B par opportunité et une option de rester à la base. Un cycle réunit la pose, les relèves éventuelles et le retrait, avec retour à la base après chaque trajet. Deux opportunités successives d’un compte sont séparées par la dernière fin possible de la première. Les alternatives emploient des géométries de filet distinctes dans le couplé. La disponibilité du matériel et l’autorisation sont déclarées à la préparation.

La trésorerie est lue à la date de décision après la fermeture effective du cycle précédent. Pour chaque candidat, le seuil de 9B.1 est inclusif et exact en binary64. Le seuil est le coût estimé augmenté de la réserve si elle est configurée. P0 prend la zone habituelle si elle est admissible, P1 minimise les kilomètres, P2 maximise les kg espérés, P3 maximise le gain attendu en incluant rester à la base avec un gain nul. En cas d’égalité exacte, l’ordre est rester à la base pour P3, puis A, puis B. Les estimations déclarées et la fraction vendue alimentent le calcul du gain attendu.

| Cas | Verdict ou invariant attendu |
| --- | --- |
| Deux zones admissibles, A proche et peu productive, B éloignée et plus productive mais moins rentable, habitude B | P0 B, P1 A, P2 B, P3 A |
| Zone B interdite | P0 reste si B est habituelle, P2 choisit A |
| B hors budget, A exactement finançable | P2 choisit A. Au flottant immédiatement inférieur au seuil de A, aucun départ |
| Disponibilité de la pirogue ou des engins insuffisante | Le candidat concerné est écarté |
| Équivalence de deux alternatives | P1, P2 et P3 sélectionnent A lorsque A et B sont à égalité et que le gain P3 est strictement positif |
| Deux gains attendus nuls ou négatifs | P3 reste même si les cycles sont finançables |
| Prélèvement réel différent de l’estimation | La décision suit l’estimation configurée. Le compte valorise le poids effectivement ramené et vendu |
| Opportunités successives | La décision suivante utilise le solde effectivement clôturé, que le premier cycle ait choisi A, B ou aucun départ |
| Pêcheurs hétérogènes | Chaque compte garde son argent, ses estimations et sa propre règle |
| Programme structurellement incomplet | Rejet avant simulation |

## Vérifications

Un oracle indépendant calcule les dépenses et gains attendus à partir des trajets et des paramètres déclarés. Il recalcule les comptes à partir des trajets et transferts réalisés ou d’un témoin apparié des seules activités sélectionnées. Il ne lit aucune capture future pour prendre une décision. Une décision est publiée par opportunité. Les résolutions annulées sont exhaustives. Les branches annulées ne publient ni trajet, ni opération de filet, ni transfert, ni écriture.

Vérifier les inventaires, les recettes et dépenses, la clôture du compte et le bilan étendu de masse. Tolérances de contrôle de 10⁻⁷ kg et 10⁻⁷ FCFA, avec le seuil financier et les départages comparés sans tolérance. Comparer la physique à un programme statique de témoin sur les mêmes cellules, interfaces et géométries de filet, aux mêmes dates nominales.

Sur H sans croissance, apparier les quatre politiques pour une pirogue, puis deux et cinq si les budgets tiennent. Mesurer construction, initialisation, exécution, collecte, modèles, couplages et micro-pas. Conserver le budget historique de 500 000 pas écologiques, 2 000 micro-pas par date et un million de valeurs observées. Rejouer les qualifications 9A, 9A-N et 9B.1 avec leurs critères et budgets.
