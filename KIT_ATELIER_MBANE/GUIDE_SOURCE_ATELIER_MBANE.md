# Guide source pour l’atelier participatif de Mbane

Collecte réalisée sous Windows dans Chrome Desktop, principalement à 1920 × 1080. Branche `atelier01`, révision `c3dfe97e` (11H1.1.1) et état de travail préexistant compilé dans une session de service Mbane. Voir le [contrôle de livraison](resultats/controle-livraison.json) pour l’empreinte, les journaux et la disponibilité.

L’atelier précédent occupe 4420 et 4421. Les démonstrations Mbane utilisent le frontend **4430** et l’API **4431**, avec un dossier de données distinct. Ouvrir la [Carte de diffusion](http://127.0.0.1:4430/guiers-natif) et la [Bibliothèque des expériences](http://127.0.0.1:4430/guiers-natif/experiences). Dans « Session courante », choisir « Atelier Mbane — Démonstrations ». Les campagnes préparées s’ouvrent directement par leurs liens.

## Démarrage

Depuis `D:\these\irritator`, lancer `./KIT_ATELIER_MBANE/scripts/atelier-mbane.ps1 -Action Demarrer` si les services sont arrêtés. Le [dépannage](DEPANNAGE_ATELIER.md) détaille les commandes de disponibilité, de vérification, d’arrêt et de redémarrage. Les grandes archives restent dans le stockage de travail local.

## Pages, URL et commandes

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

Voir l’[inventaire des commandes](INVENTAIRE_INTERFACE.md), l’[index des images](INDEX_CAPTURES.md), les [résultats](RESULTATS_SCENARIOS.md) et les [questions participatives](QUESTIONS_ATELIER_MBANE.md).

## Scénarios préparés

### Campagne individualisée avec trois zones

Ouvrir le [configurateur de la session de qualification](http://127.0.0.1:4520/guiers-natif?campagne=1), ou le [parcours avec croissance et pêche](http://127.0.0.1:4520/guiers-natif?pression=1). Les trois secteurs illustratifs servent à l’expérimentation.

1. Dans « Gestion des ports », ajouter le port, choisir un point d’accès et utiliser le bouton de raccordement. Le catalogue rend utilisables les accès validés. Conserver la provenance et le statut réels du point. Dans « Gestion des réserves », choisir les mailles, le calendrier et le régime, puis enregistrer.
2. Dans « Campagne de pêche personnalisée », sélectionner « Flotte individualisée par zones ». Dans « Définir les zones de pêche sur la carte », composer chaque zone par mailles, par placements de filets qualifiés ou en posant les sommets d’un polygone. Nommer et enregistrer les zones.
3. Saisir 10 pirogues actives et choisir les ports de départ. Pour une répartition par effectifs, sélectionner « Quotas pondérés » puis « Pirogues actives ». Saisir 4, 3 et 3 pour les zones préparées. Les plages et poids de tirage des ports sont disponibles dans les paramètres avancés.
4. Générer la flotte et valider l’aperçu. Examiner les itinéraires en pointillés et les filets en brun. Filtrer par zone, cycle, pirogue ou groupe. Si aucun placement ne satisfait les réglages, vérifier la longueur du filet, l’étendue de la zone et le calendrier des réserves.
5. Dans le tableau, choisir P003. Régler son port de départ, son débarquement et son filet. Déplier la carte du programme individuel pour choisir un placement. Verrouiller le programme, puis régénérer la flotte. Vérifier la proposition avant de l’accepter.
6. Lancer la campagne. Dans « Résultats de la campagne », utiliser le curseur de lecture ou les boutons de date. Sélectionner un symbole de pirogue ou de filet par clic ou par Entrée. Le plein écran conserve l’accès aux commandes de carte.
7. Dans le parcours écologique, « Ouvrir en simulation interactive » permet d’avancer jusqu’à une date puis d’intervenir. Pour une redistribution, choisir un cycle futur et un secteur déjà desservi par cette pirogue. Ajouter les modifications au groupe, valider, appliquer et reprendre. La bibliothèque permet aussi de lire l’[expérience archivée](http://127.0.0.1:4520/guiers-natif/experiences?run=2cf8fd2d-90ca-4115-bbb1-e6a4e03ae15c).

La [qualification des campagnes spatiales](../GRAPHE_CAMPAGNES_PECHE_SPATIALES.md) donne les conditions d’utilisation des ports, la portée de la redistribution et les résultats mesurés.

### S01 — Découvrir la carte du lac

#### Question à poser aux pêcheurs

Retrouvez-vous sur cette carte les endroits où vous pêchez habituellement ?

#### Objectif

Repérer des lieux connus et se familiariser avec la carte de projection.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif) · `http://127.0.0.1:4430/guiers-natif`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Carte de diffusion | H historique, villages et zones de Typha cochés |
| Population | C0000 |

#### Étapes de manipulation

1. Depuis l’accueil, cliquer « Carte de diffusion ». Les points X1 à X4 sont des accès expérimentaux des parcours de pêche. Ouvrir S03 pour afficher un port candidat. À l’écran, carte de diffusion, couches et légende. [S01-01-carte-et-legende.png](captures/S01-carte/S01-01-carte-et-legende.png)
2. Donner le focus à la carte, utiliser + et Flèche gauche. Recentrer avec « Recentrer le lac ». À l’écran, carte de diffusion, couches et légende. [S01-01-carte-et-legende.png](captures/S01-carte/S01-01-carte-et-legende.png)
3. Décochez puis cochez « Noms des villages » et « Zones de Typha ». À l’écran, carte de diffusion, couches et légende. [S01-01-carte-et-legende.png](captures/S01-carte/S01-01-carte-et-legende.png)
4. Cliquer « Plein écran · Carte », puis « Quitter le plein écran · Carte ». À l’écran, carte en plein écran Chrome. [S01-04-projection.png](captures/S01-carte/S01-04-projection.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Carte de diffusion, couches et légende · [S01-01-carte-et-legende.png](captures/S01-carte/S01-01-carte-et-legende.png) |
| 2 | Déplacement de la carte au clavier · [S01-02-deplacement.png](captures/S01-carte/S01-02-deplacement.png) |
| 3 | Sélection du village indicatif de Mbane · [S01-03-mbane.png](captures/S01-carte/S01-03-mbane.png) |
| 4 | Carte en plein écran Chrome · [S01-04-projection.png](captures/S01-carte/S01-04-projection.png) |
| 5 | Sélection de C0000 · [S01-05-population.png](captures/S01-carte/S01-05-population.png) |
| 6 | Projection 11B sur écran portable et vidéoprojecteur · [S01-projection-1366x768.png](captures/S01-carte/S01-projection-1366x768.png) |
| 7 | Projection 11B en grande résolution · [S01-projection-2560x1440.png](captures/S01-carte/S01-projection-2560x1440.png) |

#### Résultats réellement obtenus

449 éléments de population affichés. Villages visibles Témèye Toucouleur, Thiago, Nder, Mbane, Ndiakhaye, Saneinte, Ngnith, Keur Samba Dia, Ganket Balla, Keur Momar Sarr.

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

Les villages du paquet local portent des positions indicatives. Un port candidat n’est pas un accès nautique validé. Voir S03 pour la création et l’import.

#### Ce qu’il faut montrer aux pêcheurs

Pertinence des noms, zones humides, emplacement indicatif des villages, ports candidats et accès expérimentaux.

#### Questions à poser après la simulation

- Quel lieu manque sur cette carte ?
- Quels repères utilisez-vous pour expliquer votre trajet ?

#### Sauvegarde

Retrouver la carte à la même URL. Pour un port, utiliser le JSON de S03.

#### Durée pratique

Prévoir 5 min avec discussion. Rejeu automatisé total mesuré 2,453 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S02 — Changer la précision de la carte

#### Question à poser aux pêcheurs

À quelle taille de carte reconnaissez-vous le mieux vos zones ?

#### Objectif

Voir comment la taille des mailles change les détails visibles.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?resolution=H-1000) · `http://127.0.0.1:4430/guiers-natif?resolution=H-1000`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Résolution du modèle écologique | H-1000, H-500, H-250, H-100, H-50 |

#### Étapes de manipulation

1. Dans « Résolution du modèle écologique », sélectionner H-1000, H-500, H-250, H-100 et H-50. Attendre « Lancer la simulation » actif à chaque changement. À l’écran, carte prête · H-1000 · affichage seul. [S02-1000.png](captures/S02-resolutions/S02-1000.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Carte prête · H-1000 · affichage seul · [S02-1000.png](captures/S02-resolutions/S02-1000.png) |
| 2 | Carte prête · H-500 · affichage seul · [S02-500.png](captures/S02-resolutions/S02-500.png) |
| 3 | Carte prête · H-250 · affichage seul · [S02-250.png](captures/S02-resolutions/S02-250.png) |
| 4 | Carte prête · H-100 · affichage seul · [S02-100.png](captures/S02-resolutions/S02-100.png) |
| 5 | Carte prête · H-50 · affichage seul · [S02-50.png](captures/S02-resolutions/S02-50.png) |

#### Résultats réellement obtenus

| Résolution | Carte utilisable | Largeur de page |
| --- | ---: | ---: |
| H-1000 | 0,105 s | 1920 px |
| H-500 | 0,075 s | 1920 px |
| H-250 | 0,247 s | 1920 px |
| H-100 | 0,844 s | 1920 px |
| H-50 | 4,409 s | 1920 px |

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

Temps de mise à disposition de la carte dans Chrome. Aucun calcul à H-50. Privilégier H-1000 ou H-500 en direct pour garder une marge au moment de la projection.

#### Ce qu’il faut montrer aux pêcheurs

Observer les bords du lac et les passages sur les cinq cartes. Choisir une maille adaptée au temps de l’atelier.

#### Questions à poser après la simulation

- À quel endroit la différence se voit-elle le mieux ?
- Quels détails avez-vous besoin de voir pour décider ?

#### Sauvegarde

Revenir à une carte en ouvrant la même URL avec la résolution choisie. Les captures conservent les cinq affichages.

#### Durée pratique

Prévoir 3 min avec discussion. Rejeu automatisé total mesuré 7,264 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S03 — Villages et ports

#### Question à poser aux pêcheurs

Où embarque-t-on, où débarque-t-on et quels noms utilisez-vous ?

#### Objectif

Repérer les villages indicatifs et enregistrer un port candidat de démonstration.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif) · `http://127.0.0.1:4430/guiers-natif`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom du port | Port candidat · démo Mbane |
| Village associé | Mbane |
| Type de port | Débarquement |

#### Étapes de manipulation

1. Déplier « Ports d’embarquement et de débarquement », cliquer « Ajouter un port », placer avec flèches et Entrée, saisir « Nom du port », choisir Mbane et cliquer « Enregistrer le port ». À l’écran, panneau des ports avant ajout. [S03-01-ports.png](captures/S03-villages-ports/S03-01-ports.png)
2. Utiliser « Modifier le port », passer « Type de port » à débarquement et cliquer « Déplacer le port sur la carte » puis « Enregistrer le port ». À l’écran, panneau des ports avant ajout. [S03-01-ports.png](captures/S03-villages-ports/S03-01-ports.png)
3. « Exporter les ports » fournit le JSON. Après rechargement, le candidat réapparaît. À l’écran, panneau des ports avant ajout. [S03-01-ports.png](captures/S03-villages-ports/S03-01-ports.png)
4. Pour une couche de villages préparée hors du formulaire, déplier « Importer les couches locales », sélectionner le « Paquet SIG pour le référentiel H », cliquer « Activer le paquet SIG ». Revenir ensuite aux couches de présentation par défaut. À l’écran, panneau des ports avant ajout. [S03-01-ports.png](captures/S03-villages-ports/S03-01-ports.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau des ports avant ajout · [S03-01-ports.png](captures/S03-villages-ports/S03-01-ports.png) |
| 2 | Position et village associé · [S03-02-configuration.png](captures/S03-villages-ports/S03-02-configuration.png) |
| 3 | Fiche du port candidat modifié · [S03-03-fiche-candidat.png](captures/S03-villages-ports/S03-03-fiche-candidat.png) |
| 4 | Port visible après import dans la démonstration · [S03-04-import.png](captures/S03-villages-ports/S03-04-import.png) |
| 5 | Couche SIG de démonstration activée sur la carte · [S03-05-couche-SIG-importee.png](captures/S03-villages-ports/S03-05-couche-SIG-importee.png) |

#### Résultats réellement obtenus

Port de démonstration exporté dans [S03-ports-demonstration.json](configurations/S03-ports-demonstration.json).

[Mesures et preuves structurées](resultats/derniers-controles.json).

La création d’un village depuis ce panneau et l’export d’un paquet complet de villages ne sont pas proposés. L’import de couches SIG est distinct de l’import JSON des ports. Le port test reste « Candidat » et sans accès nautique associé.

#### Ce qu’il faut montrer aux pêcheurs

Repérer Mbane, puis créer un point de collecte fictif. Exporter le fichier JSON des ports pour transfert.

#### Questions à poser après la simulation

- Quels embarcadères devraient figurer sur la carte ?
- Que faudrait-il relever sur place pour confirmer leur emplacement ?

#### Sauvegarde

« Enregistrer le port » conserve la fiche dans le navigateur. « Exporter les ports » crée un fichier de transfert.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 2,927 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S04 — Répartir les poissons

#### Question à poser aux pêcheurs

Dans quelles parties du lac pensez-vous qu’il y a le plus de poissons ?

#### Objectif

Comparer l’état initial de plusieurs hypothèses spatiales en conservant le même stock total.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif) · `http://127.0.0.1:4430/guiers-natif`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Distribution spatiale | Densité uniforme, Concentration au nord, Poids définis manuellement |
| Biomasse initiale totale | 3 493,759238 kg pour comparer les cartes |
| Population aquatique | C0198 |
| Poids relatif | 5 |
| Biomasse initiale totale | 4 000 kg pour la variation du total |

#### Étapes de manipulation

1. Cliquer « Configuration écologique du lac ». Pour la version nord, sélectionner « Concentration au nord ». Pour la version uniforme, sélectionner « Densité uniforme ». À l’écran, panneau de configuration écologique. [S04-01-etat-initial.png](captures/S04-distributions/S04-01-etat-initial.png)
2. Conserver « Biomasse initiale totale » pour comparer les cartes. Modifier « Distribution spatiale ». À l’écran, panneau de configuration écologique. [S04-01-etat-initial.png](captures/S04-distributions/S04-01-etat-initial.png)
3. En mode manuel, « Modifier les poids sur la carte », choisir C0198 via « Population aquatique », « Appliquer le poids », puis « Valider les poids et répartir la biomasse ». À l’écran, panneau de configuration écologique. [S04-01-etat-initial.png](captures/S04-distributions/S04-01-etat-initial.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de configuration écologique · [S04-01-etat-initial.png](captures/S04-distributions/S04-01-etat-initial.png) |
| 2 | Distribution historique H · [S04-distribution-historical.png](captures/S04-distributions/S04-distribution-historical.png) |
| 3 | Densité uniforme · [S04-distribution-uniform.png](captures/S04-distributions/S04-distribution-uniform.png) |
| 4 | Concentration au nord · [S04-distribution-north.png](captures/S04-distributions/S04-distribution-north.png) |
| 5 | Concentration au centre · [S04-distribution-center.png](captures/S04-distributions/S04-distribution-center.png) |
| 6 | Concentration au sud · [S04-distribution-south.png](captures/S04-distributions/S04-distribution-south.png) |
| 7 | Répartition aléatoire reproductible · [S04-distribution-random.png](captures/S04-distributions/S04-distribution-random.png) |
| 8 | Poids définis manuellement · [S04-distribution-manual.png](captures/S04-distributions/S04-distribution-manual.png) |
| 9 | Biomasse totale modifiée · [S04-06-biomasse-totale.png](captures/S04-distributions/S04-06-biomasse-totale.png) |

#### Résultats réellement obtenus

Réglages observés Distribution historique H, Densité uniforme, Concentration au nord, Concentration au centre, Concentration au sud, Répartition aléatoire reproductible, Poids définis manuellement. Stock gardé à 3 493,759238 kg lors du changement de répartition.

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

Les distributions « Concentration au nord », « au centre » et « au sud » constituent les choix régionaux du formulaire. La répartition manuelle utilise des poids relatifs.

#### Ce qu’il faut montrer aux pêcheurs

Montrer une répartition uniforme, une concentration au nord et une zone pondérée manuellement.

#### Questions à poser après la simulation

- Dans quelles zones observez-vous le plus de différences ?
- À quelle période votre réponse pourrait-elle changer ?

#### Sauvegarde

Les captures et les valeurs du formulaire conservent les exemples démontrés.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 3,028 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S05 — Observer les poissons sans pêche

#### Question à poser aux pêcheurs

Que se passerait-il si personne ne pêchait pendant plusieurs jours ?

#### Objectif

Observer séparément le renouvellement du stock, les déplacements entre mailles et leur combinaison.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?resolution=H-1000) · `http://127.0.0.1:4430/guiers-natif?resolution=H-1000`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Résolution du modèle écologique | H-1000 |
| Horizon (j) | 7 |
| Pêche témoin | Décochée |
| Croissance / Diffusion | Activée / désactivée, désactivée / activée, puis activée / activée |

#### Étapes de manipulation

1. H-1000 · « Horizon (j) » 7 · « Croissance » cochée · « Diffusion » décochée · « Pêche témoin » décochée · « Lancer la simulation ». À l’écran, résultat natif et comparateur. [S05-croissance-resultat.png](captures/S05-ecologie/S05-croissance-resultat.png)
2. H-1000 · « Horizon (j) » 7 · « Croissance » décochée · « Diffusion » cochée · « Pêche témoin » décochée · « Lancer la simulation ». À l’écran, résultat natif et comparateur. [S05-croissance-resultat.png](captures/S05-ecologie/S05-croissance-resultat.png)
3. H-1000 · « Horizon (j) » 7 · « Croissance » cochée · « Diffusion » cochée · « Pêche témoin » décochée · « Lancer la simulation ». À l’écran, résultat natif et comparateur. [S05-croissance-resultat.png](captures/S05-ecologie/S05-croissance-resultat.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Configuration prête avant calcul · [S05-croissance-configuration.png](captures/S05-ecologie/S05-croissance-configuration.png) |
| 2 | Résultat natif et comparateur · [S05-croissance-resultat.png](captures/S05-ecologie/S05-croissance-resultat.png) |
| 3 | Configuration prête avant calcul · [S05-diffusion-configuration.png](captures/S05-ecologie/S05-diffusion-configuration.png) |
| 4 | Résultat natif et comparateur · [S05-diffusion-resultat.png](captures/S05-ecologie/S05-diffusion-resultat.png) |
| 5 | Configuration prête avant calcul · [S05-couple-configuration.png](captures/S05-ecologie/S05-couple-configuration.png) |
| 6 | Résultat natif et comparateur · [S05-couple-resultat.png](captures/S05-ecologie/S05-couple-resultat.png) |
| 7 | Retour à la date initiale · [S05-lecture-j0.png](captures/S05-ecologie/S05-lecture-j0.png) |
| 8 | Carte à la dernière date · [S05-lecture-fin.png](captures/S05-ecologie/S05-lecture-fin.png) |
| 9 | Lecteur écologique du parcours historique, test 11C avec pêche · [S05-lecture-ecologique-1920x1080.png](captures/S05-ecologie/S05-lecture-ecologique-1920x1080.png) |

#### Résultats réellement obtenus

| Mode / maille | Profil diffusif | Horizon (j) | Quantum | Initial (kg) | Final (kg) | Capturé (kg) | Produit (kg) | Résidu (kg) | Calcul natif (ms) | Aller-retour mesuré |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| croissance · H-1000 | D = 0,05 km²/j | 7 | 0,00025 | 3 493,759 | 6 060,434 | 0 | 2 566,675 | 0,00000000001955414 | 56,8556 | 0,538 s |
| diffusion · H-1000 | D = 0,05 km²/j | 7 | 0,00025 | 3 493,759 | 3 493,759 | 0 | 0 | 0 | 0,8745 | 0,475 s |
| couple · H-1000 | D = 0,05 km²/j | 7 | 0,00025 | 3 493,759 | 6 060,436 | 0 | 2 566,677 | 0,000000000005002221 | 124,6621 | 0,685 s |

Identifiants de calcul direct `c6a2adf8-9fda-43a5-a045-0ef5fe0bfeb0`, `b178a2cc-cb0e-4a40-b40b-c7481fa4346a`, `e11d70b0-f090-45c8-af03-9452e1f1bb04`.

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

Les résultats du comparateur écologique courant sont liés à la page ouverte. Conserver le JSON de configuration et les indicateurs de la collecte.

#### Ce qu’il faut montrer aux pêcheurs

Revenir à J0, aller à J7 et lire les colonnes du comparateur. Comparer le stock total et les couleurs de la carte.

#### Questions à poser après la simulation

- Dans quels secteurs vous attendez-vous à voir les premiers changements ?
- Combien de jours faudrait-il observer pour vous faire une idée ?

#### Sauvegarde

Les trois requêtes et les indicateurs observés sont joints. Les résultats du comparateur en direct restent dans l’onglet.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 4,652 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 0,756 s à 0,761 s | 0,475 s à 0,685 s | 0,016 s à 0,025 s |

### S06 — Une pirogue effectue une sortie

#### Question à poser aux pêcheurs

Est-ce que cette manière de représenter une sortie correspond à vos pratiques ?

#### Objectif

Suivre la pirogue, les opérations du filet et les poissons récupérés.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S06 — Une sortie |
| Nombre de pirogues | 1 |
| Pirogues actives | 1 |
| Cycles par pirogue active | 1 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Décochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S06-01-avant.png](captures/S06-sortie-peche/S06-01-avant.png)
2. Pour suivre la navigation et les opérations sur la carte historique, cocher « Activités de pêche et filets », cliquer « Simuler la pêche », puis utiliser « Instant de pêche ». Dans « Fiche de filet », ouvrir « Détails scientifiques du filet » pour accéder aux boutons de saut aux opérations. Les images « lecteur historique » proviennent de ce témoin distinct. À l’écran, panneau de campagne avant saisie. [S06-01-avant.png](captures/S06-sortie-peche/S06-01-avant.png)
3. S06 — Une sortie · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S06-01-avant.png](captures/S06-sortie-peche/S06-01-avant.png)
4. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S06-sortie-apercu.png](captures/S06-sortie-peche/S06-sortie-apercu.png)
5. Cliquer « Lancer la campagne ». Utiliser « Jour de lecture de la campagne » et ouvrir « Captures par pirogue et par propriétaire ». À l’écran, indicateurs et captures cumulés à l’horizon. [S06-sortie-resultat.png](captures/S06-sortie-peche/S06-sortie-resultat.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S06-01-avant.png](captures/S06-sortie-peche/S06-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S06-sortie-configuration.png](captures/S06-sortie-peche/S06-sortie-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S06-sortie-apercu.png](captures/S06-sortie-peche/S06-sortie-apercu.png) |
| 4 | Jour de lecture initial, résultats et programme · [S06-sortie-debut.png](captures/S06-sortie-peche/S06-sortie-debut.png) |
| 5 | Calendrier des poses, relèves et retraits · [S06-sortie-calendrier.png](captures/S06-sortie-peche/S06-sortie-calendrier.png) |
| 6 | Indicateurs et captures cumulés à l’horizon · [S06-sortie-resultat.png](captures/S06-sortie-peche/S06-sortie-resultat.png) |
| 7 | Navigation vers le filet · témoin historique distinct de la campagne S06 · [S06-lecteur-historique-01-pirogue-vers-le-filet.png](captures/S06-sortie-peche/S06-lecteur-historique-01-pirogue-vers-le-filet.png) |
| 8 | Filet actif à la pose · témoin historique distinct de la campagne S06 · [S06-lecteur-historique-02-filet-actif.png](captures/S06-sortie-peche/S06-lecteur-historique-02-filet-actif.png) |
| 9 | Filet immergé pendant l’absence de la pirogue · témoin historique distinct de la campagne S06 · [S06-lecteur-historique-03-pirogue-absente.png](captures/S06-sortie-peche/S06-lecteur-historique-03-pirogue-absente.png) |
| 10 | État « Maintenu après relève » dans le lecteur · témoin historique distinct de la campagne S06 · [S06-lecteur-historique-04-releve.png](captures/S06-sortie-peche/S06-lecteur-historique-04-releve.png) |
| 11 | Fiche du filet et accès aux opérations · témoin historique distinct de la campagne S06 · [S06-lecteur-historique-06-fiche-filet.png](captures/S06-sortie-peche/S06-lecteur-historique-06-fiche-filet.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S06 — Une sortie | 3 493,759238 | 5 923,68048 | 1 / 1 | 1 | 0,52806 | 48 / — | 0,667 s |

| Opération | Pirogue | Jour simulé | Poissons transférés (kg) |
| --- | --- | ---: | ---: |
| Relève | P001 | 0,796704 | 0,260503 |
| Retrait | P001 | 1,296704 | 0,267553 |

Identifiants de calcul direct `93b7c6c7-1afe-4c62-9c6f-6db7634e973e`.

[Mesures et preuves structurées](resultats/reprise.json).

#### Ce qu’il faut montrer aux pêcheurs

Lire le calendrier dans l’ordre, puis retrouver les prises de P001.

#### Questions à poser après la simulation

- À quel moment le programme diffère-t-il d’une sortie habituelle ?
- Quels éléments font changer la vitesse ou la durée d’une sortie ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 2,814 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,216 s | 0,667 s | 0,009 s |

### S07 — Quatre jours d’immersion

#### Question à poser aux pêcheurs

Que se passe-t-il si vous laissez un filet plusieurs jours et récupérez des poissons chaque jour ?

#### Objectif

Observer trois relèves distinctes et le retrait final.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S07 — Trois relèves puis retrait |
| Nombre de pirogues | 1 |
| Pirogues actives | 1 |
| Cycles par pirogue active | 1 |
| Immersion (h) | 96 |
| Relèves (h après pose, séparées par ;) | 24 ; 48 ; 72 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Décochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S07-01-avant.png](captures/S07-releves-quatre-jours/S07-01-avant.png)
2. Dans « Calendrier de la flotte », lire les rangées « Relève » à +24 h, +48 h et +72 h puis « Retrait » à +96 h. Les transferts par opération sont répertoriés dans les résultats. À l’écran, indicateurs et captures cumulés à l’horizon. [S07-96h-resultat.png](captures/S07-releves-quatre-jours/S07-96h-resultat.png)
3. S07 — Trois relèves puis retrait · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 96 · « Relèves (h après pose, séparées par ;) » 24 ; 48 ; 72 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S07-01-avant.png](captures/S07-releves-quatre-jours/S07-01-avant.png)
4. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S07-96h-apercu.png](captures/S07-releves-quatre-jours/S07-96h-apercu.png)
5. Cliquer « Lancer la campagne ». Utiliser « Jour de lecture de la campagne » et ouvrir « Captures par pirogue et par propriétaire ». À l’écran, indicateurs et captures cumulés à l’horizon. [S07-96h-resultat.png](captures/S07-releves-quatre-jours/S07-96h-resultat.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S07-01-avant.png](captures/S07-releves-quatre-jours/S07-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S07-96h-configuration.png](captures/S07-releves-quatre-jours/S07-96h-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S07-96h-apercu.png](captures/S07-releves-quatre-jours/S07-96h-apercu.png) |
| 4 | Jour de lecture initial, résultats et programme · [S07-96h-debut.png](captures/S07-releves-quatre-jours/S07-96h-debut.png) |
| 5 | Calendrier des poses, relèves et retraits · [S07-96h-calendrier.png](captures/S07-releves-quatre-jours/S07-96h-calendrier.png) |
| 6 | Indicateurs et captures cumulés à l’horizon · [S07-96h-resultat.png](captures/S07-releves-quatre-jours/S07-96h-resultat.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S07 — Trois relèves puis retrait | 3 493,759238 | 5 921,13668 | 1 / 1 | 1 | 2,30859 | 192 / — | 0,799 s |

| Opération | Pirogue | Jour simulé | Poissons transférés (kg) |
| --- | --- | ---: | ---: |
| Relève | P001 | 1,296704 | 0,528056 |
| Relève | P001 | 2,296704 | 0,558187 |
| Relève | P001 | 3,296704 | 0,592204 |
| Retrait | P001 | 4,296704 | 0,630148 |

Identifiants de calcul direct `d1d616da-3ba2-4f33-aa00-e5b39d2ffb09`.

[Mesures et preuves structurées](resultats/reprise.json).

#### Ce qu’il faut montrer aux pêcheurs

Pointer les heures écoulées après la pose et la quantité récupérée lors de chaque opération.

#### Questions à poser après la simulation

- Comment choisissez-vous l’heure du retour au filet ?
- Qu’est-ce qui pourrait faire changer le jour du retrait ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 3,682 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,792 s | 0,799 s | 0,024 s |

### S08 — Plusieurs cycles de pêche

#### Question à poser aux pêcheurs

Après un retrait, comment décidez-vous du prochain départ ?

#### Objectif

Comparer les navettes et le maintien sur le site avec trois cycles.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S08 — Navettes / S08 — Sur le site |
| Nombre de pirogues | 1 |
| Pirogues actives | 1 |
| Cycles par pirogue active | 3 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Décochée / Cochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S08-01-avant.png](captures/S08-cycles/S08-01-avant.png)
2. « Rester sur le site jusqu’au retrait » est cochée dans le second essai. Dans le calendrier, contrôler le même filet physique F001 et les identifiants d’instance par cycle. À l’écran, panneau de campagne avant saisie. [S08-01-avant.png](captures/S08-cycles/S08-01-avant.png)
3. S08 — Navettes · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S08-01-avant.png](captures/S08-cycles/S08-01-avant.png)
4. S08 — Sur le site · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S08-01-avant.png](captures/S08-cycles/S08-01-avant.png)
5. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S08-navettes-apercu.png](captures/S08-cycles/S08-navettes-apercu.png)
6. Cliquer « Lancer la campagne ». Utiliser « Jour de lecture de la campagne » et ouvrir « Captures par pirogue et par propriétaire ». À l’écran, indicateurs et captures cumulés à l’horizon. [S08-navettes-resultat.png](captures/S08-cycles/S08-navettes-resultat.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S08-01-avant.png](captures/S08-cycles/S08-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S08-navettes-configuration.png](captures/S08-cycles/S08-navettes-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S08-navettes-apercu.png](captures/S08-cycles/S08-navettes-apercu.png) |
| 4 | Jour de lecture initial, résultats et programme · [S08-navettes-debut.png](captures/S08-cycles/S08-navettes-debut.png) |
| 5 | Calendrier des poses, relèves et retraits · [S08-navettes-calendrier.png](captures/S08-cycles/S08-navettes-calendrier.png) |
| 6 | Indicateurs et captures cumulés à l’horizon · [S08-navettes-resultat.png](captures/S08-cycles/S08-navettes-resultat.png) |
| 7 | Paramètres du modèle collectif et génération · [S08-sur-place-configuration.png](captures/S08-cycles/S08-sur-place-configuration.png) |
| 8 | Programme validé, carte et calendrier · [S08-sur-place-apercu.png](captures/S08-cycles/S08-sur-place-apercu.png) |
| 9 | Jour de lecture initial, résultats et programme · [S08-sur-place-debut.png](captures/S08-cycles/S08-sur-place-debut.png) |
| 10 | Calendrier des poses, relèves et retraits · [S08-sur-place-calendrier.png](captures/S08-cycles/S08-sur-place-calendrier.png) |
| 11 | Indicateurs et captures cumulés à l’horizon · [S08-sur-place-resultat.png](captures/S08-cycles/S08-sur-place-resultat.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S08 — Navettes | 3 493,759238 | 5 921,93551 | 1 / 1 | 3 | 1,86392 | 144 / — | 0,956 s |
| S08 — Sur le site | 3 493,759238 | 5 921,93551 | 1 / 1 | 3 | 1,86392 | 144 / — | 0,836 s |

[Mesures et preuves structurées](resultats/pratiques.json).

Le filet physique et les instances d’opération sont affichés séparément. Changer de secteur se fait via « Destination du cycle » dans la fiche de la pirogue.

#### Ce qu’il faut montrer aux pêcheurs

Suivre le même filet physique, distinct des instances du filet à chaque cycle.

#### Questions à poser après la simulation

- Quand choisissez-vous de rester sur place ?
- Qu’est-ce qui doit changer si vous partez dans un autre secteur ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 7,405 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,603 s à 1,833 s | 0,836 s à 0,956 s | 0,014 s à 0,016 s |

### S09 — Créer une flotte

#### Question à poser aux pêcheurs

Combien de pirogues viennent habituellement pêcher dans cette zone ?

#### Objectif

Générer et parcourir des flottes de tailles différentes.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

Ouvrir le panneau indiqué et suivre les paramètres de la manipulation observée.

#### Étapes de manipulation

1. « Nombre de pirogues » puis « Générer la flotte » pour 10, 25, 50, 100, 200 et 306. Chercher P306 dans « Rechercher une pirogue », ouvrir P306 puis choisir G2 dans « Destination du cycle ». Voir S27 pour lire les résultats archivés. À l’écran, modèle collectif après « Générer la flotte » · 10 pirogues. [S09-flotte-10.png](captures/S09-flotte/S09-flotte-10.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Modèle collectif après « Générer la flotte » · 10 pirogues · [S09-flotte-10.png](captures/S09-flotte/S09-flotte-10.png) |
| 2 | Modèle collectif après « Générer la flotte » · 25 pirogues · [S09-flotte-25.png](captures/S09-flotte/S09-flotte-25.png) |
| 3 | Modèle collectif après « Générer la flotte » · 50 pirogues · [S09-flotte-50.png](captures/S09-flotte/S09-flotte-50.png) |
| 4 | Modèle collectif après « Générer la flotte » · 100 pirogues · [S09-flotte-100.png](captures/S09-flotte/S09-flotte-100.png) |
| 5 | Modèle collectif après « Générer la flotte » · 200 pirogues · [S09-flotte-200.png](captures/S09-flotte/S09-flotte-200.png) |
| 6 | Modèle collectif après « Générer la flotte » · 306 pirogues · [S09-flotte-306.png](captures/S09-flotte/S09-flotte-306.png) |
| 7 | Recherche et programme individuel de P306 · [S09-edition-P306.png](captures/S09-flotte/S09-edition-P306.png) |

#### Résultats réellement obtenus

Flottes générées 10, 25, 50, 100, 200, 306.

[Mesures et preuves structurées](resultats/pratiques.json).

Les six effectifs ont été générés. Les grandes lectures proviennent d’archives S27.

#### Ce qu’il faut montrer aux pêcheurs

Montrer la différence entre pirogues enregistrées et actives. Chercher P306, puis ouvrir son programme.

#### Questions à poser après la simulation

- Quand le nombre de pirogues varie-t-il le plus ?
- Cela change-t-il dans toutes les zones de la même manière ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 7,002 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S10 — Concentration de la pêche

#### Question à poser aux pêcheurs

Que se passe-t-il si tous les pêcheurs vont dans la même zone ?

#### Objectif

Suivre dix pirogues dans un secteur avec trois cycles comparables.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S10 — Concentration de la pêche |
| Nombre de pirogues | 10 |
| Pirogues actives | 10 |
| Cycles par pirogue active | 3 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Cochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S10-01-avant.png](captures/S10-concentration/S10-01-avant.png)
2. S10 — Concentration de la pêche · « Nombre de pirogues » 10 · « Pirogues actives » 10 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S10-01-avant.png](captures/S10-concentration/S10-01-avant.png)
3. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S10-10-G1-apercu.png](captures/S10-concentration/S10-10-G1-apercu.png)
4. Cliquer « Exécuter et archiver ». La bibliothèque ouvre le résultat à la fin de l’exécution. À l’écran, résultat enregistré · dernière date du lecteur. [S10-10-G1-archive.png](captures/S10-concentration/S10-10-G1-archive.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S10-01-avant.png](captures/S10-concentration/S10-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S10-10-G1-configuration.png](captures/S10-concentration/S10-10-G1-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S10-10-G1-apercu.png](captures/S10-concentration/S10-10-G1-apercu.png) |
| 4 | Résultat enregistré · dernière date du lecteur · [S10-10-G1-archive.png](captures/S10-concentration/S10-10-G1-archive.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S10 — Concentration de la pêche | 3 493,759238 | 5 907,111921 | 10 / 10 | 30 | 11,778864 | 1 440 / 1 440 | 0,877 s |

[Consulter 23811555-105a-4434-be63-7e7fdf67fa2e](http://127.0.0.1:4430/guiers-natif/experiences?run=23811555-105a-4434-be63-7e7fdf67fa2e) · 7 jours.

[Mesures et preuves structurées](resultats/complements.json).

#### Ce qu’il faut montrer aux pêcheurs

Comparer le stock, les prises, l’effort et les captures individuelles dans l’archive.

#### Questions à poser après la simulation

- Que voyez-vous quand plusieurs filets sont au même endroit ?
- Quand choisiriez-vous de partir ailleurs ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 2,154 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,24 s | 0,877 s | — |

### S11 — Réduction de la flotte active

#### Question à poser aux pêcheurs

Que se passerait-il si seulement la moitié des pirogues pêchait ?

#### Objectif

Modifier le nombre d’actifs tout en gardant les dix pirogues au catalogue.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S11 — Réduction de la flotte active |
| Nombre de pirogues | 10 |
| Pirogues actives | 5 |
| Cycles par pirogue active | 3 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Cochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S11-01-avant.png](captures/S11-flotte-active/S11-01-avant.png)
2. S11 — Réduction de la flotte active · « Nombre de pirogues » 10 · « Pirogues actives » 5 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S11-01-avant.png](captures/S11-flotte-active/S11-01-avant.png)
3. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S11-5-actives-apercu.png](captures/S11-flotte-active/S11-5-actives-apercu.png)
4. Cliquer « Exécuter et archiver ». La bibliothèque ouvre le résultat à la fin de l’exécution. À l’écran, résultat enregistré · dernière date du lecteur. [S11-5-actives-archive.png](captures/S11-flotte-active/S11-5-actives-archive.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S11-01-avant.png](captures/S11-flotte-active/S11-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S11-5-actives-configuration.png](captures/S11-flotte-active/S11-5-actives-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S11-5-actives-apercu.png](captures/S11-flotte-active/S11-5-actives-apercu.png) |
| 4 | Résultat enregistré · dernière date du lecteur · [S11-5-actives-archive.png](captures/S11-flotte-active/S11-5-actives-archive.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S11 — Réduction de la flotte active | 3 493,759238 | 5 913,706014 | 5 / 10 | 15 | 7,503134 | 720 / 720 | 0,749 s |

[Consulter b96c04eb-5bfb-4916-8570-9980888ecdfb](http://127.0.0.1:4430/guiers-natif/experiences?run=b96c04eb-5bfb-4916-8570-9980888ecdfb) · 7 jours.

[Mesures et preuves structurées](resultats/finalisation.json).

#### Ce qu’il faut montrer aux pêcheurs

Comparer les mesures avec le scénario S10 et lire les valeurs par actif avec le bon dénominateur.

#### Questions à poser après la simulation

- Comment choisir les cinq pirogues qui sortiraient ?
- Quels changements s’attendrait-on à observer ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 5,25 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,748 s | 0,749 s | — |

### S12 — Redistribution des activités

#### Question à poser aux pêcheurs

Que changerait une répartition des pêcheurs entre deux secteurs ?

#### Objectif

Comparer une concentration et une répartition à effort prévu égal.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S12 — Redistribution des activités |
| Nombre de pirogues | 10 |
| Pirogues actives | 10 |
| Cycles par pirogue active | 3 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Cochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Répartition équilibrée |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S12-01-avant.png](captures/S12-redistribution/S12-01-avant.png)
2. S12 — Redistribution des activités · « Nombre de pirogues » 10 · « Pirogues actives » 10 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · balanced · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S12-01-avant.png](captures/S12-redistribution/S12-01-avant.png)
3. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S12-10-equilibrees-apercu.png](captures/S12-redistribution/S12-10-equilibrees-apercu.png)
4. Cliquer « Exécuter et archiver ». La bibliothèque ouvre le résultat à la fin de l’exécution. À l’écran, résultat enregistré · dernière date du lecteur. [S12-10-equilibrees-archive.png](captures/S12-redistribution/S12-10-equilibrees-archive.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S12-01-avant.png](captures/S12-redistribution/S12-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S12-10-equilibrees-configuration.png](captures/S12-redistribution/S12-10-equilibrees-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S12-10-equilibrees-apercu.png](captures/S12-redistribution/S12-10-equilibrees-apercu.png) |
| 4 | Résultat enregistré · dernière date du lecteur · [S12-10-equilibrees-archive.png](captures/S12-redistribution/S12-10-equilibrees-archive.png) |

