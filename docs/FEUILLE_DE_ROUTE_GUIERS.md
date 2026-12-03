# Feuille de route du lac de Guiers

Le [plan expérimental](PLAN_EXPERIMENTAL.md) et la [matrice de capitalisation viabFishSng](MATRICE_CAPITALISATION_VIABFISHSNG.md) fixent les règles de comparaison scientifique. Ce document suit les prochains travaux sur le parcours natif.

| Incrément | Travaux à qualifier |
| --- | --- |
| **8B-UI** | Accepté. Palette rouge de densité, pleins écrans carte et espace, mode atelier et formatage des mesures. [Recette 8B-UI](../GRAPHE_INCREMENT_8B_UI.md) |
| **8B-R** | Réserves permanentes et temporaires livrées pour les programmes préétablis. Contrôle des opérations, immersions et passages selon les politiques A et B. Observation aux bornes et maintien du bilan natif. Le routage temporel exhaustif et les fermetures imprévues demandent une qualification distincte. [Recette 8B-R](../GRAPHE_INCREMENT_8B_R_RESERVES.md) |
| **8B-SIG** | Import H+ et couches indépendantes livrés sur le parcours natif. Audit des sources réelles reproduit localement et qualification fonctionnelle sur données synthétiques. Les droits d’usage des couches réelles restent à établir. [Recette 8B-SIG](../GRAPHE_INCREMENT_8B_SIG.md) |
| **8C.2** | Qualifier le transfert natif des captures des filets vers les pêcheurs lors d’une relève ou d’un retrait, avec inventaires et bilan de trois stocks. |
| **8C-N.1** | Diagnostic et étude numérique acceptés. Le jet de densité et le débit de capture de J deviennent négatifs avant l’échéance QSS3. Les quanta fixes plus fins retardent la violation. Le solveur externe a été qualifié sur les fixtures aux pas documentés et sur les programmes hebdomadaires testés jusqu’à 90 jours. [Rapport 8C-N.1](../GRAPHE_INCREMENT_8C_N_POSITIVITE.md) |
| **8C-N.2** | Preuve native expérimentale SSPRK(3,3) acceptée sur le domaine qualifié. J à 65 jours échoue au bilan propre dans les sous-normaux. À Courant 0,02, certains pas raffinés échouent au bilan sur H et le coordinateur atteint sa limite à 83,7608 jours sur le témoin de 90 jours. [Rapport 8C-N.2](../GRAPHE_INCREMENT_8C_N2_NATIF.md) |
| **Intégration durable SSPRK** | Ouverte et soumise à revue. Le prototype reste isolé. |
| **Correction générale de QSS3** | Ouverte. Le diagnostic J et les limites de positivité du moteur historique restent applicables. |
| **8C-R** | Chantier d’expérimentation des interactions entre réserves, réduction et redistribution de l’effort, captures et diffusion. [Critères 8C-R](../scripts/guiers/CRITERES_8C_R.md) |
| **7D** | Réintégrer la croissance logistique après les travaux de pêche et la revue du candidat QSS-7. |
| **8D** | Étudier les effets du Typha sur la navigation, la pêche et les habitats après qualification des données et des hypothèses. |
| **9** | Comportements décisionnels et dynamiques socio-économiques. |
| **10** | Modélisation réflexive T*. |

Le témoin J conserve le rejet `NUMERICAL_DOMAIN` du runner de référence et la trace instrumentée date séparément le premier franchissement et sa détection. [Témoin 8C.1](../build-graphe-8c/fixtures/J-depletion.json) · [Diagnostic 8C-N](../build-graphe-8c-n/qualification/N0-diagnostic.json)

## Améliorations futures des réserves

- Sélection groupée des cellules à partir d’une forme éditable, avec bilan de surface.
- Routage temporel plus complet, avec prise en compte du calendrier et des attentes admissibles dans la recherche.
- Traitement natif des fermetures imprévues, avec états transitoires et qualification de la simultanéité.

[Audit SIG initial](SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md) · [SIG V2 et droits d’usage](SIG_HYBRIDE_GUIERS_V2.md)
