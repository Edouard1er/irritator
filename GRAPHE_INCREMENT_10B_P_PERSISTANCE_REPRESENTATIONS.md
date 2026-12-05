# Irritator · Graphe 10B-P · Continuité des représentations

La persistance change les décisions avant toute réduction d’horizon. Sous P2 M2 sur H, la reconstruction donne B–B–B et la persistance sans assimilation B–A–A. Sous P3 M2, les deux modes donnent Base–Base–A. En A, la capture attendue au dernier rendez-vous passe de 12 à 26,25 kg, pour le même débarquement de 0,490 kg. Sur cet essai, la persistance augmente l’erreur de prévision sans modifier la décision ni son résultat. [Critères préalables](scripts/guiers/CRITERES_10B_P.md) · [H sous P2](build-graphe-10b-p/lac-10b-p/qualification-P2.json) · [H sous P3](build-graphe-10b-p/lac-10b-p/qualification-P3.json)

## Configuration et causalité

Le travail part de `1385d6e52ffc8f9887b0648840e5f575925535b1` sur `diffusion`. `spatialChoice.anticipation.prospectiveState` accepte `{ schemaVersion: 1, mode: 'reconstruction' }` ou `{ schemaVersion: 1, mode: 'persistent', alpha: 0.5 }`. L’omission reproduit la reconstruction historique, qui initialise chaque cohorte avec Q/η. La persistance s’applique à M1 et M2 avec les estimations déclarées à la première occasion. α est facultatif et vaut zéro par défaut. La validation rejette l’association à M0 ou à l’actualisation exponentielle 9B.3. M0 reste un témoin en reconstruction. À horizon effectif 1, la capture accessible ηS sert au score exact en mode persistant. Les observations natives des candidats gardent les résultats du prototype. [Contrat](web/packages/contracts/guiers-spatial-choice.ts) · [Validation](web/engine/runner/guiers-mobility.cpp)

Le superviseur C++ initialise et conserve un stock par couple compte et zone stable. Au rendez-vous, une lecture donne un instantané des deux stocks courants et des estimations correspondantes. Le `simulation_wrapper` reçoit ces valeurs et chaque candidat exécute son propre prototype avec ses mémoires, opérateurs et observations. La comparaison publie la première action du programme choisi. Les deux instantanés autour de la campagne sont comparés dans le runner. Le stock terminal du prospectif reste dans le candidat. [Superviseur](web/engine/runner/guiers-spatial-choice.hpp) · [Wrapper et prototype](web/engine/runner/guiers-anticipation.hpp)

Un retour complet joint les récupérations de la sortie et la confirmation de clôture transmise par les atomes natifs. Le superviseur applique alors le prélèvement ηS à la seule zone exploitée. Après Base, les deux branches sont annulées et les stocks restent à leur valeur de lecture jusqu’à l’occasion suivante. Le rendez-vous suivant déclenche l’échange M2 une fois, après la clôture ou la confirmation du maintien à quai, puis relit les stocks dans l’ordre local des zones stables. M1 conserve les stocks obtenus après l’action. Un cycle achevé à la dernière occasion applique encore son prélèvement interne. Le calendrier s’arrête sans redistribution supplémentaire. À la coupure d’un cycle ouvert, les récupérations physiques déjà effectuées figurent dans A*c et le stock interne attend la clôture. Un repli technique garde les statuts de ses candidats et suspend la transition de croyance associée à cette occasion. Un refus valide de partir, financier ou institutionnel, permet l’échange au rendez-vous suivant. [Cycle incomplet](build-graphe-10b-p/fixtures-10b-p/PER12-incomplet-natif.json) · [Repli technique](build-graphe-10b-p/fixtures-10b-p/PER12-budget-natif.json)

