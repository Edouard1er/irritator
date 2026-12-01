# Irritator Web · Incrément Graphe 6D

## Livraison

Le menu **Graphe** ouvre la route Next.js `/graphe`, à droite de **Niveau 2 — Lac de Guiers**. Les deux scénarios sont utilisables avec les références ODE. L’interface indique la provenance près du titre et affiche le bouton **Simuler** désactivé avec l’état de l’intégration QSS3.

La branche de travail est `diffusion`, sur `8c59087b` (« Correction paramètres structurels »). Le premier relevé Git signalait le rapport local non suivi `RAPPORT_CORRECTION_PARAMETRES_INSTANCES.md`. Il a disparu du statut pendant l’audit et un fichier de ce nom était ensuite visible dans `D:\these`. L’incrément n’a ni écrit ni déplacé ce rapport. Le travail est resté local et l’index Git n’a pas été modifié.

## Audit et choix d’architecture

Le cahier des charges et le HTML autonome ont été lus. La maquette a aussi été exécutée dans Chrome, avec contrôle du commutateur et des deux équilibres. Les trois captures du kit ont été examinées. Les 22 entrées de `SHA256SUMS.txt` correspondent aux fichiers fournis.

Le réseau natif est un composant `simple` couplé. `Graph.irt` assemble 8 cellules de 15 atomes et 13 arêtes de 5 atomes au moyen de 78 couplages entre instances. Les fichiers `.pirt` fixent notamment les paramètres par instance. Les conductances sont synthétiques. Les seuls fichiers issus du kit qui entrent dans le frontend sont les données numériques de la fixture Web, copiée octet pour octet. Son SHA-256 est `945cbc8e0c93e5f7fffc996b57bb64a264a9ec9e7e88217442dbba3d251dfa08`.

- Le layout Next.js conserve la barre et les instances déjà ouvertes des niveaux historiques. Chaque atelier reçoit son état `active` et reste masqué et inerte pendant la visite de Graphe. La route d’accueil reste `/` et ouvre le niveau 1 par défaut. Les deux boutons des ateliers continuent à opérer sur cette même route. Le lien Graphe utilise l’historique du routeur et désactive le préchargement. Aucun espace de stockage supplémentaire n’est utilisé.
- Le module Graphe charge `/graphe/experience6d.json` à l’ouverture, valide sa provenance, les identifiants et la grille temporelle, puis résout les arêtes et les voisinages à partir des identifiants. Le contrat consommé par les composants sépare topologie, résultats d’un scénario et instant courant. L’adaptateur ODE lit les deux colonnes alignées de biomasse et de densité. Il interpole linéairement entre échantillons, dans l’horizon mesuré.
- Les positions SVG et le rayon `29 × √A` suivent la maquette. La palette est fixe de 0 à 140 kg/km². Le trait gris encode la conductance et reste fixe dans le temps. Le signe de `G × (ρᵢ − ρⱼ)` oriente la flèche et les particules. L’opacité, le nombre et l’épaisseur sont bornés selon l’amplitude. Sous 0,001 kg/j, l’affichage du flux est masqué et les mesures sont conservées. Les particules suivent le segment entre les disques. Le mode de mouvement réduit affiche les flèches statiques.
- L’inspecteur affiche la dérivée, les contributions signées avec leurs unités et la courbe de biomasse sélectionnée. Deux courbes globales repliables complètent les indicateurs de la maquette. Le lecteur utilise `requestAnimationFrame` uniquement en lecture et borne le rythme des rendus à 30 par seconde. Le déplacement du curseur et le changement de scénario mettent la lecture en pause.
- Les composants de présentation consomment le réseau et les mesures, ce qui permet de remplacer le jeu de données ou d’ajouter une source. La géométrie du lac et les futures entités mobiles pourront rester des modules distincts.

## Vérification de la référence ODE

Les 10 001 instants de diffusion pure et les 3 001 instants du scénario logistique concordent avec les CSV au pas de 0,1 jour. Les 104 016 densités concordent aussi avec celles du HTML. Le total initial est 140 kg pour 14 km², soit 10 kg/km². Les degrés sont `[3, 3, 3, 6, 3, 3, 3, 2]`.

