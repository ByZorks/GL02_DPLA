/*
 * Lecteur des fichiers PlanInfo (.pla), d'après la grammaire ABNF du cahier des charges :
 *
 *   fichier-pla    = entete CRLF jours CRLF 47(ligne-creneaux CRLF) ligne-creneaux [CRLF]
 *   entete         = "### " libelle " -- " libelle
 *   jours          = "lundi;mardi;mercredi;jeudi;vendredi;samedi;dimanche"
 *   ligne-creneaux = 7(valeur ";")
 *   valeur         = "vide" / libelle
 *
 * Choix de l'équipe en plus de l'ABNF : LF accepté comme CRLF, BOM ignoré, et une valeur
 * non vide doit avoir la forme « Texte (Détail) ».
 * Chaque règle est vérifiée par une fonction ; la première erreur arrête la lecture.
 */
import fs from 'node:fs';      // lecture de fichiers (module intégré à Node)
import path from 'node:path';  // manipulation des chemins
import { analyserNomFichier } from './nomFichier.js';
import { regrouper, MOTIF_CELLULE } from './regroupement.js';
import { creerPlanning } from '../model/planning.js';
import { JOURS, NB_CRENEAUX } from '../model/creneau.js';

const LIGNE_JOURS = JOURS.join(';'); // 'lundi;mardi;mercredi;jeudi;vendredi;samedi;dimanche'
const NB_LIGNES = 2 + NB_CRENEAUX;   // 2 lignes d'en-tête + 48 créneaux = 50

/** Erreur de lecture interne, transformée en { erreur } par chargerPla. */
// « extends Error » : c'est une erreur JavaScript normale, à laquelle on ajoute le numéro de ligne.
class ErreurPla extends Error {
  constructor(message, ligne = null) {
    super(message);    // appelle le constructeur de Error, qui range le message
    this.ligne = ligne; // null quand l'erreur ne concerne pas une ligne précise
  }
}

/**
 * Charge et vérifie un fichier .pla. Ne lève jamais d'exception et ne modifie jamais le fichier.
 * @param {string} chemin
 * @returns {{planning: object} | {erreur: {fichier:string, ligne:number|null, message:string}}}
 */
export function chargerPla(chemin) {
  const fichier = path.basename(String(chemin ?? '')); // nom seul, pour les messages
  try {
    // Chemin heureux : tous les contrôles passent, on renvoie le planning.
    return { planning: lirePla(chemin, fichier) };
  } catch (e) {
    // Un contrôle a échoué (throw) : on transforme l'erreur en objet au lieu de faire planter le programme.
    // Si ce n'est pas une ErreurPla (erreur imprévue), on la décrit quand même proprement.
    const ligne = e instanceof ErreurPla ? e.ligne : null;
    const message = e instanceof ErreurPla ? e.message : `lecture impossible (${e.message})`;
    return { erreur: { fichier, ligne, message } };
  }
}

// Enchaîne les contrôles dans l'ordre. Chaque fonction appelée fait « throw » si quelque chose ne va pas,
// ce qui saute directement au catch de chargerPla : on s'arrête donc à la première erreur.
function lirePla(chemin, fichier) {
  const contenu = lireFichier(chemin);                 // 1. le fichier existe et est en UTF-8
  const infosNom = analyserNomFichier(fichier);        // 2. le nom donne semaines et type
  if (!infosNom) {
    throw new ErreurPla('nom de fichier invalide (attendu S<début>[_<fin>]_<Dom ou Int>_<nom>.pla, semaines de 1 à 53)');
  }
  const lignes = decouperLignes(contenu);              // 3. découpage en lignes
  verifierNombreLignes(lignes);                        // 4. exactement 50 lignes
  const { nom, complement } = lireEntete(lignes[0]);   // 5. ligne 1 : « ### nom -- complément »
  verifierLigneJours(lignes[1]);                       // 6. ligne 2 : les sept jours
  // 7. lignes 3 à 50 : chacune devient un tableau de 7 cellules. i + 3 = numéro de ligne dans le fichier
  //    (i commence à 0 et les créneaux commencent à la ligne 3). La grille finale fait 48 × 7.
  const grille = lignes.slice(2).map((ligne, i) => lireLigneCreneaux(ligne, i + 3));
  const entete = { type: infosNom.type, nom, complement };
  // ...infosNom « étale » semDebut, semFin et type dans l'objet passé à creerPlanning.
  return creerPlanning({ fichier, ...infosNom, nom, complement, interventions: regrouper(grille, entete) });
}

