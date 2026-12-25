// Shapes: chamfered boxes, turned (lathe) forms, tubes, blended rounded forms.
(function () {
  const G = globalThis.G;
  // one vertex: position 3f, normal 4 x i8, colour 3 x u8 (square root) + material u8
  class Mesh {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.mat = 0; this.tint = [1, 1, 1]; }
    set(mat, tint) { this.mat = mat; this.tint = tint || [1, 1, 1]; return this; }
    v(p, n) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); const t = this.tint, g = this.mat === G.M.GLOW ? .125 : 1; this.c.push(Math.sqrt(Math.min(1, t[0] * g)) * 255, Math.sqrt(Math.min(1, t[1] * g)) * 255, Math.sqrt(Math.min(1, t[2] * g)) * 255, this.mat); return this.p.length / 3 - 1; }
    q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    // chamfered box; the chamfer shares face normals so it shades as a round edge
    box(a, b, e, xf) {
      const d = [0, 1, 2].map(k => b[k] - a[k]), m = Math.min(...d); e = Math.min(e || 0, m * .45);
      const P = (p, n) => this.v(xf ? xf.p(p) : p, xf ? xf.n(n) : n);
      const id = {}; const s = [0, 1];
      for (let ax = 0; ax < 3; ax++) for (const f of s) for (const u of s) for (const w of s) {
        const p = [0, 0, 0], n = [0, 0, 0], A = (ax + 1) % 3, B = (ax + 2) % 3; n[ax] = f ? 1 : -1;
        p[ax] = f ? b[ax] : a[ax]; p[A] = u ? b[A] - e : a[A] + e; p[B] = w ? b[B] - e : a[B] + e;
        const c = [0, 0, 0]; c[ax] = f; c[A] = u; c[B] = w; id[ax + '' + c.join('')] = P(p, n);
      }
      const g = (ax, c) => id[ax + '' + c.join('')];
      for (let ax = 0; ax < 3; ax++) for (const f of s) { const A = (ax + 1) % 3, B = (ax + 2) % 3, k = (u, w) => { const c = [0, 0, 0]; c[ax] = f; c[A] = u; c[B] = w; return g(ax, c); }; f ? this.q(k(0, 0), k(1, 0), k(1, 1), k(0, 1)) : this.q(k(0, 0), k(0, 1), k(1, 1), k(1, 0)); }
      if (e > 0) {
        for (let ax = 0; ax < 3; ax++) { const A = (ax + 1) % 3, B = (ax + 2) % 3; for (const u of s) for (const w of s) { const c = t => { const r = [0, 0, 0]; r[ax] = t; r[A] = u; r[B] = w; return r; }; const q = [g(A, c(0)), g(A, c(1)), g(B, c(1)), g(B, c(0))]; (u ^ w) ? this.q(q[0], q[1], q[2], q[3]) : this.q(q[3], q[2], q[1], q[0]); } }
        for (const x of s) for (const y of s) for (const z of s) { const c = [x, y, z]; (x ^ y ^ z) ? this.i.push(g(0, c), g(1, c), g(2, c)) : this.i.push(g(2, c), g(1, c), g(0, c)); }
      }
      return this;
    }
    // turned form: pts [[r,y],...]; o.sz squashes z, o.seg sides, o.xf transform, o.rough foliage noise
    lathe(pts, o) {
      o = o || {}; const S = o.seg || 24, sz = o.sz || 1, X = o.xf, at = o.at || [0, 0, 0], N = pts.length; const nr = [];
      for (let j = 0; j < N; j++) { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(N - 1, j + 1)]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; nr.push([nx / l, ny / l]); }
      const base = this.p.length / 3;
      for (let j = 0; j < N; j++) for (let k = 0; k <= S; k++) {
        const t = k / S * 6.28318, c = Math.cos(t), s = Math.sin(t); let r = pts[j][0]; if (o.rough) r *= 1 + o.rough * (Math.sin(k * 2.7 + j * 1.9) + Math.sin(k * 5.1 - j * 3.3)) * .7;
        let p = [r * c, pts[j][1], r * s * sz], n = [nr[j][0] * c, nr[j][1], nr[j][0] * s / sz]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
        if (X) { p = X.p(p); n = X.n(n); } this.v([p[0] + at[0], p[1] + at[1], p[2] + at[2]], n);
      }
      for (let j = 0; j < N - 1; j++) for (let k = 0; k < S; k++) { const a = base + j * (S + 1) + k; this.q(a, a + S + 1, a + S + 2, a + 1); }
      return this;
    }
    // smooth finer profile through the points
    turned(pts, o) { const r = [], K = 4; for (let i = 0; i < pts.length - 1; i++) { const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let k = 0; k < K; k++) { const t = k / K, t2 = t * t, t3 = t2 * t; r.push([0, 1].map(c => .5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t2 + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t3))); } } r.push(pts[pts.length - 1]); r.forEach(q => q[0] = Math.max(0, q[0])); return this.lathe(r, o); }
    // surface of a distance field (surface nets)
    field(f, lo, hi, h) {
      const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), [X, Y, Z] = n, V = new Float32Array(X * Y * Z), I = (x, y, z) => x + X * (y + Y * z);
      for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) V[I(x, y, z)] = f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
      const id = new Int32Array(X * Y * Z).fill(-1), g = (p) => { const e = h * .5; const a = f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), b = f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), c = f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
      for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
        let m = 0, sx = 0, sy = 0, sz = 0; const v = [];
        for (let c = 0; c < 8; c++) v.push(V[I(x + (c & 1), y + (c >> 1 & 1), z + (c >> 2))]);
        for (let c = 0; c < 8; c++) for (let b = 0; b < 3; b++) { const d = c | (1 << b); if (d === c) continue; if ((v[c] < 0) !== (v[d] < 0)) { const t = v[c] / (v[c] - v[d]); m++; sx += (c & 1) + (b === 0 ? t : 0); sy += (c >> 1 & 1) + (b === 1 ? t : 0); sz += (c >> 2) + (b === 2 ? t : 0); } }
        if (m) { const p = [lo[0] + (x + sx / m) * h, lo[1] + (y + sy / m) * h, lo[2] + (z + sz / m) * h]; id[I(x, y, z)] = this.v(p, g(p)); }
      }
      for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) {
        const s = V[I(x, y, z)] < 0;
        const e = (d, a, b, c, dd) => { if (s === (V[d] < 0)) return; s ? this.q(a, b, c, dd) : this.q(dd, c, b, a); };
        e(I(x + 1, y, z), id[I(x, y - 1, z - 1)], id[I(x, y, z - 1)], id[I(x, y, z)], id[I(x, y - 1, z)]);
        e(I(x, y + 1, z), id[I(x - 1, y, z - 1)], id[I(x - 1, y, z)], id[I(x, y, z)], id[I(x, y, z - 1)]);
        e(I(x, y, z + 1), id[I(x - 1, y - 1, z)], id[I(x, y - 1, z)], id[I(x, y, z)], id[I(x - 1, y, z)]);
      }
      return this;
    }
    pack() {
      const n = this.p.length / 3, b = new ArrayBuffer(n * 20), d = new DataView(b);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { d.setFloat32(i * 20 + k * 4, this.p[i * 3 + k], true); d.setInt8(i * 20 + 12 + k, Math.round(this.n[i * 3 + k] * 127)); d.setUint8(i * 20 + 16 + k, Math.round(this.c[i * 4 + k])); } d.setUint8(i * 20 + 19, this.c[i * 4 + 3]); }
      return { v: b, i: new Uint32Array(this.i), n: this.i.length };
    }
  }
  G.Mesh = Mesh;
  // rotate/translate helper for parts: euler (x then y then z) and offset
  G.xf = (t, r) => { const [a, b, c] = r || [0, 0, 0], R = v => { let [x, y, z] = v, q; q = y * Math.cos(a) - z * Math.sin(a); z = y * Math.sin(a) + z * Math.cos(a); y = q; q = x * Math.cos(b) + z * Math.sin(b); z = -x * Math.sin(b) + z * Math.cos(b); x = q; q = x * Math.cos(c) - y * Math.sin(c); y = x * Math.sin(c) + y * Math.cos(c); x = q; return [x, y, z]; }; return { p: v => R(v).map((k, i) => k + t[i]), n: R }; };

  const M = G.M;
  G.VASE = [
    [[0, 0], [.055, 0], [.06, .012], [.1, .07], [.13, .15], [.12, .22], [.07, .285], [.045, .32], [.05, .35], [.068, .365], [.055, .36], [0, .3]],
    [[0, 0], [.05, 0], [.055, .01], [.075, .05], [.085, .12], [.075, .2], [.04, .26], [.028, .33], [.03, .42], [.045, .44], [.03, .435], [0, .3]],
    [[0, 0], [.07, 0], [.075, .015], [.12, .09], [.135, .17], [.115, .24], [.085, .27], [.09, .3], [.08, .305], [.03, .33], [.022, .35], [.028, .37], [0, .385]],
    [[0, 0], [.045, 0], [.045, .02], [.085, .06], [.115, .12], [.12, .135], [.108, .12], [.05, .05], [0, .04]]];
  G.buildMeshes = function () {
    const L = G.level, out = {};
    const st = new Mesh();
    for (const b of L.boxes) st.set(b.mat, b.tint).box(b.a, b.b, b.bevel);
    for (const l of L.lathes) { st.set(l.mat, l.tint); l.mat === M.LEAF || l.mat === M.BRICK || l.mat === M.WOOD ? st.lathe(l.pts, { at: l.at, seg: l.mat === M.LEAF ? 40 : 28, rough: l.rough }) : st.turned(l.pts, { at: l.at, seg: 32 }); }
    // ground, roof, kiln door
    st.set(M.GRASS, [.42, .40, .22]); for (const [a, b] of [[[-60, -.3, -60], [80, -.055, 70]]]) st.box(a, b, 0);
    { const y0 = 3.32, y1 = 5.3, o = .7, z0 = -.3 - o, z1 = 13.3 + o, zm = 5.6, x0 = -.3 - o, x1 = 21.3 + o; st.set(M.BRICK, [.42, .20, .14]);
      const nq = (a, b, c, d) => { const u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); n = n.map(v => v / l); st.q(st.v(a, n), st.v(b, n), st.v(c, n), st.v(d, n)); };
      nq([x1, y0, z0], [x0, y0, z0], [x0 + 3, y1, zm], [x1 - 5, y1, zm]); nq([x0, y0, z1], [x1, y0, z1], [x1 - 5, y1, zm], [x0 + 3, y1, zm]); nq([x0, y0, z0], [x0, y0, z1], [x0 + 3, y1, zm], [x0 + 3, y1, zm - .01]); nq([x1, y0, z1], [x1, y0, z0], [x1 - 5, y1, zm], [x1 - 5, y1, zm + .01]);
      st.set(M.WOOD, [.34, .23, .16]).box([x0, y0 - .12, z0], [x1, y0, z1], .02); }
    { const k = L.kilnMouth, X = G.xf([k[0] + .12, k[1] - .1, k[2] - .12], [Math.PI / 2, -.75, 0]); st.set(M.GLOW, [7, 1.9, .3]).lathe([[0, .12], [.24, .11], [.25, .02]], { xf: X, seg: 24 }); st.set(M.STEEL, [.16, .15, .15]).lathe([[.25, 0], [.25, .16], [.34, .16], [.35, .1], [.35, -.1]], { xf: X, seg: 24 }); }
    out.world = st;

    // porcelain people: jointed parts, each around its own pivot, hanging down -y
    const P = [.93, .92, .88], gold = [.98, .68, .28];
    const part = f => { const m = new Mesh(); f(m); return m; };
    const limb = (r0, r1, r2, len) => m => { m.set(M.BRASS, gold).lathe(sph(r0 * .86, 0), { seg: 16 }); m.set(M.PORC, P).turned([[0, -len], [r2 * .8, -len + .005], [r2, -len + .03], [r1 * .92, -len * .72], [r1, -len * .42], [r0 * 1.02, -len * .16], [r0 * .9, -.035], [r0 * .5, -.015], [0, -.012]], { seg: 20 }); };
    function sph(r, y) { const a = []; for (let i = 0; i <= 8; i++) { const t = -Math.PI / 2 + Math.PI * i / 8; a.push([r * Math.cos(t), y + r * Math.sin(t)]); } return a; }
    out.uarm = part(limb(.058, .05, .036, .29)); out.farm = part(limb(.042, .044, .027, .25)); out.thigh = part(limb(.082, .078, .05, .43)); out.shin = part(limb(.054, .06, .034, .41));
    out.hand = part(m => { m.set(M.PORC, P).field((x, y, z) => { const c = (ax, ay, az, bx, by, bz, r) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - r; }; let d = c(0, -.02, 0, 0, -.06, .005, .026); for (let i = 0; i < 4; i++) { const u = -.024 + i * .016; d = Math.min(d, c(u, -.07, .012, u, -.09, .045, .0095), c(u, -.09, .045, u, -.07, .062, .009)); } return Math.min(d, c(.028, -.04, .02, .012, -.065, .06, .01)); }, [-.05, -.12, -.04], [.06, .02, .085], .008); });
    out.foot = part(m => m.set(M.PORC, P).turned([[0, 0], [.03, .003], [.045, .03], [.048, .1], [.04, .17], [.025, .205], [0, .215]], { seg: 16, sz: .72, xf: G.xf([0, -.045, -.05], [Math.PI / 2, 0, 0]) }));
    out.torso = part(m => { m.set(M.PORC, P).turned([[0, -.02], [.1, 0], [.115, .05], [.12, .12], [.155, .24], [.178, .34], [.165, .41], [.1, .455], [.05, .47], [0, .472]], { seg: 32, sz: .66 }); m.set(M.BRASS, gold).turned([[.108, -.005], [.122, .02], [.118, .035]], { seg: 32, sz: .68 }).turned([[.052, .455], [.056, .48], [.05, .495]], { seg: 20 }); });
    out.pelvis = part(m => m.set(M.PORC, P).turned([[0, -.13], [.06, -.12], [.13, -.06], [.142, 0], [.115, .06], [.08, .085], [0, .09]], { seg: 28, sz: .74 }));
    out.head = part(m => {   // a smooth mask with brow, nose ridge and two lit eye slits
      m.set(M.PORC, P).field((x, y, z) => { const e = (cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c); return (k - 1) * Math.min(rx, ry, rz); }; const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }; let d = e(0, .125, -.005, .083, .112, .096); d = sm(d, e(0, .055, .035, .05, .05, .055), .05); d = sm(d, e(0, .105, .093, .011, .036, .018), .025); d = sm(d, e(0, .152, .075, .055, .012, .022), .03); d = sm(d, Math.max(Math.hypot(x, z) - .04, Math.abs(y + .01) - .04), .03); for (const s of [-1, 1]) { const q = Math.max(Math.abs(x - s * .034) - .021, Math.abs(y - .128 - s * (x - s * .034) * .18) - .0065, -(z - .04)); d = Math.max(d, -q); } return Math.max(d, -e(0, .125, 0, .068, .09, .078)); }, [-.1, -.06, -.12], [.1, .26, .13], .0085);
      m.set(M.GLOW, [7, 3.1, .9]).lathe(sph(.058, .125), { seg: 14 });
      m.set(M.BRASS, gold); for (let i = 0; i < 5; i++) { const a = (i - 2) * .42; m.lathe([[.006, 0], [.009, .03], [.003, .07 + (i === 2 ? .035 : i % 2 * .012)], [0, .075 + (i === 2 ? .035 : i % 2 * .012)]], { seg: 8, xf: G.xf([Math.sin(a) * .07, .125 + Math.cos(a) * .105, -.01], [0, 0, -a]) }); }
    });
    out.lance = part(m => { m.set(M.WOOD, [.30, .17, .11]).lathe([[0, -.3], [.022, -.29], [.024, -.1], [.02, .1], [0, .11]], { seg: 14, xf: G.xf([0, 0, 0], [Math.PI / 2, 0, 0]) }); m.set(M.BRASS, gold).turned([[0, .1], [.03, .1], [.034, .14], [.02, .19], [.017, .4], [.021, .46], [.038, .56], [.03, .555], [.012, .47]], { seg: 18, xf: G.xf([0, 0, 0], [Math.PI / 2, 0, 0]) }); m.set(M.GLOW, [7, 2.6, .6]).lathe(sph(.017, 0), { seg: 12, at: [0, 0, .53] }); });
    out.plate = part(m => m.set(M.PORC, P).turned([[0, .05], [.16, .048], [.22, .035], [.34, 0], [.42, -.045], [.43, -.055], [.42, -.06], [.32, -.02], [.2, .015], [0, .03]], { seg: 48, xf: G.xf([0, 0, 0], [Math.PI / 2, 0, 0]) }));
    G.VASE.forEach((v, i) => out['vase' + i] = part(m => m.set(M.PORC, P).turned(v, { seg: 28 })));
    // shards: curved broken plates of three sizes
    for (let k = 0; k < 3; k++) out['shard' + k] = part(m => { m.set(M.PORC, P); const n = 5 + k, pt = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.sin(i * 7.7 + k) * .35, r = .5 * (.65 + .35 * Math.sin(i * 3.1 + k * 2)); pt.push([Math.cos(a) * r, Math.sin(a) * r * .8]); } const z = (x, y) => -.35 * (x * x + y * y), T = .055; const f = pt.map(p => m.v([p[0], p[1], z(...p) + T], [p[0] * .6, p[1] * .6, .8])), b = pt.map(p => m.v([p[0] * .94, p[1] * .94, z(...p) - T], [-p[0] * .6, -p[1] * .6, -.8])); const c = m.v([0, 0, T], [0, 0, 1]), d = m.v([0, 0, -T], [0, 0, -1]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.i.push(c, f[i], f[j], d, b[j], b[i]); const e = [(pt[i][0] + pt[j][0]), (pt[i][1] + pt[j][1]), 0], l = Math.hypot(...e) || 1, N = e.map(v => v / l); const A = m.v([pt[i][0], pt[i][1], z(...pt[i]) + T], N), B = m.v([pt[j][0], pt[j][1], z(...pt[j]) + T], N), C = m.v([pt[j][0] * .94, pt[j][1] * .94, z(...pt[j]) - T], N), D = m.v([pt[i][0] * .94, pt[i][1] * .94, z(...pt[i]) - T], N); m.q(A, D, C, B); } });
    out.splinter = part(m => m.set(M.WOOD, [.72, .50, .30]).box([-.5, -.06, -.03], [.5, .06, .03], .01));
    out.chunk = part(m => m.set(M.PLASTER, [.8, .74, .62]).box([-.5, -.4, -.2], [.5, .4, .2], .08));
    out.shell = part(m => m.set(M.BRASS, gold).lathe([[0, 0], [.0055, 0], [.0055, .003], [.0045, .005], [.005, .006], [.005, .026], [.0035, .03], [0, .03]], { seg: 10 }));
    out.bolt = part(m => m.set(M.GLOW, [8, 3.2, .8]).lathe([[0, -.22], [.012, -.1], [.028, .02], [.02, .055], [0, .07]], { seg: 10, xf: G.xf([0, 0, 0], [Math.PI / 2, 0, 0]) }));
    out.mark = part(m => m.set(M.FLAT, [.045, .04, .035]).lathe([[0, .0015], [.018, .0015], [.03, .0005]], { seg: 9, rough: .2 }));
    out.emberCore = part(m => m.set(M.GLOW, [8, 2.7, .5]).turned([[0, -.13], [.07, -.1], [.12, 0], [.085, .1], [.03, .18], [0, .22]], { seg: 20 }));
    out.cage = part(m => { m.set(M.BRASS, gold); for (let i = 0; i < 5; i++) { const pr = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = i / 5 * 6.283 + t * 1.3, r = .055 + .15 * Math.sin(Math.PI * Math.min(1, t * .93 + .04)); pr.push([Math.cos(a) * r, -.2 + t * .5, Math.sin(a) * r]); } for (let k = 0; k < 12; k++) tube(m, pr[k], pr[k + 1], .0085, .0085); } m.turned([[0, .28], [.03, .285], [.045, .31], [.02, .335], [.026, .36], [0, .39]], { seg: 16 }); });
    out.charge = part(m => { m.set(M.PORC, [.9, .25, .16]).turned([[0, -.06], [.05, -.058], [.085, -.03], [.095, 0], [.085, .03], [.05, .058], [0, .06]], { seg: 28 }); m.set(M.BRASS, gold).turned([[.096, -.012], [.102, 0], [.096, .012]], { seg: 28 }).lathe([[.02, .055], [.024, .075], [0, .08]], { seg: 14 }); m.set(M.GLOW, [8, 1.4, .3]).lathe(sph(.012, .08), { seg: 10 }); });

    function tube(m, a, b, r0, r1) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), y = d.map(v => v / l), h = Math.abs(y[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let x = [h[1] * y[2] - h[2] * y[1], h[2] * y[0] - h[0] * y[2], h[0] * y[1] - h[1] * y[0]]; const q = Math.hypot(...x); x = x.map(v => v / q); const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const R = v => [0, 1, 2].map(i => x[i] * v[0] + y[i] * v[1] + z[i] * v[2]); m.lathe([[r0, 0], [r1, l]], { seg: 8, xf: { p: v => R(v).map((k, i) => k + a[i]), n: R } }); }

    // ---- first person: forward is -z, right +x. Rifle origin at the grip.
    const A = Math.PI / 2, fz = (x, y, z) => G.xf([x, y, z], [-A, 0, 0]);   // lathe pointing forward
    out.rifle = part(m => {
      const GL = [.93, .90, .88], DK = [.12, .12, .135], SL = [.42, .42, .45];
      m.set(M.GLAZE, GL).box([-.026, -.012, -.17], [.026, .062, .12], .012).box([-.024, -.004, -.46], [.024, .05, -.17], .014).box([-.021, -.055, .12], [.021, .045, .30], .016).box([-.0235, -.085, .27], [.0235, .055, .315], .01);
      m.set(M.STEEL, DK).box([-.0145, .058, -.44], [.0145, .072, .1], .004); for (let i = 0; i < 17; i++) m.box([-.0165, .069, -.43 + i * .031], [.0165, .077, -.415 + i * .031], .002);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.box([s * .0245 - .002, .012, -.43 + i * .042], [s * .0245 + .002, .034, -.405 + i * .042], .001);
      m.box([-.0275, .008, -.10], [-.024, .040, -.01], .002).box([.024, .012, -.09], [.0285, .036, .0], .002);
      m.set(M.STEEL, SL).lathe([[0, 0], [.011, 0], [.011, .10], [.0165, .105], [.0175, .165], [.0165, .17], [.008, .17], [.006, .1]], { seg: 20, xf: fz(0, .024, -.45) });
      m.set(M.BRASS, gold).lathe([[.0178, .118], [.0185, .121], [.0178, .124]], { seg: 20, xf: fz(0, .024, -.45) }).box([-.0265, -.0135, -.06], [.0265, -.009, .02], .002);
      const g = G.xf([0, -.012, .055], [.32, 0, 0]); m.set(M.CLOTH, [.10, .08, .075]).box([-.0175, -.105, -.024], [.0175, .01, .024], .012, g);
      for (let i = 0; i < 6; i++) m.set(M.GLAZE, GL).box([-.0125, -.028 - i * .024 - .024, -.036], [.0125, -.026 - i * .024, .022], .004, G.xf([0, .0, -.09 - i * i * .0011], [-.04 * i, 0, 0]));
      m.set(M.STEEL, DK).box([-.004, -.045, -.022], [.004, -.041, .034], .001).box([-.004, -.045, -.026], [.004, -.01, -.022], .001).box([-.003, -.034, .004], [.003, -.008, .010], .001);
      // holographic sight frame, open window
      const y = .077; m.set(M.GLAZE, GL).box([-.022, y, -.10], [.022, y + .011, -.02], .004).box([-.0325, y + .008, -.092], [-.0285, y + .076, -.056], .0018).box([.0285, y + .008, -.092], [.0325, y + .076, -.056], .0018).box([-.0325, y + .073, -.092], [.0325, y + .0775, -.056], .002).box([-.0325, y + .006, -.092], [.0325, y + .011, -.056], .002);
      m.set(M.BRASS, gold).lathe([[0, 0], [.006, 0], [.006, .003], [0, .004]], { seg: 12, xf: G.xf([.0325, y + .02, -.068], [0, 0, -A]) }).lathe([[0, 0], [.006, 0], [.006, .003], [0, .004]], { seg: 12, xf: G.xf([.0325, y + .036, -.074], [0, 0, -A]) });
    });
    out.pistol = part(m => {
      const GL = [.75, .05, .05]; m.set(M.GLAZE, GL).box([-.0135, .012, -.165], [.0135, .044, .03], .007).box([-.0125, -.008, -.13], [.0125, .014, .022], .005).box([-.0135, -.105, -.022], [.0135, .0, .024], .009, G.xf([0, 0, .012], [.22, 0, 0]));
      m.set(M.STEEL, [.5, .5, .53]).lathe([[0, 0], [.0085, 0], [.0085, .012], [.005, .012]], { seg: 16, xf: fz(0, .027, -.163) }).box([-.003, .042, -.155], [.003, .051, -.145], .001).box([-.0095, .042, .008], [-.003, .051, .018], .001).box([.003, .042, .008], [.0095, .051, .018], .001);
      m.set(M.STEEL, [.15, .15, .16]).box([-.003, -.036, -.055], [.003, -.032, -.012], .001).box([-.003, -.036, -.058], [.003, -.006, -.054], .001).box([-.0025, -.028, -.03], [.0025, -.006, -.025], .001); for (let i = 0; i < 5; i++) m.box([-.0142, .018, .0 + i * .005], [.0142, .038, .002 + i * .005], .0005);
      m.set(M.BRASS, gold).box([-.0145, .009, -.13], [.0145, .0125, .02], .001);
    });
    // gloved hands and sleeves
    const cap = (x, y, z, a, b, r0, r1) => { const px = x - a[0], py = y - a[1], pz = z - a[2], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (r0 + (r1 - r0) * t); };
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
    function hand(s, wrist) { return m => { // s: +1 right hand gripping round a vertical grip at the origin
      const F = (x, y, z) => { x *= s; let d = cap(x, y, z, [.026, -.02, .03], [.026, -.075, .036], .021, .02); d = smin(d, cap(x, y, z, [.02, -.03, .045], wrist, .024, .029), .03);
        for (let i = 0; i < 4; i++) { const Y = -.018 - i * .0205; const r = .0112 - i * .0006; let f = cap(x, y, z, [.03, Y, .018], [.027, Y - .002, -.026], r + .001, r); f = Math.min(f, cap(x, y, z, [.027, Y - .002, -.026], [-.004, Y - .003, -.040], r, r * .97)); f = Math.min(f, cap(x, y, z, [-.004, Y - .003, -.040], [-.026, Y - .003, -.018], r * .97, r * .85)); d = smin(d, f, .008); }
        let t = cap(x, y, z, [.02, -.004, .036], [-.012, .008, .022], .0135, .012); t = smin(t, cap(x, y, z, [-.012, .008, .022], [-.030, .004, -.012], .012, .0095), .006); return smin(d, t, .012); };
      m.set(M.CLOTH, [.30, .155, .085]).field(F, [Math.min(-.05, s * wrist[0] - .045), wrist[1] - .035, -.06], [Math.max(.06, s * wrist[0] + .045), .03, wrist[2] + .035], .0042);
      const w = [s * wrist[0], wrist[1], wrist[2]], dir = [w[0] - s * .02, w[1] + .03, w[2] - .045], l = Math.hypot(...dir), e = w.map((v, i) => v + dir[i] / l * .34); m.set(M.CLOTH, [.10, .16, .24]); tube(m, w.map((v, i) => v - dir[i] / l * .012), w.map((v, i) => v + dir[i] / l * .05), .037, .041); tube(m, w.map((v, i) => v + dir[i] / l * .05), e, .041, .062); m.set(M.BRASS, gold); tube(m, w.map((v, i) => v + dir[i] / l * .012), w.map((v, i) => v + dir[i] / l * .02), .0395, .0398);
    }; }
    out.handR = part(hand(1, [.045, -.075, .125])); out.handL = part(hand(-1, [.075, -.10, .10]));
    const r = {}; for (const k in out) r[k] = out[k].pack(); return r;
  };
})();
