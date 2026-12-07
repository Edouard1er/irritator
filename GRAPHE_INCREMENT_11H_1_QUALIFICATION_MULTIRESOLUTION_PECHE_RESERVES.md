# 11H.1 — Qualification multirésolution, pêche et réserves

**Verdict pour le cahier des charges complet — NO GO.** Le domaine livré permet d’utiliser et de démontrer le couplage jusqu’à H‑100 pour le témoin de 100 pirogues sur sept jours. La qualification de la montée en charge, des réserves géographiques et de la portabilité des instantanés reste incomplète. Le verdict porte sur 11H.1 dans son ensemble et laisse disponibles les configurations explicitement qualifiées ci-dessous.

## Périmètre, versions et preuves

Branche `atelier01`. Départ de 11H.1 `75ca5a19299d8f8ec1bf1bc809cd76bc9e43dee1`, livraison du code examinée `436d8c04141c148ef2d9fbb1562876e74a15807c`. Référence scientifique et résultats hérités dans [le rapport 11H](GRAPHE_INCREMENT_11H_RESOLUTIONS_SPATIALES_MULTIRESOLUTION.md). Les références 11D.1, 11E, 11F et 11G–11G.2 décrivent les calendriers, les pressions cellulaires, les archives et la reprise interactive dont hérite cette livraison.

Les journaux et charges désignés par `11H1/` résident dans `build-atelier-11h-1/`. Les preuves `11H/` résident dans `build-atelier-11h/`. Les résultats d’atelier sont dans le catalogue local `.guiers-experiments`. Les identifiants présentés ici désignent des témoins synthétiques reproductibles. Les manifestes, charges, mesures et fichiers d’instantané restent sur le poste.

| Composant | Identité vérifiée |
| --- | --- |
| Runner livré | `11H1/runner-final/irritator-runner.exe`, SHA‑256 `7ca44f97eabd016b5e926e53c658fcaff145f40105d86763713685f78031c92c` |
| Runner témoin de 11H | `11H/runner-livraison/irritator-runner.exe`, `21643853c6a4f9556fa22d2c9a818553c058f0c2ed29f9f3b6a61544f4b748a6` |
| Runner instrumenté avant optimisation | `11H1/runner-livraison/irritator-runner.exe`, `c01450d59e35de3039e7d1ae870a8f3ecdc52c2d613e4f8c1d260cba759c9fda` |
| Construction et protocole | Windows x64, CMake Release, MSVC 19.52.37029.0, Node 24.22.3, runner 0.1.0, `guiers-interactive` v1 |
| Contrats de la campagne | `d2b5ad490b27b6a9aafa04d853e1f677b82b70d1063f3ed7e2f9090742f73eab` |
| Noyau, exécutable CLI construit | `706b229e5540022365dfd16de4344514447b9930efd3b52a14e97b3ca1bcf503` |
| API active, module compilé `engine.js` | `ef0fb5d22382e2c7987e77e342bd9dbd678b944d92a3c6fdb1559109cdc37f64` |
| API active, lecteur compilé `guiers-recovery.js` | `a20537ac50c788e39f442af12b773e911cc540d6b3cfc828891e541bd9f60ad4` |
| Frontend actif, fichier `.next/BUILD_ID` | `9bccfbab8b30ad6e31b52160730f332217618360051d7ae728e5d6046a48b1c6` |
| Graphe H‑100 | `272df64928ff2c47be51ce697dc51da2b3892548721e7d4afcd129cd7d66043e` |
| Charge exacte H‑100 / 100 | `2b94f88db277c5f2acf79cea14ca14df71dab8cf7c0aa485ba5de354e2e05bb5` |
| Charge originale H‑50 avec croissance | `85da36b0ac35c360eb676a76586b734d2963147ed6d6e3d6133db4a33e47d598` |
| SIG | Python 3.12.16, Shapely 2.2.0, GEOS 3.14.1, pyproj 3.8.0, PROJ 9.8.1, pyshp 3.1.9, NumPy 2.5.5 |

La géométrie humide commune couvre 220,122207973 km². Les parcours utilisent le modèle historique H‑1000 (449 populations, 679 interfaces), puis les référentiels explicites H‑500 (1 335, 2 209), H‑250 (4 467, 7 993), H‑100 (24 430, 46 434), H‑50 (92 914, 180 958). `verifier-11h-1.mjs` contrôle les manifestes et les paquets du référentiel, le protocole natif et le témoin analytique interactif. Les empreintes effectives par parcours figurent dans les manifestes et dans les fichiers `request.json` du banc.

## H‑100, budget d’exécution et montée en charge

Le témoin conserve les trois cycles, les filets historiques, les navettes et relèves, l’immersion de 24 h, le profil Fick à `D = 0,05 km²/j`, les paramètres biologiques, le quantum `0,00025 kg/km²` et les sept jours. L’API de clôture a produit le même SHA‑256 que la charge archivée de 11H. La première limite à cinq millions de sacs se retrouve à J0,582220338 avec 47 383 009 transitions et 22 953 714 messages. Avec les budgets historiques de 180 s et 20 millions de sacs, le rejeu sort sur la garde de sacs à J2,211722 après 136,75 s, avec 20 000 001 demandés. Le journal 11H avait observé le délai sur cette configuration. Le déclencheur dépend du débit du poste.

| H‑100 | Préparation ou exécution réellement constatée | Statut du couplage |
| --- | --- | --- |
| 100 pirogues | Runner 11H, 100 M de sacs, 1 536 Mio et 600 s. Termine J7 en 521,903 s. Runner diagnostique sous 900 s interrompu avec dernier relevé à J3,621710 et 33 M de sacs. Runner livré via API, mêmes entrées, termine et archive J7 en 277,81 s de bout en bout, dont 268,24 s de simulation native. | Qualifié pour cette charge, avec oracle et parité des séries |
| 200 pirogues | J7 en 376,37 s, pic d’engagement 1 334 423 552 o, 17 dates, 600 poses, 600 relèves et 600 retraits, 28 800 km·h, 33,533735 kg capturés et 6 011,806314 kg de stock. Résidus masse et inventaire < 9,45 × 10⁻¹⁰ kg. Configuration 12 845 273 o, 162 000 étapes, 5 264 662 valeurs estimées. | Campagne exécutée, chronologie, positivité et bilans contrôlés. Oracle temporel propre à cet effectif absent |
| 306 pirogues | J7 en 697,19 s, pic d’engagement 1 562 058 752 o, 17 dates, 918 poses, 918 relèves et 918 retraits, 44 064 km·h, 33,975447 kg capturés et 6 011,094740 kg de stock. Résidus masse et inventaire < 9,41 × 10⁻¹⁰ kg. Après un premier refus mémoire API, charge 16 023 471 o, 247 860 étapes et 5 677 320 valeurs estimées. | Campagne exécutée, chronologie, positivité et bilans contrôlés. Oracle temporel propre à cet effectif absent |
| 500 pirogues | Charge 21 854 174 o, 405 000 étapes et 6 432 562 valeurs estimées. Sous 1 536 Mio, code 3 pendant la réservation des connexions. À 2 Gio, le même fichier franchit cette étape, s’initialise en 498 s et atteint J1,438065 (13 M de sacs). Pic d’engagement 1 899 274 240 o avant interruption volontaire. | Exploration exécutée, J7 non atteint. Interruption pour préserver la marge du poste et libérer les ressources pour la présentation |
| 1 000 pirogues | La première préparation franchissant la garde RAM demande 8 379 062 valeurs pour 8 000 000. Le même scénario, essayé avec 8 379 062, demande ensuite 36 887 675 octets encodés pour 33 554 432. | Bloqué à l’encodage API sous le budget du parcours. Exécution native absente de ce témoin |

