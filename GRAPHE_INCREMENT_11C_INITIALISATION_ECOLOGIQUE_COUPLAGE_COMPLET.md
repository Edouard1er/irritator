# Irritator · Incrément 11C · Initialisation écologique et couplage natif

**Verdict GO sous réserves** pour les démonstrations sur H avec les paramètres historiques et les expériences comparées à sept jours. Les paramètres personnalisés ouvrent un domaine expérimental borné. L’échelle Viablab reste disponible pour préparer et examiner un état initial. Le lancement interactif à cette échelle est rejeté.

## 1. Départ et référentiel

Branche `atelier01`, départ `88a9a8324fb1f602e31556625e895706ea01ed0c`. Le commit scientifique `6a910c86c2b9ab7694f09a9df36d0699a3852021` de 10F-R.1 est présent dans le dépôt. Les actifs H représentent 405 mailles, 449 populations et 679 interfaces sur 220,122207973 km² d’eau. L’identifiant de population et son aire humide déterminent l’hydratation native. Les empreintes H, le contour HydroLAKES, le réseau nautique et les couches 11B sont ceux des livraisons précédentes. [Contrat H](web/packages/contracts/guiers-native-reference.json) · [Rapport 11B](GRAPHE_INCREMENT_11B_CARTOGRAPHIE_VILLAGES_PORTS_TYPHA.md)

## 2. Audit des modèles

| Étape | Constat et réemploi |
| --- | --- |
| 7A, 7A-BIS, 7A-TER et 7A-FINAL, 7B et 7C | Le compilateur générique hydrate le registre `Cell/Edge` dans `graph-generic.cpp`. Le lecteur de diffusion qualifié observe le stock continu et la densité du gain natif après fermeture de la date. Une masse globale précise peut coexister avec une erreur locale de densité et de flux. |
| 7D.1 et 7D.1-Q | Les résultats dépendent du noyau, du quantum surfacique, du calendrier et des petites populations. L6 documente une erreur du terme de production malgré un bilan précisément fermé. |
| 7D.2 et 7D.2-F | Le banc isolé dérive les opérateurs logistiques du registre, observe les jets de réaction et réutilise la pêche datée. E0572 motive le profil à 0,00025 kg/km². J reproduit le défaut de positivité près de l’épuisement. |
| 7D.2-UI | Le catalogue publie 24 archives natives. Les horizons et les verdicts appartiennent à chaque expérience archivée. |
| 8C.1 et 8C.2 | Le runner de production branche la diffusion et la pêche, puis ajoute le transfert natif entre stocks. Le contrat `CoupledResult` v1 fixe `growthPerDay` à zéro. |
| 10F-R.1, 11A et 11B | Les budgets, les contrats économiques et réflexifs, les lecteurs et les couches autorisées restent réutilisables. La matrice Desktop de 11B pilote la recette. |

[Compilation générique](web/engine/runner/graph-generic.cpp) · [Générateur du banc 7D.2](scripts/guiers/7d-2/stage.py) · [Flux 7D.2-F](GRAPHE_INCREMENT_7D_2_F_PRECISION_FLUX.md) · [Transfert 8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md)

## 3. Sources documentaires et provenance

Le cahier 11C attribue au tableau 2.1 des *Rapports d’activité de pêche* (p. 59 du PDF assemblé) les valeurs Viablab de 10 560 t de capacité, 1 000 t de seuil, 0,9 an⁻¹, 0,0001 de capturabilité historique, 0,8 d’accessibilité et 8 000 sorties maximales. Les documents ne font pas partie des fichiers suivis par Git. Ils sont cités ici d’après l’extrait du cahier des charges. Le plan CLPA Dagana 2026 y fournit des indications de production annuelle. La flotte de 306 pirogues et les filets de 3 km sont des références pour la suite du projet. L’unité du « 143 k » ancien reste indéterminée.

H reprend des paramètres expérimentaux historiques. Viablab reprend des hypothèses d’un modèle antérieur, avec une biomasse initiale explicitement saisie. Les quantités de production halieutique et le seuil de 1 000 t sont conservés dans leurs significations documentaires. La capturabilité Viablab relève d’une autre formulation d’effort. Le β spatial historique vaut 0,05 km/j. L’application affiche la provenance du profil.

## 4. Équations et unités

```text
B_i(0) = B_total · w_i · A_i / Σ(w_j · A_j)
K_i = κ · A_i, κ = K_total / Σ A_i
ρ_i = B_i / A_i
R_i = r_i · B_i · (1 − B_i / K_i)
D_i = Σ G_ij · (ρ_j − ρ_i)
H_i = Σ β_fi · L_fi · χ_f · ρ_i
dB_i/dt = s_R R_i + s_D D_i − s_H H_i
```

