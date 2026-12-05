# Irritator · Incrément 10F · Atelier Web des comportements réflexifs

Branche `diffusion`, référence `22da84df5496c94452595b95531e12bf384ef4ef`. L’atelier est accessible dans `/guiers-natif` via **Atelier pêche et décisions**. Le raccourci `/guiers-natif?atelier=1` ouvre directement ce parcours. La recette utilise le binaire final 10E.1 et le superviseur 10D pour agir sur le lac.

## Couverture initiale

| Capacité | Disponible dans /guiers-natif avant 10F | Preuve native ou archive |
| --- | --- | --- |
| Géographie, navigation, réserves, filets, diffusion et captures | Carte, SIG, éditeurs, lecture temporelle, pêche programmée et récupération native 8C.2 | Recettes 7A–8C |
| Économie et décision financière | Réévaluation 9A sur traces et archives | Comptes natifs 9A-N et autorisations de départ 9B.1 depuis les scripts |
| Choix spatial P0–P3, mémoire individuelle | Aucun lancement ni fiche décisionnelle | Compilateur, runner et cartes 9B.2–9B.3 |
| Anticipation, M0 à M2 et redistribution | Aucune | Campagnes et cartes 9B.4, 10A, 10B |
| Persistance, interactions P2 et sélection | Aucune | Campagnes et cartes 10B-P, 10C, 10D |
| Croissance | 24 archives avec registre et comparaisons | 7D.2-F et 7D.2-UI |
| Fonctionnement local | Lanceur 7D.2-UI avec 8C.2 par défaut | Cartes autonomes et bancs natifs |
| E1-A et E1-B | Aucun raccordement à H dans le Web | Banc d’architecture 10E.1 |

[Matrice datée de l’implémentation](build-graphe-10f/audit-initial.md) · [Critères 10F](scripts/guiers/CRITERES_10F.md)

## Profils de l’atelier

Les valeurs sont synthétiques, les positions et le graphe utilisent le référentiel H historique. Les résultats décrivent des expériences sans croissance sur sept jours. Les 24 archives avec croissance s’ouvrent depuis leur entrée propre. Les tarifs, le solde initial, la consommation et la part vendue sont modifiables et déclenchent le statut exploratoire. Les dates, géométries et paramètres physiques sont fixés par la variante.

| Profil | Acteurs | Variantes et limites | Source |
| --- | ---: | --- | --- |
| Pêche programmée | 1 | Deux cycles imposés en A, témoin historique du cas 1-P1 | 9B.2 |
| Choix de la zone | 1 | P0 à P3 et essai P2 avec fermeture temporaire, deux occasions | 9B.2 |
| Apprentissage | 1 | P2 ou P3, fixe ou avec révision à α = 0,5, trois occasions | 9B.3 |
| Anticipation | 1 | P2, M0 ou M1, horizon 1 ou 2, répétition ou programmes mixtes à horizon 2 | 10A |
| Les poissons se déplacent | 1 | P2, M2, γ = 0,25, programmes mixtes et horizon 2 | 10B |
| Représentation persistante | 1 | P2, M1 ou M2, reconstruction, persistance ou assimilation à α = 0,5 | 10B-P |
| Deux pêcheurs | 2 | C décalé, P2, M1 et M2 persistants et trois occasions par compte. Le respect du délai dépend du poste. Le résultat historique et ses deux fiches sont également lisibles dans l’atelier. | 10C |
| Changement de représentation | 1 | P2, trois occasions, bibliothèque M0–M2, modèle initial M0, α = 0 | 10D |

Le profil complémentaire **Départ selon l’argent disponible** exerce le contrat 9B.1 sur les deux cycles programmés du témoin 9B.2. Cette combinaison est exploratoire. Un solde initial de 20 000 FCFA permet de voir un départ, puis un refus pour manque de fonds.

## Raccordement et lectures