Les dossiers `11H1/h100-flottes*`, `11H1/h100-mille`, `11H1/h1-01-original-180s.log`, `11H1/h1-02-original.*`, `11H1/h1-02-instrumente` et `11H1/livraison-h100` conservent les essais, y compris les refus. Le rejeu 1 000 utilise directement `prepareCampaign` avec la requête retenue dans `h100-mille/H-100-1000-request.json`, `GUIERS_OBSERVATION_VALUES=8379062` et `GUIERS_NATIVE_BYTES=33554432`. La borne de taille appartient à la préparation et au protocole de chargement, et aucun essai mémoire de cette charge n’en découle.

### Coûts constatés et réglages

Sur la campagne archivée H‑100 / 100, la construction dure 0,280 s, l’initialisation 5,060 s, la simulation 268,236 s, la finalisation 0,028 s, la sérialisation 0,487 s et l’écriture stdout 0,168 s. Le compteur collecte de 1,562 s est inclus dans les mesures du parcours natif. Le total natif est 273,645 s. Le reste des 277,81 s combine les étapes du service, dont lecture, vérification et stockage. Les temps de destruction, d’ordonnanceur pur, de validation et de stockage séparés restent à instrumenter. À J7, le témoin compte 64 021 069 sacs, 560 952 972 transitions et 271 085 568 messages, pour 652 175 modèles construits et 908 612 connexions. Pour H‑250 / 100, les mesures homologues sont 4 530 707 sacs, 36 821 475 transitions, 17 827 731 messages, 199 892 modèles, 260 595 connexions et 30,949 s de simulation. Les volumes de travail, la progression en dates physiques et la répartition des phases identifient une simulation dominante. La part des petites cellules et les coûts par famille demeurent inconnus.

Dans la qualification initiale, le lanceur réglait l’API à 180 s pour la demande ordinaire, un processus à la fois, un budget de processus de 1 536 Mio, 160 Mio de réponse, 32 Mio de charge native, 8 000 000 valeurs, 850 000 étapes nautiques et 100 000 000 sacs. Le stockage progressif et le contrôle de mémoire libre s’appliquent à l’archivage. En amont des calculs ordinaires, la garde API demandait 2 550 136 832 octets libres sur cette session. Plusieurs refus ont mesuré entre 2 220 453 888 et 2 495 533 056 octets disponibles. Au niveau natif, le Job Object Windows borne l’engagement du processus. Les logs utilisent la mémoire engagée et le working set comme mesures distinctes.

### Correctif de concurrence

- **Plafond historique.** Le lanceur 11H.1 imposait `ENGINE_MAX_CONCURRENT=1`. Une session interactive suspendue occupait la seule place. Le plafonnement s’appliquait aussi aux sondes du runner.
- **Garde configurable.** Le lanceur 11H.1 dimensionne le nombre de places à partir du parallélisme disponible et de la mémoire totale. `ENGINE_MAX_CONCURRENT` permet de régler ce plafond. L’admission vérifie aussi la mémoire libre, les réservations cumulées et une marge de 256 Mio. Quand le plafond dépasse une place, une place reste accessible aux calculs ponctuels. La file écologique est bornée par le nombre de places et le délai de l’API. Le diagnostic distingue les calculs actifs, les sessions interactives en attente, la file et les processus enregistrés.
- **Domaine vérifié.** Le plafond était de sept places sur le poste de qualification. Le témoin à deux jours en croissance seule a reproduit les mêmes bilans sur H‑1000, H‑500 et H‑250 en séquentiel puis avec trois processus simultanés. Au pic de concurrence, les réservations s’élevaient à 931 365 756 octets pour 2 744 180 736 octets libres, avant la marge. La mémoire libre est une mesure du poste. Les réservations sont des estimations d’admission.
- **Portée technique et numérique.** Le nombre de places et la file relèvent du service Web. Le dimensionnement ne mesure pas la capacité maximale du moteur. Le témoin H‑250 a donné 4 122,421 kg de biomasse libre à J2 et un résidu de bilan maximal de 4,87 × 10⁻¹¹ kg.

Rejeu HTTP avec `node scripts/guiers/verifier-concurrence-11h-1.mjs http://127.0.0.1:4421`. Un deuxième argument facultatif indique le fichier JSON de preuve.

Le délai de **900 s** est une enveloppe de fonctionnement du poste. Le témoin de référence a pris 522 s et le rejeu via le parcours archivé 278 s. Le palier donne une marge de 378 s sur le rejeu natif complet le plus lent mesuré. Le premier essai instrumenté montre que la disponibilité CPU et le temps mural peuvent varier. La marge conserve la possibilité d’annuler et les contrôles de mémoire, de sortie et de concurrence. L’exception s’applique avec `GUIERS_11H1_FINE_ARCHIVE=1`, uniquement à l’archivage écologique H‑100, 100 pirogues et sept jours. La clôture fait partager la même décision à l’exécution et à la provenance. Le premier manifeste H‑100 conserve l’ancienne valeur générique de 180 000 ms. Son journal, sa durée et le code de la version d’exécution établissent quel réglage était appliqué. Cette valeur de 900 s n’est ni une garantie de durée ni une limite de calcul du noyau.

### H‑50 et mémoire réellement utilisée

Windows expose 16 605 523 968 octets de RAM, une limite d’engagement de 22 717 325 312 octets et 14 processeurs logiques. Au démarrage de l’essai à 2 Gio, 6 050 234 368 octets de RAM étaient libres et 15 715 270 656 engagés, soit 7 002 054 656 disponibles à l’engagement. Lors du rejeu H‑100 / 200, 4 227 973 120 octets physiques étaient disponibles avant lancement. Le volume D: disposait d’environ 8,6 Go en clôture des vérifications initiales. Le réglage du fichier d’échange n’a pas pu être mesuré par CIM. La capacité d’engagement Windows n’établit à elle seule ni une taille de fichier d’échange ni une capacité de conteneur. Une réservation virtuelle de l’ordre de 5,5 Go a été observée sur H‑100, avec un engagement du processus de l’ordre de 1,1 Go pour le témoin de 100 pirogues.

| H‑50 | Budget du processus | Résultat | Pic d’engagement / pic de working set |
| --- | ---: | --- | ---: |
| Historique, 80 000 avec croissance | 1 200 puis 1 536 Mio | Échec sous 1 200, réussite sous 1 536, résultats hérités | `11H/ecologie-H-50-memoire.log` |
| 92 914, croissance nulle, runner livré | 1 200 Mio | J1, 1,21 s, stock inchangé 2 201,222079734 kg, résidu nul | 317 956 096 / 287 453 184 o |
| 92 914, croissance, avant optimisation | 1 536 Mio | Code 3 à la réservation des connexions, avant construction | 1 377 415 168 o d’engagement avant l’échec |
| Même charge avant optimisation | 2 048 Mio | J1, 14,80 s | 1 838 309 376 / 1 126 555 648 o |
| Même charge après optimisation | 1 536 Mio | J1, 8,59 s | 1 351 729 152 / 1 104 379 904 o |

