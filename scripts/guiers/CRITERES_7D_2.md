# Critères préalables de 7D.2

Le profil `P1-7D.2` utilise l’archive Release QSS-7 v5 qualifiée par [7D.1-Q](CRITERES_7D_1_Q.md). Les essais utilisent exclusivement 0,0005 kg/km² pour la biomasse, avec vérification de `dQ = A × 0,0005` après initialisation. Le quantum natif de l’intégrateur de capture reste celui de 8C.2. Les [entrées des fixtures](7d-2/fixtures.json) fixent les paramètres avant campagne. L’accès à H est conditionné à la réussite du couplage analytique minimal et des fixtures obligatoires. Arrêter la progression qualifiante au premier échec de chaque configuration et conserver les témoins rejetés.

## Seuils aux dates physiquement fermées

| Grandeur | Qualification stricte | Qualification de précision écologique |
| --- | ---: | ---: |
| Max. densité quantifiée | 0,01 kg/km² | 0,10 kg/km² |
| Pic RMS pondérée par les surfaces | 0,003 kg/km² | 0,01 kg/km² |
| Max. biomasse individuelle | 0,01 kg | 0,10 kg |
| Captures cumulées par filet et globales | 0,01 kg | 0,01 kg |
| Débits de capture et de diffusion | 0,001 kg/j | 0,001 kg/j |
| Production biologique par population | 0,10 kg | 0,10 kg |
| Production biologique globale | `10⁻⁴ × max(1 kg, M₀, Σᵢ abs(Rᵢ référence))` | Même seuil |

Les deux familles reprennent [8C.1](CRITERES_8C.md), [8C.2](CRITERES_8C_2.md) et [7D.1-Q](CRITERES_7D_1_Q.md). Publier les deux verdicts. La qualification limitée exige tous les contrôles physiques, comptables et calendaires, les seuils de capture et de débit ci-dessus et la convergence des références. Sur le témoin H sans pêche, appliquer les critères de monotonie, de capacité et de masse relative lorsque les conditions de 7D.1 sont vérifiées.

## Physique, bilans et activités

- Contrôler tous les morceaux de stock, de densité quantifiée et de débit de capture aux bornes et extrema. Tolérance historique de signe `10⁻¹²` dans l’unité du signal, variation de capture ≥ `−10⁻¹² kg`, inventaires et transferts finis et ≥ 0. Garder les premiers jets en échec et leur date de détection. Contrôler également les calendriers et la bande `dQρ + 10⁻⁹ × max(1, abs(ρ))` de 7D.1-Q.
- Sur les populations et zones fixes, le bilan doit fermer à `10⁻⁹ kg + 10⁻¹¹ × M₀` selon 8C.2 et 8C-R, et satisfaire les contrôles d’intégrales de 7D.1. Vérifier la conservation des trois stocks avec soustraction de la production nette et l’identité de la capture totale. Les flux frontière suivent l’orientation sortante et comptent chaque interface une fois. Séparer le flux net intégré des estimations directionnelles par quadrature.
- Reprendre les contrôles 8C.2 des transferts. Vérifier avant et après chaque opération un montant égal à la variation du cumul natif depuis la récupération précédente dans la tolérance `10⁻¹² kg + 8ε × max(abs(C), abs(C précédent))`. Le stock libre, le cumul biologique et la somme des deux inventaires sont continus à la date. La référence indépendante impose une précision de 0,01 kg sur les montants. Une relève maintient l’effort, un retrait le ramène à zéro.
- Reprendre [8B-R](CRITERES_8B_R.md) et [8C-R](CRITERES_8C_R.md), dont les politiques A et B, les bornes semi-ouvertes, les refus `ACTIVE_RESERVE` et le contrôle de l’union. Les contributions de pêche sont exactement nulles après fermeture physique dans les zones protégées. Tolérances historiques de `10⁻⁹ km` pour la longueur, `10⁻⁹ km·h` pour son cumul, `10⁻¹² j` pour les dates et `10⁻¹² kg` pour l’accroissement des captures pendant la fermeture.

## Références, rejeu et budgets

Pour la fixture isolée, comparer à la solution analytique avec `expm1` et `log1p`, y compris `r−μ=0`. Ailleurs, BDF indépendant par intervalles de changement d’effort, avec densités, production signée, captures par portion et flux orientés. Utiliser les deux tolérances de 7D.1, `(10⁻⁹, 10⁻¹¹)` et `(10⁻¹¹, 10⁻¹³)` en densité. Exiger les écarts de convergence de 7D.1, `10⁻⁴ kg/km²`, `10⁻⁴ kg` par stock ou cumul individuel et `10⁻³ kg` au total, et appliquer `10⁻⁴ kg/j` aux débits comparés. La référence traite le transfert aux dates natives exactes. Les séries natives détaillées sont comparées aux dates communes sous les grilles journalière et fine à `10⁻¹²` près. L’instrumentation passive doit préserver trajectoires, transitions et messages à paramètres et lectures identiques. Sur les petites fixtures, calculer la décomposition signée de 7D.1-Q et confronter les intégrales polynomiales à une quadrature indépendante.

Rejouer les témoins antérieurs au même profil lorsqu’il existe, J au profil historique, et les non-régressions 7C, 8A–8C.2, 8B-R, 8C-R, UI et SIG. Conserver les recettes originales, leurs défauts historiques et séparer égalité scientifique et métadonnées.

Plafonds de 500 000 pas, 1 000 000 uniquement pour le témoin H à 100 j, 2 000 micro-pas par date, 1 000 000 valeurs et 24 Mio par réponse, avec les protections historiques compatibles. Publier modèles, liens, transitions, messages, mesures de temps et mémoire, et conserver les réponses rejetées. Sur H, consigner la grille journalière et les dates nécessaires aux opérations.
