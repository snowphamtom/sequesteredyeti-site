/* Thimble Hollow packs: wrapped gifts, reveal stage, confetti. Each part is one vertex-coloured mesh; geometry is shared between instances. */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const clamp = v => Math.min(1, Math.max(0, +v || 0)), ease = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const rnd = i => { const v = sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const geos = {}, mats = {};
  const geo = (k, f) => geos[k] || (geos[k] = f());
  const KIND = {
    post: { n: 2, R: 0.6, paper: 0x2fa79b, lid: 0x3bbcae, inner: 0xd8f5ea, bow: 0xff7f5e, bowD: 0xe8623f, deco: 0xfff0d2, loops: 2, big: 1.18 },
    standard: { n: 7, R: 0.54, paper: 0xff7f5e, lid: 0xff8f6f, inner: 0xffe6d0, bow: 0xffc23d, bowD: 0xe9a02c, deco: 0xffa384, loops: 2, big: 1.2 },
    deluxe: { n: 7, R: 0.55, paper: 0x43277a, lid: 0x55338f, inner: 0xffe9b0, bow: 0xffc940, bowD: 0xeda42c, deco: 0xffe49a, loops: 4, big: 1.12 }
  };
  const H = 0.82, RIM = 1.07; // wall height, lid overhang
  // ---------- geometry ----------
  // Radius of a unit rounded square (n 7) or circle (n 2); angle 0 is +Z.
  const rad = (n, a) => Math.pow(Math.pow(abs(cos(a)), n) + Math.pow(abs(sin(a)), n), -1 / n);
  // Sweep a [radius, y] outline (run upward on the outside) through an angle range. Crisp between outline steps, smooth round the side.
  function sweep(n, prof, a0, a1, seg, caps) {
    const P = [], N = [], I = [], at = (p, a) => { const r = p[0] * rad(n, a); return new T.Vector3(sin(a) * r, p[1], cos(a) * r); };
    for (let j = 0; j < prof.length - 1; j++) {
      const p = prof[j], q = prof[j + 1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], o = P.length / 3;
      for (let i = 0; i <= seg; i++) {
        const a = a0 + (a1 - a0) * i / seg, A = at(p, a), B = at(q, a);
        const nn = at(m, a + 0.02).sub(at(m, a - 0.02)).cross(B.clone().sub(A)).normalize();
        P.push(...A.toArray(), ...B.toArray()); N.push(...nn.toArray(), ...nn.toArray());
        if (i < seg) { const k = o + i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
    }
    if (caps) [a0, a1].forEach((a, s) => {
      const o = P.length / 3, f = s ? 1 : -1;
      prof.slice(0, -1).forEach(p => { P.push(...at(p, a).toArray()); N.push(cos(a) * f, 0, -sin(a) * f); });
      for (let i = 1; i < prof.length - 2; i++) s ? I.push(o, o + i, o + i + 1) : I.push(o, o + i + 1, o + i);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I);
    return g;
  }
  const wall = (R, t, y0, y1, b) => [[R - t, y0], [R - b, y0], [R, y0 + b], [R, y1 - b], [R - b, y1], [R - t, y1], [R - t, y0]];
  function ext(pts, hole, d, b) {
    const V = l => l.map(p => new T.Vector2(p[0], p[1])), s = new T.Shape(V(pts));
    if (hole) s.holes.push(new T.Path(V(hole)));
    return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2 }).translate(0, 0, -d / 2);
  }
  function rbox(w, h, d) {
    const r = Math.min(w, d) * 0.12;
    return ext([[-w / 2 + r, -d / 2], [w / 2 - r, -d / 2], [w / 2, -d / 2 + r], [w / 2, d / 2 - r], [w / 2 - r, d / 2], [-w / 2 + r, d / 2], [-w / 2, d / 2 - r], [-w / 2, -d / 2 + r]]
      .map(p => [p[0] * (1 - 0.04 / w), p[1] * (1 - 0.04 / d)]), null, h - 0.04, 0.02).rotateX(-PI / 2);
  }
  const star = (R, k, n) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI + PI / 2, r = i % 2 ? R * k : R; return [cos(a) * r, sin(a) * r]; });
  const M4 = (x, y, z, rx, ry, rz, s) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), new T.Vector3(1, 1, 1).multiplyScalar(s || 1));
  // parts: [geometry, hex, matrix?] -> one geometry with a colour per vertex
  function merge(parts) {
    const P = [], N = [], K = [], c = new T.Color();
    parts.forEach(p => {
      const g = p[0].index ? p[0].toNonIndexed() : p[0].clone(); if (p[2]) g.applyMatrix4(p[2]);
      c.set(p[1]);
      for (const v of g.attributes.position.array) P.push(v);
      for (const v of g.attributes.normal.array) N.push(v);
      for (let i = g.attributes.position.count; i--;) K.push(c.r, c.g, c.b);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3));
    g.computeBoundingSphere(); return g;
  }
  // ---------- gift parts ----------
  function panelGeo(kind) { // quarter wall centred on +Z, hinge line at its outer foot
    return geo('panel' + kind, () => {
      const D = KIND[kind], n = D.n, R = D.R, L = [];
      L.push([sweep(n, wall(R, 0.06, 0.02, H, 0.015), -PI / 4, PI / 4, 20, true), D.paper]);
      L.push([sweep(n, [[R - 0.062, H - 0.01], [R - 0.062, 0.03]], -PI / 4, PI / 4, 20), D.inner]);
      const band = (a, w, e, c) => L.push([sweep(n, wall(R + e, e + 0.02, 0.03, H - 0.02, 0.008), a - w, a + w, 4, true), c]);
      band(0, 0.17, 0.028, D.bow);
      if (kind === 'standard') [-0.62, -0.38, 0.38, 0.62].forEach(a => band(a, 0.055, 0.007, D.deco));
      const put = (g, a, y, s, rz) => { const r = rad(n, a) * R; L.push([g, D.deco, M4(sin(a) * r, y, cos(a) * r, 0, n === 2 ? a : 0, rz || 0, s)]); };
      if (kind === 'post') {
        const dot = new T.SphereGeometry(1, 12, 8).scale(1, 1, 0.22);
        [[-0.6, 0.2], [-0.36, 0.36], [-0.6, 0.52], [0.36, 0.2], [0.6, 0.36], [0.36, 0.52]].forEach(p => put(dot, p[0], p[1], 0.052));
      }
      if (kind === 'deluxe') {
        const st = ext(star(1, 0.5, 5), null, 0.12, 0.06), sp = ext(star(1, 0.34, 4), null, 0.1, 0.05);
        [[-0.5, 0.47, 0.1, 0.2], [0.42, 0.25, 0.085, -0.25], [0.56, 0.52, 0.055, 0.3]].forEach(p => put(st, ...p));
        [[-0.36, 0.24, 0.05, 0], [-0.64, 0.2, 0.035, 0], [0.33, 0.5, 0.035, 0], [0.62, 0.3, 0.035, 0]].forEach(p => put(sp, ...p));
      }
      return merge(L).translate(0, 0, -R);
    });
  }
  function lidGeo(kind) { // rim at y 0
    return geo('lid' + kind, () => {
      const D = KIND[kind], R = D.R * RIM, h = 0.2, top = h + 0.02, len = R * 2 + 0.05;
      const L = [[sweep(D.n, [[R - 0.07, 0.1], [R - 0.07, 0], [R - 0.02, 0], [R, 0.02], [R, h - 0.07], [R - 0.02, h - 0.025], [R - 0.07, h], [0.001, top]], 0, TAU, 72), D.lid],
        [sweep(D.n, [[0.001, 0.1], [R - 0.07, 0.1]], 0, TAU, 48), D.inner]];
      [0, PI / 2].forEach(a => L.push([rbox(0.2, 0.12, len), D.bow, M4(0, h - 0.02, 0, 0, a)]));
      for (let i = 0; i < 4; i++) L.push([rbox(0.2, h + 0.01, 0.08), D.bow, M4(0, h / 2 + 0.03, 0, 0, i * PI / 2).multiply(M4(0, 0, len / 2 - 0.04))]);
      // bow: ring-shaped loops, tails and a knot
      const drop = (w, t) => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU; return [0.21 - cos(a) * (0.21 - t), sin(a) * (w - t) * Math.pow(sin(a / 2), 0.8)]; });
      const loop = ext(drop(0.16, 0), drop(0.16, 0.05), 0.15, 0.018), tail = ext([[0, -0.07], [0.36, -0.09], [0.29, 0], [0.36, 0.09], [0, 0.07]], null, 0.03, 0.012).rotateX(-PI / 2);
      const B = D.big, y = top + 0.07;
      for (let i = 0; i < D.loops; i++) L.push([loop, i > 1 ? D.bowD : D.bow, M4(0, y, 0, 0, i > 1 ? (i - 2) * PI + PI / 2 : i * PI, 0, B).multiply(M4(0.01, 0, 0, 0, 0, i > 1 ? 1.0 : 0.5))]);
      [-0.95, -2.2].forEach(a => L.push([tail, D.bowD, M4(0, top + 0.045, 0, 0, a, -0.02, B)]));
      L.push([new T.SphereGeometry(0.1, 16, 12).scale(1, 0.9, 1), D.bow, M4(0, y + 0.02, 0, 0, 0, 0, B)]);
      return merge(L);
    });
  }
  const baseGeo = kind => geo('base' + kind, () => { const D = KIND[kind]; return merge([[sweep(D.n, [[0.001, 0], [D.R - 0.07, 0], [D.R - 0.07, 0.04], [0.001, 0.04]], 0, TAU, 48), D.inner]]); });
  const paperMat = () => mats.paper || (mats.paper = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: T.DoubleSide }));
  // Soft halo: the far half of a sphere, so it only ever shows behind the gift.
  const glowMat = () => mats.glow || (mats.glow = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(0xc78bff) } },
    vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 c;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*pow(f,2.6)*.16,1.);\n#include <colorspace_fragment>\n}'
  }));
  function mesh(g, m, solid) { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = !!solid; return q; }

  function gift(kind) {
    if (!KIND[kind]) kind = 'standard';
    const D = KIND[kind], G = new T.Group(), inner = new T.Group(), M = paperMat(); G.add(inner);
    const base = mesh(baseGeo(kind), M, true), lid = mesh(lidGeo(kind), M, true), hinges = [], lidY = H - 0.1;
    inner.add(base, lid); lid.position.y = lidY;
    for (let i = 0; i < 4; i++) {
      const turn = new T.Group(), p = mesh(panelGeo(kind), M, true);
      turn.rotation.y = i * PI / 2; p.position.z = D.R; turn.add(p); inner.add(turn); hinges.push(p);
    }
    let halo = null;
    if (kind === 'deluxe') { halo = mesh(geo('halo', () => new T.SphereGeometry(1.15, 28, 18)), glowMat()); halo.position.y = 0.65; inner.add(halo); }
    G.userData.kind = kind;
    G.userData.shake = k => { // the wobble returns to upright at k 0 and k 1
      k = clamp(k); const w = sin(k * PI * 15) * k * (1.25 - k * 0.5), s = 1 + 0.12 * k * k, q = abs(sin(k * PI * 15)) * k;
      inner.rotation.set(sin(k * PI * 11) * 0.04 * k, w * 0.1, w * 0.09);
      inner.position.y = q * 0.07; inner.scale.set(s * (1 + q * 0.02), s * (1 - q * 0.03), s * (1 + q * 0.02));
    };
    G.userData.open = k => {
      k = clamp(k); inner.visible = k < 1;
      const u = 1 - Math.pow(1 - k, 2), end = Math.max(0.001, 1 - ease(0.68, 1, k));
      lid.position.set(u * 0.95, lidY + u * 3.1 - k * k * 1.2, -u * 0.5);
      lid.rotation.set(-k * 2.6, k * 1.5, -k * 4.2); lid.scale.setScalar(Math.max(0.001, 1 - ease(0.6, 0.98, k)));
      const f = ease(0.08, 0.62, k), b = f + sin(clamp((k - 0.45) / 0.3) * PI) * 0.04;
      hinges.forEach(p => { p.rotation.x = b * 1.46; p.position.y = f * 0.035; p.scale.setScalar(end); });
      base.scale.setScalar(end);
      if (halo) halo.scale.setScalar(end * (1 + sin(k * PI) * 0.25));
    };
    return G;
  }

  // ---------- stage: the pedestal top is at y 0, so a gift or pet at the origin stands on it ----------
  const BEAM_Y = 0.75;
  function beamGeo(seed, n) { // flat fan, bright at the hub and black (invisible when added) at the tips and edges
    return geo('beam' + seed, () => {
      const P = [], K = [];
      for (let i = 0; i < n; i++) {
        const a = (i + rnd(seed + i) * 0.35) / n * TAU, w = (0.1 + rnd(seed + i * 3) * 0.07), L = 2.5 + rnd(seed + i * 7) * 1;
        [-1, 1].forEach(s => {
          const A = [0, 0], S = 8, at = (r, e) => [sin(a + e * w) * r, cos(a + e * w) * r];
          for (let j = 0; j < S; j++) {
            const r0 = L * j / S, r1 = L * (j + 1) / S, b0 = Math.pow(1 - j / S, 2.6), b1 = Math.pow(1 - (j + 1) / S, 2.6);
            const q = [[j ? at(r0, 0) : A, b0], [at(r1, 0), b1], [at(r1, s), 0], [j ? at(r0, s) : A, j ? 0 : b0]];
            [0, 1, 2, 0, 2, 3].forEach(t => { P.push(q[t][0][0], q[t][0][1], 0); K.push(q[t][1], q[t][1], q[t][1]); });
          }
        });
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return g;
    });
  }
  const haloDisc = () => geo('disc', () => {
    const g = new T.RingGeometry(0, 1.5, 40, 8), p = g.attributes.position, K = [];
    for (let i = 0; i < p.count; i++) { const v = Math.pow(1 - Math.hypot(p.getX(i), p.getY(i)) / 1.5001, 2); K.push(v, v, v); }
    g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return g;
  });
  const NS = 46;
  function stage(color) {
    const G = new T.Group(), c = new T.Color(), add = () => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });
    const body = new T.MeshStandardMaterial({ color: 0xfff0d2, roughness: 0.8 }), trim = new T.MeshStandardMaterial({ roughness: 0.55 });
    const mA = add(), mB = add(), mH = add(), mS = add(); mS.vertexColors = false;
    const lathe = (k, pts) => geo(k, () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 56));
    const ped = mesh(lathe('ped', [[0, -0.42], [1.22, -0.42], [1.27, -0.38], [1.27, -0.27], [1.22, -0.23], [1.04, -0.23], [1.0, -0.19], [1.0, -0.1], [1.08, -0.06], [1.08, -0.03], [1.05, 0], [0, 0]]), body, true);
    const ring = mesh(geo('ring', () => new T.TorusGeometry(1.09, 0.05, 10, 56).rotateX(PI / 2).translate(0, -0.055, 0)), trim, true);
    const beads = mesh(geo('beads', () => {
      const b = new T.SphereGeometry(0.055, 10, 8); return merge(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [b, 0xffffff, M4(sin(a) * 1.265, -0.325, cos(a) * 1.265)]; }));
    }), trim, true);
    const bA = mesh(beamGeo(1, 11), mA), bB = mesh(beamGeo(50, 9), mB), disc = mesh(haloDisc(), mH);
    bA.position.set(0, BEAM_Y, -1.35); bB.position.set(0, BEAM_Y, -1.4); disc.position.set(0, BEAM_Y, -1.3);
    const sp = new T.InstancedMesh(geo('spark', () => new T.ShapeGeometry(new T.Shape(star(1, 0.24, 4).map(p => new T.Vector2(p[0], p[1]))))), mS, NS);
    sp.frustumCulled = false; G.add(ped, ring, beads, bA, bB, disc, sp);
    const O = new T.Object3D();
    G.userData.tint = col => {
      c.set(col); trim.color.copy(c); mA.color.copy(c); mB.color.copy(c).lerp(new T.Color(0xffffff), 0.3); mH.color.copy(c); mS.color.copy(c).lerp(new T.Color(0xffffff), 0.15);
    };
    G.userData.anim = (t, power) => {
      const p = clamp(power); t = +t || 0;
      const L = 0.35 + 0.65 * p, pulse = 1 + sin(t * 2.1) * 0.04;
      bA.rotation.z = t * 0.12; bB.rotation.z = -t * 0.08; bA.scale.setScalar(L * pulse); bB.scale.setScalar(L * 0.9 / pulse); disc.scale.setScalar((0.6 + 0.4 * p) * pulse);
      mA.opacity = 0.06 + 0.6 * p; mB.opacity = 0.03 + 0.37 * p; mH.opacity = 0.08 + 0.5 * p;
      sp.count = Math.round(6 + (NS - 6) * p);
      for (let i = 0; i < sp.count; i++) {
        const f = (rnd(i + 5) + t * (0.07 + rnd(i + 90) * 0.07)) % 1, a = rnd(i + 200) * TAU + t * 0.15, r = 1.1 + rnd(i + 300) * 1.1;
        O.position.set(sin(a) * r, -0.2 + f * 2.7, cos(a) * r * 0.6 - 0.35);
        O.rotation.set(0, 0, sin(t + i) * 0.3);
        O.scale.setScalar(Math.max(0.001, (0.035 + rnd(i + 400) * 0.055) * (0.65 + 0.35 * p) * sin(f * PI) * (0.65 + 0.35 * sin(t * 4 + i * 2.4))));
        O.updateMatrix(); sp.setMatrixAt(i, O.matrix);
      }
      sp.instanceMatrix.needsUpdate = true;
    };
    G.userData.tint(color || '#ffc23d'); G.userData.anim(0, 0);
    return G;
  }

  // ---------- confetti ----------
  const NC = 120, LIFE = 2.5;
  function confetti(color) {
    const G = new T.Group(), O = new T.Object3D(), base = new T.Color(color || '#ffc23d');
    const m = mats.conf || (mats.conf = new T.MeshStandardMaterial({ roughness: 0.6, side: T.DoubleSide }));
    const q = new T.InstancedMesh(geo('conf', () => new T.BoxGeometry(0.1, 0.065, 0.014)), m, NC); q.frustumCulled = false; G.add(q);
    const pal = [base, base.clone().lerp(new T.Color(0xffffff), 0.5), base, new T.Color(0xffc23d), new T.Color(0x2fa79b), new T.Color(0xff7f5e), new T.Color(0xfff0d2)];
    for (let i = 0; i < NC; i++) q.setColorAt(i, pal[i % pal.length]);
    G.userData.anim = sec => {
      const t = +sec || 0; q.visible = t > 0 && t < LIFE; if (!q.visible) return;
      const d = (1 - Math.exp(-3.4 * t)) / 3.4, fall = 1.5 * (t - (1 - Math.exp(-2.2 * t)) / 2.2);
      for (let i = 0; i < NC; i++) {
        const a = i * 2.39996, e = Math.asin(((i * 37 % NC) + 0.5) / NC * 1.35 - 0.35), v = 3.2 + rnd(i + 900) * 4.2, w = rnd(i + 1300) * TAU;
        O.position.set(sin(a) * cos(e) * v * d + sin(t * 4 + w) * 0.08 * t, sin(e) * v * d * 1.15 - fall * (0.8 + rnd(i + 70) * 0.5), cos(a) * cos(e) * v * d + cos(t * 3.4 + w) * 0.08 * t);
        O.rotation.set(w + t * (4 + rnd(i + 30) * 7), w * 2 + t * 3, w * 3 + t * (rnd(i + 60) * 8 - 4));
        O.scale.setScalar(Math.max(0.001, Math.min(1, t * 12) * (0.75 + rnd(i + 40) * 0.6) * (1 - ease(1.5 + rnd(i + 80) * 0.5, LIFE, t))));
        O.updateMatrix(); q.setMatrixAt(i, O.matrix);
      }
      q.instanceMatrix.needsUpdate = true;
    };
    G.userData.anim(0); return G;
  }
  window.Packs = { gift, stage, confetti };
})();
