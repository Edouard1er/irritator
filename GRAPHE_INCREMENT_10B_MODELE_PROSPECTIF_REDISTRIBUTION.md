# Irritator · Graphe 10B · Modèle prospectif avec redistribution

Sur ANT3, avec les neuf programmes mixtes, M2 à γ = 0,25 fait passer le choix P2 de A–B à B–A. Ces deux programmes ont la même capture physique à deux cycles à 10⁻⁷ kg et le même regret de 0,544 kg. Avec les trois programmes répétés, le passage de M1 à M2 augmente le regret de 0 à 1,450 kg. Sur H, M2 change deux actions sur trois dans chaque paire fixe et adaptative, sous P2 et sous P3. [Contrefactuels ANT3](build-graphe-10b/contrefactuels/qualification.json) · [H sous P2](build-graphe-10b/lac-10b/qualification-P2.json) · [H sous P3](build-graphe-10b/lac-10b/qualification-P3.json)

## Hypothèse et composition native

Le travail part de `4abfc35c44e8144182e2c33eab4d793d7e38daba` sur `diffusion`. Les évaluations appariées reprennent la physique, l’économie, les itinéraires, les restrictions, les comptes et les observations de 10A. B* transmet au wrapper les estimations déclarées ou acquises après un retour effectif, puis autorise uniquement la première action du programme choisi. Le protocole maintient les profils implicite 9B.4 et explicite 10A, ainsi que les règles P2 et P3. [Mémoire 9B.3](GRAPHE_INCREMENT_9B_3_MEMOIRE_APPRENTISSAGE.md) · [Anticipation 9B.4](GRAPHE_INCREMENT_9B_4_SIMULATION_ANTICIPATIVE.md) · [Rapport 10A](GRAPHE_INCREMENT_10A_COMPARAISON_MODELES_PROSPECTIFS.md)

M2 utilise deux stocks synthétiques de capacité effective comparable, initialisés par \(S_z=Q_z/\eta_z\). Le cycle prélève \(q_z=\eta_z S_z\) dans la zone exploitée. Au maintien à la base, les deux prélèvements et les dépenses variables valent zéro. À partir des stocks restants \(S^+\), un opérateur attend les deux valeurs pour calculer \(S^+_B-S^+_A\). Un deuxième calcule le flux unique \(F=\gamma(S^+_B-S^+_A)\). Deux autres appliquent ce même flux par addition en A et soustraction en B. Leurs sorties écrivent les mémoires du second cycle. Le flux existe après Base et l’échange intervient uniquement lorsqu’un second cycle est évalué. Chaque candidat possède son coordinateur, ses mémoires et son horloge. [Prototype natif](web/engine/runner/guiers-anticipation.hpp) · [Micro-pas RED2 et RED3](build-graphe-10b/micro-pas.log)

Après prélèvement, la redistribution équivaut à multiplier les stocks par la matrice symétrique dont les coefficients diagonaux valent \(1-\gamma\) et les autres \(\gamma\). Les coefficients sont positifs ou nuls et la somme par colonne vaut un. La redistribution conserve donc la non-négativité et la masse. Le prélèvement conserve le bilan entre stocks et captures cumulées car \(0<\eta_z\leq 1\). À γ = 0 la matrice est l’identité. À γ = 0,5 les deux stocks valent leur moyenne. Le flux est nul à stocks égaux et change de signe quand leur ordre s’inverse. La première capture précède tout échange et retrouve Q à l’arrondi près. L’oracle du banc utilise la forme matricielle pour vérifier les observations natives, le signe du transfert et les bilans. Le score exact à horizon effectif 1 reprend Q selon 10A. Les valeurs natives de capture et de stock restent visibles dans les traces. [Oracle](scripts/guiers/verify-10a.mjs) · [Fixtures](build-graphe-10b/fixtures-10b/qualification.json)

