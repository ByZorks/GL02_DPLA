// Lecture de la période et du type d'un planning dans le NOM de son fichier.
import path from 'node:path';

// Expression régulière du nom, morceau par morceau :
//   ^S             le nom commence par S
//   (\d{1,2})      1 ou 2 chiffres : semaine de début (groupe 1)
//   (?:_(\d{1,2}))? facultatif : « _ » puis 1 ou 2 chiffres : semaine de fin (groupe 2)
//   _(Dom|Int)     le type de planning (groupe 3)
//   _(.+)          le reste du nom (au moins un caractère)
//   \.pla$         se termine par .pla
const MOTIF_NOM = /^S(\d{1,2})(?:_(\d{1,2}))?_(Dom|Int)_(.+)\.pla$/;

/**
 * Lit la période et le type d'un planning dans le nom de son fichier.
 *   « S1_19_Dom_Alberti.pla » → { semDebut: 1, semFin: 19, type: 'Dom' }
 * Seul le nom compte, pas le dossier. Le nom de la personne n'est jamais pris ici
 * (il vient de l'en-tête du fichier).
 * @param {string} chemin
 * @returns {{semDebut:number, semFin:number, type:'Dom'|'Int'} | null} null si le nom ne convient pas
 */
export function analyserNomFichier(chemin) {
  // path.basename retire le dossier : 'tests/data/S20_Dom_Alberti.pla' → 'S20_Dom_Alberti.pla'.
  // exec renvoie null si le nom ne correspond pas, sinon un tableau : m[1] = groupe 1, m[2] = groupe 2, etc.
  const m = MOTIF_NOM.exec(path.basename(String(chemin)));
  if (!m) return null;
  const semDebut = Number(m[1]); // texte '1' → nombre 1
  const semFin = m[2] === undefined ? semDebut : Number(m[2]); // pas de 2e nombre (S20_…) → fin = début
  const valide = (s) => s >= 1 && s <= 53; // petite fonction locale : une semaine existe-t-elle ?
  if (!valide(semDebut) || !valide(semFin) || semDebut > semFin) return null; // refuse S0, S54, S19_1…
  return { semDebut, semFin, type: m[3] };
}
