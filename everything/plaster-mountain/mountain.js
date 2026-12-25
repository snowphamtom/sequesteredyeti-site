// A white mountain for a wall. MOUNTAIN.make(seed) grows ridges, lets rain wear them down,
// looks at them from above and in front, and returns the view as one relief: how far each point stands out from the wall.
// mountain(seed, w, h) gives just the heights, 0 to 1, bottom row first.
// Plain JavaScript with no page needed, so it also runs in a worker. The same seed always gives the same mountain.
"use strict";
const MOUNTAIN = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  function make(seed = 1, opt = {}) {
    let s = (seed * 2654435761) >>> 0 || 1;
    const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const rr = (a, b) => a + (b - a) * rnd();

    // smooth noise from one table of random numbers
    const tab = new Float32Array(65536); for (let i = 0; i < 65536; i++) tab[i] = rnd();
    const vn = (x, y) => { const i = x | 0, j = y | 0; let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
      const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8; return mix(mix(tab[a + c], tab[b + c], f), mix(tab[a + d], tab[b + d], f), g); };
    const fbm = (x, y, n) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return v; };
    const ridged = (x, y, n) => { let v = 0, a = .5, w = 1; for (let i = 0; i < n; i++) { let k = 1 - Math.abs(vn(x, y) * 2 - 1); k *= k * w; w = clamp(k * 1.6, 0, 1); v += a * k; x = x * 2.07 + 5.3; y = y * 2.07 + 11.9; a *= .5; } return v; };

    // ---- the land, seen from straight above: x across, v from near (0) to far
    let N = 224; const tilt = .62, se = Math.sin(tilt), ce = Math.cos(tilt), DEEP = 2.35; let M = Math.round(N * DEEP), T = new Float32Array(N * M);
    const ridges = [];
    // a ridge walks from a to b; it wanders, and its crest rises into small summits and drops into gaps
    const ridge = (a, b, h0, h1, wander, level) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(5, Math.round(L * 26)), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, ph = rr(0, 99), pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, w = Math.sin(Math.PI * Math.min(1, t * 1.15)) * wander * L * (fbm(ph + t * 3.2, 3.3, 3) - .44) * 3.2;
        const teeth = level === 0 && i === 0 ? 0 : (ridged(ph + t * n * .23, 8.1, 2) - .42) * (level ? .40 : .30) * smooth(.03, .30, t);
        pts.push([mix(a[0], b[0], t) + nx * w, mix(a[1], b[1], t) + ny * w, Math.max(.012, mix(h0, h1, Math.pow(t, .78)) * (1 + teeth))]);
      }
      ridges.push({ pts, level }); return pts;
    };
    const side = rnd() < .5 ? -1 : 1, top = [.5 + rr(-.08, .08), 1.40 + rr(-.05, .05)], high = rr(.60, .68), far = [];
    const spine = ridge(top, [clamp(.5 - side * rr(.04, .16), .3, .7), .20 + rr(-.04, .06)], high, .11, .24, 0);
    for (const m of [-1, 1]) far.push(ridge(top, [clamp(top[0] + m * rr(.38, .45), .07, .93), top[1] - (m === side ? rr(.10, .20) : rr(.26, .40))], high * .90, .05, .10, 1));
    ridge(top, [top[0] + rr(-.05, .05), 1.72], high * .9, .02, .1, 1);
    let turn = side;
    for (let k = .30; k < .90; k += rr(.15, .21)) { // arms leave the spine left, then right
      const p = spine[Math.round(k * (spine.length - 1))], l = rr(.27, .42) * (1.10 - k * .35), an = rr(.35, .80);
      const arm = ridge(p, [clamp(p[0] + turn * l, .07, .93), p[1] - l * an], p[2] * rr(.80, .95), rr(.022, .05), .17, 1); turn = -turn;
      const q = arm[Math.round(rr(.4, .75) * (arm.length - 1))], m = rr(.09, .16); ridge(q, [clamp(q[0] + (rnd() < .5 ? -1 : 1) * m * .5, .05, .95), q[1] - m], q[2] * .85, .012, .15, 2);
    }
    for (let k = .10; k < .95; k += rr(.07, .12)) { const p = spine[Math.round(k * (spine.length - 1))], l = rr(.12, .22) * (1.1 - k * .4); turn = -turn; ridge([p[0] + turn * .02, p[1] - .02], [clamp(p[0] + turn * l, .06, .94), p[1] - l * rr(.7, 1.5)], p[2] * rr(.70, .86), .02, .16, 2); } // spurs
    for (const F of far) for (let k = rr(.35, .5); k < .95; k += rr(.25, .4)) { const p = F[Math.round(k * (F.length - 1))], m = rr(.10, .20); ridge(p, [clamp(p[0] + rr(-.4, .4) * m, .06, .94), p[1] - m], p[2] * .84, .012, .15, 2); }
    for (let i = 0; i < 5; i++) { const x = rr(.14, .86), v = rr(.12, .80), l = rr(.05, .11), a = rr(-.6, .6); ridge([x, v], [clamp(x + Math.cos(a) * l * side, .06, .94), v - Math.abs(Math.sin(a)) * l], rr(.035, .075), .008, .2, 2); } // rocks standing alone in the snow

    
    // each ridge lets its slopes fall away on both sides, steep near the crest and easing at the foot
    const bend = new Float32Array(N * M * 2);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const x = i / N, v = j / N, q = (i + j * N) * 2; bend[q] = x + (fbm(x * 7 + 3, v * 7, 3) - .47) * .07; bend[q + 1] = v + (fbm(x * 7 + 40, v * 7 + 9, 3) - .47) * .085; }
    for (const { pts, level } of ridges) for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay, ah] = pts[k], [bx, by, bh] = pts[k + 1], steep = level === 0 ? 1.85 : 1.7, R = Math.max(ah, bh) / steep * 1.42 + .05, dx = bx - ax, dy = by - ay, dd = dx * dx + dy * dy + 1e-9;
      const i0 = Math.max(0, (Math.min(ax, bx) - R) * N | 0), i1 = Math.min(N - 1, (Math.max(ax, bx) + R) * N | 0), j0 = Math.max(0, (Math.min(ay, by) - R) * N | 0), j1 = Math.min(M - 1, (Math.max(ay, by) + R) * N | 0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const o = i + j * N, X = bend[o * 2] - ax, Y = bend[o * 2 + 1] - ay, t = clamp((X * dx + Y * dy) / dd, 0, 1), d = Math.hypot(X - dx * t, Y - dy * t), h = ah + (bh - ah) * t, w = h / steep * 1.42;
        if (d < w) { const u = 1 - d / w, z = h * (u * .74 + u * u * u * .26); if (z > T[o]) T[o] = z; }
      }
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) T[i + j * N] *= smooth(.018, .13, Math.min(i, N - 1 - i) / N);
    // roughness is added again at every size: large folds while the land is small, fine ones once it is large
    const rough = (f, amp, oct) => { for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const o = i + j * N, h = T[o]; if (h > .004) T[o] = Math.max(0, h + (ridged(i / N * f + 7, j / N * f + f, oct) - .36) * amp * Math.pow(h, .6) * (1 - .65 * smooth(.38, .60, h)) * smooth(.015, .16, h)); } };
    // snow settles: gentle ground is smoothed, steep rock keeps its edges
    const settle = n => { for (let q = 0; q < n; q++) { const G = T.slice(); for (let j = 1; j < M - 1; j++) for (let i = 1, o = j * N + 1; i < N - 1; i++, o++) { const h = G[o]; if (h <= 0) continue; const a = G[o - 1], b = G[o + 1], c = G[o - N], d = G[o + N], sx = (b - a) * N * .5, sy = (d - c) * N * .5, sl = sx * sx + sy * sy; const k = .9 * (1 - smooth(.10, .85, sl)) + .10; T[o] = h + ((a + b + c + d) * .25 - h) * k; } } };
    const grow = () => { const n = N * 2, m = M * 2, G = new Float32Array(n * m); for (let j = 0; j < m; j++) { const y = clamp(j / 2 - .25, 0, M - 1.001), b = y | 0, g = y - b; for (let i = 0; i < n; i++) { const x = clamp(i / 2 - .25, 0, N - 1.001), a = x | 0, f = x - a, o = a + b * N; G[i + j * n] = (T[o] * (1 - f) + T[o + 1] * f) * (1 - g) + (T[o + N] * (1 - f) + T[o + N + 1] * f) * g; } } N = n; M = m; T = G; };

    // ---- rain: each drop runs downhill, takes stone where it is quick and leaves it where it slows
    const rain = (count, radius, bite) => {
      const br = []; let sum = 0; for (let b = -radius; b <= radius; b++) for (let a = -radius; a <= radius; a++) { const w = radius + .5 - Math.hypot(a, b); if (w > 0) { br.push([a + b * N, w]); sum += w; } }
      const bo = Int32Array.from(br, q => q[0]), bw = Float32Array.from(br, q => q[1] / sum), pad = radius + 2;
      for (let n = 0; n < count; n++) {
        let x = rr(pad, N - pad - 1), y = rr(pad, M - pad - 1), dx = 0, dy = 0, vel = 1, water = 1, load = 0;
        if (T[(x | 0) + (y | 0) * N] < .02) continue;
        for (let k = 0; k < 46; k++) {
          const i = x | 0, j = y | 0, f = x - i, g = y - j, o = i + j * N, a = T[o], b = T[o + 1], c = T[o + N], d = T[o + N + 1];
          const gx = (b - a) * (1 - g) + (d - c) * g, gy = (c - a) * (1 - f) + (d - b) * f, h = a * (1 - f) * (1 - g) + b * f * (1 - g) + c * (1 - f) * g + d * f * g;
          dx = dx * .08 - gx * .92; dy = dy * .08 - gy * .92; const l = Math.hypot(dx, dy); if (l < 1e-7) break; dx /= l; dy /= l; x += dx; y += dy;
          if (x < pad || y < pad || x > N - pad - 1 || y > M - pad - 1) break;
          const I = x | 0, J = y | 0, F = x - I, G = y - J, O = I + J * N, h2 = (T[O] * (1 - F) + T[O + 1] * F) * (1 - G) + (T[O + N] * (1 - F) + T[O + N + 1] * F) * G, dh = h2 - h;
          const cap = Math.max(-dh, .012 / N) * vel * water * 6;
          if (load > cap || dh > 0) { const put = dh > 0 ? Math.min(dh, load) : (load - cap) * .25; load -= put; T[o] += put * (1 - f) * (1 - g); T[o + 1] += put * f * (1 - g); T[o + N] += put * (1 - f) * g; T[o + N + 1] += put * f * g; }
          else { const take = Math.min((cap - load) * bite, -dh); for (let q = 0; q < bo.length; q++) { const z = o + bo[q], e = Math.min(T[z], take * bw[q]); T[z] -= e; load += e; } }
          vel = Math.sqrt(Math.max(.01, vel * vel - dh * 60)); water *= .982;
        }
      }
    };
    rough(8, .36, 3); rain(26000, 2, .6); settle(2); grow(); rough(30, .075, 2); rain(38000, 1, .40); settle(3);

    
    // ---- the view: walk each column from near to far and keep only what is not hidden
    const W = opt.width || 1024, H = opt.height || W * 2, Z = new Float32Array(W * H), FX = new Float32Array(W * H), FY = new Float32Array(W * H), low = .27;
    const at = (x, j) => { const i = Math.min(N - 2, x | 0), f = x - i, o = i + j * N; return T[o] * (1 - f) + T[o + 1] * f; };
    for (let c = 0; c < W; c++) {
      const x = clamp((c + .5) / W * N - .5, 1, N - 3); let py = -1, seen = -1, ph = 0, pfx = 0, pfy = -1;
      for (let j = 1; j < M - 1; j++) {
        const h = at(x, j), y = ((j / N) * se + h * ce + low) * W, gx = (at(x + 1, j) - at(x - 1, j)) * N * .5, gy = (at(x, j + 1) - at(x, j - 1)) * N * .5;
        const fx = -gx, fy = -gy * se - (gx * gx + gy * gy) * ce; // downhill, as it looks on the wall
        if (y > seen) { const a = Math.max(Math.ceil(Math.max(seen, py)), 0), b = Math.min(Math.floor(y), H - 1); for (let r = a; r <= b; r++) { const t = y > py ? clamp((r - py) / (y - py), 0, 1) : 1, o = c + r * W; Z[o] = mix(ph, h, t); FX[o] = mix(pfx, fx, t); FY[o] = mix(pfy, fy, t); } seen = y; }
        py = y; ph = h; pfx = fx; pfy = fy;
      }
    }

    
    // ---- the hand: strokes that follow the slope, longer and fainter where the snow lies flat
    const fine = new Float32Array(W * H); for (let o = 0; o < fine.length; o++) fine[o] = tab[(o * 40503 + (o >> 9) * 7919) & 65535] - .5;
    const out = new Float32Array(W * H), k = W / 1024;
    for (let r = 0; r < H; r++) { let wx = 0, wash = 0; for (let c = 0; c < W; c++) {
      const o = c + r * W, z = Z[o]; let dx = FX[o], dy = FY[o]; const l = Math.hypot(dx, dy), on = smooth(.004, .03, z), sl = smooth(.12, .9, l);
      if (!(c & 7)) { wx = (vn(c * .004 / k, r * .004 / k) - .5) * .8; wash = (vn(c * .012 / k, r * .006 / k) - .5) * .002; } const wy = 1; dx = l > 1e-5 ? mix(wx, dx / l, on * smooth(.02, .2, l)) : wx; dy = l > 1e-5 ? mix(wy, dy / l, on * smooth(.02, .2, l)) : wy; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
      let v = 0; for (let q = -4; q <= 4; q++) { const X = clamp(c + dx * q * 2.2 | 0, 0, W - 1), Y = clamp(r + dy * q * 2.2 | 0, 0, H - 1); v += fine[X + Y * W]; }
      out[o] = clamp(.02 + z + (v / 9) * mix(.0011, .0058, on * sl) + wash * (1 - on), 0, 1);
    } }
    
    return { W, H, z: out, seed };
  }
  return { make };
})();
const mountain = (seed, w = 1024, h = w * 2) => MOUNTAIN.make(seed, { width: w, height: h }).z; // heights 0 to 1, row 0 at the bottom
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) onmessage = e => { const t = performance.now(), r = MOUNTAIN.make(e.data.seed, e.data.opt); r.ms = performance.now() - t; postMessage(r, [r.z.buffer]); };
