# Dépannage de l’atelier de Mbane

L’atelier Mbane utilise Chrome sous Windows, le frontend sur **4430** et l’API sur **4431**. La session précédente utilise les ports 4420 et 4421.

## Vérifier, démarrer et arrêter

```powershell
Set-Location D:\these\irritator
Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4430/guiers-natif'
Invoke-RestMethod 'http://127.0.0.1:4431/api/v1/health'
Invoke-RestMethod 'http://127.0.0.1:4431/api/v2/guiers-atelier/status'
Invoke-RestMethod 'http://127.0.0.1:4431/api/v2/guiers-ecology/status'
Invoke-RestMethod 'http://127.0.0.1:4431/api/v2/guiers-experiments/interactive/live' -Headers @{'x-guiers-workshop'='interactive-v1'}
./KIT_ATELIER_MBANE/scripts/atelier-mbane.ps1 -Action Verifier
./KIT_ATELIER_MBANE/scripts/atelier-mbane.ps1 -Action Demarrer
./KIT_ATELIER_MBANE/scripts/atelier-mbane.ps1 -Action Arreter
./KIT_ATELIER_MBANE/scripts/atelier-mbane.ps1 -Action Redemarrer
```

Exécuter uniquement la commande qui correspond au besoin. Après ouverture des services, saisir [Carte de diffusion](http://127.0.0.1:4430/guiers-natif) dans Chrome. Le lanceur compile et démarre l’API et le frontend et exécute son témoin natif. Le test `-Action Verifier` valide les ressources locales et la compatibilité du runner.

Le dossier exact de la session est indiqué dans `Journaux` au démarrage. Voir le [contrôle de livraison](resultats/controle-livraison.json) pour celui de la collecte. Commencer par `web.stderr`, `api.stderr`, `compilation-web.log` et `compilation-api.log`, selon le service concerné. `campagne-temoin.json` contient l’identifiant et les indicateurs du témoin.

## Réagir pendant l’atelier

| Symptôme | Action sur place |
| --- | --- |
| La page ne s’ouvre pas | Tester la première URL PowerShell, puis lire `web.stderr`. Vérifier le port avec `netstat -ano -p tcp`. Démarrer uniquement la session Mbane si elle est arrêtée. |
| L’API ne répond pas | Tester `/api/v1/health` sur 4431 et lire `api.stderr`. Garder la carte et les archives historiques autonomes à disposition. |
| Moteur indisponible | Lire `runner.available`, comparer le SHA-256 de `/api/v2/guiers-atelier/status` au contrôle de livraison, puis lancer la vérification. |
| Simulation longue | Lire « État des simulations » sur la page multirésolution. Utiliser un horizon court sur H-1000 ou H-500, ou ouvrir un résultat déjà calculé. Observer « calcul et validation » puis « écriture et finalisation » pour une archive en cours. |
| « Maximum simultaneous simulations reached » | Examiner `occupied`, `queued`, `waitingSessions` et `processes` via `/api/v2/guiers-ecology/status`. Laisser terminer les travaux actifs. Pour une session de démonstration, « Terminer » conserve le résultat. « Fermer le processus sauvegardé » libère la place après sauvegarde de l’instantané. Vérifier le retour à zéro avec `/interactive/live`. |
| « MEMORY_LIMIT » | Lire les octets demandés et disponibles. Libérer les applications ou les sessions de démonstration terminées, puis rejouer exactement la même expérience. Démonstration de secours avec les archives du kit local. |
| Programme invalide | Aller à « Valider et afficher l’aperçu ». Lire l’identifiant de pirogue, de cycle ou d’opération en erreur. Vérifier par exemple la longueur cataloguée, le temps de navigation, l’horizon, les relèves et le chevauchement des sorties. |
| Une réserve empêche une activité | Lire les diagnostics de l’aperçu ou « Examiner les conflits ». Déplacer ou différer l’activité selon les règles qui ont été discutées. Valider de nouveau. Pour une expérience de pression résiduelle, garder son caractère expérimental explicite. |
| Configuration incompatible | Repartir d’un JSON établi dans le même parcours et avec un référentiel compatible. Un port candidat reste cartographique tant que son accès nautique ne peut être utilisé. |
| Session interactive interrompue | Ouvrir la session dans « Session ou archive ». Dans « Instantanés », sélectionner le bon enregistrement, cliquer « Reprendre la session interrompue », puis vérifier la date acquittée. |
| Une archive ne s’ouvre pas | Vérifier l’ID dans l’URL et cliquer « Vérifier l’intégrité ». Pour une copie transportée, « Importer une archive » accepte le fichier `.guiers-experiment`. Contrôler le volume et la présence des objets dans le stockage local. |
| Une simulation est annulée | Consulter le statut dans la bibliothèque ou la chronologie. Repartir d’une configuration enregistrée et relancer si nécessaire. |
| Carte absente | Recharger la page, vérifier la disponibilité des ressources géographiques et des référentiels. Pour les villages et le typha historiques, rouvrir « Importer les couches locales » et réactiver la présentation par défaut. |
| Bouton désactivé | Vérifier la condition affichée. Un programme modifié demande une nouvelle validation. La simulation interactive demande une initialisation. La comparaison de bibliothèque demande au moins deux exécutions terminées. |

## Préparer le fonctionnement hors connexion

Installer Chrome et les dépendances Node 24 avant le déplacement. Conserver la livraison complète avec `build-atelier-11h-1/runner-final`, `build-atelier-11h/referentiels`, les actifs du frontend et le stockage Mbane. Le ZIP destiné à la rédaction ne transporte pas le projet exécutable. Le script de vérification contrôle les actifs disponibles sur disque.

Les captures de collecte ont été réalisées dans Chrome en n’autorisant que les accès aux deux services locaux. Les scénarios historiques peuvent également ouvrir des cartes autonomes sans API à partir de « Cartes autonomes des expériences historiques ». La bibliothèque 11F et les instantanés nécessitent l’API locale. Les éventuels liens documentaires externes ne servent pas au lancement des parcours locaux.

## Sauvegarder pour un autre poste

Exporter les configurations et les fichiers `.guiers-experiment` retenus dans la bibliothèque. Choisir « Exporter sans annotations privées » pour les résultats partageables et relire le contenu. Pour garder le catalogue entier, les notes, les comparaisons, les sessions et les instantanés, arrêter proprement **Mbane** avant de copier intégralement `D:\these\irritator\build-atelier-11h-1\mbane-donnees` sur le support de sauvegarde prévu. Redémarrer après la copie. Au retour, conserver la même branche, le même runner, les mêmes référentiels et le même dossier de données.

Les ports saisis se trouvent dans le stockage local du profil Chrome pour l’origine Web. Les transférer avec « Exporter les ports » puis « Importer un fichier de ports ». Un changement de port HTTP change l’origine du stockage navigateur.
