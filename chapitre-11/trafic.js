// Une route en anneau : l'automate de Nagel et Schreckenberg (chapitre 11).
// Même calcul que trafic.py, opération par opération : les deux programmes
// affichent les mêmes nombres. La page anneau.html anime ce moteur.
//
// En console :  node trafic.js [cellules] [voitures] [pas] [réglage=valeur]
// Réglages : vmax, p, graine, tous, dessin (voir trafic.py).

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;

const REGLAGES = { vmax: 5, p: 0.3, graine: 1, tous: 100, dessin: 0 };

// Reste positif de a modulo m (le % de JavaScript garde le signe de a).
function modulo(a, m) {
  return ((a % m) + m) % m;
}

// Des voitures sur une route refermée en anneau, sans dépassement.
class Anneau {
  constructor(cellules, voitures, vmax = 5, p = 0.3, graine = 1) {
    this.L = cellules; this.vmax = vmax; this.p = p;
    this.hasard = new Generateur(graine);
    // voitures régulièrement espacées, à l'arrêt ; la voiture k + 1 roule
    // juste devant la voiture k
    this.x = [];
    for (let k = 0; k < voitures; k++) {
      this.x.push(Math.floor(k * cellules / voitures));
    }
    this.v = new Array(voitures).fill(0);
    this.n = 0;                                      // pas effectués
  }

  // Les quatre règles, appliquées à toutes les voitures à la fois.
  pas() {
    const N = this.x.length, L = this.L;
    for (let k = 0; k < N; k++) {
      const libre = modulo(this.x[(k + 1) % N] - this.x[k] - 1, L);
      let v = Math.min(this.v[k] + 1, this.vmax);   // 1. accélérer
      v = Math.min(v, libre);                        // 2. freiner
      if (this.hasard.aleatoire() < this.p) {        // 3. ralentir au hasard
        v = Math.max(v - 1, 0);
      }
      this.v[k] = v;
    }
    for (let k = 0; k < N; k++) {
      this.x[k] = (this.x[k] + this.v[k]) % L;       // 4. avancer
    }
    this.n += 1;
  }

  // Voitures qui passent devant un point donné, par pas.
  debit() {
    return this.v.reduce((s, v) => s + v, 0) / this.L;
  }

  // Vitesse moyenne, en cellules par pas.
  vitesse() {
    return this.v.reduce((s, v) => s + v, 0) / this.v.length;
  }

  // La route en texte : un point par cellule vide, la vitesse sinon.
  route() {
    const cases = new Array(this.L).fill(".");
    for (let k = 0; k < this.x.length; k++) {
      cases[this.x[k]] = String(this.v[k]);
    }
    return cases.join("");
  }

  // Freiner une voiture jusqu'à l'arrêt (la page : un clic sur la route).
  arreter(k) {
    this.v[k] = 0;
  }
}

// Arrondi au plus proche, identique en Python, JavaScript et C#.
function arrondi(x, decimales) {
  return Math.floor(x * 10 ** decimales + 0.5) / 10 ** decimales;
}

if (typeof module !== "undefined") {
  module.exports = { Anneau, arrondi, modulo };
  if (require.main === module) {
    const args = process.argv.slice(2);
    const nombres = args.filter((a) => !a.includes("="))
      .map((a) => parseInt(a, 10));
    const r = { ...REGLAGES };
    for (const a of args.filter((a) => a.includes("="))) {
      const [cle, valeur] = a.split("=");
      if (!(cle in r)) throw new Error("réglage inconnu : " + cle);
      r[cle] = cle === "p" ? parseFloat(valeur) : parseInt(valeur, 10);
    }
    const cellules = nombres.length > 0 ? nombres[0] : 1000;
    const voitures = nombres.length > 1 ? nombres[1] : 200;
    const total = nombres.length > 2 ? nombres[2] : 1000;
    const route = new Anneau(cellules, voitures, r.vmax, r.p, r.graine);
    if (r.dessin) {
      console.log(route.route());
      for (let i = 0; i < total; i++) {
        route.pas();
        console.log(route.route());
      }
    } else {
      console.log(`${voitures} voitures sur ${cellules} cellules (densité ` +
        `${arrondi(voitures / cellules, 3).toFixed(3)}), vmax ${r.vmax}, ` +
        `p ${r.p.toFixed(2)}, graine ${r.graine}`);
      console.log("   pas  vitesse (km/h)  débit (voitures/h)  arrêtées");
      for (let p = 0; p <= total; p++) {
        if (p > 0) route.pas();
        if (p % r.tous === 0) {
          console.log(String(p).padStart(6) + " " +
            arrondi(27 * route.vitesse(), 1).toFixed(1).padStart(15) + " " +
            arrondi(3600 * route.debit(), 0).toFixed(0).padStart(19) + " " +
            String(route.v.filter((v) => v === 0).length).padStart(9));
        }
      }
    }
  }
}
