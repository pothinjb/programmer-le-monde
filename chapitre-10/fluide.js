// De la fumée dans une boîte : la méthode « Stable Fluids » (chapitre 10).
// Même calcul que fluide.py, opération par opération : les deux programmes
// affichent les mêmes nombres. La page fumee.html anime ce moteur.
// Les grilles sont des tableaux de colonnes : x[i][j] est la cellule de
// colonne i et de ligne j (j vers le haut), avec une rangée de bord.
//
// En console :  node fluide.js [nx] [ny] [pas] [réglage=valeur ...]

const Hasard = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;

// Graine qui fait démarrer la suite de graine 1 au rang i * longueur
// (graine_troncon du chapitre 3), calculée en entiers BigInt.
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

const REGLAGES = { dt: 0.01, viscosite: 0.0, iterations: 20,
  flottabilite: 4.0, confinement: 0.0, bruit: 0.0, graine: 1, source: 0 };

function grille(nx, ny) {
  const x = [];
  for (let i = 0; i < nx + 2; i++) x.push(new Float64Array(ny + 2));
  return x;
}

const copie = (x) => x.map((colonne) => colonne.slice());

class Fluide {
  constructor(nx, ny, reglages = {}) {
    const r = { ...REGLAGES, ...reglages };
    this.nx = nx; this.ny = ny; this.h = 1.0 / nx;
    this.dt = r.dt; this.viscosite = r.viscosite;
    this.iterations = Math.trunc(r.iterations);
    this.flottabilite = r.flottabilite; this.confinement = r.confinement;
    this.bruit = r.bruit;
    this.hasard = new Hasard(graineTroncon(Math.trunc(r.graine)));
    const largeur = Math.trunc(r.source) || Math.max(2, Math.floor(nx / 8));
    this.debut = Math.floor((nx - largeur) / 2) + 1;  // source centrée
    this.largeur = largeur;
    this.u = grille(nx, ny);             // vitesse horizontale
    this.v = grille(nx, ny);             // vitesse verticale
    this.s = grille(nx, ny);             // fumée
    this.n = 0;                          // nombre de pas effectués
  }

  // Murs : la composante perpendiculaire de la vitesse change de signe
  // (b = 1 pour u, 2 pour v) ; le reste est recopié (b = 0).
  bords(b, x) {
    const nx = this.nx, ny = this.ny;
    for (let j = 1; j <= ny; j++) {
      x[0][j] = b === 1 ? -x[1][j] : x[1][j];
      x[nx + 1][j] = b === 1 ? -x[nx][j] : x[nx][j];
    }
    for (let i = 1; i <= nx; i++) {
      x[i][0] = b === 2 ? -x[i][1] : x[i][1];
      x[i][ny + 1] = b === 2 ? -x[i][ny] : x[i][ny];
    }
    x[0][0] = (x[1][0] + x[0][1]) / 2;
    x[0][ny + 1] = (x[1][ny + 1] + x[0][ny]) / 2;
    x[nx + 1][0] = (x[nx][0] + x[nx + 1][1]) / 2;
    x[nx + 1][ny + 1] = (x[nx][ny + 1] + x[nx + 1][ny]) / 2;
  }

  // Gauss-Seidel : x = (x0 + a * somme des voisines) / c, sur place.
  resoudre(b, x, x0, a, c) {
    for (let k = 0; k < this.iterations; k++) {
      for (let i = 1; i <= this.nx; i++) {
        const gauche = x[i - 1], colonne = x[i], droite = x[i + 1];
        const b0 = x0[i];
        for (let j = 1; j <= this.ny; j++) {
          colonne[j] = (b0[j] + a * (gauche[j] + droite[j]
            + colonne[j - 1] + colonne[j + 1])) / c;
        }
      }
      this.bords(b, x);
    }
  }

  // Diffusion implicite : x - nu dt laplacien(x) = ancien x.
  diffuser(b, x, nu) {
    const a = this.dt * nu / (this.h * this.h);
    this.resoudre(b, x, copie(x), a, 1 + 4 * a);
  }

  // Semi-lagrangien : la nouvelle valeur est l'ancienne, prise au point
  // d'où vient le fluide un pas de temps plus tôt.
  advecter(b, d, d0, u, v) {
    const nx = this.nx, ny = this.ny, k = this.dt / this.h;
    for (let i = 1; i <= nx; i++) {
      for (let j = 1; j <= ny; j++) {
        let x = i - k * u[i][j];             // remonter le courant
        let y = j - k * v[i][j];
        x = Math.min(Math.max(x, 0.5), nx + 0.5);
        y = Math.min(Math.max(y, 0.5), ny + 0.5);
        const i0 = Math.floor(x), j0 = Math.floor(y);
        const fx = x - i0, fy = y - j0;      // poids de l'interpolation
        d[i][j] = ((1 - fx) * ((1 - fy) * d0[i0][j0]
                               + fy * d0[i0][j0 + 1])
                   + fx * ((1 - fy) * d0[i0 + 1][j0]
                           + fy * d0[i0 + 1][j0 + 1]));
      }
    }
    this.bords(b, d);
  }

  // Ce qui sort de la cellule (i, j) moins ce qui y entre.
  divergence(i, j) {
    const du = this.u[i + 1][j] - this.u[i - 1][j];   // de gauche à droite
    const dv = this.v[i][j + 1] - this.v[i][j - 1];   // de bas en haut
    return (du + dv) / (2 * this.h);
  }

