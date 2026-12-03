# Irritator · Incrément Graphe 7C

La diffusion pure du lac de Guiers s’exécute sur 100 jours dans le moteur 7B. Le profil Spatial avec flux livre par Fastify 1 577 séries aux 101 dates journalières, dont 679 séries signées en kg/j. La carte existante restitue ces observations avec une couche facultative. Les trajectoires communes de biomasse et de densité correspondent exactement aux fichiers 7A-FINAL vérifiés en 7B.

## 1. État Git initial

Le 3 décembre 2026, la branche `diffusion` et la référence locale `origin/diffusion` pointaient sur `c33ffef2604fc7232519b39278a95428d8fe6a38`. La copie de travail et l’index étaient propres. L’empreinte SHA-256 de `core.hpp` était `a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4`. La conclusion de QSS-7 v5 maintient P2/E3 + T1 en revue expérimentale. [État initial](build-graphe-7c/git-initial.txt) · [Note de revue QSS-7](QSS7_V5_MAINTAINER_NOTE.md)

## 2. Audit et réutilisation

| Source | Éléments réutilisés |
| --- | --- |
| [GRAPH-GENERIC](GRAPHE_INCREMENT_GENERIC.md) et [6D](GRAPHE_INCREMENT_6D.md) | Génération PIRT en mémoire, registre Gain-OBS, contrôles après hydratation, profil Complet, Fastify et limites existantes. |
| [7A](GRAPHE_INCREMENT_7A_GUIERS_NATIVE.md) | Modèle géographique issu de HydroLAKES v1.0, objet 1520. Projection scientifique EPSG:32628, affichage WGS84. |
| [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md) | Campagne Q-RHO, BDF journalier et sonde passive. Sur 100 j au pas natif de 0,02 j, le pur avait livré 266 971 bruts, 1 883 177 publications et 159 277 valeurs sur la grille journalière. Le profil HTTP qualifié était Spatial. |
| [7A-TER](GRAPHE_INCREMENT_7A_TER_QUALIFICATION.md) et [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md) | Distinction entre resampler passif et fermeture d’une date physique. Le protocole daté obtient la biomasse continue par requête à l’intégrateur et évalue la densité native sur son gain. |
| [7B](GRAPHE_INCREMENT_7B.md) | Route `/guiers-natif`, chronologie, emprise HydroLAKES, géométries projetées en cache, fiches de cellule, contrôles d’intégrité et indicateurs de biomasse et de densité. |

Spatial observe deux séries par cellule. Spatial avec flux ajoute le flux direct par interface. Complet observe sept sorties par cellule et les deux sens par interface. Le pas passif historique est de 0,01 j. La sonde 7A-BIS sait expérimenter à 0,02, 0,05 et 0,1 j. Les profils passifs et les exports PIRT conservent leur parcours. [Groupes et canaux](web/engine/runner/graph-observations.hpp) · [Sonde 7A-BIS](web/engine/runner/guiers-probe.hpp)

## 3. Flux natif et orientation

Le port `rho_i` reçoit la densité quantifiée du gain `density` de la cellule au plus petit identifiant ASCII. `rho_j` reçoit celle de l’autre cellule. Le gain de densité vaut `1/A` et reçoit la sortie quantifiée de `B`. La densité diagnostique `B/A` utilise l’état continu. Dans Edge, `gradient` est une somme QSS3 pondérée par `+1` et `−1`. Le multiplicateur `flux` applique la constante hydratée `G`. L’équation est donc `Fij = Gij × (ρi − ρj)`. Avec G en km²/j et ρ en kg/km², F est en kg/j.

