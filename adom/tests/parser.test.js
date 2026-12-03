import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { chargerPla } from '../src/pla/parser.js';
import { analyserNomFichier } from '../src/pla/nomFichier.js';

const donnee = (f) => fileURLToPath(new URL(`./data/${f}`, import.meta.url));

test('analyserNomFichier', () => {
  assert.deepEqual(analyserNomFichier('dossier/S1_19_Dom_Alberti.pla'), { semDebut: 1, semFin: 19, type: 'Dom' });
  assert.deepEqual(analyserNomFichier('S20_Int_Gross.pla'), { semDebut: 20, semFin: 20, type: 'Int' });
  assert.equal(analyserNomFichier('planning.pla'), null);
  assert.equal(analyserNomFichier('S19_1_Dom_X.pla'), null); // début > fin
  assert.equal(analyserNomFichier('S0_Dom_X.pla'), null);
  assert.equal(analyserNomFichier('S54_Dom_X.pla'), null);
});

test('les six fichiers fournis', () => {
  const attendu = [
    ['S1_19_Dom_Alberti.pla', 'M. Alberti', 'Dom', 1, 19, 17],
    ['S20_Dom_Alberti.pla', 'M. Alberti', 'Dom', 20, 20, 19],
    ['S21_52_Dom_Alberti.pla', 'M. Alberti', 'Dom', 21, 52, 22],
    ['S1_19_Int_Gros.pla', 'C. Gross', 'Int', 1, 19, 4],
    ['S21_52_Int_Gross.pla', 'C. Gross', 'Int', 21, 52, 8],
  ];
  for (const [f, nom, type, semDebut, semFin, n] of attendu) {
    const { planning, erreur } = chargerPla(donnee(f));
    assert.equal(erreur, undefined, f);
    assert.equal(planning.fichier, f);
    assert.equal(planning.nom, nom);
    assert.equal(planning.type, type);
    assert.equal(planning.semDebut, semDebut);
    assert.equal(planning.semFin, semFin);
    assert.equal(planning.interventions.length, n, f);
  }
  assert.deepEqual(chargerPla(donnee('S20_Int_Gross.pla')).erreur,
    { fichier: 'S20_Int_Gross.pla', ligne: 18, message: '8 valeurs au lieu de 7' });
});

test('regroupement des créneaux dans S20_Dom_Alberti.pla', () => {
  const { interventions } = chargerPla(donnee('S20_Dom_Alberti.pla')).planning;
  const menage = interventions.find((i) => i.jour === 4 && i.prestation === 'Ménage');
  assert.deepEqual([menage.debut, menage.fin, menage.intervenant], [17, 21, 'A. Marie']);
  const psy = interventions.find((i) => i.jour === 0 && i.prestation === 'AuxMedicoPsy');
  assert.deepEqual([psy.debut, psy.fin, psy.intervenant], [29, 31, 'J. Derenne']);
  const repasLundi = interventions.filter((i) => i.jour === 0 && i.prestation === 'Repas');
  assert.equal(repasLundi.length, 2);
  assert.equal(menage.beneficiaire, 'M. Alberti');
  assert.equal(menage.adresse, '55 bis, rue Pinel, 99117 Tiloint');
});

test('vue intervenant : bénéficiaire et adresse', () => {
  const { interventions } = chargerPla(donnee('S21_52_Int_Gross.pla')).planning;
  const val = interventions.find((i) => i.beneficiaire === 'Mme. Val');
  assert.equal(val.intervenant, 'C. Gross');
  assert.equal(val.adresse, '32, rue Bel, 99120 Yers');
  assert.equal(val.prestation, '');
});

test('fichiers refusés', () => {
  const cas = [
    ['inexistant/S20_Dom_X.pla', null, /introuvable/],
    ['planning.pla', null, /nom de fichier invalide/],
    ['S20_Dom_JoursIncomplets.pla', 2, /ligne des jours/],
    ['S20_Dom_47Creneaux.pla', null, /47 lignes de créneaux au lieu de 48/],
    ['S20_Dom_SansPointVirgule.pla', 10, /;/],
    ['S20_Dom_CelluleInvalide.pla', 10, /valeur invalide le lundi/],
  ];
  for (const [f, ligne, motif] of cas) {
    const { planning, erreur } = chargerPla(donnee(f));
    assert.equal(planning, undefined, f);
    assert.equal(erreur.ligne, ligne, f);
    assert.match(erreur.message, motif, f);
    assert.ok(erreur.fichier.endsWith('.pla'), f);
  }
});

test('BOM et fins de ligne LF acceptés', () => {
  const { planning } = chargerPla(donnee('S20_Dom_BomLf.pla'));
  assert.equal(planning.nom, 'M. Alberti');
  assert.equal(planning.interventions.length, 19);
});

test('chargerPla ne lève jamais d\'exception et ne modifie pas le fichier', () => {
  const f = donnee('S20_Dom_Alberti.pla');
  const avant = fs.readFileSync(f);
  assert.doesNotThrow(() => chargerPla(undefined));
  assert.doesNotThrow(() => chargerPla(donnee('')));
  chargerPla(f);
  assert.deepEqual(fs.readFileSync(f), avant);
});
