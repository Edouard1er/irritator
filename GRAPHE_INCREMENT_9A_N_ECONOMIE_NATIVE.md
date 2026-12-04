# Irritator · Graphe 9A-N · Inventaires et comptes natifs

La décision **A-N** retient une composition d’atomes existants. Son domaine **C-N** couvre les programmes statiques qualifiés du couplage historique 8C.2 sans croissance. Les récupérations, le débarquement, la vente, l’encaissement et les dépenses alimentent des états dans le calendrier Parallel DEVS. Après la dernière écriture d’un compte à une date, sa mémoire peut publier le solde à cette même date. La qualification porte sur le banc expérimental en ligne de commande. La restitution historique de l’économie dans `/guiers-natif` conserve la provenance `archive-replay`.

## Audit

La branche `diffusion`, le HEAD et la référence locale `origin/diffusion` étaient au commit `e1e45df1ccb9829a097454fa915ad25e02e4d047`. L’index et la copie de travail étaient propres. Le connecteur GitHub a confirmé l’identité de la branche distante après l’échec de l’accès Git par HTTPS depuis le terminal isolé. La recette utilise Node 24.22.3 et MSVC Release lié à la bibliothèque historique 7A-FINAL. [Audit initial](build-graphe-9a-n/audit-initial.json)

Les trajets 8A émettent les départs et sorties de segments. Le HSM 8B publie les opérations acceptées. Les compilateurs historiques contrôlent les réserves, la continuité des trajets et la phase des filets. Le transfert 8C.2 lit les états QSS3 à la date, agrège les portions, soustrait le dernier cumul mémorisé et diffuse la différence vers le filet et son bénéficiaire. 9A.1 fournit les conventions et l’oracle économique. La matrice viabFishSng documente le risque de revaloriser un cumul et les choix institutionnels et financiers à traiter séparément. [Mobilité 8A](GRAPHE_INCREMENT_8A_MOBILITE.md) · [Activités 8B](GRAPHE_INCREMENT_8B_ACTIVITES_PECHE.md) · [Transferts 8C.2](GRAPHE_INCREMENT_8C_2_TRANSFERT_CAPTURES.md) · [Archives 7D.2-UI](GRAPHE_INCREMENT_7D_2_UI.md) · [Économie 9A](GRAPHE_INCREMENT_9A_ECONOMIE_PECHE.md) · [Matrice viabFishSng](docs/MATRICE_CAPITALISATION_VIABFISHSNG.md)

| Primitive réutilisée ou examinée | Rôle |
| --- | --- |
| `constant`, `queue`, `hsm_wrapper` | Les constantes et files positives datent la navigation. Le HSM accepte et émet la relève ou le retrait. Une file supplémentaire donne un décalage fixe et ne garantit pas la complétude. |
| `state_observer`, `campaign_aggregate`, `event_operator` | Les deux premières primitives conservent la lecture datée et l’agrégation physique de 8C.2. L’opérateur économique joint valeur et autorisation par clé, puis calcule somme, différence et produit. |
| `event_tag`, `value_memory`, `counter` | Étiquette d’occurrence, stock à bord, mémoire de trésorerie, cumuls distincts. `accumulator` associe des valeurs à des déclencheurs booléens et n’apporte pas la jointure d’identités. |
| `campaign_broadcast`, `group_aggregate`, `event_calendar` | Les campagnes et échéances réutilisables offrent des mécanismes de réduction ou de calendrier. L’économie exige ici des écritures individuelles, un ordre déterministe et une autorisation par opération. |

## Composition Parallel DEVS

Le contrat expérimental compile les tarifs à partir des paramètres validés de 9A.1 et la liste des sorties à partir du programme admis par 8C.2. Pour chaque date et pirogue, la construction identifie les départs, segments, transferts par filet et retours à la base. Les durées et longueurs décrivent les segments prévus. Les opérateurs s’activent quand leurs sorties physiques sont effectivement émises. Aucune quantité de poisson n’est inscrite dans cette configuration.

