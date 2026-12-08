// Partie 3 (Leonie) : les deux comptages demandés pour les rapports d'activité (EF-03, EF-04).
// On s'appuie sur interventionsDeLaSemaine (partie 1), qui a déjà fait le gros du travail :
// les créneaux consécutifs sont regroupés en interventions, et une intervention vue
// à la fois en Dom et en Int n'apparaît qu'une fois.
import { interventionsDeLaSemaine } from '../model/planning.js';
import { normaliser } from '../utils/normalisation.js';

// Nombre d'interventions pour chaque semaine de la plage (EF-03).
// Une semaine sans donnée vaut 0 : elle reste dans le résultat pour apparaître dans le graphique.
// Reçoit la liste des plannings et la plage de semaines à étudier (semDebut, semFin).
// Renvoie une liste avec une case par semaine, par exemple :
// [{ semaine: 1, total: 19 }, { semaine: 2, total: 19 }, ...]
export function interventionsParSemaine(plannings, { semDebut, semFin }) {
  const resultat = [];
  for (let semaine = semDebut; semaine <= semFin; semaine++) {
    // .size = nombre d'entrées de la Map = nombre d'interventions distinctes de la semaine
    resultat.push({ semaine, total: interventionsDeLaSemaine(plannings, semaine).size });
  }
  return resultat;
}

// Pour un domicile et une semaine, nombre d'intervenants différents chaque jour (EF-04).
// Une société (Sodoxa) compte pour un intervenant ; quelqu'un qui passe deux fois le même jour compte une fois.
// Reçoit la liste des plannings, le nom du domicile (comparé après normalisation) et la semaine.
// Renvoie sept cases, du lundi (jour 0) au dimanche (jour 6), par exemple :
// [{ jour: 0, nombre: 4, noms: ["C. Gross", "J. Derenne", ...] }, ...]
export function intervenantsParJour(plannings, nomDomicile, semaine) {
  const cible = normaliser(nomDomicile);

  // Pour chaque jour, une Map : nom normalisé → nom tel qu'écrit dans le fichier.
  // La clé normalisée évite de compter deux fois « C. Gross » et « C.  Gross ».
  const parJour = Array.from({ length: 7 }, () => new Map());

  for (const { intervention } of interventionsDeLaSemaine(plannings, semaine).values()) {
    if (normaliser(intervention.beneficiaire) !== cible) continue; // pas ce domicile : on ignore
    const cle = normaliser(intervention.intervenant);
    if (!parJour[intervention.jour].has(cle)) parJour[intervention.jour].set(cle, intervention.intervenant);
  }

  return parJour.map((intervenants, jour) => {
    const noms = [...intervenants.values()].sort((a, b) => a.localeCompare(b, 'fr'));
    return { jour, nombre: noms.length, noms };
  });
}

// Vrai si au moins un planning chargé concerne ce domicile
// (un planning Dom à son nom, ou une intervention chez lui dans un planning Int).
// Sert à la commande « adom jours » pour afficher un message clair sinon.
// Reçoit la liste des plannings et le nom du domicile ; renvoie vrai ou faux.
export function concerneDomicile(plannings, nomDomicile) {
  const cible = normaliser(nomDomicile);
  return plannings.some((p) =>
    (p.type === 'Dom' && normaliser(p.nom) === cible) ||
    p.interventions.some((i) => normaliser(i.beneficiaire) === cible));
}
