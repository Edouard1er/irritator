# Irritator · Graphe 10E · Consolidation de B*

Référence `diffusion` à `e0b54b246b0241ed5597303881dbd848d75fc609`. Le banc 10E réemploie les contrats d’ObserverDecision et de SelectProspective pour apparier les prévisions de pêche, produire les MAE communes et arbitrer une cohorte de modèles. La bibliothèque M0–M2, l’adaptation du plan et le calendrier restent pilotés par un superviseur de banc. Le parcours opérationnel de Guiers continue d’exécuter la référence 10D. [Critères préalables](scripts/guiers/CRITERES_10E.md)

## Formalisation et implémentation

La formalisation conserve $T=(A,B,A_b^*)$, $T'=(T,C,T^*)$ et $T^*=(A_c^*,B^*,A^{**})$. T est la triade de référence, T′ place T et T* dans la relation d’observation modélisée par C. L’incrément porte sur T*, avec les responsabilités et le circuit de l’équation 17 repris dans 8F et la répartition de 9B.4. [8F](reports/bstar-generic-components-test-8F.md) · [9B.4](GRAPHE_INCREMENT_9B_4_SIMULATION_ANTICIPATIVE.md)

| Élément | Réalisation Guiers | Réalisation dans le banc |
| --- | --- | --- |
| $A_c^*$ | Calendrier, populations et échanges du lac, navigation, pêche, récupération et comptes natifs | Environnement de référence à deux zones de SEL5, par rejeu causal de ses confirmations, disponibilités et retours. SEL3 et SEL4 emploient des observations explicitement synthétiques. |
| $B^*$ | Mémoire et bibliothèque du compte, préparation des expériences, évaluation, choix et action. Atomes natifs et fonctions du superviseur participent à cette réalisation. | `GuiersEvidence` apparie, calcule et conserve les scores, et départage une cohorte scellée. Le banc pilote le calendrier, la bibliothèque, la règle de tolérance du courant, le wrapper et la publication. |
| Représentations prospectives de B* | M0 garde Q, M1 et M2 gardent leurs stocks propres. M2 échange les stocks entre occasions selon les conditions 10D. | Même bibliothèque et mêmes paramètres par zone, avec α = 0. Une hypothèse inactive garde son historique. |
| $A^{**}$ | Prototype DEVS instancié pour chaque programme de la cohorte choisie | Mêmes prototypes `guiers_anticipation::experiment`, mêmes plans mixtes et mêmes horizons 1 et 2. Chaque simulation enfant reçoit une copie de la représentation active. |
| Infrastructure d’exécution | Coordinateur, allocation de ressources, initialisation, wrapper, collecte et historiques | Les mêmes mécanismes d’exécution natifs, avec un adaptateur de traces autour du couplé. |

```mermaid
flowchart LR
    AC["A*c · pêche, captures, comptes"] -->|opportunité et informations accessibles| B["B* · mémoire, représentation et décision"]
    B -->|action publiée| AC
    AC -->|confirmation et retour du cycle| B
    B -->|programme et copie de la représentation active| P["A** · une instance DEVS par programme"]
    P -->|statuts et résultats prospectifs| B
```

Les traces du lac reposent sur un cas expérimental et non calibré. Les retours physiques proviennent de simulations du socio-écosystème ou, dans SEL3/SEL4, de valeurs imposées par la fixture. La preuve porte sur l’architecture d’un modèle réflexif. La synchronisation avec des observations réelles relève du palier jumeau numérique. [Plan expérimental](docs/PLAN_EXPERIMENTAL.md)

## ARC0 · ObserverDecision et SelectProspective

