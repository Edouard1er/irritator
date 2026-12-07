# Campagnes de pêche spatialisées sur le lac de Guiers

Qualification du 8 décembre 2026 sur `atelier01`, à partir de `7b3f8a7e` et des modifications locales déjà présentes. Les fichiers de travail du correctif de visualisation Mbane et les archives existantes ont été préservés. Aucun commit n’a été créé dans cet état de travail partagé.

## Existant vérifié et extensions

Le témoin avant intervention contenait dix identités natives, une géométrie G1 et un seul trajet physique reproduit dix fois par des programmes identiques. Le correctif local d’affichage rendait déjà ce chevauchement inspectable. Les campagnes, les réserves, le bilan des transferts, les archives et la restauration native de 11G.2 restent les voies d’exécution et de conservation utilisées.

- Les placements ajoutés donnent **80 géométries sur 24 nœuds** du graphe nautique H. Le script SIG applique le même contrôle Shapely que le catalogue historique et calcule les longueurs d’intersection dans les populations 7C. Les longueurs disponibles pour ces placements sont 1 et 2 km. Les emplacements et orientations restent expérimentaux.
- Une zone peut être un ensemble de mailles H, un polygone WGS84 ou une sélection de placements. Le polygone doit couvrir la ligne entière. Les options Nord, Centre et Sud illustrent une répartition. Une zone incompatible donne un diagnostic identifié par pirogue et par cycle. Les quotas comptent les pirogues actives. Le tirage uniforme, les quotas équilibrés et les quotas pondérés utilisent des règles explicites et reproductibles.
- Les programmes calculent la continuité entre le port où se trouve la pirogue, l’éventuel port de réembarquement, le filet, le port d’attente et le port de débarquement. Le repositionnement utilise le graphe nautique et sa durée compte dans la sortie. Les heures d’immersion mesurent le temps de la pose au retrait. Le moteur reçoit chaque trajet et chaque instance de filet. Les contributions convergent vers les mêmes populations écologiques.
- Une pirogue inactive peut conserver son programme. Un port d’atelier valide peut servir à plusieurs cycles et reste identifié dans la configuration archivée. Le raccordement repris de l’atelier exige les coordonnées exactes d’un point X1 à X4, avec confirmation de terrain et provenance associée. Les types du port sont contrôlés à la sélection. La configuration conserve un instantané des ports référencés et signale leurs modifications dans le catalogue courant.
- La régénération spatiale peut viser une pirogue, un groupe ou la flotte. La révision du tirage est propre à chaque pirogue. Après validation d’un premier aperçu, le verrouillage fixe les placements déjà résolus. L’aperçu de régénération présente les calendriers à accepter. La carte de préparation utilise les segments réellement planifiés. Les cartes d’exécution lisent les émissions du moteur et interpolent sur les tronçons correspondants.
- L’intervention collective transmet une seule décision au moteur. La redistribution réutilise le programme d’un cycle terminé dans le secteur de destination, pour la même pirogue. Le changement de ports en cours de simulation demanderait une replanification des enchaînements, une validation nautique aux nouvelles dates et une extension qualifiée des instantanés. Le service rejette les décisions de calendrier qui nécessitent ces capacités. Une fermeture stricte est rejetée lorsqu’elle est incompatible avec un filet engagé.

## Expériences sur le référentiel écologique historique H

Les témoins écologiques A à G partagent le stock initial historique de 3 493,759 kg, les paramètres de croissance et de diffusion et le même horizon de sept jours. A et B ont dix pirogues actives, deux cycles par pirogue, des filets de 2 km et une immersion de 24 h par cycle. Les comparaisons portent sur les trajectoires et stocks calculés. Les captures varient avec la répartition et la disponibilité locale du stock.