Avec α > 0, au retour, le superviseur corrige le stock avant prélèvement avec ((1-alpha)S+alpha Q_{mathrm{obs}}/eta). La variation signée et le prélèvement modélisé figurent séparément dans la trace. La correction décrit la croyance sur le stock accessible avant le prélèvement et peut augmenter ou diminuer sa masse. Le bilan de propagation s’écrit (S_{mathrm{final},A}+S_{mathrm{final},B}+q_{mathrm{interne}}=S_{mathrm{avant},A}+S_{mathrm{avant},B}+Delta_{mathrm{correction}}). L’échange a un flux unique de signes opposés. A*c conserve son propre bilan, ses quantités débarquées et son registre. Les récupérations nulles d’un cycle achevé alimentent le compteur d’observations. Base et les cycles ouverts ne l’incrémentent pas. [Correction α = 0,5](build-graphe-10b-p/fixtures-10b-p/PER9-alpha-0.5-bilan.json) · [Retour nul](build-graphe-10b-p/fixtures-10b-p/PER9-zero-bilan.json)

Une composition DEVS des corrections, prélèvements et échanges est possible avec les opérateurs et mémoires de 9B.3 et 10B. Elle devrait relier les deux stocks par compte, joindre séparément les confirmations de retour et de maintien à quai aux occasions, puis alimenter les deux facteurs d’initialisation par zone stable. Dans cet incrément, le superviseur porte la mémoire courante, sa propagation et la préparation de la cohorte avec les confirmations déjà présentes. Il exporte cette mémoire comme état du superviseur. Les prototypes enfants et la clôture économique sont des compositions natives. Ce partage isole la convention étudiée et évite d’étendre le couplage général de B*.

## Qualification des fixtures

| Cas | Résultat |
| --- | --- |
| PER1, PER2, PER5 | Deux attentes donnent 15/25 puis 17,5/22,5 kg. Après A, les stocks passent à 2/30 puis 9/23 kg et A attend 7,2 kg. Les neuf candidats laissent la mémoire identique. Ces trois cas ont été vérifiés en premier. |
| PER3, PER4, PER6 | Après B, 10/24 devient 13,5/20,5 kg et les attentes passent à 10,8/4,1 kg. M1 sélectionne A–B, réalise A à la première date et lit 2/30 kg à la suivante. |
| PER7, PER8 | Les deux premiers rendez-vous de H restent à horizon 2. Dans la fixture P2 M2, les suites B–B–A et B–A–A divergent au deuxième rendez-vous. |
| PER9, PER10 | Un retour de 4 kg donne 7,5 kg corrigés, 6 kg prélevés et 1,5 kg restant en A. Le transfert de 7,125 kg conduit à 8,625/22,875 kg. Les bornes α = 0 et 1, un retour nul et Base sont vérifiés. |
| PER11, PER12 | Les permutations et le changement d’ordre de construction conservent les stocks par zone stable. Deux comptes ont des états distincts. Les replis à un sac et les sorties incomplètes restent sans prélèvement ni assimilation. |
| PER13, PER14 | Le seuil financier est inclusif et les restrictions restent applicables. À information égale, les verdicts à horizon 1 concordent entre M0, M1 et M2 sous P2 et P3. Un second lancement reproduit les traces décisionnelles. |

L’oracle utilise une matrice symétrique pour l’échange, des états indexés par compte et zone et les quantités effectivement récupérées dans les transferts d’A*c. Le banc vérifie les observations de chaque candidat, le score exact à horizon 1, la causalité, la non-négativité et les bilans à 10⁻⁷ kg et FCFA. Il rejoue chaque suite exécutée avec ses seules sorties dans A*c et compare les émissions, les séries physiques, les transferts et les écritures. [Oracle et commandes](scripts/guiers/verify-10b-p.mjs) · [P1 avant assimilation](build-graphe-10b-p/phase-P1.log) · [Fixtures P1 sur le runner final](build-graphe-10b-p/fixtures-P1.log) · [Phase P2](build-graphe-10b-p/phase-P2.log)