Unités physiques utilisées par le moteur. Masse en kg, aire en km², durée en jours, capacité surfacique et densité en kg/km², conductance en km²/j, filet en km, capturabilité en km/j et débit en kg/j. Une tonne vaut 1 000 kg. L’année conventionnelle de 365 jours donne `0,9 / 365 = 0,002465753424657534 j⁻¹`. La production nette est signée. Une valeur négative peut suivre un dépassement de capacité.

## 5. Préparation, distributions et reproductibilité

Le contrat commun prépare les poids et les masses à partir des 449 populations. Le frontend prépare uniquement l’aperçu. L’API recalcule l’état initial avec les mêmes fonctions avant compilation. La somme des masses et celle des capacités sont contrôlées à `10⁻⁹ kg + 10⁻¹² × total`. La densité uniforme emploie le poids unitaire, y compris sur les plus petites composantes. L’état de masse nulle est accepté. Un poids nul partout avec une masse cible positive est rejeté.

- **Historique H.** Les densités nord/sud de 20 et 5 kg/km² proviennent du fichier historique. L’affectation initiale suit le seuil UTM médian historique de 1 781 074,472789 m. Le profil reprend exactement les masses d’origine, soit 3 493,759238072793 kg, et κ = 100 kg/km².
- **Nord, centre et sud.** Les ordonnées proviennent des points représentatifs EPSG:32628. Les coupures sont aux tiers de l’intervalle de nordings, soit environ 1 771 028,888 et 1 791 120,058 m. La décision s’effectue sur l’ordonnée affine du graphe H, arrondie au millième dans la référence, avec les limites incluses dans le nord et le sud. La part de la zone varie entre 50 % et 100 %. Chaque part est répartie au prorata des surfaces de sa zone.
- **Aléatoire.** Le générateur `mulberry32-v1` utilise une graine entière non signée de 32 bits et des poids entiers positifs. Le tri ascendant des identifiants fixe l’ordre des tirages.
- **Manuel.** Les poids relatifs s’éditent dans un brouillon. La carte, la liste et la sélection du lac entier servent à définir des groupes. L’aperçu montre le total avant la validation explicite de la répartition. L’annulation restaure les poids validés. L’édition des réserves et la sélection écologique partagent la carte avec un seul mode de sélection actif.

L’empreinte SHA-256 couvre la version de préparation, les empreintes H, le mode, la graine et l’algorithme lorsque pertinents, ainsi que les identifiants et états `[B_i(0), K_i]` triés. La requête complète garde les poids, les unités physiques converties, le programme et la grille d’observation. [Préparation commune](web/packages/contracts/guiers-ecology.ts)

## 6. Couplage, bilans et contrats

`POST /api/v2/guiers-ecology/run` reçoit et renvoie le schéma 11C v1. La route historique `/api/v2/guiers-coupled/run` conserve son contrat v1. Le runner reste `--guiers-coupled` et active la construction et les observations supplémentaires seulement pour `ecology.reactionVersion = 1`. Le champ de résultat `parameters.growthPerDay` contient le taux effectivement câblé. Les réponses nouvelles rapportent séparément l’état initial, la production signée par population et globale, les flux intégrés par interface, les minima natifs et les mesures d’exécution.

Le constructeur réemploie la séquence d’opérateurs de 7D.2, qui calcule `rB − (r/κ/A)B²`, puis additionne le terme diffusif et soustrait la pêche sur le même intégrateur QSS3. Chaque flux diffusif a une incidence opposée aux deux extrémités. Le multiplicateur global règle les conductances. À zéro, le graphe omet ces échanges. Pêcherie désactivée signifie absence de pirogues, de trajets et de filets. Pêcherie activée avec β = 0 conserve le programme et son effort. L’API accepte les programmes existants et leurs réserves. Le panneau propose la référence et S0, S1, S2.

Le contrôle des stocks utilise `B_libre + B_filets + B_récupérée − R_cumulée − B_initiale`. Le contrôle local utilise `B_i + C_i − D_i,cumulée − R_i,cumulée − B_i(0)`. La production cumulée provient de l’intégrale de jets quadratiques des messages de réaction effectivement émis vers l’intégrateur. Les cumuls d’interface viennent des messages de flux. Les inventaires et transferts viennent du protocole natif QSS3/HSM. La collecte se fait aux dates physiquement fermées. Les minima prennent en compte les observations et les extrema des segments natifs contrôlés. Aucune correction d’affichage n’est appliquée aux stocks hors signe. [Runner](web/engine/runner/guiers-coupled.hpp) · [Lecture et contrôles API](web/apps/api/src/services/guiers-coupled.ts)

