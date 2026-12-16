// L'ensemble de Mandelbrot (chapitre 5) : calcul du temps d'échappement,
// couleurs, dessin en caractères. Mêmes calculs que mandelbrot.py et
// Mandelbrot.cs : les trois programmes affichent les mêmes résultats.
// La page mandelbrot.html utilise ce moteur pour explorer l'ensemble.
//
// En console :  node mandelbrot.js [colonnes] [lignes] [itérations]
//               node mandelbrot.js aire [côté] [itérations]

const SEUILS = [[4, " "], [6, "."], [9, ":"], [15, "-"], [30, "="],
                [60, "+"]];

// Nombre d'itérations avant que |z| dépasse 2 (nMax s'il reste petit).
function iterations(cx, cy, nMax) {
  let x = 0.0, y = 0.0;                    // z = x + iy ; au départ, z = 0
  for (let n = 0; n < nMax; n++) {
    const x2 = x * x, y2 = y * y;
    if (x2 + y2 > 4.0) return n;           // |z| > 2
    y = 2.0 * x * y + cy;                  // z -> z² + c
    x = x2 - y2 + cx;
  }
  return nMax;
}

function caractere(n, nMax) {
  if (n === nMax) return "#";
  for (const [seuil, c] of SEUILS) {
    if (n < seuil) return c;
  }
  return "*";
}

// Le rectangle [-2,2 ; 0,8] x [-1,2 ; 1,2], une case par caractère.
function dessin(colonnes, lignes, nMax) {
  const xmin = -2.2, xmax = 0.8, ymin = -1.2, ymax = 1.2;
  const texte = [];
  let dedans = 0;
  for (let j = 0; j < lignes; j++) {
    const cy = ymax - (j + 0.5) * (ymax - ymin) / lignes;
    let ligne = "";
    for (let i = 0; i < colonnes; i++) {
      const cx = xmin + (i + 0.5) * (xmax - xmin) / colonnes;
      const n = iterations(cx, cy, nMax);
      if (n === nMax) dedans++;
      ligne += caractere(n, nMax);
    }
    texte.push(ligne.trimEnd());
  }
  texte.push(`${dedans} cases noires sur ${colonnes * lignes}`);
  return texte.join("\n");
}

// Points de l'ensemble sur une grille du carré [-2 ; 0,5] x [-1,25 ; 1,25].
function compter(cote, nMax) {
  let dedans = 0;
  for (let j = 0; j < cote; j++) {
    const cy = -1.25 + (j + 0.5) * 2.5 / cote;
    for (let i = 0; i < cote; i++) {
      const cx = -2.0 + (i + 0.5) * 2.5 / cote;
      if (iterations(cx, cy, nMax) === nMax) dedans++;
    }
  }
  return dedans;
}

// Couleur d'un point qui s'échappe après n itérations : un dégradé qui
// recommence toutes les 48 itérations, pour que les bandes restent
// visibles à tous les grossissements. Les points de l'ensemble sont noirs.
const DEGRADE = [[14, 61, 126], [37, 125, 224], [235, 240, 248],
                 [244, 114, 48], [74, 48, 176], [14, 61, 126]];

function couleur(n, nMax) {
  if (n === nMax) return [25, 25, 25];
  const t = (n % 48) / 48 * (DEGRADE.length - 1);
  const k = Math.floor(t), f = t - k;
  const a = DEGRADE[k], b = DEGRADE[k + 1];
  return [0, 1, 2].map((c) => Math.floor(a[c] + f * (b[c] - a[c]) + 0.5));
}

if (typeof module !== "undefined") {
  module.exports = { iterations, caractere, dessin, compter, couleur };
}

if (typeof require !== "undefined" && require.main === module) {
  const args = process.argv.slice(2);
  const arg = (i, defaut) => (args.length > i ? parseInt(args[i], 10)
                                              : defaut);
  if (args[0] === "aire") {
    const cote = arg(1, 200), nMax = arg(2, 100);
    const dedans = compter(cote, nMax);
    console.log(`grille ${cote} x ${cote}, ${nMax} itérations : ${dedans} ` +
                `points, aire ${(dedans * 6.25 / (cote * cote)).toFixed(6)}`);
  } else {
    console.log(dessin(arg(0, 75), arg(1, 24), arg(2, 200)));
  }
}
