// Un petit monde intégré (chapitre 12) : relief, météo, eau, herbe,
// lapins et renards. Même calcul que monde.py, opération par opération :
// les deux programmes affichent les mêmes nombres. La page monde.html
// anime ce moteur.
//
// En console :  node monde.js [jours] [réglage=valeur ...]
// Réglages : niveaux, relief, graine, lapins, renards, sous_pas, pluie,
// tous (voir monde.py).

const Generateur = typeof ParkMiller !== "undefined"
  ? ParkMiller : require("../chapitre-03/generateur.js").ParkMiller;

const REGLAGES = { niveaux: 6, relief: 1, graine: 1, lapins: 800,
  renards: 80, sous_pas: 4, pluie: 12.0, tous: 100 };
const P_PLUIE = 0.25;       // un jour sur quatre, il pleut
const RUISSELLEMENT = 2.0;  // part de son eau envoyée en aval, par jour
const EVAPORATION = 0.02;   // part de son eau perdue, par jour
const CROISSANCE = 0.1;     // pousse de l'herbe, par jour, sol humide
const EAU_UTILE = 3.0;      // mm au-delà desquels l'herbe pousse au mieux
const SOIF = 20.0;          // mm bus pour une case d'herbe entière
const LAC = 300.0;          // mm au-delà desquels la case est un lac

// graine_troncon du chapitre 3 : 16807 puissance i * longueur, modulo
// 2^31 - 1, en entiers BigInt (les produits dépassent 2^53).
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

// Relief par l'algorithme diamant-carré (terrain.py, chapitre 7), avec
// H = 1 : l'amplitude du hasard est divisée par 2 à chaque niveau.
function diamantCarre(niveaux, graine) {
  const n = 2 ** niveaux;
  const gen = new Generateur(graineTroncon(graine));
  const hasard = (amplitude) => amplitude * (2 * gen.aleatoire() - 1);
  const h = [];
  for (let i = 0; i <= n; i++) h.push(new Array(n + 1).fill(0));
  for (const i of [0, n]) {                     // les quatre coins
    for (const j of [0, n]) h[i][j] = hasard(1.0);
  }
  let amplitude = 1.0, pas = n;
  while (pas > 1) {
    const moitie = pas / 2;
    amplitude *= 0.5;
    for (let i = moitie; i < n; i += pas) {     // étape « diamant »
      for (let j = moitie; j < n; j += pas) {
        const coins = h[i - moitie][j - moitie] + h[i - moitie][j + moitie]
          + h[i + moitie][j - moitie] + h[i + moitie][j + moitie];
        h[i][j] = coins / 4 + hasard(amplitude);
      }
    }
    for (let i = 0; i <= n; i += moitie) {      // étape « carré »
      const debut = i % pas === 0 ? moitie : 0;
      for (let j = debut; j <= n; j += pas) {
        let somme = 0.0, nombre = 0;
        for (const [di, dj] of [[-moitie, 0], [moitie, 0], [0, -moitie],
          [0, moitie]]) {
          if (i + di >= 0 && i + di <= n && j + dj >= 0 && j + dj <= n) {
            somme += h[i + di][j + dj];
            nombre += 1;
          }
        }
        h[i][j] = somme / nombre + hasard(amplitude);
      }
    }
    pas = moitie;
  }
  return h;
}

class Animal {
  constructor(x, y, energie) {
    this.x = x; this.y = y; this.energie = energie;
  }
}

// L'état partagé : relief, eau, herbe, animaux, hasard, bilans.
class Monde {
  constructor(niveaux = 6, relief = 1, graine = 1, lapins = 800,
    renards = 80) {
    const h = diamantCarre(niveaux, relief);
    const n = h.length;
    this.n = n;
    let bas = Infinity, haut = -Infinity;
    for (const ligne of h) {
      for (const v of ligne) {
        if (v < bas) bas = v;
        if (v > haut) haut = v;
      }
    }
    this.z = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) this.z.push((h[i][j] - bas) / (haut - bas));
    }
    this.aval = [];
    for (let k = 0; k < n * n; k++) this.aval.push(this.plusBasVoisin(k));
    this.eau = new Array(n * n).fill(0.0);
    this.herbe = new Array(n * n).fill(0.5);
    this.hasard = new Generateur(graineTroncon(graine));
    this.lapins = [];
    for (let k = 0; k < lapins; k++) this.lapins.push(this.naitre(5, 10));
    this.renards = [];
    for (let k = 0; k < renards; k++) this.renards.push(this.naitre(10, 20));
    this.jour = 0;
    this.pluie = 0.0; this.evaporee = 0.0; this.bue = 0.0;
  }

  // Un animal sur une case au hasard, avec une énergie au hasard.
  naitre(minimum, etendue) {
    const n = this.n;
    const x = Math.floor(this.hasard.aleatoire() * n);
    const y = Math.floor(this.hasard.aleatoire() * n);
    return new Animal(x, y, minimum + etendue * this.hasard.aleatoire());
  }

  // La case voisine la plus basse, si elle est plus basse que k ; sinon -1.
  plusBasVoisin(k) {
    const n = this.n, i = Math.floor(k / n), j = k % n;
    let meilleur = -1;
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (i + di >= 0 && i + di < n && j + dj >= 0 && j + dj < n) {
        const v = (i + di) * n + j + dj;
        if (this.z[v] < (meilleur < 0 ? this.z[k] : this.z[meilleur])) {
          meilleur = v;
        }
      }
    }
    return meilleur;
  }
}

