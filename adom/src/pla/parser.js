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
import fs from 'node:fs';
import path from 'node:path';
import { analyserNomFichier } from './nomFichier.js';
import { regrouper, MOTIF_CELLULE } from './regroupement.js';
import { creerPlanning } from '../model/planning.js';
import { JOURS, NB_CRENEAUX } from '../model/creneau.js';

const LIGNE_JOURS = JOURS.join(';');
const NB_LIGNES = 2 + NB_CRENEAUX;

/** Erreur de lecture interne, transformée en { erreur } par chargerPla. */
class ErreurPla extends Error {
  constructor(message, ligne = null) {
    super(message);
    this.ligne = ligne;
  }
}

/**
 * Charge et vérifie un fichier .pla. Ne lève jamais d'exception et ne modifie jamais le fichier.
 * @param {string} chemin
 * @returns {{planning: object} | {erreur: {fichier:string, ligne:number|null, message:string}}}
 */
export function chargerPla(chemin) {
  const fichier = path.basename(String(chemin ?? ''));
  try {
    return { planning: lirePla(chemin, fichier) };
  } catch (e) {
    const ligne = e instanceof ErreurPla ? e.ligne : null;
    const message = e instanceof ErreurPla ? e.message : `lecture impossible (${e.message})`;
    return { erreur: { fichier, ligne, message } };
  }
}

function lirePla(chemin, fichier) {
  const contenu = lireFichier(chemin);
  const infosNom = analyserNomFichier(fichier);
  if (!infosNom) {
    throw new ErreurPla('nom de fichier invalide (attendu S<début>[_<fin>]_<Dom ou Int>_<nom>.pla, semaines de 1 à 53)');
  }
  const lignes = decouperLignes(contenu);
  verifierNombreLignes(lignes);
  const { nom, complement } = lireEntete(lignes[0]);
  verifierLigneJours(lignes[1]);
  const grille = lignes.slice(2).map((ligne, i) => lireLigneCreneaux(ligne, i + 3));
  const entete = { type: infosNom.type, nom, complement };
  return creerPlanning({ fichier, ...infosNom, nom, complement, interventions: regrouper(grille, entete) });
}

function lireFichier(chemin) {
  let octets;
  try {
    octets = fs.readFileSync(chemin);
  } catch {
    throw new ErreurPla('fichier introuvable');
  }
  const texte = new TextDecoder('utf-8', { fatal: false }).decode(octets);
  if (texte.includes('�')) throw new ErreurPla("le fichier n'est pas encodé en UTF-8");
  return texte.replace(/^﻿/, '');
}

function decouperLignes(contenu) {
  const lignes = contenu.split(/\r?\n/);
  if (lignes.length > 0 && lignes[lignes.length - 1] === '') lignes.pop(); // dernier saut de ligne facultatif
  return lignes;
}

function verifierNombreLignes(lignes) {
  if (lignes.length === NB_LIGNES) return;
  const creneaux = Math.max(lignes.length - 2, 0);
  throw new ErreurPla(`${creneaux} lignes de créneaux au lieu de ${NB_CRENEAUX}`);
}

// entete = "### " libelle " -- " libelle
function lireEntete(ligne) {
  if (!ligne.startsWith('### ') || !ligne.includes('--')) {
    throw new ErreurPla('en-tête invalide (attendu « ### <nom> -- <complément> »)', 1);
  }
  const corps = ligne.slice(4);
  const i = corps.indexOf('--');
  const nom = corps.slice(0, i).trim();
  const complement = corps.slice(i + 2).trim();
  if (!nom) throw new ErreurPla("en-tête invalide : le nom est vide", 1);
  if (!complement) throw new ErreurPla("en-tête invalide : le complément (adresse ou profession) est vide", 1);
  return { nom, complement };
}

// jours = "lundi;mardi;mercredi;jeudi;vendredi;samedi;dimanche"
function verifierLigneJours(ligne) {
  if (ligne !== LIGNE_JOURS) {
    throw new ErreurPla(`ligne des jours invalide (attendu « ${LIGNE_JOURS} »)`, 2);
  }
}

// ligne-creneaux = 7(valeur ";")   valeur = "vide" / "Texte (Détail)"
function lireLigneCreneaux(ligne, numero) {
  const morceaux = ligne.split(';');
  const dernier = morceaux.pop();
  if (dernier !== '') {
    if (morceaux.length === 7) throw new ErreurPla(`8 valeurs au lieu de 7`, numero);
    throw new ErreurPla(`la ligne doit se terminer par « ; » (${morceaux.length + 1} valeurs trouvées)`, numero);
  }
  if (morceaux.length !== 7) throw new ErreurPla(`${morceaux.length} valeurs au lieu de 7`, numero);
  morceaux.forEach((valeur, jour) => {
    if (valeur !== 'vide' && !MOTIF_CELLULE.test(valeur)) {
      throw new ErreurPla(`valeur invalide le ${JOURS[jour]} : « ${valeur} » (attendu « vide » ou « Texte (Détail) »)`, numero);
    }
  });
  return morceaux;
}