## 7. Configuration interactive et horizons

Le panneau propose les trois mécanismes, les distributions, les unités kg et tonnes, la capacité totale ou surfacique, les taux journalier et annuel, le seuil indicatif, le facteur de diffusion et β. L’intervalle de consultation et la vitesse de lecture appartiennent au lecteur. Le pas d’observation accepte 0,1, 0,25, 0,5 et 1 j. Le dernier résultat valide reste accessible après édition et réapparaît après rejet.

Le service ouvre 0,1 à 7 j et rejette une capacité surfacique hors 20–200 kg/km², une densité initiale au-delà de 40 kg/km², un taux actif supérieur à 0,1 j⁻¹, un facteur de diffusion actif supérieur à 2 et une capturabilité active supérieure à 0,05 km/j. Pour la réaction-diffusion active, les bornes sont resserrées à 20 kg/km² de densité initiale et 100 kg/km² de capacité surfacique, après le rejet du changement d’échelle ×2. Ces bornes filtrent les demandes. L’acceptation de toutes les valeurs intermédiaires n’a pas été établie. Le quantum surfacique vaut 0,00025 kg/km² avec croissance effective et 0,001 kg/km² pour les parcours sans croissance. Le quantum des captures garde 0,001 kg.

Les études directes à 30 et 60 j suivent séparément les témoins H acceptés à 7 j. Les deux prolongements à 30 j réussissent. À 60 j, leur flux dépasse 0,001 kg/j et arrête la progression. Les horizons 90 et 365 j restent hors du domaine interactif.

## 8. Qualification scientifique et échelles

Comparaison à la logistique analytique pour les populations isolées et aux deux BDF 7D.2 indépendants avec `(rtol, atol) = (10⁻⁹, 10⁻¹¹)` puis `(10⁻¹¹, 10⁻¹³)`. Les seuils stricts de 7D.2-F ont été appliqués sur les dates fermées. Les maxima sont 0,01 kg/km² sur la densité, 0,003 kg/km² sur le pic RMS pondéré, 0,01 kg sur la biomasse locale et les captures, 0,001 kg/j sur les débits, 0,10 kg sur la production locale et `10⁻⁴ × max(1 kg, M₀, Σ abs(R_i référence))` sur la production globale. Un écart maximal de stock global de `10⁻⁴ × max(1 kg, M₀)` complète les seuils. La comparaison à plus grande échelle garde ces seuils absolus. L’intervalle Viablab d’un jour a été joué avant son unique prolongement.

| Mécanismes sur H à 7 j | Témoin réduit | H historique |
| --- | --- | --- |
| État constant | Réussi | Réussi |
| Croissance seule | Réussi | Réussi |
| Diffusion seule | Réussi | Réussi |
| Pêche seule | Réussi | Réussi |
| Croissance et diffusion | Écart global en stock et en production | Réussi |
| Croissance et pêche | Réussi | Réussi |
| Diffusion et pêche | Réussi | Réussi. Égalité des séries physiques et de récupération avec la route historique S0 via TCP. |
| Couplage complet | Réussi | Réussi. Programme de référence, S0, S1 et S2. |

Les cinq témoins logistiques passent, y compris l’équilibre, le stock nul, `r=0` et le dépassement de capacité. Le témoin H de décroissance termine avec −2 182,473 kg de production nette. Le cas réduit réaction-diffusion dépasse le seuil relatif de stock, avec 1,7825 × 10⁻⁴, et l’erreur de production dépasse la borne, avec 0,004011 kg pour un stock total initial de 22,5 kg. Un bon bilan de conservation subsiste sur ce cas.

Sur H complet, l’erreur de densité maximale est d’environ 0,00843 kg/km² et celle de flux d’environ 0,000168 kg/j. Sur S0, le résidu global est inférieur à 6 × 10⁻¹² kg et le résidu local à 4 × 10⁻¹⁴ kg. L’écart maximal de quantité transférée est inférieur à 2 × 10⁻⁶ kg sur S0 à S2. Le témoin uniforme sur des surfaces différentes, β nul et les facteurs de diffusion 0, 0,5, 1 et 2 passent. L’API accepte un programme avec réserve compatible et renvoie `ACTIVE_RESERVE` pour une réserve active intersectant le filet.

