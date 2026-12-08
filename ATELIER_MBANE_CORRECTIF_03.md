# Atelier à Mbane · Correctif 03

Livraison sur la branche `atelier01`, à partir de `12162e00`. La démonstration ouvre MB-C03-05 avec 100 000 kg de biomasse initiale, dix pirogues dans la même zone et trois ports d’atelier raccordés. [Démonstration](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=03)

## 03A · Coexistence des pirogues

Le tirage avec remise, le calendrier commun et la sélection des placements par pirogue étaient déjà disponibles. L’audit a confirmé que les contrôles d’indisponibilité portent sur la pirogue et son équipement. Les quotas explicites sont des paramètres de répartition. Le couplage natif applique chaque contribution à la biomasse libre de la cellule partagée. Les résultats distinguent les pirogues, les filets et les bénéficiaires du transfert. [Affectation](web/packages/contracts/guiers-campaign.ts) · [Planificateur](web/apps/api/src/services/guiers-campaign.ts) · [Planification de pêche](web/apps/api/src/services/guiers-fishing.ts)

Le [vérificateur](scripts/guiers/verifier-mbane-03.mjs) confirme dix départs à J0,25, dix identités, et des dates identiques de pose, de relève, de retrait et de retour. Il compare la somme des contributions actives d’une cellule à la longueur cumulée des portions, contrôle les transferts et le bilan, puis vérifie le refus d’un chevauchement de cycles d’une même pirogue. La concentration sur un même placement est admise. La réserve stricte refuse la pose lorsqu’elle est active. Une fermeture temporaire pendant l’immersion annule les 48 km·h nominaux de sa période pour un effort effectif total de 432 km·h. Le régime à 50 % réduit l’effort effectif de 480 à 240 km·h sur l’ensemble de la campagne. [Fermeture temporaire](build-atelier-mbane/correctif-03/03a-final/A06-fermeture-temporaire.json)

Le lecteur utilise la [séparation graphique existante](web/apps/frontend/components/graph-lab/guiers-fleet-map.tsx). Playwright inspecte les dix symboles et leurs coordonnées physiques identiques, puis sélectionne les pirogues individuellement au clavier et à la souris. [Témoin simultané](build-atelier-mbane/correctif-03/scenarios/MB-C03-03.json) · [Refus de la réserve stricte](build-atelier-mbane/correctif-03/scenarios/reserve-stricte.json)

## 03B · Typhas

L’activation du paquet SIG activait ses polygones de typha. [Le composant SIG](web/apps/frontend/components/graph-lab/guiers-native-sig.tsx) accepte maintenant une préférence initiale propre à l’atelier. La couche reste accessible dans **Couches de la carte**. Un nouveau scénario la désactive. Les onglets, la navigation temporelle, la sélection et les simulations conservent la préférence de la session. Les anciens fichiers Mbane ne stockaient pas cette préférence.

Le parcours B01–B05 vérifie l’activation manuelle et compare l’empreinte initiale et la série de masse de deux simulations natives, avec et sans la couche visible. Les valeurs sont identiques. [Recette Desktop](build-atelier-mbane/correctif-03/playwright-final.log)

## 03C · Indicateur de calcul et reprise

L’ancien état occupé se limitait à une ligne dans l’onglet. [L’atelier](web/apps/frontend/components/graph-lab/mbane-workshop.tsx) affiche dans l’en-tête un indicateur indéterminé avec le calcul et la phase observable. Il couvre la biomasse, la pêche avec ou sans réserve, les opérations interactives de lancement et de rejeu et l’ouverture des témoins. La même garde de requête protège les lancements et les commandes sensibles. La carte et les onglets restent utilisables. Les diagnostics distinguent configuration, connexion, budgets, moteur et lecture des résultats.

Sur un refus de taille de réponse HTTP, l’atelier réutilise l’exécution et la restitution archivées de la bibliothèque Guiers. La restitution passe par une exécution native archivée et fournit son lien après vérification de l’état complet. Les tests ralentissent la réponse d’une simulation puis exécutent réellement le calcul. Une tentative de lancement triple n’envoie qu’une exécution. MB-C03-07 provoque une indisponibilité contrôlée sur le parcours de campagne, conserve la configuration et réussit à la relance. [Captures et traces](build-atelier-mbane/correctif-03/playwright-final/)

## 03D · Ports d’atelier

