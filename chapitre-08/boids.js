// Une nuée de boids (chapitre 8).
// Même calcul que boids.py, opération par opération : les deux programmes
// affichent les mêmes nombres. La page nuee.html anime ce moteur ; elle
// peut y ajouter un prédateur (la souris), que les boids fuient.
//
// En console :  node boids.js [graine] [boids] [pas] [réglage=valeur ...]

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;

const DT = 0.1;                        // pas de temps
const REGLAGES = {
  rayon: 6.0,          // rayon de perception
  champ: 270.0,        // champ de vision, en degrés
  separation: 1.5,     // poids des trois règles
  alignement: 1.0,
  cohesion: 0.5,
  bruit: 0.0,          // accélération au hasard (amplitude maximale)
  vmin: 2.0,           // vitesses permises
  vmax: 4.0,
};

// Un point du disque de rayon 1, au hasard, sans sinus ni cosinus.
function pointAuHasard(gen) {
  for (;;) {
    const a = 2.0 * gen.aleatoire() - 1.0;
    const b = 2.0 * gen.aleatoire() - 1.0;
    if (a * a + b * b <= 1.0) return [a, b];
  }
}

function norme(x, y) {
  return Math.sqrt(x * x + y * y);
}

// Un agent : son état (position, vitesse) et son comportement.
class Boid {
  constructor(x, y, vx, vy) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
  }

  // Les voisins à moins d'un rayon, dans le champ de vision.
  percevoir(nuee, candidats) {
    const r2 = nuee.r.rayon * nuee.r.rayon;
    const toutAutour = nuee.r.champ >= 360.0;
    const v = norme(this.vx, this.vy);
    const voisins = [];
    for (const autre of candidats) {
      const dx = nuee.ecart(this.x, autre.x);
      const dy = nuee.ecart(this.y, autre.y);
      const d2 = dx * dx + dy * dy;
      if (d2 === 0.0 || d2 >= r2) continue;        // soi-même, ou trop loin
      if (toutAutour || dx * this.vx + dy * this.vy
                        >= nuee.cosVue * Math.sqrt(d2) * v) {
        voisins.push([autre, dx, dy, d2]);
      }
    }
    return voisins;
  }

  // L'accélération voulue : somme pondérée des trois règles.
  decider(nuee, voisins) {
    let ax = 0.0, ay = 0.0;
    const k = voisins.length, r = nuee.r;
    if (k > 0) {
      let sx = 0.0, sy = 0.0, mx = 0.0, my = 0.0, cx = 0.0, cy = 0.0;
      for (const [autre, dx, dy, d2] of voisins) {
        sx = sx - dx / d2; sy = sy - dy / d2;          // s'écarter
        mx = mx + autre.vx; my = my + autre.vy;        // vitesse moyenne
        cx = cx + dx; cy = cy + dy;                    // centre des voisins
      }
      ax = r.separation * sx + r.alignement * (mx / k - this.vx)
           + r.cohesion * (cx / k);
      ay = r.separation * sy + r.alignement * (my / k - this.vy)
           + r.cohesion * (cy / k);
    }
    if (r.bruit > 0.0) {
      const [bx, by] = pointAuHasard(nuee.gen);
      ax = ax + r.bruit * bx; ay = ay + r.bruit * by;
    }
    if (nuee.predateur !== null) {         // la page seulement : fuir
      const dx = nuee.ecart(this.x, nuee.predateur.x);
      const dy = nuee.ecart(this.y, nuee.predateur.y);
      const d2 = dx * dx + dy * dy, portee = 3 * r.rayon;
      if (d2 > 0.0 && d2 < portee * portee) {
        ax = ax - 50 * dx / d2; ay = ay - 50 * dy / d2;
      }
    }
    return [ax, ay];
  }

  // Changer de vitesse (entre vmin et vmax), puis se déplacer.
  agir(nuee, ax, ay) {
    const r = nuee.r;
    let vx = this.vx + ax * DT, vy = this.vy + ay * DT;
    const v = norme(vx, vy);
    if (v > r.vmax) {
      vx = vx * (r.vmax / v); vy = vy * (r.vmax / v);
    } else if (v > 0.0 && v < r.vmin) {
      vx = vx * (r.vmin / v); vy = vy * (r.vmin / v);
    }
    this.vx = vx; this.vy = vy;
    this.x = nuee.replier(this.x + vx * DT);
    this.y = nuee.replier(this.y + vy * DT);
  }
}

// Le ciel, carré de côté « cote » refermé en tore, et ses boids.
class Nuee {
  constructor(n = 200, graine = 1, cote = 100.0, reglages = {}) {
    this.cote = cote;
    this.r = Object.assign({}, REGLAGES, reglages);
    this.gen = new Generateur(graine);
    this.boids = [];
    const v0 = (this.r.vmin + this.r.vmax) / 2;
    for (let i = 0; i < n; i++) {
      const x = cote * this.gen.aleatoire();
      const y = cote * this.gen.aleatoire();
      const [ux, uy] = pointAuHasard(this.gen);
      const d = norme(ux, uy);
      this.boids.push(new Boid(x, y, v0 * ux / d, v0 * uy / d));
    }
    this.nPas = 0;
    this.predateur = null;
  }

  // v - u sur le tore : le plus court des deux chemins.
  ecart(u, v) {
    let d = v - u;
    if (d > this.cote / 2) d = d - this.cote;
    else if (d < -this.cote / 2) d = d + this.cote;
    return d;
  }

