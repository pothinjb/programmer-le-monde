// Le système solaire à N corps (chapitre 9).
// Même calcul que systeme.py, opération par opération : les deux programmes
// affichent les mêmes nombres. La page systeme.html anime ce moteur.
//
// En console :  node gravitation.js [scénario] [pas] [durée] [réglage=valeur]

// Masses : produits GM du JPL (éphémérides DE440), en km^3/s^2.
const GM_SOLEIL = 132712440041.279419;
const UA = 149597870.7;                  // unité astronomique, en km
const JOUR = 86400.0;                    // en secondes
const G_SOLAIRE = GM_SOLEIL * (JOUR * JOUR) / (UA * UA * UA);

// Nom, GM (km^3/s^2), demi-grand axe (ua), excentricité, longitude du
// périhélie (degrés). La « Terre » est le couple Terre-Lune.
const PLANETES = [
  ["Mercure", 22031.868551, 0.38709927, 0.20563593, 77.45779628],
  ["Vénus", 324858.592, 0.72333566, 0.00677672, 131.60246718],
  ["Terre", 403503.235625, 1.00000261, 0.01671123, 102.93768193],
  ["Mars", 42828.375816, 1.52371034, 0.09339410, -23.94362959],
  ["Jupiter", 126712764.1, 5.20288700, 0.04838624, 14.72847983],
  ["Saturne", 37940584.8418, 9.53667594, 0.05386179, 92.59887831],
  ["Uranus", 5794556.4, 19.18916464, 0.04725744, 170.95427630],
  ["Neptune", 6836527.10058, 30.06992276, 0.00859048, 44.96476227],
];

class Corps {
  constructor(nom, masse, x, y, vx, vy) {
    this.nom = nom; this.masse = masse;
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.ax = 0.0; this.ay = 0.0;
  }
}

class Systeme {
  constructor(corps, g = G_SOLAIRE, adoucissement = 0.0) {
    this.corps = corps;
    this.g = g;
    this.eps2 = adoucissement * adoucissement;
    this.n = 0;                          // nombre de pas effectués
    this.centrer();
    this.accelerations();
  }

  // Quantité de mouvement totale nulle : le centre de masse reste immobile.
  centrer() {
    let m = 0.0, px = 0.0, py = 0.0;
    for (const c of this.corps) {
      m += c.masse;
      px += c.masse * c.vx;
      py += c.masse * c.vy;
    }
    for (const c of this.corps) {
      c.vx -= px / m;
      c.vy -= py / m;
    }
  }

  accelerations() {
    const corps = this.corps;
    for (const c of corps) { c.ax = 0.0; c.ay = 0.0; }
    for (let i = 0; i < corps.length; i++) {
      const a = corps[i];
      for (let j = i + 1; j < corps.length; j++) {   // chaque paire une fois
        const b = corps[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy + this.eps2;
        const f = this.g / (d2 * Math.sqrt(d2));
        a.ax += f * b.masse * dx;        // a est attiré vers b,
        a.ay += f * b.masse * dy;
        b.ax -= f * a.masse * dx;        // et b vers a (troisième loi)
        b.ay -= f * a.masse * dy;
      }
    }
  }

  // Un pas de Verlet : demi-pas de vitesse, pas de position, second
  // demi-pas avec les nouvelles accélérations.
  pas(dt) {
    for (const c of this.corps) {
      c.vx += c.ax * (dt / 2);
      c.vy += c.ay * (dt / 2);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    this.accelerations();
    for (const c of this.corps) {
      c.vx += c.ax * (dt / 2);
      c.vy += c.ay * (dt / 2);
    }
    this.n++;
  }

  // Un pas d'Euler explicite, pour comparer.
  pasEuler(dt) {
    for (const c of this.corps) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx += c.ax * dt;
      c.vy += c.ay * dt;
    }
    this.accelerations();
    this.n++;
  }

  energie() {
    const corps = this.corps;
    let e = 0.0;
    for (let i = 0; i < corps.length; i++) {
      const a = corps[i];
      e += a.masse * (a.vx * a.vx + a.vy * a.vy) / 2;
      for (let j = i + 1; j < corps.length; j++) {
        const b = corps[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy + this.eps2);
        e -= this.g * a.masse * b.masse / d;
      }
    }
    return e;
  }
}

// Une planète à son périhélie, autour d'un Soleil de masse 1 à l'origine.
function planete(nom, masse, a, e, longitude) {
  const w = longitude * (Math.PI / 180);
  const rp = a * (1 - e);                // distance au périhélie
  const vp = Math.sqrt(G_SOLAIRE * (1 + masse) * (1 + e) / rp);
  const c = Math.cos(w), s = Math.sin(w);
  return new Corps(nom, masse, rp * c, rp * s, -vp * s, vp * c);
}

function systemeSolaire(combien, jupiter = 1.0, adoucissement = 0.0) {
  const corps = [new Corps("Soleil", 1.0, 0.0, 0.0, 0.0, 0.0)];
  for (const [nom, gm, a, e, longitude] of PLANETES.slice(0, combien)) {
    let masse = gm / GM_SOLEIL;          // en masses solaires
    if (nom === "Jupiter") masse *= jupiter;
    corps.push(planete(nom, masse, a, e, longitude));
  }
  return new Systeme(corps, G_SOLAIRE, adoucissement);
}

// Trois masses égales sur l'orbite en huit (G = 1), conditions initiales
// de Chenciner et Montgomery (2000).
function huit() {
  const x = 0.97000436, y = -0.24308753;
  const vx = -0.93240737, vy = -0.86473146;   // vitesse du corps central
  return new Systeme([
    new Corps("A", 1.0, x, y, -vx / 2, -vy / 2),
    new Corps("B", 1.0, -x, -y, -vx / 2, -vy / 2),
    new Corps("C", 1.0, 0.0, 0.0, vx, vy)], 1.0);
}

// Distances extrêmes au Soleil et passages d'une planète par sa direction
// de départ (une orbite complète), sans trigonométrie.
class Suivi {
  constructor(soleil, p) {
    this.soleil = soleil; this.p = p;
    this.ux = p.x - soleil.x; this.uy = p.y - soleil.y;
    this.rmin = this.rmax = Math.sqrt(this.ux ** 2 + this.uy ** 2);
    this.croix = 0.0;
    this.passages = [];
  }