## ANT3 · Programme initial et trajectoire réalisée

Les neuf témoins statiques proviennent d’ANT3, avec la même physique et les mêmes calendriers que 10A et 10B. Le banc vérifie leur requête, rejoue chacun, compare les observations et écritures et conserve les empreintes des exports 10B. Il calcule le regret initial sous P2 dans l’ensemble considéré. La capture réalisée par la politique à horizon glissant est ensuite comparée à celle de sa propre suite statique. Les témoins restent hors des informations du décideur. [Témoins et comparaisons](build-graphe-10b-p/contrefactuels-10b-p/qualification.json)

| Programmes | Modèle | Programme initial | Regret initial (kg) | Suite reconstruite | Suite persistante |
| --- | --- | --- | ---: | --- | --- |
| Répétés | M1 | B–B | 0 | B–A · 3,806 kg | B–A · 3,806 kg |
| Répétés | M2 | A–A | 1,450 | A–A · 2,900 kg | A–A · 2,900 kg |
| Mixtes | M1 | A–B | 0,544 | A–A · 2,900 kg | A–B · 3,806 kg |
| Mixtes | M2 | B–A | 0,544 | B–A · 3,806 kg | B–A · 3,806 kg |

La première campagne de chaque paire reçoit les mêmes stocks de départ et contraintes. Avec M1 mixte, la déplétion d’A fait choisir B au rendez-vous suivant. La capture augmente de 0,906 kg par rapport à la politique de reconstruction. Avec α = 0,5, les quatre suites demeurent celles de la persistance sans assimilation. Chaque suite reproduit le témoin statique correspondant à 10⁻⁷ kg. Cet écart apparié mesure la concordance avec une exécution statique. Le regret présenté dans le tableau concerne le programme initial.

## H · Décisions, reports et comptes

Les paires réutilisent 10B à une pirogue, trois occasions (J0,25, J2,25 et J4,25), 220 000 FCFA, H sans croissance, G1/Z1 et G2/Z2, mêmes filets, tarifs et restrictions. Chaque variante emploie les programmes mixtes, avec des horizons effectifs 2, 2 et 1. L’hypothèse d’échange de M2 vaut γ = 0,25. Les variantes d’assimilation comparent α = 0,5 à α = 0 sur la même configuration fixe initiale.

| Politique et modèle | Représentation | Suite | Captures (kg) | Dépenses (FCFA) | Gain (FCFA) | Solde (FCFA) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| P3 M2 | Trois variantes | Base–Base–A | 0,490 | 11 864 | −11 313 | 208 687 |
| P3 M1 | Reconstruction | A–A–A | 1,421 | 35 592 | −33 993 | 186 007 |
| P3 M1 | Persistance α = 0 ou 0,5 | A–Base–Base | 0,490 | 11 864 | −11 313 | 208 687 |
| P2 M2 | Reconstruction | B–B–B | 5,720 | 181 272 | −174 837 | 45 163 |
| P2 M2 | Persistance α = 0 ou 0,5 | B–A–A | 2,925 | 84 152 | −80 862 | 139 138 |
| P2 M1 | Reconstruction | A–A–B | 2,925 | 84 152 | −80 862 | 139 138 |
| P2 M1 | Persistance α = 0 ou 0,5 | A–B–B | 4,354 | 132 712 | −127 813 | 92 187 |

Sous P3 M2, la reconstruction lit 12 kg en Z1 à chaque occasion. La persistance lit 12, 21,5 puis 26,25 kg. Les deux programmes initiaux Base–A sont réévalués par la suite. À horizon encore égal à deux, le deuxième choix reste Base. La dernière décision, à horizon 1, déclenche le départ à J4,25 dans les trois variantes. Il n’y a aucune observation avant ce départ. Sous M1, qui ne redistribue pas, la persistance réduit l’estimation de Z1 à 2,4 kg après le premier retour et P3 conserve son unique départ à J0,25.