| Référence | Contrat constaté et réemploi |
| --- | --- |
| 8F, 8G, 8I | `ObserverDecision` est une définition couplée. Schaefer fournit la lecture de N et C, la jointure d’une campagne, le calcul de ΔC et la commande exclusive. 8G introduit les preuves de regroupement et d’unicité. 8I ajoute les plans structurés et l’évaluation groupée. Guiers échange des fenêtres de pêche et des retours plutôt que le couple d’état Schaefer. [8F](reports/bstar-generic-components-test-8F.md) · [8G](reports/bstar-generic-components-test-8G.md) · [8I](reports/bstar-generic-components-test-8I.md) |
| 8H, 8J, 8K, 8L | Les transactions de plans scellés, l’isolation et les statuts de l’enfant restent disponibles. `ProspectiveLibrary` en 8L route état, contexte et plan vers une occurrence préconfigurée choisie. 10D utilise une autre capacité effective, l’installation et l’initialisation différée d’un prototype construit après le verdict. [8H](reports/bstar-generic-components-test-8H.md) · [8L](reports/bstar-generic-components-test-8L.md) · [Initialisation de projet](lib/src/project-simulation.cpp) |
| 8M et 8N | La fenêtre `temporal_pair` impose une prévision au début et une observation à l’échéance. `campaign_aggregate` streaming conserve les clés historiques. 8N forme une cohorte appariée, normalise les clés pour les derniers scores et route une unique branche opérationnelle. La garde et les règles de départage 10D restent spécifiques. [Générateur 8M](web/engine/runner/decision-8m-fixture.mjs) · [8N](reports/bstar-generic-components-test-8N.md) · [Couplé 8N](web/engine/runner/decision-8n-fixture.mjs) |
| 8O, 9B.4, 10A–10D | Le wrapper dispose de coordinateurs, facteurs, observations, trajectoires, statuts et budgets distincts. La lignée `nested-simulation` recensée en 9B.4 fournit le plan et l’analyse factorielle hors ligne. La qualification reprend les prototypes événementiels en mode `collect_only` de Guiers, avec le wrapper historique. [8O](reports/bstar-generic-components-test-8O.md) · [Wrapper](lib/src/embedded-simulation.cpp) · [Prototypes](web/engine/runner/guiers-anticipation.hpp) |

Les cinq primitives ont des frontières précises. `value_memory` indexe par identité et campagne. Une lecture et une écriture reçues dans le même sac voient la nouvelle valeur. `temporal_pair` vérifie une fenêtre déclarée, avec options de durée et de constance de commande. `campaign_aggregate` streaming déduplique par clé et calcule sur la cohorte de son occurrence. `candidate_filter` attend tous les champs requis et la clôture avant d’émettre les admis et leur compte. `candidate_select` attend le compte déclaré et départage exactement par identité après ses critères. Le wrapper exécute des scénarios et expose ses résultats. La règle P2 et le choix du modèle courant restent des décisions de B*. [Transitions événementielles](lib/src/event.cpp) · [Fenêtres](lib/src/temporal-event.hpp) · [Cohortes](lib/src/campaign-event.hpp)

Le rejeu ARC0 couvre 55 tests 8F, 8L et 8N, dont les observations coïncidentes avec une décision, le retard de publication, l’admission sur historique commun et le routage unique. [Journal ARC0](build-graphe-10e/ARC0.log)

## Matrice des responsabilités dans le parcours historique

Dans le tableau, SC désigne `guiers-spatial-choice.hpp`, MS `guiers-model-selection.hpp`, AN `guiers-anticipation.hpp`. Une fonction C++ appelée après un sac appartient au superviseur. Les atomes cités dans la dernière colonne restent exécutés par le coordinateur. [SC](web/engine/runner/guiers-spatial-choice.hpp) · [MS](web/engine/runner/guiers-model-selection.hpp) · [AN](web/engine/runner/guiers-anticipation.hpp)

