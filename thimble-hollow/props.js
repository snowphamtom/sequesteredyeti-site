/* Thimble Hollow props. Static parts are merged per colour, cached by key, and shared between instances. */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  // ---------- palette ----------
  const C = {
    wood: 0xc9803f, woodD: 0x8e4f28, woodL: 0xeab56f, cream: 0xfff0d2, white: 0xfdfbff, red: 0xe2463f, coral: 0xff7f5e,
    gold: 0xffc23d, teal: 0x2fa79b, tealD: 0x1f7275, blue: 0x4a90d9, sky: 0x9bdcf5, green: 0x4fa55a, greenD: 0x2f7d50, lime: 0x9ccf57,
    pink: 0xff9db5, plum: 0x8a4fa3, plumD: 0x5b2f75, lav: 0xb9a2ee, ink: 0x35263f, iron: 0x4d4a5e, brick: 0xc8604a, brickD: 0x9c4237,
    berry: 0xd42a5b, jam: 0xc2204f, glow: 0xffb347, snow: 0xeef6ff
  };
  // ---------- caches ----------
  const mats = {}, geos = {}, bakes = {};
  function mat(c, o) {
    o = o || '';
    const k = c + o;
    if (mats[k]) return mats[k];
    const p = { color: c, roughness: 0.85, metalness: 0 };
    if (o === 'glow') { p.emissive = c; p.emissiveIntensity = 0.75; }
    if (o === 'glass') { p.transparent = true; p.opacity = 0.26; p.roughness = 0.2; p.depthWrite = false; }
    if (o === 'bubble') { p.transparent = true; p.opacity = 0.65; p.roughness = 0.15; }
    if (o === 'wet') p.roughness = 0.28;
    return (mats[k] = new T.MeshStandardMaterial(p));
  }
  const geo = (k, f) => geos[k] || (geos[k] = f());
  function boxGeo(w, h, d, r) {
    if (r === undefined) r = Math.min(0.09, Math.min(w, h, d) * 0.32);
    return geo('b' + [w, h, d, r].map(n => n.toFixed(3)), () => {
      if (Math.min(w, h, d) < 0.111) return new T.BoxGeometry(w, h, d);
      const g = new T.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, nn = g.attributes.normal, H = [w / 2, h / 2, d / 2], n = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        const a = [p.getX(i), p.getY(i), p.getZ(i)];
        n.set(...a.map(v => abs(v) > 0.9 ? Math.sign(v) : 0)).normalize();
        const q = a.map((v, j) => Math.sign(v) * (H[j] - r) + r * n.getComponent(j));
        p.setXYZ(i, q[0], q[1], q[2]); nn.setXYZ(i, n.x, n.y, n.z);
      }
      return g;
    });
  }
  // ---------- part builder ----------
  function Kit() { this.parts = []; this.m = new T.Matrix4(); }
  Kit.prototype = {
    put(g, c, x, y, z, rx, ry, rz, sx, sy, sz, o) {
      const M = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0),
        new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
      this.parts.push({ g, c, o: o || '', M: M.premultiply(this.m) }); return this;
    },
    at(x, y, z, ry, f, rx, rz) {
      const old = this.m;
      this.m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)).setPosition(x, y, z).premultiply(old);
      f(this); this.m = old; return this;
    },
    box(w, h, d, c, x, y, z, rx, ry, rz, o) { return this.put(boxGeo(w, h, d), c, x, y, z, rx, ry, rz, 1, 1, 1, o); },
    cyl(a, b, h, c, x, y, z, rx, ry, rz, o, n) {
      n = n || 14; return this.put(geo('c' + [a, b, h, n], () => new T.CylinderGeometry(a, b, h, n)), c, x, y, z, rx, ry, rz, 1, 1, 1, o);
    },
    sph(r, c, x, y, z, sx, sy, sz, o, lo, rx, ry, rz) {
      const n = lo === 2 ? 6 : lo ? 8 : 12; return this.put(geo('s' + n, () => new T.SphereGeometry(1, n, lo === 2 ? 4 : lo ? 5 : 8)), c, x, y, z, rx, ry, rz, r * (sx || 1), r * (sy || 1), r * (sz || 1), o);
    },
    tor(R, r, c, x, y, z, rx, ry, rz, arc, o, n) {
      arc = arc || TAU; n = n || 16; return this.put(geo('t' + [R, r, arc, n], () => new T.TorusGeometry(R, r, 5, n, arc)), c, x, y, z, rx, ry, rz, 1, 1, 1, o);
    },
    lat(pts, c, x, y, z, rx, ry, rz, o, n) {
      n = n || 16; return this.put(geo('l' + n + pts, () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n)), c, x, y, z, rx, ry, rz, 1, 1, 1, o);
    },
    star(R, d, c, x, y, z, rx, ry, rz, o) {
      return this.put(geo('star' + [R, d], () => {
        const s = new T.Shape();
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, r = i % 2 ? R * 0.52 : R; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); }
        return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
      }), c, x, y, z, rx, ry, rz, 1, 1, 1, o);
    },
    moon(R, d, c, x, y, z, rx, ry, rz, o) {
      return this.put(geo('moon' + [R, d], () => {
        const s = new T.Shape(); s.absarc(0, 0, R, 0.65, TAU - 0.65, false);
        const px = R * 0.5, py = R * sin(0.65), r2 = Math.hypot(R * cos(0.65) - px, py), a = Math.atan2(py, R * cos(0.65) - px);
        s.absarc(px, 0, r2, TAU - a, a, true);
        return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, -d / 2);
      }), c, x, y, z, rx, ry, rz, 1, 1, 1, o);
    }
  };
  function merge(parts) {
    const gs = parts.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); return g.applyMatrix4(p.M); });
    let n = 0; gs.forEach(g => (n += g.attributes.position.count));
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach(g => { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.computeBoundingSphere(); return g;
  }
  // Build once per key, then hand out fresh groups that share geometry and materials.
  function bake(key, fn, flat) {
    if (!bakes[key]) {
      const k = new Kit(), by = new Map(); fn(k);
      k.parts.forEach(p => { const m = mat(p.c, p.o); if (!by.has(m)) by.set(m, { o: p.o, l: [] }); by.get(m).l.push(p); });
      bakes[key] = [...by].map(([m, v]) => ({ m, o: v.o, g: merge(v.l) }));
    }
    const G = new T.Group();
    bakes[key].forEach(b => {
      const q = new T.Mesh(b.g, b.m);
      q.castShadow = !flat && b.o !== 'glass' && b.o !== 'glow'; q.receiveShadow = b.o !== 'glow';
      if (b.o === 'glass') q.renderOrder = 2;
      G.add(q);
    });
    return G;
  }
  const wrap = (...kids) => { const g = new T.Group(); kids.forEach(k => g.add(k)); return g; };
  const set = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const idx = (i, n) => ((Math.floor(i || 0) % n) + n) % n;

  // ---------- furniture ----------
  function crate(k, s, c, trim) {
    k.box(s * 0.92, s * 0.92, s * 0.92, c, 0, s / 2, 0);
    const e = s / 2 - 0.045;
    [[-e, -e], [e, -e], [-e, e], [e, e]].forEach(p => k.box(0.1, s, 0.1, trim, p[0], s / 2, p[1]));
    [-e, e].forEach(v => { k.box(s, 0.1, 0.1, trim, 0, s - 0.05, v); k.box(0.1, 0.1, s, trim, v, s - 0.05, 0); });
    k.box(s * 1.08, 0.08, 0.05, trim, 0, s / 2, s / 2 - 0.02, 0, 0, 0.72);
  }
  function books(k, x0, x1, y, z, seed) {
    const cs = [C.red, C.teal, C.gold, C.plum, C.cream]; let x = x0, i = seed;
    while (x < x1 - 0.1) { const h = 0.26 + ((i * 7) % 4) * 0.03; k.box(0.12, h, 0.3, cs[i % 5], x + 0.07, y + h / 2, z, 0, 0, i % 5 === 3 ? 0.12 : 0); x += 0.145; i++; }
  }
  const F = [
    k => { // crate stack
      k.at(-0.38, 0, 0.1, 0.08, q => crate(q, 0.74, C.wood, C.woodD));
      k.at(0.4, 0, -0.12, -0.12, q => crate(q, 0.7, C.teal, C.woodL));
      k.at(-0.2, 0.74, -0.06, 0.4, q => crate(q, 0.58, C.woodL, C.red));
      k.sph(0.13, C.red, 0.42, 0.8, -0.2).sph(0.13, C.gold, 0.58, 0.8, -0.04).sph(0.13, C.red, 0.35, 0.8, 0.06);
    },
    k => { // barrel
      k.lat([[0, 0], [0.5, 0], [0.64, 0.32], [0.68, 0.62], [0.64, 0.94], [0.52, 1.24], [0.46, 1.24], [0.46, 1.16], [0, 1.16]], C.wood, 0, 0, 0, 0, 0, 0, '', 18);
      [[0.2, 0.6], [0.44, 0.675], [0.82, 0.675], [1.06, 0.605]].forEach(h => k.tor(h[1], 0.04, C.iron, 0, h[0], 0, PI / 2, 0, 0, 0, '', 20));
      [-0.22, 0, 0.22].forEach(x => k.box(0.03, 0.03, 0.8, C.woodD, x, 1.165, 0));
      k.cyl(0.1, 0.1, 0.12, C.red, 0.1, 1.2, 0.12).cyl(0.06, 0.06, 0.2, C.gold, 0, 0.5, 0.74, PI / 2).box(0.22, 0.07, 0.07, C.red, 0, 0.6, 0.78);
    },
    k => { // armchair
      k.box(1.3, 0.42, 1.2, C.red, 0, 0.33, 0).box(1.2, 0.95, 0.36, C.red, 0, 0.95, -0.5, -0.1).sph(0.2, C.red, -0.5, 1.3, -0.53).sph(0.2, C.red, 0.5, 1.3, -0.53);
      [-0.6, 0.6].forEach(x => k.box(0.34, 0.42, 1.16, C.brickD, x, 0.62, 0.02).cyl(0.2, 0.2, 1.2, C.red, x, 0.82, 0.02, PI / 2));
      k.box(0.86, 0.2, 0.86, C.cream, 0, 0.6, 0.14).box(0.48, 0.44, 0.18, C.gold, 0.12, 0.88, -0.2, -0.35, 0, 0.2);
      [[-.5, .45], [.5, .45], [-.5, -.45], [.5, -.45]].forEach(p => k.cyl(0.09, 0.06, 0.16, C.woodD, p[0], 0.08, p[1], 0, 0, 0, '', 8));
      k.sph(0.05, C.gold, -0.25, 1.1, -0.28, 1, 1, 1, '', 1).sph(0.05, C.gold, 0.35, 1.1, -0.28, 1, 1, 1, '', 1);
    },
    k => { // bookcase
      k.box(1.5, 1.24, 0.14, C.woodD, 0, 0.64, -0.33);
      [-0.7, 0.7].forEach(x => k.box(0.14, 1.26, 0.74, C.wood, x, 0.64, 0));
      [0.08, 0.64, 1.22].forEach((y, i) => k.box(i === 2 ? 1.6 : 1.44, 0.13, i === 2 ? 0.84 : 0.74, C.wood, 0, y, 0));
      books(k, -0.62, 0.2, 0.14, 0.14, 0); books(k, -0.2, 0.6, 0.7, 0.14, 3);
      k.sph(0.17, C.teal, 0.42, 0.31, 0.16).sph(0.15, C.coral, -0.42, 0.85, 0.16);
      k.box(0.42, 0.09, 0.3, C.teal, -0.46, 1.33, 0.05, 0, 0.3).box(0.36, 0.08, 0.26, C.gold, -0.46, 1.41, 0.05, 0, -0.1);
      k.cyl(0.14, 0.1, 0.14, C.red, 0.46, 1.35, 0, 0, 0, 0, '', 10).sph(0.15, C.lime, 0.46, 1.42, 0, 1.2, .52, 1.2, '', 1);
    },
    k => { // potted fir
      k.cyl(0.42, 0.3, 0.36, C.red, 0, 0.18, 0).tor(0.41, 0.06, C.gold, 0, 0.35, 0, PI / 2).cyl(0.1, 0.1, 0.3, C.woodD, 0, 0.42, 0, 0, 0, 0, '', 8);
      [[0.76, 0.44, 0.46], [0.6, 0.42, 0.76], [0.42, 0.42, 1.06]].forEach((l, i) => {
        k.lat([[0, 0.03], [l[0] * .9, 0], [l[0], 0.07], [l[0] * 0.45, l[1] * .62], [0, l[1]]], i % 2 ? C.green : C.greenD, 0, l[2] - 0.08, 0, 0, i * .4, 0, '', 12);
        const cs = [C.gold, C.red, C.sky];
        for (let j = 0; j < 5 - i; j++) { const a = j / (5 - i) * TAU + i * 0.7 + 0.5; k.sph(0.075, cs[(i + j) % 3], cos(a) * l[0] * 0.86, l[2] + 0.04, sin(a) * l[0] * 0.86, 1, 1, 1, '', 1); }
      });
      k.star(0.17, 0.08, C.gold, 0, 1.34, 0.06, -0.8, 0, 0, 'glow');
    },
    k => { // stove
      k.box(1.3, 0.9, 1.05, C.teal, 0, 0.58, 0).box(1.46, 0.13, 1.2, C.iron, 0, 1.06, 0).box(1.36, 0.14, 1.1, C.tealD, 0, 0.16, 0);
      k.box(0.82, 0.5, 0.08, C.iron, 0, 0.58, 0.53).box(0.6, 0.3, 0.06, C.glow, 0, 0.58, 0.56, 0, 0, 0, 'glow');
      [-0.15, 0.15].forEach(x => k.box(0.05, 0.32, 0.05, C.iron, x, 0.58, 0.6));
      k.tor(0.21, 0.035, C.coral, 0.36, 1.14, 0.24, PI / 2, 0, 0, 0, 'glow');
      k.cyl(0.27, 0.25, 0.24, C.red, -0.34, 1.25, 0.14).cyl(0.22, 0.22, 0.03, C.gold, -0.34, 1.36, 0.14).tor(0.27, 0.035, C.cream, -0.34, 1.36, 0.14, PI / 2);
      k.cyl(0.15, 0.15, 0.34, C.iron, 0.38, 1.28, -0.34).tor(0.15, 0.045, C.gold, 0.38, 1.42, -0.34, PI / 2);
      k.sph(0.06, C.gold, -0.54, 0.58, 0.55, 1, 1, 1, '', 1).sph(0.06, C.gold, 0.54, 0.58, 0.55, 1, 1, 1, '', 1);
    },
    k => { // toy chest, lid ajar
      k.box(1.46, 0.62, 0.95, C.blue, 0, 0.36, 0.1);
      [-0.5, 0.5].forEach(x => k.box(0.16, 0.66, 1.0, C.gold, x, 0.36, 0.1));
      k.box(1.3, 0.04, 0.78, C.ink, 0, 0.675, 0.1).box(1.54, 0.12, 1.02, C.woodD, 0, 0.09, 0.1);
      k.at(0, 0.7, -0.38, 0, q => { q.box(1.5, 0.2, 0.84, C.coral, 0, 0, 0.36); q.box(1.3, 0.04, 0.68, C.cream, 0, -0.1, 0.38); [-0.5, 0.5].forEach(x => q.box(0.16, 0.24, 0.88, C.gold, x, 0.01, 0.36)); }, -1.3);
      k.star(0.16, 0.08, C.gold, 0, 0.42, 0.6);
      k.sph(0.23, C.red, -0.38, 0.78, 0.12).tor(0.23, 0.035, C.cream, -0.38, 0.78, 0.12, 1.2, 0.3);
      k.box(0.3, 0.3, 0.3, C.lime, 0.06, 0.78, 0.22, 0.3, 0.5).lat([[0, 0], [0.2, 0], [0.03, 0.42], [0, 0.42]], C.plum, 0.45, 0.66, 0.12, 0.2, 0, -0.3);
      k.sph(0.07, C.cream, 0.57, 1.08, 0.2, 1, 1, 1, '', 1);
    },
    k => { // round table with cake
      k.lat([[0.66, 0.36], [0.74, 0.4], [0.75, 0.72], [0.7, 0.78], [0, 0.78]], C.cream, 0, 0, 0, 0, 0, 0, '', 20).cyl(0.14, 0.14, 0.6, C.woodD, 0, 0.32, 0).cyl(0.42, 0.5, 0.1, C.woodD, 0, 0.05, 0);
      for (let i = 0; i < 10; i++) k.sph(0.11, C.red, cos(i / 10 * TAU) * 0.69, 0.4, sin(i / 10 * TAU) * 0.69, 1, 1, 1, '', 1);
      k.cyl(0.46, 0.46, 0.04, C.teal, 0, 0.8, 0).cyl(0.36, 0.36, 0.24, C.pink, 0, 0.94, 0).cyl(0.22, 0.22, 0.2, C.white, 0, 1.16, 0).tor(0.34, 0.06, C.white, 0, 1.05, 0, PI / 2).tor(0.2, 0.045, C.pink, 0, 1.25, 0, PI / 2, 0, 0, 0, '', 12);
      k.sph(0.11, C.red, 0, 1.34, 0);
      for (let i = 0; i < 6; i++) k.sph(0.055, C.red, cos(i / 6 * TAU) * 0.3, 1.11, sin(i / 6 * TAU) * 0.3, 1, 1, 1, '', 1);
    },
    k => { // chubby short clock
      k.box(1.0, 0.22, 0.8, C.woodD, 0, 0.11, 0).box(0.78, 0.8, 0.6, C.wood, 0, 0.58, -0.02).box(0.5, 0.5, 0.06, C.ink, 0, 0.5, 0.29).sph(0.13, C.gold, 0.07, 0.44, 0.34, 1, 1, 0.5).box(0.04, 0.3, 0.04, C.gold, 0.03, 0.62, 0.34, 0, 0, 0.2);
      k.at(0, 0.93, 0.02, 0, q => {
        q.cyl(0.5, 0.5, 0.42, C.woodD, 0, 0, 0, PI / 2, 0, 0, '', 18).tor(0.46, 0.07, C.gold, 0, 0, 0.2, 0, 0, 0, 0, '', 20).cyl(0.43, 0.43, 0.05, C.cream, 0, 0, 0.21, PI / 2, 0, 0, '', 18);
        for (let i = 0; i < 4; i++) q.box(0.07, 0.07, 0.04, C.red, cos(i * PI / 2) * 0.32, sin(i * PI / 2) * 0.32, 0.25);
        q.box(0.07, 0.28, 0.04, C.ink, 0, 0.12, 0.26).box(0.07, 0.2, 0.04, C.ink, 0.07, -0.04, 0.26, 0, 0, 1.1).sph(0.06, C.red, 0, 0, 0.27, 1, 1, 1, '', 1);
      }, -0.4);
      [-0.36, 0.36].forEach(x => k.sph(0.11, C.gold, x, 1.29, -0.16));
    },
    k => { // woodpile
      let n = 0;
      [[-0.5, .27], [0, .27], [0.5, .27], [-0.25, .7], [0.25, .7], [0, 1.13]].forEach(p => {
        const z = (n % 3 - 1) * 0.05, c = n % 2 ? C.wood : C.woodD; n++;
        k.cyl(0.26, 0.26, 1.36, c, p[0], p[1], z, PI / 2, 0, 0, '', 10).cyl(0.2, 0.2, 1.39, C.woodL, p[0], p[1], z, PI / 2, 0, 0, '', 10).cyl(0.1, 0.1, 1.41, C.wood, p[0], p[1], z, PI / 2, 0, 0, '', 8);
      });
      k.sph(0.3, C.snow, 0, 1.34, -0.25, 0.75, 0.3, 1.35).sph(0.22, C.snow, 0.42, 0.92, 0.2, .75, 0.3, 1.5).sph(0.2, C.snow, -0.42, .92, -0.1, .75, .3, 1.5);
      k.sph(0.06, C.red, 0.06, 1.42, 0.4, 1, 1, 1, '', 1).sph(0.06, C.red, -0.06, 1.42, 0.44, 1, 1, 1, '', 1).sph(0.14, C.green, 0.13, 1.39, 0.48, 1, .3, .5, '', 1).sph(0.14, C.green, -0.15, 1.39, 0.5, 1, .3, .5, '', 1);
    }
  ];

  // ---------- snowcap ----------
  const CAPS = [C.red, C.teal, C.gold, C.plum, C.coral, C.blue]; let capN = 0;
  function snowcap(i) {
    const c = CAPS[idx(i === undefined ? capN++ : i, CAPS.length)], r = new T.Group(), inner = new T.Group();
    const body = bake('sc-body', k => k.sph(0.27, C.white, 0, 0.27, 0, 1, 0.98, 1).sph(0.06, C.white, -0.27, 0.22, 0.06, 1, 1.3, 1, '', 1).sph(0.06, C.white, 0.27, 0.22, 0.06, 1, 1.3, 1, '', 1));
    const face = bake('sc-face', k => {
      [-1, 1].forEach(s => k.sph(0.06, C.ink, s * 0.11, 0.33, 0.235, 1, 1.35, 0.6).sph(0.022, C.white, s * 0.11 + 0.018, 0.375, 0.262, 1, 1, 1, '', 1).sph(0.045, C.pink, s * 0.18, 0.235, 0.205, 1, 0.7, 0.6, '', 1));
    });
    const feet = bake('sc-feet', k => [-1, 1].forEach(s => k.sph(0.08, C.coral, s * 0.12, 0.05, 0.08, 1, 0.65, 1.4, '', 1)));
    const cap = bake('sc-cap' + c, k => {
      k.lat([[0, 0.05], [0.3, 0.02], [0.41, 0], [0.425, 0.06], [0.36, 0.2], [0.22, 0.31], [0, 0.35]], c, 0, 0, 0, 0, 0, 0, '', 18).tor(0.35, 0.035, C.cream, 0, 0.01, 0, PI / 2);
      k.sph(0.095, C.cream, 0.02, 0.335, 0, 1, 0.4, 1);
      for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + 0.3; k.sph(0.07, C.cream, cos(a) * 0.3, 0.245, sin(a) * 0.3, 1, 0.5, 1, '', 1, sin(a) * .8, 0, -cos(a) * .8); }
    });
    inner.add(body, face, feet, cap); r.add(inner);
    let h = 1;
    r.userData.anim = (t, state) => {
      const hide = state !== 'follow'; h += ((hide ? 1 : 0) - h) * 0.22; if (h > 0.995) h = 1; if (h < 0.005) h = 0;
      const p = ((t % 3) + 3) % 3, g = hide && p < 0.5 ? sin(p / 0.5 * PI) : 0, hop = hide ? 0 : abs(sin(t * 7.5)), sq = hide ? 1 : 0.9 + hop * 0.16;
      face.visible = h < 0.5; feet.visible = h < 0.8;
      body.scale.set(1 + h * 0.06, 1 - h * 0.3, 1 + h * 0.06);
      cap.position.y = 0.4 - h * 0.28 + g * 0.035 + (hide ? 0 : hop * 0.03);
      cap.position.z = -0.13 * (1 - h);
      cap.rotation.set(-0.5 * (1 - h), 0, sin(t * 42) * 0.09 * g + (hide ? 0 : sin(t * 7.5) * 0.06));
      inner.position.y = hop * 0.22; inner.scale.set(2 - sq, sq, 2 - sq); inner.rotation.z = sin(t * 42) * 0.05 * g + (hide ? 0 : sin(t * 7.5) * 0.08);
    };
    r.userData.anim(1, 'hide'); return r;
  }

  // ---------- grabble ----------
  function grabble() {
    const r = new T.Group(), inner = new T.Group(), top = new T.Group();
    const body = bake('gr-body', k => {
      k.lat([[0, 0.12], [0.3, 0.12], [0.47, 0.24], [0.54, 0.46], [0.49, 0.7], [0.34, 0.9], [0.15, 1.0], [0, 1.02]], C.plum, 0, 0, 0, 0, 0, 0, '', 15);
      k.tor(0.16, 0.05, C.gold, 0, 1.0, 0, PI / 2, 0, 0, 0, '', 12);
      k.lat([[0.11, 0], [0.16, 0.1], [0.26, 0.24], [0.2, 0.25], [0, 0.1]], C.plum, 0, 1.01, 0, 0.1, 0, 0.12, '', 9);
      k.sph(0.05, C.gold, 0.17, 0.93, 0.13, 1, 1.7, 1, '', 1).sph(0.05, C.gold, 0.08, 0.9, 0.22, 1, 1.7, 1, '', 1);
      k.box(0.3, 0.28, 0.05, C.coral, 0.2, 0.55, -0.47, 0.05, 2.75).box(0.24, 0.24, 0.05, C.coral, -0.35, 0.32, 0.35, 0.3, -0.75);
      for (let i = 0; i < 4; i++) k.box(0.03, 0.1, 0.03, C.plumD, 0.36 - i * 0.015, 0.72 - i * 0.12 + 0.06, 0.28 + i * 0.03, 0, 0.8, 1.2);
      k.tor(0.2, 0.026, C.plumD, 0, 0.45, 0.48, 0.15, 0, PI + 0.35, PI - 0.7, '', 10).box(0.085, 0.085, 0.05, C.white, 0.1, 0.275, 0.52, 0.25);
    });
    const eyes = bake('gr-eyes', k => [-1, 1].forEach(s => {
      k.sph(0.14, C.white, s * 0.15, 0.78, 0.36, 1, 1.1, 0.7).sph(0.06, C.ink, s * 0.135, 0.785, 0.45, 1, 1.15, 0.6, '', 1);
      k.box(0.22, 0.065, 0.09, C.ink, s * 0.17, s > 0 ? 1.0 : 0.95, 0.33, -0.3, 0, s > 0 ? -0.25 : 0.02);
    }));
    const dizzy = bake('gr-dizzy', k => [-1, 1].forEach(s => [0.8, -0.8].forEach(a => k.box(0.24, 0.065, 0.06, C.cream, s * 0.15, 0.8, 0.45, -0.3, 0, a))));
    const nose = set(bake('gr-nose', k => {
      [[0, 0, 0.1], [-0.02, 0.1, 0.11], [-0.05, 0.2, 0.12], [-0.11, 0.3, 0.135], [-0.19, 0.38, 0.15]].forEach((p, i) => k.sph(p[2], i % 2 ? C.cream : C.red, 0, p[0], p[1], 1, 1, 0.75, '', 1, 0.25 * i));
    }), 0, 0.62, 0.46);
    const arm = s => {
      const g = set(bake('gr-arm', k => {
        k.sph(0.1, C.plum, 0, -0.04, 0.06, 1, 1, 1.5, '', 2).tor(0.11, 0.05, C.gold, 0, -0.1, 0.16, 0.5, 0, 0, 0, '', 8);
        k.sph(0.2, C.gold, 0, -0.14, 0.31, 1.05, 0.85, 1.05, '', 1);
        [-1, 0, 1].forEach(f => k.sph(0.085, C.gold, f * 0.12, -0.16, 0.47, 1, 1, 1.25, '', 2));
        k.sph(0.08, C.gold, 0, 0.0, 0.34, 1, 1.2, 1, '', 2);
      }), s * 0.5, 0.6, 0.04); g.rotation.y = s * 0.5; return g;
    };
    const L = arm(-1), R = arm(1);
    const foot = s => set(bake('gr-foot', k => k.sph(0.15, C.plumD, 0, 0.09, 0.06, 0.9, 0.6, 1.4, '', 1)), s * 0.22, 0, 0.06);
    const fl = foot(-1), fr = foot(1);
    const stars = set(bake('gr-stars', k => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; k.star(0.14, 0.05, C.gold, cos(a) * 0.5, 0, sin(a) * 0.5, -0.9, 0, 0, 'glow'); } }, 1), 0, 1.28, 0);
    top.add(body, eyes, dizzy, nose, L, R); inner.add(top, fl, fr, stars); r.add(inner);
    r.userData.anim = (t, state) => {
      const stun = state === 'stun', chase = state === 'chase', lure = state === 'lure', w = chase ? 15 : lure ? 4 : 8, s = sin(t * w), c = cos(t * w);
      eyes.visible = !stun; dizzy.visible = stars.visible = stun;
      eyes.scale.set(1, 1, 1); eyes.position.set(0, 0, 0); nose.scale.set(1, 1, 1); inner.rotation.set(0, 0, 0); inner.position.set(0, 0, 0);
      L.position.set(-0.5, 0.6, 0.04); R.position.set(0.5, 0.6, 0.04);
      if (stun) {
        top.rotation.set(-0.16 + sin(t * 3) * 0.06, 0, sin(t * 4) * 0.16); top.position.y = -0.04; top.scale.set(1.06, 0.93, 1.06);
        L.rotation.set(0.7, -1.1, sin(t * 4) * .2); R.rotation.set(0.7, 1.1, sin(t * 4) * .2); nose.rotation.set(0.5, sin(t * 5) * 0.35, 0);
        fl.position.set(-0.26, 0, 0.16); fr.position.set(0.26, 0, 0.16); fl.rotation.x = fr.rotation.x = -0.5;
        stars.rotation.y = t * 3.2; stars.position.y = 1.28 + sin(t * 5) * 0.04; return;
      }
      const st = chase ? 0.26 : lure ? 0.1 : 0.17;
      fl.position.set(-0.22, Math.max(0, c) * st * 0.7, 0.06 + s * st); fr.position.set(0.22, Math.max(0, -c) * st * 0.7, 0.06 - s * st);
      fl.rotation.x = -Math.max(0, c) * 0.5; fr.rotation.x = -Math.max(0, -c) * 0.5;
      const b = abs(s); top.position.y = b * (chase ? 0.1 : 0.05); top.scale.set(1.03 - b * 0.05, 0.96 + b * 0.07, 1.03 - b * 0.05);
      if (chase) {
        top.rotation.set(0.22, 0, s * 0.1); L.rotation.set(-0.75 + c * 0.25, 0.1, 0); R.rotation.set(-0.75 - c * 0.25, -0.1, 0);
        nose.rotation.set(-0.35 + b * 0.3, s * 0.2, 0); eyes.scale.set(1, 1.08, 1); eyes.position.y = -0.06;
      } else if (lure) { // entranced: sniffing, gloves rubbing together
        const sn = sin(t * 12); top.rotation.set(0.12, sin(t * 1.6) * 0.18, sin(t * 2) * 0.1);
        L.position.set(-0.46, 0.58, 0.3 + sn * 0.03); R.position.set(0.46, 0.58, 0.3 - sn * 0.03); L.rotation.set(-0.15 + sn * 0.15, 0.5, 0); R.rotation.set(-0.15 - sn * 0.15, -0.5, 0);
        nose.rotation.set(-0.5 + sn * 0.07, 0, 0); nose.scale.setScalar(1.06 + sn * 0.05); eyes.scale.set(1.1, 1.12, 1.04); eyes.position.y = -0.07;
      } else {
        top.rotation.set(0.04, s * 0.1, s * 0.09); L.rotation.set(0.15 - s * 0.45, -0.5, 0); R.rotation.set(0.15 + s * 0.45, 0.5, 0); nose.rotation.set(b * 0.15, -s * 0.15, 0);
      }
    };
    r.userData.anim(0, 'walk'); return r;
  }

  // ---------- pickups ----------
  const PK = {
    hungry: k => {
      k.lat([[0, -0.2], [0.18, -0.2], [0.3, -0.02], [0.35, 0.1], [0.29, 0.1], [0, -0.02]], C.blue).tor(0.325, 0.035, C.cream, 0, 0.1, 0, PI / 2);
      [[0, .14, 0], [.17, .1, .04], [-.17, .1, .03], [.06, .1, .18], [-.07, .1, -.17], [.12, .12, -.13], [-.1, .11, .16]].forEach((p, i) => k.sph(0.115, i % 3 === 1 ? C.plum : C.red, p[0], p[1], p[2], 1, 1, 1, '', 1));
      k.sph(0.1, C.lime, 0.05, 0.27, 0, 1.2, 0.35, 0.6, '', 1, 0, 0, 0.4).sph(0.1, C.lime, -0.08, 0.26, 0.02, 1.2, 0.35, 0.6, '', 1, 0, 0.5, -0.4);
    },
    thirsty: k => {
      k.lat([[0, -0.3], [0.19, -0.3], [0.23, -0.24], [0.23, 0.06], [0.1, 0.17], [0.1, 0.22], [0, 0.22]], 0x3fb4f0).cyl(0.13, 0.13, 0.12, C.white, 0, 0.26, 0).tor(0.225, 0.03, C.white, 0, 0.05, 0, PI / 2).tor(0.225, 0.03, C.white, 0, -0.25, 0, PI / 2);
      k.sph(0.1, C.white, 0, -0.13, 0.2, 1, 1, 0.5).lat([[0.085, 0], [0.04, 0.1], [0, 0.17]], C.white, 0, -0.09, 0.21, 0, 0, 0, '', 10);
    },
    sleepy: k => {
      k.put(geo('pillow', () => {
        const g = new T.SphereGeometry(1, 20, 12), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { // squircle outline, pinched corners
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = Math.max(abs(x), abs(y)), q = m > 1e-4 ? Math.hypot(x, y) / m : 1, f = 1 + (q - 1) * 0.85;
          p.setXYZ(i, x * f * 0.36, y * f * 0.29, z * 0.15);
        }
        g.computeVertexNormals(); return g;
      }), C.lav);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(s => k.sph(0.055, C.gold, s[0] * 0.35, s[1] * 0.28, 0, 1, 1, 1, '', 1));
      k.moon(0.17, 0.06, C.gold, -0.02, 0, 0.14, 0, 0, 0.5, 'glow').star(0.065, 0.05, C.white, 0.14, 0.07, 0.14);
    },
    dirty: k => {
      k.box(0.66, 0.24, 0.46, C.pink, 0, -0.1, 0).box(0.36, 0.05, 0.2, C.berry, 0.02, 0.015, 0.06);
      [[-.24, .06, -.12, .12], [-.04, .07, -.18, .11], [.26, .03, -.14, .09]].forEach(p => k.sph(p[3], C.white, p[0], p[1], p[2]));
      [[-.3, .24, -.05, .1], [.19, .27, -.05, .14], [-.04, .31, 0, .09], [.36, .1, .06, .08]].forEach(p => k.sph(p[3], C.sky, p[0], p[1], p[2], 1, 1, 1, 'bubble').sph(p[3] * 0.25, C.white, p[0] - p[3] * 0.4, p[1] + p[3] * 0.5, p[2] + p[3] * 0.6, 1, 1, 1, '', 1));
    },
    bored: k => {
      const cs = [C.red, C.cream, C.gold, C.cream, C.teal, C.cream];
      cs.forEach((c, i) => k.put(geo('wedge' + i, () => new T.SphereGeometry(0.3, 4, 12, i / 6 * TAU, TAU / 6)), c));
      [1, -1].forEach(s => k.sph(0.085, C.blue, 0, s * 0.29, 0, 1, 0.4, 1));
    }
  };
  const TILT = { hungry: 0.4, thirsty: 0.0, sleepy: -0.7, dirty: 0.35, bored: 0.7 };
  function pickup(kind) {
    if (!PK[kind]) kind = 'hungry';
    const r = new T.Group(), it = bake('pk-' + kind, PK[kind]), sway = wrap(it), ring = bake('pk-ring', k => k.tor(0.34, 0.025, C.gold, 0, 0.03, 0, PI / 2, 0, 0, 0, 'glow', 20), 1);
    it.rotation.x = TILT[kind]; if (kind === 'thirsty') it.rotation.z = -0.25;
    r.add(sway, ring);
    r.userData.anim = t => {
      sway.position.y = 0.5 + sin(t * 2.6) * 0.07; sway.rotation.y = kind === 'bored' ? t * 1.6 : sin(t * 1.7) * 0.45;
      ring.scale.setScalar(1 + sin(t * 2.6) * 0.1); ring.scale.y = 1;
    };
    r.userData.anim(0); return r;
  }

  // ---------- decor ----------
  function leaf(k, a, tilt, len, y, c) { // fat leaf arching out of the centre
    k.at(0, y, 0, a, q => q.sph(len / 2, c, 0, 0, len * 0.46, 0.5, 0.14, 1, '', 1), 0);
    k.parts[k.parts.length - 1].M.copy(new T.Matrix4().makeRotationFromEuler(new T.Euler(-tilt, a, 0, 'YXZ')).setPosition(0, y, 0)
      .multiply(new T.Matrix4().compose(new T.Vector3(0, 0, len * 0.46), new T.Quaternion(), new T.Vector3(len * 0.27, len * 0.07, len * 0.5)))).premultiply(k.m);
  }
  const D = [
    k => { // floor lamp
      k.cyl(0.34, 0.42, 0.12, C.woodD, 0, 0.06, 0).cyl(0.055, 0.055, 1.1, C.gold, 0, 0.62, 0, 0, 0, 0, '', 8).sph(0.11, C.teal, 0, 0.5, 0);
      k.lat([[0.56, 0], [0.5, 0.2], [0.32, 0.46], [0.24, 0.48]], C.coral, 0, 1.08, 0, 0, 0, 0, '', 16).lat([[0.2, 0.48], [0.53, 0]], C.glow, 0, 1.07, 0, 0, 0, 0, 'glow').cyl(0.24, 0.24, 0.03, C.glow, 0, 1.54, 0, 0, 0, 0, 'glow');
      for (let i = 0; i < 10; i++) k.sph(0.055, C.cream, cos(i / 10 * TAU) * 0.55, 1.06, sin(i / 10 * TAU) * 0.55, 1, 1, 1, '', 1);
      k.tor(0.51, 0.025, C.cream, 0, 1.28, 0, PI / 2).sph(0.06, C.gold, 0, 1.59, 0, 1, 1, 1, '', 1);
    },
    k => { // big plant
      k.lat([[0, 0], [0.28, 0], [0.42, 0.3], [0.38, 0.46], [0, 0.42]], C.gold).tor(0.385, 0.05, C.coral, 0, 0.45, 0, PI / 2).tor(0.41, 0.03, C.coral, 0, 0.26, 0, PI / 2).cyl(0.35, 0.35, 0.02, C.woodD, 0, 0.45, 0);
      for (let i = 0; i < 7; i++) leaf(k, i / 7 * TAU, 0.35, 0.82, 0.5, C.greenD);
      for (let i = 0; i < 6; i++) leaf(k, i / 6 * TAU + 0.4, 0.85, 0.85, 0.52, C.green);
      for (let i = 0; i < 4; i++) leaf(k, i / 4 * TAU, 1.3, 0.9, 0.55, C.lime);
    },
    k => { // fish tank
      k.box(1.4, 0.4, 0.85, C.wood, 0, 0.22, 0).box(1.5, 0.1, 0.95, C.woodD, 0, 0.45, 0).sph(0.06, C.gold, -0.2, 0.25, 0.44, 1, 1, 1, '', 1).sph(0.06, C.gold, 0.2, 0.25, 0.44, 1, 1, 1, '', 1);
      k.box(1.28, 0.12, 0.74, C.woodL, 0, 0.55, 0).box(1.3, 0.62, 0.76, 0x57c4ee, 0, 0.81, 0, 0, 0, 0, 'glass');
      [-0.4, 0.4].forEach(z => k.box(1.4, 0.07, 0.07, C.cream, 0, 1.14, z)); [-0.67, 0.67].forEach(x => k.box(0.07, 0.07, 0.85, C.cream, x, 1.14, 0));
      [[-0.22, 0.86, 0.08, 1, C.coral], [0.28, 1.0, -0.1, -1, C.gold]].forEach(f => { k.sph(0.17, f[4], f[0], f[1], f[2], 1.25, 0.85, 0.75).put(geo('tail', () => new T.ConeGeometry(0.14, 0.2, 8)), f[4], f[0] + f[3] * 0.25, f[1], f[2], 0, 0, f[3] * PI / 2, 1, 1, 0.6).sph(0.035, C.ink, f[0] - f[3] * 0.13, f[1] + 0.05, f[2] + 0.1, 1, 1, 1, '', 1); });
      [-0.5, 0.5, 0.4].forEach((x, i) => k.sph(0.07, C.lime, x, 0.78, i * 0.14 - 0.2, 1, 3.2, 1, '', 1)); k.sph(0.12, C.pink, 0.05, 0.62, 0.22, 1, 0.8, 1);
    },
    k => { // low shelf with trinkets
      k.box(1.5, 0.1, 0.62, C.tealD, 0, 0.07, 0).box(1.6, 0.12, 0.7, C.tealD, 0, 0.84, 0).box(1.44, 0.8, 0.1, C.teal, 0, 0.45, -0.26);
      [-0.7, 0, 0.7].forEach(x => k.box(0.1, 0.78, 0.6, C.teal, x, 0.45, 0)); books(k, -0.64, -0.06, 0.12, 0.1, 1);
      k.sph(0.2, C.cream, 0.34, 0.32, 0.1).tor(0.2, 0.04, C.red, 0.34, 0.32, 0.1, 1.2);
      k.cyl(0.15, 0.2, 0.08, C.woodD, -0.5, 0.94, 0.02).sph(0.2, C.sky, -0.5, 1.12, 0.02, 1, 1, 1, 'glass').put(geo('tinytree', () => new T.ConeGeometry(0.1, 0.22, 8)), C.green, -0.5, 1.09, 0.02);
      k.star(0.19, 0.09, C.gold, 0.02, 1.07, 0, -0.35).cyl(0.12, 0.09, 0.2, C.red, 0.48, 1.0, 0.02);
      [0, 1, 2].forEach(i => k.sph(0.09, [C.pink, C.coral, C.white][i], 0.48 + cos(i * 2.1) * 0.09, 1.2, 0.02 + sin(i * 2.1) * 0.09, 1, 1, 1, '', 1));
    },
    k => { // gramophone
      k.cyl(0.6, 0.6, 0.08, C.red, 0, 0.42, 0).cyl(0.1, 0.1, 0.4, C.woodD, 0, 0.2, 0).cyl(0.34, 0.42, 0.08, C.woodD, 0, 0.04, 0);
      k.box(0.8, 0.28, 0.8, C.wood, 0, 0.6, 0.05).box(0.88, 0.07, 0.88, C.woodL, 0, 0.75, 0.05).cyl(0.35, 0.35, 0.04, C.ink, 0, 0.81, 0.08, 0, 0, 0, '', 20).cyl(0.12, 0.12, 0.05, C.coral, 0, 0.82, 0.08).tor(0.24, 0.008, C.iron, 0, 0.835, 0.08, PI / 2);
      k.tor(0.17, 0.045, C.gold, -0.28, 0.95, -0.24, 0, 0.8, 0, PI).cyl(0.04, 0.04, 0.24, C.gold, 0.5, 0.6, 0.05, 0, 0, PI / 2).sph(0.06, C.red, 0.62, 0.66, 0.05, 1, 1, 1, '', 1);
      const horn = [[0.05, 0], [0.09, 0.2], [0.18, 0.38], [0.36, 0.52], [0.46, 0.55]];
      k.at(-0.2, 0.9, -0.3, 0, q => { q.lat(horn, C.gold, 0, 0, 0, 0, 0, 0, '', 14).lat(horn.slice().reverse().map(p => [p[0] - 0.015, p[1] + 0.012]), C.coral, 0, 0, 0, 0, 0, 0, '', 14).tor(0.45, 0.035, C.gold, 0, 0.55, 0, PI / 2); }, 0.75, -0.2);
    },
    k => { // rocking snail
      [-0.32, 0.32].forEach(x => k.tor(0.95, 0.055, C.woodD, x, 1.0, 0, 0, PI / 2, PI + 0.85, PI - 1.7, '', 12));
      [-0.4, 0.4].forEach(z => k.box(0.72, 0.09, 0.12, C.gold, 0, 0.17, z));
      k.box(0.44, 0.24, 1.2, C.lime, 0, 0.32, 0.02).sph(0.24, C.lime, 0, 0.52, 0.56, 1, 1.35, 0.85).sph(0.25, C.lime, 0, 0.8, 0.56);
      k.cyl(0.46, 0.46, 0.46, C.coral, 0, 0.76, -0.14, 0, 0, PI / 2, '', 18).tor(0.43, 0.075, C.cream, 0.1, 0.76, -0.14, 0, PI / 2).tor(0.43, 0.075, C.cream, -0.1, 0.76, -0.14, 0, PI / 2);
      [-1, 1].forEach(s => {
        k.tor(0.22, 0.05, C.cream, s * 0.25, 0.76, -0.14, 0, PI / 2, 0, 0, '', 14).sph(0.1, C.gold, s * 0.25, 0.76, -0.14, 0.6, 1, 1, '', 1);
        k.cyl(0.04, 0.05, 0.28, C.lime, s * 0.12, 1.1, 0.58, 0, 0, -s * 0.25, '', 8).sph(0.09, C.white, s * 0.16, 1.25, 0.6, 1, 1, 1, '', 1).sph(0.045, C.ink, s * 0.16, 1.28, 0.67, 1, 1, 1, '', 1).sph(0.05, C.pink, s * 0.15, 0.78, 0.76, 1, 0.8, 0.6, '', 1);
      });
      k.box(0.36, 0.12, 0.3, C.blue, 0, 1.24, -0.2).cyl(0.045, 0.045, 0.76, C.gold, 0, 0.66, 0.38, 0, 0, PI / 2, '', 8);
    }
  ];

  // ---------- nest, kettle, berry patch ----------
  const eggR = y => 0.4 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.42) / (y < 0.42 ? 0.42 : 0.56), 2)));
  const nestFn = k => {
    const cs = [C.woodD, C.wood, C.woodL];
    for (let i = 0; i < 6; i++) k.tor(0.5 + i * 0.035 - (i > 3 ? 0.05 : 0), 0.085, cs[i % 3], 0, 0.1 + i * 0.065, 0, PI / 2 + sin(i * 2.2) * 0.07, cos(i * 2.2) * 0.07, i, 0, '', 13);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.box(0.06, 0.5, 0.06, cs[(i + 2) % 3], cos(a) * 0.64, 0.28, sin(a) * 0.64, (i % 2 ? 1 : -1) * 0.6, -a, -0.25); }
    k.cyl(0.46, 0.4, 0.1, C.gold, 0, 0.16, 0);
    k.at(0, 0.14, 0, 0, q => {
      const Y = [0, 0.04, 0.14, 0.3, 0.46, 0.5, 0.62, 0.66, 0.8, 0.9, 0.96, 0.98], col = y => y < 0.46 ? C.teal : y < 0.5 ? C.gold : y < 0.62 ? C.cream : y < 0.66 ? C.gold : C.coral;
      for (let i = 0; i < Y.length - 1; i++) q.lat([[eggR(Y[i]), Y[i]], [eggR(Y[i + 1]), Y[i + 1]]], col(Y[i]));
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; q.sph(0.06, C.red, cos(a) * eggR(0.56), 0.56, sin(a) * eggR(0.56), 1, 1, 1, '', 1); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; q.sph(0.055, C.cream, cos(a) * eggR(0.8), 0.8, sin(a) * eggR(0.8), 1, 1, 1, '', 1); }
      q.sph(0.09, C.cream, 0, 0.97, 0, 1, 0.3, 1);
    });
    k.sph(0.16, C.green, 0.58, 0.5, 0.3, 1.2, 0.3, 0.6, '', 1, 0, 0.6).sph(0.16, C.green, 0.4, 0.5, 0.5, 1.2, 0.3, 0.6, '', 1, 0, 1.6).sph(0.07, C.red, 0.5, 0.55, 0.42, 1, 1, 1, '', 1);
  };
  function kettle() {
    const r = new T.Group(), pot = bake('kt-pot', k => {
      k.lat([[0, 0], [0.26, 0], [0.34, 0.09], [0.35, 0.2], [0.27, 0.36], [0.16, 0.42], [0, 0.42]], C.red).tor(0.345, 0.03, C.cream, 0, 0.17, 0, PI / 2);
      k.lat([[0.1, 0], [0.065, 0.14], [0.05, 0.27], [0.085, 0.31]], C.red, 0.29, 0.17, 0, 0, 0, -0.75, '', 10).tor(0.075, 0.025, C.gold, 0.5, 0.395, 0, PI / 2, 0.75, 0, 0, '', 10);
      k.tor(0.25, 0.04, C.gold, 0, 0.38, 0, 0, 0, 0, PI);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; k.sph(0.05, C.cream, cos(a) * 0.305, 0.29, sin(a) * 0.305, 1, 1, 1, '', 1); }
    });
    const lid = bake('kt-lid', k => k.sph(0.18, C.teal, 0, 0.42, 0, 1, 0.35, 1).sph(0.065, C.gold, 0, 0.51, 0));
    const puffs = [0, 1, 2].map(() => bake('kt-puff', k => k.sph(0.09, C.white, 0, 0, 0, 1, 1, 1, '', 1).sph(0.065, C.white, 0.07, 0.03, 0.02, 1, 1, 1, '', 1), 1));
    const inner = wrap(pot, lid); r.add(inner, ...puffs);
    r.userData.anim = t => {
      inner.rotation.z = sin(t * 34) * 0.045; inner.position.y = abs(sin(t * 11)) * 0.045; lid.position.y = abs(sin(t * 23)) * 0.05; lid.rotation.z = sin(t * 29) * 0.1;
      puffs.forEach((p, i) => { const u = (t * 0.9 + i / 3) % 1; p.position.set(0.52 + u * 0.28, 0.42 + u * 0.55, sin(t * 3 + i * 2) * 0.05); p.scale.setScalar(0.35 + sin(u * PI) * 1.0); });
    };
    r.userData.anim(0.2); return r;
  }
  function blob(seed, R) {
    return geo('blob' + seed + R, () => {
      const g = new T.CircleGeometry(1, 48), p = g.attributes.position;
      for (let i = 1; i < p.count; i++) {
        const a = Math.atan2(p.getY(i), p.getX(i)), q = R * (0.875 + 0.07 * sin(a * 7 + seed) + 0.055 * sin(a * 4 + seed * 2.3)); p.setXY(i, cos(a) * q, sin(a) * q);
      }
      return g.rotateX(-PI / 2);
    });
  }
  const patchFn = k => {
    k.put(blob(1, 2.2), 0x9c1642, 0, 0.012, 0, 0, 0, 0, 1, 1, 1, 'wet').put(blob(1, 2.04), C.jam, 0, 0.022, 0, 0, 0, 0, 1, 1, 1, 'wet').put(blob(3.4, 1.25), 0xe03e6c, 0.1, 0.03, -0.1, 0, 0, 0, 1, 1, 1, 'wet');
    for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.3 + i * 0.12; k.sph(0.13 + (i % 3) * 0.04, i % 2 ? C.plum : C.red, cos(a) * q, 0.032, sin(a) * q, 1, 0.12, 1, '', 1); }
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, q = 1.0 + (i % 3) * 0.28; k.sph(0.16, C.pink, cos(a) * q, 0.03, sin(a) * q, 1, 0.08, 0.4, '', 1, 0, 0.6); }
  };

  // ---------- hearth ----------
  const hearthFn = k => {
    // fireplace, x -6.2..-3.8
    k.at(-5, 0, 0.5, 0, q => {
      q.box(2.5, 0.14, 1.3, C.iron, 0, 0.07, 0.12);
      [-0.88, 0.88].forEach(x => { q.box(0.6, 1.2, 0.84, C.brick, x, 0.68, 0); [0.36, 0.72, 1.08].forEach((y, i) => q.box(0.36, 0.17, 0.06, i % 2 ? C.coral : C.brickD, x + (i - 1) * 0.06, y, 0.42)); });
      q.box(2.36, 0.36, 0.84, C.brick, 0, 1.3, 0).box(1.3, 1.1, 0.2, C.ink, 0, 0.65, -0.3).box(2.6, 0.18, 1.06, C.woodL, 0, 1.55, 0.04).box(1.5, 0.7, 0.62, C.brick, 0, 1.96, -0.1).box(1.66, 0.14, 0.74, C.brickD, 0, 2.34, -0.1);
      q.star(0.2, 0.08, C.gold, 0, 1.3, 0.45);
      q.cyl(0.11, 0.11, 0.9, C.wood, 0, 0.26, 0.06, 0, 0.25, PI / 2, '', 10).cyl(0.11, 0.11, 0.9, C.woodD, 0, 0.27, 0.22, 0, -0.2, PI / 2, '', 10);
      [-0.95, 0.95].forEach((x, i) => { q.cyl(0.08, 0.08, 0.26, C.cream, x, 1.77, 0.2, 0, 0, 0, '', 10).sph(0.06, C.glow, x, 1.95, 0.2, 1, 1.5, 1, 'glow', 1); q.box(0.2, 0.36, 0.12, i ? C.teal : C.red, x * 0.75, 1.22, 0.5).box(0.3, 0.15, 0.14, i ? C.teal : C.red, x * 0.75 + 0.05, 1.04, 0.5).box(0.24, 0.1, 0.15, C.white, x * 0.75, 1.4, 0.5); });
    });
    // window beside the bed
    k.at(3.7, 1.35, 0.14, 0, q => {
      q.box(1.1, 1.0, 0.06, 0x7fc4f2, 0, 0, 0, 0, 0, 0, 'glow').box(0.09, 1.0, 0.12, C.cream, 0, 0, 0.03).box(1.1, 0.09, 0.12, C.cream, 0, 0, 0.03);
      [-0.58, 0.58].forEach(x => q.box(0.14, 1.2, 0.16, C.woodL, x, 0, 0.02).box(0.26, 1.16, 0.12, C.coral, x * 0.92, -0.02, 0.14)); q.box(1.3, 0.14, 0.16, C.woodL, 0, 0.56, 0.02).box(1.44, 0.12, 0.34, C.woodL, 0, -0.58, 0.1).box(1.36, 0.22, 0.2, C.red, 0, 0.56, 0.16);
      q.sph(0.16, C.snow, -0.2, -0.44, 0.06, 2, 0.6, 0.6);
    });
    // bed, x 4.85..6.35, z .15..2.25
    k.at(5.6, 0, 1.2, 0, q => {
      q.box(1.5, 0.26, 2.06, C.wood, 0, 0.3, 0).box(1.6, 1.1, 0.18, C.woodD, 0, 0.58, -0.98).box(1.6, 0.66, 0.18, C.woodD, 0, 0.36, 1.0).box(1.36, 0.24, 1.86, C.cream, 0, 0.5, 0);
      q.box(1.48, 0.26, 1.26, C.teal, 0, 0.56, 0.28).box(1.5, 0.28, 0.24, C.white, 0, 0.57, -0.32).box(0.96, 0.24, 0.42, C.white, 0, 0.7, -0.66, 0.2);
      [[-0.45, 0.1, 0], [0.45, 0.1, 1], [0, 0.4, 2], [-0.45, 0.7, 1], [0.45, 0.7, 0]].forEach(p => q.box(0.34, 0.06, 0.28, [C.gold, C.coral, C.pink][p[2]], p[0], 0.685, p[1]));
      [-0.72, 0.72].forEach(x => q.sph(0.12, C.gold, x, 1.16, -0.98)); q.star(0.18, 0.08, C.gold, 0, 0.86, -0.87);
    });
    // string lights in two halves, doorway left open
    const bulbs = [C.red, C.gold, C.lime, C.sky, C.pink];
    [[-6.8, -2.65], [2.65, 6.8]].forEach((s, h) => {
      const n = 12, f = u => 2.35 - abs(sin(u * PI * 3)) * 0.2, d = (s[1] - s[0]) / n;
      for (let i = 0; i < n; i++) {
        const x = s[0] + i * d, a = f(i / n), b = f((i + 1) / n); k.box(Math.hypot(d, b - a) + 0.02, 0.035, 0.035, C.greenD, x + d / 2, (a + b) / 2, 0.16, 0, 0, Math.atan2(b - a, d));
        k.sph(0.085, bulbs[(i + h) % 5], x + d / 2, (a + b) / 2 - 0.1, 0.18, 1, 1.3, 1, 'glow', 1);
      }
    });
  };
  const rugFn = k => {
    [[2.2, C.red], [2.0, C.cream], [1.78, C.teal], [1.3, C.cream], [1.14, C.coral], [0.5, C.gold]].forEach((r, i) => k.cyl(r[0], r[0], 0.02 + i * 0.006, r[1], 0, 0.01 + i * 0.003, 4, 0, 0, 0, '', 36));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.cyl(0.13, 0.13, 0.044, C.gold, cos(a) * 1.54, 0.022, 4 + sin(a) * 1.54, 0, 0, 0, '', 10); }
  };
  function hearth() {
    const r = new T.Group(), fire = set(bake('h-fire', k => {
      const fl = [[0, 0], [0.2, 0.08], [0.22, 0.2], [0.1, 0.42], [0, 0.6]];
      k.lat(fl, 0xff7a1f, 0, 0, 0, 0, 0, 0, 'glow', 10).lat(fl.map(p => [p[0] * .75, p[1] * .7]), 0xff7a1f, -0.26, 0, 0.02, 0, 0, 0.1, 'glow', 10).lat(fl.map(p => [p[0] * .75, p[1] * .75]), 0xff7a1f, 0.26, 0, 0, 0, 0, -0.1, 'glow', 10);
      k.lat(fl.map(p => [p[0] * 0.6, p[1] * 0.65]), C.gold, 0, 0.02, 0.12, 0, 0, 0, 'glow', 8);
    }, 1), -5, 0.3, 0.66);
    r.add(bake('hearth', hearthFn), bake('h-rug', rugFn, 1), fire);
    r.userData.anim = t => { fire.scale.set(1 + sin(t * 9) * 0.06, 1 + sin(t * 13) * 0.12, 1); fire.rotation.z = sin(t * 7) * 0.05; };
    return r;
  }

  window.Props = {
    furniture: i => { i = idx(i, 10); return wrap(bake('f' + i, F[i])); },
    snowcap, grabble, pickup,
    decor: i => { i = idx(i, 6); return wrap(bake('d' + i, D[i])); },
    nest: () => wrap(bake('nest', nestFn)),
    kettle,
    berrypatch: () => wrap(bake('patch', patchFn, 1)),
    hearth
  };
})();
