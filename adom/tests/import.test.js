import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { importerIcs, plagesVersOccupations } from '../src/ical/import.js';

const lireDonnees = (nom) => readFileSync(fileURLToPath(new URL(`./data/${nom}`, import.meta.url)), 'utf8');

// Fabrique un petit .ics à partir des lignes d'un seul événement.
function icsAvec(...lignesEvenement) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', ...lignesEvenement, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

const occupationsDe = (...lignesEvenement) =>
  plagesVersOccupations(importerIcs(icsAvec(...lignesEvenement), 'Dr Test').plages);

// ---------- les formes de date ----------

test('date UTC : DTSTART:20260323T053000Z', () => {
  const { plages, anomalies } = importerIcs(icsAvec('DTSTART:20260323T053000Z', 'DTEND:20260323T060000Z', 'SUMMARY:Dentiste'), 'J. Derenne');
  assert.deepEqual(anomalies, []);
  assert.equal(plages.length, 1);
  assert.equal(plages[0].debut.toISOString(), '2026-03-23T05:30:00.000Z');
  assert.equal(plages[0].fin.toISOString(), '2026-03-23T06:00:00.000Z');
  assert.equal(plages[0].resume, 'Dentiste');
  assert.equal(plages[0].intervenant, 'J. Derenne');
});

test('date locale sans fuseau : lue comme Paris (hiver, UTC+1)', () => {
  const { plages } = importerIcs(icsAvec('DTSTART:20260323T063000', 'DTEND:20260323T070000'), 'Dr Test');
  assert.equal(plages[0].debut.toISOString(), '2026-03-23T05:30:00.000Z');
});

test('date locale sans fuseau : lue comme Paris (été, UTC+2)', () => {
  const { plages } = importerIcs(icsAvec('DTSTART:20260630T063000', 'DTEND:20260630T070000'), 'Dr Test');
  assert.equal(plages[0].debut.toISOString(), '2026-06-30T04:30:00.000Z');
});

test('date avec TZID=Europe/Paris', () => {
  const { plages, anomalies } = importerIcs(
    icsAvec('DTSTART;TZID=Europe/Paris:20260323T063000', 'DTEND;TZID=Europe/Paris:20260323T070000'),
    'Dr Test',
  );
  assert.deepEqual(anomalies, []);
  assert.equal(plages[0].debut.toISOString(), '2026-03-23T05:30:00.000Z');
});

test('autre TZID : événement ignoré et signalé', () => {
  const { plages, anomalies } = importerIcs(
    icsAvec('DTSTART;TZID=America/New_York:20260323T063000', 'DTEND;TZID=America/New_York:20260323T070000', 'SUMMARY:Appel'),
    'Dr Test',
  );
  assert.equal(plages.length, 0);
  assert.equal(anomalies.length, 1);
  assert.match(anomalies[0], /Événement 1 \(Appel\) ignoré : fuseau America\/New_York non géré/);
});

test('journée entière avec DTEND exclu', () => {
  const { plages } = importerIcs(icsAvec('DTSTART;VALUE=DATE:20260323', 'DTEND;VALUE=DATE:20260325'), 'Dr Test');
  assert.equal(plages[0].debut.toISOString(), '2026-03-22T23:00:00.000Z'); // 00h00 à Paris
  assert.equal(plages[0].fin.toISOString(), '2026-03-24T23:00:00.000Z'); // le 25 à 00h00 : le 25 n'est pas occupé
});

test('journée entière sans DTEND : une seule journée', () => {
  const { plages, anomalies } = importerIcs(icsAvec('DTSTART;VALUE=DATE:20260323'), 'Dr Test');
  assert.deepEqual(anomalies, []);
  assert.equal(plages[0].fin.getTime() - plages[0].debut.getTime(), 24 * 3600 * 1000);
});

// ---------- les événements ignorés ----------

test('RRULE : événement ignoré, une anomalie', () => {
  const { plages, anomalies } = importerIcs(
    icsAvec('DTSTART:20260323T053000Z', 'DTEND:20260323T060000Z', 'RRULE:FREQ=WEEKLY', 'SUMMARY:Dentiste'),
    'Dr Test',
  );
  assert.equal(plages.length, 0);
  assert.deepEqual(anomalies, ['Événement 1 (Dentiste) ignoré : répétition RRULE non gérée']);
});