| Modèles du graphe | Ports, états et sémantique |
| --- | --- |
| Constante de date et `event_tag` par filet | La constante est imminente à la date compilée. Elle publie la clé puis se passive. Le tag reçoit la clé au port 1 et le transfert au port 0. Il mémorise la clé, prépare une sortie `[kg, clé, campagne 0]` et la publie au port 0 au micro-pas suivant. En confluence, la clé est appliquée avant les données. Au repos, `ta=∞`. |
| Chaîne de jointures `event_operator` | Le port 0 reçoit la donnée, le port 1 l’autorisation de même clé. L’état contient les valeurs reçues et leurs masques. Une jointure prête prépare sa sortie au port 0. La transition interne dépile le message déjà émis. La confluence traite les entrées du sac après ce dépilement. `ta=0` avec une sortie en attente, `∞` sinon. Les opérateurs avec une constante ou un seul opérande utilisent le même mécanisme avec un masque réduit. |
| Mémoires de stock à bord et de trésorerie | Port 0 pour l’écriture de la nouvelle valeur, port 1 pour la lecture. Le compte courant est conservé entre opérations. Les écritures sont appliquées avant les lectures du même sac. Une lecture prépare une réponse au port 0 au micro-pas suivant. Après dépilement la mémoire est passive. |
| Compteurs de récupération, débarqué, vendu, recettes, encaissements, dépenses | Le port 0 reçoit les crédits ou débits signés. La transition externe les additionne au cumul ou au stock. L’observation donne la valeur conservée. Le compteur reste passif et n’a aucune sortie programmée. |
| Lecteur de compte | Le dernier résultat d’une date pour un compte déclenche une lecture de sa trésorerie. Une constante port 0 peut demander une lecture à une autre date. La mémoire émet sa réponse vers un compteur témoin, dans le couplé. Le runner relève ces publications et les valeurs natives des autres compteurs. |

Chaque pirogue conserve $P$, $U$, $L$ et $V$, ainsi que recettes, encaissements, dépenses et trésorerie. Les autres sorties $O$ valent zéro dans ce domaine. Une récupération crédite $P$ et la somme courante $U$ depuis la dernière remise à zéro. Un retour valide attend l’autorisation de sa date et cette somme. La paire débit/crédit du débarquement remet $U$ à zéro et ajoute le lot à $L$. La vente débite $L$, crédite $V$ et valorise la quantité vendue. L’encaissement distinct reprend exactement le montant de la vente. Les sorties d’opérateurs parallèles appliquent leurs mises à jour dans le même sac.

Une navigation terminée applique $L_{fuel}=d\,r_{km}$ ou $L_{fuel}=24\,\Delta t_{j}\,r_h$, puis $C=L_{fuel}\,p_{fuel}$. La distance et la durée de segment correspondent à la borne exécutée. Une sortie paie ses frais variables sur son départ effectif. La propulsion sans moteur emploie un taux nul. Le compte publie $S=S_0+Enc-Dep$ et retient le premier solde négatif observé à une date fermée. Les dates en cours de navigation peuvent être lues sans créer de paiement. 9A.1 valorise séparément la fraction déjà parcourue à un horizon d’évaluation.

### Complétude, conflits et traçabilité

Le premier événement économique d’un compte à une date ouvre une chaîne de confirmations. Les départs et fins de segments précèdent les récupérations, puis les débarquements, les ventes et les encaissements. Chaque relève attend sa quantité effective sur la clé attendue et la confirmation précédente. Une quantité nulle satisfait la jointure. Le retour attendu fournit son propre signal physique et la dernière récupération attendue fournit l’autorisation. Une date peut donc commencer par publier le retour et finir par publier le lot correctement complété. Les chaînes des comptes sont indépendantes. Un lot vide termine le protocole sans écriture de vente ou de paiement.

Les dates et clés sont fixées avant la simulation. La jointure conserve la donnée ou l’autorisation reçue en premier. Aucun pas de durée positive n’est ajouté. Le collecteur vérifie l’exhaustivité et l’identité des écritures à la fermeture de la date. Si la chaîne reste passive avec une opération attendue manquante, il rejette l’exécution avant de franchir la date. Les conditions physiques d’admission et la détection des transferts surnuméraires restent exercées par 8C.2.

Les exports identifient la pirogue, la sortie, le filet, le rang de l’étape, le modèle source, la date et le type. L’identifiant natif local `type:pirogue:sortie:étape` se traduit dans 9A.1 par `[type, compte, source]`. Pour les mouvements de navigation et les écritures du débarquement, la source est le port natif capturé par 8A. Pour les récupérations, `transfer:<sortie>` associe la relève ou le retrait observé à la différence native. Le banc vérifie la bijection et les états avant et après. [Contrat de compilation](web/packages/contracts/guiers-economy-native.ts) · [Composition native](web/engine/runner/guiers-economy-native.hpp) · [Vérificateur](scripts/guiers/verify-9a-n.mjs)

