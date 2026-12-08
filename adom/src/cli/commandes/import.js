// adom import <f.ics> --pro "Nom"

import { readFileSync } from 'node:fs';
import { importerIcs } from '../../ical/import.js';
import { heureParis, creneauDeDate } from '../../ical/dates.js';

const usage = 'adom import <f.ics> --pro "Nom"';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const deuxChiffres = (nombre) => String(nombre).padStart(2, '0');

// « lundi 23/03/2026 » (jour de Paris)
function texteDate(date) {
  const p = heureParis(date);
  return `${JOURS[creneauDeDate(date).jour]} ${deuxChiffres(p.jourDuMois)}/${deuxChiffres(p.mois)}/${p.annee}`;
}

// « 06h30 » (heure de Paris)
function texteHeure(date) {
  const p = heureParis(date);
  return `${deuxChiffres(p.heure)}h${deuxChiffres(p.minute)}`;
}

// « lundi 23/03/2026 06h30–07h00 », ou avec les deux dates si la plage change de jour.
function textePlage({ debut, fin }) {
  if (texteDate(debut) === texteDate(fin)) {
    return `${texteDate(debut)} ${texteHeure(debut)}–${texteHeure(fin)}`;
  }
  return `${texteDate(debut)} ${texteHeure(debut)} → ${texteDate(fin)} ${texteHeure(fin)}`;
}

export default {
  nom: 'import',
  usage,
  description: 'Affiche les plages occupées lues dans un fichier .ics',
  executer(args, options) {
    if (args.length !== 1 || !options.pro) {
      console.error(`Usage : ${usage}`);
      return 2;
    }

    let texte;
    try {
      texte = readFileSync(args[0], 'utf8');
    } catch {
      console.error(`Fichier introuvable ou illisible : ${args[0]}`);
      return 1;
    }

    const { plages, anomalies } = importerIcs(texte, options.pro);

    for (const anomalie of anomalies) console.error(anomalie);
    for (const plage of plages) console.log(`${textePlage(plage)} : ${plage.resume}`);
    console.log(`${plages.length} plage(s) occupée(s) pour ${options.pro}, ${anomalies.length} anomalie(s)`);

    return anomalies.length === 0 ? 0 : 1;
  },
};
