# Irritator Web · Graphe · Incrément 6D-OBS

## Résultat

Les deux anomalies de densité sont reproduites. La première divergence apparaît dans l’observation brute de `abstract_division<3>`. À un même événement, le modèle transmet une valeur, une pente et un coefficient quadratique à ses voisins, puis son observation ne conserve que la valeur. Entre deux événements, le resampler QSS3 prolonge donc un palier. Sa déduplication retire les répétitions de ce palier et le collecteur Web rétablit les valeurs retirées sur la grille de restitution.

Les expériences ont aussi isolé des défauts dans les observations des sommes et des multiplicateurs. Ils expliquent les écarts mesurés entre `flux` et `reverse`, et entre la dérivée et ses deux contributions. La somme des huit flux diffusifs cellulaires reste de l’ordre de l’arrondi flottant. La proposition C++ est confinée à une copie de build soumise à validation. Le runner, l’API, le frontend, les deux niveaux historiques et les cinq fichiers natifs de production n’ont reçu aucune modification.

## État initial et reproduction

Branche `diffusion`, synchronisée avec `origin/diffusion`, HEAD `2630fa79a35563def655bdc8c40cd7db75c375f0`, index et arbre de travail propres au début. Les deux rapports antérieurs ont été lus intégralement. Aucun commit, changement de branche ni opération distante. Les seuls ajouts visibles par Git sont ce rapport et les sources de preuve. [6D](GRAPHE_INCREMENT_6D.md) · [6D-Natif](GRAPHE_INCREMENT_6D_NATIVE.md)

Deux exécutions complètes des projets natifs à quantum **0,001 kg**, pas resampler **0,01 j** et restitution **0,1 j**, aux horizons **1 000 j** et **300 j**. Les binaires de référence sont ceux du rapport 6D-Natif. Les SHA-256 contrôlés sont `5ae288f7720957ea02ce4442e6fbc86ae7921d109ae1005c4447ad7703bcd4ab` pour le runner et `a9df9a85550b5f05fcdc1dbcebd072e33f854a0fc7201a3a688b65af3cab9665` pour le CLI.

| Scénario et point | Densité JSON (kg/km²) | Biomasse JSON (kg) | Surface (km²) | B/A calculé (kg/km²) | Densité DOP853 (kg/km²) | Densité affichée |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Diffusion pure, C0 à 1,8 j | 111,387783374 | 108,145607800 | 1 | 108,145607800 | 108,145224764 | 111,39 kg/km² |
| Croissance logistique, C1 à 15,4 j | 20,674534765 | 55,612250827 | 2 | 27,806125413 | 27,802161685 | 20,67 kg/km² |

Les résultats concordent avec les valeurs arrondies du rapport 6D-Natif. Le navigateur affiche également **108,15 kg** et **55,61 kg**. Le JSON capturé sur la requête réelle de Chrome concorde numériquement avec les 82 séries du runner autonome. La sérialisation API transforme dix zéros négatifs en zéros positifs par scénario. Le CLI a été relancé indépendamment, avec des copies des projets enrichies des abonnements et le registre d’origine. Après alignement et choix de la dernière valeur parmi 42 et 50 doublons du CSV, les **1 066 164 valeurs appariées** concordent exactement. [Comparaison CLI](build-graphe-6d-obs/comparison.json) · [Chrome, diffusion](build-graphe-6d-obs/pure-obs-browser.json) · [Chrome, croissance](build-graphe-6d-obs/logistic-obs-browser.json)

## Parcours natif d’une observation