Le témoin complet utilise 92 914 populations isolées, sans diffusion ni pêche. L’allocation historique demandait 1 207 882 emplacements de modèle et 3 623 646 de connexion. Le dimensionnement du cas isolé utilise deux modèles de base et dix opérateurs par réaction active, une connexion de base et treize par réaction active. Le nouveau dimensionnement réserve 1 114 968 modèles et 1 300 796 connexions. L’engagement de pointe mesuré baisse de 486 580 224 octets. La simulation de croissance livre exactement les mêmes séries aux deux budgets après exclusion des mesures de temps. Elle garde 42 447 sacs, 8 176 432 transitions et 4 181 130 messages. À J1, la biomasse vaut 2 407,407173561 kg contre 2 407,407698956 kg pour la logistique analytique à `r = 0,1 j⁻¹` et `K/A = 100 kg/km²`. Les erreurs max et RMS de densité sont de 3,32 × 10⁻⁵ kg/km², l’erreur de stock par population est au plus 5,97 × 10⁻⁹ kg et le résidu global maximal vaut 4,25 × 10⁻⁹ kg.

`choices=(1200, 1536, 2048)` dans `mesurer-11h-1.py` identifie les trois niveaux reproduits, en Mio. `1200` sert de point de contrôle historique et passe pour le témoin complet sans croissance. `1536` reproduit l’échec initial et vérifie sa suppression. `2048` autorise l’essai comparatif natif H1‑06. Le runner rejette l’exception si `min(RAM libre, engagement encore disponible) − 2 Gio` ne couvre pas le budget demandé. Il conserve le Job Object et la garde normale de 1 536 Mio sur les autres parcours. Les paliers 3 et 4 Gio n’ont pas été utilisés, car la charge originale ciblée a réussi à 2 Gio, puis à 1 536 Mio après correction. Les explorations de flotte rejetées en amont relèvent de la mémoire libre momentanée de l’API ou de son encodage. Une hausse du choix de mémoire du banc ne corrige aucun de ces refus. Les deux tentatives de modification large des garde-fous ont été refusées par le contrôle automatique d’approbation en raison du risque d’épuisement de ressources. Le palier H1‑06 borné par les ressources du poste a permis l’expérience effective.

Le témoin H‑100 / 500 requiert 1 306 260 emplacements de modèle et 3 123 780 de connexion. Après le code 3 à la réservation, le même fichier SHA‑256 `208147988141f0c2350792eb51c004f0b9391c3bc7ba1a4e8766c1b6e7a553a0` a été essayé à 2 Gio avec un runner expérimental construit séparément sous `-DCMAKE_CXX_FLAGS=/DIRRITATOR_QUALIFY_H1_04`. Son empreinte est `8ee34dc05ea550807c51dce72a1d0bf7b6d0280252d5fb9c4c8d216dbacd23b3`. Le banc vérifie l’empreinte de la charge avec `--fleet-500-memory-trial`. Le premier essai à 2 Gio est refusé à raison de 2 147 483 648 octets demandés et 1 793 519 616 disponibles après marge. Après arrêt contrôlé de l’API et du frontend de cette session, 5 186 265 088 octets physiques et 6 049 529 856 octets d’engagement étaient disponibles au lancement. Ce second essai passe la réservation et la construction et conserve le Job Object de 2 Gio. Le runner servi par l’atelier garde son profil de production initial. Dossiers `11H1/h100-natif-500{,-2048,-2048-rejeu}` et `11H1/compilation-h1-04-rejeu.log`.

Le lancement à 1 536 Mio a enregistré 1 458 360 320 octets engagés avant le code 3. Le rejeu à 2 Gio a dépassé J1 et atteint J1,438064705 au dernier relevé, avec 233 548 314 transitions et 106 638 239 messages. À 811,3 s du lancement, la RAM libre était de 1 339 097 088 octets et l’engagement encore disponible de 1 719 529 472 octets sur une limite remontée à 23 797 456 896. Un arrêt ciblé du processus expérimental a préservé ces ressources. La simulation progressait, avec des intervalles de débit irréguliers. Cette interruption ne démontre pas une limite du moteur et ne valide pas les bilans finaux à J7. Preuve `11H1/h100-natif-500-2048-rejeu/arret-garde-poste.json`.

Preuves `11H1/h1-h50-{1536,2048,optimise-1536,sans-croissance}/{request.json,summary.json,native.stderr,resources.jsonl}`, `11H1/bilans-et-parite.jsonl`. Pour recréer la charge sans croissance, partir de `11H/H-50-croissance-charge.json` et mettre uniquement `ecology.cells[].growthPerDay` à zéro. Ce témoin ne couvre pas le graphe H‑50 avec ses interfaces actives.

## Oracles temporels indépendants

Le solveur NumPy utilise une composition de Strang et un pas implicite creux SDIRK2 pour la diffusion, avec résolution par gradient conjugué. La croissance et le prélèvement local sont intégrés sur les intervalles délimités par les événements nautiques. La référence indépendante évalue 17 dates distinctes et vérifie calendriers, récupérations et transferts. La comparaison des pas `h` et `h/2` isole l’erreur de la référence. Les quatre cas ci-dessous satisfont les critères de positivité, bilans, densité maximale ≤ 0,01 kg/km², deux RMS ≤ 0,003 kg/km², stock max ≤ 0,01 kg, flux max ≤ 0,001 kg/j et capture totale ≤ 0,01 kg. Le passage final H‑100 utilise `h = 0,00125 j` après une convergence de référence de 1,37 × 10⁻⁴ kg/km² au premier essai `h = 0,0025 j`, au-dessus de la tolérance propre à l’oracle de 10⁻⁴.

| Témoin | h, j | Erreur max densité | RMS par aire / non pondérée | Erreur max stock | Erreur max flux | Erreur de capture totale | Convergence de référence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| H‑250 / 100 | 0,0025 | 4,0733e−4 | 1,2605e−4 / 1,2697e−4 | 1,2413e−5 | 2,3494e−5 | 1,5985e−5 | 5,0523e−5 |
| H‑250 / 200 | 0,0025 | 4,0733e−4 | 1,2561e−4 / 1,2661e−4 | 1,2413e−5 | 2,3494e−5 | 1,1811e−5 | 5,0891e−5 |
| H‑250 / 306 | 0,0025 | 4,1731e−4 | 1,2597e−4 / 1,2696e−4 | 1,2413e−5 | 2,3494e−5 | 1,0712e−5 | 4,8492e−5 |
| H‑100 / 100 | 0,00125 | 4,1570e−4 | 1,2518e−4 / 1,2589e−4 | 2,2222e−6 | 2,4672e−5 | 1,0227e−5 | 3,5275e−5 |

En sept jours, H‑250 / 100, / 200 et / 306 produisent respectivement 33,115694, 33,973580 et 34,281592 kg de captures, avec des résidus de masse inférieurs à 2,61 × 10⁻¹⁰ kg. H‑100 / 100 produit 32,501022 kg et 6 013,473422 kg de stock libre final. Les séries de cellules, flux, stocks, prises, production et récupération ainsi que tous les événements nautiques et de filet de l’archive H‑100 sont identiques à la sortie validée par l’oracle. Le fichier brut de l’archive pèse 86 465 892 octets et porte le SHA‑256 `8ca8ed2fbca9cad05eeb6e3b0e17877a3aa8f80787a29a670d411c0f2f0c4c61`.

Les chiffres de l’oracle portent sur l’erreur temporelle QSS pour le modèle discret et sur la convergence de la référence. La différence spatiale H‑250/H‑100, l’erreur géographique de représentation du contour et des engins, l’incertitude des paramètres écologiques et la confrontation aux relevés de terrain sont quatre sources distinctes. Aucun témoin ci-dessus ne calibre la biomasse réelle. La bande QSS et la causalité restent liées aux tests du noyau et des ruptures, ainsi qu’aux conditions de chaque scénario.

