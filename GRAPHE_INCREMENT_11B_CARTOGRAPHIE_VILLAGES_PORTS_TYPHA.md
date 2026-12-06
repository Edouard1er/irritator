# Irritator · Incrément 11B · Cartographie participative du lac de Guiers

## Départ et audit

Le travail part de `atelier01`, commit `db101b798a48b6b6e40a4be4580b010a1e789e74`, avec un arbre de travail propre. La référence scientifique 10F-R.1 est `6a910c86c2b9ab7694f09a9df36d0699a3852021`. L’audit a repris la qualification du graphe écologique et des observations (7A), le réseau nautique (8A), les opérations de pêche (8B), le contrôle SIG et ses autorisations (8B-SIG), les réserves (8B-R), les performances et le lanceur (10F-R.1), puis les commandes temporelles et la recette SIG de 11A.

Le référentiel H conserve 405 mailles agrégées, 449 populations `C0000` à `C0448`, 679 interfaces et 220,122207973 km². Les calculs géométriques de référence sont en EPSG:32628. Les couches d’affichage sont en WGS84 (EPSG:4326). Le graphe expérimental `guiers-H-8a` utilise l’extraction HydroLAKES originale et les 449 géométries natives. Son catalogue conserve X1 à X4 et leurs nœuds N0448, N0602, N0374 et N1164. [Référence et empreintes H](web/packages/contracts/guiers-native-reference.json) · [Réseau nautique](GRAPHE_INCREMENT_8A_MOBILITE.md) · [Qualification 11A](GRAPHE_INCREMENT_11A_ERGONOMIE_TEMPORALITE_ATELIER.md)

## Sources, droits et représentation

| Source disponible | Provenance et usage |
| --- | --- |
| `guiers-sig-villages-presentation-corrige.json` | Copie exacte de 48 144 octets retrouvée dans les téléchargements. Paquet fourni pour la présentation avec l’autorisation `synthetic` d’origine. Les douze noms sont réels, les positions restent indicatives et les relations du paquet n’attestent aucun accès nautique. |
| `Localisation-du-Lac-de-Guiers.webp` | Carte de repérage avec classe de végétation générique à partir d’une image Landsat du 7 février 2020. Consultation locale pour l’audit. |
| `Etude-dimpact-environnemental-et-social-des-travaux-damelioration-de-la-dynamique-hydrologique-du-Lac-De-Guiers.png` | Carte documentaire disponible en PNG, avec classe « Plantes aquatiques ». Consultation locale pour l’audit. |
| `tipha_theoric` | Les jeux locaux synthétiques contiennent cette couche. Le paquet livré reprend les trois géométries illustratives déjà validées en 8B-SIG, avec leurs surfaces et fractions. |
| `img-1.webp` | Fichier non retrouvé dans les emplacements inspectés. |

Les cartes documentaires ne fournissent ni localisation spécifique du Typha ni autorisation de republier ou dériver des géométries. Le panneau de provenance distingue donc le Typha théorique affiché, la végétation aquatique générique des documents et le Typha identifié, pour lequel aucune couche qualifiée n’est disponible. La couverture affichée dans une fiche de population reste une lecture de la couche illustrative. [Audit de droits 8B-SIG](GRAPHE_INCREMENT_8B_SIG.md)

| Empreinte SHA-256 | Valeur |
| --- | --- |
| Fichier complet | `b0489757f85cd47d66b3b1b6d1fd63554d0a8151c2d8dfd6f5a08b89c7757f9e` |
| Chaîne `payload` | `061fc7c1393d96f385834cc08bb3d9788a4bdd0921e87b3dbd3da0b261e66895` |
| Contour H publié | `787f3c25e836c2dc773ab92d6e352fad71db01b0d77e1f2b16736f3e6a4f50ce` |
| Géométries des populations | `cb78bf45ff3d7d483679581a6f550ea2d91c329a7b00a94f748c67311d0f70c9` |
| Configuration de diffusion pure | `af5451267ef4ec8b83a89b3d3e5fc1a7b081f347883c0fa4342aaf7201331f42` |

## Chargement et cartographie

Le frontal sert le paquet corrigé sous `/geography/`. Après réception des cellules de H, il contrôle l’empreinte du fichier, puis utilise `parseGuiersNativeSig` pour vérifier le `payload`, le référentiel, les CRS, les identifiants, les géométries, les relations et les autorisations. Une requête en cours est partagée et un paquet validé reste réutilisable dans la session. Une action manuelle prend la priorité sur le chargement automatique. Le bouton de retour aux couches par défaut permet aussi de réessayer après un échec. Un avertissement signale un paquet manquant ou altéré et le calcul reste accessible.

