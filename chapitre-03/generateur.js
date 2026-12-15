// Générateur « standard minimal » de Park et Miller (1988), chapitre 3.
// Mêmes tirages que generateurs.py : les produits A * x restent inférieurs
// à 2^53, donc exacts en nombres flottants.
//
// En console :  node generateur.js [graine] [nombre]

const M = 2147483647;     // 2^31 - 1, un nombre premier
const A = 16807;          // 7^5

class ParkMiller {
  constructor(graine = 1) {
    this.x = graine % M;
    if (this.x === 0) this.x = 1;     // 0 est un point fixe : on l'évite
  }

  entier() {
    this.x = (A * this.x) % M;
    return this.x;
  }

  aleatoire() {
    return this.entier() / M;          // un réel de ]0 ; 1[
  }
}

if (typeof module !== "undefined") {
  module.exports = { ParkMiller, M, A };
  if (require.main === module) {
    const graine = process.argv[2] ? parseInt(process.argv[2], 10) : 42;
    const nombre = process.argv[3] ? parseInt(process.argv[3], 10) : 8;
    const gen = new ParkMiller(graine);
    console.log(`Park et Miller, graine ${graine}`);
    for (let n = 1; n <= nombre; n++) {
      const x = gen.entier();
      console.log(String(n).padStart(4) + " " + String(x).padStart(12) +
                  " " + (x / M).toFixed(10).padStart(14));
    }
  }
}