  // Ramène une coordonnée dans [0, cote] : ce qui sort revient.
  replier(u) {
    if (u < 0.0) return u + this.cote;
    if (u >= this.cote) return u - this.cote;
    return u;
  }

  // Grille de m x m cases de côté au moins égal au rayon (une seule case
  // si m serait inférieur à 3).
  ranger() {
    const m = Math.floor(this.cote / this.r.rayon);
    this.m = m >= 3 ? m : 1;
    this.taille = this.cote / this.m;
    this.cases = [];
    for (let k = 0; k < this.m * this.m; k++) this.cases.push([]);
    for (const b of this.boids) {
      this.cases[this.case(b.y) * this.m + this.case(b.x)].push(b);
    }
  }

  case(u) {
    return Math.min(Math.floor(u / this.taille), this.m - 1);
  }

  // Les boids des 9 cases qui entourent celle de b, ligne après ligne.
  candidats(b) {
    const m = this.m;
    if (m === 1) return this.cases[0];
    const li = this.case(b.y), ci = this.case(b.x), liste = [];
    for (const dl of [-1, 0, 1]) {
      for (const dc of [-1, 0, 1]) {
        for (const autre of this.cases[((li + dl + m) % m) * m
                                       + (ci + dc + m) % m]) {
          liste.push(autre);
        }
      }
    }
    return liste;
  }

  // Avant de percevoir : la grille, et le cosinus du demi-angle de vision.
  preparer() {
    this.ranger();
    this.cosVue = Math.cos(this.r.champ / 2 * Math.PI / 180);
  }

  // Tous les boids perçoivent et décident, puis tous agissent.
  pas() {
    this.preparer();
    const decisions = [];
    for (const b of this.boids) {
      decisions.push(b.decider(this, b.percevoir(this, this.candidats(b))));
    }
    this.boids.forEach((b, i) => b.agir(this, decisions[i][0],
                                        decisions[i][1]));
    this.nPas++;
  }

  voisinsMoyens() {
    this.preparer();
    let total = 0;
    for (const b of this.boids) {
      total += b.percevoir(this, this.candidats(b)).length;
    }
    return total / this.boids.length;
  }

  // Paramètre d'ordre : longueur de la moyenne des directions.
  ordre() {
    let sx = 0.0, sy = 0.0;
    for (const b of this.boids) {
      const v = norme(b.vx, b.vy);
      sx = sx + b.vx / v; sy = sy + b.vy / v;
    }
    return norme(sx, sy) / this.boids.length;
  }

  // Nombre de groupes : deux boids à moins d'un rayon l'un de l'autre sont
  // dans le même groupe. On marque les boids de proche en proche.
  groupes() {
    this.ranger();
    const r2 = this.r.rayon * this.r.rayon, vus = new Set();
    let compte = 0;
    for (const depart of this.boids) {
      if (vus.has(depart)) continue;
      compte++;
      vus.add(depart);
      const pile = [depart];
      while (pile.length > 0) {
        const b = pile.pop();
        for (const autre of this.candidats(b)) {
          if (!vus.has(autre)) {
            const dx = this.ecart(b.x, autre.x);
            const dy = this.ecart(b.y, autre.y);
            if (dx * dx + dy * dy < r2) {
              vus.add(autre);
              pile.push(autre);
            }
          }
        }
      }
    }
    return compte;
  }
}

// Arrondi au plus proche, identique en Python, JavaScript et C#.
function arrondi(x, decimales) {
  return Math.floor(x * Math.pow(10, decimales) + 0.5)
         / Math.pow(10, decimales);
}

function lireArguments(args) {
  const nombres = args.filter((a) => !a.includes("="));
  const reglages = {};
  for (const a of args.filter((a) => a.includes("="))) {
    const [cle, valeur] = a.split("=");
    if (!(cle in REGLAGES)) throw new Error(`réglage inconnu : ${cle}`);
    reglages[cle] = parseFloat(valeur);
  }
  const graine = nombres.length > 0 ? parseInt(nombres[0], 10) : 1;
  const n = nombres.length > 1 ? parseInt(nombres[1], 10) : 200;
  const total = nombres.length > 2 ? parseInt(nombres[2], 10) : 1000;
  return [graine, n, total, reglages];
}

if (typeof module !== "undefined") {
  module.exports = { Boid, Nuee, REGLAGES, DT, arrondi, pointAuHasard };
  if (require.main === module) {
    const [graine, n, total, reglages] = lireArguments(process.argv.slice(2));
    const nuee = new Nuee(n, graine, 100.0, reglages);
    const r = nuee.r;
    console.log(`${n} boids, graine ${graine}, rayon ${r.rayon.toFixed(1)}, ` +
      `champ ${r.champ.toFixed(0)}°, bruit ${r.bruit.toFixed(2)}`);
    console.log(`poids : séparation ${r.separation.toFixed(2)}, alignement ` +
      `${r.alignement.toFixed(2)}, cohésion ${r.cohesion.toFixed(2)}`);
    console.log("   pas  temps  ordre  voisins  groupes");
    const tous = total >= 10 ? Math.floor(total / 10) : 1;
    for (let p = 0; p <= total; p++) {
      if (p > 0) nuee.pas();
      if (p % tous === 0) {
        console.log(String(p).padStart(6) + " " +
          (p * DT).toFixed(1).padStart(6) + " " +
          nuee.ordre().toFixed(3).padStart(6) + " " +
          arrondi(nuee.voisinsMoyens(), 1).toFixed(1).padStart(8) + " " +
          String(nuee.groupes()).padStart(8));
      }
    }
  }
}
