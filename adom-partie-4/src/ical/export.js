// Export d'un Planning au format .ics : un VEVENT par intervention et par semaine.

import { dateDuCreneau, nombreDeSemaines } from './dates.js';

// Date → 20251229T053000Z
function formaterUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

// Protège le texte (RFC 5545, 3.3.11) : \ ; et , sont précédés d'un \, un saut de ligne devient \n.
function proteger(texte) {
  return texte.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
}

// Plie une ligne trop longue (RFC 5545, 3.1) : 75 octets au maximum par ligne.
// Les lignes de suite commencent par un espace, qui compte dans les 75 octets.
// On avance caractère par caractère pour ne jamais couper un caractère en deux (é = 2 octets).
function plier(ligne) {
  const morceaux = [];
  let courant = '';
  for (const caractere of ligne) {
    const limite = morceaux.length === 0 ? 75 : 74;
    if (Buffer.byteLength(courant + caractere) > limite) {
      morceaux.push(courant);
      courant = '';
    }
    courant += caractere;
  }
  morceaux.push(courant);
  return morceaux.join('\r\n ');
}

export function exporterIcs(planning, { annee = new Date().getFullYear(), semDebut, semFin, maintenant = new Date() } = {}) {
  // La période exportée reste dans celle du planning, et ne dépasse pas la dernière semaine de l'année
  // (une semaine 53 est ignorée si l'année n'en a que 52).
  const premiere = Math.max(semDebut ?? planning.semDebut, planning.semDebut);
  const derniere = Math.min(semFin ?? planning.semFin, planning.semFin, nombreDeSemaines(annee));

  const nomFichier = planning.fichier.replace(/\.pla$/, '');
  const dtstamp = formaterUtc(maintenant);

  const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Adom//Planning//FR', 'CALSCALE:GREGORIAN'];

  for (let semaine = premiere; semaine <= derniere; semaine++) {
    for (const intervention of planning.interventions) {
      const { jour, debut, fin } = intervention;

      // Même planning exporté deux fois = mêmes UID : l'agenda met à jour au lieu de dupliquer.
      const uid = `${nomFichier}-${annee}S${semaine}-${jour}-${debut}-${fin}`.replace(/[^A-Za-z0-9_-]/g, '_') + '@adom';

      const resume =
        planning.type === 'Int'
          ? `${planning.complement} chez ${intervention.beneficiaire}`
          : `${intervention.prestation} (${intervention.intervenant})`;

      lignes.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART:${formaterUtc(dateDuCreneau({ annee, semaine, jour, creneau: debut }))}`,
        `DTEND:${formaterUtc(dateDuCreneau({ annee, semaine, jour, creneau: fin }))}`,
        `SUMMARY:${proteger(resume)}`,
        `LOCATION:${proteger(intervention.adresse)}`,
        'END:VEVENT',
      );
    }
  }

  lignes.push('END:VCALENDAR');
  return lignes.map(plier).join('\r\n') + '\r\n'; // \r\n partout, y compris après la dernière ligne
}
