import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lundiDeSemaine, nombreDeSemaines, dateDuCreneau, creneauDeDate } from '../src/ical/dates.js';

// Écrit une date comme dans un .ics : 20251229T053000Z
const utc = (date) => date.toISOString().replace(/[-:]/g, '').replace('.000', '');

test('lundiDeSemaine : la semaine 1 de 2026 commence le 29 décembre 2025', () => {
  assert.equal(lundiDeSemaine(2026, 1).toISOString(), '2025-12-29T00:00:00.000Z');
  assert.equal(lundiDeSemaine(2026, 13).toISOString(), '2026-03-23T00:00:00.000Z');
});

test('nombreDeSemaines : 52 ou 53 selon l\'année', () => {
  assert.equal(nombreDeSemaines(2026), 53);
  assert.equal(nombreDeSemaines(2025), 52);
  assert.equal(nombreDeSemaines(2027), 52);
  assert.equal(nombreDeSemaines(2020), 53);
});

test('dateDuCreneau : semaine 1 de 2026, lundi, créneau 13', () => {
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 1, jour: 0, creneau: 13 })), '20251229T053000Z');
});

test('dateDuCreneau : heure d\'hiver (UTC+1), semaine 13', () => {
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 13, jour: 0, creneau: 13 })), '20260323T053000Z');
});

test('dateDuCreneau : heure d\'été (UTC+2), semaine 14', () => {
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 14, jour: 0, creneau: 13 })), '20260330T043000Z');
});

test('dateDuCreneau : semaine 12, vendredi, créneaux 17 et 18', () => {
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 12, jour: 4, creneau: 17 })), '20260320T073000Z');
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 12, jour: 4, creneau: 18 })), '20260320T080000Z');
});

test('dateDuCreneau : le jour même du changement d\'heure (dimanche 29 mars 2026)', () => {
  // 03h00 à Paris, juste après le passage à l'heure d'été : 01h00 UTC
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 13, jour: 6, creneau: 6 })), '20260329T010000Z');
  // 01h00 à Paris, avant le changement (UTC+1) : 00h00 UTC
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 13, jour: 6, creneau: 2 })), '20260329T000000Z');
});

test('dateDuCreneau : retour à l\'heure d\'hiver (dimanche 25 octobre 2026)', () => {
  // 05h00 à Paris, UTC+1 : 04h00 UTC
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 43, jour: 6, creneau: 10 })), '20261025T040000Z');
});

test('dateDuCreneau : le créneau 48 est minuit à la fin de la journée', () => {
  assert.equal(utc(dateDuCreneau({ annee: 2026, semaine: 13, jour: 0, creneau: 48 })), '20260323T230000Z');
});

test('creneauDeDate : 2026-01-26T13:30:00Z → semaine 5, lundi, créneau 29', () => {
  assert.deepEqual(creneauDeDate(new Date('2026-01-26T13:30:00Z')), { annee: 2026, semaine: 5, jour: 0, creneau: 29 });
});

test('creneauDeDate : arrondi vers le bas à la demi-heure', () => {
  assert.equal(creneauDeDate(new Date('2026-01-26T13:59:00Z')).creneau, 29);
  assert.equal(creneauDeDate(new Date('2026-01-26T14:00:00Z')).creneau, 30);
});

test('creneauDeDate : le 1er janvier 2027 est dans la semaine 53 de 2026', () => {
  assert.deepEqual(creneauDeDate(new Date('2027-01-01T12:00:00Z')), { annee: 2026, semaine: 53, jour: 4, creneau: 26 });
});

test('creneauDeDate : minuit à Paris (23h00 UTC en hiver) appartient au jour qui commence', () => {
  const resultat = creneauDeDate(new Date('2026-03-22T23:00:00Z')); // lundi 23 mars 00h00 à Paris
  assert.deepEqual(resultat, { annee: 2026, semaine: 13, jour: 0, creneau: 0 });
});

test('aller-retour : dateDuCreneau puis creneauDeDate redonne le créneau de départ', () => {
  const exemples = [
    { annee: 2026, semaine: 1, jour: 0, creneau: 0 },
    { annee: 2026, semaine: 5, jour: 3, creneau: 20 },
    { annee: 2026, semaine: 14, jour: 2, creneau: 47 },
    { annee: 2026, semaine: 30, jour: 6, creneau: 13 },
    { annee: 2026, semaine: 53, jour: 6, creneau: 47 },
    { annee: 2027, semaine: 1, jour: 0, creneau: 1 },
  ];
  for (const creneau of exemples) {
    assert.deepEqual(creneauDeDate(dateDuCreneau(creneau)), creneau);
  }
});