Preuves `11H1/h1-h250-{100,200}-oracle-fin.log`, `11H1/h1-h250-306-oracle-rejeu.log`, `11H1/h1-14-h100-100-oracle{,-fin}.log`, `11H1/bilans-et-parite.jsonl`. Reproduction avec `scripts/guiers/oracle-11h-1.py`, la charge native et sa sortie, et le pas indiqué. Le témoin H‑250 / 100 au pas 0,01 j a été écarté pour sa convergence de référence insuffisante.

## Petites populations, agrégation et pêche

Pour le profil Fick, `λᵢ = Σⱼ Gᵢⱼ/Aᵢ` en j⁻¹ et `τᵢ = 1/λᵢ` pour `λᵢ > 0`. L’étude calcule minimum, P01, P05, médiane, P95, P99, P99,9 et maximum de la surface, de la fraction humide, de la longueur d’interface rapportée à l’aire, de `λ`, `τ` et des coefficients locaux `β L/A`. Pour H‑1000, le tableau utilise les conductances du profil historique, qui correspondent à une autre discrétisation. Le coefficient de pêche ci-dessous représente une occurrence simultanée de chacun des trois filets géométriques sous `β = 0,05 km/j`. Il ne représente pas une flotte entière.

| Maille | Aire min / P01 / médiane, m² | λ médian / P99 / max, j⁻¹ | τ min, s | k max, j⁻¹ |
| --- | --- | --- | ---: | ---: |
| H‑1000 | 4,2567 / 318,68 / 403 780,98 | 0,2 / 8,80 / 59,30 | 1 457,07 | 0,08465 |
| H‑500 | 0,005742 / 57,40 / 212 758,52 | 0,8 / 36,64 / 3 762,89 | 22,96 | 0,16285 |
| H‑250 | 0,005742 / 52,27 / 62 500 | 3,2 / 85,06 / 7 525,79 | 11,48 | 0,31198 |
| H‑100 | 0,005742 / 68,44 / 10 000 | 20 / 194,10 / 18 814,47 | 4,59 | 0,78587 |
| H‑50 | 0,0001866 / 65,40 / 2 500 | 80 / 390,00 / 1 074 430,87 | 0,0804 | 1,25 |

Les référentiels de cette étude ont zéro cellule isolée dans leurs graphes de diffusion. Les exports `11H1/etudes-budget/H-*.json` identifient les dix populations les plus exposées à la diffusion et à la pêche sur chaque maille. Ces échelles caractérisent les coefficients du modèle. Leur contribution effective aux événements, à la biomasse, aux flux et aux captures nécessite les compteurs par population de H1‑08. Elles ne justifient ni la suppression de cellules ni un pas de temps uniforme.

Le profil expérimental H‑100 agrégé rattache chaque cellule sous le seuil à un voisin de plus grande aire dans le même secteur, joignable par une interface humide. Il maximise la longueur de l’interface et tranche les égalités par identifiant. L’accroissement strict de l’aire rend le rattachement acyclique. Le registre conserve les membres et les interfaces externes. Pour chaque groupe, `A_S = Σ Aᵢ`, `B_S = Σ Bᵢ`, `K_S = Σ Kᵢ` et `ρ_S = B_S/A_S`. La somme des conductances entre deux groupes conserve le flux correspondant à deux densités homogènes. Les longueurs équivalentes de pêche sont regroupées par filet. Ni le terme logistique quadratique ni les gradients internes ne se ferment exactement sous l’hypothèse de mélange uniforme.

| Seuil, m² | Composantes absorbées | Populations / interfaces après | Aire absorbée, m² | Aire des groupes touchés, m² | λ max après, j⁻¹ |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0,01 | 1 | 24 429 / 46 433 | 0,00574 | 6 133,86 | 7 878,29 |
| 1 | 27 | 24 403 / 46 407 | 11,46 | 187 792,87 | 3 082,80 |
| 4 | 57 | 24 373 / 46 377 | 73,60 | 381 696,93 | 1 033,51 |
| 100 | 291 | 24 139 / 46 141 | 9 129,78 | 2 079 941,82 | 409,52 |

Le registre obtient des écarts nuls en aire, biomasse initiale, capacité calculée à densité uniforme et longueur de chacun des trois filets pour les quatre seuils. Au seuil 100 m², 3 121,21 m d’interfaces deviennent internes et 4 399 092,44 m restent externes. Le témoin porte sur les membres et les interfaces du graphe. La reconstruction polygonale du profil, la protection réglementaire à l’intérieur des groupes et les comparaisons dynamiques intégral/agrégé restent distinctes de cette conservation initiale. Les archives du profil figurent dans `11H1/etudes-budget/aggregation-*.json`.

Comparaison dynamique H‑100 à 100 pirogues initiales jusqu’à J0,75. La charge exacte est tronquée à cet horizon, avec les départs jusqu’à J0,75 et un échantillonnage tous les 0,25 j. Les variantes conservent la chronologie et les filets. Elles additionnent les conductances externes, les longueurs et `βL` de chaque filet par groupe. Les densités de groupe sont projetées sur les membres avec stocks `ρ_S Aᵢ`. Le témoin intégral compte 6 538 498 sacs, 61 056 223 transitions et 29 543 373 messages. Il capture 10,753353 kg. Les trois essais ont cinq dates distinctes et un résidu inférieur à 10⁻⁹ kg.

| Variante | Sacs / transitions / messages | Temps mural / engagement de pointe | Max densité / RMS pondérée à J0,75, kg/km² | Max stock / écart capture à J0,75, kg |
| --- | --- | --- | --- | --- |
| Intégral | 6 538 498 / 61 056 223 / 29 543 373 | 38,49 s / 961 290 240 o | référence | référence |
| 0,01 m² | 6 328 848 / 59 743 161 / 28 886 995 | 51,52 s / 959 795 200 o | 0,003514 / 8,44 × 10⁻⁵ | 4,44 × 10⁻⁶ / −6,49 × 10⁻⁷ |
| 100 m² | 4 268 957 / 46 956 140 / 22 575 317 | 45,79 s / 952 344 576 o | 0,162166 / 1,91 × 10⁻⁴ | 4,41 × 10⁻⁵ / −1,52 × 10⁻⁶ |

À J0,75, les RMS non pondérées valent 8,89 × 10⁻⁵ et 1,36 × 10⁻³ kg/km². Les plus grands écarts de stock sectoriel sont −1,49 × 10⁻⁴ kg au centre pour 0,01 m² et +2,31 × 10⁻⁴ kg au nord pour 100 m². Le seuil de 100 m² échoue au critère de densité maximale de 0,01 kg/km² retenu pour comparer les profils. Il réduit les sacs de 34,7 % et les transitions de 23,1 %, mais ne gagne pas de temps mural mesuré sous ces charges concurrentes. Le seuil de 0,01 m² passe les comparaisons de densité, stock et capture sur cet intervalle. Le flux par interface, les seuils intermédiaires, les relèves, plusieurs cycles et une comparaison de temps à charge de poste contrôlée restent à qualifier. `11H1/preparer-agregation.py`, `11H1/agregation-dynamique/comparaison.jsonl` et les trois charges et sorties conservent le témoin. Le référentiel de production reste intégral.

Le banc analytique place un filet de 0,8 km pendant un jour dans un carré humide de 1 km² à 10 kg/km², sans croissance ni diffusion. Pour chaque cellule, la référence est `Cᵢ(t) = Bᵢ(0) (1 − exp(−β Lᵢ t/Aᵢ))`. Sans largeur, le support maillé diminue et `Lᵢ/Aᵢ` augmente. Dans cette expérience le taux de prélèvement initial reste 0,4 kg/j, mais la capture cumulée tend vers zéro, car le stock initial du support diminue sans réapprovisionnement. La réponse du rectangle ne prédit pas la convergence du lac irrégulier, où le transport diffusif, les échanges de bord et la pêche spatialisée restent étroitement couplés.

