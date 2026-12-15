# Installation reproductible de l’Atelier à Mbane

Qualification du 15 décembre 2026. [Installation et dépannage](README.md) · [Inventaire](RESSOURCES_MBANE.md) · [Message à transmettre](COURRIEL_MBANE.md) · [Mesures](preuves-mbane.json)

## Périmètre et méthode

La branche locale, `origin/atelier01` et la branche distante étaient initialement à `f490c49472f605c08a2905b3886362296d701466`. Les deux clones indépendants ont été créés depuis GitHub, dans un répertoire Windows neuf et dans le système de fichiers Linux de la distribution WSL2 MbaneQA. Le clone de recette limite l’historique pour économiser de l’espace.

```bash
git clone --depth 1 --shallow-submodules --recurse-submodules -b atelier01 https://github.com/Edouard1er/irritator.git mbane
```

Pour tester avant publication, les clones ont intégré les commits candidats par `git fetch` puis `git merge --ff-only` depuis le dépôt de développement. Seuls les objets Git ont été transférés. Aucun binaire, environnement Python, cache npm, archive privée ni ancien répertoire de compilation n’a été copié. Le code qualifié correspond à `af5b40d1d4922edf2cf1839a27635eb973a0d43d`. Les corrections ont été reconstruites dans ces clones au cours de l’essai. Le workflow [Atelier Mbane](.github/workflows/mbane.yml) effectue une nouvelle installation à partir du dépôt publié.

## Changements

1. Les scripts Bash et PowerShell utilisent le même code Node 24 pour la configuration, les empreintes, les appels à CMake, les budgets, le lancement et l’arrêt. La compilation cible seulement `libirritator` et `irritator-runner` en Release C++20, sans GUI ni `-march=native`. Windows détecte Visual Studio. Les chemins dérivent du dépôt et le suffixe `.exe` dépend de la plateforme.
2. Les données nécessaires aux anciennes routes et à Mbane sont intégrées et contrôlées par SHA-256. Les quatre grilles fines sont identiques octet pour octet aux lots qualifiés. Les 83 ressources gzip représentent 590 759 363 octets après décompression. Les 34 autres scénarios du kit sont contrôlés également. Les données originales du poste et les dossiers personnels restent distincts.
3. GCC 13 interprétait deux constructions de `binary_reader` comme des déclarations. Les accolades suppriment cette ambiguïté. La sonde `--describe` pouvait fermer le tuyau POSIX avant une écriture vide de Node. La fermeture sans écriture pour les commandes sans entrée élimine cet échec. La comparaison stricte du catalogue et des capacités reste active.
4. Le superviseur démarre les deux processus sur la boucle locale, attend les endpoints directs et le proxy Next.js, puis exécute `verifier-mbane.mjs`. Il surveille ses enfants, utilise le fichier d’arrêt Fastify et limite les signaux aux processus qu’il a créés. Les journaux sont séparés par session. Les budgets de lancement reprennent ceux de Mbane dans `atelier-11d-1.ps1`.
5. Les archives interactives originales I01 et I02 dépendent de l’empreinte du binaire Windows d’origine. L’installation exécute leurs configurations via Fastify avec le nouveau runner, compare les masses aux jours 2, 4 et 7 à 10⁻⁸ kg, suspend P001 et exige un rejeu local exact. L’API sert ces deux versions locales. Les fichiers sources restent conservés. Une archive personnelle produite sur un autre exécutable reste consultable après import compatible, sans garantie de reprise binaire.

## Environnements

| Élément | Linux | Windows |
| --- | --- | --- |
| Système | Ubuntu 24.04.5 LTS x86_64, WSL2, noyau 6.18.58.1-microsoft-standard-WSL2 | Windows x64, MSVC 19.52.37032 |
| Construction | GCC 13.3.0, CMake 3.28.3, Ninja 1.11.1 | Visual Studio 2026, CMake 4.0.3, Ninja |
| Web | Node 24.24.0, npm 11.21.3, Next.js 16.4.6 | Node 24.24.0 installé séparément du Node 26 système |
| SHA-256 du runner | `ebcaa6e10d46595c541095cc330770b8476accf12c7764fa0ebdcf6ae896ed00` | `6f8d7f573d137e9b42de41ad51bc87d995f2947af3f8fffac1d0024591af6c8a` |

