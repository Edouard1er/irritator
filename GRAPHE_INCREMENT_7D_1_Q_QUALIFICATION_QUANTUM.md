# Irritator · 7D.1-Q · Qualification du quantum surfacique

**Décision B-Q au 4 décembre 2026.** P1, le profil expérimental QSS-7 v5, est qualifié pour la réaction-diffusion sur H jusqu’à 100 jours avec un quantum de **0,0005 kg/km²**. P0, le profil de production, échoue sur H à 7 jours avec ce même quantum. Les deux profils passent L0–L11, V1–V4, la diffusion seule sur H à 100 jours et la croissance seule sur H à 7 jours. La revue du moteur et du contrat de quantum reste ouverte. [Critères préalables](scripts/guiers/CRITERES_7D_1_Q.md) · [Sélection consignée avant validation](build-graphe-7d-1-q/selection.json) · [Résultats](build-graphe-7d-1-q/qualification.json)

## Audit et périmètre

La copie de travail était propre au départ sur `diffusion`. `HEAD`, `origin/diffusion` et la branche distante vérifiée via le connecteur GitHub correspondaient à `b1ec38154751dffe52ee353dd984798025679d63`. Le terminal a échoué à joindre GitHub en HTTPS. L’audit reprend la composition et la recette de [7D.1](GRAPHE_INCREMENT_7D_1_REACTION_DIFFUSION.md), les données et tolérances de [7A-BIS](GRAPHE_INCREMENT_7A_BIS_QUALIFICATION.md), les plafonds et la fermeture des dates de [7A-FINAL](GRAPHE_INCREMENT_7A_FINAL.md), les diagnostics de [QSS-7 v5](QSS7_V5_QUALIFICATION.md), le contre-exemple de [8C-N.1](GRAPHE_INCREMENT_8C_N_POSITIVITE.md), le domaine qualifié SSPRK de [8C-N.2](GRAPHE_INCREMENT_8C_N2_NATIF.md) et les recettes historiques de [8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md). Les modifications sont dans le banc 7D.1 et la documentation. [Commit distant](https://github.com/Edouard1er/irritator/commit/b1ec38154751dffe52ee353dd984798025679d63) · [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)

Le banc conserve le constructeur natif, les composants `Cell` et `Edge` et les requêtes historiques de H. Le domaine compte 449 populations, 679 interfaces et 220,122207973 km². Les densités initiales de 5 et 20 kg/km² donnent une masse de 3 493,759238073 kg. Les expériences logistiques reprennent 0,1 j⁻¹ et 100 kg/km². Les bilans géographiques suivent les deux zones historiques. Chaque essai H exporte les cumuls à la journée, et le banc vérifie les extrêmes de stock, de densité et de bande entre les restitutions. [Requête H](build-graphe-7d-1-q/campagne/p1/lac/H-rd-100/request.json)

L’option de compilation `GUIERS_FINE_QUANTUM` génère dans le dossier de construction une copie de `graph-generic.cpp` dont le plancher surfacique passe de 0,001 à 0,0001 kg/km². La conversion surfacique et les vérifications du constructeur restent celles du runner historique. Après l’initialisation, la sonde lit le `dQ` de chaque intégrateur et vérifie l’égalité exacte avec `Aᵢ × dQρ`. À C0083, d’aire 4,256699646 m², le quantum retenu hydrate environ 2,12835 × 10⁻⁹ kg. Les deux runners historiques rejettent la requête à 0,0005 kg/km² sur `quantum.value`. [Construction](scripts/guiers/7d-1/CMakeLists.txt) · [Rejet public P0](build-graphe-7d-1-q/contrat-public/p0.json) · [Rejet public P1](build-graphe-7d-1-q/contrat-public/p1.json)

## L6 · Sensibilité et coût

L6 conserve deux cellules de 1 km² avec 5 et 20 kg initialement, une croissance de 0,1 j⁻¹, une capacité surfacique de 100 kg/km² et une conductance de 0,05 km²/j. Avant la construction expérimentale, les deux sondes historiques retrouvent exactement les réponses 7D.1 à 0,001 kg/km², hors chronométrage et mémoire. À 7 jours, la production native vaut 18,863026251 kg et BDF donne 18,860273589 kg. Les deux références BDF diffèrent au plus de 1,67 × 10⁻⁸ kg sur la production totale. Le seuil de production de L6 est de 0,0025 kg sur toutes les dates de la grille de 0,1 j. [Rejeu préalable](build-graphe-7d-1-q/prealable/p0/result.json) · [Empreintes du protocole préalable](build-graphe-7d-1-q/prealable/empreintes.json)

P0 et P1 donnent les mêmes trajectoires et jets détaillés sur chacun des cinq quanta, avec les mêmes empreintes des dates, transitions, ports et messages. Le maximum de l’erreur globale est atteint à 7 jours dans les cinq cas. Les chronos de chaque profil, séparés de la construction et de la restitution, et la mémoire sont consultables dans le CSV et les JSON. Les mesures portent sur des exécutions instrumentées sous la charge locale. [Parité L6](build-graphe-7d-1-q/parite-l6.json) · [Graphiques de sensibilité](build-graphe-7d-1-q/figures/sensibilite-l6.png) · [Mesures précision–coût](build-graphe-7d-1-q/sensibilite-l6.csv)

| Quantum (kg/km²) | Écart global (kg) | Écart / seuil | Erreur max. B (kg) | Pic RMS (kg/km²) | Transitions / messages / micro-pas | Verdict |
| ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 0,01 | +0,007334973 | 2,9340 | 0,004348375 | 0,009586371 | 518 / 199 / 81 | Rejet |
| 0,001 | +0,002752662 | 1,1011 | 0,002139355 | 0,002140624 | 763 / 289 / 126 | Rejet |
| **0,0005** | **+0,000788242** | **0,3153** | **0,000492859** | **0,000755448** | **861 / 325 / 144** | **Retenu** |
| 0,00025 | +0,000629918 | 0,2520 | 0,000456664 | 0,000412857 | 1 008 / 379 / 171 | Réussite |
| 0,0001 | +0,000287976 | 0,1152 | 0,000215624 | 0,000172840 | 1 253 / 469 / 216 | Réussite |

Le premier quantum admissible réduit l’écart de production d’environ 71,4 % pour 14,3 % de micro-pas supplémentaires par rapport à 0,001 kg/km². L’erreur de densité maximale est de 0,000926164 kg/km², le minimum de stock de 5 kg et le maximum du résidu global de 7,11 × 10⁻¹⁵ kg. Les cinq mesures donnent une décroissance observée de l’erreur globale. La contribution de quantification évolue de façon non monotone sur les trois quanta fins. [Résultat L6 au quantum retenu](build-graphe-7d-1-q/campagne/p0/sensibilite/L6-0.0005/result.json)

## L6 · Décomposition signée

La sonde intègre la réaction effectivement routée depuis `growth`. En parallèle, elle intègre `f(q)` sur les émissions du port de biomasse et `f(X)` sur les changements du polynôme continu, avec les horloges natives respectives. Pour `f(x) = rx − (r/K)x²`, le carré de `q` est intégré jusqu’au degré quatre et celui de `X` jusqu’au degré six. Le calcul ramène chaque segment à l’intervalle unité et compense l’accumulation des intégrales. Les observations journalières ou décimales lisent le cumul sans découper les segments natifs. Une quadrature de Gauss à quatre points recalcule indépendamment ces intégrales à partir des jets archivés. Sur L1, les sorties physiques avec et sans décomposition coïncident, avec les mêmes empreintes de transitions et de messages. Sur L6 au quantum retenu, l’écart à la quadrature atteint au plus 3,55 × 10⁻¹⁵ kg et la somme des trois termes retrouve exactement l’erreur signée aux dates conservées. [Contrôle L1](build-graphe-7d-1-q/campagne/p0/instrumentation/L1/result.json) · [Décomposition par date et par population](build-graphe-7d-1-q/campagne/p0/sensibilite/L6-0.0005/decomposition.csv) · [Graphique](build-graphe-7d-1-q/figures/decomposition-l6.png)

| Contribution à 7 j (g) | A | B | Total |
| --- | ---: | ---: | ---: |
| Opérateurs, `R_QSS − ∫f(q)` | +0,459134 | +0,239577 | +0,698712 |
| Quantification, `∫f(q) − ∫f(X)` | +0,013943 | −0,019530 | −0,005587 |
| Trajectoire, `∫f(X) − R_ref` | +0,070000 | +0,025117 | +0,095117 |
| Écart signé | +0,543078 | +0,245164 | +0,788242 |

Le terme des opérateurs domine l’écart observé aux cinq quanta. À 0,0005 kg/km², les deux cellules compensent partiellement leurs erreurs de quantification, et la contribution nette de quantification compense une partie des termes positifs. La décomposition est une identité algébrique. Le terme des opérateurs inclut potentiellement les effets de synchronisation et d’arrondi avec ceux de la troncature à l’ordre deux.

## Validation des candidats

La sélection de 0,0005 kg/km² pour P0 et P1 est écrite avant L0–L11, V1–V4 et H. Les deux profils passent les 16 fixtures avec le même quantum. Les cas historiques conservent l’équilibre à zéro et à la capacité, la décroissance au-dessus de la capacité, le flux nul à densité égale, la réalimentation, C0083, les paramètres hétérogènes et le passage de la réaction par zéro. V1 vérifie les aires, densités, taux et capacités différents, V2 un couplage fort, V3 une population vide connectée à un stock supérieur à sa capacité et V4 un graphe hétérogène à quatre populations. Le banc compare les deux références BDF ou la solution analytique, rejoue chaque cas et retrouve exactement les trames communes des grilles de 0,1 j et 1 j. [Paramètres fixés avant les essais](scripts/guiers/7d-1/fixtures-validation.json) · [Résultats par cas](build-graphe-7d-1-q/qualification.json)

## Lac H · Progression et calendrier

Les deux profils passent les témoins indépendants. En diffusion seule à 100 jours, ils exécutent chacun 216 392 micro-pas et le résidu global maximal vaut 4,55 × 10⁻¹³ kg. En croissance seule à 7 jours, ils exécutent 14 497 micro-pas et l’écart global de production vaut +0,038561765 kg. [Diffusion seule](build-graphe-7d-1-q/campagne/p0/lac/H-pure/result.json) · [Croissance seule](build-graphe-7d-1-q/campagne/p0/lac/H-growth/result.json)

| Profil et horizon couplé | Verdict | Pire écart / seuil | Micro-pas | Résidu global maximal (kg) |
| --- | --- | ---: | ---: | ---: |
| P0 · 7 j | Rejet, 26 cellules hors bande et seuil de production dépassé | 1,092803 | 58 662 | 1,36 × 10⁻¹² |
| P1 · 7 j | Réussite | 0,857314 | 58 832 | 6,82 × 10⁻¹³ |
| P1 · 30 j | Réussite | 0,941727 | 249 264 | 1,82 × 10⁻¹² |
| P1 · 60 j | Réussite | 0,941727 | 470 282 | 7,28 × 10⁻¹² |
| P1 · 100 j | Réussite | 0,941727 | 716 300 | 7,28 × 10⁻¹² |

À 7 jours, l’écart de production de P0 atteint +0,381798974 kg pour une limite de 0,349375924 kg. Son dernier événement est à 6,998548260 j et le bilan est restitué au jour 7. La progression P0 s’arrête à cet essai. Le premier segment hors bande identifié concerne C0430. À 0,00031249999999999984 j, les deux profils ont les mêmes coefficients après l’entrée de dérivée. Le polynôme de franchissement, résolu indépendamment à partir de ces coefficients, donne une durée positive d’environ 1,19345 × 10⁻¹⁶ j. P0 publie une échéance passive. Sa densité quantifiée reste à 20 kg/km² sur le segment jusqu’à 0,131719408 j et l’écart à B/A y atteint 0,221618 kg/km² pour une bande de 0,0005 kg/km². P1 publie cette durée et consomme l’échéance à 0,0003125000000001192 j. La trace localise une restauration v5 à quantum identique. La production globale agrège les écarts de calendrier et leurs effets sur tous les échanges. [Contre-exemple P0](build-graphe-7d-1-q/campagne/p0/lac/H-rd-7/result.json) · [Comparaison des publications de C0430](build-graphe-7d-1-q/calendrier/comparaison.json)

À 100 jours, P1 produit 18 510,462259 kg contre 18 510,473275 kg par BDF. Le rapport maximal au seuil est atteint au jour 9, avec +0,329016764 kg pour 0,349375924 kg. Les erreurs maximales de biomasse et de densité valent 0,039905 kg et 0,067249 kg/km², pour un pic RMS de 0,004813 kg/km². Le résidu maximal de zone vaut 2,19 × 10⁻¹¹ kg. P1 consomme 716 300 pas sur le million autorisé pour H à 100 jours, avec au plus 105 à une même date sur 2 000 autorisés. La réponse fait 10,41 Mio sur 24. Les trames journalières contiennent 501 162 valeurs numériques avant les diagnostics. La plus petite durée positive consommée observée en réaction-diffusion vaut 5,42 × 10⁻²⁰ j. Le compteur d’additions absorbées vaut zéro pour P0 et P1 sur ces essais couplés. Le corpus v5 retrouve 10 820 entrées de racines, les six diagnostics sous-normaux et les classifications archivées des 1 535 cas de consommation. [H à 100 j](build-graphe-7d-1-q/campagne/p1/lac/H-rd-100/result.json) · [Trajectoires, budgets et bilans](build-graphe-7d-1-q/figures/lac-h.png) · [Vérification v5](build-graphe-7d-1-q/corpus-v5/verification.json)

Pour la revue des mainteneurs, le dossier associe la requête de H, les échéances divergentes à coefficients égaux, le contrôle du corpus v5, les seuils de production et les budgets mesurés. Le domaine qualifié couvre H dans cette configuration de réaction-diffusion, avec sorties journalières et quantum de 0,0005 kg/km². Une éventuelle extension publique du quantum et l’adoption de P1 relèvent d’une décision distincte. La réaction avec captures et réserves relève de 7D.2.

## Non-régression

- Le rejeu public à 100 jours et à 0,001 kg/km² retrouve les quatre archives fines de diffusion et de logistique, ainsi que l’égalité des dates communes aux grilles journalières et fines. La qualification historique de P1 est documentée par ce rejeu, et le résultat 7D.1-Q provient de la campagne indépendante au quantum retenu. [Comparaison 7A-FINAL et v5](build-graphe-7d-1-q/historique/comparaison.json)
- Sous Node 24.22.3, les recettes historiques retrouvent exactement **159 277 valeurs** de 7C, les témoins de mobilité 8A et d’activité 8B, et les trajectoires et diagnostics de S0–S2. Les fixtures 8C.1, les réserves 8B-R et le transfert natif 8C.2 passent et retrouvent leurs réponses 7D.1 hors chronométrage, taille de réponse et identifiant d’exécution. Dans le banc du lac 8C.2, les séries, l’effort et les événements des **57** configurations admissibles 8C-R coïncident avec les archives. Les 26 tests SIG passent dans leur runtime qualifié. [Égalité scientifique](build-graphe-7d-1-q/non-regression/egalite-scientifique.json) · [Comparaison avec 7D.1](build-graphe-7d-1-q/non-regression/comparaison-7d-1.json) · [Retours des recettes](build-graphe-7d-1-q/non-regression/retours.log) · [Lac 8C.2](build-graphe-7d-1-q/non-regression/lac/qualification.json) · [SIG](build-graphe-7d-1-q/non-regression/sig.log)
- Les tests Chrome originaux donnent **12 réussites sur 13 au premier passage**, y compris le parcours des niveaux 1 et 2. La comparaison 8B-UI échoue sur la propriété `nativeRecovery: true` du résultat courant, absente du témoin de configuration antérieur. L’assertion et sa trace sont conservées. L’égalité des résultats scientifiques S0–S2 est contrôlée par le rejeu natif ci-dessus. Les 11 réussites du premier passage en 7D.1 et les deux réussites dans des variantes restent des résultats distincts. [Empreintes des tests originaux](build-graphe-7d-1-q/non-regression/chrome-sources.log) · [Journal Chrome](build-graphe-7d-1-q/non-regression/chrome-original.log)

## Reproduction

Depuis la racine, utiliser MSVC x64, Ninja et les archives 7A-FINAL et QSS-7 v5 décrites dans le [rapport 7D.1](GRAPHE_INCREMENT_7D_1_REACTION_DIFFUSION.md#reproduction). Le rejeu ci-dessous utilise Python 3.12 du runtime local avec NumPy 2.5.5, SciPy 1.18.1 et Matplotlib 3.11.2. Une installation Python contenant ces paquets peut être passée directement à `-Python`.

```powershell
$python = (Resolve-Path build-graphe-8c-n2/sig-historical-runtime/sig-python.exe).Path
$packages = (Resolve-Path build-graphe-7d-1/python).Path
$out = 'build-graphe-7d-1-q'
& scripts/guiers/7d-1/replay_quantum.ps1 -Python $python -PythonPackages $packages -Output $out

$node = (Resolve-Path build-guiers-tools/node.exe).Path
$runner = (Resolve-Path build-graphe-8c-2/runner/irritator-runner.exe).Path
$probe = (Resolve-Path build-graphe-8c-2/runner/guiers-probe.exe).Path
$api = (Resolve-Path build-graphe-8c-2/api/apps/api/src/app.js).Path
$nr = "$out/non-regression"
& $node scripts/guiers/verify_experiment_7c.mjs $runner $probe $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$nr/replay-7c"
& $node scripts/guiers/verify_experiment_8a.mjs $runner $api "$nr/replay-8a"
& $node scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$nr/replay-8b"
& $node scripts/guiers/verify_experiment_8c.mjs $runner "$nr/fixtures-8c"
& $node scripts/guiers/verify_guiers_8c.mjs $runner $api "$nr/guiers"
& $node scripts/guiers/verify_experiment_8b_r.mjs $runner $api "$nr/reserves" build-graphe-8c/guiers
& $node scripts/guiers/verify_experiment_8c_2.mjs $runner "$nr/fixtures-8c-2"
& $node scripts/guiers/verify_guiers_8c_2.mjs $runner $api "$nr/lac" build-graphe-8c-r
& $node "$nr/verify-replay.mjs"
& $node scripts/qss7/verify-v5.mjs "$out/corpus-v5" build-qss7-v4
& $python -X utf8 -B -m unittest discover -s scripts/guiers -p 'test_*.py'
```

Pour Chrome, depuis `web/apps/frontend` de la copie de recette 7D.1, utiliser Node 24 avec les serveurs Fastify et Next.js, `IRRITATOR_SPATIAL_NATIVE_OBSERVATION=1`, `IRRITATOR_GUIERS_7A_BIS=1`, `FRONTEND_URL` vers Next et `IRRITATOR_API_URL` vers Fastify. Pointer `IRRITATOR_GUIERS_8C_REFERENCE` vers `build-graphe-8c/guiers` et `IRRITATOR_GUIERS_SIG_FIXTURE` vers `local-sig-guiers/8b-sig-synthetic/native-sig-synthetic.json` par chemins absolus. Définir `IRRITATOR_PLAYWRIGHT_REPORT` et `--output` dans le dossier de preuves.

```powershell
& $node node_modules/@playwright/test/cli.js test 'guiers-(8b-r|8b-sig|8b-ui|8c-2|coupled|fishing|flux|mobility|native)\.spec\.ts|levels-territory\.spec\.ts' --output $chromeResults
```

Les requêtes, les intégrales, les jets détaillés de L6, les premières échéances de C0430, les sorties refusées et les journaux sont dans `build-graphe-7d-1-q/`. [Journal du rejeu](build-graphe-7d-1-q/rejeu.log) · [Sélection](build-graphe-7d-1-q/selection.json)
