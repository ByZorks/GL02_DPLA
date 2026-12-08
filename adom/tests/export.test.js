import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { exporterIcs } from '../src/ical/export.js';
import { importerIcs, plagesVersOccupations } from '../src/ical/import.js';

const MAINTENANT = new Date('2026-12-03T10:15:00Z');
const compter = (texte) => texte.split('BEGIN:VEVENT').length - 1;

// Un planning fabriqué à la main (même forme qu'en section 3 du document de consignes).
function planningInt(interventions) {
  return {
    fichier: 'S1_19_Int_Gros.pla',
    type: 'Int',
    nom: 'C. Gross',
    complement: 'Infirmière',
    semDebut: 1,
    semFin: 19,
    interventions,
  };
}
const interventionChezAlberti = {
  jour: 0, debut: 13, fin: 14, prestation: '', intervenant: 'C. Gross',
  beneficiaire: 'M. Alberti', adresse: '55 bis, rue Pinel, 99117 Tiloint',
};

// ---------- avec des plannings fabriqués à la main ----------

test('une intervention, une semaine : texte exact', () => {
  const texte = exporterIcs(planningInt([interventionChezAlberti]), { annee: 2026, semDebut: 1, semFin: 1, maintenant: MAINTENANT });
  const attendu = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Adom//Planning//FR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:S1_19_Int_Gros-2026S1-0-13-14@adom',
    'DTSTAMP:20261203T101500Z',
    'DTSTART:20251229T053000Z',
    'DTEND:20251229T060000Z',
    'SUMMARY:Infirmière chez M. Alberti',
    'LOCATION:55 bis\\, rue Pinel\\, 99117 Tiloint',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
  assert.equal(texte, attendu);
});

test('par défaut : toutes les semaines du planning', () => {
  const texte = exporterIcs(planningInt([interventionChezAlberti]), { annee: 2026 });
  assert.equal(compter(texte), 19);
});

test('semDebut et semFin ne peuvent pas déborder du planning', () => {
  const texte = exporterIcs(planningInt([interventionChezAlberti]), { annee: 2026, semDebut: 10, semFin: 40 });
  assert.equal(compter(texte), 10); // semaines 10 à 19
  assert.equal(compter(exporterIcs(planningInt([interventionChezAlberti]), { annee: 2026, semDebut: 1, semFin: 3 })), 3);
});

test('semaine 53 : ignorée si l\'année n\'en a que 52, exportée sinon', () => {
  const planning = { ...planningInt([interventionChezAlberti]), semDebut: 52, semFin: 53 };
  assert.equal(compter(exporterIcs(planning, { annee: 2025 })), 1); // 2025 : 52 semaines
  assert.equal(compter(exporterIcs(planning, { annee: 2026 })), 2); // 2026 : 53 semaines
});

test('même planning exporté deux fois : mêmes UID', () => {
  const planning = planningInt([interventionChezAlberti]);
  const uids = (texte) => texte.match(/^UID:.*$/gm);
  const premier = exporterIcs(planning, { annee: 2026, maintenant: new Date('2026-01-01T00:00:00Z') });
  const second = exporterIcs(planning, { annee: 2026, maintenant: new Date('2026-06-01T00:00:00Z') });
  assert.deepEqual(uids(premier), uids(second));
  assert.equal(new Set(uids(premier)).size, 19); // et tous différents entre eux
});

test('UID : les caractères autres que lettres, chiffres, _ et - sont remplacés par _', () => {
  const planning = { ...planningInt([interventionChezAlberti]), fichier: 'S1_Int_Élodie Martin.pla' };
  const texte = exporterIcs(planning, { annee: 2026, semDebut: 1, semFin: 1 });
  assert.match(texte, /^UID:S1_Int__lodie_Martin-2026S1-0-13-14@adom\r$/m);
});

test('une intervention qui finit à minuit (fin = 48) se termine à 00h00 le lendemain', () => {
  const tard = { ...interventionChezAlberti, debut: 46, fin: 48 };
  const texte = exporterIcs(planningInt([tard]), { annee: 2026, semDebut: 13, semFin: 13 });
  assert.match(texte, /^DTSTART:20260323T220000Z\r$/m); // lundi 23h00 à Paris
  assert.match(texte, /^DTEND:20260323T230000Z\r$/m); // mardi 00h00 à Paris
});

