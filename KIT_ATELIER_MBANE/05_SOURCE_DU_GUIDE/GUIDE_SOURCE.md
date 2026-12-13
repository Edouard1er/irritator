# Source du guide illustré

Le guide peut tenir en cinq pages. Utiliser les douze captures marquées « Guide court » dans l’inventaire. Les références d’image désignent leurs noms dans `02_CAPTURES`. Les figures C01 à C07 constituent des analyses séparées des calculs natifs.

## Page 1 — Se repérer et retrouver une expérience

**Scénarios enregistrés** rassemble la **Bibliothèque de l’atelier**, les **Campagnes de qualification** historiques et les copies enregistrées dans ce navigateur. Déplier **Le lac**, puis cliquer **Ouvrir L01**. L’onglet de lecture s’ouvre avec les paramètres et la série native. Revenir avec **Charger**. Pour tester une hypothèse, choisir **Enregistrer sous…** ou **Dupliquer** dans le tableau personnel. **Exporter** donne un fichier `.mbane.json` et **Importer** le charge dans une autre bibliothèque.

En cas de doute sur la version ouverte, contrôler le champ **Nom du scénario** et rouvrir la référence par son identifiant. Pour projeter la carte, cliquer **Plein écran · Carte de l’atelier** et quitter avec Échap. Les flèches parcourent les onglets au clavier.

Images A01, S01 à S07 et Projection_1920x1080.

## Page 2 — Le lac

**Le lac** montre la densité, la biomasse et la croissance. Ouvrir L01 et afficher **Paramètres de biomasse**. Les champs **Distribution initiale**, **Biomasse initiale (kg)**, **Capacité K (kg/km²)**, **Croissance r (j⁻¹)**, **Diffusivité (km²/j)** et **Quantum (kg/km²)** définissent le calcul. **Résolution**, **Horizon (j)** et **Pas d’observation (j)** règlent la grille, la durée et la lecture. Choisir **Simuler**, puis comparer J0, J7, J15 et J30. Sélectionner une cellule et choisir **Tout le lac** pour revenir à la courbe globale. **Couches de la carte** propose aussi **Identifiant de cellule** et **Sélectionner la cellule**.

Pour L03 et L04, **Sélectionner sur la carte** puis **Terminer la sélection** permettent de préparer une zone initiale. En cas de refus numérique, rouvrir L04 et reprendre sa configuration vérifiée. Observer les densités locales et la biomasse située hors de la zone initiale.

Dans la fiche de cellule, déplacer le **Curseur temporel** pour voir la courbe se construire à mesure que les observations sont lues. À J0, seul le point initial est visible. En revenant à une date antérieure, la courbe se raccourcit. L’axe horizontal conserve l’horizon du scénario et le point coloré marque la dernière observation disponible.

Images L01 à L10. Figure C01.

## Page 3 — Activités de pêche et ports

**Activités de pêche** prépare les itinéraires et la succession pose, relève, retrait et débarquement. Ouvrir P01. Dans **Configurer la flotte**, consulter **Mode de départ**, **Mode de débarquement** et **Mode des zones de pêche**. Après une modification du modèle collectif, choisir **Générer la flotte**, puis **Aperçu**. Examiner le **Calendrier de campagne** et **Flotte de pêche**, puis **Lancer la campagne**. Déplacer le **Curseur temporel** entre deux jours pour suivre une pirogue ou un filet. Cliquer **P001** dans la flotte pour ouvrir sa fiche, puis **Modifier le programme de P001** si un réglage individuel est nécessaire. Observer les identités immobilisées dans le **Bilan de génération** de R08.

**Ports** permet de nommer un lieu et d’associer un raccordement. Dans T01, essayer **Ajouter un port**, positionner le point sur la carte, choisir **Nom du port**, **Type de port** et **Point d’accès expérimental**, puis **Adopter cette position de rive** et **Enregistrer le port**. Le message **Accès nautique utilisable** indique que le raccordement est admissible pour la simulation. En cas de port supprimé ou d’usage incompatible, choisir à nouveau un port admissible dans la pirogue concernée, puis refaire l’aperçu.