class Meteo {
  constructor(pluie = 12.0) {
    this.nom = "météo"; this.sousPas = 1; this.pluie = pluie;
  }

  avancer(monde, dt) {
    if (monde.hasard.aleatoire() < P_PLUIE) {
      const eau = monde.eau;
      for (let k = 0; k < eau.length; k++) eau[k] += this.pluie;
      monde.pluie += this.pluie * eau.length;
    }
  }
}

class Eau {
  constructor(sousPas = 4) {
    this.nom = "eau"; this.sousPas = sousPas;
  }

  // Ruissellement et évaporation, à partir de l'état du début du pas.
  avancer(monde, dt) {
    const eau = monde.eau, aval = monde.aval;
    const nouvelle = eau.slice();
    let evaporee = 0.0;
    for (let k = 0; k < eau.length; k++) {
      const perte = EVAPORATION * dt * eau[k];
      nouvelle[k] -= perte;
      evaporee += perte;
      if (aval[k] >= 0) {
        const depart = RUISSELLEMENT * dt * eau[k];
        nouvelle[k] -= depart;
        nouvelle[aval[k]] += depart;
      }
    }
    monde.eau = nouvelle;
    monde.evaporee += evaporee;
  }
}

class Herbe {
  constructor() {
    this.nom = "herbe"; this.sousPas = 1;
  }

  avancer(monde, dt) {
    const eau = monde.eau, herbe = monde.herbe;
    let bue = 0.0;
    for (let k = 0; k < herbe.length; k++) {
      if (eau[k] > LAC) {                         // noyée
        herbe[k] = 0.0;
        continue;
      }
      const humidite = eau[k] < EAU_UTILE ? eau[k] / EAU_UTILE : 1.0;
      const pousse = CROISSANCE * dt * (1.0 - herbe[k]) * humidite;
      herbe[k] += pousse;
      eau[k] -= SOIF * pousse;
      bue += SOIF * pousse;
    }
    monde.bue += bue;
  }
}

const DX = [0, -1, 1, 0, 0], DY = [0, 0, 0, -1, 1];

// Un pas au hasard, sauf hors du monde ou dans un lac.
function errer(monde, animal) {
  const d = Math.floor(monde.hasard.aleatoire() * 5);
  const x = animal.x + DX[d], y = animal.y + DY[d], n = monde.n;
  if (x >= 0 && x < n && y >= 0 && y < n && monde.eau[x * n + y] <= LAC) {
    animal.x = x; animal.y = y;
  }
}

// Un animal vivant a un petit avec la probabilité donnée.
function naissance(monde, animal, nes, probabilite) {
  if (animal.energie > 0 && monde.hasard.aleatoire() < probabilite) {
    animal.energie /= 2;
    nes.push(new Animal(animal.x, animal.y, animal.energie));
  }
}

class Lapins {
  constructor() {
    this.nom = "lapins"; this.sousPas = 1;
    this.ration = 0.3; this.gain = 10.0; this.naissance = 0.04;
  }

  avancer(monde, dt) {
    const herbe = monde.herbe, n = monde.n, nes = [];
    for (const lapin of monde.lapins) {
      errer(monde, lapin);
      const k = lapin.x * n + lapin.y;
      const mange = herbe[k] < this.ration ? herbe[k] : this.ration;
      herbe[k] -= mange;
      lapin.energie += this.gain * mange - dt;
      naissance(monde, lapin, nes, this.naissance * dt);
    }
    monde.lapins = monde.lapins.filter((a) => a.energie > 0).concat(nes);
  }
}

class Renards {
  constructor() {
    this.nom = "renards"; this.sousPas = 1;
    this.gain = 12.0; this.naissance = 0.03;
  }

