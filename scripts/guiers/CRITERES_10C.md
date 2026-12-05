# Critères préalables de qualification 10C

Référence `diffusion` à `097d7b9b181f3392770b6fa3740913603ddcbed3`. Les critères de [10B-P](CRITERES_10B_P.md) s’appliquent aux campagnes individuelles, y compris l’admissibilité exacte, le départage canonique et les tolérances de 10⁻⁷ kg et de 10⁻⁷ FCFA pour les quantités prospectives. Les comparaisons de témoins natifs conservent les dates et identités d’événements. Les écarts de trajectoire physique à l’oracle analytique gardent les seuils [8C.2](CRITERES_8C_2.md) de 0,01 kg pour les stocks et captures et de 0,001 kg/j pour les débits. Le bilan physique garde le seuil de 10⁻⁹ kg + 10⁻¹¹ × masse initiale.

## Causalité et budgets

- À une date commune, chaque compte lit son solde et sa propre représentation après ses confirmations antérieures nécessaires. Le dernier choix préparé libère toutes les publications de cette date. La trace doit montrer la lecture, la préparation de tous les choix, leur autorisation au pas suivant, puis les émissions et écritures des seuls cycles retenus, à la même date physique pour le départ. L’ordre des micro-pas des opérations internes indépendantes peut varier.
- Chaque candidat est identifié par compte, occasion, modèle et programme stable. Le numéro de scénario natif et l’ordre de sérialisation peuvent varier. Les instantanés de stock avant et après la cohorte doivent être égaux. Les émissions, trajectoires, transferts et écritures d’A*c doivent reproduire le programme statique constitué des cycles retenus.
- Une observation complète appartient au compte bénéficiaire. Vérifier que ses effets sur le stock synthétique sont limités à ce compte. Une capture nulle clôturée reste une observation. Une annulation, un repli technique ou un cycle encore ouvert ne déclenche aucune correction.
- Maximum de deux acteurs et trois occasions par acteur. Maximum de 64 sacs par enfant et de 192 ou 576 sacs par cohorte. Avec deux acteurs, maximum de 18 enfants et 1 152 sacs à une même date, et maximum de 42 enfants et 2 688 sacs sur une exécution à horizons 2, 2 et 1. Les plafonds parents restent de 2 000 micro-pas à une date et 500 000 sacs écologiques. Pour le pilote H en Release, retenir un plafond de 30 s par exécution et de 1 Gio de mémoire résidente si mesurable. Archiver les mesures avec le contexte et distinguer les plafonds des observations.

## Ordre des essais

| Cas | Critère de passage |
| --- | --- |
| COL1 | Vérifier avec un puis deux filets la trajectoire exponentielle à croissance et diffusion nulles. Calculer chaque k à partir de la géométrie native. Contrôler séparément conservation, capture totale, symétrie, dates et bénéficiaires. |
| COL3 | Les deux acteurs exploitent une population commune. Les témoins gardent le programme, les dates, la géométrie et l’état initial de l’acteur évalué. Mesurer pour chacun la différence entre capture en présence de l’autre et capture isolée. |
| COL4 | Entre deux lectures du compte 2, un retour complet du compte 1 modifie sa seule représentation. Vérifier le prélèvement physique et la séparation des bilans. |
| COL7 | À date commune, vérifier la préparation collective et l’activation, y compris quand le compte 1 arrive par son calendrier chaîné et le compte 2 à sa première occasion. |
| COL8 | Permuter comptes, pirogues et candidats. Comparer les verdicts et résultats par identifiant stable. Comparer les séries physiques et les écritures à leurs dates, en normalisant leurs index natifs. |
| COL0 | Une pirogue 10C reproduit sa configuration 10B-P, sur les champs historiques hors mesures d’exécution. |
| COL2 | Sans cellule commune ni arête de diffusion, chacun retrouve ses captures et son bilan du témoin isolé. |
| COL5–COL6 | À physique égale, vérifier les entrées et les scores des deux acteurs avec des connaissances différentes, puis avec les mêmes connaissances et M1/M2. Vérifier P2 et P3 et les surcharges d’état sur les fixtures. |
| COL9 | Vérifier séparément les corrections avec deux captures différentes. Comparer les décisions suivantes pour des entrées initiales appariées avec α nul et α positif. |
| COL10 | Vérifier un seuil inclusif, un refus financier et un refus institutionnel. Prouver l’absence d’émission et d’écriture sur les activités refusées. |
| COL11 | Limiter à un sac les enfants d’un compte. Vérifier les statuts natifs et la préservation du verdict, de la représentation et des observations de l’autre compte. Distinguer le repli d’un candidat d’une erreur d’exécution parente. |
| COL12 | Couper une sortie avant son retour complet. Vérifier la conservation physique et l’absence de mise à jour du stock courant. |
| COL13 | Rejouer une entrée identique. Comparer les champs scientifiques indépendamment des temps de mesure. |

Après COL1, COL3 et COL4, qualifier COL7 et COL8 avant toute campagne H simultanée. Sur H, garder les paramètres physiques de 10B-P et comparer les séries A à E sous P2, programmes mixtes et horizon demandé de deux cycles. Jouer les calendriers décalés avant les calendriers simultanés. Construire des témoins statiques de chaque suite exécutée et des programmes isolés de chaque acteur aux mêmes dates. Le passage éventuel à P3 dépend du budget constaté sous P2.
