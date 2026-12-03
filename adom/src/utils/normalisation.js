/**
 * Normalise un nom pour pouvoir comparer deux écritures d'une même personne.
 * Règle commune (section 2) : minuscules, accents retirés, points supprimés,
 * espaces multiples réduits à un, espaces de début et de fin retirés.
 *   « Mme. Val » et « Mme Val » → « mme val »
 * @param {string} nom
 * @returns {string}
 */
export function normaliser(nom) {
  return String(nom ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
