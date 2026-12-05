/**
 * Normalise un nom pour pouvoir comparer deux écritures d'une même personne.
 * Règle commune (section 2) : minuscules, accents retirés, points supprimés,
 * espaces multiples réduits à un, espaces de début et de fin retirés.
 *   « Mme. Val » et « Mme Val » → « mme val »
 * @param {string} nom
 * @returns {string}
 */
export function normaliser(nom) {
  return String(nom ?? '') //si pas de nom prend vide
    .normalize('NFD') // sépare les accents des caractères
    .replace(/[̀-ͯ]/g, '') // enlève tout (g) les accents isolés
    .toLowerCase() //tout minuscule
    .replace(/\./g, '')  //enlève tout les points 
    .replace(/\s+/g, ' ') //un ou plusieurs espaces => 1 seul
    .trim(); //retire espace début fin
}