Le contrat demande `model: 'M2'`, les fractions η avec leur provenance et les champs `redistribution.gamma`, `provenance` et `capacityAssumption: 'comparable-effective-capacity'`. La trace identifie les zones dans leur ordre local, conserve la capture estimée et son origine, et indique les stocks après prélèvement puis après échange. γ est sans dimension, s’applique une fois entre deux occasions et vaut 0,25 dans le scénario de référence. C’est une hypothèse expérimentale de connaissance individuelle, avec des compartiments synthétiques et une dynamique sans croissance. La loi physique du lac suit son propre calendrier, ses surfaces, ses conductances et ses paramètres. Les échéances internes 1 et 2 numérotent des occasions. Si les espacements physiques diffèrent, M2 applique le même degré de redistribution entre ces occasions et ignore donc la durée disponible pour le déplacement. [Contrat 10B](web/packages/contracts/guiers-spatial-choice.ts) · [Critères prédéfinis](scripts/guiers/CRITERES_10B.md)

## Fixtures RED

| Cas | Observation |
| --- | --- |
| RED1 | Identité stricte des captures, stocks hors échange, comptes et verdicts entre M1 et M2 à γ = 0, en répété et mixte sous P2 et P3. |
| RED2 | Base donne zéro capture et dépense. Le transfert de 5 kg vers A transforme 10/30 en 15/25 kg. |
| RED3 | A prélève 8 kg. Les stocks passent de 2/30 à 9/23 kg avec un transfert de 7 kg. |
| RED4 | Les neuf totaux attendus sont reproduits. P2 choisit B–A en mixte et A–A en répété. |
| RED5–RED6 | Égalisation à γ = 0,5, échange nul à stocks égaux et stocks positifs après apport à un compartiment vide. Permuter les zones inverse le signe du flux et conserve les quantités par zone stable. Inverser l’ordre de construction conserve les trajectoires et le verdict. |
| RED7 | Les verdicts P2 et P3 à horizon 1 sont identiques pour M0, M1 et M2. Les traces conservent les captures natives à 10⁻⁷ kg, sans échange, y compris à la dernière occasion. |
| RED8 | Les fermetures aux deux dates et les seuils de trésorerie restent contraignants. Avec 300 FCFA au départ, B–A passe le contrôle du second cycle lorsque la vente du premier finance le départ. |
| RED9 | La mise à jour porte sur le poids réellement ramené et l’occasion suivante lit la valeur apprise. Un premier maintien à la base laisse les deux estimations et compteurs à l’identique. |
| RED10 | Les budgets réduits à un sac produisent des statuts d’échec et un repli à Base. Les entrées hors domaine et les hypothèses ou provenances invalides sont rejetées. |

Les 31 essais de décision, les cinq rejets de configuration et la sonde par sac qualifient les échanges. À l’échéance interne 1, la sonde observe la capture et les deux stocks après prélèvement au micro-pas 2, le transfert au micro-pas 4 et les deux stocks ajustés au micro-pas 5. La deuxième capture est calculée au micro-pas 2 de l’échéance 2. La sonde enregistre 17 sacs dans chacun des deux cas mixtes. Les témoins statiques construits à partir des seules actions exécutées reproduisent émissions, transferts, stocks et écritures. Les traces physiques respectent la séquence du parent depuis la lecture du compte jusqu’à la publication unique du choix au même jour. [Journal des fixtures](build-graphe-10b/fixtures-10b.log) · [Micro-pas natifs](build-graphe-10b/micro-pas.log) · [Repli mixte](build-graphe-10b/fixtures-10b/RED10-mixed-natif.json)

## ANT3 et qualité de décision

Les neuf témoins statiques proviennent de 10A. Pour chacun, le banc vérifie l’identité de la requête reconstruite, rejoue le programme dans un processus indépendant, compare les sorties physiques et économiques et enregistre le SHA-256 de l’archive 10A. Tous les modèles sont comparés sur le même ensemble admissible dans chaque série. Les mesures physiques interviennent dans l’évaluation après les décisions. [Témoins et provenance](build-graphe-10b/contrefactuels/qualification.json)

