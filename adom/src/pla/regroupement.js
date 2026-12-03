// Transformation de la grille de cellules (48 créneaux × 7 jours) en liste d'interventions.
import { creerIntervention } from '../model/planning.js';
import { NB_CRENEAUX } from '../model/creneau.js';

/** Expression d'une cellule non vide : « Texte (Détail) ». */
// ^(.*?)   groupe 1 : le texte avant la parenthèse (le ? le rend « paresseux » : il s'arrête le plus tôt possible)
// \s*      des espaces éventuels (« Repas(Sodoxa) » n'en a pas, « Ménage (A. Marie) » en a un)
// \((.*)\)$ groupe 2 : ce qu'il y a entre la parenthèse ouvrante et la parenthèse fermante finale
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
  for (let jour = 0; jour < 7; jour++) { // on lit la grille colonne par colonne : un jour à la fois
    let debut = 0; // curseur : début du bloc en cours
    while (debut < NB_CRENEAUX) {
      const texte = grille[debut][jour]; // texte du premier créneau du bloc
      let fin = debut + 1; // second curseur : on cherche où le bloc s'arrête
      // Tant que le créneau suivant porte exactement le même texte, il fait partie du même bloc.
      while (fin < NB_CRENEAUX && grille[fin][jour] === texte) fin++;
      // Ici, fin = premier créneau DIFFÉRENT (ou 48) : c'est bien une fin exclue.
      // Les blocs « vide » sont sautés ; les autres deviennent une intervention.
      if (texte !== 'vide') interventions.push(versIntervention(texte, jour, debut, fin, type, nom, complement));
      debut = fin; // le bloc suivant commence là où celui-ci s'arrête
    }
  }
  return interventions; // déjà dans l'ordre jour puis début, grâce à l'ordre de parcours
}

// Transforme le texte d'une cellule en Intervention. Le sens des deux morceaux dépend de la vue.
function versIntervention(texte, jour, debut, fin, type, nom, complement) {
  // La virgule en tête ignore la case 0 (le texte entier) : avant = groupe 1, dedans = groupe 2.
  // Le parseur a déjà vérifié que la cellule respecte le motif, donc exec ne renvoie pas null ici.
  const [, avant, dedans] = MOTIF_CELLULE.exec(texte);
  if (type === 'Dom') {
    // Vue domicile : « Prestation (Intervenant) » ; le bénéficiaire et son adresse viennent de l'en-tête.
    return creerIntervention({ jour, debut, fin, prestation: avant.trim(), intervenant: dedans.trim(), beneficiaire: nom, adresse: complement });
  }
  // Vue intervenant : « Bénéficiaire (adresse) » ; l'intervenant vient de l'en-tête, pas de prestation.
  return creerIntervention({ jour, debut, fin, prestation: '', intervenant: nom, beneficiaire: avant.trim(), adresse: dedans.trim() });
}
