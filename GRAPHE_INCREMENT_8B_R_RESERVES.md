# Irritator · Incrément Graphe 8B-R · Réserves de pêche

Les réserves regroupent des populations hydrographiques du parcours `/guiers-natif`. Le service contrôle les activités demandées avant de constituer la simulation native. Les programmes incompatibles produisent un refus HTTP détaillé. Les programmes admissibles utilisent les chaînes de navigation, les machines à états des filets et les prélèvements de 8C.1. [Critères de qualification](scripts/guiers/CRITERES_8B_R.md) · [Preuves](build-graphe-8b-r/)

## État initial et sources

La branche `diffusion`, `HEAD` et `origin/diffusion` pointaient sur `52a2d8c192b3ab1a87bf660e763f72652ecfc0fc`. L’index et la copie de travail étaient propres. La connexion Git directe à GitHub a échoué dans le bac à sable. La comparaison avec la branche distante via GitHub a confirmé le même commit. [État initial](build-graphe-8b-r/git-initial.txt) · [Comparaison distante](https://github.com/Edouard1er/irritator/compare/52a2d8c192b3ab1a87bf660e763f72652ecfc0fc...diffusion)

| Source | Mécanisme réutilisé ou domaine de preuve |
| --- | --- |
| [7C](GRAPHE_INCREMENT_7C.md) et [8B-SIG](GRAPHE_INCREMENT_8B_SIG.md) | Populations H, surfaces natives, interfaces signées, chemins SVG précalculés, empreintes de référentiel et couches indépendantes. |
| [8A](GRAPHE_INCREMENT_8A_MOBILITE.md) | Graphe nautique, intersections de longueurs positives, attribution de frontière, recherche de chemin et dates des chaînes de files. |
| [8B](GRAPHE_INCREMENT_8B_ACTIVITES_PECHE.md) et [8C.1](GRAPHE_INCREMENT_8C_COUPLAGE_PECHE.md) | Arrivée causale, HSM des filets, longueurs par population, gains d’effort, loi de capture, bilan et observation après fermeture physique. |
| [8B-UI](GRAPHE_INCREMENT_8B_UI.md) | Palette rouge, lecteurs, fiches, double plein écran et mode atelier. |
| [Niveau 1](web/apps/frontend/ATELIER_NIVEAU1.md) et [Niveau 2](web/apps/frontend/NIVEAU2_INCREMENT_2_1.md) | Sélection, validation explicite et instantané de zone. Le niveau 2 applique une accessibilité à un stock global. Le modèle 8B-R utilise les parties écologiques et les opérations individualisées du parcours natif. |
| [Plan expérimental](docs/PLAN_EXPERIMENTAL.md), [capitalisation viabFishSng](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md), [SIG V1](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md) et [SIG V2](docs/SIG_HYBRIDE_GUIERS_V2.md) | Comparateurs historiques, distinction des calendriers et des statuts, provenance des géométries. M0 et V filtrent les patches de pêche par `excluPeche`. M0 utilise une année de 360 jours et V une commande à pas de 30 jours. |

Le plan de pêche CLPA Dagana 2026 consigne une démarche de délimitation. Le protocole Mbane 2026 distingue une proposition, sa vérification et le recueil de décisions en atelier. L’audit initial s’appuie sur le rapport 2.3.C. Les pièces originales du dossier local ont ensuite été relues aux pages 2, 4, 7 et 10 du plan et 4, 9, 13, 17 et 43 du protocole. Les règles opérationnelles A et B, leurs dates et les cellules sélectionnées relèvent des hypothèses expérimentales de 8B-R. La recette n’attribue aucune règle normative à une observation de terrain. [Audit institutionnel 2.3.C](NIVEAU2_INCREMENT_2_3_C.md#audit-et-statut-des-documents)

Les quatre zones historiques d’Étienne Delay forment une union d’environ 20,660716 km², dont 11,382826 km² dans H. Elles restent des objets documentés par l’audit 8B-SIG. Les réserves de recette sont créées sur les polygones publics de H. L’usage des couches historiques reste soumis aux droits documentés pour leurs usages respectifs. [Audit 8B-SIG](GRAPHE_INCREMENT_8B_SIG.md#préparation-de-8b-r)

## Contrat, états et conventions

`reserves` est optionnel dans les programmes de mobilité et de pêche et dans `program` du couplage. La version 1 comprend l’empreinte des parties H, une liste de réserves, et pour chaque réserve un identifiant stable, un nom, une description éventuelle, des identifiants de cellules, les bornes temporelles, une politique, un motif, une provenance et un statut. Le serveur calcule la surface avec les aires natives. Le modèle traite la géométrie comme l’union des cellules désignées. Une cellule a une seule contribution à la surface protégée, même en cas de superposition. La limite est de 16 réserves, 1 800 appartenances et 1 000 jours pour les bornes des réserves. Les plafonds de corps HTTP, du programme et de la collecte restent ceux de 8B–8C.1. Un champ absent et une liste vide normalisée produisent les sorties historiques. [Contrat](web/packages/contracts/guiers-reserves.ts) · [Validation](web/apps/api/src/services/guiers-reserves.ts)

Pour la réserve $k$, $r_k(t)=1$ sur `[début, fin[`, avec une fin infinie si la valeur est `null`. Le calendrier passe de programmée à active, puis à terminée si une fin est définie. Une borne après l’horizon est conservée dans la configuration. Les fins et débuts égaux sont traités à l’instant représentable indiqué dans la requête. Un mois dans l’atelier vaut 30 jours simulés.

L’autorisation de pêche $a_i(t)$ vaut 1 si la somme des indicatrices des réserves qui couvrent la population $i$ est nulle, et 0 sinon. L’autorisation de navigation utilise la même règle avec les seules réserves B. Une réouverture affichée tient compte des intervalles superposés et contigus. Une opération considère toutes les réserves pertinentes à la date ou sur l’intervalle vérifié. Un refus comporte la pirogue, la sortie ou le filet concerné selon le cas, le lieu ou le passage, l’intervalle vérifié et les réserves responsables. Le service renvoie le premier conflit bloquant du programme complet.

## Contrôle préalable et chaîne native

| Responsabilité | Entrées, états et sorties |
| --- | --- |
| `ReserveManager` dans le service | Configuration, horizon, portions du graphe et dates du programme. L’état actif de chaque réserve se déduit des deux bornes. La prochaine transition est une borne future. Le calcul accède directement aux intervalles pendant la compilation et transmet au couplage les dates de borne à observer. |
| Navigation native | Une `irt::constant` lance le programme à la date calculée. Les `irt::queue` franchissent les passages autorisés avec un délai (L/(24000v)) en jours, ou réalisent une attente programmée. La sortie de la dernière étape aller déclenche l’opération du filet. Les dates observées d’un programme avec réserves doivent correspondre exactement au calcul préalable. |
| Filet natif | `irt::hsm_wrapper` reçoit les jetons d’arrivée sur les ports pose, relève et retrait. Les états qualifiés de 8B contrôlent leurs transitions. Le filet reste immergé de la pose au retrait. |
| Effort, prélèvement et diffusion natifs | Les gains de 8C.1 multiplient l’état actif par chaque (L_{fi}). Le débit de prélèvement et l’intégrateur des captures restent ceux de 8C.1. Les interfaces de diffusion conservent leurs conductances. |
| Observation couplée | La grille fusionne ses dates régulières, les dates des opérations et les bornes de réserve dans l’horizon. À date simultanée, l’observation utilise l’état après tous les événements natifs de la date. Le service vérifie (E_i=H_i=0) pour les populations fermées échantillonnées et applique les contrôles habituels de bilan. |

Le service rejette la totalité d’un programme incompatible avant le lancement du runner. Un rejet préalable n’a aucune émission native ni capture. Le contrôle de la totalité des intervalles d’immersion garantit que l’effort natif $E_i(t)=\sum_f L_{fi}\chi_f(t)$ est nul dans une cellule fermée. La loi native implique alors un prélèvement nul. Dans $dB_i/dt=D_i(t)-H_i(t)$, la fermeture agit sur $H_i$ par l’effort. Les lectures de bornes sont des observations, sans insertion d’un jeton d’activation de réserve dans les machines à états. Les fermetures sont exogènes et intégralement connues au moment de compiler la sortie. [Moteur de mobilité et d’activités](web/engine/runner/guiers-mobility.cpp) · [Observation native](web/engine/runner/guiers-coupled.hpp) · [Service couplé](web/apps/api/src/services/guiers-coupled.ts)

### Navigation

Sous A, le transit reste autorisé. La destination de pose ou de relève et chaque portion de longueur positive du filet sont vérifiées à l’arrivée. Sous B, une arête avec une portion attribuée à une cellule fermée est indisponible si l’intervalle de traversée de l’arête `[entrée, sortie[` chevauche la fermeture. Ainsi, une fermeture qui commence pendant une traversée crée un conflit de programme, y compris si les deux bouts de l’arête sont hors réserve. La présence à un nœud est vérifiée aussi à l’instant d’arrivée, et sur l’intervalle fermé d’attente ou de stationnement. Un contact ponctuel intérieur sans longueur est sans effet. Une longueur de frontière relève de la cellule attribuée à la plus petite clé ASCII admissible selon la convention métrique 8A. Les nœuds utilisent leur attribution 8A.

Lorsque le premier chemin échoue, le service retire le passage dirigé en conflit des candidats de cette recherche et réévalue les dates de tous les passages du chemin suivant. Il conserve jusqu’à 16 candidats par aller ou retour. Les arêtes de la référence demeurent disponibles pour les autres recherches. Un détour validé conserve le premier conflit qui a motivé son calcul. Pour une opération programmée relativement à la pose, le départ est recalculé à partir de la durée du chemin candidat. La continuité des sorties et les délais de retour restent contrôlés.

### Immersion, captures et simultanéité

Une portion positive fermée empêche la pose du filet complet. Un retrait sous A peut être réalisé exactement au début de la fermeture, si la pirogue atteint le lieu à temps. À cette date, le filet est retiré et l’effort est nul après fermeture physique de la date. Sous B, la convention stricte refuse une présence fermée au lieu de retrait et refuse le retrait à la date de fermeture si une portion positive de l’engin se trouve dans la réserve. Un retrait planifié après une fermeture qui recoupe l’immersion, même si la zone a rouvert entre-temps, est incompatible. Une immersion encore active à l’horizon inclut l’état à cet instant.

À date égale, la règle semi-ouverte autorise une pose exactement à la réouverture et refuse une pose ou une relève à la fermeture. Les tests vérifient l’état du filet, l’effort et le débit observés après propagation native aux gains et à QSS3, y compris pour un retrait effectif à la fermeture. Les captures antérieures restent cumulées et une réouverture ne programme aucun engin. La différence de capture entre prélèvement et récupération demeure décrite par 8C.1.

## Qualification scientifique

| Essai | Résultat vérifié |
| --- | --- |
| R0 | S0, S1 et S2 identiques à 8C.1. Programme sans réserves et liste vide équivalents. |
| R1 et R3 | Refus de destination sur C0134 et refus du filet G1 complet pour sa portion C0133. Au repos sous réserve permanente, zéro opération et zéro capture. |
| R2 et R4 | Activité admise avant et après une fermeture, refus pendant. Une deuxième réserve maintient la fermeture d’une cellule à la réouverture de la première. La surface d’une cellule superposée n’est comptée qu’une fois. |
| R5 et R7 | Retrait conforme avant fermeture, rejet sans retrait ou avec retrait tardif, pose et relève refusées au début, pose admise à la réouverture et retrait à la fermeture admis sous A. Sous B, retrait interdit à la frontière temporelle dans la fixture. |
| R6 | Transit A admis sur H et transit B rejeté. Fixture avec extrémités extérieures, fermeture pendant la traversée, inversion du résultat après réouverture, absence d’alternative, contact ponctuel et portion de frontière. Le détour de 0,12 j est retrouvé par énumération indépendante des deux chemins simples. |
| R8 | Flux initial de 6 kg/j orienté vers la cellule ouverte et de 5,85 kg/j à la fermeture. L’effort et le prélèvement sont exactement nuls dans la cellule fermée. La cellule ouverte produit 0,700269 kg de captures. Résidu global maximal de 2,84 × 10⁻¹⁴ kg. |
| R9 | Douze rejets HTTP et deux rejets directs de valeurs non finies. Références, doublons, listes vides, bornes incohérentes, politiques étrangères et budgets dépassés sont couverts. |

Les configurations de Guiers réutilisent G1 et G2 sur Z1 et Z2. La référence courte utilise 4 h d’immersion en Z1. Une fermeture permanente de C0133 rejette G1. Une fermeture permanente de C0318 rejette G2. Une fermeture temporaire dans Z2 laisse s’exécuter le programme inchangé en Z1. La redistribution manuelle vers Z2 sous fermeture de Z1 utilise une immersion programmée de 24 h, compatible avec les temps de déplacement. Cette différence de durée exclut une attribution causale à la seule réserve entre les deux programmes. Une recette distincte exécute le même programme avant et après fermeture ou compare l’activation de la réserve avec des opérations admissibles identiques. Le repos de la flotte permet de vérifier des fermetures de 30 et 60 jours sur 70 jours sans prélèvement. [Résultats et mesures R0–R9](build-graphe-8b-r/reserves/qualification.json) · [Trace de la fixture R8](build-graphe-8b-r/reserves/R8-two-cells.json)

Le bilan global $M(t)+C(t)=M(0)$ est vérifié sur les observations. Les maxima historiques de S0, S1 et S2 restent respectivement à 4,55 × 10⁻¹³, 4,55 × 10⁻¹³ et 1,36 × 10⁻¹² kg. La référence courte G1 produit 0,083029 kg de captures. Le programme manuel G2 sous fermeture de Z1 produit 1,962528 kg. Les essais courts avec réserve ont demandé environ 0,39 à 0,53 s côté API et 5 à 10 ms côté natif. Les refus de destination ou de pose étaient de l’ordre de 5 à 6 ms. [Mesures de qualification](build-graphe-8b-r/reserves/qualification.json) · [Égalité scientifique](build-graphe-8b-r/egalite-scientifique.json)

## Non-régression

Le rejeu 7C retrouve les **159 277 valeurs de diffusion pure**, les 449 cellules et 679 interfaces, les paramètres, la provenance et les empreintes de trace. Les rejeux 8A et 8B retrouvent les **1 468 positions**, **1 480 passages** et les témoins historiques, incluant les trajectoires, les états des filets et les efforts. Les séries et bilans de S0, S1 et S2 sont identiques aux témoins 8C.1. Les fixtures couplées historiques passent et la fixture J reproduit le diagnostic `NUMERICAL_DOMAIN`. Les deux exécutables de test d’observation native se terminent avec le code 0. [Égalité scientifique](build-graphe-8b-r/egalite-scientifique.json) · [8C.1](build-graphe-8b-r/guiers/qualification.json) · [Fixtures](build-graphe-8b-r/fixtures.log)

Les 26 tests Python de géométrie et de SIG et les 724 tests Vitest passent. TypeScript et le build Next.js de production ont abouti sous Node 24. La copie de travail utilisée pour le build isolé désactive le verrou de répertoire Next.js, que Windows refusait dans l’environnement de recette. Le dépôt conserve sa configuration Next habituelle. [SIG et géométrie](build-graphe-8b-r/sig-tests.log) · [Vitest](build-graphe-8b-r/vitest.log) · [Build](build-graphe-8b-r/next-production-final.log)

Les onze parcours Chrome Guiers passent, dont la nouvelle recette 8B-R, les deux tests 8B-UI et les deux tests 8B-SIG. La première exécution historique de Guiers avait échoué sur trois parcours de diffusion pure avec le serveur démarré sans l’option `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1`. Elle réussit avec l’option de recette 7C et retrouve le témoin HTTP. [Rejeu navigateur](build-graphe-8b-r/chrome-qualification.log)

Le rejeu Web historique réussit 24 parcours sur 25, dont le passage entre les niveaux 1 et 2 et les parcours SIG V1 et V2. Le graphique Plotly du niveau 1 reproduit l’écart déjà relevé en 8B-SIG, avec 0 point affiché sur 201 attendus. [Rejeu historique](build-graphe-8b-r/chrome-historique.log) · [Témoin 8B-SIG](build-graphe-8b-sig/chrome-historique.log)

## Restitution et limites

Ouvrir **Gestion des réserves**, créer une réserve, cliquer sur les cellules à ajouter ou à retirer, renseigner le calendrier puis valider. La fiche calcule la surface et le pourcentage de H. La couche peut être masquée sans modifier la configuration envoyée. Après calcul, la carte et les fiches utilisent les réserves de ce résultat. L’aperçu de la prochaine configuration permet de voir une édition sans changer l’instantané observé. Pour une comparaison contrôlée, **Comparer avec et sans réserve** conserve le programme et compare les deux résultats s’ils sont admissibles.

### Captures Chrome

1. [Sélection de deux populations et création](build-graphe-8b-r/captures/01-selection-et-creation.png)
2. [Réserve permanente](build-graphe-8b-r/captures/02-reserve-permanente.png)
3. [Destination interdite avec diagnostic](build-graphe-8b-r/captures/03-destination-interdite.png)
4. [Pose du filet complet refusée](build-graphe-8b-r/captures/04-pose-refusee.png)
5. [Comparaison du même programme de sortie avec et sans réserve](build-graphe-8b-r/captures/05-comparaison-avec-et-sans-reserve.png)
6. [Réserve temporaire programmée](build-graphe-8b-r/captures/06-temporaire-avant-fermeture.png)
7. [Fermeture temporaire active sur la carte rouge](build-graphe-8b-r/captures/07-temporaire-active-carte-rouge.png)
8. [Réserve active et flux diffusifs](build-graphe-8b-r/captures/08-reserve-et-flux.png)
9. [Échéance de la fermeture temporaire](build-graphe-8b-r/captures/09-temporaire-apres-reouverture.png)

Le parcours Chrome teste le retrait d’une cellule, la modification d’une durée, la suppression, le maintien de la configuration du résultat après édition et le refus d’une destination même lorsque la couche est masquée. Les manipulations de visibilité, de sélection et de suppression ne déclenchent pas de nouveau POST. [Recette réserves](build-graphe-8b-r/chrome-reserves-recheck.log)

### Périmètre

La version livrée utilise la sélection manuelle. Une sélection groupée pourrait retenir les populations dont l’intersection avec une forme dessinée a une aire strictement positive, dans le CRS métrique de 8A et avec une tolérance déclarée. Un simple contact de bord resterait exclu. Les cellules proposées formeraient ensuite une sélection modifiable avec bilan de surface. Il faudrait qualifier les tracés auto-intersectés, les limites de calcul et les très petites intersections.

Le détour contrôlé explore un ensemble borné de chemins à départ fixé. L’exclusion d’une arête pendant la recherche peut écarter un chemin qui l’emprunterait à une date admissible. La qualification d’un routeur temporel complet, des attentes libres et d’une garde native face à une fermeture imprévue formerait un sous-incrément distinct. Un tel modèle aurait besoin d’états de navigation et d’immersion explicitant les interventions en cours, puis de nouveaux tests de simultanéité et de causalité. Les expériences longues de réserve avec prélèvement restent à qualifier avec 8C-N et 8C-R.

## Reproduction

Depuis la racine avec l’environnement C++ de la recette 8C.1 et Node 24.

```powershell
$out = 'build-graphe-8b-r'
$toolchain = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
& $toolchain cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $toolchain cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-probe observation-native-tests dated-qss-observation-tests
node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
if (!(Test-Path "$out/node_modules")) { New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path 'web/node_modules').Path }
$runner = "$out/runner/irritator-runner.exe"
$api = "$out/api/apps/api/src/app.js"
node scripts/guiers/verify_experiment_8b_r.mjs $runner $api "$out/reserves" build-graphe-8c/guiers
node scripts/guiers/verify_experiment_7c.mjs $runner "$out/runner/guiers-probe.exe" $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
node scripts/guiers/verify_experiment_8a.mjs $runner $api "$out/replay-8a"
node scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
node scripts/guiers/verify_experiment_8c.mjs $runner "$out/fixtures"
node scripts/guiers/verify_guiers_8c.mjs $runner $api "$out/guiers"
Copy-Item -LiteralPath build-graphe-8b-sig/verify-replay.mjs -Destination "$out/verify-replay.mjs"
node "$out/verify-replay.mjs"
```

Pour la recette Web, démarrer Fastify avec `IRRITATOR_RUNNER` sur le runner construit et `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1`. Démarrer Next.js avec `IRRITATOR_API_URL` sur le port de Fastify. Depuis `web/apps/frontend`, régler `FRONTEND_URL`, `IRRITATOR_GUIERS_SIG_FIXTURE` sur le paquet synthétique de 8B-SIG, `IRRITATOR_7C_HTTP_WITNESS` sur le témoin `replay-7c/daily-http.json` et `IRRITATOR_GUIERS_8C_REFERENCE` sur le dossier des résultats S0–S2. Les captures des réserves utilisent `IRRITATOR_GUIERS_RESERVE_CAPTURES` lorsqu’il est renseigné.

```powershell
npx tsc --noEmit --incremental false
npm test -- --configLoader runner --maxWorkers=1
npm run test:e2e -- tests/e2e/guiers-8b-r.spec.ts tests/e2e/guiers-8b-ui.spec.ts tests/e2e/guiers-8b-sig.spec.ts tests/e2e/guiers-native.spec.ts tests/e2e/guiers-flux.spec.ts tests/e2e/guiers-mobility.spec.ts tests/e2e/guiers-fishing.spec.ts tests/e2e/guiers-coupled.spec.ts
```
