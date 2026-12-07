# Irritator · Incrément 11D · Campagnes de pêche, flottes et stratégies spatiales

## Verdict

**GO sous réserves** pour les campagnes multipériodes sur le catalogue G1–G3, dans les budgets de chaque parcours. La recette utilise H et le moteur natif Irritator. Le catalogue contient deux secteurs et n’offre ni couverture générale du lac ni création interactive de nouveaux tracés. Une pirogue termine le retrait et le débarquement avant d’entamer son cycle suivant. Les programmes à immersions simultanées sur plusieurs filets d’une même pirogue restent à qualifier.

## 1. Point de départ et audit

Branche `atelier01`, arbre initial propre au commit `cf2320053621384e7d2f34d72f02d7c16c8828f7`. Référence scientifique 10F-R.1 au commit `6a910c86c2b9ab7694f09a9df36d0699a3852021`.

| Références relues | Acquis repris en 11D |
| --- | --- |
| 8A, 8B et 8B-UI | Graphe hypothétique de navigation en EPSG:32628, vitesse physique en km/h, arrivée observée sur les files DEVS, états HSM du filet, effort intégré hors des déplacements. |
| 8B-SIG et 8B-R | Géométries figées et raccordements qualifiés. Les fermetures de pêche et les interdictions de navigation ont des effets distincts. Les réserves sont définies sur des cellules H et des intervalles `[début, fin[`. |
| 8C.1 et 8C.2 | Couplage diffusion–prélèvement, écritures natives de transfert et suivi des stocks libre, retenu et récupéré. Les dates de transfert observées suivent la fermeture du sac d’événements QSS3/HSM. |
| 9A-N et 9B.1–9B.4 | Propriétaires, opérateurs et bénéficiaires distincts dans les contrats. Les comptes et choix réflexifs restent accessibles dans les parcours historiques. Les stratégies de 11D matérialisent un programme exogène. |
| 10F-R.1, 11A, 11B et 11C | Scénarios et archives, contrôles numériques, navigation temporelle, projection Desktop, ports d’atelier et profils écologiques H. |

Le contrat des filets figurait déjà dans `web/packages/contracts/guiers-fishing.ts`. La compilation nautique et la lecture se trouvent dans `web/apps/api/src/services/guiers-fishing.ts` et `guiers-mobility.ts`. Les plans couplé et écologique passent par `guiers-coupled.ts` et `guiers-ecology.ts`. Le runner construit les chaînes de navigation et l’automate des filets dans `web/engine/runner/guiers-mobility.cpp`. Le couplage et le registre des transferts sont dans `guiers-coupled.hpp` et `guiers-recovery.hpp`. Le raccordement des ports est contrôlé dans `web/packages/contracts/guiers-ports.ts`.

## 2. Architecture et modèle physique

Le contrat `guiers-campaign` v1 décrit les acteurs, les pirogues, leurs équipements physiques, un calendrier par pirogue, les réserves et les référentiels associés. Il conserve les empreintes du domaine et de la géométrie H, l’identifiant du graphe nautique, la date d’origine UTC et la provenance. L’aperçu rapporte pour chaque cycle l’équipement, l’instance native, la destination, les candidats, les opérations, les dates prévues et leur effort.

Un filet physique peut participer à plusieurs cycles successifs. Chaque épisode d’immersion reçoit une instance native dédiée qui fige géométrie, longueur, immersion souhaitée et maille descriptive. La pirogue peut revenir au port entre les opérations ou rester sur site. Le premier trajet part du port demandé. Après le retrait, le trajet peut aboutir à un port distinct, d’où la pirogue repart au cycle suivant. La compilation vérifie l’immobilisation et la disponibilité de la pirogue jusqu’à ce débarquement. Le nombre de trajets comptabilise les chaînes d’opération, retour éventuel compris. Une opération sur place peut avoir zéro segment nautique.