| Responsabilité | Source et symbole | Entrée et état | Déclencheur et sortie | Répartition et mécanisme réutilisable |
| --- | --- | --- | --- | --- |
| 1. Lire l’information accessible | SC `choices::add`, `adaptive_score`, `step` | Opportunité, compte, restrictions, estimations et solde clôturé | Ouverture et lecture de trésorerie → disponibilités et estimations lues | `value_memory`, seuils et opérateurs natifs. C++ reconnaît le compte, le calendrier et la préparation complète. |
| 2. Mémoriser les observations | SC `observe_return`, `observe_knowledge`, `m_experiences` | Quantités récupérées, clé compte–occasion–zone, expérience précédente | Fermeture native → quantité corroborée et trace | Sommes natives et garde de clôture, puis C++ valide l’action autorisée et archive les lignes. |
| 3. Représentations courantes | MS `zone`, `library`, SC `setup_selection` | Estimations, η, provenance et deux quantités synthétiques par modèle de stock | Première occasion → valeurs courantes indexées par compte et zone | Bibliothèque C++. `value_memory` porte une valeur à clés exactes. |
| 4. Propagation | SC `complete_selection_cycle`, `read_model`, MS `zone::complete` | Action confirmée, états M1/M2, γ et preuve du cycle précédent | Retour complet → prélèvement. Occasion suivante → échange M2 | C++ sur les états courants. Les mêmes lois sont des opérateurs dans les enfants DEVS. |
| 5. Correction historique | SC `learn`, `complete_persistent_cycle` | Capture ramenée, quantité estimée, α du profil historique | Clôture → estimation lissée en 9B.3 ou stock corrigé en 10B-P | 9B.3 utilise opérations et mémoire natives. 10B-P corrige par C++. 10D et 10E fixent α à 0. |
| 6. Conserver les prévisions | SC `prepare_choice`, `model_selection::predictions` | Trois valeurs calculées avant départ, compte et zone choisis | Après le verdict prospectif → triplet figé | C++ en 10D. `temporal_pair` peut conserver une fenêtre datée en 10E. |
| 7. Évaluer les erreurs | SC `complete_selection_cycle`, MS `scores::observe/means` | Retour complet et triplet figé. Cumuls et compteur commun | Clôture → erreurs absolues et MAE | C++ en 10D. Le couplé migre appariement, calcul et suivi de cohorte. |
| 8. Sélectionner la représentation | SC `request_model`, `setup_selection`, `select_model`, MS `scores::challengers` | MAE, compte commun et modèle courant | Lecture de décision → maintien ou verdict `selected` | Garde et bande en C++. `candidate_select` reçoit les candidats scellés et départage. |
| 9. Préparer les alternatives | SC `add`, `read_model`, AN `plan` | Calendrier des trajets, zones, contraintes, coûts, horizon, modèle et paramètres | Après lectures et verdict de modèle → manifeste, stocks copiés | C++. 8H fournit le plan transactionnel lorsque la topologie est disponible comme définition. |
| 10. Instancier les expériences | SC `read_model`, `connect_experiment`, AN `experiment` | Plan, copie de l’état actif, ressource et facteurs | Initialisations différées, init, run → cohorte d’enfants | C++ prépare la topologie. `simulation_wrapper` clone et exécute réellement chaque scénario. |
| 11. Collecter et évaluer | AN `experiment::complete`, `embedded_simulation` | Manifeste, statuts, calendriers et observations enfants, solde d’ouverture | Clôture de cohorte → captures, coûts, gains, admissibilité | Collecte native et interprétation C++. `candidate_filter` peut recevoir des conditions et des lignes déjà évaluées. |
| 12. Sélectionner le programme | AN `experiment::complete` | Scores P2/P3 et ordre des programmes | Cohorte complète → programme et première action | C++ en prospective. Les parcours sans prospective et 8F disposent d’un sélecteur d’actions natif avec leur propre critère. |
| 13. Publier | SC `prepare_choice`, `publish`, `publish_cohort`, `gate` | Action et état d’autorisation, ensemble des acteurs prêts à date partagée | Sac après préparation → ouverture exclusive ou Base | Commande C++ transportée par un atome et appliquée par les portes DEVS. |
| 14. Attendre la conséquence | SC `follow`, `m_learning_due`, `observe_return`, récupération/économie natives | Termine à la date du trajet identifié ou confirme Base | Clôture, après transferts exécutés → observation du cycle et solde | Clôture native, contrôle du registre et des micro-pas par C++. |
| 15. Erreurs et replis | AN `request/complete/fallback`, SC `step/close` | Statut enfant, manifeste, état du protocole et budget | Échec isolé → Base technique. Incident parent → erreur du run. | Le wrapper distingue les statuts. L’interprétation, le report et la suspension de propagation restent en C++. |

[Récupération](web/engine/runner/guiers-recovery.hpp) · [Économie native](web/engine/runner/guiers-economy-native.hpp) · [Persistance](GRAPHE_INCREMENT_10B_P_PERSISTANCE_REPRESENTATIONS.md) · [Interactions](GRAPHE_INCREMENT_10C_INTERACTIONS_ACTEURS_REFLEXIFS.md) · [Référence 10D](GRAPHE_INCREMENT_10D_SELECTION_ADAPTATIVE_MODELES.md)

## Contrat fonctionnel et composition

Une occurrence de `GuiersEvidence` représente un compte. Les messages portent `[valeur, zone stable, occasion]`. Le compte est celui du port adressé par l’adaptateur. Les codes locaux gardent la correspondance avec les zones de la requête. Les entrées de la boucle sont l’occasion datée, les connaissances initiales par zone, les contraintes et la trésorerie accessibles, la confirmation d’activité et l’observation du cycle achevé. Les sorties sont le verdict, la première action du programme, les statuts des enfants, les prévisions et les erreurs, scores et états nécessaires à la restitution. L’observation alimente le même compte et la même occasion que la prévision.

Le couplé expose `pred0..2`, `due`, `actual`, `return`, `read`, `score`, `seal` et `reset`. Il rend accessibles `pair0..2`, `ae0..2`, `mean0..2`, `count0..2`, `snap0..2` et `model`. Les identifiants respectent les six caractères conservés par la définition native. Dans les ports du sélecteur, l’identité est celle du modèle et la campagne reste l’occasion de décision. Pour les lectures, la clé `(0,0)` désigne la dernière MAE disponible, uniquement dans un registre de cette occurrence.

