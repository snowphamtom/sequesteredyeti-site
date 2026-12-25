// The house. Everything here is metres. The plan is a 21 x 13 rectangle cut into
// squares and rooms of 13, 8, 5, 3 and 2, each step smaller than the last.
var G = globalThis.G || (globalThis.G = {});
(function () {
  const M = G.M = { OAK: 0, PLASTER: 1, BRICK: 2, WOOD: 3, TILE: 4, PAPER: 5, RUG: 6, GRASS: 7, BRASS: 8, PORC: 9, CLOTH: 10, LEAF: 11, FLAT: 12, GLOW: 13, GLAZE: 14, STEEL: 15 };
  const L = G.level = { boxes: [], solids: [], panels: [], lathes: [], lamps: [], vases: [], posts: [], quads: [] };
  L.sun = norm([-0.62, 0.41, -0.67]);
  function norm(v) { const l = Math.hypot(...v); return v.map(a => a / l); }

  // draw + collide box. o: {hit:false} skips collision, {draw:false} skips drawing, b = bevel
  function B(x0, y0, z0, x1, y1, z1, mat, tint, o) {
    o = o || {};
    const b = { a: [x0, y0, z0], b: [x1, y1, z1], mat, tint: tint || [1, 1, 1], bevel: o.b === undefined ? .012 : o.b };
    if (o.draw !== false) L.boxes.push(b);
    if (o.hit !== false) L.solids.push(b);
    return b;
  }
  const lathe = (x, y, z, pts, mat, tint, o) => L.lathes.push(Object.assign({ at: [x, y, z], pts, mat, tint: tint || [1, 1, 1] }, o));

  // ---- floors, one finish per room
  L.rooms = [
    { n: 'Great hall', a: [0, 0], b: [8, 13], floor: M.OAK, ft: [.62, .46, .33], paper: [.12, .25, .21] },
    { n: 'Gallery', a: [8, 0], b: [13, 8], floor: M.OAK, ft: [.45, .29, .20], paper: [.36, .06, .07] },
    { n: 'Kitchen', a: [8, 8], b: [13, 13], floor: M.TILE, ft: [.55, .78, .66], paper: [.60, .48, .28] },
    { n: 'Kiln room', a: [13, 0], b: [21, 8], floor: M.OAK, ft: [.60, .43, .30], paper: [.10, .25, .37] },
    { n: 'Passage', a: [13, 8], b: [16, 10], floor: M.OAK, ft: [.58, .42, .32], paper: [.34, .20, .33] },
    { n: 'Pantry', a: [13, 10], b: [16, 13], floor: M.TILE, ft: [.85, .60, .42], paper: [.60, .54, .42] },
    { n: 'Study', a: [16, 8], b: [21, 13], floor: M.OAK, ft: [.52, .34, .24], paper: [.09, .24, .13] }];
  L.roomAt = (x, z) => L.rooms.find(r => x >= r.a[0] && x < r.b[0] && z >= r.a[1] && z < r.b[1]) || null;
  for (const r of L.rooms) B(r.a[0], -.2, r.a[1], r.b[0], 0, r.b[1], r.floor, r.ft, { b: 0 });
  B(-.3, -.6, -.3, 21.3, -.06, 13.3, M.BRICK, [.6, .57, .53], { b: 0 });
  B(-.3, 3.2, -.3, 21.3, 3.4, 13.3, M.PLASTER, [.62, .56, .47], { b: 0 });

  // ---- hard walls with openings {a,b,y0,y1,board}
  const BR = [.66, .42, .32];
  function hard(ax, at0, at1, a, b, ops, mat, tint) {
    const put = (u0, u1, y0, y1) => { if (u1 - u0 > .001 && y1 - y0 > .001) ax === 'x' ? B(at0, y0, u0, at1, y1, u1, mat, tint, { b: 0 }) : B(u0, y0, at0, u1, y1, at1, mat, tint, { b: 0 }); };
    let u = a;
    for (const o of ops) {
      put(u, o.a, 0, 3.2); put(o.a, o.b, 0, o.y0); put(o.a, o.b, o.y1, 3.2); u = o.b;
      const m = (at0 + at1) / 2, f = .07, d = (at1 - at0) / 2 + .03;          // frame
      const fr = (u0, u1, y0, y1) => ax === 'x' ? B(m - d, y0, u0, m + d, y1, u1, M.WOOD, [.42, .27, .18], { hit: false }) : B(u0, y0, m - d, u1, y1, m + d, M.WOOD, [.42, .27, .18], { hit: false });
      fr(o.a - f, o.a + .03, o.y0, o.y1 + f); fr(o.b - .03, o.b + f, o.y0, o.y1 + f); fr(o.a - f, o.b + f, o.y1 - .03, o.y1 + f);
      if (o.y0 > .1) fr(o.a - .1, o.b + .1, o.y0 - .05, o.y0 + .02);
      if (o.board) L.panels.push({ ax, at: m, a: o.a, b: o.b, y0: o.y0, y1: o.y1, t: .05, board: true, holes: [], tint: [[.62, .43, .27], [.62, .43, .27]], mat: [M.WOOD, M.WOOD] });
      L.openings.push({ ax, at: m, a: o.a, b: o.b, y0: o.y0, y1: o.y1 });
    }
    put(u, b, 0, 3.2);
  }
  L.openings = [];
  const win = (a, b) => ({ a, b, y0: .75, y1: 2.35, board: true }), door = (a, b, board) => ({ a, b, y0: 0, y1: 2.2, board });
  hard('z', -.3, 0, -.3, 21.3, [win(2.2, 3.8), win(5.4, 6.6), win(9.6, 11.2), win(14.6, 16.4)], M.BRICK, BR);
  hard('x', -.3, 0, 0, 13, [win(2.6, 4.2), door(7.4, 8.6, true), win(10.4, 11.6)], M.BRICK, BR);
  hard('z', 13, 13.3, -.3, 21.3, [win(3.5, 5), door(10, 11.1, true), win(18, 19.4)], M.BRICK, BR);
  hard('x', 21, 21.3, 0, 13, [win(3, 4.4), door(10.6, 11.7, true)], M.BRICK, BR);
  hard('x', 7.88, 8.12, 0, 13, [door(3.2, 4.5), door(10, 11.1)], M.BRICK, [.55, .36, .28]);

  // ---- soft walls: wallpaper over lath, breakable everywhere
  function soft(ax, at, a, b, doors) {
    const mid = (a + b) / 2, e = .3;
    const r = ax === 'x' ? [L.roomAt(at - e, mid), L.roomAt(at + e, mid)] : [L.roomAt(mid, at - e), L.roomAt(mid, at + e)];
    L.panels.push({ ax, at, a, b, y0: 0, y1: 3.2, t: .14, holes: doors.map(d => ({ a: d[0], b: d[1], y0: 0, y1: 2.2 })), tint: [r[0].paper, r[1].paper], mat: [M.PAPER, M.PAPER] });
    for (const d of doors) {
      const f = .075, w = .1, T = [.34, .20, .13];
      const fr = (u0, u1, y0, y1) => ax === 'x' ? B(at - w, y0, u0, at + w, y1, u1, M.WOOD, T, { hit: false }) : B(u0, y0, at - w, u1, y1, at + w, M.WOOD, T, { hit: false });
      fr(d[0] - f, d[0] + .02, 0, 2.2 + f); fr(d[1] - .02, d[1] + f, 0, 2.2 + f); fr(d[0] - f, d[1] + f, 2.18, 2.2 + f);
      L.openings.push({ ax, at, a: d[0], b: d[1], y0: 0, y1: 2.2 });
    }
  }
  soft('z', 8, 8.12, 13, [[11.2, 12.3]]);
  soft('x', 13, 0, 8, [[5.2, 6.4]]);
  soft('x', 13, 8, 10, [[8.4, 9.5]]);
  soft('x', 13, 10, 13, []);
  soft('z', 8, 13, 16, [[14, 15.1]]);
  soft('z', 8, 16, 21, [[18.2, 19.3]]);
  soft('z', 10, 13, 16, [[13.6, 14.6]]);
  soft('x', 16, 8, 10, [[8.5, 9.5]]);
  soft('x', 16, 10, 13, []);
  for (const [x, z] of [[13, .06], [13, 8], [13, 10], [13, 12.94], [16, 8], [16, 10], [16, 12.94], [8.16, 8], [20.94, 8]]) B(x - .1, 0, z - .1, x + .1, 3.2, z + .1, M.WOOD, [.34, .20, .13]);

  // ---- beams (spacing widens 1.3, 1.6, 2.1 ... as rooms grow)
  for (const z of [1.2, 2.8, 4.9, 7.5, 10.7]) B(0, 2.98, z - .09, 7.88, 3.2, z + .09, M.WOOD, [.36, .23, .15], { hit: false });
  for (const x of [13.9, 15.2, 17.3, 20.0]) B(x - .08, 3.0, 0, x + .08, 3.2, 8, M.WOOD, [.40, .26, .17], { hit: false });
  for (const z of [1.5, 3.4, 6.5]) B(8.12, 3.02, z - .07, 12.93, 3.2, z + .07, M.WOOD, [.30, .17, .12], { hit: false });

  // ---- lamps: position, colour, reach, and the room box the light stays in
  const lamp = (x, y, z, c, r, room, kind) => { const R = L.rooms.find(q => q.n === room); c = kind === 'ember' ? [6.2, 3.0, 1.15] : kind === 'kiln' ? [6, 2.1, .5] : [c[0] * .5, c[0] * .345, c[0] * .205]; L.lamps.push({ p: [x, y, z], c, r, lo: [R.a[0], 0, R.a[1]], hi: [R.b[0], 3.2, R.b[1]], kind }); };
  lamp(3.6, 2.25, 6.6, [9, 5.0, 2.1], 7, 'Great hall', 'drop');
  lamp(6.6, 1.75, 12.6, [3.2, 1.7, .7], 5, 'Great hall', 'wall');
  lamp(10.4, 2.35, 5.6, [6, 3.1, 1.3], 6, 'Gallery', 'drop');
  lamp(10.3, 2.2, 10.2, [7, 4.4, 2.2], 5, 'Kitchen', 'drop');
  lamp(16.8, 1.42, 3.9, [10, 3.6, .9], 7, 'Kiln room', 'ember');
  lamp(18.8, .75, 2.2, [9, 2.6, .5], 5, 'Kiln room', 'kiln');
  lamp(14.6, 2.4, 9, [2.6, 1.5, .75], 4, 'Passage', 'drop');
  lamp(14.8, 2.3, 11.8, [2.6, 1.7, .9], 4, 'Pantry', 'drop');
  lamp(19.2, 1.35, 10.6, [4.6, 2.7, 1.1], 5, 'Study', 'desk');
  for (const l of L.lamps) {
    const [x, y, z] = l.p;
    if (l.kind === 'drop') {
      lathe(x, y - .02, z, [[0, -.09], [.045, -.08], [.062, -.035], [.05, .02], [.02, .05], [0, .055]], M.GLOW, l.c.map(v => v / l.c[0] * 7));
      lathe(x, y, z, [[.23, -.05], [.235, -.045], [.20, .03], [.12, .10], [.045, .135], [.03, .17], [.008, .19], [.008, 3.2 - y]], M.BRASS, [.95, .66, .34], { two: true });
    } else if (l.kind === 'wall') {
      lathe(x, y, z, [[0, -.08], [.05, -.06], [.07, 0], [.05, .06], [0, .08]], M.GLOW, [6, 3.2, 1.3]);
      B(x - .05, y - .16, z + .1, x + .05, y + .16, 13, M.BRASS, [.95, .66, .34], { hit: false });
    } else if (l.kind === 'desk') {
      lathe(x, y - .02, z, [[0, -.06], [.05, -.04], [.05, .03], [0, .05]], M.GLOW, [6, 3.5, 1.5]);
      lathe(x, .78, z, [[0, 0], [.1, 0], [.1, .015], [.025, .04], [.014, .1], [.014, .5]], M.BRASS, [.95, .66, .34]);
      lathe(x, y, z, [[.19, -.07], [.195, -.065], [.12, .08], [.02, .1], [0, .1]], M.GLAZE, [.05, .34, .17], { two: true });
    }
  }

  // ---- furniture
  const W1 = [.44, .27, .17], W2 = [.60, .40, .25], W3 = [.26, .15, .10];
  function table(x0, z0, x1, z1, h, t) {
    B(x0, h - .055, z0, x1, h, z1, M.WOOD, t); B(x0 + .07, h - .15, z0 + .07, x1 - .07, h - .055, z1 - .07, M.WOOD, t, { hit: false });
    for (const x of [x0 + .1, x1 - .1]) for (const z of [z0 + .1, z1 - .1]) { lathe(x, 0, z, [[0, 0], [.035, 0], [.045, .05], [.03, .09], [.05, h * .3], [.055, h * .55], [.03, h * .7], [.055, h - .12]], M.WOOD, t); }
    L.solids.push({ a: [x0 + .06, 0, z0 + .06], b: [x1 - .06, h, z1 - .06], mat: M.WOOD, low: true });
  }
  function chair(x, z, dx, dz, t) {
    const s = .22; B(x - s, .43, z - s, x + s, .47, z + s, M.WOOD, t, { hit: false });
    for (const a of [-1, 1]) for (const b of [-1, 1]) B(x + a * .18 - .02, 0, z + b * .18 - .02, x + a * .18 + .02, .43, z + b * .18 + .02, M.WOOD, t, { hit: false });
    const bx = x - dx * .2, bz = z - dz * .2, wx = dx ? .02 : s, wz = dz ? .02 : s;
    B(bx - wx, .47, bz - wz, bx + wx, .55, bz + wz, M.WOOD, t, { hit: false }); B(bx - wx, .78, bz - wz, bx + wx, .98, bz + wz, M.WOOD, t, { hit: false });
    for (const k of [-.18, 0, .18]) B(bx + (dz ? k : 0) - .018, .47, bz + (dx ? k : 0) - .018, bx + (dz ? k : 0) + .018, .95, bz + (dx ? k : 0) + .018, M.WOOD, t, { hit: false });
    L.solids.push({ a: [x - s, 0, z - s], b: [x + s, .5, z + s], mat: M.WOOD, low: true });
  }
  let seed = 7; const rnd = L.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function shelf(x0, z0, x1, z1, h, books) {
    const alongX = x1 - x0 > z1 - z0; L.solids.push({ a: [x0, 0, z0], b: [x1, h, z1], mat: M.WOOD });
    const T = W1; const n = Math.round(h / .39);
    for (let i = 0; i <= n; i++) { const y = i * (h - .04) / n; B(x0, y, z0, x1, y + .035, z1, M.WOOD, T, { hit: false }); }
    if (alongX) { B(x0, 0, z0, x0 + .035, h, z1, M.WOOD, T, { hit: false }); B(x1 - .035, 0, z0, x1, h, z1, M.WOOD, T, { hit: false }); }
    else { B(x0, 0, z0, x1, h, z0 + .035, M.WOOD, T, { hit: false }); B(x0, 0, z1 - .035, x1, h, z1, M.WOOD, T, { hit: false }); }
    if (books) for (let i = 0; i < n; i++) {
      const y = i * (h - .04) / n + .035; let u = (alongX ? x0 : z0) + .05; const end = (alongX ? x1 : z1) - .06;
      while (u < end) {
        const w = .022 + rnd() * .038, hh = .2 + rnd() * .11, d = .03 + rnd() * .05; if (rnd() < .08) { u += .06 + rnd() * .12; continue; }
        const c = [[.42, .09, .07], [.08, .20, .24], [.10, .24, .13], [.52, .36, .14], [.22, .13, .09], [.62, .55, .42], [.24, .10, .22]][rnd() * 7 | 0].map(v => v * (.7 + rnd() * .6));
        alongX ? B(u, y, z0 + d, u + w, y + hh, z1 - d, M.CLOTH, c, { hit: false, b: .004 }) : B(x0 + d, y, u, x1 - d, y + hh, u + w, M.CLOTH, c, { hit: false, b: .004 });
        u += w + .002;
      }
    }
  }
  // great hall
  table(2.7, 4.6, 3.9, 8.4, .78, W1);
  chair(2.3, 5.4, 1, 0, W3); chair(2.25, 7.5, 1, 0, W3); chair(4.35, 5.1, -1, 0, W3); chair(4.3, 6.7, -1, 0, W3);
  shelf(7.46, 5.1, 7.86, 7.7, 2.55, true); shelf(7.46, .3, 7.86, 2.7, 2.2, true);
  for (const [x, z] of [[5.5, 3.9], [5.5, 9.3]]) { lathe(x, 0, z, [[0, 0], [.2, 0], [.2, .12], [.15, .16], [.13, .3], [.115, 1.2], [.11, 2.5], [.14, 2.62], [.12, 2.68], [.19, 2.85], [.2, 2.98]], M.WOOD, [.40, .25, .16]); L.solids.push({ a: [x - .13, 0, z - .13], b: [x + .13, 3, z + .13], mat: M.WOOD }); }
  function sofa(x0, z0, x1, z1, c) { B(x0, .1, z0, x1, .42, z1, M.CLOTH, c, { b: .05 }); B(x0, .3, z1 - .22, x1, .86, z1, M.CLOTH, c, { b: .08 }); B(x0, .3, z0, x0 + .2, .62, z1, M.CLOTH, c, { b: .07 }); B(x1 - .2, .3, z0, x1, .62, z1, M.CLOTH, c, { b: .07 }); const m = (x0 + x1) / 2; B(x0 + .21, .40, z0 + .02, m - .01, .54, z1 - .2, M.CLOTH, c, { b: .05, hit: false }); B(m + .01, .40, z0 + .02, x1 - .21, .54, z1 - .2, M.CLOTH, c, { b: .05, hit: false }); }
  sofa(5.3, 11.6, 7.3, 12.5, [.45, .11, .08]);
  B(1.0, 0, 11.9, 2.2, .5, 12.6, M.WOOD, W2); B(1.15, .5, 11.95, 1.9, .95, 12.5, M.WOOD, [.52, .36, .22]);
  // gallery
  const plinth = (x, z, h, k, s) => { B(x - .2, 0, z - .2, x + .2, .08, z + .2, M.PLASTER, [.82, .77, .68]); B(x - .15, .08, z - .15, x + .15, h - .05, z + .15, M.PLASTER, [.82, .77, .68]); B(x - .19, h - .05, z - .19, x + .19, h, z + .19, M.PLASTER, [.82, .77, .68]); L.vases.push({ p: [x, h, z], k, s }); };
  plinth(8.5, .55, 1.0, 0, 1.25); plinth(8.55, 7.4, 1.0, 1, 1.2); plinth(12.5, 1.6, .8, 2, 1.35); plinth(12.55, 3.7, .95, 0, 1.05);
  B(10.0, .38, 2.1, 11.6, .46, 2.6, M.CLOTH, [.12, .22, .26], { b: .03 }); B(10.1, 0, 2.2, 10.2, .38, 2.5, M.WOOD, W3); B(11.4, 0, 2.2, 11.5, .38, 2.5, M.WOOD, W3);
  // kitchen
  B(9.5, 0, 10.4, 11.0, .86, 11.1, M.WOOD, [.24, .36, .31]); B(9.44, .86, 10.34, 11.06, .92, 11.16, M.PLASTER, [.90, .86, .78], { b: .015 });
  B(11.5, 0, 12.35, 12.9, .86, 13, M.WOOD, [.24, .36, .31]); B(11.45, .86, 12.3, 12.92, .92, 13, M.PLASTER, [.90, .86, .78], { b: .015 });
  shelf(8.14, 11.5, 8.46, 12.9, 1.9, false);
  for (const [x, y, z, k, s] of [[9.8, .92, 10.7, 3, 1], [10.1, .92, 10.62, 3, .8], [10.75, .92, 10.85, 1, .7], [11.8, .92, 12.7, 2, .8], [12.3, .92, 12.75, 0, .7], [8.3, .86, 11.8, 3, .9], [8.3, .86, 12.2, 1, .6], [8.3, .86, 12.6, 3, .9], [8.3, 1.25, 11.9, 0, .55], [8.3, 1.25, 12.4, 2, .6]]) L.vases.push({ p: [x, y, z], k, s });
  // kiln room
  const KB = [.78, .42, .30];
  lathe(19.75, 0, 1.3, [[0, 0], [1.12, 0], [1.12, .16], [1.06, .18], [1.06, 1.0], [1.0, 1.35], [.82, 1.72], [.55, 1.98], [.34, 2.1], [.3, 2.2], [.3, 3.2]], M.BRICK, KB); L.solids.push({ a: [18.85, 0, .4], b: [20.65, 2.1, 2.2], mat: M.BRICK });
  L.kilnMouth = [18.98, .72, 2.07];
  B(13.35, .8, .5, 14.15, .86, 3.4, M.WOOD, W2); for (const [x, z] of [[13.42, .58], [14.0, .58], [13.42, 3.24], [14.0, 3.24]]) B(x, 0, z, x + .08, .8, z + .08, M.WOOD, W2, { hit: false }); B(13.42, .2, .6, 14.08, .24, 3.3, M.WOOD, W2, { hit: false }); L.solids.push({ a: [13.38, 0, .55], b: [14.12, .82, 3.35], mat: M.WOOD, low: true });
  for (const [x, y, z, k, s] of [[13.7, .86, .8, 0, .8], [13.65, .86, 1.25, 3, 1], [13.8, .86, 1.6, 1, .75], [13.7, .86, 2.3, 2, .85], [13.8, .86, 2.85, 3, .8]]) L.vases.push({ p: [x, y, z], k, s });
  shelf(20.55, 4.9, 20.98, 7.4, 1.95, false);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) L.vases.push({ p: [20.76, .035 + (i + 1) * .382 * 1, 5.2 + j * .6 + (i % 2) * .12], k: (i * 3 + j) % 4, s: .55 + ((i + j) % 3) * .06 });
  B(14.7, 0, 6.9, 15.6, .62, 7.6, M.WOOD, W2); B(14.85, .62, 6.95, 15.4, 1.12, 7.5, M.WOOD, [.50, .34, .21]);
  L.ember = [16.8, 1.32, 3.9];
  lathe(16.8, 0, 3.9, [[0, 0], [.42, 0], [.42, .08], [.33, .13], [.2, .22], [.16, .5], [.17, .7], [.27, .88], [.36, .95], [.38, 1.02], [.3, 1.03], [.24, .97], [0, .95]], M.PORC, [.95, .93, .88]); L.solids.push({ a: [16.5, 0, 3.6], b: [17.1, 1.0, 4.2], mat: M.PORC });
  // passage, pantry, study
  for (const [x, z, s] of [[15.5, 12.4, 1], [14.9, 12.55, .85], [15.6, 11.6, .9]]) { lathe(x, 0, z, [[0, 0], [.22 * s, 0], [.27 * s, .2 * s], [.29 * s, .42 * s], [.27 * s, .64 * s], [.22 * s, .84 * s], [.2 * s, .84 * s], [0, .82 * s]], M.WOOD, W2); L.solids.push({ a: [x - .24 * s, 0, z - .24 * s], b: [x + .24 * s, .84 * s, z + .24 * s], mat: M.WOOD }); }
  shelf(13.1, 12.0, 13.45, 12.8, 1.9, false);
  table(18.1, 10.3, 19.7, 11.1, .78, W3); chair(18.9, 11.5, 0, -1, W3);
  shelf(16.1, 10.3, 16.48, 12.7, 2.55, true); shelf(19.7, 12.6, 20.9, 12.97, 2.2, true);
  lathe(20.3, 0, 8.7, [[0, 0], [.2, 0], [.2, .03], [.04, .08], [.03, .5], [.05, .55]], M.BRASS, [.9, .62, .32]); lathe(20.3, .82, 8.7, [[0, -.27], [.1, -.25], [.19, -.19], [.25, -.1], [.27, 0], [.25, .1], [.19, .19], [.1, .25], [0, .27]], M.GLAZE, [.10, .30, .42]); L.solids.push({ a: [20.08, 0, 8.48], b: [20.52, 1.08, 8.92], mat: M.WOOD });
  // rugs and pictures
  const rug = (x0, z0, x1, z1, t) => B(x0, -.01, z0, x1, .012, z1, M.RUG, t, { hit: false, b: .004 });
  rug(1.5, 3.6, 5.1, 9.4, [.62, .16, .12]); rug(9.3, 1.2, 11.9, 6.6, [.16, .28, .36]); rug(15.3, 2.4, 18.3, 5.6, [.42, .09, .09]); rug(17.3, 9.4, 20.0, 12.2, [.14, .30, .20]);
  const pic = (x0, y0, z0, x1, y1, z1, c) => { const t = .035, X = x1 - x0 < z1 - z0; B(x0, y0, z0, x1, y1, z1, M.WOOD, [.55, .36, .14], { hit: false }); X ? B(x0 - .004, y0 + .05, z0 + .05, x1 + .004, y1 - .05, z1 - .05, M.GLAZE, c, { hit: false, b: 0 }) : B(x0 + .05, y0 + .05, z0 - .004, x1 - .05, y1 - .05, z1 + .004, M.GLAZE, c, { hit: false, b: 0 }); };
  pic(8.12, 1.35, 1.1, 8.16, 2.15, 2.4, [.18, .30, .38]); pic(8.12, 1.25, 5.2, 8.16, 2.3, 6.0, [.42, .24, .10]); pic(8.12, 1.5, 6.4, 8.16, 2.0, 7.0, [.30, .10, .10]); pic(7.84, 1.4, 8.4, 7.88, 2.2, 9.5, [.34, .30, .16]);

  // ---- yard
  L.yard = { a: [-7.5, -7.5], b: [28.5, 20.5] };
  const ST = [.70, .66, .58];
  B(-8, -.5, -8, 29, 1.35, -7.5, M.BRICK, ST, { b: .03 }); B(-8, -.5, 20.5, 29, 1.35, 21, M.BRICK, ST, { b: .03 }); B(-8, -.5, -7.5, -7.5, 1.35, 20.5, M.BRICK, ST, { b: .03 }); B(28.5, -.5, -7.5, 29, 1.35, 20.5, M.BRICK, ST, { b: .03 });
  for (const [x, z, w, d, h] of [[-3.6, 5.2, 1.3, .7, 1.1], [-4.4, 11.5, .9, .9, .9], [3, -3.8, 1.5, .8, 1.0], [12.6, -3.2, .9, .9, .95], [18.8, -4, 1.4, .7, 1.1], [24.3, 6, .8, 1.5, 1.1], [24.5, 12.6, 1, 1, .9], [7.5, 16.4, 1.6, .8, 1.05], [14.6, 17, 1, .9, .9]]) { B(x, -.06, z, x + w, h, z + d, M.WOOD, [.52, .40, .29]); B(x + .05, h, z + .05, x + w - .05, h + .03, z + d - .05, M.WOOD, [.45, .33, .24], { hit: false }); }
  for (const [x, z, h] of [[-6.2, -5.8, 6.5], [-6.4, 1.2, 7.6], [-6.3, 16, 5.4], [6.5, -6.3, 7.2], [14.2, -6.4, 5.9], [22.8, -6.1, 8], [27, 1.6, 6.2], [27.1, 9, 7.3], [26.6, 18.6, 5.6], [2.2, 19.1, 7.1], [11.6, 19.2, 6], [19.4, 19, 7.8]]) {
    lathe(x, -.1, z, [[0, 0], [.13, 0], [.1, .8], [.09, 1]], M.WOOD, [.4, .28, .2]); const s = h / 7; lathe(x, .5, z, [[0, 0], [.4 * s, .15], [.72 * s, .9 * s], [.78 * s, 1.8 * s], [.66 * s, 3.4 * s], [.42 * s, 5 * s], [.17 * s, 6.2 * s], [0, 6.8 * s]], M.LEAF, [.20, .30, .13], { rough: .13 }); L.solids.push({ a: [x - .3, -.1, z - .3], b: [x + .3, h, z + .3], mat: M.LEAF });
  }
  L.spawns = [
    { p: [-6, 7.6], door: 'front' }, { p: [-5.6, 2.6], w: 1 }, { p: [3.5, -6.4], w: 1 }, { p: [10.3, -6.3], w: 1 }, { p: [16.6, -6.4], w: 1 },
    { p: [26.6, 4.6], w: 1 }, { p: [26.5, 11.3] }, { p: [18.2, 18.6], w: 1 }, { p: [10.5, 18.8] }, { p: [4.8, 18.4], w: 1 }, { p: [-5.8, 13], w: 1 }];
  // which opening each spawn uses, as [x,z] at the opening centre
  [[0, 8], [0, 3.4], [3, 0], [10.4, 0], [15.5, 0], [21, 3.7], [21, 11.15], [18.7, 13], [10.55, 13], [4.25, 13], [0, 11]].forEach((e, i) => L.spawns[i].gate = e);
  L.start = { p: [18.4, 0, 6.3], yaw: Math.PI / 2 };
  L.probe = { min: [-3, .25, -3], size: [56, 7, 40], step: .5 };
})();
