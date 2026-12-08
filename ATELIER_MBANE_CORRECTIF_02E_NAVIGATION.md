# Atelier à Mbane · 02E · Qualification nautique

Le domaine de calcul repose sur HydroLAKES v1.0, lac de Guiers Hylak_id 1520, contour SWBD. Le calcul travaille en UTM 28N, EPSG:32628. Les coordonnées à l’écran et le fichier d’échange utilisent WGS84. La surface de référence est de 220,122207973 km². Le contour historique représente les conditions du relevé et de sa généralisation. Les polygones et leurs trous définissent le domaine humide. [Provenance et limites SIG](web/apps/frontend/data/geography/README.md)

Le graphe à triangulation contrainte et les nouvelles approches des ports sont indépendants des grilles H-1000 et H-500. Le planificateur existant emprunte les arêtes admissibles, puis calcule leurs durées à partir des longueurs et des vitesses. La restitution utilise les émissions natives d’entrée et de sortie de tronçon. L’interpolation parcourt successivement les jambes de chaque arête. Le lecteur garde l’attente et le stationnement, y compris avec un pas d’observation de 30 jours. Les symboles superposés utilisent le regroupement inspectable existant.

## Contrôles géographiques et distances

- Le contrôle indépendant Shapely/PROJ vérifie tous les nœuds et les 1 500 arêtes contre le domaine HydroLAKES. Le contrôle compare les longueurs UTM aux distances géodésiques WGS84, avec un écart relatif maximal de 0,033 %. Les polylignes d’affichage ont été densifiées à moins de six mètres entre points avant contrôle en UTM. Le test de couverture du domaine n’utilise aucun tampon. Deux cordes directes reliant des nœuds humides traverseraient la terre. Les polylignes effectivement utilisées restent couvertes. [Audit spatial](build-atelier-mbane/correctif-02/audit-geographique-02e.json)
- Les 1 600 couples orientés entre ports et zones sont accessibles sur le graphe, y compris les déplacements entre sites de pêche. Le planificateur rejette une campagne lorsque le raccordement de PORT01 est bloqué. Les routes natives exécutées sur les deux grilles satisfont la continuité, les distances par arête et les durées. [Liaisons et refus d’accès](build-atelier-mbane/correctif-02/liaisons-02e.json) · [Campagnes natives](build-atelier-mbane/correctif-02/verification-02c.json)
- Le rejeu du correctif 01 confirme les ports distincts, les archives, le rejet d’un accès isolé et les 3 962,97 km cumulés du témoin CP06 pour vingt cycles. Les programmes répètent des sorties vers deux zones, utilisent des retours temporaires et comprennent un repositionnement. Les longues distances reflètent les programmes et les détours du graphe de référence. Les relevés de navigation de terrain restent nécessaires pour estimer leur plausibilité comportementale. [Non-régressions CP01 à CP08](build-atelier-mbane/correctif-02/verification-cp01-cp08.json)

| Campagne à 30 séances | Distance minimale (km) | Maximale | Moyenne | Médiane |
| --- | ---: | ---: | ---: | ---: |
| Trajet | 21,59 | 248,69 | 102,53 | 92,70 |
| Séance | 150,85 | 303,84 | 205,05 | 196,85 |
| Pirogue | 545,82 | 651,54 | 615,16 | 636,64 |

Ces distances décrivent la campagne synthétique D05. Le domaine géographique qualifié garantit la couverture par HydroLAKES pour les trajets examinés. La profondeur, la végétation, les autorisations locales et les contraintes des pirogues restent des questions de terrain.

L’atelier réutilise `guiers-mobility.ts` et `mbane-map.tsx` pour lire les trajectoires et leur chronologie. Le graphe et les nouvelles approches sont décrits par `guiers-mbane-spatial.ts` et son JSON. L’audit 02E ajoute `audit_mbane_spatial.py` et `verifier-geographie-mbane-02.mjs`. Il exploite les dates, distances et poly­lignes des contrats de campagne et de mobilité existants. Les parcours Chrome ont aussi vérifié la projection aux trois tailles avec les noms, la légende et les trajectoires. [Rapport Playwright](build-atelier-mbane/correctif-02/playwright-final.json) · [Capture des trajectoires et des débarquements](<build-atelier-mbane/correctif-02/playwright-final/atelier-mbane-ports-Ports--f8a93-ective-export-et-rejeu-réel/debarquements-1920.png>)

## Reproduction

```powershell
python scripts/guiers/audit_mbane_spatial.py --native build-atelier-mbane/correctif-02/verification-02d.json --out build-atelier-mbane/correctif-02/audit-geographique-02e.json
./build-guiers-tools/node.exe scripts/guiers/verifier-geographie-mbane-02.mjs build-atelier-mbane/correctif-02/verification-02c.json build-atelier-mbane/correctif-02/liaisons-02e.json http://127.0.0.1:4421
```
