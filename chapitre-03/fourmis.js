// Une colonie de fourmis sur un quadrillage (chapitre 3).
// Chaque fourmi ne voit que les trois cases devant elle et choisit au
// hasard, guidée par la phéromone. Les pistes ne sont écrites nulle part.
//
// En console :  node fourmis.js [graine] [pas]

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("./generateur.js").ParkMiller;

const LARGEUR = 120, HAUTEUR = 80;            // cases
const DX = [1, 1, 0, -1, -1, -1, 0, 1];       // 8 directions, dans l'ordre
const DY = [0, 1, 1, 1, 0, -1, -1, -1];
const K = 20, H = 2;                          // fonction de choix (double pont)
const DEVANT = [1, 2, 1];                     // gauche, tout droit, droite

class Colonie {
  constructor({ graine = 1, fourmis = 150, evaporation = 0.002,
                depot = 100, portee = 100, ecart = 0.25 } = {}) {
    this.gen = new Generateur(graine);
    this.evaporation = evaporation;   // part perdue à chaque pas
    this.depot = depot;               // marque laissée en quittant la source
    this.portee = portee;             // distance d'affaiblissement (cases)
    this.ecart = ecart;               // écarts d'une fourmi qui rentre
    this.nid = { x: 20, y: 40, r: 3 };
    this.sources = [{ x: 62, y: 16, r: 3, stock: 300 },
                    { x: 100, y: 64, r: 3, stock: 300 }];
    this.pheromone = new Float64Array(LARGEUR * HAUTEUR);
    this.fourmis = [];
    for (let i = 0; i < fourmis; i++) {
      this.fourmis.push({ x: this.nid.x, y: this.nid.y, porte: false,
                          dir: Math.floor(8 * this.gen.aleatoire()),
                          trajet: 0 });
    }
    this.n = 0;              // pas effectués
    this.livrees = 0;        // nourriture rapportée au nid
  }

  // Tire l'une des trois directions devant la fourmi, selon des poids.
  tirer(f, poids) {
    const total = poids[0] + poids[1] + poids[2];
    if (total === 0) return (f.dir + 4) % 8;      // bloquée : demi-tour
    let tirage = this.gen.aleatoire() * total;
    for (let i = 0; i < 2; i++) {
      if (tirage < poids[i]) return (f.dir + 7 + i) % 8;
      tirage -= poids[i];
    }
    return (f.dir + 1) % 8;
  }

  // Une fourmi qui cherche suit la phéromone (fonction de choix du double
  // pont). Une fourmi chargée rentre : le plus souvent, elle prend la case
  // qui la rapproche le plus du nid (une hypothèse du modèle).
  choisirDirection(f) {
    const poids = [0, 0, 0], distances = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const d = (f.dir + 7 + i) % 8;            // gauche, tout droit, droite
      const x = f.x + DX[d], y = f.y + DY[d];
      if (x < 0 || x >= LARGEUR || y < 0 || y >= HAUTEUR) continue;
      const s = K + this.pheromone[y * LARGEUR + x];
      poids[i] = f.porte ? DEVANT[i] : DEVANT[i] * Math.pow(s, H);
      distances[i] = (x - this.nid.x) ** 2 + (y - this.nid.y) ** 2;
    }
    if (f.porte && this.gen.aleatoire() >= this.ecart) {
      let meilleur = -1;
      for (let i = 0; i < 3; i++) {
        if (poids[i] > 0 && (meilleur < 0 ||
                             distances[i] < distances[meilleur])) {
          meilleur = i;
        }
      }
      if (meilleur >= 0) return (f.dir + 7 + meilleur) % 8;
    }
    return this.tirer(f, poids);
  }

  pas() {
    for (const f of this.fourmis) {
      f.dir = this.choisirDirection(f);
      const x = f.x + DX[f.dir], y = f.y + DY[f.dir];
      if (x < 0 || x >= LARGEUR || y < 0 || y >= HAUTEUR) continue;
      f.x = x; f.y = y; f.trajet++;
      if (f.porte) {          // marque d'autant plus forte que la source
        this.pheromone[y * LARGEUR + x] +=      // est proche
          this.depot * Math.exp(-f.trajet / this.portee);
      }
      this.arriver(f);
    }
    const garde = 1 - this.evaporation;
    for (let i = 0; i < this.pheromone.length; i++) {
      this.pheromone[i] *= garde;
    }
    this.n++;
  }

  arriver(f) {
    if (f.porte && dansDisque(f, this.nid)) {
      f.porte = false; this.livrees++;
      f.dir = (f.dir + 4) % 8; f.trajet = 0;
      return;
    }
    if (!f.porte) {
      for (const s of this.sources) {
        if (s.stock > 0 && dansDisque(f, s)) {
          f.porte = true; s.stock--;
          f.dir = (f.dir + 4) % 8; f.trajet = 0;
          return;
        }
      }
    }
  }
}

function dansDisque(f, c) {
  const dx = f.x - c.x, dy = f.y - c.y;
  return dx * dx + dy * dy <= c.r * c.r;
}

if (typeof module !== "undefined") {
  module.exports = { Colonie, LARGEUR, HAUTEUR, K, H };
  if (require.main === module) {
    const graine = process.argv[2] ? parseInt(process.argv[2], 10) : 1;
    const total = process.argv[3] ? parseInt(process.argv[3], 10) : 6000;
    const c = new Colonie({ graine });
    console.log(`Colonie de ${c.fourmis.length} fourmis, graine ${graine}`);
    console.log("   pas   rapportées   stock A   stock B");
    while (c.n < total) {
      c.pas();
      if (c.n % 500 === 0) {
        console.log(String(c.n).padStart(6) +
                    String(c.livrees).padStart(13) +
                    String(c.sources[0].stock).padStart(10) +
                    String(c.sources[1].stock).padStart(10));
      }
    }
  }
}