| Maille du carré | Capture ligne, kg | Capture emprise 50 m, kg | Capture emprise 100 m, kg |
| ---: | ---: | ---: | ---: |
| 500 m | 0,384418 | 0,392093 | 0,392103 |
| 100 m | 0,314775 | 0,353856 | 0,353903 |
| 25 m | 0,172933 | 0,257688 | 0,316285 |
| 12,5 m | 0,098168 | 0,257473 | 0,316221 |
| 6,25 m | 0,049983 | 0,257050 | 0,316094 |

Pour l’emprise uniforme, `wᵢ = aire(Pᵢ ∩ W)/Σⱼ aire(Pⱼ ∩ W)` et `Lᵢ = wᵢ L`. Cette convention conserve `Σ Lᵢ` et le prélèvement initial avec densité uniforme. Les limites analytiques à support continu de 0,04 et 0,08 km² sont respectivement `0,4(1−e⁻¹)` et `0,8(1−e⁻⁰·⁵)` kg, soit 0,252848 et 0,314775 kg. Les deux largeurs représentent des hypothèses d’influence. Elles ne renseignent pas une largeur d’engin, un effet de berge, un recouvrement entre filets ou une estimation empirique de `β`.

Les 21 configurations obtenues avec 7 mailles et 3 profils ont finalement donné une sortie native. Les essais successifs ont corrigé les champs logistiques à zéro, puis adapté `GUIERS_NATIVE_BYTES` de 524 288 à 4 194 304, et `GUIERS_CONTRIBUTIONS` de 1 000 à 2 176 pour les deux dernières emprises. À 6,25 m, les erreurs de capture de la ligne et des deux emprises valent respectivement 8,21 × 10⁻¹¹, 9,27 × 10⁻⁸ et 1,47 × 10⁻⁷ kg. La comparaison réelle à effort identique H‑1000/H‑500/H‑250/H‑100 donne 51,5610 / 37,8129 / 33,1157 / 32,5010 kg. Quatre valeurs de capture sur lac ne suffisent pas à établir un ordre de convergence. Les ordres diffusifs 1,76 et 1,94 du rectangle de 11H restent des résultats sur rectangle.

Preuves `11H1/etudes{,-rejeu,-budget}/synthetique.jsonl` et `11H1/etudes-budget/fin-emprises.jsonl`. `scripts/guiers/etudier-11h-1.py` reproduit la série complète avec le référentiel `11H/referentiels`, le runner livré, les valeurs ajustées ci-dessus et `GUIERS_OBSERVATION_VALUES=1000000`, `GUIERS_PROCESS_MEMORY_BYTES=1258291200`. La première sortie invalide et les refus du runner sont conservés.

## Réserves, pression réglementaire et horizons

L’atelier historique sait dessiner des sélections, enregistrer des populations et utiliser des réserves déterminées par leur référentiel. Le coefficient minimal actif par population, les fermetures strictes de navigation et les interventions natives à dates déclarées disposent de témoins historiques et de non-régression. Dans 11H.1, le nouveau parcours géographique indépendant de la maille reste ouvert. Le code de production ne qualifie ni le stockage d’une géométrie originale projetable sur tous les référentiels, ni le calcul automatique des fractions humides, ni le découpage des portions à l’intersection des périmètres, ni la création de cette géométrie dans une simulation active. Le parcours interactif 11G permet le changement d’un coefficient cellulaire sans perdre les stocks déjà comptés, et son rejeu natif passe.

La vérification minimale à reprendre utilise une géométrie métrique synthétique. Un filet de 2 km posé 24 h traverse 0,8 km soumis à un coefficient de 0,25. L’effort nominal attendu est 48 km·h et l’effectif `24 × (1,2 + 0,25 × 0,8) = 33,6 km·h`. Le découpage doit conserver `Σ L_fik = L_fi` et un inventaire par filet physique, appliquer le minimum sur chaque sous-portion réellement couverte et conserver les captures antérieures à l’intervention. Le même fichier doit être projeté sur H‑1000, H‑500, H‑250 et H‑100. Les essais doivent inclure une activation pendant immersion, une relève, un retrait et deux polygones avec coefficients distincts. Ces résultats attendus ne sont pas des mesures 11H.1.

Les horizons annuels documentés jusqu’à J365 portent sur la croissance seule H‑500 en 11H et sur certains témoins H historique de 11G.2. Le couplage fin validé par oracle couvre J7 aux effectifs de référence. H‑500 / 100 et H‑250 / 100 ont également été exécutés jusqu’à J14 avec croissance et diffusion actives et le programme de pêche d’origine dans les sept premiers jours. Tous deux comptent 24 dates et 14 400 km·h d’effort, avec calendrier, positivité et inventaires contrôlés. H‑500 termine en 4,92 s, avec 37,812874 kg capturés, 9 466,407513 kg de stock libre et un résidu maximal de 3,87 × 10⁻¹¹ kg. H‑250 termine en 27,98 s, avec 33,115694 kg capturés, 9 476,912953 kg de stock libre et un résidu maximal de 2,68 × 10⁻¹⁰ kg. Les charges résultent du seul passage de `endDay` à 14 dans `11H/flottes/H-{500,250}-100-native.json`. Preuves `11H1/horizon-h{500,250}-j14/{summary.json,science.json}`.

Étaler des cycles sur toute la durée mesure un fonctionnement prolongé de la pêche. Au-delà de J14, les paliers `30, 60, 90, 180, 365 j` restent à vérifier avec mécanismes isolés puis couplés. Pour séparer les protocoles, reprendre la charge J14 et créer un scénario distinct avec au moins une pose et une relève après J7. Garder `D`, `β`, `r`, le quantum et le référentiel constants. Aucun horizon couplé prolongé H‑100 n’est qualifié.

Les hypothèses Viablab 1 000, 3 000, 5 280 et 8 000 t, à capacité totale 10 560 t et `r = 0,9/365 j⁻¹`, ont un témoin hérité J1 de croissance uniforme H‑500, `11H/ecologie.log`. Le rejeu couplé hétérogène H1‑26 reste à faire. Le protocole minimal conserve le stock initial analytique pour chaque hypothèse, ajoute d’abord une distribution zonée conservant le stock total, ensuite Fick, puis le programme de 100 pirogues. Chaque résultat reste une hypothèse documentaire tant que les observations de terrain et l’incertitude des paramètres n’ont pas été traitées.

## Stockage, instantanés et restitution

Sur Windows, un témoin isolé ouvre un `manifest.json` avec `FileShare.Read`, puis tente en Node `renameSync(temp, manifest)`. L’appel donne `EPERM` (errno −4048). Le manifeste initial reste lisible et le fichier temporaire est intact. Après fermeture du handle, le même renommage réussit et publie la nouvelle version. Cela établit un mécanisme reproductible pour cette classe d’erreur. Le processus qui détenait éventuellement un handle lors du défaut historique reste inconnu. Aucune opération de ce test n’a touché le catalogue de travail. Aucune nouvelle stratégie de relance de l’écriture atomique n’est qualifiée par ce test. Preuve `11H1/eperm-isole/preuve.jsonl`.

