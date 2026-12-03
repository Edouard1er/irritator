# Irritator · Incrément Graphe 8B-SIG

Recette du 3 décembre 2026. Le parcours `/guiers-natif` dispose d’un import local H+ et de deux couches indépendantes pour les villages et le Typha théorique. Les couches réelles ont fait l’objet d’un audit local. La recette d’interface utilise des données synthétiques identifiées à l’écran. [Preuves de recette](build-graphe-8b-sig/)

## État initial

La branche `diffusion`, `HEAD` et la référence locale `origin/diffusion` pointaient sur `5cfa5d6e621634c83764173ca60df4e9469207c1`. L’index et la copie de travail étaient propres. La recette reprend le parcours 8B-UI accepté et les références 7C, 8A, 8B et 8C.1. [État Git initial](build-graphe-8b-sig/git-initial.txt) · [Recette 8B-UI](GRAPHE_INCREMENT_8B_UI.md)

## Sources, versions et droits

La copie locale `../viabFishSng` pointe sur `e17bc25f18b11d7fa6074ec411749ad606767a76`. Les onze blobs du manifeste concordent. L’audit a lu, pour les cinq couches, les fichiers SHP, SHX, DBF et PRJ, ainsi que les CPG et QMD disponibles. Les fichiers QIX disponibles ont été inventoriés par SHA-256. Le pipeline calcule ses propres intersections sans utiliser ces index. Les PRJ et les coordonnées correspondent à WGS84. Le QMD de `lac` déclare EPSG:32628, ce qui est consigné comme écart de métadonnées. La reprojection utilise PROJ, longitude puis latitude. La couche `envelope` décrit le cadrage du monde NetLogo et `lac` fournit le contour comparatif E. Les modèles NetLogo placent des villages sur des patches, rapprochent certains villages de l’eau et confèrent le statut d’eau à des patches d’exclusion. Ces conventions servent à interpréter les sources. [Empreintes et schémas des attributs](build-graphe-8b-sig/sources-audit.json) · [Matrice NetLogo](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)

| Couche | SHA-256 du SHP | Géométrie |
| --- | --- | --- |
| `villages` | `0a9b14553e8e09f575276312a2f343c731a56f921a6f55ff3db5fc9ad427d985` | 35 points |
| `tipha_theoric` | `4f87f4bf3c31d89ce317d1fca314092bcb047d5515e06ddc6ac6ac3dbd9a047c` | 5 polygones |
| `zoneExclusionPeche` | `1b5bbd38ee4e8f6d0b4d6a62902b962c1308fa6a54a12528dc9f35436f62cab4` | 4 polygones |
| `lac` | `1430e03d4326063142edf582218c18e3c0c2a118a549f5c8dac79e1cc62e4191` | 1 polygone |
| `envelope` | `1f9fdfe06a441f6dd4feed893ad6a737520693259782bf43e7b33fbd2eb42e2a` | 1 polygone |

| Usage des données viabFishSng | Situation |
| --- | --- |
| Audit local de la copie | Exécuté. Les sorties détaillées sont dans `local-sig-guiers/8b-sig-audit-native/`, exclu de Git. |
| Dérivation destinée à l’import et consultation locale | Aucune pièce d’autorisation constatée. La génération exige `--local-use-proof` couvrant les deux usages. Le rejeu réel a seulement produit les sorties d’audit protégées. |
| Présentation en atelier ou plein écran | Une référence couvrant cet usage doit être fournie séparément via `--presentation-proof`. Les couches privées d’un paquet limité à l’usage local sont masquées pendant ces présentations. |
| Diffusion publique, publication d’un atlas et redistribution | Droits à établir avec les ayants droit. Le flux de travail d’import conserve le paquet en mémoire dans le navigateur. |

L’audit calcule les empreintes des fichiers source. Le Web vérifie leur format ainsi que la cohérence des versions et des références déclarées. L’empreinte du paquet contrôle l’intégrité du contenu. Sa comparaison avec la sortie de confiance de l’audit et la vérification de la pièce d’autorisation relèvent du responsable des données. Le millésime de terrain et le statut institutionnel restent à qualifier. [Audit SIG V1](docs/SIG_HYBRIDE_GUIERS_IMPLEMENTATION.md) · [SIG V2](docs/SIG_HYBRIDE_GUIERS_V2.md)

## Villages et accès nautiques

