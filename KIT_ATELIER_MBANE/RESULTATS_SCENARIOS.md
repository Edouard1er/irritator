# Résultats observés

Les temps de calcul natifs sont indiqués quand l’application les publie. Les autres durées proviennent des échanges avec le service local, de l’archivage ou de l’affichage. Les captures affichées sont des quantités de poissons, les liens PNG sont des preuves visuelles. Les fichiers JSON conservent les valeurs et diagnostics récoltés.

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

## S01 — Découvrir la carte du lac

449 éléments de population affichés. Villages visibles Témèye Toucouleur, Thiago, Nder, Mbane, Ndiakhaye, Saneinte, Ngnith, Keur Samba Dia, Ganket Balla, Keur Momar Sarr.

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

[S01-01-carte-et-legende.png](captures/S01-carte/S01-01-carte-et-legende.png) · [S01-02-deplacement.png](captures/S01-carte/S01-02-deplacement.png) · [S01-03-mbane.png](captures/S01-carte/S01-03-mbane.png) · [S01-04-projection.png](captures/S01-carte/S01-04-projection.png) · [S01-05-population.png](captures/S01-carte/S01-05-population.png) · [S01-projection-1366x768.png](captures/S01-carte/S01-projection-1366x768.png) · [S01-projection-2560x1440.png](captures/S01-carte/S01-projection-2560x1440.png)

## S02 — Changer la précision de la carte

| Résolution | Carte utilisable | Largeur de page |
| --- | ---: | ---: |
| H-1000 | 0,105 s | 1920 px |
| H-500 | 0,075 s | 1920 px |
| H-250 | 0,247 s | 1920 px |
| H-100 | 0,844 s | 1920 px |
| H-50 | 4,409 s | 1920 px |

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

[S02-1000.png](captures/S02-resolutions/S02-1000.png) · [S02-500.png](captures/S02-resolutions/S02-500.png) · [S02-250.png](captures/S02-resolutions/S02-250.png) · [S02-100.png](captures/S02-resolutions/S02-100.png) · [S02-50.png](captures/S02-resolutions/S02-50.png)

## S03 — Villages et ports

Port de démonstration exporté dans [S03-ports-demonstration.json](configurations/S03-ports-demonstration.json).

[Mesures et preuves structurées](resultats/derniers-controles.json).

[S03-01-ports.png](captures/S03-villages-ports/S03-01-ports.png) · [S03-02-configuration.png](captures/S03-villages-ports/S03-02-configuration.png) · [S03-03-fiche-candidat.png](captures/S03-villages-ports/S03-03-fiche-candidat.png) · [S03-04-import.png](captures/S03-villages-ports/S03-04-import.png) · [S03-05-couche-SIG-importee.png](captures/S03-villages-ports/S03-05-couche-SIG-importee.png)

## S04 — Répartir les poissons

Réglages observés Distribution historique H, Densité uniforme, Concentration au nord, Concentration au centre, Concentration au sud, Répartition aléatoire reproductible, Poids définis manuellement. Stock gardé à 3 493,759238 kg lors du changement de répartition.

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

[S04-01-etat-initial.png](captures/S04-distributions/S04-01-etat-initial.png) · [S04-distribution-historical.png](captures/S04-distributions/S04-distribution-historical.png) · [S04-distribution-uniform.png](captures/S04-distributions/S04-distribution-uniform.png) · [S04-distribution-north.png](captures/S04-distributions/S04-distribution-north.png) · [S04-distribution-center.png](captures/S04-distributions/S04-distribution-center.png) · [S04-distribution-south.png](captures/S04-distributions/S04-distribution-south.png) · [S04-distribution-random.png](captures/S04-distributions/S04-distribution-random.png) · [S04-distribution-manual.png](captures/S04-distributions/S04-distribution-manual.png) · [S04-06-biomasse-totale.png](captures/S04-distributions/S04-06-biomasse-totale.png)

## S05 — Observer les poissons sans pêche

| Mode / maille | Profil diffusif | Horizon (j) | Quantum | Initial (kg) | Final (kg) | Capturé (kg) | Produit (kg) | Résidu (kg) | Calcul natif (ms) | Aller-retour mesuré |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| croissance · H-1000 | D = 0,05 km²/j | 7 | 0,00025 | 3 493,759 | 6 060,434 | 0 | 2 566,675 | 0,00000000001955414 | 56,8556 | 0,538 s |
| diffusion · H-1000 | D = 0,05 km²/j | 7 | 0,00025 | 3 493,759 | 3 493,759 | 0 | 0 | 0 | 0,8745 | 0,475 s |
| couple · H-1000 | D = 0,05 km²/j | 7 | 0,00025 | 3 493,759 | 6 060,436 | 0 | 2 566,677 | 0,000000000005002221 | 124,6621 | 0,685 s |