Sous P2 M2, B–A est le premier programme retenu. Après une première sortie en B et l’échange de M2, Z1 passe à 19 kg sans assimilation. Au deuxième rendez-vous, à horizon 2 et avec le même état physique antérieur, la reconstruction choisit de nouveau B–A alors que la persistance choisit A–A. Sur H, ce changement réduit le poids débarqué et les dépenses, et améliore le gain net calculé. Le contrôle M1 augmente la capture et les dépenses avec la persistance et réduit le gain net. Les différences entre modèles, politique et critère économique sont donc visibles dans des paires jouées aux mêmes dates.

Sur les quatre paires persistantes de H, α = 0,5 conserve les choix, les prélèvements physiques et les comptes. Sous P2 M2, la correction réduit les attentes en Z1 de 19 à 14,785 kg au deuxième rendez-vous, puis de 11,1 à 6,234 kg au dernier. Les retours correspondants valent 0,490 et 0,473 kg. Les deux erreurs absolues diminuent sur ces cycles appariés. Sous P3 M2, la correction arrive après la dernière décision et ne peut influencer le calendrier observé.

Les trajectoires JSON donnent les dates de départ, les attentes et les reports. Une révision est comptée lorsque l’action réalisée diffère de la seconde action du programme retenu au rendez-vous précédent. La comparaison d’erreurs appariées requiert le même historique d’actions physiques et la même zone à la date évaluée. Les résultats après divergence des actions décrivent les trajectoires propres à chaque politique. [Indicateurs P3](build-graphe-10b-p/lac-10b-p/qualification-P3.json) · [Indicateurs P2](build-graphe-10b-p/lac-10b-p/qualification-P2.json)

## Coûts, restitution et domaine

Sur H, la persistance conserve les 21 instanciations de candidats de chaque campagne complète. M1 utilise 633 modèles enfants cumulés et 276 sacs, M2 en utilise 705 et 330. La mémoire courante ajoute deux entrées par compte dans le superviseur. Elle réemploie les messages de clôture et d’initialisation des candidats. Les mesures indiquent zéro modèle et zéro message DEVS supplémentaires pour la persistance. Les maxima parent atteignent 134 micro-pas sous M1 et 161 sous M2. Le résidu de masse étendue d’A*c reste inférieur à 1,37 × 10⁻¹² kg dans les douze essais H.

