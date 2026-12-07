# Irritator · 11G · Simulation interactive et continuation

## Verdict

**GO sous réserves pour la démonstration et les ateliers exploratoires.** Le mode interactif maintient une instance native, applique les décisions après fermeture d’une date physique et conserve un passé vérifiable. La série sur le lac H satisfait les vérifications de captures, d’inventaires et de bilan, mais trois critères de précision échouent sur les observations précoces des signaux QSS. Ces observations de densité et de flux restent hors du domaine scientifiquement qualifié.

## Point de départ et audit

Travail sur `atelier01`, depuis `6b4824ff3731e9d09e2c18e43131c7163599c6de`. Implémentation consignée dans `0c785f10`. Référence historique 10F-R.1 au commit `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Le noyau est inchangé par 11G. Les rapports sur le graphe générique, la récupération de captures 8C.2, les observateurs, les expériences imbriquées et les incréments 11C à 11F décrivent les références reprises par le banc.

| Couche auditée | Conséquence pour 11G |
| --- | --- |
| `web/engine/runner/main.cpp` et `ProcessEngine.invoke` | Le protocole historique ferme stdin avant de recevoir le JSON final. Un canal distinct conserve les flux ouverts. |
| `guiers-mobility.cpp`, `guiers-coupled.hpp`, `guiers-recovery.hpp` | L’instance native, les HSM, les files nautiques, les projections QSS, les coefficients, les compteurs, les observateurs et les registres Guiers restent dans la même portée C++. |
| `lib/src/simulation.cpp` et `lib/include/irritator/core.hpp` | `run()` exécute un bag DEVS. Les micro-pas à délai nul à la même date sont consommés avant une instruction externe. `simulation::send_value` cible le temps courant du moteur. 11G programme une source constante connectée dans l’ordonnanceur à la date effective, qui peut être comprise entre deux événements. |
| `lib/src/binary.cpp` et `lib/include/irritator/binary-simulation.hpp` | `IRTS` conserve la dynamique pour rembobiner une structure équivalente. `IRTD` inclut structure, paramètres, HSM, ordonnanceur, modèles imbriqués, observateurs et sources. Les fichiers des sources externes restent référencés par chemin. Les modèles de projet sérialisés et les clones structurels ont une portée différente. |
| Collecteurs Guiers | Le dump moteur ne contient pas les intégrales auxiliaires de flux et de production, les accumulateurs d’effort, les comptes de récupération, les curseurs de collecte, l’état des décisions ni les informations de rejeu tenus par le runner. Pour restaurer exactement 11G, ces éléments doivent être capturés avec le dump et restaurés ensemble à une frontière fermée. |
| Service 11F | Le même catalogue sur disque et le même verrou d’écriture hébergent la collection additive `interactive`. Chaque réponse archivale est stockée sous son SHA-256. |

[Couplage 11C](GRAPHE_INCREMENT_11C_INITIALISATION_ECOLOGIQUE_COUPLAGE_COMPLET.md) · [Capacités 11D.1](GRAPHE_INCREMENT_11D_1_REVISION_BUDGETS_PASSAGE_ECHELLE.md) · [Réserves 11E](GRAPHE_INCREMENT_11E_RESERVES_CONFORMITE_PRESSION_RESIDUELLE.md) · [Archives 11F](GRAPHE_INCREMENT_11F_PERSISTANCE_REPRODUCTIBILITE_RESTITUTION.md) · [Transferts 8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [Qualification 10F-R.1](GRAPHE_INCREMENT_10F_R_1_QUALIFICATION_FINALE.md)

## Session native, dates et décisions

`--guiers-interactive-version` identifie le protocole JSON Lines v1. Le runner répond à chaque enveloppe avec le même identifiant de session, l’identifiant unique de commande, le numéro de séquence et son type. Les commandes sont validées dans l’ordre et les doublons sont détectés. Le service et le runner limitent les octets par message, et le service sérialise les mutations. Les commandes autorisées sont `initialize`, `advanceUntil`, `advanceNextEvent`, `pause`, `observe`, `status`, `validateIntervention`, `applyIntervention`, `extendHorizon`, `finish` et `cancel`.

L’API demande des segments de 2 048 bags, attend la fermeture physique du dernier bag et réitère jusqu’à la cible. Une demande de suspension en cours de calcul empêche le lancement du segment suivant. Le processus conserve son contexte pendant l’attente sans délai d’inactivité. Le délai opérationnel s’applique à chaque échange actif. Une annulation d’un calcul interrompt le processus et conserve le dernier acquittement durable. Un calcul suspendu peut être annulé ou terminé par une commande native. Les arrêts normaux finalisent les modèles une fois.

La date simulée acquittée, la dernière et la prochaine échéance natives, la date de la lecture enregistrée, l’horizon, l’heure réelle de l’acquittement et le temps de calcul cumulé sont indépendants. Entre deux événements, l’observation utilise les polynômes à la date demandée sans affecter l’horloge du moteur. Une intervention suit l’ordre **événements préexistants → première fermeture → état avant décision → sources DEVS externes → seconde fermeture → état après décision**. Un retrait ou une relève à la même date garde son transfert unique. Les réponses et leurs empreintes conservent les deux observations.

L’horizon d’atelier est distinct de l’échéance du programme de pêche. Le moteur reste initialisé lorsque cet horizon est atteint. Il peut continuer avec la croissance et la diffusion, même lorsqu’il n’existe plus de cycle de pêche à exécuter. Le profil d’atelier permet des extensions jusqu’à J30. Le mode à arrêt manuel a été essayé jusqu’à J30 sur le modèle isolé. Sur H, l’extension J7 → J30 d’une campagne à 100 pirogues sans cycle supplémentaire conserve 16,392987342 kg de captures et se termine avec un résidu global de 3,64 × 10⁻¹² kg. Ce dernier essai contrôle l’extension et le bilan. La comparaison RK4 systématique des observations H concerne les campagnes de sept jours. [Essai H30](build-atelier-11g/horizon-h30.log)

| Intervention | Domaine livré |
| --- | --- |
| Pression expérimentale et réouverture | Sélection d’une ou plusieurs mailles H. Le multiplicateur d’effort réutilise le graphe QSS3 de 11E et le minimum des règles actives. Le cumul déjà produit et les poissons dans les filets sont conservés. |
| Fermeture stricte de pêche | Rejet atomique si un cycle compatible avec une immersion future ou déjà engagé subsiste sur les mailles. Le diagnostic désigne le filet et distingue cycle engagé et cycle programmé. Une suspension du cycle futur peut être jointe à la fermeture. |
| Limites réglementaires actuelles | L’intervention prend effet à la date fermée de la session. L’utilisateur fixe la fin par une réouverture ultérieure. La programmation automatique d’une plage future et l’édition des interdictions nautiques en direct restent à développer. Les contraintes nautiques matérialisées continuent de régir les trajets. |
| Pêche | Suspension et réactivation de cycles entièrement futurs par pirogue. Une opération commencée poursuit son itinéraire et son calendrier. Un cycle terminé peut être programmé à nouveau sur la même pirogue avec le même filet, les mêmes durées et le même itinéraire, après prolongation si nécessaire. La répétition est ouverte aux programmes dépourvus de calendrier initial de réserves, avec contrôle des conflits stricts courants. |
| Écologie | Variation expérimentale du taux de croissance ou de la capacité de charge dans une maille dont le modèle de réaction existe. Les sources de paramètres changent le dérivé sans accroître ou retirer le stock instantanément. Le facteur de diffusion, la capturabilité et les flux externes de biomasse restent fixes. |
| Structure | Les modèles, connexions, observateurs et HSM vivent sur le graphe préparé. Les sources constantes et les voies nautiques existantes sont réarmées. L’ajout dynamique d’acteurs, la construction d’itinéraires en session et la redistribution d’une destination pour un cycle individuel restent à développer. |

## Persistance, rejeu et filiation

Le catalogue 11F stocke l’entrée initiale, la charge exacte, le runner utilisé, les segments acquittés, les observations, les événements de mobilité, les opérations de pêche et les transferts. Le journal associe à chaque décision appliquée ou rejetée la proposition originale, la provenance déclarée, l’heure de décision, la date effective, les paramètres successifs et les empreintes de l’état avant/après. Les commandes en attente et les réponses durables permettent de reconnaître la perte d’un processus. L’export/import JSON d’atelier vérifie l’intégrité des objets et la charge matérialisée. L’import refuse d’écraser un identifiant dont les données diffèrent. Les nouveaux échanges HTTP sont réservés au profil local et filtrent l’origine, l’hôte et les requêtes navigateur.

Une variante repart de la charge initiale exacte et du même binaire. Elle rejoue jusqu’à la séquence sélectionnée et compare chaque SHA-256 scientifique. Les empreintes couvrent les valeurs, les dates, les états physiques et les événements, avec exclusion des identifiants de transport et du temps de calcul. Un condensat cumulatif de la trace inclut les dates, l’ordre des transitions et les valeurs binaires des émissions à chaque bag. Le parent reste consultable et la filiation enregistre sa référence, la date, la séquence et le SHA-256 du passé commun.

L’instantané moteur et les témoins historiques de clonage et de sérialisation ont été examinés. La restauration persistante de l’ensemble **moteur et collecteurs Guiers** demeure non implémentée. La reprise durable disponible est le rejeu contrôlé, sous réserve d’une charge et d’un runner identiques. Le catalogue conserve aussi les archives terminées et les brouillons 11F. Un brouillon de campagne peut être rouvert dans le formulaire pour éditer sa configuration.

## Témoins scientifiques G01 à G18

| Témoin | Classement et résultat |
| --- | --- |
| G01, G02 | Qualifiés sur le témoin isolé. L’avance continue et les pauses avant la pose, pendant l’immersion, à la relève, au retrait et entre événements donnent la même trace physique, les mêmes événements et le même état final. |
| G03 | Qualifié sur le témoin isolé. Extensions successives J2 → J7 → J14 avec filet immergé à J2 et égalité exacte à l’exécution continue jusqu’à J14. |
| G04, G05 | Qualifiés sur le système isolé. Pression de 100, 25, 0 puis 100 % pendant l’immersion. Effort de 108 km·h, biomasse estimée à 89,359729369 kg contre 89,359734711 kg analytiques. Le bilan et les inventaires restent cohérents. |
| G06 | Qualifié sur le témoin de programme futur. Suspension après récupération et réactivation avant départ. La réactivation rétablit la trajectoire témoin. |
| G07 | Non implémenté pour le retargetage d’un cycle. Le choix de l’activité parmi les programmes déjà matérialisés reste possible. |
| G08, G09, G10 | Qualifiés sur le témoin isolé. Rejet d’une fermeture stricte incompatible et d’un groupe partiellement invalide. Une décision à la relève préserve le transfert et les cumuls. |
| G11, G13 | Qualifiés par rejeu d’une intervention sur les campagnes de 10, 100, 200 et 306 pirogues. Deux variantes d’un même parent ont le même SHA-256 du passé commun. Les pressions de 25 et 75 % produisent respectivement 11,216506 et 12,236520 kg à J1,15, avec réouverture du parent et vérification de son dernier état. |
| G12 | Non implémenté pour l’état complet Guiers. Les tests d’instantanés historiques ne constituent pas une qualification de la restauration de cette session. |
| G14 | Qualifié. Export, réouverture, import dans un catalogue isolé et rejet d’un objet altéré. |
| G15, G16 | Qualifiés dans un catalogue isolé. La perte du processus préserve les acquittements et signale l’interruption. Suspension pendant un calcul, attente de 181 s avec le même processus, reprise et annulations en cours de calcul ou depuis une pause vérifiées. |
| G17 | Qualifié sur le témoin isolé. Cycle ajouté par réarmement du modèle existant à J15, retrait à J17, transfert unique et effort cumulé de 384 km·h. |
| G18 | Qualifié sur une maille avec croissance. Passage à 0,2 j⁻¹ et 50 kg/km² à J2, continuité du stock et 42,827954978 kg à J7, vérifiés face à la logistique par morceaux. |

### Oracle indépendant et bilan

Le banc analytique évalue `B(t) = B0 × exp(−β/A × ∫φL dt)` avec les ruptures de pression datées. L’oracle NumPy RK4 réutilise l’intégrateur indépendant 11D.1, reconstruit chaque événement à partir des étapes nautiques matérialisées et ajoute toutes les dates de décision. Il vérifie stocks, densités, flux, captures, transferts et convergence entre deux pas. Les bilans du runner testent `B_libre + B_filets + B_récupérée − R_cumulée = B_initiale` en conservant l’identité des bénéficiaires.

Pour le témoin final de 100 pirogues, le maximum de l’écart de stock est 0,00431 kg, l’écart de capture totale 0,0000874 kg et le résidu du bilan 5,46 × 10⁻¹² kg. Les écarts maximum de densité de 0,07713 kg/km², de densité RMS de 0,00910 kg/km² et de flux de 0,00386 kg/j dépassent les seuils historiques de 0,01, 0,003 et 0,001. Les trois maxima se produisent à J0,04813531056, avant la première pose. En C0190, `B/A` vaut 20,07728 kg/km² alors que le signal quantifié lu au gain vaut 20 kg/km². La commande historique `--guiers-coupled`, rejouée avec la même date d’observation ajoutée à la charge, produit exactement les mêmes valeurs de maille. Le phénomène préexiste à la pause et à l’intervention. Les sorties quantifiées et les intégrales natives de flux sont conservées avec leurs valeurs d’origine.

[Banc natif](build-atelier-11g/verification-finale.log) · [RK4 du témoin](build-atelier-11g/oracle-temoin.log) · [RK4 des flottes](build-atelier-11g/oracle-flottes.jsonl) · [RK4 de la flotte de 1 000](build-atelier-11g/oracle-1000.jsonl) · [Charge témoin de comparaison](build-atelier-11g/oracle-baseline-native.json) · [Variantes et banc de processus](build-atelier-11g/processus-branches.log)

### Flottes et ressources

Campagnes à trois cycles et relèves, sur sept jours, avec trois décisions de pression et la première appliquée simultanément aux filets immergés. Le calcul reste couplé sur H.

| Pirogues | Captures kg | Effort effectif dans H km·h | Bags physiques | Archive JSON |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 8,577776 | 962,727 | 55 606 | 3,26 Mo |
| 100 | 16,406078 | 9 627,267 | 57 831 | 8,48 Mo |
| 200 | 16,545085 | 19 254,534 | 58 848 | 14,61 Mo |
| 306 | 16,587101 | 29 459,438 | 59 556 | 20,93 Mo |
| 500 | 16,619768 | 48 136,336 | 61 273 | 32,49 Mo |
| 1 000 | 16,646095 | 96 272,672 | 65 688 | 63,25 Mo |

Les durées de calcul mesurées dans la matrice sont comprises entre 0,21 s et 91,37 s. L’export d’archive et les temps d’aller-retour HTTP sont mesurés séparément. Sur le témoin isolé à 100 pirogues, le RSS du processus API de test est de 151 Mo pendant la pause. Le runner suspendu occupe 111 Mo en mémoire résidente avant et après 181 s, avec un pic de 112 Mo. L’annulation libère l’emplacement de calcul. Les commandes de rejeu et d’archivage dépendent du nombre de segments durables, comme le montrent les mesures. [Attente et mémoire](build-atelier-11g/processus-attente.log)

| Nature de la limite | Observation |
| --- | --- |
| Garde configurable | Profil de 1,5 Gio de mémoire Windows par runner, 160 Mio pour une réponse, 5 000 000 de valeurs d’observation, 32 Mio d’entrée native. La capacité allouée et les temps réels sont consignés. |
| Garde historique d’API | Le contrôle mémoire initial réutilisé demande 2 550 136 832 octets libres dans le profil de démonstration. Pendant les qualifications concurrentes, une exécution Desktop a rencontré 2 139 090 944 à 2 482 941 952 octets disponibles. Cette garde est opérationnelle. |
| Domaine effectivement essayé | 10 à 1 000 pirogues, même référentiel et mêmes cycles, avec pression datée et bilan contrôlé pendant sept jours. Les témoins isolés couvrent J14 et J30, avec cycle ajouté à J15 dans un essai séparé. H atteint J30 avec 100 pirogues et le programme initial de sept jours. |
| Limite technique démontrée | Les collecteurs externes au dump empêchent de déclarer une restauration complète avec le format binaire seul. Aucun maximum intrinsèque de flotte ou de durée n’a été établi. |
| Limitation numérique | Les trois critères précoces détaillés ci-dessus restent en échec. Le diagnostic J de positivité et les limitations des horizons longs restent applicables. |

[Matrice de charge et temps](build-atelier-11g/flottes.json) · [Journal des essais](build-atelier-11g/flottes.log)

## Diagnostic des traces QSS et de 8J

`exact-historical-and-instrumented-qss-traces` échoue encore. Les 36 en-têtes des configurations du driver concordent. Pour les observations `X(t)`, les 324 dates et leur ordre concordent, et 110 valeurs diffèrent. Les sorties `y0` comportent 96 émissions dans l’exécutable de référence et 116 dans le noyau courant, avec des différences dans les dates et les valeurs. Au premier écart, la date de l’émission reste 0,75 j, avec une valeur passant du double immédiatement supérieur à 2 vers 3. Le test interne d’équivalence instrumenté/sans instrumentation passe. Les binaires 10F-R.1, 11E et 11G donnent une trace identique avec le même driver. L’écart se situe entre ces trois versions et la référence figée du test 8P-Bis, dans les valeurs et les événements physiques.

Le test réflexif des deux occurrences imbriquées 8J reproduit `[[8,0,1],[8,0,2]]` contre `[[10,0,1],[10,0,2]]` sur les trois exécutables 10F-R.1, 11E et 11G sous le même Node. Aucun oracle n’a été retouché.

Les charges historiques J avec croissance 0 et 0,1 j⁻¹ reproduisent chacune, après activation de leur version native de réaction, le texte exact du diagnostic `NUMERICAL_DOMAIN` archivé par 11F. [Positivité J croissance 0](build-atelier-11g/J-r0-7j-native.json) · [Positivité J croissance 0,1](build-atelier-11g/J-r0.1-7j-native.json)

[Différentiel QSS](build-atelier-11g/qss-diagnostic.txt) · [CTest observateurs](build-atelier-11g/ctest-observateurs.log) · [8J 10F-R.1](build-atelier-11g/8j-build-graphe-10f-r.log) · [8J 11E](build-atelier-11g/8j-build-atelier-11e.log) · [8J 11G](build-atelier-11g/8j-build-atelier-11g.log)

## Recette et traçabilité

| Exigence | Preuve |
| --- | --- |
| Protocole, causalité, prolongation en mémoire | `scripts/guiers/verifier-11g.mjs`, G01 à G10, G17 et G18 |
| Branche, archives et durée de vie des processus | `verifier-11g.mjs` et `qualifier-11g-processus.mjs`, G11 à G16 |
| Domaine scientifique et ressources | `oracle-11g.py`, tableaux G01 à G18 et matrice de charge |
| Contrat de lancement et identité | `scripts/guiers/atelier-11g.ps1`, sonde 10D, négociation 11G, binaire et endpoints |
| Ergonomie expérimentale | Suite Chromium Desktop aux trois résolutions de `AGENTS.md`, avec vérification des parcours 11B |

Les 21 tests CTest du moteur passent. La suite des observateurs passe 13/14. La matrice runner isolée passe 73/76, puis les deux tests 6D et graphe générique passent après copie de la topologie requise. Le cas 8J reste en échec. Les suites Node/API/TCP passent 134/138 dans la matrice isolée puis 4/4 pour les compléments, après remise en place de la silhouette, du dossier SIG et du runner de référence. Vitest passe 736/737 dans la matrice et 25/25 au rejeu du fichier qui avait échoué. Le SIG passe 24/26 avec deux écarts de décimales sur la régénération des fichiers géographiques par le Python disponible. Les données versionnées utilisées par l’atelier passent la vérification d’empreintes.

Chromium Desktop sous Windows passe 3/3 pour 11G et 9/9 pour 11B, aux dimensions 1366 × 768, 1920 × 1080 et 2560 × 1440. Les premiers tests 11G ont demandé des sélecteurs plus précis. La première recette combinée a ensuite rencontré la garde mémoire durant la matrice de flottes. La recette de clôture a réussi après la fin des calculs concurrents. Les quatre tests de 11E passent. Les trois tests de lecture 11F passent, dont l’inspection de l’archive à 1 000 pirogues. Le test 11F qui ajoute une note privée à une archive n’a pas été rejoué sur le catalogue persistant. L’échange d’archives 11G est qualifié séparément dans un catalogue isolé.

[Moteur](build-atelier-11g/ctest-moteur.log) · [Runner](build-atelier-11g/ctest-runner.log) · [Runner isolé](build-atelier-11g/ctest-runner-rejeu.log) · [Compléments 6D](build-atelier-11g/ctest-6d-rejeu.log) · [Node et API](build-atelier-11g/node-api-rejeu.log) · [Compléments API](build-atelier-11g/node-api-complements.log) · [Vitest](build-atelier-11g/vitest.log) · [Vitest isolé](build-atelier-11g/vitest-rejeu.log) · [SIG](build-atelier-11g/sig.log) · [Chromium 11G et 11B](build-atelier-11g/playwright-11g-final.log) · [Chromium 11E](build-atelier-11g/playwright-heritage.log) · [Chromium 11F](build-atelier-11g/playwright-11f-relecture.log)

## Démonstration et lancement effectif

L’[atelier interactif](http://127.0.0.1:4420/guiers-natif?interactive=1) écoute en HTTP sur le port **4420**. L’[API locale](http://127.0.0.1:4421/api/v1/health) écoute sur le port **4421**. La [sonde d’identité](http://127.0.0.1:4421/api/v2/guiers-atelier/status) annonce le runner SHA-256 `f731221cb96bec8f4b517ac1bf23c26118bbf58bdcbdfef1fef08fbd5cac515b`. La session Windows est `11g-20261207-061527-20423e84`. Les anciens services ont été arrêtés par leur signal de session. Le catalogue persistant reste `D:\these\irritator\.guiers-experiments`.

Le [témoin de 100 pirogues](http://127.0.0.1:4420/guiers-natif?interactive=1&session=eb510e2c-ab6c-4b7e-b1bf-0276d6fad554) a été initialisé, avancé et suspendu à J0,75 avec 100 filets encore immergés. Trois décisions ont été appliquées, puis la simulation a été prolongée à J7, terminée, archivée et relue. Sa charge native vaut `f0092c0239a4c9c0478f94fc01597a5cbc3091acdc88acc7cadd8e7918077ef4`. La [variante](http://127.0.0.1:4420/guiers-natif?interactive=1&session=6493a434-1aa8-47d8-9039-e59ef4fa5fb7) se branche à la séquence 8 avec le passé commun `337300a59bde0f8aeb415b24c087073f41e2503cce8db141669106b656162620`.

Pour une démonstration vivante, initialiser la campagne de dix pirogues, avancer à J0,75 et sélectionner des mailles sur la carte. Examiner le conflit en fermeture stricte. Choisir une pression résiduelle, enregistrer la proposition, appliquer la décision et poursuivre. Le plein écran cartographique conserve les villages, les ports de l’atelier et la légende. La chronologie permet de retrouver les observations et les décisions archivées. Le bouton de rejeu dans l’archive permet de comparer une variante issue d’une date acquittée.

[Lancement et talon du témoin](build-atelier-11g/lancement-final.log) · [Journaux des services](build-atelier-11g/sessions/20261207-061535-4420-5968) · [Captures Desktop](build-atelier-11g/playwright-qualification)

```powershell
.\scripts\guiers\atelier-11g.ps1 -Verifier
.\scripts\guiers\atelier-11g.ps1 -Arreter -PortWeb 4420
.\scripts\guiers\atelier-11g.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Ajouter `-SansNavigateur` pour démarrer sans ouvrir de fenêtre.

## Travaux à considérer après 11G

Qualifier d’abord le signal quantifié en début de trajectoire et remédier au cas 8J avec un oracle indépendant. Étendre ensuite la restauration aux collecteurs Guiers, les variantes de routes au programme futur et la qualification à des décisions datées et à des horizons plus longs. L’étude de ces extensions reste distincte de l’exécution de 11G.
