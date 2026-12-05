# Critères préalables de qualification 10E.1

Référence `diffusion`, `89c4231fe30edb2d823f40126ef5cae66495d58c`. Les [critères 10D](CRITERES_10D.md) et [10E](CRITERES_10E.md) s’appliquent. Le périmètre reste une pirogue, deux zones, A, B et Base, M0–M2, P2, α = 0, horizons effectifs 1 et 2. Les tolérances sont de 10⁻⁷ kg et 10⁻⁷ FCFA. Identités, cardinalités, décisions, statuts et clés d’occasion sont comparés exactement.

| Phase | Preuve exigée |
| --- | --- |
| E1-A | AUT0–AUT10. Une décision native par occasion, avec compteur commun et trois MAE du même instantané. Au-dessous de deux observations, maintien du modèle courant. Ensuite, minimum global, maintien prioritaire du courant dans la bande inclusive, puis ordre M0, M1, M2. Comparer chaque verdict à `scores::challengers`. |
| AUT0–AUT4 | Zéro et une observation, cas synthétiques SEL3 et SEL4, égalité exacte. |
| AUT5–AUT7 | Écarts inférieur, égal et supérieur à 10⁻⁷ kg, deux challengers dans la bande, permutations des arrivées. |
| AUT8–AUT10 | Prévision manquante ou invalide, lecture concomitante à une clôture et lecture après publication, occurrences indépendantes. Tracer la barrière et vérifier le traitement des observations précédentes à date égale. |
| E1-B | Après E1-A, sélectionner une seule branche M0/M1/M2 et exécuter ses programmes avec le wrapper historique, avec état propre et transaction complète par occasion. Compter séparément les ressources réservées et les enfants exécutés. Vérifier les horizons, les statuts, les restrictions, le retour zéro, l’inadmissibilité, le repli unique pour un sac par enfant, les états des trois modèles et leur isolation des hypothèses. Reprendre SEL5 à données égales et comparer A–A–B–B en adaptatif et A–A–A–A en M0 fixe. |
| E1-C | Après qualification suffisante de E1-B, l’action issue des enfants doit agir sur l’environnement natif à deux zones, dont les captures alimentent le verdict suivant. La trace doit relier occasion, verdict, cohortes, action, capture et nouvelle observation. Les captures historiques servent de témoins externes. |
| H | Après preuve de la petite boucle, raccordement éventuellement limité à P2, α = 0 et trois occasions. Comparer à 10D et vérifier l’identité commune de la récupération et de la clôture économique. |

Plafonds inchangés de 64 sacs par enfant, 192 ou 576 sacs par cohorte selon l’horizon, 30 enfants et 1 920 sacs enfants au banc à quatre occasions, 21 enfants et 1 344 sacs enfants sur H, 500 000 sacs écologiques, 2 000 micro-pas par date, 30 secondes par lancement sur H et 1 Gio de mémoire résidente si mesurable.

Conserver les parcours du lac, les cartes d’atelier et les livrables natifs 10E. Vérifier séparément l’édition de définition et d’occurrence, l’instanciation et le rechargement. Distinguer les contrôles rejoués des preuves historiques. Les deux dépassements 10C et les quatre diagnostics API TS2379 restent documentés. Les critères restent fixes après les essais. Consigner les responsabilités résiduelles et les contre-exemples reproductibles avant de qualifier une phase partiellement réalisée ou bloquée.
