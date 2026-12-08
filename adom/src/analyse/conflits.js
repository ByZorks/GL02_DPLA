import { interventionsDeLaSemaine } from '../model/planning.js';
import { normaliser } from '../utils/normalisation.js';

/**
 * Indique si deux interventions se chevauchent, c'est-à-dire qu'elles ont lieu le même jour et que leurs horaires se recouvrent.
 * @param {{jour: number, debut: number, fin: number}} a
 * @param {{jour: number, debut: number, fin: number}} b
 * @returns {boolean}
 */
function seChevauchent(a, b) {
  return a.jour === b.jour && a.debut < b.fin && b.debut < a.fin;
}

/**
 * Indique si deux noms sont identiques après normalisation.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function memeNom(a, b) {
  return normaliser(a) === normaliser(b);
}

/**
 * Regroupe les fichiers sources des entrées données, en supprimant les doublons et en triant par ordre alphabétique.
 * @param {...{sources: {fichier: string}[]}} entrees
 * @returns {string[]} Liste des fichiers sources
 */
function fichiers(...entrees) {
  const noms = entrees.flatMap((e) => e.sources.map((s) => s.fichier));
  return [...new Set(noms)].sort();
}

/**
 * Trouve les chevauchements d'interventions pour un même intervenant chez deux bénéficiaires différents.
 * @param entrees
 * @returns {*[]}
 */
function chevauchements(entrees) {
  const resultats = [];
  for (let x = 0; x < entrees.length; x++) {
    const a = entrees[x].intervention;
    for (let y = x + 1; y < entrees.length; y++) {
      const b = entrees[y].intervention;
      if (!memeNom(a.intervenant, b.intervenant))
        continue;
      if (memeNom(a.beneficiaire, b.beneficiaire))
        continue;
      if (!seChevauchent(a, b))
        continue;

      resultats.push({
        type: 'chevauchement',
        certitude: 'avere',
        jour: a.jour,
        debut: Math.max(a.debut, b.debut),
        fin: Math.min(a.fin, b.fin),
        plannings: fichiers(entrees[x], entrees[y]),
        message: `${a.intervenant} est prévu(e) chez ${a.beneficiaire} et chez ${b.beneficiaire}`,
      });
    }
  }
  return resultats;
}

/**
 * Trouve les incohérences d'interventions pour un même couple intervenant / bénéficiaire, lorsqu'une seule des deux vues (Dom / Int) est présente.
 * @param entrees
 * @param plannings
 * @param semaine
 * @returns {*[]}
 */
function incoherences(entrees, plannings, semaine) {
  const resultats = [];
  for (const entree of entrees) {
    const i = entree.intervention;
    const vues = entree.sources.map((s) => s.type);
    if (vues.includes('Dom') && vues.includes('Int'))
      continue;

    // Vue Dom seule : il manque l'intervenant. Vue Int seule : le bénéficiaire.
    const autreVue = vues.includes('Dom') ? 'Int' : 'Dom';
    const personne = autreVue === 'Int' ? i.intervenant : i.beneficiaire;

    // Vérifie si le planning de l'autre vue est chargé pour la même personne et la même semaine
    const autrePlanningCharge = plannings.some((p) =>
        p.type === autreVue &&
        memeNom(p.nom, personne) &&
        semaine >= p.semDebut && semaine <= p.semFin);

    const conflit = {
      type: 'incoherence',
      certitude: autrePlanningCharge ? 'avere' : 'non_verifiable',
      jour: i.jour,
      debut: i.debut,
      fin: i.fin,
      plannings: fichiers(entree),
    };
    const phrase = `${i.intervenant} est prévu(e) chez ${i.beneficiaire}`;

    if (autrePlanningCharge) {
      conflit.message = `${phrase}, mais pas dans le planning de ${personne}`;
    } else {
      conflit.planningManquant = personne;
      conflit.message = `${phrase}, non vérifiable sans le planning de ${personne}`;
    }
    resultats.push(conflit);
  }
  return resultats;
}

/**
 * Trouve les conflits entre les interventions prévues et les occupations de l'intervenant dans son agenda .ics.
 * @param entrees
 * @param occupations
 * @returns {*[]}
 */
function occupationsEnConflit(entrees, occupations) {
  const resultats = [];
  for (const occupation of occupations) {
    for (const entree of entrees) {
      const i = entree.intervention;
      if (!memeNom(i.intervenant, occupation.intervenant))
        continue;
      if (!seChevauchent(i, occupation))
        continue;

      resultats.push({
        type: 'occupation',
        certitude: 'avere',
        jour: i.jour,
        debut: Math.max(i.debut, occupation.debut),
        fin: Math.min(i.fin, occupation.fin),
        plannings: fichiers(entree),
        message: `${i.intervenant} est occupé(e) d'après son agenda alors qu'une intervention est prévue chez ${i.beneficiaire}`,
      });
    }
  }
  return resultats;
}

/**
 * Regroupe les semaines consécutives d'un même conflit, en comparant le type, la certitude, le jour et les horaires.
 * @param conflitsParSemaine
 * @returns {*[]}
 */
function fusionnerSemaines(conflitsParSemaine) {
  const groupes = new Map();
  for (const { semaine, ...conflit } of conflitsParSemaine) {
    const signature = JSON.stringify([conflit.type, conflit.certitude, conflit.jour,
      conflit.debut, conflit.fin, conflit.plannings, conflit.message]);
    if (!groupes.has(signature)) {
      groupes.set(signature, { conflit, semaines: new Set() });
    }
    groupes.get(signature).semaines.add(semaine);
  }

  const resultats = [];
  for (const { conflit, semaines } of groupes.values()) {
    let courant = null;
    // Les semaines ont été ajoutées dans l'ordre croissant
    for (const semaine of semaines) {
      if (courant && semaine === courant.semFin + 1) {
        courant.semFin = semaine;
      } else {
        courant = { ...conflit, semDebut: semaine, semFin: semaine };
        resultats.push(courant);
      }
    }
  }
  return resultats.sort((a, b) =>
      a.semDebut - b.semDebut || a.jour - b.jour || a.debut - b.debut);
}

/**
 * Détecte les conflits dans les plannings donnés, en comparant les interventions entre elles et avec les occupations de l'agenda .ics.
 * @param plannings
 * @param occupations
 * @param param2
 * @param param2.annee
 * @returns {*[]}
 */
export function detecterConflits(plannings, occupations = [], { annee = new Date().getFullYear() } = {}) {
  const trouves = [];

  for (let semaine = 1; semaine <= 53; semaine++) {
    const entrees = [...interventionsDeLaSemaine(plannings, semaine).values()];
    const occupationsDeLaSemaine = occupations.filter((o) => o.annee === annee && o.semaine === semaine);

    const conflits = [
      ...chevauchements(entrees),
      ...incoherences(entrees, plannings, semaine),
      ...occupationsEnConflit(entrees, occupationsDeLaSemaine),
    ];
    for (const conflit of conflits) {
      trouves.push({ ...conflit, semaine });
    }
  }

  return fusionnerSemaines(trouves);
}