// Dates et créneaux : passer de « semaine 12, mardi, créneau 17 » à une date réelle, et inversement.
// L'heure écrite dans un planning est l'heure de Paris (Europe/Paris).
// Un créneau est repéré par { annee, semaine, jour, creneau } :
//   semaine = semaine ISO 8601, jour = 0 (lundi) à 6 (dimanche), creneau = 0 (00h00) à 48 (24h00).

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

// Cet objet sait écrire une date en heure de Paris (il connaît l'heure d'été).
const formateurParis = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

// Donne l'heure de Paris d'une date : { annee, mois (1-12), jourDuMois, heure, minute, seconde }.
export function heureParis(date) {
  const morceaux = {};
  for (const { type, value } of formateurParis.formatToParts(date)) {
    morceaux[type] = Number(value);
  }
  return {
    annee: morceaux.year,
    mois: morceaux.month,
    jourDuMois: morceaux.day,
    heure: morceaux.hour,
    minute: morceaux.minute,
    seconde: morceaux.second,
  };
}

// Écart entre Paris et UTC à un instant donné, en millisecondes (+1 h en hiver, +2 h en été).
function ecartParis(instantMs) {
  const p = heureParis(new Date(instantMs));
  const heureDeParisLueCommeUtc = Date.UTC(p.annee, p.mois - 1, p.jourDuMois, p.heure, p.minute, p.seconde);
  return heureDeParisLueCommeUtc - instantMs;
}

// Transforme « tel jour, telle heure à Paris » en vrai instant (Date).
// Astuce : on lit l'heure de Paris comme si c'était de l'UTC, puis on retire l'écart.
// On le fait deux fois, car l'écart dépend de l'instant qu'on cherche (jours de changement d'heure).
// Les nombres trop grands sont acceptés (jour 32 = 1er du mois suivant, minute 1440 = minuit suivant).
export function dateParis(annee, mois, jour, heure, minute, seconde = 0) {
  const heureLue = Date.UTC(annee, mois - 1, jour, heure, minute, seconde);
  const premierEssai = heureLue - ecartParis(heureLue);
  return new Date(heureLue - ecartParis(premierEssai));
}

// Lundi (à minuit UTC) de la semaine ISO demandée.
// Le 4 janvier est toujours dans la semaine 1, donc on recule jusqu'au lundi.
export function lundiDeSemaine(annee, semaine) {
  const jourDu4Janvier = (new Date(Date.UTC(annee, 0, 4)).getUTCDay() + 6) % 7; // 0 = lundi
  return new Date(Date.UTC(annee, 0, 4 - jourDu4Janvier + (semaine - 1) * 7));
}

// Une année ISO a 52 ou 53 semaines : elle en a 53 si le jeudi de la « semaine 53 » est encore dans l'année.
export function nombreDeSemaines(annee) {
  const jeudi = new Date(lundiDeSemaine(annee, 53).getTime() + 3 * MS_PAR_JOUR);
  return jeudi.getUTCFullYear() === annee ? 53 : 52;
}

// Créneau → instant. Le créneau 48 donne minuit à la fin du jour (= 00h00 du jour suivant).
export function dateDuCreneau({ annee, semaine, jour, creneau }) {
  const lundi = lundiDeSemaine(annee, semaine);
  return dateParis(lundi.getUTCFullYear(), lundi.getUTCMonth() + 1, lundi.getUTCDate() + jour, 0, creneau * 30);
}

// Instant → créneau (heure de Paris, arrondi vers le bas à la demi-heure).
export function creneauDeDate(date) {
  const p = heureParis(date);
  const jourLocal = Date.UTC(p.annee, p.mois - 1, p.jourDuMois); // le jour de Paris, à minuit
  const jour = (new Date(jourLocal).getUTCDay() + 6) % 7; // 0 = lundi

  // La semaine ISO est celle de son jeudi : l'année de ce jeudi est l'année ISO.
  const jeudi = new Date(jourLocal + (3 - jour) * MS_PAR_JOUR);
  const anneeIso = jeudi.getUTCFullYear();
  const numeroDuJour = (jeudi.getTime() - Date.UTC(anneeIso, 0, 1)) / MS_PAR_JOUR + 1; // 1er janvier = 1

  return {
    annee: anneeIso,
    semaine: Math.ceil(numeroDuJour / 7),
    jour,
    creneau: p.heure * 2 + (p.minute >= 30 ? 1 : 0),
  };
}