Sur les 35 points, 32 ont un nom et 3 en sont dépourvus. Une seule population est exploitable numériquement. L’enregistrement source `villages:…:002` porte le nom « Mbane ». L’identifiant technique utilise la couche, le commit et le numéro d’enregistrement. La carte affiche les coordonnées source et le nom original. La recherche tolère les variantes de casse, d’accent et de ponctuation. Un village sans nom reste sélectionnable par son identifiant technique. Les valeurs démographiques indisponibles demeurent inconnues.

`accessPoint` reste `null`. Le contrat prévoit une association future à plusieurs accès identifiés, documentés ou hypothétiques. Le paquet version 1 exige une liste d’accès vide. La position terrestre d’un village reste une donnée de restitution. Les positions X1 à X4 restent expérimentales.

## Domaine natif et bilans géométriques

Le calcul repart de l’objet HydroLAKES v1.0 nº 1520 et des polygones publics du graphe natif. Le paquet cible trois empreintes SHA-256, celles de l’extrait HydroLAKES, des géométries natives et de la configuration de diffusion pure. Le script contrôle les 449 identifiants `C0000` à `C0448`, les 679 interfaces et les aires natives. La jointure s’appuie sur `node_id`. Le code compare ensuite l’union des polygones à H. Les cellules agrégées V1 et V2, le contour E et le masque `HP_PLUS` restent des références des expériences historiques. [Empreintes des actifs](build-graphe-8b-sig/hashes-initial.json) · [Cible H](web/packages/contracts/guiers-native-reference.json)

La tolérance surfacique fixée avant le calcul est de **0,001 m²**. Après reprojection en EPSG:32628, l’aire de H vaut **220,122207973 km²**, la différence symétrique entre l’union des parties et H vaut **0 m²** et le résidu signé de la somme des aires vaut **−2,98 × 10⁻⁸ m²**. L’écart maximal entre l’aire reprojetée d’une partie et son aire native vaut **1,16 × 10⁻⁶ m²**.

Pour chaque population, la couverture est l’aire de l’intersection de sa géométrie avec l’union des polygones de Typha. La fraction divise cette aire par l’aire aquatique native. L’union évite le double comptage des zones superposées. Une vérification par partie borne l’aire et la fraction et absorbe l’excès infinitésimal de reprojection en cas de couverture totale. Le bilan compare la somme des 449 intersections à l’intersection directe avec H. Les surfaces s’expriment en m² dans le paquet et les géométries de la carte sont en WGS84. Une couche absente donne une couverture inconnue. Une partie sans intersection dans une couche disponible a une couverture de zéro.

| Jeux audités | Objets Typha | Union (km²) | Dans H (km²) | H couvert | Parties touchées | Résidu du bilan (m²) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| viabFishSng épinglé, audit local | 5 | 8,456356 | 7,696390 | 3,4964 % | 37 | −3,54 × 10⁻⁸ |
| Fixture synthétique, recouvrements volontaires | 3 | 69,300000 | 26,789985 | 12,1705 % | 79 | −2,96 × 10⁻⁶ |

La couche `tipha_theoric` représente une hypothèse de présence. Un polygone source contient une répétition consécutive, préservée au rendu. Le pipeline vérifie la topologie et oriente les anneaux pour la restitution. [Bilan de la fixture](build-graphe-8b-sig/geometrie-synthetique.json) · [Bilan agrégé de l’audit réel](build-graphe-8b-sig/geometrie-audit-reel-agrege.json)

## Préparation de 8B-R

Les quatre objets `zoneExclusionPeche` ont une union de **20,660716 km²**, dont **11,382826 km²** dans H. Deux enregistrements partagent un identifiant DBF. Le pipeline maintient leurs clés techniques distinctes. Ces zones documentent un scénario historique et pourront réutiliser les contrôles d’union, d’intersection et de provenance. L’activation d’une fermeture et les réserves paramétrables relèvent de 8B-R.

## Import et restitution

L’option `--native-enrichment` réutilise les sources du pipeline V1/V2 et en tire un paquet complémentaire versionné pour H natif. Le paquet contient uniquement les deux thèmes, leurs sources et leurs mesures. L’import vérifie la cible H, la version, le SHA-256 du contenu, la géométrie, les valeurs et les associations par identifiant. L’aperçu donne le nombre d’objets ou le statut d’absence par couche. Le fichier doit être activé explicitement. Chaque couche peut être masquée, et le paquet peut être retiré de la session. Les géométries et les attributs importés sont cantonnés à l’état en mémoire du navigateur.