```mermaid
flowchart LR
    subgraph R["Superviseur résiduel du banc"]
      O["Occasion, solde et contraintes"]
      L["Bibliothèque courante M0, M1, M2"]
      C["Garde de deux retours et bande du courant"]
      V["Collecte et choix P2"]
      A["Verdict unique et confirmation attendue"]
    end
    subgraph G["GuiersEvidence · couplé Parallel DEVS"]
      P["3 temporal_pair par compte"]
      J["3 erreurs et jointures communes"]
      M["3 campaign_aggregate et value_memory"]
      S["candidate_select"]
      P --> J --> M
    end
    O -->|read| M
    M -->|snapshot| C
    C -->|cohorte scellée si nécessaire| S
    S -->|identité du modèle| L
    L -->|un prototype actif et copies de son état| W["simulation_wrapper · enfants A**"]
    W -->|clôture et résultats| V
    V --> A
    V -->|prévisions figées| P
    A -->|action| F["A*c · référence de banc"]
    F -->|confirmation et capture du cycle| P
    F -->|cycle achevé| L
```

| Atome | Ports et état | Transitions, sortie et avance |
| --- | --- | --- |
| `temporal_pair` | Prévision x0, observation x1, échéance x2, validité x5, reset x8. Enregistre dates, identités, présence et statut. y0/y1 produisent la paire, y2 son statut, y3–y5 les compteurs. | δext réceptionne et vérifie la fenêtre. δint retire une émission. δconf retire l’émission de λ puis traite les entrées du sac. ta vaut 0 pour la file et ∞ au repos. La comparaison de contexte et la durée fournie séparément sont désactivées pour cette fenêtre de pêche. |
| `event_operator` | x0/x1 joignent les données par clé, x2 permet le déclenchement explicite, x4 réinitialise. Les opérateurs de 10E relaient, soustraient, prennent la valeur absolue et exigent les deux erreurs voisines. y0 donne le résultat, y1 l’invalidité. | δext remplit la table et calcule dès satisfaction du masque. δint retire la tête de file. δconf compose ces deux effets. λ émet une tête par sac à ta=0, puis ∞ au repos. |
| `campaign_aggregate` | x0 reçoit les lignes communes, x2 réinitialise. L’état garde les erreurs individuelles par clé. y0 émet la moyenne, y1 l’invalidité, y2 le nombre. | Le mode streaming émet après chaque ligne, sans clôture x1. Confluence et file suivent le même contrat. L’ordre stable de réduction et la garde contre le rejeu sont natifs. |
| `event_tag` et `value_memory` | Le tag remappe les entrées vers `(0,0)`. `value_memory` reçoit écriture x0, lecture x1, reset x2, répond sur y0 ou manque sur y1. | λ publie la tête de file. δext de la mémoire traite reset puis écritures puis lectures. δconf retire la sortie puis traite le sac. ta=0 si une réponse attend, sinon ∞. |
| `candidate_select` | x0 scores, x2 clôture, x3 reset. L’état garde les lignes et barrières par campagne. y1 identifie le gagnant. Les autres ports natifs portent score, action, statut et clôture. | δext attend exactement la cohorte déclarée puis calcule un minimum exact. δint draine les sorties, et retire la campagne à sa clôture. δconf retire l’émission puis traite les entrées. ta=0 si file, sinon ∞. |
| `simulation_wrapper` | Init x0, run x1, entrées de facteurs à partir de x2. Ressources, paramètres, états, observateurs et résultats des enfants. Les ports dépendants du plan émettent résultats, statuts et manifeste. | Init construit les instances. Run exécute le mode complet collect-only et prépare les résultats sous budgets. λ publie les sorties. La transition gère l’état de réponse et les commandes entrantes selon le contrat natif. Le délai du run est nul sur le parent, à temps interne 1 ou 2 dans les enfants. |
| Constantes et horloges | Porteurs externes du banc, horloges des prototypes à 1 et 2, et porte-commande du verdict de pêche. | λ publie la valeur. δint passive. Le banc installe ses entrées uniquement à une date donnée par la référence, avec garde contre tout saut d’événement en attente. |

[Constructeur du couplé](web/engine/runner/guiers-bstar-evidence.hpp) · [Contrat effectif des atomes](lib/src/event.cpp) · [Fenêtres](lib/src/temporal-event.hpp) · [Agrégation](lib/src/campaign-event.hpp) · [Wrapper](lib/src/embedded-simulation.cpp)

