# Qualification de l’interface Irritator Web

À partir de l’incrément 11B, qualifier l’affichage et les interactions pour une utilisation sur ordinateur en recherche, démonstration et atelier participatif. Privilégier Playwright avec Chromium Desktop sous Windows, sur les trois dimensions suivantes.

| Dimensions | Usage |
| --- | --- |
| 1366 × 768 | Ordinateur portable et vidéoprojecteur |
| 1920 × 1080 | Qualification principale |
| 2560 × 1440 | Écran de travail de grande résolution |

Vérifier la lisibilité des cartes, des légendes, des noms de villages et de ports et des indicateurs scientifiques. Examiner l’accès aux paramètres, les interactions au clavier et à la souris, le plein écran, la projection et l’absence de débordement horizontal gênant.

Exclure les tests et optimisations spécifiques aux smartphones et tablettes. Réserver les changements de mise en page adaptative aux besoins des ordinateurs. Garder les exigences scientifiques, numériques, fonctionnelles, géographiques et de performance du moteur dans leur intégralité.

Pour la recette Playwright, sélectionner les fichiers pertinents et vérifier les changements de dimensions internes aux anciens scénarios avant de les rejouer. La suite `guiers-11b.spec.ts` fournit la matrice de projection sur ordinateur.
