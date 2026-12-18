/* Thimble Hollow: second batch of original creatures (2 uncommon, 3 rare). Needs global THREE and pets.js. */
(function () {
  'use strict';
  var T = window.THREE, PI = Math.PI, geos = {}, mats = {}, fits = {};

  function geo(key, f) { return geos[key] || (geos[key] = f()); }
  function mat(c, glow) {
    var k = c + (glow || '');
    if (!mats[k]) {
      mats[k] = new T.MeshStandardMaterial({ color: c, roughness: 0.8 });
      if (glow) { mats[k].emissive.set(c); mats[k].emissiveIntensity = glow; }
    }
    return mats[k];
  }
  // rounded box: seg 3 (108 tris) for small parts, 5 (300 tris) for big ones
  function rbox(w, h, d, r, seg) {
    r = Math.min(r, w / 2, h / 2, d / 2);
    return geo(['b', w, h, d, r, seg].map(function (v) { return +(+v || 0).toFixed(3) || v; }).join(), function () {
      var g = new T.BoxGeometry(2, 2, 2, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal;
      var half = [w / 2, h / 2, d / 2], v = new T.Vector3(), q = new T.Vector3();
      function remap(u, H) {
        var i = Math.round((u + 1) / 2 * seg), e = Math.min(i, seg - i), s = i < seg / 2 ? -1 : 1;
        return s * (H - (seg === 3 ? [0, r] : [0, r * 0.586, r])[e]);
      }
      for (var i = 0; i < p.count; i++) {
        v.set(remap(p.getX(i), half[0]), remap(p.getY(i), half[1]), remap(p.getZ(i), half[2]));
        q.set(T.MathUtils.clamp(v.x, r - half[0], half[0] - r), T.MathUtils.clamp(v.y, r - half[1], half[1] - r), T.MathUtils.clamp(v.z, r - half[2], half[2] - r));
        v.sub(q).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r);
      }
      return g;
    });
  }
  function add(p, g, c, x, y, z, shadow, glow) {
    var m = new T.Mesh(g, mat(c, glow));
    m.position.set(x, y, z); m.castShadow = !!shadow; p.add(m); return m;
  }
  function grp(p, x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); p.add(g); return g; }
  function box(p, c, w, h, d, x, y, z, r) { return add(p, rbox(w, h, d, r || Math.min(w, h, d) * 0.42, 5), c, x, y, z, true); }
  function bit(p, c, w, h, d, x, y, z, r) { return add(p, rbox(w, h, d, r || Math.min(w, h, d) * 0.4, 3), c, x, y, z, false); }
  function ball(p, c, w, h, d, x, y, z, shadow, glow) {
    var m = add(p, geo(shadow ? 'S' : 's', function () { return shadow ? new T.SphereGeometry(0.5, 12, 8) : new T.SphereGeometry(0.5, 8, 6); }), c, x, y, z, shadow, glow);
    m.scale.set(w, h, d); return m;
  }
  // soft-tipped cone, base at its own origin
  function cone(p, c, w, h, d, x, y, z, rx, rz, glow) {
    var m = add(p, geo('cone', function () {
      return new T.LatheGeometry([[0.5, 0], [0.42, 0.3], [0.26, 0.68], [0.12, 0.93], [0, 1]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 9);
    }), c, x, y, z, true, glow);
    m.scale.set(w, h, d); m.rotation.set(rx || 0, 0, rz || 0); return m;
  }
  function tube(p, c, rt, rb, h, x, y, z) {
    return add(p, geo('t' + [rt, rb, h], function () { return new T.CylinderGeometry(rt, rb, h, 14); }), c, x, y, z, true);
  }
  function ring(p, c, R, r, arc, x, y, z) {
    return add(p, geo('r' + [R, r, arc], function () { return new T.TorusGeometry(R, r, 6, 14, arc); }), c, x, y, z, true);
  }
  function eyes(b, head, dx, y, z, s) {
    [-1, 1].forEach(function (k) {
      var e = grp(head, k * dx, y, z);
      ball(e, '#2b2233', s, s * 1.25, s * 0.55, 0, 0, 0);
      ball(e, '#ffffff', s * 0.42, s * 0.42, s * 0.3, s * 0.14, s * 0.3, s * 0.2);
      b.eyes.push(e);
    });
  }
  function leg(b, c, w, h, d, x, z, phase) {
    var g = grp(b.rig, x, h, z); box(g, c, w, h + w * 0.4, d, 0, -h / 2 + w * 0.2, 0);
    b.legs.push([g, phase]); return g;
  }
  function legs4(b, c, s, h, x, zf, zb) {
    leg(b, c, s, h, s, -x, zf, 0); leg(b, c, s, h, s, x, zf, PI);
    leg(b, c, s, h, s, -x, zb, PI); leg(b, c, s, h, s, x, zb, 0);
  }
  var HEAD = [1.22, 1.1, 1, 0.94], BODY = [0.74, 0.87, 1, 1.1], HIGH = [0.7, 0.85, 1.05, 1.3];
  function head(b, x, y, z) { b.head = grp(b.rig, x, y, z); b.head.scale.setScalar(HEAD[b.k]); return b.head; }
  function body(b, x, y, z) { var g = grp(b.rig, x, y, z); g.scale.setScalar(BODY[b.k]); return g; }

  var oldMake = window.Pets.make, list = window.Pets.list;

  // ice, glass and glow; opts: o opacity, g emissive strength, f flat shaded
  function fancy(c, o, g, f) {
    var k = ['x', c, o, g, f].join();
    if (!mats[k]) {
      mats[k] = new T.MeshStandardMaterial({ color: c, roughness: 0.3, flatShading: !!f, transparent: o < 1, opacity: o, depthWrite: o > 0.6 });
      mats[k].emissive.set(c); mats[k].emissiveIntensity = g || 0;
    }
    return mats[k];
  }
  function put(p, g, m, x, y, z, shadow) { var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = !!shadow; p.add(o); return o; }
  // many copies of one shape in a single mesh; each item is [x,y,z, w,h,d, rx,ry,rz]
  function multi(key, base, items) {
    return geo('m' + key, function () {
      var pos = [], nor = [], idx = [], o = new T.Object3D(), nm = new T.Matrix3(), v = new T.Vector3();
      var bp = base.attributes.position, bn = base.attributes.normal;
      items.forEach(function (a) {
        var start = pos.length / 3, i;
        o.position.set(a[0], a[1], a[2]); o.scale.set(a[3], a[4], a[5]); o.rotation.set(a[6] || 0, a[7] || 0, a[8] || 0, 'YXZ');
        o.updateMatrix(); nm.getNormalMatrix(o.matrix);
        for (i = 0; i < bp.count; i++) {
          v.fromBufferAttribute(bp, i).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(bn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        }
        if (base.index) for (i = 0; i < base.index.count; i++) idx.push(base.index.array[i] + start);
        else for (i = 0; i < bp.count; i++) idx.push(start + i);
      });
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      return g;
    });
  }
  function dot() { return geo('dot', function () { return new T.SphereGeometry(0.5, 6, 5); }); }
  function spike() {
    return geo('spike', function () {
      return new T.LatheGeometry([[0.5, 0], [0.42, 0.3], [0.26, 0.68], [0.12, 0.93], [0, 1]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 8);
    });
  }
  // six-sided crystal, base at origin
  function crystal() { return geo('crystal', function () { var g = new T.LatheGeometry([[0, 0], [0.38, 0.02], [0.5, 0.55], [0, 1]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 6); return g; }); }
  function gem() { return geo('gem', function () { return new T.OctahedronGeometry(0.5, 0); }); }
  function drop() {
    return geo('drop', function () {
      return new T.LatheGeometry([[0, -0.5], [0.24, -0.45], [0.42, -0.28], [0.48, -0.06], [0.4, 0.16], [0.24, 0.42], [0.1, 0.68], [0, 0.85]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 14);
    });
  }
  function bead() { return geo('bead', function () { return new T.LatheGeometry([[0, -0.5], [0.42, -0.28], [0.46, 0], [0.22, 0.45], [0, 0.85]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 7); }); }
  function circle(n, f) { var r = []; for (var i = 0; i < n; i++) r.push(f(i / n * PI * 2, i)); return r; }
  function slab(key, depth, draw) {
    return geo('slab' + key, function () {
      var s = new T.Shape(); draw(s);
      var g = new T.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 1, curveSegments: 6 });
      g.translate(0, 0, -depth / 2); return g;
    });
  }
  function lily(p, c, r, x, y, z) {
    return put(p, slab('lily', 0.03, function (s) { s.absarc(0, 0, 0.5, PI / 2 + 0.28, PI * 2.5 - 0.28, false); s.lineTo(0, 0.08); }), mat(c), x, y, z, true);
  }
  // glowing bits that circle the pet; a = [geometry, material, size, radius, height, speed]
  function motes(b, n, a) {
    for (var i = 0; i < n; i++) {
      var m = put(b.fx, a[0], a[1]); m.scale.setScalar(a[2] * (i % 2 ? 0.72 : 1));
      b.motes.push([m, a[3] * (i % 2 ? 0.88 : 1), a[4] + (i % 3 - 1) * 0.13, a[5], i / n * PI * 2]);
    }
  }

  var make = {
    // pond-blue pup: lily-pad ears, ripples on its back, a droplet for a tail
    puddlepup: function (b) {
      var B = '#45a5e6', D = '#2468b8', L = '#d2f5ff', G = '#58c255', P = '#ff8fbe', s = BODY[b.k];
      legs4(b, D, 0.18, 0.17, 0.17 * s, 0.18 * s, -0.17 * s);
      var o = body(b, 0, 0.36, -0.03); box(o, B, 0.56, 0.46, 0.64, 0, 0, 0, 0.22); box(o, L, 0.36, 0.24, 0.16, 0, -0.06, 0.26, 0.075);
      var h = head(b, 0, 0.42 + 0.26 * s, 0.25 * s);
      box(h, B, 0.68, 0.54, 0.5, 0, 0.04, 0, 0.23); box(h, L, 0.36, 0.22, 0.2, 0, -0.08, 0.22, 0.095);
      ball(h, '#1d3d70', 0.14, 0.1, 0.09, 0, 0.01, 0.33);
      eyes(b, h, 0.195, 0.1, 0.245, 0.16);
      put(h, multi('pupcheek', dot(), [[-0.27, -0.05, 0.2, 0.12, 0.08, 0.06], [0.27, -0.05, 0.2, 0.12, 0.08, 0.06]]), mat(P));
      [-1, 1].forEach(function (k) {
        var e = grp(h, k * 0.3, 0.24, -0.03); e.rotation.set(-0.95, k * 0.25, -k * 0.35, 'YXZ');
        var a = grp(e, k * 0.14, 0.02, 0); a.rotation.z = k * 2.0;
        lily(a, G, 1, 0, 0, 0).scale.set(0.5, 0.5, 1);
        put(a, multi('vein', rbox(0.02, 0.2, 0.02, 0.008, 3), [0.9, 2.1, 3.14, 4.2, 5.4].map(function (q) { return [-Math.sin(q) * 0.1, Math.cos(q) * 0.1, 0.034, 1, 0.8, 1, 0, 0, q]; })), mat('#b4ec8a'));
      });
      b.tail = grp(b.rig, 0, 0.47, -0.38 * s); b.tail.scale.setScalar(s);
      var t = put(b.tail, drop(), fancy('#7fdcff', 1, 0.25), 0, 0.16, -0.12, true); t.scale.setScalar(0.4); t.rotation.x = -0.35;
      if (b.k > 0) { [0.17, 0.09].forEach(function (r, i) { var q = ring(o, i ? '#ffffff' : L, r, 0.022, PI * 2, 0, 0.228, -0.1); q.rotation.x = PI / 2; }); }
      if (b.k > 1) {
        var f = grp(h, 0.05, 0.31, -0.02); f.scale.setScalar(1.15);
        put(f, multi('lotusA', dot(), circle(7, function (q) { return [Math.sin(q) * 0.12, 0.03, Math.cos(q) * 0.12, 0.11, 0.06, 0.2, -0.45, q, 0]; })), mat(P), 0, 0, 0, true);
        put(f, multi('lotusB', dot(), circle(5, function (q) { return [Math.sin(q) * 0.06, 0.08, Math.cos(q) * 0.06, 0.09, 0.06, 0.16, -0.9, q, 0]; })), mat('#ffd7ea'));
        ball(f, '#ffd34a', 0.09, 0.08, 0.09, 0, 0.11, 0);
      }
      if (b.k > 2) {
        put(b.rig, multi('collar', bead(), circle(11, function (q) { return [Math.sin(q) * 0.36, 0, Math.cos(q) * 0.3, 0.13, 0.15, 0.13, PI * 0.8, q, 0]; })), fancy('#9fe9ff', 1, 0.3), 0, 0.42 + 0.1 * s, 0.12 * s, true);
        put(b.tail, multi('splash', bead(), circle(6, function (q) { return [Math.sin(q) * 0.19, 0.1, Math.cos(q) * 0.19, 0.1, 0.17, 0.1, 0.6, q, 0]; })), fancy('#d2f5ff', 1, 0.2), 0, 0.02, -0.12, true);
      }
    },
    // baked mole, piped with icing, digging with candy-stripe claws
    gingermole: function (b) {
      var C = '#c8783a', D = '#8d4a22', W = '#fff7ee', R = '#f23d63', M = '#4fd1ae', Y = '#ffc93c', s = BODY[b.k];
      [-1, 1].forEach(function (k) {
        leg(b, D, 0.18, 0.13, 0.22, k * 0.17 * s, -0.2 * s, k < 0 ? PI : 0);
        var g = leg(b, C, 0.26, 0.17, 0.26, k * 0.28 * s, 0.2 * s, k < 0 ? 0 : PI);
        put(g, multi('clawW', spike(), [-1, 0, 1].map(function (i) { return [i * 0.08, -0.1, 0.09, 0.1, 0.25, 0.1, 1.5, i * 0.25, 0]; })), mat(W), 0, 0, 0, true);
        put(g, multi('clawR', dot(), [].concat.apply([], [-1, 0, 1].map(function (i) { return [0.05, 0.13].map(function (d) { var q = i * 0.25, w = 0.112 - d * 0.22; return [i * 0.08 + Math.sin(q) * d, -0.1, 0.09 + Math.cos(q) * d, w, w, 0.045, 0, q, 0]; }); }))), mat(R));
      });
      var o = body(b, 0, 0.34, -0.06); box(o, C, 0.64, 0.46, 0.7, 0, 0, 0, 0.22);
      put(o, multi('hem', dot(), circle(16, function (q) { var x = Math.sin(q), z = Math.cos(q), u = Math.pow(Math.pow(Math.abs(x), 3) + Math.pow(Math.abs(z), 3), -1 / 3); return [x * u * 0.32, -0.06, z * u * 0.35, 0.12, 0.1, 0.12]; })), mat(W), 0, 0, 0, false);
      var h = head(b, 0, 0.36 + 0.2 * s, 0.29 * s);
      box(h, C, 0.64, 0.5, 0.48, 0, 0.02, 0, 0.21); box(h, '#eeb276', 0.32, 0.2, 0.26, 0, -0.07, 0.24, 0.095);
      ball(h, R, 0.2, 0.17, 0.16, 0, 0.0, 0.38, true);
      eyes(b, h, 0.19, 0.1, 0.235, 0.15);
      put(h, multi('mear', dot(), [[-0.28, 0.24, -0.04, 0.22, 0.22, 0.12, 0, 0, 0.5], [0.28, 0.24, -0.04, 0.22, 0.22, 0.12, 0, 0, -0.5]]), mat(D), 0, 0, 0, true);
      put(h, multi('brow', dot(), [-3, -2, -1, 0, 1, 2, 3].map(function (i) { return [i * 0.075, 0.262 - Math.abs(i) * 0.007, 0.06 + (i % 2 ? 0.045 : -0.035), 0.1, 0.06, 0.1]; })), mat(W));
      b.tail = grp(b.rig, 0, 0.34, -0.42 * s); ball(b.tail, M, 0.17, 0.17, 0.17, 0, 0, -0.02, true);
      if (b.k < 3) { ball(o, R, 0.15, 0.11, 0.15, 0, 0.24, 0.06, true); ball(o, M, 0.15, 0.11, 0.15, 0, 0.24, -0.15, true); }
      if (b.k > 0) [-1, 1].forEach(function (k) {
        put(o, multi('zig' + k, dot(), [0, 1, 2, 3, 4, 5, 6].map(function (i) { return [k * (0.2 + (i % 2 ? 0.04 : -0.02)), 0.205, 0.22 - i * 0.075, 0.08, 0.06, 0.09]; })), mat(W));
      });
      if (b.k > 1) {
        var c = grp(h, 0, 0.3, 0.1); c.rotation.x = 0.75; tube(c, W, 0.16, 0.16, 0.07, 0, 0, 0);
        put(c, geo('swirl', function () {
          var one = new T.CylinderGeometry(0.163, 0.163, 0.076, 4, 1, false, 0, PI / 5), g = multi('swirl5', one, circle(5, function (q) { return [0, 0, 0, 1, 1, 1, 0, q, 0]; })); one.dispose(); return g;
        }), mat(R));
      }
      if (b.k > 2) {
        var v = grp(o, 0, 0.2, -0.09); bit(v, '#e09a55', 0.3, 0.24, 0.3, 0, 0.1, 0, 0.03);
        [-1, 1].forEach(function (k) { var r = box(v, W, 0.3, 0.07, 0.42, k * 0.115, 0.28, 0, 0.03); r.rotation.z = -k * 0.72; });
        put(v, multi('drops', dot(), [[-0.16, 0.29, 0.12, 0.1, 0.1, 0.1], [0.16, 0.29, -0.01, 0.1, 0.1, 0.1], [-0.16, 0.29, -0.12, 0.1, 0.1, 0.1]]), mat(Y));
        bit(v, R, 0.1, 0.22, 0.1, 0.12, 0.38, -0.1); box(v, D, 0.11, 0.15, 0.04, 0, 0.06, 0.15, 0.018);
      }
    },
    // velvet moth whose belly is a lit lantern
    lanternmoth: function (b) {
      var V = '#6a4fc0', N = '#33286e', C = '#fff0d2', A = '#ffb02e', K = '#ff6fa3', s = BODY[b.k];
      [-1, 1].forEach(function (k) { leg(b, N, 0.15, 0.12, 0.2, k * 0.12 * s, 0.04, k < 0 ? 0 : PI); });
      var o = body(b, 0, 0.34, 0);
      put(o, geo('S', null), fancy('#ffa51f', 1, 0.95), 0, -0.02, 0.02, true).scale.set(0.5, 0.5, 0.48);
      put(o, geo('cage', function () { var t = new T.TorusGeometry(0.262, 0.018, 5, 18), g = multi('cage3', t, [0, 1, 2].map(function (i) { return [0, 0, 0, 1, 1, 1, 0, i * PI / 3 + PI / 6, 0]; })); t.dispose(); return g; }), mat(N), 0, -0.02, 0.02);
      tube(o, N, 0.14, 0.18, 0.06, 0, -0.23, 0.02);
      put(o, multi('ruff', dot(), circle(9, function (q) { return [Math.sin(q) * 0.2, 0, Math.cos(q) * 0.18, 0.21, 0.2, 0.21]; })), mat(C), 0, 0.23, 0.02, true);
      var h = head(b, 0, 0.42 + 0.31 * s, 0.07);
      box(h, V, 0.62, 0.5, 0.5, 0, 0.03, 0, 0.22); ball(h, C, 0.26, 0.17, 0.12, 0, -0.08, 0.23);
      ball(h, N, 0.07, 0.05, 0.05, 0, -0.04, 0.285);
      eyes(b, h, 0.17, 0.06, 0.24, 0.19);
      put(h, multi('mcheek', dot(), [[-0.25, -0.08, 0.2, 0.11, 0.07, 0.06], [0.25, -0.08, 0.2, 0.11, 0.07, 0.06]]), mat(K));
      var barbs = []; for (var i = 0; i < 6; i++) barbs.push([0, 0.1 + i * 0.055, 0, 0.26 - Math.abs(i - 2) * 0.045, 0.045, 0.045]);
      [-1, 1].forEach(function (k) {
        var a = grp(h, k * 0.15, 0.24, 0.0); a.rotation.set(-0.35, 0, -k * 0.6); a.scale.setScalar(0.9 + b.k * 0.06); a.userData.nofit = true;
        put(a, multi('feather', dot(), barbs.concat([[0, 0.2, 0, 0.05, 0.44, 0.05]])), mat(C), 0, 0, 0, true);
        if (b.k > 1) ball(a, '#ffd76a', 0.12, 0.12, 0.12, 0, 0.45, 0, false, 0.9);
      });
      // wings: painted panels, hinged at the spine and leaning back to face the sky
      var fore = slab('fore', 0.03, function (q) { q.moveTo(0, -0.08); q.bezierCurveTo(0.1, 0.35, 0.45, 0.62, 0.8, 0.56); q.bezierCurveTo(0.94, 0.5, 0.82, 0.16, 0.62, -0.06); q.bezierCurveTo(0.4, -0.22, 0.12, -0.2, 0, -0.08); });
      var hind = slab('hind', 0.03, function (q) { q.moveTo(0, 0.05); q.bezierCurveTo(0.2, 0.12, 0.5, 0.04, 0.58, -0.16); q.bezierCurveTo(0.6, -0.36, 0.42, -0.42, 0.34, -0.34); q.bezierCurveTo(0.2, -0.36, 0.04, -0.2, 0, 0.05); });
      [-1, 1].forEach(function (k) {
        var tilt = grp(o, 0, 0.18, -0.17); tilt.rotation.x = -0.72; tilt.userData.nofit = true; tilt.scale.set(k, 1, 1).multiplyScalar([0.82, 0.86, 0.9, 0.94][b.k]);
        var w = grp(tilt, 0.1, 0, 0);
        put(w, fore, mat(V), 0, 0, 0, true);
        var p = put(w, fore, mat(K), 0.12, 0.045, 0); p.scale.set(0.76, 0.74, 1.5);
        var e = put(w, multi('spotN', dot(), [[0.56, 0.3, 0, 0.34, 0.34, 0.2], [0.24, 0.09, 0, 0.18, 0.18, 0.19]]), mat(N));
        put(w, multi('spotG', dot(), [[0.56, 0.3, 0, 0.21, 0.21, 0.27], [0.24, 0.09, 0, 0.1, 0.1, 0.25]]), mat(A, 0.95));
        if (b.k > 0) { put(w, hind, mat(N), 0, -0.12, -0.02, true); p = put(w, hind, mat('#36bfc4'), 0.1, -0.135, -0.02); p.scale.set(0.7, 0.68, 1.5); }
        if (b.k > 1) put(w, multi('edge', dot(), [[0.82, 0.5], [0.84, 0.36], [0.79, 0.22], [0.71, 0.09], [0.61, -0.03], [0.48, -0.11]].map(function (a) { return [a[0], a[1], 0, 0.085, 0.085, 0.1]; })), mat(C, 0.3));
        if (b.k > 2) { p = put(w, drop(), mat(A, 0.9), 0.42, -0.47, -0.02); p.scale.set(0.12, 0.2, 0.1); }
        b.wings.push(w);
      });
      if (b.k > 2) {
        var m = put(h, slab('moon', 0.05, function (q) { q.absarc(0, 0, 0.17, PI * 1.12, PI * 1.88, false); q.lineTo(0.15, 0.1); q.absarc(0, 0.1, 0.135, -0.1, PI + 0.1, true); }), mat('#ffe08a', 0.75), 0, 0.46, 0.02, true); m.rotation.x = -0.35; m.scale.setScalar(1.15); m.userData.nofit = true;
      }
      motes(b, 3 + b.k, [dot(), mat('#ffd76a', 1), 0.085, 0.72, 0.62, 0.9]);
    },
    // snow lynx with a ruff of crystals and ears that end in ice
    frostlynx: function (b) {
      var I = '#d9edff', B = '#7fb0ea', D = '#3f62b5', W = '#ffffff', s = BODY[b.k];
      var ice = fancy('#6fe3ff', 0.72, 0.5, true), deep = fancy('#58a8ff', 1, 0.4, true);
      legs4(b, B, 0.2, 0.2, 0.17 * s, 0.2 * s, -0.22 * s);
      put(b.rig, multi('toes' + b.k, dot(), [[-1, 0.2], [1, 0.2], [-1, -0.22], [1, -0.22]].map(function (a) { return [a[0] * 0.17 * s, 0.05, a[1] * s + 0.06, 0.25, 0.12, 0.24]; })), mat(W), 0, 0, 0, true);
      var o = body(b, 0, 0.38, -0.02); box(o, I, 0.46, 0.4, 0.68, 0, 0, 0, 0.18);
      put(o, multi('spots', dot(), [[-0.13, 0.19, -0.08], [0.13, 0.19, -0.08], [-0.15, 0.18, -0.24], [0.15, 0.18, -0.24], [-0.23, 0.04, -0.02], [0.23, 0.04, -0.02], [-0.23, 0.02, -0.19], [0.23, 0.02, -0.19]].map(function (a) { return [a[0], a[1], a[2], 0.1, 0.08, 0.12]; })), mat(B));
      var n = grp(b.rig, 0, 0.38 + 0.12 * s, 0.17 * s); n.scale.setScalar(s); n.rotation.x = 0.25;
      put(n, multi('ruffA', crystal(), circle(10, function (q, i) { return [Math.sin(q) * 0.17, 0, Math.cos(q) * 0.15, 0.15, i % 2 ? 0.27 : 0.36, 0.15, 1.25, q, 0]; })), ice, 0, 0, 0, true);
      if (b.k > 0) put(n, multi('ruffB', crystal(), circle(8, function (q) { return [Math.sin(q + 0.2) * 0.14, 0.08, Math.cos(q + 0.2) * 0.12, 0.13, 0.31, 0.13, 0.95, q + 0.2, 0]; })), deep, 0, 0, 0, true);
      var h = head(b, 0, 0.46 + 0.28 * s, 0.28 * s);
      box(h, I, 0.66, 0.5, 0.48, 0, 0.04, 0, 0.21); box(h, W, 0.34, 0.2, 0.18, 0, -0.08, 0.22, 0.085);
      ball(h, '#ff8fb1', 0.1, 0.075, 0.07, 0, 0.0, 0.32);
      eyes(b, h, 0.185, 0.08, 0.235, 0.165);
      b.eyes.forEach(function (e) { e.children[0].material = mat('#1f3f8f'); });
      put(h, multi('tuft', spike(), [].concat.apply([], [-1, 1].map(function (k) { return [[k * 0.26, -0.04, 0.06, 0.17, 0.27, 0.14, 0, 0, -k * 1.75], [k * 0.22, -0.11, 0.08, 0.15, 0.24, 0.13, 0, 0, -k * 2.3]]; }))), mat(W), 0, 0, 0, true);
      put(h, multi('stripe', dot(), [[0, 0.285, 0.07, 0.06, 0.04, 0.22], [-0.1, 0.275, 0.08, 0.05, 0.04, 0.16], [0.1, 0.275, 0.08, 0.05, 0.04, 0.16]]), mat(B));
      [-1, 1].forEach(function (k) {
        var e = grp(h, k * 0.215, 0.2, -0.03); e.rotation.set(-0.12, 0, -k * 0.24);
        cone(e, B, 0.26, 0.34, 0.17, 0, 0, 0); cone(e, '#ffd3e3', 0.14, 0.2, 0.06, 0, 0.03, 0.07);
        var tip = put(e, crystal(), ice, 0, 0.2, 0, true); tip.scale.set(0.18, 0.3 + b.k * 0.035, 0.15); tip.userData.nofit = true;
      });
      b.tail = grp(b.rig, 0, 0.46, -0.34 * s); b.tail.scale.setScalar(s);
      var t = box(b.tail, I, 0.19, 0.19, 0.26, 0, 0.04, -0.08, 0.09); t.rotation.x = 0.5;
      var q = put(b.tail, crystal(), ice, 0, 0.07, -0.16, true); q.scale.set(0.2, 0.3, 0.2); q.rotation.x = -0.95;
      if (b.k > 1) put(o, multi('spine', crystal(), [[0, 0.15, 0.0, 0.15, 0.27, 0.15, -0.3], [0, 0.15, -0.14, 0.18, 0.36, 0.18, -0.45], [0, 0.13, -0.27, 0.14, 0.26, 0.14, -0.7], [-0.11, 0.13, -0.1, 0.11, 0.2, 0.11, -0.3, 0, 0.5], [0.11, 0.13, -0.1, 0.11, 0.2, 0.11, -0.3, 0, -0.5]]), deep, 0, 0, 0, true);
      if (b.k > 2) {
        var c = grp(h, 0, 0.27, 0.07); c.rotation.x = 0.12; c.userData.nofit = true;
        put(c, multi('crown', crystal(), [-2, -1, 0, 1, 2].map(function (i) { return [i * 0.062, -0.02, -Math.abs(i) * 0.025, 0.1, 0.34 - Math.abs(i) * 0.075, 0.09, 0, 0, -i * 0.2]; })), fancy('#a8f2ff', 1, 0.45, true), 0, 0, 0, true);
        ball(c, '#ff9be0', 0.09, 0.11, 0.06, 0, 0.0, 0.06, false, 0.8);
      }
      motes(b, 3 + b.k, [gem(), fancy('#c4f6ff', 1, 0.7, true), 0.11, 0.7, 0.6, -0.8]);
    },
    // sand-gold tortoise with a lit tide pool brimming in its shell
    tidetortoise: function (b) {
      var G = '#f3c66a', E = '#d99a45', S = '#2b5fa8', L = '#ffe9c4', K = '#ff5f7e', O = '#ff9a3d', U = '#a45be0', s = BODY[b.k];
      legs4(b, G, 0.21, 0.17, 0.25 * s, 0.23 * s, -0.25 * s);
      b.legs.forEach(function (l) { l[0].children[0].geometry = rbox(0.21, 0.254, 0.21, 0.088, 3); });
      var o = b.shell = body(b, 0, 0.2, -0.05); bit(o, E, 0.62, 0.14, 0.72, 0, 0.02, 0, 0.065);
      put(o, geo('bowl', function () { return new T.LatheGeometry([[0.36, 0], [0.44, 0.05], [0.45, 0.14], [0.4, 0.28], [0.345, 0.36], [0.3, 0.375], [0.275, 0.35], [0.27, 0.28]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 18); }), mat(S), 0, 0.04, 0, true);
      put(o, multi('scute', dot(), circle(9, function (q) { return [Math.sin(q) * 0.425, 0.19, Math.cos(q) * 0.425, 0.2, 0.18, 0.08, -0.3, q, 0]; })), mat('#49a6d8'));
      put(o, multi('sand', dot(), circle(14, function (q, i) { return [Math.sin(q) * 0.315, 0.405, Math.cos(q) * 0.315, 0.13, 0.075 + (i % 3) * 0.012, 0.13]; })), mat(L), 0, 0, 0, true);
      var w = b.pool = put(o, geo('pool', function () { return new T.CylinderGeometry(0.285, 0.285, 0.05, 20); }), fancy('#1fd6e0', 1, 0.65), 0, 0.375, 0);
      var f = ring(o, '#ffffff', 0.12, 0.012, PI * 2, 0.05, 0.4, 0.07); f.rotation.x = PI / 2; f.material = fancy('#c9ffff', 1, 0.7); b.ripple = f;
      // coral: rounded branches fanning up from a root
      var rod = geo('rod', function () { return new T.CapsuleGeometry(0.046, 0.21, 2, 6); });
      function coral(n, c, x, z, r, sz) {
        var all = [[0, 0.12, 0, 1, 1, 1], [-0.07, 0.24, 0, 0.8, 0.75, 0.8, 0, 0, 0.6], [0.08, 0.2, 0, 0.8, 0.7, 0.8, 0, 0, -0.7], [0, 0.22, 0.07, 0.75, 0.65, 0.75, 0.7], [0.01, 0.31, -0.04, 0.75, 0.6, 0.75, -0.35]];
        var m = put(o, multi('coral', rod, all), mat(c, 0.28), x, 0.36, z, true); m.rotation.y = r; m.scale.setScalar(sz); return m;
      }
      coral(0, K, -0.17, -0.16, 0.3, [1.15, 1.1, 1.15, 1.2][b.k]);
      if (b.k > 0) coral(1, O, 0.19, -0.13, 1.2, 0.8);
      if (b.k > 1) {
        coral(2, U, 0.02, -0.25, 2.2, 0.95);
        var st = put(o, slab('star', 0.035, function (q) { for (var i = 0; i < 10; i++) { var a = PI / 2 + i * PI / 5, r = i % 2 ? 0.06 : 0.13; q[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }), mat('#ffd23f', 0.2), 0.27, 0.44, 0.17, true); st.rotation.set(-1.1, 0.5, 0);
        put(o, multi('pearl', dot(), [[-0.28, 0.46, 0.14], [-0.2, 0.46, 0.24], [0.1, 0.46, 0.3]].map(function (a) { return [a[0], a[1], a[2], 0.1, 0.1, 0.1]; })), mat('#ffe3f4', 0.5));
      }
      if (b.k > 2) {
        var fi = b.fish = grp(o, 0, 0.4, 0.04); var fb = ball(fi, '#ff8a2b', 0.2, 0.15, 0.1, 0, 0, 0, true, 0.4);
        put(fi, multi('fin', spike(), [[-0.17, 0.05, 0, 0.1, 0.13, 0.05, 0, 0, -1.0], [-0.17, -0.05, 0, 0.1, 0.13, 0.05, 0, 0, -2.1], [0, 0.04, 0, 0.1, 0.1, 0.04]]), mat('#ffe08a', 0.4));
        put(o, multi('fanA', rod, [-3, -2, -1, 0, 1, 2, 3].map(function (i) { var a = i * 0.36; return [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0, 0.75, 1.15 - Math.abs(i) * 0.07, 0.75, 0, 0, -a]; })), mat('#ff86c8', 0.3), 0, 0.38, -0.32, true);
      }
      var h = head(b, 0, 0.32 + 0.12 * s, 0.53 * s);
      box(h, G, 0.56, 0.46, 0.46, 0, 0.02, 0, 0.2); ball(h, L, 0.36, 0.22, 0.2, 0, -0.07, 0.19, true);
      if (b.k < 2) h.scale.setScalar(b.k ? 0.98 : 1.04);
      put(h, multi('nostril', dot(), [[-0.045, -0.02, 0.285, 0.035, 0.035, 0.03], [0.045, -0.02, 0.285, 0.035, 0.035, 0.03]]), mat('#9a6a2c'));
      bit(b.rig, G, 0.24, 0.26, 0.3, 0, 0.32, 0.32 * s, 0.11);
      eyes(b, h, 0.16, 0.08, 0.22, 0.16);
      put(h, multi('tcheek', dot(), [[-0.23, -0.05, 0.19, 0.11, 0.07, 0.06], [0.23, -0.05, 0.19, 0.11, 0.07, 0.06]]), mat(K));
      put(h, multi('freckle', dot(), [[0, 0.245, 0.0, 0.14, 0.05, 0.13], [-0.14, 0.235, -0.06, 0.1, 0.05, 0.1], [0.14, 0.235, -0.06, 0.1, 0.05, 0.1]]), mat('#49a6d8'));
      b.tail = grp(b.rig, 0, 0.24, -0.4 * s); cone(b.tail, G, 0.17, 0.24, 0.14, 0, 0, 0, -1.7);
      motes(b, 3 + b.k, [dot(), fancy('#8ff6ff', 0.8, 0.8), 0.095, 0.68, 0.62, 0.6]);
    }
  };

  function frame() {
    var g = new T.Group(), inner = grp(g), rig = grp(inner), fx = grp(inner);
    return { g: g, inner: inner, rig: rig, fx: fx, legs: [], eyes: [], wings: [], motes: [], k: 0 };
  }
  function blink(t, off) { return (t + off) % 3.4 < 0.13 ? 0.12 : 1; }

  function makePet(id, stage) {
    if (!Object.prototype.hasOwnProperty.call(make, id)) return oldMake(id, stage);
    var b = frame(), k = b.k = Math.max(0, Math.min(3, Math.round(+stage || 0)));
    geo('S', function () { return new T.SphereGeometry(0.5, 12, 8); });
    make[id](b);
    var f = fits[id + k], H = HIGH[k];
    if (!f) {
      // wings do not count towards the height, so set them aside while measuring
      var aside = []; b.rig.traverse(function (o) { if (o.userData.nofit) aside.push([o, o.parent]); });
      aside.forEach(function (a) { a[1].remove(a[0]); });
      var bb = new T.Box3().setFromObject(b.rig, true), sc = H / (bb.max.y - bb.min.y);
      f = fits[id + k] = [sc, -bb.min.y * sc];
      aside.forEach(function (a) { a[1].add(a[0]); });
    }
    b.rig.scale.setScalar(f[0]); b.rig.position.y = f[1]; b.fx.scale.setScalar(H);
    var off = list.findIndex(function (p) { return p.id === id; }) * 0.57, slow = id === 'tidetortoise', moth = id === 'lanternmoth';
    b.g.name = id;
    b.g.userData = { id: id, stage: k, anim: function (t, st) {
      var I = b.inner, walk = st === 'walk', happy = st === 'happy', w = t * (slow ? 8 : 11), hop = 0, sq;
      if (walk) { hop = moth ? (0.1 + Math.sin(t * 5) * 0.04) * H : Math.abs(Math.sin(w)) * (slow ? 0.025 : 0.06) * H; sq = Math.sin(w * 2) * 0.03; }
      else if (happy) { hop = Math.abs(Math.sin(t * 6.5)) * (slow ? 0.16 : 0.26) * H; sq = 0.1 * Math.abs(Math.sin(t * 6.5)) - 0.05; }
      else sq = Math.sin(t * 2.6 + off) * 0.018;
      I.position.y = hop;
      I.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.6);
      I.rotation.z = walk ? Math.sin(w) * 0.05 : happy ? Math.sin(t * 6.5) * 0.1 : 0;
      b.legs.forEach(function (l) { l[0].rotation.x = walk ? Math.sin(w + l[1]) * (moth ? 0.3 : 0.7) : happy ? Math.sin(t * 13 + l[1]) * 0.35 : 0; });
      b.head.rotation.set(walk ? Math.sin(w * 2) * 0.05 : happy ? -0.14 : Math.sin(t * 1.3 + off) * 0.04, walk || happy ? 0 : Math.sin(t * 0.7 + off) * 0.2, happy ? Math.sin(t * 13) * 0.1 : 0);
      if (b.tail) b.tail.rotation.y = happy ? Math.sin(t * 18) * 0.5 : walk ? Math.sin(w) * 0.25 : Math.sin(t * 2.2 + off) * 0.14;
      var e = happy ? 0.45 : blink(t, off);
      b.eyes.forEach(function (y) { y.scale.y = e; });
      b.wings.forEach(function (g) { g.rotation.y = walk ? Math.sin(t * 16) * 0.5 : happy ? Math.sin(t * 22) * 0.6 : 0.05 + Math.sin(t * 2.1) * 0.16; });
      b.motes.forEach(function (m) {
        var a = m[4] + t * m[3] * (happy ? 2.2 : 1), r = m[1] * (happy ? 1.1 : 1);
        m[0].position.set(Math.cos(a) * r, m[2] + Math.sin(t * 1.7 + m[4] * 2) * 0.1, Math.sin(a) * r); m[0].rotation.y = t * 2 + m[4];
      });
      if (b.ripple) { var u = (t * 0.5) % 1; b.ripple.scale.set(0.3 + u * 1.1, 0.3 + u * 1.1, 1 - u * 0.7); }
      if (b.fish) { var q = t * 2.2, j = Math.sin(q); b.fish.position.set(-Math.cos(q) * 0.15, 0.36 + Math.max(-0.12, j * 0.3), 0.1); b.fish.rotation.z = Math.cos(q) * 1.0; b.fish.visible = j > -0.25; }
    } };
    b.g.userData.anim(0.6, 'idle');
    return b.g;
  }

  list.push(
    { id: 'puddlepup', name: 'Puddlepup', blurb: 'Leaves wet paw prints and zero regrets.', color: '#45a5e6' },
    { id: 'gingermole', name: 'Gingermole', blurb: 'Digs tunnels that smell of warm biscuits.', color: '#c8783a' },
    { id: 'lanternmoth', name: 'Lanternmoth', blurb: 'Swallowed a lantern once and kept the glow.', color: '#6a4fc0' },
    { id: 'frostlynx', name: 'Frostlynx', blurb: 'Purrs like snow settling on a roof.', color: '#8fdcff' },
    { id: 'tidetortoise', name: 'Tidetortoise', blurb: 'Carries the seaside wherever it wanders.', color: '#1fd6e0' }
  );
  window.Pets.make = makePet;
})();
