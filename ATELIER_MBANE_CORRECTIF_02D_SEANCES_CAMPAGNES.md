# Atelier à Mbane · 02D · Séances individualisées

Le correctif 01 proposait déjà trois modes d’affectation pour chacun des ports. La configuration gère désormais séparément l’embarquement, la zone et le débarquement. Chaque dimension dispose d’un mode commun, aléatoire ou personnalisé. Les tirages mélangent l’identifiant de la pirogue et une graine propre à la dimension. Le tableau permet de changer une affectation ou de sélectionner plusieurs pirogues. Le configurateur spatial conserve les quotas équilibrés et pondérés et les zones personnalisées sur la carte. Les pirogues verrouillées conservent leurs paramètres, et les pirogues inactives leur programme.

Une séance est un groupe contigu de cycles. Le calendrier, les ports, les zones, la vitesse et l’équipement peuvent être personnalisés par cycle. Le premier cycle embarque et le dernier débarque. Les retraits intermédiaires se concluent à l’emplacement de pêche, avec récupération des prises à bord. Les opérations reprennent les trajets, les filet-HSM et les transferts historiques d’Irritator. Les cycles archivés sans identifiant de séance gardent leur convention de débarquement et leur programme. Les repositionnements utilisent les mêmes arêtes que les autres déplacements.

Une campagne de séances peut se terminer pendant un trajet ou une immersion. Le moteur exécute les seules étapes atteintes à l’horizon. Le lecteur conserve la position sur l’arête en cours ou l’état du filet. Les quantités transférées à bord attendent l’émission native de fin du trajet de débarquement avant d’être comptées à terre. Le lecteur interactif historique utilise encore ses stocks natifs et ses interventions propres.

## Vérification

- Les 27 combinaisons des trois modes ont passé l’aperçu. Les répartitions équilibrée et pondérée ont donné les quotas 4/3/3 et 6/3/1 sur dix pirogues. La modification de la seule graine de zone préserve les ports et les autres caractéristiques du témoin aléatoire à vingt pirogues. [Matrice et charges](build-atelier-mbane/correctif-02/verification-02d.json)
- Dix campagnes natives ont couvert l’homogénéité, la diversité spatiale, trente séances avec changements de zones et repositionnements, un séjour sur place, le retour temporaire et deux immersions avec un débarquement final. Les témoins interrompus en navigation aller, en immersion et en navigation retour restituent respectivement 0 kg, 0,82 kg et 1,66 kg capturés. La dernière quantité reste à bord lorsque l’horizon coupe le trajet retour. Résidu maximal de 3,64 × 10⁻¹¹ kg. [Résultats](build-atelier-mbane/correctif-02/verification-02d.json)
- Le rejeu après export/import retrouve l’empreinte native du témoin à trente séances. Le même programme sur H-500 parcourt les mêmes tronçons et capture 22,03 kg, contre 23,96 kg sur H-1000. [Qualification géographique](build-atelier-mbane/correctif-02/audit-geographique-02e.json)
- Six tests Chrome ont réussi, dont les trois tailles de projection, la réaffectation individuelle, le verrouillage, le rejeu du correctif 01 et deux cycles dans une même séance. [Rapport Playwright](build-atelier-mbane/correctif-02/playwright-02d.json) · [Capture de la séance](<build-atelier-mbane/correctif-02/playwright-final/atelier-mbane-02D-·-zone-p-ed772-nce-et-un-seul-débarquement/02d-seance-pirogue.png>)
- Le runner 02D reconstruit annonce le protocole 1, requêtes 1, 2 et 3. Les contrôles analytiques et les témoins H-500 ont réussi. [Qualification du runner](build-atelier-mbane/correctif-02/qualification-runner-02d.log) · [Témoins du lanceur](build-atelier-mbane/sessions/20261208-044012-4420-25148/campagne-temoin.json)

Le contrat de campagne ajoute l’affectation de zone, l’identifiant facultatif de séance et la vitesse optionnelle par cycle. `guiers-fishing.ts` et `guiers-mobility.ts` transportent et restituent le programme jusqu’à son horizon. `guiers-economy-trace.ts` utilise la marque du débarquement final. Les configurations expérimentales testées réutilisent un ou plusieurs filets de façon séquentielle.

```powershell
./build-guiers-tools/node.exe scripts/guiers/verifier-mbane-02d.mjs http://127.0.0.1:4421 build-atelier-mbane/correctif-02/verification-02d.json
```