`POST /api/v2/guiers-atelier/run` accepte une variante déclarée et les conditions économiques des comptes. Le compilateur utilise les outils de pêche, de navigation et de choix spatial existants. Les entrées du profil collectif reconduisent les empreintes de filets et le décalage de 10C. L’API contrôle l’identité des décisions, l’admissibilité du domaine et la cohérence des émissions. Le runner publie les décisions, les comptes, la prospective et les observations physiques. La restitution vérifie les activités contre les émissions et les dates natives. L’API conserve la trace originale des émissions et le plan effectivement transmis.

La première lecture présente les options envisagées et les activités réalisées, la carte, la fiche de chaque compte et les valeurs en kg et FCFA. Le mode scientifique donne accès aux états synthétiques, candidats, dates, micro-pas, écritures et provenance du moteur. Les valeurs absentes apparaissent avec un tiret. Les échecs prospectifs sont signalés sur les occasions concernées et un résultat HTTP incomplet laisse la dernière expérience visible. Les erreurs techniques ont leur diagnostic distinct.

Les comparaisons conservent une référence en mémoire. Les différences sont détectées sur les facteurs effectivement transmis. Les erreurs d’anticipation sont affichées uniquement sur des cycles appariés par acteur, date, action et identité de trajet. Les exports 10F contiennent la configuration, et selon l’option la trace, le résultat, le référentiel et l’identification du runner. L’importation vérifie l’empreinte du paquet et marque les résultats importés.

## Démarrage des ateliers

Depuis la racine du dépôt sous PowerShell, avec les dépendances locales préparées et le binaire final 10E.1 disponible.

```powershell
.\scripts\guiers\atelier-10f.ps1
```

