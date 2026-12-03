import { normaliser } from '../utils/normalisation.js';

/**
 * Clé d'une intervention : (intervenant, bénéficiaire, jour, début, fin), noms normalisés.
 * Deux interventions de même clé, l'une vue Dom et l'autre vue Int, sont la même intervention.
 */
export function cleIntervention({ intervenant, beneficiaire, jour, debut, fin }) {
  return [normaliser(intervenant), normaliser(beneficiaire), jour, debut, fin].join('|');
}

/**
 * Fabrique une Intervention (section 3) et calcule son champ `cle`.
 * @param {{jour:number, debut:number, fin:number, prestation?:string,
 *          intervenant:string, beneficiaire:string, adresse?:string}} d
 */
export function creerIntervention({ jour, debut, fin, prestation = '', intervenant, beneficiaire, adresse = '' }) {
  const intervention = { jour, debut, fin, prestation, intervenant, beneficiaire, adresse };
  intervention.cle = cleIntervention(intervention);
  return intervention;
}

/**
 * Fabrique un Planning (section 3). Les interventions sont triées par jour puis début.
 */
export function creerPlanning({ fichier, type, nom, complement, semDebut, semFin = semDebut, interventions = [] }) {
  const triees = [...interventions].sort((a, b) => a.jour - b.jour || a.debut - b.debut);
  return { fichier, type, nom, complement, semDebut, semFin, interventions: triees };
}

/** Vrai si le planning s'applique à la semaine donnée. */
export function couvreSemaine(planning, semaine) {
  return planning.semDebut <= semaine && semaine <= planning.semFin;
}

/**
 * Interventions distinctes d'une semaine, toutes vues confondues.
 * Ne garde que les plannings dont la plage de semaines contient `semaine`.
 * Une même intervention vue en Dom et en Int forme UNE seule entrée, avec deux sources.
 * @param {object[]} plannings
 * @param {number} semaine
 * @returns {Map<string, {intervention: object, sources: {fichier:string, type:string}[]}>}
 */
export function interventionsDeLaSemaine(plannings, semaine) {
  const resultat = new Map();
  for (const planning of plannings) {
    if (!couvreSemaine(planning, semaine)) continue;
    for (const intervention of planning.interventions) {
      const source = { fichier: planning.fichier, type: planning.type };
      const entree = resultat.get(intervention.cle);
      if (entree) {
        entree.sources.push(source);
        // La vue Dom porte la prestation : on la préfère si l'entrée vient d'une vue Int.
        if (!entree.intervention.prestation && intervention.prestation) entree.intervention = intervention;
      } else {
        resultat.set(intervention.cle, { intervention, sources: [source] });
      }
    }
  }
  return resultat;
}
