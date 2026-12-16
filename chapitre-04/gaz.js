// Un gaz de disques durs dans une boîte carrée (chapitre 4).
// Même calcul que gaz.py, opération par opération : les deux programmes
// affichent les mêmes nombres. La page bac.html anime ce moteur.
//
// En console :  node gaz.js [graine] [disques] [pas]

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;

const COTE = 1.0;                  // la boîte est le carré [0, 1] x [0, 1]
const DT = 0.002;                  // pas de temps

// Vecteur de longueur 1, de direction uniforme, sans sinus ni cosinus.
function directionAuHasard(gen) {
  for (;;) {
    const a = 2.0 * gen.aleatoire() - 1.0;
    const b = 2.0 * gen.aleatoire() - 1.0;
    const d2 = a * a + b * b;
    if (d2 > 0.0 && d2 <= 1.0) {
      const d = Math.sqrt(d2);
      return [a / d, b / d];
    }
  }
}

class Gaz {
  constructor(n = 300, graine = 1, r = 0.01) {
    this.n = n;
    this.r = r;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.vx = new Float64Array(n);
    this.vy = new Float64Array(n);
    const gen = new Generateur(graine);
    let parLigne = 1;
    while (parLigne * parLigne < n) parLigne++;
    const ecart = COTE / parLigne;
    if (ecart <= 2 * r) throw new Error("disques trop nombreux ou trop gros");
    for (let i = 0; i < n; i++) {
      const ligne = Math.floor(i / parLigne), colonne = i % parLigne;
      this.x[i] = (colonne + 0.5) * ecart;
      this.y[i] = (ligne + 0.5) * ecart;
      const [ux, uy] = directionAuHasard(gen);
      this.vx[i] = ux;
      this.vy[i] = uy;
    }
    this.cases = Math.max(1, Math.floor(COTE / (2 * r)));
    this.taille = COTE / this.cases;
    this.grille = [];
    for (let k = 0; k < this.cases * this.cases; k++) this.grille.push([]);
    this.chocs = 0;
    this.nPas = 0;
  }

  pas() {
    const r = this.r, x = this.x, y = this.y, vx = this.vx, vy = this.vy;
    for (let i = 0; i < this.n; i++) {
      x[i] = x[i] + vx[i] * DT;
      y[i] = y[i] + vy[i] * DT;
      if (x[i] < r) {                        // parois : rebond en miroir
        x[i] = 2 * r - x[i]; vx[i] = -vx[i];
      } else if (x[i] > COTE - r) {
        x[i] = 2 * (COTE - r) - x[i]; vx[i] = -vx[i];
      }
      if (y[i] < r) {
        y[i] = 2 * r - y[i]; vy[i] = -vy[i];
      } else if (y[i] > COTE - r) {
        y[i] = 2 * (COTE - r) - y[i]; vy[i] = -vy[i];
      }
    }
    this.chocsEntreDisques();
    this.nPas++;
  }

  case(u) {
    return Math.min(Math.floor(u / this.taille), this.cases - 1);
  }

  chocsEntreDisques() {
    const m = this.cases, grille = this.grille;
    for (const liste of grille) liste.length = 0;
    for (let i = 0; i < this.n; i++) {
      grille[this.case(this.y[i]) * m + this.case(this.x[i])].push(i);
    }
    for (let i = 0; i < this.n; i++) {
      const ci = this.case(this.x[i]), li = this.case(this.y[i]);
      for (let l = Math.max(li - 1, 0); l < Math.min(li + 2, m); l++) {
        for (let c = Math.max(ci - 1, 0); c < Math.min(ci + 2, m); c++) {
          for (const j of grille[l * m + c]) {
            if (j > i) this.choc(i, j);
          }
        }
      }
    }
  }

  choc(i, j) {
    const x = this.x, y = this.y, vx = this.vx, vy = this.vy;
    const dx = x[j] - x[i], dy = y[j] - y[i];
    const d2 = dx * dx + dy * dy;
    if (d2 < 4 * this.r * this.r) {
      const k = ((vx[i] - vx[j]) * dx + (vy[i] - vy[j]) * dy) / d2;
      if (k > 0) {
        vx[i] = vx[i] - k * dx; vy[i] = vy[i] - k * dy;
        vx[j] = vx[j] + k * dx; vy[j] = vy[j] + k * dy;
        this.chocs++;
      }
    }
  }

  energie() {
    let e = 0.0;
    for (let i = 0; i < this.n; i++) {
      e += 0.5 * (this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i]);
    }
    return e;
  }

  vitesses() {
    const v = [];
    for (let i = 0; i < this.n; i++) {
      v.push(Math.sqrt(this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i]));
    }
    return v;
  }
}

function histogramme(vitesses, largeur, classes) {
  const comptes = new Array(classes).fill(0);
  for (const v of vitesses) {
    const k = Math.floor(v / largeur);
    if (k < classes) comptes[k]++;
  }
  return comptes;
}

// Nombre de disques attendu par classe à l'équilibre (loi à deux dimensions).
function loiDeMaxwell(n, energie, largeur, classes) {
  const s2 = energie / n, cumul = [];
  for (let k = 0; k <= classes; k++) {
    const u = k * largeur;
    cumul.push(1.0 - Math.exp(-(u * u) / (2 * s2)));
  }
  const attendu = [];
  for (let k = 0; k < classes; k++) attendu.push(n * (cumul[k + 1] - cumul[k]));
  return attendu;
}

if (typeof module !== "undefined") {
  module.exports = { Gaz, COTE, DT, histogramme, loiDeMaxwell };
  if (require.main === module) {
    const graine = process.argv[2] ? parseInt(process.argv[2], 10) : 1;
    const n = process.argv[3] ? parseInt(process.argv[3], 10) : 300;
    const total = process.argv[4] ? parseInt(process.argv[4], 10) : 2000;
    const gaz = new Gaz(n, graine);
    const e0 = gaz.energie();
    for (let p = 0; p < total; p++) gaz.pas();
    const e1 = gaz.energie();
    const v = gaz.vitesses();
    console.log(`${n} disques de rayon ${gaz.r}, graine ${graine}, ` +
      `${total} pas de ${DT} s`);
    console.log(`chocs entre disques : ${gaz.chocs}`);
    console.log(`énergie au départ   : ${e0.toFixed(12)}`);
    console.log(`énergie à la fin    : ${e1.toFixed(12)}`);
    let somme = 0.0;
    for (const vitesse of v) somme += vitesse;
    const moyenne = somme / n;
    const theorie = Math.sqrt(e1 / n) * Math.sqrt(Math.PI / 2);
    console.log(`vitesse moyenne     : ${moyenne.toFixed(4)} (loi de ` +
      `Maxwell : ${theorie.toFixed(4)})`);
    console.log("   vitesses    disques   attendu");
    const largeur = 0.25, classes = 10;
    const attendu = loiDeMaxwell(n, e1, largeur, classes);
    histogramme(v, largeur, classes).forEach((c, k) => {
      console.log(`${(k * largeur).toFixed(2).padStart(5)} - ` +
        `${((k + 1) * largeur).toFixed(2)} ${String(c).padStart(8)} ` +
        `${attendu[k].toFixed(1).padStart(9)}`);
    });
  }
}