Identifiants de calcul direct `c6a2adf8-9fda-43a5-a045-0ef5fe0bfeb0`, `b178a2cc-cb0e-4a40-b40b-c7481fa4346a`, `e11d70b0-f090-45c8-af03-9452e1f1bb04`.

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

[S05-croissance-configuration.png](captures/S05-ecologie/S05-croissance-configuration.png) · [S05-croissance-resultat.png](captures/S05-ecologie/S05-croissance-resultat.png) · [S05-diffusion-configuration.png](captures/S05-ecologie/S05-diffusion-configuration.png) · [S05-diffusion-resultat.png](captures/S05-ecologie/S05-diffusion-resultat.png) · [S05-couple-configuration.png](captures/S05-ecologie/S05-couple-configuration.png) · [S05-couple-resultat.png](captures/S05-ecologie/S05-couple-resultat.png) · [S05-lecture-j0.png](captures/S05-ecologie/S05-lecture-j0.png) · [S05-lecture-fin.png](captures/S05-ecologie/S05-lecture-fin.png) · [S05-lecture-ecologique-1920x1080.png](captures/S05-ecologie/S05-lecture-ecologique-1920x1080.png)

## S06 — Une pirogue effectue une sortie

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S06 — Une sortie | 3 493,759238 | 5 923,68048 | 1 / 1 | 1 | 0,52806 | 48 / — | 0,667 s |

| Opération | Pirogue | Jour simulé | Poissons transférés (kg) |
| --- | --- | ---: | ---: |
| Relève | P001 | 0,796704 | 0,260503 |
| Retrait | P001 | 1,296704 | 0,267553 |

Identifiants de calcul direct `93b7c6c7-1afe-4c62-9c6f-6db7634e973e`.

[Mesures et preuves structurées](resultats/reprise.json).

[S06-01-avant.png](captures/S06-sortie-peche/S06-01-avant.png) · [S06-sortie-configuration.png](captures/S06-sortie-peche/S06-sortie-configuration.png) · [S06-sortie-apercu.png](captures/S06-sortie-peche/S06-sortie-apercu.png) · [S06-sortie-debut.png](captures/S06-sortie-peche/S06-sortie-debut.png) · [S06-sortie-calendrier.png](captures/S06-sortie-peche/S06-sortie-calendrier.png) · [S06-sortie-resultat.png](captures/S06-sortie-peche/S06-sortie-resultat.png) · [S06-lecteur-historique-01-pirogue-vers-le-filet.png](captures/S06-sortie-peche/S06-lecteur-historique-01-pirogue-vers-le-filet.png) · [S06-lecteur-historique-02-filet-actif.png](captures/S06-sortie-peche/S06-lecteur-historique-02-filet-actif.png) · [S06-lecteur-historique-03-pirogue-absente.png](captures/S06-sortie-peche/S06-lecteur-historique-03-pirogue-absente.png) · [S06-lecteur-historique-04-releve.png](captures/S06-sortie-peche/S06-lecteur-historique-04-releve.png) · [S06-lecteur-historique-06-fiche-filet.png](captures/S06-sortie-peche/S06-lecteur-historique-06-fiche-filet.png)

## S07 — Quatre jours d’immersion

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

[S07-01-avant.png](captures/S07-releves-quatre-jours/S07-01-avant.png) · [S07-96h-configuration.png](captures/S07-releves-quatre-jours/S07-96h-configuration.png) · [S07-96h-apercu.png](captures/S07-releves-quatre-jours/S07-96h-apercu.png) · [S07-96h-debut.png](captures/S07-releves-quatre-jours/S07-96h-debut.png) · [S07-96h-calendrier.png](captures/S07-releves-quatre-jours/S07-96h-calendrier.png) · [S07-96h-resultat.png](captures/S07-releves-quatre-jours/S07-96h-resultat.png)