L’automate natif de 8B supporte `undeployed → active → retained → retained → removed`. Un redéploiement était déjà possible avec les caractéristiques figées du contrat historique. Une relève conserve l’immersion et déclenche le transfert des poissons présents. Le retrait met fin à l’effort et transfère le reliquat. Les opérations sont instantanées à l’arrivée sur le site. L’effort mesuré provient des intervalles observés nativement. L’effort prévu suit `Σ L × T` en km·h. La maille est descriptive.

## 3. Programmer les cycles

La génération collective propose un nombre de pirogues inscrites et actives, des propriétaires distribués en alternance ou par groupes, plusieurs ports de départ, une vitesse, des équipements et un calendrier. La génération utilise des identifiants `U001`, `P001`, `F001` et des cycles `C001` par pirogue. Le mode individuel ouvre un seul programme à la fois. Il permet l’édition des identifiants, des ports, des équipements, des départs, des destinations, des relèves et des retraits. Les cycles peuvent être ajoutés, dupliqués, supprimés ou remplacés par un modèle sur une sélection. Le programme distingue les pirogues inscrites et les pirogues effectivement actives.

| Calendrier | Règle |
| --- | --- |
| Nombre fixe | Nombre demandé, puis départ du cycle suivant dès le retour effectif. |
| Intervalle régulier | Nombre demandé avec heure de départ imposée par l’intervalle. |
| Calendrier explicite | Liste de départs absolus par rapport à la date UTC de référence. |
| Après retour et repos | Départ suivant à la fin du trajet de retrait augmentée du repos demandé. |

Le planificateur calcule les durées de navigation à la vitesse saisie. Les relèves et le retrait sont datés depuis la pose effective, puis convertis en départs nautiques. Un départ trop rapproché, une relève inaccessible dans le temps demandé, un équipement indisponible ou un retour au-delà de l’horizon déclenchent un rejet explicite. La date réelle observée est présentée à côté de la date planifiée. La fin d’un cycle est datée au débarquement.

## 4. Destinations, ports et réserves

La destination fixe utilise une géométrie commune. La destination manuelle est choisie par cycle et peut remplacer une affectation automatique. Le tirage spatial versionné `mulberry32-v1` parcourt les pirogues par identifiant et les cycles dans l’ordre de leur programme. Pour chaque tirage, la liste des géométries est triée par identifiant après contrôle de faisabilité nautique, temporelle, géométrique et réglementaire. La configuration exportée conserve la graine et le catalogue de départ. L’export natif conserve aussi l’algorithme, la liste admissible par cycle et le résultat.

La répartition équilibrée ou personnalisée en pourcentage utilise les plus forts restes, avec départage par identifiant de géométrie. Les quotas d’effectifs doivent totaliser le nombre de cycles automatiques. Les quotas sont consommés en privilégiant le plus grand quota restant parmi les géométries admissibles. Une incompatibilité donne lieu à un rejet. L’affectation n’effectue pas de recherche globale avec retour arrière.

Les géométries G1 (Z1, centre, 2 km), G2 (Z2, nord, 2 km) et G3 (Z2, nord, 1 km) conservent leurs coordonnées, longueurs, raccordements et portions historiques. Le passage au contrôle de domaine et d’intersection de 8B-SIG reste une exigence pour un nouveau tracé. Les points expérimentaux X1 à X4 et les ports d’atelier confirmés qui leur correspondent exactement peuvent être choisis, en respectant le type embarquement ou débarquement. Les autres ports restent consultables dans l’éditeur 11B. La qualification d’un raccordement plus général et la stratégie de proximité sont ouvertes.

Le validateur 8B-R vérifie les allers, retours et présences, les opérations et toute la durée de l’immersion. Une restriction apparue après le départ peut exclure une destination. Une fermeture totale produit un rejet explicite, sans réaffectation à une géométrie hors catalogue. Les activités au repos sont définies avant le calcul. Une réserve active dans l’atelier a priorité sur la réserve du fichier. Les dates d’activation restent relatives à l’origine de la simulation. La carte d’aperçu indique l’état au jour 0, et le calendrier porte les dates vérifiées.

