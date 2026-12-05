# Partie 1 : écarts entre le cahier des charges et le code

On a comparé notre lecteur de fichiers `.pla` (exigence EF-01) au cahier des charges reçu. Le code a été écrit avec l'aide de Claude (IA). Chaque écart ci-dessous a été vérifié par l'équipe sur les fichiers fournis.

## Écarts graves

1. **La période n'est pas définie dans le cahier des charges.** Les fichiers `.pla` ne contiennent ni semaine ni année. On a donc décidé de lire les semaines dans le nom du fichier (`S1_19_…` = semaines 1 à 19) et l'année dans une option `--annee`.
2. **Un fichier mal nommé est refusé.** Conséquence du point 1 : un fichier correct à l'intérieur mais nommé par exemple `alberti.pla` est refusé, alors que le cahier des charges n'impose aucun nom.
3. **Les regroupements incertains ne sont pas signalés.** Le cahier des charges demande de signaler quand des créneaux ne peuvent pas être regroupés avec certitude. Notre code regroupe toujours les créneaux identiques qui se suivent, sans jamais signaler de doute.

## Écarts pas graves

4. **Les cellules doivent avoir la forme `Texte (Détail)`.** La grammaire accepte n'importe quel texte, mais on a besoin des parenthèses pour séparer la prestation de l'intervenant. Tous les fichiers fournis respectent cette forme.
5. **Le code est un peu plus tolérant que la grammaire** : il accepte les fins de ligne Linux, un `--` sans espaces dans l'en-tête et les tabulations.
6. **Le message d'erreur ne nomme pas le jour manquant** : il indique seulement « ligne des jours invalide (ligne 2) ».
7. **Les noms sont comparés sans majuscules, accents ni points** (« Mme. Val » = « Mme Val »). Le cahier des charges ne dit pas comment reconnaître une même personne.

## À signaler

- Le fichier fourni `S20_Int_Gross.pla` est refusé, car sa ligne 18 a 8 valeurs au lieu de 7. C'est conforme au cahier des charges, mais tout le planning de C. Gross pour la semaine 20 est alors perdu.
- Le cahier des charges ne contient pas la spécification algébrique demandée par le sujet.

## Ce qui est conforme

Fichier absent signalé, contrôle de l'en-tête, des 7 jours et des 48 créneaux, numéro de ligne dans les erreurs, autres fichiers toujours chargés, fichiers sources jamais modifiés. Tout est vérifié par 12 tests (`node --test`).
