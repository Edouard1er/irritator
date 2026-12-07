# Irritator Guiers · 11F · Persistance, reproductibilité et restitution

## Verdict

**GO sous réserves** pour les ateliers locaux et les témoins H à sept jours. Les flottes de 100, 200, 306, 500 et 1 000 pirogues ont terminé les navettes, relèves et retraits de la campagne 11E à trois cycles avec croissance, diffusion et pêche. Leurs archives contiennent les sorties natives complètes. L’oracle RK4 a vérifié les cinq sorties archivées. Les paquets de 500 et 1 000 pirogues ont été transférés entre deux espaces locaux, vérifiés et rouverts. Le domaine scientifique reste celui des expériences identifiées.

Branche `atelier01`, départ `0ef084c4c523672a42a41388abc475c2e2debea3`. Référence historique 10F-R.1 `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Le runner Release Windows/MSVC 19.52 a été reconstruit dans `build-atelier-11f/runner-livraison`. SHA-256 `485a6a9dc6eb24fb9e8f17d24f71f6b89e3547720dafc0f0ef007acceb1a15d6`.

## Audit des formats antérieurs

| Objet 11E et antérieur | Rôle après 11F |
| --- | --- |
| Documents `guiers-campaign` | Configuration réutilisable et empreinte canonique de campagne |
| `CampaignPreview` | Préparation à durée limitée. Programme, affectations, commande, charge et devis repris dans les objets persistants |
| `CampaignRun` | Résultat validé, empreintes de campagne, charge et runner conservées dans le manifeste |
| Comparateur de pression 11E | Calcul du résumé commun aux deux parcours. Dans le parcours archivé chaque variante terminée conserve son résultat complet |
| Archives historiques et ports 11B | Accès et formats d’origine préservés. L’origine HTTP reste `127.0.0.1:4420` |
| Captures et séries | Les validations existantes de causalité, de fermeture DEVS, de bilans, de pression et de transferts restent actives |

Le constat 11E à 306 pirogues était de 129,2 Mo HTTP, dont 86,2 Mo de chronologies de trajet et 35,4 Mo de segments. La réponse HTTP historique et la taille du paquet 11F couvrent des objets différents. Le paquet conserve aussi la configuration, la charge et la sortie brute du runner.

## Persistance, provenance et intégrité

Le catalogue local contient des fichiers JSON pour les sessions, scénarios, exécutions, comparaisons et métadonnées d’édition. Les objets scientifiques immuables utilisent le SHA-256 de leurs octets comme nom de fichier. Le scénario et l’exécution ont chacun un UUID. Un rejeu crée une nouvelle exécution reliée au parent. Une variante de configuration crée un nouveau scénario. La charge native, la configuration et les motifs nautiques identiques sont mutualisés par empreinte.

Le manifeste `guiers-experiment` v1 énumère les objets, leur taille et l’encodage `json-utf8`. Les noms suivent un vocabulaire fixe ou un index de pirogue. L’empreinte du document de campagne reprend la canonicalisation 11D par tri récursif des clés et ordre conservé des tableaux. Le manifeste est empreinté sur sa sérialisation UTF-8 avec l’ordre enregistré. La charge native utilise les octets exacts envoyés au runner. `nativeOutput` conserve les octets du stdout avant reconstruction Web. Le paquet portable enchaîne une ligne d’en-tête JSON et les objets séparés par les longueurs du manifeste. Il ne contient aucun chemin de la machine source et aucun exécutable. La compression gzip est mesurée à part.

L’import vérifie tailles, encodage, version, complétude, références, identité de campagne, empreintes, cohérence nautique, chronologies et concordance du référentiel. Une archive valide conserve son identité et sa provenance, avec vérification de la compatibilité du runner lors du rejeu. Une empreinte établit une intégrité comparative. L’attribution et la qualification scientifique exigent des preuves indépendantes.

Les résultats et les réglages exécutés sont en lecture seule après finalisation. Les titres, étiquettes, hypothèses et notes ont leur propre fichier. La provenance enregistre le commit de l’arbre de compilation, l’indicateur de modification locale, la version du moteur, les empreintes du runner, des contrats, du programme et de la charge, les paramètres opérationnels, le référentiel, la plateforme et les informations de compilation disponibles. Les sources manquantes sont représentées par `null`.

Les écritures utilisent un fichier temporaire sur le même volume, un flush et un renommage. Le manifeste final est publié après les objets du résultat. Le verrou local évite deux écrivains dans un même répertoire de travail. La suppression explicite libère un objet seulement après vérification des exécutions et scénarios encore référencés. Le catalogue conserve un statut interrompu, annulé ou échoué selon le cas. En cas d’échec de persistance après calcul, le diagnostic distingue les deux opérations. Le disque doit rester accessible pour conserver ce diagnostic au-delà du processus. Les sorties partielles indécodables sont écartées. Les diagnostics natifs exploitables sont liés à la configuration. Le protocole de fichier est qualifié au redémarrage normal de Windows, avec une garantie de durabilité matérielle après coupure brutale qui reste à qualifier.

## Bibliothèque, ateliers et rejeu

Dans **Bibliothèque des expériences**, créer une session, la sélectionner, renseigner le titre par défaut à la création et activer la sauvegarde automatique. Dans **Configurer une campagne**, sauvegarder le brouillon ou lancer le calcul archivé. La tâche native continue côté API après la fermeture de l’onglet. La fiche d’exécution affiche la phase réelle et donne accès à l’annulation. La comparaison archivée conserve chaque variante finalisée et les emplacements des variantes encore non exécutées.

Le catalogue permet recherche, filtre, tri, consultation, duplication, annotations et comparaison. L’édition scientifique d’un brouillon dupliqué est disponible dans la fiche JSON de sa configuration. Le lecteur affiche les séries, la carte, les réserves, la flotte et les chronologies individuelles. La lecture repose sur le référentiel géographique archivé pour la navigation et sur un fond de populations local dont l’empreinte est vérifiée. Les villages restent indicatifs. La configuration d’une exécution peut être exportée séparément.

Le rejeu exact rapproche commande, charge et empreinte du moteur actif, revalide le programme au moyen des contrats courants puis transmet le document natif conservé. Un moteur indisponible ou incompatible laisse la lecture accessible. Le rejeu courant matérialise à nouveau le programme et crée une exécution liée. Les résultats du rejeu comparent les octets natifs et les observations séparément en écartant les mesures de durée et l’identifiant d’exécution pour la comparaison scientifique. Le verdict numérique de tolérance reste non évalué si les trajectoires diffèrent.

Les annotations acceptent la question, l’hypothèse, la proposition, les raisons, les observations, les désaccords, décisions et questions ouvertes. Elles distinguent parole rapportée, observation du chercheur et interprétation, avec date simulée et secteur facultatifs. Les exportations de partage excluent par défaut les notes marquées privées. Le compte rendu d’une session reste dans son catalogue local.

Le choix d’archivage se fait à la soumission de l’exécution, manuellement ou par la session courante. La conversion rétroactive d’une réponse du parcours historique en dossier scientifique complet reste à réaliser. Pour modifier une configuration enregistrée, la fiche du brouillon expose le JSON. La réouverture complète du brouillon dans le formulaire de campagne reste à réaliser.

## Comparaison de pression

Les six variantes du groupe `a8c5a4e7-4c7e-40fc-ad70-24855b0cb4ca` utilisent le même programme nominal de 144 km·h, avec une pirogue et trois cycles.

| Pression active | Effort effectif (km·h) | Captures (kg) |
| --- | ---: | ---: |
| Sans réserve | 144,00 | 1,71063 |
| 0 % | 20,26 | 0,22 |
| 25 % | 51,20 | 0,61 |
| 50 % | 82,13 | 0,98 |
| 75 % | 113,07 | 1,35 |
| 100 % | 144,00 | 1,71063 |

Les identifiants, empreintes et mesures non arrondies figurent dans le [journal de comparaison](build-atelier-11f/pressions.jsonl). Les comparaisons entre archives signalent les paramètres différents. Seul le parcours de pression vérifie explicitement l’identité du programme nominal.

## Parcours de restitution

Les segments conservent le référentiel commun, l’identifiant d’arête, l’orientation et les distances exactes. Par trajet, les couples de dates, les dates d’émission et les identifiants natifs restent dans des colonnes séparées. Les motifs de géométrie et d’événements identiques sont mutualisés. Le dictionnaire de lecture de carte mutualise aussi les séquences de dates identiques. Les cinq témoins à G1 ont chacun un motif de parcours pour leurs trajets répétitifs. Les cas d’orientation et d’opérations sont vérifiés par reconstruction, champ par champ.

L’API écrit le stdout sur disque en flux. Elle le décode ensuite pour appliquer les contrôles 11E, conserve l’original, sépare les séries et écrit une chronologie compacte par pirogue. La voie historique conserve sa réponse d’un seul tenant. La voie archivée sérialise les objets par blocs, après un décodage complet de la sortie brute et la construction transitoire du résultat de validation. Cette dépense de mémoire explique la garde opérationnelle de l’API.

Le catalogue et la fiche chargent les métadonnées. Le lecteur récupère les dates, la géométrie commune, les motifs de trajectoire et une observation spatiale à la fois. La fiche de pirogue récupère sa chronologie, ses filets, ses transferts et ses stocks à la demande. Les événements de pêche peuvent être demandés par intervalle et par filet. Le client conserve l’expérience ouverte, une observation et la dernière pirogue consultée. Le lecteur interpolé utilise les dates natives pour placer les pirogues sur la carte. Les dates archivées et les observations scientifiques gardent leur précision.

## Mesures avant et après

Tailles en Mo décimaux. L’ouverture inclut le manifeste, les dates, la carte et le premier cadre de lecture mesuré. Un détail de pirogue ajoute environ 0,41 Mo. Les tailles de paquet comptent les objets référencés avant déduplication entre expériences.

| Pirogues | HTTP intégral 11E | Paquet 11F | Chronologies compactes | Séries et récupération | Sortie native brute | Ouverture HTTP | Paquet gzip mesuré |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 43,2 | 23,69 | 9,60 | 2,43 | 5,77 | 2,10 | 4,25 |
| 200 | 84,9 | 42,78 | 19,26 | 3,38 | 10,21 | 2,34 | 7,07 |
| 306 | 129,2 | 63,08 | 29,53 | 4,40 | 14,94 | 2,58 | 9,95 |
| 500 | Parcours comparateur | 100,67 | 48,58 | 6,28 | 23,73 | 3,04 | 15,40 |
| 1 000 | Parcours natif exploratoire | 197,53 | 97,69 | 11,10 | 46,39 | 4,21 | 29,50 |

Le manifeste seul passe d’environ 15,5 Ko à 128,9 Ko entre 100 et 1 000 pirogues. La géométrie nautique archivée occupe 1,69 Mo, partagés entre témoins, et le motif commun 29,38 Ko. L’index de carte de 1 000 pirogues occupe 2,20 Mo. Le volume dépend du nombre de séquences de dates et de motifs réellement distincts. Le paquet gzip a été produit indépendamment par compression de l’export en flux. Le format livré reste sans compression.

| Pirogues | Calcul, contrôle et publication (s), min / médiane / max | Carte HTTP (ms), min / médiane / max | Lecture séquentielle avec détail (ms), min / médiane / max | Pic résidant runner (Mo) |
| ---: | --- | --- | --- | ---: |
| 100 | 2,58 / 3,19 / 3,61 | 89 / 129 / 874 | 241 / 290 / 3 468 | 128 |
| 200 | 5,31 / 5,44 / 8,52 | 117 / 132 / 134 | 284 / 325 / 369 | 233 |
| 306 | 11,09 / 12,60 / 12,68 | 120 / 129 / 146 | 336 / 364 / 389 | 346 |
| 500 | 21,44 et 27,75 (deux exécutions API) | 162 / 176 / 176 | 492 / 507 / 525 | 547 |
| 1 000 | 138,79 (une exécution mesurée en API) | 221 / 247 / 255 | 758 / 813 / 865 | 1 070 |

Les trois mesures de lecture ont été effectuées indépendamment sur chaque archive. Les durées incluent l’activité concurrente du banc. Les trois mesures d’exécution concernent les témoins principaux à 100, 200 et 306 pirogues. Les pics runner viennent du rejeu RK4 indépendant. Le pic de l’API de qualification sur la session de cinq flottes a été de 1 057 357 824 octets résidants. La garde Windows s’applique à la mémoire engagée. Le transfert et la vérification vers un espace de destination ont pris 8,94 s pour 500 pirogues et 17,96 s pour 1 000. Le passage du paquet de 1 000 par le frontend reconstruit a pris 9,38 s, vérification et consultation de pirogue incluses, avec les objets déjà présents à destination. L’instrumentation de durée couvre des opérations de bout en bout. Les pics par étape d’importation et d’exportation restent à isoler.

[Flottes et tailles](build-atelier-11f/flottes.json) · [Répétitions](build-atelier-11f/repetitions-final.json) · [Lecture et compression](build-atelier-11f/restitution.jsonl) · [Import 500](build-atelier-11f/import-500.log) · [Import 1 000](build-atelier-11f/import-1000.log) · [Import par le frontend](build-atelier-11f/import-frontend-1000.log)

## Qualification scientifique et limites

Le témoin 100 final observe 14 400 km·h nominaux, 5 119,77479627384 km·h effectifs, 15,201178036759842 kg capturés et un résidu maximal de 7,28 × 10⁻¹² kg. Les flottes de 200, 306, 500 et 1 000 retrouvent respectivement 16,01235, 16,25012, 16,41781 et 16,54539 kg capturés. Les contrôles comparent les séries archivées aux sorties natives originales, appliquent `B_libre + B_filets + B_recuperee − R_cumulee = B_initiale` et les bilans locaux, puis l’oracle RK4 de 11D.1 vérifie indépendamment stocks, densités, flux, captures, transferts et production. L’erreur maximale RK4 de capture totale du témoin 1 000 vaut environ 0,0001243 kg. Les deux cas de positivité J rejettent toujours avec `NUMERICAL_DOMAIN`. Les horizons longs de 11E restent dans leur domaine expérimental respectif.

| Nature de la limite | Constat |
| --- | --- |
| Sécurité configurable | `GUIERS_ARCHIVE_BYTES` vaut 1 Gio par défaut et `GUIERS_ARCHIVE_DISK_RESERVE_BYTES` 512 Mio. Le budget est testé au fil de l’import et de l’écriture. L’espace disponible sur le volume décide si une publication complète est possible |
| Plafond historique | Le plafond HTTP de 160 Mio du profil élargi reste associé à la réponse historique et à la garde du stdout. Le parcours d’archive transmet des réponses ciblées et diffuse les paquets |
| Budget natif de démonstration | 850 000 étapes nautiques, 900 000 modèles de mobilité, 32 Mio de charge et 1,5 Gio engagés par runner. Le témoin 1 000 utilise 810 000 étapes, 26,11 Mo de charge et environ 1,07 Go résidant dans le rejeu mesuré |
| Garde de l’API | Le premier lancement concurrent a refusé 2 550 136 832 octets demandés pour 2 231 885 824 disponibles. Cette réserve venait des copies prévues pour le transport historique. Le parcours sur disque utilise les effectifs préparés pour estimer les allocations du calcul, du décodage et du résultat, plus une marge de 256 Mio. Le même témoin est passé après adaptation |
| Proxy du frontend | Le mécanisme de réécriture Next.js a tronqué le paquet de 23,69 Mo au seuil de 10 Mo. La route d’import transmet le flux au stockage Fastify avec le budget d’archive local |
| Domaine qualifié | H, sept jours, 100 à 1 000 pirogues G1, trois cycles avec relèves en navettes, réserve expérimentale et coefficients des témoins. Le stockage, la lecture et les observations du témoin sont vérifiés séparément de l’extension du domaine scientifique |
| Limitation numérique | Le diagnostic de positivité et les seuils RK4 s’appliquent indépendamment des résidus de conservation. Les cas J et les horizons longs restent bornés par leurs résultats propres |

Aucune limite intrinsèque du moteur à 500 ou 1 000 pirogues n’a été observée dans ces témoins. Le gabarit d’archive garde les statuts de qualification distincts du calcul. Les résultats applicatifs issus du runner sont étiquetés exploratoires par défaut. Les attestations RK4 de cette livraison sont consignées dans les preuves de qualification.

[Oracle sur les charges](build-atelier-11f/oracle-rk4.jsonl) · [Oracle sur les archives](build-atelier-11f/oracle-archives.jsonl) · [Positivité sans croissance](build-atelier-11f/J-r0-7j-native-request-response.json) · [Positivité avec croissance](build-atelier-11f/J-r0.1-7j-native-request-response.json)

## Exports et sauvegarde

Le paquet `.guiers-experiment` conserve tous les objets référencés du résultat. La configuration JSON, le résumé texte et les tables CSV sont disponibles séparément. Le CSV est UTF-8, séparateur virgule, décimales avec point, valeurs absentes vides et lignes CRLF. Les colonnes distinguent notamment kg, kg/km², jour, km·h et kg par km·h. Le global présente états, bilan, production, effort et CPUE. Les autres tables donnent populations, pirogues, opérations, transferts et comparaisons. Les lignes sont produites en flux.

La circulation d’un paquet passe par le budget d’import de Fastify même quand l’interface le charge via le frontend. La taille et les empreintes sont recomptées côté API avant publication.

Le lanceur utilise `D:\these\irritator\.guiers-experiments` par défaut. L’API démarrée seule, sans variable, utilise `Irritator/guiers-experiments` dans le répertoire personnel. Définir `GUIERS_EXPERIMENTS_DIR` avant de démarrer pour utiliser un chemin stable commun aux futures versions. Pour la sauvegarde intégrale, arrêter la session, copier le répertoire des données vers un disque externe et vérifier quelques manifestes en repartant de la copie. Exclure `writer.lock` et les fichiers temporaires de `staging` de cette sauvegarde froide. Pour déplacer les données, pointer la nouvelle version vers la copie et vérifier les archives avant de basculer. Les archives et les notes privées restent ignorées par Git.

## Matrice de traçabilité

| Familles | Preuve et état |
| --- | --- |
| F01, F04 | Brouillon relu après redémarrage, duplication et variante avec empreintes distinctes |
| F02, F03, F05 | Exécution, immutabilité du manifeste, lecture vérifiée après redémarrage et détection d’objet altéré ou absent |
| F06, F16 | Transfert en espace isolé et export privé/public testé |
| F07 | Rejeu exact TCP, données scientifiques identiques et nouvel identifiant |
| F08, F09 | Annulation et échec injecté de publication, aucun manifeste complet erroné |
| F10 | Six variantes complètes, empreintes réelles et CSV de la comparaison |
| F11, F12 | Round-trip des routes, émissions et événements face au parcours historique. Égalité des séries des cinq archives avec le stdout |
| F13, F14 | Cinq flottes, lecture des chronologies individuelles, transfert des deux grandes flottes et vérification scientifique |
| F15 | Suppression en gardant les objets des exécutions conservées |
| F17, F18 | Vérifications historiques, exécution et transferts TCP locaux, restitution Desktop sans ressources Internet |

Le paquet individuel garde les identifiants de session et de comparaison d’origine. Le regroupement complet, les notes de session et les liens entre plusieurs paquets se conservent par sauvegarde du répertoire. La filiation réserve une référence parente, une date simulée et des interventions ordonnées, avec justification, provenance et empreintes avant/après. La reprise native depuis un état DEVS et l’exécution d’interventions appartiennent à 11G.

## Non-régression

Le moteur passe 21/21, le SIG 26/26 et la recette API 11F 2/2. Vitest passe 736/737 au premier passage et la suite du test en échec passe 25/25 lors du rejeu isolé. Les sept observateurs retenus dans la livraison 11E passent. La matrice élargie d’observateurs passe 13/14, avec différence exacte des traces de la comparaison historique `exact-historical-and-instrumented-qss-traces`. Le noyau et l’oracle 8J sont inchangés. Le cas 8J reproduit huit appels dans les deux occurrences imbriquées pour dix attendus.

La matrice Node et API initiale rapporte 857/863. Les deux qualifications de la silhouette API, les diagnostics et la recette du catalogue QSS3 ont passé leurs compléments avec les données de test et les chemins de sortie rétablis. Le cas réflexif 8J reste ouvert. CTest runner passe 72/76 en première matrice isolée. Les compléments 6D, graphe générique et 7G passent après remise en place des données attendues.

[CTest moteur](build-atelier-11f/ctest-moteur.log) · [CTest runner isolé](build-atelier-11f/ctest-runner-final.log) · [Complément CTest](build-atelier-11f/ctest-runner-complement.log) · [Complément 6D](build-atelier-11f/ctest-graph6d.log) · [Observateurs](build-atelier-11f/ctest-observateurs.log) · [Node/API](build-atelier-11f/node-api.log) · [Complément API](build-atelier-11f/node-api-complement.log) · [Complément diagnostics](build-atelier-11f/node-diagnostics.log) · [Recette API 11F](build-atelier-11f/recette-api.log) · [Vitest](build-atelier-11f/vitest.log) · [Vitest isolé](build-atelier-11f/vitest-complement.log) · [SIG](build-atelier-11f/sig.log)

## Démonstration et preuves Desktop

Ouvrir la [bibliothèque](http://127.0.0.1:4420/guiers-natif/experiences), puis le [témoin à 100 pirogues](http://127.0.0.1:4420/guiers-natif/experiences?run=4645b74e-0366-4394-b982-fbd30479ce2b) ou l’[archive de 1 000 pirogues](http://127.0.0.1:4420/guiers-natif/experiences?run=7e62dbab-e436-4805-a1f3-fbd66e15d6ff). Dans le lecteur, déplacer la date avec le curseur, chercher une pirogue par son identifiant et déplier une opération pour voir ses émissions. Lorsque le lecteur a le focus, Espace lance ou arrête la lecture et les flèches déplacent la date. **Plein écran** agrandit la carte et le lecteur. Dans le catalogue, **Comparaisons enregistrées** ouvre la comparaison des pressions.

La recette 11F passe 4/4 avec Chromium Desktop sous Windows à 1366 × 768, 1920 × 1080 et 2560 × 1440. L’héritage 11B passe 9/9 et l’héritage 11E 4/4 dans le rejeu de clôture. Les preuves couvrent la carte, villages et ports, clavier, projection, chronologie individuelle et débordement, avec la flotte de 1 000 à 1920 × 1080 et le paquet de 23,69 Mo importé par le sélecteur de fichiers. Chromium mesure 46,0 Mo de tas JavaScript utilisé après l’ouverture de la fiche de pirogue du témoin de 1 000. Les mesures de mémoire résidante concernent séparément le runner et l’API. [Journaux Desktop](build-atelier-11f/playwright-interface.log) · [Métriques](build-atelier-11f/playwright-interface.json) · [Captures](build-atelier-11f/playwright-interface) · [Héritage 11B](build-atelier-11f/playwright-heritage.log) · [Héritage 11E](build-atelier-11f/playwright-cloture.log)

## Services et gestion

Frontend HTTP 4420, API HTTP 4421. Vérifier [la disponibilité de l’API](http://127.0.0.1:4421/api/v1/health) et [l’identité du runner](http://127.0.0.1:4421/api/v2/guiers-atelier/status). La session lancée est `11f-20261207-053634-aa905754`. Les [journaux de la session](build-atelier-11f/sessions/20261207-053637-4420-4200) contiennent les compilations, les services et la preuve native. La session d’atelier du témoin est `d53fcdb1-aed0-481f-8f3f-0c386a6bc7f1`. Le manifeste du témoin vaut `a225ec4e3d474548365ac5658c95d33be70bc59061f80fdfa49dea575e3250e3`. Après l’arrêt de l’API par son signal local, la preuve de clôture confirme la même empreinte et le bilan final, par une lecture de l’archive. [Vérification](build-atelier-11f/verification-import.log) · [Redémarrage](build-atelier-11f/cloture-import.log) · [Campagne de clôture à 500 pirogues](build-atelier-11f/flotte-cloture-500.json)

```powershell
./scripts/guiers/atelier-11f.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-11f.ps1 -Arreter -PortWeb 4420
./scripts/guiers/atelier-11f.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Les livraisons précédentes restent disponibles. Les répertoires de compilation ne contiennent pas les données utilisateurs de la livraison finale.
