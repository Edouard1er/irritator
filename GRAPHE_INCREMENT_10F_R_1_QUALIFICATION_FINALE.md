# IRRITATOR · 10F-R.1 · Qualification finale

Recette du 6 décembre 2026 sur Windows. La référence de diffusion reste `368fdb4aab912a6515c53aa70064263b37ed97ab`. Le runner Release a été reconstruit dans une extraction isolée de ce commit avec les quatre sous-modules locaux aux révisions attendues. Le frontal de production et l’API stricte ont été reconstruits avec Node 24.22.3 et les dépendances locales copiées dans l’extraction. Le moteur livré pour la recette porte le SHA-256 `9ce3d4fdff58b259df17c9a5fbfdf72765cf6b5f76a326858b6c75578b8df6d8`. [Compilation](build-graphe-10f-r-1/journaux/compilation.log) · [Empreinte](build-graphe-10f-r-1/runner-sha256.json)

Le domaine synthétique H est qualifié pour l’atelier de Mbane. Les **26 variantes Web–runner concordent** et les cinq requêtes hors contrat reçoivent HTTP 400. Le collectif « Deux pêcheurs » répond HTTP 200 après chacun des deux démarrages directs de qualification. La séance continue couvre les neuf profils, dont une variante d’assimilation, ainsi que les simulations spatiales, la réévaluation économique, la comparaison et l’export/réimport. Les **24 cas Playwright** sont réussis sur les deux passages cumulés, dont les deux tests économiques officiels. [Concordance](build-graphe-10f-r-1/variantes/concordance-web-native.json) · [Séance continue](build-graphe-10f-r-1/captures/direct-complet/preuves/chrome-verifications.json) · [Captures](build-graphe-10f-r-1/captures/direct-complet/manifest-captures.json)

## Correctif générique et oracles

Le code de `table::set` est celui de 10F-R. Le test différentiel déterministe compare ordre, clés, valeurs possédées et recherches à `std::map` après chaque opération. La suite vérifie les deux sens du comparateur, les insertions désordonnées, les réallocations, le remplacement et la réinsertion. Le test `table-ordered-insertion` est conservé. Le patch autonome réunit le correctif existant et sa qualification à partir de la révision antérieure à 10F-R. Les tests sont livrés dans l’extraction et en patches applicables indépendamment. [Note mainteneurs](build-graphe-10f-r-1/NOTE_MAINTENEURS_TABLE.md) · [Correctif générique](build-graphe-10f-r-1/TABLE_GENERIQUE.patch) · [Test sur diffusion](build-graphe-10f-r-1/TABLE_TEST_DIFFERENTIEL.patch)

Les oracles d’origine échouaient sur 7/10 en CLI/TCP et 9/14 sur les deux hiérarchies. La comparaison des émissions, des sacs, des transitions internes, externes et confluentes, du calendrier et des séries brutes et publiées établit le comptage de 7 et 9 appels pour les fixtures. La confluence reproduite envoie l’ancienne valeur avant de recevoir le sac. Le rééchantillonneur déduplique les valeurs identiques. Les assertions ont été corrigées après ce constat et une non-régression de confluence a été ajoutée. Le moteur et l’observation de production utilisent le code de référence. Les attentes anciennes restent tracées. [Rapport oracles](build-graphe-10f-r-1/RAPPORT_ORACLES_HISTORIQUES.md) · [Patch d’assertions](build-graphe-10f-r-1/ORACLES_ASSERTIONS.patch)

## Performances

| Configuration | 10F-R avant, min / médiane / max (ms) | 10F-R après, min / médiane / max (ms) | Nouveau runner, min / médiane / max (ms) | Hors budget avant / après / final |
| --- | ---: | ---: | ---: | ---: |
| C décalé M1/M2 | 19 113,7 / 30 613,3 / 41 066,5 | 176,3 / 229,6 / 307,4 | 218,6 / 274,7 / 330,8 | 3/5 · 0/5 · 0/2 |
| E simultané α = 0 | 35 914,5 / 41 452,0 / 41 946,7 | 274,9 / 298,9 / 328,4 | 200,5 / 221,9 / 243,2 | 5/5 · 0/5 · 0/2 |
| E simultané α = 0,5 | 26 860,3 / 33 646,4 / 46 857,0 | 261,8 / 270,0 / 342,9 | 214,0 / 243,2 / 272,3 | 4/5 · 0/5 · 0/2 |

Le budget moteur s’applique strictement sous 30 000 ms. Le service a un délai de transport de 35 000 ms et le script PowerShell conserve séparément son délai de diagnostic. Le CSV donne les phases, la boucle, les temps muraux et le pic résident échantillonné, ainsi que les empreintes par série. Le compteur optionnel `globalInitializationMs` est absent des témoins. L’initialisation englobante est mesurée par `initializationMs`. Les six passages supplémentaires utilisent `benchmark-10f-r.ps1` et les mêmes requêtes. Les six sorties appariées concordent hors champs de durée. La campagne historique s’exécutait sous la charge du poste de recette. [CSV](build-graphe-10f-r-1/BENCHMARK_AVANT_APRES.csv) · [Mesures finales brutes](build-graphe-10f-r-1/benchmark-final/mesures.jsonl) · [Appariement final](build-graphe-10f-r-1/benchmark-final/appariement.json)

