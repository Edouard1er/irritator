# Atelier à Mbane — Correctif 01 · Ports de départ et de débarquement

Livraison locale du 8 décembre 2026 sur la branche `atelier01`, à partir de `961b4eaf`. L’onglet **Activités de pêche** de l’atelier permet de choisir indépendamment les ports de départ et de débarquement. [Ouvrir l’atelier](http://127.0.0.1:4420/guiers-natif/atelier-mbane)

## Affectations et exécution

- **Commun** applique le port choisi à la flotte ou à la pirogue sélectionnée. Pour le débarquement, le raccourci « Port de départ de chaque pirogue » conserve le retour au port initial de chacune.
- **Aléatoire** tire avec remise parmi les ports cochés. Chaque rôle a sa graine. À liste et graine égales, le tirage d’une pirogue dépend de son identifiant. L’ordre des candidats et les réglages de l’autre rôle sont sans effet sur ce tirage.
- **Personnalisé** rend la colonne correspondante modifiable directement dans **Flotte de pêche**. **Appliquer les affectations** et **Appliquer à la pirogue choisie** agissent sur les ports par défaut et respectent le verrouillage. Les réglages d’équipement, de vitesse, de calendrier et de placement restent ceux du programme existant lors d’une réaffectation de ports.
- Le départ affecté fixe le port initial. Après chaque cycle, la pirogue reste au port où elle a débarqué. Le cycle suivant part de ce port. Si le programme individuel impose un autre embarquement, la première sortie comprend un trajet jusqu’à ce point. Le graphe nautique fournit les tronçons et leur longueur, dont découlent la durée de navigation et les dates du programme.
- La fiche pirogue affiche les ports, les cycles et les débarquements à la date lue. Les captures récupérées lors d’une relève restent à bord jusqu’à un retour au port de débarquement du cycle. Pour cette restitution, l’arrivée horodatée et sa localisation viennent des événements de navigation natifs. La quantité provient des transferts de biomasse natifs et du bilan de stock à bord.
- Le scénario IndexedDB, le fichier `.mbane.json` et l’export de configuration conservent les règles ainsi que les ports réalisés de chaque pirogue. Le rejeu utilise les valeurs réalisées. Les documents historiques continuent d’utiliser leur programme et leur convention de restitution. L’atelier propose une conversion explicite vers l’édition individuelle pour ces documents.

## Résultats de la recette

| Cas | Résultat observé |
| --- | --- |
| CP01 · Ports communs | Dix pirogues à X1 au départ et au débarquement. Programme, émissions natives et bilan contrôlés. |
| CP02 · Départs aléatoires | Dix pirogues, trois ports utilisés avec la graine 42. Répétition identique après inversion de l’ordre des candidats. |
| CP03 · Départs personnalisés | Concordance des ports saisis dans le tableau, du programme d’aperçu et des sites initiaux natifs. |
| CP04 · Débarquements aléatoires | Trois ports utilisés. Graine 43 appliquée au seul débarquement, avec des départs inchangés. |
| CP05 · Débarquements personnalisés | Ports de départ et de débarquement distincts, trajets jusqu’aux accès associés, événements de fin de trajet concordants et quantités déposées à terre contrôlées. |
| CP06 · Campagne combinée | Dix identités, vingt cycles par référentiel, deux zones de pêche Z1 et Z2 (placements G1 et G2) et plusieurs ports. Un réembarquement explicite au deuxième cycle de P001 a été vérifié. |
| CP07 · Persistance | Enregistrement et réouverture IndexedDB, export et réimport de scénario et de campagne, puis rejeux natifs. Empreintes natives identiques avant et après import sur H-1000 et H-500. |
| CP08 · Configurations invalides | Messages explicites pour port supprimé, accès manquant, raccordement géométrique invalide, usage incompatible et ensemble candidat vide. Accès isolé par le blocage de ses arêtes rejeté au stade de la planification en HTTP 422. |

Les neuf combinaisons départ × débarquement ont été exécutées sur H-1000. En ajoutant les deux exécutions combinées et leurs deux rejeux, le vérificateur a terminé **13 exécutions natives**. Il compare les trajets à leurs aperçus, contrôle les nœuds et les horaires successifs, somme les distances et les durées et vérifie la couverture de **134 arêtes distinctes** contre le contour HydroLAKES. Les tests de bilan vérifient la conservation de la biomasse libre, retenue et récupérée, puis la redistribution du stock récupéré au débarquement. [Entrées et résultats JSON de la recette native](build-atelier-mbane/correctif-01/verification-native.json) · [Journal](build-atelier-mbane/correctif-01/verification-native.log)

| Campagne CP06 | H-1000 | H-500 |
| --- | ---: | ---: |
| Populations | 449 | 1 335 |
| Pirogues / cycles / trajets | 10 / 20 / 60 | 10 / 20 / 60 |
| Distance cumulée des sorties | 3 962,97 km | 3 962,97 km |
| Navigation cumulée de la flotte | 247,69 h | 247,69 h |
| Biomasse récupérée et débarquée | 29,943 kg | 26,193 kg |
| Résidu maximal du bilan natif | 1,59 × 10⁻¹¹ kg | 3,96 × 10⁻¹¹ kg |
| Résidu maximal du bilan incluant le débarquement | 9,55 × 10⁻¹² kg | 2,77 × 10⁻¹¹ kg |
| Réponse HTTP | 7 810 803 octets | 16 763 428 octets |
| Identifiant natif | `76016d88-b748-43e9-9f74-ba6f0be307fd` | `f2931b50-7207-45bf-8a53-1392d2b56b18` |
| Identifiant natif du rejeu | `5c4b5a4f-ffe7-48b6-9765-f974c129f4b3` | `b6e10623-0680-4c16-be32-bbd147707212` |

### Qualification sur ordinateur

Playwright Windows, canal Chrome Desktop, a validé **21 parcours**. Ils couvrent les cinq tests du correctif et seize parcours Mbane, 11B et 11H. La recette vérifie le clavier, la souris, les noms de ports et de villages, les légendes, les indicateurs, le plein écran et l’absence de débordement horizontal du tableau et de la page aux dimensions de projection. Le tableau de flotte est affiché en 14 px. [Rapport Playwright](build-atelier-mbane/correctif-01/playwright-final.json)

| Dimensions | Configuration | Flotte | Projection |
| --- | --- | --- | --- |
| 1366 × 768 | [Configuration](build-atelier-mbane/correctif-01/captures/configuration-1366.png) | [Flotte](build-atelier-mbane/correctif-01/captures/flotte-1366.png) | [Plein écran](build-atelier-mbane/correctif-01/captures/projection-1366.png) |
| 1920 × 1080 | [Configuration](build-atelier-mbane/correctif-01/captures/configuration-1920.png) | [Flotte](build-atelier-mbane/correctif-01/captures/flotte-1920.png) | [Plein écran](build-atelier-mbane/correctif-01/captures/projection-1920.png) |
| 2560 × 1440 | [Configuration](build-atelier-mbane/correctif-01/captures/configuration-2560.png) | [Flotte](build-atelier-mbane/correctif-01/captures/flotte-2560.png) | [Plein écran](build-atelier-mbane/correctif-01/captures/projection-2560.png) |

[Fiche pirogue P002, quantités débarquées et carte à J7](build-atelier-mbane/correctif-01/captures/debarquements-1920.png)

### Contrôles techniques et limites

- Les 11 tests API ciblés réussissent. La suite frontend compte 736 réussites sur 737. L’assertion sur le libellé « Identifiant natif manquant · C0448 » échoue également dans la copie de référence `961b4eaf`, qui renvoie « Identifiant manquant · C0448. ». [API](build-atelier-mbane/correctif-01/tests-api-final.log) · [Frontend](build-atelier-mbane/correctif-01/tests-frontend-final.log) · [Copie de référence](build-atelier-mbane/correctif-01/tests-frontend-baseline.log)
- Les ports d’atelier admissibles utilisent un raccordement confirmé à un accès expérimental de X1 à X4 dans le catalogue existant. Plusieurs noms de ports peuvent donc désigner le même accès physique. H-1000 et H-500 partagent le graphe nautique et utilisent leurs maillages écologiques respectifs.
- Le profil de démonstration dispose de 167 772 160 octets par réponse et de 180 000 ms par exécution. La plus grande réponse de la campagne combinée H-500 et de son rejeu utilise 16 763 433 octets. Les mesures du témoin caractérisent cette configuration. Les budgets de sécurité du moteur restent ceux du lanceur. [Budgets publiés par l’API](http://127.0.0.1:4421/api/v2/guiers-campaign/budgets)

## Fichiers modifiés

| Fichiers | Rôle |
| --- | --- |
| [guiers-campaign.ts](web/packages/contracts/guiers-campaign.ts) | Règles, tirage reproductible et métadonnées de campagne. |
| [Service de campagne](web/apps/api/src/services/guiers-campaign.ts) | Validation des ports candidats, export canonique et itinéraires d’aperçu. |
| [guiers-economy-trace.ts](web/packages/contracts/guiers-economy-trace.ts) | Débarquement au retour à l’accès affecté pour le cycle. |
| [mbane-workshop.tsx](web/apps/frontend/components/graph-lab/mbane-workshop.tsx), [mbane-scenario.ts](web/apps/frontend/components/graph-lab/mbane-scenario.ts) | Application sélective, génération, enregistrement et rejeu des affectations. |
| [mbane-controls.tsx](web/apps/frontend/components/graph-lab/mbane-controls.tsx), [guiers-campaign.tsx](web/apps/frontend/components/graph-lab/guiers-campaign.tsx) | Groupes de départ et de débarquement et réutilisation des éditeurs historiques. |
| [mbane-readings.tsx](web/apps/frontend/components/graph-lab/mbane-readings.tsx), [mbane-workshop.module.css](web/apps/frontend/components/graph-lab/mbane-workshop.module.css) | Colonnes éditables, lisibilité et fiche des débarquements. |
| [Vérificateur natif](scripts/guiers/verifier-mbane-ports.mjs), [recette Playwright du correctif](web/apps/frontend/tests/e2e/atelier-mbane-ports.spec.ts), [recette Mbane](web/apps/frontend/tests/e2e/atelier-mbane.spec.ts) | Contrôles des cas CP01 à CP08 et parcours historiques. |

## Services et reproduction

Services actifs sur les ports **4420** et **4421**. L’atelier est ouvert sur **Activités de pêche** avec dix pirogues, des départs aléatoires (graine 42), deux débarquements personnalisés et un aperçu validé de 20 cycles. [Frontend](http://127.0.0.1:4420/guiers-natif/atelier-mbane) · [Santé de l’API](http://127.0.0.1:4421/api/v1/health) · [Identité du runner](http://127.0.0.1:4421/api/v2/guiers-atelier/status)

L’API et le frontend ont été compilés dans la session `20261208-025849-4420-21716`. Le runner qualifié annonce le protocole 1 et les requêtes 1, 2 et 3. Son SHA-256 est `7ca44f97eabd016b5e926e53c658fcaff145f40105d86763713685f78031c92c`. Au démarrage, la biomasse sans pêche et une campagne de trois pirogues et six cycles ont été exécutées sur H-500. Le résidu maximal du témoin est de 3,37 × 10⁻¹¹ kg. [Qualification du runner](build-atelier-mbane/correctif-01/qualification-runner.log) · [Témoin H-500](build-atelier-mbane/sessions/20261208-025849-4420-21716/campagne-temoin.json)

Journaux sous `D:\these\irritator\build-atelier-mbane\sessions\20261208-025849-4420-21716`. [Frontend](build-atelier-mbane/sessions/20261208-025849-4420-21716/web.log) · [API](build-atelier-mbane/sessions/20261208-025849-4420-21716/api.log) · [Compilation frontend](build-atelier-mbane/sessions/20261208-025849-4420-21716/compilation-web.log) · [Compilation API](build-atelier-mbane/sessions/20261208-025849-4420-21716/compilation-api.log)

Commandes PowerShell depuis `D:\these\irritator`.

```powershell
# Arrêt de la session d’atelier
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420

# Vérification du runner et relance avec reconstruction et témoins
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421

# Recette native sur la session active
$preuve = Join-Path $PWD 'build-atelier-mbane/correctif-01'
New-Item -ItemType Directory -Force -Path $preuve | Out-Null
$sessions = Join-Path $PWD 'build-atelier-mbane/sessions'
$enCours = Get-Content "$sessions/port-4420.json" -Raw | ConvertFrom-Json
$prete = Get-Content "$sessions/$($enCours.session).ready.json" -Raw | ConvertFrom-Json
$runner = 'build-atelier-11h-1/runner-final/irritator-runner.exe'
& ./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-ports.mjs $runner $prete.api "$($prete.journaux)/api" "$preuve/verification-native.json"

# Recette navigateur, dont la matrice de projection historique
$env:FRONTEND_URL = 'http://127.0.0.1:4420'
$env:IRRITATOR_PLAYWRIGHT_REPORT = "$preuve/playwright-final.json"
Push-Location web/apps/frontend
try {
  & ../../../build-guiers-tools/node.exe node_modules/@playwright/test/cli.js test atelier-mbane-ports.spec.ts atelier-mbane.spec.ts guiers-11b.spec.ts guiers-11h.spec.ts --grep 'Affectations et projection|Ports personnalisés|tirage sans port|Projection Mbane|A et G|B à E|F et G|F · biomasse|11B bureau|11B · collecte|11B · port confirmé|11B · les couches|11H · bureau' --output "$preuve/playwright-final"
} finally { Pop-Location }
```

Pour l’essai manuel, ouvrir **Activités de pêche → Configurer la flotte**, choisir les deux modes et leurs ports, puis générer la flotte. Les colonnes personnalisées se modifient dans le tableau. **Aperçu** affiche le programme nautique avant **Lancer la campagne**. **Aller à la fin**, puis sélectionner une pirogue pour consulter ses débarquements. **Enregistrer la campagne** conserve la configuration et ses résultats dans la bibliothèque de ce navigateur.