Pour des sources de navigation simultanées d’un même compte et d’un même type, le contrat 9A.1 fixe l’ordre par identifiant exporté. Deux retours simultanés déclenchent un seul débarquement du lot disponible. Les récupérations simultanées sont ordonnées par identifiant de sortie, sans tenir compte de leur profondeur de publication.

| Solution | Portée |
| --- | --- |
| A · Composition de primitives, retenue | La chaîne ordonnée compile les identités individuellement. La quantité et le signal de validation viennent du modèle physique pendant l’exécution. Les lectures sont utilisables par un autre modèle avant la reprise du temps physique. |
| B · Extension native isolée | Un futur protocole dynamique devrait ouvrir et sceller une campagne identifiée, confirmer validité et quantité par opération et propager explicitement les refus ou annulations. La version statique ne demande aucun nouveau type atomique. |
| C · Supervision à la fermeture | Le coordinateur connaît le franchissement de date. Ici il observe les ports et arrête les incohérences. Les écritures, inventaires et réponses de compte sont produits par les atomes. |
| D · Rejeu externe | 9A.1 conserve son rôle pour les archives, les sensibilités et les conventions évaluées a posteriori. |

## Qualification et bilans

Le protocole préalable conserve les tolérances 9A et les plafonds du coordinateur historique. Le bilan vérifie $P=U+L+V+O$, y compris après chaque écriture. Sur H sans croissance, les stocks détaillés remplacent $P$ dans $M_{libre}+M_{filets}+U+L+V+O=M_{initiale}$. Le bilan historique et ses séries restent vérifiés séparément. Les ventes déterminent les recettes, les règlements déterminent les encaissements et décaissements et la marge variable vaut recettes moins carburant et frais de sortie. [Critères prédéfinis](scripts/guiers/CRITERES_9A_N.md)

| Fixtures | Résultats |
| --- | --- |
| EN0–EN5 | Compte stationnaire, 15 000 FCFA pour 10 kg, 7 500 FCFA pour deux relèves de 3 et 2 kg, 9 000 FCFA et 4 kg à terre pour une vente de 60 %, 8 400 FCFA pour 24 km et 8,4 L dans les modes distance et durée. EN5 donne 5 600 FCFA de marge et 25 600 FCFA de trésorerie. |
| EN6–EN10 | Le retour réunit les deux filets à la même date. EN7 change l’ordre de création et ajoute huit relais sur des chemins opposés. EN8 ferme avec deux quantités nulles. EN9 distingue les quantités et comptes des deux bénéficiaires. EN10 rejette une identité absente à la fermeture. |
| EN11–EN15 | Deux lots successifs, poursuite du programme avec un solde négatif, lectures du solde avant et après la vente et avant une nouvelle sortie. EN14 observe un segment en cours. EN15 retrouve les verdicts de réserve historiques. |

Les fixtures sont conservées avec les sorties brutes et les états intermédiaires. Le banc compare chaque écriture et les comptes à 9A.1. Le rejeu indépendant de `verify-9a.mjs` conserve ses références analytiques et vérifie les empreintes des 24 archives. [Fixtures](build-graphe-9a-n/fixtures) · [9A.1](build-graphe-9a-n/replay-9a.log)

EN7 ferme les dates en au plus 25 micro-pas dans les variantes, contre 17 pour EN6. La fixture physique simultanée utilise les vrais filets et récupérations 8C.2. À 0,5 jour, les deux transferts de 0,537659349 et 1,036914459 kg produisent un seul lot vendu. La lecture EN14 sur H relève 1 000 FCFA déjà décaissés pendant le premier segment. À cette date, les 0,10427 km parcourus représentent 0,03649 L et 36,49 FCFA dans l’évaluation 9A.1. L’écriture native intervient à la fin du segment. [EN6 avec 8C.2](build-graphe-9a-n/fixtures/EN6-8C2.json) · [EN14 sur H](build-graphe-9a-n/fixtures/EN14-H.json)

### Campagnes H et indépendance physique

