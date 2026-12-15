// Balle qui rebondit dans une boîte, sans air : moteur de simulation.
//
// Ce fichier sert deux fois :
//  - dans le navigateur, chargé par rebonds.html (animation) ;
//  - en console :  node rebonds.js [méthode] [dt] [e]
//    avec le même affichage que rebonds.py.
"use strict";

const G = 9.81;          // pesanteur (m/s^2)
const LARGEUR = 8.0;     // largeur de la boîte (m)
const H0 = 10.0;         // hauteur du lâcher (m)
const VX0 = 3.0;         // vitesse horizontale initiale (m/s)
const V_REPOS = 1e-3;    // vitesse de rebond sous laquelle la balle se pose

// JavaScript ne permet pas de redéfinir + et * : les opérations sur les
// vecteurs sont des méthodes, qui renvoient chacune un nouveau vecteur.
class Vecteur {
    constructor(x, y) { this.x = x; this.y = y; }
    plus(w) { return new Vecteur(this.x + w.x, this.y + w.y); }
    moins(w) { return new Vecteur(this.x - w.x, this.y - w.y); }
    fois(k) { return new Vecteur(this.x * k, this.y * k); }
    norme() { return Math.sqrt(this.x * this.x + this.y * this.y); }
}

// Trois façons d'avancer d'un pas ; chacune renvoie [p, v] au pas suivant.
function eulerExplicite(p, v, acceleration, dt) {
    const a = acceleration(p, v);
    return [p.plus(v.fois(dt)), v.plus(a.fois(dt))];
}

function eulerSemiImplicite(p, v, acceleration, dt) {
    const a = acceleration(p, v);
    const vSuivante = v.plus(a.fois(dt));         // d'abord la vitesse
    return [p.plus(vSuivante.fois(dt)), vSuivante];
}

function verletVitesse(p, v, acceleration, dt) {
    const a = acceleration(p, v);
    const pSuivante = p.plus(v.fois(dt)).plus(a.fois(dt * dt / 2));
    const aFin = acceleration(pSuivante, v.plus(a.fois(dt)));
    return [pSuivante, v.plus(a.plus(aFin).fois(dt / 2))];
}

const METHODES = { euler: eulerExplicite, semi: eulerSemiImplicite,
                   verlet: verletVitesse };

const pesanteur = (p, v) => new Vecteur(0.0, -G);

// Réfléchit sur le mur franchi une abscisse sortie de la boîte.
function murs(x, vx, e) {
    if (x < 0.0) return [-e * x, -e * vx];
    if (x > LARGEUR) return [LARGEUR - e * (x - LARGEUR), -e * vx];
    return [x, vx];
}

// Ramène dans la boîte une balle qui en est sortie pendant le pas.
function rebondir(p, v, e) {
    const [x, vx] = murs(p.x, v.x, e);
    let y = p.y, vy = v.y;
    if (y < 0.0) { y = -e * y; vy = -e * vy; }    // sous le sol
    return [new Vecteur(x, y), new Vecteur(vx, vy)];
}

// Version fautive, pour l'expérience : la vitesse est inversée, mais la
// balle n'est pas replacée au-dessus du sol.
function rebondirSansCorrection(p, v, e) {
    const [x, vx] = murs(p.x, v.x, e);
    const vy = p.y < 0.0 ? -e * v.y : v.y;
    return [new Vecteur(x, p.y), new Vecteur(vx, vy)];
}

// Pas de Verlet qui s'arrête à l'instant exact de chaque choc avec le sol.
function pasChocExact(p, v, dt, e) {
    let reste = dt, y = p.y, vy = v.y;
    while (y + vy * reste - G * reste * reste / 2 < 0.0) {
        const tau = (vy + Math.sqrt(vy * vy + 2 * G * y)) / G;
        vy = -e * (vy - G * tau);                 // juste après le choc
        y = 0.0;
        reste = reste - tau;
        if (vy < V_REPOS) { vy = 0.0; reste = 0.0; }   // posée au sol
    }
    const yFin = y + vy * reste - G * reste * reste / 2;
    const [x, vx] = murs(p.x + v.x * dt, v.x, e);
    return [new Vecteur(x, yFin), new Vecteur(vx, vy - G * reste)];
}

// Un pas de simulation : mouvement, puis rebonds éventuels.
function avancer(methode, p, v, dt, e, corriger = true) {
    if (methode === "exact") return pasChocExact(p, v, dt, e);
    [p, v] = METHODES[methode](p, v, pesanteur, dt);
    if (corriger) return rebondir(p, v, e);
    return rebondirSansCorrection(p, v, e);
}

// Hauteurs maximales atteintes après chacun des premiers rebonds.
function sommets(methode, dt, e, nombre = 10, dureeMax = 200.0) {
    let p = new Vecteur(1.0, H0), v = new Vecteur(VX0, 0.0);
    const hauteurs = [];
    let n = 0;
    while (hauteurs.length < nombre && n * dt < dureeMax) {
        const yAvant = p.y, vyAvant = v.y;
        [p, v] = avancer(methode, p, v, dt, e);
        n = n + 1;
        if (vyAvant > 0.0 && v.y <= 0.0) {        // sommet franchi
            hauteurs.push(Math.max(yAvant, p.y));
        }
    }
    return hauteurs;
}

// Exécution en console (Node.js) : même affichage que rebonds.py.
if (typeof module !== "undefined" && require.main === module) {
    const defauts = ["exact", "0.01", "1"];       // arguments absents
    const args = process.argv.slice(2)
        .concat(defauts.slice(process.argv.length - 2));
    const methode = args[0], dt = Number(args[1]), e = Number(args[2]);
    console.log(`Méthode ${args[0]}, dt = ${args[1]} s, e = ${args[2]}`);
    console.log("rebond   sommet simulé (m)   sommet exact (m)");
    let exact = H0;
    sommets(methode, dt, e).forEach((h, i) => {
        exact = exact * e * e;                    // e^2 à chaque rebond
        console.log(`${String(i + 1).padStart(6)} ` +
                    `${h.toFixed(4).padStart(19)} ` +
                    `${exact.toFixed(4).padStart(18)}`);
    });
}

if (typeof module !== "undefined") {
    module.exports = { G, LARGEUR, H0, VX0, Vecteur, METHODES, pesanteur,
                       murs, rebondir, rebondirSansCorrection, pasChocExact,
                       avancer, sommets };
}
