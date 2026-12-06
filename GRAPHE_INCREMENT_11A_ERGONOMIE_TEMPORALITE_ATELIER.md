# Irritator · Incrément 11A · Ergonomie, temporalité et atelier du lac de Guiers

## Contexte, point de départ et audit

Ce lot prépare la présentation de simulations natives et d’expériences archivées dans les ateliers participatifs avec les pêcheurs du lac de Guiers. Il traite la terminologie, la configuration temporelle, la lecture, la projection et la sélection des réserves.

La branche de travail `atelier01` de `Edouard1er/irritator` part de `6a910c86c2b9ab7694f09a9df36d0699a3852021`. Au début de la recette du 6 décembre 2026, le HEAD local, `origin/atelier01`, `diffusion` et `origin/diffusion` pointaient sur cette révision. Le rapport 10F-R.1 rattache le runner Release au commit `368fdb4aab912a6515c53aa70064263b37ed97ab` et la clôture aux tests intégrés après `dacce7029988706ef4c5bf501ce488cd8e20e42b`. Le ZIP 10F-R.1 préexistant était le seul fichier non suivi. Le code et les tests 11A sont enregistrés dans `b64b4c70`. [Qualification 10F-R.1](GRAPHE_INCREMENT_10F_R_1_QUALIFICATION_FINALE.md) · [Stabilisation 10F-R](GRAPHE_INCREMENT_10F_R_STABILISATION_GENERALE.md)