| Niveau | Comportement à la révision auditée |
| --- | --- |
| Simulation DEVS et `lambda()` | Pour chaque micro-étape, le moteur appelle les sorties des modèles imminents, distribue les messages et effectue les transitions. Les messages QSS1/2/3 contiennent respectivement 1, 2 ou 3 coefficients de Taylor. Pour QSS3, le troisième terme est le coefficient de (e^2), soit la moitié de la dérivée seconde. |
| État de l’intégrateur et `observation()` | L’intégrateur QSS3 peut évaluer son état continu cubique à partir de son origine physique et de `X, u, mu, pu` dans la convention (X+ue+mu e^2/2+pu,e^3/3). Il transmet une approximation quantifiée d’ordre inférieur aux atomes couplés. L’observateur appelle `observation(t, t - mdl.tl)` avant la transition, également au démarrage et à la finalisation. |
| `raw_sample` et `variable_observer` | L’abonnement résout un atome par chemin. `simulation::observe` associe son type natif au resampler avec le pas du groupe. Le brut contient `(t, valeur, dérivée première, dérivée seconde)`. Les champs omis valent zéro. Le tampon natif conserve les bruts successifs, y compris au même instant physique. |
| `qss_interpolator` | Le switch `get_interpolate_type` énumère les types QSS1, QSS2 et QSS3 et utilise `none` par défaut, notamment pour `constant`. Entre deux bruts, `none` utilise la valeur droite, QSS1 interpole linéairement, QSS2 utilise un Hermite cubique avec les deux pentes, QSS3 utilise (v_a+v'_aDelta+	frac12v''_aDelta^2). Hors intervalle, QSS1 et `none` prolongent une valeur, QSS2 la tangente et QSS3 le Taylor quadratique. |
| `resampler` et `resampled_sample` | Le dernier brut d’une même date gagne tant que la date est en attente. Le premier point fixe la phase de la grille. Un point rééchantillonné n’a que la date et la valeur. La publication supprime toute valeur égale à la précédente. À la finalisation, le resampler privilégie le dernier brut comme point terminal, qui peut lui-même être supprimé si sa valeur se répète. |
| `simulation_player` et `observation_sink` | Le lecteur avance le moteur, dépile les observateurs urgents ou tous les observateurs selon l’état, puis remet les bruts et les points publiés au collecteur. La dernière vidange scelle la série. Le CLI écrit les bruts et les métadonnées dans le flux IRB et son manifeste, puis refait le rééchantillonnage pour le CSV. |
| `grid_sink` et Next.js | Le collecteur retient la dernière publication alignée à ±10⁻⁶ j et maintient la dernière valeur publiée dans les trous. Il vérifie que le dernier brut atteint l’horizon. Le JSON expose ces séries. `native.ts` associe les chemins aux cellules et interpole linéairement entre lignes de la grille Web en lecture. |

Le point de sortie et le brut peuvent différer pendant les micro-étapes d’une même date. Pour l’utilisateur, c’est la dernière observation stabilisée à cette date qui compte. La distinction entre coefficient quadratique et dérivée seconde reste valable une fois les modèles stabilisés. [Types, conventions et atomes](lib/include/irritator/core.hpp#L1373) · [Ordre d’interpolation par type](lib/include/irritator/core.hpp#L10851) · [Étapes DEVS](lib/src/simulation.cpp#L328) · [Resampler](lib/src/observer.cpp) · [Abonnements](lib/src/variable-observer.cpp) · [Lecteur](lib/src/simulation-player.cpp#L389) · [Conversion CSV](lib/src/project-simulation.cpp#L931) · [Collecteur Web](web/engine/runner/graph6d.cpp#L45) · [Restitution Next.js](web/apps/frontend/lib/graph-lab/native.ts)

## Expériences minimales

La sonde C++ instancie des réseaux natifs autonomes en mémoire. Pour injecter des coefficients exacts, elle programme des atomes sources passifs au début de l’essai, puis le lecteur fait exécuter les transitions et les messages par Irritator. OBS-D recrée les couplages arithmétiques d’une arête dans le réseau d’essai. OBS-E teste directement le resampler et la règle de restitution avec des bruts connus. Le code vérifie numériquement les coefficients, les solutions fermées, l’endpoint et le rejeu des points. [Sonde](docs/graphe-6d/obs/probe.cpp) · [Traces OBS-A à OBS-F](build-graphe-6d-obs/minimal-complete.csv)

| Essai | Solution et résultat |
| --- | --- |
| OBS-A | (20/2=10). Brut `(10,0,0)`, une seule publication de 10. Le resampler déduplique les points suivants et le collecteur restitue 10 sur toute la grille. |
| OBS-B | ((10+2t)/2=5+t). Message `(5,1,0)`, brut `(5,0,0)`. À 1 j, le natif restitue 5 pour une valeur exacte de 6. |
| OBS-C | ((10+2t+0,5t²)/2=5+t+0,25t²). Message `(5,1,0.25)`, observation attendue `(5,1,0.5)`, brute `(5,0,0)`. À 1 j, le natif restitue 5 pour une valeur exacte de 6,25. À 2,25 j, le brut final vaut encore 5 pour une valeur exacte de 8,515625. |
| OBS-D | Avec (ho_i=2+t+t²), (ho_j=6-t) et (G=0,5), le flux est (F=-2+t+0,5t²) et le retour vaut (-F). L’inversion analytique est à (sqrt5-1 simeq 1,236068) j. À 1 j, les observations sont −0,75 et +0,5 kg/j, contre −0,5 et +0,5. À 1,25 j, les deux observations sont négatives alors que (F=+0,03125). Les messages gardent leur antisymétrie. Le gradient et une somme simple sur les mêmes entrées isolent aussi les défauts de `wsum` et `sum`. |
| OBS-E | Pour une constante puis un polynôme avec deux valeurs discrètes consécutives égales, la reconstruction est exacte sur les dates réellement rééchantillonnées. Avec (p(t)=(t-1)^2), pas natif 1 j et pas Web 0,5 j, la valeur de 1 maintenue à 0,5 j diffère de la valeur analytique 0,25. Ce point n’était jamais sur la grille native. |
| OBS-F | Au jour 0, le dénominateur 2 est suivi de 4 par un chemin supplémentaire de gain. Les sorties de densité passent de `(5,1,0.25)` à `(2.5,0.5,0.125)`. La restitution retient 2,5 à la date stabilisée. L’horizon de 2,25 j précède un événement prévu à 3 j. Le brut final est bien daté de 2,25 j, avec la valeur native 2,5 pour une valeur de référence 4,2578125. |

## Localisation dans les trajectoires 6D

| Cible | Dernier message avant la date | Brut stabilisé au même événement | Évaluation du message à la date cible | Point natif avant déduplication |
| --- | --- | --- | ---: | ---: |
| C0 à 1,8 j | à 1,585604169 j, `(111.387783374, -15.432017644, 1.454631248)` | `(111.387783374, 0, 0)` | 108,146086080 | 111,387783374 |
| C1 à 15,4 j | à 11,937990083 j, `(20.674534765, 1.970586920, 0.025775038)` | `(20.674534765, 0, 0)` | 27,805653265 | 20,674534765 |

Pour C0, l’émission suivante est à 1,804298553 j. Pour C1, elle arrive à 15,463461621 j et porte une valeur de 27,942639508. À 15,4 j, le brut de C1 a donc déjà été prolongé de 3,462 jours. À la date cible de chaque cas, le resampler calcule la valeur du palier puis la supprime par égalité avec sa dernière publication. Le rejeu de la règle de déduplication recoupe chaque publication effective des séries tracées sur l’horizon complet. Les CSV marquent explicitement les lignes `published` et `suppressed` dans la fenêtre d’intérêt. Les lignes `target` donnent le résultat du collecteur sur la grille. Le JSON réel puis le DOM confirment l’étape finale jusqu’à l’arrondi d’affichage. [Trace C0](build-graphe-6d-obs/pure-100-complete.csv) · [Trace C1](build-graphe-6d-obs/logistic-100-complete.csv)

## Pas, phase et bilan

Chaque scénario a été exécuté sur son horizon complet avec chacun des quatre pas natifs. Chaque flux de publications a été restitué avec chacun des quatre pas Web. Le tableau donne le maximum de (lvertho_mathrm{observée}-B/Avert), en kg/km², sous la forme **diffusion pure / croissance logistique**. La métrique compare deux observations du même run sur les dates de restitution.

| Resampler ↓ / restitution → | 0,01 j | 0,1 j | 0,5 j | 1 j |
| --- | ---: | ---: | ---: | ---: |
| 0,01 j | 3,7271 / 7,2607 | 3,2422 / 7,1316 | 2,8459 / 6,2759 | 2,8459 / 6,2759 |
| 0,1 j | 3,2422 / 7,1316 | 3,2422 / 7,1316 | 2,8459 / 6,2759 | 2,8459 / 6,2759 |
| 0,5 j | 2,8459 / 6,2759 | 2,8459 / 6,2759 | 2,8459 / 6,2759 | 2,8459 / 6,2759 |
| 1 j | 2,8459 / 6,2759 | 2,8459 / 6,2759 | 2,8459 / 6,2759 | 2,8459 / 6,2759 |

Un pas plus fin peut rendre visible un écart plus grand en atteignant une date plus proche du changement de palier. Pour une série plate d’origine, l’erreur entre deux événements dépend de l’âge du coefficient, (-z_1Delta-z_2Delta^2) à l’intérieur du même segment pour QSS3. Quand le pas natif est plus grossier que la grille Web, le maintien peut créer des paliers supplémentaires sur des dates jamais échantillonnées. OBS-E isole cet effet. Le cas nominal utilise des grilles alignées, à un écart d’accumulation flottante près.

Le témoin sans abonnement et les quatre exécutions avec abonnement ont produit les mêmes nombres de pas, dates, modèles imminents, ports et coefficients émis, contrôlés par une empreinte du flux DEVS. Diffusion pure, **23 278** pas et empreinte `17959365682150612569`. Croissance, **12 261** pas et empreinte `9495741704219000682`. La proposition C++ donne les mêmes empreintes lorsque la sonde est reliée à la bibliothèque reconstruite dans la copie de build. [CSV des configurations](build-graphe-6d-obs/)

## Proposition C++ et risques

La proposition corrige la conversion du polynôme des atomes arithmétiques en échantillon brut. Elle conserve les équations, les transitions, les messages `lambda()`, le quantum, le resampler et le protocole de restitution. Le générateur ne cible qu’une copie de `core.hpp` sous le dossier de preuve. `git apply --check` a validé le fichier de proposition sur HEAD. [Source de la proposition](docs/graphe-6d/obs/propose.mjs) · [Patch expérimental](build-graphe-6d-obs/proposed-core.patch)

Pour la division, si (c_0=1/b_0), (c_1=-b_1/b_0^2), (c_2=b_1^2/b_0^3-b_2/b_0^2), les coefficients du message sont (z_0=a_0c_0), (z_1=a_1c_0+a_0c_1) et (z_2=a_2c_0+a_1c_1+a_0c_2). À l’âge (e), le brut correspondant porte ((z_0+z_1e+z_2e^2,z_1+2z_2e,2z_2)). Cette convention prolonge le quotient tronqué déjà transmis en QSS. Elle donne la division exacte d’un polynôme par une surface constante. Avec un dénominateur variable, elle représente le polynôme émis autour de la dernière transition. Le test à dénominateur variable vérifie séparément le terme (c_2) et la translation à (e=0,5).

| Atome | QSS1 | QSS2 | QSS3 |
| --- | --- | --- | --- |
| `division` | Valeur scalaire conservée, avec le garde si le dénominateur initial est nul | Valeur à (e) et pente transmise à Hermite | Valeur à (e), pente translatée et courbure (2z_2) |
| `gain` | Valeur scalaire conservée | Pente (k a_1) ajoutée à la valeur déjà évaluée à (e) | Conversion (2ka_2) déjà correcte |
| `sum`, `wsum` | Valeur scalaire conservée | Pente de la somme transmise à Hermite | La courbure est deux fois la somme des coefficients quadratiques. Pour `sum`, le test `QssLevel >= 2` rendait de plus la branche QSS3 inaccessible. |
| `multiplier` | Valeur scalaire conservée | Pente du produit transmise à Hermite | Courbure (2(a_0b_2+a_1b_1+a_2b_0)). Le code actuel double déjà le terme croisé mais omet le facteur deux pour (a_0b_2) et (a_2b_0). |

Les courbes, les horodatages de publication et le volume des exports peuvent changer puisque les paliers artificiels disparaissent. En QSS2, Hermite utilise deux extrémités et peut dépasser les valeurs limites autour d’une discontinuité. Un cas explicite de saut et un cas de division à dénominateur s’approchant de zéro seraient utiles avant une adoption générale. Les projections polynomiales des messages sont locales. Les intégrateurs gardent un état continu et envoient des états quantifiés, ce qui laisse un écart résiduel possible entre une densité correctement observée et (B/A). Un audit général des autres fonctions `observation()` du catalogue est hors de cet incrément.

## Avant et après dans le build expérimental

Le premier rejeu transforme les coefficients effectivement émis en bruts, puis réutilise le resampler et la logique de grille. Une seconde expérience compile la proposition et réexécute les deux projets complets. Elle reproduit le résultat du rejeu aux deux dates cibles. À 1,8 j, la densité de C0 devient **108,146086080 kg/km²**. À 15,4 j, celle de C1 devient **27,805653265 kg/km²**. Les huit séries de biomasse de chaque scénario sont numériquement identiques à la référence native sur toute la grille. Le test OBS-F publie désormais 4,2578125 à 2,25 j. [Bruts observés après compilation](build-graphe-6d-obs/minimal-proposal.csv) · [Diffusion après compilation](build-graphe-6d-obs/pure-100-proposal.csv) · [Croissance après compilation](build-graphe-6d-obs/logistic-100-proposal.csv)

Maxima absolus sur la grille commune à 0,1 j. Les flux et les taux de référence sont des **diagnostics** évalués avec les biomasses et densités du jeu DOP853. Les densités de la proposition sont les observations natives effectivement produites par le build expérimental.

| Diagnostic | Diffusion avant | Diffusion après | Croissance avant | Croissance après |
| --- | ---: | ---: | ---: | ---: |
| Densité observée − B/A (kg/km²) | 3,242176 | 0,001306 | 7,131591 | 0,001287 |
| Flux + reverse observés par arête (kg/j) | 0,003452 | 0 | 0,002887 | 0 |
| Dérivée − croissance − diffusion observées (kg/j) | 0,468681 | 0 | 0,659006 | 3,55 × 10⁻¹⁵ |
| Somme des huit diffusions observées (kg/j) | 4,56 × 10⁻¹⁵ | 4,56 × 10⁻¹⁵ | 4,95 × 10⁻¹⁵ | 4,95 × 10⁻¹⁵ |
| Dérive par rapport à 140 kg en diffusion pure (kg) | 0,000957 | 0,000957 | — | — |
| Masse totale − ODE (kg) | 0,000957 | 0,000957 | 0,042707 | 0,042707 |
| Biomasse cellulaire − ODE (kg) | 0,000853 | 0,000853 | 0,011353 | 0,011353 |
| Densité observée − ODE (kg/km²) | 3,242559 | 0,001493 | 7,127627 | 0,004771 |
| B/A calculé − densité ODE (kg/km²) | 0,000733 | 0,000733 | 0,004541 | 0,004541 |
| Flux observé − flux évalué sur l’ODE (kg/j) | 0,003368 | 0,000180 | 0,002882 | 0,000402 |
| Dérivée observée − taux évalué sur l’ODE (kg/j) | 0,468844 | 0,000672 | 0,654743 | 0,008602 |

La quantification discrétise les messages de l’intégrateur. L’interpolation reconstruit ensuite une fonction à partir des bruts disponibles. L’alignement associe enfin ces valeurs à d’autres dates. Dans les anomalies initiales, la perte des coefficients précède de deux étapes la restitution. Après correction expérimentale, les écarts encore visibles contre l’ODE combinent l’approximation du schéma QSS3, l’interpolation d’observation et les dates de restitution. La comparaison à quantum constant ne sépare pas quantitativement toutes ces contributions et ne fournit pas de borne universelle à 0,001 kg. [Diagnostics et dates des maxima](build-graphe-6d-obs/diagnostics.json) · [Script de calcul](docs/graphe-6d/obs/diagnostics.mjs)

## Validation

### Bibliothèque native et modèles minimaux

| Vérification | Résultat |
| --- | --- |
| OBS-A à OBS-F et cas de coefficients complémentaires | Réussites avant et après. Avant, les assertions vérifient les défauts reproduits. Après, elles vérifient les valeurs analytiques sur la grille et à la clôture. |
| `test-api`, `test-qss`, `test-sim-player`, `test-project-parameters`, `test-project-wrapper-parameters` | 5 réussites avec chaque bibliothèque reconstruite en Release MSVC 19.52. `test-api` couvre les observateurs et le resampler. |
| `observation-native-tests` historique | Règles de clôture, ordre des points et doublons validés avec les deux bibliothèques reconstruites. |
| Projets complets et influence des abonnements | Horizons atteints dans les deux cas, mêmes empreintes du flux DEVS avec zéro à 82 observations et avec la proposition. |

### Runner, API, frontend et niveaux historiques

| Vérification | Résultat |
| --- | --- |
| Runner, `tests.mjs` du dépôt de référence | **88 réussites, 3 échecs historiques.** `hierarchy-sum` et `hierarchy-nested` ont 9 points au lieu de 14. `reference oracle` a 7 points au lieu de 10. |
| API, compilation TypeScript puis `backend.test` et `process.test` | **43 réussites.** |
| Frontend, TypeScript et Vitest | Typecheck réussi, **686 réussites** dans 53 fichiers. Le frontend historique a été réexécuté avec le Node 26.13.0 disponible sur le poste. |
| Playwright Chrome, Graphe natif, Graphe ODE, conservation des niveaux et Guiers | **11 réussites**, avec le frontend de production de la recette 6D-Natif et sur la pile API/runner de référence. |
| Recette directe des deux anomalies dans Chrome | **2 réussites**, comparaison des 82 séries JSON et extraction du texte de l’inspecteur. |

La première recette navigateur pointait vers une API restée absente sur le port de destination du build Next.js. Les parcours sont passés après correction du port. Les premiers lancements de tests API et runner dans des dossiers isolés nécessitaient également les dépendances et les chemins des fixtures historiques. Le bilan ci-dessus provient des exécutions corrigées. Les suites historiques Web ont validé la pile de référence. La proposition native a été vérifiée dans le build isolé avec les tests C++, les deux simulations complètes et le collecteur 6D compilé avec la bibliothèque expérimentale. [Logs de validation](build-graphe-6d-obs/)

## Reproduction et pièces de preuve

Les traces et exports sont sous `build-graphe-6d-obs/`, couvert par l’exclusion Git `build*/`. Les observations complètes du CLI et les réponses JSON sont conservées séparément des traces ciblées. Dans les CSV, `step` donne le numéro de micro-étape et les identifiants des modèles imminents. `message` donne les coefficients effectivement transmis. `channel` précise l’interpolation et les volumes. `raw`, `published`, `suppressed` et `target` jalonnent ensuite l’observation. Les essais minimaux sont natifs et s’arrêtent à la restitution en mémoire. Le JSON HTTP et le DOM ont été contrôlés sur les deux projets 6D servis par le Graphe.

- Depuis la racine, compiler le CLI et la bibliothèque Release dans un dossier de build dédié, suivant les commandes 6D-Natif. La sonde de preuve est compilée en C++20 avec `/MD`, les en-têtes `lib/include` et `external/rapidjson/include`, et les liaisons `irritators-0.1.lib`, `shell32.lib`, `advapi32.lib` et `ole32.lib`. Les commandes locales sont conservées dans le dossier de preuve.
- Lancer `probe minimal` pour OBS-A à OBS-F. Pour chaque scénario, lancer `probe pure 100 trace.csv` ou `probe logistic 100 trace.csv`. Les arguments 10, 2 et 1 correspondent aux pas natifs 0,1, 0,5 et 1 j. L’argument 0 lance le témoin sans abonnements. Utiliser de nouveaux noms de traces pour chaque run.
- Exécuter les deux scénarios du runner et capturer leurs JSON dans le dossier de preuve. Exécuter la recette Playwright 6D-Natif avec `IRRITATOR_GRAPH6D_PROOF` et la recette ciblée `browser.mjs` avec les serveurs locaux disponibles. Le script de 6D-Natif refait la comparaison des deux exports CLI indépendants avec les réponses Web.
- Pour l’essai proposé, copier les sources CMake, les bibliothèques, les exemples et les tests dans un sous-dossier dédié de `build-graphe-6d-obs/`. Appliquer le générateur `propose.mjs` à l’en-tête de cette copie, la compiler, puis relier une seconde sonde en utilisant ses en-têtes et sa bibliothèque. Lancer `probe minimal-proposal`. Avec une copie du registre `graph6d` à côté de cet exécutable, `probe --graph6d pure` et `probe --graph6d logistic` génèrent les JSON expérimentaux attendus par `diagnostics.mjs`.