// Lit le fichier en octets puis le décode en texte UTF-8. Ne modifie jamais le fichier (lecture seule).
function lireFichier(chemin) {
  let octets;
  try {
    octets = fs.readFileSync(chemin);
  } catch {
    throw new ErreurPla('fichier introuvable'); // absent, illisible, ou c'est un dossier
  }
  // fatal: false → les octets qui ne sont pas de l'UTF-8 valide deviennent le caractère spécial �.
  const texte = new TextDecoder('utf-8', { fatal: false }).decode(octets);
  if (texte.includes('�')) throw new ErreurPla("le fichier n'est pas encodé en UTF-8");
  return texte.replace(/^﻿/, ''); // retire le BOM (marque invisible que certains éditeurs ajoutent au début)
}

// Découpe le texte en lignes, que les fins de ligne soient Windows (\r\n) ou Linux (\n).
function decouperLignes(contenu) {
  const lignes = contenu.split(/\r?\n/); // \r? = un \r facultatif
  // Si le fichier finit par un saut de ligne, split crée une dernière ligne vide : on la retire.
  if (lignes.length > 0 && lignes[lignes.length - 1] === '') lignes.pop();
  return lignes;
}

// ABNF : 47(ligne-creneaux CRLF) ligne-creneaux → 48 lignes de créneaux, + 2 lignes d'en-tête.
function verifierNombreLignes(lignes) {
  if (lignes.length === NB_LIGNES) return; // 50 lignes : tout va bien
  const creneaux = Math.max(lignes.length - 2, 0); // nombre de lignes de créneaux trouvées (jamais négatif)
  throw new ErreurPla(`${creneaux} lignes de créneaux au lieu de ${NB_CRENEAUX}`);
}

// ABNF : entete = "### " libelle " -- " libelle
function lireEntete(ligne) {
  if (!ligne.startsWith('### ') || !ligne.includes('--')) {
    throw new ErreurPla('en-tête invalide (attendu « ### <nom> -- <complément> »)', 1);
  }
  const corps = ligne.slice(4);        // on retire « ### » et l'espace
  const i = corps.indexOf('--');       // position du PREMIER « -- »
  const nom = corps.slice(0, i).trim();         // avant : « M. Alberti »
  const complement = corps.slice(i + 2).trim(); // après : adresse (Dom) ou profession (Int)
  if (!nom) throw new ErreurPla("en-tête invalide : le nom est vide", 1);
  if (!complement) throw new ErreurPla("en-tête invalide : le complément (adresse ou profession) est vide", 1);
  return { nom, complement };
}

// ABNF : jours = "lundi;mardi;mercredi;jeudi;vendredi;samedi;dimanche" (pas de « ; » final sur cette ligne)
function verifierLigneJours(ligne) {
  if (ligne !== LIGNE_JOURS) {
    throw new ErreurPla(`ligne des jours invalide (attendu « ${LIGNE_JOURS} »)`, 2);
  }
}

// ABNF : ligne-creneaux = 7(valeur ";")   valeur = "vide" / "Texte (Détail)"
function lireLigneCreneaux(ligne, numero) {
  // Une ligne correcte finit par « ; », donc split donne 8 morceaux dont le dernier est vide :
  // 'vide;vide;vide;vide;vide;vide;vide;'.split(';') → ['vide', … (7 fois), '']
  const morceaux = ligne.split(';');
  const dernier = morceaux.pop(); // retire et renvoie le dernier morceau ; morceaux garde les autres
  if (dernier !== '') {
    // Il y a du texte après le dernier « ; ». Cas réel : ligne 18 de S20_Int_Gross.pla, qui finit par « ;8h ».
    if (morceaux.length === 7) throw new ErreurPla(`8 valeurs au lieu de 7`, numero);
    throw new ErreurPla(`la ligne doit se terminer par « ; » (${morceaux.length + 1} valeurs trouvées)`, numero);
  }
  if (morceaux.length !== 7) throw new ErreurPla(`${morceaux.length} valeurs au lieu de 7`, numero);
  // Chaque cellule doit être « vide » ou de la forme « Texte (Détail) ».
  morceaux.forEach((valeur, jour) => {
    if (valeur !== 'vide' && !MOTIF_CELLULE.test(valeur)) {
      throw new ErreurPla(`valeur invalide le ${JOURS[jour]} : « ${valeur} » (attendu « vide » ou « Texte (Détail) »)`, numero);
    }
  });
  return morceaux; // les 7 cellules de ce créneau, du lundi au dimanche
}