test('date illisible, DTEND absent, fin avant le début : ignorés et signalés', () => {
  const cas = [
    [['DTSTART:demain', 'DTEND:20260323T060000Z'], /date illisible/],
    [['DTSTART:20261345T000000Z', 'DTEND:20261345T010000Z'], /date illisible/],
    [['DTSTART:20260323T053000Z'], /DTEND absent/],
    [['DTEND:20260323T053000Z'], /DTSTART absent/],
    [['DTSTART:20260323T060000Z', 'DTEND:20260323T053000Z'], /la fin n'est pas après le début/],
    [['DTSTART:20260323T060000Z', 'DTEND:20260323T060000Z'], /la fin n'est pas après le début/],
  ];
  for (const [lignes, attendu] of cas) {
    const { plages, anomalies } = importerIcs(icsAvec(...lignes), 'Dr Test');
    assert.equal(plages.length, 0);
    assert.equal(anomalies.length, 1);
    assert.match(anomalies[0], attendu);
  }
});

test('un événement ignoré ne bloque pas les autres (numérotation à partir de 1)', () => {
  const { plages, anomalies } = importerIcs(lireDonnees('agenda_rrule.ics'), 'Dr Test');
  assert.equal(plages.length, 1);
  assert.equal(plages[0].resume, 'Dentiste');
  assert.equal(anomalies.length, 1);
  assert.match(anomalies[0], /^Événement 1 \(Gym\)/);
});

// ---------- le texte ----------

test('SUMMARY : protection du texte retirée', () => {
  const { plages } = importerIcs(icsAvec('DTSTART:20260323T053000Z', 'DTEND:20260323T060000Z', 'SUMMARY:A\\, B\\; C\\nD\\\\E'), 'Dr Test');
  assert.equal(plages[0].resume, 'A, B; C\nD\\E');
});

test('lignes pliées : dépliées avant lecture', () => {
  const { plages } = importerIcs(icsAvec('DTSTART:20260323T053000Z', 'DTEND:20260323T060000Z', 'SUMMARY:Rendez-vous chez le', '  dentiste'), 'Dr Test');
  assert.equal(plages[0].resume, 'Rendez-vous chez le dentiste');
});

test('noms de propriétés insensibles à la casse, fins de ligne LF et BOM acceptés', () => {
  const texte = '\uFEFFBEGIN:VCALENDAR\nBEGIN:VEVENT\ndtstart:20260323T053000Z\ndtend:20260323T060000Z\nEND:VEVENT\nEND:VCALENDAR\n';
  const { plages, anomalies } = importerIcs(texte, 'Dr Test');
  assert.deepEqual(anomalies, []);
  assert.equal(plages.length, 1);
});

// ---------- fichiers invalides ----------

test('fichier sans BEGIN:VCALENDAR : aucune plage, une anomalie, pas d\'exception', () => {
  const { plages, anomalies } = importerIcs(lireDonnees('agenda_invalide.ics'), 'Dr Test');
  assert.equal(plages.length, 0);
  assert.equal(anomalies.length, 1);
  assert.match(anomalies[0], /^Fichier \.ics invalide/);
});

test('importerIcs ne lève jamais d\'exception', () => {
  for (const entree of ['', '   ', undefined, null, 42, 'BEGIN:VCALENDAR', 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nEND:VCALENDAR']) {
    const resultat = importerIcs(entree, 'Dr Test');
    assert.deepEqual(resultat.plages, []);
    assert.ok(resultat.anomalies.length >= 1);
  }
});

test('VEVENT jamais refermé : signalé', () => {
  const texte = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20260323T053000Z\r\nEND:VCALENDAR\r\n';
  const { plages, anomalies } = importerIcs(texte, 'Dr Test');
  assert.equal(plages.length, 0);
  assert.match(anomalies[0], /END:VEVENT absent/);
});

// ---------- les fichiers de test ----------

test('agenda_valide.ics : quatre événements, une forme de date chacun, aucune anomalie', () => {
  const { plages, anomalies } = importerIcs(lireDonnees('agenda_valide.ics'), 'Dr Test');
  assert.deepEqual(anomalies, []);
  assert.equal(plages.length, 4);
  assert.equal(plages[1].resume, 'Réunion, équipe (heure locale)');
});

test('agenda_derenne.ics : J. Derenne occupé lundi 14h30–15h00 de la semaine 5', () => {
  const { plages } = importerIcs(lireDonnees('agenda_derenne.ics'), 'J. Derenne');
  assert.deepEqual(plagesVersOccupations(plages), [{ intervenant: 'J. Derenne', annee: 2026, semaine: 5, jour: 0, debut: 29, fin: 30 }]);
});

// ---------- plagesVersOccupations ----------

test('occupations : 06h30–07h00 UTC+1 → créneau 13', () => {
  assert.deepEqual(occupationsDe('DTSTART:20260323T053000Z', 'DTEND:20260323T060000Z'), [
    { intervenant: 'Dr Test', annee: 2026, semaine: 13, jour: 0, debut: 13, fin: 14 },
  ]);
});

test('occupations : arrondi vers l\'extérieur (08h10–08h50 → 08h00–09h00)', () => {
  const occupations = occupationsDe('DTSTART;TZID=Europe/Paris:20260323T081000', 'DTEND;TZID=Europe/Paris:20260323T085000');
  assert.equal(occupations.length, 1);
  assert.equal(occupations[0].debut, 16);
  assert.equal(occupations[0].fin, 18);
});

test('occupations : une plage qui passe minuit donne deux occupations', () => {
  const occupations = occupationsDe('DTSTART;TZID=Europe/Paris:20260323T230000', 'DTEND;TZID=Europe/Paris:20260324T010000');
  assert.equal(occupations.length, 2);
  assert.deepEqual([occupations[0].jour, occupations[0].debut, occupations[0].fin], [0, 46, 48]);
  assert.deepEqual([occupations[1].jour, occupations[1].debut, occupations[1].fin], [1, 0, 2]);
});

test('occupations : journée entière sans DTEND → 00h00–24h00', () => {
  const occupations = occupationsDe('DTSTART;VALUE=DATE:20260323');
  assert.equal(occupations.length, 1);
  assert.deepEqual([occupations[0].debut, occupations[0].fin], [0, 48]);
});

test('occupations : liste vide → liste vide', () => {
  assert.deepEqual(plagesVersOccupations([]), []);
});
