# Atelier à Mbane · Correctif 04 · Configuration assistée

Branche `atelier01`, base `6949874c` (correctif 03). La démonstration ouvre une campagne de trois pirogues et deux cycles par pirogue. La relève de P002 au cycle C002 est demandée 1 h après la pose. Le calendrier indique le conflit, ouvre le cycle concerné et propose des modifications vérifiées. [Démonstration](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=04)

## Cause reproduite

Sur le correctif 03, le scénario reproduit renvoie HTTP 422, `INVALID_FISHING_PLAN · P002 · C002`, avec le message générique de la sortie `N004-O2`. Dans cette reproduction, C002 est le quatrième cycle planifié et utilise le placement G1. Le trajet G1 représente 11,209 km dans chaque sens depuis X1. À 6 km/h, la pirogue doit finir le retour de pose, puis effectuer l’aller de la relève. La fenêtre nécessaire est de 3,73634 h après la pose, soit 2,73634 h de plus que l’heure demandée. Le correctif restitue le départ requis, la disponibilité réelle et la date de l’opération. L’action de report propose 3,73639 h après la pose, valeur arrondie à la seconde supérieure et revalidée. [Reproduction sur 03](build-atelier-mbane/correctif-04/reproduction-03.json) · [Diagnostic sur 04](build-atelier-mbane/correctif-04/scenarios/04-T11-individuel.json)

## Modifications

| Volet | Comportement |
| --- | --- |
| 04A · Paramètres | Les champs du modèle collectif contrôlent les comptes, l’équipement, les longueurs, le calendrier des départs et les relèves. Les relèves doivent être strictement croissantes et comprises entre pose et retrait. Les comptes d’équipement et de cycles indiquent le volume demandé et le budget disponible. Les erreurs du programme individuel sont rattachées au cycle concerné. |
| 04B · Horaires réels | Le parcours de campagne complète appelle le même planificateur que l’exécution native. Il calcule les horaires pour chaque trajet, avec la disponibilité antérieure, le réembarquement, le trajet aller et le retour. Les ports, cheminements et restrictions nautiques restent ceux de la campagne. Le mode interactif garde la possibilité de poursuivre une séance sur un horizon étendu. |
| 04C · Diagnostics | Le détail indique la pirogue, le cycle, le filet, le placement et l’opération lorsqu’ils sont définis. Les conflits d’horaire donnent les valeurs demandées, calculées et leur écart. La réponse conserve les motifs des placements examinés, y compris les conflits de réserve et les longueurs incompatibles. |
| 04D · Corrections | Le serveur essaie les changements applicables et vérifie chaque proposition par un aperçu complet, avec le même modèle écologique et les mêmes réglages nautiques. Les changements proposés portent sur les heures de relève, les départs, l’immersion, l’horizon, les placements ou le mode d’attente. La suppression d’une relève et les autres changements nécessitent une action explicite. Appliquer relance l’aperçu. L’exécution native exige une action distincte. |
| 04E · Calendrier | La frise collective visualise la navigation, les retours, l’immersion, les opérations, le repos ou l’attente et les chevauchements. La lecture individuelle détaille les heures UTC et les distances par trajet. Chaque diagnostic ouvre directement la pirogue et le cycle concernés. |
| 04F · Édition | Le modèle collectif sert à la génération. Les éditions individuelles et les programmes verrouillés sont conservés lors de la régénération. Les quotas de zones comptent les pirogues actives. Les quotas de destinations comptent les cycles actifs affectés automatiquement, hors affectations de zone et placements explicites. |

Le format d’export de campagne reste en version 1. Les scénarios locaux peuvent également mémoriser les pirogues modifiées et l’état du modèle collectif au moment de la génération. La lecture des archives précédentes utilise les informations d’horaire déjà présentes. Le moteur C++, ses vitesses configurées, ses équations et les données géographiques sont inchangés. [Planificateur de pêche](web/apps/api/src/services/guiers-fishing.ts) · [Préparation et vérification](web/apps/api/src/services/guiers-campaign.ts) · [Contrat de campagne](web/packages/contracts/guiers-campaign.ts) · [Atelier](web/apps/frontend/components/graph-lab/mbane-workshop.tsx)

## Qualification API et calcul natif

