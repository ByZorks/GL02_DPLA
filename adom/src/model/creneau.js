/** Nombre de créneaux de 30 minutes dans une journée (00h00 à 23h30). */
export const NB_CRENEAUX = 48;

/** Jours de la semaine, numérotés de 0 (lundi) à 6 (dimanche). */
export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/**
 * Libellé d'un numéro de créneau : 0 → « 00h00 », 21 → « 10h30 », 48 → « 24h00 ».
 * 48 est accepté car c'est la fin (exclue) d'une intervention qui finit à minuit.
 * @param {number} creneau entier de 0 à 48
 * @returns {string}
 */
export function libelleHeure(creneau) {
  if (!Number.isInteger(creneau) || creneau < 0 || creneau > NB_CRENEAUX) {
    throw new RangeError(`Créneau invalide : ${creneau} (attendu un entier de 0 à ${NB_CRENEAUX})`);
  }
  const heures = String(Math.floor(creneau / 2)).padStart(2, '0'); //pafstart: ajoute un 0 devant si besoin
  const minutes = creneau % 2 === 0 ? '00' : '30';
  return `${heures}h${minutes}`;
}

/**
 * Libellé d'une plage de semaines : (20, 20) → « semaine 20 », (1, 19) → « semaines 1 à 19 ».
 * @param {number} deb première semaine
 * @param {number} [fin=deb] dernière semaine: si on n'envoie qu'un nombre, la fin vaut le début.
 * @returns {string}
 */
export function libelleSemaines(deb, fin = deb) {
  return deb === fin ? `semaine ${deb}` : `semaines ${deb} à ${fin}`;
}
