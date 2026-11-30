# Recette de l’expérience logistique spatiale V2.2

**27 novembre 2026 · Windows · branche modelisation-spatiale**

Dans [Irritator local](http://localhost:3000), ouvrir **Niveau 2 — Lac de Guiers → Expérience logistique spatiale**. Par défaut, **Silhouette du lac** ouvre **HP · HydroLAKES tronqué** à **1 000 m** dans la session sans profil enrichi. Sélectionner **500 m** pour changer de grille. Les paramètres écologiques sont conservés. La sélection, les résultats et la lecture temporelle repartent du jour 0 sur le nouveau domaine.

Depuis la racine du dépôt, utiliser le lanceur habituel. Arrêter la session avec `-Stop` avant de changer de profil.

~~~powershell
pwsh -NoProfile -File .\scripts\start-local-guiers.ps1 -Background
~~~

## Origine de l’ancienne silhouette

Le mode historique géré par [logistic-lake-experiment.tsx](web/apps/frontend/components/simulation/logistic-lake-experiment.tsx) appelle `/api/logistic-lake` via `configureLake`. La [route Next.js](web/apps/frontend/app/api/logistic-lake/route.ts) lit `lac-de-guiers.hydrolakes.geojson`, le contour d’affichage HydroLAKES complet. `lakeMeshFromGeoJson` découpe ce contour selon les dimensions proportionnelles à l’emprise, dont 36 × 18. Le libellé affiché est construit par `LogisticLakeGrid` à partir de ces dimensions. [logistic-lake.ts](web/examples/logistic-lake.ts) · [logistic-lake-grid.tsx](web/apps/frontend/components/simulation/logistic-lake-grid.tsx) · [lake-exploration.ts](web/apps/frontend/lib/simulation/lake-exploration.ts)

Le maillage historique sert aussi à construire les modèles exécutés. `lakeDomain` répartit les **300 km² conventionnels** d’après les fractions humides, construit un modèle QSS3 par cellule et regroupe les requêtes en lots que `runLakeBatches` envoie au runner natif via Fastify. L’interface historique reste disponible sous **Silhouette du lac · démonstration historique**. [logistic-grid.ts](web/examples/logistic-grid.ts) · [logistic-lake-run.ts](web/examples/logistic-lake-run.ts)

## Périmètre, provenance et disponibilité des couches

**HP** désigne la configuration intermédiaire. La chaîne SIG V2 projette l’extrait HydroLAKES 1.0, objet 1520, en UTM 28N puis en conserve la partie au nord de **1 767 012,9478467978 m**. Le seuil est fourni comme paramètre numérique de recherche dans la mission V2.2. La coupe conserve **184,524930 km²** et retire **35,597278 km²**. HydroLAKES est attribué à Messager et al. (2016) et distribué sous CC BY 4.0. Le tracé SWBD/SRTM est historique et la limite de travail reste candidate. [HydroLAKES](https://www.hydrosheds.org/products/hydrolakes) · [Préparation du périmètre](scripts/guiers/experiment_perimeter.py)

La préparation de HP lit l’extrait HydroLAKES, son manifeste et le seuil fourni. Les champs thématiques valent `null`. Le paquet contient les contours, les cellules et les parties aquatiques dans un dossier local ignoré par Git. La préparation réutilise les fonctions V2 et met en cache les résultats par empreinte des entrées. Les quatre graphes H/HP concordent exactement avec leurs homologues géométriques H/HP_PLUS audités en V2.1, nœuds, géométries, longueurs et voisinage compris.

| Configuration | Disponibilité dans l’expérience |
| --- | --- |
| **HP** | Ouverture par défaut avec le lanceur sans pièce documentée. Le contour et les grilles utilisent HydroLAKES et la coupe candidate. |
| **H** | HydroLAKES intégral, disponible pour comparaison. |
| **HP_PLUS** | Premier choix si le paquet enrichi est autorisé et validé. Les couches complémentaires suivent les contrôles V2.1. |
| **E**, **H_PLUS** | Comparaisons activées par le même paquet local autorisé. |
| **Profil synthétique** | `-Synthetic` rend les variantes fictives sélectionnables et les identifie à l’écran. HP reste l’ouverture par défaut. |

Aucune pièce couvrant l’usage des couches complémentaires réelles n’était disponible pour la recette. Les 35 villages sources, dont 27 dans le masque, les 4 réserves candidates et les 5 zones de Typha théorique relèvent des résultats V2.1. Leur activation réelle attend la pièce documentée. Le contrôle des versions, des empreintes, de l’origine navigateur et de la boucle locale est conservé. [Recette V2.1](RECETTE_LOCALE_SIG_GUIERS_V2_1.md) · [Routes SIG](web/apps/api/src/routes/local-guiers.ts)

| HP | 1 000 m | 500 m |
| --- | ---: | ---: |
| Cellules actives | 288 | 967 |
| Pleines | 97 | 508 |
| Partielles | 191 | 459 |
| Parties aquatiques | 311 | 996 |
| Arêtes de `water_parts_v1` | 499 | 1 728 |
| Composantes connexes | 1 | 1 |
| Écart entre la somme des cellules et l’aire du domaine | 3,58 × 10⁻⁷ m² | 2,98 × 10⁻⁷ m² |

La carte s’ajuste au contour actif. Le zoom, le déplacement, le recentrage et la sélection réutilisent la carte du référentiel. La couche **Coupe sud** affiche en ocre l’eau exclue. Les sous-composantes, les liens de voisinage et les thèmes disponibles se règlent indépendamment. Une sélection donne l’identifiant métrique, la surface et la fraction en eau, puis les parties avec leurs voisines. Le graphe décrit la connectivité géométrique. Les conditions de navigabilité restent à qualifier.

## Correspondance entre le SIG et Irritator

- **Une cellule aquatique agrège ses parties** et fournit un identifiant stable et une aire en m². Cet identifiant est utilisé par la carte, le sélecteur et les résultats. Le générateur remplace les deux-points par des soulignements pour l’identifiant du runner. L’observation de l’atome suffixé `-N` restitue la biomasse de cette cellule.
- Les masses du modèle sont en kg et le temps en jours. L’interface saisit les densités en kg/km² et les convertit en kg/m². La capacité `Kᵢ` est le produit de la densité de capacité par la surface d’eau de la cellule. Le taux est en j⁻¹ et le quantum vaut `max(10⁻⁹ kg, 3 × 10⁻⁷ Kᵢ)`.
- **Densité uniforme** donne `B₀ᵢ = ρ₀ Aᵢ`, où `ρ₀` est la densité initiale moyenne et `Aᵢ` l’aire en eau. **Biomasse uniforme** donne la même part du total initial à chaque cellule et peut dépasser la capacité des cellules très partielles. **Rapport B/K uniforme** applique `ρ₀ / ρK` à chaque capacité. Avec la capacité surfacique constante de cette mission, ce choix donne la même densité initiale que le premier.
- Les gradients linéaire et sigmoïde nord-sud reprennent les profils historiques avec l’indice nord UTM et les surfaces en eau réelles. Le profil linéaire renormalise les poids surfaciques. La sigmoïde ajuste son centre à la masse initiale totale cible. À intensité nulle les deux profils retrouvent la densité uniforme. Les paramètres biologiques restent expérimentaux et demandent un étalonnage.
- L’équation autonome `dBᵢ/dt = r Bᵢ (1 − Bᵢ/Kᵢ)` est exécutée par Irritator. Les lots passent par le proxy Next.js et Fastify en H/HP, ou la route SIG locale en E/H_PLUS/HP_PLUS. Le contrat vérifie la correspondance entre les observations et les requêtes. La lecture utilise les observations natives au pas d’un jour. Lorsque le moteur déduplique un plateau, l’interface répète la dernière valeur identique émise par le runner. La biomasse totale somme les observations locales. La densité divise cette somme par la surface aquatique. Les flux intercellulaires et aux frontières sont nuls.
- **Modèle natif DEVS/QSS3 → Exporter les lots DEVS** donne les requêtes et la correspondance des identifiants. Les résultats actifs sont liés à la configuration, à la résolution, à l’empreinte du référentiel et aux paramètres. Un changement de domaine ou d’entrée invalide les courbes et arrête la lecture. La comparaison relance le moteur avec les mêmes entrées et une densité uniforme.

[Générateur et lecture du résultat](web/examples/guiers-logistic.ts) · [Parcours intégré](web/apps/frontend/components/simulation/guiers-logistic-experiment.tsx)

## Mesures et captures Chrome

La recette observe les requêtes du navigateur avec Irritator et son adaptateur **0.1.0**. Elle vérifie l’identité et les paramètres de chaque observation à partir du référentiel, puis compare les biomasses de l’interface aux sommes natives. Le taux de croissance est fixé à **0,05 j⁻¹** et l’horizon à **8 jours**.

| Scénario | Populations | Lots natifs | Jour 0 (kg) | Jour 8 (kg) |
| --- | ---: | ---: | ---: | ---: |
| Densité uniforme à 1 000 m, avec 500 kg/km² au départ et 1 000 kg/km² à capacité | 288 | 16 | 92 262,465 | 110 472,797 |
| Gradient sigmoïde à 500 m, avec 360 kg/km² au départ et 1 200 kg/km² à capacité | 967 | 54 | 66 428,975 | 84 642,171 |
| Densité uniforme de comparaison à 500 m avec les mêmes paramètres | 967 | 54 | 66 428,975 | 86 358,434 |

Une simulation complémentaire de deux jours a attribué **95,411029 kg** à chacune des **967** cellules à 500 m. Les **188** cellules au-dessus de leur capacité initiale ont toutes vu leur biomasse diminuer.

| Vérification | Capture |
| --- | --- |
| Ouverture à 1 000 m et densité uniforme | [01 · Périmètre et configuration](local-sig-guiers/v2-2-captures/01-perimetre-1000m-densite-uniforme.png) |
| Aire retirée au sud | [02 · Coupe sud](local-sig-guiers/v2-2-captures/02-coupe-sud.png) |
| Carte lors de la lecture de la série native | [03 · Lecture à 1 000 m](local-sig-guiers/v2-2-captures/03-lecture-native-1000m.png) |
| Parties aquatiques et interfaces à 500 m | [04 · Graphe à 500 m](local-sig-guiers/v2-2-captures/04-maillage-et-graphe-500m.png) |
| Gradient, cellule sélectionnée et trajectoires natives comparées | [05 · Résultats à 500 m](local-sig-guiers/v2-2-captures/05-gradient-500m-resultats-natifs.png) |
| Couches et simulation du jeu de test synthétique | [06 · Profil de test](local-sig-guiers/v2-2-captures/06-profil-de-test-couches.png) |

[Mesures brutes](local-sig-guiers/v2-2-captures/mesures.json) · [Scénario Playwright](web/apps/frontend/tests/e2e/guiers-logistic-experiment.spec.ts)

## Tests et limites

- Les neuf tests géomatiques existants, les 678 tests unitaires frontend et les 48 tests ciblés de l’API et du runner ont réussi. Le typage TypeScript est contrôlé pour le frontend et l’API.
- Le parcours Chrome vérifie la géométrie, la coupe sud, les deux résolutions, les distributions, la sélection directe, le zoom, la modification des paramètres, les simulations natives, la lecture, la pause, la remise au jour 0, l’export DEVS et l’invalidation des résultats par changement de grille.
- Les parcours historiques vérifiés couvrent les deux niveaux, la persistance des scénarios et des brouillons, l’atlas, l’import V2, les paramètres de la grille indépendante, le domaine constant et l’ancienne silhouette avec le runner natif. Les tests historiques sélectionnent explicitement leur mode. L’assertion sur la coupe V2 vérifie le tracé SVG et son épaisseur, y compris pour le segment horizontal du jeu de test. [Campagne Chrome](local-sig-guiers/v2-2-parcours.json) · [Parcours final et import V2](local-sig-guiers/v2-2-parcours-final.json) · [Relance réussie du domaine constant](local-sig-guiers/v2-2-domaine-constant.json)
- Les deux parcours du profil synthétique ont réussi. Dans l’expérience, ils vérifient les sélections E, H_PLUS et HP_PLUS, l’affichage des trois thèmes, le gradient linéaire et le plateau natif à biomasse nulle. Le parcours SIG V2.1 vérifie en plus la restitution dans Territoire. [Résultats Playwright du profil synthétique](local-sig-guiers/v2-2-synthetique.json)
- Le modèle de la mission reste autonome par cellule. La recette porte sur Windows et Chrome et sur le périmètre candidat. La qualification empirique et l’activation du paquet réel enrichi restent à établir.

La session locale est restée ouverte avec le périmètre HP. Le frontend renvoie HTTP 200, le runner natif est connecté et le profil enrichi est désactivé dans cette session.

Irritator est resté sur **modelisation-spatiale**, au HEAD initial `eca340a35ea1fc772c91986011451377516d0a5b`. Aucun commit, push, merge, rebase ni création de branche. Le dépôt scientifique est resté propre sur `master`, à `e17bc25f18b11d7fa6074ec411749ad606767a76`.