## 5. Parcours, reproductibilité et échanges

Le même `FishingRequest` v1, complété par un champ facultatif `returnSite`, est utilisé dans les trois parcours. La pêche autonome exécute `--guiers-fishing`. Le parcours historique exécute `--guiers-coupled` avec croissance nulle. Le parcours écologique exécute le même runner avec les mécanismes 11C activés, sur l’horizon de 0,1 à 7 jours et dans le domaine numérique conservé. Viablab reste en aperçu. Les paramètres couplés et écologiques sont pris dans les contrôles du parcours sélectionné. Le résultat identifie le parcours et le SHA-256 du runner.

`POST /api/v2/guiers-campaign/preview` produit un plan horodaté, la configuration métier, le programme de pêche et la charge native exacte. `POST .../run` reçoit son jeton et exécute l’objet préparé, avec le même SHA-256, conservé dans une mémoire bornée à huit plans pendant au plus trente minutes. Une modification de la configuration ou du parcours requiert un nouvel aperçu. Après redémarrage de l’API, les fichiers de campagne permettent de revalider le programme.

`POST .../export` retourne un document `guiers-campaign` v1. `POST .../import` vérifie le format, la version, les référentiels et le SHA-256 de la configuration normalisée. Celui-ci utilise du JSON UTF-8 compact à clés triées, avec pirogues, acteurs, équipements, candidats et réserves dans un ordre canonique. L’ordre des cycles est celui du programme demandé. Le fichier `guiers-campaign-native` v1 contient le programme inspectable, sa commande et `payload`. L’empreinte native couvre `JSON.stringify(payload)` en UTF-8. Le témoin `verifier-11d.mjs` et le banc `qualifier-11d.py` rejouent des charges natives sans reformuler les opérations. [Contrat](web/packages/contracts/guiers-campaign.ts) · [Planificateur](web/apps/api/src/services/guiers-campaign.ts) · [API](web/apps/api/src/routes/guiers-fishing.ts)

## 6. Résultats scientifiques

| Témoin | Résultat |
| --- | --- |
| D1 | Pose, relève et retrait aux dates de 8B. **48 km·h** pour un filet de 2 km pendant 24 h. |
| D2 | Un filet physique réutilisé dans trois épisodes de 24 h à deux jours d’intervalle. **144 km·h** observés. |
| D3 | G1 → G2 → G1, 24 h, 36 h, 18 h. Départs à 6, 48 et 108 h. **156 km·h** observés. Débarquement X2 observé dans la trace native, avec maintien sur le lieu de pêche pendant le cycle au nord. |
| D4 | **192 km·h** pour 96 h. Relèves à 24, 48, 72 h puis retrait. Transferts d’environ 0,489619, 0,470849, 0,454601 et 0,440425 kg. Total récupéré 1,855494 kg, retenu final nul et stock libre 3 491,903744 kg. Résidu du bilan inférieur à 10⁻⁸ kg. |
| D5 | Comparaison appariée ci-dessous, croissance et diffusion actives. |
| D6 | Même graine et ordre canonique donnent le même programme et la même empreinte. Les graines 75 et 76 changent le programme du témoin à deux candidats admissibles. |
| D7 | Fermeture totale testée sur les cellules de H. Rejet explicite par l’aperçu. |
| D8 | Une fermeture de G1 après la pose l’exclut du tirage. La fin de fermeture avant pose redonne accès à G1. |
| D9 | La flotte de réduction garde dix pirogues et cinq programmes actifs. Les cinq pirogues au repos ont zéro trajet, distance et effort. |
| D10 | Progression mesurée par parcours et refus détaillés dans la section suivante. |