| Essai | Pirogues actives | Effort nominal (km·h) | Biomasse libre à J7 (kg) | Captures (kg) | Distance cumulée (km) |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Concentration au nord | 10 | 960 | 5 868,250 | 45,329 | 7 039,643 |
| B · Répartition 4/3/3 | 10 | 960 | 5 889,385 | 27,023 | 4 671,816 |
| C · Réduction | 5 | 480 | 5 905,833 | 14,516 | 1 822,874 |
| D · Fermeture avec déplacement | 10 | 960 | 5 905,339 | 13,089 | 2 240,592 |
| D · Fermeture avec suspension | 6 | 576 | 5 911,968 | 8,778 | 1 388,733 |
| E/G · Modification de P003 et accès personnalisé | 10 | 960 | 5 889,414 | 27,004 | 4 631,870 |
| F · Redistribution à J2 | 10 | 960 | 5 890,932 | 26,251 | Voir programme et journal interactifs |
| F · Témoin sans intervention | 10 | 960 | 5 886,742 | 30,039 | 4 965,521 |

Pour ces témoins, l’effort effectif suit le nominal. Les programmes D évitent le secteur fermé et la variante de suspension retire quatre programmes actifs. Lors du transfert de deux cycles futurs vers le sud à J2, le contrôle vérifie l’empreinte de la trace physique, la biomasse et les inventaires avant et après la décision. À J7, le résidu du bilan avec récupération est de −6,37 × 10⁻¹² kg. La répartition initiale et finale dans les 449 populations, les informations par pirogue et par zone, les paramètres et les diagnostics figurent dans le [journal de qualification](build-campagnes-spatiales/qualification-finale.json).

## Traçabilité de la qualification

| Exigences | Verdict | Preuve ou limite |
| --- | --- | --- |
| F01–F07 · Identités, tirage, quotas, concentration et zones | Réussi | Témoins TCP F01, F02, F03, A, B et F06. Dix identités et dix séquences nautiques distinctes pour B. Les trois zones de B sont définies par des polygones. |
| F08–F11 · Édition, verrouillage et reproductibilité | Réussi | Comparaison des neuf programmes hors P003 dans E/G. Le programme et le filet de P003 sont conservés après régénération. Même graine et mêmes entrées donnent la même empreinte native. |
| F12–F16 · Ports, continuité et suppression | Réussi sur H | E/G contrôle le port personnalisé X2, l’attente à X1, le débarquement à X3 et le réembarquement via X2. F15 rejette le raccordement hors accès. Dans Chrome, la suppression du port signale P001 et conserve l’instantané du programme. |
| F17–F20 · Réserves et restrictions nautiques | Réussi sur les contrôles de préparation couverts | D rejette le filet incompatible. Les contrôles 11D/11E couvrent le calendrier et les règles du référentiel historique. Le cas de replanification interactive sous restriction nautique datée reste à qualifier. |
| F21–F25 · Immersion, superpositions, diversité, réduction et édition avant lancement | Réussi | Traces natives, matrice Chromium et résultats A à E. Le comptage des filets reste indépendant de la position de la pirogue. |
| F26–F28 · Redistribution et fermeture en cours de simulation | Réussi pour destinations déjà desservies | F contrôle l’intégrité du passé et le rejet d’une fermeture incompatible. F27 est documenté comme limite de l’architecture interactive. |
| F29–F31 · Passage à l’échelle | Recette jusqu’à 200 selon la consigne finale | 100 et 200 pirogues spatialisées, un cycle, pêche et couplage écologique. À 200, le résultat écologique intégral passe par l’archive. |
| F32–F34 · Restauration pendant la navigation, l’immersion et après décision | Réussi | Trois instantanés TCP. L’état restauré est identique à l’état sauvegardé. Dix filets restent immergés à J0,75. |
| F35–F36 · Relecture et instantanés des catalogues | Réussi pour l’archive témoin | Vérification des objets de l’archive E/G et contrôle du nom archivé du port. Le rejeu après modification du catalogue dans le navigateur reste à qualifier. |
| F37 · Parité par lots et interactif | Vérifié dans le banc de qualification | Comparaison des observables de fin de campagne sans intervention. |
| F38–F40 · Zone sans solution, port sur plusieurs cycles, filets au même lieu | Couvert par les essais de préparation et de restitution | F38 renvoie un diagnostic de zone sans filet qualifié. E/G contrôle le port personnalisé dans plusieurs cycles. La recette Mbane vérifie le regroupement des filets. |

### Mesures de ressources