#### Résultats réellement obtenus

Modes observés Destination fixe, Destination manuelle, Tirage reproductible, Répartition équilibrée, Répartition personnalisée.

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S12 — Redistribution des activités | 3 493,759238 | 5 876,940624 | 10 / 10 | 30 | 37,709775 | 1 440 / 1 440 | 0,859 s |

[Consulter 88bc09c6-cf2e-4634-b3d5-526c29f148e8](http://127.0.0.1:4430/guiers-natif/experiences?run=88bc09c6-cf2e-4634-b3d5-526c29f148e8) · 7 jours.

[Mesures et preuves structurées](resultats/finalisation.json).

La répartition équilibrée porte sur les cycles générés. Vérifier la distribution affichée et les programmes individuels avant d’annoncer un partage strict de cinq pirogues par zone.

#### Ce qu’il faut montrer aux pêcheurs

Lire la répartition des cycles dans l’aperçu et comparer les archives S10, S11 et S12.

#### Questions à poser après la simulation

- Comment décider qui part dans chaque secteur ?
- Y a-t-il des périodes où se répartir autrement serait pratique ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 6,509 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,821 s | 0,859 s | — |

### S13 — Comparer les efforts

#### Question à poser aux pêcheurs

Est-ce que pêcher davantage signifie toujours récupérer davantage de poissons ?

#### Objectif

Comparer les prises totales et les prises par actif aux effectifs simulés.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S13 — 10 pirogues / S13 — 25 pirogues / S13 — 50 pirogues / S13 — 100 pirogues |
| Nombre de pirogues | 10 / 25 / 50 / 100 |
| Pirogues actives | 10 / 25 / 50 / 100 |
| Cycles par pirogue active | 3 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Décochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S13-01-avant.png](captures/S13-efforts/S13-01-avant.png)
2. S13 — 10 pirogues · « Nombre de pirogues » 10 · « Pirogues actives » 10 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S13-01-avant.png](captures/S13-efforts/S13-01-avant.png)
3. S13 — 25 pirogues · « Nombre de pirogues » 25 · « Pirogues actives » 25 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S13-01-avant.png](captures/S13-efforts/S13-01-avant.png)
4. S13 — 50 pirogues · « Nombre de pirogues » 50 · « Pirogues actives » 50 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S13-01-avant.png](captures/S13-efforts/S13-01-avant.png)
5. S13 — 100 pirogues · « Nombre de pirogues » 100 · « Pirogues actives » 100 · « Cycles par pirogue active » 3 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S13-01-avant.png](captures/S13-efforts/S13-01-avant.png)
6. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, paramètres du modèle collectif et génération. [S13-flotte-10-configuration.png](captures/S13-efforts/S13-flotte-10-configuration.png)
7. Cliquer « Exécuter et archiver ». La bibliothèque ouvre le résultat à la fin de l’exécution. À l’écran, résultat enregistré · dernière date du lecteur. [S13-flotte-10-archive.png](captures/S13-efforts/S13-flotte-10-archive.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S13-01-avant.png](captures/S13-efforts/S13-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S13-flotte-10-configuration.png](captures/S13-efforts/S13-flotte-10-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S13-flotte-10-apercu.png](captures/S13-efforts/S13-flotte-10-apercu.png) |
| 4 | Résultat enregistré · dernière date du lecteur · [S13-flotte-10-archive.png](captures/S13-efforts/S13-flotte-10-archive.png) |
| 5 | Paramètres du modèle collectif et génération · [S13-flotte-25-configuration.png](captures/S13-efforts/S13-flotte-25-configuration.png) |
| 6 | Programme validé, carte et calendrier · [S13-flotte-25-apercu.png](captures/S13-efforts/S13-flotte-25-apercu.png) |
| 7 | Résultat enregistré · dernière date du lecteur · [S13-flotte-25-archive.png](captures/S13-efforts/S13-flotte-25-archive.png) |
| 8 | Paramètres du modèle collectif et génération · [S13-flotte-50-configuration.png](captures/S13-efforts/S13-flotte-50-configuration.png) |
| 9 | Programme validé, carte et calendrier · [S13-flotte-50-apercu.png](captures/S13-efforts/S13-flotte-50-apercu.png) |
| 10 | Résultat enregistré · dernière date du lecteur · [S13-flotte-50-archive.png](captures/S13-efforts/S13-flotte-50-archive.png) |
| 11 | Paramètres du modèle collectif et génération · [S13-flotte-100-configuration.png](captures/S13-efforts/S13-flotte-100-configuration.png) |
| 12 | Programme validé, carte et calendrier · [S13-flotte-100-apercu.png](captures/S13-efforts/S13-flotte-100-apercu.png) |
| 13 | Résultat enregistré · dernière date du lecteur · [S13-flotte-100-archive.png](captures/S13-efforts/S13-flotte-100-archive.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S13 — 10 pirogues | 3 493,759238 | 5 907,111921 | 10 / 10 | 30 | 11,778864 | 1 440 / 1 440 | 0,85 s |
| S13 — 25 pirogues | 3 493,759238 | 5 898,563588 | 25 / 25 | 75 | 16,707967 | 3 600 / 3 600 | 1,538 s |
| S13 — 50 pirogues | 3 493,759238 | 5 894,929708 | 50 / 50 | 150 | 18,297768 | 7 200 / 7 200 | 1,482 s |
| S13 — 100 pirogues | 3 493,759238 | 5 893,391398 | 100 / 100 | 300 | 18,762931 | 14 400 / 14 400 | 2,38 s |

| Pirogues actives | Captures totales (kg) | Captures / active (kg, quotient calculé) |
| ---: | ---: | ---: |
| 10 | 11,778864 | 1,177886 |
| 25 | 16,707967 | 0,668319 |
| 50 | 18,297768 | 0,365955 |
| 100 | 18,762931 | 0,187629 |

[Consulter 98a378c7-684e-47d6-b281-234dccec0656](http://127.0.0.1:4430/guiers-natif/experiences?run=98a378c7-684e-47d6-b281-234dccec0656) · 7 jours.

[Consulter 2f29f371-7af0-4f7c-9a2e-ef669a160055](http://127.0.0.1:4430/guiers-natif/experiences?run=2f29f371-7af0-4f7c-9a2e-ef669a160055) · 7 jours.

[Consulter f99e5520-b307-4b7e-83b4-2a576b655d51](http://127.0.0.1:4430/guiers-natif/experiences?run=f99e5520-b307-4b7e-83b4-2a576b655d51) · 7 jours.

[Consulter 31504fe7-72c0-41f7-9519-9bad203fd929](http://127.0.0.1:4430/guiers-natif/experiences?run=31504fe7-72c0-41f7-9519-9bad203fd929) · 7 jours.

[Mesures et preuves structurées](resultats/reprise.json).

#### Ce qu’il faut montrer aux pêcheurs

Lire les résultats précalculés. Diviser les captures par les pirogues actives si la moyenne est souhaitée.

#### Questions à poser après la simulation

- Qu’observez-vous quand plus de pirogues sont présentes ?
- À partir de quand votre façon de pêcher changerait-elle ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 22,483 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,424 s à 1,713 s | 0,85 s à 2,38 s | — |

### S14 — Comparer les immersions

#### Question à poser aux pêcheurs

Quand est-il préférable de retirer le filet ?

#### Objectif

Comparer 12, 24, 48 et 96 heures d’immersion.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S14 — Immersion 12 h / S14 — Immersion 24 h / S14 — Immersion 48 h / S14 — Immersion 96 h |
| Nombre de pirogues | 1 |
| Pirogues actives | 1 |
| Cycles par pirogue active | 1 |
| Immersion (h) | 12 / 24 / 48 / 96 |
| Relèves (h après pose, séparées par ;) | Vide |
| Longueur du filet (km) | 2 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Décochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S14-01-avant.png](captures/S14-immersions/S14-01-avant.png)
2. S14 — Immersion 12 h · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 12 · « Relèves (h après pose, séparées par ;) » vide · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S14-01-avant.png](captures/S14-immersions/S14-01-avant.png)
3. S14 — Immersion 24 h · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » vide · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S14-01-avant.png](captures/S14-immersions/S14-01-avant.png)
4. S14 — Immersion 48 h · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 48 · « Relèves (h après pose, séparées par ;) » vide · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S14-01-avant.png](captures/S14-immersions/S14-01-avant.png)
5. S14 — Immersion 96 h · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 96 · « Relèves (h après pose, séparées par ;) » vide · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S14-01-avant.png](captures/S14-immersions/S14-01-avant.png)
6. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S14-12h-apercu.png](captures/S14-immersions/S14-12h-apercu.png)
7. Cliquer « Lancer la campagne ». Utiliser « Jour de lecture de la campagne » et ouvrir « Captures par pirogue et par propriétaire ». À l’écran, indicateurs et captures cumulés à l’horizon. [S14-12h-resultat.png](captures/S14-immersions/S14-12h-resultat.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S14-01-avant.png](captures/S14-immersions/S14-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S14-12h-configuration.png](captures/S14-immersions/S14-12h-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S14-12h-apercu.png](captures/S14-immersions/S14-12h-apercu.png) |
| 4 | Jour de lecture initial, résultats et programme · [S14-12h-debut.png](captures/S14-immersions/S14-12h-debut.png) |
| 5 | Calendrier des poses, relèves et retraits · [S14-12h-calendrier.png](captures/S14-immersions/S14-12h-calendrier.png) |
| 6 | Indicateurs et captures cumulés à l’horizon · [S14-12h-resultat.png](captures/S14-immersions/S14-12h-resultat.png) |
| 7 | Paramètres du modèle collectif et génération · [S14-24h-configuration.png](captures/S14-immersions/S14-24h-configuration.png) |
| 8 | Programme validé, carte et calendrier · [S14-24h-apercu.png](captures/S14-immersions/S14-24h-apercu.png) |
| 9 | Jour de lecture initial, résultats et programme · [S14-24h-debut.png](captures/S14-immersions/S14-24h-debut.png) |
| 10 | Calendrier des poses, relèves et retraits · [S14-24h-calendrier.png](captures/S14-immersions/S14-24h-calendrier.png) |
| 11 | Indicateurs et captures cumulés à l’horizon · [S14-24h-resultat.png](captures/S14-immersions/S14-24h-resultat.png) |
| 12 | Paramètres du modèle collectif et génération · [S14-48h-configuration.png](captures/S14-immersions/S14-48h-configuration.png) |
| 13 | Programme validé, carte et calendrier · [S14-48h-apercu.png](captures/S14-immersions/S14-48h-apercu.png) |
| 14 | Jour de lecture initial, résultats et programme · [S14-48h-debut.png](captures/S14-immersions/S14-48h-debut.png) |
| 15 | Calendrier des poses, relèves et retraits · [S14-48h-calendrier.png](captures/S14-immersions/S14-48h-calendrier.png) |
| 16 | Indicateurs et captures cumulés à l’horizon · [S14-48h-resultat.png](captures/S14-immersions/S14-48h-resultat.png) |
| 17 | Paramètres du modèle collectif et génération · [S14-96h-configuration.png](captures/S14-immersions/S14-96h-configuration.png) |
| 18 | Programme validé, carte et calendrier · [S14-96h-apercu.png](captures/S14-immersions/S14-96h-apercu.png) |
| 19 | Jour de lecture initial, résultats et programme · [S14-96h-debut.png](captures/S14-immersions/S14-96h-debut.png) |
| 20 | Calendrier des poses, relèves et retraits · [S14-96h-calendrier.png](captures/S14-immersions/S14-96h-calendrier.png) |
| 21 | Indicateurs et captures cumulés à l’horizon · [S14-96h-resultat.png](captures/S14-immersions/S14-96h-resultat.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S14 — Immersion 12 h | 3 493,759238 | 5 924,12561 | 1 / 1 | 1 | 0,2605 | 24 / — | 0,825 s |
| S14 — Immersion 24 h | 3 493,759238 | 5 923,68048 | 1 / 1 | 1 | 0,52806 | 48 / — | 0,811 s |
| S14 — Immersion 48 h | 3 493,759238 | 5 922,81037 | 1 / 1 | 1 | 1,08624 | 96 / — | 0,839 s |
| S14 — Immersion 96 h | 3 493,759238 | 5 921,13668 | 1 / 1 | 1 | 2,30859 | 192 / — | 1,008 s |

[Mesures et preuves structurées](resultats/pratiques.json).

#### Ce qu’il faut montrer aux pêcheurs

Garder les relèves vides dans cette série et lire les dates de retrait et les efforts.

#### Questions à poser après la simulation

- Quelles autres raisons influencent la durée d’immersion ?
- À partir de quand une immersion plus longue cesse-t-elle d’être pratique ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 14,616 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,581 s à 2,018 s | 0,811 s à 1,008 s | 0,011 s à 0,015 s |

### S15 — Comparer les longueurs de filet

#### Question à poser aux pêcheurs

Quel effet la longueur du filet peut-elle avoir sur les prises ?

#### Objectif

Examiner les géométries du catalogue et leurs résultats quand le programme est admissible.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?campagne=1) · `http://127.0.0.1:4430/guiers-natif?campagne=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Nom de la campagne | S15 — G1 2 km sur site / S15 — G3 1 km sur site |
| Nombre de pirogues | 1 |
| Pirogues actives | 1 |
| Cycles par pirogue active | 1 |
| Immersion (h) | 24 |
| Relèves (h après pose, séparées par ;) | 12 |
| Longueur du filet (km) | 2 / 1 |
| Vitesse de navigation (km/h) | 10 |
| Géométrie commune | G1 / G3 |
| Horizon de la campagne (j) | 7 |
| Rester sur le site jusqu’au retrait | Cochée |
| Départs répartis entre les ports | X1 · Point expérimental 1 |
| Choix des destinations | Destination fixe |

#### Étapes de manipulation

1. Ouvrir « Configuration écologique du lac », cocher « Pêcherie » et « Diffusion », puis déplier « Campagne de pêche personnalisée ». Conserver la croissance du profil historique. À l’écran, panneau de campagne avant saisie. [S15-01-avant.png](captures/S15-longueurs/S15-01-avant.png)
2. S15 — G1 2 km sur site · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 2 km · G1 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S15-01-avant.png](captures/S15-longueurs/S15-01-avant.png)
3. S15 — G3 1 km sur site · « Nombre de pirogues » 1 · « Pirogues actives » 1 · « Cycles par pirogue active » 1 · « Immersion (h) » 24 · « Relèves (h après pose, séparées par ;) » 12 · départ X1 · vitesse 10 km/h · filet 1 km · G3 · horizon 7 j. À l’écran, panneau de campagne avant saisie. [S15-01-avant.png](captures/S15-longueurs/S15-01-avant.png)
4. Cliquer « Générer la flotte » après modification du modèle collectif, puis « Valider et afficher l’aperçu ». Ouvrir le « Calendrier de la flotte ». À l’écran, programme validé, carte et calendrier. [S15-2km-apercu.png](captures/S15-longueurs/S15-2km-apercu.png)
5. Cliquer « Lancer la campagne ». Utiliser « Jour de lecture de la campagne » et ouvrir « Captures par pirogue et par propriétaire ». À l’écran, indicateurs et captures cumulés à l’horizon. [S15-2km-resultat.png](captures/S15-longueurs/S15-2km-resultat.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Panneau de campagne avant saisie · [S15-01-avant.png](captures/S15-longueurs/S15-01-avant.png) |
| 2 | Paramètres du modèle collectif et génération · [S15-2km-configuration.png](captures/S15-longueurs/S15-2km-configuration.png) |
| 3 | Programme validé, carte et calendrier · [S15-2km-apercu.png](captures/S15-longueurs/S15-2km-apercu.png) |
| 4 | Indicateurs et captures cumulés à l’horizon · [S15-2km-resultat.png](captures/S15-longueurs/S15-2km-resultat.png) |
| 5 | Paramètres du modèle collectif et génération · [S15-1km-configuration.png](captures/S15-longueurs/S15-1km-configuration.png) |
| 6 | Programme validé, carte et calendrier · [S15-1km-apercu.png](captures/S15-longueurs/S15-1km-apercu.png) |
| 7 | Indicateurs et captures cumulés à l’horizon · [S15-1km-resultat.png](captures/S15-longueurs/S15-1km-resultat.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S15 — G1 2 km sur site | 3 493,759238 | 5 923,68048 | 1 / 1 | 1 | 0,52806 | 48 / — | 0,874 s |
| S15 — G3 1 km sur site | 3 493,759238 | 5 923,18134 | 1 / 1 | 1 | 1,06183 | 24 / — | 0,744 s |

Identifiants de calcul direct `80b78345-053e-4398-8127-b2fc44fe29f0`, `5889d772-7887-4d10-8d32-4a5bb08a884a`.

[Mesures et preuves structurées](resultats/reprise.json).

Les géométries prédéfinies lient longueur et secteur. L’essai G3 en navettes avec relève à 12 h a donné « horaire impossible ».

#### Ce qu’il faut montrer aux pêcheurs

La longueur renseignée doit correspondre à la géométrie. G1 et G3 changent aussi de secteur, ce qui empêche d’isoler l’effet de la longueur.

#### Questions à poser après la simulation

- Que comparez-vous quand vous changez de filet ?
- Quelles zones permettent d’utiliser chacune de ces longueurs ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 6,555 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| 1,643 s à 1,866 s | 0,744 s à 0,874 s | 0,014 s à 0,015 s |

### S16 — Créer une réserve stricte

#### Question à poser aux pêcheurs

Que se passerait-il si cette partie du lac était interdite à la pêche ?

#### Objectif

Définir une zone et lire les contraintes d’un programme.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?pression=1) · `http://127.0.0.1:4430/guiers-natif?pression=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Fermeture | Durée définie |
| Début (jour simulé) | 0 |
| Durée (jours) | 2 |
| Régime d’application | Régime strict |

