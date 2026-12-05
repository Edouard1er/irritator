# Irritator · Graphe 10A · Comparaison des modèles prospectifs

**Résultat.** Sur H, les programmes répétés donnent les mêmes décisions P2 avec M0 et M1. L’ajout des programmes mixtes sous M1 déplace deux choix P2 sur trois, en modes fixe et adaptatif. Pour P3, M1 à deux cycles répétés reporte le départ à la dernière opportunité. Un programme mixte permet à nouveau un premier départ en prévoyant un maintien à la base au deuxième cycle. Sur ANT3, l’ajout des programmes mixtes sous M1 augmente le regret de 0 à 0,544 kg selon les témoins physiques. L’effet sur le choix et la qualité de ce choix dépendent donc du modèle, des alternatives et du critère. [Critères préalables](scripts/guiers/CRITERES_10A.md) · [P2 sur H](build-graphe-10a/lac-10a/qualification-P2.json) · [P3 sur H](build-graphe-10a/lac-10a/qualification-P3.json) · [Contrefactuels ANT3](build-graphe-10a/contrefactuels/qualification.json)

## Composition de T*

Le cadre conserve T = (A, B, A*b), T' = (T, C, T*) et T* = (A*c, B*, A**). A*c correspond à la simulation physique et économique de référence. Son compte stabilisé et le poids débarqué alimentent B*. Au rendez-vous, B* utilise l’estimation déclarée ou apprise par compte et zone, les itinéraires, les restrictions et les tarifs accessibles. Le modèle prospectif décrit la capture possible dans ces conditions. A** est le mécanisme qui exécute les instances de ce modèle. [Mémoire et apprentissage 9B.3](GRAPHE_INCREMENT_9B_3_MEMOIRE_APPRENTISSAGE.md) · [Anticipation 9B.4](GRAPHE_INCREMENT_9B_4_SIMULATION_ANTICIPATIVE.md)

| Exécution | Responsabilité |
| --- | --- |
| Atomes du prototype prospectif | Les constantes déclenchent les cycles sur l’horloge interne. Les opérateurs décodent le programme et calculent les captures. Les mémoires transmettent entre cycles l’estimation dans M0 et les stocks restants dans M1. |
| Atomes du graphe parent | Lecture du compte, lecture et mise à jour de la mémoire, transmission des commandes, porte exclusive de départ et annulation des itinéraires alternatifs. Navigation, prélèvements, transferts et écritures ont lieu dans A*c. |
| `simulation_wrapper` | Prépare le plan factoriel borné, copie et initialise le prototype dans un coordinateur par candidat. Exécute les enfants, collecte les observations et publie les statuts individuels ainsi que la clôture. Le mode `collect_only` délègue la comparaison à B*. |
| Superviseur C++ du runner | Associe les opportunités successives par compte et zone, prépare les entrées, attend les lectures et la clôture, contrôle les observations, calcule les comptes hypothétiques et sélectionne selon P2 ou P3. Il transmet la première action aux portes du parent. |
| Observation et restitution | Les dernières valeurs natives des cibles prospectives donnent les quantités par cycle. Les retours effectifs d’A*c alimentent l’erreur et la mémoire. Les exports lient les dates, les zones, les statuts, le programme et le choix. Le banc confronte ces données à des oracles et à des témoins externes. |

8F fournit un B* couplé `ObserverDecision` avec lecture, contexte de campagne, attente de la clôture, filtre et sélecteur. 8L sélectionne un prototype par routage vers un wrapper prédéclaré. Guiers choisit le prototype à la construction d’une campagne. 8N fournit un exemple de comparaison sur des erreurs vérifiées entre fenêtres appariées. Dans 10A, le mode adaptatif révise la capture accessible et le protocole fixe le modèle par essai. 8O établit l’identification des trajectoires, des statuts et de la provenance. Guiers collecte les valeurs aux échéances discrètes du prototype avec le même moteur d’observation. Le code réutilise ces mécanismes sur `diffusion`. [8F](reports/bstar-generic-components-test-8F.md) · [8L](reports/bstar-generic-components-test-8L.md) · [8N](reports/bstar-generic-components-test-8N.md) · [8O](reports/bstar-generic-components-test-8O.md) · [Exécution embarquée](lib/src/embedded-simulation.cpp)

