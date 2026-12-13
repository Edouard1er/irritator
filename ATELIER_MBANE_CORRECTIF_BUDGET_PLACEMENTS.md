# Budget de recherche des placements récurrents à Mbane

L’API rejouait le calendrier pour chaque combinaison de ports et de zone, puis testait à nouveau des placements très similaires à chaque date. Le compteur de placements était commun à toute la flotte. Il pouvait donc être épuisé avant d’examiner les dernières pirogues, alors même que leur budget de combinaisons était disponible. Une exception rejetait ensuite l’aperçu récurrent entier, y compris les programmes admissibles déjà trouvés.

La génération partage désormais les budgets de placements et de combinaisons entre les pirogues actives et reporte le solde vers les suivantes. Elle essaie d’abord les affectations précédemment validées lorsqu’elles sont compatibles avec la configuration. En proximité, les distances sur le graphe ouvert servent de borne inférieure. Les placements incompatibles avec les filets ou l’accès sont écartés avant de construire le programme. Le mode à distance maximale écarte aussi les candidats qui dépassent ce maximum sur le graphe ouvert. Une variante de calendrier régulier ou hebdomadaire avec zones tirées au sort peut être retenue dès qu’elle couvre toutes les séances réalisables avec des trajets conformes. Les quotas continuent de demander leur propre validation.

Les placements géographiques, les trajets de base et les chemins de contournement sont réutilisés pendant une préparation. L’API recalcule les heures et vérifie les contraintes physiques et les réserves à chaque séance. Elle revalide le programme complet retenu avant de créer le jeton d’exécution. Un plafond de recherche atteint indique la ressource, la part disponible, la pirogue et la séance lorsqu’elle est connue. Le bilan distingue les séances retenues, les annulations établies et les séances dont la recherche est restée sans résultat. Pour une récurrence après retour et repos, la date du départ suivant dépend de la fin du trajet en cours de résolution. Une interruption de cette recherche laisse donc la suite du calendrier indéterminée et le diagnostic l’indique à partir de la première séance concernée.

## Comparaison Windows

Même entrée par cas sur les deux compilations, Node 24.22.3, processus neuf par mesure. Le temps couvre la génération et la validation de l’aperçu. Le pic RSS est celui du processus de mesure, exprimé en Mio. Le cas de 40 pirogues prévoit une séance tous les cinq jours et les deux autres une séance tous les deux jours. Les entrées combinent quatre ports candidats pour l’embarquement et le débarquement tirés avec deux graines distinctes, trois zones à plusieurs placements et deux réserves de pêche strictes, permanente et temporaire de J3 à J7. Le parcours mesuré est la pêche native.

| Campagne | Placements avant → après | Génération avant → après | Pic RSS avant → après | Pirogues opérationnelles et séances retenues |
| --- | ---: | ---: | ---: | --- |
| 10 pirogues, 30 jours | 37 290 → 597 | 2,949 s → 0,256 s | 231 → 129 Mio | 10 et 150 → 10 et 150 |
| 20 pirogues, 100 jours | 60 000 → 2 229 | 8,063 s → 1,259 s | 339 → 394 Mio | Avant, aperçu rejeté avec 13 pirogues et 650 séances trouvées. Après, 20 et 1 000. |
| 40 pirogues, 120 jours | 60 000 → 2 279 | 7,924 s → 1,019 s | 329 → 411 Mio | Avant, aperçu rejeté avec 19 pirogues et 456 séances trouvées. Après, 40 et 960. |

Les deux aperçus longs validés incluent le calendrier complet, ses itinéraires et leurs contrôles. Leur pic RSS est donc à lire avec les volumes différents des aperçus rejetés. Les trois campagnes corrigées ont utilisé quatre ports d’embarquement et quatre ports de débarquement. `REC07` reproduit deux séances avant J3 et deux à partir de J7, avec deux départs annulés pendant la fermeture. Les affectations et les empreintes des entrées natives de `REC01` à `REC14` et de `P11` sont identiques avant et après. Le test de partage à six placements conserve deux séances par pirogue pour trois pirogues, expose les séances sans résultat et exécute les six séances en natif pour un effort de 288 km·h.

