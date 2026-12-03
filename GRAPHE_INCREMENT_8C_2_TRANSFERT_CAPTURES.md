# Irritator · Graphe 8C.2 · Transfert natif des captures

Le transfert est exécuté dans le calendrier Parallel DEVS par composition d’atomes existants. Sur la fixture de 20 kg, la pirogue récupère **0,975413357 kg à 12 h**, puis **0,927851238 kg à 24 h**. Le filet reste actif après la relève et s’arrête au retrait. Les séries écologiques et les opérations de pêche concordent exactement à toutes les dates servies dans les 57 configurations 8C-R rejouées sur H. [Critères préalables](scripts/guiers/CRITERES_8C_2.md) · [Qualification des fixtures](build-graphe-8c-2/fixtures/qualification.json) · [Qualification sur H](build-graphe-8c-2/lac/qualification.json)

## Audit de départ

Le 3 décembre 2026, `HEAD`, `origin/diffusion` et la branche distante lue via le connecteur GitHub concordaient sur `59b4c5b12afa6ee3b29f27edfbf2c196f95d8db2`. La branche était `diffusion`. L’index et la copie de travail étaient propres. L’accès direct Git par HTTPS a échoué dans l’environnement de recette. [Référence distante](https://github.com/Edouard1er/irritator/commit/59b4c5b12afa6ee3b29f27edfbf2c196f95d8db2)

| Mécanisme audité | Responsabilité existante reprise |
| --- | --- |
| 8A et 8B | Le service compile les trajets et horaires. Une chaîne native `constant → queue` émet l’arrivée sur le port d’opération du HSM. Les états prêt, immergé actif, immergé après relève et retiré gouvernent les émissions natives. Les filets sont rattachés à une pirogue et à une unité propriétaire. [8A](GRAPHE_INCREMENT_8A_MOBILITE.md) · [8B](GRAPHE_INCREMENT_8B_ACTIVITES_PECHE.md) |
| 8C.1 | L’émission de pose alimente le gain d’effort avec 1. Le retrait y envoie 0. La relève laisse cet effort inchangé. Le débit de capture est branché sur le cumul QSS3 filet–population et, via la somme des prélèvements, sur le stock libre correspondant. Le parcours historique observe les cumuls continus après fermeture et attribue les récupérations par différence. [8C.1](GRAPHE_INCREMENT_8C_COUPLAGE_PECHE.md) |
| Observation | La sortie physique QSS3 publie un jet quantifié destiné aux modèles couplés. Le dernier jet aval peut être antérieur à l’opération. La lecture passive du coordinateur évalue l’état continu à une date fermée. Les ports dédiés de `state_observer` demandent et reçoivent une évaluation datée de ce même état dans le calendrier natif. [Protocole QSS](lib/include/irritator/qss-probe.hpp) · [Observation datée](web/engine/runner/dated-qss-observation.hpp) |
| 8B-R et 8C-R | Le service refuse un programme incompatible avant d’appeler le runner. Les bornes de réserve alimentent la grille d’observation. La politique A autorise le retrait à la fermeture et la pose à la réouverture si l’ensemble du programme est admissible. La politique B contrôle aussi le trajet et les présences. Les flux diffusifs traversent les frontières protégées. [8B-R](GRAPHE_INCREMENT_8B_R_RESERVES.md) · [8C-R](GRAPHE_INCREMENT_8C_R_EXPERIMENTATION_RESERVES.md) |
| 8C-N.1 et 8C-N.2 | J documente le passage du jet et du débit en domaine négatif. SSPRK constitue un prototype natif expérimental avec ses propres limites de bilan et de pas. Le build 8C.2 lie le moteur historique 7A-FINAL et conserve son diagnostic `NUMERICAL_DOMAIN`. [8C-N.1](GRAPHE_INCREMENT_8C_N_POSITIVITE.md) · [8C-N.2](GRAPHE_INCREMENT_8C_N2_NATIF.md) |
| Niveaux 1 et 2, viabFishSng | Le niveau 1 mobilise Schaefer avec une capturabilité mensuelle par unité d’effort. Le niveau 2 distingue géographie, activités déclarées et hypothèses d’effort ou d’accès. Dans la copie locale viabFishSng `e17bc25f18b11d7fa6074ec411749ad606767a76`, M0 ajoute le cumul journalier plafonné au capital à chaque relève. V comptabilise la capture de la relève et débite aussi un entretien quotidien. Le compte de masse de 8C.2 fournit une base pour le futur modèle économique. [Niveau 1](web/apps/frontend/ATELIER_NIVEAU1.md) · [Niveau 2](NIVEAU2_INCREMENT_2_3_C.md) · [Matrice viabFishSng](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md) |

## Modèle physique et registre des transferts

Pour une portion de longueur $L_{fi}$, $H_{fi}=\beta_{fi} L_{fi}\chi_f\rho_i$, $\dot B_i=D_i-\sum_f H_{fi}$ et $\dot C_{fi}=H_{fi}$. Chaque cumul QSS3 $C_{fi}$ continue au cours des immersions successives. La quantité retenue est $N_f=C_f-P_f$, avec $C_f=\sum_i C_{fi}$ et $P_f$ la somme des débits enregistrés par le filet. À la relève ou au retrait, le filet débite $N_f(\tau^-)$ et la pirogue associée crédite la même quantité, au même instant. Le retrait met aussi l’effort à zéro. Le stock récupéré demeure dans le compte de la pirogue. Pour cet incrément, le bénéficiaire est la pirogue associée à l’engin. Le contrat identifie distinctement le propriétaire, la pirogue opératrice, le bénéficiaire et la pirogue porteuse. [Composition native](web/engine/runner/guiers-recovery.hpp) · [Contrat](web/packages/contracts/guiers-coupled.ts)

Le bilan vérifie $\sum_i B_i+\sum_f N_f+\sum_p P_p=M_0$ et $C_{total}=\sum_f N_f+\sum_p P_p$. Le cumul historique sert à la seconde identité et au bilan cellulaire $B_i+\sum_f C_{fi}-\int D_i=B_i(0)$. La masse dans le filet et la masse récupérée forment ensemble le terme de capture du bilan historique. Pour chaque réserve fixe, l’égalité des séries de stock, d’intégrale diffuse et de capture par population implique l’égalité des bilans locaux publiés en 8C-R.

| Responsabilité | Entrée, état, transition et sortie |
| --- | --- |
| `FishingNet` | Le HSM traite le jeton d’arrivée. Une relève acceptée émet sur le port 1, un retrait sur le port 2. Une émission prête part au micro-pas suivant à durée nulle. Entre opérations le HSM est passif. |
| `CaptureAccumulator` | Chaque QSS3 intègre le débit historique. Répondre à une requête datée lit $X,u,\mu,p_u$ à partir de `physical_origin`. L’échéance de quantification et les coefficients physiques ne changent que sur une transition physique. |
| Somme filet | Un `event_tag` par portion identifie la requête à `state_observer`. Un opérateur natif fournit au réducteur `campaign_aggregate` le nombre de portions attendues. Le réducteur attend toutes les réponses, somme par ordre de clé et se passive après avoir émis le cumul. Un filet sans portion produit un cumul nul. |
| `CatchTransfer` | Un `event_operator` soustrait le dernier cumul mémorisé. Le nouveau cumul et la commande de calcul arrivent ensemble. `value_memory` renvoie le nouveau cumul sur l’entrée du terme précédent au micro-pas suivant. L’opérateur ne recalcule qu’à la commande suivante. Le seul message de différence est routé vers les deux comptes. |
| `NetInventory` et `FisherInventory` | Un `counter` par filet additionne ses débits et un `counter` par pirogue additionne les crédits, y compris plusieurs messages dans un même sac. Ils restent passifs entre opérations. L’inventaire du filet se lit à date fermée par différence du cumul continu et du compte débité. L’inventaire de la pirogue est la somme native des crédits. |

### Confluence et précision

À une même date, les sorties imminentes précèdent le routage des sacs et les transitions. L’arrivée alimente le HSM. Ses sorties pilotent en parallèle les branches de l’effort et de la récupération. Si la requête datée arrive avec une échéance ou un changement de débit, QSS3 traite sa transition physique en premier et évalue la valeur continue à cette date. Si le nouveau débit arrive à un micro-pas ultérieur, son effet sur l’intégrale de la date est de durée nulle. Le morceau gauche reste consommé une seule fois. La clôture du sac de réponses précède l’émission vers les deux registres et le runner ne lit les états droits qu’après épuisement des micro-pas. Le moteur trie les sacs par contenu et le réducteur trie les portions par clé. Les opérations simultanées du même filet sont rejetées. Chaque filet admis ouvre au plus une récupération par date. Les bornes de réserve gardent la sémantique préalable de 8B-R.

Le runner observe les émissions effectivement routées, associe chaque transfert à une seule sortie HSM et contrôle les inventaires à la fermeture de la date. L’API rattache le message à l’identifiant stable `transfer:<id de sortie>`. Elle vérifie indépendamment l’accroissement de capture, les comptes et les bilans. Les limites à gauche du bénéficiaire et du bilan du lac portent sur le sac entier d’une date simultanée. Elles associent les états natifs fermés et la masse du sac. Elles sont signalées dans l’export. Les limites droites sont servies aux dates natives après fermeture.

À la fermeture d’un filet, le cumul lu après propagation peut différer du cumul lu lors de la réponse QSS3 par l’arrondi du morceau gauche. La borne de correction de lecture est $8\,\epsilon\max(C_f,P_f)$, avec $\epsilon$ l’écart entre 1 et le binaire64 suivant. Elle s’applique aux résidus d’inventaire négatifs dans cette borne et à la lecture d’un filet vidé ou inactif. Un résidu hors borne à une date de vidage ou une quantité transférée négative fait échouer la simulation. La correction s’applique à la lecture de l’inventaire. Le maximum mesuré sur H est $3,55\times10^{-15}$ kg. Près de 249 688 kg cumulés, deux dates séparées d’un ULP livrent un accroissement de $5,82\times10^{-11}$ kg. Des accroissements inférieurs à la résolution des cumuls peuvent s’arrondir à zéro. [Grands cumuls proches](build-graphe-8c-2/fixtures/L-large-close.json)

## Fixtures et oracle indépendant

Cellule isolée d’aire 1 km², biomasse initiale de 20 kg, longueur 2 km, capturabilité 0,05 km/j et pose à $t=0$. L’oracle analytique utilise $B(t)=20e^{-0,1t}$ jusqu’au retrait et $C(t)=20-B(t)$. Le témoin de relève fait avancer une file native depuis $0,375$ j jusqu’à $0,5$ j. L’observation se prolonge jusqu’à $1,25$ j pour contrôler l’arrêt des prélèvements.

| Opération | Biomasse libre analytique / native (kg) | Transfert analytique / natif (kg) | Retenu après (kg) | Récupéré cumulé natif (kg) |
| --- | ---: | ---: | ---: | ---: |
| Relève à 0,5 j | 19,024588490 / 19,024586643 | 0,975411510 / 0,975413357 | 0 | 0,975413357 |
| Retrait à 1 j | 18,096748361 / 18,096735404 | 0,927840129 / 0,927851238 | 0 | 1,903264596 |

Sur la fixture analytique, l’écart maximal transfert–différence de cumuls natifs vaut $4,44\times10^{-16}$ kg, et le résidu maximal immédiatement avant et après opérations vaut $3,55\times10^{-15}$ kg. Les grilles de 0,05 j et 0,025 j retrouvent les mêmes inventaires et bilans aux dates communes. L’uniformisation de 8C.1 fournit l’oracle indépendant des autres fixtures. Toutes satisfont les seuils de trajectoire. [Trace analytique](build-graphe-8c-2/fixtures/analytic.json) · [Banc](scripts/guiers/verify_experiment_8c_2.mjs)

| Cas | Résultat |
| --- | --- |
| C2-A à C2-D | Inventaires nuls à effort nul. Les 1,903264596 kg restent dans le filet sans récupération. La relève seule maintient la capture. Après retrait, effort, débit et retenu sont nuls. |
| C2-E à C2-H | Quatre relèves et retraits successifs sans recouvrement dans E. Deux filets concurrents créditent le même compte à la même date dans F. Trois portions alimentent le transfert unique dans G. Le filet réemployé dans H conserve son historique et récupère 3,625409861 kg. |
| C2-I | Relève, retrait et deux poses à la première échéance nominale de quantification. Les deux pirogues conservent leur compte et plusieurs filets peuvent le créditer à la même date. Les séries historiques sont identiques avec et sans branche de transfert. Inverser l’ordre de déclaration des sorties retrouve les mêmes séries et émissions de transfert. |
| C2-J et C2-K | Le retrait natif à la fermeture sous A vide le filet. Les crédits sont conservés jusqu’à la nouvelle pose à la réouverture. La relève interdite et la variante stricte sous B renvoient `ACTIVE_RESERVE`. Le runner refuse la relève à sec, le double retrait et deux opérations simultanées sur le même filet. J historique renvoie `NUMERICAL_DOMAIN`. |
| C2-L | Récupérations nulles à répétition, même pour un filet sans portion, et transferts de $2\times10^{-16}$ kg avec très faible débit. Les deux échelles de cumuls voisins passent, avec inventaire nul après chaque opération. |

## Campagnes sur le lac

Le domaine H fournit 449 populations, 679 interfaces, 1 468 positions et 1 480 passages candidats. Le programme de référence récupère 0,489619 kg en deux opérations. Trois cycles récupèrent 1,421281 kg en six opérations. À 7 j, S0, S1 et S2 récupèrent respectivement 4,084742 kg, 2,254767 kg et 11,367755 kg. Le même banc rejoue les 57 configurations admissibles 8C-R et sept rejets. Les captures par portion, les stocks libres, l’effort, les flux, les dates et les opérations sont égaux aux séries historiques correspondantes. Le résidu cellulaire maximal vaut $8,71\times10^{-14}$ kg. Les campagnes du tableau se terminent filets vidés. [Campagnes et données sans arrondi](build-graphe-8c-2/lac/qualification.json) · [Réserve temporaire](build-graphe-8c-2/lac/C2-J-retrait-et-reouverture.json)

| Horizon | ER0 récupéré (kg) | ER2 récupéré (kg) | ER3 récupéré (kg) | Résidu global maximal des essais (kg) |
| --- | ---: | ---: | ---: | ---: |
| 7 j | 4,151939 | 2,254767 | 11,367755 | 1,82 × 10⁻¹² |
| 30 j | 2,357338 | 0 | 9,548684 | 1,82 × 10⁻¹² |
| 60 j | 4,149692 | 1,920507 | 16,947628 | 2,73 × 10⁻¹² |
| 90 j | 5,914897 | 3,776296 | 24,237246 | 4,09 × 10⁻¹² |

## Interface et contrat

Le parcours couplé de `/guiers-natif` active les transferts par défaut. Le paramètre scientifique **Transfert natif des captures** permet de rejouer le contrat historique. Les fiches de filet et de pirogue lisent les mêmes dates que le lecteur. Les liens d’opération sélectionnent la date native en mémoire, et le lecteur indique alors la quantité transférée. Le graphique de récupération est en marches. Les graphiques du retenu placent les limites avant et après la récupération sur la même abscisse. Les autres traces relient les observations disponibles. Le mode atelier, les fiches scientifiques repliables, la carte, les pleins écrans, les couches SIG et le tableau des comparaisons restent accessibles dans leurs parcours qualifiés.

La requête HTTP ajoute `nativeRecovery: true`. En cas d’activation, la réponse fournit `recovery` avec comptes, stocks, historique, bilans avant et après, métriques et provenance. La provenance globale distingue la composition native du mode historique d’attribution. L’export JSON inclut tous les nombres avant formatage, les identifiants et le calendrier. Le résultat de `ProcessEngine` reste contrôlé pour la taille, le temps, le domaine numérique, l’exhaustivité et la cohérence. Les fermetures et opérations non admissibles sont traitées par les contrôles 8B-R avant simulation. [Contrat HTTP](web/packages/contracts/guiers-coupled.ts) · [Validation](web/apps/api/src/services/guiers-recovery.ts)

![Relève à sa date native](build-graphe-8c-2/captures/01-releve.png)

![Retrait et courbes des stocks](build-graphe-8c-2/captures/02-retrait-et-courbes.png)

## Performances et non-régressions

La composition ajoute cinq modèles par filet, deux par portion et un par pirogue. Les connexions supplémentaires sont de neuf par filet et sept par portion, y compris les requêtes et réponses matérialisées par le moteur. Sur H, le maximum vaut 120 modèles et 300 connexions. ER3 à 90 j produit 26 transferts, 510 messages natifs supplémentaires et 91 micro-pas de coordinateur supplémentaires. Dans le rejeu final, le temps natif maximal atteint 90,3 ms et la collecte 5,0 ms. La réponse la plus longue atteint 6,94 Mo, dont environ 25 ko ajoutés. Les mesures distinguent les micro-pas où un atome de transfert intervient du supplément de micro-pas par rapport au témoin. [Mesures horaires et tailles](build-graphe-8c-2/lac/qualification.json)

| Témoin | Pic échantillonné historique (Mio) | Pic échantillonné avec transfert (Mio) |
| --- | ---: | ---: |
| Référence | 15,53 | 16,15 |
| S2 | 20,04 | 20,48 |
| Trois cycles | 17,61 | 17,48 |
| ER3 à 90 j | 35,20 | 35,32 |

Les pics sont ceux du processus runner, échantillonnés à 2 ms pendant une exécution de chaque témoin. Les variations d’une mesure à l’autre incluent le bruit de l’exécution locale. Les plafonds d’origine s’appliquent à la somme des colonnes historiques et des inventaires supplémentaires. Empreinte SHA-256 du runner Release `f824b7f22e662c2ab619372931983f4d7d6549d25baf48520aa96c340c130d65`. [Mémoire historique](build-graphe-8c-2/lac/memoire/historique/memory.json) · [Mémoire avec transfert](build-graphe-8c-2/lac/memoire/transfert/memory.json)

- Diffusion 7C, 159 277 valeurs identiques. Témoins 8A et 8B et séries historiques S0–S2 identiques. Les recettes 8B-R réussissent avec et sans transfert. [Égalité scientifique](build-graphe-8c-2/egalite-scientifique.json) · [Réserves historiques](build-graphe-8c-2/rejeu-final/reserves/qualification.json) · [Réserves avec transfert](build-graphe-8c-2/reserves-transfert/qualification.json) · [Fixtures 8C.1](build-graphe-8c-2/rejeu-final/fixtures-8c/qualification.json)
- Quatre suites ciblées du moteur et 26 tests SIG réussis. Le runner réussit 88 tests sur 91 et reproduit les trois écarts historiques d’oracle de calendrier, deux à 9/14 et un à 7/10. Les chemins d’écriture du témoin QSS3 ont été redirigés vers le dossier de preuves local. [Moteur](build-graphe-8c-2/engine-tests.log) · [SIG](build-graphe-8c-2/sig.log) · [Runner](build-graphe-8c-2/cli/runner-tests.log)
- TypeScript API et interface passent. Les 58 tests Fastify et ProcessEngine, les 724 tests Vitest sur 56 fichiers et les 13 recettes Chrome réussissent sous Node 24. Chrome couvre l’export, la relève, le retrait, les réserves, les couches SIG, les pleins écrans et le parcours historique des niveaux 1 et 2. [API](build-graphe-8c-2/api-tests-final.log) · [Vitest](build-graphe-8c-2/vitest.log) · [Chrome](build-graphe-8c-2/chrome-complet.log)

## Limites et suites

Les résultats portent sur les programmes de pêche exogènes admissibles et sur le domaine numérique qualifié de QSS3. Les pirogues servent de comptes bénéficiaires fixes. Les prix, revenus, ventes, pertes après capture et décisions d’équipage relèvent d’incréments distincts. L’intégration durable du prototype SSPRK, la correction générale de QSS3, le routage temporel exhaustif et les fermetures imprévues restent ouverts. [Feuille de route](docs/FEUILLE_DE_ROUTE_GUIERS.md)

## Reproduction

Depuis la racine, sous Node 24 et dans l’environnement de compilation x64 de Visual Studio avec Ninja accessible. Le runner Release est lié au moteur 7A-FINAL utilisé dans les recettes précédentes. L’API compilée doit résoudre les dépendances de `web/node_modules`. Les commandes du rapport 8C-R décrivent les chemins d’actifs historiques, le runtime SIG et le lancement de Chrome.

```powershell
$out = 'build-graphe-8c-2'
$node24 = (Resolve-Path 'build-guiers-tools/node.exe').Path
cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release -DIRRITATOR_BUILD_DIR="$PWD/build-graphe-7a-final/engine"
cmake --build "$out/runner" --target irritator-runner guiers-probe -j 2
& $node24 web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
if (!(Test-Path "$out/node_modules")) {
    New-Item -ItemType Junction -Path "$out/node_modules" -Target "$PWD/web/node_modules"
}
$runner = "$out/runner/irritator-runner.exe"
$api = "$out/api/apps/api/src/app.js"
& $node24 scripts/guiers/verify_experiment_8c_2.mjs $runner "$out/fixtures"
& $node24 scripts/guiers/verify_guiers_8c_2.mjs $runner $api "$out/lac" build-graphe-8c-r
& $node24 scripts/guiers/verify_experiment_8b_r.mjs $runner $api "$out/reserves-transfert" build-graphe-8c/guiers --native-recovery
foreach ($kind in 'historique', 'transfert') {
    & scripts/guiers/measure_experiment_8c.ps1 -Runner $runner -Campaign "$out/lac/memoire/$kind" -Scenarios @('reference','S2','repeated','ER3-90j')
}
```

Le dernier argument du banc de campagne demande aussi la comparaison aux archives 8C-R. Avec le runner et l’API ci-dessus, reprendre les commandes historiques 7C, 8A, 8B, 8C.1 et 8B-R du [rapport 8C-R](GRAPHE_INCREMENT_8C_R_EXPERIMENTATION_RESERVES.md). Le dossier de preuves `rejeu-final` contient la comparaison des témoins avec leurs versions antérieures. Pour la recette Chrome, ajouter `tests/e2e/guiers-8c-2.spec.ts` et `tests/e2e/levels-territory.spec.ts` aux suites Guiers depuis `web/apps/frontend`.
