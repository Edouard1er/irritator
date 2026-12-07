# Inventaire des commandes observées

| Écran | URL observée | Accès et objectif | Capture générale |
| --- | --- | --- | --- |
| Accueil · niveau 1 | [Ouvrir](http://127.0.0.1:4430/) | Ouvrir la racine ou « Niveau 1 — Atelier actuel ». Éditeur DEVS et prise en main. | [PAGE-01-accueil-niveau1.png](captures/pages/PAGE-01-accueil-niveau1.png) |
| Accueil · niveau 2 | [Ouvrir](http://127.0.0.1:4430/) | Depuis l’accueil, « Niveau 2 — Lac de Guiers ». Parcours territorial et modélisation. | [PAGE-02-accueil-niveau2.png](captures/pages/PAGE-02-accueil-niveau2.png) |
| Graphe | [Ouvrir](http://127.0.0.1:4430/graphe) | Depuis l’accueil, « Graphe ». Laboratoire de modèles et séries. | [PAGE-03-graphe.png](captures/pages/PAGE-03-graphe.png) |
| Carte de diffusion | [Ouvrir](http://127.0.0.1:4430/guiers-natif) | Depuis l’accueil, « Carte de diffusion ». Cartographie H, paramètres, diffusion, navigation, pêche, réserves et économie. | [PAGE-04-carte-historique.png](captures/pages/PAGE-04-carte-historique.png) |
| Atelier pêche et décisions | [Ouvrir](http://127.0.0.1:4430/guiers-natif?atelier=1) | Depuis la carte, « Atelier pêche et décisions », ou URL directe. Profils réflexifs, variantes, restitution et archives autonomes. | [PAGE-05-atelier-decisions.png](captures/pages/PAGE-05-atelier-decisions.png) |
| Résolution écologique | [Ouvrir](http://127.0.0.1:4430/guiers-natif?resolution=H-500) | URL avec `resolution=H-500` ou lien vers les résolutions s’il est présent. Choisir maillage, mécanismes, carte et comparateur. | [PAGE-06-resolution.png](captures/pages/PAGE-06-resolution.png) |
| Campagne de pêche personnalisée | [Ouvrir](http://127.0.0.1:4430/guiers-natif?campagne=1) | Depuis la carte, ouvrir le panneau de pêche et « Campagne de pêche personnalisée ». URL directe `campagne=1`. | [PAGE-07-campagne.png](captures/pages/PAGE-07-campagne.png) |
| Configuration écologique du lac | [Ouvrir](http://127.0.0.1:4430/guiers-natif) | Depuis la carte, « Configuration écologique du lac ». Stock initial, répartition, unités, croissance, diffusion, pêche. | [PAGE-08-ecologie.png](captures/pages/PAGE-08-ecologie.png) |
| Réserves et pressions | [Ouvrir](http://127.0.0.1:4430/guiers-natif?pression=1) | Depuis la configuration écologique, ouvrir « Gestion des réserves ». L’URL `pression=1` ouvre le parcours écologique avec pêche. | [PAGE-09-pression.png](captures/pages/PAGE-09-pression.png) |
| Simulation interactive et instantanés | [Ouvrir](http://127.0.0.1:4430/guiers-natif?interactive=1) | Depuis la bibliothèque, « Simulation interactive et archives des interventions ». URL directe `interactive=1`. | [PAGE-10-interactif.png](captures/pages/PAGE-10-interactif.png) |
| Bibliothèque des expériences | [Ouvrir](http://127.0.0.1:4430/guiers-natif/experiences) | Depuis le parcours Guiers, ouvrir « Bibliothèque des expériences », ou saisir l’URL. Catalogue, sessions, exécutions, exports et comparaisons. | [PAGE-11-bibliotheque.png](captures/pages/PAGE-11-bibliotheque.png) |
| Carte autonome 10D | [Ouvrir](http://127.0.0.1:4430/guiers-atelier-archives/carte-10d.html) | Dans « Atelier pêche et décisions », déplier « Cartes autonomes des expériences historiques » et ouvrir « Changement de représentation · 10D ». | [PAGE-13-carte-autonome-10d.png](captures/pages/PAGE-13-carte-autonome-10d.png) |

Les URL `?resolution=H-1000`, `?resolution=H-500`, `?resolution=H-250`, `?resolution=H-100` et `?resolution=H-50` ouvrent la carte multirésolution. Ajouter `#comparaison` pour atteindre le tableau, ou `&comparaison=ID1,ID2#comparaison` après avoir identifié les archives. Une exécution archivée se rouvre par `/guiers-natif/experiences?run=ID`. Une session interactive se rouvre par `/guiers-natif?interactive=1&session=ID`. Les liens relevés figurent auprès des scénarios.

Les tableaux proviennent des commandes affichées dans Chrome et des panneaux ouverts au cours de la collecte. Les fichiers JSON conservent aussi l’état désactivé observé. Une liste dynamique peut dépasser les premières options relevées.

## Accueil · niveau 1

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Irritator | a | Ouvrir le lien ou télécharger le fichier | Page | / |
| 6 | Nom du modèle | input / text | Saisir le texte | Page |  |
| 7 | Nouveau | button | Lancer l’action indiquée | Fichier |  |
| 8 | Ouvrir | button | Lancer l’action indiquée | Fichier |  |
| 9 | Enregistrer | button | Lancer l’action indiquée | Fichier |  |
| 10 | Handshake du runner vérifié ; les tests numériques vérifient les calculs. | button | Lancer l’action indiquée | Page |  |
| 11 | Simuler | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 12 | Aide | button | Lancer l’action indiquée | Page |  |
| 13 | Modélisation | button | Lancer l’action indiquée | Espaces de travail |  |
| 14 | Simulation | button | Lancer l’action indiquée | Espaces de travail |  |
| 15 | Ouvrir un modèle JSON | input / file | Sélectionner un fichier local | Page |  |
| 16 | Valider le modèle | button | Lancer l’action indiquée | Page |  |
| 17 | Relier des ports | button | Lancer l’action indiquée | Page |  |
| 18 | Ajuster la vue | button | Lancer l’action indiquée | Page |  |
| 19 | Rechercher un composant | input / text | Saisir le texte | Page |  |
| 20 | Expérimental · JSON v3 | h3 | Repérer le panneau | Expérimental · JSON v3 |  |
| 21 | Mes composants | h3 | Repérer le panneau | Mes composants |  |
| 22 | Identifiant de définition | input / text | Saisir le texte | Mes composants |  |
| 23 | Nom de définition | input / text | Saisir le texte | Mes composants |  |
| 24 | Créer le composant couplé | button | Lancer l’action indiquée | Mes composants |  |
| 25 | Zoom In | button | Lancer l’action indiquée | Page |  |
| 26 | Zoom Out | button | Lancer l’action indiquée | Page |  |
| 27 | Fit View | button | Lancer l’action indiquée | Page |  |
| 28 | React Flow attribution | a | Ouvrir le lien ou télécharger le fichier | Page | https://reactflow.dev?utm_source=attribution |
| 29 | Explorez votre modèle | h3 | Repérer le panneau | Page |  |
| 30 | Début | input / text | Saisir le texte | Page |  |
| 31 | Fin | input / text | Saisir le texte | Page |  |
| 32 | Exécuter la simulation | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |

## Accueil · niveau 2

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Ouvrir un modèle JSON | input / file | Sélectionner un fichier local | Page |  |
| 6 | Expérience logistique spatiale | button | Lancer l’action indiquée | Vues de modélisation du niveau 2 |  |
| 7 | Observer, choisir, en parler | h1 | Identifier la page | Parcours de l’atelier |  |
| 8 | Pêcheur | button | Lancer l’action indiquée | Parcours de l’atelier |  |
| 9 | Scientifique | button | Lancer l’action indiquée | Parcours de l’atelier |  |
| 10 | 1Notre lacNon renseigné | button | Lancer l’action indiquée | Étapes de l’atelier |  |
| 11 | 2Nos sortiesNon renseigné | button | Lancer l’action indiquée | Étapes de l’atelier |  |
| 12 | 3Votre premier choixNon renseigné | button | Lancer l’action indiquée | Étapes de l’atelier |  |
| 13 | 4Voyons ce qui se passeNon renseigné | button | Lancer l’action indiquée | Étapes de l’atelier |  |
| 14 | 5Votre choix maintenantNon renseigné | button | Lancer l’action indiquée | Étapes de l’atelier |  |
| 15 | 6Ce qu'on en retientNon renseigné | button | Lancer l’action indiquée | Étapes de l’atelier |  |
| 16 | Notre lac | h2 | Repérer la section | Parcours de l’atelier |  |
| 17 | Montrez-nous où vous pêchez | h2 | Repérer la section | Carte et lieux de pêche |  |
| 18 | Explorer le référentiel du lac | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 19 | Indiquer un endroit | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 20 | Dessiner un secteur avec l’animateur | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 21 | Je préfère le décrire | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 22 | Je ne sais pas | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 23 | Liste des lieux | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 24 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 25 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lieux de pêche | Désactivé à cette étape.  |
| 26 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 27 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 28 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 29 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 30 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 31 | Un lieu pour en parler | h3 | Repérer le panneau | Carte et lieux de pêche |  |
| 32 | Lieux pour la discussion | h3 | Repérer le panneau | Carte et lieux de pêche |  |
| 33 | Mbane — repère de sensibilisation est | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 34 | Ngnith — repère de sensibilisation ouest | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 35 | Témeye-Toucouleur — étude de limite et balisage sollicités | button | Lancer l’action indiquée | Carte et lieux de pêche |  |
| 36 | Continuer | button | Lancer l’action indiquée | Parcours de l’atelier |  |

## Graphe

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Expérience 6D | button | Lancer l’action indiquée | Page |  |
| 6 | Graphe personnalisé | button | Lancer l’action indiquée | Page |  |
| 7 | Expérience 6D · Diffusion pondérée | h1 | Identifier la page | Page |  |
| 8 | 6D-1 · Diffusion pure | button | Lancer l’action indiquée | Page |  |
| 9 | 6D-2 · Croissance + diffusion | button | Lancer l’action indiquée | Page |  |
| 10 | Configuration | button | Lancer l’action indiquée | Page |  |
| 11 | Résultats | button | Lancer l’action indiquée | Page |  |
| 12 | Comparer à la référence ODE | button | Lancer l’action indiquée | Page |  |
| 13 | Simuler | button | Lancer l’action indiquée | Page |  |
| 14 | Paramètres de simulation | h2 | Repérer la section | Page |  |
| 15 | Restaurer les paramètres du scénario | button | Lancer l’action indiquée | Page |  |
| 16 | Horizon (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Quantum global (kg) | input / number | Saisir une valeur numérique | Page |  |
| 18 | Pas de restitution (j) | select | Choisir une option | Page | 0,1 · 0,5 · 1 |
| 19 | Réseau des populations | h2 | Repérer la section | Page |  |
| 20 | Flux initiaux | input / checkbox | Cocher ou décocher | Page |  |
| 21 | Paramètres de C0 | h2 | Repérer la section | Page |  |
| 22 | C0 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 23 | C0 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 24 | C0 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 25 | C0 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 26 | Édition tabulaire | summary | Ouvrir ou replier le panneau | Page |  |
| 27 | C1 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 28 | C1 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 29 | C1 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 30 | C1 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 31 | C2 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 32 | C2 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 33 | C2 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 34 | C2 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 35 | C3 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 36 | C3 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 37 | C3 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 38 | C3 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 39 | C4 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 40 | C4 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 41 | C4 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 42 | C4 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 43 | C5 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 44 | C5 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 45 | C5 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 46 | C5 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 47 | C6 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 48 | C6 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 49 | C6 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 50 | C6 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 51 | C7 B₀ (kg) | input / number | Saisir une valeur numérique | Page |  |
| 52 | C7 A (km²) | input / number | Saisir une valeur numérique | Page |  |
| 53 | C7 r (j⁻¹) | input / number | Saisir une valeur numérique | Page | Désactivé à cette étape.  |
| 54 | C7 κ (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 55 | E0_1 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 56 | E0_2 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 57 | E0_3 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 58 | E1_3 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 59 | E1_4 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 60 | E2_3 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 61 | E2_5 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 62 | E3_4 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 63 | E3_5 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 64 | E3_6 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 65 | E4_7 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 66 | E5_6 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 67 | E6_7 G (km²/j) | input / number | Saisir une valeur numérique | Page |  |

## Carte de diffusion

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Diffusion dans le lac de Guiers | h1 | Identifier la page | Page |  |
| 12 | Résolution du modèle écologique | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?resolution=H-500 |
| 13 | Horizon de simulation (jours) | input / number | Saisir une valeur numérique | Page |  |
| 14 | Pas d’observation écologique (jours) | select | Choisir une option | Page | 1 · 101 dates · 0,5 · 201 dates · 0,1 · 1001 dates |
| 15 | Collecter les flux de biomasse | input / checkbox | Cocher ou décocher | Page |  |
| 16 | Simuler | button | Lancer l’action indiquée | Page |  |
| 17 | Diffusion et pêche couplées | input / checkbox | Cocher ou décocher | Page |  |
| 18 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 19 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 20 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 21 | Provenance | input / text | Saisir le texte | Page |  |
| 22 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 23 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 24 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 25 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 26 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 27 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 28 | Génération collective | input / radio | Activer ce mode | Page |  |
| 29 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 30 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 31 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 35 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 36 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 37 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 40 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 41 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 42 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 43 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 44 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 45 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 46 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 47 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 48 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 49 | Flotte enregistrée | h3 | Repérer le panneau | Page |  |
| 50 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 51 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 52 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 53 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 54 | P001 | button | Lancer l’action indiquée | Page |  |
| 55 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 56 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 57 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 58 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 59 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 60 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 61 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 62 | Plein écran · Espace de simulation | button | Lancer l’action indiquée | Page |  |
| 63 | Plein écran · Carte | button | Lancer l’action indiquée | Page |  |
| 64 | Pirogues et déplacements | input / checkbox | Cocher ou décocher | Page |  |
| 65 | Activités de pêche et filets | input / checkbox | Cocher ou décocher | Page |  |
| 66 | Densité | button | Lancer l’action indiquée | Restitution cartographique |  |
| 67 | Biomasse | button | Lancer l’action indiquée | Restitution cartographique |  |
| 68 | Limites des cellules | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 69 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique | Désactivé à cette étape.  |
| 70 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 71 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 72 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 73 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 74 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 75 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 76 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 77 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 78 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 79 | Ports d’embarquement et de débarquement | summary | Ouvrir ou replier le panneau | Ports d’embarquement et de débarquement |  |
| 80 | Ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 81 | Noms des ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 82 | Ajouter un port | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement |  |
| 83 | Exporter les ports | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement | Désactivé à cette étape.  |
| 84 | Importer un fichier de ports | input / file | Sélectionner un fichier local | Ports d’embarquement et de débarquement |  |
| 85 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique |  |
| 86 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 87 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique |  |
| 88 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique |  |
| 89 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique | Désactivé à cette étape.  |
| 90 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique |  |
| 91 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique |  |
| 92 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique |  |
| 93 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique |  |
| 94 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique |  |
| 95 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 96 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 97 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 98 | Identifiant de cellule | input / search | Rechercher | Page |  |
| 99 | Localiser | button | Lancer l’action indiquée | Page |  |
| 100 | Provenance et qualification scientifique | summary | Ouvrir ou replier le panneau | Page |  |

## Atelier pêche et décisions

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 8 | Revenir au parcours historique | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |

## Résolution écologique

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Guiers · Résolutions écologiques | h1 | Identifier la page | Page |  |
| 6 | Atelier historique | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | /guiers-natif |
| 7 | Expériences archivées | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | /guiers-natif/experiences |
| 8 | Comparateur | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | #comparaison |
| 9 | Résolution du modèle écologique | select | Choisir une option | Page | H-1000 · 1 000 m · H-500 · 500 m · H-250 · 250 m · H-100 · 100 m · H-50 · 50 m |
| 10 | Ports d’atelier | input / checkbox | Cocher ou décocher | Page |  |
| 11 | Villages indicatifs | input / checkbox | Cocher ou décocher | Page |  |
| 12 | Gérer les sessions interactives | summary | Ouvrir ou replier le panneau | État des simulations |  |
| 13 | Ouvrir l’atelier interactif et les instantanés | a | Ouvrir le lien ou télécharger le fichier | État des simulations | /guiers-natif?interactive=1 |
| 14 | Agrandir la carte | button | Lancer l’action indiquée | Carte écologique |  |
| 15 | Réduire la carte | button | Lancer l’action indiquée | Carte écologique |  |
| 16 | Recentrer | button | Lancer l’action indiquée | Carte écologique |  |
| 17 | Plein écran | button | Lancer l’action indiquée | Carte écologique |  |
| 18 | Expérience | h2 | Repérer la section | Page |  |
| 19 | Biomasse initiale (kg) | input / number | Saisir une valeur numérique | Page |  |
| 20 | Distribution | select | Choisir une option | Page | Densité uniforme · 65 % dans le tiers nord · Stock historique projeté |
| 21 | Capacité (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 22 | Croissance (j⁻¹) | input / number | Saisir une valeur numérique | Page |  |
| 23 | Profil diffusif | select | Choisir une option | Page | Fick à distance nominale · Conductance historique linéique |
| 24 | D (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 25 | Facteur historique | input / number | Saisir une valeur numérique | Page |  |
| 26 | Quantum (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 27 | Horizon (j) | input / number | Saisir une valeur numérique | Page |  |
| 28 | Croissance | input / checkbox | Cocher ou décocher | Page |  |
| 29 | Diffusion | input / checkbox | Cocher ou décocher | Page |  |
| 30 | Pêche témoin | input / checkbox | Cocher ou décocher | Page |  |
| 31 | Lancer la simulation | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 32 | Inspection de la population | h2 | Repérer la section | Inspection de la population |  |
| 33 | Identifiant | input / text | Saisir le texte | Inspection de la population |  |
| 34 | Sélectionner | button | Lancer l’action indiquée | Inspection de la population |  |
| 35 | Maximum commun (kg/km²) | input / number | Saisir une valeur numérique | Inspection de la population |  |
| 36 | Comparateur multirésolution | h2 | Repérer la section | Comparateur multirésolution |  |
| 37 | Identifiants d’archives | input / text | Saisir le texte | Comparateur multirésolution |  |
| 38 | Comparer les archives | button | Lancer l’action indiquée | Comparateur multirésolution |  |
| 39 | Provenance du référentiel | summary | Ouvrir ou replier le panneau | Comparateur multirésolution |  |

## Campagne de pêche personnalisée

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Diffusion dans le lac de Guiers | h1 | Identifier la page | Page |  |
| 12 | Résolution du modèle écologique | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?resolution=H-500 |
| 13 | Horizon de simulation (jours) | input / number | Saisir une valeur numérique | Page |  |
| 14 | Pas d’observation écologique (jours) | select | Choisir une option | Page | 1 · 101 dates · 0,5 · 201 dates · 0,1 · 1001 dates |
| 15 | Collecter les flux de biomasse | input / checkbox | Cocher ou décocher | Page |  |
| 16 | Simuler | button | Lancer l’action indiquée | Page |  |
| 17 | Diffusion et pêche couplées | input / checkbox | Cocher ou décocher | Page |  |
| 18 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 19 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 20 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 21 | Provenance | input / text | Saisir le texte | Page |  |
| 22 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 23 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 24 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 25 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 26 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 27 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 28 | Génération collective | input / radio | Activer ce mode | Page |  |
| 29 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 30 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 31 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 35 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 36 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 37 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 40 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 41 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 42 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 43 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 44 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 45 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 46 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 47 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 48 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 49 | Flotte enregistrée | h3 | Repérer le panneau | Page |  |
| 50 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 51 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 52 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 53 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 54 | P001 | button | Lancer l’action indiquée | Page |  |
| 55 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 56 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 57 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 58 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 59 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 60 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 61 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 62 | Plein écran · Espace de simulation | button | Lancer l’action indiquée | Page |  |
| 63 | Plein écran · Carte | button | Lancer l’action indiquée | Page |  |
| 64 | Pirogues et déplacements | input / checkbox | Cocher ou décocher | Page |  |
| 65 | Activités de pêche et filets | input / checkbox | Cocher ou décocher | Page |  |
| 66 | Densité | button | Lancer l’action indiquée | Restitution cartographique |  |
| 67 | Biomasse | button | Lancer l’action indiquée | Restitution cartographique |  |
| 68 | Limites des cellules | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 69 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique | Désactivé à cette étape.  |
| 70 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 71 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 72 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 73 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 74 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 75 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 76 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 77 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 78 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 79 | Ports d’embarquement et de débarquement | summary | Ouvrir ou replier le panneau | Ports d’embarquement et de débarquement |  |
| 80 | Ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 81 | Noms des ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 82 | Ajouter un port | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement |  |
| 83 | Exporter les ports | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement | Désactivé à cette étape.  |
| 84 | Importer un fichier de ports | input / file | Sélectionner un fichier local | Ports d’embarquement et de débarquement |  |
| 85 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique |  |
| 86 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 87 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique |  |
| 88 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique |  |
| 89 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique | Désactivé à cette étape.  |
| 90 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique |  |
| 91 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique |  |
| 92 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique |  |
| 93 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique |  |
| 94 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique |  |
| 95 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 96 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 97 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 98 | Identifiant de cellule | input / search | Rechercher | Page |  |
| 99 | Localiser | button | Lancer l’action indiquée | Page |  |
| 100 | Provenance et qualification scientifique | summary | Ouvrir ou replier le panneau | Page |  |

## Configuration écologique du lac

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Configuration écologique du lac | h1 | Identifier la page | Page |  |
| 12 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 13 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 14 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 15 | Provenance | input / text | Saisir le texte | Page |  |
| 16 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 17 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 18 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 19 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 20 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 21 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 22 | Génération collective | input / radio | Activer ce mode | Page |  |
| 23 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 24 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 25 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 28 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 29 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 31 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 35 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 36 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 40 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 41 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 42 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 43 | Flotte enregistrée | h3 | Repérer le panneau | Page |  |
| 44 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 45 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 46 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 47 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 48 | P001 | button | Lancer l’action indiquée | Page |  |
| 49 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 50 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 51 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 52 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 53 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 54 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 55 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 56 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 57 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 58 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 59 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 60 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 61 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 62 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 63 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 64 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 65 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 66 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 67 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 68 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 69 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 70 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 71 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 72 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 73 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 74 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 75 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 76 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Désactivé à cette étape. Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 77 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 78 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 79 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 80 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 81 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 82 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 83 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 84 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 85 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 86 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 87 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 88 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 89 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 90 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 91 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 92 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 93 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 94 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 95 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 96 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 97 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 98 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 99 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 100 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 101 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 102 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 103 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 104 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 105 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 106 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 107 | Distribution historique H · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 108 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 109 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 110 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 111 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |

## Réserves et pressions

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Configuration écologique du lac | h1 | Identifier la page | Page |  |
| 12 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 13 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 14 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 15 | Provenance | input / text | Saisir le texte | Page |  |
| 16 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 17 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 18 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 19 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 20 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 21 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 22 | Génération collective | input / radio | Activer ce mode | Page |  |
| 23 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 24 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 25 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 28 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 29 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 31 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 35 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 36 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 40 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 41 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 42 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 43 | Flotte enregistrée | h3 | Repérer le panneau | Page |  |
| 44 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 45 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 46 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 47 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 48 | P001 | button | Lancer l’action indiquée | Page |  |
| 49 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 50 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 51 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 52 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 53 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 54 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 55 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 56 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 57 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 58 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 59 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 60 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 61 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 62 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 63 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 64 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 65 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 66 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 67 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 68 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 69 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 70 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 71 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 72 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 73 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 74 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 75 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 76 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 77 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 78 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 79 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 80 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 81 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 82 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 83 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 84 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 85 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 86 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 87 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 88 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 89 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 90 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 91 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 92 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 93 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 94 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 95 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 96 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 97 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 98 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 99 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 100 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 101 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 102 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 103 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 104 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 105 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 106 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 107 | Distribution historique H · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 108 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 109 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 110 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 111 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |

## Simulation interactive et instantanés

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Simulation interactive | h1 | Identifier la page | Page |  |
| 8 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 10 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 11 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 12 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir |
| 13 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives | Désactivé à cette étape.  |
| 14 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 15 | Instantanés | h2 | Repérer la section | Instantanés |  |
| 16 | Instantané disponible | select | Choisir une option | Instantanés | Choisir |
| 17 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 18 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 19 | Lac de Guiers | h2 | Repérer la section | Carte et lecture scientifique |  |
| 20 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 21 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 22 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 23 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 24 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 25 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 26 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 27 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 29 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |

## Bibliothèque des expériences

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Bibliothèque des expériences | h1 | Identifier la page | Page |  |
| 8 | Sessions d’atelier | h2 | Repérer la section | Sessions d’atelier |  |
| 9 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune |
| 10 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 11 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 12 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 14 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 15 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 16 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 17 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 18 | Catalogue | h2 | Repérer la section | Catalogue |  |
| 19 | Rechercher | input / search | Rechercher | Catalogue |  |
| 20 | Filtrer par session | select | Choisir une option | Catalogue | Toutes |
| 21 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 22 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 23 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 24 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 25 | Exécutions | h3 | Repérer le panneau | Catalogue |  |
| 26 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 27 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 28 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 29 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 30 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |

## Carte autonome 10D

Carte d’archive autonome. Voir la capture du test hors API.

## Contrôles après configuration ou calcul

### S01 — Découvrir la carte du lac

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Résolution du modèle écologique | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?resolution=H-500 |
| 12 | Horizon de simulation (jours) | input / number | Saisir une valeur numérique | Page |  |
| 13 | Pas d’observation écologique (jours) | select | Choisir une option | Page | 1 · 101 dates · 0,5 · 201 dates · 0,1 · 1001 dates |
| 14 | Collecter les flux de biomasse | input / checkbox | Cocher ou décocher | Page |  |
| 15 | Simuler | button | Lancer l’action indiquée | Page |  |
| 16 | Diffusion et pêche couplées | input / checkbox | Cocher ou décocher | Page |  |
| 17 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 18 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 19 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 20 | Provenance | input / text | Saisir le texte | Page |  |
| 21 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 22 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 23 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 24 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 25 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 26 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 27 | Génération collective | input / radio | Activer ce mode | Page |  |
| 28 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 29 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 30 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 34 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 35 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 36 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 40 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 41 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 42 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 43 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 44 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 45 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 46 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 47 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 48 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 49 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 50 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 51 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 52 | P001 | button | Lancer l’action indiquée | Page |  |
| 53 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 54 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 55 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 56 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 57 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 58 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 59 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 60 | Plein écran · Espace de simulation | button | Lancer l’action indiquée | Page |  |
| 61 | Plein écran · Carte | button | Lancer l’action indiquée | Page |  |
| 62 | Pirogues et déplacements | input / checkbox | Cocher ou décocher | Page |  |
| 63 | Activités de pêche et filets | input / checkbox | Cocher ou décocher | Page |  |
| 64 | Densité | button | Lancer l’action indiquée | Restitution cartographique |  |
| 65 | Biomasse | button | Lancer l’action indiquée | Restitution cartographique |  |
| 66 | Limites des cellules | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 67 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique | Désactivé à cette étape.  |
| 68 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 69 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 70 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 71 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 72 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 73 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 74 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 75 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 76 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 77 | Ports d’embarquement et de débarquement | summary | Ouvrir ou replier le panneau | Ports d’embarquement et de débarquement |  |
| 78 | Ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 79 | Noms des ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 80 | Ajouter un port | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement |  |
| 81 | Exporter les ports | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement | Désactivé à cette étape.  |
| 82 | Importer un fichier de ports | input / file | Sélectionner un fichier local | Ports d’embarquement et de débarquement |  |
| 83 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique |  |
| 84 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 85 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique |  |
| 86 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique |  |
| 87 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique | Désactivé à cette étape.  |
| 88 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique |  |
| 89 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique |  |
| 90 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique |  |
| 91 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique |  |
| 92 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique |  |
| 93 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 94 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 95 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 96 | Recentrer sur ce village | button | Lancer l’action indiquée | Fiche du village |  |
| 97 | Coordonnées et attributs du village | summary | Ouvrir ou replier le panneau | Fiche du village |  |
| 98 | Provenance géographique | summary | Ouvrir ou replier le panneau | Fiche du village |  |
| 99 | Identifiant de cellule | input / search | Rechercher | Page |  |
| 100 | Localiser | button | Lancer l’action indiquée | Page |  |
| 101 | Provenance et qualification scientifique | summary | Ouvrir ou replier le panneau | Page |  |

### S02 — Changer la précision de la carte

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier historique | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | /guiers-natif |
| 6 | Expériences archivées | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | /guiers-natif/experiences |
| 7 | Comparateur | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | #comparaison |
| 8 | Résolution du modèle écologique | select | Choisir une option | Page | H-1000 · 1 000 m · H-500 · 500 m · H-250 · 250 m · H-100 · 100 m · H-50 · 50 m |
| 9 | Ports d’atelier | input / checkbox | Cocher ou décocher | Page |  |
| 10 | Villages indicatifs | input / checkbox | Cocher ou décocher | Page |  |
| 11 | Gérer les sessions interactives | summary | Ouvrir ou replier le panneau | État des simulations |  |
| 12 | Ouvrir l’atelier interactif et les instantanés | a | Ouvrir le lien ou télécharger le fichier | État des simulations | /guiers-natif?interactive=1 |
| 13 | Agrandir la carte | button | Lancer l’action indiquée | Carte écologique |  |
| 14 | Réduire la carte | button | Lancer l’action indiquée | Carte écologique |  |
| 15 | Recentrer | button | Lancer l’action indiquée | Carte écologique |  |
| 16 | Plein écran | button | Lancer l’action indiquée | Carte écologique |  |
| 17 | Biomasse initiale (kg) | input / number | Saisir une valeur numérique | Page |  |
| 18 | Distribution | select | Choisir une option | Page | Densité uniforme · 65 % dans le tiers nord · Stock historique projeté |
| 19 | Capacité (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 20 | Croissance (j⁻¹) | input / number | Saisir une valeur numérique | Page |  |
| 21 | Profil diffusif | select | Choisir une option | Page | Fick à distance nominale · Conductance historique linéique |
| 22 | D (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 23 | Facteur historique | input / number | Saisir une valeur numérique | Page |  |
| 24 | Quantum (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 25 | Horizon (j) | input / number | Saisir une valeur numérique | Page |  |
| 26 | Croissance | input / checkbox | Cocher ou décocher | Page |  |
| 27 | Diffusion | input / checkbox | Cocher ou décocher | Page |  |
| 28 | Pêche témoin | input / checkbox | Cocher ou décocher | Page |  |
| 29 | Lancer la simulation | button | Lancer l’action indiquée | Page |  |
| 30 | Identifiant | input / text | Saisir le texte | Inspection de la population |  |
| 31 | Sélectionner | button | Lancer l’action indiquée | Inspection de la population |  |
| 32 | Maximum commun (kg/km²) | input / number | Saisir une valeur numérique | Inspection de la population |  |
| 33 | Identifiants d’archives | input / text | Saisir le texte | Comparateur multirésolution |  |
| 34 | Comparer les archives | button | Lancer l’action indiquée | Comparateur multirésolution |  |
| 35 | Provenance du référentiel | summary | Ouvrir ou replier le panneau | Comparateur multirésolution |  |

### S03 — Villages et ports

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Résolution du modèle écologique | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?resolution=H-500 |
| 12 | Horizon de simulation (jours) | input / number | Saisir une valeur numérique | Page |  |
| 13 | Pas d’observation écologique (jours) | select | Choisir une option | Page | 1 · 101 dates · 0,5 · 201 dates · 0,1 · 1001 dates |
| 14 | Collecter les flux de biomasse | input / checkbox | Cocher ou décocher | Page |  |
| 15 | Simuler | button | Lancer l’action indiquée | Page |  |
| 16 | Diffusion et pêche couplées | input / checkbox | Cocher ou décocher | Page |  |
| 17 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 18 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 19 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 20 | Provenance | input / text | Saisir le texte | Page |  |
| 21 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 22 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 23 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 24 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 25 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 26 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 27 | Génération collective | input / radio | Activer ce mode | Page |  |
| 28 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 29 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 30 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 34 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 35 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 36 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 40 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 41 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 42 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 43 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 44 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 45 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 46 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 47 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 48 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 49 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 50 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 51 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 52 | P001 | button | Lancer l’action indiquée | Page |  |
| 53 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 54 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 55 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 56 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 57 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 58 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 59 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 60 | Plein écran · Espace de simulation | button | Lancer l’action indiquée | Page |  |
| 61 | Plein écran · Carte | button | Lancer l’action indiquée | Page |  |
| 62 | Pirogues et déplacements | input / checkbox | Cocher ou décocher | Page |  |
| 63 | Activités de pêche et filets | input / checkbox | Cocher ou décocher | Page |  |
| 64 | Densité | button | Lancer l’action indiquée | Restitution cartographique |  |
| 65 | Biomasse | button | Lancer l’action indiquée | Restitution cartographique |  |
| 66 | Limites des cellules | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 67 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique | Désactivé à cette étape.  |
| 68 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 69 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 70 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 71 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 72 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 73 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 74 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 75 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 76 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 77 | Ports d’embarquement et de débarquement | summary | Ouvrir ou replier le panneau | Ports d’embarquement et de débarquement |  |
| 78 | Ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 79 | Noms des ports | input / checkbox | Cocher ou décocher | Ports d’embarquement et de débarquement |  |
| 80 | Ajouter un port | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement |  |
| 81 | Exporter les ports | button | Lancer l’action indiquée | Ports d’embarquement et de débarquement |  |
| 82 | Importer un fichier de ports | input / file | Sélectionner un fichier local | Ports d’embarquement et de débarquement |  |
| 83 | Rechercher un port | input / search | Rechercher | Ports d’embarquement et de débarquement |  |
| 84 | Port | select | Choisir une option | Ports d’embarquement et de débarquement | Choisir un port · Port candidat · démo Mbane |
| 85 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique |  |
| 86 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 87 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique |  |
| 88 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique |  |
| 89 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique | Désactivé à cette étape.  |
| 90 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique |  |
| 91 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique |  |
| 92 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique |  |
| 93 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique |  |
| 94 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique |  |
| 95 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 96 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 97 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 98 | Identifiant de cellule | input / search | Rechercher | Page |  |
| 99 | Localiser | button | Lancer l’action indiquée | Page |  |
| 100 | Provenance et qualification scientifique | summary | Ouvrir ou replier le panneau | Page |  |

### S04 — Répartir les poissons

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 51 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 52 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 53 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 54 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 55 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 56 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 57 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 58 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 59 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 60 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 61 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 62 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 63 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 64 | Modifier les poids sur la carte | button | Lancer l’action indiquée | État initial |  |
| 65 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 66 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 67 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 68 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 69 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 70 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 71 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 72 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 73 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 74 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 75 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Désactivé à cette étape. Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 76 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 77 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 78 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 79 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 80 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 81 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 82 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 83 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 84 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 85 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 86 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 87 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 88 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 89 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 90 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 91 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 92 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 93 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 94 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 95 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 96 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 97 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 98 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 99 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 100 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 101 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 102 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 103 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 104 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 105 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 106 | Poids définis manuellement · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 107 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 108 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 109 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 110 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 111 | Provenance géographique | summary | Ouvrir ou replier le panneau | Couverture théorique du Typha |  |

### S05 — Observer les poissons sans pêche

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier historique | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | /guiers-natif |
| 6 | Expériences archivées | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | /guiers-natif/experiences |
| 7 | Comparateur | a | Ouvrir le lien ou télécharger le fichier | Parcours Guiers | #comparaison |
| 8 | Résolution du modèle écologique | select | Choisir une option | Page | H-1000 · 1 000 m · H-500 · 500 m · H-250 · 250 m · H-100 · 100 m · H-50 · 50 m |
| 9 | Ports d’atelier | input / checkbox | Cocher ou décocher | Page |  |
| 10 | Villages indicatifs | input / checkbox | Cocher ou décocher | Page |  |
| 11 | Gérer les sessions interactives | summary | Ouvrir ou replier le panneau | État des simulations |  |
| 12 | Ouvrir l’atelier interactif et les instantanés | a | Ouvrir le lien ou télécharger le fichier | État des simulations | /guiers-natif?interactive=1 |
| 13 | Agrandir la carte | button | Lancer l’action indiquée | Carte écologique |  |
| 14 | Réduire la carte | button | Lancer l’action indiquée | Carte écologique |  |
| 15 | Recentrer | button | Lancer l’action indiquée | Carte écologique |  |
| 16 | Plein écran | button | Lancer l’action indiquée | Carte écologique |  |
| 17 | Biomasse initiale (kg) | input / number | Saisir une valeur numérique | Page |  |
| 18 | Distribution | select | Choisir une option | Page | Densité uniforme · 65 % dans le tiers nord · Stock historique projeté |
| 19 | Capacité (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 20 | Croissance (j⁻¹) | input / number | Saisir une valeur numérique | Page |  |
| 21 | Profil diffusif | select | Choisir une option | Page | Fick à distance nominale · Conductance historique linéique |
| 22 | D (km²/j) | input / number | Saisir une valeur numérique | Page |  |
| 23 | Facteur historique | input / number | Saisir une valeur numérique | Page |  |
| 24 | Quantum (kg/km²) | input / number | Saisir une valeur numérique | Page |  |
| 25 | Horizon (j) | input / number | Saisir une valeur numérique | Page |  |
| 26 | Croissance | input / checkbox | Cocher ou décocher | Page |  |
| 27 | Diffusion | input / checkbox | Cocher ou décocher | Page |  |
| 28 | Pêche témoin | input / checkbox | Cocher ou décocher | Page |  |
| 29 | Lancer la simulation | button | Lancer l’action indiquée | Page |  |
| 30 | Identifiant | input / text | Saisir le texte | Inspection de la population |  |
| 31 | Sélectionner | button | Lancer l’action indiquée | Inspection de la population |  |
| 32 | Maximum commun (kg/km²) | input / number | Saisir une valeur numérique | Inspection de la population |  |
| 33 | Date (j) | select | Choisir une option | Inspection de la population | 0 · 1 · 2 · 3 · 4 · 5 · 6 · 7 |
| 34 | Identifiants d’archives | input / text | Saisir le texte | Comparateur multirésolution |  |
| 35 | Comparer les archives | button | Lancer l’action indiquée | Comparateur multirésolution |  |
| 36 | Provenance du référentiel | summary | Ouvrir ou replier le panneau | Comparateur multirésolution |  |

### S06 — Une pirogue effectue une sortie

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=22edba89-4657-4bf0-9c40-75b164e03d8f |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 56 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 57 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 58 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 59 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 60 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 62 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 66 | Jour de lecture de la campagne    08/01/2026 00:00:00 | input / range | Déplacer le curseur | Résultats de la campagne |  |
| 67 | Captures par pirogue et par propriétaire | summary | Ouvrir ou replier le panneau | Résultats de la campagne |  |
| 68 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 69 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 70 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 71 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 74 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 75 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 76 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 77 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 78 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 79 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 80 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 81 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 83 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 84 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 85 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 86 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 87 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 88 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 89 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 90 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 91 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 92 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 93 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 94 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 95 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 96 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 97 | Revenir au début | button | Lancer l’action indiquée | Lecture écologique |  |
| 98 | Date précédente | button | Lancer l’action indiquée | Lecture écologique | Désactivé à cette étape.  |
| 99 | Lecture | button | Lancer l’action indiquée | Lecture écologique |  |
| 100 | Date suivante | button | Lancer l’action indiquée | Lecture écologique |  |
| 101 | Arrêt | button | Lancer l’action indiquée | Lecture écologique |  |
| 102 | Aller à la fin | button | Lancer l’action indiquée | Lecture écologique |  |
| 103 | Recommencer | button | Lancer l’action indiquée | Lecture écologique |  |
| 104 | Vitesse de lecture | select | Choisir une option | Lecture écologique | ×0,25 · 1 s réelle = 1,2 h simulées · ×0,5 · 1 s réelle = 2,4 h simulées · ×1 · 1 s réelle = 4,8 h simulées · ×2 · 1 s réelle = 9,6 h simulées · ×5 · 1 s réelle = 1 j simulés |
| 105 | Temps simulé | input / range | Déplacer le curseur | Lecture écologique |  |
| 106 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Lecture écologique |  |
| 107 | Aperçu de l’état initial | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 109 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 111 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 112 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 113 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 114 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 115 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 116 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 117 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 118 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 119 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 120 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 121 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 122 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 123 | Aperçu de la prochaine configuration | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 124 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 125 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 126 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 127 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 128 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 129 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 130 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 131 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 132 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 133 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 134 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 135 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 136 | Pirogue de pêche | select | Choisir une option | Fiche de pirogue de pêche | P001 |
| 137 | Récupérations de la pirogue | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 138 | 0.7967042006210291 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 139 | 1.2967042006210288 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 140 | Sorties et filets associés | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 141 | Pose · Jour 1 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 142 | Relève · Jour 1 · 18 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 143 | Retrait · Jour 2 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 144 | N001 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 145 | Filet à inspecter | select | Choisir une option | Fiche de filet | N001 |
| 146 | Inventaire et récupérations du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 147 | 0.7967042006210291 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 148 | 1.2967042006210288 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 149 | Détails scientifiques du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 150 | C0134 | button | Lancer l’action indiquée | Fiche de filet |  |
| 151 | C0133 | button | Lancer l’action indiquée | Fiche de filet |  |
| 152 | C0105 | button | Lancer l’action indiquée | Fiche de filet |  |
| 153 | Pose · Jour 1 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 154 | Relève · Jour 1 · 19 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 155 | Retrait · Jour 2 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 156 | Provenance du dernier calcul | summary | Ouvrir ou replier le panneau | Page |  |

### S07 — Quatre jours d’immersion

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=735582c0-fce2-48c5-8319-579583695805 |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 56 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 57 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 58 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 59 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 60 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 62 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 66 | Jour de lecture de la campagne    08/01/2026 00:00:00 | input / range | Déplacer le curseur | Résultats de la campagne |  |
| 67 | Captures par pirogue et par propriétaire | summary | Ouvrir ou replier le panneau | Résultats de la campagne |  |
| 68 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 69 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 70 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 71 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 74 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 75 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 76 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 77 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 78 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 79 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 80 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 81 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 83 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 84 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 85 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 86 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 87 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 88 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 89 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 90 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 91 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 92 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 93 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 94 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 95 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 96 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 97 | Revenir au début | button | Lancer l’action indiquée | Lecture écologique |  |
| 98 | Date précédente | button | Lancer l’action indiquée | Lecture écologique | Désactivé à cette étape.  |
| 99 | Lecture | button | Lancer l’action indiquée | Lecture écologique |  |
| 100 | Date suivante | button | Lancer l’action indiquée | Lecture écologique |  |
| 101 | Arrêt | button | Lancer l’action indiquée | Lecture écologique |  |
| 102 | Aller à la fin | button | Lancer l’action indiquée | Lecture écologique |  |
| 103 | Recommencer | button | Lancer l’action indiquée | Lecture écologique |  |
| 104 | Vitesse de lecture | select | Choisir une option | Lecture écologique | ×0,25 · 1 s réelle = 1,2 h simulées · ×0,5 · 1 s réelle = 2,4 h simulées · ×1 · 1 s réelle = 4,8 h simulées · ×2 · 1 s réelle = 9,6 h simulées · ×5 · 1 s réelle = 1 j simulés |
| 105 | Temps simulé | input / range | Déplacer le curseur | Lecture écologique |  |
| 106 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Lecture écologique |  |
| 107 | Aperçu de l’état initial | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 109 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 111 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 112 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 113 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 114 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 115 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 116 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 117 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 118 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 119 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 120 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 121 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 122 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 123 | Aperçu de la prochaine configuration | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 124 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 125 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 126 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 127 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 128 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 129 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 130 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 131 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 132 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 133 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 134 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 135 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 136 | Pirogue de pêche | select | Choisir une option | Fiche de pirogue de pêche | P001 |
| 137 | Récupérations de la pirogue | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 138 | 1.2967042006210288 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 139 | 2.296704200621028 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 140 | 3.296704200621028 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 141 | 4.296704200621028 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 142 | Sorties et filets associés | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 143 | Pose · Jour 1 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 144 | Relève · Jour 2 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 145 | Relève · Jour 3 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 146 | Relève · Jour 4 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 147 | Retrait · Jour 5 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 148 | N001 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 149 | Filet à inspecter | select | Choisir une option | Fiche de filet | N001 |
| 150 | Inventaire et récupérations du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 151 | 1.2967042006210288 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 152 | 2.296704200621028 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 153 | 3.296704200621028 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 154 | 4.296704200621028 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 155 | Détails scientifiques du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 156 | C0134 | button | Lancer l’action indiquée | Fiche de filet |  |
| 157 | C0133 | button | Lancer l’action indiquée | Fiche de filet |  |
| 158 | C0105 | button | Lancer l’action indiquée | Fiche de filet |  |
| 159 | Pose · Jour 1 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 160 | Relève · Jour 2 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 161 | Relève · Jour 3 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 162 | Relève · Jour 4 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 163 | Retrait · Jour 5 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 164 | Provenance du dernier calcul | summary | Ouvrir ou replier le panneau | Page |  |

### S08 — Plusieurs cycles de pêche

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=5a3f3388-38eb-4ad1-bea3-77703480c89e |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 56 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 57 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 58 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 59 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 60 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 62 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 66 | Jour de lecture de la campagne    08/01/2026 00:00:00 | input / range | Déplacer le curseur | Résultats de la campagne |  |
| 67 | Captures par pirogue et par propriétaire | summary | Ouvrir ou replier le panneau | Résultats de la campagne |  |
| 68 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 69 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 70 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 71 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 74 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 75 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 76 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 77 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 78 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 79 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 80 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 81 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 83 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 84 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 85 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 86 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 87 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 88 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 89 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 90 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 91 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 92 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 93 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 94 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 95 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 96 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 97 | Revenir au début | button | Lancer l’action indiquée | Lecture écologique |  |
| 98 | Date précédente | button | Lancer l’action indiquée | Lecture écologique | Désactivé à cette étape.  |
| 99 | Lecture | button | Lancer l’action indiquée | Lecture écologique |  |
| 100 | Date suivante | button | Lancer l’action indiquée | Lecture écologique |  |
| 101 | Arrêt | button | Lancer l’action indiquée | Lecture écologique |  |
| 102 | Aller à la fin | button | Lancer l’action indiquée | Lecture écologique |  |
| 103 | Recommencer | button | Lancer l’action indiquée | Lecture écologique |  |
| 104 | Vitesse de lecture | select | Choisir une option | Lecture écologique | ×0,25 · 1 s réelle = 1,2 h simulées · ×0,5 · 1 s réelle = 2,4 h simulées · ×1 · 1 s réelle = 4,8 h simulées · ×2 · 1 s réelle = 9,6 h simulées · ×5 · 1 s réelle = 1 j simulés |
| 105 | Temps simulé | input / range | Déplacer le curseur | Lecture écologique |  |
| 106 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Lecture écologique |  |
| 107 | Aperçu de l’état initial | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 109 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 111 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 112 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 113 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 114 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 115 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 116 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 117 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 118 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 119 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 120 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 121 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 122 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 123 | Aperçu de la prochaine configuration | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 124 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 125 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 126 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 127 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 128 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 129 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 130 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 131 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 132 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 133 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 134 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 135 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 136 | Pirogue de pêche | select | Choisir une option | Fiche de pirogue de pêche | P001 |
| 137 | Récupérations de la pirogue | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 138 | 0.7967042006210289 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 139 | 1.2967042006210288 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 140 | 2.7967042006210283 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 141 | 3.2967042006210283 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 142 | 4.796704200621028 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 143 | 5.296704200621028 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 144 | Sorties et filets associés | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 145 | Pose · Jour 1 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 146 | Relève · Jour 1 · 19 h 07 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 147 | Retrait · Jour 2 · 7 h 07 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 148 | Pose · Jour 3 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 149 | Relève · Jour 3 · 19 h 07 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 150 | Retrait · Jour 4 · 7 h 07 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 151 | Pose · Jour 5 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 152 | Relève · Jour 5 · 19 h 07 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 153 | Retrait · Jour 6 · 7 h 07 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 154 | N001 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 155 | N002 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 156 | N003 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 157 | Filet à inspecter | select | Choisir une option | Fiche de filet | N001 · N002 · N003 |
| 158 | Inventaire et récupérations du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 159 | 0.7967042006210289 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 160 | 1.2967042006210288 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 161 | Détails scientifiques du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 162 | C0134 | button | Lancer l’action indiquée | Fiche de filet |  |
| 163 | C0133 | button | Lancer l’action indiquée | Fiche de filet |  |
| 164 | C0105 | button | Lancer l’action indiquée | Fiche de filet |  |
| 165 | Pose · Jour 1 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 166 | Relève · Jour 1 · 19 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 167 | Retrait · Jour 2 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 168 | Provenance du dernier calcul | summary | Ouvrir ou replier le panneau | Page |  |

### S09 — Créer une flotte

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 24 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 25 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 26 | Sélectionner P306 | input / checkbox | Cocher ou décocher | Page |  |
| 27 | P306 | button | Lancer l’action indiquée | Page |  |
| 28 | Pêcheur à éditer | select | Choisir une option | Page | U001 · U002 · U003 · U004 · U005 · U006 · U007 · U008 · U009 · U010 |
| 29 | Identifiant du pêcheur | input / text | Saisir le texte | Page |  |
| 30 | Programme individuel | fieldset | Accéder au groupe de paramètres | Programme individuel |  |
| 31 | Identifiant de la pirogue | input / text | Saisir le texte | Programme individuel |  |
| 32 | Propriétaire | select | Choisir une option | Programme individuel | U001 · U002 · U003 · U004 · U005 · U006 · U007 · U008 · U009 · U010 |
| 33 | Port de départ | select | Choisir une option | Programme individuel | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 34 | Port de retour | select | Choisir une option | Programme individuel | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 35 | Vitesse de la pirogue (km/h) | input / number | Saisir une valeur numérique | Programme individuel |  |
| 36 | Équipement disponible | select | Choisir une option | Programme individuel | F306 |
| 37 | Identifiant du filet physique | input / text | Saisir le texte | Programme individuel |  |
| 38 | Longueur de l’équipement (km) | input / number | Saisir une valeur numérique | Programme individuel |  |
| 39 | Maille de l’équipement (mm) | input / number | Saisir une valeur numérique | Programme individuel |  |
| 40 | Ajouter un filet physique | button | Lancer l’action indiquée | Programme individuel |  |
| 41 | Retirer le filet physique sélectionné | button | Lancer l’action indiquée | Programme individuel | Désactivé à cette étape.  |
| 42 | Cycle à éditer | select | Choisir une option | Programme individuel | C001 · C002 · C003 |
| 43 | Ajouter un cycle | button | Lancer l’action indiquée | Programme individuel |  |
| 44 | Dupliquer le cycle | button | Lancer l’action indiquée | Programme individuel |  |
| 45 | Supprimer le cycle | button | Lancer l’action indiquée | Programme individuel |  |
| 46 | Identifiant du cycle | input / text | Saisir le texte | Programme individuel |  |
| 47 | Équipement du cycle | select | Choisir une option | Programme individuel | F306 |
| 48 | Destination du cycle | select | Choisir une option | Programme individuel | Utiliser la stratégie · G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 49 | Déclenchement du cycle | select | Choisir une option | Programme individuel | Date et heure explicites |
| 50 | Date et heure du départ (UTC) | input / datetime-local | Consulter le contrôle affiché | Programme individuel |  |
| 51 | Immersion du cycle (h) | input / number | Saisir une valeur numérique | Programme individuel |  |
| 52 | Relèves du cycle (h après pose) | input / text | Saisir le texte | Programme individuel |  |
| 53 | Rester sur le lieu de pêche | input / checkbox | Cocher ou décocher | Programme individuel |  |
| 54 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 55 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 56 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 57 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 58 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 59 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 60 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 61 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 62 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 63 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 64 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 65 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 66 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 67 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 68 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 69 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 70 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 71 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 72 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 73 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 74 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 75 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 76 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 77 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 78 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 79 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 80 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 81 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 82 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 83 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 84 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 85 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 86 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 87 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 88 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 89 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 90 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 91 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 92 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 93 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 94 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 95 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 96 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 97 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 98 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 99 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 100 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 101 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 102 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 103 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 104 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 105 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 106 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 107 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 109 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 110 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 111 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 112 | Distribution historique H · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 113 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 114 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 115 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 116 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |

### S10 — Concentration de la pêche

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer S12 — Redistribution des activités | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | S12 — Redistribution des activités | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer S11 — Réduction de la flotte active | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | S11 — Réduction de la flotte active | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer S10 — Concentration de la pêche | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | S10 — Concentration de la pêche | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer S13 — 100 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | S13 — 100 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer S13 — 50 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 46 | S13 — 50 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 47 | Comparer S13 — 25 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 48 | S13 — 25 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 49 | Comparer S13 — 10 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 50 | S13 — 10 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 51 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 52 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 53 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 54 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 55 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 56 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 57 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 58 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 59 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 60 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 61 | S10 — Concentration de la pêche · copie | button | Lancer l’action indiquée | Catalogue |  |
| 62 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 63 | Comparaison des expériences | button | Lancer l’action indiquée | Catalogue |  |
| 64 | Exporter sans annotations privées | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/export |
| 65 | Exporter avec les annotations privées | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/export?private=1 |
| 66 | Configuration | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/settings |
| 67 | Résumé d’expérience | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/summary |
| 68 | Vérifier l’intégrité | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 69 | Rejouer à l’identique | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 70 | Rejouer avec la version courante | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 71 | Dupliquer la configuration | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 72 | Supprimer l’exécution | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 73 | Bilan global CSV | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/csv?table=global |
| 74 | Populations CSV | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/csv?table=populations |
| 75 | Pirogues CSV | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/csv?table=boats |
| 76 | Opérations CSV | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/csv?table=events |
| 77 | Transferts CSV | a | Ouvrir le lien ou télécharger le fichier | S10 — Concentration de la pêche | /api/v2/guiers-experiments/runs/23811555-105a-4434-be63-7e7fdf67fa2e/csv?table=transfers |
| 78 | Notes, hypothèses et annotations (0) | summary | Ouvrir ou replier le panneau | S10 — Concentration de la pêche |  |
| 79 | Titre | input / text | Saisir le texte | S10 — Concentration de la pêche |  |
| 80 | Étiquettes | input / text | Saisir le texte | S10 — Concentration de la pêche |  |
| 81 | Description | textarea | Renseigner le texte | S10 — Concentration de la pêche |  |
| 82 | Hypothèse | textarea | Renseigner le texte | S10 — Concentration de la pêche |  |
| 83 | Enregistrer les métadonnées | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 84 | Nature | select | Choisir une option | S10 — Concentration de la pêche | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 85 | Sujet | select | Choisir une option | S10 — Concentration de la pêche | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 86 | Jour simulé | input / number | Saisir une valeur numérique | S10 — Concentration de la pêche |  |
| 87 | Secteur | input / text | Saisir le texte | S10 — Concentration de la pêche |  |
| 88 | Privée | input / checkbox | Cocher ou décocher | S10 — Concentration de la pêche |  |
| 89 | Texte de l’annotation | textarea | Renseigner le texte | S10 — Concentration de la pêche |  |
| 90 | Ajouter l’annotation | button | Lancer l’action indiquée | S10 — Concentration de la pêche |  |
| 91 | Provenance, limites et empreintes | summary | Ouvrir ou replier le panneau | S10 — Concentration de la pêche |  |
| 92 | Lire | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 93 | Date simulée | input / range | Déplacer le curseur | Lecteur de résultats archivés |  |
| 94 | Plein écran | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 95 | Variable de la carte | select | Choisir une option | Lecteur de résultats archivés | Densité (kg/km²) · Biomasse (kg) |
| 96 | Population | select | Choisir une option | Lecteur de résultats archivés | Choisir · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 97 | Rechercher une pirogue | input / search | Rechercher | Lecteur de résultats archivés |  |
| 98 | Pirogue | select | Choisir une option | Lecteur de résultats archivés | Choisir · P001 · P002 · P003 · P004 · P005 · P006 · P007 · P008 · P009 |

### S11 — Réduction de la flotte active

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer S11 — Réduction de la flotte active | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | S11 — Réduction de la flotte active | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer S10 — Concentration de la pêche | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | S10 — Concentration de la pêche | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer S13 — 100 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | S13 — 100 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer S13 — 50 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | S13 — 50 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer S13 — 25 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 46 | S13 — 25 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 47 | Comparer S13 — 10 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 48 | S13 — 10 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 49 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 50 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 51 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 52 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 53 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 54 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 55 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 56 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 57 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 58 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 59 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 60 | Comparaison des expériences | button | Lancer l’action indiquée | Catalogue |  |
| 61 | Exporter sans annotations privées | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/export |
| 62 | Exporter avec les annotations privées | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/export?private=1 |
| 63 | Configuration | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/settings |
| 64 | Résumé d’expérience | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/summary |
| 65 | Vérifier l’intégrité | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 66 | Rejouer à l’identique | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 67 | Rejouer avec la version courante | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 68 | Dupliquer la configuration | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 69 | Supprimer l’exécution | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 70 | Bilan global CSV | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/csv?table=global |
| 71 | Populations CSV | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/csv?table=populations |
| 72 | Pirogues CSV | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/csv?table=boats |
| 73 | Opérations CSV | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/csv?table=events |
| 74 | Transferts CSV | a | Ouvrir le lien ou télécharger le fichier | S11 — Réduction de la flotte active | /api/v2/guiers-experiments/runs/b96c04eb-5bfb-4916-8570-9980888ecdfb/csv?table=transfers |
| 75 | Notes, hypothèses et annotations (0) | summary | Ouvrir ou replier le panneau | S11 — Réduction de la flotte active |  |
| 76 | Titre | input / text | Saisir le texte | S11 — Réduction de la flotte active |  |
| 77 | Étiquettes | input / text | Saisir le texte | S11 — Réduction de la flotte active |  |
| 78 | Description | textarea | Renseigner le texte | S11 — Réduction de la flotte active |  |
| 79 | Hypothèse | textarea | Renseigner le texte | S11 — Réduction de la flotte active |  |
| 80 | Enregistrer les métadonnées | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 81 | Nature | select | Choisir une option | S11 — Réduction de la flotte active | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 82 | Sujet | select | Choisir une option | S11 — Réduction de la flotte active | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 83 | Jour simulé | input / number | Saisir une valeur numérique | S11 — Réduction de la flotte active |  |
| 84 | Secteur | input / text | Saisir le texte | S11 — Réduction de la flotte active |  |
| 85 | Privée | input / checkbox | Cocher ou décocher | S11 — Réduction de la flotte active |  |
| 86 | Texte de l’annotation | textarea | Renseigner le texte | S11 — Réduction de la flotte active |  |
| 87 | Ajouter l’annotation | button | Lancer l’action indiquée | S11 — Réduction de la flotte active |  |
| 88 | Provenance, limites et empreintes | summary | Ouvrir ou replier le panneau | S11 — Réduction de la flotte active |  |
| 89 | Lire | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 90 | Date simulée | input / range | Déplacer le curseur | Lecteur de résultats archivés |  |
| 91 | Plein écran | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 92 | Variable de la carte | select | Choisir une option | Lecteur de résultats archivés | Densité (kg/km²) · Biomasse (kg) |
| 93 | Population | select | Choisir une option | Lecteur de résultats archivés | Choisir · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 94 | Rechercher une pirogue | input / search | Rechercher | Lecteur de résultats archivés |  |
| 95 | Pirogue | select | Choisir une option | Lecteur de résultats archivés | Choisir · P001 · P002 · P003 · P004 · P005 · P006 · P007 · P008 · P009 |

### S12 — Redistribution des activités

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer S12 — Redistribution des activités | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | S12 — Redistribution des activités | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer S11 — Réduction de la flotte active | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | S11 — Réduction de la flotte active | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer S10 — Concentration de la pêche | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | S10 — Concentration de la pêche | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer S13 — 100 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | S13 — 100 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer S13 — 50 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 46 | S13 — 50 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 47 | Comparer S13 — 25 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 48 | S13 — 25 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 49 | Comparer S13 — 10 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 50 | S13 — 10 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 51 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 52 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 53 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 54 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 55 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 56 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 57 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 58 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 59 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 60 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 61 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 62 | Comparaison des expériences | button | Lancer l’action indiquée | Catalogue |  |
| 63 | Exporter sans annotations privées | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/export |
| 64 | Exporter avec les annotations privées | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/export?private=1 |
| 65 | Configuration | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/settings |
| 66 | Résumé d’expérience | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/summary |
| 67 | Vérifier l’intégrité | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 68 | Rejouer à l’identique | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 69 | Rejouer avec la version courante | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 70 | Dupliquer la configuration | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 71 | Supprimer l’exécution | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 72 | Bilan global CSV | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/csv?table=global |
| 73 | Populations CSV | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/csv?table=populations |
| 74 | Pirogues CSV | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/csv?table=boats |
| 75 | Opérations CSV | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/csv?table=events |
| 76 | Transferts CSV | a | Ouvrir le lien ou télécharger le fichier | S12 — Redistribution des activités | /api/v2/guiers-experiments/runs/88bc09c6-cf2e-4634-b3d5-526c29f148e8/csv?table=transfers |
| 77 | Notes, hypothèses et annotations (0) | summary | Ouvrir ou replier le panneau | S12 — Redistribution des activités |  |
| 78 | Titre | input / text | Saisir le texte | S12 — Redistribution des activités |  |
| 79 | Étiquettes | input / text | Saisir le texte | S12 — Redistribution des activités |  |
| 80 | Description | textarea | Renseigner le texte | S12 — Redistribution des activités |  |
| 81 | Hypothèse | textarea | Renseigner le texte | S12 — Redistribution des activités |  |
| 82 | Enregistrer les métadonnées | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 83 | Nature | select | Choisir une option | S12 — Redistribution des activités | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 84 | Sujet | select | Choisir une option | S12 — Redistribution des activités | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 85 | Jour simulé | input / number | Saisir une valeur numérique | S12 — Redistribution des activités |  |
| 86 | Secteur | input / text | Saisir le texte | S12 — Redistribution des activités |  |
| 87 | Privée | input / checkbox | Cocher ou décocher | S12 — Redistribution des activités |  |
| 88 | Texte de l’annotation | textarea | Renseigner le texte | S12 — Redistribution des activités |  |
| 89 | Ajouter l’annotation | button | Lancer l’action indiquée | S12 — Redistribution des activités |  |
| 90 | Provenance, limites et empreintes | summary | Ouvrir ou replier le panneau | S12 — Redistribution des activités |  |
| 91 | Lire | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 92 | Date simulée | input / range | Déplacer le curseur | Lecteur de résultats archivés |  |
| 93 | Plein écran | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 94 | Variable de la carte | select | Choisir une option | Lecteur de résultats archivés | Densité (kg/km²) · Biomasse (kg) |
| 95 | Population | select | Choisir une option | Lecteur de résultats archivés | Choisir · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 96 | Rechercher une pirogue | input / search | Rechercher | Lecteur de résultats archivés |  |
| 97 | Pirogue | select | Choisir une option | Lecteur de résultats archivés | Choisir · P001 · P002 · P003 · P004 · P005 · P006 · P007 · P008 · P009 |

### S13 — Comparer les efforts

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer S13 — 100 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | S13 — 100 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer S13 — 50 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | S13 — 50 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer S13 — 25 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | S13 — 25 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer S13 — 10 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | S13 — 10 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer S11 — Réduction de la flotte active | input / checkbox | Cocher ou décocher | Catalogue |  |
| 46 | S11 — Réduction de la flotte active | button | Lancer l’action indiquée | Catalogue |  |
| 47 | Comparer S10 — Concentration de la pêche | input / checkbox | Cocher ou décocher | Catalogue |  |
| 48 | S10 — Concentration de la pêche | button | Lancer l’action indiquée | Catalogue |  |
| 49 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 50 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 51 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 52 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 53 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 54 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 55 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 56 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 57 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 58 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 59 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 60 | Exporter sans annotations privées | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/export |
| 61 | Exporter avec les annotations privées | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/export?private=1 |
| 62 | Configuration | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/settings |
| 63 | Résumé d’expérience | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/summary |
| 64 | Vérifier l’intégrité | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 65 | Rejouer à l’identique | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 66 | Rejouer avec la version courante | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 67 | Dupliquer la configuration | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 68 | Supprimer l’exécution | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 69 | Bilan global CSV | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/csv?table=global |
| 70 | Populations CSV | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/csv?table=populations |
| 71 | Pirogues CSV | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/csv?table=boats |
| 72 | Opérations CSV | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/csv?table=events |
| 73 | Transferts CSV | a | Ouvrir le lien ou télécharger le fichier | S13 — 100 pirogues | /api/v2/guiers-experiments/runs/31504fe7-72c0-41f7-9519-9bad203fd929/csv?table=transfers |
| 74 | Notes, hypothèses et annotations (0) | summary | Ouvrir ou replier le panneau | S13 — 100 pirogues |  |
| 75 | Titre | input / text | Saisir le texte | S13 — 100 pirogues |  |
| 76 | Étiquettes | input / text | Saisir le texte | S13 — 100 pirogues |  |
| 77 | Description | textarea | Renseigner le texte | S13 — 100 pirogues |  |
| 78 | Hypothèse | textarea | Renseigner le texte | S13 — 100 pirogues |  |
| 79 | Enregistrer les métadonnées | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 80 | Nature | select | Choisir une option | S13 — 100 pirogues | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 81 | Sujet | select | Choisir une option | S13 — 100 pirogues | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 82 | Jour simulé | input / number | Saisir une valeur numérique | S13 — 100 pirogues |  |
| 83 | Secteur | input / text | Saisir le texte | S13 — 100 pirogues |  |
| 84 | Privée | input / checkbox | Cocher ou décocher | S13 — 100 pirogues |  |
| 85 | Texte de l’annotation | textarea | Renseigner le texte | S13 — 100 pirogues |  |
| 86 | Ajouter l’annotation | button | Lancer l’action indiquée | S13 — 100 pirogues |  |
| 87 | Provenance, limites et empreintes | summary | Ouvrir ou replier le panneau | S13 — 100 pirogues |  |
| 88 | Lire | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 89 | Date simulée | input / range | Déplacer le curseur | Lecteur de résultats archivés |  |
| 90 | Plein écran | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 91 | Variable de la carte | select | Choisir une option | Lecteur de résultats archivés | Densité (kg/km²) · Biomasse (kg) |
| 92 | Population | select | Choisir une option | Lecteur de résultats archivés | Choisir · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 93 | Rechercher une pirogue | input / search | Rechercher | Lecteur de résultats archivés |  |
| 94 | Pirogue | select | Choisir une option | Lecteur de résultats archivés | Choisir · P001 · P002 · P003 · P004 · P005 · P006 · P007 · P008 · P009 |

### S14 — Comparer les immersions

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=051b564f-f860-4007-bf70-9a00383ae6ef |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 56 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 57 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 58 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 59 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 60 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 62 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 66 | Jour de lecture de la campagne    08/01/2026 00:00:00 | input / range | Déplacer le curseur | Résultats de la campagne |  |
| 67 | Captures par pirogue et par propriétaire | summary | Ouvrir ou replier le panneau | Résultats de la campagne |  |
| 68 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 69 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 70 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 71 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 74 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 75 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 76 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 77 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 78 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 79 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 80 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 81 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 83 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 84 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 85 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 86 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 87 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 88 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 89 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 90 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 91 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 92 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 93 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 94 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 95 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 96 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 97 | Revenir au début | button | Lancer l’action indiquée | Lecture écologique |  |
| 98 | Date précédente | button | Lancer l’action indiquée | Lecture écologique | Désactivé à cette étape.  |
| 99 | Lecture | button | Lancer l’action indiquée | Lecture écologique |  |
| 100 | Date suivante | button | Lancer l’action indiquée | Lecture écologique |  |
| 101 | Arrêt | button | Lancer l’action indiquée | Lecture écologique |  |
| 102 | Aller à la fin | button | Lancer l’action indiquée | Lecture écologique |  |
| 103 | Recommencer | button | Lancer l’action indiquée | Lecture écologique |  |
| 104 | Vitesse de lecture | select | Choisir une option | Lecture écologique | ×0,25 · 1 s réelle = 1,2 h simulées · ×0,5 · 1 s réelle = 2,4 h simulées · ×1 · 1 s réelle = 4,8 h simulées · ×2 · 1 s réelle = 9,6 h simulées · ×5 · 1 s réelle = 1 j simulés |
| 105 | Temps simulé | input / range | Déplacer le curseur | Lecture écologique |  |
| 106 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Lecture écologique |  |
| 107 | Aperçu de l’état initial | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 109 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 111 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 112 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 113 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 114 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 115 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 116 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 117 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 118 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 119 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 120 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 121 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 122 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 123 | Aperçu de la prochaine configuration | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 124 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 125 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 126 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 127 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 128 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 129 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 130 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 131 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 132 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 133 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 134 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 135 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 136 | Pirogue de pêche | select | Choisir une option | Fiche de pirogue de pêche | P001 |
| 137 | Récupérations de la pirogue | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 138 | 4.296704200621028 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 139 | Sorties et filets associés | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 140 | Pose · Jour 1 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 141 | Retrait · Jour 5 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 142 | N001 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 143 | Filet à inspecter | select | Choisir une option | Fiche de filet | N001 |
| 144 | Inventaire et récupérations du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 145 | 4.296704200621028 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 146 | Détails scientifiques du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 147 | C0134 | button | Lancer l’action indiquée | Fiche de filet |  |
| 148 | C0133 | button | Lancer l’action indiquée | Fiche de filet |  |
| 149 | C0105 | button | Lancer l’action indiquée | Fiche de filet |  |
| 150 | Pose · Jour 1 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 151 | Retrait · Jour 5 · 7 h 07 | button | Lancer l’action indiquée | Fiche de filet |  |
| 152 | Provenance du dernier calcul | summary | Ouvrir ou replier le panneau | Page |  |

### S15 — Comparer les longueurs de filet

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=d6e02a44-5640-401a-9c81-0bfd9edcdd60 |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 56 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 57 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 58 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 59 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 60 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 62 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 66 | Jour de lecture de la campagne    08/01/2026 00:00:00 | input / range | Déplacer le curseur | Résultats de la campagne |  |
| 67 | Captures par pirogue et par propriétaire | summary | Ouvrir ou replier le panneau | Résultats de la campagne |  |
| 68 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 69 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 70 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 71 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 74 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 75 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 76 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 77 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 78 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 79 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 80 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 81 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 83 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 84 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 85 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 86 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 87 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 88 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 89 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 90 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 91 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 92 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 93 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 94 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 95 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 96 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 97 | Revenir au début | button | Lancer l’action indiquée | Lecture écologique |  |
| 98 | Date précédente | button | Lancer l’action indiquée | Lecture écologique | Désactivé à cette étape.  |
| 99 | Lecture | button | Lancer l’action indiquée | Lecture écologique |  |
| 100 | Date suivante | button | Lancer l’action indiquée | Lecture écologique |  |
| 101 | Arrêt | button | Lancer l’action indiquée | Lecture écologique |  |
| 102 | Aller à la fin | button | Lancer l’action indiquée | Lecture écologique |  |
| 103 | Recommencer | button | Lancer l’action indiquée | Lecture écologique |  |
| 104 | Vitesse de lecture | select | Choisir une option | Lecture écologique | ×0,25 · 1 s réelle = 1,2 h simulées · ×0,5 · 1 s réelle = 2,4 h simulées · ×1 · 1 s réelle = 4,8 h simulées · ×2 · 1 s réelle = 9,6 h simulées · ×5 · 1 s réelle = 1 j simulés |
| 105 | Temps simulé | input / range | Déplacer le curseur | Lecture écologique |  |
| 106 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Lecture écologique |  |
| 107 | Aperçu de l’état initial | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 109 | Flux de biomasse | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 111 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 112 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 113 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 114 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 115 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 116 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 117 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 118 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 119 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 120 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 121 | Gestion des réserves | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 122 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 123 | Aperçu de la prochaine configuration | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 124 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 125 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 126 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 127 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 128 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 129 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 130 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 131 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 132 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 133 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 134 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 135 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 136 | Pirogue de pêche | select | Choisir une option | Fiche de pirogue de pêche | P001 |
| 137 | Récupérations de la pirogue | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 138 | 1.0266290814614898 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 139 | 1.5266290814614898 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 140 | Sorties et filets associés | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 141 | Pose · Jour 1 · 6 h 00 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 142 | Relève · Jour 2 · 0 h 38 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 143 | Retrait · Jour 2 · 12 h 38 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 144 | N001 | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 145 | Filet à inspecter | select | Choisir une option | Fiche de filet | N001 |
| 146 | Inventaire et récupérations du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 147 | 1.0266290814614898 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 148 | 1.5266290814614898 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 149 | Détails scientifiques du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 150 | C0317 | button | Lancer l’action indiquée | Fiche de filet |  |
| 151 | C0293 | button | Lancer l’action indiquée | Fiche de filet |  |
| 152 | Pose · Jour 1 · 12 h 38 | button | Lancer l’action indiquée | Fiche de filet |  |
| 153 | Relève · Jour 2 · 0 h 38 | button | Lancer l’action indiquée | Fiche de filet |  |
| 154 | Retrait · Jour 2 · 12 h 38 | button | Lancer l’action indiquée | Fiche de filet |  |
| 155 | Provenance du dernier calcul | summary | Ouvrir ou replier le panneau | Page |  |

### S16 — Créer une réserve stricte

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 51 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 52 | Exporter le programme | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 53 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 54 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 55 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 56 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 57 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 58 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 59 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 60 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 61 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 62 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 63 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 64 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 65 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 66 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 67 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 68 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 69 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 70 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 71 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 72 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 73 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 74 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 75 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 76 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 77 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 78 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 79 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 80 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 81 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 82 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 83 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 84 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 85 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 86 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 87 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 88 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 89 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 90 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 91 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 92 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 93 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 94 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 95 | Gestion des réserves · 1 | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 96 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 97 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 98 | Réserve configurée | select | Choisir une option | Restitution cartographique écologique | Choisir · S16 · fermeture de démonstration |
| 99 | Modifier | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 100 | Supprimer | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 101 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 102 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 103 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 104 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 105 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 106 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 107 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 108 | Distribution historique H · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 109 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 110 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 111 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 112 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 113 | Provenance géographique | summary | Ouvrir ou replier le panneau | Couverture théorique du Typha |  |
| 114 | S16 · fermeture de démonstration · Active | button | Lancer l’action indiquée | Inspection des réserves |  |
| 115 | Provenance et statut | summary | Ouvrir ou replier le panneau | Inspection des réserves |  |

### S18 — Comparer les pressions résiduelles

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=001e04ca-5f23-49ac-8009-ba3033f75f38 |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Comparer les pressions de pêche | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 56 | Comparer et archiver les variantes | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 57 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 58 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 59 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 60 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 62 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 66 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 67 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 68 | Exporter les indicateurs comparés | button | Lancer l’action indiquée | Comparaison des pressions de pêche |  |
| 69 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 70 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 71 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 74 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 75 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 76 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 77 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 78 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 79 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 80 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 81 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 83 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 84 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 85 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 86 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 87 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 88 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 89 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 90 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 91 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 92 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 93 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 94 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 95 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 96 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 97 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 98 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 99 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 100 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 101 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 102 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 103 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 104 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 105 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 106 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 107 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 108 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 109 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Gestion des réserves · 1 | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 111 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 112 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 113 | Réserve configurée | select | Choisir une option | Restitution cartographique écologique | Choisir · S18 · fermeture de démonstration |
| 114 | Modifier | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 115 | Supprimer | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 116 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 117 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 118 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 119 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 120 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 121 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 122 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 123 | Distribution historique H · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 124 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 125 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 126 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 127 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 128 | Provenance et statut | summary | Ouvrir ou replier le panneau | Inspection des réserves |  |

### S19 — Fermer tout le lac

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Fermer la configuration écologique | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Campagne de pêche personnalisée | summary | Ouvrir ou replier le panneau | Page |  |
| 12 | Nom de la campagne | input / text | Saisir le texte | Page |  |
| 13 | Identifiant de campagne | input / text | Saisir le texte | Page |  |
| 14 | Provenance | input / text | Saisir le texte | Page |  |
| 15 | Date de référence du calendrier (UTC) | input / date | Renseigner la date | Page |  |
| 16 | Horizon de la campagne (j) | input / number | Saisir une valeur numérique | Page |  |
| 17 | Appliquer les réserves de l’atelier | button | Lancer l’action indiquée | Page |  |
| 18 | Stratégie spatiale | fieldset | Accéder au groupe de paramètres | Stratégie spatiale |  |
| 19 | Choix des destinations | select | Choisir une option | Stratégie spatiale | Destination fixe · Destination manuelle · Tirage reproductible · Répartition équilibrée · Répartition personnalisée |
| 20 | Géométrie commune | select | Choisir une option | Stratégie spatiale | G1 · Secteur central · 2 km · G2 · Secteur nord · 2 km · G3 · Secteur nord · 1 km |
| 21 | Génération collective | input / radio | Activer ce mode | Page |  |
| 22 | Configuration individuelle | input / radio | Activer ce mode | Page |  |
| 23 | Modèle collectif | fieldset | Accéder au groupe de paramètres | Modèle collectif |  |
| 24 | Nombre de pirogues | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 25 | Pirogues actives | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 26 | Nombre de pêcheurs | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 27 | Affectation des propriétaires | select | Choisir une option | Modèle collectif | Alternance · Par groupes |
| 28 | Départs répartis entre les ports | select | Choisir une option | Modèle collectif | X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 29 | Port de retour commun | select | Choisir une option | Modèle collectif | Même port que le départ · X1 · Point expérimental 1 · X2 · Point expérimental 2 · X3 · Point expérimental 3 · X4 · Point expérimental 4 |
| 30 | Vitesse de navigation (km/h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 31 | Filets physiques par pirogue | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 32 | Longueur du filet (km) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 33 | Maille descriptive (mm) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 34 | Fréquence | select | Choisir une option | Modèle collectif | Nombre fixe · enchaînement dès le retour · Intervalle régulier · Calendrier explicite · Après retour et repos |
| 35 | Cycles par pirogue active | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 36 | Premier départ (h depuis la date de référence) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 37 | Intervalle entre départs (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 38 | Immersion (h) | input / number | Saisir une valeur numérique | Modèle collectif |  |
| 39 | Relèves (h après pose, séparées par ;) | input / text | Saisir le texte | Modèle collectif |  |
| 40 | Rester sur le site jusqu’au retrait | input / checkbox | Cocher ou décocher | Modèle collectif |  |
| 41 | Générer la flotte | button | Lancer l’action indiquée | Modèle collectif |  |
| 42 | Rechercher une pirogue | input / search | Rechercher | Page |  |
| 43 | Sélectionner les pirogues affichées | button | Lancer l’action indiquée | Page |  |
| 44 | Appliquer le modèle de cycles à la sélection (0) | button | Lancer l’action indiquée | Page | Désactivé à cette étape.  |
| 45 | Sélectionner P001 | input / checkbox | Cocher ou décocher | Page |  |
| 46 | P001 | button | Lancer l’action indiquée | Page |  |
| 47 | Valider et afficher l’aperçu | button | Lancer l’action indiquée | Page |  |
| 48 | Lancer la campagne | button | Lancer l’action indiquée | Page |  |
| 49 | Sauvegarder le brouillon | button | Lancer l’action indiquée | Page |  |
| 50 | Exécuter et archiver | button | Lancer l’action indiquée | Page |  |
| 51 | Ouvrir en simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1&token=be5215c2-0c44-4018-8e79-98ac6e924506 |
| 52 | Exporter la configuration | button | Lancer l’action indiquée | Page |  |
| 53 | Exporter le programme | button | Lancer l’action indiquée | Page |  |
| 54 | Importer une campagne | input / file | Sélectionner un fichier local | Page |  |
| 55 | Comparer les pressions de pêche | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 56 | Comparer et archiver les variantes | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 57 | Limiter le calendrier et la carte à  P001 | input / checkbox | Cocher ou décocher | Aperçu du programme de campagne |  |
| 58 | Rechercher un équipement | input / search | Rechercher | Aperçu du programme de campagne |  |
| 59 | Plein écran · Carte de la campagne | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 60 | Agrandir le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 61 | Réduire le fond géographique | button | Lancer l’action indiquée | Aperçu du programme de campagne | Désactivé à cette étape.  |
| 62 | Recentrer le lac | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 63 | Déplacer vers le nord | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 64 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 65 | Déplacer vers l’est | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 66 | Déplacer vers le sud | button | Lancer l’action indiquée | Aperçu du programme de campagne |  |
| 67 | Empreintes et ressources | summary | Ouvrir ou replier le panneau | Aperçu du programme de campagne |  |
| 68 | Exporter les indicateurs comparés | button | Lancer l’action indiquée | Comparaison des pressions de pêche |  |
| 69 | Paramètres écologiques et temporels | summary | Ouvrir ou replier le panneau | Page |  |
| 70 | Mécanismes actifs | fieldset | Accéder au groupe de paramètres | Mécanismes actifs |  |
| 71 | Croissance biologique | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 72 | Diffusion | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 73 | Pêcherie | input / checkbox | Cocher ou décocher | Mécanismes actifs |  |
| 74 | État initial | fieldset | Accéder au groupe de paramètres | État initial |  |
| 75 | Profil écologique | select | Choisir une option | État initial | Référence historique H · Hypothèses documentaires Viablab · Paramètres personnalisés |
| 76 | Biomasse initiale totale | input / number | Saisir une valeur numérique | État initial |  |
| 77 | Unité de biomasse | select | Choisir une option | État initial | kg · tonnes |
| 78 | Distribution spatiale | select | Choisir une option | État initial | Distribution historique H · Densité uniforme · Concentration au nord · Concentration au centre · Concentration au sud · Répartition aléatoire reproductible · Poids définis manuellement |
| 79 | Paramètres biologiques | fieldset | Accéder au groupe de paramètres | Paramètres biologiques |  |
| 80 | Mode de capacité | select | Choisir une option | Paramètres biologiques | Surfacique (kg/km²) · Totale (kg) |
| 81 | Capacité de charge (kg/km²) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 82 | Taux de croissance | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 83 | Unité de croissance | select | Choisir une option | Paramètres biologiques | j⁻¹ · an⁻¹ |
| 84 | Seuil indicatif facultatif (kg) | input / number | Saisir une valeur numérique | Paramètres biologiques |  |
| 85 | Paramètres de diffusion | fieldset | Accéder au groupe de paramètres | Paramètres de diffusion |  |
| 86 | Facteur de diffusion | input / number | Saisir une valeur numérique | Paramètres de diffusion |  |
| 87 | Paramètres halieutiques | fieldset | Accéder au groupe de paramètres | Paramètres halieutiques |  |
| 88 | Capturabilité β (km/j) | input / number | Saisir une valeur numérique | Paramètres halieutiques |  |
| 89 | Programme de pêche | select | Choisir une option | Paramètres halieutiques | Pose, relève et retrait · S0 · Concentration · S1 · Réduction · S2 · Redistribution |
| 90 | Paramètres temporels | fieldset | Accéder au groupe de paramètres | Paramètres temporels |  |
| 91 | Horizon écologique (jours) | input / number | Saisir une valeur numérique | Paramètres temporels |  |
| 92 | Pas d’observation écologique (jours) | select | Choisir une option | Paramètres temporels | 0.1 · 0.25 · 0.5 · 1 |
| 93 | Intervalle de consultation | select | Choisir une option | Paramètres temporels | Toutes les observations · 1 jour · 2 jours |
| 94 | Simuler l’écologie | button | Lancer l’action indiquée | Page |  |
| 95 | Revenir aux paramètres historiques | button | Lancer l’action indiquée | Page |  |
| 96 | Mode atelier | button | Lancer l’action indiquée | Page |  |
| 97 | Plein écran · Carte écologique | button | Lancer l’action indiquée | Page |  |
| 98 | Variable affichée | select | Choisir une option | Restitution cartographique écologique | Densité · Biomasse |
| 99 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 100 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 101 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 102 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 103 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 104 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 105 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 106 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 107 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 108 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 109 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 110 | Gestion des réserves · 1 | summary | Ouvrir ou replier le panneau | Restitution cartographique écologique |  |
| 111 | Réserves | input / checkbox | Cocher ou décocher | Restitution cartographique écologique |  |
| 112 | Créer une réserve | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 113 | Réserve configurée | select | Choisir une option | Restitution cartographique écologique | Choisir · S19 · fermeture de démonstration |
| 114 | Modifier | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 115 | Supprimer | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 116 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 117 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique écologique | Désactivé à cette étape.  |
| 118 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 119 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 120 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 121 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 122 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique écologique |  |
| 123 | Distribution historique H · empreinte SHA-256 | summary | Ouvrir ou replier le panneau | Page |  |
| 124 | Population aquatique | select | Choisir une option | Page | Choisir une population · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 125 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 126 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 127 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 128 | Provenance et statut | summary | Ouvrir ou replier le panneau | Inspection des réserves |  |

### S20 — Suspendre le moteur pour discuter

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 8 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 10 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 11 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir · Guiers · 1 pirogues · Terminée et archivée · fe43ba79 |
| 12 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives |  |
| 13 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 14 | Exporter le journal et les observations | button | Lancer l’action indiquée | Initialisation et archives |  |
| 15 | Instantané disponible | select | Choisir une option | Instantanés | Choisir |
| 16 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 17 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 18 | Séquence de branchement | input / number | Saisir une valeur numérique | Commandes du moteur |  |
| 19 | Créer une variante par rejeu | button | Lancer l’action indiquée | Commandes du moteur |  |
| 20 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 21 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 22 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 23 | Densité issue du stock | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 24 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 25 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 26 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 27 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 29 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 30 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 31 | Observations scientifiques | summary | Ouvrir ou replier le panneau | Carte et lecture scientifique |  |
| 32 | Comparer avec | select | Choisir une option | Trajectoires comparées | Choisir une archive |
| 33 | Lire #12 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 34 | Lire #11 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 35 | Lire #10 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 36 | Lire #9 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 37 | Lire #8 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 38 | Lire #7 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 39 | Lire #6 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 40 | Lire #5 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 41 | Lire #4 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 42 | Lire #3 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 43 | Lire #2 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 44 | Lire #1 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 45 | Configuration et intégrité | summary | Ouvrir ou replier le panneau | Chronologie et décisions |  |

### S21 — Modifier une règle en cours de simulation

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 8 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 10 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 11 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir · Guiers · 10 pirogues · Terminée et archivée · 9e5c1a00 · Guiers · 1 pirogues · Annulée · cca7a442 · Guiers · 1 pirogues · reprise native · Terminée et archivée · 628cfb6d · Guiers · 1 pirogues · Processus perdu · a090c6b7 · Guiers · 1 pirogues · Terminée et archivée · db7ca3ff · Guiers · 2 pirogues · Annulée · ca1ad86a · Guiers · 1 pirogues · Annulée · c4f613c0 · Guiers · 1 pirogues · Terminée et archivée · fe43ba79 |
| 12 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives |  |
| 13 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 14 | Exporter le journal et les observations | button | Lancer l’action indiquée | Initialisation et archives |  |
| 15 | Instantané disponible | select | Choisir une option | Instantanés | Choisir · Guiers · 1 pirogues · J 0,75 · 05ae9b03 · Guiers · 1 pirogues · J 0,75 · 029e4546 |
| 16 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 17 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 18 | Séquence de branchement | input / number | Saisir une valeur numérique | Commandes du moteur |  |
| 19 | Créer une variante par rejeu | button | Lancer l’action indiquée | Commandes du moteur |  |
| 20 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 21 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 22 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 23 | Densité issue du stock | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 24 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 25 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 26 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 27 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 29 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 30 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 31 | Observations scientifiques | summary | Ouvrir ou replier le panneau | Carte et lecture scientifique |  |
| 32 | Comparer avec | select | Choisir une option | Trajectoires comparées | Choisir une archive · Guiers · 1 pirogues · cca7a442 · Guiers · 1 pirogues · reprise native · 628cfb6d · Guiers · 1 pirogues · a090c6b7 · Guiers · 1 pirogues · db7ca3ff · Guiers · 2 pirogues · ca1ad86a · Guiers · 1 pirogues · c4f613c0 · Guiers · 1 pirogues · fe43ba79 |
| 33 | Lire #16 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 34 | Lire #15 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 35 | Lire #14 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 36 | Lire #13 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 37 | Lire #12 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 38 | Lire #11 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 39 | Lire #10 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 40 | Lire #9 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 41 | Lire #8 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 42 | Lire #7 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 43 | Lire #6 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 44 | Lire #5 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 45 | Lire #4 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 46 | Lire #3 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 47 | Lire #2 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 48 | Lire #1 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 49 | Configuration et intégrité | summary | Ouvrir ou replier le panneau | Chronologie et décisions |  |

### S22 — Modifier les activités futures

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 8 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 10 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 11 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir · Guiers · 10 pirogues · Terminée et archivée · 847a051f · Guiers · 1 pirogues · variante native · Terminée et archivée · 35186148 · Guiers · 1 pirogues · variante native · Terminée et archivée · 5cfc7026 · Guiers · 1 pirogues · variante native · Terminée et archivée · c6bc73e8 · Guiers · 1 pirogues · Processus perdu · 6f36ee07 · Guiers · 10 pirogues · Annulée · 6c6796a2 · Guiers · 10 pirogues · Terminée et archivée · 9e5c1a00 · Guiers · 1 pirogues · Annulée · cca7a442 · Guiers · 1 pirogues · reprise native · Terminée et archivée · 628cfb6d |
| 12 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives |  |
| 13 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 14 | Exporter le journal et les observations | button | Lancer l’action indiquée | Initialisation et archives |  |
| 15 | Instantané disponible | select | Choisir une option | Instantanés | Choisir · Guiers · 1 pirogues · J 0,75 · 11c20c3a · Guiers · 1 pirogues · J 0,75 · 05ae9b03 · Guiers · 1 pirogues · J 0,75 · 029e4546 |
| 16 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 17 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 18 | Séquence de branchement | input / number | Saisir une valeur numérique | Commandes du moteur |  |
| 19 | Créer une variante par rejeu | button | Lancer l’action indiquée | Commandes du moteur |  |
| 20 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 21 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 22 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 23 | Densité issue du stock | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 24 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 25 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 26 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 27 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 29 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 30 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 31 | Observations scientifiques | summary | Ouvrir ou replier le panneau | Carte et lecture scientifique |  |
| 32 | Comparer avec | select | Choisir une option | Trajectoires comparées | Choisir une archive · Guiers · 1 pirogues · variante native · 35186148 · Guiers · 1 pirogues · variante native · 5cfc7026 · Guiers · 1 pirogues · variante native · c6bc73e8 · Guiers · 1 pirogues · 6f36ee07 · Guiers · 10 pirogues · 6c6796a2 · Guiers · 10 pirogues · 9e5c1a00 · Guiers · 1 pirogues · cca7a442 · Guiers · 1 pirogues · reprise native · 628cfb6d · Guiers · 1 pirogues · a090c6b7 |
| 33 | Lire #13 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 34 | Lire #12 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 35 | Lire #11 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 36 | Lire #10 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 37 | Lire #9 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 38 | Lire #8 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 39 | Lire #7 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 40 | Lire #6 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 41 | Lire #5 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 42 | Lire #4 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 43 | Lire #3 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 44 | Lire #2 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 45 | Lire #1 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 46 | Configuration et intégrité | summary | Ouvrir ou replier le panneau | Chronologie et décisions |  |

### S23 — Prolonger la simulation

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 8 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 10 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 11 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir · Guiers · 1 pirogues · Terminée et archivée · db7ca3ff · Guiers · 2 pirogues · Annulée · ca1ad86a · Guiers · 1 pirogues · Annulée · c4f613c0 · Guiers · 1 pirogues · Terminée et archivée · fe43ba79 |
| 12 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives |  |
| 13 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 14 | Exporter le journal et les observations | button | Lancer l’action indiquée | Initialisation et archives |  |
| 15 | Instantané disponible | select | Choisir une option | Instantanés | Choisir |
| 16 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 17 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés | Désactivé à cette étape.  |
| 18 | Séquence de branchement | input / number | Saisir une valeur numérique | Commandes du moteur |  |
| 19 | Créer une variante par rejeu | button | Lancer l’action indiquée | Commandes du moteur |  |
| 20 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 21 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 22 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 23 | Densité issue du stock | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 24 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 25 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 26 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 27 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 29 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 30 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 31 | Observations scientifiques | summary | Ouvrir ou replier le panneau | Carte et lecture scientifique |  |
| 32 | Comparer avec | select | Choisir une option | Trajectoires comparées | Choisir une archive · Guiers · 2 pirogues · ca1ad86a · Guiers · 1 pirogues · c4f613c0 · Guiers · 1 pirogues · fe43ba79 |
| 33 | Lire #73 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 34 | Lire #72 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 35 | Lire #71 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 36 | Lire #70 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 37 | Lire #69 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 38 | Lire #68 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 39 | Lire #67 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 40 | Lire #66 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 41 | Lire #65 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 42 | Lire #64 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 43 | Lire #63 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 44 | Lire #62 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 45 | Lire #61 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 46 | Lire #60 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 47 | Lire #59 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 48 | Lire #58 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 49 | Lire #57 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 50 | Lire #56 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 51 | Lire #55 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 52 | Lire #54 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 53 | Lire #53 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 54 | Lire #52 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 55 | Lire #51 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 56 | Lire #50 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 57 | Lire #49 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 58 | Lire #48 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 59 | Lire #47 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 60 | Lire #46 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 61 | Lire #45 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 62 | Lire #44 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 63 | Lire #43 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 64 | Lire #42 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 65 | Lire #41 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 66 | Lire #40 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 67 | Lire #39 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 68 | Lire #38 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 69 | Lire #37 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 70 | Lire #36 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 71 | Lire #35 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 72 | Lire #34 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 73 | Lire #33 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 74 | Lire #32 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 75 | Lire #31 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 76 | Lire #30 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 77 | Lire #29 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 78 | Lire #28 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 79 | Lire #27 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 80 | Lire #26 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 81 | Lire #25 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 82 | Lire #24 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 83 | Lire #23 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 84 | Lire #22 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 85 | Lire #21 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 86 | Lire #20 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 87 | Lire #19 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 88 | Lire #18 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 89 | Lire #17 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 90 | Lire #16 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 91 | Lire #15 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 92 | Lire #14 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 93 | Lire #13 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 94 | Lire #12 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 95 | Lire #11 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 96 | Lire #10 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 97 | Lire #9 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 98 | Lire #8 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 99 | Lire #7 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 100 | Lire #6 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 101 | Lire #5 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 102 | Lire #4 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 103 | Lire #3 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 104 | Lire #2 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 105 | Lire #1 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 106 | Configuration et intégrité | summary | Ouvrir ou replier le panneau | Chronologie et décisions |  |

### S24 — Revenir à un instantané

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 8 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 10 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 11 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir · Guiers · 1 pirogues · reprise native · Terminée et archivée · 628cfb6d · Guiers · 1 pirogues · Processus perdu · a090c6b7 · Guiers · 1 pirogues · Terminée et archivée · db7ca3ff · Guiers · 2 pirogues · Annulée · ca1ad86a · Guiers · 1 pirogues · Annulée · c4f613c0 · Guiers · 1 pirogues · Terminée et archivée · fe43ba79 |
| 12 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives |  |
| 13 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 14 | Exporter le journal et les observations | button | Lancer l’action indiquée | Initialisation et archives |  |
| 15 | Instantané disponible | select | Choisir une option | Instantanés | Choisir · Guiers · 1 pirogues · J 0,75 · 029e4546 |
| 16 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés |  |
| 17 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés |  |
| 18 | Identité et intégrité de l’instantané | summary | Ouvrir ou replier le panneau | Instantanés |  |
| 19 | Guiers · 1 pirogues | a | Ouvrir le lien ou télécharger le fichier | Instantanés | /guiers-natif?interactive=1&session=a090c6b7-4b82-4267-85e4-0b6c87212c13 |
| 20 | Séquence de branchement | input / number | Saisir une valeur numérique | Commandes du moteur |  |
| 21 | Créer une variante par rejeu | button | Lancer l’action indiquée | Commandes du moteur |  |
| 22 | Ouvrir la trajectoire parente | a | Ouvrir le lien ou télécharger le fichier | Commandes du moteur | /guiers-natif?interactive=1&session=a090c6b7-4b82-4267-85e4-0b6c87212c13 |
| 23 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 24 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 25 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 26 | Densité issue du stock | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 27 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 29 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 30 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 31 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 32 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 33 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 34 | Observations scientifiques | summary | Ouvrir ou replier le panneau | Carte et lecture scientifique |  |
| 35 | Comparer avec | select | Choisir une option | Trajectoires comparées | Choisir une archive · Guiers · 1 pirogues · a090c6b7 · Guiers · 1 pirogues · db7ca3ff · Guiers · 2 pirogues · ca1ad86a · Guiers · 1 pirogues · c4f613c0 · Guiers · 1 pirogues · fe43ba79 |
| 36 | Lire #8 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 37 | Lire #7 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 38 | Lire #6 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 39 | Lire #5 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 40 | Lire #4 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 41 | Lire #3 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 42 | Lire #2 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 43 | Lire #1 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 44 | Configuration et intégrité | summary | Ouvrir ou replier le panneau | Chronologie et décisions |  |

### S25 — Comparer des décisions depuis le même état

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 7 | Pirogues de démonstration | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 8 | Horizon initial (j) | input / number | Saisir une valeur numérique | Initialisation et archives |  |
| 9 | Jusqu’à arrêt manuel | input / checkbox | Cocher ou décocher | Initialisation et archives |  |
| 10 | Initialiser | button | Lancer l’action indiquée | Initialisation et archives |  |
| 11 | Session ou archive | select | Choisir une option | Initialisation et archives | Choisir · Guiers · 1 pirogues · variante native · Terminée et archivée · 35186148 · Guiers · 1 pirogues · variante native · Terminée et archivée · 5cfc7026 · Guiers · 1 pirogues · variante native · Terminée et archivée · c6bc73e8 · Guiers · 1 pirogues · Processus perdu · 6f36ee07 · Guiers · 10 pirogues · Annulée · 6c6796a2 · Guiers · 10 pirogues · Terminée et archivée · 9e5c1a00 · Guiers · 1 pirogues · Annulée · cca7a442 · Guiers · 1 pirogues · reprise native · Terminée et archivée · 628cfb6d · Guiers · 1 pirogues · Processus perdu · a090c6b7 |
| 12 | Ouvrir | button | Lancer l’action indiquée | Initialisation et archives |  |
| 13 | Importer une archive | input / file | Sélectionner un fichier local | Initialisation et archives |  |
| 14 | Exporter le journal et les observations | button | Lancer l’action indiquée | Initialisation et archives |  |
| 15 | Instantané disponible | select | Choisir une option | Instantanés | Choisir · Guiers · 1 pirogues · J 0,75 · 11c20c3a · Guiers · 1 pirogues · J 0,75 · 05ae9b03 · Guiers · 1 pirogues · J 0,75 · 029e4546 |
| 16 | Restaurer un instantané | button | Lancer l’action indiquée | Instantanés |  |
| 17 | Créer une variante depuis cet instantané | button | Lancer l’action indiquée | Instantanés |  |
| 18 | Identité et intégrité de l’instantané | summary | Ouvrir ou replier le panneau | Instantanés |  |
| 19 | Guiers · 1 pirogues | a | Ouvrir le lien ou télécharger le fichier | Instantanés | /guiers-natif?interactive=1&session=6f36ee07-4cd6-496d-9e3a-b42f3b037cb4 |
| 20 | Séquence de branchement | input / number | Saisir une valeur numérique | Commandes du moteur |  |
| 21 | Créer une variante par rejeu | button | Lancer l’action indiquée | Commandes du moteur |  |
| 22 | Ouvrir la trajectoire parente | a | Ouvrir le lien ou télécharger le fichier | Commandes du moteur | /guiers-natif?interactive=1&session=6f36ee07-4cd6-496d-9e3a-b42f3b037cb4 |
| 23 | Plein écran · Carte interactive | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 24 | Ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 25 | Noms des ports | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 26 | Densité issue du stock | input / checkbox | Cocher ou décocher | Carte et lecture scientifique |  |
| 27 | Agrandir le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 28 | Réduire le fond géographique | button | Lancer l’action indiquée | Carte et lecture scientifique | Désactivé à cette étape.  |
| 29 | Recentrer le lac | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 30 | Déplacer vers le nord | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 31 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 32 | Déplacer vers l’est | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 33 | Déplacer vers le sud | button | Lancer l’action indiquée | Carte et lecture scientifique |  |
| 34 | Observations scientifiques | summary | Ouvrir ou replier le panneau | Carte et lecture scientifique |  |
| 35 | Comparer avec | select | Choisir une option | Trajectoires comparées | Choisir une archive · Guiers · 1 pirogues · variante native · 5cfc7026 · Guiers · 1 pirogues · variante native · c6bc73e8 · Guiers · 1 pirogues · 6f36ee07 · Guiers · 10 pirogues · 6c6796a2 · Guiers · 10 pirogues · 9e5c1a00 · Guiers · 1 pirogues · cca7a442 · Guiers · 1 pirogues · reprise native · 628cfb6d · Guiers · 1 pirogues · a090c6b7 · Guiers · 1 pirogues · db7ca3ff |
| 36 | Lire #14 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 37 | Lire #13 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 38 | Lire #12 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 39 | Lire #11 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 40 | Lire #10 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 41 | Lire #9 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 42 | Lire #8 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 43 | Lire #7 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 44 | Lire #6 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 45 | Lire #5 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 46 | Lire #4 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 47 | Lire #3 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 48 | Lire #2 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 49 | Lire #1 | button | Lancer l’action indiquée | Chronologie et décisions |  |
| 50 | Configuration et intégrité | summary | Ouvrir ou replier le panneau | Chronologie et décisions |  |

### S27 — Consulter une grande expérience archivée

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer S12 — Redistribution des activités | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | S12 — Redistribution des activités | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer S11 — Réduction de la flotte active | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | S11 — Réduction de la flotte active | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer S10 — Concentration de la pêche | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | S10 — Concentration de la pêche | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer S13 — 100 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | S13 — 100 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer S13 — 50 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 46 | S13 — 50 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 47 | Comparer S13 — 25 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 48 | S13 — 25 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 49 | Comparer S13 — 10 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 50 | S13 — 10 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 51 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 52 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 53 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 54 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 55 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 56 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 57 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 58 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 59 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 60 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 61 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 62 | Comparaison des expériences | button | Lancer l’action indiquée | Catalogue |  |
| 63 | Exporter sans annotations privées | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/export |
| 64 | Exporter avec les annotations privées | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/export?private=1 |
| 65 | Configuration | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/settings |
| 66 | Résumé d’expérience | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/summary |
| 67 | Vérifier l’intégrité | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 68 | Rejouer à l’identique | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 69 | Rejouer avec la version courante | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 70 | Dupliquer la configuration | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 71 | Supprimer l’exécution | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 72 | Bilan global CSV | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/csv?table=global |
| 73 | Populations CSV | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/csv?table=populations |
| 74 | Pirogues CSV | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/csv?table=boats |
| 75 | Opérations CSV | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/csv?table=events |
| 76 | Transferts CSV | a | Ouvrir le lien ou télécharger le fichier | 11F · 1000 pirogues, trois cycles, navettes et relèves | /api/v2/guiers-experiments/runs/7e62dbab-e436-4805-a1f3-fbd66e15d6ff/csv?table=transfers |
| 77 | Notes, hypothèses et annotations (0) | summary | Ouvrir ou replier le panneau | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 78 | Titre | input / text | Saisir le texte | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 79 | Étiquettes | input / text | Saisir le texte | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 80 | Description | textarea | Renseigner le texte | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 81 | Hypothèse | textarea | Renseigner le texte | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 82 | Enregistrer les métadonnées | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 83 | Nature | select | Choisir une option | 11F · 1000 pirogues, trois cycles, navettes et relèves | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 84 | Sujet | select | Choisir une option | 11F · 1000 pirogues, trois cycles, navettes et relèves | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 85 | Jour simulé | input / number | Saisir une valeur numérique | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 86 | Secteur | input / text | Saisir le texte | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 87 | Privée | input / checkbox | Cocher ou décocher | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 88 | Texte de l’annotation | textarea | Renseigner le texte | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 89 | Ajouter l’annotation | button | Lancer l’action indiquée | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 90 | Provenance, limites et empreintes | summary | Ouvrir ou replier le panneau | 11F · 1000 pirogues, trois cycles, navettes et relèves |  |
| 91 | Lire | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 92 | Date simulée | input / range | Déplacer le curseur | Lecteur de résultats archivés |  |
| 93 | Plein écran | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 94 | Variable de la carte | select | Choisir une option | Lecteur de résultats archivés | Densité (kg/km²) · Biomasse (kg) |
| 95 | Population | select | Choisir une option | Lecteur de résultats archivés | Choisir · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 96 | Rechercher une pirogue | input / search | Rechercher | Lecteur de résultats archivés |  |
| 97 | Pirogue | select | Choisir une option | Lecteur de résultats archivés | Choisir · P999 |
| 98 | Filet | select | Choisir une option | Lecteur de résultats archivés | Tous · N2998 · N2999 · N3000 |
| 99 | Dates de navigation et émissions du moteur | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 100 | N2998-O1 · deploy · j 0,25 → 0,405680669 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 101 | N2998-O2 · haul · j 0,75 → 0,905680669 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 102 | N2998-O3 · remove · j 1,25 → 1,40568067 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 103 | N2999-O1 · deploy · j 1,40568067 → 1,56136134 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 104 | N2999-O2 · haul · j 1,90568067 → 2,06136134 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 105 | N2999-O3 · remove · j 2,40568067 → 2,56136134 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 106 | N3000-O1 · deploy · j 2,56136134 → 2,71704201 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 107 | N3000-O2 · haul · j 3,06136134 → 3,21704201 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |
| 108 | N3000-O3 · remove · j 3,56136134 → 3,71704201 | summary | Ouvrir ou replier le panneau | Lecteur de résultats archivés |  |

### S28 — Enregistrer des propositions

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 46 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 47 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |

### S29 — Sauvegarder et partager

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Atelier du lac de Guiers | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?pression=1 |
| 6 | Simulation interactive et archives des interventions | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Session courante | select | Choisir une option | Sessions d’atelier | Aucune · Atelier Mbane — Démonstrations |
| 8 | Sauvegarder automatiquement les campagnes | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 9 | Configurer une campagne | a | Ouvrir le lien ou télécharger le fichier | Sessions d’atelier | /guiers-natif?pression=1 |
| 10 | Notes, hypothèses et annotations (6) | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 11 | Titre | input / text | Saisir le texte | Sessions d’atelier |  |
| 12 | Étiquettes | input / text | Saisir le texte | Sessions d’atelier |  |
| 13 | Description | textarea | Renseigner le texte | Sessions d’atelier |  |
| 14 | Hypothèse | textarea | Renseigner le texte | Sessions d’atelier |  |
| 15 | Enregistrer les métadonnées | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 16 | Retirer cette annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 17 | Nature | select | Choisir une option | Sessions d’atelier | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 18 | Sujet | select | Choisir une option | Sessions d’atelier | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 19 | Jour simulé | input / number | Saisir une valeur numérique | Sessions d’atelier |  |
| 20 | Secteur | input / text | Saisir le texte | Sessions d’atelier |  |
| 21 | Privée | input / checkbox | Cocher ou décocher | Sessions d’atelier |  |
| 22 | Texte de l’annotation | textarea | Renseigner le texte | Sessions d’atelier |  |
| 23 | Ajouter l’annotation | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 24 | Créer une session | summary | Ouvrir ou replier le panneau | Sessions d’atelier |  |
| 25 | Titre de la session | input / text | Saisir le texte | Sessions d’atelier |  |
| 26 | Date | input / date | Renseigner la date | Sessions d’atelier |  |
| 27 | Lieu | input / text | Saisir le texte | Sessions d’atelier |  |
| 28 | Objectif | input / text | Saisir le texte | Sessions d’atelier |  |
| 29 | Titre par défaut | input / text | Saisir le texte | Sessions d’atelier |  |
| 30 | Créer la session | button | Lancer l’action indiquée | Sessions d’atelier |  |
| 31 | Rechercher | input / search | Rechercher | Catalogue |  |
| 32 | Filtrer par session | select | Choisir une option | Catalogue | Toutes · Atelier Mbane — Démonstrations |
| 33 | Statut | select | Choisir une option | Catalogue | Tous · Préparée · En cours · Terminée · Échouée · Annulée |
| 34 | Tri | select | Choisir une option | Catalogue | Plus récents · Plus anciens |
| 35 | Actualiser | button | Lancer l’action indiquée | Catalogue |  |
| 36 | Importer une archive | input / file | Sélectionner un fichier local | Catalogue |  |
| 37 | Comparer S12 — Redistribution des activités | input / checkbox | Cocher ou décocher | Catalogue |  |
| 38 | S12 — Redistribution des activités | button | Lancer l’action indiquée | Catalogue |  |
| 39 | Comparer S11 — Réduction de la flotte active | input / checkbox | Cocher ou décocher | Catalogue |  |
| 40 | S11 — Réduction de la flotte active | button | Lancer l’action indiquée | Catalogue |  |
| 41 | Comparer S10 — Concentration de la pêche | input / checkbox | Cocher ou décocher | Catalogue |  |
| 42 | S10 — Concentration de la pêche | button | Lancer l’action indiquée | Catalogue |  |
| 43 | Comparer S13 — 100 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 44 | S13 — 100 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 45 | Comparer S13 — 50 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 46 | S13 — 50 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 47 | Comparer S13 — 25 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 48 | S13 — 25 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 49 | Comparer S13 — 10 pirogues | input / checkbox | Cocher ou décocher | Catalogue |  |
| 50 | S13 — 10 pirogues | button | Lancer l’action indiquée | Catalogue |  |
| 51 | Comparer S29 — Démonstration de renommage · ancien essai S10 en navettes | input / checkbox | Cocher ou décocher | Catalogue |  |
| 52 | S29 — Démonstration de renommage · ancien essai S10 en navettes | button | Lancer l’action indiquée | Catalogue |  |
| 53 | Comparer 11H.1 · H-250 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 54 | 11H.1 · H-250 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 55 | Comparer 11H · H-100 · 100 pirogues · 3 cycles | input / checkbox | Cocher ou décocher | Catalogue |  |
| 56 | 11H · H-100 · 100 pirogues · 3 cycles | button | Lancer l’action indiquée | Catalogue |  |
| 57 | Comparer 11F · 306 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 58 | 11F · 306 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 59 | Comparer 11F · 1000 pirogues, trois cycles, navettes et relèves | input / checkbox | Cocher ou décocher | Catalogue |  |
| 60 | 11F · 1000 pirogues, trois cycles, navettes et relèves | button | Lancer l’action indiquée | Catalogue |  |
| 61 | Comparer la sélection (0) | button | Lancer l’action indiquée | Catalogue | Désactivé à cette étape.  |
| 62 | Scénarios enregistrés | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 63 | S10 — Concentration de la pêche · copie | button | Lancer l’action indiquée | Catalogue |  |
| 64 | Comparaisons enregistrées | summary | Ouvrir ou replier le panneau | Catalogue |  |
| 65 | Comparaison des expériences | button | Lancer l’action indiquée | Catalogue |  |
| 66 | Exporter sans annotations privées | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/export |
| 67 | Exporter avec les annotations privées | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/export?private=1 |
| 68 | Configuration | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/settings |
| 69 | Résumé d’expérience | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/summary |
| 70 | Vérifier l’intégrité | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 71 | Rejouer à l’identique | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 72 | Rejouer avec la version courante | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 73 | Dupliquer la configuration | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 74 | Supprimer l’exécution | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 75 | Bilan global CSV | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/csv?table=global |
| 76 | Populations CSV | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/csv?table=populations |
| 77 | Pirogues CSV | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/csv?table=boats |
| 78 | Opérations CSV | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/csv?table=events |
| 79 | Transferts CSV | a | Ouvrir le lien ou télécharger le fichier | S29 — Démonstration de renommage · ancien essai S10 en navettes | /api/v2/guiers-experiments/runs/391bd5fe-e918-4b17-92a2-25b8894c858a/csv?table=transfers |
| 80 | Notes, hypothèses et annotations (0) | summary | Ouvrir ou replier le panneau | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 81 | Titre | input / text | Saisir le texte | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 82 | Étiquettes | input / text | Saisir le texte | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 83 | Description | textarea | Renseigner le texte | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 84 | Hypothèse | textarea | Renseigner le texte | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 85 | Enregistrer les métadonnées | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 86 | Nature | select | Choisir une option | S29 — Démonstration de renommage · ancien essai S10 en navettes | Parole rapportée · Observation du chercheur · Interprétation scientifique |
| 87 | Sujet | select | Choisir une option | S29 — Démonstration de renommage · ancien essai S10 en navettes | Question · Hypothèse · Proposition · Raison invoquée · Observation du résultat · Désaccord · Décision · Question ouverte |
| 88 | Jour simulé | input / number | Saisir une valeur numérique | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 89 | Secteur | input / text | Saisir le texte | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 90 | Privée | input / checkbox | Cocher ou décocher | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 91 | Texte de l’annotation | textarea | Renseigner le texte | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 92 | Ajouter l’annotation | button | Lancer l’action indiquée | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 93 | Provenance, limites et empreintes | summary | Ouvrir ou replier le panneau | S29 — Démonstration de renommage · ancien essai S10 en navettes |  |
| 94 | Lire | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 95 | Date simulée | input / range | Déplacer le curseur | Lecteur de résultats archivés |  |
| 96 | Plein écran | button | Lancer l’action indiquée | Lecteur de résultats archivés |  |
| 97 | Variable de la carte | select | Choisir une option | Lecteur de résultats archivés | Densité (kg/km²) · Biomasse (kg) |
| 98 | Population | select | Choisir une option | Lecteur de résultats archivés | Choisir · C0000 · C0001 · C0002 · C0003 · C0004 · C0005 · C0006 · C0007 · C0008 |
| 99 | Rechercher une pirogue | input / search | Rechercher | Lecteur de résultats archivés |  |
| 100 | Pirogue | select | Choisir une option | Lecteur de résultats archivés | Choisir · P001 · P002 · P003 · P004 · P005 · P006 · P007 · P008 · P009 |

### S30 — Stratégies individuelles

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page |  |
| 8 | Revenir au parcours historique | button | Lancer l’action indiquée | Page |  |
| 9 | Expériences avec renouvellement des poissons | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Pêcheur | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 12 | Scientifique | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 13 | Expérience | fieldset | Accéder au groupe de paramètres | Expérience |  |
| 14 | Profil | select | Choisir une option | Expérience | Pêche programmée · Départ selon l’argent disponible · Choix de la zone · Apprentissage · Anticipation · Les poissons se déplacent · Représentation persistante · Deux pêcheurs · Changement de représentation |
| 15 | Variante | select | Choisir une option | Expérience | P2 · M1 et M2, départs décalés |
| 16 | Consulter la campagne collective archivée | a | Ouvrir le lien ou télécharger le fichier | Expérience | /guiers-atelier-archives/carte-10c.html |
| 17 | Afficher le résultat historique 10C | button | Lancer l’action indiquée | Expérience |  |
| 18 | Conditions économiques | summary | Ouvrir ou replier le panneau | Expérience |  |
| 19 | Pêcheur 1 | fieldset | Accéder au groupe de paramètres | Pêcheur 1 |  |
| 20 | Argent avant le départ (FCFA) | input / number | Saisir une valeur numérique | Pêcheur 1 |  |
| 21 | Prix du poisson (FCFA/kg) | input / number | Saisir une valeur numérique | Pêcheur 1 |  |
| 22 | Prix du carburant (FCFA/L) | input / number | Saisir une valeur numérique | Pêcheur 1 |  |
| 23 | Autres dépenses par départ (FCFA) | input / number | Saisir une valeur numérique | Pêcheur 1 |  |
| 24 | Part des poissons vendue (%) | input / number | Saisir une valeur numérique | Pêcheur 1 |  |
| 25 | Calcul du carburant | select | Choisir une option | Pêcheur 1 | Par distance · Par durée |
| 26 | Consommation ( L/km ) | input / number | Saisir une valeur numérique | Pêcheur 1 |  |
| 27 | Pêcheur 2 | fieldset | Accéder au groupe de paramètres | Pêcheur 2 |  |
| 28 | Argent avant le départ (FCFA) | input / number | Saisir une valeur numérique | Pêcheur 2 |  |
| 29 | Prix du poisson (FCFA/kg) | input / number | Saisir une valeur numérique | Pêcheur 2 |  |
| 30 | Prix du carburant (FCFA/L) | input / number | Saisir une valeur numérique | Pêcheur 2 |  |
| 31 | Autres dépenses par départ (FCFA) | input / number | Saisir une valeur numérique | Pêcheur 2 |  |
| 32 | Part des poissons vendue (%) | input / number | Saisir une valeur numérique | Pêcheur 2 |  |
| 33 | Calcul du carburant | select | Choisir une option | Pêcheur 2 | Par distance · Par durée |
| 34 | Consommation ( L/km ) | input / number | Saisir une valeur numérique | Pêcheur 2 |  |
| 35 | Lancer la simulation | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 36 | Exporter la configuration | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 37 | Recharger un paquet 10F | input / file | Sélectionner un fichier local | Atelier pêche et décisions |  |
| 38 | Cartes autonomes des expériences historiques | summary | Ouvrir ou replier le panneau | Atelier pêche et décisions |  |
| 39 | Choix de la zone · 9B-2 | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-9b-2.html |
| 40 | Apprentissage · 9B-3 | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-9b-3.html |
| 41 | Simulation anticipative · 9B-4 | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-9b-4.html |
| 42 | Anticipation M0–M1 · 10A | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-10a.html |
| 43 | Redistribution · 10B | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-10b.html |
| 44 | Persistance · 10B-P | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-10b-p.html |
| 45 | Deux pêcheurs · 10C | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-10c.html |
| 46 | Changement de représentation · 10D | a | Ouvrir le lien ou télécharger le fichier | Atelier pêche et décisions | /guiers-atelier-archives/carte-10d.html |
| 47 | Plein écran · Carte de l’atelier | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 48 | Vue projection | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 49 | Revenir au début | button | Lancer l’action indiquée | Lecteur de l’atelier |  |
| 50 | Date précédente | button | Lancer l’action indiquée | Lecteur de l’atelier | Désactivé à cette étape.  |
| 51 | Lire | button | Lancer l’action indiquée | Lecteur de l’atelier |  |
| 52 | Date suivante | button | Lancer l’action indiquée | Lecteur de l’atelier |  |
| 53 | Arrêt | button | Lancer l’action indiquée | Lecteur de l’atelier |  |
| 54 | Aller à la fin | button | Lancer l’action indiquée | Lecteur de l’atelier |  |
| 55 | Recommencer | button | Lancer l’action indiquée | Lecteur de l’atelier |  |
| 56 | Vitesse de lecture | select | Choisir une option | Lecteur de l’atelier | ×0,25 · 1 s réelle = 6 h simulées · ×0,5 · 1 s réelle = 12 h simulées · ×1 · 1 s réelle = 1 j simulés · ×2 · 1 s réelle = 2 j simulés · ×5 · 1 s réelle = 5 j simulés |
| 57 | Intervalle de consultation | select | Choisir une option | Lecteur de l’atelier | Toutes les observations · 1 j · 2 j · 5 j · 7 j · 10 j · 30 j |
| 58 | Temps simulé | input / range | Déplacer le curseur | Lecteur de l’atelier |  |
| 59 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Lecteur de l’atelier |  |
| 60 | Flux de poissons | input / checkbox | Cocher ou décocher | Atelier pêche et décisions |  |
| 61 | Ports | input / checkbox | Cocher ou décocher | Atelier pêche et décisions |  |
| 62 | Noms des ports | input / checkbox | Cocher ou décocher | Atelier pêche et décisions |  |
| 63 | Agrandir le fond géographique | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 64 | Réduire le fond géographique | button | Lancer l’action indiquée | Atelier pêche et décisions | Désactivé à cette étape.  |
| 65 | Recentrer le lac | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 66 | Déplacer vers le nord | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 67 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 68 | Déplacer vers l’est | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 69 | Déplacer vers le sud | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 70 | Exporter configuration et résultat | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 71 | Conserver comme référence | button | Lancer l’action indiquée | Atelier pêche et décisions |  |
| 72 | Fiche du pêcheur | select | Choisir une option | Atelier pêche et décisions | Pêcheur 1 · Pêcheur 2 |
| 73 | Voir à cette date | button | Lancer l’action indiquée | Page |  |

### S31 — Économie de la pêche

| Élément | Intitulé exact | Type | Action | Emplacement | Conditions d’utilisation |
| --- | --- | --- | --- | --- | --- |
| 1 | Niveau 1 — Atelier actuel | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 2 | Niveau 2 — Lac de Guiers | button | Lancer l’action indiquée | Niveaux de l’atelier |  |
| 3 | Graphe | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /graphe |
| 4 | Carte de diffusion | a | Ouvrir le lien ou télécharger le fichier | Niveaux de l’atelier | /guiers-natif |
| 5 | Bibliothèque des expériences | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif/experiences |
| 6 | Simulation interactive | a | Ouvrir le lien ou télécharger le fichier | Page | /guiers-natif?interactive=1 |
| 7 | Configuration écologique du lac | button | Lancer l’action indiquée | Page |  |
| 8 | Atelier pêche et décisions | button | Lancer l’action indiquée | Page |  |
| 9 | Revenir au parcours historique | button | Lancer l’action indiquée | Page |  |
| 10 | Économie de la pêche | button | Lancer l’action indiquée | Page |  |
| 11 | Plein écran · Espace des expériences | button | Lancer l’action indiquée | Page |  |
| 12 | Pêcheur | button | Lancer l’action indiquée | Page |  |
| 13 | Scientifique | button | Lancer l’action indiquée | Page |  |
| 14 | Expérience archivée | select | Choisir une option | Page | Une pirogue et un filet · sortie courte · Sortie courte avec réserve de pêche · Sortie courte avec réserve de pêche et de navigation · S0 — Concentration · S1 — Réduction · S2 — Redistribution · Croissance et diffusion · Une pirogue et un filet · Fermeture et réouverture · Une pirogue · trois cycles |
| 15 | Comparer S0, S1 et S2 | button | Lancer l’action indiquée | Page |  |
| 16 | Comparer ER0, ER2 et ER3 | button | Lancer l’action indiquée | Page |  |
| 17 | Fermer la comparaison | button | Lancer l’action indiquée | Page |  |
| 18 | Comparer avec et sans renouvellement | summary | Ouvrir ou replier le panneau | Page |  |
| 19 | Importer une expérience préparée | summary | Ouvrir ou replier le panneau | Page |  |
| 20 | Paquet local au format JSON | input / file | Sélectionner un fichier local | Page |  |
| 21 | Modifier les prix, l’argent disponible et les dépenses | summary | Ouvrir ou replier le panneau | Économie de la pêche |  |
| 22 | Prix du poisson  ·  FCFA/kg | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 23 | Prix du carburant  ·  FCFA/L | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 24 | Consommation par km  ·  L/km | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 25 | Consommation par heure  ·  L/h | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 26 | Autres dépenses par sortie  ·  FCFA/sortie | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 27 | Argent disponible au départ par pirogue  ·  FCFA | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 28 | Part des poissons vendue (0 à 1)  ·  fraction | input / number | Saisir une valeur numérique | Économie de la pêche |  |
| 29 | Consommation du moteur | select | Choisir une option | Économie de la pêche | Selon les kilomètres · Selon les heures de navigation · Pirogue non motorisée |
| 30 | Appliquer les hypothèses | button | Lancer l’action indiquée | Économie de la pêche |  |
| 31 | Exporter les paramètres (JSON) | button | Lancer l’action indiquée | Économie de la pêche |  |
| 32 | Importer des paramètres | input / file | Sélectionner un fichier local | Économie de la pêche |  |
| 33 | Reprendre les hypothèses illustratives | button | Lancer l’action indiquée | Économie de la pêche |  |
| 34 | Afficher les résultats | select | Choisir une option | Comparaison économique | Pour la flotte · Par pirogue configurée · Par pirogue active |
| 35 | S0 — Concentration | button | Lancer l’action indiquée | Comparaison des expériences |  |
| 36 | S1 — Réduction | button | Lancer l’action indiquée | Comparaison des expériences |  |
| 37 | S2 — Redistribution | button | Lancer l’action indiquée | Comparaison des expériences |  |
| 38 | Plein écran · Carte | button | Lancer l’action indiquée | Page |  |
| 39 | Revenir au début | button | Lancer l’action indiquée | Commandes de lecture |  |
| 40 | Date précédente | button | Lancer l’action indiquée | Commandes de lecture | Désactivé à cette étape.  |
| 41 | Lecture | button | Lancer l’action indiquée | Commandes de lecture |  |
| 42 | Date suivante | button | Lancer l’action indiquée | Commandes de lecture |  |
| 43 | Arrêt | button | Lancer l’action indiquée | Commandes de lecture |  |
| 44 | Aller à la fin | button | Lancer l’action indiquée | Commandes de lecture |  |
| 45 | Recommencer | button | Lancer l’action indiquée | Commandes de lecture |  |
| 46 | Vitesse de lecture | select | Choisir une option | Commandes de lecture | ×0,2 · 1 s réelle = 1 j simulés · ×0,25 · 1 s réelle = 1,25 j simulés · ×0,5 · 1 s réelle = 2,5 j simulés · ×1 · 1 s réelle = 5 j simulés · ×2 · 1 s réelle = 10 j simulés · ×4 · 1 s réelle = 20 j simulés · ×5 · 1 s réelle = 25 j simulés · ×10 · 1 s réelle = 50 j simulés |
| 47 | Temps simulé | input / range | Déplacer le curseur | Commandes de lecture |  |
| 48 | Raccourcis clavier | summary | Ouvrir ou replier le panneau | Commandes de lecture |  |
| 49 | Couche cartographique | select | Choisir une option | Restitution cartographique | Densité · Biomasse libre · Effort de pêche · Captures cumulées · Production biologique nette cumulée |
| 50 | Filets actifs | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 51 | Pirogues et trajets | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 52 | Flux diffusifs | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 53 | Villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 54 | Noms des villages | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 55 | Zones de Typha | input / checkbox | Cocher ou décocher | Référentiel SIG complémentaire |  |
| 56 | Provenance de la végétation | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 57 | Provenance géographique | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 58 | Revenir aux couches de présentation par défaut | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 59 | Importer les couches locales | summary | Ouvrir ou replier le panneau | Référentiel SIG complémentaire |  |
| 60 | Paquet SIG pour le référentiel H | input / file | Sélectionner un fichier local | Référentiel SIG complémentaire |  |
| 61 | Retirer le paquet de la session | button | Lancer l’action indiquée | Référentiel SIG complémentaire |  |
| 62 | Ports | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 63 | Noms des ports | input / checkbox | Cocher ou décocher | Restitution cartographique |  |
| 64 | Agrandir le fond géographique | button | Lancer l’action indiquée | Restitution cartographique |  |
| 65 | Réduire le fond géographique | button | Lancer l’action indiquée | Restitution cartographique | Désactivé à cette étape.  |
| 66 | Recentrer le lac | button | Lancer l’action indiquée | Restitution cartographique |  |
| 67 | Déplacer vers le nord | button | Lancer l’action indiquée | Restitution cartographique |  |
| 68 | Déplacer vers l’ouest | button | Lancer l’action indiquée | Restitution cartographique |  |
| 69 | Déplacer vers l’est | button | Lancer l’action indiquée | Restitution cartographique |  |
| 70 | Déplacer vers le sud | button | Lancer l’action indiquée | Restitution cartographique |  |
| 71 | Rechercher un village | input / search | Rechercher | Inspection des couches géographiques |  |
| 72 | Village | select | Choisir une option | Inspection des couches géographiques | Choisir un village · Ganket Balla · 011 · Guidick · 009 · Keur Momar Sarr · 012 · Keur Samba Dia · 008 · Mbane · 004 · Nder · 003 · Ndiakhaye · 005 · Ngnith · 007 · Saneinte · 006 |
| 73 | Polygone de Typha | select | Choisir une option | Inspection des couches géographiques | Choisir un polygone · Zone 001 · Zone 002 · Zone 003 |
| 74 | Pirogue de pêche | select | Choisir une option | Fiche de pirogue de pêche | Pirogue 1 · Pirogue 2 · Pirogue 3 · Pirogue 4 · Pirogue 5 · Pirogue 6 · Pirogue 7 · Pirogue 8 · Pirogue 9 · Pirogue 10 |
| 75 | Récupérations de la pirogue | summary | Ouvrir ou replier le panneau | Fiche de pirogue de pêche |  |
| 76 | 1.3278403343683816 j | button | Lancer l’action indiquée | Fiche de pirogue de pêche |  |
| 77 | Filet à inspecter | select | Choisir une option | Fiche de filet | Filet 1 · Filet 2 · Filet 3 · Filet 4 · Filet 5 · Filet 6 · Filet 7 · Filet 8 · Filet 9 · Filet 10 |
| 78 | Inventaire et récupérations du filet | summary | Ouvrir ou replier le panneau | Fiche de filet |  |
| 79 | 1.3278403343683816 j | button | Lancer l’action indiquée | Fiche de filet |  |
| 80 | Opérations et fermetures | summary | Ouvrir ou replier le panneau | Page |  |
| 81 | Pose · J0,32784033436838184 | button | Lancer l’action indiquée | Page |  |
| 82 | Retrait · J1,3278403343683816 | button | Lancer l’action indiquée | Page |  |
| 83 | Courbes de l’expérience | summary | Ouvrir ou replier le panneau | Page |  |
| 84 | Exporter l’expérience (JSON) | button | Lancer l’action indiquée | Page |  |

## Commandes clavier et conditions de déclenchement

| Emplacement | Commande | Effet |
| --- | --- | --- |
| Carte focalisée | Flèches, +, −, Home ou « Recentrer le lac » | Déplacer, zoomer ou recentrer selon le parcours. |
| Plein écran | Échap ou « Quitter le plein écran · Carte » | Revenir à la page et retrouver les commandes. |
| Carte de placement | Flèches et Entrée, Échap | Déplacer puis valider, ou interrompre la saisie. |
| Bouton focalisé | Entrée | Activer la commande. |
| Lecteur d’archive focalisé | Flèches gauche/droite et Espace | Avancer ou reculer d’une observation, suspendre ou reprendre la lecture. |
| « Date simulée » | Home / End | Atteindre le début ou la dernière date. |
| « Lancer la campagne » ou « Exécuter et archiver » | Aperçu valide et configuration courante | Une modification exige « Valider et afficher l’aperçu ». |
| « Examiner les conflits » | Session initialisée et choix d’une action | Affiche le verdict du moteur. |
| « Appliquer la décision » | Validation compatible et justification renseignée | Inscrit l’intervention dans « Chronologie ». |
| « Comparer la sélection » | Au moins deux résultats complets | Enregistre une comparaison dans le catalogue. |

Les diagnostics réellement capturés figurent dans [Résultats des scénarios](RESULTATS_SCENARIOS.md) et le [dépannage](DEPANNAGE_ATELIER.md).
