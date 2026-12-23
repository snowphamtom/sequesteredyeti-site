// The game maker. A day (or any word) goes in; five new games come out, each one checked before it is shown.
// Plain numbers only, so the page and the judge run the very same code. Everything is made of arcs.
(() => {
  const TAU = Math.PI * 2;
  const rng = word => { let h = 1779033703; for (const c of String(word)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
    return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const pick = (r, a) => a[Math.floor(r() * a.length)], shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // keep making until the check says yes; the try number is part of the seed, so a day always gives the same game
  const until = (kind, word, make, good) => { for (let n = 0; n < 5000; n++) { const g = make(rng(`${kind}/${word}/${n}`)); const c = good(g); if (c) return Object.assign(g, { check: c, tries: n + 1 }); } throw Error(`no ${kind} for ${word}`); };

  // TODDLERS: a pond of round creatures. Every touch is right, every note agrees with every other.
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  const pond = word => until('pond', word, r => { const hue = r() * 360, all = [];
    for (let k = 0, want = 5 + Math.floor(r() * 3); k < 300 && all.length < want; k++) { const c = { x: .14 + r() * .72, y: .2 + r() * .62, r: .085 + r() * .035, hue: (hue + all.length * 137.5) % 360, ears: pick(r, ['round', 'long', 'fin', 'none']), note: 0 };
      if (all.every(o => Math.hypot(o.x - c.x, o.y - c.y) > o.r + c.r + .035)) all.push(c); }
    shuffle(r, SCALE.slice()).slice(0, all.length).forEach((n, i) => all[i].note = n);
    return { hue, root: 220 * 2 ** (Math.floor(r() * 5) / 12), all }; }, pondOK);
  const pondOK = g => g.all.length >= 5 && g.all.every((a, i) => a.r >= .08 && SCALE.includes(a.note) && g.all.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r)) && { creatures: g.all.length };

  // KIDS: a round maze. Cells double as the rings widen, one way in, exactly one path.
  const rings = n => { const c = [1]; for (let i = 1; i < n; i++) c[i] = i === 1 ? 6 : c[i - 1] * (Math.floor(TAU * i / c[i - 1]) >= 2 ? 2 : 1); return c; };
  const near = (cells, i, j) => { const out = [], n = cells[i]; if (i && n > 1) out.push([i, (j + 1) % n], [i, (j + n - 1) % n]);
    if (i) out.push([i - 1, cells[i - 1] === 1 ? 0 : Math.floor(j * cells[i - 1] / n)]);
    if (i + 1 < cells.length) for (let k = 0, q = cells[i + 1] / n; k < q; k++) out.push([i + 1, j * q + k]); return out; };
  const id = (i, j) => i * 1000 + j, wall = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  const mazePath = (g, a, b) => { const from = new Map([[id(...a), null]]), q = [a]; while (q.length) { const c = q.shift(); if (c[0] === b[0] && c[1] === b[1]) { const p = []; for (let k = c; k; k = from.get(id(...k))) p.unshift(k); return p; }
    for (const n of near(g.cells, ...c)) if (g.open.has(wall(id(...c), id(...n))) && !from.has(id(...n))) { from.set(id(...n), c); q.push(n); } } return null; };
  const maze = (word, size = 7) => until('maze' + size, word, r => { const cells = rings(size), open = new Set(), seen = new Set([0]), path = [[0, 0]];
    while (path.length) { const c = path[path.length - 1], n = shuffle(r, near(cells, ...c)).find(x => !seen.has(id(...x))); if (!n) { path.pop(); continue; } seen.add(id(...n)); open.add(wall(id(...c), id(...n))); path.push(n); }
    return { cells, open, start: [size - 1, Math.floor(r() * cells[size - 1])], hue: r() * 360 }; }, mazeOK);
  const mazeOK = g => { const total = g.cells.reduce((a, b) => a + b), p = mazePath(g, g.start, [0, 0]); return g.open.size === total - 1 && p && p.length >= g.cells.length * 2.4 && { steps: p.length - 1 }; };

  // TEENS: one shot past real gravity. Speed lives on the half tick, so the path is a true arc.
  const DT = 1 / 120;
  const fly = (g, ang, pow, trace) => { let x = g.from.x, y = g.from.y, vx = Math.cos(ang) * pow, vy = Math.sin(ang) * pow; const pull = () => { let ax = 0, ay = 0; for (const p of g.worlds) { const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy; if (d2 < p.r * p.r) return null; const k = p.m / (d2 * Math.sqrt(d2)); ax += dx * k; ay += dy * k; } return [ax, ay]; };
    let a = pull(); if (!a) return 'crash'; vx += a[0] * DT / 2; vy += a[1] * DT / 2;
    for (let n = 0; n < 1500; n++) { x += vx * DT; y += vy * DT; if (trace && n % 2 === 0) trace.push(x, y); if (Math.hypot(x - g.gate.x, y - g.gate.y) < g.gate.r) return 'home'; if (x < -.25 || x > 1.85 || y < -.35 || y > 1.35) return 'lost'; a = pull(); if (!a) return 'crash'; vx += a[0] * DT; vy += a[1] * DT; } return 'lost'; };
  const POW = [.25, .95];
  const orbit = word => until('orbit', word, r => { const worlds = [], n = 2 + Math.floor(r() * 2); for (let k = 0; k < 200 && worlds.length < n; k++) { const s = .05 + r() * .06, w = { x: .45 + r() * .7, y: .15 + r() * .7, r: s, m: s * 1.15, hue: r() * 360 }; if (worlds.every(o => Math.hypot(o.x - w.x, o.y - w.y) > o.r + w.r + .1)) worlds.push(w); }
    return { from: { x: .1, y: .3 + r() * .4 }, gate: { x: 1.48, y: .2 + r() * .6, r: .045 }, worlds }; }, orbitOK);
  const orbitOK = g => { let hits = 0, best = null, all = 0; const straight = Math.atan2(g.gate.y - g.from.y, g.gate.x - g.from.x);
    for (let i = -45; i <= 45; i++) for (let k = 0; k <= 7; k++) { const a = i * Math.PI / 90, p = POW[0] + (POW[1] - POW[0]) * k / 7; all++; if (fly(g, a, p) === 'home') { hits++; best = best || [a, p]; } }
    return best && hits / all > .008 && hits / all < .05 && fly(g, straight, .7) !== 'home' && { aim: best, waysIn: hits }; };

  // ADVANCED: a hidden picture. The judge must finish it by reasoning alone, never by guessing.
  const clue = line => { const c = []; let n = 0; for (const v of [...line, 0]) if (v) n++; else if (n) { c.push(n); n = 0; } return c.length ? c : [0]; };
  const fits = (c, line) => { const n = line.length, out = []; const go = (k, at, acc) => { if (k === c.length) { const l = [...acc, ...Array(n - acc.length).fill(0)]; if (l.every((v, i) => line[i] < 0 || line[i] === v)) out.push(l); return; }
      const rest = c.slice(k).reduce((a, b) => a + b + 1, -1); for (let s = at; s + rest <= n; s++) { const l = [...acc, ...Array(s - acc.length).fill(0), ...Array(c[k]).fill(1)]; if (k < c.length - 1) l.push(0); if (l.every((v, i) => line[i] < 0 || line[i] === v)) go(k + 1, l.length, l); } }; if (c[0] === 0) return line.every(v => v < 1) ? [Array(n).fill(0)] : []; go(0, 0, []); return out; };
  const reason = (rows, cols) => { const n = cols.length, m = rows.length, g = Array.from({ length: m }, () => Array(n).fill(-1)); let passes = 0;
    for (let moved = true; moved && passes < 60; passes++) { moved = false; const one = (c, line, put) => { const f = fits(c, line); if (!f.length) return; for (let i = 0; i < line.length; i++) if (line[i] < 0 && f.every(l => l[i] === f[0][i])) { put(i, f[0][i]); moved = true; } };
      for (let y = 0; y < m; y++) one(rows[y], g[y], (i, v) => g[y][i] = v); for (let x = 0; x < n; x++) one(cols[x], g.map(q => q[x]), (i, v) => g[i][x] = v); }
    return { g, passes, done: g.every(q => q.every(v => v >= 0)) }; };
  const picture = (word, n = 10) => until('picture' + n, word, r => { const b = Array.from({ length: 3 + Math.floor(r() * 3) }, () => ({ x: r() * n, y: r() * n, r: 1.3 + r() * 2.6, s: r() < .72 ? 1 : -1 })), lean = r() < .6;
    const art = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => { const at = (px, py) => { let v = 0; for (const c of b) if (Math.hypot(px - c.x, py - c.y) < c.r) v = c.s; return v; }; const v = at(x + .5, y + .5) || (lean ? at(n - x - .5, y + .5 + Math.sin(x) * .4) : 0); return v > 0 ? 1 : 0; }));
    return { n, art, rows: art.map(clue), cols: art[0].map((_, x) => clue(art.map(q => q[x]))), hue: r() * 360 }; }, pictureOK);
  const pictureOK = g => { const on = g.art.flat().reduce((a, b) => a + b) / g.n ** 2; if (on < .35 || on > .68 || g.rows.some(c => c[0] === 0) || g.cols.some(c => c[0] === 0)) return null; const s = reason(g.rows, g.cols); return s.done && s.passes >= 4 && s.g.every((q, y) => q.every((v, x) => v === g.art[y][x])) && { passes: s.passes }; };

  // CAD: a lathe. Seven radii, one smooth curve, a real wall, a closed solid ready to print. Sizes are millimetres.
  const curve = (k, t) => { const n = k.length - 1, f = Math.min(n - 1e-9, Math.max(0, t * n)), i = Math.floor(f), u = f - i, p = j => k[Math.max(0, Math.min(n, j))]; return .5 * (2 * p(i) + (p(i + 1) - p(i - 1)) * u + (2 * p(i - 1) - 5 * p(i) + 4 * p(i + 1) - p(i + 2)) * u * u + (3 * p(i) - p(i - 1) - 3 * p(i + 1) + p(i + 2)) * u ** 3); };
  const LAYERS = 64;
  const inside = d => { const out = [], base = d.wall; for (let i = 0; i <= LAYERS; i++) { const z = base + (d.height - base) * i / LAYERS; out.push([Math.max(.5, curve(d.radii, z / d.height) - d.wall), z]); } return out; };
  const outside = d => Array.from({ length: LAYERS + 1 }, (_, i) => [Math.max(d.wall + .6, curve(d.radii, i / LAYERS)), d.height * i / LAYERS]);
  const cone = p => { let v = 0; for (let i = 1; i < p.length; i++) v += Math.PI / 3 * (p[i][1] - p[i - 1][1]) * (p[i][0] ** 2 + p[i][0] * p[i - 1][0] + p[i - 1][0] ** 2); return v; };
  const holds = d => cone(inside(d)) / 1000, plastic = d => (cone(outside(d)) - cone(inside(d))) / 1000;
  const solid = (d, seg = 96) => { const o = outside(d), q = inside(d), T = [], at = ([r, z], j) => { const a = TAU * (j % seg) / seg; return [r * Math.cos(a), r * Math.sin(a), z]; };
    for (let j = 0; j < seg; j++) { const side = (p, flip) => { for (let i = 1; i < p.length; i++) { const a = at(p[i - 1], j), b = at(p[i - 1], j + 1), c = at(p[i], j + 1), e = at(p[i], j); flip ? T.push([a, c, b], [a, e, c]) : T.push([a, b, c], [a, c, e]); } }; side(o, false); side(q, true);
      T.push([[0, 0, 0], at(o[0], j + 1), at(o[0], j)], [[0, 0, q[0][1]], at(q[0], j), at(q[0], j + 1)]); const a = at(o[LAYERS], j), b = at(o[LAYERS], j + 1), c = at(q[LAYERS], j + 1), e = at(q[LAYERS], j); T.push([a, b, c], [a, c, e]); } return T; };
  const stl = d => { const T = solid(d), v = new DataView(new ArrayBuffer(84 + T.length * 50)); 'Arcworks lathe, millimetres'.split('').forEach((c, i) => v.setUint8(i, c.charCodeAt(0))); v.setUint32(80, T.length, true); let at = 84;
    for (const [a, b, c] of T) { const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const x of [...n.map(k => k / l), ...a, ...b, ...c]) { v.setFloat32(at, x, true); at += 4; } at += 2; } return v.buffer; };
  const lathe = word => until('lathe', word, r => { const what = pick(r, [['a bud vase', 90, 160, 14, 30], ['a cup', 80, 110, 32, 42], ['a bowl', 45, 70, 40, 75], ['a pencil pot', 90, 120, 34, 44]]), radii = Array.from({ length: 7 }, () => Math.round(what[3] + r() * (what[4] - what[3])));
    const goal = { height: Math.round(what[1] + r() * (what[2] - what[1])), wall: 2.4, radii }; return { what: what[0], goal, ml: Math.round(holds(goal) / 5) * 5, start: { height: 100, wall: 2.4, radii: Array(7).fill(30) } }; }, g => g.ml >= 40 && g.ml <= 900 && Math.abs(holds(g.goal) - g.ml) / g.ml < .05 && { ml: g.ml });

  globalThis.Arcworks = { rng, pond, pondOK, maze, mazePath, near, id, wall, orbit, fly, POW, picture, reason, clue, lathe, curve, inside, outside, holds, plastic, solid, stl };
})();
