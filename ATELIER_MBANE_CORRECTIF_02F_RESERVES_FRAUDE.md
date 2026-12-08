# Atelier à Mbane · 02F · Réserves et pression résiduelle

Une réserve peut provenir d’un polygone tracé sur la carte, d’une zone du catalogue ou de la géométrie immuable des cellules H-1000 sélectionnées. L’éditeur conserve le nom, la provenance, l’activation et la période. Le schéma 3 transporte le périmètre physique et le droit de navigation, indépendamment du taux appliqué à l’effort de pêche. Les anciennes configurations par population conservent leur schéma et leur convention de rejeu.

La préparation découpe chaque filet dans les cellules et aux limites des réserves en UTM 28N. Chaque groupe de portions ayant les mêmes appartenances fournit une contribution au moteur. Sur une intersection de réserves actives, le minimum des coefficients s’applique. L’effort extérieur garde son coefficient unitaire. Les dates des transitions ouvrent ou ferment les contributions dans le modèle natif, indépendamment de la grille d’observation. Les captures et leurs transferts proviennent des contributions calculées par Irritator. [Projection Transverse Mercator](https://proj.org/en/stable/operations/projections/tmerc.html) · [Paramètres UTM](https://proj.org/en/stable/operations/projections/utm.html)

Le premier calcul des intersections en longitude et latitude donnait un écart de 0,000154 km·h entre H-1000 et H-500 sur les portions protégées du témoin. Le calcul a été repris dans le même plan UTM pour les deux grilles et la comparaison a réussi à la tolérance relative de 10⁻⁸. Sur 4 480 sommets nautiques, l’écart maximal de projection face aux positions calculées par PROJ est de 5,46 × 10⁻⁷ m. [Contrôle de projection](build-atelier-mbane/correctif-02/projection-utm-02f.json)

Le taux de fraude règle une fraction d’effort nominal. La valeur 0 % dans l’atelier correspond au régime strict. Une pose qui touche une réserve stricte active est refusée. Quand une fermeture démarre pendant une immersion, le filet déjà posé perd sa pression dans la partie fermée et garde son stock antérieur. Les essais contrôlés utilisent un coefficient résiduel nul avec le programme nominal intact afin de mesurer cette seule modulation. Une interdiction de navigation peut provoquer un détour ou un refus même à 100 % de fraude.

Le bilan affiche la surface humide et la biomasse des populations pondérée par leur fraction de surface protégée. Cette pondération suit l’hypothèse de densité homogène à l’intérieur d’une population. Les captures par réserve utilisent les portions natives du filet. Dans la superposition, un même prélèvement peut appartenir aux bilans de plusieurs réserves. Le bilan du lac compte chaque prélèvement une fois. Les unités d’effort cumulé sont les km·h. La pression résiduelle mesurée est le rapport entre les efforts effectif et nominal. Les refus de pose apparaissent dans le diagnostic de planification.

## Résultats comparatifs

| Cas | Effort nominal (km·h) | Effort effectif (km·h) | Capture (kg) |
| --- | ---: | ---: | ---: |
| RES00 · Sans réserve | 1 680,00 | 1 680,00 | 51,60 |
| RES01 · Régime strict appliqué | 1 344,00 | 1 344,00 | 40,80 |
| Témoin contrôlé · Coefficient nul | 1 680,00 | 1 512,01 | 46,46 |
| RES02 · 25 % | 1 680,00 | 1 554,00 | 47,89 |
| RES03 · 50 % | 1 680,00 | 1 596,00 | 49,22 |
| RES04 · 75 % | 1 680,00 | 1 638,00 | 50,45 |
| RES05 · 100 % | 1 680,00 | 1 680,00 | 51,60 |

RES01 écarte explicitement quatre poses prévues à l’intérieur, ce qui représente 336 km·h du programme nominal RES00. Le journal conserve le refus, la configuration originale, les pirogues concernées et le scénario exécuté. Le témoin contrôlé et RES02–RES05 gardent les trajectoires et les périodes. Chaque taux a été vérifié sur les valeurs d’effort natives à chaque observation. Le cas H-500 retrouve les mêmes efforts protégés, avec 44,08 kg capturés à 25 %. [Charges, refus, bilans et identifiants](build-atelier-mbane/correctif-02/verification-02f.json)

Les onze exécutions natives couvrent aussi le recouvrement de deux réserves temporaires, la fermeture pendant une immersion avec un pas de 30 jours, le maintien de la navigation avec une restriction de pêche seule et le rejeu après export et import. Une réserve nautique entourant l’accès initial est rejetée malgré un taux de fraude de 100 %. Le parcours Chrome vérifie le dessin, le réglage de la fraude et la lecture du résultat sur H-500. [Rapport Playwright](build-atelier-mbane/correctif-02/playwright-final.json) · [Capture du résultat H-500](<build-atelier-mbane/correctif-02/playwright-final/atelier-mbane-02F-·-réserv-8da43-raude-et-résultat-sur-H-500/02f-reserve-h500.png>)

## Limite interactive

Les réserves géométriques s’exécutent en campagne. La session interactive qualifiée possède des contrôleurs de pression adressés par population. Une intervention sur un périmètre demanderait des contrôleurs adressables par portions de filet, ainsi qu’une qualification de leurs instantanés et de leurs reprises. L’API rejette l’initialisation interactive de ce schéma avec un message explicite. Les archives interactives par population restent utilisables.

## Reproduction

```powershell
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-02f.mjs http://127.0.0.1:4421 build-atelier-mbane/correctif-02/verification-02f.json build-atelier-mbane/correctif-02/verification-02d.json
```

Le modèle de pression existant reçoit les calendriers par contribution dans `guiers-coupled.hpp` et `guiers-mobility.cpp`. Le découpage, les contrôles de programme et les bilans utilisent les services `guiers-reserve-geometry.ts`, `guiers-reserves.ts`, `guiers-coupled.ts` et `guiers-fishing.ts`. L’atelier réutilise son éditeur et sa carte.