Le contrôle ELF et `ldd` sous Ubuntu identifient le chargeur Linux, libstdc++, libm, libgcc_s et libc. Le runner s’exécute dans le système Linux. Aucun appel à PowerShell ou à un programme Windows n’est requis. Les empreintes des contrats bruts diffèrent avec les fins de ligne de Git. La normalisation CRLF vers LF du clone Windows donne exactement l’empreinte Linux `f2f6b3eb30272c2c1625e7049e41163d3c33fa718fe5494c3f0331be85e19d68`. Les empreintes réelles restent enregistrées. Aucun conflit de casse n’a été détecté dans les chemins suivis.

## Contrôles scientifiques

Le script `node scripts/mbane/check.mjs` relit le catalogue et les cartes des cinq grilles, puis exécute à nouveau quatre scénarios. Il vérifie les dates, les états initiaux, le nombre de pirogues, les empreintes des charges natives des campagnes, l’identité du runner et les séries numériques. P02 et P07 du kit donnent la même charge native. Ce sont deux entrées du catalogue et un même programme numérique de 150 affectations. R01 interdit la pose dans ZP08. Le contrôle vérifie que les affectations évitent ce placement.

Les premiers essais ont rejeté l’égalité quasi exacte entre compilateurs sur L02. Les écarts de calcul flottant et le franchissement des seuils QSS peuvent modifier les dates internes d’événements. La cause exacte de chaque différence d’arrondi n’a pas été isolée. Les critères de comparaison interplateforme ont été définis après examen des écarts. Ils valent pour ces témoins H-1000 avec q = 0,001 kg/km² et D = 0,05 km²/j.

- Dates et longueurs actives identiques. Densité dans une enveloppe expérimentale de deux quantums (un de chaque côté), soit 0,002 kg/km². Biomasse par cellule à 0,002 kg pour des mailles de 1 km² au plus.
- Flux à 4qD = 0,0002 kg/j, tenant compte des deux extrémités d’une interface de la grille historique. Les intégrales, productions et totaux sont comparés à 0,0001 kg (0,1 g), les contributions de pêche à 10⁻⁷ dans leurs unités respectives.
- Les contrôles internes de positivité, les résidus locaux et globaux sous 10⁻⁸ kg et les contrôles d’identité ne changent pas. Le rejeu d’une exportation locale conserve l’égalité exacte des séries de masse. Ces seuils de comparaison empiriques ne sont pas une borne d’erreur générale du solveur.

### Résultats mesurés

Les quatre nouveaux calculs représentent 1 154 430 valeurs comparées par plateforme aux mêmes archives, dont les deux charges identiques P02 et P07. Sous MSVC, tous les écarts mesurés aux archives sont nuls. Les différences de GCC par rapport à ces archives donnent donc directement les écarts Linux–Windows. Les masses sont exprimées en kg. Les colonnes de capture indiquent les cumuls en fin de simulation.

| Cas | Biomasse finale Linux | Biomasse finale Windows | Captures Linux | Captures Windows |
| --- | ---: | ---: | ---: | ---: |
| L02, 30 j | 168365,6269015064 | 168365,6268966635 | 0 | 0 |
| P02, 10 pirogues, 30 j | 167354,80333976477 | 167354,8033398148 | 4212,245833048128 | 4212,245833079918 |
| P07, récurrence, 30 j | 167354,80333976477 | 167354,8033398148 | 4212,245833048128 | 4212,245833079918 |
| R01, réserve, 5 j | 119788,51911143094 | 119788,51911143094 | 723,3152103323196 | 723,3152103323193 |

Sur l’ensemble des dates, les maxima absolus sont de 5,593 × 10⁻⁶ kg pour les séries de masse, de 0,001493 pour les composantes des cellules et de 0,00004825 kg/j pour les flux (valeurs arrondies). Le résidu global maximal de ces quatre scénarios vaut 3,06 × 10⁻¹⁰ kg sous Linux et 3,49 × 10⁻¹⁰ kg sous Windows. Il mesure la conservation au sein d’une exécution, indépendamment de la différence entre les deux trajectoires.

Le script `verifier-mbane-05.mjs` a également terminé sur les deux plateformes. Sur ses 13 campagnes enregistrées, les empreintes des entrées natives coïncident et le plus grand écart de captures vaut 1,03 × 10⁻¹² kg par excès. Le plus grand résidu global observé, 1,46 × 10⁻⁹ kg, concerne H-500 avec 20 pirogues. Ce contrôle couvre notamment les fermetures temporaires, la suppression d’une réserve et les filets déjà posés.

