# Critères préalables de 8B-R

La recette compare les émissions natives et les observations après fermeture physique des dates. Les bornes des réserves sont des jours simulés et sont interprétées en binaire64, sur `[début, fin[`. Le rejet préalable répond HTTP 422 avec `ACTIVE_RESERVE` et ne produit ni identifiant de simulation, ni événement de filet.

| Cas | Critère |
| --- | --- |
| R0 | S0, S1 et S2 retrouvent les valeurs historiques sans différence numérique. Une liste de réserves vide produit le même contrat de résultat qu’une liste absente. |
| R1–R3 | Une pose en destination fermée, ou dont une seule portion de longueur positive est fermée, refuse le programme. Les poses avant, pendant et à partir de la réouverture sont testées séparément. Un scénario sans pose démontre l’effort et les captures nuls. |
| R4 | Une réserve réouverte et une autre encore active ne libèrent pas leur intersection. Pour toute surface d’union, une population entre dans la somme une seule fois. |
| R5 | Un retrait réel avant la fermeture ou à la fermeture sous A laisse un filet retiré et conserve les captures accumulées. Retrait trop tardif ou absent et déploiement couvrant la fermeture à l’horizon sont rejetés. |
| R6 | Le transit A traverse sans contrainte de réserve. Le transit B est contrôlé sur chaque intervalle du passage entier, selon les portions 8A. Une intersection de longueur nulle à l’intérieur d’un passage est ignorée. Une longueur positive suivant une frontière relève de la cellule attribuée par 8A. La présence aux nœuds est contrôlée à l’instant du passage et aux extrémités des périodes d’attente. Comparer un petit détour calculé à l’énumération indépendante des chemins simples. |
| R7 | Pose à la fermeture interdite, pose à la réouverture autorisée si tout le programme est conforme. Retrait à la fermeture admis sous A, refusé sous B lorsque l’engin ou le point d’intervention relève de la fermeture. Après fermeture physique, l’effort et le débit interdits sont exactement nuls. |
| R8 | Une interface à deux cellules avec gradient de densité garde un débit diffusif non nul, y compris quand une cellule est protégée. Le résidu global respecte le seuil 8C.1 de 10⁻⁹ kg + 10⁻¹¹ × masse initiale. |
| R9 | Référentiel, bornes, identifiants, doublons, listes vides, politiques inconnues et tailles au-delà des plafonds sont rejetés. |

Rejouer les campagnes 7C, 8A, 8B et 8C.1 avec les actifs publics épinglés. Vérifier notamment l’identité des 159 277 valeurs historiques de diffusion pure, les sorties S0–S2 et le diagnostic J `NUMERICAL_DOMAIN`. Sous Chrome, vérifier les clics de sélection, l’édition, la suppression, la comparaison, le lecteur, les deux pleins écrans, le mode atelier et l’indépendance entre la visibilité et le déclenchement d’un calcul.