Un B* couplé autonome est envisageable sur ce périmètre borné avec les mémoires, opérateurs, barrières de campagne, filtres et sélecteurs déjà disponibles. Il faudrait représenter les itinéraires et contraintes datées sur des ports, transporter les identités de zones, chaîner les comptes hypothétiques par candidat et qualifier la publication causale et le rejeu de 9B.4. Le périmètre 10A conserve la supervision hybride, ce qui permet de comparer les représentations avec le même superviseur. La préparation, l’agrégation économique et le choix sont des fonctions C++. [Graphe prospectif et superviseur](web/engine/runner/guiers-anticipation.hpp) · [Lecture et décisions physiques](web/engine/runner/guiers-spatial-choice.hpp)

## Représentations et programmes

Avec M0, une exploitation en zone z produit q = Q estimé à chaque cycle. Les mémoires relaient l’estimation par zone. Avec M1, S₀ = Q estimé / η et q = ηS à chaque exploitation. Le stock devient S − q dans la zone exploitée et reste constant dans l’autre. La fraction synthétique η est de 0,8 pour A et 0,2 pour B dans les essais. Elle a sa propre provenance, distincte de la capturabilité physique. Seules les estimations accessibles initialisent les enfants. [Configuration native](web/engine/runner/guiers-mobility.cpp) · [Contrat de requête et de trace](web/packages/contracts/guiers-spatial-choice.ts)

Le contrat accepte `anticipation.model` (`M0` ou `M1`) et `anticipation.programSet` (`repeated` ou `mixed`). L’omission des deux champs retrouve le profil 9B.4. Le profil M1 demande les fractions et leur provenance. Le profil M0 reçoit les captures estimées. L’ordre de parcours peut être permuté pour l’épreuve d’indépendance. Le départage garde l’ordre canonique fixé avant les essais. Avec le profil 10A à un cycle, B* emploie la valeur algébrique commune Q pour le verdict exact. L’observation native garde l’arrondi de la simulation.

L’option mixte compare le produit des trois actions à deux dates et réduit le plan aux trois actions au dernier rendez-vous. L’identifiant exploitable d’un programme est sa suite de zones stables, avec une entrée vide pour Base. Les étiquettes A et B désignent les zones dans l’opportunité qui déclenche la campagne. Un départ peut donc garder la même zone physique malgré un échange des étiquettes au rendez-vous suivant. L’état d’un enfant traverse ses deux cycles indépendamment des autres enfants. Une sortie vers Base crée une prévision de zéro capture et zéro dépense. Les recettes d’un premier cycle sont disponibles pour l’admissibilité du second. [Preuve du changement d’étiquettes](build-graphe-10a/fixtures-10a/T3-zones-stables-bilan.json) · [Témoin des recettes](build-graphe-10a/fixtures-10a/T5-avec-recettes-bilan.json)

Chaque trace distingue les candidats évalués, le programme retenu, l’action autorisée et le retour constaté. Dans T3, A–B est retenu au premier rendez-vous avec M1. Le programme exécuté est A–A, car le deuxième rendez-vous lance une nouvelle comparaison à horizon 1. La trace maintient l’ordre compte et estimations → demande → init → run → clôture → décision. Si un candidat dépasse le budget, le runner conserve le diagnostic de l’enfant et décide Base. [Trace T3](build-graphe-10a/fixtures-10a/T3-M1-bilan.json) · [Trace du repli](build-graphe-10a/fixtures-10a/T9-mixed-natif.json)

## Fixtures et oracles

Les 25 essais natifs vérifient le plan, les quantités et comptes à 10⁻⁷ kg/FCFA, les seuils d’admissibilité, la causalité et les transferts physiques. L’oracle indépendant calcule les captures M1 avec le nombre d’exploitations antérieures de la zone, y compris entre deux actions différentes. Les comparaisons d’horizon 1 couvrent P2 et P3 ainsi qu’un cas de captures estimées égales. [Banc et oracle](scripts/guiers/verify-10a.mjs) · [Journal](build-graphe-10a/fixtures-10a.log) · [Qualification](build-graphe-10a/fixtures-10a/qualification.json)