Le témoin H‑250 / une pirogue sauvegarde à J0,75 avec un filet immergé et une modification de pression, arrête le processus puis restaure dans un nouveau processus. Le premier passage s’arrêtait à J2,384557 sur le quota de 500 000 sacs par commande. Le banc corrigé reprend la même cible en appels bornés en vérifiant l’avancement. Le rejeu atteint J7 et retrouve les mêmes états physiques, observations, prochaines dates natives, opérations et transferts que le parcours continu. Instantané `J0.75-c7324cbf-34df-4c4c-aa19-07e3d5242f85.irtg`, SHA‑256 `73b18a2b1db199a5904d8be301256e21fff45ee20afbdc47fe0cbd8b578e0fc0`, 24 364 571 octets dont 20 809 969 pour l’état natif. Sauvegarde 66 ms, restauration 405 ms, trace finale `1511346900687855025`. `11H1/snapshot-native-h250{,-rejeu}.log` et `11H1/snapshot-preparation` conservent la charge et l’essai. H‑500 / une pirogue et le rejet sous H‑250 d’un instantané H‑500 ont des preuves 11H distinctes. Les variantes à 100 pirogues et plusieurs phases du calendrier ne bénéficient pas automatiquement de ce résultat.

La reprise locale IRTG utilise la charge native et les collecteurs. Le transport d’une expérience ou d’un journal interactif est distinct du transfert d’un instantané technique entre deux catalogues. H1‑28 et H1‑29 restent ouverts. Le protocole minimal doit exporter IRTD, collecteurs, charge, référentiel et empreintes depuis le catalogue A, afficher la liste et les métadonnées avant export, exclure annotations et justifications privées par défaut, importer dans B hors connexion, comparer au continu et vérifier séparément le rejet d’une empreinte de référentiel différente et d’un octet modifié. Aucun contenu d’atelier n’est requis pour le mettre en place.

Le même protocole de reprise réussit pour H‑500 / 100 sur le fichier exact `11H/flottes/H-500-100-native.json`. Le premier essai atteint la garde native de 100 filets. Le rejeu utilise les budgets du lanceur, dont `GUIERS_NETS=4000`, conserve 100 filets immergés à J0,75 et retrouve le parcours continu à J7. Instantané `J0.75-97269d30-548f-4a02-80f8-dd44bc5957a4.irtg`, SHA‑256 `057c82f0530c7cd1df304591a3202303e0514c481a5c41ea99a1a13b7572241b`, taille 29 150 072 octets, sauvegarde 139 ms, reprise 1 020 ms, trace finale `13624556235984211210`. Preuves `11H1/snapshot-native-h500-100{,-rejeu}.log`.

Le témoin historique H‑1000 à 500 pirogues dépassait le budget HTTP synchrone (209 057 158 octets estimés contre 167 772 160). La même famille de charge à trois cycles et sept jours termine via l’archivage progressif 11H.1 sous l’ID `1d3b0199-b302-4adc-9b72-9d6b462cc193`. SHA‑256 natif `878d5aa90ab87fd6f5e7e8a491d606ec807b6bde56af9eb81fc61309a8096c5d`, sortie native 23 241 490 octets, 72 000 km·h d’effort effectif, 52,296363 kg capturés, résidu 1,78 × 10⁻¹¹ kg. Le téléchargement par objet dissocie la restitution du corps de la réponse synchrone. Le processus et le stockage progressif ont des protections propres. L’archivage met la sortie native sur disque, puis décode le JSON avant validation et découpage des résultats. Le décodage JSON lui-même n’est pas incrémental.

H‑1000 / 1 000 a historiquement produit `RUNNER_PROTOCOL_ERROR` avec code natif zéro. La charge du rejeu archivé correspond exactement à `11H/flottes/H-1000-1000-native.json`, SHA‑256 `2f98cf978d3241feb7e61f94bbbd2c3d681d8ac8176439105f2dd09009912978`. Le premier essai `376272b0-d7e4-4291-99a9-8e865ca2c749` échoue avant calcul sur la garde mémoire d’archivage, 2 951 476 556 octets demandés contre 2 312 544 256. Lorsque la garde passe, le rejeu `7cf066da-e7f5-4364-9940-08e46c421017` reproduit `RUNNER_PROTOCOL_ERROR` avec code natif zéro. Le rejeu natif isolé atteint d’abord le Job Object à 1 200 Mio, avec 1 258 283 008 octets engagés. Sous 1 536 Mio, le JSON sort en 128,51 s, code zéro, 45 577 354 octets et 1 260 134 400 octets d’engagement de pointe. Le lecteur de production décode ce fichier et isole le rejet dans `readNativeRecovery`, au rapprochement des stocks de pirogues et des transferts simultanés.

À J1,327840334, 1 000 transferts entraînent un écart de 1,106 × 10⁻¹² kg en soustrayant les agrégats avant et après, pour 1,076 × 10⁻¹² kg autorisé par ce contrôle. À J3,639201672, cette opération atteint 1,980 × 10⁻¹² kg. La correction somme les variations des comptes individuels pour les rapprocher des inscriptions de transfert. Avec le même ordre d’addition et la tolérance historique, l’écart maximal observé sur ce témoin devient 4,44 × 10⁻¹⁶ kg. Les validations du bilan global, de la quantité par transfert, des comptes par bénéficiaire, de la positivité et du calendrier sont conservées. Le blocage a été reproduit en aval de la collecte de stdout et du décodage, au niveau du contrôle d’inventaire du service. Preuves `11H1/restitution-h1000-mille*`, `11H1/h1000-1000-lecteur{,-rejeu}` et `11H1/h1000-1000-lecteur-rejeu/ecarts-{transferts,correction}.jsonl`.

Le lecteur recompilé accepte directement la sortie brute exacte H‑1000 / 1 000, avec résidus de masse maximal 1,87 × 10⁻¹¹ kg et local maximal 6,60 × 10⁻¹³ kg. Le même lecteur accepte aussi intégralement les 86 465 892 octets de l’archive H‑100 / 100 déjà qualifiée. Preuves `11H1/h1000-1000-lecteur-rejeu/diagnostic-corrige.json` et `11H1/livraison-h100/diagnostic-lecteur-final.json`.

Le rejeu HTTP complet H‑1000 / 1 000 après correction reste à faire. À l’heure de la présentation, le contrôle de la sortie brute a été privilégié et la démonstration dispose des archives intégralement vérifiées de H‑100 / 100, H‑250 / 100 et H‑1000 / 500.

## Interface, non-régression et limites

Le Canvas construit un index de cases spatiales pour le rendu visible et l’inspection, en conservant la géométrie scientifique. Les points de comparaison hérités sur H‑50 sont 3,94 s au chargement, 8,83 s pour un zoom et deux rafraîchissements et 83,5 Mo de tas JavaScript, consignés dans `11H/carte-H-50.log`. La campagne de clôture en Chrome headless Desktop avec charge native en parallèle mesure le passage H‑100 vers H‑50 jusqu’au Canvas prêt, le zoom suivi de deux rafraîchissements, l’inspection par identifiant et le tas JavaScript exposé par Chrome. Elle retrouve les deux archives et aucun débordement horizontal de page aux trois tailles. Les protocoles et la charge du poste diffèrent de 11H, donc les écarts de temps sont descriptifs.

| Desktop | Deux archives affichées, s | Carte H‑50 prête, s | Zoom suivi de deux rafraîchissements, s | Tas JS, Mo décimaux |
| --- | ---: | ---: | ---: | ---: |
| 1366 × 768 | 1,47 | 1,64 | 2,46 | 73,3 |
| 1920 × 1080 | 0,96 | 1,55 | 2,52 | 74,0 |
| 2560 × 1440 | 0,80 | 1,89 | 1,34 | 96,6 |

