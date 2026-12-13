# Qualification finale de l’atelier de Mbane

Le kit livre **36 scénarios** et **250 fichiers**. Le manifeste fixe leurs tailles et leurs empreintes SHA-256. Le commit de référence du logiciel livré est `5b08b19a7ea5ec600a2fc3039fac24553db60a49` sur `atelier01`. Le banc initial du correctif 05 était associé au commit `09ae69328531251b45de8244ba278a21c5f5311f`. Les fichiers P10 et P11 sont distribués dans le ZIP. Sur un autre poste, extraire ces fichiers avec le reste du kit pour alimenter la bibliothèque locale.

Les **31 rejeux historiques** ont reproduit les séries ou les observations des versions initiales. Parmi les versions livrées, **36 scénarios sur 36** disposent d’un rejeu validé. Le résultat se répartit entre **18 versions initiales conservées** et **18 versions récurrentes sur 18**. Les preuves historiques sont dans `04_PREUVES_QUALIFICATION/CONTROLES_SCIENTIFIQUES/rejeux.json` et les preuves récurrentes dans `04_PREUVES_QUALIFICATION/RECURRENCE/rejeux.json`. Les preuves sont associées aux scénarios concernés dans le manifeste.

Les qualifications restent partielles pour I01 et I03. I01 et I02 ont aussi été importés et rejoués avec un catalogue serveur vide. I01 conserve la session quand on passe par **Revenus**. Le tableau y requiert un résultat de campagne. I03 utilise une campagne de remplacement, car la modification interactive d’une réserve géométrique est bloquée par le protocole. Le témoin localisé à diffusion 0,05 km²/j est refusé par le contrôle de domaine numérique. Les documents et la bibliothèque contiennent la variante admissible à 0,005 km²/j.

## Fonctionnalités et parcours

| Onglet | Témoins et contrôles |
| --- | --- |
| Le lac | L01–L05, deux grilles, trois distributions, cinq pas, lecture de la cellule et retour au lac |
| Activités de pêche | P01–P11, calendrier, pirogues superposées, pose, relève, retrait, attente, navigation, débarquement et carte seule |
| Réserves | R00–R08, pression résiduelle, interdiction stricte, dates, contournement et immobilisation |
| Ports | T01–T02, raccordement expérimental, usages et repositionnement |
| Revenus | E01–E03, comptes par pirogue, pêcheur et flotte, valorisation du débarquement |
| Simulation interactive | I01–I03, pause, lecture passée, suspension de cycles futurs, reprise et secours en campagne |
| Scénarios enregistrés | S01–S03, sauvegarde IndexedDB, duplication et import/export natif |

## Configuration et observations

Le témoin commun utilise 100 000 kg, 800 kg/km², 0,1 j⁻¹, 0,05 km²/j et un quantum de 0,001 kg/km². La graine est 42. La grille principale est H-1000. H-500 est réservée à la comparaison L05 et au témoin de sensibilité du correctif 05. L’horizon principal est de 30 jours et le pas de restitution d’un jour. La série technique vérifie les pas 1, 3, 7, 15 et 30 avec l’observation finale. Les opérations natives gardent leurs heures indépendamment des observations.

Les pirogues disposent d’un filet de 2 km, maille de 50 mm, naviguent à 6 km/h, partent à H6 puis toutes les 48 h, avec une immersion de 24 h et une relève à 12 h. La maille figure dans l’équipement. La dynamique emploie la capturabilité de 0,05 km/j. Les cinq jours de P04–P06, R00–R05, R07–R08 et T01–T02 isolent deux séances et permettent un rejeu court. Deux sessions interactives ont un horizon de sept jours. Hypothèses économiques de base de 1 500 FCFA/kg et 1 000 FCFA par sortie native.

## Résultats scientifiques

L01 suit la solution homogène `B(t)=K/[1+(K/B0−1)e^(−rt)]`, avec K=176 097,77 kg. À J30, l’écart vaut 0,0016 kg sur H-1000 et -0,0543 kg sur H-500. L02 reconstruit son empreinte avec la graine 42. L03 garde à zéro les cellules extérieures. L04 atteint 2 081,89 kg à l’extérieur à J30. Le résidu maximal des bilans contrôlés est 1.62e-09 kg.

P02 et P03 réalisent chacun 150 séances et 7 200 km·h d’effort nominal. Les captures respectives sont 4 212,25 kg et 6 307,52 kg. Le tableau de concentration indique aussi les biomasses de A et B à quatre dates, les distances et les marges. P04 et P05 parcourent 77,71 et 233,12 km, avec six sorties natives comptabilisées et 6 000 FCFA dans les deux cas. P06 garde vingt pirogues et quarante cycles. Pour sa programmation récurrente, proximité et choix aléatoire admissible donnent 2 236,58 et 5 743,72 km dans l’aperçu.