La carte réutilise `GeoAtlasMap` et les pleins écrans `SpatialFullscreen`. Les symboles de village évoquent une maison. Un filtre de recherche et un bouton de recentrage permettent de localiser un point, y compris hors du lac, dans un cadrage visuel étendu. Les étiquettes utilisent le zoom et la détection de chevauchement. Le Typha comporte un aplat olive transparent et un contour sélectionnable. Les fiches donnent la surface totale d’une zone, son intersection avec H et sa provenance. La fiche de population donne l’aire couverte et le pourcentage au format 8B-UI. Le calcul des intersections se fait lors de la préparation du paquet. La carte conserve les géométries et leurs chemins SVG entre les dates de lecture.

Les couches SIG se combinent avec les variables et les couches natives. Le changement de couche conserve le scénario, la date, la sélection et le zoom. L’atelier conserve les noms et replie la provenance et les attributs détaillés. Les pleins écrans préservent les couches et sélections autorisées, avec retour à la carte publique lorsque le paquet est limité à la consultation locale.

## Qualification géométrique

La recette Python couvre les villages hors d’eau, homonymes et sans nom, les intersections seules ou multiples, les superpositions, les débordements de H, les cellules sans intersection, les couches absentes, les géométries invalides et les parties de très petite aire. La suite historique vérifie également les CRS, grilles, graphes de parties, trajectoires et géométries de pêche. Le contrat Web vérifie un réordonnancement des mesures et rejette les identifiants étrangers ou dupliqués. [Tests SIG](build-graphe-8b-sig/sig-tests.log)

## Qualification Web

Le build Next.js de production et le contrôle TypeScript ont abouti sous Node 24.22.3. Vitest valide **724 tests sur 56 fichiers**, dont quatre tests consacrés au contrat H+ natif et à la fiche de couverture. Les dix parcours Chrome Guiers, 8B-UI inclus, ont réussi. Deux parcours 8B-SIG ont également été rejoués sur la révision finale de la carte. [Build](build-graphe-8b-sig/next-production.log) · [Vitest](build-graphe-8b-sig/vitest.log) · [Chrome Guiers](build-graphe-8b-sig/chrome-guiers.log) · [Chrome 8B-SIG](build-graphe-8b-sig/chrome-sig.log)

Chrome vérifie le rejet d’une cible incorrecte, l’aperçu avant activation, la recherche et les fiches, les deux pleins écrans, l’atelier, les couches absentes et le retrait du paquet. Les deux couches conservent leur tracé au changement de scénario à date fixe. Les trois POST observés appartiennent au comparateur S0–S2. Le paquet réel sans autorisation est absent des sorties d’import. Les chemins SIG protégés sont ignorés par Git et les URL de paquets renvoient HTTP 404 dans le build de recette. [Contrôle de diffusion](build-graphe-8b-sig/protection-public.log)

Le rejeu Web historique réussit **24 parcours sur 25**, dont les parcours SIG V1 et V2, l’atlas et le passage entre niveaux 1 et 2. Le parcours Plotly du niveau 1 reproduit l’écart connu de 8B-UI et 8C.1, avec 0 point affiché sur 201 attendus. [Chrome historique](build-graphe-8b-sig/chrome-historique.log) · [Témoin 8B-UI](build-graphe-8b-ui/chrome-historique.log)

### Captures Chrome sur données synthétiques

1. [Village hors du lac, recherche et fiche](build-graphe-8b-sig/captures/01-synthetique-village-et-fiche.png)
2. [Densité, Typha, villages, pirogues et filets](build-graphe-8b-sig/captures/02-synthetique-densite-pirogues-filets.png)
3. [Fiches du polygone et de la population couverte](build-graphe-8b-sig/captures/03-synthetique-inspection-typha-et-cellule.png)
4. [Carte en plein écran](build-graphe-8b-sig/captures/04-synthetique-carte-plein-ecran.png)
5. [Espace de simulation en plein écran et mode atelier](build-graphe-8b-sig/captures/05-synthetique-espace-plein-ecran-atelier.png)

## Non-régression scientifique

Le runner et l’API qualifiés de 8C.1 ont rejoué les campagnes 7C, 8A, 8B et 8C.1. Les **159 277 valeurs** sur les 101 dates communes de la diffusion pure, la configuration, la provenance d’observation et les quatre empreintes de trace concordent avec 8B-UI. La navigation retrouve les **1 468 positions** et **1 480 passages**. Les témoins H, géométries, trajectoires, états des filets, efforts et événements concordent avec les sorties historiques. Les comparaisons ignorent les durées d’exécution, tailles sérialisées et identifiants d’exécution. [Égalité scientifique](build-graphe-8b-sig/egalite-scientifique.json)

