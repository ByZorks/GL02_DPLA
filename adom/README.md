# Adom : traitement et analyse des plannings d'intervention

Outil en ligne de commande qui lit les plannings PlanInfo (`.pla`), repère les conflits,
produit deux graphiques (SVG) et échange des agendas au format iCalendar (`.ics`).

## Installation et dépendances

- Node.js 18 ou plus (vérifier avec `node --version`).
- Aucune dépendance externe : pas de `npm install`.

Récupérer le dépôt, puis se placer dans le dossier `adom/`. Toutes les commandes se lancent de là.

## Utilisation

```bash
node bin/adom.js <commande> ...
node bin/adom.js aide          # liste des commandes
```

Dans le tableau, `adom` désigne `node bin/adom.js`.

| Commande | Effet |
|---|---|
| `adom charger <fichiers...>` | Vérifie des fichiers `.pla` et les résume |
| `adom conflits <fichiers...> [--ics f.ics --pro "Nom"] [--annee 2026]` | Liste les conflits et incohérences |
| `adom semaines <fichiers...> --debut 1 --fin 19 [--sortie dossier]` | Graphique des interventions par semaine |
| `adom jours <fichiers...> --domicile "M. Alberti" --semaine 12 [--sortie dossier]` | Graphique des intervenants par jour |
| `adom export <fichier.pla> [--annee 2026] [--sortie f.ics]` | Exporte un planning en `.ics` |
| `adom import <f.ics> --pro "Nom"` | Affiche les plages occupées d'un `.ics` |

Exemples :

```bash
node bin/adom.js charger tests/data/S1_19_Dom_Alberti.pla
node bin/adom.js conflits tests/data/S1_19_Dom_Alberti.pla --ics tests/data/agenda_derenne.ics --pro "J. Derenne" --annee 2026
node bin/adom.js jours tests/data/S1_19_Dom_Alberti.pla --domicile "M. Alberti" --semaine 5 --sortie graphes
node bin/adom.js export tests/data/S1_19_Int_Gros.pla --annee 2026 --sortie gross.ics
```

Codes de retour : `0` tout va bien, `1` anomalie (fichier refusé, conflit...), `2` mauvaise utilisation.

Les fichiers `.pla` doivent être nommés `S<début>[_<fin>]_<Dom ou Int>_<nom>.pla`
(ex. `S1_19_Dom_Alberti.pla`). Les fichiers sources ne sont jamais modifiés.

## Tests

```bash
node --test
```

## Jeux de données fournis (`tests/data/`)

| Fichiers | Contenu |
|---|---|
| `S1_19_Dom_Alberti.pla`, `S20_Dom_Alberti.pla`, `S21_52_Dom_Alberti.pla` | Plannings du domicile de M. Alberti |
| `S1_19_Int_Gros.pla`, `S21_52_Int_Gross.pla` | Plannings de l'intervenante C. Gross |
| `S20_Dom_BomLf.pla` | Fichier valide avec BOM et fins de ligne LF |
| `S20_Int_Gross.pla` | Fichier fourni invalide (ligne 18 : 8 valeurs au lieu de 7) |
| `planning.pla`, `S20_Dom_47Creneaux.pla`, `S20_Dom_CelluleInvalide.pla`, `S20_Dom_JoursIncomplets.pla`, `S20_Dom_SansPointVirgule.pla` | Fichiers volontairement invalides pour les tests |
| `agenda_*.ics` | Agendas de test (valide, répétition, invalide, J. Derenne) |

Les noms et adresses sont fictifs.

## Écarts au cahier des charges et limites connues

### Lecture des fichiers (EF-01)

- La période n'est pas définie par le cahier des charges : les semaines viennent du nom du
  fichier et l'année de l'option `--annee` (année courante par défaut).
- Par conséquent, un fichier mal nommé est refusé, même si son contenu est correct.
- Les créneaux identiques consécutifs sont toujours regroupés, sans signaler de doute
  (le cahier des charges demande ce signalement pour l'export, EF-06).
- Les cellules doivent avoir la forme `Texte (Détail)`, plus stricte que la grammaire.
- Le lecteur est plus tolérant sur les fins de ligne Linux, un `--` sans espaces et les tabulations.
- Le message d'erreur ne nomme pas le jour manquant.
- Les noms sont comparés sans majuscules, accents ni points (« Mme. Val » = « Mme Val »).
- Un fichier refusé est entièrement ignoré : la semaine 20 de C. Gross est ainsi perdue.

### Conflits (EF-02)

- Les temps de trajet sont ignorés.
- Une société (ex. Sodoxa) chez deux bénéficiaires à la même heure est signalée comme
  chevauchement, même si elle peut envoyer deux personnes.
- Un horaire différent entre les deux vues produit deux incohérences.
- Les situations non vérifiables sont résumées par planning manquant, sans jour ni horaire.
- « Aucun conflit avéré » ne rappelle pas que le résultat ne vaut que pour les fichiers examinés.
- Un seul fichier `.ics` par commande. Un nom `--pro` inconnu ne déclenche aucun avertissement.
- La semaine 53 est analysée même si l'année n'en compte que 52.

### Graphiques (EF-03, EF-04)

- Une semaine sans donnée est affichée à 0.
- Les totaux ou intervenants incertains ne sont pas signalés.
- Pour une semaine non couverte par les plannings chargés, un graphique à 0 est tout de même
  produit, sans avertissement (le cahier des charges prévoit qu'aucun graphique ne soit établi).

### iCalendar (EF-05, EF-06)

- Import : seules quatre formes de date sont lues (UTC, heure locale sans fuseau,
  `TZID=Europe/Paris`, journée entière). Les autres fuseaux, les `RRULE` et les événements sans
  `DTEND` (hors journée entière) sont ignorés et signalés.
- Export : heures en UTC, sans `VTIMEZONE`, `RRULE` ni alarme.
- Export : le fichier s'écarte du modèle ABNF du cahier des charges (`_` dans les `UID`,
  propriétés `CALSCALE` et `LOCATION` en plus).
- Export : la commande ne permet pas de choisir une période, toutes les semaines du planning sont exportées.
- Changement d'heure : pas de traitement spécial. En mars, une heure inexistante (02h00 à 03h00)
  est décalée d'une heure à l'export. En octobre, l'export ne choisit pas explicitement entre les
  deux occurrences de l'heure doublée ; à l'import, une plage qui la traverse donne deux occupations.

### Document

- Le cahier des charges ne contient pas la spécification algébrique demandée par le sujet.