## Préservation et modes du lanceur

- `Verifier` valide le protocole, l’empreinte moteur et les ressources dans le mode direct. En consultation, il valide les ressources de la copie. Les deux démarrages directs partent du même runner et se ferment en libérant les ports. [Démarrages directs](build-graphe-10f-r-1/journaux/direct-1-rejeu.log) · [Deuxième démarrage](build-graphe-10f-r-1/journaux/direct-2-rejeu.log)
- Deux sessions successives `ArchivesSeules` ont affiché le collectif 10C, la fiche P002 et la carte autonome 10D avec le port API libre et les requêtes API bloquées dans Chrome. Les 36 empreintes de la référence et le catalogue de 24 paquets de croissance concordent avant/après. Les captures de 10F-R.1 ont leurs propres dossiers et empreintes. [Contrôle](build-graphe-10f-r-1/controle-preservation.json) · [Première consultation](build-graphe-10f-r-1/captures/archives-1-rejeu/archives-chrome.json) · [Deuxième consultation](build-graphe-10f-r-1/captures/archives-2-rejeu/archives-chrome.json)
- Les neuf PNG 8B-R écrasés lors de 10F-R restent identifiés comme copies du rejeu historique. La vérification comprend leurs empreintes actuelles et celles des deux ZIP de référence. Le ZIP 10F-R a été lu intégralement et son inventaire couvre 480 fichiers. L’extraction de qualification et les sorties de test se trouvent sous `build-graphe-10f-r-1/`. Les chemins de sortie historiques identifiés sont relevés. Pour les suites qui les utilisent encore, la copie de travail et les dossiers de résultats dédiés contiennent les écritures. [Incident PNG](build-graphe-10f-r-1/incident-captures-8b-r.json) · [Inventaire du ZIP](build-graphe-10f-r-1/archive-reference-inventaire.json) · [Relevé des chemins](build-graphe-10f-r-1/journaux/chemins-tests.txt)

## Tests et provenance

| Recette | Résultat |
| --- | --- |
| CTest moteur | 5/5, dont conteneurs, format binaire, graphe et paramètres de projets. [Journal](build-graphe-10f-r-1/journaux/ctest-moteur.log) |
| Runner historique et TCP | 88/91 et 9/10 sur les assertions d’origine, puis 92/92 avec la non-régression et 10/10 via TCP après correction des assertions. [Runner initial](build-graphe-10f-r-1/journaux/runner-historique.log) · [Runner final](build-graphe-10f-r-1/journaux/runner-final.log) · [TCP final](build-graphe-10f-r-1/journaux/tcp-final.log) |
| CTest runner et bancs | 11/11 pour les événements, la sélection, la redistribution, les boucles de retour et les graphes. ARC/AUT vérifient les composants, leurs projets et 26 décisions appariées, avec le retour zéro de SEL11. Le cas de départ DF3 est autorisé à 9 400 et refusé juste sous le seuil. L’éditeur natif est compilé. La fenêtre de la session isolée était inaccessible au pilote Windows, ce qui limite la recette graphique. [CTest runner](build-graphe-10f-r-1/journaux/ctest-runner-complet.log) · [ARC](build-graphe-10f-r-1/journaux/arc.log) · [AUT](build-graphe-10f-r-1/bancs/aut/qualification.json) |
| Web, API et SIG | 57/57 tests API, 26/26 tests SIG, puis 728/728 tests Vitest au rejeu complet. Trois tests de lecture du lac avaient échoué durant les compilations concurrentes. Leur rejeu ciblé puis le rejeu complet réussissent. [API](build-graphe-10f-r-1/journaux/api-proc.log) · [SIG](build-graphe-10f-r-1/journaux/sig.log) · [Vitest initial](build-graphe-10f-r-1/journaux/vitest.log) · [Vitest final](build-graphe-10f-r-1/journaux/vitest-final.log) |
| Chrome | 19 réussites au premier passage. Les trois cas d’archive sans fixtures natives et deux cas SIG sautés faute de fixture locale réussissent au passage complémentaire après apport de leurs références. [Premier passage](build-graphe-10f-r-1/journaux/playwright.log) · [Complément](build-graphe-10f-r-1/journaux/playwright-complement.log) |

## Livrables de démonstration

- [Guide de démarrage et déroulé rapide](build-graphe-10f-r-1/GUIDE_DEMONSTRATION_RAPIDE.md)
- [Matrice des 65 fonctionnalités](build-graphe-10f-r-1/MATRICE_QUALIFICATION_FINALE.csv) et [audit actualisé](build-documentation-guiers-10f-r-1/README.md)
- [Registre résiduel](build-graphe-10f-r-1/REGISTRE_ANOMALIES_RESIDUELLES.md) et [fiche des limites numériques](build-graphe-10f-r-1/FICHE_LIMITES_NUMERIQUES.md)

Le témoin J reproduit exactement le diagnostic historique de positivité. Les campagnes avec croissance, QSS-7 et les prototypes conservatifs gardent leurs qualifications propres. Le chantier 9C.1 reste hors de cet incrément.