#### Étapes de manipulation

1. Ouvrir « Gestion des réserves », « Créer une réserve », choisir « Sélectionner par rectangle » et les populations C0198 et C0200, saisir le nom et « Fermeture » à « Durée définie », début J0, durée 2 j, puis « Valider la réserve ». À l’écran, réserve affichée après validation. [S16-02-reserve-validee.png](captures/S16-reserve-stricte/S16-02-reserve-validee.png)
2. Modifier la réserve, utiliser « Sélectionner tout le lac », puis valider et examiner le refus de la campagne. Saisir 72 dans « Premier départ (h depuis la date de référence) », générer la flotte et revalider l’aperçu. À l’écran, réserve affichée après validation. [S16-02-reserve-validee.png](captures/S16-reserve-stricte/S16-02-reserve-validee.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Paramètres de la règle avant validation · [S16-01-parametres-reserve.png](captures/S16-reserve-stricte/S16-01-parametres-reserve.png) |
| 2 | Réserve affichée après validation · [S16-02-reserve-validee.png](captures/S16-reserve-stricte/S16-02-reserve-validee.png) |
| 3 | Programme validé, carte et calendrier · [S16-programme-apercu.png](captures/S16-reserve-stricte/S16-programme-apercu.png) |
| 4 | Conflit du programme avec la fermeture stricte · [S16-04-conflit.png](captures/S16-reserve-stricte/S16-04-conflit.png) |
| 5 | Programme validé, carte et calendrier · [S16-depart-differe-apercu.png](captures/S16-reserve-stricte/S16-depart-differe-apercu.png) |

#### Résultats réellement obtenus

Diagnostic observé /api/v2/guiers-campaign/preview · HTTP 422 · {"schemaVersion":1,"status":"failed","error":{"code":"ACTIVE_RESERVE","message":"Interdit — Réserve active · N001-O1 · Destination de pêche interdite (pose N001) · j 0.33 · S16 · fermeture de démonstration (réouverture j 2.00)","restriction":{"stage":"preflight","boatId":"P001","tripId":"N001-O1","netId":"N001","operation":"deploy","siteId":"X2","reason":"destination","fromDay":0.32784033436838184,"toDay":0.32784033436838184,"reserves":[{"id":"R-181ba.

[Mesures et preuves structurées](resultats/derniers-controles.json).

Le configurateur historique sélectionne des populations ou deux coins d’un rectangle. Le dessin libre d’un polygone n’a pas été trouvé dans ce parcours. Le rectangle de démonstration peut être hors de la trajectoire du filet.

#### Ce qu’il faut montrer aux pêcheurs

Montrer la sélection de mailles et par rectangle. Comparer les politiques « Pêche interdite » et « Pêche et navigation interdites ».

#### Questions à poser après la simulation

- Quel contour serait compréhensible sur le terrain ?
- Comment informer les pirogues de ce qui reste autorisé ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 3,064 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S17 — Fermer puis rouvrir une partie du lac

#### Question à poser aux pêcheurs

Que se passerait-il si la zone était fermée quelques jours puis rouverte ?

#### Objectif

Suivre un changement de règle au fil des dates simulées.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?pression=1) · `http://127.0.0.1:4430/guiers-natif?pression=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Fermeture | Durée définie |
| Début (jour simulé) | 1 |
| Durée (jours) | 2 |
| Régime d’application | Pression de pêche résiduelle |
| Pression de pêche maintenue dans la réserve (%) | 50 |

#### Étapes de manipulation

1. Ouvrir « Gestion des réserves », « Créer une réserve », choisir « Sélectionner par rectangle » et les populations C0134 et C0105, saisir le nom et « Fermeture » à « Durée définie », début J1, durée 2 j, puis « Valider la réserve ». À l’écran, réserve affichée après validation. [S17-02-reserve-validee.png](captures/S17-fermeture-temporaire/S17-02-reserve-validee.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Paramètres de la règle avant validation · [S17-01-parametres-reserve.png](captures/S17-fermeture-temporaire/S17-01-parametres-reserve.png) |
| 2 | Réserve affichée après validation · [S17-02-reserve-validee.png](captures/S17-fermeture-temporaire/S17-02-reserve-validee.png) |
| 3 | Programme validé, carte et calendrier · [S17-temporaire-apercu.png](captures/S17-fermeture-temporaire/S17-temporaire-apercu.png) |
| 4 | Résultats de la campagne à J0 · [S17-avant.png](captures/S17-fermeture-temporaire/S17-avant.png) |
| 5 | Résultats de la campagne à J2 · [S17-pendant.png](captures/S17-fermeture-temporaire/S17-pendant.png) |
| 6 | Résultats de la campagne à J4 · [S17-apres.png](captures/S17-fermeture-temporaire/S17-apres.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| J0 | — | 3 493,75924 | — / — | 0 | 0 | 0 / 0 | 0,762 s |
| J2 | — | 4 097,57398 | — / — | 1 | 0,46271 | 48 / 42,00251 | 0,762 s |
| J4 | — | 4 774,78348 | — / — | 1 | 0,46271 | 48 / 42,00251 | 0,762 s |

[Mesures et preuves structurées](resultats/derniers-controles.json).

Le témoin applique une pression résiduelle temporaire à 50 %. La fermeture stricte et l’interdiction de navigation relèvent du configurateur S16.

#### Ce qu’il faut montrer aux pêcheurs

Comparer les dates avant, pendant et après, et lire captures et effort effectif.

#### Questions à poser après la simulation

- Quand cette fermeture aurait-elle le plus d’effet ?
- Que feriez-vous pendant la fermeture ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 3,312 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,762 s | — |

### S18 — Comparer les pressions résiduelles

#### Question à poser aux pêcheurs

Que se passe-t-il si la pression de pêche diminue sans disparaître ?

#### Objectif

Comparer plusieurs fractions de pression maintenue dans une réserve expérimentale.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?pression=1) · `http://127.0.0.1:4430/guiers-natif?pression=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Fermeture | Durée définie |
| Début (jour simulé) | 0 |
| Durée (jours) | 7 |
| Régime d’application | Pression de pêche résiduelle |
| Pression de pêche maintenue dans la réserve (%) | 50 |

#### Étapes de manipulation

1. Ouvrir « Gestion des réserves », « Créer une réserve », choisir « Sélectionner tout le lac », saisir le nom et « Fermeture » temporaire, début J0, durée 7 j, puis « Valider la réserve ». À l’écran, réserve affichée après validation. [S18-02-reserve-validee.png](captures/S18-pressions/S18-02-reserve-validee.png)
2. « Valider et afficher l’aperçu », puis « Comparer les pressions de pêche ». Lire en ligne « Sans réserve », 0 %, 25 %, 50 %, 75 % et 100 %. À l’écran, réserve affichée après validation. [S18-02-reserve-validee.png](captures/S18-pressions/S18-02-reserve-validee.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Paramètres de la règle avant validation · [S18-01-parametres-reserve.png](captures/S18-pressions/S18-01-parametres-reserve.png) |
| 2 | Réserve affichée après validation · [S18-02-reserve-validee.png](captures/S18-pressions/S18-02-reserve-validee.png) |
| 3 | Programme validé, carte et calendrier · [S18-regle-apercu.png](captures/S18-pressions/S18-regle-apercu.png) |
| 4 | Comparaison des pressions, avec diagnostics si une variante est refusée · [S18-04-comparaison.png](captures/S18-pressions/S18-04-comparaison.png) |

#### Résultats réellement obtenus

| Variante | Biomasse (kg) | Production (kg) | Captures (kg) | Effort nominal (km·h) | Effort effectif (km·h) | Pression évitée (km·h) | CPUE nominale | CPUE effective |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sans réserve | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |
| 0 % | 5 924,57829 | 2 430,81906 | 0 | 48 | 0 | 48 | 0 | Indisponible |
| 25 % | 5 924,35046 | 2 430,72575 | 0,13453 | 48 | 12 | 36 | 0,0028 | 0,01121 |
| 50 % | 5 924,12485 | 2 430,63324 | 0,26763 | 48 | 24 | 24 | 0,00558 | 0,01115 |
| 75 % | 5 923,90147 | 2 430,54156 | 0,39932 | 48 | 36 | 12 | 0,00832 | 0,01109 |
| 100 % | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |

[Mesures et preuves structurées](resultats/reprise.json).

À 0 %, les captures et l’effort effectif sont nuls. La valeur « Indisponible » concerne la capture par unité d’effort effectif, dont le dénominateur vaut zéro.

#### Ce qu’il faut montrer aux pêcheurs

Lire l’effort nominal et l’effort effectif. Le pourcentage désigne la pression maintenue, distincte du nombre de personnes concernées.

#### Questions à poser après la simulation

- Comment les activités changeraient-elles si la pression diminuait ?
- Quelles observations permettraient de distinguer plusieurs hypothèses ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 6,787 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 4,087 s | — |

### S19 — Fermer tout le lac

#### Question à poser aux pêcheurs

Que se passerait-il si les activités de pêche s’arrêtaient temporairement partout ?

#### Objectif

Comparer une activité inchangée, réduite et une pression nulle quand le calcul le permet.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?pression=1) · `http://127.0.0.1:4430/guiers-natif?pression=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Fermeture | Durée définie |
| Début (jour simulé) | 0 |
| Durée (jours) | 7 |
| Régime d’application | Pression de pêche résiduelle |
| Pression de pêche maintenue dans la réserve (%) | 0 |

#### Étapes de manipulation

1. Ouvrir « Gestion des réserves », « Créer une réserve », choisir « Sélectionner tout le lac », saisir le nom et « Fermeture » temporaire, début J0, durée 7 j, puis « Valider la réserve ». À l’écran, réserve affichée après validation. [S19-02-reserve-validee.png](captures/S19-lac-entier/S19-02-reserve-validee.png)
2. « Valider et afficher l’aperçu », puis « Comparer les pressions de pêche ». Lire en ligne « Sans réserve », 0 %, 25 %, 50 %, 75 % et 100 %. À l’écran, réserve affichée après validation. [S19-02-reserve-validee.png](captures/S19-lac-entier/S19-02-reserve-validee.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Paramètres de la règle avant validation · [S19-01-parametres-reserve.png](captures/S19-lac-entier/S19-01-parametres-reserve.png) |
| 2 | Réserve affichée après validation · [S19-02-reserve-validee.png](captures/S19-lac-entier/S19-02-reserve-validee.png) |
| 3 | Programme validé, carte et calendrier · [S19-regle-apercu.png](captures/S19-lac-entier/S19-regle-apercu.png) |
| 4 | Comparaison des pressions, avec diagnostics si une variante est refusée · [S19-04-comparaison.png](captures/S19-lac-entier/S19-04-comparaison.png) |

#### Résultats réellement obtenus

| Variante | Biomasse (kg) | Production (kg) | Captures (kg) | Effort nominal (km·h) | Effort effectif (km·h) | Pression évitée (km·h) | CPUE nominale | CPUE effective |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sans réserve | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |
| 0 % | 5 924,57829 | 2 430,81906 | 0 | 48 | 0 | 48 | 0 | Indisponible |
| 25 % | 5 924,35046 | 2 430,72575 | 0,13453 | 48 | 12 | 36 | 0,0028 | 0,01121 |
| 50 % | 5 924,12485 | 2 430,63324 | 0,26763 | 48 | 24 | 24 | 0,00558 | 0,01115 |
| 75 % | 5 923,90147 | 2 430,54156 | 0,39932 | 48 | 36 | 12 | 0,00832 | 0,01109 |
| 100 % | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |

[Mesures et preuves structurées](resultats/reprise.json).

L’arrêt expérimental du prélèvement exige une variante compatible. Les résultats disponibles figurent dans le tableau réellement obtenu.

#### Ce qu’il faut montrer aux pêcheurs

Utiliser la sélection de toutes les populations de la démonstration et lire les lignes du comparateur.

#### Questions à poser après la simulation

- Dans quelles conditions une règle commune serait-elle réalisable ?
- Qu’aimeriez-vous observer avant de rouvrir ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 6,231 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 3,564 s | — |

### S20 — Suspendre le moteur pour discuter

#### Question à poser aux pêcheurs

Maintenant que nous avons observé ce résultat, souhaitez-vous modifier quelque chose ?

#### Objectif

Arrêter le calcul à une date acquittée pour discuter.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?interactive=1) · `http://127.0.0.1:4430/guiers-natif?interactive=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Horizon initial (j) | 7 |
| Pirogues de démonstration | 1 |

#### Étapes de manipulation

1. « Initialiser », entrer 0,75 dans « Date cible (j) », cliquer « Avancer jusqu’à la date ». Utiliser « Suspendre le calcul » et lire « Date simulée acquittée ». Saisir 1,5 et cliquer « Reprendre ». À l’écran, date acquittée par le moteur à J0,75. [S20-02-date-cible.png](captures/S20-suspendre/S20-02-date-cible.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Préparation de la simulation interactive · [S20-01-initialisation.png](captures/S20-suspendre/S20-01-initialisation.png) |
| 2 | Date acquittée par le moteur à J0,75 · [S20-02-date-cible.png](captures/S20-suspendre/S20-02-date-cible.png) |
| 3 | Suspension demandée, moteur à la date courante · [S20-03-pause-native.png](captures/S20-suspendre/S20-03-pause-native.png) |
| 4 | Session terminée, observations conservées · [S20-99-terminee.png](captures/S20-suspendre/S20-99-terminee.png) |

#### Résultats réellement obtenus

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 7 | 3 493,759238 | 0 | 5.3521 |
| Avancer jusqu’à la date | 0,75 | 7 | 3 711,639236 | 0,220145 | 40.7266 |
| Suspendre le calcul | 0,75 | 7 | 3 711,639236 | 0,220145 | 40.8217 |
| Reprendre | 1,5 | 7 | 3 939,613909 | 0,529613 | 62.6079 |
| Terminer | 1,5 | 7 | 3 939,613909 | 0,529613 | 63.1783 |

[Consulter fe43ba79-94d5-4d93-905f-bf98974f4c2e](http://127.0.0.1:4430/guiers-natif?interactive=1&session=fe43ba79-94d5-4d93-905f-bf98974f4c2e).

[Mesures et preuves structurées](resultats/reprise.json).

#### Ce qu’il faut montrer aux pêcheurs

Lire la date acquittée dans « Commandes du moteur ». Le bouton « Pause » du lecteur d’archives arrête seulement la consultation.

#### Questions à poser après la simulation

- Quel aspect souhaitez-vous regarder à cette date ?
- Quelle décision voudriez-vous essayer ensuite ?

#### Sauvegarde

Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 2,61 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,1 s à 0,818 s | — |

### S21 — Modifier une règle en cours de simulation

#### Question à poser aux pêcheurs

Quelle règle voudriez-vous essayer à partir de cette date ?

#### Objectif

Soumettre une décision, examiner les conflits et continuer à partir du même état.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?interactive=1) · `http://127.0.0.1:4430/guiers-natif?interactive=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Horizon initial (j) | 7 |
| Pirogues de démonstration | 10 |

#### Étapes de manipulation

1. À J0,75, « Tout le lac », « Régime » strict puis « Examiner les conflits ». Sélectionner ensuite la pression résiduelle, renseigner 50 et une « Proposition et justification », valider et cliquer « Appliquer la décision ». Lire « Chronologie » après reprise. À l’écran, examen de la fermeture stricte au cours du cycle. [S21-02-conflits.png](captures/S21-modifier-regle/S21-02-conflits.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Préparation de la simulation interactive · [S21-01-initialisation.png](captures/S21-modifier-regle/S21-01-initialisation.png) |
| 2 | Examen de la fermeture stricte au cours du cycle · [S21-02-conflits.png](captures/S21-modifier-regle/S21-02-conflits.png) |
| 3 | Décision validée par le moteur et archivée · [S21-03-pression-appliquee.png](captures/S21-modifier-regle/S21-03-pression-appliquee.png) |
| 4 | Chronologie des interventions et dates acquittées · [S21-04-chronologie.png](captures/S21-modifier-regle/S21-04-chronologie.png) |
| 5 | Session terminée, observations conservées · [S21-99-terminee.png](captures/S21-modifier-regle/S21-99-terminee.png) |

#### Résultats réellement obtenus

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 7 | 3 493,759238 | 0 | 13.7481 |
| Avancer jusqu’à la date | 0,75 | 7 | 3 709,793042 | 2,030554 | 49.522800000000004 |
| Examiner les conflits · Pêche incompatible avec la fermeture stricte. Filet #1 en cycle engagé. | 0,75 | 7 | 3 709,793042 | 2,030554 | 49.709700000000005 |
| Examiner les conflits | 0,75 | 7 | 3 709,793042 | 2,030554 | 49.894800000000004 |
| Appliquer la décision | 0,75 | 7 | 3 709,793042 | 2,030554 | 50.3464 |
| Reprendre | 2 | 7 | 4 094,397702 | 3,291882 | 89.9564 |
| Terminer | 2 | 7 | 4 094,397702 | 3,291882 | 91.1235 |

[Consulter 9e5c1a00-4d9d-4fc6-9b26-98f69e7cf457](http://127.0.0.1:4430/guiers-natif?interactive=1&session=9e5c1a00-4d9d-4fc6-9b26-98f69e7cf457).

[Mesures et preuves structurées](resultats/finalisation.json).

#### Ce qu’il faut montrer aux pêcheurs

Montrer le diagnostic de fermeture stricte, puis la règle expérimentale et la « Chronologie ».

#### Questions à poser après la simulation

- Quel délai laisseriez-vous avant l’entrée en vigueur ?
- Que souhaiteriez-vous comparer après la décision ?

#### Sauvegarde

Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 3,708 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,093 s à 0,815 s | — |

### S22 — Modifier les activités futures

#### Question à poser aux pêcheurs

Que pourrait-on changer dans les prochaines sorties ?

#### Objectif

Essayer une suspension, une réactivation ou un changement de calendrier sur le futur.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?interactive=1) · `http://127.0.0.1:4430/guiers-natif?interactive=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Identifiants des pirogues | P001 pour suspendre et réactiver |
| Activité future | Suspendre des pirogues, puis Réactiver des pirogues |
| Nouveau départ (j) | Départ affiché + 1/24 de jour si le cycle est compatible |
| Horizon initial (j) | 7 |
| Pirogues de démonstration | 10 |

#### Étapes de manipulation

1. Dans « Activité future », sélectionner « Suspendre des pirogues », puis « Réactiver des pirogues ». Entrer P001 et valider chaque décision séparément. Déplier « Modifier le calendrier d’un cycle futur » et sélectionner un cycle pour décaler un départ. À l’écran, préparation de la simulation interactive. [S22-01-initialisation.png](captures/S22-activites-futures/S22-01-initialisation.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Préparation de la simulation interactive · [S22-01-initialisation.png](captures/S22-activites-futures/S22-01-initialisation.png) |
| 2 | Décision validée par le moteur et archivée · [S22-02-suspendre-P001.png](captures/S22-activites-futures/S22-02-suspendre-P001.png) |
| 3 | Décision validée par le moteur et archivée · [S22-03-reactiver-P001.png](captures/S22-activites-futures/S22-03-reactiver-P001.png) |
| 4 | Décision validée par le moteur et archivée · [S22-04-decaler-cycle.png](captures/S22-activites-futures/S22-04-decaler-cycle.png) |
| 5 | Session terminée, observations conservées · [S22-99-terminee.png](captures/S22-activites-futures/S22-99-terminee.png) |

#### Résultats réellement obtenus

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 7 | 3 493,759238 | 0 | 13.1432 |
| Avancer jusqu’à la date | 0,75 | 7 | 3 709,793042 | 2,030554 | 61.0775 |
| Examiner les conflits | 0,75 | 7 | 3 709,793042 | 2,030554 | 61.2211 |
| Appliquer la décision | 0,75 | 7 | 3 709,793042 | 2,030554 | 61.3904 |
| Examiner les conflits | 0,75 | 7 | 3 709,793042 | 2,030554 | 61.525 |
| Appliquer la décision | 0,75 | 7 | 3 709,793042 | 2,030554 | 61.841699999999996 |
| Examiner les conflits | 0,75 | 7 | 3 709,793042 | 2,030554 | 61.9237 |
| Appliquer la décision | 0,75 | 7 | 3 709,793042 | 2,030554 | 62.1954 |
| Terminer | 0,75 | 7 | 3 709,793042 | 2,030554 | 63.5018 |

[Consulter 847a051f-7c39-42d5-ac45-6c3d76f0e652](http://127.0.0.1:4430/guiers-natif?interactive=1&session=847a051f-7c39-42d5-ac45-6c3d76f0e652).

[Mesures et preuves structurées](resultats/complements.json).

« Changer de secteur » dépend de la présence d’un filet compatible. « Programmer un cycle supplémentaire » réutilise le programme d’un cycle terminé. Vérifier les actions réellement exécutées ci-dessous.

#### Ce qu’il faut montrer aux pêcheurs

Vérifier la compatibilité, saisir la proposition, puis lire la chronologie.

#### Questions à poser après la simulation

- Quels départs déplaceriez-vous et pour quelle raison ?
- Dans quels cas préféreriez-vous réactiver les sorties ?

#### Sauvegarde

Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 3,621 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,106 s à 0,851 s | — |

### S23 — Prolonger la simulation

#### Question à poser aux pêcheurs

Et si nous observions les conséquences pendant davantage de temps ?

#### Objectif

Ajouter un horizon sans perdre les observations précédentes.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?interactive=1) · `http://127.0.0.1:4430/guiers-natif?interactive=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Horizon initial (j) | 2 |
| Nouvel horizon (j) | 7 puis 14 |
| Date cible (j) | 2, puis 7 et 14 |
| Pirogues de démonstration | 1 |

#### Étapes de manipulation

1. Initialiser à 2 j, avancer à J2. Régler « Nouvel horizon (j) » à 7, cliquer « Prolonger », régler la cible à J7 puis « Reprendre ». Répéter à J14. Consulter « Chronologie ». À l’écran, préparation de la simulation interactive. [S23-01-initialisation.png](captures/S23-prolonger/S23-01-initialisation.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Préparation de la simulation interactive · [S23-01-initialisation.png](captures/S23-prolonger/S23-01-initialisation.png) |
| 2 | Situation au premier horizon de deux jours · [S23-02-horizon-2j.png](captures/S23-prolonger/S23-02-horizon-2j.png) |
| 3 | Date acquittée après continuation vers J7 · [S23-horizon-7j.png](captures/S23-prolonger/S23-horizon-7j.png) |
| 4 | Date acquittée après continuation vers J14 · [S23-horizon-14j.png](captures/S23-prolonger/S23-horizon-14j.png) |
| 5 | Session terminée, observations conservées · [S23-99-terminee.png](captures/S23-prolonger/S23-99-terminee.png) |

#### Résultats réellement obtenus

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 2 | 3 493,759238 | 0 | 6.4533000000000005 |
| Avancer jusqu’à la date | 2 | 2 | 4 097,501912 | 0,529613 | 51.44670000000001 |
| Prolonger | 2 | 7 | 4 097,501912 | 0,529613 | 51.48950000000001 |
| Reprendre | 7 | 7 | 5 921,934999 | 1,869348 | 149.14120000000003 |
| Prolonger | 7 | 14 | 5 921,934999 | 1,869348 | 149.19710000000003 |
| Reprendre | 14 | 14 | 9 101,254368 | 1,869348 | 379.59120000000013 |
| Terminer | 14 | 14 | 9 101,254368 | 1,869348 | 380.27340000000015 |

[Consulter db7ca3ff-7e1a-4b36-9fda-3ff666842a81](http://127.0.0.1:4430/guiers-natif?interactive=1&session=db7ca3ff-7e1a-4b36-9fda-3ff666842a81).

[Mesures et preuves structurées](resultats/reprise.json).

#### Ce qu’il faut montrer aux pêcheurs

Comparer les mêmes indicateurs à J2, J7 et J14 et retrouver les premières lignes de la chronologie.

#### Questions à poser après la simulation

- Quel horizon paraît utile ?
- Quelles activités ajouteriez-vous sur cette période ?

#### Sauvegarde

Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.

#### Durée pratique

Prévoir 5 min avec discussion. Rejeu automatisé total mesuré 3,992 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,103 s à 0,878 s | — |

### S24 — Revenir à un instantané

#### Question à poser aux pêcheurs

À quelle date aimeriez-vous garder une situation pour y revenir ?

#### Objectif

Sauvegarder et restaurer un instantané natif après arrêt de son processus.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?interactive=1) · `http://127.0.0.1:4430/guiers-natif?interactive=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Date cible (j) | 0,75 à la sauvegarde puis 2 après reprise |
| Horizon initial (j) | 7 |
| Pirogues de démonstration | 1 |

#### Étapes de manipulation

1. À J0,75, « Sauvegarder un instantané », « Fermer le processus sauvegardé » puis « Reprendre la session interrompue ». Vérifier la reprise à J0,75, entrer 2 comme date cible et « Reprendre ». À l’écran, instantané sauvegardé, identifiant et restauration. [S24-03-instantane.png](captures/S24-instantane/S24-03-instantane.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Préparation de la simulation interactive · [S24-01-initialisation.png](captures/S24-instantane/S24-01-initialisation.png) |
| 2 | Instantané sauvegardé, identifiant et restauration · [S24-03-instantane.png](captures/S24-instantane/S24-03-instantane.png) |
| 3 | Arrêt du processus sauvegardé · [S24-04-processus-ferme.png](captures/S24-instantane/S24-04-processus-ferme.png) |
| 4 | Nouveau processus rétabli à J0,75 · [S24-05-processus-restaure.png](captures/S24-instantane/S24-05-processus-restaure.png) |
| 5 | Session terminée, observations conservées · [S24-99-terminee.png](captures/S24-instantane/S24-99-terminee.png) |

#### Résultats réellement obtenus

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 7 | 3 493,759238 | 0 | 5.5667 |
| Avancer jusqu’à la date | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.0738 |
| Reprendre la session interrompue | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.086 |
| Reprendre | 2 | 7 | 4 097,501912 | 0,529613 | 60.4372 |
| Terminer | 2 | 7 | 4 097,501912 | 0,529613 | 61.092099999999995 |

[Consulter a090c6b7-4b82-4267-85e4-0b6c87212c13](http://127.0.0.1:4430/guiers-natif?interactive=1&session=a090c6b7-4b82-4267-85e4-0b6c87212c13).

[Consulter 628cfb6d-0c4d-4363-8418-c870fca5440a](http://127.0.0.1:4430/guiers-natif?interactive=1&session=628cfb6d-0c4d-4363-8418-c870fca5440a).

[Mesures et preuves structurées](resultats/reprise.json).

#### Ce qu’il faut montrer aux pêcheurs

Retrouver la date et le contexte de pêche, puis continuer.

#### Questions à poser après la simulation

- Quel événement marque un bon point de retour ?
- Quelles informations voulez-vous retrouver en rouvrant ?

#### Sauvegarde

Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 3,411 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,093 s à 0,726 s | — |

### S25 — Comparer des décisions depuis le même état

#### Question à poser aux pêcheurs

À partir de cette situation, quelle décision souhaitez-vous essayer ?

#### Objectif

Créer des variantes depuis un même instantané.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?interactive=1) · `http://127.0.0.1:4430/guiers-natif?interactive=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Date cible (j) | 0,75 puis 3 |
| Pression (%) | 50 pour B |
| Identifiants des pirogues | P001 pour C |
| Horizon initial (j) | 7 |
| Pirogues de démonstration | 1 |

#### Étapes de manipulation

1. Enregistrer un instantané à J0,75. Pour chaque proposition, rouvrir la session source, sélectionner le même instantané, cliquer « Créer une variante depuis cet instantané », appliquer la décision et continuer. Utiliser « Comparer avec ». À l’écran, instantané sauvegardé, identifiant et restauration. [S25-03-instantane.png](captures/S25-variantes-instantane/S25-03-instantane.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Préparation de la simulation interactive · [S25-01-initialisation.png](captures/S25-variantes-instantane/S25-01-initialisation.png) |
| 2 | Instantané sauvegardé, identifiant et restauration · [S25-03-instantane.png](captures/S25-variantes-instantane/S25-03-instantane.png) |
| 3 | Variante A après le même instantané · [S25-A-resultat.png](captures/S25-variantes-instantane/S25-A-resultat.png) |
| 4 | Décision validée par le moteur et archivée · [S25-B-decision.png](captures/S25-variantes-instantane/S25-B-decision.png) |
| 5 | Variante B après le même instantané · [S25-B-resultat.png](captures/S25-variantes-instantane/S25-B-resultat.png) |
| 6 | Décision validée par le moteur et archivée · [S25-C-decision.png](captures/S25-variantes-instantane/S25-C-decision.png) |
| 7 | Variante C après le même instantané · [S25-C-resultat.png](captures/S25-variantes-instantane/S25-C-resultat.png) |
| 8 | Lecture comparée des trajectoires · [S25-04-trajectoires.png](captures/S25-variantes-instantane/S25-04-trajectoires.png) |

#### Résultats réellement obtenus

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 7 | 3 493,759238 | 0 | 5.8763 |
| Avancer jusqu’à la date | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.6322 |
| Créer une variante depuis cet instantané | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.644000000000002 |
| Reprendre | 3 | 7 | 4 426,56967 | 0,940729 | 85.99770000000002 |
| Terminer | 3 | 7 | 4 426,56967 | 0,940729 | 86.32660000000003 |
| Créer une variante depuis cet instantané | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.6448 |
| Examiner les conflits | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.8022 |
| Appliquer la décision | 0,75 | 7 | 3 711,639236 | 0,220145 | 31.330199999999998 |
| Reprendre | 3 | 7 | 4 426,960428 | 0,585058 | 84.2604 |
| Terminer | 3 | 7 | 4 426,960428 | 0,585058 | 84.561 |
| Créer une variante depuis cet instantané | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.6449 |
| Examiner les conflits | 0,75 | 7 | 3 711,639236 | 0,220145 | 30.753 |
| Appliquer la décision | 0,75 | 7 | 3 711,639236 | 0,220145 | 31.2283 |
| Reprendre | 3 | 7 | 4 426,993034 | 0,529613 | 87.0722 |
| Terminer | 3 | 7 | 4 426,993034 | 0,529613 | 87.8009 |

[Consulter 6f36ee07-4cd6-496d-9e3a-b42f3b037cb4](http://127.0.0.1:4430/guiers-natif?interactive=1&session=6f36ee07-4cd6-496d-9e3a-b42f3b037cb4).

[Consulter c6bc73e8-eb04-4cdf-94e0-6a823b952249](http://127.0.0.1:4430/guiers-natif?interactive=1&session=c6bc73e8-eb04-4cdf-94e0-6a823b952249).

[Consulter 5cfc7026-f877-4d3d-b0cf-c802ca51accf](http://127.0.0.1:4430/guiers-natif?interactive=1&session=5cfc7026-f877-4d3d-b0cf-c802ca51accf).

[Consulter 35186148-7ca3-44da-9ec7-46f786d88392](http://127.0.0.1:4430/guiers-natif?interactive=1&session=35186148-7ca3-44da-9ec7-46f786d88392).

[Mesures et preuves structurées](resultats/finalisation.json).

#### Ce qu’il faut montrer aux pêcheurs

Revenir au même point de départ et lire les trajectoires comparées.

#### Questions à poser après la simulation

- Quels indicateurs comptent le plus pour vous ?
- Quelle variante manque à cette comparaison ?

#### Sauvegarde

Cliquer « Terminer » pour archiver et libérer la place. Retrouver la session dans « Session ou archive » ou avec le lien relevé. « Exporter le journal et les observations » fournit le JSON.

#### Durée pratique

Prévoir 8 min avec discussion. Rejeu automatisé total mesuré 8,671 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,082 s à 0,928 s | — |

### S26 — Comparer plusieurs résolutions

#### Question à poser aux pêcheurs

Le résultat vous paraît-il différent quand on regarde plus finement ?

#### Objectif

Lire trois résultats calculés à H-1000, H-500 et H-250.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?resolution=H-1000#comparaison) · `http://127.0.0.1:4430/guiers-natif?resolution=H-1000#comparaison`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Résolution du modèle écologique | H-1000, H-500, H-250 |
| Horizon (j) | 2 |
| Diffusion | Décochée |

#### Étapes de manipulation

1. Ouvrir le comparateur multirésolution, choisir une maille, régler « Horizon (j) » à 2, décocher « Diffusion » et cliquer « Lancer la simulation ». Les lignes précédentes restent visibles sur la page. À l’écran, comparateur après le calcul sur H-1000. [S26-H-1000.png](captures/S26-comparaison-resolutions/S26-H-1000.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Comparateur après le calcul sur H-1000 · [S26-H-1000.png](captures/S26-comparaison-resolutions/S26-H-1000.png) |
| 2 | Comparateur après le calcul sur H-500 · [S26-H-500.png](captures/S26-comparaison-resolutions/S26-H-500.png) |
| 3 | Comparateur après le calcul sur H-250 · [S26-H-250.png](captures/S26-comparaison-resolutions/S26-H-250.png) |

#### Résultats réellement obtenus

| Mode / maille | Profil diffusif | Horizon (j) | Quantum | Initial (kg) | Final (kg) | Capturé (kg) | Produit (kg) | Résidu (kg) | Calcul natif (ms) | Aller-retour mesuré |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| H-1000 | D = 0,05 km²/j | 2 | 0,00025 | 3 493,759 | 4 122,421 | 0 | 628,6618 | 0,00000000001409717 | 9,6527 | 0,525 s |
| H-500 | D = 0,05 km²/j | 2 | 0,00025 | 3 493,759 | 4 122,421 | 0 | 628,6618 | 0,00000000002228262 | 53,9175 | 0,554 s |
| H-250 | D = 0,05 km²/j | 2 | 0,00025 | 3 493,759 | 4 122,421 | 0 | 628,6618 | 0,00000000004865797 | 162,3341 | 0,875 s |

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

#### Ce qu’il faut montrer aux pêcheurs

Comparer les cartes, la biomasse finale et le temps dans le tableau.

#### Questions à poser après la simulation

- Dans quel secteur avez-vous besoin d’une carte plus fine ?
- Les différences changent-elles votre proposition ?

#### Sauvegarde

Garder les JSON de configuration et l’image du comparateur. Pour des archives, utiliser « Identifiants d’archives » puis « Comparer les archives ». 

#### Durée pratique

Prévoir 5 min avec discussion. Rejeu automatisé total mesuré 2,654 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,525 s à 0,875 s | — |

### S27 — Consulter une grande expérience archivée

#### Question à poser aux pêcheurs

Quel trajet ou quelles prises voulez-vous retrouver ?

#### Objectif

Ouvrir une grande flotte sans déclencher de calcul.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif/experiences) · `http://127.0.0.1:4430/guiers-natif/experiences`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Date simulée | Dernière date du résultat |
| Rechercher une pirogue | P99 ou P999 selon la liste du lecteur |

#### Étapes de manipulation

1. Ouvrir http://127.0.0.1:4430/guiers-natif/experiences?run=c4713bfe-82d7-4520-8f53-4300c315e146, déplacer « Date simulée » à la fin, chercher P99, choisir « Pirogue », déplier « Dates de navigation et émissions du moteur », cliquer « Plein écran ». À l’écran, projection du lecteur · 100 pirogues. [S27-flotte-100-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-100-plein-ecran.png)
2. Ouvrir http://127.0.0.1:4430/guiers-natif/experiences?run=5470ab65-87e8-4683-b387-dc722a46e7a1, déplacer « Date simulée » à la fin, chercher P99, choisir « Pirogue », déplier « Dates de navigation et émissions du moteur », cliquer « Plein écran ». À l’écran, projection du lecteur · 100 pirogues. [S27-flotte-100-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-100-plein-ecran.png)
3. Ouvrir http://127.0.0.1:4430/guiers-natif/experiences?run=7e62dbab-e436-4805-a1f3-fbd66e15d6ff, déplacer « Date simulée » à la fin, chercher P999, choisir « Pirogue », déplier « Dates de navigation et émissions du moteur », cliquer « Plein écran ». À l’écran, projection du lecteur · 100 pirogues. [S27-flotte-100-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-100-plein-ecran.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Dernière date et fiche de P99 · [S27-flotte-100-fiche.png](captures/S27-grandes-archives/S27-flotte-100-fiche.png) |
| 2 | Projection du lecteur · 100 pirogues · [S27-flotte-100-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-100-plein-ecran.png) |
| 3 | Dernière date et fiche de P99 · [S27-flotte-306-fiche.png](captures/S27-grandes-archives/S27-flotte-306-fiche.png) |
| 4 | Projection du lecteur · 306 pirogues · [S27-flotte-306-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-306-plein-ecran.png) |
| 5 | Dernière date et fiche de P999 · [S27-flotte-1000-fiche.png](captures/S27-grandes-archives/S27-flotte-1000-fiche.png) |
| 6 | Projection du lecteur · 1000 pirogues · [S27-flotte-1000-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-1000-plein-ecran.png) |

#### Résultats réellement obtenus

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11H · H-100 · 100 pirogues · 3 cycles | — | 6 013,473422 | — / 100 | 300 | 32,501022 | 14 400 / 14 400 | — |
| 11F · 306 pirogues, trois cycles, navettes et relèves | — | 5 896,167586 | — / 306 | 918 | 16,250124 | 44 064 / 15 666,510877 | — |
| 11F · 1000 pirogues, trois cycles, navettes et relèves | — | 5 895,506678 | — / 1000 | 3000 | 16,54539 | 144 000 / 51 197,747963 | — |

100 pirogues · fiche P99 · lecteur ouvert en 0,59 s · 112 objets vérifiés.

306 pirogues · fiche P99 · lecteur ouvert en 0,796 s · 315 objets vérifiés.

1000 pirogues · fiche P999 · lecteur ouvert en 0,569 s · 1009 objets vérifiés.

Certains libellés de villages et d’accès expérimentaux se chevauchent dans la carte du lecteur. La fiche et le curseur restent accessibles en plein écran.

[Consulter c4713bfe-82d7-4520-8f53-4300c315e146](http://127.0.0.1:4430/guiers-natif/experiences?run=c4713bfe-82d7-4520-8f53-4300c315e146) · 7 jours.

[Consulter 5470ab65-87e8-4683-b387-dc722a46e7a1](http://127.0.0.1:4430/guiers-natif/experiences?run=5470ab65-87e8-4683-b387-dc722a46e7a1) · 7 jours.

[Consulter 7e62dbab-e436-4805-a1f3-fbd66e15d6ff](http://127.0.0.1:4430/guiers-natif/experiences?run=7e62dbab-e436-4805-a1f3-fbd66e15d6ff) · 7 jours.

[Mesures et preuves structurées](resultats/finalisation.json).

La bibliothèque d’archives 11F utilise une cadence fixe. Le lecteur du parcours historique peut présenter d’autres commandes. Les grandes archives restent dans le stockage local Mbane.

#### Ce qu’il faut montrer aux pêcheurs

S’aider du curseur, du plein écran et de la recherche d’une pirogue. Les trois archives sont des témoins distincts, avec leurs propres paramètres.

#### Questions à poser après la simulation

- Quels résultats individuels sont les plus parlants ?
- À quelle date voudriez-vous revenir pour expliquer une différence ?

#### Sauvegarde

Pour un résultat durable, valider l’aperçu et utiliser « Exécuter et archiver ». « Exporter la configuration » fournit le JSON du programme.

#### Durée pratique

Prévoir 5 min avec discussion. Rejeu automatisé total mesuré 22,712 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | 0,569 s à 0,796 s |

### S28 — Enregistrer des propositions

#### Question à poser aux pêcheurs

Comment souhaitez-vous que votre proposition soit écrite ?

#### Objectif

Inscrire les questions, propositions, observations, désaccords et décisions à partir d’exemples anonymes.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif/experiences) · `http://127.0.0.1:4430/guiers-natif/experiences`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Titre de la session | Atelier Mbane — Démonstrations |
| Lieu | Mbane |
| Nature | Parole rapportée ou Observation du chercheur |
| Sujet | Question, Proposition, Observation du résultat, Désaccord, Décision, Question ouverte |

#### Étapes de manipulation

1. Dans « Sessions d’atelier », déplier « Créer une session », remplir « Titre de la session », « Lieu » et « Objectif », puis « Créer la session ». Sélectionner cette session dans « Session courante ». À l’écran, formulaire de création de session fictive. [S28-01-session-formulaire.png](captures/S28-propositions/S28-01-session-formulaire.png)
2. Déplier « Notes, hypothèses et annotations ». Sélectionner « Nature » et « Sujet », remplir « Texte de l’annotation » puis « Ajouter l’annotation ». Réouvrir la page et retrouver les notes de la session. À l’écran, formulaire de création de session fictive. [S28-01-session-formulaire.png](captures/S28-propositions/S28-01-session-formulaire.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Formulaire de création de session fictive · [S28-01-session-formulaire.png](captures/S28-propositions/S28-01-session-formulaire.png) |
| 2 | Annotations fictives dans la session Mbane · [S28-02-annotations-anonymes.png](captures/S28-propositions/S28-02-annotations-anonymes.png) |
| 3 | Session et annotations retrouvées après rechargement · [S28-03-session-reouverte.png](captures/S28-propositions/S28-03-session-reouverte.png) |

#### Résultats réellement obtenus

Note retrouvée « Comment choisir une zone au début d’une sortie ? ».

Note retrouvée « Essayer cinq départs dans chaque secteur. ».

Note retrouvée « Une personne signale que la distance peut modifier le choix. ».

Note retrouvée « Le groupe propose deux façons différentes de répartir les départs. ».

Note retrouvée « Comparer une répartition en deux groupes avec la sortie habituelle. ».

Note retrouvée « Quel autre scénario pourrait-on essayer ? ».

[Consulter 39cd12f4-98c8-4232-bb24-b841a0402b6f](http://127.0.0.1:4430/guiers-natif/experiences).

[Mesures et preuves structurées](resultats/session.json).

La nature de l’annotation et son sujet sont deux champs. Cocher « Privée » pour garder une note interne et vérifier le fichier avant de le remettre.

#### Ce qu’il faut montrer aux pêcheurs

Retrouver les notes dans la même session après réouverture. La case « Privée » est cochée par défaut.

#### Questions à poser après la simulation

- Avez-vous une autre formulation à proposer ?
- Quelles observations souhaitez-vous conserver pour la suite ?

#### Sauvegarde

Les notes sont sauvegardées dans la session locale, séparément des exports publics des exécutions.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 3,565 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S29 — Sauvegarder et partager

#### Question à poser aux pêcheurs

Quelles expériences souhaitez-vous garder pour la prochaine réunion ?

#### Objectif

Conserver les configurations, résultats et comparaisons reproductibles.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif/experiences) · `http://127.0.0.1:4430/guiers-natif/experiences`

#### Configuration à renseigner

Ouvrir le panneau indiqué et suivre les paramètres de la manipulation observée.

#### Étapes de manipulation

1. Pour un CSV global, cliquer « Bilan global CSV ». Pour une comparaison terminée, cliquer « Exporter la comparaison en CSV ». À l’écran, comparaison sauvegardée dans le catalogue. [S29-01-comparaison-enregistree.png](captures/S29-sauvegarder-partager/S29-01-comparaison-enregistree.png)
2. Dans la bibliothèque, ouvrir une exécution. Utiliser « Configuration », « Exporter sans annotations privées », puis « Importer une archive ». Utiliser « Dupliquer la configuration » pour obtenir un brouillon. Sur une exécution, déplier « Notes, hypothèses et annotations », renseigner « Titre » puis « Enregistrer les métadonnées ». À l’écran, comparaison sauvegardée dans le catalogue. [S29-01-comparaison-enregistree.png](captures/S29-sauvegarder-partager/S29-01-comparaison-enregistree.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Comparaison sauvegardée dans le catalogue · [S29-01-comparaison-enregistree.png](captures/S29-sauvegarder-partager/S29-01-comparaison-enregistree.png) |
| 2 | Configuration, intégrité et exports · [S29-02-liens-export.png](captures/S29-sauvegarder-partager/S29-02-liens-export.png) |
| 3 | Archive réimportée et accessible après validation · [S29-03-archive-reimportee.png](captures/S29-sauvegarder-partager/S29-03-archive-reimportee.png) |
| 4 | Brouillon dupliqué et accès au formulaire · [S29-04-brouillon-duplique.png](captures/S29-sauvegarder-partager/S29-04-brouillon-duplique.png) |
| 5 | Exécution de démonstration renommée · [S29-05-execution-renommee.png](captures/S29-sauvegarder-partager/S29-05-execution-renommee.png) |

#### Résultats réellement obtenus

Comparaison enregistrée sous `e1c87fd2-1a49-4e76-a20c-bf84b26eb7dc` pour 3 exécutions.

Archive réimportée sous `23811555-105a-4434-be63-7e7fdf67fa2e`. Voir les exports CSV dans `resultats/`.

Exécution `391bd5fe-e918-4b17-92a2-25b8894c858a` renommée « S29 — Démonstration de renommage · ancien essai S10 en navettes ».

[Mesures et preuves structurées](resultats/complements.json).

#### Ce qu’il faut montrer aux pêcheurs

Télécharger une configuration, exporter une archive sans annotations privées et réimporter le fichier dans la bibliothèque.

#### Questions à poser après la simulation

- Quelles données peuvent être partagées ?
- Comment nommer la configuration pour la reconnaître ensuite ?

#### Sauvegarde

Conserver le JSON, le CSV et le paquet d’archive de démonstration. Pour une sauvegarde du catalogue entier, voir le dépannage.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 5,194 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

### S30 — Stratégies individuelles

#### Question à poser aux pêcheurs

Qu’est-ce qui vous fait choisir une zone, rester au port ou changer de stratégie ?

#### Objectif

Observer les décisions de profils disponibles et le résultat collectif de 10C.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif?atelier=1) · `http://127.0.0.1:4430/guiers-natif?atelier=1`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Profil | Deux pêcheurs pour l’archive 10C |
| Fiche du pêcheur | P002 |

#### Étapes de manipulation

1. Ouvrir « Atelier pêche et décisions ». Explorer « Profil » et « Variante ». Dans « Deux pêcheurs », cliquer « Afficher le résultat historique 10C », puis choisir P002 dans « Fiche du pêcheur ». À l’écran, résultat historique 10C, fiche de P002. [S30-03-fiche-P002.png](captures/S30-strategies/S30-03-fiche-P002.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Choix des profils de décision · [S30-01-profils.png](captures/S30-strategies/S30-01-profils.png) |
| 2 | Résultat du profil de décision courant · [S30-02-decision-native.png](captures/S30-strategies/S30-02-decision-native.png) |
| 3 | Résultat de simulation du profil Choix de la zone · [S30-profil-zone.png](captures/S30-strategies/S30-profil-zone.png) |
| 4 | Résultat de simulation du profil Apprentissage · [S30-profil-memoire.png](captures/S30-strategies/S30-profil-memoire.png) |
| 5 | Résultat de simulation du profil Anticipation · [S30-profil-anticipation.png](captures/S30-strategies/S30-profil-anticipation.png) |
| 6 | Résultat historique 10C, fiche de P002 · [S30-03-fiche-P002.png](captures/S30-strategies/S30-03-fiche-P002.png) |

#### Résultats réellement obtenus

Profils affichés Pêche programmée, Départ selon l’argent disponible, Choix de la zone, Apprentissage, Anticipation, Les poissons se déplacent, Représentation persistante, Deux pêcheurs, Changement de représentation.

Profil courant · 2 décisions restituées en 0,538 s.

Choix de la zone · zone-P0 · 2 décisions restituées en 0,541 s.

Apprentissage · memoire-P2-adaptative · 3 décisions restituées en 0,637 s.

Anticipation · anticipation-M0-1-repeated · 3 décisions restituées en 0,842 s.

[Mesures et preuves structurées](resultats/reflexif.json).

La branche propose des profils réflexifs 10F et le résultat historique 10C. Les résultats de scénarios affichés sont distincts du calcul d’un nouveau modèle personnalisé.

#### Ce qu’il faut montrer aux pêcheurs

Lire le choix d’une pirogue et les éléments affichés dans sa fiche. Les comportements représentent des hypothèses de démonstration.

#### Questions à poser après la simulation

- Qu’est-ce qui expliquerait ce choix sur le lac ?
- Quel comportement voudriez-vous représenter autrement ?

#### Sauvegarde

Le parcours dispose de « Exporter configuration et résultat » et « Recharger un paquet 10F ». Le résultat historique 10C est embarqué dans la livraison.

#### Durée pratique

Prévoir 7 min avec discussion. Rejeu automatisé total mesuré 4,153 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | 0,538 s à 0,842 s | — |

### S31 — Économie de la pêche

#### Question à poser aux pêcheurs

Quels coûts et recettes font changer le choix d’une sortie ?

#### Objectif

Comparer des comptes et modifier une hypothèse de prix.

#### Page à ouvrir

[Ouvrir la page](http://127.0.0.1:4430/guiers-natif) · `http://127.0.0.1:4430/guiers-natif`

#### Configuration à renseigner

| Champ exact dans l’interface | Valeur à renseigner |
| --- | --- |
| Afficher les résultats | Par pirogue active |
| Prix du poisson · FCFA/kg | 3000 |

#### Étapes de manipulation

1. Ouvrir « Économie de la pêche », cliquer « Comparer S0, S1 et S2 ». Dans « Afficher les résultats », sélectionner la présentation par pirogue active. Dans les paramètres, saisir 3000 dans « Prix du poisson » et cliquer « Appliquer les hypothèses ». À l’écran, comparaison par pirogue active. [S31-01-compte-par-actif.png](captures/S31-economie/S31-01-compte-par-actif.png)

| Repère | Écran attendu et capture |
| ---: | --- |
| 1 | Comparaison par pirogue active · [S31-01-compte-par-actif.png](captures/S31-economie/S31-01-compte-par-actif.png) |
| 2 | Prix hypothétique et comparaison économique · [S31-02-prix-modifie.png](captures/S31-economie/S31-02-prix-modifie.png) |
| 3 | Détail du registre d’économie, parcours scientifique · [S31-registre-scientifique.png](captures/S31-economie/S31-registre-scientifique.png) |

#### Résultats réellement obtenus

| Programme | Pirogues actives / configurées | Sorties | Poissons ramenés | Poissons vendus | Distance | Argent obtenu | Dépenses de sortie | Gain de la pêche |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S0 — Concentration · n = 10 | 10 / 10 | 20 | 0,44 kg | 0,44 kg | 44,84 km | 1 322,05 FCFA | 17 692,61 FCFA | −16 370,57 FCFA |
| S1 — Réduction · n = 5 | 5 / 10 | 10 | 0,49 kg | 0,49 kg | 44,84 km | 1 461,67 FCFA | 17 692,61 FCFA | −16 230,94 FCFA |
| S2 — Redistribution · n = 10 | 10 / 10 | 20 | 1,23 kg | 1,23 kg | 111,44 km | 3 702,52 FCFA | 41 004,56 FCFA | −37 302,04 FCFA |

[Mesures et preuves structurées](resultats/derniers-controles.json).

#### Ce qu’il faut montrer aux pêcheurs

Lire les recettes et dépenses dans le panneau « Économie de la pêche ». Les prix saisis sont des hypothèses de démonstration.

#### Questions à poser après la simulation

- Quelles dépenses varient le plus d’une sortie à l’autre ?
- Quelles recettes ou charges manque-t-il dans ce modèle ?

#### Sauvegarde

En mode scientifique, « Exporter l’évaluation et le registre (JSON) ». Le formulaire dispose de « Exporter les paramètres (JSON) ». 

#### Durée pratique

Prévoir 6 min avec discussion. Rejeu automatisé total mesuré 1,487 s.

| Configuration | Calcul ou aller-retour de calcul | Affichage du résultat |
| ---: | ---: | ---: |
| — | — | — |

## Parcours de 30 minutes, 1 heure et 2 heures


| Parcours | Ordre et temps | À préparer | À faire en direct |
| --- | --- | --- | --- |
| 30 minutes | S01 5 min · S04 5 min · S06 5 min · S10/S11 7 min · S18 5 min · S28 3 min | Ouvrir S10 et S11, garder la comparaison des pressions et la session Mbane disponibles. | Repérer les lieux, changer la répartition, lire une sortie, recueillir une proposition. |
| 1 heure | S01/S02 8 min · S04/S05 10 min · S06/S07 10 min · S10/S11/S12 12 min · S20/S21 12 min · S28/S29 8 min | Précharger les trois campagnes et les captures de la relève. Garder un instantané prêt à rouvrir si la mémoire disponible baisse. | Comparer les secteurs et appliquer une proposition de pression en cours de calcul. |
| 2 heures | S01/S02/S03 14 min · S04/S05 13 min · S06/S07/S08 18 min · S09/S10/S11/S12/S13 22 min · S16/S17/S18/S19 20 min · S20–S25 21 min · S27/S28/S29 12 min | Préparer les comparaisons, les grandes archives et la session de notes. Choisir selon les pratiques discutées. | Repérer les secteurs, expliquer le calendrier, discuter une règle, essayer une variante et sauvegarder la proposition. |

Pour le parcours court, demander où se trouvent les lieux familiers, ce qui change quand les pirogues se répartissent et quelle règle le groupe voudrait essayer. Sur une heure, ajouter la question du moment de la relève. Sur deux heures, demander aux participants de décrire leurs choix de départ et ce qu’ils voudraient observer avant de retenir une règle.


## Sauvegarde et préparation hors connexion

Voir le [dépannage de l’atelier](DEPANNAGE_ATELIER.md) et le dossier `configurations/`. Les ressources cartographiques, la simulation native, les archives et les instantanés de démonstration utilisent les services locaux. Le contrôle des navigateurs et des requêtes est dans [qualification-bureau.json](resultats/qualification-bureau.json). Préparer une copie du stockage Mbane en plus du ZIP si l’atelier se tient sur un autre poste.

## Rejouer la collecte

Avec les services Mbane actifs et Chrome installé, depuis la racine du projet, lancer `./build-guiers-tools/node.exe KIT_ATELIER_MBANE/scripts/collecte.mjs S01 S02 S03 S04`. Remplacer les identifiants pour rejouer d’autres scénarios. La collecte crée ses expériences dans le stockage Mbane. Pour les grandes archives, `preparer-archives.mjs` recopie seulement les trois témoins documentés depuis l’API locale précédente. `assembler.mjs` reconstruit les documents à partir des relevés en JSON. Le ZIP contient les scripts, les requêtes utilisées et une archive compacte de réimport, ainsi que les résumés des grandes archives.

## Tableau de vérification

| Scénario | Exécuté | Captures disponibles | Résultat disponible | Limitation éventuelle |
| --- | --- | ---: | --- | --- |
| S01 · Découvrir la carte du lac | exécuté | 7 | Oui | Les villages du paquet local portent des positions indicatives. Un port candidat n’est pas un accès nautique validé. Voir S03 pour la création et l’import. |
| S02 · Changer la précision de la carte | exécuté | 5 | Oui | Temps de mise à disposition de la carte dans Chrome. Aucun calcul à H-50. Privilégier H-1000 ou H-500 en direct pour garder une marge au moment de la projection. |
| S03 · Villages et ports | exécuté | 5 | Oui | La création d’un village depuis ce panneau et l’export d’un paquet complet de villages ne sont pas proposés. L’import de couches SIG est distinct de l’import JSON des ports. Le port test reste « Candidat » et sans accès nautique a |
| S04 · Répartir les poissons | exécuté | 9 | Oui | Les distributions « Concentration au nord », « au centre » et « au sud » constituent les choix régionaux du formulaire. La répartition manuelle utilise des poids relatifs. |
| S05 · Observer les poissons sans pêche | exécuté | 9 | Oui | Les résultats du comparateur écologique courant sont liés à la page ouverte. Conserver le JSON de configuration et les indicateurs de la collecte. |
| S06 · Une pirogue effectue une sortie | exécuté | 11 | Oui | — |
| S07 · Quatre jours d’immersion | exécuté | 6 | Oui | — |
| S08 · Plusieurs cycles de pêche | exécuté | 11 | Oui | Le filet physique et les instances d’opération sont affichés séparément. Changer de secteur se fait via « Destination du cycle » dans la fiche de la pirogue. |
| S09 · Créer une flotte | exécuté | 7 | Oui | Les six effectifs ont été générés. Les grandes lectures proviennent d’archives S27. |
| S10 · Concentration de la pêche | exécuté | 4 | Oui | — |
| S11 · Réduction de la flotte active | exécuté | 4 | Oui | — |
| S12 · Redistribution des activités | exécuté | 4 | Oui | La répartition équilibrée porte sur les cycles générés. Vérifier la distribution affichée et les programmes individuels avant d’annoncer un partage strict de cinq pirogues par zone. |
| S13 · Comparer les efforts | exécuté | 13 | Oui | — |
| S14 · Comparer les immersions | exécuté | 21 | Oui | — |
| S15 · Comparer les longueurs de filet | exécuté | 7 | Oui | Les géométries prédéfinies lient longueur et secteur. L’essai G3 en navettes avec relève à 12 h a donné « horaire impossible ». |
| S16 · Créer une réserve stricte | exécuté | 5 | Oui | Le configurateur historique sélectionne des populations ou deux coins d’un rectangle. Le dessin libre d’un polygone n’a pas été trouvé dans ce parcours. Le rectangle de démonstration peut être hors de la trajectoire du filet. |
| S17 · Fermer puis rouvrir une partie du lac | exécuté | 6 | Oui | Le témoin applique une pression résiduelle temporaire à 50 %. La fermeture stricte et l’interdiction de navigation relèvent du configurateur S16. |
| S18 · Comparer les pressions résiduelles | exécuté | 4 | Oui | À 0 %, les captures et l’effort effectif sont nuls. La valeur « Indisponible » concerne la capture par unité d’effort effectif, dont le dénominateur vaut zéro. |
| S19 · Fermer tout le lac | exécuté | 4 | Oui | L’arrêt expérimental du prélèvement exige une variante compatible. Les résultats disponibles figurent dans le tableau réellement obtenu. |
| S20 · Suspendre le moteur pour discuter | exécuté | 4 | Oui | — |
| S21 · Modifier une règle en cours de simulation | exécuté | 5 | Oui | — |
| S22 · Modifier les activités futures | exécuté | 5 | Oui | « Changer de secteur » dépend de la présence d’un filet compatible. « Programmer un cycle supplémentaire » réutilise le programme d’un cycle terminé. Vérifier les actions réellement exécutées ci-dessous. |
| S23 · Prolonger la simulation | exécuté | 5 | Oui | — |
| S24 · Revenir à un instantané | exécuté | 5 | Oui | — |
| S25 · Comparer des décisions depuis le même état | exécuté | 8 | Oui | — |
| S26 · Comparer plusieurs résolutions | exécuté | 3 | Oui | — |
| S27 · Consulter une grande expérience archivée | exécuté | 6 | Oui | La bibliothèque d’archives 11F utilise une cadence fixe. Le lecteur du parcours historique peut présenter d’autres commandes. Les grandes archives restent dans le stockage local Mbane. |
| S28 · Enregistrer des propositions | exécuté | 3 | Oui | La nature de l’annotation et son sujet sont deux champs. Cocher « Privée » pour garder une note interne et vérifier le fichier avant de le remettre. |
| S29 · Sauvegarder et partager | exécuté | 5 | Oui | — |
| S30 · Stratégies individuelles | exécuté | 6 | Oui | La branche propose des profils réflexifs 10F et le résultat historique 10C. Les résultats de scénarios affichés sont distincts du calcul d’un nouveau modèle personnalisé. |
| S31 · Économie de la pêche | exécuté | 3 | Oui | — |
