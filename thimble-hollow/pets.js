/* Thimble Hollow: original creatures and player avatar. Needs global THREE. */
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

  var make = {
    // green fox wearing a moss mantle; mushrooms, then blossoming twig antlers
    mossfox: function (b) {
      var G = '#8cc152', D = '#4f8a3c', C = '#fff1cf', s = BODY[b.k];
      legs4(b, '#5b4636', 0.16, 0.2, 0.15 * s, 0.19 * s, -0.2 * s);
      var o = body(b, 0, 0.33, 0); box(o, G, 0.46, 0.38, 0.66, 0, 0, 0, 0.17);
      var h = head(b, 0, 0.42 + 0.26 * s, 0.28 * s);
      box(h, G, 0.62, 0.48, 0.48, 0, 0.06, 0, 0.2);
      box(h, C, 0.34, 0.2, 0.24, 0, -0.06, 0.24, 0.1);
      ball(h, '#3a2b2b', 0.1, 0.08, 0.08, 0, 0.02, 0.36);
      eyes(b, h, 0.18, 0.1, 0.235, 0.14);
      [-1, 1].forEach(function (k) {
        cone(h, G, 0.27, 0.36, 0.16, k * 0.2, 0.22, -0.02, 0, -k * 0.28);
        cone(h, '#f29b8b', 0.15, 0.23, 0.06, k * 0.205, 0.24, 0.05, 0, -k * 0.28);
      });
      b.tail = grp(b.rig, 0, 0.36, -0.3 * s); b.tail.scale.setScalar(s);
      var t = box(b.tail, G, 0.3, 0.3, 0.46, 0, 0.1, -0.2, 0.15); t.rotation.x = 0.5;
      ball(b.tail, C, 0.28, 0.28, 0.3, 0, 0.23, -0.44, true);
      if (b.k > 0) { box(o, D, 0.52, 0.2, 0.5, 0, 0.15, -0.06, 0.1); }
      if (b.k > 1) [[-0.12, -0.02, 0.24], [0.12, -0.2, 0.3]].forEach(function (a) {
        bit(o, C, 0.09, 0.2, 0.09, a[0], 0.3, a[1]); ball(o, '#f2695c', a[2], 0.17, a[2], a[0], 0.41, a[1], true);
      });
      if (b.k > 2) [-1, 1].forEach(function (k) {
        var a = grp(h, k * 0.07, 0.28, -0.08); a.rotation.z = -k * 0.25;
        bit(a, '#8a6242', 0.07, 0.34, 0.07, 0, 0.13, 0);
        ball(a, '#ffc2dc', 0.17, 0.15, 0.17, 0, 0.32, 0, true);
      });
    },
    // slow mint snail living in a full cup of tea
    teasnail: function (b) {
      var M = '#5cc9b4', W = '#fff6e6', P = '#f27fa0', s = BODY[b.k];
      box(b.rig, M, 0.44 * s, 0.2, 0.98 * s, 0, 0.1, -0.04, 0.1);
      var n = box(b.rig, M, 0.3, 0.4, 0.28, 0, 0.26, 0.32 * s, 0.13); n.rotation.x = 0.2;
      var h = head(b, 0, 0.52, 0.4 * s);
      box(h, M, 0.5, 0.38, 0.4, 0, 0, 0, 0.18);
      [-1, 1].forEach(function (k) {
        bit(h, M, 0.1, 0.24, 0.1, k * 0.15, 0.24, 0.02);
        ball(h, '#fff3a8', 0.17, 0.17, 0.17, k * 0.15, 0.39, 0.02, true);
        ball(h, P, 0.1, 0.06, 0.05, k * 0.19, -0.07, 0.185);
      });
      eyes(b, h, 0.12, 0.04, 0.19, 0.145);
      b.tail = grp(b.rig, 0, 0.2, -0.2 * s); b.tail.scale.setScalar(s * 1.05); b.softTail = true;
      var c = grp(b.tail, 0, 0.02, 0); c.rotation.x = -0.12;
      add(c, geo('cup', function () {
        return new T.LatheGeometry([[0, 0], [0.17, 0], [0.19, 0.05], [0.3, 0.16], [0.36, 0.32], [0.385, 0.48], [0.36, 0.5], [0.33, 0.47], [0.32, 0.4]].map(function (a) { return new T.Vector2(a[0], a[1]); }), 16);
      }), W, 0, 0, 0, true);
      tube(c, P, 0.362, 0.338, 0.1, 0, 0.27, 0);
      tube(c, '#c9752d', 0.325, 0.325, 0.03, 0, 0.42, 0);
      var r = ring(c, W, 0.13, 0.042, PI * 2, 0, 0.27, -0.42); r.rotation.y = PI / 2;
      if (b.k > 0) tube(c, '#ffd05c', 0.4, 0.3, 0.06, 0, 0.0, 0);
      if (b.k > 1) {
        var l = tube(c, '#ffe14d', 0.17, 0.17, 0.05, 0.33, 0.5, 0.02); l.rotation.z = 1.3;
        bit(c, '#ffffff', 0.15, 0.13, 0.15, -0.12, 0.46, 0.1, 0.03);
      }
      if (b.k > 2) {
        var sp = grp(c, -0.1, 0.42, -0.14); sp.rotation.set(-0.35, 0, 0.45);
        bit(sp, '#f5b83d', 0.06, 0.5, 0.06, 0, 0.2, 0); ball(sp, '#f5b83d', 0.17, 0.2, 0.09, 0, 0.47, 0, true);
        b.puffs = [0, 1].map(function (i) { return ball(c, '#ffffff', 0.17, 0.17, 0.17, 0.08, 0.6 + i * 0.16, 0, false); }); b.puffY = 0.52;
      }
    },
    // sheep of cloud, horns like curled butterscotch, carries its own rainbow
    cloudram: function (b) {
      var W = '#f4f8ff', L = '#bfd9ff', F = '#7d83c9', s = BODY[b.k];
      legs4(b, F, 0.15, 0.2, 0.16 * s, 0.17 * s, -0.2 * s);
      var o = body(b, 0, 0.4, -0.04);
      ball(o, W, 0.62, 0.5, 0.62, 0, 0.02, 0, true);
      [[-0.2, 0.2], [0.2, 0.2], [-0.21, -0.2], [0.21, -0.2]].forEach(function (a, i) { ball(o, i % 3 ? W : L, 0.36, 0.36, 0.36, a[0], 0.03, a[1], true); });
      var h = head(b, 0, 0.44 + 0.24 * s, 0.3 * s);
      box(h, F, 0.5, 0.44, 0.4, 0, 0, 0.02, 0.18);
      ball(h, W, 0.4, 0.28, 0.4, 0, 0.24, -0.03, true);
      ball(h, L, 0.28, 0.24, 0.3, -0.17, 0.19, -0.05, true); ball(h, W, 0.28, 0.24, 0.3, 0.17, 0.19, -0.05, true);
      eyes(b, h, 0.13, 0.0, 0.215, 0.15);
      b.eyes.forEach(function (e) { e.children[0].material = mat('#221c3d'); });
      ball(h, '#ffb3c7', 0.1, 0.07, 0.06, 0, -0.1, 0.23);
      if (b.k < 1) [-1, 1].forEach(function (k) { var e = bit(h, F, 0.22, 0.09, 0.13, k * 0.31, 0, 0); e.rotation.z = -k * 0.4; });
      else [-1, 1].forEach(function (k) {
        var r = ring(h, '#ffc145', 0.125, 0.058, PI * 1.6, k * 0.31, 0.04, -0.02); r.rotation.set(0, PI / 2 - k * 0.35, 0);
      });
      b.tail = grp(b.rig, 0, 0.44, -0.36 * s); ball(b.tail, L, 0.2, 0.2, 0.2, 0, 0, 0, true);
      if (b.k > 1) { ball(o, '#ffd84f', 0.26, 0.26, 0.26, 0, 0.3, -0.2, true, 0.35); }
      if (b.k > 2) ['#ff7d7d', '#ffd34f', '#5fd08a'].forEach(function (c, i) { ring(o, c, 0.49 - i * 0.07, 0.038, PI, 0, 0.06, -0.06); });
    },
    // round hedgehog whose quills are ripe berries
    berryhog: function (b) {
      var B = '#b23a78', C = '#ffd9b0', R = '#e8437a', U = '#5a4fc4', s = BODY[b.k];
      legs4(b, '#d98f62', 0.15, 0.14, 0.17 * s, 0.18 * s, -0.18 * s);
      var o = body(b, 0, 0.36, -0.06); ball(o, B, 0.66, 0.56, 0.68, 0, 0, 0, true);
      [[0, 0.26, -0.04, R], [-0.2, 0.2, 0.06, U], [0.2, 0.2, 0.06, R], [-0.19, 0.17, -0.18, R], [0.19, 0.17, -0.18, U], [0, 0.13, -0.28, R], [-0.31, 0.03, -0.05, U], [0.31, 0.03, -0.05, U]].forEach(function (a) {
        ball(o, a[3], 0.23, 0.23, 0.23, a[0], a[1], a[2], false).castShadow = true;
      });
      var h = head(b, 0, 0.36 + 0.14 * s, 0.3 * s);
      box(h, C, 0.54, 0.44, 0.4, 0, 0, 0, 0.19);
      box(h, C, 0.2, 0.16, 0.22, 0, -0.07, 0.23, 0.08);
      ball(h, '#5a2746', 0.11, 0.1, 0.09, 0, -0.04, 0.35);
      eyes(b, h, 0.16, 0.06, 0.195, 0.14);
      [-1, 1].forEach(function (k) { ball(h, '#d98f62', 0.19, 0.19, 0.11, k * 0.22, 0.22, 0, true); });
      if (b.k > 0) [-1, 1].forEach(function (k) { cone(h, '#57b84f', 0.17, 0.32, 0.07, 0, 0.2, -0.05, -0.25, k * 0.95); });
      if (b.k > 1) { ball(h, '#ffffff', 0.25, 0.1, 0.25, 0, 0.26, -0.02, true); ball(h, '#ffcf3f', 0.11, 0.1, 0.11, 0, 0.31, -0.02); }
      if (b.k > 2) {
        var v = grp(o, 0, 0.12, -0.16); ring(v, '#57b84f', 0.27, 0.035, PI, 0, 0.18, 0);
        ball(v, '#ffc22e', 0.28, 0.32, 0.28, 0, 0.4, 0, true, 0.25);
      }
    },
    // stitched felt owl with button eyes and a thimble helmet
    buttonowl: function (b) {
      var Y = '#f6b93b', C = '#fff0cc', V = '#6c5bb8', s = BODY[b.k];
      leg(b, '#ef7d4f', 0.17, 0.13, 0.24, -0.13 * s, 0.05, 0); leg(b, '#ef7d4f', 0.17, 0.13, 0.24, 0.13 * s, 0.05, PI);
      var o = body(b, 0, 0.34, 0); box(o, Y, 0.56, 0.5, 0.46, 0, 0, 0, 0.21); box(o, C, 0.36, 0.34, 0.1, 0, -0.02, 0.21, 0.05);
      var h = head(b, 0, 0.42 + 0.3 * s, 0.03);
      box(h, Y, 0.7, 0.46, 0.5, 0, 0, 0, 0.21);
      [-1, 1].forEach(function (k) {
        var d = tube(h, k < 0 ? '#4fc3c9' : '#f2728c', 0.172, 0.172, 0.06, k * 0.165, 0.03, 0.25); d.rotation.x = PI / 2;
        cone(h, V, 0.2, 0.22, 0.14, k * 0.25, 0.17, -0.02, 0, -k * 0.5);
        var w = grp(o, k * 0.25, 0.13, -0.02); box(w, V, 0.13, 0.36, 0.34, k * 0.04, -0.14, 0, 0.06); w.rotation.z = k * 0.15; b.arms.push([w, k]);
      });
      eyes(b, h, 0.165, 0.03, 0.29, 0.17);
      cone(h, '#ef7d4f', 0.13, 0.15, 0.1, 0, -0.06, 0.24, 1.9);
      b.tail = grp(o, 0, -0.12, -0.22); var t = bit(b.tail, V, 0.26, 0.09, 0.24, 0, 0, -0.07); t.rotation.x = 0.35;
      if (b.k > 0) { var q = tube(o, '#f2728c', 0.16, 0.16, 0.06, 0, 0.08, -0.24); q.rotation.x = PI / 2; [-1, 1].forEach(function (k) { ball(o, C, 0.06, 0.06, 0.05, k * 0.05, 0.08, -0.275); }); }
      if (b.k > 1) { box(b.rig, '#4fc3c9', 0.56, 0.13, 0.48, 0, 0.4 + 0.11 * s, 0.02, 0.06); }
      if (b.k > 2) {
        tube(h, '#b9c6d6', 0.16, 0.22, 0.26, 0, 0.32, -0.03); tube(h, '#8fa1b8', 0.25, 0.25, 0.055, 0, 0.21, -0.03);
        ball(h, '#b9c6d6', 0.32, 0.12, 0.32, 0, 0.45, -0.03, true); ball(h, '#f2554f', 0.13, 0.13, 0.13, 0, 0.55, -0.03, true);
      }
    },
    // plump newt that runs a tiny stove: coal back, copper chimney
    embernewt: function (b) {
      var O = '#f0603a', Y = '#ffc13d', K = '#4b3f52', s = BODY[b.k];
      legs4(b, O, 0.17, 0.19, 0.2 * s, 0.17 * s, -0.22 * s);
      var o = body(b, 0, 0.34, -0.02); box(o, O, 0.46, 0.34, 0.64, 0, 0, 0, 0.15); box(o, Y, 0.36, 0.12, 0.52, 0, -0.12, 0.03, 0.05);
      var h = head(b, 0, 0.42 + 0.18 * s, 0.31 * s);
      box(h, O, 0.6, 0.46, 0.44, 0, 0, 0, 0.2); box(h, Y, 0.42, 0.15, 0.2, 0, -0.1, 0.155, 0.07);
      eyes(b, h, 0.17, 0.14, 0.205, 0.16);
      b.tail = grp(b.rig, 0, 0.32, -0.28 * s); b.tail.scale.setScalar(s);
      box(b.tail, O, 0.28, 0.23, 0.36, 0, 0, -0.1, 0.11);
      var p = box(b.tail, K, 0.34, 0.15, 0.26, 0, 0.02, -0.34, 0.07);
      [0.18, -0.04, -0.25].forEach(function (z, i) { if (b.k < 3 || i !== 1) box(o, K, 0.24, 0.16, 0.18, 0, 0.18, z, 0.05); });
      if (b.k > 0) [-1, 1].forEach(function (k) { [0.35, 1.15].forEach(function (a, i) { cone(h, Y, 0.13, 0.28, 0.11, k * (0.2 + i * 0.07), 0.14 - i * 0.07, -0.13, -0.35, -k * a); }); });
      if (b.k > 1) [-1, 1].forEach(function (k) { ball(o, '#ff9d2e', 0.15, 0.2, 0.26, k * 0.23, 0.06, -0.05, true, 0.8); });
      if (b.k > 2) {
        var c = grp(o, 0, 0.15, -0.05); tube(c, '#d98a4e', 0.11, 0.13, 0.4, 0, 0.18, 0); tube(c, K, 0.16, 0.16, 0.08, 0, 0.4, 0);
        tube(c, '#ffae2b', 0.1, 0.1, 0.085, 0, 0.402, 0);
        b.puffs = [0, 1].map(function (i) { return ball(c, '#fff3e0', 0.17, 0.17, 0.17, 0, 0.5 + i * 0.16, 0, false); }); b.puffY = 0.5;
      }
    }
  };

  function frame() {
    var g = new T.Group(), inner = grp(g), rig = grp(inner);
    return { g: g, inner: inner, rig: rig, legs: [], eyes: [], arms: [], k: 0 };
  }
  function blink(t, off) { return (t + off) % 3.4 < 0.13 ? 0.12 : 1; }

  function makePet(id, stage) {
    var b = frame(), k = b.k = Math.max(0, Math.min(3, Math.round(+stage || 0)));
    if (!Object.prototype.hasOwnProperty.call(make, id)) id = 'mossfox';
    make[id](b);
    if (!b.tail) b.tail = grp(b.rig);
    var f = fits[id + k];
    if (!f) {
      var bb = new T.Box3().setFromObject(b.rig, true), sc = HIGH[k] / (bb.max.y - bb.min.y);
      f = fits[id + k] = [sc, -bb.min.y * sc];
    }
    b.rig.scale.setScalar(f[0]); b.rig.position.y = f[1];
    var H = HIGH[k], off = list.findIndex(function (p) { return p.id === id; }) * 0.57, snail = id === 'teasnail';
    b.g.name = id;
    b.g.userData = { id: id, stage: k, anim: function (t, st) {
      var I = b.inner, walk = st === 'walk', happy = st === 'happy', w = t * 11, hop = 0, sq;
      if (walk) { hop = snail ? 0 : Math.abs(Math.sin(w)) * 0.06 * H; sq = snail ? 0 : Math.sin(w * 2) * 0.03; }
      else if (happy) { hop = Math.abs(Math.sin(t * 6.5)) * 0.26 * H; sq = 0.1 * Math.abs(Math.sin(t * 6.5)) - 0.05; }
      else sq = Math.sin(t * 2.6 + off) * 0.018;
      I.position.y = hop;
      I.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.6 + (snail && walk ? Math.sin(t * 7) * 0.08 : 0));
      I.rotation.z = walk ? Math.sin(w) * 0.05 : happy ? Math.sin(t * 6.5) * 0.1 : 0;
      b.legs.forEach(function (l) { l[0].rotation.x = walk ? Math.sin(w + l[1]) * 0.75 : happy ? Math.sin(t * 13 + l[1]) * 0.35 : 0; });
      b.arms.forEach(function (a) { a[0].rotation.z = a[1] * (happy ? 1.1 + Math.sin(t * 22) * 0.6 : walk ? 0.4 + Math.sin(w) * 0.25 : 0.15 + Math.sin(t * 2.6) * 0.04); });
      b.head.rotation.set(walk ? Math.sin(w * 2) * 0.05 : happy ? -0.14 : Math.sin(t * 1.3 + off) * 0.04, walk || happy ? 0 : Math.sin(t * 0.7 + off) * 0.2, happy ? Math.sin(t * 13) * 0.1 : 0);
      var wag = happy ? Math.sin(t * 18) * 0.5 : walk ? Math.sin(w) * 0.25 : Math.sin(t * 2.2 + off) * 0.14;
      if (b.softTail) b.tail.rotation.z = wag * 0.25; else b.tail.rotation.y = wag;
      var e = happy ? 0.45 : blink(t, off);
      b.eyes.forEach(function (y) { y.scale.y = e; });
      if (b.puffs) b.puffs.forEach(function (p, i) {
        var u = (t * 0.45 + i * 0.5) % 1; p.position.y = b.puffY + u * 0.3; p.position.x = Math.sin(u * 6) * 0.05;
        p.scale.setScalar(0.03 + Math.sin(u * PI) * 0.15);
      });
    } };
    b.g.userData.anim(0.6, 'idle');
    return b.g;
  }

  // normalised '#rrggbb', so materials stay shared however the colour was typed
  function hex(c, fallback) { return c ? '#' + new T.Color(c).getHexString() : fallback; }
  // companion tone for trim: darker, or lighter when the colour is already very dark
  function trim(c) {
    var n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255], dark = Math.max(v[0], v[1], v[2]) < 80;
    return '#' + v.map(function (x) { return ('0' + Math.round(dark ? x + 45 : x * 0.74).toString(16)).slice(-2); }).join('');
  }
  function starGeo() {
    return geo('star', function () {
      var s = new T.Shape();
      for (var i = 0; i < 10; i++) { var a = PI / 2 + i * PI / 5, q = i % 2 ? 0.075 : 0.14; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
      return new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
    });
  }
  // rows of acorn-cap bumps on a dome, merged into one mesh
  function nubGeo() {
    return geo('nubs', function () {
      var pos = [], nor = [], idx = [];
      [[0.3, 12, 0], [0.75, 9, 0.35], [1.15, 5, 0]].forEach(function (row) {
        for (var i = 0; i < row[1]; i++) {
          var a = (i / row[1]) * PI * 2 + row[2], c = Math.cos(row[0]), g = new T.SphereGeometry(0.075, 7, 5), o = pos.length / 3, j;
          g.translate(Math.cos(a) * c * 0.345, Math.sin(row[0]) * 0.295, Math.sin(a) * c * 0.325);
          for (j = 0; j < g.attributes.position.array.length; j++) { pos.push(g.attributes.position.array[j]); nor.push(g.attributes.normal.array[j]); }
          for (j = 0; j < g.index.count; j++) idx.push(g.index.array[j] + o);
          g.dispose();
        }
      });
      var m = new T.BufferGeometry();
      m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); m.setIndex(idx);
      return m;
    });
  }
  // headwear: h = head group, K = hat colour, D = its trim tone
  var hats = {
    bobble: function (h, K, D) {
      box(h, K, 0.6, 0.3, 0.54, 0, 0.5, -0.02, 0.15); box(h, D, 0.68, 0.14, 0.62, 0, 0.42, -0.01, 0.065);
      ball(h, '#fff0cc', 0.22, 0.22, 0.22, 0, 0.69, -0.02, true);
    },
    cap: function (h, K, D) {
      box(h, K, 0.66, 0.34, 0.6, 0, 0.49, -0.03, 0.16);
      box(h, '#fff0cc', 0.56, 0.2, 0.13, 0, 0.47, 0.29, 0.06);
      [-1, 1].forEach(function (k) {
        var f = grp(h, k * 0.33, 0.46, -0.04); f.rotation.z = k * 0.12;
        box(f, K, 0.13, 0.46, 0.34, 0, -0.17, 0, 0.06); box(f, '#fff0cc', 0.15, 0.15, 0.37, 0, -0.36, 0, 0.065);
      });
      ball(h, D, 0.14, 0.08, 0.14, 0, 0.66, -0.03, true);
    },
    crown: function (h, K, D, hair) {
      box(h, hair, 0.63, 0.2, 0.54, 0, 0.42, -0.02, 0.1);
      tube(h, K, 0.32, 0.29, 0.2, 0, 0.57, -0.02); ball(h, D, 0.54, 0.16, 0.54, 0, 0.67, -0.02, true);
      for (var i = 0; i < 6; i++) {
        var a = PI / 2 + i * PI / 3, x = Math.cos(a), z = Math.sin(a), p = grp(h, x * 0.28, 0.64, z * 0.28 - 0.02);
        p.rotation.y = PI / 2 - a;
        box(p, K, 0.23, 0.24, 0.1, 0, 0.04, 0, 0.045); ball(p, '#fff0cc', 0.12, 0.12, 0.12, 0, 0.19, 0, true);
        ball(p, i % 2 ? '#5ad1e8' : '#ff5d8f', 0.1, 0.1, 0.06, 0, -0.04, 0.05);
      }
    },
    ears: function (h, K, D) {
      box(h, K, 0.74, 0.58, 0.5, 0, 0.27, -0.08, 0.2); box(h, K, 0.72, 0.24, 0.62, 0, 0.48, -0.02, 0.12);
      [-1, 1].forEach(function (k) {
        var e = grp(h, k * 0.27, 0.64, -0.03); e.rotation.set(-0.3, 0, -k * 0.35);
        ball(e, K, 0.32, 0.32, 0.18, 0, 0, 0, true); ball(e, '#ffc9b8', 0.2, 0.2, 0.08, 0, 0, 0.075);
      });
      box(h, D, 0.58, 0.08, 0.08, 0, 0.4, 0.28, 0.038);
    },
    wizard: function (h, K, D) {
      var n = parseInt(K.slice(1), 16), yellow = (n >> 16) > 190 && (n >> 8 & 255) > 150;
      tube(h, K, 0.41, 0.43, 0.07, 0, 0.47, -0.07).rotation.x = -0.12; tube(h, D, 0.305, 0.325, 0.1, 0, 0.52, -0.02);
      tube(h, K, 0.21, 0.31, 0.24, 0, 0.66, -0.02);
      var m = grp(h, 0, 0.77, -0.02); m.rotation.set(-0.25, 0, -0.5); ball(m, K, 0.42, 0.2, 0.42, 0, 0, 0, true); tube(m, K, 0.13, 0.205, 0.18, 0, 0.09, 0);
      var e = grp(m, 0, 0.18, 0); e.rotation.z = -0.95; ball(e, K, 0.26, 0.24, 0.26, 0, 0, 0, true); cone(e, K, 0.25, 0.28, 0.25, 0, 0, 0);
      var s = add(h, starGeo(), yellow ? '#ffffff' : '#ffe14d', 0, 0.67, 0.25, true); s.rotation.x = -0.4;
    },
    helmet: function (h, K, D) {
      ball(h, K, 0.76, 0.66, 0.72, 0, 0.42, -0.02, true); add(h, nubGeo(), D, 0, 0.42, -0.02, false);
      tube(h, K, 0.39, 0.37, 0.1, 0, 0.42, -0.02);
      var s = grp(h, 0, 0.72, -0.02); s.rotation.z = -0.25; box(s, '#7a4a35', 0.1, 0.22, 0.1, 0, 0.08, 0, 0.04);
    }
  };

  // look (optional): { coat, scarf, hat: css hex, style: bobble | cap | crown | ears | wizard | helmet }
  function avatar(look) {
    look = look || {};
    var b = frame(), r = b.rig, M = hex(look.coat, '#f0b429'), S = hex(look.scarf, '#ff6f5e'), K = hex(look.hat, '#1fa39a');
    var D = K === '#1fa39a' ? '#157d78' : trim(K), hem = M === '#f0b429' ? '#dc9d17' : trim(M), skin = '#e0a67c', hair = '#5b3a2c', boot = '#7a4a35';
    [-1, 1].forEach(function (k) {
      var l = grp(r, k * 0.13, 0.36, 0);
      box(l, '#4a5a8c', 0.19, 0.28, 0.2, 0, -0.1, 0, 0.07); box(l, boot, 0.23, 0.2, 0.32, 0, -0.26, 0.04, 0.08);
      b.legs.push([l, k < 0 ? 0 : PI]);
    });
    var o = b.torso = grp(r, 0, 0.36, 0);
    box(o, M, 0.54, 0.48, 0.38, 0, 0.2, 0, 0.13); box(o, hem, 0.6, 0.15, 0.44, 0, 0.0, 0, 0.07);
    [0.12, 0.26].forEach(function (y) { ball(o, '#fff0cc', 0.075, 0.075, 0.05, 0, y, 0.19); });
    [-1, 1].forEach(function (k) {
      var a = grp(o, k * 0.29, 0.37, 0); box(a, M, 0.18, 0.34, 0.2, k * 0.03, -0.13, 0, 0.08); ball(a, S, 0.21, 0.21, 0.23, k * 0.03, -0.34, 0.01, true);
      b.arms.push([a, k]);
    });
    box(o, S, 0.54, 0.16, 0.46, 0, 0.46, 0, 0.075);
    var st = grp(o, 0.13, 0.46, -0.2); box(st, S, 0.17, 0.4, 0.08, 0, -0.18, -0.03, 0.035); bit(st, '#fff0cc', 0.175, 0.06, 0.085, 0, -0.3, -0.03, 0.02);
    var h = b.head = grp(o, 0, 0.52, 0);
    box(h, skin, 0.6, 0.48, 0.52, 0, 0.23, 0, 0.18); box(h, hair, 0.63, 0.3, 0.44, 0, 0.26, -0.07, 0.14);
    var fr = bit(h, hair, 0.44, 0.1, 0.1, 0, 0.36, 0.24); fr.rotation.z = 0.08;
    eyes(b, h, 0.14, 0.2, 0.255, 0.12);
    [-1, 1].forEach(function (k) { ball(h, '#f08a7a', 0.11, 0.07, 0.04, k * 0.21, 0.1, 0.245); });
    bit(h, '#8c3f3a', 0.1, 0.035, 0.03, 0, 0.085, 0.26);
    (Object.prototype.hasOwnProperty.call(hats, look.style) ? hats[look.style] : hats.bobble)(h, K, D, hair);
    var stars = grp(r, 0, 1.5, 0); stars.visible = false;
    [0, 1, 2].forEach(function (i) { var q = i * PI * 2 / 3; bit(stars, '#ffe14d', 0.12, 0.12, 0.12, Math.cos(q) * 0.5, 0, Math.sin(q) * 0.5, 0.03); });
    r.scale.setScalar(0.95);
    b.g.name = 'avatar';
    b.g.userData = { anim: function (t, s) {
      var I = b.inner, walk = s === 'walk', dash = s === 'dash', happy = s === 'happy', stun = s === 'stun', w = t * (dash ? 19 : 11), go = walk || dash;
      var breathe = Math.sin(t * 2.4) * 0.012;
      I.position.y = go ? Math.abs(Math.sin(w)) * 0.06 : happy ? Math.abs(Math.sin(t * 6.5)) * 0.28 : 0;
      I.rotation.set(dash ? 0.36 : walk ? 0.07 : 0, 0, walk ? Math.sin(w) * 0.04 : stun ? Math.sin(t * 7) * 0.13 : 0);
      I.scale.set(1 - breathe / 2, 1 + breathe, 1 - breathe / 2);
      b.legs.forEach(function (l) { l[0].rotation.x = go ? Math.sin(w + l[1]) * (dash ? 1 : 0.7) : happy ? Math.sin(t * 13 + l[1]) * 0.25 : 0; });
      b.arms.forEach(function (a) {
        a[0].rotation.x = dash ? 1.1 : walk ? Math.sin(w + (a[1] < 0 ? PI : 0)) * 0.7 : 0;
        a[0].rotation.z = a[1] * (happy ? 2.5 + Math.sin(t * 14) * 0.25 : stun ? 0.7 : dash ? 0.3 : 0.13 + breathe * 2);
      });
      h.rotation.set(dash ? -0.22 : 0, !go && !happy && !stun ? Math.sin(t * 0.8) * 0.16 : 0, stun ? Math.sin(t * 5) * 0.22 : happy ? Math.sin(t * 13) * 0.08 : 0);
      st.rotation.x = dash ? 1.15 + Math.sin(t * 24) * 0.15 : walk ? 0.4 + Math.sin(w * 2) * 0.12 : happy ? 0.5 : 0.08;
      var e = stun ? 0.2 : happy ? 0.45 : blink(t, 0);
      b.eyes.forEach(function (y) { y.scale.y = e; });
      stars.visible = stun; stars.rotation.y = t * 5;
    } };
    b.g.userData.anim(0.6, 'idle');
    return b.g;
  }

  var list = [
    { id: 'mossfox', name: 'Mossfox', blurb: 'Naps in the shade until mushrooms move in.', color: '#8cc152' },
    { id: 'teasnail', name: 'Teasnail', blurb: 'Never in a hurry, never out of tea.', color: '#5cc9b4' },
    { id: 'cloudram', name: 'Cloudram', blurb: 'Soft as fog and brings its own rainbow.', color: '#bfd9ff' },
    { id: 'berryhog', name: 'Berryhog', blurb: 'Not prickly at all, just very ripe.', color: '#e8437a' },
    { id: 'buttonowl', name: 'Buttonowl', blurb: 'Stitched by moonlight, wise by breakfast.', color: '#f6b93b' },
    { id: 'embernewt', name: 'Embernewt', blurb: 'A little stove with feet and big feelings.', color: '#f0603a' }
  ];
  window.Pets = { list: list, make: makePet, avatar: avatar };
})();
