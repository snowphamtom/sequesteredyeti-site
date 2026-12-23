// The road's grain, made of folds. One small patch of heights is folded like paper, so its edges always meet, and laid down again at
// every scale from 10 m swells to 10 cm grit. Each layer is smaller by the golden ratio and turned by the golden angle, so its
// fold lines never line up with another layer's and the road never repeats or mirrors itself where anyone could see or feel it.
// Tires, wheel, sound and picture all read this one function. Storing the same road on a 1 cm grid would take 1.3 GB. This takes 1 KB.
const PHI = (1 + Math.sqrt(5)) / 2, TURN = 2 * Math.PI / (PHI * PHI), SIDE = 16;
export const ROAD = {
  longest: 10,        // m, longest swell
  shortest: 0.1,      // m, finest grit the tire feels one bump at a time
  roughness: 4e-6,    // ASSUMED m3 at 0.1 cycles a metre: a quarter of the smoothest class middle in ISO 8608
};
/** Fold a whole number back and forth between 0 and SIDE - 1, so neighbours stay neighbours for ever. */
export const fold = i => { const k = ((i % (2 * SIDE - 2)) + 2 * SIDE - 2) % (2 * SIDE - 2); return k < SIDE ? k : 2 * SIDE - 2 - k; };

// The patch: fixed numbers from a small mixing function, evened out to average 0 and spread 1.
const patch = (() => {
  const p = new Float32Array(SIDE * SIDE); let s = 420;
  for (let i = 0; i < p.length; i++) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = Math.imul(s ^ (s >>> 12), 0x297a2d39); p[i] = ((t ^ (t >>> 15)) >>> 0) / 2 ** 32; }
  const mean = p.reduce((a, b) => a + b) / p.length, spread = Math.sqrt(p.reduce((a, b) => a + (b - mean) ** 2, 0) / p.length);
  return p.map(x => (x - mean) / spread);
})();
const ease = t => t * t * t * (t * (6 * t - 15) + 10), easeRate = t => 30 * t * t * (t - 1) * (t - 1);

// A layer whose waves are L long needs height spread in proportion to the square root of L: that is what "the same at every scale" means
// for a real road, whose published spectrum falls with the square of the wave count.
const layers = [];
for (let L = ROAD.longest, a = 0.7; L >= ROAD.shortest / PHI ** 2; L /= PHI, a += TURN) {
  const band = ROAD.roughness * 0.01 * L * (Math.sqrt(PHI) - 1 / Math.sqrt(PHI));   // the spectrum's share between L/sqrt(phi) and L*sqrt(phi)
  layers.push({ step: L / 2, c: Math.cos(a), s: Math.sin(a), ox: 37.1 * layers.length, oy: 11.7 * layers.length, high: Math.sqrt(band) * 1.87 });   // 1.87 undoes the smoothing between points
}
/** Height in metres and slope along x and y, at any point on the road. */
export function grain(x, y, out = [0, 0, 0]) {
  let h = 0, hx = 0, hy = 0;
  for (const l of layers) {
    const u = (l.c * x + l.s * y) / l.step + l.ox, v = (l.c * y - l.s * x) / l.step + l.oy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const i0 = fold(i), i1 = fold(i + 1), j0 = fold(j) * SIDE, j1 = fold(j + 1) * SIDE, p = patch[i0 + j0], q = patch[i1 + j0], r = patch[i0 + j1], t = patch[i1 + j1];
    const ea = ease(a), eb = ease(b), k = p - q - r + t, du = l.high * easeRate(a) * (q - p + k * eb) / l.step, dv = l.high * easeRate(b) * (r - p + k * ea) / l.step;
    h += l.high * (p + ea * (q - p) + eb * (r - p) + ea * eb * k); hx += l.c * du - l.s * dv; hy += l.s * du + l.c * dv;
  }
  out[0] = h; out[1] = hx; out[2] = hy; return out;
}
export const depth = layers.length;
