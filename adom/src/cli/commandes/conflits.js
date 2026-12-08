import { readFileSync } from 'node:fs';
import { detecterConflits } from '../../analyse/conflits.js';
import { importerIcs, plagesVersOccupations } from '../../ical/import.js';
import { libelleHeure, libelleSemaines } from '../../model/creneau.js';
import { normaliser } from '../../utils/normalisation.js';
import { chargerFichiers, lireAnnee } from '../affichage.js';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/**
 * Retourne une ligne de texte décrivant un conflit.
 * @param c
 * @returns {string}
 */
function ligneConflit(c) {
  return `[${c.type}] ${libelleSemaines(c.semDebut, c.semFin)}, ${JOURS[c.jour]} `
      + `${libelleHeure(c.debut)}–${libelleHeure(c.fin)} : ${c.message} (${c.plannings.join(', ')})`;
}

/**
 * Retourne un résumé des interventions non vérifiables
 * @param conflits
 * @returns {string}
 */
function bilanNonVerifiables(conflits) {
  // Une même intervention présente dans plusieurs fichiers ne compte qu'une fois
  const interventions = new Map();
  for (const c of conflits) {
    interventions.set(JSON.stringify([c.jour, c.debut, c.fin, c.message]), c.planningManquant);
  }

  const manquants = new Map();
  for (const nom of interventions.values()) {
    const cle = normaliser(nom);
    if (!manquants.has(cle))
      manquants.set(cle, { nom, nombre: 0 });

    manquants.get(cle).nombre++;
  }

  const liste = [...manquants.values()]
      .sort((a, b) => b.nombre - a.nombre)
      .map((m) => `${m.nom} (${m.nombre})`)
      .join(', ');
  const s = interventions.size > 1 ? 's' : '';
  return `${interventions.size} intervention${s} non vérifiable${s}, plannings manquants : ${liste}`;
}

export default {
  nom: 'conflits',
  usage: 'adom conflits <fichiers...> [--ics f.ics --pro "Nom"] [--annee 2026]',
  description: 'Liste les conflits et incohérences entre plannings',

  executer(args, options) {
    const annee = lireAnnee(options);
    if (args.length === 0 || (options.ics && !options.pro) || !Number.isInteger(annee)) {
      console.error(`Usage : ${this.usage}`);
      return 2;
    }

    const { plannings, refus } = chargerFichiers(args);
    if (plannings.length === 0) {
      console.error('Aucun planning exploitable : comparaison impossible.');
      return 1;
    }

    let occupations = [];
    if (options.ics) {
      let texte;
      try {
        texte = readFileSync(options.ics, 'utf8');
      } catch {
        console.error(`Impossible d'ouvrir le fichier ${options.ics}`);
        return 1;
      }

      const { plages, anomalies } = importerIcs(texte, options.pro);
      for (const anomalie of anomalies)
        console.error(anomalie);

      occupations = plagesVersOccupations(plages);
    }

    const conflits = detecterConflits(plannings, occupations, { annee });
    const averes = conflits.filter((c) => c.certitude === 'avere');
    const nonVerifiables = conflits.filter((c) => c.certitude === 'non_verifiable');

    for (const c of averes)
      console.log(ligneConflit(c));

    if (nonVerifiables.length > 0)
      console.log(bilanNonVerifiables(nonVerifiables));

    console.log(averes.length === 0 ? 'Aucun conflit avéré' : `${averes.length} conflit(s) avéré(s)`);

    return averes.length === 0 && refus.length === 0 ? 0 : 1;
  },
};