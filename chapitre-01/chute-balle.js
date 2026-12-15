// Chute libre d'une balle, simulée pas à pas (méthode d'Euler).
// Ce fichier sert deux fois :
//  - dans le navigateur, chargé par chute-balle.html (animation) ;
//  - en console :  node chute-balle.js          (pas de 0,01 s)
//                  node chute-balle.js 0.1      (autre pas, en s)
"use strict";

const G = 9.81;     // accélération de la pesanteur (m/s^2)
const H0 = 100.0;   // hauteur initiale (m)
const V0 = 0.0;     // vitesse initiale (m/s), positive vers le haut

// Liste des états {t, y, v} jusqu'au premier passage sous le sol.
// frein = g / vlim^2 ajoute la traînée de l'air (0 : pas d'air).
function simuler(h0, v0, g, dt, frein = 0) {
    let y = h0, v = v0, n = 0;
    const etats = [{ t: 0, y: y, v: v }];
    while (y > 0) {
        const a = -g - frein * v * Math.abs(v);
        y = y + v * dt;        // la position avance avec l'ancienne vitesse
        v = v + a * dt;        // puis la vitesse, avec l'accélération
        n = n + 1;
        etats.push({ t: n * dt, y: y, v: v });
    }
    return etats;
}

function positionExacte(t, h0, v0, g) {
    return h0 + v0 * t - 0.5 * g * t * t;
}

// Instant où y s'annule, interpolé entre les deux derniers états.
function instantImpact(etats) {
    const e1 = etats[etats.length - 2], e2 = etats[etats.length - 1];
    return e1.t + (e2.t - e1.t) * e1.y / (e1.y - e2.y);
}

// Exécution en console (Node.js) : même affichage que la version Python.
if (typeof module !== "undefined" && require.main === module) {
    const dt = process.argv.length > 2 ? Number(process.argv[2]) : 0.01;
    const etats = simuler(H0, V0, G, dt);
    const tousLes = Math.max(1, Math.floor(0.5 / dt + 0.5));
    const f = (x, largeur, decimales) => x.toFixed(decimales).padStart(largeur);
    console.log("  t (s)     y (m)   v (m/s)   y exact (m)");
    for (let n = 0; n < etats.length; n += tousLes) {
        const { t, y, v } = etats[n];
        console.log(`${f(t, 7, 2)} ${f(y, 9, 4)} ${f(v, 9, 4)} ` +
                    `${f(positionExacte(t, H0, V0, G), 13, 4)}`);
    }
    console.log(`Impact simulé : t = ${instantImpact(etats).toFixed(6)} s`);
    console.log(`Impact exact  : t = ${Math.sqrt(2 * H0 / G).toFixed(6)} s`);
}

if (typeof module !== "undefined") {
    module.exports = { simuler, positionExacte, instantImpact };
}