À l’instant initial, C0 a une densité de 140 kg/km² et une capacité de 100 kg. Les flux vers C1, C2 et C3 valent 2,8, 11,2 et 7 kg/j. La diffusion nette est −21 kg/j. La croissance est respectivement 0 et −5,6 kg/j. La dérivée vaut −21 et −26,6 kg/j. Le cumul des contributions signé fournit le bilan diffusif algébrique de la référence.

| Scénario | Croissance | Horizon | Équilibre théorique | Masse finale dans le CSV |
| --- | ---: | ---: | --- | ---: |
| 6D-1 · Diffusion pure | 0 j⁻¹ | 1 000 j | 140 kg à 10 kg/km² | 139,99999999999 kg |
| 6D-2 · Croissance + diffusion | 0,1 j⁻¹ | 300 j | 1 400 kg à 100 kg/km² | 1 399,9999999988 kg |

L’écart maximal à la masse initiale en diffusion pure est inférieur à 6 × 10⁻¹⁰ kg. Les vecteurs d’équilibre théorique sont `[10, 20, 15, 8, 25, 30, 12, 20]` kg et `[100, 200, 150, 80, 250, 300, 120, 200]` kg. L’arête E1_3 inverse son sens dans le scénario logistique, ce que vérifie le test navigateur avec les données d’origine.

## Irritator natif · Exécution et raccordement

### Capacités du chemin Web

Fastify transmet les requêtes JSON v1 à v3 au runner configuré et valide le contrat, les limites et la réponse. Le contrat v2 sait développer des composants hiérarchiques via `project::set` et observer des atomes par chemin. Le runner expose `--describe`, `--capabilities` et l’entrée standard JSON. Il ne charge pas de projets `.pirt` ou de composants `.irt`. Le catalogue Web ne contient pas `qss3_division`, `qss3_gain` et `qss3_sum_2`, utilisés en 6D. Le modèle s’étend à **185 atomes** pour un plafond de 128. À 0,1 jour, les 82 séries représentent jusqu’à 820 082 mesures pour un plafond historique de 20 000 points. Une simple traduction de format serait insuffisante.

### Exécution CLI indépendante

Les deux projets ont été exécutés avec le CLI Irritator **0.1.0** du build Release local `parametres-instances-release` (SHA-256 `12713653cb154afbb8154b04a741340f297727d4332fc586565ca5a6618826d7`). La vérification a utilisé un répertoire de travail isolé avec les trois composants d’origine dans `share/irritator-0.1/components/graph-density-weighted`. Le graphe et ses atomes ont été copiés sans modification. Seul `observations.global` a été renseigné dans les copies de travail des deux projets, avec 56 sorties de cellule et 26 sorties d’arête. Le moteur indique un pas nominal d’observation de **0,01 jour** dans le manifeste. Le quantum d’intégration est de **0,001 kg**.

Commande exécutée depuis le registre isolé pour chacun des deux projets. Sortie de processus 0 dans les deux cas.

```powershell
.\irritator-cli-0.1.exe --csv --output "$PWD\results" "$PWD\WeightedPure.pirt"
.\irritator-cli-0.1.exe --csv --output "$PWD\results" "$PWD\Weighted.pirt"
```

| Mesure | Diffusion pure | Croissance + diffusion |
| --- | ---: | ---: |
| Durée CLI et extraction CSV sur le poste | 2,52 s | 0,94 s |
| Taille du CSV | 227 080 916 octets | 81 173 555 octets |
| Instants alignés sur la référence à 0,1 j | 10 001 | 3 001 |
| Masse finale observée | 139,9999999999999 kg | 1 400,00057985859 kg |
| Écart maximal de masse totale avec l’ODE | 0,000957 kg | 0,042707 kg |
| Écart maximal de biomasse par cellule avec l’ODE | 0,000853 kg | 0,011353 kg |
| Écart maximal de densité par cellule avec l’ODE | 0,034506 kg/km² | 0,162287 kg/km² |
| Maximum absolu de la somme des huit observations `diffusion` | 4,56 × 10⁻¹⁵ kg/j | 4,95 × 10⁻¹⁵ kg/j |
| Maximum absolu de `flux + reverse` observés par arête | 0,003452 kg/j | 0,002887 kg/j |

