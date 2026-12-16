// Arbres récursifs et systèmes de Lindenmayer (chapitre 7).
// Mêmes fonctions et mêmes résultats que arbre.py et lsysteme.py ; la page
// arbre.html charge ce fichier pour dessiner.
//
// En console :  node plantes.js arbre [profondeur] [angle] [rapport]
//                                     [hasard] [graine]
//               node plantes.js lsysteme      (A -> AB, B -> A)
//               node plantes.js lsysteme plante [nom] [graine]

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;
const DEGRE = Math.PI / 180;        // comme math.radians en Python

// Graine qui fait démarrer la suite de graine 1 au rang i * longueur
// (graine_troncon du chapitre 3) : 16807 puissance i * longueur, modulo
// 2^31 - 1. Les produits dépassent 2^53 : on calcule en entiers BigInt.
function graineTroncon(i, longueur = 1000000) {
  let base = 16807n, e = BigInt(i * longueur), r = 1n;
  const m = 2147483647n;
  while (e > 0n) {
    if (e & 1n) r = (r * base) % m;
    base = (base * base) % m;
    e >>= 1n;
  }
  return Number(r);
}

// --- L'arbre récursif -------------------------------------------------

function branche(x, y, direction, longueur, profondeur, reglages,
                 segments, gen) {
  if (profondeur === 0) return;              // cas de base : on s'arrête
  const a = direction * DEGRE;
  const x2 = x + longueur * Math.cos(a);
  const y2 = y + longueur * Math.sin(a);
  segments.push([x, y, x2, y2, profondeur]);
  const [angle, rapport, hasard] = reglages;
  for (const cote of [1, -1]) {              // à gauche, puis à droite
    let ecart = angle, fille = longueur * rapport;
    if (hasard > 0) {
      ecart *= 1 + hasard * (2 * gen.aleatoire() - 1);
      fille *= 1 + hasard * (2 * gen.aleatoire() - 1);
    }
    branche(x2, y2, direction + cote * ecart, fille, profondeur - 1,
            reglages, segments, gen);
  }
}

function arbre(profondeur, angle = 25, rapport = 0.7, hasard = 0,
               graine = 1) {
  const segments = [];
  branche(0, 0, 90, 1, profondeur, [angle, rapport, hasard], segments,
          new Generateur(graineTroncon(graine)));
  return segments;
}

function longueurTotale(segments) {
  let total = 0;
  for (const [x1, y1, x2, y2] of segments) {
    total += Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1));
  }
  return total;
}

// --- Les systèmes de Lindenmayer --------------------------------------

// Plantes : [axiome, règles, nombre d'étapes, angle en degrés]
const PLANTES = {
  a: ["F", { F: "F[+F]F[-F]F" }, 5, 25.7],
  b: ["F", { F: "F[+F]F[-F][F]" }, 5, 20.0],
  c: ["F", { F: "FF-[-F+F+F]+[+F-F-F]" }, 4, 22.5],
  d: ["X", { X: "F[+X]F[-X]+X", F: "FF" }, 7, 20.0],
  e: ["X", { X: "F[+X][-X]FX", F: "FF" }, 7, 25.7],
  f: ["X", { X: "F-[[X]+X]+F[+FX]-X", F: "FF" }, 5, 22.5],
};
const HASARD = ["F", { F: [[0.33, "F[+F]F[-F]F"], [0.33, "F[+F]F"],
                           [0.34, "F[-F]F"]] }, 5, 25.7];

function reecrire(mot, regles, gen) {
  const morceaux = [];
  for (const lettre of mot) {
    let regle = lettre in regles ? regles[lettre] : lettre;
    if (Array.isArray(regle)) {              // règle au hasard
      const u = gen.aleatoire();
      let cumul = 0, choix = regle[regle.length - 1][1];
      for (const [probabilite, remplacement] of regle) {
        cumul += probabilite;
        if (u < cumul) { choix = remplacement; break; }
      }
      regle = choix;
    }
    morceaux.push(regle);
  }
  return morceaux.join("");
}

function deriver(axiome, regles, n, graine = 1) {
  const gen = new Generateur(graineTroncon(graine));
  let mot = axiome;
  for (let k = 0; k < n; k++) mot = reecrire(mot, regles, gen);
  return mot;
}

