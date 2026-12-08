# Limites, hypothèses et restauration

## Interprétation

Les quantités initiales, la capacité surfacique, les coefficients de croissance et de diffusion ainsi que les montants en FCFA sont des hypothèses expérimentales. La diffusion approxime des échanges entre cellules voisines. Elle ne décrit pas les migrations comportementales. La maille de 50 mm est enregistrée comme caractéristique du filet. La capturabilité employée dans la dynamique est un paramètre séparé, en km/j.

Les polygones et les ports de l’atelier restent expérimentaux. Le catalogue nautique établit la faisabilité sur le graphe HydroLAKES. La navigabilité locale, la présence de typhas et la validation des accès réels demandent des observations de terrain. Dans D01–D03, A et B sont des ensembles fixes disjoints de cellules H-1000, matérialisés par les GeoJSON fournis. Les quantités correspondent à la somme des biomasses entières des cellules, avec affectation par proximité du centre et priorité à A en cas de recouvrement.

## Limites numériques et sensibilité à la grille

L04 emploie 0,005 km²/j à quantum 0,001 kg/km², avec les mêmes 74 cellules et les mêmes 10 000 kg initiaux que L03. À 0,05 km²/j, le témoin identique a produit une densité négative vers J5,62. La demande exacte et le diagnostic figurent dans les preuves. Les essais à 0,02 et 0,01 km²/j ont également échoué au quantum de référence. Les captures du correctif 05 pour les mêmes itinéraires passent de 1 128,54 kg sur H-1000 à 827,85 kg sur H-500, soit −26,64 %. L01 et L05 qualifient le cas homogène analytique sur deux grilles.

## Budgets et domaine expérimental

La planification adaptative borne les combinaisons, les placements et les chemins de détour. Une pirogue empêchée a un diagnostic physique ou réglementaire. Une recherche interrompue indique un budget atteint. En H-1000, P10 qualifie 20 pirogues pendant 100 jours à 48 heures d’intervalle. P11 qualifie 40 pirogues pendant 120 jours à cinq jours d’intervalle. Le profil Windows dispose de 100 millions de pas physiques et de 180 secondes par calcul. Les demandes, ressources disponibles et refus chiffrés sont détaillés dans le rapport.

## Interactif

I01 et I02 contiennent une archive portable et un journal de décisions. La réouverture permet la consultation et le rejeu du journal au moyen du runner. La continuation en processus vivant s’effectue dans une nouvelle session par **Rejouer depuis l’observation**. Le passage par **Revenus** conserve la session. Le tableau de comptes est alimenté par un résultat de campagne. Pour discuter des comptes à la date de décision, utiliser D01 et sélectionner J14. Les réserves géométriques déclenchent un refus en mode interactif. Les interventions par population sont une capacité distincte du protocole. I03 utilise une campagne à fermeture temporaire.

## Autre poste

Utiliser le dépôt et le runner qualifiés, le profil de lancement Mbane et les référentiels H. Placer le dossier H-500 livré sous `build-atelier-11h/referentiels/H-500` ou placer son répertoire parent dans `GUIERS_REFERENTIALS_DIR` avant le démarrage. H-1000 et HydroLAKES sont servis par les actifs de la branche. Placer `01_SCENARIOS` sous `KIT_ATELIER_MBANE` ou donner son chemin absolu à `GUIERS_MBANE_WORKSHOP_LIBRARY`. Les fichiers peuvent aussi être importés un à un depuis l’interface. En cas d’absence du runner qualifié, le construire avec les dépendances et les paramètres précisés dans les rapports 02 et 05. Comparer ensuite les versions du protocole et les empreintes natives.
