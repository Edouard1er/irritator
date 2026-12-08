# Atelier à Mbane · 02B · Lecture des résultats

La carte disposait déjà d’une sélection de cellule et de séries natives par contribution. La fiche cellule affiche désormais les prélèvements associés à la cellule dans les contributions filet–population d’Irritator. « Tout le lac » désélectionne la cellule et rend le bilan et la courbe de biomasse du lac à la même date, au même zoom. La restitution utilise les composants de carte et de graphique existants. Les libellés et infobulles numériques modifiés passent par le formateur français partagé. Les valeurs scientifiques sauvegardées et les champs de paramètres gardent leur précision.

Le cumul à la date lue provient de la dernière observation native disponible à cette date. La capture de la période est la différence entre les cumuls des deux dernières bornes régulières atteintes. J0 vaut zéro et la dernière borne est H, y compris lorsque le pas dépasse l’horizon. En lecture interactive, la période correspond aux deux observations natives distinctes qui se succèdent. Les événements intermédiaires restent disponibles pour les trajectoires et pour suivre le cumul. Les résidus de bilan et le flux net sortant sont accessibles dans « Diagnostics scientifiques ».

Les stocks libres, retenus et récupérés proviennent des bilans natifs. Le stock à bord et les quantités déposées à terre dans le résultat d’une campagne utilisent la restitution économique du correctif 01 et ses dates de retour. Les quantités sont comptées une fois dans la capture cumulée. L’interactif restitue les stocks natifs et les captures, avec les indicateurs à bord et à terre du calcul de campagne disponibles après une exécution de campagne.

## Vérifications

- Dix campagnes natives, une par combinaison des cinq pas et des deux maillages, ont vérifié le zéro à J0, les bornes réelles, la somme des intervalles et la concordance entre contributions cellulaires et globales à 10⁻⁸ kg. Captures finales de 9,5022169765 kg sur H-1000 et 8,7143718694 kg sur H-500 pour cette configuration. Résidus maximaux respectifs de 1,69 × 10⁻¹¹ kg et 3,37 × 10⁻¹¹ kg. [Charges et identifiants natifs](build-atelier-mbane/correctif-02/verification-02b.json)
- Huit parcours Chrome Desktop ont réussi. La recette ciblée sélectionne et désélectionne deux fois une cellule de pêche, contrôle J0 et la capture native à J7 avec un pas de 30 j, puis vérifie que la courbe du lac, la date et le zoom sont conservés. La matrice couvre 1366 × 768, 1920 × 1080 et 2560 × 1440. [Résultats Playwright](build-atelier-mbane/correctif-02/playwright-02b.json) · [Capture](build-atelier-mbane/correctif-02/playwright-02b/atelier-mbane-02B-·-captur-c3793-ac-à-date-et-zoom-constants/02b-bilan-et-capture.png)
- Pendant la première exécution concurrente avec Playwright, l’API a refusé une campagne avec 4 831 838 208 octets de mémoire demandés, réservations comprises, pour 4 162 854 912 disponibles. Le rejeu de la même matrice après la fin de Playwright a abouti. Cette mesure caractérise le garde-fou de réservation de la session. [Journal du refus](build-atelier-mbane/correctif-02/verification-02b.log) · [Rejeu](build-atelier-mbane/correctif-02/verification-02b-retour.log)
- La session reconstruite `20261208-041822-4420-4504` a exécuté deux témoins H-500 avec le runner qualifié en 02A. [Témoins](build-atelier-mbane/sessions/20261208-041822-4420-4504/campagne-temoin.json)

## Reproduction

```powershell
$sessions = 'build-atelier-mbane/sessions'
$actif = Get-Content "$sessions/port-4420.json" -Raw | ConvertFrom-Json
$pret = Get-Content "$sessions/$($actif.session).ready.json" -Raw | ConvertFrom-Json
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-02b.mjs $pret.api "$($pret.journaux)/api" build-atelier-mbane/correctif-02/verification-02b.json
```

Les modifications concernent `mbane-map.tsx`, `mbane-readings.tsx`, `mbane-interactive.tsx`, `guiers-recovery.tsx` et `guiers-display.ts`. Le contrat partagé `guiers-coupled.ts` définit les bornes régulières, la correspondance avec la série native et l’accès aux prélèvements par contribution. Les vérifications de cellule ont utilisé les géographies déjà qualifiées H-1000 et H-500 et leurs contributions natives respectives.