Les villages et leurs noms sont visibles à l’ouverture, avec deux commandes de visibilité, une recherche, une fiche et un recentrage. Les libellés disposent d’un halo, gardent une taille lisible pendant le zoom et la projection, et évitent les recouvrements selon l’espace visible. Les légendes emploient des symboles distincts pour les villages, les ports, les pirogues et la végétation. La même carte affiche les couches dans la diffusion, la mobilité, la pêche autonome, le couplage, les archives de croissance et l’atelier pêche et décisions. Les paquets privés à consultation locale restent soumis au contrôle de présentation, y compris en plein écran.

## Contrat des ports et collecte

11B adopte un fichier complémentaire `irritator.guiers.ports`, version 1, lié aux trois empreintes H et au CRS EPSG:4326. Étendre le paquet SIG aurait exigé une nouvelle version et deux chemins de validation pour la même opération d’atelier. Le fichier dédié conserve un identifiant stable, un nom, le type, le statut, la provenance déclarée et sa note, les coordonnées, la précision déclarée en mètres, les dates UTC, une référence facultative à un village avec l’empreinte de son paquet et une référence facultative à un accès X1–X4. La version et les champs sont contrôlés à l’import. Les identifiants dupliqués ou en conflit, les CRS et cibles incompatibles et les coordonnées invalides sont rejetés.

L’éditeur de la carte native gère recherche, sélection, recentrage, ajout, déplacement des candidats, édition et suppression. Le placement se fait à la souris ou avec les flèches puis Entrée. Échap annule. Pendant le placement, le clic et la validation clavier sont réservés au port. Le brouillon de réserve conserve sa sélection. Vérifiez l’association sélectionnée avec les pêcheurs avant de renseigner une éventuelle confirmation de terrain.

Les ports enregistrés sont conservés dans le stockage local du navigateur pour la même adresse et le même port HTTP. Privilégier un seul onglet de collecte et exporter `guiers-ports-v1.json` pendant l’atelier. L’import fusionne les fiches distinctes et réaccepte le même export à l’identique. Un avertissement signale un brouillon en cours ou l’impossibilité d’enregistrer la collecte localement. La configuration complète d’un scénario relève de 11F.

## Raccordement nautique

Une fiche peut référencer X1 à X4 et afficher les coordonnées du nœud ainsi que la distance directe. Le port devient utilisable dans le calcul si sa confirmation de terrain est renseignée et si sa position coïncide exactement avec celle du site et du nœud qualifié par le moteur. Le logiciel ne crée aucun segment de jonction. L’action « Adopter la position expérimentale » aide à montrer un site du modèle en atelier et qualifie d’abord le point comme expérimental. Le moteur vérifie ensuite les trajets et les restrictions habituelles sur le graphe d’origine.

Les formulaires de mobilité et du programme personnalisable de pêche autonome proposent les ports d’atelier. Les candidats et les ports incompatibles sont désactivés, avec le motif. La mobilité conserve les X1 à X4, les destinations et l’aller-retour. En pêche autonome, le port compatible sert de point de départ et de retour du programme existant. Le point d’opération et le tracé du filet restent pilotés par leur catalogue. Les scénarios historiques S0, S1 et S2, le couplage prédéfini et les variantes de décision restent liés à leurs propres programmes. Aucun port réel n’était documenté au départ. Les seuls parcours natifs 11B depuis un port reposent sur un témoin synthétique coïncidant avec X1.

## Écarts SIG de 11A

Les deux suites ont été rejouées sur une extraction de `db101b79`. Les actifs historiques, notamment le contour original `55c430ce…` et les géométries de populations `cb78bf45…`, étaient identiques en entrée. Les tests conservent les comparaisons exactes. La suite passe aussi sous l’environnement historique dans l’arbre 11B. [Journaux SIG](build-atelier-11b/journaux)

| Environnement Windows | Shapely / GEOS | pyproj / PROJ | pyshp | Résultat sur l’extraction |
| --- | --- | --- | --- | --- |
| Python 3.11.9 | 2.2.0 / 3.14.1 | 3.7.2 / 9.5.1 | 3.1.11 | 24/26. Les deux écarts 11A sont reproduits. |
| Python 3.12.16 | 2.2.0 / 3.14.1 | 3.8.0 / 9.8.1 | 3.1.9 | 26/26. Les deux objets JSON concordent. |