Le changement d’échelle ×2 sur H dépasse les seuils stricts avec 0,01603 kg/km² et 0,01117 kg sur les maxima locaux. Les quatre hypothèses Viablab à 1 000, 3 000, 5 280 et 8 000 t, avec 10 560 t de capacité, passent à un jour sur une densité uniforme avec croissance et diffusion. Le premier témoin passe aussi à sept jours. La campagne ne couvre pas la pêche à cette échelle ni les gradients élevés Viablab. Le témoin J reste un rejet natif avec et sans croissance, vers 1,019 et 1,013 j. Les réponses rejetées sont conservées.

[Protocole et oracle](scripts/guiers/qualifier-11c.py) · [Résultats détaillés](build-atelier-11c/science-final/qualification.json) · [Journal de qualification](build-atelier-11c/science-final.log)

## 9. Budgets et performances

Les protections historiques restent en place. Le programme est borné à 100 filets, 300 trajets et 10 000 étapes. L’écologie borne le graphe à 449 populations, 679 interfaces et 1 000 contributions de filet. Les plafonds restent 500 000 pas physiques, 2 000 micro-pas par date, 1 000 000 de valeurs, 512 Kio de configuration de pêche native et 24 Mio de réponse. Le serveur de démonstration donne 35 s au processus.

| Production Windows x64 | Temps natif total | Réponse native | Pic mémoire du processus |
| --- | ---: | ---: | ---: |
| H croissance locale, 7 j | 35 ms | 286 426 octets | 12,3 Mio |
| H réaction-diffusion, 7 j | 138 ms | 584 849 octets | 16,4 Mio |
| H complet S0, 7 j | 225 ms | 830 388 octets | 21,2 Mio |
| H complet S2, 7 j | 226 ms | 993 371 octets | 22,9 Mio |
| H complet S0, 30 j, banc direct | 800 ms | 2 696 589 octets | 27,9 Mio |

Pour H complet S0 à sept jours, la construction prend 5,8 ms, l’initialisation 80,0 ms, la boucle 138,0 ms et la collecte écologique 1,8 ms dans la boucle. Les compteurs sont de 10 491 modèles, 13 713 connexions, 54 179 pas, 434 354 transitions, 214 233 messages et au plus 224 micro-pas par date. Ce sont des mesures ponctuelles sous charge de qualification. Le contrat publie aussi le temps de préparation API. Le rapport JSON conserve les volumes et les phases de chaque essai.

## 10. Non-régression et preuves Desktop

Le moteur a été recompilé en Release et ses 21 tests CTest passent, dont les 16 exécutables indisponibles dans les livraisons 11A et 11B. Les neuf bancs C++ ciblés du runner, les 114 tests Node du runner, les 130 tests API dont la recette TCP 11C, les 737 tests Vitest et les 26 tests SIG passent. TypeScript valide l’API et le frontend. Le SIG utilise Python 3.12.16, Shapely 2.2.0, GEOS 3.14.1, pyproj 3.8.0, PROJ 9.8.1 et pyshp 3.1.9. Le rejeu 10F retrouve les concordances entre HTTP et le calcul direct, dont le collectif et la sélection de modèles. [CTest moteur](build-atelier-11c/ctest-moteur-complet.log) · [CTest runner](build-atelier-11c/ctest-runner.log) · [Runner Node](build-atelier-11c/runner-node.log) · [Recette API et TCP](build-atelier-11c/api-final.log) · [Vitest](build-atelier-11c/vitest.log) · [SIG](build-atelier-11c/sig.log) · [Rejeu 10F](build-atelier-11c/rejeu-10f.log)

Les 13 tests Chromium Desktop passent sur la version de production, à 1366 × 768, 1920 × 1080 et 2560 × 1440. La recette couvre les paramètres, les conversions, la graine, l’édition manuelle, le dernier résultat valide, les raccourcis et le plein écran. La suite 11B couvre les noms de villages et de ports, la collecte locale, l’import/export, les conflits cartographiques et les couches SIG. Les scripts anciens comportant un changement vers une largeur de téléphone sont écartés. Le mode atelier donne la priorité à la carte et aux indicateurs en plein écran. La vérification sur un vidéoprojecteur physique reste à faire. [Recette Playwright Windows](build-atelier-11c/playwright-final.log) · [Captures Desktop](build-atelier-11c/playwright-final)

## 11. Démonstration et commandes PowerShell

Depuis la racine, avec un terminal de développement Visual Studio x64 et Ninja, compiler un moteur apparié et le runner. Sur le poste de recette, la compilation du runner utilise l’archive de 10F-R.1 et le moteur 11C est compilé séparément pour le rejeu CTest.