### Décision à J14

Le groupe passe de 39,23 à 25,80 kg par séance entre le premier et le septième départ groupé. Les biomasses de A et B, la biomasse totale, les trajets, les opérations et les stocks concordent jusqu’à J14 aux tolérances du contrôle. Les pirogues sont revenues et les filets sont retirés à J14. Les cycles comparables sont verrouillés. Le découpage des zones est détaillé dans les GeoJSON et les notes d’interprétation. À J30, L01 sans pêche atteint 169 669,52 kg de biomasse libre et D01 167 354,80 kg. La figure C08 compare les trajectoires du lac sur la même échelle.

| Expérience | Biomasse A J14 → J30 (kg) | Biomasse B J14 → J30 (kg) | Capture après J14 (kg) | Pirogues actives après J14 | Séances après J14 | Marge (FCFA) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| D01 | 895,15 → 981,17 | 3 365,68 → 3 843,32 | 2 172,27 | 10 | 80 | 5 868 369 |
| D02 | 895,15 → 1 329,34 | 3 365,68 → 3 844,24 | 1 450,86 | 5 | 40 | 4 906 256 |
| D03 | 895,15 → 1 329,08 | 3 365,68 → 3 070,78 | 3 571,30 | 10 | 80 | 7 966 916 |

Voir `03_RESULTATS/COMPARAISON_DECISIONS.csv` pour les captures cumulées, les quantités déposées, les distances, l’effort et les coûts. `DECISIONS_PIROGUES.csv` donne les comptes de la période successive par pirogue.

### Réserves et revenus

R00–R05 conservent le même périmètre. Les coefficients 25, 50, 75 et 100 % modulent les 960 km·h nominaux dans le périmètre et conservent l’effort hors réserve. R01 interdit les poses incompatibles. Dans cette configuration à placements explicites, le bilan garde 10 pirogues sur vingt. Le témoin complémentaire du correctif 05 laisse le choix des destinations et relève 19 affectations alternatives avec vingt pirogues opérationnelles. La non-régression 02F vérifie séparément le témoin à coefficient nul et contributions nominales maintenues. R06 rejoue une fermeture J7–J21 et un témoin distinct de fermeture après la pose avec filet et stock conservés. Dans R07, les ports sont tirés entre X1 et X2. Les quatre pirogues réalisent les huit séances et P002 emprunte un détour. La distance de flotte passe de 134,51 à 197,88 km. R08 conserve les vingt identités, dont trois au port, avec zéro sortie, distance, débarquement et coût pour ces trois comptes. Le témoin entièrement immobilisé conserve ses vingt identités.

T02 vérifie deux repositionnements de 42,01 km. Les deux pirogues repartent du port du dernier débarquement puis rejoignent le port d’embarquement imposé pour la deuxième séance.

Les trois variantes E partagent le même résultat natif et les mêmes 46,25 kg débarqués. Le prix est de 2 300 FCFA/kg dans E02 et le coût par sortie de 2 500 FCFA dans E03. Une séance de trois sorties doit débarquer 5 kg à 1 500 FCFA/kg pour couvrir ce dernier coût. Les preuves fournissent les écritures dérivées des départs et transferts natifs.

## Contrôles géographiques

GEOS 3.14.1-CAPI-1.20.5 et PROJ en EPSG:32628 ont contrôlé 165,988 traversées dans les résultats de campagne et leurs variantes de restitution, 176 arêtes distinctes et 1,071 poses. Les vérifications portent sur la couverture HydroLAKES, le chaînage des itinéraires, la distance déduite de la vitesse et des durées et les interdictions aux dates traversées. Les tests de terrain restent à réaliser.

## Recette navigateur

- playwright-confirme.json · 10 réussites, 1 échecs et 0 exclus.
- playwright-finale.json · 4 réussites, 5 échecs et 0 exclus.
- playwright-livraison.json · 0 réussites, 1 échecs et 0 exclus.
- playwright-ports-revenus.json · 1 réussites, 0 échecs et 0 exclus.
- playwright-reprise.json · 4 réussites, 1 échecs et 0 exclus.
- playwright-version-livree.json · 19 réussites, 0 échecs et 0 exclus.
- playwright-z-final.json · 19 réussites, 0 échecs et 0 exclus.