## S08 — Plusieurs cycles de pêche

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S08 — Navettes | 3 493,759238 | 5 921,93551 | 1 / 1 | 3 | 1,86392 | 144 / — | 0,956 s |
| S08 — Sur le site | 3 493,759238 | 5 921,93551 | 1 / 1 | 3 | 1,86392 | 144 / — | 0,836 s |

[Mesures et preuves structurées](resultats/pratiques.json).

[S08-01-avant.png](captures/S08-cycles/S08-01-avant.png) · [S08-navettes-configuration.png](captures/S08-cycles/S08-navettes-configuration.png) · [S08-navettes-apercu.png](captures/S08-cycles/S08-navettes-apercu.png) · [S08-navettes-debut.png](captures/S08-cycles/S08-navettes-debut.png) · [S08-navettes-calendrier.png](captures/S08-cycles/S08-navettes-calendrier.png) · [S08-navettes-resultat.png](captures/S08-cycles/S08-navettes-resultat.png) · [S08-sur-place-configuration.png](captures/S08-cycles/S08-sur-place-configuration.png) · [S08-sur-place-apercu.png](captures/S08-cycles/S08-sur-place-apercu.png) · [S08-sur-place-debut.png](captures/S08-cycles/S08-sur-place-debut.png) · [S08-sur-place-calendrier.png](captures/S08-cycles/S08-sur-place-calendrier.png) · [S08-sur-place-resultat.png](captures/S08-cycles/S08-sur-place-resultat.png)

## S09 — Créer une flotte

Flottes générées 10, 25, 50, 100, 200, 306.

[Mesures et preuves structurées](resultats/pratiques.json).

[S09-flotte-10.png](captures/S09-flotte/S09-flotte-10.png) · [S09-flotte-25.png](captures/S09-flotte/S09-flotte-25.png) · [S09-flotte-50.png](captures/S09-flotte/S09-flotte-50.png) · [S09-flotte-100.png](captures/S09-flotte/S09-flotte-100.png) · [S09-flotte-200.png](captures/S09-flotte/S09-flotte-200.png) · [S09-flotte-306.png](captures/S09-flotte/S09-flotte-306.png) · [S09-edition-P306.png](captures/S09-flotte/S09-edition-P306.png)

## S10 — Concentration de la pêche

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S10 — Concentration de la pêche | 3 493,759238 | 5 907,111921 | 10 / 10 | 30 | 11,778864 | 1 440 / 1 440 | 0,877 s |

