import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { normaliser } from '../src/utils/normalisation.js';
import { libelleHeure, libelleSemaines } from '../src/model/creneau.js';
import { creerIntervention, interventionsDeLaSemaine } from '../src/model/planning.js';
import { chargerPla } from '../src/pla/parser.js';

const donnee = (f) => fileURLToPath(new URL(`./data/${f}`, import.meta.url));

test('normaliser', () => {
  assert.equal(normaliser('Mme. Val'), 'mme val');
  assert.equal(normaliser('Mme Val'), 'mme val');
  assert.equal(normaliser('Infirmière'), 'infirmiere');
  assert.equal(normaliser(' C.  Gross '), 'c gross');
});

test('libelleHeure', () => {
  assert.equal(libelleHeure(0), '00h00');
  assert.equal(libelleHeure(21), '10h30');
  assert.equal(libelleHeure(48), '24h00');
  assert.throws(() => libelleHeure(49), RangeError);
});

test('libelleSemaines', () => {
  assert.equal(libelleSemaines(20, 20), 'semaine 20');
  assert.equal(libelleSemaines(1, 19), 'semaines 1 à 19');
});

test('creerIntervention calcule la clé', () => {
  const i = creerIntervention({ jour: 2, debut: 21, fin: 22, prestation: 'Ambulance', intervenant: 'Ambi2000', beneficiaire: 'M. Alberti', adresse: '55 bis, rue Pinel, 99117 Tiloint' });
  assert.equal(i.cle, 'ambi2000|m alberti|2|21|22');
});

test('interventionsDeLaSemaine fusionne vue Dom et vue Int', () => {
  const plannings = ['S1_19_Dom_Alberti.pla', 'S1_19_Int_Gros.pla'].map((f) => chargerPla(donnee(f)).planning);
  const s5 = interventionsDeLaSemaine(plannings, 5);
  assert.equal(s5.size, 19);
  const doubles = [...s5.values()].filter((e) => e.sources.length === 2);
  assert.equal(doubles.length, 2);
  assert.deepEqual(doubles.map((e) => e.intervention.jour).sort(), [0, 4]);
  for (const e of doubles) assert.equal(e.intervention.prestation, 'Infirmière'); // la vue Dom est gardée
  assert.equal(interventionsDeLaSemaine(plannings, 25).size, 0);
});
