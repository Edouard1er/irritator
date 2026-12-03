# Irritator · Incrément Graphe 8B-UI

Recette du 3 décembre 2026 sur la branche `diffusion`. Au départ, `HEAD` et la référence locale `origin/diffusion` pointaient sur `c50644c08e77664ecaa79628ece49caa91e1a7e6`, avec une copie de travail et un index propres. La restitution concerne le parcours `/guiers-natif`, de la diffusion pure au couplage pêche et diffusion.

## Carte et lecture

La carte colore les 449 polygones écologiques HydroLAKES avec la densité native en kg/km² à la dernière date collectée. La gamme va de `#FFF1F0` à `#A70F1B`. La biomasse en kg reste sélectionnable et utilise une gamme bleu-vert. L’effort couplé est bleu, le débit de prélèvement ocre et le cumul des captures brun. Les légendes indiquent la grandeur et son unité. Le zéro a sa propre couleur, les données manquantes sont hachurées, les observations négatives ou non finies utilisent le jaune lorsqu’elles sont présentes au rendu et la sélection est indiquée par un contour foncé.

Les classes sont calculées linéairement entre le plus petit positif et le maximum. Une valeur positive constante utilise la couleur médiane et un ensemble sans valeur positive affiche un message dédié. En comparaison, les bornes parcourent toutes les dates des trois résultats, avec une seule palette par grandeur. La même carte permet de superposer les scénarios par alternance à la date et à l’emprise choisies. L’échelle logarithmique des flux utilise un maximum commun. Les flèches bleu foncé ont un halo clair. Le graphe de navigation, les itinéraires tiretés, les symboles de pirogue et les filets cyan ont des commandes distinctes. Les couleurs prévues pour les réserves, le Typha et les villages restent disponibles pour leurs futurs chantiers.

Les boutons de plein écran appellent le composant `SpatialFullscreen`. Le mode carte contient le lecteur, les couches, la légende, la comparaison par changement de scénario et les fiches. Le mode espace contient aussi les indicateurs globaux et le tableau complet. Les modes sont mutuellement exclusifs. L’élément SVG, son emprise et ses sélections restent montés. Le navigateur met à jour son affichage à la nouvelle taille. La sortie se fait par le bouton ou Échap. En cas de refus ou d’absence de l’API, un message s’affiche et la carte reste utilisable dans la page.

Le mode atelier replie le réglage de la capturabilité et laisse visibles le jour et l’heure, le stock de départ, la biomasse restante, la concentration moyenne, les pirogues, les filets actifs, l’effort et les captures. Le statut expérimental et non calibré et la croissance désactivée restent visibles dans les deux modes plein écran. Le lecteur distingue les observations écologiques, les dates de navigation et les opérations sur les filets. Comme en 8B, le Jour 1 commence à l’instant natif zéro. Le lecteur avance sur l’union triée des dates exactes et affiche les secondes, puis le jour natif précis si plusieurs dates partagent le même libellé horaire.

## Précision et résultats

`guiers-display.ts` centralise le format français à deux décimales. Les valeurs non nulles de magnitude inférieure à 0,01 ou d’au moins un milliard passent en notation scientifique avec un exposant typographique. Les comptages restent entiers et les identifiants sont affichés tels quels. Le composant `GuiersValue` fournit la valeur brute dans les infobulles des indicateurs, des légendes, du comparateur et des détails scientifiques. `guiers-coupled-display.ts` calcule les bornes et la chronologie à partir des réponses déjà chargées.

| Scénario | Pirogues actives | Effort (km·h) | Captures affichées (kg) | Captures brutes (kg) | Biomasse restante affichée (kg) |
| --- | ---: | ---: | ---: | ---: | ---: |
| S0 · Concentration | 10 | 480,00 | 4,08 | 4,084742272242521 | 3 489,67 |
| S1 · Réduction | 5 | 240,00 | 2,25 | 2,2547666103609205 | 3 491,50 |
| S2 · Redistribution | 10 | 480,00 | 11,37 | 11,36775521877852 | 3 482,39 |

Le tableau d’interface donne aussi les captures et la biomasse par secteur. Un nouveau calcul rejeté est signalé, avec son code natif et la mention de l’ancien résultat valide s’il reste affiché. La fixture J reproduit le minimum négatif de densité de `−0,00055648069454583093 kg/km²`. Le chantier 8C-N en fait son point de départ obligatoire. [Égalité des résultats natifs](build-graphe-8b-ui/egalite-8c.log) · [Critères 8C](scripts/guiers/CRITERES_8C.md) · [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)

## Captures Chrome

1. [Carte des concentrations avec la gamme rouge et sa légende](build-graphe-8b-ui/captures/01-densite-rouge.png)
2. [Flux de biomasse sur la carte des concentrations](build-graphe-8b-ui/captures/02-densite-et-flux.png)
3. [Pirogues et filets immergés](build-graphe-8b-ui/captures/03-pirogues-et-filets.png)
4. [Carte en plein écran avec lecteur, couches, légende et inspection](build-graphe-8b-ui/captures/04-carte-plein-ecran.png)
5. [Espace de simulation en plein écran et mode atelier](build-graphe-8b-ui/captures/05-espace-plein-ecran.png)
6. [Comparaison des scénarios de Mbane](build-graphe-8b-ui/captures/06-comparaison-mbane.png)
7. [Indicateurs au format français](build-graphe-8b-ui/captures/07-indicateurs-format-francais.png)
8. [Détails scientifiques avec quanta et résidus](build-graphe-8b-ui/captures/08-details-scientifiques.png)