Les messages QSS3 contiennent les coefficients `[a, b, c]` du polynôme `a + bΔt + cΔt²` à compter de leur date d’émission. G étant constante, le multiplicateur applique G aux trois coefficients de la différence. `flux` alimente `to_j`, puis la somme diffusée de la cellule j. `reverse` est un gain −1 relié à `to_i`, puis à la somme de i. Un flux positif alimente donc l’identifiant ASCII le plus grand. `obs_flux` est un gain terminal +1 alimenté par `flux`. La série Web `root/E…/flux` indique `root/E…/obs_flux` comme source native. [Registre Edge](web/engine/runner/graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/Edge.irt) · [Registre Cell](web/engine/runner/graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/Cell.irt)

## 4. Association des 679 interfaces

La configuration conserve 449 portions, 679 interfaces, 220,12220797308348 km², le quantum `0,001 kg/km²` et les biomasses initiales 7A-BIS. Les identifiants et conductances sont ceux de 7B. Le runner vérifie G après initialisation, l’ordre des entrées de densité, les couplages des sommes incidentes et le caractère terminal de `obs_flux`.

Le GeoJSON des liens est la copie octet pour octet de `geo_graph_links.geojson` de 7A-BIS, SHA-256 `7220d2ee16e87c7a5feb173b79c5cca00ecffda39de122078b58eb736303cd97`. L’index joint la géométrie, les deux extrémités, la conductance, l’instance et la série par `edge_id`. Il vérifie l’unicité, la topologie, les deux points représentatifs, les chemins, les unités, les dates et la complétude du résultat. Le test réordonne activement le GeoJSON et vérifie la conservation des données brutes. [Liens d’origine](web/apps/frontend/public/geography/guiers-native-links.geojson) · [Index cartographique](web/apps/frontend/lib/graph-lab/guiers-flux.ts)

## 5. Observation à date fermée

Avec `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1`, le runner termine toutes les transitions physiques à la date demandée. Il reprend le protocole 7A-FINAL pour B, lit le gain de densité, puis évalue le polynôme du gain terminal `obs_flux` à `date − tl`. Cette dernière lecture n’ajoute ni modèle, ni couplage, ni publication au moteur. Les observations retournent la date après fermeture physique et incluent les deux bornes. La provenance signale `qss3-terminal-flux-gain` et compte les lectures. Les coefficients effectivement émis par Edge sont relevés séparément par la sonde locale, sans instrumentation dans les sources de libirritator. [Collecte](web/engine/runner/graph-generic.cpp) · [Témoin d’émissions](web/engine/runner/guiers-flux-witness.hpp)

## 6. Critères numériques et fidélité

Aux dates d’événement, les comparaisons utilisent l’état à droite de la date, avec le dernier message de la fermeture physique. La sonde évalue son polynôme en Horner. Le budget d’évaluation est `128 ε` fois la somme des magnitudes de ses termes à la date. Pour l’oracle aux densités natives, l’échelle d’arrondi comprend aussi `G × (|ρi| + |ρj|)`. Le premier essai du bilan local a utilisé la seule amplitude du flux résultant. C0083 a dépassé ce budget de `1,56 × 10⁻²⁴ kg/j`. La recette retenue propage l’échelle des opérandes des arêtes incidentes, dont la différence peut subir une annulation. La correction porte sur le contrôle numérique de la sonde. [Critères préalables](build-graphe-7c/CRITERES.md) · [Premier essai](build-graphe-7c/qualification.log)

Pour BDF, on compare au flux obtenu avec les densités BDF journalières. Le budget est `G(|δρi| + |δρj|)` à partir des erreurs de densité constatées, augmenté des termes d’arrondi de chaque calcul. Il s’agit d’une propagation de l’erreur mesurée. Les critères propres à B et ρ sont ceux de la campagne 7A-BIS, vérifiés par égalité des séries à la campagne 7B. La précision de cette comparaison suit la référence BDF archivée aux dates communes.

