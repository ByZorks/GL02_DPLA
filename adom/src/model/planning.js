// Modèle de données partagé par tout le groupe : la forme des objets Intervention et Planning.
// Ce fichier ne lit aucun fichier : il fabrique et range des objets.
import { normaliser } from '../utils/normalisation.js';

/**
 * Clé d'une intervention : (intervenant, bénéficiaire, jour, début, fin), noms normalisés.
 * Deux interventions de même clé, l'une vue Dom et l'autre vue Int, sont la même intervention.
 */
// Les accolades dans les paramètres « déstructurent » l'objet reçu : on en sort directement les champs utiles.
export function cleIntervention({ intervenant, beneficiaire, jour, debut, fin }) {
  // On met les 5 valeurs dans un tableau puis on les colle avec des « | ».
  // Exemple : 'a marie|m alberti|4|17|21'. Les noms sont normalisés pour que « Mme. Val » = « Mme Val ».
  return [normaliser(intervenant), normaliser(beneficiaire), jour, debut, fin].join('|');
}

/**
 * Fabrique une Intervention (section 3) et calcule son champ `cle`.
 * @param {{jour:number, debut:number, fin:number, prestation?:string,
 *          intervenant:string, beneficiaire:string, adresse?:string}} d
 */
// prestation = '' et adresse = '' sont des valeurs par défaut (la vue Int n'a pas de prestation).
export function creerIntervention({ jour, debut, fin, prestation = '', intervenant, beneficiaire, adresse = '' }) {
  // Raccourci : { jour } veut dire { jour: jour }.
  // jour : 0 = lundi … 6 = dimanche. debut : premier créneau (inclus). fin : créneau APRÈS le dernier (exclu),
  // donc la durée vaut fin - debut créneaux de 30 minutes.
  const intervention = { jour, debut, fin, prestation, intervenant, beneficiaire, adresse };
  intervention.cle = cleIntervention(intervention); // on passe toujours par ici, donc une intervention a toujours sa clé
  return intervention;
}

/**
 * Fabrique un Planning (section 3). Les interventions sont triées par jour puis début.
 */
// semFin = semDebut : pour un fichier d'une seule semaine (S20_…), la fin vaut le début.
export function creerPlanning({ fichier, type, nom, complement, semDebut, semFin = semDebut, interventions = [] }) {
  // [...interventions] fait une COPIE du tableau : sort() modifie le tableau trié, on ne touche pas à l'original.
  // Règle de tri : on compare d'abord les jours ; si c'est le même jour (différence 0, considérée comme « faux »),
  // le || passe à la comparaison des débuts. Un résultat négatif place a avant b.
  const triees = [...interventions].sort((a, b) => a.jour - b.jour || a.debut - b.debut);
  return { fichier, type, nom, complement, semDebut, semFin, interventions: triees };
}

/** Vrai si le planning s'applique à la semaine donnée. */
export function couvreSemaine(planning, semaine) {
  // Exemple : semaine 5 avec S1_19 → 1 <= 5 et 5 <= 19 → vrai.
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
  // Une Map est un dictionnaire : clé d'intervention → { intervention, sources }.
  const resultat = new Map();
  for (const planning of plannings) {
    if (!couvreSemaine(planning, semaine)) continue; // ce planning ne concerne pas cette semaine : on passe au suivant
    for (const intervention of planning.interventions) {
      const source = { fichier: planning.fichier, type: planning.type }; // d'où vient cette intervention
      const entree = resultat.get(intervention.cle); // undefined si la clé n'a pas encore été vue
      if (entree) {
        // Déjà vue (dans l'autre vue) : c'est la même intervention, on ajoute seulement la source.
        entree.sources.push(source);
        // La vue Dom porte la prestation : on la préfère si l'entrée vient d'une vue Int.
        if (!entree.intervention.prestation && intervention.prestation) entree.intervention = intervention;
      } else {
        // Première fois qu'on voit cette clé : nouvelle entrée avec une seule source.
        resultat.set(intervention.cle, { intervention, sources: [source] });
      }
    }
  }
  return resultat;
}
