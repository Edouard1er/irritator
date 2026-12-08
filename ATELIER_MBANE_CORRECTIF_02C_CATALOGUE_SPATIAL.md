# Atelier à Mbane · 02C · Catalogue spatial

Le catalogue ajoute 20 ports d’embarquement et de débarquement, 20 zones polygonales expérimentales et 40 placements de filets de 1 ou 2 km. Il conserve les accès X1 à X4 et les placements historiques. Chaque port dispose d’un nœud et d’une arête de raccordement propres. Chaque arête est couverte par HydroLAKES H. Les seules fonctions des zones sont associées à la pêche. L’atelier les affiche en ocre, indépendamment des points de port et des hachures de réserve.

Les ports sont des positions expérimentales sur HydroLAKES à valider sur le terrain. La position de départ modélisée est légèrement en eau. La rive, la géométrie du raccordement et la position du repère utilisé figurent dans l’inventaire. Le planificateur utilise le point en eau. Les sources documentent le voisinage des repères et l’historique de la pêche. [CSE 2020, tableau 8](https://www.cse.sn/wp-content/uploads/2026/05/4_CSE_Rapport-sur-l_Etat-de-l_Environnement_Edition-2020-1.pdf#page=64) · [Diouf et Ngom, 2016, figure 21](https://cda-omvs.org/wp-content/uploads/2017/05/14516-Reserve-du-Ndiael_Rapport-ichtyologie_peche-Guiers-Ndiael.pdf#page=40) · [OLAC](https://www.olac.sn/reseau-hydrographique/le-lac-de-guiers) · [SAED](https://www.saed.sn/delegation-de-lac)

Les distances maximales entre les repères retenus et le bord historique sont de 700 m dans le protocole de sélection. Les coordonnées de Guéou, Thiago, Guidick et Yamané examinées sont trop éloignées. Les secteurs de rive géométriques portent des noms descriptifs. Les candidats sans coordonnées assez étayées pour cet usage restent à examiner. La séparation minimale entre ports du catalogue est de 455,19 m. [Décisions par repère et contrôle indépendant](build-atelier-mbane/correctif-02/audit-geographique-02c.json)

| Port | Repère | Longitude / latitude WGS84 | Arête |
| --- | --- | --- | --- |
| PORT01 | Mbane | −15,803361 / 16,271411 | GP01 |
| PORT02 | Saneinte | −15,802050 / 16,241502 | GP02 |
| PORT03 | Ngnith | −15,902054 / 16,185481 | GP03 |
| PORT04 | Tess–Nder | −15,855563 / 16,245345 | GP04 |
| PORT05 | Keur Momar Sarr | −15,968979 / 15,952790 | GP05 |
| PORT06 | Mbane Sud | −15,799443 / 16,254340 | GP06 |
| PORT07 | Témèye Toucouleur | −15,776126 / 16,332213 | GP07 |
| PORT08 | Ndiakhaye | −15,825841 / 16,191679 | GP08 |
| PORT09 | Keur Samba Dia | −15,945540 / 16,110558 | GP09 |
| PORT10 | Ganket Balla | −15,924789 / 15,996853 | GP10 |
| PORT11 | Rive Ouest 1 | −15,819320 / 16,354234 | GP11 |
| PORT12 | Rive Est 1 | −15,784651 / 16,354287 | GP12 |
| PORT13 | Rive Ouest 2 | −15,841382 / 16,299149 | GP13 |
| PORT14 | Rive Est 2 | −15,795014 / 16,299719 | GP14 |
| PORT15 | Rive Ouest 3 | −15,855231 / 16,241240 | GP15 |
| PORT16 | Rive Est 3 | −15,801458 / 16,245576 | GP16 |
| PORT17 | Rive Ouest 4 | −15,901909 / 16,189600 | GP17 |
| PORT18 | Rive Est 4 | −15,855297 / 16,189797 | GP18 |
| PORT19 | Rive Ouest 5 | −15,921580 / 16,134841 | GP19 |
| PORT20 | Rive Est 5 | −15,884913 / 16,135359 | GP20 |

Les zones sont constituées à partir des placements nautiques déjà qualifiés. Leur inventaire GeoJSON contient les polygones, les lignes de filets, les statuts, les provenances et les accès. L’API ajoute ses sites et géométries au catalogue de campagne et réserve les routes historiques à leurs propres catalogues. La réintersection des filets utilise les populations H-500 identifiées par l’empreinte SIG. H-250 conserve ses placements historiques. [Inventaire GeoJSON](web/apps/frontend/data/geography/guiers-mbane-reference.geojson) · [Contrat et géométries compilés](web/packages/contracts/guiers-mbane-spatial.json)

## Vérification

| Résultat natif | H-1000 | H-500 |
| --- | --- | --- |
| Identifiant | `3b77953a-1d18-4814-ac61-3083ea535233` | `e4b6754d-3144-44c5-b7aa-808ac5d2e762` |
| Ports / zones / pirogues | 20 / 20 / 20 | 20 / 20 / 20 |
| Effort | 480 km·h | 480 km·h |
| Captures | 16,54 kg | 16,38 kg |
| Résidu maximal | 1,23 × 10⁻¹¹ kg | 3,96 × 10⁻¹¹ kg |
| Réponse | 5 872 787 octets | 13 299 519 octets |

Les trajectoires, longueurs et géométries des filets correspondent exactement entre résolutions. Les cellules d’intersection sont propres à chaque maillage. L’audit indépendant vérifie en UTM les 1 500 arêtes, les vingt zones et les quarante filets. Le rapport navigateur contient des captures en plein écran aux trois dimensions prescrites. [Preuves natives](build-atelier-mbane/correctif-02/verification-02c.json) · [Captures et recette Chrome](build-atelier-mbane/correctif-02/playwright-final.json)

## Reproduction

```powershell
python scripts/guiers/build_mbane_spatial.py --reference build-atelier-11h/referentiels/H-500 --out web/packages/contracts/guiers-mbane-spatial.json --inventory web/apps/frontend/data/geography/guiers-mbane-reference.geojson
python scripts/guiers/audit_mbane_spatial.py --out build-atelier-mbane/correctif-02/audit-geographique-02c.json
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-02c.mjs http://127.0.0.1:4421 build-atelier-mbane/correctif-02/verification-02c.json
```

Le générateur reprend les fonctions de qualification des géométries nautiques et d’intersection des filets. La campagne native, les éditeurs de ports et les archives utilisent les mêmes points d’entrée qu’en 02B. La bathymétrie, la largeur navigable et l’usage effectif des approches restent à confirmer sur place.
