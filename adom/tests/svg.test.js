// Tests de la partie 3 : le dessin SVG.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genererSvgBarres, echapper, pasGraduation } from '../src/graph/svg.js';

const exemple = (valeurs, etiquettes = valeurs.map((_, i) => `S${i + 1}`)) => genererSvgBarres({
  titre: 'Essai', titreAxeX: 'Semaine', titreAxeY: 'Total', etiquettes, valeurs
});

test('le résultat est un fichier SVG complet', () => {
  const svg = exemple([3, 5, 0]);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('viewBox="0 0 800 450"'));
  assert.ok(svg.includes('<title>Essai</title>'));
  assert.ok(svg.trim().endsWith('</svg>'));
});

test('une barre par valeur, y compris pour 0', () => {
  const svg = exemple([3, 5, 0, 7]);
  const barres = svg.match(/<rect class="barre"/g) ?? [];
  assert.equal(barres.length, 4);
  assert.ok(svg.includes('>0</text>')); // la valeur 0 est écrite au-dessus de sa barre
});

test('les caractères spéciaux sont protégés', () => {
  assert.equal(echapper('A & B <c> "d"'), 'A &amp; B &lt;c&gt; &quot;d&quot;');
  const svg = genererSvgBarres({ titre: 'Tom & Jerry', titreAxeX: 'x < y', titreAxeY: 'y', etiquettes: ['"a"'], valeurs: [1] });
  assert.ok(svg.includes('Tom &amp; Jerry'));
  assert.ok(svg.includes('x &lt; y'));
  assert.ok(svg.includes('&quot;a&quot;'));
  assert.ok(!svg.includes('Tom & Jerry'));
});

test('au plus 6 graduations, avec un pas rond', () => {
  assert.equal(pasGraduation(4), 1);
  assert.equal(pasGraduation(19), 5);
  assert.equal(pasGraduation(30), 10);
  assert.equal(pasGraduation(240), 50);
});

test('52 semaines : une étiquette sur trois seulement', () => {
  const valeurs = Array(52).fill(10);
  const svg = exemple(valeurs);
  assert.equal((svg.match(/<rect class="barre"/g) ?? []).length, 52);
  assert.ok(svg.includes('>S1<') && svg.includes('>S4<'));
  assert.ok(!svg.includes('>S2<') && !svg.includes('>S3<'));
});
