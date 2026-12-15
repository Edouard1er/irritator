# Inventaire des ressources de Mbane

L’audit part du commit `f490c494` de `atelier01`. Le [manifeste](resources/mbane/inventory.json) énumère individuellement les 117 fichiers contrôlés, leur taille décompressée, leur SHA-256 et leur mode de stockage. La clé de chaque entrée compressée est son chemin sous `resources/mbane/`, avec le suffixe `.gz`. Les extractions sont vérifiées avant renommage.

## Éléments absents du clone initial

| Origine au 8 décembre | Contenu nécessaire | Installation |
| --- | --- | --- |
| `build-atelier-11h/referentiels/H-{500,250,100,50}` | `manifest.json`, `graph.json`, `metric.json`, `map.geojson` pour chaque résolution, 161 963 932 octets | `build-mbane/data/referentiels` |
| `build-atelier-mbane/correctif-02/scenarios` | Manifeste et MB-C02-01 à 12, 50 976 712 octets | `build-mbane/data/02` |
| `build-atelier-mbane/correctif-03/scenarios` | Manifeste et MB-C03-01 à 06 et 08, 26 852 730 octets | `build-mbane/data/03` |
| `build-atelier-mbane/correctif-05/scenarios` | Manifeste et MB-C05-R01 à R08, 21 480 822 octets | `build-mbane/data/05` |
| `KIT_ATELIER_MBANE/01_SCENARIOS/B_ACTIVITES_DE_PECHE` | `P10_Vingt_pirogues_pendant_cent_jours.mbane.json` et `P11_Quarante_pirogues_pendant_120_jours.mbane.json` explicitement ignorés, 139 484 936 et 116 083 327 octets | Dans le kit, d’après `index.json` |
| `web/apps/frontend/public/build-guiers-7d-2-ui` | 24 résultats JSON et `qualification.md`, lecteurs historiques | Même chemin public, hors Git |
| `web/apps/frontend/public/guiers-atelier-archives` | 8 cartes HTML, `collectif-10c.json` et `index.json`, atelier historique | Même chemin public, hors Git |

Les deux dernières lignes totalisent 73 916 904 octets. Elles maintiennent les autres lecteurs du frontend. Les archives scientifiques sont des entrées stables. Aucun journal, cache npm, exécutable ni environnement virtuel n’est distribué. Les scripts ne dépendent plus de ces répertoires `build-*` historiques pour installer Mbane.

## Ressources présentes et dérivées

- Le kit fournit l’index et 34 fichiers bruts. Avec P10 et P11, il représente 604 102 755 octets. Les 36 originaux restent séparés des résultats personnels. Le catalogue sert deux nouvelles sessions I01 et I02 sous `build-mbane/data/interactive`, produites par le moteur local avec les commandes et décisions du kit. Le rejeu d’un état binaire provenant d’un autre runner reste refusé.
- H-1000, ses liens, ses géométries, la couche de présentation des villages et les contrats de navigation, de pêche et de positionnement sont versionnés dans `web/apps/frontend/public/geography` et `web/packages/contracts`. Les données de base et l’atlas figurent dans `web/apps/frontend/data/geography`. Les fichiers sensibles aux fins de ligne restent protégés par les attributs Git.
- `scripts/prepare-assets.mjs` du frontend prépare l’extrait HydroLAKES public ainsi que Plotly et sa licence depuis npm. Les fichiers `package-lock.json` du backend et du frontend fixent les dépendances téléchargées par `npm ci`. Git récupère les révisions des sous-modules fmt, imgui, rapidjson (dont googletest) et ut. L’entrée historique hayai n’a pas de gitlink actif.
- Les objets C++, les grilles décompressées, les fichiers de suivi et les journaux sont produits sous `build-mbane/`. TypeScript produit `web/dist` et Next.js produit `web/apps/frontend/.next`. Le binaire Node, les anciennes sessions et le venv de `build-guiers-tools` sont facultatifs. Le dossier `.guiers-experiments` et IndexedDB contiennent des données utilisateur qui ne sont jamais publiées.
- Les durées `generation.json`, données locales de terrain, campagnes de diagnostic sans entrée de catalogue, rapports temporaires et fichiers de preuve des anciennes stations restent facultatifs. Les scripts spécialisés sous `scripts/guiers` peuvent nécessiter leurs propres environnements. La procédure normale ne télécharge aucun fond de carte.

## Référentiels et provenance

Les grilles fines sont des versions figées produites avec `scripts/guiers/build_multiresolution.py`. Les manifestes d’origine attestent Python 3.12.16, Shapely 2.2.0, GEOS 3.14.1, pyproj 3.8.0, PROJ 9.8.1 et pyshp 3.1.9. Les conserver évite de changer les identifiants géométriques et les intersections avec une autre version de GEOS. Le recalcul complet du SIG reste une opération de recherche séparée. La décompression restitue tous les octets du lot qualifié. Les sommes de surface recalculées et la connexité sont contrôlées également.

| Grille | Populations | Interfaces | Surface du manifeste en km² | Composantes |
| --- | ---: | ---: | ---: | ---: |
| H-1000 | 449 | 679 | 220,12220797308348 | 1 |
| H-500 | 1 335 | 2 209 | 220,12220797308316 | 1 |
| H-250 | 4 467 | 7 993 | 220,12220797308325 | 1 |
| H-100 | 24 430 | 46 434 | 220,12220797308348 | 1 |
| H-50 | 92 914 | 180 958 | 220,12220797308348 | 1 |

L’extrait du lac de Guiers provient de [HydroLAKES v1.0, objet 1520](https://www.hydrosheds.org/products/hydrolakes), © auteurs HydroLAKES, [Messager et al., 2016](https://doi.org/10.1038/ncomms13603), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Les dérivés comprennent l’extraction, la projection métrique EPSG:32628, le découpage aquatique, les interfaces et la reprojection cartographique. L’archive mondiale reste chez le producteur. Voir les [détails de la source](web/apps/frontend/data/geography/README.md). La couche de présentation `guiers-sig-villages-presentation-corrige.json` déclare le mode `synthetic`. Elle ne justifie aucune redistribution de données de terrain ni aucune validation réglementaire.