[Consulter 23811555-105a-4434-be63-7e7fdf67fa2e](http://127.0.0.1:4430/guiers-natif/experiences?run=23811555-105a-4434-be63-7e7fdf67fa2e) · 7 jours.

[Mesures et preuves structurées](resultats/complements.json).

[S10-01-avant.png](captures/S10-concentration/S10-01-avant.png) · [S10-10-G1-configuration.png](captures/S10-concentration/S10-10-G1-configuration.png) · [S10-10-G1-apercu.png](captures/S10-concentration/S10-10-G1-apercu.png) · [S10-10-G1-archive.png](captures/S10-concentration/S10-10-G1-archive.png)

## S11 — Réduction de la flotte active

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S11 — Réduction de la flotte active | 3 493,759238 | 5 913,706014 | 5 / 10 | 15 | 7,503134 | 720 / 720 | 0,749 s |

[Consulter b96c04eb-5bfb-4916-8570-9980888ecdfb](http://127.0.0.1:4430/guiers-natif/experiences?run=b96c04eb-5bfb-4916-8570-9980888ecdfb) · 7 jours.

[Mesures et preuves structurées](resultats/finalisation.json).

[S11-01-avant.png](captures/S11-flotte-active/S11-01-avant.png) · [S11-5-actives-configuration.png](captures/S11-flotte-active/S11-5-actives-configuration.png) · [S11-5-actives-apercu.png](captures/S11-flotte-active/S11-5-actives-apercu.png) · [S11-5-actives-archive.png](captures/S11-flotte-active/S11-5-actives-archive.png)

## S12 — Redistribution des activités

Modes observés Destination fixe, Destination manuelle, Tirage reproductible, Répartition équilibrée, Répartition personnalisée.

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S12 — Redistribution des activités | 3 493,759238 | 5 876,940624 | 10 / 10 | 30 | 37,709775 | 1 440 / 1 440 | 0,859 s |

[Consulter 88bc09c6-cf2e-4634-b3d5-526c29f148e8](http://127.0.0.1:4430/guiers-natif/experiences?run=88bc09c6-cf2e-4634-b3d5-526c29f148e8) · 7 jours.

[Mesures et preuves structurées](resultats/finalisation.json).

[S12-01-avant.png](captures/S12-redistribution/S12-01-avant.png) · [S12-10-equilibrees-configuration.png](captures/S12-redistribution/S12-10-equilibrees-configuration.png) · [S12-10-equilibrees-apercu.png](captures/S12-redistribution/S12-10-equilibrees-apercu.png) · [S12-10-equilibrees-archive.png](captures/S12-redistribution/S12-10-equilibrees-archive.png)

## S13 — Comparer les efforts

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

[S13-01-avant.png](captures/S13-efforts/S13-01-avant.png) · [S13-flotte-10-configuration.png](captures/S13-efforts/S13-flotte-10-configuration.png) · [S13-flotte-10-apercu.png](captures/S13-efforts/S13-flotte-10-apercu.png) · [S13-flotte-10-archive.png](captures/S13-efforts/S13-flotte-10-archive.png) · [S13-flotte-25-configuration.png](captures/S13-efforts/S13-flotte-25-configuration.png) · [S13-flotte-25-apercu.png](captures/S13-efforts/S13-flotte-25-apercu.png) · [S13-flotte-25-archive.png](captures/S13-efforts/S13-flotte-25-archive.png) · [S13-flotte-50-configuration.png](captures/S13-efforts/S13-flotte-50-configuration.png) · [S13-flotte-50-apercu.png](captures/S13-efforts/S13-flotte-50-apercu.png) · [S13-flotte-50-archive.png](captures/S13-efforts/S13-flotte-50-archive.png) · [S13-flotte-100-configuration.png](captures/S13-efforts/S13-flotte-100-configuration.png) · [S13-flotte-100-apercu.png](captures/S13-efforts/S13-flotte-100-apercu.png) · [S13-flotte-100-archive.png](captures/S13-efforts/S13-flotte-100-archive.png)

## S14 — Comparer les immersions

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S14 — Immersion 12 h | 3 493,759238 | 5 924,12561 | 1 / 1 | 1 | 0,2605 | 24 / — | 0,825 s |
| S14 — Immersion 24 h | 3 493,759238 | 5 923,68048 | 1 / 1 | 1 | 0,52806 | 48 / — | 0,811 s |
| S14 — Immersion 48 h | 3 493,759238 | 5 922,81037 | 1 / 1 | 1 | 1,08624 | 96 / — | 0,839 s |
| S14 — Immersion 96 h | 3 493,759238 | 5 921,13668 | 1 / 1 | 1 | 2,30859 | 192 / — | 1,008 s |

[Mesures et preuves structurées](resultats/pratiques.json).

[S14-01-avant.png](captures/S14-immersions/S14-01-avant.png) · [S14-12h-configuration.png](captures/S14-immersions/S14-12h-configuration.png) · [S14-12h-apercu.png](captures/S14-immersions/S14-12h-apercu.png) · [S14-12h-debut.png](captures/S14-immersions/S14-12h-debut.png) · [S14-12h-calendrier.png](captures/S14-immersions/S14-12h-calendrier.png) · [S14-12h-resultat.png](captures/S14-immersions/S14-12h-resultat.png) · [S14-24h-configuration.png](captures/S14-immersions/S14-24h-configuration.png) · [S14-24h-apercu.png](captures/S14-immersions/S14-24h-apercu.png) · [S14-24h-debut.png](captures/S14-immersions/S14-24h-debut.png) · [S14-24h-calendrier.png](captures/S14-immersions/S14-24h-calendrier.png) · [S14-24h-resultat.png](captures/S14-immersions/S14-24h-resultat.png) · [S14-48h-configuration.png](captures/S14-immersions/S14-48h-configuration.png) · [S14-48h-apercu.png](captures/S14-immersions/S14-48h-apercu.png) · [S14-48h-debut.png](captures/S14-immersions/S14-48h-debut.png) · [S14-48h-calendrier.png](captures/S14-immersions/S14-48h-calendrier.png) · [S14-48h-resultat.png](captures/S14-immersions/S14-48h-resultat.png) · [S14-96h-configuration.png](captures/S14-immersions/S14-96h-configuration.png) · [S14-96h-apercu.png](captures/S14-immersions/S14-96h-apercu.png) · [S14-96h-debut.png](captures/S14-immersions/S14-96h-debut.png) · [S14-96h-calendrier.png](captures/S14-immersions/S14-96h-calendrier.png) · [S14-96h-resultat.png](captures/S14-immersions/S14-96h-resultat.png)

## S15 — Comparer les longueurs de filet

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S15 — G1 2 km sur site | 3 493,759238 | 5 923,68048 | 1 / 1 | 1 | 0,52806 | 48 / — | 0,874 s |
| S15 — G3 1 km sur site | 3 493,759238 | 5 923,18134 | 1 / 1 | 1 | 1,06183 | 24 / — | 0,744 s |

Identifiants de calcul direct `80b78345-053e-4398-8127-b2fc44fe29f0`, `5889d772-7887-4d10-8d32-4a5bb08a884a`.

[Mesures et preuves structurées](resultats/reprise.json).

[S15-01-avant.png](captures/S15-longueurs/S15-01-avant.png) · [S15-2km-configuration.png](captures/S15-longueurs/S15-2km-configuration.png) · [S15-2km-apercu.png](captures/S15-longueurs/S15-2km-apercu.png) · [S15-2km-resultat.png](captures/S15-longueurs/S15-2km-resultat.png) · [S15-1km-configuration.png](captures/S15-longueurs/S15-1km-configuration.png) · [S15-1km-apercu.png](captures/S15-longueurs/S15-1km-apercu.png) · [S15-1km-resultat.png](captures/S15-longueurs/S15-1km-resultat.png)

## S16 — Créer une réserve stricte

Diagnostic observé /api/v2/guiers-campaign/preview · HTTP 422 · {"schemaVersion":1,"status":"failed","error":{"code":"ACTIVE_RESERVE","message":"Interdit — Réserve active · N001-O1 · Destination de pêche interdite (pose N001) · j 0.33 · S16 · fermeture de démonstration (réouverture j 2.00)","restriction":{"stage":"preflight","boatId":"P001","tripId":"N001-O1","netId":"N001","operation":"deploy","siteId":"X2","reason":"destination","fromDay":0.32784033436838184,"toDay":0.32784033436838184,"reserves":[{"id":"R-181ba.

[Mesures et preuves structurées](resultats/derniers-controles.json).

[S16-01-parametres-reserve.png](captures/S16-reserve-stricte/S16-01-parametres-reserve.png) · [S16-02-reserve-validee.png](captures/S16-reserve-stricte/S16-02-reserve-validee.png) · [S16-programme-apercu.png](captures/S16-reserve-stricte/S16-programme-apercu.png) · [S16-04-conflit.png](captures/S16-reserve-stricte/S16-04-conflit.png) · [S16-depart-differe-apercu.png](captures/S16-reserve-stricte/S16-depart-differe-apercu.png)

## S17 — Fermer puis rouvrir une partie du lac

| Essai ou date | Biomasse initiale (kg) | Biomasse lue (kg) | Pirogues actives / inscrites | Cycles | Captures (kg) | Effort nominal / effectif (km·h) | Temps mesuré |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| J0 | — | 3 493,75924 | — / — | 0 | 0 | 0 / 0 | 0,762 s |
| J2 | — | 4 097,57398 | — / — | 1 | 0,46271 | 48 / 42,00251 | 0,762 s |
| J4 | — | 4 774,78348 | — / — | 1 | 0,46271 | 48 / 42,00251 | 0,762 s |

[Mesures et preuves structurées](resultats/derniers-controles.json).

[S17-01-parametres-reserve.png](captures/S17-fermeture-temporaire/S17-01-parametres-reserve.png) · [S17-02-reserve-validee.png](captures/S17-fermeture-temporaire/S17-02-reserve-validee.png) · [S17-temporaire-apercu.png](captures/S17-fermeture-temporaire/S17-temporaire-apercu.png) · [S17-avant.png](captures/S17-fermeture-temporaire/S17-avant.png) · [S17-pendant.png](captures/S17-fermeture-temporaire/S17-pendant.png) · [S17-apres.png](captures/S17-fermeture-temporaire/S17-apres.png)

## S18 — Comparer les pressions résiduelles

| Variante | Biomasse (kg) | Production (kg) | Captures (kg) | Effort nominal (km·h) | Effort effectif (km·h) | Pression évitée (km·h) | CPUE nominale | CPUE effective |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sans réserve | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |
| 0 % | 5 924,57829 | 2 430,81906 | 0 | 48 | 0 | 48 | 0 | Indisponible |
| 25 % | 5 924,35046 | 2 430,72575 | 0,13453 | 48 | 12 | 36 | 0,0028 | 0,01121 |
| 50 % | 5 924,12485 | 2 430,63324 | 0,26763 | 48 | 24 | 24 | 0,00558 | 0,01115 |
| 75 % | 5 923,90147 | 2 430,54156 | 0,39932 | 48 | 36 | 12 | 0,00832 | 0,01109 |
| 100 % | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |

[Mesures et preuves structurées](resultats/reprise.json).

[S18-01-parametres-reserve.png](captures/S18-pressions/S18-01-parametres-reserve.png) · [S18-02-reserve-validee.png](captures/S18-pressions/S18-02-reserve-validee.png) · [S18-regle-apercu.png](captures/S18-pressions/S18-regle-apercu.png) · [S18-04-comparaison.png](captures/S18-pressions/S18-04-comparaison.png)

## S19 — Fermer tout le lac

| Variante | Biomasse (kg) | Production (kg) | Captures (kg) | Effort nominal (km·h) | Effort effectif (km·h) | Pression évitée (km·h) | CPUE nominale | CPUE effective |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sans réserve | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |
| 0 % | 5 924,57829 | 2 430,81906 | 0 | 48 | 0 | 48 | 0 | Indisponible |
| 25 % | 5 924,35046 | 2 430,72575 | 0,13453 | 48 | 12 | 36 | 0,0028 | 0,01121 |
| 50 % | 5 924,12485 | 2 430,63324 | 0,26763 | 48 | 24 | 24 | 0,00558 | 0,01115 |
| 75 % | 5 923,90147 | 2 430,54156 | 0,39932 | 48 | 36 | 12 | 0,00832 | 0,01109 |
| 100 % | 5 923,68033 | 2 430,45071 | 0,52961 | 48 | 48 | 0 | 0,01103 | 0,01103 |

[Mesures et preuves structurées](resultats/reprise.json).

[S19-01-parametres-reserve.png](captures/S19-lac-entier/S19-01-parametres-reserve.png) · [S19-02-reserve-validee.png](captures/S19-lac-entier/S19-02-reserve-validee.png) · [S19-regle-apercu.png](captures/S19-lac-entier/S19-regle-apercu.png) · [S19-04-comparaison.png](captures/S19-lac-entier/S19-04-comparaison.png)

## S20 — Suspendre le moteur pour discuter

| Action | Date acquittée | Horizon | Biomasse libre (kg) | Captures (kg) | Temps natif (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initialiser | 0 | 7 | 3 493,759238 | 0 | 5.3521 |
| Avancer jusqu’à la date | 0,75 | 7 | 3 711,639236 | 0,220145 | 40.7266 |
| Suspendre le calcul | 0,75 | 7 | 3 711,639236 | 0,220145 | 40.8217 |
| Reprendre | 1,5 | 7 | 3 939,613909 | 0,529613 | 62.6079 |
| Terminer | 1,5 | 7 | 3 939,613909 | 0,529613 | 63.1783 |

[Consulter fe43ba79-94d5-4d93-905f-bf98974f4c2e](http://127.0.0.1:4430/guiers-natif?interactive=1&session=fe43ba79-94d5-4d93-905f-bf98974f4c2e).

[Mesures et preuves structurées](resultats/reprise.json).

[S20-01-initialisation.png](captures/S20-suspendre/S20-01-initialisation.png) · [S20-02-date-cible.png](captures/S20-suspendre/S20-02-date-cible.png) · [S20-03-pause-native.png](captures/S20-suspendre/S20-03-pause-native.png) · [S20-99-terminee.png](captures/S20-suspendre/S20-99-terminee.png)

## S21 — Modifier une règle en cours de simulation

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

[S21-01-initialisation.png](captures/S21-modifier-regle/S21-01-initialisation.png) · [S21-02-conflits.png](captures/S21-modifier-regle/S21-02-conflits.png) · [S21-03-pression-appliquee.png](captures/S21-modifier-regle/S21-03-pression-appliquee.png) · [S21-04-chronologie.png](captures/S21-modifier-regle/S21-04-chronologie.png) · [S21-99-terminee.png](captures/S21-modifier-regle/S21-99-terminee.png)

## S22 — Modifier les activités futures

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

[S22-01-initialisation.png](captures/S22-activites-futures/S22-01-initialisation.png) · [S22-02-suspendre-P001.png](captures/S22-activites-futures/S22-02-suspendre-P001.png) · [S22-03-reactiver-P001.png](captures/S22-activites-futures/S22-03-reactiver-P001.png) · [S22-04-decaler-cycle.png](captures/S22-activites-futures/S22-04-decaler-cycle.png) · [S22-99-terminee.png](captures/S22-activites-futures/S22-99-terminee.png)

## S23 — Prolonger la simulation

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

[S23-01-initialisation.png](captures/S23-prolonger/S23-01-initialisation.png) · [S23-02-horizon-2j.png](captures/S23-prolonger/S23-02-horizon-2j.png) · [S23-horizon-7j.png](captures/S23-prolonger/S23-horizon-7j.png) · [S23-horizon-14j.png](captures/S23-prolonger/S23-horizon-14j.png) · [S23-99-terminee.png](captures/S23-prolonger/S23-99-terminee.png)

## S24 — Revenir à un instantané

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

[S24-01-initialisation.png](captures/S24-instantane/S24-01-initialisation.png) · [S24-03-instantane.png](captures/S24-instantane/S24-03-instantane.png) · [S24-04-processus-ferme.png](captures/S24-instantane/S24-04-processus-ferme.png) · [S24-05-processus-restaure.png](captures/S24-instantane/S24-05-processus-restaure.png) · [S24-99-terminee.png](captures/S24-instantane/S24-99-terminee.png)

## S25 — Comparer des décisions depuis le même état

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

[S25-01-initialisation.png](captures/S25-variantes-instantane/S25-01-initialisation.png) · [S25-03-instantane.png](captures/S25-variantes-instantane/S25-03-instantane.png) · [S25-A-resultat.png](captures/S25-variantes-instantane/S25-A-resultat.png) · [S25-B-decision.png](captures/S25-variantes-instantane/S25-B-decision.png) · [S25-B-resultat.png](captures/S25-variantes-instantane/S25-B-resultat.png) · [S25-C-decision.png](captures/S25-variantes-instantane/S25-C-decision.png) · [S25-C-resultat.png](captures/S25-variantes-instantane/S25-C-resultat.png) · [S25-04-trajectoires.png](captures/S25-variantes-instantane/S25-04-trajectoires.png)

## S26 — Comparer plusieurs résolutions

| Mode / maille | Profil diffusif | Horizon (j) | Quantum | Initial (kg) | Final (kg) | Capturé (kg) | Produit (kg) | Résidu (kg) | Calcul natif (ms) | Aller-retour mesuré |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| H-1000 | D = 0,05 km²/j | 2 | 0,00025 | 3 493,759 | 4 122,421 | 0 | 628,6618 | 0,00000000001409717 | 9,6527 | 0,525 s |
| H-500 | D = 0,05 km²/j | 2 | 0,00025 | 3 493,759 | 4 122,421 | 0 | 628,6618 | 0,00000000002228262 | 53,9175 | 0,554 s |
| H-250 | D = 0,05 km²/j | 2 | 0,00025 | 3 493,759 | 4 122,421 | 0 | 628,6618 | 0,00000000004865797 | 162,3341 | 0,875 s |

[Mesures et preuves structurées](resultats/cartes-rejeu.json).

[S26-H-1000.png](captures/S26-comparaison-resolutions/S26-H-1000.png) · [S26-H-500.png](captures/S26-comparaison-resolutions/S26-H-500.png) · [S26-H-250.png](captures/S26-comparaison-resolutions/S26-H-250.png)

## S27 — Consulter une grande expérience archivée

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

[S27-flotte-100-fiche.png](captures/S27-grandes-archives/S27-flotte-100-fiche.png) · [S27-flotte-100-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-100-plein-ecran.png) · [S27-flotte-306-fiche.png](captures/S27-grandes-archives/S27-flotte-306-fiche.png) · [S27-flotte-306-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-306-plein-ecran.png) · [S27-flotte-1000-fiche.png](captures/S27-grandes-archives/S27-flotte-1000-fiche.png) · [S27-flotte-1000-plein-ecran.png](captures/S27-grandes-archives/S27-flotte-1000-plein-ecran.png)

## S28 — Enregistrer des propositions

Note retrouvée « Comment choisir une zone au début d’une sortie ? ».

Note retrouvée « Essayer cinq départs dans chaque secteur. ».

Note retrouvée « Une personne signale que la distance peut modifier le choix. ».

Note retrouvée « Le groupe propose deux façons différentes de répartir les départs. ».

Note retrouvée « Comparer une répartition en deux groupes avec la sortie habituelle. ».

Note retrouvée « Quel autre scénario pourrait-on essayer ? ».

[Consulter 39cd12f4-98c8-4232-bb24-b841a0402b6f](http://127.0.0.1:4430/guiers-natif/experiences).

[Mesures et preuves structurées](resultats/session.json).

[S28-01-session-formulaire.png](captures/S28-propositions/S28-01-session-formulaire.png) · [S28-02-annotations-anonymes.png](captures/S28-propositions/S28-02-annotations-anonymes.png) · [S28-03-session-reouverte.png](captures/S28-propositions/S28-03-session-reouverte.png)

## S29 — Sauvegarder et partager

Comparaison enregistrée sous `e1c87fd2-1a49-4e76-a20c-bf84b26eb7dc` pour 3 exécutions.

Archive réimportée sous `23811555-105a-4434-be63-7e7fdf67fa2e`. Voir les exports CSV dans `resultats/`.

Exécution `391bd5fe-e918-4b17-92a2-25b8894c858a` renommée « S29 — Démonstration de renommage · ancien essai S10 en navettes ».

[Mesures et preuves structurées](resultats/complements.json).

[S29-01-comparaison-enregistree.png](captures/S29-sauvegarder-partager/S29-01-comparaison-enregistree.png) · [S29-02-liens-export.png](captures/S29-sauvegarder-partager/S29-02-liens-export.png) · [S29-03-archive-reimportee.png](captures/S29-sauvegarder-partager/S29-03-archive-reimportee.png) · [S29-04-brouillon-duplique.png](captures/S29-sauvegarder-partager/S29-04-brouillon-duplique.png) · [S29-05-execution-renommee.png](captures/S29-sauvegarder-partager/S29-05-execution-renommee.png)

## S30 — Stratégies individuelles

Profils affichés Pêche programmée, Départ selon l’argent disponible, Choix de la zone, Apprentissage, Anticipation, Les poissons se déplacent, Représentation persistante, Deux pêcheurs, Changement de représentation.

Profil courant · 2 décisions restituées en 0,538 s.

Choix de la zone · zone-P0 · 2 décisions restituées en 0,541 s.

Apprentissage · memoire-P2-adaptative · 3 décisions restituées en 0,637 s.

Anticipation · anticipation-M0-1-repeated · 3 décisions restituées en 0,842 s.

[Mesures et preuves structurées](resultats/reflexif.json).

[S30-01-profils.png](captures/S30-strategies/S30-01-profils.png) · [S30-02-decision-native.png](captures/S30-strategies/S30-02-decision-native.png) · [S30-profil-zone.png](captures/S30-strategies/S30-profil-zone.png) · [S30-profil-memoire.png](captures/S30-strategies/S30-profil-memoire.png) · [S30-profil-anticipation.png](captures/S30-strategies/S30-profil-anticipation.png) · [S30-03-fiche-P002.png](captures/S30-strategies/S30-03-fiche-P002.png)

## S31 — Économie de la pêche

| Programme | Pirogues actives / configurées | Sorties | Poissons ramenés | Poissons vendus | Distance | Argent obtenu | Dépenses de sortie | Gain de la pêche |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S0 — Concentration · n = 10 | 10 / 10 | 20 | 0,44 kg | 0,44 kg | 44,84 km | 1 322,05 FCFA | 17 692,61 FCFA | −16 370,57 FCFA |
| S1 — Réduction · n = 5 | 5 / 10 | 10 | 0,49 kg | 0,49 kg | 44,84 km | 1 461,67 FCFA | 17 692,61 FCFA | −16 230,94 FCFA |
| S2 — Redistribution · n = 10 | 10 / 10 | 20 | 1,23 kg | 1,23 kg | 111,44 km | 3 702,52 FCFA | 41 004,56 FCFA | −37 302,04 FCFA |

[Mesures et preuves structurées](resultats/derniers-controles.json).

[S31-01-compte-par-actif.png](captures/S31-economie/S31-01-compte-par-actif.png) · [S31-02-prix-modifie.png](captures/S31-economie/S31-02-prix-modifie.png) · [S31-registre-scientifique.png](captures/S31-economie/S31-registre-scientifique.png)
