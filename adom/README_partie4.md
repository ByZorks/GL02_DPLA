# Partie 4 — échanges iCalendar (Abdou)

Fichiers : `src/ical/dates.js`, `src/ical/import.js`, `src/ical/export.js`,
`src/cli/commandes/export.js`, `src/cli/commandes/import.js`, tests `tests/dates|import|export.test.js`,
fichiers `tests/data/agenda_*.ics`.

Les tests de `tests/export.test.js` qui lisent les vrais `.pla` sont sautés tant que
`src/pla/parser.js` (partie 1) n'existe pas ; ils se lancent tout seuls dès qu'il est là.

## Limites connues

- **Changement d'heure.** Aucun traitement spécial pour les heures qui n'existent pas
  (02h00–03h00 le dernier dimanche de mars) ou qui existent deux fois (02h00–03h00 le dernier
  dimanche d'octobre). Un créneau de planning placé dans cette plage donne une heure décalée d'une
  heure à l'export ; à l'import, une plage qui traverse l'heure répétée donne deux occupations.
- **Import.** Seules quatre formes de date sont lues (UTC, heure locale sans fuseau, `TZID=Europe/Paris`,
  journée entière). Les autres fuseaux, les `RRULE` et les événements sans `DTEND` (hors journée entière)
  sont ignorés et signalés.
- **Export.** Pas de `VTIMEZONE`, pas de `RRULE`, pas d'alarme. Toutes les heures sont en UTC.
- **Année.** Elle ne figure pas dans les `.pla` : elle vient de `--annee` (année courante par défaut).