| Programme ANT3 | M0 (kg) | M1 (kg) | Témoin statique A*c (kg) |
| --- | ---: | ---: | ---: |
| A–A | 16 | 9,6 | 2,9002 |
| A–B | 14 | 14 | 3,8065 |
| A–Base | 8 | 8 | 1,5226 |
| B–A | 14 | 14 | 3,8065 |
| B–B | 12 | 10,8 | 4,3505 |
| B–Base | 6 | 6 | 2,2839 |
| Base–A | 8 | 8 | 1,5226 |
| Base–B | 6 | 6 | 2,2839 |
| Base–Base | 0 | 0 | 0 |

| Contrôle | Observation |
| --- | --- |
| T1–T3 | A remporte les verdicts à horizon 1 dans les deux modèles. À horizon 2 répété, A gagne sous M0 et B sous M1, pour P2 et P3. Le départage mixte retient A–B devant B–A à 14 kg pour P2 sous M1. |
| T4 | Une fermeture est contrôlée à sa date. Si les deux zones sont fermées d’abord, Base–A peut être retenu et le premier cycle reste à quai. |
| T5 | À 300 FCFA au départ et sans recette, A–B est abordable au premier cycle uniquement. La vente prévue au premier cycle rend le second abordable dans le témoin apparié. |
| T6 | L’ordre inverse change les indices natifs et conserve les observations, dépenses et verdicts par programme, pour M0 et M1. |
| T7 | La capture prévue de B est de 6 kg. Le retour physique de 2,283906 kg met à jour la mémoire de B à 4,141953 kg. L’opportunité suivante lit cette quantité et le compte clôturé. |
| T8 | Avec les mêmes premières actions réalisées, l’ajout d’alternatives conserve émissions, stocks, transferts et écritures. Le banc compare aussi chaque essai à un témoin physique à itinéraires fixés. |
| T9 | À un sac par enfant, les candidats ont le statut `budget-exceeded`, sans trajectoire complète ni score. Les replis répété et mixte gardent la pirogue à la base aux deux dates. |

## Ce qui change sur H

Les 28 campagnes à une pirogue reprennent les requêtes synthétiques `1-suffisant` de 9B.3, le même environnement sans croissance, G1/Z1, G2/Z2, trois rendez-vous et un solde initial de 220 000 FCFA. En mode adaptatif, α = 0,5. Les témoins sans prospective sont exécutés par le même runner. A désigne Z1, B désigne Z2 et « Base » une opportunité sans départ. [Séries et paires P2](build-graphe-10a/lac-10a/qualification-P2.json) · [Séries et paires P3](build-graphe-10a/lac-10a/qualification-P3.json)

| Série | Politique | Occasions qui changent sur trois, fixe / adaptatif |
| --- | --- | --- |
| A · M0 → M1, répétés à deux cycles | P2 | 0 / 0 |
| A · M0 → M1, répétés à deux cycles | P3 | 2 / 2 |
| B · Un → deux cycles, répétés | P2 | M0 0 / 0, M1 0 / 0 |
| B · Un → deux cycles, répétés | P3 | M0 0 / 0, M1 2 / 2 |
| C · Répétés → mixtes, deux cycles | P2 | M0 0 / 0, M1 2 / 2 |
| C · Répétés → mixtes, deux cycles | P3 | M0 0 / 0, M1 2 / 2 |

Pour P2 et à information fixe, la première campagne M1 classe B–B devant A–A (22,5 contre 14,4 kg). A–B et B–A obtiennent 24,5 kg. Le départage en faveur d’A–B fait partir la pirogue en Z1. Au deuxième rendez-vous, le mode fixe conserve A–B comme premier du classement et retourne en Z1. Le mode adaptatif ramène son estimation de Z1 à 6,245 kg après 0,490 kg débarqué et classe alors B–B devant A–B (22,5 contre 18,745 kg). [P2 fixe](build-graphe-10a/lac-10a/P2-fixe-M1-h2-mixed-bilan.json) · [P2 adaptatif](build-graphe-10a/lac-10a/P2-adaptatif-M1-h2-mixed-bilan.json)