| Programme mixte | M0 (kg) | M1 (kg) | M2 à 0,25 (kg) | A*c statique (kg) | Erreur M2 (kg) |
| --- | ---: | ---: | ---: | ---: | ---: |
| A–A | 16 | 9,6 | 15,2 | 2,900 | −12,300 |
| A–B | 14 | 14 | 12,6 | 3,806 | −8,794 |
| A–Base | 8 | 8 | 8 | 1,523 | −6,477 |
| B–A | 14 | 14 | 16,8 | 3,806 | −12,994 |
| B–B | 12 | 10,8 | 10,1 | 4,350 | −5,750 |
| B–Base | 6 | 6 | 6 | 2,284 | −3,716 |
| Base–A | 8 | 8 | 12 | 1,523 | −10,477 |
| Base–B | 6 | 6 | 5 | 2,284 | −2,716 |
| Base–Base | 0 | 0 | 0 | 0 | 0 |

Le meilleur témoin est B–B dans les deux ensembles, avec 4,350 kg. Le regret absolu est cette capture moins celle du programme sélectionné au départ. Le regret relatif rapporte cet écart à la meilleure capture. La dernière colonne ci-dessous mesure la politique réellement exécutée, avec une nouvelle évaluation à l’occasion suivante.

| Ensemble | Modèle | Programme initial | Regret absolu (kg) | Regret relatif | Suite exécutée et capture (kg) |
| --- | --- | --- | ---: | ---: | --- |
| Répété | M0 | A–A | 1,450 | 33,34 % | A–A · 2,900 |
| Répété | M1 | B–B | 0 | 0 % | B–A · 3,806 |
| Répété | M2 | A–A | 1,450 | 33,34 % | A–A · 2,900 |
| Mixte | M0 | A–A | 1,450 | 33,34 % | A–A · 2,900 |
| Mixte | M1 | A–B | 0,544 | 12,50 % | A–A · 2,900 |
| Mixte | M2 | B–A | 0,544 | 12,50 % | B–A · 3,806 |

À γ = 0, les égalités A–B/B–A, A–Base/Base–A et B–Base/Base–B sont toutes rompues dès 0,1. A–A dépasse B–B à 0,1. Entre 0,1 et 0,25, A–A passe devant A–B et Base–A devant B–B, tandis que la décision reste B–A. À 0,5, A–A dépasse B–A, et Base–A dépasse A–B. La séquence des choix mixtes est A–B, B–A, B–A, A–A. Le meilleur programme physique B–B reste hors de cette séquence. La grille annoncée avant les essais sert à caractériser la sensibilité du choix à cette hypothèse. [Classements, égalités et inversions](build-graphe-10b/contrefactuels/sensibilite.json)

Pour les erreurs du second cycle, le banc compare un programme \(x\)–\(z\) à Base–\(z\) dans les témoins physiques. L’écart de référence entre les deux est l’effet physique du premier départ sur la capture en \(z\). On lui soustrait le changement de capture prospective par rapport à l’estimation de départ de \(z\). Ce calcul isole la composante dynamique de l’erreur en prenant la capture physique de Base–\(z\) au même rendez-vous comme point de référence. L’erreur de cette référence par rapport à l’estimation initiale complète le bilan. Pour Base–A, par exemple, M2 ajoute 4 kg à l’estimation de 8 kg, pour un retour de 1,523 kg et une erreur totale de −10,477 kg. La composante initiale vaut −6,477 kg et la composante dynamique −4 kg. Le classement et le regret condensent les effets de ces erreurs sur le choix, y compris pour les alternatives jamais exécutées. [Erreurs par programme et par cycle](build-graphe-10b/contrefactuels/qualification.json)

## Paires sur H

P2 a d’abord été qualifié sur les quatre exécutions prévues. P3 a ensuite repris les mêmes paires sur les entrées 10A, avec une pirogue, trois occasions, 220 000 FCFA, l’écologie sans croissance, G1/Z1 et G2/Z2, les mêmes filets et tarifs, et α = 0,5 en mode adaptatif. Les programmes mixtes passent de neuf candidats à trois au dernier rendez-vous. [P2 natif et appariements](build-graphe-10b/lac-10b/qualification-P2.json) · [P3 natif et appariements](build-graphe-10b/lac-10b/qualification-P3.json)