| Comparaison sur les 68 579 flux journaliers | Résultat |
| --- | ---: |
| Lecture de `obs_flux` contre polynôme émis par Edge | Écart maximal 5,55 × 10⁻¹⁷ kg/j |
| Lecture contre `G × (ρi − ρj)` aux densités quantifiées | 4,42 × 10⁻¹⁶ kg/j |
| Écart maximal à l’oracle BDF | 9,00 × 10⁻⁵ kg/j |
| Maximum de la borne propagée à partir des densités BDF | 1,038 × 10⁻⁴ kg/j |
| Valeurs négatives / nulles / positives | 21 334 / 37 310 / 9 935 |
| Bornes signées | −0,75 et +0,0480138843 kg/j |

La sonde et le runner se rejoignent exactement sur les 159 277 valeurs journalières. Le runner direct, Fastify et la réponse reçue par Chrome transportent les mêmes valeurs et chemins. Le test Chrome vérifie le sens de chaque flèche aux jours 0 et 100 face aux séries reçues, la largeur de la flèche témoin et l’usage des valeurs reçues dans la couche et les inspecteurs. [Vérificateur](scripts/guiers/verify_experiment_7c.mjs) · [Mesures brutes](build-graphe-7c/qualification-final/qualification.json)

## 7. Conservation locale et globale

| Contrôle | Maximum absolu |
| --- | ---: |
| `Fij + Fji`, depuis les sorties natives opposées | 5,55 × 10⁻¹⁷ kg/j |
| Flux net incident contre le signal natif de diffusion | 1,23 × 10⁻¹⁶ kg/j |
| Flux net incident contre la dérivée native | 1,23 × 10⁻¹⁶ kg/j |
| Somme des dérivées natives des 449 cellules | 2,03 × 10⁻¹⁶ kg/j |
| Dérive de la masse totale depuis 3 493,759238072793 kg | 1,36 × 10⁻¹² kg |
| Intégrale des flux incidents contre intégrale de la dérivée native | 4,44 × 10⁻¹⁵ kg |
| Intégrale de la dérivée native contre `B(100) − B(0)` | 9,73 × 10⁻¹⁴ kg |

Le bilan global utilise les dérivées natives. Le bilan local signe chaque terme selon son extrémité. Pour l’intégration sur `[0,100]`, chaque segment de longueur h contribue `h × (a + h × (b/2 + h × c/3))`. Le calcul est analytique par segment, évalué en binaire64. Le budget inclut le nombre de segments, leurs contributions absolues et, pour le bilan de stock, les biomasses aux bornes. Les trapèzes pris aux seules dates journalières diffèrent de l’intégrale polynomiale par jusqu’à 0,01433 kg sur une interface. La carte affiche des débits et des stocks dans leurs unités propres.

## 8. Résolution et inversions

La sonde échantillonne les polynômes du pur sur `[0,10]` aux pas ci-dessous. Une inversion échantillonnée encadre deux observations non nulles de signes opposés. Les zéros consécutifs restent dans les séries brutes.

| Pas (j) | Inversions détectées | Interfaces dont le compte diffère de 0,01 j |
| ---: | ---: | ---: |
| 0,01 | 557 | 0 |
| 0,02 | 103 | 2 |
| 0,05 | 99 | 2 |
| 0,1 | 79 | 2 |
| 0,2 | 19 | 3 |
| 0,5 | 27 | 3 |
| 1 | 19 | 3 |

L’examen séparé des segments compte 577 bascules entre limites non nulles à une date d’événement et 406 racines simples à l’intérieur d’un segment. Il relève 482 segments identiquement nuls et 50 événements avec une seule limite nulle. Aucune tangence intérieure ni aucun discriminant non nul dans la bande d’incertitude du solveur n’a été classé. Les comptes de racines utilisent les coefficients natifs représentés et les bornes en virgule flottante. Les passages par des plages nulles sont conservés comme une catégorie d’observation distincte. Ces résultats décrivent le modèle quantifié pur. La grille journalière de la carte fournit des encadrements. Les 12 274 et 11 796 inversions de 7A-BIS relèvent de la logistique passive sur dix jours.