Les ports personnalisés ne pouvaient être résolus que par un point historique X1–X4, avec coordonnées identiques et confirmation de terrain. Le [générateur HydroLAKES](scripts/guiers/build_mbane_spatial.py) réutilise les tests de couverture du correctif 02C pour fournir 181 [raccordements supplémentaires](web/packages/contracts/guiers-mbane-shore-access.json). Le catalogue initial a été reproduit avec la même empreinte SHA-256 `6b6674a066a7648b5684a4830fb106b546bb2e11e22046ac2b4bdd9b04c542c2`. Les nouveaux accès rejoignent la composante principale du graphe. La position de rive est conservée dans le port. La navigation démarre et finit au nœud aquatique, à deux mètres de la rive sur le raccordement expérimental. La qualification est géométrique et les positions restent à confirmer sur le terrain.

Dans **Ports**, l’utilisateur place un repère, choisit un raccordement proche avec sa distance et adopte la position de rive indiquée. Le [contrat de port](web/packages/contracts/guiers-ports.ts) contrôle l’identité, la position, le statut et les usages. Le [catalogue partagé](web/apps/frontend/components/graph-lab/guiers-ports.tsx) alimente les modes commun et aléatoire, le tableau personnalisé, l’éditeur individuel et les sélecteurs des cycles. Un port d’attente nécessite les deux usages. Un changement pertinent rend l’aperçu obsolète et une affectation devenue indisponible conserve son identifiant avec un diagnostic. Les fichiers et résultats enregistrés emportent leur instantané.

L’[audit indépendant](build-atelier-mbane/correctif-03/audit-geographique.json) contrôle 1 681 arêtes dans HydroLAKES, y compris l’interpolation WGS84 de la carte, et vérifie les nouveaux points de rive. Le témoin contrôle les nœuds initiaux et finaux des trajets, un réembarquement explicite et le débarquement. Les ports ont été exécutés sur H-1000 et H-500. Le témoin aléatoire utilise deux candidats personnalisés pour chaque usage. L’export et la réimportation conservent les ports et produisent la même empreinte native `6b190d07113af25853cfd18ca80cb3d3b5d6add31b4e9a28a3818a2d5a934478`. [Campagne H-500](build-atelier-mbane/correctif-03/scenarios/D12-H-500.json) · [Tirage aléatoire](build-atelier-mbane/correctif-03/03d-final/D05-ports-aleatoires.json) · [Export vérifié](build-atelier-mbane/correctif-03/scenarios/MB-C03-08-export.json)

## 03E · Biomasse initiale

La [configuration initiale](web/apps/frontend/components/graph-lab/mbane-scenario.ts) prend 100 000 kg pour l’ensemble du lac. La distribution uniforme reste proportionnelle à la surface en eau. Les distributions aléatoire et localisée réutilisent la préparation écologique. La capacité reste à 100 kg/km² par défaut, soit environ 22 012,22 kg au total sur H-1000 et H-500. Un avertissement signale le dépassement global ou local. Le modèle commence avec la biomasse configurée et le terme logistique devient négatif dans les cellules au-dessus de leur capacité lorsque la croissance est active. Après sept jours, les témoins uniformes sans pêche donnent respectivement 35 925,120 et 35 925,128 kg. La valeur initiale est une hypothèse d’atelier.

Le vérificateur contrôle les totaux initiaux à `10⁻⁷ kg`, la répartition uniforme par cellule et la répétabilité du tirage à la graine 42. Il teste également trois cellules localisées. Sur H-500, cette concentration extrême déclenche le diagnostic de densité négative entre J2,9505 et J2,9690 avec le quantum par défaut. Le même état initial est qualifié jusqu’à J0,5. Les autres témoins sont à J7. Le cas rejeté et son entrée sont conservés. [Limite numérique reproduite](build-atelier-mbane/correctif-03/scenarios/MB-C03-02-localisee-limite.json) · [Témoin localisé à J0,5](build-atelier-mbane/correctif-03/scenarios/MB-C03-02-localisee.json)

## 03F · Intitulés

**Le lac**, **Résolution**, **Initialisation et paramètres** et **Taille de maille** sont les nouveaux libellés. Le libellé visible « Le lac » est dissocié de la valeur de l’onglet conservée dans les scénarios. Les graphiques et indicateurs gardent « biomasse » lorsqu’ils désignent la grandeur scientifique. [Écran de configuration](web/apps/frontend/components/graph-lab/mbane-controls.tsx) · [Éditeur de flotte](web/apps/frontend/components/graph-lab/guiers-campaign.tsx)

## Scénarios et preuves

Les sept résultats valides sont disponibles dans **Scénarios enregistrés**, à côté des douze témoins du correctif 02. Les fichiers de qualification contiennent les entrées, graines, empreintes, identifiants et résultats. [Manifeste](build-atelier-mbane/correctif-03/scenarios/manifest.json) · [Journal des exécutions](build-atelier-mbane/correctif-03/scenarios.log)

