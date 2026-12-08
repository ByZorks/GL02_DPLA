// Tests de la partie 3 : les comptages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { interventionsParSemaine, intervenantsParJour } from '../src/analyse/statistiques.js';
import { creerIntervention, creerPlanning } from '../src/model/planning.js';
import { chargerPla } from '../src/pla/parser.js';

const donnee = (f) => fileURLToPath(new URL(`./data/${f}`, import.meta.url));
// Charge les fichiers fournis ; ceux qui sont refusés (S20_Int_Gross.pla) sont ignorés.
const charger = (...fichiers) => fichiers.map((f) => chargerPla(donnee(f)).planning).filter(Boolean);
const LES_SIX = ['S1_19_Dom_Alberti.pla', 'S20_Dom_Alberti.pla', 'S21_52_Dom_Alberti.pla',
  'S1_19_Int_Gros.pla', 'S20_Int_Gross.pla', 'S21_52_Int_Gross.pla'];

test('interventionsParSemaine avec les six fichiers, semaines 1 à 52', () => {
  const totaux = interventionsParSemaine(charger(...LES_SIX), { semDebut: 1, semFin: 52 }).map((s) => s.total);
  assert.equal(totaux.length, 52);
  assert.deepEqual(totaux.slice(0, 19), Array(19).fill(19)); // semaines 1 à 19
  assert.equal(totaux[19], 19);                              // semaine 20 (fichier de C. Gross refusé)
  assert.deepEqual(totaux.slice(20), Array(32).fill(30));    // semaines 21 à 52
});

test('une semaine sans donnée vaut 0', () => {
  const r = interventionsParSemaine(charger('S1_19_Dom_Alberti.pla'), { semDebut: 15, semFin: 22 });
  assert.deepEqual(r.map((s) => s.total), [17, 17, 17, 17, 17, 0, 0, 0]);
  assert.deepEqual(r.map((s) => s.semaine), [15, 16, 17, 18, 19, 20, 21, 22]);
});

test('intervenantsParJour pour M. Alberti, semaine 5', () => {
  const r = intervenantsParJour(charger(...LES_SIX), 'M. Alberti', 5);
  assert.deepEqual(r.map((j) => j.nombre), [4, 1, 0, 1, 3, 1, 1]);
  assert.deepEqual(r[0].noms, ['C. Gross', 'J. Derenne', 'M. Champs', 'Sodoxa']);
  assert.deepEqual(r[2].noms, []);
});

test('intervenantsParJour pour M. Alberti, semaines 20 et 30', () => {
  const plannings = charger(...LES_SIX);
  const s20 = intervenantsParJour(plannings, 'M. Alberti', 20);
  assert.deepEqual(s20.map((j) => j.nombre), [4, 1, 1, 1, 3, 1, 2]);
  assert.deepEqual(s20[2].noms, ['Ambi2000']);
  assert.deepEqual(s20[6].noms, ['A. Marie', 'Sodoxa']);
  const s30 = intervenantsParJour(plannings, 'M. Alberti', 30);
  assert.deepEqual(s30.map((j) => j.nombre), [2, 2, 2, 2, 3, 2, 2]);
});

test('le nom du domicile est comparé après normalisation', () => {
  const plannings = charger(...LES_SIX);
  const attendu = intervenantsParJour(plannings, 'M. Alberti', 5);
  assert.deepEqual(intervenantsParJour(plannings, 'm alberti', 5), attendu);
  assert.deepEqual(intervenantsParJour(plannings, 'M.  Alberti', 5), attendu);
});

// Plannings fabriqués à la main (sans dépendre des fichiers fournis).
const menage = creerIntervention({ jour: 4, debut: 17, fin: 21, prestation: 'Ménage', intervenant: 'A. Marie', beneficiaire: 'M. Test', adresse: '1 rue A' });
const dom = creerPlanning({ fichier: 'S1_Dom_Test.pla', type: 'Dom', nom: 'M. Test', complement: '1 rue A', semDebut: 1, semFin: 1, interventions: [menage] });
const int = creerPlanning({ fichier: 'S1_Int_Marie.pla', type: 'Int', nom: 'A. Marie', complement: 'Aide-ménagère', semDebut: 1, semFin: 1,
  interventions: [creerIntervention({ jour: 4, debut: 17, fin: 21, prestation: '', intervenant: 'A. Marie', beneficiaire: 'M. Test', adresse: '1 rue A' })] });

test('un ménage de 4 créneaux compte pour 1', () => {
  assert.deepEqual(interventionsParSemaine([dom], { semDebut: 1, semFin: 1 }), [{ semaine: 1, total: 1 }]);
});

test('la même intervention en Dom et en Int compte pour 1', () => {
  assert.deepEqual(interventionsParSemaine([dom, int], { semDebut: 1, semFin: 1 }), [{ semaine: 1, total: 1 }]);
  assert.equal(intervenantsParJour([dom, int], 'M. Test', 1)[4].nombre, 1);
});

test('un intervenant qui passe deux fois le même jour compte une fois', () => {
  const soir = creerIntervention({ jour: 4, debut: 36, fin: 38, prestation: 'Ménage', intervenant: 'A. Marie', beneficiaire: 'M. Test', adresse: '1 rue A' });
  const dom2 = { ...dom, interventions: [menage, soir] };
  assert.equal(intervenantsParJour([dom2], 'M. Test', 1)[4].nombre, 1);
});