- `test_optional_layers_and_authorized_local_export` sous Python 3.11.9. Trois mailles de 1 000 m et quatre de 500 m ont des aires et fractions différentes. Écart maximal d’aire de 4,19 × 10⁻⁸ m² et de fraction de 1,23 × 10⁻¹³. L’empreinte du fichier régénéré est `c372284957e424ed24bd79394281c60537fd111b6f1cdbf961b9a4ff45187f90`.
- `test_public_asset` sous Python 3.11.9. L’écart maximal en WGS84 est de 3,55 × 10⁻¹⁵ degré, de 4,66 × 10⁻¹⁰ m sur les coordonnées projetées et de 1,03 × 10⁻¹⁰ m sur la longueur totale d’une arête. Les identifiants, les connexions et les quatre sites concordent. L’empreinte du fichier régénéré est `af43b3840720e585af5cd897992e7569075650c73ee3b884900a34ab2d1f9d34`.

Les écarts dépendent de la pile d’exécution. Les versions de Python, PROJ et pyshp variant ensemble, la contribution de chaque composant reste indéterminée. Les empreintes des fichiers et les égalités d’objets JSON sont relevées séparément. Les actifs Git mis en extraction peuvent différer par la sérialisation, notamment l’échappement Unicode ou les fins de ligne. Aucune tolérance n’a été augmentée et aucun actif qualifié n’a été régénéré pour la livraison. [Diagnostic 3.11](build-atelier-11b/preuves/differences-sig-python311.json) · [Diagnostic 3.12](build-atelier-11b/preuves/differences-sig-python312.json)

## Qualification et verdict

La qualification de l’affichage utilise Playwright et Chromium Desktop sur Windows, à 1366 × 768, 1920 × 1080 et 2560 × 1440. Elle couvre les cartes, les légendes, les réglages, le clavier, la souris, le plein écran et le débordement horizontal. Le vidéoprojecteur physique reste à vérifier sur place. Cette matrice s’applique aux incréments suivants via les consignes du dépôt. Le premier rejeu 10F a inclus un ancien cas mobile. Le scénario a été ramené au contrôle des archives sans API sur ordinateur pour la qualification de livraison.

Le rejeu scientifique des trois programmes ER0, ER8-réduction et ER8-redistribution et des grilles temporelles de 0,1 à 1 jour réutilise le runner Release 10F-R.1, SHA-256 `9ce3d4fdff58b259df17c9a5fbfdf72765cf6b5f76a326858b6c75578b8df6d8`. Les observations aux dates communes concordent et le résidu absolu du bilan de masse est au plus de 1,37 × 10⁻¹² kg. Les contrats API et C++, les modèles, les actifs H, le graphe nautique et les données archivées conservent leur provenance. [Résultats natifs comparés](build-atelier-11b/preuves/qualification-native-finale.json)

| Périmètre | Résultat | Preuve |
| --- | --- | --- |
| CTest | 5/5 au moteur et 11/11 aux bancs du runner. Les 16 autres cibles C++ signalées en 11A restent hors rejeu faute d’exécutables dans la référence. | [Moteur](build-atelier-11b/journaux/ctest-moteur.log) · [Bancs du runner](build-atelier-11b/journaux/ctest-runner.log) |
| Runner CLI, API et TCP | 92/92 cas CLI, 59/59 tests API et processus, puis 10/10 tests HTTP avec le moteur natif. | [Runner](build-atelier-11b/journaux/runner-rejeu.log) · [API](build-atelier-11b/journaux/api-regression-livraison.log) · [TCP](build-atelier-11b/journaux/api-tcp.log) |
| TypeScript et Vitest | TypeScript valide. 737/737 en exécutant Vitest après Chromium. Deux attentes temporelles d’un ancien parcours ont échoué lors du rejeu simultané puis ont réussi séparément et dans la suite complète. | [Rejeu ciblé](build-atelier-11b/journaux/vitest-rejeu-cible.log) · [Rejeu complet](build-atelier-11b/journaux/vitest-rejeu-sequentiel.log) |
| SIG historique | 26/26 sous Python 3.12.16 dans l’arbre 11B. | [SIG 11B](build-atelier-11b/journaux/sig-livraison-python312.log) |
| Chromium Desktop | 19/19 parcours de livraison, dont le placement du port et la sélection de réserve, l’invariance du couplage, les archives et les trois résolutions de projection. | [Rapport Playwright](build-atelier-11b/journaux/playwright-livraison.json) · [Captures de livraison](build-atelier-11b/preuves/playwright-livraison) |
| Démarrage sans chargement automatique | Aucune requête SIG à l’ouverture, commande de simulation disponible, puis une requête volontaire rétablit les douze villages. | [Recette Chromium](build-atelier-11b/journaux/sig-desactive-recette.log) |

