# Irritator · 7D.2-UI · Expériences avec renouvellement des poissons

Le parcours `/guiers-natif` propose un catalogue local de 24 expériences natives sur H. Seize ont une qualification stricte à un ou sept jours. Huit ont une qualification écologique à 30 ou 60 jours. Diffusion et pêche historiques restent le parcours d’ouverture. Le bouton **Expériences avec renouvellement des poissons** ouvre le lecteur P1-7D.2-F. [Décision B-F](GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md) · [Manifeste préparé](build-graphe-7d-2-ui/manifeste.json)

## Audit initial

La branche `diffusion`, le HEAD et `origin/diffusion` étaient sur `4928f227bda4e5dad9de092e654f3274743ed89f`. L’index et la copie de travail étaient propres. Git HTTPS ne pouvait pas joindre GitHub dans cet environnement. Le connecteur GitHub a confirmé la référence distante avec le statut `identical` et zéro commit d’écart. Les tests et la préparation ont utilisé Node 24.22.3. [Audit initial](build-graphe-7d-2-ui/audit-initial.json) · [Comparaison distante](https://github.com/Edouard1er/irritator/compare/4928f227bda4e5dad9de092e654f3274743ed89f...diffusion)

L’audit a repris les critères 7D.2 et 7D.2-F, la qualification de quantum 7D.1-Q, les sorties 7D.2-F et le programme historique 8C.2. Le calendrier, le contrôle des réserves, les référentiels cartographiques et les commandes d’atelier reprennent les contrats 8B-UI, 8B-SIG, 8B-R et 8C-R. [Critères 7D.2-F](scripts/guiers/CRITERES_7D_2_F.md) · [Qualification d’origine](GRAPHE_INCREMENT_7D_2_COUPLAGE_REACTION_DIFFUSION_PECHE.md) · [Contrat 8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [SIG et droits](docs/SIG_HYBRIDE_GUIERS_V2.md)

## Catalogue

| Horizon | Qualification | Expériences ouvertes au lecteur |
| --- | --- | --- |
| 1 jour | Stricte | Sortie courte à une pirogue, pose et retrait après quatre heures. Témoin ouvert, variante réserve de pêche, variante réserve de pêche et de navigation. |
| 7 jours | Stricte | Croissance et diffusion sans pêche. Une pirogue avec pose, relève et retrait. Trois cycles. Fermeture et réouverture avec témoin apparié. S0, S1 et S2. ER0, ER2 et ER3 et témoins sans réserve des deux programmes conformes. |
| 30 jours | Écologique | Croissance et diffusion sans pêche. ER0, ER2 et ER3 et témoins sans réserve des deux programmes conformes. Flotte configurée d’une seule pirogue pour ces programmes de pêche. |
| 60 jours | Écologique | ER3 et son témoin au même programme sans réserve. Une pirogue active dans chaque expérience. |

S0 concentre dix pirogues actives dans Z1, S1 en active cinq sur dix dans Z1, S2 en répartit dix entre Z1 et Z2. À 7 jours, ER0 et ER3 activent dix pirogues, contre cinq pour ER2. À 30 jours, ER0 et ER3 comptent une pirogue active et ER2 une pirogue configurée sans pose productive. Les comparaisons ER0–ER3 changent les programmes. Les comparaisons appariées avec et sans réserve gardent le même programme, les mêmes paramètres et le même profil. La vérification compare les requêtes hors bornes supplémentaires de collecte et contrôle la correspondance avec les paires du banc. [Effectifs du banc](build-graphe-7d-2-f/programmes-raffines.json) · [Paires](build-graphe-7d-2-f/lac-raffine/comparaisons.json)

Le seuil de densité passe de 0,01 kg/km² en qualification stricte à 0,10 kg/km² au niveau écologique. Le seuil de flux de 0,001 kg/j reste commun. Six résultats rejetés à 60 ou 90 jours figurent dans le diagnostic scientifique et dans le manifeste. L’interface indique qu’aucune paire 7D.2-F sur H ne permet d’isoler (r). `pairedGrowth` est vide dans le registre. La configuration courte à une pirogue sans croissance au profil affiné reste non qualifiée. [Verdicts du banc](build-graphe-7d-2-f/lac-raffine/qualification.json) · [Critères](scripts/guiers/CRITERES_7D_2_F.md)

## Architecture de restitution et intégrité

- Le point d’entrée historique conserve ses commandes, ses niveaux, son API et le runner 8C.2. Le lecteur charge ses paquets JSON à la demande sur le site local et lit directement leurs séries.
- Le cas sans pêche à 7 jours vient de `P1-7D.2-F/`. Les autres résultats viennent de `lac-raffine/<id>/`. La préparation vérifie `native.json`, `native-request.json`, `result.json` et le programme correspondant dans `lac-entrees-raffinees/` lorsqu’il existe. Elle contrôle les SHA-256 épinglés, les verdicts et l’identité du moteur et du référentiel H. Le navigateur vérifie ensuite l’empreinte SHA-256 du paquet, son schéma, son profil, ses unités, son calendrier, ses 449 populations, ses 679 interfaces, les dimensions et la finitude des matrices.
- La préparation réutilise la planification de navigation et le lecteur des émissions 8C.2. Pour chaque programme de pêche, les commandes et longueurs d’étapes doivent reproduire exactement la requête native archivée. Les arrivées, durées, distances, activités et géométries gardent leur provenance. Le déplacement dessiné entre deux étapes est identifié comme une interpolation de position.
- Les matrices natives de biomasse, densité, production biologique cumulée, flux, stocks et captures gardent les valeurs sources. Les courbes écologiques affichent les observations, et les récupérations sont tracées en marches aux dates des transferts. Les différences de dates hors grille quotidienne restent visibles lors des comparaisons. Les valeurs écologiques absentes à la date comparée sont indiquées comme indisponibles.
- La carte réutilise la palette rouge de densité, avec échelle commune calculée sur toutes les dates des scénarios comparés. Les couches incluent biomasse, effort, captures, filets, flux, réserves et production nette cumulée signée. Le banc archive le cumul biologique par population. Le débit de production biologique instantané est indisponible. L’interface peut distinguer les productions négatives, positives et nulles.
- Le mode scientifique lit les valeurs non arrondies, les empreintes et le bilan `M_libre + M_filets + M_récupérée − R_total = M_initiale`. Les captures historiques figurent dans leur propre série. Les agrégats de réserve utilisent les surfaces et les interfaces orientées du référentiel. L’effort est intégré sur les intervalles natifs d’immersion des longueurs géométriques.
- Le mode Pêcheur emploie des mesures lisibles, les états datés des réserves et les fiches de pirogues et filets. Les détails du moteur et les identifiants des populations restent accessibles en mode Scientifique.

Le catalogue utilise HydroLAKES H et les ressources locales existantes, dont les géométries expérimentales des filets et le graphe de navigation. Il ne requiert aucun fond cartographique distant. Les couches réelles soumises à autorisation conservent leur parcours SIG local. Les paquets d’archives générés restent dans un dossier ignoré de Git. [Catalogue épinglé](web/packages/contracts/guiers-archive-catalog.json) · [SIG local](GRAPHE_INCREMENT_8B_SIG.md)

## Vérification scientifique des séries

La recette indépendante a comparé 24 réponses et requêtes JSON, 568 dates, 1 530 192 valeurs par population et 385 672 valeurs de flux aux archives natives. Elle a contrôlé les 146 transferts, les stocks aux dates de collecte et les indicateurs de diffusion des réserves. Les CSV concordent sur les dates et les stocks. Le plus grand écart sur le cumul de production vaut 2,55 × 10⁻¹¹ kg et celui sur l’effort cumulé 1,14 × 10⁻¹³ km·h, du fait des ordres de sommation et d’intégration. Le résidu recomposé maximal du bilan des trois stocks vaut 2,73 × 10⁻¹¹ kg. Les flux et cumuls comportent des valeurs nulles, signées et d’amplitude inférieure à 10⁻⁷. Le cas unitaire de la palette couvre aussi une production négative et une donnée absente. [Concordance native](build-graphe-7d-2-ui/concordance-native.json)

## Recette Chrome et captures

Les trois parcours Chrome passent sur le build de production. Ils exercent l’ouverture historique, le basculement vers le catalogue, les couches, les valeurs individuelles et les flux, les sauts de relève et retrait, les fermetures et réouvertures, les comparaisons de flotte et de réserve, l’horizon à 60 jours, les deux modes, le plein écran et le retour au mode historique. L’essai hors ligne a aussi été rejoué avec le lanceur `-ArchivesSeules`, port API libre. Le navigateur autorisait uniquement l’origine locale du site et bloquait les chemins `/api/`. L’essai vérifie l’identité de l’export JSON avec la source native, le réimport du paquet et le rejet par empreinte d’un fichier altéré. [Recette Chrome](build-graphe-7d-2-ui/chrome-archives.json) · [Recette hors ligne](build-graphe-7d-2-ui/chrome-hors-ligne.json)

| Comparaison des flottes à J7 | Fermeture et réserve | Carte plein écran à 60 jours |
| --- | --- | --- |
| ![Comparaison S0 à S2](build-graphe-7d-2-ui/captures/01-comparaison-S0-S2.png) | ![Réserve fermée](build-graphe-7d-2-ui/captures/04-reserve-fermee.png) | ![Carte scientifique en plein écran](build-graphe-7d-2-ui/captures/05-carte-plein-ecran.png) |

## Non-régressions

Le rejeu 7C retrouve les 159 277 valeurs historiques. Les témoins 8A et 8B, 8C.1, 8B-R et les reprises 8C.2 passent. Sur les quatre horizons de 8C-R, les 57 résultats qualifiés et les sept rejets reproduisent leurs verdicts et indicateurs scientifiques à l’identique. Les tailles de réponses varient de sept octets au maximum, avec les mesures de temps. Les 26 tests SIG passent. Les trois oracles génériques reproduisent leurs échecs de référence avec le runner historique. Les empreintes des critères 7D.2 et 7D.2-F concordent avec celles du banc. Les preuves 7D.1-Q, 7D.2 et 7D.2-F et les implémentations numériques d’origine sont conservées. [Rejeu scientifique](build-graphe-7d-2-ui/non-regression/retours.log) · [Égalité historique](build-graphe-7d-2-ui/non-regression/egalite-scientifique.json) · [Rejeu 8C-R](build-graphe-7d-2-ui/rejeu-8c-r/concordance.json) · [Oracles](build-graphe-7d-2-ui/non-regression/runner-oracles.log)

Le build Next.js et le contrôle TypeScript passent. Les 724 tests Vitest existants et le test ciblé de la production signée passent. Le rejeu Chrome historique sur le build de production donne 12/13. Il reproduit l’écart déjà signalé sur `nativeRecovery` dans la comparaison de configuration 8B-UI. Les assertions historiques sont conservées. Un rafraîchissement du serveur de développement pendant un premier essai avait aussi interrompu la vérification de navigation du parcours natif. La navigation et les niveaux 1 et 2 passent dans le rejeu final. [Chrome historique](build-graphe-7d-2-ui/chrome-historique.json) · [Build Next.js](build-graphe-7d-2-ui/next-build.log)

## Lancement local

Depuis la racine, avec les dépendances Web déjà installées, les archives `build-graphe-7d-2-f/` et le runner historique 8C.2 disponibles.

```powershell
pwsh -File .\scripts\guiers\atelier-7d-2-ui.ps1
```

Ouvrir [la page de l’atelier](http://127.0.0.1:3000/guiers-natif). L’option `-ArchivesSeules` démarre le site sans service de simulation. Les paquets préparés se trouvent dans `web/apps/frontend/public/build-guiers-7d-2-ui/`. Un paquet exporté depuis l’interface peut être réimporté via **Importer une expérience préparée**. Pour relancer la concordance des valeurs après préparation, exécuter `node scripts/guiers/verify-7d-2-ui.mjs` sous Node 24.

## Limites et suite

La restitution et l’export se limitent aux expériences et séries archivées. L’exécution expérimentale depuis le navigateur est reportée. La validation numérique des scénarios porte sur un modèle expérimental et non calibré. L’attribution d’un effet à la croissance attend des paires qualifiées au même profil et au même quantum. Les droits d’usage des couches SIG réelles, le Typha, la positivité, les limites de flux, le contrat de quantum et les intégrations durables QSS-7 v5 et SSPRK restent ouverts. L’étape 9A pourra utiliser les transferts datés par pirogue ainsi que les distances et temps de navigation du programme. [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)