  observer(t, dt) {
    const rx = this.p.x - this.soleil.x, ry = this.p.y - this.soleil.y;
    const r = Math.sqrt(rx * rx + ry * ry);
    this.rmin = Math.min(this.rmin, r);
    this.rmax = Math.max(this.rmax, r);
    const croix = this.ux * ry - this.uy * rx;
    if (this.croix < 0.0 && 0.0 <= croix && this.ux * rx + this.uy * ry > 0) {
      this.passages.push(t - dt * croix / (croix - this.croix));
    }
    this.croix = croix;
  }
}

function creer(scenario, reglages = {}) {
  const eps = reglages.adoucissement ?? 0.0;
  if (scenario === "huit") return huit();
  return systemeSolaire(scenario === "interne" ? 4 : 8,
                        reglages.jupiter ?? 1.0, eps);
}

function simuler(scenario = "interne", dt = 0.5, duree = 1000.0,
                 reglages = {}) {
  const s = creer(scenario, reglages);
  const euler = reglages.methode === "euler";
  const suivis = s.corps.slice(1).map((p) => new Suivi(s.corps[0], p));
  const e0 = s.energie();
  let de = 0.0;
  const pas = Math.floor(duree / dt + 0.5);
  dt = duree / pas;                      // pour finir juste au bout
  for (let n = 1; n <= pas; n++) {
    if (euler) s.pasEuler(dt); else s.pas(dt);
    for (const suivi of suivis) suivi.observer(n * dt, dt);
    de = Math.max(de, Math.abs(s.energie() / e0 - 1));
  }
  return { s, suivis, de, pas };
}

// Notation scientifique, la même dans les trois langages.
function ecrire(x, chiffres = 1) {
  if (x === 0) return "0";
  let exposant = Math.floor(Math.log10(x));
  let mantisse = x / 10 ** exposant;
  if (mantisse >= 9.95) { mantisse /= 10; exposant += 1; }
  return `${mantisse.toFixed(chiffres)}e${exposant}`;
}

// Troisième loi de Kepler : T = 2 pi racine(a^3 / G(M + m)).
function periodeKepler(a, masse) {
  return 2 * Math.PI * Math.sqrt(a * a * a / (G_SOLAIRE * (1 + masse)));
}

function rapport(scenario = "interne", pasTexte = "0.1",
                 dureeTexte = "1000", reglages = {}) {
  const dt = parseFloat(pasTexte), duree = parseFloat(dureeTexte);
  const { s, suivis, de, pas } = simuler(scenario, dt, duree, reglages);
  const methode = reglages.methode ?? "verlet";
  const lignes = [`scénario ${scenario}, pas de ${pasTexte}, durée `
    + `${dureeTexte} (${pas} pas), méthode ${methode}`];
  const f = (x, l, d) => x.toFixed(d).padStart(l);
  if (scenario === "huit") {
    const x0 = 0.97000436, y0 = -0.24308753;
    const a = s.corps[0];
    const ecart = Math.sqrt((a.x - x0) ** 2 + (a.y - y0) ** 2);
    lignes.push(`corps A au départ : (${x0.toFixed(6)}, ${y0.toFixed(6)})`);
    lignes.push(`corps A à la fin  : (${a.x.toFixed(6)}, ${a.y.toFixed(6)}),`
      + ` écart ${ecrire(ecart)}`);
  } else {
    lignes.push("planète     r min   a(1-e)    r max   a(1+e)"
      + "  période (j)  Kepler (j)");
    suivis.forEach((suivi, i) => {
      const [nom, , a, e] = PLANETES[i];
      let periode = "-".padStart(10);
      if (suivi.passages.length > 0) {
        const t = suivi.passages[suivi.passages.length - 1]
          / suivi.passages.length;
        periode = f(t, 10, 2);
      }
      const kepler = periodeKepler(a, suivi.p.masse);
      lignes.push(`${nom.padEnd(9)} ${f(suivi.rmin, 7, 4)} `
        + `${f(a * (1 - e), 8, 4)} ${f(suivi.rmax, 8, 4)} `
        + `${f(a * (1 + e), 8, 4)}   ${periode} ${f(kepler, 11, 2)}`);
    });
  }
  lignes.push(`écart relatif maximal d'énergie : ${ecrire(de)}`);
  return lignes.join("\n");
}

if (typeof module !== "undefined") {
  module.exports = { Corps, Systeme, PLANETES, G_SOLAIRE, GM_SOLEIL,
    planete, systemeSolaire, huit, creer, Suivi, simuler, ecrire, rapport };
  if (require.main === module) {
    const args = process.argv.slice(2).filter((a) => !a.includes("="));
    const reglages = {};
    for (const a of process.argv.slice(2)) {
      if (!a.includes("=")) continue;
      const [cle, valeur] = a.split("=");
      reglages[cle] = cle === "methode" ? valeur : parseFloat(valeur);
    }
    const scenario = args[0] ?? "interne";
    const defauts = { interne: ["0.1", "1000"], complet: ["0.5", "61000"],
      huit: ["0.001", "6.32591398"] }[scenario];
    console.log(rapport(scenario, args[1] ?? defauts[0],
      args[2] ?? defauts[1], reglages));
  }
}