| Scénario | Captures (kg) | Biomasse finale (kg) | Résidu global maximal (kg) |
| --- | ---: | ---: | ---: |
| S0 | 4,084742272242521 | 3 489,6744958005506 | 4,55 × 10⁻¹³ |
| S1 | 2,2547666103609205 | 3 491,504471462432 | 4,55 × 10⁻¹³ |
| S2 | 11,36775521877852 | 3 482,3914828540137 | 1,36 × 10⁻¹² |

L’égalité des résultats S0, S1 et S2 couvre notamment les bilans cellulaires, les surfaces aquatiques, les biomasses initiales, les paramètres, les conductances et les chemins de pêche. La fixture J retrouve le diagnostic numérique historique près de l’épuisement. Son traitement relève de 8C-N. [Campagne 8C.1](build-graphe-8b-sig/guiers/qualification.json) · [Fixture J](build-graphe-8b-sig/fixtures.log) · [Empreintes finales](build-graphe-8b-sig/hashes-final.json)

## Limites de qualification

Le périmètre fonctionnel est qualifié sur le paquet synthétique. Les couches réelles attendent les pièces d’autorisation applicables à chaque usage. Les coordonnées des villages sont des positions source. Les accès nautiques demandent une qualification distincte. Le Typha demeure théorique et les zones d’exclusion décrivent un scénario historique. Les résultats géométriques et les captures de recette documentent le traitement logiciel et le bilan des surfaces.

## Commandes de reproduction

Depuis la racine avec Python et les dépendances de `scripts/guiers/requirements.txt`. Les sorties de génération exigent des sous-dossiers neufs de `local-sig-guiers`. Remplacer la date d’acquisition par celle de la copie examinée.

```powershell
python -B -m unittest discover -s scripts/guiers -v
python -B scripts/guiers/build_native_sig.py --out local-sig-guiers/8b-sig-synthetic
$hydro = 'web/apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson'
python -B scripts/guiers/audit_sig.py --hydro $hydro --etienne ../viabFishSng/data --acquired-at 2026-11-27 --native-enrichment --out local-sig-guiers/8b-sig-audit-native
```

Lorsque la pièce couvrant la dérivation et la consultation locale a été obtenue, ajouter `--local-use-proof $referenceUsage` à la commande d’audit, avec le dossier de sortie neuf. Pour une présentation couverte par une autre pièce, ajouter `--presentation-proof $referencePresentation`. Ouvrir `native-sig-local.json` dans l’import H natif. Pour la recette synthétique, ouvrir `native-sig-synthetic.json`.

```powershell
$out = 'build-graphe-8b-sig'
$runner = 'build-graphe-8c/runner/irritator-runner.exe'
$api = 'build-graphe-8c/api/apps/api/src/app.js'
node scripts/guiers/verify_experiment_7c.mjs $runner build-graphe-8c/runner/guiers-probe.exe $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
node scripts/guiers/verify_experiment_8a.mjs $runner $api "$out/replay-8a"
node scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
node scripts/guiers/verify_experiment_8c.mjs $runner "$out/fixtures"
node scripts/guiers/verify_guiers_8c.mjs $runner $api "$out/guiers"
node "$out/verify-replay.mjs"
```

Pour la recette Chrome, démarrer l’API et le frontend comme en 8B-UI. Depuis `web/apps/frontend` avec Node 24, fixer `FRONTEND_URL` selon le port utilisé et `IRRITATOR_GUIERS_SIG_FIXTURE` sur le chemin absolu du paquet synthétique. Les dossiers de captures sont réglables via `IRRITATOR_GUIERS_SIG_CAPTURES` et `IRRITATOR_GUIERS_UI_CAPTURES`. Le chemin `IRRITATOR_GUIERS_8C_REFERENCE` permet à Chrome de comparer les séries natives aux résultats 8C.1.

```powershell
npx tsc --noEmit --incremental false
npm test -- --configLoader runner --maxWorkers=1
npm run test:e2e -- tests/e2e/guiers-8b-sig.spec.ts tests/e2e/guiers-8b-ui.spec.ts tests/e2e/guiers-native.spec.ts tests/e2e/guiers-flux.spec.ts tests/e2e/guiers-mobility.spec.ts tests/e2e/guiers-fishing.spec.ts tests/e2e/guiers-coupled.spec.ts
npm run test:e2e -- tests/e2e/geo-atlas.spec.ts tests/e2e/guiers-spatial.spec.ts tests/e2e/levels-territory.spec.ts tests/e2e/graph-lab.spec.ts tests/e2e/graph-generic.spec.ts tests/e2e/graph-6d-native.spec.ts tests/e2e/workshop.spec.ts
```