Les 14 programmes appariés couvrent une pirogue et un filet, plusieurs relèves, trois cycles, S0–S2, ER0/ER2/ER3 et les bornes de fermeture et réouverture. Les dates, sorties de mobilité, états des filets, biomasses, densités, flux, prélèvements et transferts concordent bit à bit avec ou sans économie. Le résidu étendu maximal est de $4,10\times10^{-12}$ kg. Les deux programmes interdits de réserve retrouvent le statut 422 et leurs diagnostics historiques. Le témoin ER2 à 30 jours conserve le compte stationnaire. [Comparaisons](build-graphe-9a-n/qualification-native.json) · [Refus de réserve](build-graphe-9a-n/fixtures/EN15-refus.json)

| Programme historique 8C.2 | Quantité vendue (kg) | Recettes (FCFA) | Dépenses variables (FCFA) | Marge de flotte (FCFA) |
| --- | ---: | ---: | ---: | ---: |
| Référence | 0,490 | 734,43 | 26 538,92 | −25 804,49 |
| S0 | 4,085 | 6 127,11 | 176 926,11 | −170 799,00 |
| S1 | 2,255 | 3 382,15 | 88 463,06 | −85 080,91 |
| S2 | 11,368 | 17 051,63 | 410 045,56 | −392 993,93 |

### Non-régressions

Les recettes 7C, 8A, 8B, 8B-R, 8C.1 et les fixtures 8C.2 passent. La diffusion retrouve les 159 277 valeurs et les quatre empreintes du témoin natif. Les paliers 8C-R retrouvent 57 qualifications et sept refus, avec concordance des résultats scientifiques hors télémétrie et empreinte de l’exécutable. Les 24 archives 7D.2-UI concordent avec leurs sources JSON et CSV. Les 35 évaluations 9A.1, les deux refus et l’oracle indépendant passent sous Node 24. Les 725 tests Vitest passent. La compilation API de recette utilise `--exactOptionalPropertyTypes false` pour les quatre diagnostics TS2379 déjà présents dans le registre 9A.1. La compilation stricte autonome des contrats économiques passe. [Égalité scientifique](build-graphe-9a-n/egalite-scientifique.json) · [Couplage 8C.1](build-graphe-9a-n/replay-8c-h-final/qualification.json) · [Archives](build-graphe-9a-n/concordance-archives-native.json) · [Comptabilité 9A.1](build-graphe-9a-n/replay-9a.log) · [Vitest](build-graphe-9a-n/vitest.log)

### Performances

Mesures ponctuelles sous MSVC Release et Node 24. Le temps natif inclut la construction, l’initialisation et la simulation. La mémoire est le pic de mémoire résidente échantillonné du processus. Les pas, transitions et messages indiquent les ajouts par rapport au même programme sans économie.

| Mesure | Référence, une pirogue | S0, dix pirogues |
| --- | ---: | ---: |
| Modèles et couplages supplémentaires | 1 689 / 3 095 | 11 261 / 20 600 |
| Transactions | 281 | 1 860 |
| Pas, transitions, messages supplémentaires | 1 648 / 5 054 / 1 955 | 1 093 / 30 251 / 13 000 |
| Construction native (ms) | 2,09 | 6,01 |
| Temps natif avec / sans économie (ms) | 70 / 7 | 3 610 / 21 |
| Rejeu du registre 9A.1 après simulation (ms) | 4,61 | 9,80 |
| Mémoire résidente avec / sans économie (Mo) | 18,9 / 16,5 | 40,3 / 20,4 |
| Export complet / synthétique avec la physique (octets) | 1 160 832 / 1 003 241 | 2 008 196 / 1 080 741 |

La taille de la composition dépend du nombre de segments et de la conservation des jointures d’opérations. Le coût de préparation des états événementiels devient visible sur les longs itinéraires. ER3 à 90 jours reste dans les plafonds historiques de pas, avec environ 20 secondes de temps natif sur ce poste. Cette échelle borne la qualification expérimentale. L’export synthétique conserve les comptes, le premier solde négatif, les dates demandées et le nombre d’écritures et de fermetures vérifiées. Le manifeste et le mode détaillé permettent de retrouver le registre lorsqu’il est nécessaire. [Mesures des campagnes](build-graphe-9a-n/qualification-native.json) · [Mémoire historique](build-graphe-9a-n/memoire/historique/memory.json) · [Mémoire avec économie](build-graphe-9a-n/memoire/economique/memory.json)