Ouvrir [l’atelier local](http://127.0.0.1:3000/guiers-natif?atelier=1) dans Chrome, choisir un profil, puis lancer. Le script reprend le lanceur historique. Il affiche le chemin et l’empreinte SHA-256 du binaire après une simulation de capacité 10D. Pour choisir un autre binaire, fournir `-Runner` avec son chemin. Le budget natif est de 30 s et la marge du délai de processus couvre la sérialisation et le transport.

### Préparation hors ligne

Préparer les dépendances Node 24 et les deux dossiers `node_modules` de Web sur le poste participant. Copier le binaire et ses dépendances natives, les ressources `public/geography`, les archives 7D.2-UI préparées et le dossier `public/guiers-atelier-archives` préparé par le premier lancement en direct. Il contient les cartes HTML autonomes et le paquet collectif 10C. Les cartes HTML peuvent être ouvertes directement dans Chrome. Pour accueillir aussi les imports 10F et les archives avec croissance depuis le site local, lancer la commande suivante.

```powershell
.\scripts\guiers\atelier-10f.ps1 -ArchivesSeules
```

Le contrôle du binaire, l’exécution et les téléchargements sont locaux. Les couches SIG autorisées se chargent depuis les fichiers de l’atelier ou depuis le service local selon leur préparation.

## Résultats de la recette

La prise en charge 10D a été vérifiée sur le binaire `build-graphe-10e-1/runner-final/irritator-runner.exe`, SHA-256 `851d2a87c36394e14d04bbf79eb685bd02c58545d0aa43c981491e27b6318972`. Les 25 configurations historiques recompilées sont identiques aux entrées de leurs bancs. Sur 26 variantes tentées, 25 concordent entre l’API et le même exécutable en direct, dont le cas exploratoire de départ conditionnel. Sur ces 25 exécutions, le moteur prend de 0,132 à 5,843 s, le service local de 0,480 à 6,353 s et le trajet HTTP complet de 0,529 à 6,404 s. La restitution navigateur est mesurée séparément du temps moteur et affichée en mode Scientifique. [Entrées](build-graphe-10f/identite-entrees.json) · [Concordances et temps](build-graphe-10f/concordance-web-native.json)

| Recette | Résultat |
| --- | --- |
| WEB0 | Navigation historique, parcours couplé et entrée des archives contrôlés dans Chrome. Les 24 paquets avec croissance concordent avec leurs JSON et CSV natifs. |
| WEB1–WEB2 | Programme témoin, départ conditionnel, choix et apprentissage exécutés dans Chrome. Les variantes de choix et d’apprentissage sont concordantes via l’API. |
| WEB3–WEB5 | M0 et M1 à horizons 1 et 2, M2 et persistance. Les variantes proposées concordent avec les entrées et sorties natives historiques. Chrome affiche les candidats et les transferts. |
| WEB6 | La requête P2 collective est identique à celle de 10C. Les tentatives Web sur ce poste ont échoué au seuil prévu. En direct, deux passages mesurent 27,594 s et 32,923 s. Le second conserve la trace complète et concorde avec les décisions, les comptes et les séries historiques. Le paquet issu du runner historique 10C conserve les deux fiches et son identification d’origine. |
| WEB7 | Chrome restitue M0–M0–M2 et B–B–A, les trois prévisions, les scores et les observations. |
| WEB8–WEB9 | Cinq requêtes incompatibles sont refusées par l’API. La fermeture temporaire et la comparaison sont exercées dans Chrome. |
| WEB10 | Chrome charge le parcours interactif avec les origines distantes bloquées. La carte HTML 10D et la restitution archivée 10C s’ouvrent avec l’API bloquée. Le lanceur `-ArchivesSeules` a aussi été vérifié dans Chrome avec son port API fermé. Les vues à 390 px et plein écran sont capturées. |
| WEB11 | Les délais réels du collectif renvoient une erreur 504. Un délai injecté dans la recette vérifie la conservation du dernier résultat et de la référence. |
| WEB12 | Export, rechargement vérifié par empreinte et affichage de la provenance importée dans Chrome. |

[Recette Chrome](build-graphe-10f/chrome-final.json) · [Ordinateur](build-graphe-10f/ordinateur.png) · [Mobile](build-graphe-10f/mobile.png) · [Projection](build-graphe-10f/projection.png) · [Fiches du collectif archivé](build-graphe-10f/collectif-archive.png) · [Archives seules](build-graphe-10f/archives-seules.png) · [Essais de budget collectif](build-graphe-10f/budgets-collectifs.jsonl) · [Concordance directe du collectif](build-graphe-10f/collectif-direct-concordance.log)

Les bancs 9B.2, 9B.3, 10A, 10B, 10B-P, 10C et 10D ont été rejoués avec le binaire final. Les suites natives de redistribution, sélection et primitives événementielles passent. La suite Vitest passe avec 728 tests, dont les 725 historiques. Les analyses strictes TypeScript du front et de l’API passent. Les 37 exports économiques 9A ont les mêmes empreintes SHA-256 et nombres d’écritures que les exports historiques. Les autres qualifications de campagnes des incréments précédents restent celles de leurs rapports. [Vitest](build-graphe-10f/vitest.log) · [Primitives natives](build-graphe-10f/ctest.log) · [Sérialisation](build-graphe-10f/serialisation.log) · [Économie](build-graphe-10f/identite-economie.log) · [Archives avec croissance](build-graphe-10f/concordance-archives.json)

## Reproduction des preuves

Les preuves sont conservées dans [build-graphe-10f](build-graphe-10f/). Le script `verify-10f.mjs` compare d’abord toutes les entrées à leurs requêtes historiques puis compare les décisions, émissions, écritures, récupérations et séries aux sorties du même runner exécuté directement. Le script de recette Chrome bloque les origines HTTP distantes et teste également l’indisponibilité de l’API.

```powershell
& .\build-guiers-tools\node.exe scripts/guiers/verify-10f.mjs
Push-Location web/apps/frontend
$env:IRRITATOR_PLAYWRIGHT_REPORT = '../../../build-graphe-10f/chrome.json'
& ../../../build-guiers-tools/node.exe node_modules/@playwright/test/cli.js test guiers-10f.spec.ts --output ../../../build-graphe-10f/chrome-traces
Pop-Location
```

Les quatre diagnostics TS2379 ont été corrigés par omission de `netId` sur les écritures qui n’ont pas de filet. Le test de sauvegarde et rechargement des quatre paramètres réels et des quatre paramètres entiers est intégré à `test-mod-to-sim`. Les graphes, lois écologiques, prototypes prospectifs et budgets d’événements des expériences restent ceux des références.
