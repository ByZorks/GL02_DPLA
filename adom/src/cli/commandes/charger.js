// Commande « adom charger <fichiers...> » : vérifie des fichiers .pla et résume leur contenu.
// Elle suit le contrat de commande du groupe : le routeur de David appelle executer(args, options).
import { chargerPla } from '../../pla/parser.js';
import { libelleSemaines } from '../../model/creneau.js';

export default {
  nom: 'charger',                         // le mot tapé après « adom »
  usage: 'adom charger <fichiers...>',    // affiché dans l'aide et en cas de mauvaise utilisation
  description: 'Vérifie des fichiers .pla et résume ce qu\'ils contiennent',
  // args = liste des fichiers donnés ; options = les --options (inutilisées ici).
  // Renvoie le code de retour : 0 = tout accepté, 1 = au moins un refus, 2 = mauvaise utilisation.
  executer(args, options) {
    if (args.length === 0) {
      console.error('Aucun fichier donné.\nUsage : ' + this.usage); // this = cet objet commande
      return 2;
    }
    let refuses = 0;
    for (const chemin of args) {
      const { planning, erreur } = chargerPla(chemin); // l'un des deux est undefined
      if (erreur) {
        refuses++;
        // On n'affiche « , ligne N » que si l'erreur concerne une ligne précise.
        const ligne = erreur.ligne === null ? '' : `, ligne ${erreur.ligne}`;
        console.error(`REFUSÉ : ${erreur.fichier}${ligne} : ${erreur.message}`); // sortie d'erreur
      } else {
        const n = planning.interventions.length;
        // Exemple : « OK : S20_Dom_Alberti.pla — M. Alberti (Dom, semaine 20) : 19 interventions »
        console.log(`OK : ${planning.fichier} — ${planning.nom} (${planning.type}, ${libelleSemaines(planning.semDebut, planning.semFin)}) : ${n} intervention${n > 1 ? 's' : ''}`);
      }
      // Un refus n'arrête pas la boucle : les autres fichiers sont quand même traités.
    }
    return refuses > 0 ? 1 : 0;
  }
};
