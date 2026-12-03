import { creerIntervention } from '../model/planning.js';
import { NB_CRENEAUX } from '../model/creneau.js';

/** Expression d'une cellule non vide : « Texte (Détail) ». */
export const MOTIF_CELLULE = /^(.*?)\s*\((.*)\)$/;

/**
 * Regroupe les créneaux consécutifs d'un même jour portant exactement le même texte
 * en une seule Intervention. Pas de regroupement à travers minuit.
 * @param {string[][]} grille grille[creneau][jour] = texte de la cellule (« vide » ou « Texte (Détail) »)
 * @param {{type:'Dom'|'Int', nom:string, complement:string}} entete
 * @returns {object[]} interventions triées par jour puis début
 */
export function regrouper(grille, { type, nom, complement }) {
  const interventions = [];
  for (let jour = 0; jour < 7; jour++) {
    let debut = 0;
    while (debut < NB_CRENEAUX) {
      const texte = grille[debut][jour];
      let fin = debut + 1;
      while (fin < NB_CRENEAUX && grille[fin][jour] === texte) fin++;
      if (texte !== 'vide') interventions.push(versIntervention(texte, jour, debut, fin, type, nom, complement));
      debut = fin;
    }
  }
  return interventions; // déjà dans l'ordre jour puis début
}

function versIntervention(texte, jour, debut, fin, type, nom, complement) {
  const [, avant, dedans] = MOTIF_CELLULE.exec(texte);
  if (type === 'Dom') {
    // Vue domicile : « Prestation (Intervenant) »
    return creerIntervention({ jour, debut, fin, prestation: avant.trim(), intervenant: dedans.trim(), beneficiaire: nom, adresse: complement });
  }
  // Vue intervenant : « Bénéficiaire (adresse) »
  return creerIntervention({ jour, debut, fin, prestation: '', intervenant: nom, beneficiaire: avant.trim(), adresse: dedans.trim() });
}