L’inventaire a couvert le laboratoire générique et la diffusion pondérée, la croissance logistique, la diffusion pure H, la mobilité, les activités de pêche, le couplage, le catalogue de croissance, l’atelier de décision et l’éditeur des réserves. Les sources examinées comprennent les contrats TypeScript, les routes Fastify, les lectures QSS et événementielles, les critères de conservation et les suites historiques. Les commandes de référence s’appuient sur CTest, les tests Node du runner et de Fastify, Vitest, `unittest` pour le SIG et Playwright Chrome. La base Vitest a donné 728 réussites sur 728 sous Node 24.22.3. [H et maillage](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) · [Observations et flux 7C](GRAPHE_INCREMENT_7C.md) · [Réserves 8B-R](GRAPHE_INCREMENT_8B_R_RESERVES.md) · [Transferts 8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [Catalogue de croissance](GRAPHE_INCREMENT_7D_2_UI.md) · [Vitest avant](build-atelier-11a/journaux/vitest-avant-rejeu.log)

## Architecture et fichiers

- `atelier-time.ts`, `use-playback.ts` et `playback-controls.tsx` fournissent les conversions, la navigation dans les dates, l’horloge continue et les commandes focalisées. `simulation-view.tsx` les fournit aux lecteurs génériques, à la diffusion pondérée, à la diffusion pure H et aux archives. La croissance logistique garde sa lecture entière quotidienne.
- `guiers-native.ts`, `guiers-native-workspace.tsx` et `guiers-native-readings.tsx` transmettent et valident la grille réellement demandée sur H. Les lectures scientifiques distinguent les 405 mailles agrégées des 449 portions aquatiques et populations représentées. La provenance d’une mesure du moteur reste indiquée par le terme « native ».
- `guiers-mobility.tsx` et `guiers-fishing.tsx` transmettent l’horizon du formulaire. Le programme, les vitesses physiques des pirogues et les géométries de filets proviennent des contrats existants. La relève intermédiaire et sa valeur de désactivation sont expliquées dans le formulaire.
- `guiers-coupled.tsx`, `guiers-coupled-display.ts` et `guiers-workshop.tsx` affichent les mécanismes actifs et le statut du résultat. L’intervalle de consultation agit sur la navigation par date. Les cartes lisent toujours les observations natives disponibles et les transferts datés.
- `guiers-reserves.tsx` et `geo-atlas-map.tsx` utilisent les identifiants des populations aquatiques du référentiel H. La carte distingue le brouillon et les fermetures validées. Le formulaire affiche l’effectif et la surface aquatique. Une réserve totale validée avec la flotte au repos est acceptée. Un programme de pêche interdit est rejeté par l’API avec HTTP 422 et `ACTIVE_RESERVE`.
- `guiers-logistic-experiment.tsx` conserve le dernier calcul associé à sa configuration quand l’utilisateur modifie une valeur ou quand une nouvelle demande échoue. Le changement de référentiel remonte un lecteur adapté au nouveau domaine.
- `atelier-11a.test.tsx` et `guiers-11a.spec.ts` ajoutent la recette du lot. Quatre tests historiques pointent désormais vers les nouveaux libellés accessibles. Leurs assertions scientifiques et leurs valeurs de référence sont celles des tests d’origine.
- `atelier-11a.ps1` réutilise `atelier-stable.ps1` avec un argument optionnel de répertoire de session. `qualifier-11a.mjs` exécute les témoins natifs et produit un compte rendu JSON.

## Contrats, horizons et comportement des lecteurs

Les fichiers de contrat, le code Fastify, le runner C++, les modèles DEVS et les ressources géographiques ou archivées ont la même provenance source qu’au commit de départ. Les champs utilisés dans les requêtes existaient déjà. `simulation.endDay` et `simulation.sampleStepDay` appartiennent au graphe générique. Le couplage reçoit `program.endDay` et `sampleStepDay`. La mobilité et la pêche autonome reçoivent leur `endDay`. Le backend applique les budgets existants, la compatibilité des opérations et les politiques de réserve.

| Espace | Horizon et observation | Vitesse nominale et navigation |
| --- | --- | --- |
| Laboratoire générique | Champ existant de 1 à 1 000 jours entiers, selon le budget de sortie. Pas existants 0,1, 0,5 et 1 jour. | 5 j/s. Chronologie du résultat, navigation sur la grille restituée. |
| Diffusion pondérée historique | Horizon et grille du scénario qualifié. | 5 j/s. Lecture continue et accès aux dates restituées. |
| Diffusion pure native H | De 1 à 100 jours entiers dans l’interface. 0,1, 0,5 ou 1 jour. Le parcours avec flux garde son réglage à 1 jour. | 5 j/s. Curseur indexé sur les observations exactes. |
| Croissance logistique autonome | Champ existant de 1 à 365 jours entiers, avec les limites de son moteur et de ses lots. Observation quotidienne. | Un jour par 300 ms, soit ≈ 3,333 j/s. Lecture quotidienne et commandes sur les jours entiers. |
| Mobilité | De 0,000001 à 100 jours, selon la faisabilité du trajet. | 30 min/s. Trajets continus, sauts sur les événements et accès à l’horizon final. |
| Pêche autonome | De 0,000001 à 100 jours. Le même programme est soumis à la validation du nouvel horizon. | 1 h/s. Sauts sur les événements, les dates de réserve et les bornes. |
| Croissance – Diffusion – Pêcherie | De 0,000001 à 100 jours, sous réserve des budgets et de la validité du programme. Pas natifs de 0,1, 0,25, 0,5 ou 1 jour. | 4 h 48 min/s. Sauts sur les observations et événements, avec états des filets et transferts aux dates natives. |
| Expériences archivées avec croissance | Horizon et observations du paquet sélectionné. | 5 j/s. Navigation sur les dates de l’archive et les événements déjà enregistrés. |
| Atelier pêche et décisions | Horizon et paramètres scientifiques des profils 10F. | 1 j/s. Navigation sur les dates du résultat, les événements physiques et les décisions. |

Le réglage de consultation propose 1, 2, 5, 7, 10 ou 30 jours dans le couplage et l’atelier de décision. La vue atelier ou projection propose un intervalle de consultation quotidien par défaut. Les dates initiale et finale, les opérations, la navigation, les bornes de réserve, les transferts et les décisions accessibles sont inclus dans les lecteurs concernés. La consultation n’a pas d’effet sur les séries, les efforts ou l’économie. Les vitesses ×0,25, ×0,5, ×1, ×2 et ×5 sont calculées à partir de la vitesse nominale propre à chaque lecteur. Les autres vitesses historiques restent disponibles.

L’**horizon** borne la demande au moteur. Le **pas d’observation écologique** règle les dates de ses publications régulières, auxquelles le contrat peut ajouter les événements exacts. L’**intervalle de consultation** sélectionne les dates déjà produites pour les commandes précédent et suivant. Le **quantum QSS** et les transitions DEVS appartiennent à l’évolution du modèle. La **vitesse de lecture** règle le temps simulé parcouru à l’écran par seconde réelle. La quantité dans le filet et le registre des transferts restent associés aux états et dates natives.

La vue couplée indique la croissance désactivée, la diffusion activée et la pêcherie selon le programme du résultat affiché. Les paramètres modifiés conservent le dernier calcul visible avec une invitation à relancer. Les avertissements expérimentaux et les détails scientifiques restent accessibles pendant la démonstration. L’archive et le résultat importé portent leur provenance et leur horizon.

## Clavier et projection

Le lecteur reçoit le focus avec Tab ou par clic dans sa zone. Espace bascule entre lecture et pause. Les flèches gauche et droite changent de date. Home et End atteignent les bornes. S arrête et revient au début. R recommence au début. `+` et `-` changent la vitesse. Les champs, listes et zones éditables gardent leur comportement natif. Sur un bouton, Espace actionne ce bouton. Les raccourcis et le curseur sont disponibles dans les pleins écrans existants. L’aide « Raccourcis clavier » est accessible dans chaque lecteur.

## Qualification scientifique et non-régression

Quatre exécutions de la sortie de référence sur sept jours ont produit respectivement 74, 32, 18 et 11 dates avec les pas natifs 0,1, 0,25, 0,5 et 1 jour. Les stocks, densités, flux, efforts, captures et inventaires coïncident exactement aux dates communes. Les opérations et les transferts coïncident aux dates exactes. Le témoin clôture à 3 493,26961931443 kg libres, 0,4896187583632644 kg récupérés et 0 kg retenu. Le plus grand résidu global vaut 4,55 × 10⁻¹³ kg. Le résidu local maximal est de 1,78 × 10⁻¹⁴ kg. La borne globale 8C.2 est `1e-9 + 1e-11 × M_initiale` kg, avec `M_initiale = 3493,759238072793 kg`. La comparaison porte sur ce témoin et les échantillons réellement communs. [Mesures, dates, transferts et volumes](build-atelier-11a/preuves/qualification-native-livraison.json) · [Critères historiques](scripts/guiers/CRITERES_8C_2.md)

Les trois programmes historiques ER0, ER8-réduction et ER8-redistribution ont été rejoués avec leurs requêtes d’origine. Les dates, opérations, états des filets, efforts, captures et bilans concordent. Les variantes S0, S1 et S2 ont aussi été comparées dans l’interface. Une requête au-delà du maximum et une autre dont les opérations débordent de l’horizon sont rejetées avec `INVALID_MODEL`. La pêche autonome prolongée à 30 jours sert un seul cycle de pose, relève et retrait dans la recette Chrome. [Témoins 8C.2 et refus](build-atelier-11a/preuves/qualification-native-livraison.json) · [Rejeu Chrome](build-atelier-11a/journaux/playwright-rejeu.log)

| Objet | Référence 10F-R.1 | Rejeu 11A |
| --- | --- | --- |
| C++ / CTest moteur | 5/5 | 5/5. Les 16 autres cibles C++ de l’arbre complet requièrent des exécutables absents du dossier de qualification de référence. [Journal](build-atelier-11a/journaux/ctest-moteur-apres.log) |
| CTest runner et bancs | 11/11 | 11/11 après copie de la topologie et des registres attendus par les suites de graphes dans la recette isolée. [Journal](build-atelier-11a/journaux/ctest-runner-livraison.log) |
| Runner CLI et contrats natifs | 92/92 | 92/92 avec le runner à empreinte identique. [Journal](build-atelier-11a/journaux/runner-apres.log) |
| API, processus, contrat TCP et SIG local | 57 API et 10 TCP | 69/69, dont 10 TCP et les 2 tests de route SIG locale ajoutés à la commande de rejeu. [Journal](build-atelier-11a/journaux/api-tcp-apres.log) |
| Variantes décisionnelles, économie et simulation imbriquée | 26 concordances Web–runner et cinq rejets | 26 concordances Web–runner et cinq rejets. Le collectif répond avec le runner vérifié. [Concordance](build-atelier-11a/preuves/variantes-10f/concordance-web-native.json) · [Refus](build-atelier-11a/preuves/variantes-10f/configurations-refusees.json) |
| TypeScript et Vitest | 728/728 | TypeScript strict réussi. 737/737, dont 9 tests couvrant 11A-T01 à T12. Un passage sous charge avait donné 735/736 sur un délai de rendu logistique. [Vitest](build-atelier-11a/journaux/vitest-exact.log) |
| H, archives et ressources de démonstration | Empreintes vérifiées, 24 paquets de croissance | Contrôle du lanceur réussi, avec frontend et API accessibles. Le runner 11A est la copie du binaire 10F-R.1 de SHA-256 `9ce3d4fdff58b259df17c9a5fbfdf72765cf6b5f76a326858b6c75578b8df6d8`. Les dix fichiers du registre 6D copié concordent. [Vérification](build-atelier-11a/journaux/lanceur-verifier-final.log) · [Empreintes 6D](build-atelier-11a/preuves/registre-6d-sha256.json) |
| SIG et géométrie | 26/26 | 24/26 dans l’environnement Python de ce poste. Les mêmes écarts se reproduisent à l’identique sur l’extraction du commit de départ. `test_optional_layers_and_authorized_local_export` et `test_public_asset` concernent la régénération de coordonnées et fractions d’eau. Les deux imports SIG Chrome réussissent. [SIG avant](build-atelier-11a/journaux/sig-baseline-isolee.log) · [SIG après](build-atelier-11a/journaux/sig-apres.log) · [Environnement](build-atelier-11a/journaux/environnement-sig.log) |
| Chrome | 24 réussites cumulées | 33 parcours réussis au total. 31 en production, dont les trois nouveaux parcours 11A, puis 2 en développement avec le profil SIG synthétique et les grilles de 1 000 m et 500 m. [Production](build-atelier-11a/journaux/playwright-livraison.log) · [Profil SIG](build-atelier-11a/journaux/playwright-croissance-sig.log) |

Les durées et volumes du témoin sont consignés dans le JSON de mesure. Le profil collectif de décision a satisfait son budget moteur de 30 s. Les durées appariées incluent la charge locale du poste. La recette permet de détecter une violation des budgets sur les profils rejoués. Une campagne statistique de performance sur toutes les résolutions serait une qualification distincte.

## Lancement PowerShell et démonstration

Depuis `D:\these\irritator`, avec Node 24 et les dépendances locales de `web` et `web/apps/frontend` installées.

```powershell
& .\scripts\guiers\atelier-11a.ps1 -Verifier
& .\scripts\guiers\atelier-11a.ps1
```

Le lanceur privilégie le runner et son registre de modèles `graph6d` dans `build-atelier-11a/runner`, puis utilise `build-graphe-10f-r-1/runner` si nécessaire. `-Runner` permet d’indiquer un exécutable préparé avec son registre, et `-Node` un autre chemin vers Node 24. Les réglages par défaut servent le frontal sur `127.0.0.1:4400` et l’API sur `127.0.0.1:4401`. `-ArchivesSeules` démarre la consultation. `-SansNavigateur` sert le frontal en laissant le choix de l’ouverture. Les sessions, binaires copiés, journaux et preuves du lot résident dans `build-atelier-11a`, répertoire ignoré par Git.

Dans un second PowerShell, vérifier le résultat natif et lancer la recette dédiée.

```powershell
$lot = (Resolve-Path build-atelier-11a).Path
$node24 = (Resolve-Path build-guiers-tools/node.exe).Path
& $node24 scripts/guiers/qualifier-11a.mjs http://127.0.0.1:4400 "$lot/preuves/qualification-native.json"
$env:FRONTEND_URL = 'http://127.0.0.1:4400'
$env:IRRITATOR_PLAYWRIGHT_REPORT = "$lot/journaux/playwright-11a-reproduction.json"
Push-Location web/apps/frontend
try {
    & $node24 node_modules/vitest/vitest.mjs run --configLoader runner --no-cache --maxWorkers 2
    & $node24 node_modules/@playwright/test/cli.js test guiers-11a.spec.ts --output "$lot/preuves/playwright-11a-reproduction"
} finally { Pop-Location }
```

1. Sur `/guiers-natif`, simuler la diffusion sur 30 jours au pas de 0,5 jour. Modifier l’horizon et lire l’indication du résultat précédent.
2. Focaliser le lecteur. Essayer ×0,25, ×0,5 et ×1, Espace, les flèches et S. Ouvrir le plein écran de la carte et retrouver le lecteur.
3. Ouvrir « Diffusion et pêche couplées », puis « Mode atelier ». Vérifier les mécanismes et choisir un intervalle de consultation.
4. Dans « Gestion des réserves », faire une sélection totale, l’effacer, puis sélectionner et valider les 449 populations. Simuler au repos, puis choisir S0 pour voir le refus et le résultat valide conservé.
5. Consulter une expérience archivée avec renouvellement des poissons, puis revenir à l’atelier pêche et décisions pour ouvrir le collectif.

## Limites, suites et verdict

**GO sous réserves** pour la démonstration synthétique sur H et pour les parcours rejoués. Les deux écarts SIG à la régénération appellent une revue de l’environnement géométrique avant une séance centrée sur la génération d’un référentiel. La recette de croissance à 500 m a utilisé le profil synthétique local, en développement sur les ports 3000 et 3001. La biomasse et les paramètres de pêche restent expérimentaux, et les limites numériques historiques s’appliquent aux nouvelles configurations.

Les captures montrent les commandes en projection à ×0,25, le brouillon couvrant 449 populations et 220,12 km², le résultat compatible avec la réserve totale, le refus qui conserve ce résultat et la lecture de croissance. [Captures 11A](build-atelier-11a/preuves/captures) · [Plein écran](build-atelier-11a/preuves/captures/11a-plein-ecran-vitesses.png) · [Brouillon de réserve](build-atelier-11a/preuves/captures/11a-selecteur-lac.png)

Les incréments 11B à 11H couvrent les villages, ports et végétation aquatique, les états initiaux et mécanismes configurables, les campagnes multipériodes, la conformité, la persistance, les interventions et la résolution spatiale. Pour 11B, conserver une table de liaison explicite entre identifiants du maillage, portions et populations, tracer la source et le CRS des nouvelles couches, et qualifier l’import SIG indépendamment de la géométrie H de référence.

## Matrice de traçabilité

| Demande | Statut | Fichiers | Tests et preuve | Limite |
| --- | --- | --- | --- | --- |
| 11A.1 · Libellés, mécanismes, unités et relève | Implémenté et qualifié | `guiers-native-readings.tsx`, `guiers-coupled.tsx`, `guiers-fishing.tsx`, `atelier-time.ts` | T02, T03, T12, Chrome 11A et 8C.2 | Les libellés « native » des observations gardent leur sens scientifique. |
| 11A.2 · Horizons, programme et résultat courant | Implémenté et qualifié | `guiers-native.ts`, `guiers-native-workspace.tsx`, `guiers-fishing.tsx`, `guiers-mobility.tsx`, `guiers-coupled.tsx` | T01, T11, Chrome 11A, HTTP `INVALID_MODEL`, témoins 8C.2 | Les profils fixes et archives ont leur propre horizon. Les limites de volume s’appliquent. |
| 11A.3 · Observation, consultation, dates et qualification | Implémenté et qualifié | `guiers-coupled-display.ts`, `guiers-coupled.tsx`, `guiers-workshop.tsx`, `qualifier-11a.mjs` | T04, Chrome 11A, quatre grilles natives et trois témoins historiques | Les pas supérieurs à un jour sont des intervalles de consultation. |
| 11A.4 · Vitesses, pause et reprise | Implémenté et qualifié | `atelier-time.ts`, `use-playback.ts`, `playback-controls.tsx`, `guiers-logistic-experiment.tsx` | T02, T03, T05, Chrome 11A / mobilité / pêche | Les vitesses physiques restent celles des requêtes métiers vérifiées. |
| 11A.5 · Commandes, clavier, focus et plein écran | Implémenté et qualifié | `playback-controls.tsx`, `simulation-view.tsx`, lecteurs spécialisés | T04 à T08, Chrome 11A et lecture d’archives | Espace sur un bouton conserve l’activation native. |
| 11A.6 · Sélection globale, effacement et validation | Implémenté et qualifié | `guiers-reserves.tsx`, `geo-atlas-map.tsx` | T09, T10, Chrome 11A et 8B-R | Le plafond de 1 800 appartenances reste appliqué à la validation des réserves. |
| 11A.7 · Projection, provenance et erreurs | Implémenté et qualifié | `guiers-coupled.tsx`, `guiers-workshop.tsx`, `guiers-native-workspace.tsx` | T11, Chrome 11A, 10F et 7D.2 | Les variantes décisionnelles restent les profils qualifiés du contrat 10F. |
| 11A-T01 | Implémenté et qualifié | `atelier-time.ts`, `guiers-native.ts` | Limites Vitest, requêtes HTTP invalides | La faisabilité détaillée reste validée côté API. |
| 11A-T02 / T03 | Implémenté et qualifié | `atelier-time.ts` | Formulation jours, heures et minutes. Chrome à ×1, ×0,5 et ×0,25 | La valeur nominale dépend du lecteur. |
| 11A-T04 / T05 | Implémenté et qualifié | `atelier-time.ts`, `use-playback.ts` | Dates exactes, bornes, pause et reprise dans Vitest et Chrome | La forme du curseur dépend des observations servies. |
| 11A-T06 / T07 / T08 | Implémenté et qualifié | `playback-controls.tsx` | Vitest et Chrome avec deux lecteurs et un champ numérique actif | Le focus cible les commandes. |
| 11A-T09 / T10 | Implémenté et qualifié | `guiers-reserves.tsx`, `geo-atlas-map.tsx` | Compte des 449 identifiants, effacement, validation et refus dans Chrome | Le brouillon est identifié à l’écran. |
| 11A-T11 / T12 | Implémenté et qualifié | `guiers-coupled.tsx`, `guiers-native-readings.tsx`, `guiers-logistic-experiment.tsx` | Vitest et Chrome avec configuration éditée et dernier calcul conservé | Les archives affichent leur provenance propre. |
| Qualification exhaustive de tous les bancs C++ et régénération SIG | Implémenté partiellement | Recette et journaux sous `build-atelier-11a` | Suite de référence, bancs API, Chrome SIG | Exécutables de test supplémentaires absents. Deux contrôles Python à revoir. |
| 11B à 11H | Non implémenté | Périmètre des incréments suivants | Sans objet | Revue indépendante de 11A requise avant la suite. |
