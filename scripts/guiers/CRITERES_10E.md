# Critères préalables de qualification 10E

Référence `diffusion`, `e0b54b246b0241ed5597303881dbd848d75fc609`. Les [critères scientifiques de 10D](CRITERES_10D.md) s’appliquent. La qualification porte sur une pirogue, deux zones, A, B et Base, trois ou quatre occasions, M0 à M2, P2 et α = 0. SEL1–SEL5 fournissent les paramètres et les témoins. Les tolérances restent à 10⁻⁷ kg et 10⁻⁷ FCFA. Les clés, cardinalités, modèles, actions et statuts sont comparés exactement.

| Preuve | Critère |
| --- | --- |
| ARC0 | Rejouer les tests 8F, 8L et 8N. Relever les préconditions des primitives dans le source. |
| ARC1 | Pour chaque occasion, une lecture, un verdict et une action unique. Une action de pêche confirmée reçoit au plus un retour clôturé. Le retour zéro est admis. |
| ARC2 | Une prévision figée avant le départ est appariée à la fermeture exacte du même compte, de la même occasion et de la même zone. Un retour futur, mal identifié, manquant ou répété n’alimente aucun score rétroactif. Une prévision manquante ou invalide exclut la ligne entière. Vérifier les dates et les micro-pas, y compris lorsque publication et lecture ont la même date. |
| ARC3 | Après une ligne commune, conserver le modèle initial. Avec les observations synthétiques SEL3 et SEL4, retrouver les MAE 3,2/0/2,8 et 0,4/2,8/0 kg, et M1 puis M2. Garder le courant dans la bande de 10⁻⁷ kg du minimum, puis appliquer l’ordre M0, M1, M2 pour les autres ex æquo. |
| ARC4 | Chaque cohorte utilise le vrai wrapper, avec une instance distincte par programme et une copie du même état initial. Vérifier la clôture de la cohorte, les identités, les prévisions par cycle, les sorties économiques prospectives et l’état courant avant/après. |
| ARC5 | Sur SEL5, retrouver A–A–B–B en adaptatif et A–A–A–A avec M0 fixe, avec horizon 2 puis 1. Distinguer les retours natifs des injections synthétiques et rapprocher chaque programme de son témoin physique. |
| ARC6 | Base valide n’ouvre aucune fenêtre de retour et n’écrit aucun compte. M2 conserve l’échange prévu à la prochaine lecture. |
| ARC7 | Un budget enfant d’un sac produit des statuts d’échec et un repli unique à Base. Le repli ne produit aucune observation et suspend l’échange suivant. Une erreur du coordinateur parent reste fatale. |
| ARC8 | Deux occurrences distinctes doivent isoler mémoires, scores et clés locales, même avec les mêmes identifiants d’occasion et de zone. |
| ARC9 | Qualifier séparément définition, édition, paramètres, instanciation, initialisation, réinitialisation et rechargement. Pour toute capacité absente, relever l’étape qui échoue et les conséquences. |
| ARC10 | Comparer à 10D, y compris prévisions, scores, états, décisions, captures et comptes selon le niveau de raccordement. Rejouer les références historiques, avec comparaison hors chronométrage. Reproduire les sorties scientifiques du nouveau banc et conserver les écarts et diagnostics historiques. |

Les plafonds 10D sont de 64 sacs par enfant, 192 ou 576 par cohorte, 500 000 sacs écologiques et 2 000 micro-pas par date. Le petit banc à quatre occasions conserve au plus 30 enfants et 1 920 sacs enfants. Sur H, P2 conserve trois occasions, 21 enfants, 1 344 sacs enfants, 30 secondes par lancement et 1 Gio si mesurable. Le raccordement est conditionné par ARC1 à ARC4 et par la possibilité de garder isolé le chemin de référence.

Le bilan distingue les responsabilités réalisées dans le modèle couplé et celles exercées par le superviseur. A-ARC exige une boucle autonome sur la petite fixture. B-ARC exige une migration substantielle et une preuve du rôle résiduel. C-ARC exige un contre-exemple reproductible à la composition et une proposition de résolution ciblée.
