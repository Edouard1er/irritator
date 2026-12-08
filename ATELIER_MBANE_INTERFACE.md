# Atelier à Mbane dans Irritator

La nouvelle entrée **Atelier à Mbane** ouvre [l’espace de démonstration](http://127.0.0.1:4420/guiers-natif/atelier-mbane). Les sept onglets utilisent la même carte, le même scénario et les mêmes observations de campagne. Le panneau d’inspection suit la date et la sélection courantes. Le plein écran garde la légende, les commandes cartographiques et le curseur temporel.

## Ce qui a été réutilisé et simplifié

- **Biomasse du lac.** Carte aquatique, paquet SIG de présentation, fiche avec surface et voisinage, courbe par cellule et moteur logistique avec diffusion. Les trois distributions partagent la même préparation native. Le tirage localisé enregistre sa graine et les cellules retenues. Les autres cellules partent de zéro. La distribution uniforme applique une densité constante à la surface en eau.
- **Activités de pêche.** Générateur collectif, éditeur de programme individuel, stratégies et graphe nautique du dépôt. Le délai entre départs, les cycles, les filets, les relèves et les ports font partie du programme rejouable. L’aperçu et les résultats utilisent la carte commune. Le déplacement est interpolé sur les tronçons qualifiés et la lecture peut s’arrêter aux opérations et en cours de navigation.
- **Ports et réserves.** Les formulaires existants travaillent sur le même scénario. Les ports historiques et les ports d’atelier sont affichés ensemble. Un port d’atelier devient utilisable dès que sa confirmation et son raccordement au graphe sont validés. L’inspection d’une réserve indique sa période, sa surface et les effets observés, dont les efforts nominal et effectif.
- **Revenus.** Le tableau reprend les sorties et transferts du moteur. Le modèle applique le prix saisi aux poissons débarqués et le coût saisi à chaque sortie. Il affiche le cumul de la flotte et un regroupement par pirogue ou par pêcheur.
- **Simulation interactive.** La session native conserve les observations et les décisions validées. La carte et le curseur restent accessibles pendant le calcul et lors de la relecture. Au point d’arrêt courant, le moteur vérifie les décisions sur les cycles futurs, l’effort, les réserves de pêche et les paramètres écologiques avant de les appliquer.
- **Scénarios enregistrés.** La bibliothèque IndexedDB conserve les paramètres, les résultats de biomasse et de campagne, les hypothèses de revenus et la référence à la session interactive. L’export JSON inclut aussi la trace native interactive. Un rejeu vérifie le passé commun et permet de reprendre depuis une observation. Les ports déjà stockés à l’origine locale sont proposés à l’ouverture de l’atelier.

L’API valide et compile le modèle. Le nouvel endpoint de topologie est indexé par l’empreinte du référentiel, comme l’endpoint cartographique. La préparation d’une session interactive accepte une flotte vide quand la pêche est désactivée. Le menu principal donne aussi accès aux parcours historiques demandés.

## Domaine d’usage et limites

| Nature | Conséquence pour l’atelier |
| --- | --- |
| Domaine expérimental | H‑1000, H‑500 et H‑250 sont proposés si les référentiels qualifiés sont actifs. Le témoin de lancement vérifie en H‑500 la biomasse seule et une campagne de trois pirogues sur six cycles. La recette d’interface porte sur Chromium Desktop Windows, à 1366 × 768, 1920 × 1080 et 2560 × 1440. |
| Compatibilité géographique | Les réserves enregistrées par identifiants de cellules sont associées à H‑1000. Une transposition vers H‑500 ou H‑250 demanderait une correspondance spatiale et une qualification. Les trajets continuent d’utiliser le graphe nautique qualifié. Sur les grilles fines, la pêche utilise les placements historiques G1 à G3. |
| Sémantique des règles | Le pourcentage d’une réserve expérimentale représente une pression de pêche résiduelle. La conformité individuelle demande une mesure distincte. Le programme nautique fixe les fermetures à la navigation. |
| Économie et interventions | Le revenu après coût est une marge expérimentale calculée sur les débarquements de campagne. Les comptes détaillés en cours de session interactive et les charges fixes restent hors de ce tableau. L’effort interactif et les captures restent visibles. La redistribution native réaffecte un cycle à un autre filet de la même pirogue. |
| Garde-fous configurables | Le profil local de cette session utilise 536 870 912 octets de mémoire par processus natif et 67 108 864 octets pour la réponse HTTP. Les budgets de préparation, d’horizon et de collecte sont fournis par l’API. Une erreur d’admission native précise la ressource, la demande et le disponible. |
| Plafonds historiques | Les tailles par défaut des anciens formulaires et les essais historiques de sept jours délimitaient leurs parcours de qualification. La configuration du service charge ses propres budgets. |
| Limites techniques démontrées | Les essais de cette livraison établissent la reproductibilité des cas testés. Le seuil de saturation matérielle sort du domaine de cette recette. Les essais de montée en charge 11H.1 donnent leur propre domaine mesuré. |
| Limites numériques | Le moteur conserve ses contrôles QSS de positivité, de précision et de collecte. Le quantum se règle avec la diffusivité et l’horizon. Les qualifications 11G.2 et 11H.1 détaillent les domaines vérifiés et les cas proches de zéro. |

Le paquet SIG de présentation donne des positions indicatives pour les villages et une couche de Typha théorique. Un accès créé pendant l’atelier doit suivre la procédure de validation des ports avant d’entrer dans un trajet.

## Démarrer et arrêter

Depuis la racine du dépôt sous PowerShell.

```powershell
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
$env:GUIERS_PROCESS_MEMORY_BYTES = '536870912'
$env:GUIERS_RESPONSE_BYTES = '67108864'
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
```

Le lanceur reconstruit l’API et le frontend dans une session dédiée, compare l’empreinte annoncée par le service à celle du runner, exécute les témoins et ouvre la page dans le navigateur. L’[endpoint de disponibilité de l’API](http://127.0.0.1:4421/api/v1/health) écoute sur 4421. La [page de démonstration](http://127.0.0.1:4420/guiers-natif/atelier-mbane) écoute sur 4420.

```powershell
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
```

Le fichier `build-atelier-mbane/sessions/port-4420.json` indique la session courante. La session de livraison `build-atelier-mbane/sessions/20261208-014924-4420-22720` contient les journaux `api.log`, `api.stderr`, `web.log`, `web.stderr`, les deux journaux de compilation et les résultats du [témoin natif](build-atelier-mbane/sessions/20261208-014924-4420-22720/campagne-temoin.json).

## Rejouer la recette

```powershell
Push-Location web/apps/frontend
$env:FRONTEND_URL = 'http://127.0.0.1:4420'
$env:IRRITATOR_PLAYWRIGHT_REPORT = '../../../build-atelier-mbane/playwright.json'
& '../../../build-guiers-tools/node.exe' node_modules/@playwright/test/cli.js test atelier-mbane.spec.ts
& '../../../build-guiers-tools/node.exe' node_modules/@playwright/test/cli.js test guiers-11b.spec.ts guiers-11h.spec.ts --grep '11B bureau|11H · bureau'
& '../../../build-guiers-tools/node.exe' node_modules/vitest/vitest.mjs run --configLoader runner --cache=false tests/guiers-workshop.test.ts tests/guiers-native-sig.test.tsx tests/guiers-display.test.ts
Pop-Location
```

Le runner qualifié a pour SHA‑256 `7ca44f97eabd016b5e926e53c658fcaff145f40105d86763713685f78031c92c`. Le témoin H‑500 a mesuré 1 335 populations et un résidu de bilan maximal de 3,37 × 10⁻¹¹ kg sur la campagne de trois pirogues et six cycles. Le témoin interactif H‑500 sans flotte a atteint J0,25 et s’est clôturé avec zéro poisson récupéré.

Les sept tests Mbane couvrent les parcours A à G, les trois dimensions de projection, l’export et le réimport d’un scénario, ainsi que le rejeu exact du bilan H‑500. Les six contrôles de projection 11B et 11H couvrent les écrans existants. Les suites ciblées ont compté 33 contrôles frontend et 12 contrôles API réussis. [Résultats Playwright](build-atelier-mbane/sessions/20261208-014924-4420-22720/playwright-mbane.json).