Les trois parcours de pêche reconstruits ont terminé avec l’effort attendu et tous les filets retirés. Les durées natives ont été de 0,834 s, 107,692 s et 121,266 s, pour des efforts respectifs de 7 200, 48 000 et 46 080 km·h. Les onze tests API de campagne et d’écologie ont réussi. Les deux témoins de lancement H-500 et les reprises de qualification 05 ont également abouti.

La recette Chromium Desktop a réussi ses 21 tests en série. Elle couvre la projection, le plein écran, les commandes clavier et souris, les noms de villages et de ports et l’absence de défilement horizontal aux trois dimensions 1366 × 768, 1920 × 1080 et 2560 × 1440. Elle couvre aussi la prolongation, l’export et la réimportation d’un calendrier récurrent. Le scénario 02D sélectionne explicitement le mode à nombre fixe de séances depuis que la récurrence est proposée par défaut. Les premiers rejets observés en concurrence avec les grands témoins natifs relevaient du garde-fou de mémoire libre. La recette finale les a dépassés en isolant les exécutions, avec les mêmes seuils. Le rapport est enregistré dans `build-atelier-mbane/correctif-placements/playwright-final.json`.

## Limites qualifiées

| Périmètre | Conclusion |
| --- | --- |
| Garde-fous configurables | `GUIERS_ADAPTIVE_PLACEMENTS` reste à 60 000, `GUIERS_ADAPTIVE_COMBINATIONS` à 12 000 et `GUIERS_ADAPTIVE_QUOTA_NODES` à 30 000. Les valeurs réelles de la part examinée, demandée et disponible sont incluses dans le diagnostic. La recherche nautique conserve son plafond de 16 chemins alternatifs par trajet. |
| Comportement hérité | Le rejet global sur un plafond de recherche et l’absence de partage des placements étaient des choix de l’API. La comparaison reproduit le dépassement et le rejet à budget identique. |
| Domaine expérimental vérifié | Jusqu’à 40 pirogues sur 120 jours pour les calendriers, ports, réserves et zones reproduits ici. Les calendriers plus denses et les autres configurations gardent les mêmes contrôles opérationnels. |
| Limites techniques | Le seuil de 60 000 borne la recherche en API. Les mesures ne démontrent pas un plafond matériel ou moteur à cette valeur. Les budgets de cycles, de modèles, de mémoire, de sortie et de durée s’appliquent lors de la validation ou de l’exécution. |
| Calcul écologique | Le budget indépendant de collecte s’applique aux dates écologiques distinctes. Un essai couplé des mêmes ordres de grandeur a demandé 39 155 940 valeurs pour 20 pirogues et 24 453 345 pour 40, pour 8 000 000 disponibles. Le banc destiné à la recherche de placements utilise donc le parcours pêche. Les témoins écologiques historiques restent qualifiés séparément. |

## Rejeu et relance

Le script [verifier-mbane-placements.mjs](scripts/guiers/verifier-mbane-placements.mjs) accepte le dossier API compilé, les entrées historiques sous `build-atelier-mbane/recurrence/preuves`, puis le dossier de sortie. Les identifiants de cas peuvent être fournis ensuite. `GUIERS_PLACEMENT_VERIFY=1` rend les contrôles bloquants. `GUIERS_PLACEMENT_API=http://127.0.0.1:4421` ajoute les exécutions de pêche via HTTP et vérifie les empreintes ainsi que l’effort natif. Les configurations et les mesures avant et après se trouvent dans `build-atelier-mbane/correctif-placements`.

Le runner qualifié utilise le protocole 1 et accepte les requêtes 1, 2 et 3. Son SHA-256 est `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d`. Le contrôle 05 écrit désormais ses témoins dans le répertoire de la nouvelle session, ce qui conserve les références historiques utilisées par la bibliothèque.

- [Atelier Mbane](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=atelier)
- [Disponibilité de l’API](http://127.0.0.1:4421/api/v1/health)
- Journaux `build-atelier-mbane/sessions/20261208-110246-4420-18892` · `web.log`, `api.log`, `compilation-web.log`, `compilation-api.log`, `campagne-temoin.json` et `qualification-05`
- Arrêt avec `./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420`
- Redémarrage avec `./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421`
