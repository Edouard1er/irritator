# Qualification finale de l’atelier de Mbane

Le kit livre **31 scénarios** et **187 fichiers**, avec 57 captures de l’application et 9 figures scientifiques. Les 12 images du guide court sont repérées dans l’inventaire. Le ZIP se trouve à `D:\these\irritator\KIT_ATELIER_MBANE.zip`. Référence `atelier01` au commit `09ae69328531251b45de8244ba278a21c5f5311f` (correctif 05).

**31/31 rejeux natifs** ont reproduit les séries ou les observations archivées. I01 et I02 ont en outre été importés et rejoués avec un catalogue serveur vide. Le kit comporte 29 scénarios qualifiés et deux parcours partiels. I01 conserve la session quand on passe par **Revenus**. Le tableau y requiert un résultat de campagne. I03 utilise une campagne de remplacement, car la modification interactive d’une réserve géométrique est bloquée par le protocole. Le témoin localisé à diffusion 0,05 km²/j est refusé par le contrôle de domaine numérique. Les documents et la bibliothèque contiennent la variante admissible à 0,005 km²/j.

## Fonctionnalités et parcours

| Onglet | Témoins et contrôles |
| --- | --- |
| Le lac | L01–L05, deux grilles, trois distributions, cinq pas, lecture de la cellule et retour au lac |
| Activités de pêche | P01–P06, calendrier, pirogues superposées, pose, relève, retrait, attente, navigation et débarquement |
| Réserves | R00–R08, pression résiduelle, interdiction stricte, dates, contournement et immobilisation |
| Ports | T01–T02, raccordement expérimental, usages et repositionnement |
| Revenus | E01–E03, comptes par pirogue, pêcheur et flotte, valorisation du débarquement |
| Simulation interactive | I01–I03, pause, lecture passée, suspension de cycles futurs, reprise et secours en campagne |
| Scénarios enregistrés | S01–S03, sauvegarde IndexedDB, duplication et import/export natif |

## Configuration et observations

Le témoin commun utilise 100 000 kg, 800 kg/km², 0,1 j⁻¹, 0,05 km²/j et un quantum de 0,001 kg/km². La graine est 42. La grille principale est H-1000. H-500 est réservée à la comparaison L05 et au témoin de sensibilité du correctif 05. L’horizon principal est de 30 jours et le pas de restitution d’un jour. La série technique vérifie les pas 1, 3, 7, 15 et 30 avec l’observation finale. Les opérations natives gardent leurs heures indépendamment des observations.

Les pirogues disposent d’un filet de 2 km, maille de 50 mm, naviguent à 6 km/h, partent à H6 puis toutes les 48 h, avec une immersion de 24 h et une relève à 12 h. La maille figure dans l’équipement. La dynamique emploie la capturabilité de 0,05 km/j. Les cinq jours de P04–P06, R00–R05, R07–R08 et T01–T02 isolent deux séances et permettent un rejeu court. Deux sessions interactives ont un horizon de sept jours. Hypothèses économiques de base de 1 500 FCFA/kg et 1 000 FCFA par sortie native.

## Résultats scientifiques

L01 suit la solution homogène `B(t)=K/[1+(K/B0−1)e^(−rt)]`, avec K=176 097,77 kg. À J30, l’écart vaut 0,0016 kg sur H-1000 et -0,0543 kg sur H-500. L02 reconstruit son empreinte avec la graine 42. L03 garde à zéro les cellules extérieures. L04 atteint 2 081,89 kg à l’extérieur à J30. Le résidu maximal des bilans contrôlés est 1.62e-09 kg.

P02 et P03 réalisent chacun 150 séances et 7 200 km·h d’effort nominal. Les captures respectives sont 4 212,25 kg et 6 307,52 kg. Le tableau de concentration indique aussi les biomasses de A et B à quatre dates, les distances et les marges. P04 et P05 parcourent 77,71 et 233,12 km, avec six sorties natives comptabilisées et 6 000 FCFA dans les deux cas. P06 garde vingt pirogues et quarante cycles. Proximité et choix aléatoire admissible donnent 2 236,58 et 4 022,79 km dans l’aperçu.

### Décision à J14

Le groupe passe de 39,23 à 25,80 kg par séance entre le premier et le septième départ groupé. Les biomasses de A et B, la biomasse totale, les trajets, les opérations et les stocks concordent jusqu’à J14 aux tolérances du contrôle. Les pirogues sont revenues et les filets sont retirés à J14. Les cycles comparables sont verrouillés. Le découpage des zones est détaillé dans les GeoJSON et les notes d’interprétation. À J30, L01 sans pêche atteint 169 669,52 kg de biomasse libre et D01 167 354,80 kg. La figure C08 compare les trajectoires du lac sur la même échelle.

| Expérience | Biomasse A J14 → J30 (kg) | Biomasse B J14 → J30 (kg) | Capture après J14 (kg) | Pirogues actives après J14 | Séances après J14 | Marge (FCFA) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| D01 | 895,15 → 981,17 | 3 365,68 → 3 843,32 | 2 172,27 | 10 | 80 | 5 868 369 |
| D02 | 895,15 → 1 329,34 | 3 365,68 → 3 844,24 | 1 450,86 | 5 | 40 | 4 906 256 |
| D03 | 895,15 → 1 329,08 | 3 365,68 → 3 070,78 | 3 571,30 | 10 | 80 | 7 966 916 |

Voir `03_RESULTATS/COMPARAISON_DECISIONS.csv` pour les captures cumulées, les quantités déposées, les distances, l’effort et les coûts. `DECISIONS_PIROGUES.csv` donne les comptes de la période successive par pirogue.

