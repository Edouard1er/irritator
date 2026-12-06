# Critères de recette 10F-R

Référence scientifique et logicielle `fe0e3dfae504ec4f9f829f416d53acbab7a68954`. Le commit `5a16a8f8` ajoute l’archive d’audit. Les [critères 10F](CRITERES_10F.md) et les critères historiques qu’ils citent restent applicables. Les niveaux 1 et 2 sont soumis aux seules non-régressions. Les données H des démonstrations sont synthétiques.

| Lot | Recette déclarée avant correction |
| --- | --- |
| A | Rejouer les deux tests officiels 9A sur Chrome. Conserver les assertions physiques et économiques, les imports et le blocage réseau. Pour le graphe et l’atelier, attendre un état visible puis vérifier la requête et la réponse. Émettre les fichiers de l’API avec le tsconfig strict. Construire le frontend de production et exécuter Vitest sur Node 24. |
| B | C décalé (requête de l’atelier) et E simultané à α = 0 et à α = 0,5. Cinq processus indépendants par entrée et par binaire Release, mêmes entrées, séquentiels, limites de diagnostic distinguées du budget moteur. Conserver chaque dépassement et mesurer min/médiane/max, phases, mémoire et activité. Le direct collectif exige que chacun des cinq temps moteur soit strictement inférieur à 30 000 ms, une concordance scientifique et plusieurs HTTP 200 dans Chrome. La médiane sous 10 s est indicative. |
| B, H | Comparer exactement identités, événements, dates, décisions, modèles, observations, écritures et configurations. Appliquer les seuils historiques aux grandeurs continues. Conserver explicitement les durées dans les valeurs brutes et les ôter uniquement de la comparaison des résultats. Vérifier les huit paramètres distincts en aller-retour, l’indépendance des occurrences et B-ARC. |
| C | Deux consultations consécutives préservent les octets des références. Vérifier l’intégrité au format historique, le refus de contenu modifié, les 24 paquets de croissance, le collectif, l’import et l’export. Une régénération explicite se fait dans un dossier dédié et ses écarts sont tracés. |
| D | Conserver les attentes 10 et 14 des oracles. Comparer le calendrier, les événements et la collecte avant toute modification du moteur ou d’une attente. Rejouer les deux tests 8B-UI pour `nativeRecovery`. |
| E | Conserver J, les seuils strict et écologique, les critères QSS-7 et l’oracle indépendant. Une variante numérique doit être évaluée distinctement avec les bilans, les transferts, la positivité et l’ordre causal. |
| F, G | Construire à partir d’une extraction et de répertoires neufs. Vérifier les exécutables et les services par leur provenance. Rejouer les 26 variantes et les refus attendus, en attribuant chaque résultat au binaire réellement exécuté. Pour les interfaces, consigner le chemin d’accès, le mode réel, le résultat et la preuve. |

Les traces historiques conservent leur statut initial. Toute répétition incomplète, différence scientifique ou dépendance indisponible figure dans le verdict. Une relance réussie isolée ne clôt aucun incident intermittent.
