import path from 'node:path';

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
  const m = MOTIF_NOM.exec(path.basename(String(chemin)));
  if (!m) return null;
  const semDebut = Number(m[1]);
  const semFin = m[2] === undefined ? semDebut : Number(m[2]);
  const valide = (s) => s >= 1 && s <= 53;
  if (!valide(semDebut) || !valide(semFin) || semDebut > semFin) return null;
  return { semDebut, semFin, type: m[3] };
}
