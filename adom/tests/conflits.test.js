import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detecterConflits } from '../src/analyse/conflits.js';
import { normaliser } from '../src/utils/normalisation.js';

// Fabrique un planning à la main ; "autre" = l'autre personne de l'intervention
function planning(type, nom, creneaux, semDebut = 1, semFin = 19) {
  const interventions = creneaux.map(([autre, jour, debut, fin]) => {
    const intervenant = type === 'Dom' ? autre : nom;
    const beneficiaire = type === 'Dom' ? nom : autre;
    const cle = [normaliser(intervenant), normaliser(beneficiaire), jour, debut, fin].join('|');
    return { jour, debut, fin, intervenant, beneficiaire, cle };
  });
  return { fichier: `S${semDebut}_${semFin}_${type}_${nom}.pla`, type, nom, semDebut, semFin, interventions };
}

const averes = (liste) => liste.filter((c) => c.certitude === 'avere');
const alberti = planning('Dom', 'M. Alberti', [['C. Gross', 0, 13, 14]]);

test('deux vues identiques : rien à signaler', () => {
  const gross = planning('Int', 'C. Gross', [['M. Alberti', 0, 13, 14]]);
  assert.deepEqual(detecterConflits([alberti, gross]), []);
});

test('intervenants différents : pas de chevauchement', () => {
  const autre = planning('Dom', 'M. Dupont', [['A. Marie', 0, 13, 14]]);
  assert.deepEqual(averes(detecterConflits([alberti, autre])), []);
});

test('vue manquante : non vérifiable', () => {
  const [c, ...reste] = detecterConflits([alberti]);
  assert.equal(reste.length, 0);
  assert.equal(c.type, 'incoherence');
  assert.equal(c.certitude, 'non_verifiable');
  assert.equal(c.planningManquant, 'C. Gross');
  assert.deepEqual([c.semDebut, c.semFin], [1, 19]);
});

test('absente du planning intervenant : incohérence avérée', () => {
  const gross = planning('Int', 'C. Gross', []);
  const [c, ...reste] = detecterConflits([alberti, gross]);
  assert.equal(reste.length, 0);
  assert.equal(c.type, 'incoherence');
  assert.equal(c.certitude, 'avere');
});

test('chevauchement avéré', () => {
  const dupont = planning('Dom', 'M. Dupont', [['C. Gross', 0, 13, 14]]);
  const liste = averes(detecterConflits([alberti, dupont]));
  assert.equal(liste.length, 1);
  assert.equal(liste[0].type, 'chevauchement');
});

test('horaires qui se touchent : pas de chevauchement', () => {
  const dupont = planning('Dom', 'M. Dupont', [['C. Gross', 0, 14, 15]]);
  assert.deepEqual(averes(detecterConflits([alberti, dupont])), []);
});

test('occupation .ics : seulement la bonne semaine et la bonne année', () => {
  const dom = planning('Dom', 'M. Alberti', [['J. Derenne', 0, 29, 31]]);
  const occupation = { intervenant: 'J. Derenne', annee: 2026, semaine: 5, jour: 0, debut: 29, fin: 30 };

  const liste = averes(detecterConflits([dom], [occupation], { annee: 2026 }));
  assert.equal(liste.length, 1);
  const c = liste[0];
  assert.deepEqual([c.type, c.semDebut, c.semFin, c.debut, c.fin], ['occupation', 5, 5, 29, 30]);

  assert.deepEqual(averes(detecterConflits([dom], [occupation], { annee: 2027 })), []);
});