| Test | Résultat |
| --- | --- |
| 04-T01 | Trois pirogues, six cycles, immersion 24 h, relève à 12 h et retours au port. Le trajet G1 de pose et retour mesure 22,418 km. |
| 04-T02 | Aux mêmes réglages et à 6,46667 km/h, G2 impose 132,782 km pour la pose et le retour. Première relève demandée à 12 h, admissible à partir de 20,53330 h. |
| 04-T03 | L’attente auprès du filet rend G2 admissible. La relève n’ajoute aucun trajet et le retrait conserve le retour. |
| 04-T04 | Ordre, doublon, pose et relève après retrait refusés. Les témoins supplémentaires qualifient un départ négatif, des relèves successives trop rapprochées et un retrait trop rapproché de la dernière relève. |
| 04-T05 | Deux départs proposés à 6 h et 10 h. Le premier cycle finit 27,73634 h après son départ. Décalage et mode après retour vérifiés. |
| 04-T06 | Horizon J1 refusé. L’horizon admissible est le 3 janvier 2026 à 13:28:22 UTC pour la date de référence du témoin, soit J2,56137. La marge est inférieure à une seconde. |
| 04-T07 | X1 → X3, 30,070 km de repositionnement. X3 → filet, 18,861 km. Attente à X1, 11,209 km. Après retrait, filet → X4, 55,182 km. Les passages sont confirmés dans les événements natifs. |
| 04-T08 | Trois pirogues identifiées occupent G1 aux mêmes horaires. |
| 04-T09 | G1 est admissible. Pour la même flotte, G2 échoue sur la première relève et G3 sur la longueur du filet. Un graphe bloqué produit un diagnostic d’inaccessibilité distinct. |
| 04-T10 | Le quota personnalisé 50 % / 50 % donne trois cycles sur G1 et trois sur G2. Une somme à 95 % est refusée. |
| 04-T11 | La modification de la relève de P002 / C002 à 1 h est vérifiée dans le programme effectif. |
| 04-T12 | Le report proposé passe la planification et l’exécution native. Les six cycles donnent 18 opérations, 288 km·h d’effort et 3,03964 kg capturés. |
| 04-T13 | Export, réimportation et rejeu conservent l’empreinte du programme natif et la série de masse. Le parcours navigateur sauvegarde et rouvre également le scénario. |
| 04-T14 | Contrôles de l’effort, des bilans de biomasse et des transferts. Une réserve stricte conserve son motif de refus. Le témoin de ports confirme un transfert au retrait final. |

Les témoins T12 et T13 ont la même empreinte native `c6e29c94f0719e2d99398f1ee83960a084581084ee2200ea02ec5e17074bf0f2`. Le résidu final signé de récupération est de −7,73 × 10⁻¹² kg. La réponse native T12 est d’environ 2,01 Mo. Les preuves contiennent les entrées, états HTTP, délais observés, tailles, mesures et identifiants d’exécution. [Vérificateur 04](scripts/guiers/verifier-mbane-04.mjs) · [Journal](build-atelier-mbane/correctif-04/scenarios.log) · [Données de qualification](build-atelier-mbane/correctif-04/scenarios/)

L’audit indépendant contrôle les 1 681 arêtes et 1 669 nœuds nautiques dans le contour HydroLAKES. Il recalcule les longueurs et durées des 39 trajets natifs de T07, T12 et T13 à partir des segments du graphe. Le rejeu scientifique 03 confirme 480 km·h nominaux, 240 km·h à pression résiduelle de 50 % et 432 km·h avec fermeture temporaire. [Audit géographique](build-atelier-mbane/correctif-04/audit-geographique.json) · [Trajets natifs](build-atelier-mbane/correctif-04/scenarios/routes-natives.json) · [Témoins de non-régression scientifique](build-atelier-mbane/correctif-04/non-regression-scientifique.log)

Les six tests API historiques de campagne réussissent également. Ils couvrent le calcul natif sur trois parcours, les transferts et bilans, les restrictions, la répétabilité et la montée en charge avec les budgets existants. [Tests API](build-atelier-mbane/correctif-04/tests-api.log)

## Recette sur ordinateur

Les cinq parcours du correctif couvrent le diagnostic, l’accès au cycle par clavier et souris, la frise collective et individuelle, les erreurs de champs, la régénération, l’exécution native et la persistance avec rejeu. Chrome Desktop sous Windows a exécuté la recette aux dimensions suivantes. [Tests Playwright](web/apps/frontend/tests/e2e/atelier-mbane-04.spec.ts)

