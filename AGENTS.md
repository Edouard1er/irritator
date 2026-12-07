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

## Lancement obligatoire après chaque intervention

À partir de 11D, terminer les modifications et les tests pertinents, reconstruire la version modifiée, vérifier l’identité et la compatibilité du runner qualifié, puis exécuter le script de vérification de l’incrément.

1. Démarrer le frontend et l’API reconstruits dans une session persistante sous Windows. Privilégier les ports 4420 et 4421 pour conserver l’origine du stockage local des ports d’atelier.
2. Attendre les deux services, vérifier leurs endpoints de disponibilité et exécuter au moins une simulation native témoin.
3. Ouvrir dans le navigateur la page de démonstration des fonctionnalités livrées et laisser les services démarrés.
4. Fournir les URL, les ports, les chemins des journaux et les commandes d’arrêt et de redémarrage.

Si l’environnement empêche de conserver les processus, décrire la limitation constatée, réaliser les vérifications possibles et fournir la commande de redémarrage immédiat. Vérifier que les services utilisent les nouvelles compilations. Préserver les autres processus et exécuter aussi les qualifications scientifiques et techniques applicables.
