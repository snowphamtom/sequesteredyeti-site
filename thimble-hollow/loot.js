/* Thimble Hollow loot: chest, market stall, shop item icons. Parts are merged per colour and shared between instances. */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const C = {
    wood: 0xc9803f, woodD: 0x8e4f28, woodL: 0xeab56f, cream: 0xfff0d2, white: 0xfdfbff, red: 0xe2463f, coral: 0xff7f5e, coralD: 0xd9573f,
    gold: 0xffc23d, goldD: 0xe0922a, teal: 0x2fa79b, tealD: 0x1f7275, blue: 0x4a90d9, sky: 0x9bdcf5, green: 0x4fa55a, greenD: 0x2f7d50, lime: 0x9ccf57,
    pink: 0xff9db5, plum: 0x8a4fa3, plumD: 0x5b2f75, ink: 0x35263f, steel: 0xa9b4cc, snow: 0xeef6ff
  };
  // ---------- caches ----------
  const mats = {}, geos = {}, bakes = {};
  function mat(c, o) {
    const k = c + o;
    if (mats[k]) return mats[k];
    const p = { color: c, roughness: 0.8, metalness: 0 };
    if (o === 'glass') { p.transparent = true; p.opacity = 0.22; p.roughness = 0.2; p.depthWrite = false; }
    return (mats[k] = new T.MeshStandardMaterial(p));
  }
  const geo = (k, f) => geos[k] || (geos[k] = f());
  function boxGeo(w, h, d) {
    const r = Math.min(0.09, Math.min(w, h, d) * 0.32);
    return geo('b' + [w, h, d], () => {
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
  // Inflated cushion from a closed outline: f(t) -> [x, y], t 0..1 anticlockwise.
  function puffGeo(key, f, depth, seg, rings) {
    return geo('puff' + key, () => {
      const P = [0, 0, depth], I = [], R = rings * 2;
      for (let j = 1; j < R; j++) {
        const a = j / R * PI, s = Math.pow(sin(a), 0.75), z = cos(a) * depth;
        for (let i = 0; i < seg; i++) { const q = f(i / seg); P.push(q[0] * s, q[1] * s, z); }
      }
      P.push(0, 0, -depth);
      const last = P.length / 3 - 1, at = (j, i) => 1 + (j - 1) * seg + i % seg;
      for (let i = 0; i < seg; i++) {
        I.push(0, at(1, i), at(1, i + 1));
        for (let j = 1; j < R - 1; j++) I.push(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i), at(j + 1, i + 1), at(j, i + 1));
        I.push(at(R - 1, i), last, at(R - 1, i + 1));
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
    });
  }
  const heartLine = t => { // about 1 wide, anticlockwise
    const a = -t * TAU;
    return [0.5 * Math.pow(sin(a), 3), (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 32 + 0.07];
  };
  const leafLine = t => { // clover leaf: wide notched end at +Y, narrow end at -Y
    const a = t * TAU - PI, r = 0.5 * (1 - 0.42 * Math.exp(-a * a / 0.1)), y = cos(a) * r;
    return [-sin(a) * r * (0.95 + 0.7 * y), y];
  };
  function extrude(key, pts, d, bevel) {
    return geo('ex' + key, () => {
      const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
      return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -d / 2);
    });
  }
  const starPts = R => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + PI / 2, r = i % 2 ? R * 0.52 : R; return [cos(a) * r, sin(a) * r]; });
  function archPts(R, r, sy) { // half ring, or a half disc when r is 0
    const p = [], n = 10;
    for (let i = 0; i <= n; i++) p.push([cos(i / n * PI) * R, sin(i / n * PI) * R * sy]);
    if (r) for (let i = n; i >= 0; i--) p.push([cos(i / n * PI) * r, sin(i / n * PI) * r * sy]);
    return p;
  }
  // ---------- part builder ----------
  function Kit() { this.parts = []; this.m = new T.Matrix4(); }
  Kit.prototype = {
    put(g, c, x, y, z, rx, ry, rz, sx, sy, sz, o) {
      const M = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0),
        new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
      this.parts.push({ g, c, o: o || '', M: M.premultiply(this.m) }); return this;
    },
    at(x, y, z, rx, ry, rz, f) {
      const old = this.m;
      this.m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z).premultiply(old);
      f(this); this.m = old; return this;
    },
    box(w, h, d, c, x, y, z, rx, ry, rz) { return this.put(boxGeo(w, h, d), c, x, y, z, rx, ry, rz); },
    cyl(a, b, h, c, x, y, z, rx, ry, rz, n) { n = n || 16; return this.put(geo('c' + [a, b, h, n], () => new T.CylinderGeometry(a, b, h, n)), c, x, y, z, rx, ry, rz); },
    sph(r, c, x, y, z, sx, sy, sz, lo, rz) { const n = lo ? 8 : 14; return this.put(geo('s' + n, () => new T.SphereGeometry(1, n, lo ? 5 : 9)), c, x, y, z, 0, 0, rz, r * (sx || 1), r * (sy || 1), r * (sz || 1)); },
    tor(R, r, c, x, y, z, rx, ry, rz, arc, n, m) {
      arc = arc || TAU; n = n || 18; m = m || 6; return this.put(geo('t' + [R, r, arc, n, m], () => new T.TorusGeometry(R, r, m, n, arc)), c, x, y, z, rx, ry, rz);
    },
    lat(pts, c, x, y, z, o, n) { n = n || 18; return this.put(geo('l' + n + pts, () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n)), c, x, y, z, 0, 0, 0, 1, 1, 1, o); },
    coin(r, x, y, z, rx, ry, rz) { // face along local Z
      return this.at(x, y, z, rx || 0, ry || 0, rz || 0, k => {
        k.cyl(r, r, r * 0.36, C.gold, 0, 0, 0, PI / 2); k.cyl(r * 0.68, r * 0.68, r * 0.44, C.goldD, 0, 0, 0, PI / 2, 0, 0, 12);
        k.put(extrude('cs', starPts(1), 0.5), C.cream, 0, 0, 0, 0, 0, 0, r * 0.48, r * 0.48, r * 1.04);
      });
    }
  };
  function merge(parts) {
    const gs = parts.map(p => (p.g.index ? p.g.toNonIndexed() : p.g.clone()).applyMatrix4(p.M));
    let n = 0, o = 0; gs.forEach(g => (n += g.attributes.position.count));
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
    gs.forEach(g => { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.computeBoundingSphere(); return g;
  }
  function bake(key, fn) {
    if (!bakes[key]) {
      const k = new Kit(), by = new Map(); fn(k);
      k.parts.forEach(p => { const m = mat(p.c, p.o); if (!by.has(m)) by.set(m, []); by.get(m).push(p); });
      bakes[key] = [...by].map(([m, l]) => ({ m, g: merge(l) }));
    }
    const G = new T.Group();
    bakes[key].forEach(b => {
      const q = new T.Mesh(b.g, b.m), solid = !b.m.transparent;
      q.castShadow = q.receiveShadow = solid; if (!solid) q.renderOrder = 2;
      G.add(q);
    });
    return G;
  }

  // ---------- chest ----------
  const LID_Y = 0.5, LID_Z = -0.41;
  function chestBase(k) {
    k.box(1.2, 0.44, 0.8, C.coral, 0, 0.26, 0);
    k.box(1.06, 0.02, 0.66, C.ink, 0, 0.485, 0);
    k.box(1.28, 0.12, 0.88, C.coralD, 0, 0.06, 0);
    [-1, 1].forEach(s => { k.box(0.14, 0.47, 0.88, C.gold, s * 0.42, 0.265, 0); k.box(0.1, 0.07, 0.84, C.gold, s * 0.59, 0.475, 0); });
    k.box(1.28, 0.07, 0.09, C.gold, 0, 0.475, 0.39); k.box(1.28, 0.07, 0.09, C.gold, 0, 0.475, -0.39);
    k.sph(1, C.gold, 0, 0.47, -0.01, 0.5, 0.15, 0.31);
    [[-0.3, 0.58, 0.12, -1.1, 0.2], [0.02, 0.63, 0.1, -0.9, -0.1], [0.31, 0.57, 0.1, -1.2, 0.4], [-0.16, 0.62, -0.1, -0.5, 0.5], [0.2, 0.62, -0.1, -0.6, -0.5]]
      .forEach(c => k.coin(0.12, c[0], c[1], c[2], c[3], c[4]));
  }
  function chestLid(k) { // local origin on the hinge
    const z = -LID_Z, sy = 0.86;
    const arch = (key, R, r, d, c, x) => k.put(extrude(key, archPts(R, r, sy), d), c, x, 0.02, z, 0, PI / 2);
    arch('lidO', 0.42, 0.35, 1.18, C.coral, 0); arch('lidI', 0.36, 0.32, 1.1, C.plumD, 0);
    [-1, 1].forEach(s => { arch('lidE', 0.42, 0, 0.07, C.coral, s * 0.57); arch('lidB', 0.45, 0.34, 0.14, C.gold, s * 0.42); });
    k.box(1.26, 0.07, 0.07, C.gold, 0, 0.04, z + 0.41);
    k.box(0.26, 0.27, 0.11, C.gold, 0, 0.01, z + 0.45); k.cyl(0.045, 0.045, 0.04, C.ink, 0, 0.03, z + 0.51, PI / 2, 0, 0, 10); k.box(0.04, 0.09, 0.03, C.ink, 0, -0.03, z + 0.515);
    k.sph(1, C.snow, -0.06, 0.385, z - 0.02, 0.5, 0.055, 0.2); k.sph(1, C.snow, 0.36, 0.385, z + 0.02, 0.22, 0.05, 0.2, 1);
    k.sph(1, C.snow, -0.2, 0.365, z + 0.13, 0.17, 0.045, 0.1, 1);
  }
  function chest() {
    const G = bake('chestBase', chestBase), lid = bake('chestLid', chestLid);
    lid.position.set(0, LID_Y, LID_Z); G.add(lid);
    G.userData.lid = lid;
    G.userData.open = k => { lid.rotation.x = -1.85 * Math.max(0, Math.min(1, k || 0)); };
    return G;
  }

  // ---------- stall ----------
  function stallParts(k) {
    k.box(1.8, 0.62, 0.5, C.wood, 0, 0.33, 0.18);
    [-0.6, -0.2, 0.2, 0.6].forEach(x => k.box(0.05, 0.56, 0.04, C.woodD, x, 0.33, 0.43));
    k.box(2, 0.12, 0.68, C.woodL, 0, 0.7, 0.17);
    k.box(1.84, 0.1, 0.54, C.woodD, 0, 0.05, 0.18);
    [-1, 1].forEach(s => { k.cyl(0.055, 0.06, 1.72, C.woodD, s * 0.88, 0.86, -0.42, 0, 0, 0, 8); k.cyl(0.05, 0.05, 1.42, C.woodD, s * 0.88, 0.71, -0.06, 0, 0, 0, 8); });
    k.box(1.8, 0.5, 0.06, C.wood, 0, 1.2, -0.44);
    // awning: rises to the back so the counter stays visible from above
    const a = 0.56, n = 7, w = 2 / n;
    k.at(0, 1.62, -0.18, a, 0, 0, q => {
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * w - 1, c = i % 2 ? C.cream : C.coral;
        q.box(w, 0.07, 0.74, c, x, 0, 0);
      }
      q.sph(1, C.snow, -0.42, 0.04, -0.28, 0.5, 0.08, 0.15); q.sph(1, C.snow, 0.5, 0.04, -0.29, 0.4, 0.07, 0.12);
    });
    for (let i = 0; i < n; i++) k.cyl(w / 2, w / 2, 0.06, i % 2 ? C.cream : C.coral, (i + 0.5) * w - 1, 1.41, 0.13, PI / 2, 0, 0, 12);
    // goods
    k.box(0.5, 0.12, 0.4, C.woodD, -0.66, 0.81, 0.2);
    [[-0.79, 0.12], [-0.55, 0.12], [-0.79, 0.3], [-0.55, 0.3], [-0.67, 0.21]].forEach((p, i) => k.sph(0.11, C.red, p[0], i === 4 ? 0.98 : 0.9, p[1], 1, 0.95, 1, 1));
    k.lat([[0.001, 0], [0.13, 0], [0.16, 0.06], [0.16, 0.2], [0.11, 0.26], [0.001, 0.26]], C.teal, -0.18, 0.76, 0.16, '', 12); k.cyl(0.13, 0.13, 0.07, C.cream, -0.18, 1.05, 0.16, 0, 0, 0, 12);
    k.lat([[0.001, 0], [0.11, 0], [0.135, 0.05], [0.135, 0.14], [0.09, 0.2], [0.001, 0.2]], C.plum, 0.14, 0.76, 0.26, '', 12); k.cyl(0.11, 0.11, 0.06, C.gold, 0.14, 0.98, 0.26, 0, 0, 0, 12);
    k.box(0.44, 0.07, 0.4, C.cream, 0.64, 0.79, 0.2);
    [[0.54, 0.3], [0.76, 0.28], [0.65, 0.1]].forEach(p => { k.cyl(0.1, 0.1, 0.1, C.gold, p[0], 0.87, p[1], 0, 0, 0, 10); });
    k.coin(0.17, 0, 0.36, 0.48);
  }

  // ---------- items ----------
  const heartGeo = () => puffGeo('heart', heartLine, 0.22, 32, 5);
  const leafGeo = () => puffGeo('leaf', leafLine, 0.16, 24, 3);
  function boot(k, c, cuff) { // toe along +X
    k.cyl(0.17, 0.18, 0.46, c, -0.16, 0.5, 0); k.sph(1, c, 0.05, 0.22, 0, 0.36, 0.23, 0.195);
    k.box(0.7, 0.12, 0.4, C.woodD, 0.06, 0.06, 0); k.cyl(0.23, 0.22, 0.2, cuff, -0.16, 0.76, 0); k.cyl(0.16, 0.16, 0.02, C.ink, -0.16, 0.865, 0);
    k.cyl(0.2, 0.205, 0.08, C.gold, -0.16, 0.5, 0);
  }
  const ITEMS = {
    heart(k) {
      k.put(heartGeo(), C.red, 0, 0.6, 0, 0, 0, 0, 1.1, 1.1, 1.1);
      k.sph(1, C.white, -0.28, 0.82, 0.18, 0.12, 0.075, 0.05, 1, 0.7); k.sph(0.045, C.white, -0.4, 0.68, 0.13, 1, 1, 0.8, 1);
    },
    magnet(k) {
      k.at(0, 0.6, 0, 0, 0, -0.42, q => {
        q.tor(0.3, 0.155, C.red, 0, -0.1, 0, 0, 0, PI, PI, 14, 10);
        [-1, 1].forEach(s => { q.cyl(0.155, 0.155, 0.24, C.red, s * 0.3, 0.01, 0); q.cyl(0.165, 0.165, 0.2, C.steel, s * 0.3, 0.22, 0); });
        q.coin(0.17, 0, 0.42, 0.02, 0, 0, 0.42);
      });
    },
    pocket(k) {
      k.lat([[0.001, 0.08], [0.26, 0.08], [0.43, 0.2], [0.48, 0.38], [0.4, 0.6], [0.22, 0.78], [0.17, 0.84], [0.22, 0.94], [0.33, 1.08], [0.27, 1.09], [0.12, 0.92], [0.001, 0.9]], C.plum, 0, 0, 0, '', 18);
      k.tor(0.19, 0.055, C.gold, 0, 0.84, 0, PI / 2);
      [-1, 1].forEach(s => { k.cyl(0.03, 0.03, 0.24, C.gold, s * 0.09, 0.73, 0.25, -0.55, 0, s * 0.35, 8); k.sph(0.06, C.gold, s * 0.14, 0.62, 0.34, 1, 1, 1, 1); });
      k.coin(0.2, 0, 0.36, 0.45, -0.12);
      k.coin(0.14, 0.02, 1.07, 0, 0, 0.2, 0.2);
    },
    boots(k) {
      k.at(-0.12, 0.2, -0.26, 0, -0.35, 0, q => boot(q, C.tealD, C.cream));
      k.at(0.08, 0.1, 0.14, 0, -0.35, 0, q => boot(q, C.teal, C.cream));
    },
    spring(k) {
      k.cyl(0.42, 0.46, 0.16, C.coral, 0, 0.14, 0); k.cyl(0.46, 0.42, 0.16, C.coral, 0, 1.06, 0); k.cyl(0.32, 0.32, 0.04, C.gold, 0, 1.15, 0);
      k.put(geo('helix', () => {
        const cv = new T.Curve(); cv.getPoint = (t, v) => (v || new T.Vector3()).set(cos(t * TAU * 3.5) * 0.31, 0.22 + t * 0.76, sin(t * TAU * 3.5) * 0.31);
        return new T.TubeGeometry(cv, 70, 0.068, 7, false);
      }), C.teal);
    },
    charger(k) {
      const n = 8;
      k.at(0, 0.6, -0.22, 0, 0, 0.2, q => {
        q.cyl(0.43, 0.43, 0.16, C.plum, 0, 0, 0, PI / 2, 0, 0, 20);
        for (let i = 0; i < n; i++) { const a = i / n * TAU; q.box(0.2, 0.18, 0.16, C.plum, cos(a) * 0.46, sin(a) * 0.46, 0, 0, 0, a); }
      });
      k.cyl(0.27, 0.27, 0.6, C.teal, 0, 0.57, 0.1); k.cyl(0.29, 0.29, 0.13, C.gold, 0, 0.26, 0.1); k.cyl(0.29, 0.29, 0.13, C.gold, 0, 0.9, 0.1); k.cyl(0.12, 0.12, 0.12, C.steel, 0, 1.01, 0.1);
      k.put(extrude('bolt', [[0.06, 0.25], [-0.16, -0.04], [-0.02, -0.04], [-0.06, -0.25], [0.16, 0.05], [0.02, 0.05]], 0.08, 0.015), C.cream, 0, 0.58, 0.38);
    },
    shield(k) {
      k.cyl(0.46, 0.46, 0.16, C.blue, 0, 0.55, 0, PI / 2, 0, 0, 24); k.sph(1, C.blue, 0, 0.55, 0.07, 0.42, 0.42, 0.12);
      k.tor(0.45, 0.085, C.gold, 0, 0.55, 0.03, 0, 0, 0, TAU, 24, 8);
      k.put(extrude('star', starPts(0.27), 0.1, 0.02), C.cream, 0, 0.54, 0.2);
      k.tor(0.085, 0.035, C.gold, 0, 1.11, 0.02, 0, 0, 0, TAU, 12);
    },
    clover(k) {
      k.tor(0.55, 0.055, C.greenD, 0.55, 0.62, -0.02, 0, 0, PI, 1.1, 8);
      k.at(0, 0.68, 0, 0, 0, 0, q => {
        for (let i = 0; i < 4; i++) {
          const a = i * PI / 2 + PI / 4, r = 0.27;
          q.put(leafGeo(), C.green, -sin(a) * r, cos(a) * r, 0, 0, 0, a, 0.5, 0.54, 0.7);
          q.sph(1, C.lime, -sin(a) * 0.25, cos(a) * 0.25, 0.09, 0.035, 0.13, 0.04, 1, a);
        }
        q.sph(0.07, C.lime, 0, 0, 0.07, 1, 1, 0.7, 1);
      });
    },
    hourglass(k) {
      k.cyl(0.42, 0.45, 0.14, C.wood, 0, 0.12, 0, 0, 0, 0, 18); k.cyl(0.45, 0.42, 0.14, C.wood, 0, 1.08, 0, 0, 0, 0, 18);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.cyl(0.04, 0.04, 0.86, C.gold, cos(a) * 0.37, 0.6, sin(a) * 0.37, 0, 0, 0, 8); }
      k.lat([[0.27, 0.2], [0.3, 0.3], [0.25, 0.44], [0.07, 0.58], [0.07, 0.62], [0.25, 0.76], [0.3, 0.9], [0.27, 1]], C.sky, 0, 0, 0, 'glass');
      k.lat([[0.001, 0.2], [0.25, 0.2], [0.27, 0.28], [0.2, 0.36], [0.001, 0.46]], C.coral, 0, 0, 0);
      k.lat([[0.001, 0.57], [0.04, 0.6], [0.22, 0.75], [0.25, 0.83], [0.001, 0.83]], C.coral, 0, 0, 0); k.cyl(0.025, 0.025, 0.2, C.coral, 0, 0.5, 0, 0, 0, 0, 6);
    },
    spyglass(k) { // big lens up and to the right, turned towards the viewer
      k.at(0, 0.6, 0, 0.45, 0, -0.85, q => {
        q.cyl(0.14, 0.14, 0.34, C.woodL, 0, -0.42, 0); q.cyl(0.19, 0.19, 0.36, C.wood, 0, -0.12, 0); q.cyl(0.25, 0.24, 0.42, C.coral, 0, 0.26, 0);
        q.cyl(0.19, 0.16, 0.09, C.gold, 0, -0.57, 0); q.cyl(0.225, 0.225, 0.09, C.gold, 0, -0.27, 0); q.cyl(0.285, 0.285, 0.1, C.gold, 0, 0.07, 0);
        q.cyl(0.31, 0.29, 0.13, C.gold, 0, 0.48, 0); q.cyl(0.24, 0.24, 0.02, C.sky, 0, 0.55, 0); q.sph(1, C.white, -0.08, 0.56, 0.06, 0.07, 0.015, 0.05, 1);
      });
    }
  };
  window.Loot = {
    chest,
    stall: () => bake('stall', stallParts),
    item(id) { if (!Object.prototype.hasOwnProperty.call(ITEMS, id)) id = 'heart'; return bake('item_' + id, ITEMS[id]); }
  };
})();