Pour une pêche sur tout l’horizon, garder **Répéter jusqu’à la fin de la simulation**. Dans **Organisation des départs**, choisir un intervalle, un calendrier hebdomadaire ou un départ après retour et repos. Les créneaux hebdomadaires sont exprimés en heures UTC à partir du lundi à 0 h. Le tableau montre les départs théoriques et le **Bilan de génération** donne les séances et cycles retenus, les annulations et les débarquements prévus. Pour prévoir deux séances ponctuelles, désactiver la répétition et saisir deux séances. Les scénarios P07, P08 et P09 permettent de comparer des programmes récurrents sur 30 jours, sur 100 jours et à quatre séances par semaine. Ouvrir P10 ou P11 pour le travail de longue durée avec 20 ou 40 pirogues.

Après une simulation réussie, la vue rejoint la carte et son lecteur. Cliquer **Carte uniquement** pour dégager la carte, puis sélectionner une pirogue ou une cellule directement dans la carte. **Afficher les panneaux** restaure les panneaux tels qu’ils étaient avant la bascule. **Tout replier** et **Tout développer** agissent sur les panneaux de l’onglet. Un bouton de diagnostic permet de retrouver les erreurs bloquantes ou les séances annulées. L’option **Afficher uniquement la carte après simulation** s’applique aux prochaines campagnes réussies.

Images P01 à P20 et T01 à T05. Figures C02, C03 et C04.

## Page 4 — Réserves et comptes

**Réserves** règle les activités permises à l’intérieur d’un périmètre. Ouvrir R03 ou R07. Utiliser **Créer une réserve** et **Périmètre d’une zone de pêche**, ou **Tracer le périmètre sur la carte** suivi de **Fermer le polygone**. Saisir **Nom de la réserve**, **Fermeture**, **Politique** et **Régime d’application**. En **Pression de pêche résiduelle**, indiquer la pression maintenue en pourcentage. Cliquer **Valider la réserve**, puis refaire **Aperçu** dans **Activités de pêche**. En cas de restriction, ouvrir le bilan de génération et examiner la destination proposée, le détour ou le maintien au port. Comparer l’**Effort nominal** et l’**Effort effectif** à la date lue.

**Revenus** restitue les quantités débarquées et les comptes. Ouvrir E01, puis **Aller à la fin**. Modifier **Prix du poisson (FCFA/kg)** ou **Coût total par sortie (FCFA)**. **Afficher les cumuls** permet de lire **Par pirogue** ou **Par pêcheur**. Vérifier la date de lecture et les débarquements si un revenu est nul à l’écran.

Ouvrir P06 depuis la bibliothèque, puis **Revenus**, pour comparer plusieurs pirogues. Les graphiques montrent le brut, le revenu après coût, les débarquements et une comparaison groupée du brut, des coûts et de l’après coût. **Graphiques précédents** et **Graphiques suivants** parcourent les groupes de dix. Le tableau conserve l’ensemble des comptes. Cliquer une ligne ou une barre pour afficher les cumuls et le nombre de sorties de la pirogue ou du pêcheur. Avec le **Curseur temporel**, comparer J2 et la fin de la campagne. La courbe après coût baisse au départ lorsque les frais sont comptabilisés, puis monte au moment des ventes. Le débarqué cumulé avance par paliers aux dates des débarquements.

Images R01 à R08 et E01 à E10. Figures C05 à C07.

## Page 5 — Simulation interactive

**Simulation interactive** permet de décider à une date calculée. Ouvrir I01 pour consulter son journal. **Rejouer depuis l’observation** ouvre une variante à l’observation choisie. Pour partir de J0, importer la configuration initiale I01 jointe dans les preuves et cliquer **Lancer la simulation**. Choisir **Pause** avant de discuter. Avec **Début** et **Dernière date calculée**, distinguer la consultation de l’historique de la date d’une intervention. Choisir **Suspendre les cycles d’une pirogue**, puis **Pirogue concernée** et **Appliquer l’intervention**. Choisir **Reprendre** et comparer les captures. **Clore la session** libère le calcul tout en conservant les observations.

Si **Appliquer l’intervention** est grisé, revenir à **Dernière date calculée** et mettre en pause. Pour une fermeture polygonale utiliser le scénario I03, qui s’ouvre dans **Réserves** avec un résultat de campagne.

Images I01 à I07.