## Vérifications

- **Données natives et HTTP.** Les campagnes 7C, 8A, 8B et 8C.1 ont été rejouées avec le runner 8C.1. Le rejeu 7C retrouve les 159 277 valeurs sur les dates communes. S0, S1 et S2 retrouvent exactement leurs séries, paramètres, géométries, événements, itinéraires et historiques d’effort de référence. Les empreintes du noyau et des ressources versionnées de 8C.1 concordent. Les bancs ont exercé les protections HTTP, dont les limites de corps, de délai, de concurrence et l’annulation du processus. [7C](build-graphe-8b-ui/replay-7c-final/qualification.json) · [8A](build-graphe-8b-ui/replay-8a/qualification.json) · [8B](build-graphe-8b-ui/replay-8b/qualification.json) · [8C.1](build-graphe-8b-ui/guiers/qualification.json) · [Empreintes](build-graphe-8b-ui/hashes.json)
- **Next.js et Chrome.** Build de production et huit parcours Guiers réussis. La recette vérifie le changement de scénario à date fixe, le zoom et la sélection après redimensionnement, l’exclusion des deux pleins écrans, la sortie par Échap et bouton, le refus de l’API du navigateur et l’affichage du dernier résultat valide après rejet. Le comparateur utilise les trois POST de son lancement pendant la recette. [Build](build-graphe-8b-ui/next-production.log) · [Chrome Guiers](build-graphe-8b-ui/chrome-8b-ui.log)
- **TypeScript et Vitest.** Contrôle TypeScript réussi. Vitest valide 720 tests sur 55 fichiers avec Node 24.22.3. Les 41 contrôles ciblés Guiers ont aussi été rejoués. [TypeScript](build-graphe-8b-ui/frontend-types.log) · [Suite Vitest](build-graphe-8b-ui/vitest.log) · [Vitest Guiers](build-graphe-8b-ui/vitest-guiers.log)
- **Chrome historique.** 16 parcours réussis sur 17, dont le passage entre les niveaux 1 et 2 et les parcours 6D et Graphe. Le cas Plotly du niveau 1 affiche zéro point sur les 201 attendus. Le témoin 8C.1 documente déjà le même écart. [Chrome historique](build-graphe-8b-ui/chrome-historique.log) · [Témoin 8C.1](build-graphe-8c/chrome-workshop-baseline.log)
- **Runner.** Les 22 tests 6D et Graphe générique réussissent. La CLI historique obtient 88/91. Les deux écarts d’appels à 9 contre 14 et celui à 7 contre 10 reproduisent les résultats documentés en 8C.1. [Graphes](build-graphe-8b-ui/graph-tests.log) · [CLI historique](build-graphe-8b-ui/runner-historical.log)

L’espace de simulation complet défile lorsque la hauteur de l’écran est insuffisante. Le mode carte conserve la légende dans la vue plein écran de bureau et les fiches défilent indépendamment. Le rejet d’épuisement est qualifié avec la fixture native J. Dans Chrome, une réponse HTTP contrôlée exerce l’affichage du diagnostic avec le résultat précédent.

## Démarrage

Depuis la racine, dans un terminal PowerShell, démarrer Fastify avec le runner 8C.1 et l’API compilée selon le rapport 8C.1.

```powershell
$env:IRRITATOR_RUNNER = (Resolve-Path build-graphe-8c/runner/irritator-runner.exe).Path
$env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
$env:IRRITATOR_GUIERS_7A_BIS = '1'
node build-graphe-8c/api/apps/api/src/server.js
```

Dans un second terminal, démarrer le frontend. Le build normal utilise la commande `npm run build`.

```powershell
Set-Location web/apps/frontend
$env:IRRITATOR_API_URL = 'http://127.0.0.1:3001'
npm run build
npm run start
```

La recette de production utilise une copie locale sous `build-graphe-8b-ui/site`, avec un seul worker de build et les optimisations de mémoire Webpack. Ces options sont appliquées à la copie de recette.

Les parcours Chrome utilisent `FRONTEND_URL`. Le test 8B-UI peut comparer les réponses aux preuves 8C.1 si `IRRITATOR_GUIERS_8C_REFERENCE` contient le chemin absolu de `build-graphe-8c/guiers`. Régler `IRRITATOR_GUIERS_UI_CAPTURES` sur le dossier de captures.

```powershell
npm run typecheck
npm test -- --configLoader runner --maxWorkers=1
npm run test:e2e -- tests/e2e/guiers-native.spec.ts tests/e2e/guiers-flux.spec.ts tests/e2e/guiers-mobility.spec.ts tests/e2e/guiers-fishing.spec.ts tests/e2e/guiers-coupled.spec.ts tests/e2e/guiers-8b-ui.spec.ts
```