| Dimensions | Diagnostic | Calendrier corrigé | Projection 11B |
| --- | --- | --- | --- |
| 1366 × 768 | [Capture](build-atelier-mbane/correctif-04/captures/diagnostic-1366.png) | [Capture](build-atelier-mbane/correctif-04/captures/calendrier-1366.png) | [Carte](build-atelier-mbane/correctif-04/captures/projection-1366.png) |
| 1920 × 1080 | [Capture](build-atelier-mbane/correctif-04/captures/diagnostic-1920.png) | [Capture](build-atelier-mbane/correctif-04/captures/calendrier-1920.png) | [Carte](build-atelier-mbane/correctif-04/captures/projection-1920.png) |
| 2560 × 1440 | [Capture](build-atelier-mbane/correctif-04/captures/diagnostic-2560.png) | [Capture](build-atelier-mbane/correctif-04/captures/calendrier-2560.png) | [Carte](build-atelier-mbane/correctif-04/captures/projection-2560.png) |

Les 53 parcours Playwright ont réussi, dont les 48 de non-régression des suites Mbane, ports, flotte, 11B et 11H. Les scénarios ont été vérifiés pour leurs dimensions internes avant exécution. Les matrices de projection couvrent le clavier, la souris, le plein écran, les légendes, les noms des villages et des ports, les indicateurs et le débordement horizontal. Les 46 tests de composants et de contrats frontend sélectionnés ont également réussi. [Journal Playwright](build-atelier-mbane/correctif-04/playwright-final.log) · [Résultats Playwright](build-atelier-mbane/correctif-04/playwright-final.json) · [Tests frontend](build-atelier-mbane/correctif-04/tests-frontend.log)

## Domaine qualifié et limites

- **Règles physiques et métier.** Les délais proviennent du graphe et des ports choisis, de la vitesse saisie, des opérations et des réserves. Les longueurs sont comparées aux placements qualifiés avec la tolérance du catalogue. L’affectation déterministe conserve sa stratégie existante. Pour une campagne refusée, le rapport présente les cycles déterminés jusqu’au premier blocage et les motifs des placements examinés pour ce cycle. Les cycles dépendants se recalculent après modification.
- **Recherche de corrections.** La recherche est bornée à huit tentatives de replanification par type de correction et quarante pour un diagnostic. Ces bornes concernent uniquement l’assistance. Les corrections affichées ont chacune passé la préparation entière. Une combinaison de modifications peut rester à explorer manuellement.
- **Budgets configurables.** La qualification locale utilise une garde de processus natif de 536 870 912 octets et un plafond de réponse HTTP de 67 108 864 octets. Les seuils d’aperçu, de modèles et d’observations viennent du profil actif. Le diagnostic de budget indique la ressource, la demande et la capacité disponible. [Budgets du service](http://127.0.0.1:4421/api/v2/guiers-campaign/budgets)
- **Plafonds historiques et limites techniques.** Aucun plafond historique du moteur n’a été modifié dans ce correctif. Les cas qualifient l’assistance et les parcours indiqués pour ce poste. Les délais et volumes mesurés sont conservés dans les preuves.
- **Domaine numérique.** Le profil limite l’horizon écologique. L’assistance vérifie les propositions d’horizon contre le profil, la chronologie et le reste de la préparation écologique. La qualification numérique existante des résolutions et la limite de positivité reproduite au correctif 03 restent applicables. [Qualification du correctif 03](ATELIER_MBANE_CORRECTIF_03.md)

## Reproduction et services

Depuis `D:\these\irritator`, avec la session Windows persistante du lanceur.

```powershell
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-04.mjs http://127.0.0.1:4421 build-atelier-mbane/correctif-04/scenarios
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
```

Runner qualifié sur Windows, SHA-256 `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d`. Le lanceur vérifie le protocole 1, les requêtes 1, 2 et 3, puis exécute les témoins natifs H-500 de biomasse et de campagne, avec trois pirogues et six cycles. [Santé API 4421](http://127.0.0.1:4421/api/v1/health) · [Identité du runner](http://127.0.0.1:4421/api/v2/guiers-atelier/status) · [Vérification du runner](build-atelier-mbane/correctif-04/runner.log) · [Lancement](build-atelier-mbane/correctif-04/lancement-final.log)

Session `mbane-20261208-060950-afcefdc8`. Le frontend répond HTTP 200 sur 4420 et publie le build `5XowuM7GIXPgv18LVr6Sg`. L’API répond `ok` sur 4421. Le témoin H-500 de campagne atteint un résidu maximal de 3,37 × 10⁻¹¹ kg. [Journaux de session](build-atelier-mbane/sessions/20261208-060953-4420-15264/) · [Frontend](build-atelier-mbane/sessions/20261208-060953-4420-15264/web.log) · [API](build-atelier-mbane/sessions/20261208-060953-4420-15264/api.log) · [Témoin natif](build-atelier-mbane/sessions/20261208-060953-4420-15264/campagne-temoin.json) · [Sondes et identité de compilation](build-atelier-mbane/correctif-04/sante-services.json)