**GO sous réserves** pour la démonstration sur H et la collecte participative. La consultation locale et les parcours natifs éprouvés sont prêts. Le Typha reste illustratif, les positions de villages restent indicatives, et aucun port réel n’a reçu de qualification nautique. Le vidéoprojecteur physique et les configurations géographiques issues du terrain restent à qualifier.

### Matrice de traçabilité

| Demande | Tests | Preuve |
| --- | --- | --- |
| Démarrage, validation, noms et visibilité | T01–T05 | Playwright 11B, empreintes des deux enveloppes, douze villages et contrôles distincts. |
| Import manuel, retour au défaut et indisponibilité | T06–T09 | Playwright 11B et validateur historique. |
| Confidentialité des couches locales en projection | T10 | Rejeu Playwright 8B-SIG avec autorisation locale fictive et présentation interdite. |
| Création, édition, village, suppression et annulation | T11–T14 | Playwright 11B, édition et coordonnées affichées. |
| Export, réimport, doublons et coordonnées invalides | T15–T17 | Playwright 11B, contrôle à l’import et rechargement de page. |
| Statut du port, accès distinct et calcul | T18–T20 | Playwright 11B, interdiction des candidats et rejeu par les API natives à partir du témoin X1. |
| Légendes, plein écran, interaction et provenance | T21–T25 | Playwright 11B aux trois dimensions et rejeu 8B-SIG. |
| Consultation sans Internet | T26 | Playwright 11B avec blocage des requêtes externes. API et serveur Web sur la boucle locale. |
| Empreintes et non-interférence des couches | T27–T28 | Contrôle H au lancement, rejeu de requêtes identiques avec les couches visibles puis masquées. |
| Scénarios historiques et bilans de masse | T29–T30 | Comparaison historique 8B-SIG, scénarios 8C.2 et grilles temporelles de la qualification native. |
| Régénération SIG 11A | T31 | A/B sur la référence isolée et diagnostic des différences ci-dessus. |

## Lancement et démonstration

Depuis la racine du dépôt sous PowerShell, avec Node 24 et les dépendances locales installées.

```powershell
.\scripts\guiers\atelier-11b.ps1 -Verifier
.\scripts\guiers\atelier-11b.ps1
```

Le lanceur ouvre `http://127.0.0.1:4420/guiers-natif` et utilise l’API `127.0.0.1:4421`. `-SansNavigateur` laisse le choix du navigateur. `-SansSigParDefaut` désactive le chargement automatique. Les sessions de production, le runner, les journaux et les preuves résident dans `build-atelier-11b`. Le paquet des villages est inclus dans la copie de production et servi localement. Les livraisons 10F-R.1 et 11A restent disponibles.

1. Ouvrir la carte, lire la mention « positions indicatives » et vérifier les noms et leur légende. Masquer successivement les villages, les noms et la couche de Typha, puis consulter la provenance.
2. Ouvrir « Ports d’embarquement et de débarquement », choisir « Ajouter un port », placer un point, renseigner sa provenance et l’associer si nécessaire à un village. Enregistrer, puis exporter.
3. Ouvrir la mobilité pour montrer le statut indisponible du candidat et les sites expérimentaux X1 à X4. Réserver la démonstration native depuis un port à une association effectivement qualifiée.
4. Avec une réserve en cours d’édition, placer un port et vérifier le nombre de populations sélectionnées. Rejoindre ensuite le couplage et comparer S0, S1 et S2 en affichant et en masquant les couches.

## Suites 11C et 11D

En 11C, conserver une séparation entre couches de lecture et paramètres du calcul, avec une provenance et une empreinte explicites pour chaque futur état initial. En 11D, conserver la distinction entre départ, point d’opération et retour, puis qualifier les raccordements réels avant de les utiliser dans des sorties multipériodes.