### Réserves et revenus

R00–R05 conservent le même périmètre. Les coefficients 25, 50, 75 et 100 % modulent les 960 km·h nominaux dans le périmètre et conservent l’effort hors réserve. R01 interdit les poses incompatibles. Dans cette configuration à placements explicites, le bilan garde 10 pirogues sur vingt. Le témoin complémentaire du correctif 05 laisse le choix des destinations et relève 19 affectations alternatives avec vingt pirogues opérationnelles. La non-régression 02F vérifie séparément le témoin à coefficient nul et contributions nominales maintenues. R06 rejoue une fermeture J7–J21 et un témoin distinct de fermeture après la pose avec filet et stock conservés. Dans R07, les ports sont tirés entre X1 et X2. Les quatre pirogues réalisent les huit séances et P002 emprunte un détour. La distance de flotte passe de 134,51 à 197,88 km. R08 conserve les vingt identités, dont trois au port, avec zéro sortie, distance, débarquement et coût pour ces trois comptes. Le témoin entièrement immobilisé conserve ses vingt identités.

T02 vérifie deux repositionnements de 42,01 km. Les deux pirogues repartent du port du dernier débarquement puis rejoignent le port d’embarquement imposé pour la deuxième séance.

Les trois variantes E partagent le même résultat natif et les mêmes 46,25 kg débarqués. Le prix est de 2 300 FCFA/kg dans E02 et le coût par sortie de 2 500 FCFA dans E03. Une séance de trois sorties doit débarquer 5 kg à 1 500 FCFA/kg pour couvrir ce dernier coût. Les preuves fournissent les écritures dérivées des départs et transferts natifs.

## Contrôles géographiques

GEOS 3.14.1-CAPI-1.20.5 et PROJ en EPSG:32628 ont contrôlé 165,988 traversées dans les résultats de campagne et leurs variantes de restitution, 176 arêtes distinctes et 1,071 poses. Les vérifications portent sur la couverture HydroLAKES, le chaînage des itinéraires, la distance déduite de la vitesse et des durées et les interdictions aux dates traversées. Les tests de terrain restent à réaliser.

## Recette navigateur

- playwright-confirme.json · 10 réussites, 1 échecs et 0 exclus.
- playwright-finale.json · 4 réussites, 5 échecs et 0 exclus.
- playwright-livraison.json · 0 réussites, 1 échecs et 0 exclus.
- playwright-ports-revenus.json · 1 réussites, 0 échecs et 0 exclus.
- playwright-reprise.json · 4 réussites, 1 échecs et 0 exclus.
- playwright-version-livree.json · 19 réussites, 0 échecs et 0 exclus.
- playwright-z-final.json · 19 réussites, 0 échecs et 0 exclus.

Les premières tentatives sont conservées comme preuves des écarts de recette. Le refus Windows de 4 831 838 208 octets demandés pour 3 181 211 648 disponibles s’est produit avec une session de test ouverte. Les parcours ont été repris après sa clôture. Les trois dimensions de projection sont 1366 × 768, 1920 × 1080 et 2560 × 1440.

## Ressources et limites

Les valeurs par scénario sont dans `SYNTHESE_SCENARIOS.csv`. Dans les mesures initiales, L01 prend 1.30 s, P01 0.91 s, une décision D jusqu’à 2.05 s côté HTTP et L05 4.94 s. Les gros fichiers D et P sont préenregistrés. Les budgets adaptatifs configurables sont distincts de la faisabilité physique et de leurs limites de recherche. Aucune limite historique arbitraire n’a été atteinte et aucun plafond n’a été modifié. Le correctif 05 fournit le cas des mêmes itinéraires avec une capture inférieure de 26,64 % en H-500. Le cas uniforme seul ne suffit pas à établir une convergence générale.

## Services et reproduction

- [Bibliothèque de l’atelier](http://127.0.0.1:4420/guiers-natif/atelier-mbane?demo=atelier) · port 4420.
- [Disponibilité API](http://127.0.0.1:4421/api/v1/health) et [identité du moteur](http://127.0.0.1:4421/api/v2/guiers-atelier/status) · port 4421.
- Runner SHA-256 `6bc78c4d0ca80404266fda6567dbaf5a4ef75ddb6e3a31a965d96dd1f1b3bf8d`, protocole 1 et versions de requête 1, 2 et 3. Le runner du correctif 05 a été réutilisé.
- Frontend Next.js et API Fastify compilés dans `D:\these\irritator\build-atelier-mbane\sessions\20261208-073648-4420-3644`. Journaux `web.log`, `api.log`, `compilation-web.log`, `compilation-api.log` et `campagne-temoin.json`.

```powershell
Set-Location 'D:/these/irritator'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
./build-guiers-tools/node.exe scripts/guiers/rejouer-atelier-mbane.mjs http://127.0.0.1:4421 KIT_ATELIER_MBANE/01_SCENARIOS build-atelier-mbane/finale
```

L’archive contient les réponses et les configurations initiales. Les scripts de génération, d’indexation, de rejeu, d’analyse graphique et de contrôle géographique se trouvent dans `scripts/guiers`. Pour reproduire le banc sur un autre poste, copier les fichiers `*-entree.json` des preuves scientifiques dans le sous-dossier `preuves` du dossier passé au vérificateur. La version H-500 livrée est dans `04_PREUVES_QUALIFICATION/CONTROLES_GEOGRAPHIQUES/H-500`. Les anciennes campagnes restent accessibles avec leurs identifiants historiques.
