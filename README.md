# Atelier à Mbane · Irritator Web

Cette application de recherche permet d’explorer la croissance et la diffusion de la biomasse, les pêcheries du lac de Guiers, les réserves et les revenus. Elle reprend l’atelier participatif du 8 décembre 2026 à Mbane. Les scénarios servent à discuter des hypothèses avec les participants. Les résultats ne constituent pas des prévisions de prises.

## Démarrage rapide sous Linux

Utiliser une machine 64 bits, Git, Bash, Node.js **24.x** avec npm ≥ 10, un compilateur C++20 (GCC ≥ 13 recommandé), CMake ≥ 3.20 et Ninja ≥ 1.10. Prévoir une connexion Internet à l’installation, plusieurs Go libres et de préférence 8 Go de RAM ou plus. Installer ces outils avant le clonage, puis exécuter depuis un terminal ordinaire.

```bash
git clone --recurse-submodules -b atelier01 https://github.com/Edouard1er/irritator.git
cd irritator
bash scripts/setup.sh
bash scripts/start.sh
```

Ouvrir [Atelier à Mbane](http://localhost:4420/guiers-natif/atelier-mbane?demo=atelier). Le démarrage attend les services et exécute deux simulations témoins. Le navigateur peut ensuite fonctionner hors connexion. Aucun conteneur, environnement Python ni bureau graphique Irritator n’est nécessaire.

```bash
bash scripts/stop.sh
bash scripts/start.sh
```

### Prérequis Ubuntu et Debian

Ubuntu 24.04 LTS et Debian 13 fournissent un GCC adapté. Sur une distribution plus ancienne, vérifier `c++ --version` et installer un compilateur C++20 récent avec sa bibliothèque standard. Le chemin qualifié est GCC. Clang peut être sélectionné avec `CXX=clang++` avant la première configuration. Vérifier la disponibilité d’une bibliothèque standard récente.

```bash
sudo apt-get update
sudo apt-get install -y git build-essential cmake ninja-build ca-certificates curl xz-utils
```

Si `node -v` ne donne pas `v24.x`, installer Node 24 via le gestionnaire de versions habituel ou utiliser ce bloc pour Linux **x86_64**. Il installe la distribution officielle dans le compte courant. L’empreinte provient des [sommes publiées par Node.js](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt).

```bash
(
  set -eu
  cd "$(mktemp -d)"
  curl -fSLO https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-x64.tar.xz
  echo 'e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17  node-v24.24.0-linux-x64.tar.xz' | sha256sum -c -
  mkdir -p "$HOME/.local"
  tar -xJf node-v24.24.0-linux-x64.tar.xz -C "$HOME/.local"
)
export PATH="$HOME/.local/node-v24.24.0-linux-x64/bin:$PATH"
node -v
npm -v
```

Reprendre la ligne `export PATH` dans les nouveaux terminaux ou l’ajouter à `~/.profile`. Les paquets apt servent uniquement à installer les outils. Les scripts ne dépendent pas d’apt.

## Windows x64

Installer [Git](https://git-scm.com/download/win), [Node.js 24](https://nodejs.org/dist/v24.24.0/), [PowerShell 7](https://github.com/PowerShell/PowerShell), CMake et Visual Studio 2022 récent ou 2026 avec « Développement Desktop en C++ », SDK Windows et outils CMake C++ incluant Ninja. Ouvrir PowerShell 7. Le script détecte Visual Studio via `vswhere`. Un terminal développeur x64 déjà configuré convient également.

```powershell
git clone --recurse-submodules -b atelier01 https://github.com/Edouard1er/irritator.git
cd irritator
./scripts/setup.ps1
./scripts/start.ps1
```

Pour redémarrer, exécuter `./scripts/stop.ps1` puis `./scripts/start.ps1`. La même [page de démonstration](http://localhost:4420/guiers-natif/atelier-mbane?demo=atelier) est utilisée.

## Services et scénarios

| Élément | Rôle |
| --- | --- |
| [Next.js sur 4420](http://localhost:4420/guiers-natif/atelier-mbane?demo=atelier) | Carte, contrôles, lecteurs temporels, comptes et stockage du navigateur |
| [Fastify sur 4421](http://127.0.0.1:4421/api/v1/health) | Validation, préparation des expériences, contrôle des processus et des résultats |
| [Catalogue des grilles](http://127.0.0.1:4421/api/v2/guiers-ecology/references) | Empreintes, populations et interfaces H-1000 à H-50 |
| [Bibliothèque](http://127.0.0.1:4421/api/v2/guiers-campaign/mbane-examples) | 36 scénarios du kit et 27 exemples de qualification |
| `build-mbane/runner/irritator-runner[.exe]` | Exécutable natif lié à la bibliothèque C++ Irritator, échanges JSON avec Fastify |

Dans **Scénarios enregistrés**, ouvrir une famille, puis **Ouvrir L02** pour la croissance et la diffusion ou **Ouvrir P07** pour les départs récurrents. **Simuler** ou **Lancer la campagne** effectue un nouveau calcul. Consulter **Revenus** après une campagne. Les fichiers `.mbane.json` sont importables et exportables. Les deux exemples interactifs du catalogue sont recalculés pour le binaire local, avec vérification du rejeu. Les archives originales restent dans `KIT_ATELIER_MBANE/01_SCENARIOS`.

Les scénarios personnels et ports du navigateur sont liés au profil et à l’origine. `localhost` et `127.0.0.1` ont des stockages distincts. Exporter ses scénarios avant de changer de machine. Les expériences natives sont conservées dans `.guiers-experiments/`, modifiable via `GUIERS_EXPERIMENTS_DIR`. Conserver ce dossier. Le rejeu interactif contrôlé et les instantanés exigent l’empreinte exacte du binaire qui les a créés.

## Vérification et mises à jour

Relancer `setup` après avoir arrêté les services et mis à jour le dépôt. Le script vérifie les sous-modules, les ressources et les versions, compile en Release via Ninja, installe les deux arbres npm avec `npm ci` et construit l’API et le frontend. Ninja, les empreintes des sources et les fichiers de verrouillage évitent les reconstructions inutiles.

Depuis la racine, services démarrés, les commandes suivantes fonctionnent sous Linux et Windows.

```sh
node scripts/mbane/check.mjs
cd web
node --test dist/apps/api/tests/process.test.js
cd ..
```

La première commande compare L02, P02, P07 et R01 aux archives de l’atelier et écrit `build-mbane/science.json`. La seconde teste le protocole, les délais, l’annulation et les processus. La sonde de démarrage écrit `temoin.json` à côté de `api.log`, `web.log` et `session.log` dans `build-mbane/logs/<id>/`. L’identifiant courant figure dans `build-mbane/session.json`. La provenance de la compilation figure dans `build-mbane/installation.json`.

Recette graphique facultative sur ordinateur, depuis la racine sous Linux. Pour Windows, utiliser Chrome installé et définir `$env:FRONTEND_URL = 'http://localhost:4420'` dans PowerShell avant la commande Playwright.

```bash
cd web/apps/frontend
npx playwright install --with-deps chromium
FRONTEND_URL=http://localhost:4420 npx playwright test atelier-mbane-finale.spec.ts --timeout=120000 --trace off
```

## Dépannage et domaine de validité

- **Port occupé** — Arrêter la session de ce clone avec `stop`. Les scripts refusent de tuer un autre service. Les deux ports sont réservés à la boucle locale.
- **Mémoire pendant la compilation** — Fermer les autres compilations et relancer avec `CMAKE_BUILD_PARALLEL_LEVEL=1 bash scripts/setup.sh` ou `$env:CMAKE_BUILD_PARALLEL_LEVEL = '1'` dans PowerShell. Le calcul natif conserve ses garde-fous.
- **Fichier manquant ou altéré** — Vérifier `git status` et les empreintes de l’[inventaire](resources/mbane/inventory.json). Sauvegarder séparément les scénarios modifiés. Relancer `setup` pour réextraire les ressources manquantes fournies en gzip.
- **Refus de calcul** — Lire la ressource demandée et disponible dans le diagnostic. Le profil de lancement prévoit 1 536 Mio par runner, 160 Mio de réponse et 180 s pour les calculs synchrones. Les limites de mémoire, d’observations, d’horizon et de durée restent actives. Une configuration fine peut être trop coûteuse même si la carte s’affiche.
- **Interprétation** — Les quantums QSS introduisent une approximation numérique. Les comparaisons entre compilateurs utilisent des tolérances explicites. Le contour HydroLAKES est historique, les ports et réserves expérimentaux et les paramètres socioéconomiques hypothétiques. La disponibilité des cinq grilles ne qualifie pas toute combinaison de flotte, de durée et de résolution.

Voir l’[inventaire des données](RESSOURCES_MBANE.md), le [rapport d’installation et de qualification](INSTALLATION_REPRODUCTIBLE.md), les [consignes du kit](KIT_ATELIER_MBANE/GUIDE_SOURCE_ATELIER_MBANE.md) et la [documentation du moteur](README.adoc).