  avancer(monde, dt) {
    const n = monde.n, proies = new Map(), nes = [];
    for (const lapin of monde.lapins) {        // les lapins de chaque case
      const k = lapin.x * n + lapin.y;
      if (!proies.has(k)) proies.set(k, []);
      proies.get(k).push(lapin);
    }
    for (const renard of monde.renards) {
      errer(monde, renard);
      renard.energie -= dt;
      const ici = proies.get(renard.x * n + renard.y);
      if (ici && ici.length > 0) {
        ici.pop().energie = 0.0;               // un lapin mangé
        renard.energie += this.gain;
      }
      naissance(monde, renard, nes, this.naissance * dt);
    }
    monde.renards = monde.renards.filter((a) => a.energie > 0).concat(nes);
    monde.lapins = monde.lapins.filter((a) => a.energie > 0);
  }
}

// Les modules, dans l'ordre où ils avancent chaque jour.
function modules(r) {
  return [new Meteo(r.pluie), new Eau(r.sous_pas), new Herbe(),
    new Lapins(), new Renards()];
}

// Un jour : chaque module avance, en autant de sous-pas qu'il veut.
function journee(monde, liste) {
  for (const module of liste) {
    const dt = 1.0 / module.sousPas;
    for (let s = 0; s < module.sousPas; s++) module.avancer(monde, dt);
  }
  monde.jour += 1;
}

// Somme dans l'ordre, terme après terme (comme somme() de monde.py).
function somme(valeurs) {
  let total = 0.0;
  for (const v of valeurs) total += v;
  return total;
}

// [eau moyenne en mm, herbe moyenne en %, lapins, renards]
function bilan(monde) {
  const cases = monde.eau.length;
  return [somme(monde.eau) / cases, 100 * somme(monde.herbe) / cases,
    monde.lapins.length, monde.renards.length];
}

// Arrondi à d décimales, identique en Python (int tronque vers zéro).
function arrondi(x, d) {
  const puissance = 10 ** d;
  return Math.trunc(x * puissance + 0.5) / puissance;
}

function lireArguments(args) {
  const r = Object.assign({}, REGLAGES);
  let jours = 1000;
  for (const a of args) {
    if (a.includes("=")) {
      const [cle, valeur] = a.split("=");
      if (!(cle in r)) throw new Error(`réglage inconnu : ${cle}`);
      r[cle] = cle === "pluie" ? parseFloat(valeur) : parseInt(valeur, 10);
    } else {
      jours = parseInt(a, 10);
    }
  }
  return [jours, r];
}

if (typeof module !== "undefined") {
  module.exports = { Monde, Meteo, Eau, Herbe, Lapins, Renards, modules,
    journee, bilan, somme, arrondi, diamantCarre, graineTroncon, REGLAGES,
    RUISSELLEMENT, EVAPORATION, LAC };
  if (require.main === module) {
    const [jours, r] = lireArguments(process.argv.slice(2));
    const monde = new Monde(r.niveaux, r.relief, r.graine, r.lapins,
      r.renards);
    const liste = modules(r);
    console.log(`monde de ${monde.n} x ${monde.n} cases, relief ` +
      `${r.relief}, graine ${r.graine}, eau en ${r.sous_pas} sous-pas ` +
      "par jour");
    console.log(" jour  eau (mm)  herbe (%)  lapins  renards");
    for (let jour = 0; jour <= jours; jour++) {
      if (jour % r.tous === 0 || jour === jours) {
        const [e, h, la, re] = bilan(monde);
        console.log(String(jour).padStart(5) + " " +
          arrondi(e, 1).toFixed(1).padStart(9) + " " +
          arrondi(h, 1).toFixed(1).padStart(10) + " " +
          String(la).padStart(7) + " " + String(re).padStart(8));
      }
      if (jour < jours) {
        journee(monde, liste);
        if (Math.min(...monde.eau) < 0) {
          const part = (RUISSELLEMENT + EVAPORATION) / r.sous_pas;
          console.log(`jour ${monde.jour} : de l'eau négative !`);
          console.log("En un sous-pas, une case perd " +
            `${arrondi(part, 3).toFixed(3)} fois son eau ; il faudrait ` +
            "moins de 1.");
          break;
        }
      }
    }
    const total = monde.evaporee + monde.bue + somme(monde.eau);
    console.log(`eau tombée : ${arrondi(monde.pluie, 3).toFixed(3)} ` +
      `mm-cases ; évaporée + bue + restante : ${arrondi(total, 3)
        .toFixed(3)}`);
  }
}