| Scénario | Résultat observé |
| --- | --- |
| MB-C03-01 | 100 000 kg à J0, H-1000, sans pêche. Résidu maximal 1,60 × 10⁻¹⁰ kg. |
| MB-C03-02 | 100 000 kg à J0, H-500, sans pêche. Résidu maximal 1,31 × 10⁻⁹ kg. |
| MB-C03-03 | Dix pirogues au même port et dans la même zone. 480 km·h et 303,407 kg capturés. |
| MB-C03-04 | Vingt pirogues, trois départs et trois zones. 960 km·h et 634,711 kg capturés. |
| MB-C03-05 | Trois ports personnalisés, dix pirogues. 303,110 kg capturés. |
| MB-C03-06 | Réserve à 50 %. 480 km·h nominaux, 240 km·h effectifs et 164,205 kg capturés. |
| MB-C03-07 | Indisponibilité contrôlée par interception Playwright et nouvelle tentative native. |
| MB-C03-08 | Configuration exportée, réimportée et rejouée. Empreinte et capture de MB-C03-05 reproduites. |

### Recette sur ordinateur

Chrome Desktop sous Windows a validé 38 parcours de non-régression des suites Mbane, ports, flotte, 11B et 11H. Les parcours de projection utilisent 1366 × 768, 1920 × 1080 et 2560 × 1440. Ils contrôlent les noms de villages et de ports, les légendes, les indicateurs, la carte au clavier et à la souris, le plein écran et les débordements. Dix parcours ciblés 03 couvrent les changements, y compris l’export et le rejeu depuis le navigateur et la restitution native archivée après injection d’un refus de taille HTTP. [Journaux de non-régression](build-atelier-mbane/correctif-03/playwright-final.log) · [Recette ciblée](build-atelier-mbane/correctif-03/playwright-livraison.json) · [Captures de livraison](build-atelier-mbane/correctif-03/playwright-livraison/)

Les six tests API de campagne ont réussi. Le contrôle TypeScript frontend a réussi. Les tests frontend ciblés donnent 55 réussites sur 56. L’échec historique compare deux variantes du libellé « Identifiant manquant · C0448. », signalées dès le correctif 01. [Tests API](build-atelier-mbane/correctif-03/tests-api.log) · [Tests frontend](build-atelier-mbane/correctif-03/tests-frontend.log) · [Résultat historique](ATELIER_MBANE_CORRECTIF_01_PORTS.md)

## Services, budgets et reproduction

La livraison Windows utilise le code recompilé des deux services et le runner qualifié du correctif 02. SHA-256 `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d`, protocole 1, requêtes 1, 2 et 3. Les témoins du lanceur adressent le runner via l’API et contrôlent une biomasse H-500 et une campagne H-500 de trois pirogues et six cycles. [API 4421](http://127.0.0.1:4421/api/v1/health) · [Identité du runner](http://127.0.0.1:4421/api/v2/guiers-atelier/status) · [Témoins](build-atelier-mbane/sessions/20261208-054208-4420-4020/campagne-temoin.json)

Journaux sous `D:\these\irritator\build-atelier-mbane\sessions\20261208-054208-4420-4020`. [Frontend](build-atelier-mbane/sessions/20261208-054208-4420-4020/web.log) · [API](build-atelier-mbane/sessions/20261208-054208-4420-4020/api.log) · [Compilation frontend](build-atelier-mbane/sessions/20261208-054208-4420-4020/compilation-web.log) · [Compilation API](build-atelier-mbane/sessions/20261208-054208-4420-4020/compilation-api.log) · [Qualification du runner](build-atelier-mbane/correctif-03/runner-final.log)

Le profil réserve 536 870 912 octets de mémoire native et limite la réponse HTTP à 67 108 864 octets. Le témoin de ports sur H-500 a demandé environ 11,22 Mo par réponse. Lorsque la qualification navigateur a tourné en parallèle, la garde mémoire a signalé 2 684 354 560 octets demandés, réservations et marge comprises, pour 2 401 882 112 octets disponibles. Les parcours concernés ont réussi à la relance séquentielle. Le cas localisé ci-dessus caractérise une limite numérique. Les délais HTTP et les volumes figurent dans les preuves par scénario. [Budgets de l’API](http://127.0.0.1:4421/api/v2/guiers-campaign/budgets) · [Journal natif après recompilation](build-atelier-mbane/correctif-03/scenarios-recompilation.log)

```powershell
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421 -SansNavigateur
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-03.mjs http://127.0.0.1:4421 build-atelier-mbane/correctif-03/scenarios
Start-Process 'http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=03'
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
```