## Vérification fonctionnelle

Un deuxième passage de `setup` sur les deux clones a revérifié les données sans refaire les installations npm. Ninja a indiqué `no work to do` pour la bibliothèque et pour le runner. Pour reproduire la qualification scientifique étendue après le [démarrage rapide](README.md), exécuter depuis la racine sous Linux. Sous Windows, ajouter le suffixe `.exe` au chemin du runner pour la dernière commande.

```bash
node scripts/mbane/check.mjs
node scripts/guiers/verifier-mbane-05.mjs build-mbane/runner/irritator-runner http://127.0.0.1:4421 build-mbane/qualification-05 web/dist/packages/contracts
```

Le démarrage, l’arrêt et le redémarrage ont abouti sur les deux systèmes. Le test H-500 du lancement a réalisé une croissance et une campagne de trois pirogues avec six cycles. Les deux services répondent sur les ports 4420 et 4421. Les [mesures de recette](preuves-mbane.json) conservent les identifiants des calculs, les empreintes, les résidus et les durées des tests du navigateur.

Les 32 tests de processus sont passés sur chacun des deux systèmes. Trois tests chronométrés sous Windows ont d’abord échoué pendant les compilations simultanées. La reprise sans compilation concurrente a réussi avec les mêmes seuils.

La suite `atelier-mbane-finale.spec.ts` couvre les trois écrans de bureau (1366 × 768, 1920 × 1080 et 2560 × 1440), la projection, les commandes clavier et souris, les paramètres, la carte, les légendes, la lecture temporelle, les comptes et les réserves. Elle ouvre et importe chacun des 36 fichiers, teste l’intervention en cours de simulation et rejoue un export dans un nouveau profil. L’ouverture des 36 archives ne signifie pas que les 36 campagnes ont été recalculées. Sur la vue d’ensemble du lac, certains noms restent rapprochés.

Les 12 tests Chromium sont passés en 4 min 24 s sous Ubuntu et en 2 min 42 s sous Windows (durées arrondies). Le détail par test figure dans le fichier de mesures.

## Domaine expérimental et limites

- **Garde-fous configurables** — Le runner applique un Job Object sous Windows et `RLIMIT_AS` sous Linux. Sur Ubuntu, la lecture de `/proc/<pid>/limits` pendant une session a confirmé 1 610 612 736 octets. L’espace d’adressage virtuel et la mémoire engagée Windows sont des métriques différentes. Fastify vérifie aussi la mémoire disponible et la capacité des files. Avec les budgets par défaut, le contrôle préalable demande 1 536 + 4 × 160 + 256 = 2 432 Mio disponibles. Un refus est explicite.
- **Limites historiques** — Le plafond GitHub de 100 Mio par fichier ne borne aucune flotte. P10 et P11 sont distribués compressés. Les délais de Playwright s’appliquent aux tests. Lors du premier passage l’import P10 a dépassé 15 secondes. P08, P10 et P11 sont maintenant testés dans des profils indépendants, avec 90 secondes d’attente d’interface. Les plafonds HTTP, les budgets de simulation et le modèle restent inchangés.
- **Capacité démontrée** — Les cinq cartes sont vérifiées. Les campagnes de 10 pirogues pendant 30 jours, les expériences interactives et le témoin H-500 à 1 335 populations ont été exécutés. L’affichage H-50 à 92 914 populations ne garantit pas la faisabilité d’une campagne longue sur cette grille. L’essai de recherche H1-06 à 2 Gio hors profil Mbane reste réservé à la plateforme disposant de la sonde de mémoire engagée Windows. Linux refuse cet essai exceptionnel. La limite ordinaire de 1 536 Mio reste en vigueur.
- **Contraintes de la station** — Une première compression des grandes archives en mémoire et une compilation MSVC en parallèle d’un build Next.js sous WSL ont épuisé la mémoire disponible (C1060 côté MSVC). L’extraction est effectuée en flux. La compilation de l’atelier plafonne les travailleurs Next.js à deux. Le build MSVC a abouti en reprenant avec un compilateur. Cela ne démontre aucune limite matérielle de la simulation.
- **Couverture** — Debian 13 est une cible documentée. La distribution effectivement testée est Ubuntu 24.04.5. Clang, ARM, les outils de recherche historiques hors parcours Mbane et les interfaces mobiles ne font pas partie de cette recette.