Pour P3, le gain prévu d’A–A passe de +3 272 FCFA sous M0 à −7 528 FCFA sous M1 au premier rendez-vous. Base remporte alors la comparaison des programmes répétés. En mode mixte, A–Base et Base–A gagnent chacun +1 636 FCFA attendus. Le départage retient A–Base. Le retour réel réduit suffisamment l’estimation adaptative pour que Base l’emporte ensuite. En mode fixe, la décision suivante recalcule et retient à nouveau A–Base. Ces différences portent sur le gain attendu et sur le calendrier effectif des départs. [P3 répété](build-graphe-10a/lac-10a/P3-fixe-M1-h2-repeated-bilan.json) · [P3 mixte](build-graphe-10a/lac-10a/P3-fixe-M1-h2-mixed-bilan.json) · [P3 mixte adaptatif](build-graphe-10a/lac-10a/P3-adaptatif-M1-h2-mixed-bilan.json)

| Cas H | Trajet exécuté | Départs / refus | Kg ramenés | Dépenses (FCFA) | Gain (FCFA) | Solde (FCFA) | Biomasse libre finale (kg) | Erreur absolue moyenne (kg) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| P2 fixe, témoin et répétés | B, B, B | 3 / 0 | 5,720 | 181 272 | −174 837 | 45 163 | 3 488,039 | 10,593 |
| P2 fixe, M1 mixte | A, A, B | 3 / 0 | 2,925 | 84 152 | −80 862 | 139 138 | 3 490,834 | 11,192 |
| P2 adaptatif, témoin et répétés | B, A, B | 3 / 0 | 4,366 | 132 712 | −127 801 | 92 199 | 3 489,394 | 9,122 |
| P2 adaptatif, M1 mixte | A, B, B | 3 / 0 | 4,354 | 132 712 | −127 813 | 92 187 | 3 489,405 | 9,126 |
| P3 fixe, témoin, M0 et M1 mixte | A, A, A | 3 / 0 | 1,421 | 35 592 | −33 993 | 186 007 | 3 492,338 | 11,526 |
| P3 fixe et adaptatif, M1 répété h2 | Base, Base, A | 1 / 2 | 0,490 | 11 864 | −11 313 | 208 687 | 3 493,270 | 11,510 |
| P3 adaptatif, témoin, M0 et M1 mixte | A, Base, Base | 1 / 2 | 0,490 | 11 864 | −11 313 | 208 687 | 3 493,270 | 11,510 |

L’erreur signée est le poids ramené moins la prévision du premier cycle sélectionné. Les 28 essais H surestiment tous les cycles réalisés. Par exemple, dans P2 fixe M1 mixte, les trois erreurs signées sont −11,510, −11,527 et −10,537 kg. Le dénominateur de la moyenne est le nombre de départs clôturés. La comparaison des erreurs P3 porte donc sur des effectifs et parfois des dates différents. Le banc conserve les valeurs individuelles, l’effort par zone et cellule ainsi que le gain et le solde à chaque occasion. Sous P2 fixe, l’effort passe de 144 km·h en Z2 à 96 km·h en Z1 et 48 en Z2. Sous P3 fixe, la variante M1 répétée passe de 144 à 48 km·h en Z1 en réduisant les départs. Le résidu maximal de masse étendue sur H est de 1,37 × 10⁻¹² kg. Le domaine d’inférence reste celui de trois opportunités et d’une écologie sans croissance. [Erreurs P2](build-graphe-10a/lac-10a/P2-fixe-M1-h2-mixed-indicateurs.json) · [Erreurs P3](build-graphe-10a/lac-10a/P3-fixe-M1-h2-repeated-indicateurs.json)

Le prolongement à deux pirogues compare M1 répété et mixte en P2 adaptatif sur la requête historique à quatre occasions. Deux choix changent. Les quatre sorties et les comptes séparés passent les contrôles, avec 120 sacs pour 12 candidats en mode répété, et 300 sacs pour 24 candidats en mode mixte sur les deux comptes. L’effort total reste de 96 km·h par zone dans les deux campagnes. [Prolongement à deux pirogues](build-graphe-10a/lac-10a/qualification-deux-pirogues.json)

## Qualité contrefactuelle sur ANT3

Chaque programme admissible repart du même état physique initial reconstruit par requête dans un nouveau processus natif. Les paramètres, stocks, comptes et horloges sont reproduits à partir des entrées de la fixture. Le témoin exécute les deux actions prévues sans réoptimisation. Cette reconstruction est qualifiée pour l’état initial de la fixture. Elle ne couvre pas la reprise d’un état arbitraire du moteur au milieu d’une campagne. Les résultats physiques restent en dehors du flux d’information de B*.

