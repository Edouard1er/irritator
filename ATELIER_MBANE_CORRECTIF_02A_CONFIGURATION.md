# Atelier à Mbane · 02A · Configuration et relance

Branche `atelier01`, base `02d6741c`. L’atelier disposait déjà d’un lecteur temporel et d’un stockage local de scénarios. La configuration de campagne est désormais éditable après « Fin ». Une session interactive peut poursuivre son calcul pendant la consultation d’une date passée. « Dernière date calculée » ramène le lecteur à la dernière observation et « Clore la session » commande explicitement l’arrêt.

Les vues de biomasse et de campagne associent leurs résultats aux paramètres écologiques qui les ont produits. Après une modification, la carte lit les données du brouillon et l’atelier signale l’ancienne configuration. Enregistrer un calcul différent crée une variante quand le scénario de départ contient déjà un calcul sauvegardé. Le changement de résolution efface la sélection et les identifiants de cellules propres à l’initialisation précédente, en conservant la flotte, les ports et les géométries de pêche existantes. Dans la livraison finale, un brouillon sur un maillage plus fin reprend l’emprise physique des anciennes réserves en cellules H-1000. [Qualification de la conversion en 02F](ATELIER_MBANE_CORRECTIF_02F_RESERVES_FRAUDE.md)

Le catalogue des pas de l’atelier est 1, 3, 7, 15 et 30 jours. Un scénario historique peut toujours rejouer un pas de 0,1, 0,25 ou 0,5 jour. Le planificateur et le collecteur natif existants produisent la grille régulière, J0, H et les observations nécessaires aux événements. Le plafond de validation natif pour le pas est passé de 1 à 30 jours. Les horloges DEVS, le quantum et le calcul des trajectoires restent indépendants du pas. Le profil de lancement conserve les garde-fous configurables de 365 jours et 8 000 000 valeurs de collecte. Le domaine testé ici atteint 31 jours sur H-1000 et 2 jours sur H-500 dans la matrice sans pêche.

## Vérifications

- 13 simulations natives de biomasse, dont H = 20 et pas = 7, avec les dates J0, J7, J14 et J20. La campagne avec H = 20 et pas = 30 restitue J0 et J20 en l’absence d’événements. Le pas historique 0,25 j aboutit sur H-500. La plus grande restitution de cette matrice utilise 2 334 987 octets. [Charges, mesures et identifiants](build-atelier-mbane/correctif-02/verification-02a.json)
- Six campagnes natives appariées jusqu’à J20 aux pas de 0,25, 1, 3, 7, 15 et 30 jours. Six événements et quatre transferts par campagne. Les itinéraires et les dates des transferts sont identiques. Les quantités transférées et les bilans satisfont la tolérance de 10⁻⁸ kg. L’écart maximal observé entre masses finales est de 0 kg. [Vérification native](build-atelier-mbane/correctif-02/verification-02a.log)
- Chrome Desktop Windows. Les trois tailles Mbane et les trois tailles 11B, les trois distributions, le rejeu et l’interactivité ont réussi. Le premier lancement du test ciblé utilisait un localisateur ambigu pour le pas. Le test corrigé a réussi et vérifie l’enregistrement et la réouverture du résultat H-1000 après la relance H-500. [Projection et non-régressions](build-atelier-mbane/correctif-02/playwright-02a.log) · [Recette corrigée](build-atelier-mbane/correctif-02/playwright-02a-relance.json) · [Capture de la relance](<build-atelier-mbane/correctif-02/playwright-final/atelier-mbane-02A-·-relanc-46b8d-grille-et-archive-conservée/02a-relance-h500.png>)
- Le lanceur a recompilé l’API et le frontend dans la session `20261208-041002-4420-19020`. Les endpoints ont répondu et les témoins H-500 du lanceur ont terminé. Le runner SHA-256 `880ea760977d626771f497bb3bf55df98c0f4665c511981768c13e79b0d4f37b` annonce le protocole 1 et les versions de requête 1, 2 et 3. [Qualification du runner](build-atelier-mbane/correctif-02/qualification-runner.log) · [Témoins du lanceur](build-atelier-mbane/sessions/20261208-041002-4420-19020/campagne-temoin.json)

## Reproduction

```powershell
./web/build-runner.ps1 -SkipEngineBuild -BuildOnly -EngineBuildDir build-atelier-11h-1/moteur-livraison -RunnerBuildDir build-atelier-mbane/correctif-02/runner
$runner = 'build-atelier-mbane/correctif-02/runner/irritator-runner.exe'
./scripts/guiers/atelier-mbane.ps1 -Verifier -SansNavigateur -Runner $runner
./scripts/guiers/atelier-mbane.ps1 -Redemarrer -PortWeb 4420 -PortApi 4421 -Runner $runner
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-02a.mjs $runner http://127.0.0.1:4421 build-atelier-mbane/correctif-02/verification-02a.json
./scripts/guiers/atelier-mbane.ps1 -Arreter -PortWeb 4420
```

Le code réutilisé se trouve dans `mbane-workshop.tsx`, `mbane-interactive.tsx`, `guiers-ecology.ts`, `guiers-coupled.ts` et `guiers-mobility.cpp`. Le contrat écologique accepte les nouveaux pas en conservant son schéma et les valeurs historiques.