La séquence d’une occasion est lecture des scores publiés, garde et sélection de modèle, propagation M2 depuis l’occasion précédente lorsqu’elle a été soldée, copie de l’état courant, initialisation et exécution des enfants, collecte, choix P2, gel des prévisions et publication. L’application et la confirmation dans la référence permettent ensuite de recevoir le retour daté. Un snapshot demandé dans le sac d’arrivée d’un retour voit les MAE antérieures. Le retour publié est disponible à une lecture ultérieure. Les transitions prospectives et le choix se déroulent à la date de l’occasion. Les micro-pas du moteur établissent l’ordre.

## Ordre de migration et limites

| Étape | Preuve et responsabilité restante |
| --- | --- |
| A · Appariement | Trois `temporal_pair` identifient les fenêtres. ARC2 exerce mauvais identifiants, retour tardif et retour simultané à une lecture. Le compte reste adressé par l’adaptateur. |
| B · Erreurs et scores | Le calcul absolu puis les jointures donnent une admission commune à trois erreurs. L’essai d’une prévision manquante laisse le compteur intact. Les moyennes se comparent à un oracle par lots. |
| C · Choix de représentation | Le verdict de cohorte est natif. La bande autour du minimum global et la conservation du courant restent dans la règle C++ historique. 8N montre la minimisation exacte et une autre politique de changement. |
| D · Persistance | Le banc reprend `zone::complete` et l’échange entre occasions. La bibliothèque est C++ et reste isolée des états enfants. |
| E · Préparation des paramètres | L’adaptateur remappe contraintes, horizon et copie des stocks, puis appelle le mécanisme d’initialisation différée de 10D. |
| F · Choix et publication | Les sorties enfants alimentent `experiment::complete` et le choix P2. Le banc publie une seule action identifiée sur un port natif. La qualification de cette sortie reste résiduelle dans le superviseur. |

Le protocole temporel, les clés, le scellement, la mémoire et le calcul des erreurs sont réutilisables. Deux zones, η, γ, l’horizon halieutique, la trésorerie, les coûts, le classement P2 et la lecture de l’identité des trajets relèvent du cas d’étude. Les ports du couplé acceptent des événements déjà porteurs des clés. L’adaptateur est responsable du remappage après changement d’ordre des alternatives et de l’autorisation donnée par A*c. Une interface de production doit fournir explicitement la relation compte–occasion–zone–trajets ainsi que la clôture vérifiée, indépendamment de la prévision.

Le contre-exemple minimal d’autonomie est une occasion avec scores disponibles et sans commande de préparation. Le sous-modèle peut rendre un snapshot, tandis que l’installation du prototype et la commande init/run nécessitent encore le superviseur. Une suite ciblée consisterait à établir des modèles présélectionnés avec plans scellés sur les ports 8L et à isoler la règle de sélection 10D pour la comparer à une composition qui calcule minimum, bande et maintien. La sérialisation de définition via projet et la reprise des instances enfants à mi-exécution constituent deux opérations distinctes. [Initialisation et commandes de projet](lib/src/project-simulation.cpp) · [Compilation de projet](lib/src/project.cpp) · [Persistance du projet](lib/src/json.cpp)

## Résultats des fixtures ARC

| Cas | Résultat |
| --- | --- |
| ARC0 | 55 tests 8F, 8L et 8N. |
| ARC1 | Sur SEL5, un verdict tagué par occasion suit la clôture de la cohorte à la même date. Les cycles confirmés reçoivent le retour correspondant. |
| ARC2 | Le banc rejette l’appariement au mauvais identifiant ou à la mauvaise date. Le retour zéro valide produit trois erreurs de 8 kg. La lecture au même instant conserve le compte précédent, puis la lecture suivante le voit avancer. Une fenêtre avec prévision manquante ne contribue à aucune MAE. Le cycle confirmé de SEL11 resté ouvert ne produit aucun score ni prélèvement interne. |
| ARC3 | SEL3 synthétique donne 3,2/0/2,8 kg et M1. SEL4 synthétique donne 0,4/2,8/0 kg et M2. Les cas SEL8 éprouvent le départage canonique et le maintien du modèle courant. |
| ARC4 | Chaque programme a son propre coordinateur enfant. Le banc vérifie copies du stock ou de Q, identités, cardinalité, budget, captures par cycle, gains et trésorerie projetée. L’état de la bibliothèque autour des candidats est identique. |
| ARC5 | A–A–B–B avec sélection adaptative, modèles M0–M0–M1–M1, contre A–A–A–A avec M0 fixe. Horizons 2, 2, 2, 1. Les retours natifs proviennent de SEL5 et de son témoin fixe. Les témoins statiques historiques contrôlent les captures, trajectoires, transferts et comptes de la suite réalisée. |
| ARC6 | Base valide puis A. La première occasion ne crée ni retour ni score, et la deuxième lit la redistribution attendue de M2. Les écritures physiques restent celles du témoin historique. |
| ARC7 | Le plafond d’un sac produit `budget_exceeded` dans les 12 enfants et deux replis Base `candidate-failed`. Les stocks restent inchangés après le repli. Un retour vérifié présenté une seconde fois provoque une erreur parent. |
| ARC8 | Deux occurrences du même composant partagent la définition. Des clés locales identiques sur deux comptes gardent leurs propres historiques. |
| ARC9 | Reconstruction, initialisation, réinitialisation et sauvegarde/rechargement d’un projet natif. Le banc qualifie la modification d’un paramètre d’instance et sa lecture au démarrage. |
| ARC10 | Rejeu par l’interface sur la référence adaptative H, puis concordance des quatre politiques 10D et des témoins appariés sur leur parcours historique. |