## Domaine qualifié et préparation de 9B

Le domaine comprend la vente immédiate d’une fraction du lot et son encaissement, les stocks à bord et à terre, les frais de sortie et le carburant au segment terminé, avec solde signé. Le jeu `atelier-synthetique-9a` garde son statut expérimental. La configuration native refuse les ordres de vente explicites, les achats et les charges périodiques. Les amortissements et la valorisation de la consommation partielle relèvent du registre d’évaluation. Les paramètres inconnus qui affectent directement les écritures natives doivent être renseignés. Les archives avec croissance gardent leur propre profil et quantum. [Note de calibration distincte](docs/NOTE_CALIBRATION_GUIERS.md)

Pour 9B, le déclencheur de décision peut partir de la réponse de trésorerie demandée après la dernière écriture attendue à la date. Pour une décision de départ, une nouvelle demande doit suivre la fermeture du compte **avant** la commande de départ que cette décision pourrait produire. Le modèle devra recevoir séparément disponibilité réelle de la pirogue et des filets, programme courant et contraintes institutionnelles. Le coût prospectif, le prix anticipé, la capture et la marge attendues sont des estimations de l’acteur. Les résultats réalisés restent ceux du calendrier physique et économique. Un programme adaptatif devra convenir du périmètre des confirmations de la date avec l’acteur avant de raccorder les départs.

## Reproduction

Depuis la racine, utiliser un dossier de preuves neuf et Node 24. Le banc conserve les résultats bruts dans `build-graphe-9a-n/`.

```powershell
$out = 'build-graphe-9a-n'
$node24 = (Resolve-Path build-guiers-tools/node.exe).Path
New-Item -ItemType Directory -Force -Path $out | Out-Null
New-Item -ItemType Junction -Path "$out/node_modules" -Target (Resolve-Path web/node_modules).Path | Out-Null
$engine = (Resolve-Path build-graphe-7a-final/engine).Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-economy-fixtures guiers-probe
& $node24 web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --exactOptionalPropertyTypes false --outDir "$out/api"
& $node24 web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-economy-native.ts web/packages/contracts/guiers-economy-trace.ts
& $node24 scripts/guiers/verify-9a-n.mjs $out
& $node24 scripts/guiers/verify-9a.mjs $out
```

```powershell
$runner = "$out/runner/irritator-runner.exe"
$api = "$out/api/apps/api/src/app.js"
& $node24 scripts/guiers/verify_experiment_7c.mjs $runner "$out/runner/guiers-probe.exe" $api build-graphe-7a-bis/source/graph-guiers-1000m build-graphe-7a-final/http-node24 "$out/replay-7c"
& $node24 scripts/guiers/verify_experiment_8a.mjs $runner $api "$out/replay-8a"
& $node24 scripts/guiers/verify_experiment_8b.mjs $runner $api build-graphe-8b/analytic-geometries.json "$out/replay-8b"
& $node24 scripts/guiers/verify_experiment_8b_r.mjs $runner $api "$out/replay-8b-r" build-graphe-8c/guiers
& $node24 scripts/guiers/verify_experiment_8c.mjs $runner "$out/replay-8c"
& $node24 scripts/guiers/verify_guiers_8c.mjs $runner $api "$out/replay-8c-h-final"
& $node24 scripts/guiers/verify_experiment_8c_2.mjs $runner "$out/replay-8c-2"
foreach ($horizon in 7,30,60,90) {
    & $node24 scripts/guiers/8c-r/run.mjs $runner $api "$out/replay-8c-r-final" $horizon
    if ($LASTEXITCODE) { throw "Échec 8C-R à $horizon jours" }
}
& $node24 scripts/guiers/verify-9a-n-history.mjs $out
& $node24 scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives-native.json"
foreach ($mode in 'historique','economique') {
    & scripts/guiers/measure_experiment_8c.ps1 -Runner $runner -Campaign "$out/memoire/$mode" -Scenarios reference,S0
}
```

L’empreinte SHA-256 de `core.hpp` reste `a09bea3375f675453a7bb34d80eef329bd82caa4a5de562ea467536b60b11bd4`. La livraison reste locale sur `diffusion`, avec un index vide. [Audit final](build-graphe-9a-n/audit-final.txt)