## 9. Budgets et performances

Le plafond reste de 12 millions de positions natives, 1 million de valeurs restituées et 24 Mio de JSON. Le profil 7C utilise le plafond de 500 000 pas. Le plafond de 1 000 000 réservé à la campagne Spatial historique conserve son périmètre. À 100 j, le resampler passif à 0,01 j demanderait 15 771 577 positions, et à 0,02 j 7 886 577. La lecture 7C a lieu uniquement aux dates de restitution. À 0,2 j, une grille théorique donnerait 790 077 valeurs. L’API accepte ses pas existants de 1, 0,5 et 0,1 j. À 0,1 j sur 100 j, les 1 578 577 valeurs dépassent le plafond.

| Rejeu direct Release | Valeurs | Lectures de flux | Durée totale | Collecte mesurée | JSON |
| --- | ---: | ---: | ---: | ---: | ---: |
| Spatial · 100 j / 1 j | 90 698 | 0 | 1,79 s | 94 ms | 1 435 396 o |
| Spatial avec flux · 100 j / 1 j | 159 277 | 68 579 | 2,30 s | 101 ms | 2 340 560 o |
| Spatial avec flux · 100 j / 0,5 j | 316 977 | 136 479 | 2,45 s | 221 ms | 4 392 460 o |
| Spatial avec flux · 10 j / 0,1 j | 159 277 | 68 579 | 2,04 s | 96 ms | 2 080 126 o |

Mesures ponctuelles sous Windows x64 et Node 24.22.3. La collecte inclut le protocole de lecture de B et l’évaluation de ρ et F. Le différentiel observé de 7 ms sur la grille journalière est indicatif. Les deux profils datés ont zéro brut et zéro publication du resampler. Sur un rejeu séparé, les pics de working set du runner sont de 36,4 Mio en Spatial et 38,1 Mio avec flux. L’échantillonnage mémoire est réalisé par `PeakWorkingSet64` sur le processus enfant. [Mesures directes et HTTP](build-graphe-7c/qualification-final/qualification.json) · [Mémoire](build-graphe-7c/memory.json)

## 10. Recette HTTP

`POST /api/v2/graph-generic/run` a reçu trois configurations valides. La grille journalière retourne HTTP 200, 2 195 603 octets, 1,51 s de temps TCP local et 14,24 ms de sérialisation Fastify sur le rejeu. Les grilles 0,5 j sur 100 j et 0,1 j sur 10 j s’exécutent aussi en parallèle et reproduisent leurs résultats directs. Les 449 gains, 449 quanta hydratés, 679 conductances vérifiées, chemins, compteurs et observations concordent. Les replis passifs conservent leur grille et ses limites.

Les requêtes pour une grille trop volumineuse, une configuration passive qui dépasse les positions disponibles, un mode ou budget introduit dans le corps, un identifiant répété ou une extrémité inconnue obtiennent HTTP 400. Un délai forcé de 10 ms renvoie HTTP 504, et un second appel avec un créneau déjà occupé renvoie HTTP 503. L’annulation TCP termine le véritable processus enfant et libère le créneau pour un nouveau calcul. [Résultats de la recette](build-graphe-7c/qualification-final/qualification.json)

## 11. Non-interférence et 7B

Spatial journalier, Spatial avec flux journalier et Spatial avec flux à 0,5 j totalisent chacun **209 960 pas physiques, 1 460 382 transitions physiques et 550 913 messages physiques** dans la sonde. Les digests ordonnés sont `bf21a6bf62e2272e` pour les dates, `40cf00517217e6fa` pour les transitions, `5698633cf28b498f` pour les états et échéances des intégrateurs QSS3 et `7cb079f980f18f78` pour les messages. Les lectures de contrôle sont projetées hors de ces digests. Les deux grilles à 100 j partagent 159 277 valeurs exactement égales. Les 90 698 valeurs B et ρ journalières concordent avec 7A-FINAL, et les 90 698 valeurs B et ρ du rejeu à 0,1 j sur dix jours correspondent au préfixe de sa grille fine. [Traces et contrôles](build-graphe-7c/qualification-final/qualification.json)