Les entrées et le calcul d’oracle sont conservés en JSON. Le banc recalcule deux fois le même résultat scientifique et compare les traces en écartant la ligne de mesure de chaque campagne. [Entrées et oracle](build-graphe-10e/arc/fixtures-entrees.json) · [Qualification](build-graphe-10e/arc/fixtures-qualification.json) · [Exécution](build-graphe-10e/arc/fixtures-natif.log) · [Reproduction](build-graphe-10e/arc/fixtures-rejeu.log) · [Banc 10D et appariements](build-graphe-10e/fixtures/qualification.json)

### Projet natif et contre-exemples

Le fichier `GuiersEvidence.irt` expose la définition réutilisable. Le projet `GuiersArc.pirt` contient P1 et P2. Le banc crée les deux occurrences via `irt::modeling` et `irt::project`, initialise, exerce le couplé, reconstruit la définition pour réinitialiser l’historique et recharge les fichiers dans un espace de modélisation distinct. L’édition est exercée via l’API utilisée par l’éditeur. Le projet référence la racine `build-graphe-10e/arc` sous l’alias `arc-10e`. L’ouverture interactive du projet dans l’éditeur reste à recetter. [Composant](build-graphe-10e/arc/projet-natif/GuiersEvidence.irt) · [Projet](build-graphe-10e/arc/projet-natif/GuiersArc.pirt) · [Journal ARC9](build-graphe-10e/arc/fixtures-natif.log)

Deux contre-exemples ont borné la définition. Des ports nommés `forecast0` et `forecast1` étaient tous deux sérialisés sous `foreca`. Les noms courts résolvent cette collision dans le couplé. Changer la valeur de définition d’un atome configurable à 4,25 alors que le projet conserve sa valeur d’instance de 0 recharge 0. Le projet qualifié édite la valeur d’instance P1 à 4,25 et conserve P2 à 0. Les fenêtres de retour déjà traitées sont absentes au rechargement. Cette recette qualifie la définition et le paramétrage. La reprise d’exécution demanderait un contrat de capture des fenêtres, du calendrier, des ressources du wrapper et des états enfants, ainsi qu’un test de reprise depuis un sac précis. [Paramètres d’instance](lib/src/project.cpp) · [Sauvegarde du projet](lib/src/json.cpp)

### Raccordement limité à H

Le port d’entrée a été éprouvé sur les trois occasions de H à J0,25, J2,25 et J4,25, une pirogue, P2, α = 0 et sept jours sans croissance. Le banc reçoit les conditions et retours de la référence et réexécute le calcul des erreurs, la sélection et les cohortes prospectives. Il retrouve M0–M0–M2 et B–B–A. Les prévisions des trois modèles, les états aux lectures, les MAE, les programmes, les captures et les valeurs économiques prospectives suivent les mêmes oracles que dans les fixtures.

| Politique de référence 10D | Suite | Capture réalisée (kg) | Dépenses (FCFA) | Solde (FCFA) |
| --- | --- | ---: | ---: | ---: |
| Adaptative | B–B–A | 4,354362 | 132 712,05 | 92 186,61 |
| M0 fixe | B–B–B | 5,719870 | 181 272,19 | 45 162,67 |
| M1 fixe | A–B–B | 4,354361 | 132 712,05 | 92 186,61 |
| M2 fixe | B–A–A | 2,924809 | 84 151,92 | 139 138,49 |