Les premières tentatives sont conservées comme preuves des écarts de recette. Le refus Windows de 4 831 838 208 octets demandés pour 3 181 211 648 disponibles s’est produit avec une session de test ouverte. Les parcours ont été repris après sa clôture. Les trois dimensions de projection sont 1366 × 768, 1920 × 1080 et 2560 × 1440.

## Ressources et limites

Les valeurs par scénario sont dans `SYNTHESE_SCENARIOS.csv`. Dans les mesures initiales, L01 prend 1,30 s, P01 0,91 s, une décision D jusqu’à 2,05 s côté HTTP et L05 4,94 s. Les gros fichiers D et P sont préenregistrés. Le correctif 05 fournit le cas des mêmes itinéraires avec une capture inférieure de 26,64 % en H-500. La convergence générale reste à qualifier à partir de situations variées.

## Services et reproduction

- [Bibliothèque de l’atelier](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=atelier) · port 4420.
- [Disponibilité API](http://127.0.0.1:4421/api/v1/health) et [identité du moteur](http://127.0.0.1:4421/api/v2/guiers-atelier/status) · port 4421.
- Runner SHA-256 `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d`, protocole 1 et versions de requête 1, 2 et 3. Le runner du correctif 05 a été réutilisé.
- Frontend Next.js et API Fastify compilés dans `D:\these\irritator\build-atelier-mbane\sessions\20261208-102209-4420-21404`. Journaux `web.log`, `api.log`, `compilation-web.log`, `compilation-api.log` et `campagne-temoin.json`. Les deux témoins natifs de cette session portent les identifiants `5fcceaec-4b9a-4c96-9d68-b02ddaab07f7` et `df350964-3045-4743-9e48-15e6432a32ad`.

```powershell
Set-Location 'D:/these/irritator'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
./build-guiers-tools/node.exe scripts/guiers/rejouer-atelier-mbane.mjs http://127.0.0.1:4421 KIT_ATELIER_MBANE/01_SCENARIOS build-atelier-mbane/finale
```

L’archive contient les réponses et les configurations initiales. Les scripts de génération, d’indexation, de rejeu, d’analyse graphique et de contrôle géographique se trouvent dans `scripts/guiers`. Pour reproduire le banc sur un autre poste, copier les fichiers `*-entree.json` des preuves scientifiques dans le sous-dossier `preuves` du dossier passé au vérificateur. La version H-500 livrée est dans `04_PREUVES_QUALIFICATION/CONTROLES_GEOGRAPHIQUES/H-500`. Les anciennes campagnes restent accessibles avec leurs identifiants historiques.

## Programmation récurrente des activités de pêche

Le calendrier répétitif est proposé par défaut dans les nouveaux scénarios d’atelier. La dernière séance enregistrée sert de modèle aux séances générées. Les séances précédentes forment un préfixe explicite. Le planificateur vérifie chaque séance avec les heures d’immersion et de relève, les itinéraires, les restrictions et la position laissée par les opérations précédentes. Le mode repos utilise l’heure de débarquement obtenue pour calculer le départ suivant. Une séance qui n’a pas pu partir peut être annulée ou faire l’objet d’une tentative de report avant le prochain créneau. En mode repos, une séance annulée est suivie d’une tentative le lendemain si l’horizon le permet.

Les programmations hebdomadaires utilisent la semaine civile en UTC. L’exemple de référence répartit les départs toutes les 42 heures et présente ses quatre créneaux modifiables. La stabilité des placements admissibles est le réglage par défaut. Les affectations individuelles et verrouillées, les programmes à dates explicites et les résultats archivés sont conservés. Le recalcul de l’horizon s’applique au programme courant.

### Qualification de la génération et de l’exécution

| Cas | Contrôle du programme | Exécution native |
| --- | --- | --- |
| REC01 | Deux séances fixes sur 100 jours | 2 filets simulés |
| REC02 | Quatre départs théoriques sur 7 jours, trois complets, dernier créneau annulé | 3 filets simulés, dernière séance à J4,25 |
| REC03 | Dix pirogues, 15 départs chacune sur 30 jours | 150 filets simulés |
| REC04 | Dix pirogues, 50 départs chacune sur 100 jours | 500 filets simulés, dernier départ à J98,25 |
| REC05 | 17 créneaux hebdomadaires avant J30 par pirogue, 16 complets | 160 filets simulés, dernier départ à J27,25 |
| REC06 | Chaque nouveau départ suit le débarquement réel de 24 heures | 3 filets simulés |
| REC07 | Départs avant et après la réserve temporaire, annulations pendant la fermeture | 4 filets simulés |
| REC08 | Port alternatif admissible lors d’une fermeture nautique | 3 filets simulés |
| REC09 | 3, 15 et 50 séances complètes à J7, J30 et J100. Préfixes identiques | Exécution J100, 50 filets simulés |
| REC10 | Deux programmes individuels conservés dont un verrouillé, une troisième pirogue récurrente | 5 filets simulés |
| REC11 | Séance en cours à J1 | Pose et relève exécutées, filet encore immergé à l’horizon |
| REC12 | Export JSON, réimportation et empreinte de programme identique | Deux exécutions vérifiées |
| REC13 | Vingt pirogues, 50 départs chacune sur 100 jours | 1 000 filets, 3 000 événements de pêche. Résidu maximal de biomasse inférieur à 4,1 × 10⁻¹⁰ kg |
| REC14 | Six séances introduites dans le programme initial | Session interactive avancée à J7 après suspension de départs futurs. Capture acquise à J2 conservée |

Les comparaisons de réserves R00 à R06 utilisent un calendrier récurrent. P02 et P03 comparent chacun 150 séances, et P06 retient 40 séances sur ses créneaux de cinq jours. D01 à D03 conservent les sept séances initiales et appliquent leurs décisions à J14. Le contrôle des événements simultanés utilise l’identifiant de pirogue et l’opération pour comparer les trajectoires. Les trois nouveaux scénarios sont P07, P08 et P09 dans **Scénarios enregistrés**.

### Ressources, garde-fous et domaine qualifié

| Essai | Filets natifs | Événements de pêche | Entrée native (octets) | Réponse HTTP (octets) | Pas QSS physiques | Durée HTTP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| REC03 | 150 | 450 | 880 286 | 18 961 715 | 360 394 | 2,58 à 3,34 s |
| REC04 | 500 | 1 500 | 2 701 937 | 68 088 641 | 847 323 | 13,24 à 27,90 s |
| REC05 | 160 | 480 | 932 136 | 20 091 982 | 359 295 | 2,68 à 3,53 s |
| REC13 | 1 000 | 3 000 | 5 306 548 | 116 540 960 | 870 957 | 35,88 à 88,82 s |

- **Limites historiques corrigées.** Une importation de résolution peut désormais recevoir les documents produits par le budget d’aperçu, plafonné à 67 108 864 octets dans le profil atelier. La limite de 4 194 304 octets reste celle des demandes ordinaires. Pour les campagnes récurrentes, le registre économique regroupe les segments natifs contigus d’une même branche parcourue à vitesse constante. Les opérations scientifiques et les trajectoires détaillées restent disponibles. La garde de 65 000 écritures du registre s’applique encore aux écritures réellement produites.
- **Garde-fous configurables.** REC13 utilise 1 000 des 4 000 instances natives de filet et 3 000 des 12 000 opérations autorisées dans le profil atelier. Le calcul a demandé 5 306 548 octets à l’entrée sur 33 554 432 disponibles et 116 540 960 octets en réponse HTTP sur 167 772 160. La restitution HTTP au-delà de son plafond utilise le parcours d’archive existant. Les limites de recherche interrompent une génération récurrente avec le nombre de ressources demandées et disponibles.
- **Mémoire.** Lors du premier banc REC13, l’API a échantillonné 805 515 264 octets résidents après sérialisation. Le plus haut pic de mémoire résidente échantillonné pour le runner durant ce banc est de 292 151 296 octets, pour une limite de processus de 1 610 612 736 octets. Une exécution concurrente a demandé 4 177 526 784 octets de réservations et marge alors que 4 103 487 488 octets étaient libres. Le même cas a réussi en isolant les calculs. Après le second REC13, le démarrage de REC14 a demandé 2 550 136 832 octets alors que 2 464 792 576 étaient libres. REC14 a réussi lors d’une reprise isolée.
- **Domaine expérimental.** Les témoins ci-dessus portent sur H-1000, le modèle écologique de l’atelier, jusqu’à 100 jours et 20 pirogues, avec des immersions et des trajets explicités dans les configurations. Une incompatibilité d’itinéraire, un chevauchement ou un départ trop proche de l’horizon produit un diagnostic physique distinct. Le mode repos accepte les quotas par zone. Les quotas exprimés en nombre de cycles exigent un calendrier dont le nombre de départs est calculable avant la planification.
- **Limites techniques et numériques.** Au-delà du domaine mesuré, la capacité maximale du moteur et du poste reste à qualifier. Les pas QSS et le résidu de conservation documentent la résolution utilisée. La convergence à 100 jours reste à étudier.

Les entrées de reproduction, mesures et identifiants natifs sont dans `04_PREUVES_QUALIFICATION/RECURRENCE` du kit. `scripts/guiers/qualifier-atelier-mbane.mjs` rejoue les cas `REC` et `scripts/guiers/integrer-recurrence-mbane.py` actualise l’index, les preuves et le ZIP.

Le programme témoin de report a pu quitter le port à J7, à la réouverture de la réserve. Un intervalle de 0,1 h sur 100 jours a demandé 23 940 cycles pour 12 000 disponibles. L’API a renvoyé un refus de budget avant toute exécution. Ces deux entrées figurent dans les preuves.

## Observation cartographique

Les panneaux se replient individuellement et les commandes collectives agissent sur les panneaux de l’onglet. Le mode **Carte uniquement** réutilise la carte, le lecteur et leurs sélections. Il laisse visibles la légende, les couches, la projection, un résumé des indicateurs et l’accès aux diagnostics. Les préférences ergonomiques sont enregistrées localement par origine et le retour aux panneaux restaure leur disposition précédente. La fin d’une campagne réussie amène la carte et le lecteur au premier plan. L’option de passage automatique à la carte s’applique aux campagnes réussies.

Les cas ERGO01 à ERGO18 sont couverts par la recette Chromium de l’atelier, ainsi que le changement d’horizon et l’export suivi d’un import dans le navigateur. La projection et la lecture simultanée de la carte ont été vérifiées en 1366 × 768, 1920 × 1080 et 2560 × 1440. Le contrôle inclut le clavier, le retour de plein écran et la conservation du zoom et du temps de lecture. Les bascules pendant la lecture et la pause n’ont produit aucune requête native de campagne supplémentaire. Les huit captures P13 à P20 sont dans `02_CAPTURES/02_ACTIVITES_DE_PECHE`.

P06 à P09 ont été rejoués depuis le kit actualisé. Le rejeu a retrouvé pour chacun l’empreinte du programme, les séries de biomasse et les transferts natifs archivés. Le contrôle géographique GEOS et PROJ a vérifié 27 campagnes ou résultats de campagne réutilisés, sur 176 arêtes nautiques distinctes.

## Grandes flottes dans les scénarios enregistrés

| Scénario | Pirogues | Horizon | Intervalle | Séances retenues | Dernier départ |
| --- | ---: | ---: | ---: | ---: | ---: |
| P10 · Vingt pirogues pendant cent jours | 20 | 100 j | 48 h | 1 000 | J98,25 |
| P11 · Quarante pirogues pendant 120 jours | 40 | 120 j | 120 h | 960 | J115,25 |

P10 reprend le résultat natif de REC13. Le rejeu depuis le fichier livré a confirmé l’empreinte du programme natif, l’état initial, les séries de biomasse et les transferts natifs. Rejeu `3ce55777-d1c4-4b7b-a2f5-6359e52dbac1`, calcul d’origine `271e43ad-9809-4f61-9e8c-20b33a6bb222`.

P11 utilise H-1000 et un pas d’observation nominal de trois jours. Ses 960 filets natifs produisent 2 880 événements de pêche et 1 002 889 pas QSS physiques. Le premier calcul natif de P11 a atteint J120. Son bilan économique a rencontré le plafond historique de 100 jours emprunté à l’ancien parcours de mobilité. L’évaluation économique est désormais limitée à l’horizon déclaré par la trace physique et par le budget des écritures. La configuration et le diagnostic d’origine accompagnent le rejeu de la même expérience.

Le calcul qualifié de P11 a envoyé 5 097 187 octets au runner et produit 94 015 597 octets en HTTP en 31,10 s. L’API occupait 629 809 152 octets résidents après sérialisation. Le résidu maximal de conservation est de 3,64 × 10⁻¹⁰ kg et l’effort nominal de 46 080 km·h. Le contrôle a couvert les débarquements et le bilan économique jusqu’à J120. Le rejeu de P11 depuis le kit a reproduit les séries et les transferts natifs. Son pic de mémoire résidente du runner échantillonné est de 260 935 680 octets.

La recette Chromium a ouvert et réimporté P10 et P11 avec leurs résultats et vérifié les comptes des 40 pirogues à J120. Les 34 scénarios précédents avaient été importés lors du contrôle de la bibliothèque avant ces deux ajouts. L’audit géographique final couvre 29 campagnes ou résultats réutilisés et 176 arêtes distinctes. Les sept tests Chromium du correctif et les quatorze tests API du banc sont réunis dans les preuves.

La vérification finale a comparé les empreintes des 36 fichiers servis par la bibliothèque aux empreintes du kit. Chromium a affiché les 36 entrées dans les sept familles en 1366 × 768, 1920 × 1080, 2560 × 1440.