Le critère de référence J est la capture cumulée à deux cycles. A*c place B–B en tête à 4,3505 kg. A–B et B–A sont à égalité à 10⁻⁷ kg à 3,8065 kg. A–A obtient 2,9002 kg. Le regret est la meilleure capture de référence dans l’ensemble comparé moins celle du programme effectivement retenu par le prospectif à sa première comparaison. [Requêtes, trajectoires par cycle et classements](build-graphe-10a/contrefactuels/qualification.json)

| Prospectif | Programme retenu | Kg anticipés à deux cycles | Kg du témoin apparié | Regret (kg) |
| --- | --- | ---: | ---: | ---: |
| M0 répété | A–A | 16 | 2,9002 | 1,4503 |
| M1 répété | B–B | 10,8 | 4,3505 | 0 |
| M0 mixte | A–A | 16 | 2,9002 | 1,4503 |
| M1 mixte | A–B | 14 | 3,8065 | 0,5440 |

## Coût et restitution

Les mesures ci-dessous correspondent à la paire P2 fixe sur H, à deux cycles, sous MSVC Release. Le temps de collecte cumule la collecte du runner, les observations couplées et les contrôles du protocole. Le total du graphe parent par rôle comprend les 5 945 modèles du couplage, les 14 441 du compte natif, les modèles de navigation et 69 modèles de choix spatial sous le prospectif fixe. Le mode adaptatif ajoute 60 modèles de mémoire pour ce profil P2. Les preuves conservent aussi le nombre de modèles par prototype, par campagne et dans les instances candidates. Le maximum des pas physiques des 28 essais est de 19 814, et le maximum des micro-pas à une date est de 137. [Mesures et budgets P2](build-graphe-10a/lac-10a/qualification-P2.json) · [Mesures et budgets P3](build-graphe-10a/lac-10a/qualification-P3.json)

| Modèle et ensemble | Construction globale (ms) | Initialisation globale (ms) | Collecte (ms) | Construction prospectifs (ms) | Sacs d’init (ms) | Sacs d’exécution (ms) | Agrégation (ms) | Sélection (ms) | Candidats / modèles enfants / sacs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| M0 répété | 6,94 | 4 464,56 | 22,89 | 0,235 | 0,222 | 0,136 | 0,0038 | 0,0011 | 9 / 117 / 87 |
| M0 mixte | 8,57 | 4 787,69 | 14,39 | 0,315 | 0,440 | 0,229 | 0,0034 | 0,0008 | 21 / 477 / 255 |
| M1 répété | 7,45 | 4 252,03 | 15,79 | 0,244 | 0,241 | 0,153 | 0,0040 | 0,0008 | 9 / 165 / 96 |
| M1 mixte | 7,63 | 4 309,94 | 13,17 | 0,241 | 0,729 | 1,121 | 0,0087 | 0,0011 | 21 / 633 / 276 |

Les deux premières campagnes passent de 3 à 9 candidats. La dernière en garde 3. Le plafond individuel reste à 64 sacs. Le plafond par campagne prend la valeur de 192 ou 576, selon le nombre de candidats à l’horizon effectif. Les durées des sacs d’init et de run incluent le routage du parent et les travaux du wrapper. L’initialisation globale domine le temps total. Les pics résidents échantillonnés toutes les 20 ms s’étendent de 48,53 à 49,37 Mio pour les quatre essais P2 fixes. Cette mesure englobe le processus natif complet et chaque variante fait l’objet d’un seul passage. [Mesure de mémoire](build-graphe-10a/memoire-processus.json)

La carte réutilise la restitution autonome du lac. En mode Pêcheur, elle présente ce qui est estimé, la représentation de la prochaine pêche, les programmes comparés, le programme retenu, la zone effectivement pêchée, le retour et la révision de l’estimation, avec l’argent en FCFA. Les formulations de M0 et M1 sont « Je pense retrouver autant de poissons à chaque sortie. » et « Je pense qu’il restera moins de poissons si je continue au même endroit. ». Le mode Scientifique présente également les erreurs et séries disponibles. La recette Chrome vérifie les deux tailles d’écran, les deux modèles, le dernier rendez-vous et le témoin sans prospective, avec zéro requête réseau. [Carte hors ligne](build-graphe-10a/carte-10a.html) · [Contrôle Chrome](build-graphe-10a/carte-test.log)