Pour chaque politique, les exports rejoués du parcours historique concordent avec 10D sur la décision et ses états, les séries et transferts physiques et les comptes. Les témoins statiques appariés valident les séquences réalisées. Les captures et les comptes du tableau proviennent de ces exécutions de la référence. Remplacer le superviseur sur H demanderait d’adresser la lecture du solde et des contraintes au couplé et de relier sa publication au calendrier de portes 9B.2. Un essai en ligne devrait vérifier que le retour de récupération et la clôture économique désignent le même cycle, puis comparer à nouveau tous les effets physiques. [Concordance H](build-graphe-10e/arc/H-concordance-10d.json) · [Rejeu par l’interface](build-graphe-10e/arc/H-natif.log) · [Témoins sur H](build-graphe-10e/temoins)

### Mesures ponctuelles

Le couplé compte 30 atomes et 67 couplages internes par compte. Les traces distinguent les modèles et couplages ajoutés par le banc, les sorties atomiques, la somme des sacs parents, le maximum de micro-pas à une date, les instanciations et sacs enfants, et les durées d’initialisation, de lecture, de choix de modèle et de choix d’action. Le pic résident inclut le programme de test et les cas déjà passés dans le même processus.

Sur SEL5 adaptatif, le banc mesure 130 modèles parents au total, dont les porteurs et wrappers du banc, avec 732 sorties, 478 sacs parents et 151 micro-pas au maximum à une date. Les 30 enfants exécutent 384 sacs. Les mesures ponctuelles arrondies donnent environ 0,3 ms pour l’initialisation du projet, 4 à 5 ms pour les initialisations différées et 0,04 ms chacun pour les lectures et les choix de modèle. Le classement d’actions demande moins de 0,01 ms. Le pic résident du passage est d’environ 20 Mio. Les quatre parcours historiques P2 sur H prennent de 5,87 à 7,01 s avant le rejeu d’interface, sous le plafond de 30 s par lancement. [Mesures des fixtures](build-graphe-10e/arc/fixtures-natif.log) · [Mesures H](build-graphe-10e/arc/H-natif.log) · [Campagnes physiques H](build-graphe-10e/arc/H-concordance-10d.json)

## Non-régression

| Contrôle | Résultat |
| --- | --- |
| 9B.2 à 10B-P | 248 concordances scientifiques hors chronométrage, réparties en 33, 36, 20, 55, 44 et 60. [9B.2](build-graphe-10e/concordance-9b-2.json) · [9B.3](build-graphe-10e/concordance-9b-3.json) · [9B.4](build-graphe-10e/concordance-9b-4.json) · [10A](build-graphe-10e/concordance-10a.json) · [10B](build-graphe-10e/concordance-10b.json) · [10B-P](build-graphe-10e/concordance-10b-p.json) |
| 10C | 21 exports de fixtures et 18 campagnes P2, avec banc COL rejoué. [Concordances](build-graphe-10e/concordance-10c.json) · [Banc](build-graphe-10e/regression-10c-fixtures.log) |
| 10D | Banc SEL, H et ANT3 rejoués, dont les quatre politiques de H et les témoins appariés. [Fixtures](build-graphe-10e/regression-10d-fixtures.log) · [H](build-graphe-10e/regression-10d-H.log) · [ANT3](build-graphe-10e/temoins/ANT3.json) |
| Archives et moteur | 24 expériences à croissance, 17 groupes événementiels et test natif de redistribution. [Archives](build-graphe-10e/concordance-archives.json) · [Groupes](build-graphe-10e/event-native.log) · [Redistribution](build-graphe-10e/redistribution-native.log) |
| Frontend et contrats | 725 tests Vitest sur 57 fichiers, compilation stricte du contrat et vérification TypeScript du frontend. [Vitest](build-graphe-10e/vitest.log) · [Typage](build-graphe-10e/types-status.log) |
| Carte d’atelier | Carte 10D régénérée et vérifiée hors ligne à 390 et 1 040 px. [Carte](build-graphe-10e/carte-10d.html) · [Recette](build-graphe-10e/carte-test.log) |

Les essais E simultanés de 10C à α = 0,5 ont dépassé 30 s avec 30,239 et 34,657 s. Les traces historiques et la garde P3 collective restent dans les preuves. [Premier dépassement](build-graphe-10e/reference-10c/E-simultane-alpha-0.5-essai-hors-budget.json) · [Second dépassement](build-graphe-10e/reference-10c/E-simultane-alpha-0.5-indicateurs.json) · [Garde P3](build-graphe-10e/reference-10c/P3.log)