Pour D5, deux cycles de 24 h sont réalisés par chaque pirogue active avec un filet de 2 km. Les trois variantes partagent les conditions initiales et le calendrier. Les captures récupérées sont égales aux captures cumulées en fin d’horizon dans ces trois campagnes fermées.

| Variante | Effort Z1 / Z2 (km·h) | Captures et récupération (kg) | Biomasse libre (kg) | Production nette (kg) | CPUE kg/(km·h) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 concentrées | 960 / 0 | 8,221141 | 5 911,595206 | 2 426,057109 | 0,008564 |
| 5 actives | 480 / 0 | 4,915016 | 5 916,968295 | 2 428,124073 | 0,010240 |
| 10 réparties | 480 / 480 | 25,765529 | 5 891,581553 | 2 423,587844 | 0,026839 |

Le bilan écologique compare `libre + retenu + récupéré − production` à la biomasse initiale. Les résidus locaux et le bilan des trois stocks passent à 10⁻⁸ kg. La CPUE divise les captures cumulées par l’effort cumulé à la date d’observation des captures. À effort nul, la CPUE est indisponible. La navigation, la distance, l’effort et les états des cycles sont lus à la date de consultation. [Recette et témoins TCP](build-atelier-11d/recette-campagne-final.log)

## 7. Montée en charge et budgets

| Flotte | Cycles par pirogue | Mobilité seule | Pêche autonome | Sans croissance | Avec croissance |
| ---: | ---: | --- | --- | --- | --- |
| 1 | 2 | OK | OK | OK | OK |
| 5 | 3 | OK | OK | OK | OK |
| 10 | 2 | OK | OK | OK | OK |
| 25 | 1 | OK | OK | OK | OK |
| 50 | 1 | OK | OK sur site | OK sur site | OK sur site |
| 100 | 1 | OK | OK sur site | Rejet de collecte | Rejet de collecte |
| 200 | 1 | Rejet du plafond de 100 | Rejet pirogues, instances et trajets | Même rejet | Même rejet |
| 306 | 1 | Rejet du plafond de 100 | Rejet pirogues, instances et trajets | Même rejet | Même rejet |

Avec navette pour la pose, la relève et le retrait, 50 pirogues dépassent le budget à 9 990 étapes pour 9 900 disponibles. À 100, le rejet survient à 9 720 étapes pour 9 700 disponibles. Avec maintien sur site, 100 pirogues totalisent 9 000 étapes et 300 chaînes d’opération. Leur collecte couplée est estimée à 1 379 840 valeurs sans croissance et 1 727 572 avec croissance, au-delà de 1 000 000. Les résultats ne sont pas obtenus par addition de sous-flottes indépendantes.

| Cas | Préparation / routage (ms) | Natif (ms) | Config. / réponse HTTP (octets) | Pic natif (Mio) | Modèles / connexions / opérations |
| --- | ---: | ---: | ---: | ---: | ---: |
| 25 navettes, autonome | 35 / 28 | 66 | 211 199 / 3 374 164 | 22,6 | 6 850 / — / 75 |
| 25 navettes, diffusion et pêche | 31 / 15 | 254 | 292 575 / 3 807 405 | 28,5 | 11 516 / 13 826 / 75 |
| 25 navettes, écologie 11C | 39 / 26 | 563 | 313 251 / 4 313 747 | 33,9 | 16 006 / 19 663 / 75 |
| 50 sur site, écologie 11C | 24 / 9 | 553 | 257 151 / 3 389 298 | 30,5 | 14 681 / 19 063 / 150 |
| 100 sur site, autonome | 27 / 17 | 73 | 300 425 / 4 760 317 | 28,2 | 9 400 / — / 300 |