## 12. Carte et inspections

Sur la carte de diffusion, cocher **Collecter les flux de biomasse** puis cliquer sur **Simuler** lance la grille journalière. La couche **Flux de biomasse** se pilote indépendamment de la couleur des cellules en Biomasse ou Densité. Les traits utilisent les segments du GeoJSON. La flèche interne pointe dans le sens du transfert net et le poids graphique dépend de la magnitude sur une échelle logarithmique fixée pour toute la réponse. Le seuil visuel par défaut vaut 0,0001 kg/j. Un flux nul a un trait sans pointe. Une valeur absente est représentée par un pointillé si elle est indisponible au dessin, et une réponse incomplète est rejetée à l’entrée en conservant le calcul chargé.

L’affichage porte sur le lac entier ou sur les interfaces de la cellule sélectionnée. Le filtre conserve les données et les diagnostics. Une interface s’inspecte depuis la carte, par identifiant ou via la cellule. La fiche montre les extrémités, la conductance, les deux densités natives, le flux signé, sa trajectoire, le marqueur temporel et les encadrements de signe. Pour E0056, de C0040 à C0041, le flux passe de −0,5385731281 kg/j au jour 0 à +0,0012906831 kg/j au jour 100. La fiche de cellule présente la somme entrante, la somme sortante et le flux net en kg/j avec leurs courbes et les voisins. La somme des magnitudes affichée dans la légende est l’intensité des échanges sur les interfaces. Les géométries projetées sont réutilisées pendant la lecture. Les séries de F sont indexées par référence.

## 13. Captures et recette navigateur

Chrome a exercé le build Next.js de production, le proxy Fastify et le runner. Le test affiche et masque les 679 segments, filtre par cellule, suit un changement de direction, inspecte les deux fiches, change de date et de variable sans requête de calcul supplémentaire et rejette une réponse privée d’une série. Le chargement de la géographie inclut le GeoJSON de 178 197 octets. Le test mesure l’activation et le changement d’image à l’aide de deux rappels d’animation qui encadrent le rafraîchissement. Les temps dépendent de la session Chrome.

Le build final livre la carte et la géographie en 869 ms. La réponse de 2 195 601 octets arrive en 1,74 s après le clic, et le lecteur avec la couche visible en 1,88 s. L’activation de la couche prend 17,8 ms et le changement d’image 8,5 ms sur ce passage. Le compteur des appels reste à un pendant la restitution. Le deuxième appel exerce le rejet de la réponse incomplète. [Mesures Chrome](build-graphe-7c/browser-flux-metrics.json)

- Diffusion pure au jour 0 avec le seuil par défaut. [Carte du lac](build-graphe-7c/captures/01-flux-tout-le-lac.png)
- E0056 au jour 1 avec sa provenance et son changement de signe entre les jours 60 et 61. [Fiche d’interface](build-graphe-7c/captures/02-flux-inspection-e0056.png)
- C0040 au jour 1 avec trois interfaces incidentes et les trois courbes de flux. [Fiche de cellule](build-graphe-7c/captures/03-flux-incidents-c0040.png)

## 14. Tests et non-régressions