function tortue(mot, angle, pas = 1) {
  let x = 0, y = 0, direction = 90;
  const pile = [], segments = [];
  for (const lettre of mot) {
    if (lettre === "F" || lettre === "f") {
      const a = direction * DEGRE;
      const nx = x + pas * Math.cos(a), ny = y + pas * Math.sin(a);
      if (lettre === "F") segments.push([x, y, nx, ny]);
      x = nx; y = ny;
    } else if (lettre === "+") {
      direction += angle;
    } else if (lettre === "-") {
      direction -= angle;
    } else if (lettre === "[") {
      pile.push([x, y, direction]);          // mémoriser
    } else if (lettre === "]") {
      [x, y, direction] = pile.pop();        // revenir
    }
  }
  return segments;
}

// Affichage d'un nombre comme Python : 20.0 et non 20
function commePython(v) {
  return Number.isInteger(v) ? v.toFixed(1) : String(v);
}

function etendue(segments, k) {              // max - min de la coordonnée k
  let min = Infinity, max = -Infinity;
  for (const s of segments) {
    min = Math.min(min, s[k], s[k + 2]);
    max = Math.max(max, s[k], s[k + 2]);
  }
  return [min, max];
}

if (typeof module !== "undefined") {
  module.exports = { graineTroncon, arbre, longueurTotale, PLANTES, HASARD,
                     reecrire, deriver, tortue };
  if (require.main === module) {
    const a = process.argv.slice(2);
    if (a[0] === "arbre") {
      const b = a.slice(1).concat(["", "", "", "", ""]);
      const n = parseInt(b[0] || "10", 10), graine = parseInt(b[4] || "1");
      const tAngle = b[1] || "25", tRapport = b[2] || "0.7";
      const tHasard = b[3] || "0";
      const rapport = parseFloat(tRapport), hasard = parseFloat(tHasard);
      const segs = arbre(n, parseFloat(tAngle), rapport, hasard, graine);
      const [xmin, xmax] = etendue(segs, 0), [, ymax] = etendue(segs, 1);
      console.log(`profondeur ${n}, angle ${tAngle}°, rapport ${tRapport}, ` +
                  `hasard ${tHasard}, graine ${graine}`);
      console.log(`branches          : ${segs.length}`);
      console.log(`longueur totale   : ${longueurTotale(segs).toFixed(4)}`);
      console.log(`hauteur           : ${ymax.toFixed(4)}`);
      console.log(`largeur           : ${(xmax - xmin).toFixed(4)}`);
      if (hasard === 0) {
        let somme = 0, terme = 1;          // 1 + 2r + (2r)² + ... (n termes)
        for (let k = 0; k < n; k++) {
          somme += terme;
          terme *= 2 * rapport;
        }
        console.log(`(formules : ${2 ** n - 1} branches, longueur totale ` +
                    `${somme.toFixed(4)}, hauteur < ` +
                    `${(1 / (1 - rapport)).toFixed(4)})`);
      }
    } else if (a[0] === "lsysteme" && a[1] === "plante") {
      const nom = a[2] || "a", graine = parseInt(a[3] || "1", 10);
      const [axiome, regles, n, angle] =
        nom === "hasard" ? HASARD : PLANTES[nom];
      const mot = deriver(axiome, regles, n, graine);
      const segs = tortue(mot, angle);
      const [xmin, xmax] = etendue(segs, 0), [, ymax] = etendue(segs, 1);
      console.log(`plante ${nom} : ${n} étapes, ` +
                  `angle ${commePython(angle)}°`);
      console.log(`symboles : ${mot.length}, traits : ${segs.length}`);
      console.log(`hauteur : ${ymax.toFixed(2)} pas, largeur : ` +
                  `${(xmax - xmin).toFixed(2)} pas`);
    } else if (a[0] === "lsysteme") {
      const regles = { A: "AB", B: "A" };
      let mot = "A";
      console.log("deux règles : A -> AB, B -> A");
      for (let n = 0; n < 8; n++) {
        console.log(`n = ${n} : ${mot} (longueur ${mot.length})`);
        mot = reecrire(mot, regles);
      }
    }
  }
}