Ces mesures ponctuelles dépendent des trajets, du pas d’observation et des autres charges du poste Windows. La génération collective de ces cas prend environ 0,3 à 2,2 ms. À 50 pirogues sur site en écologie, la construction prend 8,8 ms, l’initialisation 400,6 ms et la boucle 143,1 ms. Le journal de progression conserve aussi les durées HTTP, la collecte, les transitions, les messages et les volumes de l’aperçu. Les pics mémoire proviennent du rejeu direct du même programme et de `GetProcessMemoryInfo`.

Les plafonds historiques incluent 100 pirogues, 100 filets natifs, 300 opérations, 10 000 étapes nautiques sous budget partagé, 1 000 contributions spatiales, 512 Kio de charge native, 1 000 000 de valeurs observées, 500 000 pas physiques et 2 000 micro-pas par date. Le serveur borne les réponses de campagne à 8 Mio. Les 200 à 306 pirogues peuvent être préparées et exportées dans les plafonds métier de 306 cycles et 1 000 équipements. [Progression TCP](build-atelier-11d/progression.json) · [Mémoire native](build-atelier-11d/memoire-native.json) · [Programmes du banc](build-atelier-11d/programmes-banc)

## 8. Recette Desktop et non-régression

Les **20 tests Chromium Desktop** de 11A à 11D passent sur la version reconstruite sous Windows. Les matrices à 1366 × 768, 1920 × 1080 et 2560 × 1440 contrôlent la flotte et le calendrier, l’édition et la recherche au clavier, l’import/export, le lancement natif dans les trois parcours, la lecture, les noms et couches SIG, les ports, les réserves et le plein écran. Les trois tests de projection 11D bloquent les ressources externes et contrôlent le débordement du document et la taille du texte projeté. La projection sur un vidéoprojecteur physique reste à vérifier.

La qualification comprend 21 tests CTest moteur, 45 bancs natifs ciblés, 737 tests Vitest, 26 tests SIG, 130 tests API historiques et cinq tests 11D de génération, calendrier, réserve et TCP. TypeScript valide les deux applications. Les scénarios anciens contenant des dimensions de smartphone ou tablette ont été écartés. Le runner a été recompilé en Release en réutilisant l’archive moteur 10F-R.1. Le rejeu CTest moteur utilise la compilation 11C du noyau, dont les sources sont identiques sur la branche pendant 11D. [CTest natif](build-atelier-11d/ctest-natif.log) · [CTest moteur](build-atelier-11d/ctest-moteur.log) · [Vitest](build-atelier-11d/vitest-final.log) · [SIG](build-atelier-11d/sig.log) · [Journal Desktop](build-atelier-11d/playwright-final.log) · [Captures Desktop](build-atelier-11d/playwright-final)

Le rejeu complet de l’enveloppe CTest du runner a rencontré une restriction d’écriture sur les anciennes sorties de `web/dist`. Les suites Node pertinentes ont été rejouées dans une copie de qualification. Les 283 cas réussis au premier passage et les trois cas repris après ajout des ressources de test locales couvrent la sélection de 286 cas. Les quatre tests historiques API dépendant d’un actif SIG ou du runner historique passent après ajout des ressources au rejeu. Le comparatif 10F concorde entre l’API et l’exécution directe, y compris pour le collectif et la sélection de modèles. [Runner Node](build-atelier-11d/runner-node.log) · [Complément runner Node](build-atelier-11d/runner-node-complement-final.log) · [API](build-atelier-11d/api-regression-final.log) · [Complément API](build-atelier-11d/api-regression-complement.log) · [Rejeu 10F](build-atelier-11d/rejeu-10f.log)

## 9. Démonstration et lancement