| Suite | Résultat |
| --- | --- |
| Runner graphe générique et 6D | 22/22. [Journal](build-graphe-7c/graphs.log) |
| Moteur 7B et observation native | Cinq exécutables de référence terminent avec le code 0. Les tests natifs d’échantillonnage et de lecture datée réussissent. [Moteur](build-graphe-7c/engine-tests.json) · [Codes des tests d’observation](build-graphe-7c/observation-exits.txt) |
| Frontend Vitest | 695/695 dans 54 fichiers, puis 9/9 sur le contrôle ciblé de livraison. [Suite complète](build-graphe-7c/frontend-vitest.log) · [Rejeu ciblé](build-graphe-7c/frontend-flux-final.log) |
| Next.js et Chrome | Build de production et contrôle TypeScript réussis. 20/20 sur les niveaux 1 et 2, Graphe, 6D, le générique et la carte. 4/4 sur le rejeu final ciblé. [Build](build-graphe-7c/frontend-delivery-clean.log) · [Suite Chrome](build-graphe-7c/playwright-final.log) · [Rejeu final](build-graphe-7c/playwright-delivery.log) |
| Fastify et processus | 66/67. Le parcours historique retrouve 7 appels au lieu des 10 de l’oracle, déjà répertorié en 7B. La recette indépendante 7C réussit. [Journal](build-graphe-7c/api-tests-final.log) |
| Précontrôle de démarrage | Le runner de livraison satisfait la sonde datée avec flux et les sondes Spatial et historiques. [Résultat](build-graphe-7c/preflight.log) |

## 15. Limites

Les inversions de la carte restent échantillonnées au jour. Le générique supporte d’autres grilles à l’intérieur des plafonds. Les observations passives historiques conservent leur convention de fermeture. La comparaison de segments concerne les polynômes du simulateur numérique QSS3. Le trait cartographique relie deux positions représentatives pour représenter un échange écologique net. Le résultat opérationnel qualifié est la diffusion pure. Aucun scénario logistique supplémentaire n’a été qualifié pour 7C.

## 16. Reproduction

Sous Windows, avec Node 24 et MSVC x64 Release, préparer un dossier de rejeu neuf. Les commandes ci-dessous réutilisent la bibliothèque qualifiée de 7A-FINAL et les données BDF et HTTP archivées. Remplacer le lanceur de la chaîne MSVC selon son installation locale.

```powershell
$out = 'build-graphe-7c-rejeu'
New-Item -ItemType Directory $out | Out-Null
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 2 --target irritator-runner guiers-probe observation-native-tests dated-qss-observation-tests
New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
node scripts/guiers/verify_experiment_7c.mjs "$out/runner/irritator-runner.exe" "$out/runner/guiers-probe.exe" `
  "$out/api/apps/api/src/app.js" build-graphe-7a-bis/source/graph-guiers-1000m `
  build-graphe-7a-final/http-node24 "$out/qualification"
$env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
$env:IRRITATOR_GUIERS_7A_BIS = '1'
./scripts/start-local-guiers.ps1 -RunnerPath "$out/runner/irritator-runner.exe"
```

Depuis la racine, lancer la recette Chrome contre les services démarrés. Avec un autre port, définir `FRONTEND_URL`. Pour la recette de production, utiliser `npm run build` puis `npm run start` depuis le frontend avec le proxy `IRRITATOR_API_URL` pointant sur Fastify.

```powershell
$proof = (Resolve-Path $out).Path
$env:IRRITATOR_7C_HTTP_WITNESS = Join-Path $proof 'qualification/daily-http.json'
$env:IRRITATOR_PLAYWRIGHT_REPORT = Join-Path $proof 'playwright.json'
Push-Location web/apps/frontend
npm test -- --configLoader runner --no-cache --maxWorkers 2
npm run test:e2e -- tests/e2e/guiers-flux.spec.ts tests/e2e/guiers-native.spec.ts --output (Join-Path $proof 'browser')
Pop-Location
```

## 17. État Git final

La livraison est locale sur `diffusion`, HEAD `c33ffef2604fc7232519b39278a95428d8fe6a38`. L’index est vide. L’empreinte `core.hpp` est identique au départ. Le rapport, le code, le témoin natif et les scripts sont dans la copie de travail. Les réponses volumineuses, captures et binaires de recette sont sous `build-graphe-7c/`. [État final](build-graphe-7c/git-final.txt)