Les noms issus de `observations.global` sont vides dans les 82 entrées du manifeste et les CSV. Pour la comparaison, 82 exécutions de contrôle courtes avec une seule observation ont permis de relier chaque identifiant numérique au chemin déclaré et de vérifier l’ensemble des identifiants des deux manifestes complets. Les données sont comparées sur les lignes à moins de 10⁻⁶ jour des dates ODE. Avec 42 et 50 doublons alignés, la dernière ligne émise a été retenue pour chaque couple série/date. L’écart maximal entre doublons vaut 0,0002451 et 0,0000375 dans les unités de la série. Le bilan utilise les sorties cellulaires `diffusion` observées au même temps. Les résidus des deux sorties d’arête ont été mesurés séparément. Les archives, scripts de comparaison et détails par série sont dans `build-graphe-6d/native-proof`.

L’exécution confirme qualitativement les états initiaux et les équilibres. Les écarts ci-dessus sont des mesures et n’utilisent pas le quantum comme tolérance globale.

### Blocage du raccordement Web

Dans le CLI actuel, `variable_observer::init` crée l’observation sans transmettre son nom au resampler. Le manifeste exporte donc les identifiants numériques sans la liaison stable vers les chemins `root/C…/…` ou `root/E…/…`. Un produit Web dépendrait d’identifiants privés du moteur ou devrait reconstituer leur correspondance avec des exécutions supplémentaires. Le volume produit par la grille de 0,01 j dépasse également le protocole JSON Web actuel. Dans le périmètre de cet incrément, le bouton **Simuler** reste désactivé. Aucun endpoint, contrat, runner ou fichier C++ n’a été modifié.

Un incrément séparé peut exposer des observations nommées et horodatées par chemin dans une commande native dédiée, avec une grille explicite et une limite de sortie propre à 6D. L’adaptateur Web pourra alors consommer la sortie QSS3 en parallèle de l’ODE et afficher le bilan issu des observations cellulaires.

## Captures de l’interface

| Vue | Capture |
| --- | --- |
| Desktop 1 440 px, diffusion pure au départ | [desktop-pure.png](docs/graphe-6d/desktop-pure.png) |
| Desktop 1 440 px, croissance et diffusion à 45 j, C3 et courbes globales | [desktop-logistique.png](docs/graphe-6d/desktop-logistique.png) |
| Mobile 390 px, vue défilante | [mobile.png](docs/graphe-6d/mobile.png) |

Captures prises dans Chrome à partir du build de production local. La largeur du document mobile mesurée était de 390 px.

## Fichiers

| Groupe | Fichiers |
| --- | --- |
| Navigation | `web/apps/frontend/app/{layout,page}.tsx`, `web/apps/frontend/app/territory.css`, `web/apps/frontend/components/navigation/level-navigation.tsx` |
| Route | `web/apps/frontend/app/graphe/page.tsx` |
| Interface | `web/apps/frontend/components/graph-lab/{workspace,network,readings}.tsx` et `graph-lab.module.css` |
| Calcul des lectures et géométrie | `web/apps/frontend/lib/graph-lab/{reference,geometry,use-playback}.ts` |
| Données | `web/apps/frontend/public/graphe/experience6d.json` |
| Tests | `web/apps/frontend/tests/graph-lab.test.ts`, `graph-playback.test.tsx` et `e2e/graph-lab.spec.ts` |
| Rapport et preuves | `GRAPHE_INCREMENT_6D.md` et les trois PNG dans `docs/graphe-6d/` |
| Suivi de fichiers | `.gitignore` rend les nouvelles sources visibles malgré l’exclusion locale de `/web/` et autorise le dossier dédié aux captures. |

## Validation et état Git

Les builds et les recettes navigateur ont utilisé des copies de travail sous `build-graphe-6d/` pour préserver les sorties préexistantes du dépôt. Le runner de recette HTTP est `build-diffusion/runner/irritator-runner.exe`. Le typecheck et la dernière suite Vitest ont utilisé Node 24.22.3. Le build Next.js 16.4.6 et les premières recettes ont utilisé Node 26.13.0. Les tests historiques sont restés inchangés.

