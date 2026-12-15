[Irritator · Atelier à Mbane sur GitHub](https://github.com/Edouard1er/irritator/tree/atelier01)

**Prérequis Linux** — Ubuntu 24.04 LTS ou Debian 13, Bash, Node.js 24.x avec npm, Git, GCC 13 ou plus récent, CMake et Ninja. [Installation de Node.js 24 si nécessaire](https://github.com/Edouard1er/irritator/blob/atelier01/README.md#prérequis-ubuntu-et-debian).

```bash
sudo apt-get update
sudo apt-get install -y git build-essential cmake ninja-build ca-certificates curl xz-utils
git clone --recurse-submodules -b atelier01 https://github.com/Edouard1er/irritator.git
cd irritator
bash scripts/setup.sh
bash scripts/start.sh
```

**Prérequis Windows** — Git, Node.js 24.x avec npm, PowerShell 7, CMake et Visual Studio avec les outils C++ x64, le SDK Windows et Ninja.

```powershell
git clone --recurse-submodules -b atelier01 https://github.com/Edouard1er/irritator.git
cd irritator
./scripts/setup.ps1
./scripts/start.ps1
```

[http://localhost:4420/guiers-natif/atelier-mbane?demo=atelier](http://localhost:4420/guiers-natif/atelier-mbane?demo=atelier)