Les intervalles entre rafraîchissements sous 12 déplacements au clavier vont de 0,78 à 3,30 s sur cette passe. Cela signale une latence importante dans le protocole de charge utilisé. La mesure des FPS en interaction continue au premier plan, des sélections géographiques, du changement de date et de couche, et l’isolation du coût du dessin restent ouvertes. Preuves `11H1/desktop-comparateur-final.jsonl`, `11H1/comparateur-*.png`. Le comparateur expose la densité globale pondérée par l’aire, l’effort effectif, la CPUE, le stock, la capture, la diffusion et le quantum. Le transfert conservatif entre maillages de 11H est documenté et reproductible hors interface. L’affichage de cartes, d’erreurs et de bilans comparés par secteur sur une partition commune reste partiel. Les colonnes globales ne comparent pas des densités locales cellule à cellule.

Les suites de non-régression distinguent les résultats de cette livraison des preuves héritées. Le moteur passe **22/22 CTest** et le SIG **26/26**. La première suite runner a donné 54/76. Les écritures de `web/dist` et des journaux historiques ont rencontré `EPERM`, plusieurs tests dépendants n’ont pas démarré et deux scénarios graphe ont expiré sur ce passage. Les rejeux des tests Node du runner utilisent le Node qualifié, les contrats compilés de la session finale et un dossier isolé. Le rejeu Node/API/TCP ciblé passe **127/127**, dont campagne, intégration, hiérarchie, QSS3 et wrapper, après redirection des preuves HTTP. Vitest Guiers passe **49/49**, après un premier échec d’écriture du cache de configuration. Les preuves antérieures de racines multiprécision (270 racines, erreur relative max 1,82 × 10⁻¹²), C0190, C0134, QSS et enveloppe réflexive 8J sont conservées séparément. Le lanceur a aussi rejoué la sonde 11G native avec 108 km·h attendus et observés, ainsi que la sonde de ressources historiques, le paquet collectif, huit cartes et 24 archives de croissance. Journaux `11H1/ctest-moteur.log`, `11H1/ctest-runner.log`, `11H1/ctest-runner-cibles.log`, `11H1/sig.log`, `11H1/node-api-tcp-isole.log`, `11H1/vitest-guiers-cloture-rejeu.log` et `11H1/verification-cloture-finale.log`.

Les tests Node du runner en dossier neuf donnent **498/501** au premier passage. Les trois échecs correspondent à des fichiers de test absents de la copie : le registre des graphes, `topology-6d.json` et le CSV historique 7G. Après ajout de ces éléments, le rejeu ciblé passe **57/57** et couvre les trois échecs. Journaux `11H1/runner-node-isole{,-rejeu}.log`. Les résultats indiquent plusieurs passages et ne constituent pas un verdict global de CTest en une seule exécution.

Après la correction du rapprochement des transferts, la compilation finale passe et les tests ciblés campagne, écologie et catalogue passent **12/12**, dont les tests TCP et l’annulation. Journal `11H1/node-api-transferts-final.log`.

Recette Windows Chrome Desktop seulement, dimensions 1366 × 768, 1920 × 1080 et 2560 × 1440. Les changements internes de taille des deux fichiers `guiers-11b.spec.ts` et `guiers-11h.spec.ts` ont été contrôlés. Le premier lancement Playwright s’est heurté à `EPERM` sur le dossier de résultats historiques. Les passages en sortie isolée ont ensuite montré les refus du sémaphore et de mémoire libre sous charge. La suite des deux fichiers donne 8/12 au premier passage complet, avec quatre refus `MEMORY_LIMIT`. Le rejeu après redémarrage donne 6/6 et couvre les quatre cas à reprendre. Les douze scénarios sélectionnés sont donc validés sur l’ensemble des passages. Ils couvrent carte, clavier, projection, plein écran, changement de résolution, comparateur, ports, réserve historique, couches, export et parité des résultats. Les nouvelles réserves géographiques et l’export d’instantané portable restent hors du domaine Desktop qualifié. Captures, contextes et traces dans `11H1/playwright-bureau-rejeu`, `11H1/playwright-bureau-seul` et `11H1/playwright-bureau-final-rejeu`. Aucune qualification mobile ni tablette n’a été menée.

### Lecture des limites

| Nature | Élément établi | Domaine ou preuve |
| --- | --- | --- |
| Sécurité configurable | RAM libre, Job Object, réponse, délai, concurrence, annulation | Les gardes du poste protègent les autres processus. Les diagnostics citent la ressource et les quantités |
| Plafond historique | 5/20 M de sacs et 180 s pour H‑100 / 100 | J7 effectivement atteint avec 64,02 M de sacs. Le plafond de connexion H‑50 a aussi été réduit par dimensionnement |
| Domaine expérimental | H‑100 / 100 et H‑250 / 100–306 sur J7. H‑50 logistique isolée sur J1 | Charge et empreinte par mesure. Aucune extrapolation automatique à un autre effectif ou horizon |
| Limitation technique démontrée | H‑100 / 1 000, octets de configuration native. EPERM sous verrou Windows reproduit | 36 887 675 demandés contre 33 554 432. Renommage refusé avec handle, réussi après libération |
| Limitation numérique | Convergence du linéaire pour le filet sans diffusion, mélange uniforme, et convergence du solveur de référence | Bac analytique, registres d’agrégation et comparaison de pas |

## Matrice de traçabilité 11H.1