| Taille et parcours | Préparation (ms) | Routage inclus (ms) | Initialisation native (ms) | Exécution native (ms) |
| --- | ---: | ---: | ---: | ---: |
| 10 · B écologique | 51 | 39 | 2,7 | 162 |
| 100 · pêche | 130 | 111 | 4,8 | 20 |
| 200 · pêche | 232 | 197 | 10,6 | 48 |

L’archive témoin de 10 pirogues représente 13 243 640 octets d’objets et a été publiée en environ 1,09 s. Les trois sauvegardes d’instantanés durent de 43 à 60 ms. Les restaurations prennent de 0,58 à 0,64 s. Les pics d’ensemble de travail du runner mesurés lors d’un rejeu isolé sont de 30 052 352 octets pour B, 52 346 880 pour 100 pirogues et 101 928 960 pour 200. Le budget local du processus est de 512 Mio et le plafond de réponse de 64 Mio. La marge de disque applicable aux archives est de 512 Mio. Les budgets sont indépendants des hypothèses scientifiques. Les interactions cartographiques ont été vérifiées sous Chrome Desktop. La cadence d’affichage reste à mesurer. [Mesures du processus natif](build-campagnes-spatiales/memoire-native.json)

À 200 pirogues, le parcours écologique synchrone demande 83 170 957 octets pour 67 108 864 disponibles. La même configuration a terminé via « Exécuter et archiver ». Les 209 objets vérifiés représentent 118 183 075 octets. À J7, l’effort atteint 9 600 km·h, les captures 235,073 kg et le résidu maximal 5,46 × 10⁻¹² kg. [Essais écologiques 100 et 200](build-campagnes-spatiales/echelle-ecologique.json) · [Vérification de l’archive des 200](build-campagnes-spatiales/echelle-ecologique-200-archive.json)

### Limites du domaine

Le cadre géographique qualifié pour les nouveaux filets est HydroLAKES H avec les populations historiques. Les résolutions fines disposent de leurs propres géométries qualifiées historiques. La bathymétrie et les accès de terrain hors des raccordements existants demandent des données et une validation géographique. Le navigateur choisit parmi des placements réels du modèle, à orientation et longueur déjà validées. Les filets de longueur ou d’orientation libre, le raccordement automatique d’un nouveau point de rive et la création de destinations natives après démarrage restent à implémenter. Le calendrier natif peut comporter plusieurs relèves. Le retour d’attente et le redépart pour la relève utilisent le même port physique.

Les calibrations et seuils numériques de 11G.2 sont conservés. Le témoin 11H.1 de 100 pirogues et 300 cycles sur H-250 a retrouvé 14 400 km·h et un résidu maximal de 2,60 × 10⁻¹⁰ kg. Le domaine d’usage participatif des distributions aléatoires reste expérimental.

## Lancer, vérifier et arrêter

Session isolée sur **4520** et **4521**, car la session atelier précédente écoute sur **4420** et **4421**. Frontend de production et API reconstruits avec Node 24.22.3. Runner vérifié par la sonde 11H.1 et les références analytiques 11G.2. SHA-256 `7ca44f97eabd016b5e926e53c658fcaff145f40105d86763713685f78031c92c`.