| Règle et connaissance | Modèle | Suite exécutée | Ramené (kg) | Dépenses (FCFA) | Gain (FCFA) | Solde (FCFA) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| P2 fixe | M1 | A–A–B | 2,925 | 84 152 | −80 862 | 139 138 |
| P2 fixe | M2 | B–B–B | 5,720 | 181 272 | −174 837 | 45 163 |
| P2 adaptatif | M1 | A–B–B | 4,354 | 132 712 | −127 813 | 92 187 |
| P2 adaptatif | M2 | B–B–A | 4,354 | 132 712 | −127 813 | 92 187 |
| P3 fixe | M1 | A–A–A | 1,421 | 35 592 | −33 993 | 186 007 |
| P3 fixe | M2 | Base–Base–A | 0,490 | 11 864 | −11 313 | 208 687 |
| P3 adaptatif | M1 | A–Base–Base | 0,490 | 11 864 | −11 313 | 208 687 |
| P3 adaptatif | M2 | Base–Base–A | 0,490 | 11 864 | −11 313 | 208 687 |

Sous P2 fixe, M2 augmente la capture et les dépenses, avec un gain net plus faible. Sous P3 fixe, l’activité se concentre à la dernière date. Les variantes adaptatives P2 et P3 donnent des bilans proches par paire malgré les écarts de calendrier et de zone. Toutes les erreurs sur les départs réalisés sont négatives. Chaque erreur compare le poids débarqué à la seule prévision du cycle exécuté. Dans chaque paire, l’historique physique diverge dès la première occasion, y compris quand la zone choisie coïncide plus tard. Les moyennes des cycles sélectionnés reflètent donc les trajectoires de décision et les témoins ANT3 fournissent la comparaison des représentations à actions physiques identiques.

M0 recharge ses captures accessibles à chaque décision. M1 et M2 reconstruisent leurs stocks Q/η avec les estimations de cette date et les mêmes fractions. Sous P2 fixe M2, B–A espère 19 kg en A au deuxième cycle du premier programme. À l’occasion suivante A repart d’une estimation de 12 kg et la décision choisit encore B. L’horizon reste de deux cycles et les estimations sont fixes dans ce cas. Sous P3 M2, après Base, le programme prospectif Base–A prévoit 21,5 kg et +12 324 FCFA. Le rendez-vous suivant reconstitue l’estimation de 12 kg et peut de nouveau prévoir Base–A. À la dernière date, l’horizon d’un cycle impose la comparaison immédiate, et A part pour un gain anticipé de +1 636 FCFA. Il n’y a eu aucune observation préalable dans ces deux campagnes M2 sous P3. Les traces H enregistrent tant les réinitialisations que les lectures de mémoire lorsqu’un départ est réalisé.

## Coût, carte et non-régressions

Un enfant M2 à horizon 2 ajoute quatre opérateurs et trois sacs à M1. Les profils M2 répété et mixte utilisent respectivement 15 et 17 sacs par enfant à horizon 2, et huit à horizon 1. Une campagne mixte consomme donc 153 sacs aux deux premières occasions H et 24 à la dernière. La campagne répétée à deux cycles consomme 45 sacs. Tous ces nombres restent sous les plafonds 64/192/576. Sur les huit essais H, le résidu de masse étendue reste au plus de 1,37 × 10⁻¹² kg et le maximum de micro-pas du parent atteint 164.

| P2 sur H | Modèle | Modèles enfants | Sacs | Sacs d’init (ms) | Sacs d’exécution (ms) | Agrégation (ms) | Pic résident (Mio) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixe | M1 | 633 | 276 | 0,809 | 0,455 | 0,0081 | 48,49 |
| Fixe | M2 | 705 | 330 | 1,374 | 0,565 | 0,0111 | 50,93 |
| Adaptatif | M1 | 633 | 276 | 0,767 | 0,388 | 0,0074 | 49,73 |
| Adaptatif | M2 | 705 | 330 | 0,938 | 0,441 | 0,0077 | 50,43 |

Les temps sont des mesures locales MSVC Release et cumulent les commandes de cohorte du parent. La mesure de mémoire échantillonne le pic résident du processus complet toutes les 20 ms sur un passage par variante. [Mesures natives P2](build-graphe-10b/lac-10b/qualification-P2.json) · [Mémoire](build-graphe-10b/memoire-processus.json)

