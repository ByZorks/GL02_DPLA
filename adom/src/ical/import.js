// Import d'un fichier .ics : on en tire des plages occupées pour un professionnel.
// importerIcs ne lève jamais d'exception : tout problème devient une phrase dans `anomalies`.

import { dateParis, creneauDeDate } from './dates.js';

const MS_PAR_CRENEAU = 30 * 60 * 1000;

export function importerIcs(texte, professionnel) {
  try {
    return lireIcs(texte, professionnel);
  } catch (erreur) {
    // Filet de sécurité : ne devrait jamais arriver.
    return { plages: [], anomalies: [`Fichier .ics illisible : ${erreur.message}`] };
  }
}

function lireIcs(texte, professionnel) {
  const lignes = String(texte ?? '')
    .replace(/^\uFEFF/, '') // BOM éventuel
    .replace(/\r?\n[ \t]/g, '') // dépliage : une ligne qui commence par un espace continue la précédente
    .split(/\r?\n/);

  const aLaLigne = (mot) => lignes.some((ligne) => ligne.trim().toUpperCase() === mot);
  if (!aLaLigne('BEGIN:VCALENDAR') || !aLaLigne('END:VCALENDAR')) {
    return { plages: [], anomalies: ['Fichier .ics invalide : BEGIN:VCALENDAR ou END:VCALENDAR absent'] };
  }

  const plages = [];
  const anomalies = [];
  let numero = 0; // numéro de l'événement (le premier est le 1)
  let evenement = null; // lignes de l'événement en cours de lecture (null = on n'est pas dans un événement)

  for (const ligne of lignes) {
    const mot = ligne.trim().toUpperCase();
    if (mot === 'BEGIN:VEVENT') {
      numero++;
      evenement = [];
    } else if (mot === 'END:VEVENT') {
      if (evenement) {
        const resultat = lireEvenement(evenement, numero, professionnel);
        if (resultat.plage) plages.push(resultat.plage);
        if (resultat.anomalie) anomalies.push(resultat.anomalie);
      }
      evenement = null;
    } else if (evenement) {
      evenement.push(ligne);
    }
  }
  if (evenement) anomalies.push(`Événement ${numero} ignoré : END:VEVENT absent`);

  return { plages, anomalies };
}

// Lit un événement. Renvoie soit { plage }, soit { anomalie } (événement ignoré).
function lireEvenement(lignes, numero, professionnel) {
  const proprietes = lignes.map(lireLigne).filter((propriete) => propriete !== null);
  const trouver = (nom) => proprietes.find((propriete) => propriete.nom === nom);

  const summary = trouver('SUMMARY');
  const resume = summary ? deprotegerTexte(summary.valeur) : '';
  const titre = resume ? `Événement ${numero} (${resume})` : `Événement ${numero}`;
  const ignore = (raison) => ({ anomalie: `${titre} ignoré : ${raison}` });

  if (trouver('RRULE')) return ignore('répétition RRULE non gérée');

  const dtstart = trouver('DTSTART');
  if (!dtstart) return ignore('DTSTART absent');
  const debut = lireDate(dtstart);
  if (debut.erreur) return ignore(debut.erreur);

  let fin;
  const dtend = trouver('DTEND');
  if (dtend) {
    fin = lireDate(dtend);
    if (fin.erreur) return ignore(fin.erreur);
  } else if (debut.lendemain) {
    fin = { date: debut.lendemain }; // journée entière sans DTEND : une seule journée
  } else {
    return ignore('DTEND absent');
  }

  if (fin.date <= debut.date) return ignore("la fin n'est pas après le début");

  return { plage: { debut: debut.date, fin: fin.date, resume, intervenant: professionnel } };
}

// Une ligne a la forme  NOM;PARAM=valeur:valeur   (par exemple  DTSTART;TZID=Europe/Paris:20260323T063000).
// Renvoie { nom, params, valeur }, ou null si la ligne n'a pas de « : ».
function lireLigne(ligne) {
  const position = ligne.indexOf(':');
  if (position === -1) return null;

  const [nom, ...parametres] = ligne.slice(0, position).split(';');
  const params = {};
  for (const parametre of parametres) {
    const [cle, valeur = ''] = parametre.split('=');
    params[cle.toUpperCase()] = valeur.replace(/"/g, '');
  }
  return { nom: nom.toUpperCase(), params, valeur: ligne.slice(position + 1) };
}

// Les 4 formes de date acceptées. Renvoie { date } ou { erreur }.
// Pour une journée entière, renvoie aussi `lendemain` (00h00 du jour suivant), pour la fin par défaut.
function lireDate({ params, valeur }) {
  if (params.TZID && params.TZID !== 'Europe/Paris') {
    return { erreur: `fuseau ${params.TZID} non géré` };
  }
  const texte = valeur.trim();
  const illisible = { erreur: `date illisible « ${valeur} »` };

  // 20260323T053000Z (UTC)  ou  20260323T063000 (heure de Paris)
  const complet = texte.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (complet) {
    const [annee, mois, jour, heure, minute, seconde] = complet.slice(1, 7).map(Number);
    if (mois < 1 || mois > 12 || jour < 1 || jour > 31 || heure > 23 || minute > 59 || seconde > 59) {
      return illisible;
    }
    const estUtc = complet[7] === 'Z';
    const date = estUtc
      ? new Date(Date.UTC(annee, mois - 1, jour, heure, minute, seconde))
      : dateParis(annee, mois, jour, heure, minute, seconde);
    return { date };
  }

  // 20260323 (journée entière, de 00h00 à 24h00)
  const journee = texte.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (journee) {
    const [annee, mois, jour] = journee.slice(1, 4).map(Number);
    if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return illisible;
    return { date: dateParis(annee, mois, jour, 0, 0), lendemain: dateParis(annee, mois, jour + 1, 0, 0) };
  }

  return illisible;
}

// Enlève la protection du texte : \, → ,   \; → ;   \n → saut de ligne   \\ → \
function deprotegerTexte(texte) {
  return texte.replace(/\\([,;nN\\])/g, (_, lettre) => (lettre === 'n' || lettre === 'N' ? '\n' : lettre));
}

// Ramène les plages à la grille des plannings (créneaux de 30 min), en arrondissant vers l'extérieur :
// 08h10–08h50 occupe 08h00–09h00. Une plage qui passe minuit donne deux occupations.
export function plagesVersOccupations(plages) {
  const occupations = [];

  for (const plage of plages) {
    let courante = null; // occupation en cours de construction
    const premier = Math.floor(plage.debut.getTime() / MS_PAR_CRENEAU) * MS_PAR_CRENEAU; // début arrondi vers le bas

    for (let instant = premier; instant < plage.fin.getTime(); instant += MS_PAR_CRENEAU) {
      const { annee, semaine, jour, creneau } = creneauDeDate(new Date(instant));

      const prolongeLaPrecedente =
        courante !== null &&
        courante.annee === annee &&
        courante.semaine === semaine &&
        courante.jour === jour &&
        courante.fin === creneau;

      if (prolongeLaPrecedente) {
        courante.fin = creneau + 1;
      } else {
        courante = { intervenant: plage.intervenant, annee, semaine, jour, debut: creneau, fin: creneau + 1 };
        occupations.push(courante);
      }
    }
  }

  return occupations;
}
