// Commande « adom jours » (partie 3, Leonie) : graphique du nombre d'intervenants par jour
// pour un domicile et une semaine (EF-04).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chargerFichiers, lireEntier } from '../affichage.js';
import { intervenantsParJour, concerneDomicile } from '../../analyse/statistiques.js';
import { genererSvgBarres } from '../../graph/svg.js';
import { JOURS } from '../../model/creneau.js';
import { normaliser } from '../../utils/normalisation.js';

export default {
  nom: 'jours',
  usage: 'adom jours <fichiers...> --domicile "M. Alberti" --semaine 12 [--sortie dossier]',
  description: 'Écrit le graphique des intervenants par jour',
  executer(args, options) {
    const semaine = lireEntier(options, 'semaine', null);
    // --domicile et --semaine sont obligatoires, et il faut au moins un fichier.
    if (args.length === 0 || !options.domicile || semaine === null || semaine < 1 || semaine > 53) {
      console.error('Il faut des fichiers, --domicile et --semaine (entre 1 et 53).\nUsage : ' + this.usage);
      return 2;
    }

    const { plannings, refus } = chargerFichiers(args);
    if (plannings.length === 0) {
      console.error('Aucun planning valide : pas de graphique.');
      return 1;
    }
    if (!concerneDomicile(plannings, options.domicile)) {
      console.error(`Aucun planning chargé ne concerne le domicile « ${options.domicile} ».`);
      return 1;
    }

    const stats = intervenantsParJour(plannings, options.domicile, semaine);
    const svg = genererSvgBarres({
      titre: `Intervenants par jour chez ${options.domicile} (semaine ${semaine})`,
      titreAxeX: 'Jour',
      titreAxeY: "Nombre d'intervenants",
      etiquettes: JOURS, // lundi ... dimanche
      valeurs: stats.map((s) => s.nombre)
    });

    // Nom de fichier : « M. Alberti » → « m_alberti »
    const nomFichier = normaliser(options.domicile).replaceAll(' ', '_');
    const dossier = options.sortie ?? '.';
    const chemin = join(dossier, `intervenants_par_jour_${nomFichier}_S${semaine}.svg`);
    try {
      mkdirSync(dossier, { recursive: true });
      writeFileSync(chemin, svg, 'utf8');
    } catch (e) {
      console.error(`Impossible d'écrire le graphique ${chemin} : ${e.message}`);
      return 1;
    }

    console.log(`Graphique écrit : ${chemin}`);
    for (const { jour, nombre, noms } of stats) {
      console.log(`${JOURS[jour]} : ${nombre}${nombre > 0 ? ' (' + noms.join(', ') + ')' : ''}`);
    }
    return refus.length > 0 ? 1 : 0;
  }
};