La carte autonome montre les zones, les poissons espérés, les programmes, l’action choisie, le retour, les dépenses et les recettes. « Je pense que les poissons peuvent revenir dans cette zone en venant d’une autre partie du lac. » accompagne M2. La direction de l’échange supposé du programme retenu est visible en mode Pêcheur. Le mode Scientifique présente γ, la provenance, les stocks synthétiques, les bilans et l’erreur du premier cycle. Le contrôle Chrome passe à 390 et 1040 px sans requête HTTP. [Carte hors ligne](build-graphe-10b/carte-10b.html) · [Contrôle de la carte](build-graphe-10b/carte-test.log)

| Rejeu RED0 | Preuve |
| --- | --- |
| 33 exports 9B.2, 36 exports 9B.3 et 20 exports 9B.4 | [9B.2](build-graphe-10b/concordance-9b-2.json) · [9B.3](build-graphe-10b/concordance-9b-3.json) · [9B.4](build-graphe-10b/concordance-9b-4.json) |
| 55 exports 10A et 25 fixtures du banc historique | [Concordance 10A](build-graphe-10b/concordance-10a.json) · [Fixtures 10A](build-graphe-10b/fixtures-10a.log) |
| Primitives et transferts | [Groupes natifs](build-graphe-10b/event-native.log) · [Rejeu 8C.2](build-graphe-10b/replay-8c-2/qualification.json) |
| 24 archives avec croissance, empreintes, JSON et CSV | [Concordance des archives](build-graphe-10b/concordance-archives.json) |
| Contrat spatial strict, compilation TypeScript du front et 725 tests Vitest | [Contrat](build-graphe-10b/contracts.log) · [Front](build-graphe-10b/frontend-tsc.log) · [Vitest](build-graphe-10b/vitest.log) |
| Carte historique 10A | [Recette Chrome 10A](build-graphe-10b/replay-carte-10a/test.log) |

### Diagnostics API historiques

La compilation de l’API émet les quatre TS2379 de `guiers-economy.ts` signalés dans 9B.3, 9B.4 et 10A. L’option `exactOptionalPropertyTypes` exige un `string` quand le champ optionnel `netId` figure dans l’objet. [Journal API](build-graphe-10b/api-strict.log)

| Ligne | Écriture | Type fourni |
| ---: | --- | --- |
| 191 | Départ | `string \| undefined` |
| 205 | Navigation | `string \| undefined` |
| 213 | Récupération | `string \| undefined` |
| 217 | Débarquement | `undefined` explicite |

## Reproduction

Depuis la racine, utiliser les outils MSVC Release 7A-FINAL et Node locaux. Le banc lit les références 9B.3 et 10A qualifiées dans leurs dossiers historiques. Les preuves 10B sont produites dans le dossier ignoré par Git.

```powershell
$out = 'build-graphe-10b'
$node = 'build-guiers-tools/node.exe'
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-redistribution-tests event-native-tests
& "$out/runner/guiers-redistribution-tests.exe"
& $node scripts/guiers/verify-10b.mjs $out
& $node scripts/guiers/verify-10b.mjs $out --counterfactuals
& $node scripts/guiers/verify-10b.mjs $out --lake=P2
& $node scripts/guiers/verify-10b.mjs $out --lake=P3
& scripts/guiers/measure-10a-memory.ps1 $out -Increment 10b
& $node scripts/guiers/carte-9b-2.mjs $out --10b
& $node scripts/guiers/verify-carte-9b-4.mjs $out --10b
& $node scripts/guiers/replay-9b-4-history.mjs $out
& $node scripts/guiers/replay-9b-4-history.mjs $out 9b-4
& $node scripts/guiers/replay-9b-4-history.mjs $out 10a
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json"
```

Pour rejouer le banc 10A, placer une copie du runner dans un dossier de sortie dédié et y lancer `verify-10a.mjs --fixtures-only`. Les deux bancs utilisent le nom `contrefactuels/` dans leur dossier de sortie.
