import charger from './commandes/charger.js';
import conflits from './commandes/conflits.js';
import semaines from './commandes/semaines.js';
import jours from './commandes/jours.js';
import exporter from './commandes/export.js';
import importer from './commandes/import.js';

const commandes = [charger, conflits, semaines, jours, exporter, importer];
const commandesParNom = new Map(commandes.map((commande) => [commande.nom, commande]));

function afficherAide() {
  console.log('Commandes disponibles :');
  for (const commande of commandes) {
    console.log(`  ${commande.usage}\n    ${commande.description}`);
  }
}

function decouperArguments(argumentsLigne) {
  const args = [];
  const options = {};

  for (let i = 0; i < argumentsLigne.length; i++) {
    const valeur = argumentsLigne[i];
    if (!valeur.startsWith('--')) {
      args.push(valeur);
      continue;
    }

    const nom = valeur.slice(2);
    const optionValeur = argumentsLigne[i + 1];
    if (!nom || optionValeur === undefined || optionValeur.startsWith('--')) {
      return null;
    }
    options[nom] = optionValeur;
    i++;
  }

  return { args, options };
}

export async function principal(argumentsLigne) {
  const [nom, ...reste] = argumentsLigne;
  if (nom === undefined || nom === 'aide' || nom === '--aide') {
    afficherAide();
    return 0;
  }

  const commande = commandesParNom.get(nom);
  if (!commande) {
    console.error(`Commande inconnue : ${nom}. Tapez adom aide.`);
    return 2;
  }

  const decoupage = decouperArguments(reste);
  if (!decoupage) {
    console.error(`Option sans valeur.\nUsage : ${commande.usage}`);
    return 2;
  }

  try {
    return await commande.executer(decoupage.args, decoupage.options);
  } catch (erreur) {
    const message = erreur instanceof Error ? erreur.message : String(erreur);
    console.error(`Erreur interne : ${message}`);
    return 1;
  }
}

export { decouperArguments };