| P2 sur H | État | Sacs d’initialisation (ms) | Sacs d’exécution (ms) | Initialisation mémoire (ms) | Propagation et lecture (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| M1 | Reconstruction | 0,631 | 0,256 | — | — |
| M1 | Persistance α = 0 | 0,693 | 0,668 | 0,0010 | 0,0091 |
| M1 | Persistance α = 0,5 | 0,637 | 0,295 | 0,0011 | 0,0106 |
| M2 | Reconstruction | 0,783 | 0,307 | — | — |
| M2 | Persistance α = 0 | 1,191 | 0,414 | 0,0005 | 0,0093 |
| M2 | Persistance α = 0,5 | 0,786 | 0,326 | 0,0006 | 0,0181 |

Ces chronométrages MSVC Release correspondent à un passage par variante. Le temps d’exécution global de la série P2 se situe entre 4,03 et 4,08 s. Les comparaisons de coût s’appuient d’abord sur les comptes de modèles, de messages et de sacs. [Mesures dans les indicateurs H](build-graphe-10b-p/lac-10b-p/qualification-P2.json)

La carte autonome donne les attentes avant la sortie, ce que le pêcheur pense qu’il s’est passé, le poids réellement ramené et sa nouvelle estimation. Le mode Scientifique distingue la biomasse libre simulée du lac en bleu et les estimations du pêcheur en vert et brun. Il présente η, γ, α et les bilans de propagation. Le contrôle Chrome passe à 390 et 1040 px hors ligne, y compris le changement d’horizon et le passage à l’assimilation. [Carte HTML](build-graphe-10b-p/carte-10b-p.html) · [Recette de la carte](build-graphe-10b-p/carte-test.log) · [Rejeu carte 10B](build-graphe-10b-p/replay-carte-10b/test.log)

Le domaine qualifié couvre des cycles autonomes séparés, deux zones stables par compte et une seule pirogue sur H. La fixture à deux comptes teste l’isolation. Le coefficient d’échange reste constant par intervalle quelle que soit sa durée. Les stocks, η, γ et α sont des hypothèses expérimentales. Les résultats décrivent des trajectoires déterministes sur les entrées historiques, avec une correction locale de croyance après retour. La dépendance à la durée, la calibration et les interactions entre acteurs relèvent d’expériences distinctes.

## Non-régressions

| Contrôle | Preuve |
| --- | --- |
| 33 exports 9B.2, 36 exports 9B.3, 20 exports 9B.4 et 55 exports 10A | [9B.2](build-graphe-10b-p/concordance-9b-2.json) · [9B.3](build-graphe-10b-p/concordance-9b-3.json) · [9B.4](build-graphe-10b-p/concordance-9b-4.json) · [10A](build-graphe-10b-p/concordance-10a.json) |
| 31 essais, cinq rejets et huit campagnes H de 10B | [10B](build-graphe-10b-p/concordance-10b.json) |
| 24 archives avec croissance et 17 groupes événementiels | [Archives](build-graphe-10b-p/concordance-archives.json) · [Tests natifs](build-graphe-10b-p/event-native.log) |
| Contrat strict et TypeScript du front | [Contrat](build-graphe-10b-p/contracts.log) · [Front](build-graphe-10b-p/frontend-tsc.log) |
| 725 tests Vitest | [Suite du front](build-graphe-10b-p/vitest.log) |

Le contrôle strict de l’API produit les quatre diagnostics historiques TS2379 dans `guiers-economy.ts`, aux lignes 191, 205, 213 et 217. Les trois premières écritures portent un `netId` de type chaîne ou indéfini. La quatrième le fournit explicitement à `undefined`. [Journal API](build-graphe-10b-p/api-strict.log)

## Reproduction

Les commandes requièrent les dossiers locaux 7A-FINAL, 7D.2-UI, 9B.2, 9B.3, 9B.4, 10A et 10B déjà qualifiés, la chaîne MSVC Release et les dépendances locales de `web`. La carte nécessite Chrome pour sa recette automatisée. Les preuves sont produites dans un dossier ignoré par Git.

```powershell
$out = 'build-graphe-10b-p'
$node = (Resolve-Path 'build-guiers-tools/node.exe').Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
New-Item -ItemType Directory -Force $out | Out-Null
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-redistribution-tests event-native-tests
& "$out/runner/guiers-redistribution-tests.exe"
& "$out/runner/event-native-tests.exe"
& $node scripts/guiers/verify-10b-p.mjs $out P1
& $node scripts/guiers/verify-10b-p.mjs $out P2
& $node scripts/guiers/replay-9b-4-history.mjs $out
foreach ($version in @('9b-4', '10a', '10b')) {
    & $node scripts/guiers/replay-9b-4-history.mjs $out $version
}
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json"
& $node scripts/guiers/carte-9b-2.mjs $out --10b-p
& $node scripts/guiers/verify-carte-9b-4.mjs $out --10b-p
& $node web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-departure.ts web/packages/contracts/guiers-economy-native.ts web/packages/contracts/guiers-spatial-choice.ts
& $node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api"
& $node web/node_modules/typescript/bin/tsc -p web/apps/frontend/tsconfig.json --noEmit --incremental false
Push-Location web/apps/frontend
& $node node_modules/vitest/vitest.mjs run --configLoader runner --maxWorkers 2 --no-cache
Pop-Location
```