L’API stricte reproduit les quatre diagnostics TS2379 dans `guiers-economy.ts`. Les écritures de départ, navigation et récupération fournissent `netId` typé `string | undefined` aux lignes 191, 205 et 213. L’écriture de débarquement de la ligne 217 fournit explicitement `undefined`. `exactOptionalPropertyTypes` exige une chaîne pour une propriété présente. [Journal API](build-graphe-10e/api-strict.log)

## Décision architecturale B-ARC

Les appariements et les scores de trois représentations vivent dans un couplé natif réutilisable. Ce couplé effectue également le départage sur une cohorte scellée. Le superviseur résiduel possède la règle de maintien du courant, la bibliothèque persistante, le calendrier et l’adaptation entre verdict et lancement. Le banc de pêche et H conservent une boucle pour laquelle ce superviseur est nécessaire. L’étape suivante porte sur le passage de l’état courant et des contraintes vers une branche prospectivement exécutable par ses ports. La qualification à α = 0,5, le multi-acteur sur H et les dépassements de 10C relèvent de travaux distincts.

## Reproduction

Depuis la racine, utiliser Node et MSVC Release avec les références locales 7A-FINAL et les preuves de 7D.2-UI à 10D.

```powershell
$out = 'build-graphe-10e'
New-Item -ItemType Directory -Force $out | Out-Null
$node = (Resolve-Path 'build-guiers-tools/node.exe').Path
$tc = 'build-graphe-7a-final/toolchain.cmd'
$engine = (Resolve-Path 'build-graphe-7a-final/engine').Path
& $tc cmake -S web/engine/runner -B "$out/runner" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DIRRITATOR_BUILD_DIR=$engine"
& $tc cmake --build "$out/runner" --parallel 3 --target irritator-runner guiers-bstar-fixtures guiers-selection-fixtures event-native-tests guiers-redistribution-tests
$env:IRRITATOR_RUNNER = (Resolve-Path "$out/runner/irritator-runner.exe").Path
& $node --test web/engine/runner/decision-8f-tests.mjs web/engine/runner/decision-8l-tests.mjs web/engine/runner/decision-8n-tests.mjs *> "$out/ARC0.log"
& "$out/runner/guiers-selection-fixtures.exe" *> "$out/SEL-synthetic.log"
& $node scripts/guiers/verify-10d.mjs $out fixtures *> "$out/regression-10d-fixtures.log"
& $node scripts/guiers/verify-10e.mjs $out fixtures
& $node scripts/guiers/verify-10d.mjs $out H *> "$out/regression-10d-H.log"
& $node scripts/guiers/verify-10e.mjs $out H
& $node scripts/guiers/verify-10d.mjs $out ANT3 *> "$out/regression-10d-ANT3.log"
& $node scripts/guiers/carte-9b-2.mjs $out --10d
& $node scripts/guiers/verify-carte-9b-4.mjs $out --10d *> "$out/carte-test.log"
& $node scripts/guiers/verify-10c.mjs $out fixtures *> "$out/regression-10c-fixtures.log"
foreach ($version in @('9b-2', '9b-3', '9b-4', '10a', '10b', '10b-p', '10c')) {
    & $node scripts/guiers/replay-9b-4-history.mjs $out $version *> "$out/regression-$version.log"
}
$reference = New-Item -ItemType Directory -Force "$out/reference-10c"
foreach ($preuve in @('lac/E-simultane-alpha-0.5-essai-hors-budget.json',
    'lac/E-simultane-alpha-0.5-indicateurs.json', 'lac/qualification-simultane.json', 'P3.log')) {
    Copy-Item -LiteralPath "build-graphe-10c/$preuve" -Destination $reference.FullName
}
& $node scripts/guiers/verify-7d-2-ui.mjs "$out/concordance-archives.json" *> "$out/regression-archives.log"
& "$out/runner/event-native-tests.exe" *> "$out/event-native.log"
& "$out/runner/guiers-redistribution-tests.exe" *> "$out/redistribution-native.log"
& $node web/node_modules/typescript/bin/tsc --module nodenext --target es2022 --lib es2023,dom --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --skipLibCheck --outDir "$out/contracts" web/packages/contracts/guiers-spatial-choice.ts *> "$out/contracts.log"
& $node web/node_modules/typescript/bin/tsc -p web/apps/api/tsconfig.json --outDir "$out/api" *> "$out/api-strict.log"
& $node web/node_modules/typescript/bin/tsc -p web/apps/frontend/tsconfig.json --noEmit --incremental false *> "$out/frontend-tsc.log"
Push-Location web/apps/frontend
& $node node_modules/vitest/vitest.mjs run --configLoader runner --maxWorkers 2 --no-cache *> "../../../$out/vitest.log"
Pop-Location
```
