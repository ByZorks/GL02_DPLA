import { test } from 'node:test';
import assert from 'node:assert/strict';
import { principal } from '../src/cli/index.js';
import { decouperArguments } from '../src/cli/index.js';
import { lireAnnee, lireEntier } from '../src/cli/affichage.js';

test('le routeur découpe les arguments et refuse une option sans valeur', () => {
  assert.deepEqual(decouperArguments(['a.pla', '--annee', '2026', 'b.pla', '--pro', 'A. Marie']), {
    args: ['a.pla', 'b.pla'],
    options: { annee: '2026', pro: 'A. Marie' }
  });
  assert.equal(decouperArguments(['--annee']), null);
  assert.equal(decouperArguments(['--annee', '--pro', 'A. Marie']), null);
});

test('aide, commande inconnue et mauvaise utilisation ont les bons codes', async () => {
  assert.equal(await principal([]), 0);
  assert.equal(await principal(['aide']), 0);
  assert.equal(await principal(['--aide']), 0);

  assert.equal(await principal(['inconnue']), 2);
  assert.equal(await principal(['charger']), 2);

  assert.equal(
      await principal(['conflits', 'planning.pla', '--ics', 'agenda.ics']),
      2
  );
});

test('les options entières et l’année sont interprétées comme prévu', () => {
  assert.equal(lireEntier({}, 'debut', 1), 1);
  assert.equal(lireEntier({ debut: '12' }, 'debut', 1), 12);
  assert.equal(lireEntier({ debut: '1.5' }, 'debut', 1), null);
  assert.equal(lireEntier({ debut: '12x' }, 'debut', 1), null);

  assert.equal(lireAnnee({}), new Date().getFullYear());
  assert.equal(lireAnnee({ annee: '2026' }), 2026);
  assert.equal(lireAnnee({ annee: '20x6' }), null);
  assert.equal(lireAnnee({ annee: '2026.5' }), null);
});