  // Laplacien(p) = divergence(vitesse), puis vitesse -= gradient(p).
  projeter() {
    const nx = this.nx, ny = this.ny, h = this.h, u = this.u, v = this.v;
    const p = grille(nx, ny), second = grille(nx, ny);
    for (let i = 1; i <= nx; i++) {
      for (let j = 1; j <= ny; j++) {
        second[i][j] = -h * h * this.divergence(i, j);
      }
    }
    this.resoudre(0, p, second, 1, 4);
    for (let i = 1; i <= nx; i++) {
      for (let j = 1; j <= ny; j++) {
        u[i][j] -= (p[i + 1][j] - p[i - 1][j]) / (2 * h);
        v[i][j] -= (p[i][j + 1] - p[i][j - 1]) / (2 * h);
      }
    }
    this.bords(1, u);
    this.bords(2, v);
    return p;
  }

  // Confinement des tourbillons (Fedkiw, Stam et Jensen 2001).
  confiner() {
    const nx = this.nx, ny = this.ny, h = this.h, u = this.u, v = this.v;
    const w = grille(nx, ny);
    for (let i = 1; i <= nx; i++) {
      for (let j = 1; j <= ny; j++) {
        w[i][j] = (v[i + 1][j] - v[i - 1][j]
                   - u[i][j + 1] + u[i][j - 1]) / (2 * h);
      }
    }
    this.bords(0, w);
    const k = this.dt * this.confinement * h;
    for (let i = 1; i <= nx; i++) {
      for (let j = 1; j <= ny; j++) {
        const gx = (Math.abs(w[i + 1][j]) - Math.abs(w[i - 1][j])) / (2 * h);
        const gy = (Math.abs(w[i][j + 1]) - Math.abs(w[i][j - 1])) / (2 * h);
        const norme = Math.sqrt(gx * gx + gy * gy);
        if (norme > 0) {
          u[i][j] += k * (gy / norme) * w[i][j];
          v[i][j] -= k * (gx / norme) * w[i][j];
        }
      }
    }
  }

  pas() {
    const u = this.u, v = this.v, s = this.s;
    let souffle = 0.0;
    if (this.bruit > 0) {                    // un courant d'air minuscule
      souffle = this.bruit * (2 * this.hasard.aleatoire() - 1);
    }
    for (let i = this.debut; i < this.debut + this.largeur; i++) {
      for (const j of [1, 2]) {
        s[i][j] = 1.0;
        u[i][j] = souffle;
      }
    }
    const u0 = copie(u), v0 = copie(v);
    this.advecter(1, u, u0, u0, v0);
    this.advecter(2, v, v0, u0, v0);
    for (let i = 1; i <= this.nx; i++) {     // poussée d'Archimède
      for (let j = 1; j <= this.ny; j++) {
        v[i][j] += this.dt * this.flottabilite * s[i][j];
      }
    }
    if (this.confinement > 0) this.confiner();
    this.bords(1, u);
    this.bords(2, v);
    if (this.viscosite > 0) {
      this.diffuser(1, u, this.viscosite);
      this.diffuser(2, v, this.viscosite);
    }
    this.projeter();
    this.advecter(0, s, copie(s), u, v);
    this.n += 1;
  }

  // Quantité de fumée, hauteur et décalage de son centre, vitesse maximale.
  mesures() {
    const nx = this.nx, ny = this.ny, h = this.h;
    let total = 0.0, sx = 0.0, sy = 0.0, vmax = 0.0;
    for (let i = 1; i <= nx; i++) {
      for (let j = 1; j <= ny; j++) {
        const q = this.s[i][j];
        total += q;
        sx += q * (i - 0.5) * h;
        sy += q * (j - 0.5) * h;
        const vitesse = Math.sqrt(this.u[i][j] * this.u[i][j]
                                  + this.v[i][j] * this.v[i][j]);
        vmax = Math.max(vmax, vitesse);
      }
    }
    return [total * h * h, sy / total, sx / total - 0.5, vmax];
  }
}

// Le tableau qu'affiche fluide.py, au caractère près.
function simuler(nx = 48, ny = 96, pas = 400, tous = 50, reglages = {}) {
  const f = new Fluide(nx, ny, reglages);
  const lignes = [`grille ${nx} x ${ny}, dt ${f.dt}, ${f.iterations}`
    + ` itérations, flottabilité ${f.flottabilite}, confinement`
    + ` ${f.confinement}, bruit ${f.bruit}`,
    "   pas  temps   fumée  hauteur  décalage  vitesse max"];
  const n = (x, l, d) => x.toFixed(d).padStart(l);
  for (let k = 1; k <= pas; k++) {
    f.pas();
    if (k % tous === 0) {
      const [total, hauteur, decalage, vmax] = f.mesures();
      lignes.push(`${String(k).padStart(6)} ${n(k * f.dt, 6, 2)} `
        + `${n(total, 7, 4)} ${n(hauteur, 8, 4)} ${n(decalage, 9, 5)} `
        + `${n(vmax, 12, 4)}`);
    }
  }
  return { f, texte: lignes.join("\n") };
}

if (typeof module !== "undefined") {
  module.exports = { Fluide, grille, copie, simuler, REGLAGES };
  if (require.main === module) {
    const args = process.argv.slice(2);
    const nombres = args.filter((a) => !a.includes("="))
      .map((a) => parseInt(a, 10));
    const reglages = {};
    for (const a of args.filter((a) => a.includes("="))) {
      const [cle, valeur] = a.split("=");
      reglages[cle] = parseFloat(valeur);
    }
    const tous = Math.trunc(reglages.tous ?? 50);
    delete reglages.tous;
    console.log(simuler(nombres[0], nombres[1], nombres[2], tous,
      reglages).texte);
  }
}
