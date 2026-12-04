# Critères préalables de 7D.2-F

Les [critères de 7D.2](CRITERES_7D_2.md) s’appliquent intégralement aux deux niveaux, y compris les bilans, bandes, signes, calendriers et opérations. Le profil P1-7D.2 garde 0,0005 kg/km² et le quantum historique des captures. E0572 et ses populations restent dans toutes les agrégations.

| Grandeur | Strict | Précision écologique |
| --- | ---: | ---: |
| Maximum de densité quantifiée (kg/km²) | 0,01 | 0,10 |
| Pic RMS pondérée par les surfaces (kg/km²) | 0,003 | 0,01 |
| Maximum de biomasse individuelle (kg) | 0,01 | 0,10 |
| Captures cumulées par filet et globales (kg) | 0,01 | 0,01 |
| Débits de capture et de diffusion (kg/j) | 0,001 | 0,001 |
| Production biologique par population (kg) | 0,10 | 0,10 |
| Production biologique globale | 10⁻⁴ × max(1 kg, M₀, Σᵢ abs(Rᵢ référence)) | Même seuil |

## Diagnostics complémentaires

- Rejouer la requête archivée. Comparer les données natives hors chronométrage et mémoire, les références, les verdicts et les empreintes. Conserver séparément les résultats sur la grille historique et les diagnostics chronologiques.
- Évaluer chaque jet à la date physique commune après fermeture. Décomposer l’écart selon les opérateurs, la quantification directe et la trajectoire continue. Contrôler la fermeture avec une enveloppe de 32 ε fois la somme des amplitudes des opérandes en unités de flux, dont les produits de la conductance par les six densités. Prendre ε = 2⁻⁵².
- Contrôler chaque bande avec sa tolérance de 7D.2. Ajouter les deux tolérances multipliées par la conductance à la borne directe de quantification, avec l’enveloppe d’arrondi. Comparer aux flux effectivement transmis et vérifier l’antisymétrie des contributions.
- Reprendre les deux BDF indépendants et leurs seuils historiques. Pour l’intégrale de la valeur absolue, scinder sur les segments natifs et comparer des quadratures d’ordres différents contre la référence dense. Publier l’écart entre quadratures comme contrôle numérique et l’intégrale du flux natif comme contrôle d’intégration.
- Calculer les statistiques sur les couples interface-date et par date, sans pondération par surface pour les flux. Les cumuls viennent des intégrales natives et indépendantes. Un dépassement instantané entraîne toujours un rejet du critère commun.

## Raffinement et arrêt

Si le diagnostic justifie un essai, le seul profil supplémentaire est P1-7D.2-F à 0,00025 kg/km² dans le banc isolé. Commencer par H en réaction-diffusion à sept jours. Si les résultats échouent, conserver les preuves et arrêter le raffinement. Un passage ouvre les fixtures et témoins indépendants, puis la progression par famille sur H avec arrêt au premier échec.

Conserver les plafonds de 500 000 pas, de 1 000 000 pour le seul témoin H à 100 jours, de 2 000 micro-pas par date, de 1 000 000 valeurs et de 24 Mio par réponse. Comparer les séries, transitions et messages à instrumentation active et inactive et vérifier le quantum de biomasse après initialisation. Conserver les assertions UI originales et publier séparément les échecs de métadonnées.
