// adom export <fichier.pla> [--annee 2026] [--sortie f.ics]

import { writeFileSync } from 'node:fs';
import { chargerFichiers, lireAnnee } from '../affichage.js';
import { exporterIcs } from '../../ical/export.js';

const usage = 'adom export <fichier.pla> [--annee 2026] [--sortie f.ics]';

export default {
  nom: 'export',
  usage,
  description: 'Écrit le planning au format iCalendar (.ics)',
  executer(args, options) {
    if (args.length !== 1) {
      console.error(`Usage : ${usage}`);
      return 2;
    }
    const annee = lireAnnee(options);
    if (!Number.isInteger(annee)) {
      console.error(`L'option --annee doit être un nombre entier. Usage : ${usage}`);
      return 2;
    }

    const { plannings } = chargerFichiers(args); // affiche lui-même les fichiers refusés
    if (plannings.length === 0) return 1;

    const texte = exporterIcs(plannings[0], { annee });

    // Sans --sortie, le texte .ics part sur la sortie standard (on peut le rediriger vers un fichier).
    if (!options.sortie) {
      process.stdout.write(texte);
      return 0;
    }

    try {
      writeFileSync(options.sortie, texte, 'utf8');
    } catch (erreur) {
      console.error(`Impossible d'écrire ${options.sortie} : ${erreur.message}`);
      return 1;
    }
    const nombre = texte.split('BEGIN:VEVENT').length - 1;
    console.error(`Fichier écrit : ${options.sortie} (${nombre} événement${nombre > 1 ? 's' : ''})`);
    return 0;
  },
};