```powershell
cmake -S . -B build-atelier-11c/moteur -G Ninja -DCMAKE_BUILD_TYPE=Release -DWITH_GUI=OFF
cmake --build build-atelier-11c/moteur -j 3
ctest --test-dir build-atelier-11c/moteur --output-on-failure
cmake -S web/engine/runner -B build-atelier-11c/runner -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$((Resolve-Path build-atelier-11c/moteur).Path)"
cmake --build build-atelier-11c/runner --target irritator-runner
./scripts/guiers/atelier-11c.ps1 -Verifier
./scripts/guiers/atelier-11c.ps1
```

Utiliser un répertoire de compilation neuf si `runner` est déjà configuré avec une autre archive moteur. `-Runner` accepte le chemin de l’exécutable compilé dans ce répertoire. Le lanceur accepte `-Node`, `-SansNavigateur` et `-ArchivesSeules`. Les ressources sont locales après installation des dépendances. Le démarrage conserve `http://127.0.0.1:4420/guiers-natif` et le port API 4421. Pour changer de port ou de nom d’hôte, exporter `guiers-ports-v1.json` dans l’éditeur 11B à l’ancienne adresse, ouvrir le nouvel atelier puis importer le fichier dans le même éditeur.

Ouvrir **Configuration écologique du lac**, examiner l’aperçu de H, simuler la croissance, puis relancer avec la diffusion. Activer la pêcherie et sélectionner S0 pour comparer le stock libre, la production et les captures. Utiliser **Mode atelier** et **Plein écran · Carte écologique** pour la projection. Le résultat indique les mécanismes exécutés et la provenance du calcul.

```powershell
$node11C = (Get-Command node.exe).Source
New-Item -ItemType Junction -Path build-atelier-11c/node_modules -Target (Resolve-Path web/node_modules).Path
& $node11C web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir build-atelier-11c/api
& $node11C scripts/guiers/preparer-11c.mjs build-atelier-11c/api build-atelier-11c/science-final
python -B scripts/guiers/qualifier-11c.py --runner build-atelier-11c/runner/irritator-runner.exe --output build-atelier-11c/science-final --progression
$env:IRRITATOR_RUNNER = (Resolve-Path build-atelier-11c/runner/irritator-runner.exe).Path
& $node11C --test build-atelier-11c/api/apps/api/tests/guiers-ecology.test.js
Push-Location web/apps/frontend
$env:FRONTEND_URL = 'http://127.0.0.1:4420'
$env:IRRITATOR_PLAYWRIGHT_REPORT = '../../../build-atelier-11c/playwright-final.json'
& $node11C node_modules/@playwright/test/cli.js test guiers-11c.spec.ts guiers-11b.spec.ts --output ../../../build-atelier-11c/playwright-final
Pop-Location
```

La recette BDF requiert un Python équipé de NumPy et SciPy. Le témoin J utilise les requêtes du dossier de preuves 7D.2-F quand elles sont disponibles. Créer la jonction uniquement pour un répertoire 11C qui n’en possède pas déjà. Conserver le port 4420 pour la collecte. Les tests de production ont utilisé 4434 et 4435 pour cohabiter avec le lancement local de développement.

## 12. Traçabilité et suites

| Demande | État | Preuve ou limite |
| --- | --- | --- |
| Audit préalable, H et coexistence 11B | Implémenté et qualifié | Rapports repris, actifs H vérifiés, rejoués sur les trois dimensions. |
| Profils, unités, aperçu, distributions, édition et reproductibilité | Implémenté et qualifié | Tests du contrat et recette Desktop. Les poids manuels sont relatifs. |
| Croissance, diffusion, pêche indépendantes et transfert | Implémenté et qualifié sur H | Huit témoins historiques, S0–S2 et réserves en TCP. |
| Qualification universelle des paramètres libres | Implémenté partiellement | Bornes et contrôles natifs. Échec du témoin réduit de réaction-diffusion au critère global et du ×2 sur H. |
| Domaines longs et grande échelle | Implémenté partiellement | Témoins prolongés en banc direct. Viablab reste en aperçu. |
| Essais sous projection physique et confrontation terrain | Non implémenté | Recette Desktop réalisée sous Chromium Windows. Documentation Viablab issue du cahier transmis. |
| Modification du réseau, effets du Typha, nouvelles campagnes ou reprise | Non implémenté | Hors périmètre 11C. |
| Revoir l’unité de « 143 k » | Bloqué | Documentation fournie sans unité confirmée. |

Pour 11D, qualifier chaque famille de programmes multipériodes avec les dates de fermeture exactes, l’effort, les transferts et les trois stocks. Avant d’étendre les profils, éprouver les gradients documentaires, la petite maille et les réserves au nouveau niveau de biomasse. Utiliser les rejets ×2 et J comme critères de progression et maintenir les plafonds et la visibilité des erreurs.
