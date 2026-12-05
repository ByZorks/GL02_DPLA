import { chargerPla } from '../pla/parser.js';

/**
 * Lit plusieurs fichiers .pla et renvoie les plannings acceptés et les refus.
 * @param {string[]} chemins
 * @returns {{plannings: Object[], refus: Object[]}}
 */
export function chargerFichiers(chemins) {
  const plannings = [];
  const refus = [];

  for (const chemin of chemins) {
    const resultat = chargerPla(chemin);
    if (resultat.erreur) {
      const { fichier, ligne, message } = resultat.erreur;
      const suffixeLigne = ligne === null ? '' : `, ligne ${ligne}`;
      refus.push(resultat.erreur);
      console.error(`REFUSÉ : ${fichier}${suffixeLigne} : ${message}`);
    } else {
      plannings.push(resultat.planning);
    }
  }

  return { plannings, refus };
}

/**
 * Lit une option entière dans un objet d'options.
 * @param {Object} options
 * @param {string} nom
 * @param {number} defaut
 * @returns {number|null}
 */
export function lireEntier(options, nom, defaut) {
  if (!Object.hasOwn(options, nom)) // Vérifie si l'option est présente
    return defaut;
  if (!/^[+-]?\d+$/.test(options[nom])) // Vérifie que la valeur représente un entier, avec éventuellement un signe + ou -
    return null;

  const valeur = Number(options[nom]);
  return Number.isSafeInteger(valeur) ? valeur : null;
}

/**
 * Lit l'année dans les options, ou renvoie l'année courante si elle n'est pas donnée.
 * @param {Object} options
 * @returns {number|null}
 */
export function lireAnnee(options) {
  return lireEntier(options, 'annee', new Date().getFullYear());
}
