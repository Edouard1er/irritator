# Atelier à Mbane · Correctif 02

La livraison locale sur `atelier01` part de `02d6741c`. Le simulateur reste sur la route d’atelier existante. La démonstration ouvre **Activités de pêche** avec vingt pirogues, des ports et des zones diversifiés et des paramètres modifiables. L’onglet **Scénarios enregistrés** donne accès à douze campagnes exécutées par le runner de livraison. [Démonstration](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=02)

## Rapports par incrément

| Incrément | Réalisation et qualification |
| --- | --- |
| [02A · Configuration](ATELIER_MBANE_CORRECTIF_02A_CONFIGURATION.md) | Relances après « Fin », variantes sauvegardées, cinq pas, observations natives et rejeux historiques. |
| [02B · Visualisation](ATELIER_MBANE_CORRECTIF_02B_VISUALISATION.md) | Captures par période et par cellule, retour à la vue globale à date et zoom constants et diagnostics. |
| [02C · Catalogue spatial](ATELIER_MBANE_CORRECTIF_02C_CATALOGUE_SPATIAL.md) | Vingt ports, vingt zones, quarante placements, tableau et inventaire géographique. |
| [02D · Séances](ATELIER_MBANE_CORRECTIF_02D_SEANCES_CAMPAGNES.md) | Affectations indépendantes, cycles groupés en séances, continuité et horizons interrompus. |
| [02E · Navigation](ATELIER_MBANE_CORRECTIF_02E_NAVIGATION.md) | Couverture HydroLAKES, liaisons, durées et non-régressions du correctif 01. |
| [02F · Réserves et fraude](ATELIER_MBANE_CORRECTIF_02F_RESERVES_FRAUDE.md) | Périmètres physiques, restrictions temporelles, effort natif par portion et comparaison des cinq taux. |

## Campagnes accessibles

| Identifiant | Campagne native | Actives | Grille | Capture (kg) |
| --- | --- | ---: | --- | ---: |
| MB-C02-01 | Affectations communes | 10 | H-1000 | 7,35 |
| MB-C02-02 | Affectations aléatoires | 20 | H-1000 | 15,74 |
| MB-C02-03 | Affectations personnalisées | 10 | H-1000 | 8,15 |
| MB-C02-04 | Trente séances et changements de zones | 10 | H-500 | 22,03 |
| MB-C02-05 | Attente au port et réimmersion | 1 | H-1000 | 7,02 |
| MB-C02-06 | Réserve stricte | 16 | H-1000 | 40,80 |
| MB-C02-07 | Fraude de 25 % | 20 | H-1000 | 47,89 |
| MB-C02-08 | Fraude de 50 % | 20 | H-1000 | 49,22 |
| MB-C02-09 | Fraude de 75 % | 20 | H-1000 | 50,45 |
| MB-C02-10 | Fraude de 100 % | 20 | H-1000 | 51,60 |
| MB-C02-11 | Réserves temporaires superposées | 1 | H-1000 | 5,99 |
| MB-C02-12 | Sans réserve | 20 | H-1000 | 51,60 |

La bibliothèque de qualification lit les fichiers `.mbane.json` contenant les paramètres, les programmes et les résultats de ces exécutions. Les empreintes, identifiants, volumes et diagnostics figurent dans le manifeste. MB-C02-06 documente quatre poses rejetées avant l’exécution du régime strict. [Manifeste et résultat synthétique](build-atelier-mbane/correctif-02/scenarios/manifest.json) · [Journal des 12 exécutions](build-atelier-mbane/correctif-02/scenarios.log)

## Recette finale

Les 32 parcours Playwright ont réussi sous Chrome Desktop sur Windows, avec des contrôles à 1366 × 768, 1920 × 1080 et 2560 × 1440. La recette couvre notamment les régressions 11B et 11H, la projection, l’ouverture de chacune des douze campagnes, le rejeu natif de MB-C02-02 et une campagne avec réserve polygonale sur H-500. La démonstration a été laissée ouverte sur **Activités de pêche**, avec les vingt pirogues visibles dans la flotte. [Rapport Playwright](build-atelier-mbane/correctif-02/playwright-final.json) · [Journal Playwright](build-atelier-mbane/correctif-02/playwright-final.log) · [Captures des parcours](build-atelier-mbane/correctif-02/playwright-final/)

Les 12 tests ciblés de l’API et les 38 tests frontend ont réussi. Les rapports A à F donnent les résultats des qualifications natives et géographiques. [Journal API](build-atelier-mbane/correctif-02/tests-api-rejeu.log) · [Journal frontend](build-atelier-mbane/correctif-02/tests-frontend-rejeu.log)

## Services et reproduction

Le frontend et l’API de production sont compilés dans la session `20261208-050523-4420-22880`. Le runner SHA-256 `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d` annonce le protocole 1 et accepte les requêtes 1, 2 et 3. Les témoins H-500 de la session couvrent la biomasse et une campagne de trois pirogues, six cycles et un résidu maximal de 3,37 × 10⁻¹¹ kg. [Frontend 4420](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=02) · [Santé API 4421](http://127.0.0.1:4421/api/v1/health) · [Runner](http://127.0.0.1:4421/api/v2/guiers-atelier/status) · [Témoins natifs](build-atelier-mbane/sessions/20261208-050523-4420-22880/campagne-temoin.json)

Les journaux de la session sont sous `D:\these\irritator\build-atelier-mbane\sessions\20261208-050523-4420-22880`. [Frontend](build-atelier-mbane/sessions/20261208-050523-4420-22880/web.log) · [API](build-atelier-mbane/sessions/20261208-050523-4420-22880/api.log) · [Compilation frontend](build-atelier-mbane/sessions/20261208-050523-4420-22880/compilation-web.log) · [Compilation API](build-atelier-mbane/sessions/20261208-050523-4420-22880/compilation-api.log) · [Qualification du runner](build-atelier-mbane/correctif-02/qualification-runner-finale.log)

```powershell
./web/build-runner.ps1 -SkipEngineBuild -BuildOnly -EngineBuildDir build-atelier-11h-1/moteur-livraison -RunnerBuildDir build-atelier-mbane/correctif-02/runner-02f
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
./build-guiers-tools/node.exe scripts/guiers/generer-mbane-02-scenarios.mjs http://127.0.0.1:4421 build-atelier-mbane/correctif-02/scenarios build-atelier-mbane/correctif-02/verification-02d.json build-atelier-mbane/correctif-02/verification-02f.json
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
```

## Domaine et limites

Les témoins halieutiques utilisent H-1000 et H-500, HydroLAKES et les filets de 1 ou 2 km. Le profil de livraison réserve 512 Mio au processus natif et limite une réponse à 64 Mio. Les quantités demandées et disponibles apparaissent dans les refus de mémoire. Ces budgets configurables protègent le poste. Le plus grand résultat des douze campagnes est de 13 422 983 octets. Les tolérances numériques utilisées figurent dans chaque rapport.

Les accès sont géographiquement raccordés au contour historique et restent à confirmer sur le terrain. Le protocole interactif actuel exige des commandes adressées aux portions de filet pour modifier une réserve polygonale en cours de calcul. Les campagnes géométriques ont été exécutées en mode campagne, avec réserves permanentes et temporaires.
