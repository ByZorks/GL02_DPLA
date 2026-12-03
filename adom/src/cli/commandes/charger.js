import { chargerPla } from '../../pla/parser.js';
import { libelleSemaines } from '../../model/creneau.js';

export default {
  nom: 'charger',
  usage: 'adom charger <fichiers...>',
  description: 'Vérifie des fichiers .pla et résume ce qu\'ils contiennent',
  executer(args, options) {
    if (args.length === 0) {
      console.error('Aucun fichier donné.\nUsage : ' + this.usage);
      return 2;
    }
    let refuses = 0;
    for (const chemin of args) {
      const { planning, erreur } = chargerPla(chemin);
      if (erreur) {
        refuses++;
        const ligne = erreur.ligne === null ? '' : `, ligne ${erreur.ligne}`;
        console.error(`REFUSÉ : ${erreur.fichier}${ligne} : ${erreur.message}`);
      } else {
        const n = planning.interventions.length;
        console.log(`OK : ${planning.fichier} — ${planning.nom} (${planning.type}, ${libelleSemaines(planning.semDebut, planning.semFin)}) : ${n} intervention${n > 1 ? 's' : ''}`);
      }
    }
    return refuses > 0 ? 1 : 0;
  }
};
