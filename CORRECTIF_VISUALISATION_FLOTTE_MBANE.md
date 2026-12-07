# Correctif de visualisation de la flotte à Mbane

[Ouvrir la campagne écologique de démonstration de dix pirogues](http://127.0.0.1:4420/guiers-natif/experiences?run=fe25b0be-fe89-4b11-a4cd-5b7a3d55c08e).

## Reproduction avant correction

Sur `7b3f8a7e`, le configurateur a exécuté quatre campagnes homogènes de 1, 2, 5 et 10 pirogues actives sous Chromium Desktop Windows. Le moteur a livré 1, 2, 5 et 10 trajectoires respectivement. À chaque date examinée, la carte dessinait les symboles au même endroit et le dernier recouvrait les autres. Pendant l’immersion et la relève, les tracés des filets se recouvraient aussi. Le lecteur d’archives regroupait les coordonnées identiques dans un unique point dont seul le survol donnait l’effectif. L’aperçu de campagne montrait les géométries de pêche et le tableau des résultats avait sa propre horloge. La case « Limiter le calendrier et la carte à P001 » était décochée pendant les quatre essais.

## Correction

La carte des résultats suit la même date que les indicateurs de campagne. L’affichage individuel présente les identifiants. Le mode par défaut jusqu’à 25 pirogues sépare les symboles proches et les relie à leurs positions calculées. Au-delà de 25, le mode par défaut affiche l’effectif de chaque groupe. Les groupes s’ouvrent au clic, avec Entrée ou avec Espace. Le choix du mode reste accessible. Les pirogues qui n’ont pas de sortie restent à leur port.

Les géométries identiques des filets en eau partagent un symbole portant leur nombre. La fiche donne accès à chaque équipement physique, à son propriétaire dans l’archive et à son état à la date lue. Le comptage utilise l’identifiant de l’équipement physique pour tous ses cycles successifs et toutes ses portions spatiales. La relève apparaît à la date de l’émission du moteur. La trace représente une opération instantanée et conserve ensuite l’état immergé après relève.

Les lecteurs utilisent les coordonnées, itinéraires, captures et opérations de la trace du moteur. En interactif, les émissions de la session donnent l’étape nautique et sa date de début. La carte interpole sur le tronçon physique qualifié.

## Recette Chromium Desktop sous Windows

| Scénario | Résultat |
| --- | --- |
| A · dix pirogues identiques | 10 identifiants sélectionnables, 10 symboles et une seule position physique à 1366 × 768, 1920 × 1080 et 2560 × 1440. Départ, aller, pose, immersion, relève, retrait, retour et arrivée au port contrôlés. |
| B · répartition | Cinq pirogues vers G1 et cinq vers G2. Deux groupes de cinq après l’arrivée. |
| C · départs différés | Cinq pirogues en navigation et cinq au port à J0,26. Départs à 06 h et 18 h, vitesses et immersions individuelles vérifiées. |
| D · ports différents | X1 et X3 visibles au départ d’une même campagne. |
| E · flotte partiellement active | Dix pirogues affichées, cinq en activité et cinq au port. Deux cycles pour chacune des cinq actives, avec dix filets physiques configurés. |
| F · grandes flottes | Campagnes de 100 et 306 exécutées puis examinées en mode regroupé. Archive existante de 1 000 ouverte et fiche individuelle consultée. |

Les compteurs de navigation, d’immersion et de retrait ont été comparés aux segments et opérations du moteur aux dates de la carte. La recette couvre aussi la sélection à la souris et au clavier, le filtre explicite, les trois modes, le plein écran et l’absence de débordement horizontal. Les suites de projection cartographique 11B et de lecture 11F totalisent six contrôles de régression. Huit tests API de planification, simulation et archivage sont passés. Le contrôle unitaire de restitution des identifiants garde un échec hérité de `7b3f8a7e` dû au libellé attendu « Identifiant natif manquant » alors que ce commit affiche « Identifiant manquant ». Les 60 autres tests unitaires ciblés sont passés.

La démonstration écologique utilise un lac partagé. Le moteur a émis 10 identifiants de filets et 20 transferts attribués aux dix pirogues. Les captures totalisent 4,393851 kg pour un effort de 480 km·h et un résidu global maximal de 8,19 × 10⁻¹² kg. Les 19 objets de l’archive ont passé le contrôle d’intégrité. Le témoin 11H.1 sur H-250 a exécuté 100 pirogues et 300 cycles sur 7 jours. Il a retrouvé 14 400 km·h d’effort nominal et effectif, avec un résidu maximal de 2,60 × 10⁻¹⁰ kg.

## Domaine qualifié et budget de session

Le premier rejeu a rencontré le garde d’admission mémoire de l’API, qui demandait 4 831 838 208 octets de réservations et de marge pour 2 827 735 040 disponibles. Les mêmes configurations ont été rejouées après réduction du budget local du processus à 512 Mio et de la réponse à 64 Mio. Les deux plafonds sont configurables et le garde mémoire reste actif. Les essais qualifient la cartographie et, dans le cas de 1 000 pirogues, la lecture d’une archive. Pour le domaine numérique et le passage à l’échelle du moteur, voir le [rapport 11H.1](GRAPHE_INCREMENT_11H_1_QUALIFICATION_MULTIRESOLUTION_PECHE_RESERVES.md). Le runner qualifié a pour SHA-256 `7ca44f97eabd016b5e926e53c658fcaff145f40105d86763713685f78031c92c`.

Les captures avant et après sont référencées dans [l’index du kit](KIT_ATELIER_MBANE/INDEX_CAPTURES.md). La recette est reproductible avec `guiers-fleet-mbane.spec.ts` et `scripts/guiers/verifier-flotte-mbane.mjs`.

## Session de démonstration

Le frontend de production écoute sur **4420** et l’[API Fastify](http://127.0.0.1:4421/api/v1/health) sur **4421**. Les journaux sont `api.log`, `api.stderr`, `web.log` et `web.stderr` dans [le dossier de session](build-atelier-11h-1/sessions/20261207-234803-4420-22840/). Ce dossier contient aussi les journaux de compilation et `campagne-temoin.json`.

Arrêt depuis la racine du dépôt.

```powershell
./scripts/guiers/atelier-11h-1.ps1 -Arreter -PortWeb 4420
```

Redémarrage avec le profil mémoire utilisé pendant la recette.

```powershell
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-11h-1.ps1 -Redemarrer -SansNavigateur -PortWeb 4420 -PortApi 4421
Start-Process 'http://127.0.0.1:4420/guiers-natif/experiences?run=fe25b0be-fe89-4b11-a4cd-5b7a3d55c08e'
```
