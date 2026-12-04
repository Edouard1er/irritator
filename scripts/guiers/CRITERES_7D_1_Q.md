# Critères préalables · 7D.1-Q

Les [critères 7D.1](CRITERES_7D_1.md) s’appliquent intégralement, avec les mêmes oracles et seuils. Les témoins historiques conservent leurs grilles, paramètres et références. Les profils P0 et P1 utilisent respectivement les archives moteur de production et QSS-7 v5 isolée.

## Sensibilité et sélection

Rejouer L6 à 0,001 kg/km² avec les sondes du 7D.1 avant toute extension de validation. Comparer les deux profils aux résultats archivés. La grille de sensibilité est fixée à 0,01, 0,001, 0,0005, 0,00025 et 0,0001 kg/km². Pour chaque profil, fixer le candidat à la plus grande valeur satisfaisant tous les contrôles L6. En cas de nouveau contre-exemple d’admissibilité du calendrier, conserver la trace et interrompre la campagne concernée. En cas d’échec sur la grille, conserver les rejets. La sélection est enregistrée avant la validation du candidat.

L’extension locale du banc conserve le produit surfacique `dQ_B,i = A_i × dQ_ρ`, vérifié après l’initialisation des intégrateurs. Les contrôles à toutes les dates de référence comprennent les erreurs maximales de biomasse (0,10 kg) et de densité (0,10 kg/km²), le pic RMS pondéré (0,01 kg/km²), la cohérence densité quantifiée et B/A (0,10 kg/km²), et la production locale (0,10 kg). Pour la production globale, appliquer `10⁻⁴ × max(1 kg, M₀, Σᵢ |Rᵢ_ref(t)|)` à chaque date. Dans L6 à 7 j, la limite reste 0,0025 kg. Les seuils historiques de masse du témoin H restent applicables. Garder les contrôles de bande, de non-négativité, de bilans, de calendrier et de convergence BDF du 7D.1.

Aux contrôles de reproductibilité 7D.1 s’ajoutent la comparaison avec et sans décomposition sur une cellule isolée et la comparaison des dates communes des grilles 0,1 j et 1 j sur les petites fixtures. Pour décomposer la production de L6, intégrer la réaction quadratique complète des jets de biomasse quantifiée et continue sur leurs intervalles natifs respectifs. Conserver les résidus de fermeture signés par population et au total. Valider l’intégration avec un polynôme connu et le témoin L1. Les écarts d’opérateurs incluent potentiellement synchronisation et arrondi.

## Validation et progression

Les configurations indépendantes sont fixées dans [fixtures-validation.json](7d-1/fixtures-validation.json). Le quantum choisi sur L6 reste identique pour toutes les fixtures et les horizons. Rejouer L0–L11 et V1–V4 pour chaque candidat. H est inaccessible à un profil qui échoue à l’un de ces contrôles. Pour les profils admissibles, suivre l’ordre H diffusion seule, H croissance seule, H réaction-diffusion à 7, 30, 60 puis 100 j et arrêter le profil au premier échec. Utiliser les requêtes historiques de H et des sorties journalières. Contrôler les segments natifs entre restitutions.

Les budgets restent de 500 000 pas en général, 1 000 000 pour le témoin H à 100 j, 2 000 micro-pas à une même date, 1 million de valeurs restituées et 24 Mio par réponse. Archiver la dernière date atteinte et le motif de tout rejet. Rejouer le corpus de diagnostic v5 et les non-régressions historiques. Pour Chrome, conserver les assertions originales et les résultats du premier passage.