| Témoin | Statut | Résultat ou preuve déterminante |
| --- | --- | --- |
| H1‑01 | Qualifié | Même charge. Points d’arrêt à 5 M et 20 M, comparaison au délai historique `h1-01-original-180s.log` |
| H1‑02 | Qualifié | J7, sortie originale oracle et archive finale identiques scientifiquement. `h1-02-original.*`, `livraison-h100` |
| H1‑03 | Qualifié pour l’exécution | H‑100 / 200 et / 306 terminent à J7, chronologie, efforts, inventaires et positivité vérifiés. `h100-natif-{200,306}/science.json` |
| H1‑04 | Partiellement qualifié | H‑100 / 500 jusqu’à J1,438065 sous 2 Gio, interruption liée à la marge du poste. H‑100 / 1 000 bloqué à l’encodage après palier de collecte. `h100-natif-500*`, `h100-mille` |
| H1‑05 | Qualifié | H‑50 sans mécanisme actif, J1 et stock invariant. `h1-h50-sans-croissance` |
| H1‑06 | Qualifié | H‑50 croissance isolée à 2 048 Mio puis à 1 536 Mio avec parité analytique. `h1-h50-2048`, `h1-h50-optimise-1536` |
| H1‑07 | Partiellement qualifié | Étape de réservation et coût principal établis. Ventilation fine des allocations temporaires ouverte. Mêmes dossiers et `h1-h50-1536` |
| H1‑08 | Partiellement qualifié | Sacs, transitions et messages totaux et phases de progression. Répartition par population et famille absente. `bilans-et-parite.jsonl`, `h1-02-instrumente` |
| H1‑09 | Partiellement qualifié | Distributions géométriques et de `λ`, `τ`, `βL/A`. Part causale des événements non mesurée. `etudes-budget/H-*.json` |
| H1‑10 | Partiellement qualifié | Quatre seuils, conservation initiale et registre de groupes. Polygones d’agrégation et qualification réglementaire ouverts. `aggregation-*.json` |
| H1‑11 | Partiellement qualifié | Comparaison dynamique H‑100 jusqu’à J0,75. Seuil 0,01 m² dans le critère de densité, seuil 100 m² exécuté et non qualifié sur ce critère. `agregation-dynamique/comparaison.jsonl` |
| H1‑12 | Qualifié | H‑250 / 100 sur 17 dates, oracle indépendant convergé. `h1-h250-100-oracle-fin.log` |
| H1‑13 | Qualifié | H‑250 / 200 et / 306 sur 17 dates, oracle convergé. Journaux `h1-h250-{200,306}-oracle-*` |
| H1‑14 | Qualifié | H‑100 / 100, `h = 0,00125 j`. `h1-14-h100-100-oracle-fin.log` |
| H1‑15 | Qualifié | Formule exponentielle, sept mailles, aucune croissance ni diffusion. `etudes-budget/synthetique.jsonl` |
| H1‑16 | Partiellement qualifié | Convergence linéaire de la capture vers zéro dans le carré isolé, comparaison exploratoire sur le lac |
| H1‑17 | Partiellement qualifié | 50 et 100 m testés jusqu’à 6,25 m. Lac hétérogène, noyaux et bords ouverts |
| H1‑18 | Non exécuté | Géométrie de réserve indépendante du référentiel. Témoin métrique de 2 km décrit ci-dessus |
| H1‑19 | Non exécuté | Projection exacte de cette réserve et fractions humides sur les quatre mailles |
| H1‑20 | Non exécuté | Sous-portions et conservation d’un inventaire par filet. Référence analytique 33,6 km·h |
| H1‑21 | Non exécuté | Superpositions géographiques du même témoin et minimum par sous-portion |
| H1‑22 | Partiellement qualifié | Intervention de pression cellulaire et causalité natives testées. Intervention géographique ouverte. `verification-cloture.log`, `snapshot-native-h250-rejeu.log` |
| H1‑23 | Partiellement qualifié | H‑500 / 100 exécuté à J14, pêche concentrée sur la première semaine. J365 croissance seule hérité |
| H1‑24 | Partiellement qualifié | H‑250 / 100 exécuté à J14, pêche concentrée sur la première semaine |
| H1‑25 | Partiellement qualifié | H‑100 J7 qualifié à 100 pirogues. Campagnes sur horizon prolongé à qualifier |
| H1‑26 | Non exécuté | Hypothèses Viablab avec hétérogénéité, diffusion et pêche. Référence croissance J1 dans `11H/ecologie.log` |
| H1‑27 | Partiellement qualifié | `EPERM` reproductible sous verrou et récupération après libération. Cause du cas atelier et correction robuste ouvertes. `eperm-isole/preuve.jsonl` |
| H1‑28 | Non exécuté | Paquet local technique, inventaire du contenu et exclusion par défaut des notes privées |
| H1‑29 | Non exécuté | Import inter-catalogues, continuité et rejets de paquet incompatible ou corrompu |
| H1‑30 | Partiellement qualifié | H‑500 / 100, reprise exacte J0,75–J7 avec 100 filets immergés et pression modifiée. Autres phases ouvertes |
| H1‑31 | Partiellement qualifié | H‑250 / 1, J0,75 après intervention jusqu’à J7, égalité exacte. H‑250 / 100 et autres phases ouvertes |
| H1‑32 | Non exécuté | H‑100 / 100. Même charge que H1‑02, points en navigation, immersion puis après relève |
| H1‑33 | Qualifié pour le diagnostic et la correction | Reproduction exacte. Écart d’arrondi isolé dans le rapprochement des 1 000 transferts simultanés, tolérance conservée |
| H1‑34 | Partiellement qualifié | H‑1000 / 500 et H‑100 / 100 terminées et archivées, objets séparés |
| H1‑35 | Partiellement qualifié | Index et rendu Canvas exercés. Profilage de toutes les interactions restant. `playwright-bureau-*` |
| H1‑36 | Partiellement qualifié | Tableau comparatif par archive, indicateurs globaux et paramètres. Comparaison spatiale sur partition commune incomplète |
| H1‑37 | Partiellement qualifié | CTest moteur, SIG, oracles et parité. Inventaire détaillé des suites ci-dessus |
| H1‑38 | Qualifié dans le périmètre testé | Port confirmé, port candidat, stockage local, collecte, réserve historique et export. Suite initiale et rejeu, catalogue de travail préservé |
| H1‑39 | Partiellement qualifié | Trois tailles Desktop et douze scénarios sélectionnés validés après rejeu. Parcours de réserves géographiques et de paquet portable non disponibles |
| H1‑40 | Qualifié | Lancement persistant, archive H‑100 / 100, contrôle d’efforts et de bilans, reprise native H‑250 / 1 |

## Démonstration et état du service

Depuis le catalogue de résolutions, sélectionner H‑100 et ouvrir le comparateur. Les archives H‑100 et H‑250 à 100 pirogues utilisent sept jours, trois cycles, le même effort et les mêmes paramètres de comparaison. Sur la carte, les contrôles permettent de zoomer, d’inspecter une population et de passer en plein écran. Le scénario d’atelier historique reste accessible à la même origine afin de préserver le stockage local des ports. La reprise H‑250 de ce rapport a été contrôlée depuis un nouveau processus natif.

- [Comparateur H‑100 et H‑250](http://127.0.0.1:4420/guiers-natif?resolution=H-100&comparaison=c4713bfe-82d7-4520-8f53-4300c315e146,56a29995-60ea-4eac-be96-148a678caf9f#comparaison) sur le frontend, port 4420.
- [Vérification de disponibilité](http://127.0.0.1:4421/api/v1/health) et [manifeste H‑100](http://127.0.0.1:4421/api/v2/guiers-experiments/runs/c4713bfe-82d7-4520-8f53-4300c315e146) sur l’API, port 4421.
- Archives en local dans `D:\these\irritator\.guiers-experiments`. Le témoin H‑100 est `c4713bfe-82d7-4520-8f53-4300c315e146` et le témoin H‑250 de référence `56a29995-60ea-4eac-be96-148a678caf9f`.
- Vérification `11H1/verification-cloture.log`. Démarrage et préparation de l’atelier `11H1/redemarrage-cloture.log`. Chaque session contient les journaux `api.log`, `api.stderr`, `web.log`, `web.stderr`, `compilation-api.log`, `compilation-web.log` et la campagne témoin.
- Session active `11h-1-20261207-194728-20896795`, journaux `11H1/sessions/20261207-194732-4420-24808/`. L’API corrigée et le frontend reconstruits répondent sur 4421 et 4420. Le lanceur a exécuté et archivé H‑250 / 100 sous `bf15ef6d-9fc0-45c9-b838-1860230b1d2f` avec 14 400 km·h et un résidu de 2,60 × 10⁻¹⁰ kg. Le comparateur H‑100 a été rouvert après ce redémarrage. Preuve `11H1/lancement-cloture-final.log`.
- Lors du démarrage précédent, le vérificateur a quitté trop tôt à cause d’un délai d’attente absent du processus parent. La campagne `30274d09-f07c-4032-baec-5dc6977ecb8c` était terminée et intègre au contrôle suivant. Le vérificateur utilise désormais le délai du manifeste et le lanceur passe le paramètre `comparaison` attendu par la page. Le point d’accès `verify` a relu 112 objets de l’archive H‑100 et 509 de l’archive H‑1000 / 500, avec retour des 17 dates par `/dates`. Preuve `11H1/integrite-archives-cloture.json`.

```powershell
Set-Location D:\these\irritator
./scripts/guiers/atelier-11h-1.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-11h-1.ps1 -Arreter -PortWeb 4420
./scripts/guiers/atelier-11h-1.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Pour lever les réserves du verdict, compléter les profils d’activité par population et la comparaison dynamique de l’agrégation, puis qualifier la projection géographique et les portions réglementaires sur le témoin synthétique. Les prolongements annuels et le paquet d’instantané inter-catalogues requièrent leurs propres témoins. Les refus de ressources et les résultats numériques conservés donnent les cas de départ. Aucun travail 11H.2 n’est engagé par cette clôture.