Ouvrir le configurateur depuis [l’atelier local](http://127.0.0.1:4420/guiers-natif?campagne=1). Pour rejouer D2, sélectionner **Génération collective**, choisir trois cycles espacés de 48 h et conserver G1, un seul filet physique, une immersion de 24 h et l’horizon de sept jours. Générer, valider, puis lancer. L’aperçu affiche le détail de chaque opération, les trajets et les 144 km·h prévus. Le résultat natif permet de vérifier l’effort observé. Pour simuler les captures avec croissance, ouvrir **Configuration écologique du lac**, activer la pêcherie, ouvrir le panneau de campagne et valider de nouveau la même configuration commune.

La construction Release nécessite les dépendances déjà installées, Node 24 et un shell de développement Visual Studio x64 avec Ninja. Les ressources cartographiques et archives sont locales. Les anciennes livraisons conservent leurs répertoires.

```powershell
cmake -S web/engine/runner -B build-atelier-11d/runner -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$((Resolve-Path build-graphe-10f-r-1/moteur).Path)"
cmake --build build-atelier-11d/runner --target irritator-runner
./scripts/guiers/atelier-11d.ps1 -Verifier
./scripts/guiers/atelier-11d.ps1
./scripts/guiers/atelier-11d.ps1 -Arreter
./scripts/guiers/atelier-11d.ps1 -Redemarrer
```

Le frontend reconstruit écoute sur 4420 et l’API sur 4421 dans la session Windows `20261207-014328-4420-28856`. La page de campagne répond HTTP 200 et reste ouverte dans le navigateur. `/api/v1/health` répond `ok` et `/api/v2/guiers-atelier/status` confirme le SHA-256 du runner `33eb31971b4303fc9b7dedd3b812adf1fbadfcd5409c6c4c4f81471a7175b600`. Le témoin TCP à quatre transferts confirme 192 km·h et un résidu maximal de `4,55 × 10⁻¹³ kg`. Les services restent actifs. Les journaux de session comprennent `web.log`, `web.stderr`, `api.log`, `api.stderr` et les sorties de compilation. [Lancement](build-atelier-11d/lancement-final.log) · [Vérification](build-atelier-11d/lanceur-verification-final.log) · [Témoin](build-atelier-11d/sessions/20261207-014328-4420-28856/campagne-temoin.json) · [Journaux de session](build-atelier-11d/sessions/20261207-014328-4420-28856)

## 10. Traçabilité et suites

| Demandes du cahier | État | Qualification ou réserve |
| --- | --- | --- |
| 3–4, audit et lancement permanent | Implémenté | Consigne ajoutée à `AGENTS.md`, script persistant vérifié sur Windows. |
| 5–11, flotte et équipements physiques, calendrier, relèves | Qualifié dans le domaine décrit | D1–D5 et D9. Cycles fermés et successifs par pirogue. |
| 12, stratégies spatiales | Qualifié sur catalogue | Fixe, manuelle, graine, équilibre et quotas. Recherche globale et proximité à qualifier. |
| 13–15, géométries, ports, réserves | Partiel | Catalogue et raccordements 11B conservés. Réserves strictes validées. Extension SIG et raccordement général ouverts. |
| 16–17, trois parcours et aperçu | Qualifié | Programme et SHA-256 conservés jusqu’au calcul, calendrier et carte. |
| 18–20, échelle et témoins | Qualifié aux limites observées | Mesures et rejets D1–D10. Horizons écologiques inchangés. |
| 21–22, résultats et formats d’échange | Qualifié | Effort, captures, production, stocks, CPUE, résidus, import et deux exports. Les fonctions économiques restent dans les parcours historiques. |
| 23–25, tests pertinents et preuves Desktop | Voir journaux de recette | Pas de dimension mobile. Validation avec projecteur physique ouverte. |
| 26–29, livraison, rapport et démonstration | Livré sous réserves | Pas de fraude, reprise ou changement de résolution dans le périmètre. |

Pour 11E, utiliser les témoins D4, D7 et D8 pour définir l’extension du respect des réserves et conserver les bilans de masse. Pour la montée en charge, reprendre D10 avec la même concurrence des pirogues sur le stock H et qualifier séparément les budgets de construction, de collecte et de réponse. Les futurs raccordements et les nouveaux tracés nécessitent des preuves SIG et nautiques de même niveau que celles du catalogue historique.
