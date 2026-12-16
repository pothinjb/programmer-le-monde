// Le jeu de la vie de Conway sur une grille refermée en tore (chapitre 6).
// Mêmes fonctions et mêmes résultats que vie.py ; la page vie.html charge
// ce fichier pour calculer les générations.
//
// En console :  node vie.js
//                   (un planeur sur une grille 6 x 6, générations 0 à 4)
//               node vie.js soupe [côté] [générations] [densité] [graine]
//                                 [règle] [probabilité de naissance]

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;

const MOTIFS = {      // « O » : case vivante ; « . » : case morte
  bloc: ["OO", "OO"],
  ruche: [".OO.", "O..O", ".OO."],
  pain: [".OO.", "O..O", ".O.O", "..O."],
  bateau: ["OO.", "O.O", ".O."],
  clignotant: ["OOO"],
  crapaud: [".OOO", "OOO."],
  fanal: ["OO..", "OO..", "..OO", "..OO"],
  planeur: [".O.", "..O", "OOO"],
  vaisseau: [".O..O", "O....", "O...O", "OOOO."],
  pentomino: [".OO", "OO.", ".O."],
  canon: ["........................O...........",
          "......................O.O...........",
          "............OO......OO............OO",
          "...........O...O....OO............OO",
          "OO........O.....O...OO..............",
          "OO........O...O.OO....O.O...........",
          "..........O.....O.......O...........",
          "...........O...O....................",
          "............OO......................"],
};

// « B3/S23 » -> { naissance: [3], survie: [2, 3] }
function lireRegle(texte) {
  const [b, s] = texte.toUpperCase().split("/");
  const chiffres = (t) => [...t.slice(1)].map(Number);
  return { naissance: chiffres(b), survie: chiffres(s) };
}

function grilleVide(hauteur, largeur) {
  return Array.from({ length: hauteur }, () => new Array(largeur).fill(0));
}

// Dessine un motif dont le coin supérieur gauche est en (i0, j0).
function placer(grille, motif, i0, j0) {
  const h = grille.length, l = grille[0].length;
  motif.forEach((ligne, i) => {
    [...ligne].forEach((c, j) => {
      if (c === "O") grille[(i0 + i) % h][(j0 + j) % l] = 1;
    });
  });
}

// Chaque case est vivante avec la probabilité « densite ».
function soupe(hauteur, largeur, densite, graine) {
  const gen = new Generateur(graine);
  return Array.from({ length: hauteur }, () =>
    Array.from({ length: largeur }, () => gen.aleatoire() < densite ? 1 : 0));
}

// Nombre de voisines vivantes de la case (i, j), sur un tore. En
// JavaScript, -1 % h vaut -1 : on ajoute h avant de prendre le reste.
function voisines(grille, i, j) {
  const h = grille.length, l = grille[0].length;
  let n = 0;
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      if (di !== 0 || dj !== 0) {
        n += grille[(i + di + h) % h][(j + dj + l) % l];
      }
    }
  }
  return n;
}

// Écrit la génération suivante dans « suivante », sans toucher à « grille ».
// Avec p < 1, une naissance n'a lieu qu'avec la probabilité p.
function generation(grille, suivante, regle, p = 1, gen = null) {
  for (let i = 0; i < grille.length; i++) {
    for (let j = 0; j < grille[0].length; j++) {
      const n = voisines(grille, i, j);
      if (grille[i][j] === 1) {
        suivante[i][j] = regle.survie.includes(n) ? 1 : 0;
      } else if (regle.naissance.includes(n) &&
                 (p >= 1 || gen.aleatoire() < p)) {
        suivante[i][j] = 1;
      } else {
        suivante[i][j] = 0;
      }
    }
  }
}

function population(grille) {
  let n = 0;
  for (const ligne of grille) for (const c of ligne) n += c;
  return n;
}

// Fait évoluer une copie de la grille ; renvoie la grille finale et la
// liste des populations à chaque génération.
function evoluer(grille, generations, texte = "B3/S23", p = 1, graine = 1) {
  const regle = lireRegle(texte), gen = new Generateur(graine);
  grille = grille.map((ligne) => ligne.slice());
  let suivante = grilleVide(grille.length, grille[0].length);
  const populations = [population(grille)];
  for (let t = 0; t < generations; t++) {
    generation(grille, suivante, regle, p, gen);
    [grille, suivante] = [suivante, grille];          // double tampon
    populations.push(population(grille));
  }
  return { grille, populations };
}

if (typeof module !== "undefined") {
  module.exports = { MOTIFS, lireRegle, grilleVide, placer, soupe, voisines,
                     generation, population, evoluer };
  if (require.main === module) {
    const a = process.argv.slice(2);
    if (a[0] === "soupe") {
      const cote = parseInt(a[1] || "64", 10);
      const gens = parseInt(a[2] || "100", 10);
      const densite = a[3] || "0.35", graine = parseInt(a[4] || "1", 10);
      const regle = a[5] || "B3/S23", p = a[6] || "1";
      const g = soupe(cote, cote, parseFloat(densite), graine);
      const { populations } = evoluer(g, gens, regle, parseFloat(p),
                                      graine + 1);
      console.log(`grille ${cote} x ${cote}, densité ${densite}, ` +
                  `graine ${graine}, règle ${regle}, naissance ${p}`);
      for (let t = 0; t <= gens; t += Math.max(1, Math.floor(gens / 10))) {
        console.log(`génération ${String(t).padStart(5)} : ` +
                    `${String(populations[t]).padStart(6)} vivantes`);
      }
    } else {
      let g = grilleVide(6, 6);
      placer(g, MOTIFS.planeur, 0, 0);
      const etats = [g];
      for (let t = 0; t < 4; t++) {
        g = evoluer(g, 1).grille;
        etats.push(g);
      }
      console.log([0, 1, 2, 3, 4].map((t) => `t = ${t}`.padEnd(10))
        .join("").trimEnd());
      for (let i = 0; i < 6; i++) {
        console.log(etats.map((e) => e[i].map((c) => ".O"[c]).join("")
          .padEnd(10)).join("").trimEnd());
      }
    }
  }
}