## Non-régressions et limites de validation

| Vérification | Résultat |
| --- | --- |
| T0 · 9B.2, 9B.3, 9B.4 | 33, 36 et 20 exports historiques concordants, hors chronométrage. Les relectures contrôlent les choix, le protocole, les émissions, les stocks, les transferts et le registre. Le banc historique 9B.4 passe également ses fixtures et six campagnes H. [9B.2](build-graphe-10a/concordance-9b-2.json) · [9B.3](build-graphe-10a/concordance-9b-3.json) · [9B.4](build-graphe-10a/concordance-9b-4.json) · [Banc 9B.4](build-graphe-10a/replay-9b-4.log) |
| Primitives et transferts | 7 groupes historiques et 10 groupes de campagne passent. Les fixtures de transfert 8C.2 sont rejouées avec le runner 10A. [Primitives](build-graphe-10a/event-native.log) · [8C.2](build-graphe-10a/replay-8c-2/qualification.json) |
| Archives avec croissance | Les 24 archives 7D.2-UI conservent leurs empreintes et concordent avec les JSON et CSV natifs archivés. Ce contrôle relit les archives. [Concordance des archives](build-graphe-10a/concordance-archives.json) |
| Interface et contrats | 725 tests Vitest et 57 fichiers passent avec le chargeur de configuration `runner`, deux travailleurs et le cache désactivé. Le contrôle TypeScript du front et la compilation stricte du contrat spatial passent. [Vitest](build-graphe-10a/vitest.log) · [TypeScript front](build-graphe-10a/frontend-tsc.log) · [Contrat strict](build-graphe-10a/contracts.log) · [Carte 9B.4](build-graphe-10a/carte-historique-9b-4/test.log) |

9B.4 avait reproduit deux échecs Vitest sur la référence 9B.3, avec un délai de 5 000 ms sur la lecture à trois vitesses et un statut de gradient introuvable. Ils ne se reproduisent pas avec les options de cette recette. Le chargeur en mode `bundle` a rencontré ici un refus d’écriture sur `.vite-temp`. Le contrôle du front a utilisé `--incremental false` pour éviter l’écriture d’un cache TypeScript. L’API conserve les quatre TS2379 historiques de `guiers-economy.ts` aux lignes 191, 205, 213 et 217. Les délais de lanceur de 90 s déjà dépassés dans les grands profils 9A-N et 9B.1 restent documentés. Ces grands profils ne font pas partie des rejeux 10A. [Rapport des incidents 9B.4](GRAPHE_INCREMENT_9B_4_SIMULATION_ANTICIPATIVE.md#non-régressions) · [Diagnostics API](build-graphe-10a/api-strict.log)

## Reproduction

Branche `diffusion` au point de départ `aee9caf862746c866a8c6fcfa74825ca2a7767bb`. Les preuves sont dans `build-graphe-10a/`. Le banc H lit les requêtes 9B.3 déjà qualifiées dans `build-graphe-9b-3/lac-9b-3`. Les relectures historiques utilisent les exports des trois incréments correspondants. La qualification s’exécute depuis la racine avec Node 24.22.3 et la bibliothèque MSVC Release 7A-FINAL.

```powershell
$out = 'build-graphe-10a'
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
$node = 'build-guiers-tools/node.exe'
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner event-native-tests
& $node scripts/guiers/verify-10a.mjs $out --fixtures-only
& $node scripts/guiers/verify-10a.mjs $out --policy=P2,P3
& $node scripts/guiers/verify-10a.mjs $out --two-boats
& scripts/guiers/measure-10a-memory.ps1 $out
& $node scripts/guiers/carte-9b-2.mjs $out --10a
& $node scripts/guiers/verify-carte-9b-4.mjs $out --10a
& $node scripts/guiers/verify-9b-4.mjs $out
& $node scripts/guiers/replay-9b-4-history.mjs $out
& $node scripts/guiers/replay-9b-4-history.mjs $out 9b-4
& $node scripts/guiers/verify_experiment_8c_2.mjs "$out/runner/irritator-runner.exe" "$out/replay-8c-2"
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json"
```
