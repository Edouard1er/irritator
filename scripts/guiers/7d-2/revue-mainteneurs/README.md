# Revue mainteneurs · QSS-7 v5 et couplage Guiers 7D.2

**Décision expérimentale.** Le banc 7D.2 lie l’archive P1 de 7D.1-Q à un exécutable isolé. Le programme court sur H est qualifié à un jour pour une pirogue et un filet. E0572 dépasse le seuil de flux à 7 jours et le témoin J conserve une limite de positivité. L’adoption de P1 et la modification du plancher public de 0,001 kg/km² demandent deux décisions distinctes. [Rapport 7D.2](../../../../GRAPHE_INCREMENT_7D_2_COUPLAGE_REACTION_DIFFUSION_PECHE.md) · [Décision 7D.1-Q](../../../../GRAPHE_INCREMENT_7D_1_Q_QUALIFICATION_QUANTUM.md)

## Témoin de calendrier et portée du patch

QSS-7 v5 vérifie que la durée d’une échéance restaurée est publiable et consommable à la date représentable. La revue couvre les résidus de racine et les jets juste avant et après la consommation. C0132 retrouve sa restauration dans la trajectoire H au quantum historique. C0234 restaure son échéance lorsqu’on rejoue son sac en fixture indépendante. À quantum plus fin sur H, C0430 diverge à coefficients égaux. P0 reste passif tandis que P1 consomme une durée positive d’environ `1,19345 × 10⁻¹⁶ j`. [Protocole v5](../../../../QSS7_V5_QUALIFICATION.md) · [Note moteur](../../../../QSS7_V5_MAINTAINER_NOTE.md) · [C0132 et C0234](../../../../build-qss7-v5/witness-t1.log) · [C0430](../../../../build-graphe-7d-1-q/calendrier/comparaison.json)

La comparaison racines v4/v5 porte sur 10 820 entrées, dont six différences expliquées par le diagnostic sur des durées sous-normales. Les classifications des 1 535 cas de consommation v4 restent identiques. Les 164 restaurations de la trajectoire historique passent le contrôle de publication. La qualification indépendante de 7D.1-Q couvre L6, 16 fixtures et H jusqu’à 100 jours en réaction-diffusion pour P1. [Corpus rejoué](../../../../build-graphe-7d-2/corpus-v5/verification.json) · [Corpus hexadécimal](../../../../scripts/qss7/restorations-v5.tsv) · [Rejeu des sondes](../../../../build-graphe-7d-2/temoins/rejeu.json)

## Reproduire et examiner

Le répertoire de preuves de revue contient les petites requêtes E1, RDH10, RDH13 avec confluence et J avec croissance, ainsi que les traces localisées de C0430 et E0572. Depuis la racine, la commande ci-dessous prépare le banc, épingle ses empreintes, reproduit les témoins et régénère les campagnes. Pour un témoin isolé, rediriger son fichier de requête vers l’entrée standard de `guiers-rdh.exe`. [Petits témoins](../../../../build-graphe-7d-2/revue-mainteneurs/) · [Cycle complet](../../../../scripts/guiers/7d-2/replay.ps1)

```powershell
& scripts/guiers/7d-2/replay.ps1
```

Le banc vérifie l’archive P1 exacte de 7D.1-Q et prépare des copies dans son propre dossier CMake. Les cas analytiques et les appels de récupération avec croissance éprouvent la livraison de jets et de lectures datées au même coordinateur. Comparer la neutralité des observateurs, les délais à coefficients égaux et les budgets sur des séries identiques. Le programme court sur H emploie 10 212 pas et un pic de 16,1 Mio. Les résultats longs de pêche avec `r=0` donnent un point de comparaison séparé. [Construction isolée](../../../../scripts/guiers/7d-2/CMakeLists.txt) · [Performances](../../../../build-graphe-7d-2/lac-final/qualification.json)

Une intégration durable demande la revue du calendrier et des erreurs de la pile QSS3, la preuve de reproductibilité sur les configurations prises en charge et l’évaluation distincte des programmes couplés en précision, charge et positivité. Le dépassement de flux et les deux jets de J fournissent des cas de contrôle pour cette revue. Ce dossier reste local. [Jet J avec croissance](../../../../build-graphe-7d-2/fixtures-final/J-r0.1-1j/result.json) · [Diagnostic E0572](../../../../build-graphe-7d-2/lac-final/H-rd-7/result.json)

## Suite 7D.2-F

Le rejeu d’E0572 retrouve le flux publié, la lecture après fermeture et les deux contributions opposées. À J6, l’erreur de trajectoire contribue à −0,001878011087530851 kg/j sur les −0,0018871599443888874 kg/j d’écart. Le dossier complémentaire donne les coordonnées, les identifiants natifs, les jets avec leur origine, les valeurs fermées et les résidus. Le raffinement expérimental à 0,00025 kg/km² qualifie les programmes documentés sur H et conserve le rejet de J à sept jours. [Rapport](../../../../GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md) · [Témoin compact](../../../../build-graphe-7d-2-f/revue-mainteneurs/E0572.json) · [Recette](../../7d-2-f/replay.ps1)