test('vue Dom : SUMMARY = prestation (intervenant), LOCATION = adresse du domicile', () => {
  const planning = {
    fichier: 'S20_Dom_Alberti.pla', type: 'Dom', nom: 'M. Alberti', complement: '55 bis, rue Pinel, 99117 Tiloint',
    semDebut: 20, semFin: 20,
    interventions: [{ jour: 4, debut: 17, fin: 21, prestation: 'Ménage', intervenant: 'A. Marie', beneficiaire: 'M. Alberti', adresse: '55 bis, rue Pinel, 99117 Tiloint' }],
  };
  const texte = exporterIcs(planning, { annee: 2026 });
  assert.match(texte, /^SUMMARY:Ménage \(A\. Marie\)\r$/m);
  assert.match(texte, /^LOCATION:55 bis\\, rue Pinel\\, 99117 Tiloint\r$/m);
});

test('protection du texte : \\ ; , et saut de ligne', () => {
  const bizarre = { ...interventionChezAlberti, beneficiaire: 'A;B,C\\D\nE' };
  const texte = exporterIcs(planningInt([bizarre]), { annee: 2026, semDebut: 1, semFin: 1 });
  assert.match(texte, /^SUMMARY:Infirmière chez A\\;B\\,C\\\\D\\nE\r$/m);
});

test('SUMMARY accentué de plus de 75 octets : lignes pliées, jamais plus de 75 octets, texte restitué', () => {
  const long = { ...interventionChezAlberti, beneficiaire: 'Mme Éléonore Où-Êtes-Vous Ça-Été Général' + ' é'.repeat(30) };
  const texte = exporterIcs(planningInt([long]), { annee: 2026, semDebut: 1, semFin: 1 });

  const lignesPhysiques = texte.split('\r\n');
  for (const ligne of lignesPhysiques) {
    assert.ok(Buffer.byteLength(ligne) <= 75, `ligne trop longue (${Buffer.byteLength(ligne)} octets) : ${ligne}`);
  }
  const suites = lignesPhysiques.filter((ligne) => ligne.startsWith(' '));
  assert.ok(suites.length >= 1, 'le SUMMARY aurait dû être plié');

  const depliee = texte.replace(/\r\n /g, '');
  assert.ok(depliee.includes(`SUMMARY:Infirmière chez ${long.beneficiaire}\r\n`));
});

test('fins de ligne \\r\\n partout, y compris après la dernière ligne', () => {
  const texte = exporterIcs(planningInt([interventionChezAlberti]), { annee: 2026, semDebut: 1, semFin: 1 });
  assert.ok(texte.endsWith('END:VCALENDAR\r\n'));
  assert.equal(texte.replace(/\r\n/g, '').includes('\n'), false);
});

// ---------- avec les vrais fichiers (nécessite la partie 1 de Philibert) ----------

let chargerPla = null;
try {
  ({ chargerPla } = await import('../src/pla/parser.js'));
} catch {
  // la partie 1 n'est pas encore livrée : les tests ci-dessous sont sautés
}
const sansPartie1 = chargerPla ? false : "la partie 1 (src/pla/parser.js) n'est pas encore livrée";

function charger(nom) {
  const resultat = chargerPla(fileURLToPath(new URL(`./data/${nom}`, import.meta.url)));
  assert.ok(resultat.planning, `${nom} devrait être accepté`);
  return resultat.planning;
}

test('S1_19_Int_Gros.pla pour 2026 : 76 événements, le premier à 20251229T053000Z', { skip: sansPartie1 }, () => {
  const texte = exporterIcs(charger('S1_19_Int_Gros.pla'), { annee: 2026 });
  assert.equal(compter(texte), 76);
  assert.match(texte, /^DTSTART:20251229T053000Z\r$/m);
});

test('S21_52_Int_Gross.pla pour 2026 : 256 événements', { skip: sansPartie1 }, () => {
  assert.equal(compter(exporterIcs(charger('S21_52_Int_Gross.pla'), { annee: 2026 })), 256);
});

test('S20_Dom_Alberti.pla pour 2026 : 19 événements', { skip: sansPartie1 }, () => {
  assert.equal(compter(exporterIcs(charger('S20_Dom_Alberti.pla'), { annee: 2026 })), 19);
});

test('export, import, plagesVersOccupations : 76 occupations identiques aux interventions (Gross, S1_19)', { skip: sansPartie1 }, () => {
  const planning = charger('S1_19_Int_Gros.pla');
  const { plages, anomalies } = importerIcs(exporterIcs(planning, { annee: 2026 }), planning.nom);
  assert.deepEqual(anomalies, []);

  const attendu = [];
  for (let semaine = planning.semDebut; semaine <= planning.semFin; semaine++) {
    for (const { jour, debut, fin } of planning.interventions) {
      attendu.push({ intervenant: planning.nom, annee: 2026, semaine, jour, debut, fin });
    }
  }
  const occupations = plagesVersOccupations(plages);
  assert.equal(occupations.length, 76);
  assert.deepEqual(occupations, attendu);
});
