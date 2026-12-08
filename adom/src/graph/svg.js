// Partie 3 (Leonie) : dessin d'un diagramme en barres au format SVG.
// Un fichier SVG est du texte qui décrit une image : on construit ce texte à la main, sans bibliothèque.

// Dimensions fixes de l'image et marges (section 8 des consignes).
const LARGEUR = 800;
const HAUTEUR = 450;
const MARGE = { gauche: 60, droite: 20, haut: 50, bas: 70 };
const COULEUR = '#2f6f9f'; // toutes les barres ont la même couleur

// Protège un texte pour qu'il puisse être écrit dans un fichier SVG.
// Sans cela, un « & » ou un « < » dans un nom casserait le fichier.
// Reçoit un texte (ou un nombre) et renvoie le texte protégé.
export function echapper(texte) {
  return String(texte)
    .replaceAll('&', '&amp;') // en premier, sinon on protégerait aussi les & ajoutés juste après
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Choisit un pas de graduation « rond » (1, 2, 5, 10, 20, 50...) pour avoir au plus 6 graduations.
// Exemple : max = 30 → pas de 10 (0, 10, 20, 30) ; max = 4 → pas de 1 (0 à 4).
// Reçoit la plus grande valeur à afficher et renvoie le pas entre deux graduations.
export function pasGraduation(max) {
  let base = 1;
  while (true) {
    for (const facteur of [1, 2, 5]) {
      const pas = facteur * base;
      // nombre de graduations (sans compter 0) avec ce pas
      if (Math.ceil(max / pas) <= 5) return pas; // 5 intervalles = 6 graduations au plus (0 compris)
    }
    base *= 10;
  }
}

// Génère un diagramme en barres verticales, sous forme de fichier SVG complet.
// Reçoit le titre, les titres des deux axes, les étiquettes (sous les barres) et les valeurs (hauteur des barres).
// Renvoie le texte complet du fichier SVG.
export function genererSvgBarres({ titre, titreAxeX, titreAxeY, etiquettes, valeurs }) {
  // Zone où l'on dessine les barres (l'image moins les marges).
  const zoneLargeur = LARGEUR - MARGE.gauche - MARGE.droite;
  const zoneHauteur = HAUTEUR - MARGE.haut - MARGE.bas;
  const basZone = MARGE.haut + zoneHauteur; // ordonnée de l'axe horizontal (y grandit vers le bas en SVG)

  // Graduation de l'axe vertical : de 0 à un maximum arrondi vers le haut.
  const maxValeur = Math.max(0, ...valeurs);
  const pas = pasGraduation(Math.max(maxValeur, 1)); // au moins 1, pour éviter une division par 0
  const maxAxe = Math.max(pas, Math.ceil(maxValeur / pas) * pas);
  const yDe = (v) => basZone - (v / maxAxe) * zoneHauteur; // convertit une valeur en ordonnée

  const n = valeurs.length;
  const place = n > 0 ? zoneLargeur / n : zoneLargeur; // largeur réservée à chaque étiquette
  const largeurBarre = place * 0.7; // la barre occupe 70 % de sa place
  const sautEtiquette = Math.ceil(n / 20) || 1; // plus de 20 étiquettes : on n'en écrit qu'une sur 2, 3...
  const taillePolice = n > 20 ? 8 : 11; // beaucoup de barres : valeurs écrites plus petit pour ne pas se chevaucher

  const lignes = [];
  lignes.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" font-family="Arial, sans-serif">`);
  lignes.push(`  <title>${echapper(titre)}</title>`);
  lignes.push(`  <rect class="fond" x="0" y="0" width="${LARGEUR}" height="${HAUTEUR}" fill="white"/>`);

  // Titre centré en haut.
  lignes.push(`  <text x="${LARGEUR / 2}" y="30" text-anchor="middle" font-size="20" font-weight="bold">${echapper(titre)}</text>`);

  // Axe vertical : graduations, lignes de repère légères et nombres.
  for (let v = 0; v <= maxAxe; v += pas) {
    const y = yDe(v);
    lignes.push(`  <line x1="${MARGE.gauche}" y1="${y}" x2="${LARGEUR - MARGE.droite}" y2="${y}" stroke="#dddddd"/>`);
    lignes.push(`  <text x="${MARGE.gauche - 8}" y="${y + 4}" text-anchor="end" font-size="12">${v}</text>`);
  }

  // Les barres, avec la valeur écrite au-dessus (y compris 0) et l'étiquette en dessous.
  valeurs.forEach((valeur, i) => {
    const xPlace = MARGE.gauche + i * place;
    const x = xPlace + (place - largeurBarre) / 2; // barre centrée dans sa place
    const y = yDe(valeur);
    const centre = xPlace + place / 2;
    lignes.push(`  <rect class="barre" x="${x}" y="${y}" width="${largeurBarre}" height="${basZone - y}" fill="${COULEUR}"/>`);
    lignes.push(`  <text x="${centre}" y="${y - 5}" text-anchor="middle" font-size="${taillePolice}">${valeur}</text>`);
    if (i % sautEtiquette === 0) {
      lignes.push(`  <text x="${centre}" y="${basZone + 18}" text-anchor="middle" font-size="12">${echapper(etiquettes[i] ?? '')}</text>`);
    }
  });

  // Les deux axes (traits noirs).
  lignes.push(`  <line x1="${MARGE.gauche}" y1="${MARGE.haut}" x2="${MARGE.gauche}" y2="${basZone}" stroke="black"/>`);
  lignes.push(`  <line x1="${MARGE.gauche}" y1="${basZone}" x2="${LARGEUR - MARGE.droite}" y2="${basZone}" stroke="black"/>`);

  // Titres des axes : l'axe X en bas, l'axe Y écrit à la verticale à gauche.
  lignes.push(`  <text x="${MARGE.gauche + zoneLargeur / 2}" y="${HAUTEUR - 20}" text-anchor="middle" font-size="14">${echapper(titreAxeX)}</text>`);
  lignes.push(`  <text x="18" y="${MARGE.haut + zoneHauteur / 2}" text-anchor="middle" font-size="14" transform="rotate(-90 18 ${MARGE.haut + zoneHauteur / 2})">${echapper(titreAxeY)}</text>`);

  lignes.push('</svg>');
  return lignes.join('\n') + '\n';
}
