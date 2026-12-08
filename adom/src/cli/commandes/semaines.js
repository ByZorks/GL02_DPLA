// Commande « adom semaines » (partie 3, Leonie) : graphique du nombre d'interventions par semaine (EF-03).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chargerFichiers, lireEntier } from '../affichage.js';
import { interventionsParSemaine } from '../../analyse/statistiques.js';
import { genererSvgBarres } from '../../graph/svg.js';

export default {
  nom: 'semaines',
  usage: 'adom semaines <fichiers...> --debut 1 --fin 19 [--sortie dossier]',
  description: 'Écrit le graphique des interventions par semaine',
  // args = fichiers .pla ; options = { debut: '1', fin: '19', sortie: 'dossier' } (valeurs en texte)
  executer(args, options) {
    if (args.length === 0) {
      console.error('Aucun fichier donné.\nUsage : ' + this.usage);
      return 2;
    }

    const { plannings, refus } = chargerFichiers(args); // affiche déjà les fichiers refusés
    if (plannings.length === 0) {
      console.error('Aucun planning valide : pas de graphique.');
      return 1;
    }

    // Sans --debut / --fin : plus petite et plus grande semaine des plannings chargés.
    const debut = lireEntier(options, 'debut', Math.min(...plannings.map((p) => p.semDebut)));
    const fin = lireEntier(options, 'fin', Math.max(...plannings.map((p) => p.semFin)));
    if (debut === null || fin === null || debut < 1 || debut > fin || fin > 53) {
      console.error('Semaines invalides : il faut 1 ≤ début ≤ fin ≤ 53.\nUsage : ' + this.usage);
      return 2;
    }

    const stats = interventionsParSemaine(plannings, { semDebut: debut, semFin: fin });
    const svg = genererSvgBarres({
      titre: "Nombre d'interventions par semaine",
      titreAxeX: 'Semaine',
      titreAxeY: "Nombre d'interventions",
      etiquettes: stats.map((s) => `S${s.semaine}`),
      valeurs: stats.map((s) => s.total)
    });

    const dossier = options.sortie ?? '.';
    const chemin = join(dossier, `interventions_par_semaine_S${debut}-S${fin}.svg`);
    try {
      mkdirSync(dossier, { recursive: true }); // crée le dossier s'il n'existe pas
      writeFileSync(chemin, svg, 'utf8');
    } catch (e) {
      console.error(`Impossible d'écrire le graphique ${chemin} : ${e.message}`);
      return 1;
    }

    const total = stats.reduce((somme, s) => somme + s.total, 0);
    console.log(`Graphique écrit : ${chemin}`);
    console.log(`${stats.length} semaine(s), ${total} intervention(s) au total.`);
    return refus.length > 0 ? 1 : 0; // un fichier refusé n'empêche pas le graphique, mais c'est une anomalie
  }
};