| Vérification | Résultat |
| --- | --- |
| Vitest avant l’incrément, `npm test -- --configLoader runner --maxWorkers=3` | 678 réussites, 51 fichiers. Le chargeur par défaut était bloqué par `EPERM` sur `.vite-temp`. |
| Vitest après l’incrément, `vitest run --configLoader runner --maxWorkers=2 --testTimeout 15000` | **685 réussites, 53 fichiers**. Les quatre délais de 5 s du premier passage parallèle ont disparu avec Node 24 et ces paramètres. |
| Frontend `tsc --noEmit --incremental false` | Réussi, sans diagnostic, sous Node 24. |
| Frontend `npm run build` | Réussi avant et après, route statique `/graphe` générée. |
| Frontend `npm run lint --if-present` | Aucun script de lint dans le projet. |
| Playwright sur `graph-lab.spec.ts`, Chrome | **4 réussites**. Route, clavier, retour et état des deux niveaux, accès direct, rechargement, contrôles temporels, signe réel de E1_3, seuil à l’équilibre, réduction du mouvement, mobile et reprise après erreur de chargement. |
| Recette historique `levels-territory.spec.ts` | Réussie avant et après. Modèle, scénario, lecture, brouillon cartographique, modes Pêcheur/Scientifique, sauvegarde et simulation native. |
| Recette historique `guiers-spatial.spec.ts` | 3 parcours réussis. Le calcul de croissance a dépassé le délai sur le premier passage après modification et a réussi en relance isolée. |
| Recette Chrome combinée `graph-lab`, `guiers-spatial`, `levels-territory`, `model-selection` et `workshop-journey` | 11 réussites et 3 échecs au premier passage. Les deux échecs `model-selection` reproduisent le relevé de départ. Le troisième est le délai du calcul de croissance, passé en relance isolée. Les trois tests du parcours d’atelier passent. |
| API Fastify, compilation TypeScript vers un répertoire isolé puis `node --test` sur `backend.test.js` et `process.test.js` | **42 réussites**. La destination historique `web/dist` est en lecture seule pour le processus de test. |
| Runner Web, `node --test --test-concurrency=2 engine/runner/tests.mjs` | **91 réussites** en copie isolée. Le premier passage s’était heurté à `EPERM` sur un rapport historique. |
| Exécutable `diffusion-native-tests.exe` | Succès. Il couvre notamment la diffusion à deux cellules et les essais historiques sur grille et graphe. |
| `git diff --check` | Réussi. |

La découverte Playwright globale échoue aussi sur le dépôt de départ avec l’export `attachResultUnits` de `@contracts`. La recette historique navigateur ciblée avant modification a par ailleurs relevé neuf échecs dans `editor.spec.ts`. Dans la recette production de référence, les deux échecs de `model-selection.spec.ts` ont été observés avant modification. La suite étendue API/runner a également relevé des échecs préexistants, notamment des délais HTTP et des écritures d’artefacts hors des dossiers de validation. Ces suites globales restent partielles. Les sorties des commandes et traces sont disponibles dans `build-graphe-6d/baseline` et `build-graphe-6d/final`.

Extrait de `git diff --stat` pour les fichiers déjà suivis.

```text
 .gitignore                                         |  2 ++
 web/apps/frontend/app/layout.tsx                   |  3 +-
 web/apps/frontend/app/page.tsx                     |  3 +-
 web/apps/frontend/app/territory.css                |  5 ++-
 .../components/navigation/level-navigation.tsx     | 38 ++++++++++++++++++----
 5 files changed, 40 insertions(+), 11 deletions(-)
```

`git status --short --untracked-files=all` inclut les 16 nouveaux fichiers, qui restent hors index.

```text
 M .gitignore
 M web/apps/frontend/app/layout.tsx
 M web/apps/frontend/app/page.tsx
 M web/apps/frontend/app/territory.css
 M web/apps/frontend/components/navigation/level-navigation.tsx
?? GRAPHE_INCREMENT_6D.md
?? docs/graphe-6d/desktop-logistique.png
?? docs/graphe-6d/desktop-pure.png
?? docs/graphe-6d/mobile.png
?? web/apps/frontend/app/graphe/page.tsx
?? web/apps/frontend/components/graph-lab/graph-lab.module.css
?? web/apps/frontend/components/graph-lab/network.tsx
?? web/apps/frontend/components/graph-lab/readings.tsx
?? web/apps/frontend/components/graph-lab/workspace.tsx
?? web/apps/frontend/lib/graph-lab/geometry.ts
?? web/apps/frontend/lib/graph-lab/reference.ts
?? web/apps/frontend/lib/graph-lab/use-playback.ts
?? web/apps/frontend/public/graphe/experience6d.json
?? web/apps/frontend/tests/e2e/graph-lab.spec.ts
?? web/apps/frontend/tests/graph-lab.test.ts
?? web/apps/frontend/tests/graph-playback.test.tsx
```