- [Configurer une campagne](http://127.0.0.1:4520/guiers-natif?campagne=1)
- [Relire l’archive de dix pirogues](http://127.0.0.1:4520/guiers-natif/experiences?run=2cf8fd2d-90ca-4115-bbb1-e6a4e03ae15c)
- [Disponibilité de l’API](http://127.0.0.1:4521/api/v1/health)
- [Journaux de compilation et de service](build-atelier-11h-1/sessions/20261208-002501-4520-26788). Fichiers `compilation-api.log`, `compilation-web.log`, `api.log`, `api.stderr`, `web.log` et `web.stderr`.

### Qualification navigateur

| Dimensions | Trajets prévus | États natifs |
| --- | --- | --- |
| 1366 × 768 | [Capture](build-campagnes-spatiales/chromium/guiers-campagnes-spatiales-64061-individualisée-·-1366-×-768/trajets-prevus-1366x768.png) | [Capture](build-campagnes-spatiales/chromium/guiers-campagnes-spatiales-64061-individualisée-·-1366-×-768/execution-native-1366x768.png) |
| 1920 × 1080 | [Capture](build-campagnes-spatiales/chromium/guiers-campagnes-spatiales-1ce78-ndividualisée-·-1920-×-1080/trajets-prevus-1920x1080.png) | [Capture](build-campagnes-spatiales/chromium/guiers-campagnes-spatiales-1ce78-ndividualisée-·-1920-×-1080/execution-native-1920x1080.png) |
| 2560 × 1440 | [Capture](build-campagnes-spatiales/chromium/guiers-campagnes-spatiales-d6881-ndividualisée-·-2560-×-1440/trajets-prevus-2560x1440.png) | [Capture](build-campagnes-spatiales/chromium/guiers-campagnes-spatiales-d6881-ndividualisée-·-2560-×-1440/execution-native-2560x1440.png) |

La matrice de qualification du nouveau parcours passe aux trois résolutions. Six essais de projection 11B et de superposition Mbane passent également. Les essais SIG de la géométrie de pêche passent 6/6 et la régénération du catalogue produit les mêmes données. Les essais du moteur passent 22/22, les deux tests natifs Guiers ciblés passent, et huit tests API de campagne et d’archivage passent. Le test QSS3 bloqué par le dossier de sortie de la suite CLI passe au rejeu dans un répertoire isolé. Vitest détecte deux échecs lors du passage global. Le premier concerne un libellé hérité dans `guiers-native.test.ts`. Le second concerne la simulation logistique et passe avec les 24 autres contrôles du fichier au rejeu isolé. [Rapport Playwright](build-campagnes-spatiales/chromium.json)

Les trois reprises 11G.2 et les quatre contrôles 11E passent, dont celui de 1366 × 768 au rejeu isolé après éviction de son aperçu par le banc TCP exécuté en parallèle. L’ajout d’un port par la carte, son utilisation et sa suppression ont été vérifiés à 1920 × 1080. [Rapport 11E et 11G.2](build-campagnes-spatiales/chromium-interactif.json) · [Rejeu 11E et port personnalisé](build-campagnes-spatiales/chromium-port-rejeu-11e.json)

Reconstruction des deux applications et lancement depuis la racine du dépôt.

```powershell
$env:GUIERS_EXPERIMENTS_DIR = Join-Path (Get-Location) 'build-campagnes-spatiales/experiences'
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-11h-1.ps1 -Redemarrer -SansNavigateur -PortWeb 4520 -PortApi 4521
Start-Process 'http://127.0.0.1:4520/guiers-natif?campagne=1'
```

Vérification du runner et de la campagne.

```powershell
$runner = 'build-atelier-11h-1/runner-final/irritator-runner.exe'
./scripts/guiers/atelier-11h-1.ps1 -Verifier -SansNavigateur -PortWeb 4620 -PortApi 4621
./build-guiers-tools/node.exe scripts/guiers/verifier-11g-2.mjs $runner
./build-guiers-tools/node.exe scripts/guiers/verifier-campagnes-spatiales.mjs $runner http://127.0.0.1:4521 build-campagnes-spatiales/qualification-finale.json
```

Arrêt de la session isolée.

```powershell
./scripts/guiers/atelier-11h-1.ps1 -Arreter -PortWeb 4520
```

## Fichiers de l’intervention

- Contrats et géométries dans `web/packages/contracts/guiers-campaign.ts`, `guiers-campaign-placements.ts`, `guiers-campaign-geometries.json`, `guiers-fishing.ts` et `guiers-interactive.ts`.
- Planification, exécution et archives dans `web/apps/api/src/services/guiers-campaign.ts`, `guiers-fishing.ts`, `guiers-experiment-results.ts`, `guiers-interactive-sessions.ts` et `web/apps/api/src/routes/guiers-experiments.ts`.
- Interface dans `web/apps/frontend/components/graph-lab/guiers-campaign.tsx`, `guiers-campaign-zones.tsx`, `guiers-fishing.tsx`, `guiers-interactive.tsx` et `guiers-experiment-reader.tsx`.
- Qualification dans `scripts/guiers/build_campaign_geometries.py`, `scripts/guiers/verifier-campagnes-spatiales.mjs`, `web/apps/frontend/tests/e2e/guiers-campagnes-spatiales.spec.ts` et `KIT_ATELIER_MBANE/GUIDE_SOURCE_ATELIER_MBANE.md`.
