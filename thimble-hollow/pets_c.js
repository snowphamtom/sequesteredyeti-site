/* Thimble Hollow: the prize creatures (ultra and legendary). Needs global THREE and window.Pets. */
(function () {
  'use strict';
  var T = window.THREE, P = window.Pets, PI = Math.PI, TAU = PI * 2, geos = {}, mats = {}, texs = {}, fits = {};
  var V = function (x, y, z) { return new T.Vector3(x, y, z); };
  function geo(key, f) { return geos[key] || (geos[key] = f()); }

  /* ---------- materials: shared by colour, or "own" clones that one pet may recolour ---------- */
  function mat(c, glow) {
    var k = c + (glow || '');
    if (!mats[k]) {
      mats[k] = new T.MeshStandardMaterial({ color: c, roughness: 0.72 });
      if (glow) { mats[k].emissive.set(c); mats[k].emissiveIntensity = glow; }
    }
    return mats[k];
  }
  // h,s,l base; swing = hue travel; speed; glow = emissive strength
  function own(b, h, s, l, swing, speed, glow, opt) {
    var m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.3 }, opt));
    m.emissiveIntensity = glow;
    function set(t) {
      var q = h + Math.sin(t * speed + h * 9) * swing;
      m.color.setHSL((q + 1) % 1, s, l); m.emissive.setHSL((q + 1.03) % 1, s, l * 0.8);
      m.emissiveIntensity = glow * (1 + 0.3 * Math.sin(t * 2.3 + h * 20));
    }
    set(0); b.ticks.push(set); return m;
  }
  function canvas(key, n, draw) {
    if (!texs[key]) {
      var c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n);
      texs[key] = new T.CanvasTexture(c); texs[key].colorSpace = T.SRGBColorSpace;
    }
    return texs[key];
  }
  function soft() {
    return canvas('soft', 64, function (x, n) {
      var g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(0.65, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, n, n);
    });
  }
  // sun rays, used behind the bird's crest and on the floor
  function rays() {
    return canvas('rays', 256, function (x, n) {
      x.translate(n / 2, n / 2);
      for (var i = 0; i < 24; i++) {
        var L = n * (i % 2 ? 0.36 : 0.49), w = i % 2 ? 0.045 : 0.075, a = i * TAU / 24, g = x.createRadialGradient(0, 0, n * 0.1, 0, 0, L);
        g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g;
        x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); x.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); x.fill();
      }
    });
  }
  // moon dial: rings, ticks and the phases of the moon
  function dial() {
    return canvas('dial', 256, function (x, n) {
      x.translate(n / 2, n / 2); x.strokeStyle = x.fillStyle = '#fff';
      [[0.48, 5], [0.36, 3]].forEach(function (r) { x.lineWidth = r[1]; x.beginPath(); x.arc(0, 0, n * r[0], 0, TAU); x.stroke(); });
      for (var i = 0; i < 8; i++) {
        x.save(); x.rotate(i * TAU / 8); x.beginPath(); x.arc(n * 0.42, 0, 10, 0, TAU); x.fill();
        x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(n * 0.42 + (i - 4) * 5, 0, i ? 9 : 0.1, 0, TAU); x.fill();
        x.globalCompositeOperation = 'source-over'; x.rotate(PI / 8); x.fillRect(n * 0.39, -2, n * 0.06, 4); x.restore();
      }
    });
  }
  function galaxy() {
    return canvas('galaxy', 256, function (x, n) {
      x.fillStyle = '#2b1c86'; x.fillRect(0, 0, n, n);
      function puff(px, py, r, c) { var g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
      var i, a, r, cx = n * 0.5, cy = n * 0.46;
      for (i = 0; i < 110; i++) {
        a = (i % 55) * 0.095; r = 6 + (i % 55) * 1.75; a += i < 55 ? 0 : PI;
        puff(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 9 + (i % 55) * 0.2, i % 55 < 22 ? 'rgba(255,170,235,.5)' : 'rgba(70,215,255,.36)');
      }
      puff(cx, cy, 34, 'rgba(255,246,205,1)');
      for (i = 0; i < 80; i++) {
        a = (i * 0.618034 % 1) * n; r = (i * 0.754877 % 1) * n; x.fillStyle = i % 4 ? '#fff' : '#ffe27a';
        x.beginPath(); x.arc(a, r, i % 7 ? 1.7 : 3.6, 0, TAU); x.fill();
      }
    });
  }

  /* ---------- geometry ---------- */
  function rbox(w, h, d, r, seg) {
    r = Math.min(r, w / 2, h / 2, d / 2);
    return geo('b' + [w, h, d, r, seg].map(function (v) { return v.toFixed(3); }), function () {
      var g = new T.BoxGeometry(2, 2, 2, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = V(), q = V();
      function remap(u, H) { var i = Math.round((u + 1) / 2 * seg), e = Math.min(i, seg - i); return (i < seg / 2 ? -1 : 1) * (H - (seg === 3 ? [0, r] : [0, r * 0.586, r])[e]); }
      for (var i = 0; i < p.count; i++) {
        v.set(remap(p.getX(i), H[0]), remap(p.getY(i), H[1]), remap(p.getZ(i), H[2]));
        q.set(T.MathUtils.clamp(v.x, r - H[0], H[0] - r), T.MathUtils.clamp(v.y, r - H[1], H[1] - r), T.MathUtils.clamp(v.z, r - H[2], H[2] - r));
        v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r);
      }
      return g;
    });
  }
  // tube with changing thickness through points; both ends closed by taper
  function horn(pts, rad, seg, sides) {
    var c = new T.CatmullRomCurve3(pts), f = c.computeFrenetFrames(seg, false), pos = [], nor = [], idx = [], i, j;
    for (i = 0; i <= seg; i++) {
      var o = c.getPointAt(i / seg), r = Math.max(0.001, rad(i / seg));
      for (j = 0; j <= sides; j++) {
        var a = j / sides * TAU, n = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a));
        pos.push(o.x + n.x * r, o.y + n.y * r, o.z + n.z * r); nor.push(n.x, n.y, n.z);
        if (i < seg && j < sides) { var k = i * (sides + 1) + j, m = k + sides + 1; idx.push(k, k + 1, m, m, k + 1, m + 1); }
      }
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  // parts: [geometry, matrix, colour at y=0, colour at y=1] -> one geometry with vertex colours
  function merge(parts) {
    var pos = [], nor = [], col = [], idx = [], v = V(), N = new T.Matrix3(), A = new T.Color(), B = new T.Color();
    parts.forEach(function (q) {
      var g = q[0], p = g.attributes.position, n = g.attributes.normal, o = pos.length / 3, M = q[1] || new T.Matrix4(), i, u;
      N.getNormalMatrix(M);
      for (i = 0; i < p.count; i++) {
        u = T.MathUtils.clamp(p.getY(i), 0, 1); A.set(q[2] || '#fff').lerp(B.set(q[3] || q[2] || '#fff'), u); col.push(A.r, A.g, A.b);
        v.fromBufferAttribute(p, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      }
      for (i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o);
    });
    var r = new T.BufferGeometry();
    r.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); r.setAttribute('color', new T.Float32BufferAttribute(col, 3)); r.setIndex(idx); return r;
  }
  function lathe(key, pts, n) { return geo(key, function () { return new T.LatheGeometry(pts.map(function (a) { return new T.Vector2(a[0], a[1]); }), n); }); }
  function petalG() { return lathe('petal', [[0.001, 0], [0.2, 0.08], [0.42, 0.3], [0.5, 0.52], [0.36, 0.76], [0.15, 0.93], [0.001, 1]], 6); }
  function gemG() { return lathe('gem', [[0.36, 0], [0.5, 0.66], [0.001, 1]], 6); }
  function starG() { // chubby four-point star
    return geo('star', function () {
      var pos = [], i, a = [], z = 0.2;
      for (i = 0; i < 10; i++) { var r = i % 2 ? 0.25 : 0.5; a.push([Math.cos(i * PI / 5 + PI / 2) * r, Math.sin(i * PI / 5 + PI / 2) * r]); }
      for (i = 0; i < 10; i++) { var p = a[i], q = a[(i + 1) % 10]; pos.push(p[0], p[1], 0, q[0], q[1], 0, 0, 0, z, q[0], q[1], 0, p[0], p[1], 0, 0, 0, -z); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    });
  }
  // lay a unit part (grows along +Y, flat in Z) from o along dir, its flat face towards up
  function aim(o, dir, up, w, l, th) {
    var y = V(dir[0], dir[1], dir[2]).normalize(), z = V(up[0], up[1], up[2]); z.addScaledVector(y, -z.dot(y)).normalize();
    return new T.Matrix4().makeBasis(V().crossVectors(y, z).multiplyScalar(w), y.multiplyScalar(l), z.multiplyScalar(th)).setPosition(o[0], o[1], o[2]);
  }

  /* ---------- scene helpers ---------- */
  function grp(p, x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); p.add(g); return g; }
  function put(p, g, m, x, y, z, shadow) { var o = new T.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = !!shadow; p.add(o); return o; }
  function box(p, c, w, h, d, x, y, z, r) { return put(p, rbox(w, h, d, r || Math.min(w, h, d) * 0.42, 5), c, x, y, z, true); }
  function ball(p, c, w, h, d, x, y, z, shadow) {
    var m = put(p, geo(shadow ? 'S' : 's', function () { return shadow ? new T.SphereGeometry(0.5, 14, 10) : new T.SphereGeometry(0.5, 8, 6); }), c, x, y, z, shadow);
    m.scale.set(w, h, d); return m;
  }
  function eyes(b, head, dx, y, z, s, iris, turn) {
    [-1, 1].forEach(function (k) {
      var e = grp(head, k * dx, y, z); e.rotation.y = k * (turn || 0);
      ball(e, '#241b38', s, s * 1.25, s * 0.55, 0, 0, 0);
      ball(e, mat(iris, 0.7), s * 0.5, s * 0.3, s * 0.2, 0, -s * 0.24, s * 0.19);
      ball(e, '#ffffff', s * 0.42, s * 0.42, s * 0.3, s * 0.14, s * 0.3, s * 0.2);
      b.eyes.push(e);
    });
  }
  function legs4(b, c, hoof, s, h, x, zf, zb) {
    [[-x, zf, 0], [x, zf, PI], [-x, zb, PI], [x, zb, 0]].forEach(function (a) {
      var g = grp(b.rig, a[0], h, a[1]); box(g, c, s, h + s * 0.4, s, 0, -h / 2 + s * 0.2, 0); box(g, hoof, s * 1.14, s * 0.6, s * 1.14, 0, -h + s * 0.3, 0);
      b.legs.push([g, a[2]]);
    });
  }
  function fx(o) { o.userData.fx = true; o.frustumCulled = false; o.renderOrder = 2; return o; }
  function halo(b, p, c, size, op, x, y, z) {
    var m = new T.SpriteMaterial({ map: soft(), color: c, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }), s = fx(new T.Sprite(m));
    s.position.set(x, y, z); s.scale.setScalar(size); p.add(s);
    b.ticks.push(function (t) { m.opacity = op * (0.82 + 0.18 * Math.sin(t * 2.1 + size)); }); return s;
  }
  function plane(b, p, tex, c, size, op, spin, add) {
    var m = new T.MeshBasicMaterial({ map: tex, color: c, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide, blending: add ? T.AdditiveBlending : T.NormalBlending });
    var o = fx(put(p, geo('plane', function () { return new T.PlaneGeometry(1, 1); }), m)); o.scale.setScalar(size);
    if (spin) b.ticks.push(function (t) { o.rotation.z = t * spin; }); return o;
  }
  // pool of light lying on the ground
  function floor(b, tex, c, size, op, spin, add) { var g = grp(b.g, 0, 0.02 + b.floors++ * 0.008, 0); g.rotation.x = -PI / 2; return plane(b, g, tex, c, size, op, spin, add); }
  // many small things in one draw; f(i, t, dummy, colour) places each
  var D = new T.Object3D(), C = new T.Color();
  function swarm(b, p, g, m, n, f, tint, solid) {
    var o = new T.InstancedMesh(g, m, n); if (!solid) fx(o); else o.castShadow = true; o.frustumCulled = false; p.add(o);
    function tick(t, st) {
      for (var i = 0; i < n; i++) {
        D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); f(i, t, D, C, st); D.updateMatrix(); o.setMatrixAt(i, D.matrix); if (tint) o.setColorAt(i, C);
      }
      o.instanceMatrix.needsUpdate = true; if (tint) o.instanceColor.needsUpdate = true;
    }
    tick(0); b.ticks.push(tick); return o;
  }
  var spark = function () { return mats.spark || (mats.spark = new T.MeshBasicMaterial({ color: '#ffffff' })); };

  // flowing strips of light. defs: {o, d, w, len, wid, amp, ph, drop}; the waving happens on the graphics card
  function flow(b, p, key, defs, cols, speed, solid) {
    var g = geo('f' + key + b.k, function () {
      var pos = [], side = [], uv = [], wav = [], idx = [], N = 18;
      defs.forEach(function (q) {
        var d = V(q.d[0], q.d[1], q.d[2]).normalize(), w = V(q.w[0], q.w[1], q.w[2]).normalize();
        for (var i = 0; i <= N; i++) for (var j = 0; j < 3; j++) {
          var u = i / N, v = j - 1, r = q.wid * (0.3 + 0.7 * Math.sin(PI * Math.min(1, u * 0.85 + 0.12)));
          pos.push(q.o[0] + d.x * u * q.len, q.o[1] + d.y * u * q.len - (q.drop || 0) * u * u, q.o[2] + d.z * u * q.len);
          side.push(w.x * v * r, w.y * v * r, w.z * v * r); uv.push(u, v); wav.push(q.ph, q.amp);
          if (i < N && j < 2) { var k = pos.length / 3 - 1; idx.push(k, k + 1, k + 3, k + 3, k + 1, k + 4); }
        }
      });
      var r = new T.BufferGeometry();
      [['position', pos, 3], ['side', side, 3], ['uv', uv, 2], ['wav', wav, 2]].forEach(function (a) { r.setAttribute(a[0], new T.Float32BufferAttribute(a[1], a[2])); }); r.setIndex(idx); return r;
    });
    var m = new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, A: { value: new T.Color(cols[0]) }, B: { value: new T.Color(cols[1]) }, E: { value: new T.Color(cols[2]) }, body: { value: solid } },
      vertexShader: 'attribute vec3 side; attribute vec2 wav; uniform float t; varying vec2 q; varying float f; void main(){ q=uv; f=wav.x; float u=uv.x, s=sin(u*6.0-t*2.4+wav.x), c=cos(u*4.6-t*1.9+wav.x*1.7);' +
        'vec3 p=position+side*(1.0+0.22*sin(u*9.0-t*3.0+wav.x))+vec3(s,c*0.7,0.25*s)*wav.y*u; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
      fragmentShader: 'uniform float t, body; uniform vec3 A, B, E; varying vec2 q; varying float f; void main(){ float u=q.x, e=1.0-q.y*q.y;' +
        'vec3 c=mix(mix(A,B,smoothstep(0.05,0.6,u+0.16*sin(t*1.3+f))),E,smoothstep(0.45,1.0,u+0.12*sin(t*1.7+f*2.0)));' +
        'c+=0.12*pow(e,6.0)*(1.0-u); float a=pow(max(e,0.0),0.45)*smoothstep(0.0,0.05,u)*pow(1.0-u,0.32)*(0.82+0.18*sin(q.y*9.0+u*7.0-t*3.0));' +
        'gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n gl_FragColor=vec4(gl_FragColor.rgb*a,a*body); }',
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor
    });
    var o = fx(put(p, g, m)); b.ticks.push(function (t) { m.uniforms.t.value = t * (speed || 1); }); return o;
  }

  var HEAD = [1.24, 1.12, 1, 0.94], BODY = [0.74, 0.87, 1, 1.1], HIGH = [0.75, 0.9, 1.1, 1.4];
  function head(b, x, y, z) { b.head = grp(b.rig, x, y, z); b.head.scale.setScalar(HEAD[b.k]); return b.head; }
  function body(b, x, y, z) { var g = grp(b.rig, x, y, z); g.scale.setScalar(BODY[b.k]); return g; }
  function each(f) { [-1, 1].forEach(f); }

  // rig height as a share of the stage height, so wide pets stay within bounds
  var SIZE = { aurorastag: [1, 1.08, 1.14, 1.16], crystalcub: [1, 1, 1, 1], starwhale: [0.84, 0.8, 0.68, 0.64], sunwing: [1, 1, 1.02, 1], moonwyrm: [1.08, 1.1, 1.12, 1.12] };
  var make = {
    // night-blue fawn; the northern lights stream from its antlers
    aurorastag: function (b) {
      var N = '#3a4bb5', L = '#a9b8ff', K = '#252e78', s = BODY[b.k], k = b.k;
      var A = own(b, 0.46, 0.95, 0.62, 0.12, 0.8, 1.0), G = own(b, 0.5, 0.9, 0.66, 0.2, 0.8, 0.9);
      legs4(b, N, k > 1 ? G : K, 0.13, 0.32, 0.13 * s, 0.19 * s, -0.2 * s);
      var o = body(b, 0, 0.46, 0); box(o, N, 0.4, 0.36, 0.64, 0, 0, 0, 0.17); box(o, L, 0.28, 0.12, 0.5, 0, -0.14, 0.02, 0.05);
      // constellation of fawn spots along the back
      swarm(b, o, geo('s', function () { return new T.SphereGeometry(0.5, 8, 6); }), spark(), 8, function (i, t, d, c) {
        d.position.set((i % 2 ? 1 : -1) * (0.09 + (i % 3) * 0.035), 0.175 - (i % 3) * 0.022, 0.22 - i * 0.062); d.scale.set(0.055, 0.03, 0.055).multiplyScalar(1 + 0.3 * Math.sin(t * 3 + i * 1.7)); c.setHSL(0.5 + 0.1 * Math.sin(t + i), 1, 0.82);
      }, true);
      var n = box(b.rig, N, 0.22, 0.42, 0.24, 0, 0.46 + 0.24 * s, 0.26 * s, 0.1); n.rotation.x = 0.35;
      if (k > 1) { var ru = box(b.rig, L, 0.34, 0.26, 0.26, 0, 0.5 + 0.1 * s, 0.31 * s, 0.11); ru.rotation.x = 0.3; }
      var h = head(b, 0, 0.6 + 0.34 * s, 0.34 * s);
      box(h, N, 0.5, 0.44, 0.44, 0, 0, 0, 0.19); box(h, L, 0.28, 0.21, 0.26, 0, -0.1, 0.22, 0.1); ball(h, '#1b1f4d', 0.12, 0.09, 0.08, 0, -0.04, 0.35);
      eyes(b, h, 0.165, 0.04, 0.2, 0.155, '#63f5d8', 0.25);
      each(function (q) {
        put(h, geo('stagear', function () { return merge([[petalG(), aim([0, 0, 0], [1, 0.22, -0.15], [0, 0.6, 1], 0.2, 0.36, 0.1), '#3a4bb5', '#3a4bb5'], [petalG(), aim([0.04, 0.02, 0.03], [1, 0.22, -0.15], [0, 0.6, 1], 0.12, 0.26, 0.08), '#ffb3e0', '#ffb3e0']]); }), vc(), q * 0.2, 0.08, -0.04, true).scale.x = q;
      });
      if (k > 0) { var st = put(h, starG(), G, 0, 0.15, 0.215); st.scale.setScalar(0.17); st.rotation.x = -0.35; }
      // antlers: trunk sweeping out and back, more tines every stage
      var an = geo('antler' + k, function () {
        var z = [0.5, 0.7, 0.85, 0.96][k], X = function (x, y, w) { return V(x * z, y * z, w * z); }, tr = [X(0, -0.05, 0), X(0.17, 0.17, -0.02), X(0.4, 0.32, -0.14), X(0.5, 0.62, -0.2)], p = [];
        function tine(pts, r) { p.push([horn(pts, function (u) { return r * z * (1 - u * 0.78) * (u > 0.99 ? 0.3 : 1); }, 7, 6)]); }
        tine(tr, 0.06);
        tine([X(0.15, 0.14, 0), X(0.16, 0.28, 0.1), X(0.12, 0.42, 0.16)], 0.045);
        if (k > 0) tine([X(0.36, 0.3, -0.1), X(0.55, 0.33, -0.08), X(0.7, 0.48, -0.06)], 0.045);
        if (k > 1) { tine([X(0.46, 0.45, -0.18), X(0.42, 0.56, -0.32), X(0.46, 0.7, -0.44)], 0.04); tine([X(0.27, 0.24, -0.06), X(0.3, 0.42, 0.02), X(0.28, 0.56, 0.06)], 0.036); }
        if (k > 2) { tine([X(0.56, 0.35, -0.08), X(0.66, 0.36, 0.04), X(0.8, 0.46, 0.1)], 0.032); tine([X(0.47, 0.5, -0.18), X(0.62, 0.6, -0.24), X(0.7, 0.76, -0.28)], 0.034); }
        return merge(p);
      });
      each(function (q) { put(h, an, A, q * 0.1, 0.2, -0.04, true).scale.x = q; });
      var z = [0.5, 0.7, 0.85, 0.96][k], defs = [], tips = [[0.5, 0.62, -0.2], [0.16, 0.3, 0.05], [0.68, 0.47, -0.06], [0.46, 0.7, -0.44]].slice(0, k + 1);
      each(function (q) { tips.forEach(function (a, i) { defs.push({ o: [q * (0.1 + a[0] * z), 0.2 + a[1] * z, -0.04 + a[2] * z], d: [q * (0.34 - i * 0.04), 0.12 - i * 0.05, -1], w: [0.85, 0.55 * q, 0.1], len: (0.95 - i * 0.07) * (0.8 + k * 0.17), wid: 0.12 + k * 0.016, amp: 0.13, ph: i * 1.9 + (q > 0 ? 1 : 0), drop: 0.22 }); }); });
      flow(b, h, 'aurora', defs, ['#12f59a', '#12a4ff', '#b02bff'], 1, 1);
      b.tail = grp(b.rig, 0, 0.5, -0.33 * s); box(b.tail, L, 0.15, 0.22, 0.13, 0, 0.05, -0.04).rotation.x = -0.5;
      halo(b, h, '#39ffc6', 0.9 + k * 0.25, 0.4, 0, 0.42, -0.12); floor(b, soft(), '#2fd6ff', 1.1 + k * 0.25, 0.4, 0, true);
      if (k > 2) swarm(b, b.rig, starG(), spark(), 9, function (i, t, d, c) { var a = t * 0.6 + i * TAU / 9; d.position.set(Math.cos(a) * 0.72, 0.55 + 0.3 * Math.sin(t * 0.9 + i * 2.2), Math.sin(a) * 0.72); d.rotation.set(-0.8, t + i, 0); d.scale.setScalar(0.075 + 0.03 * Math.sin(t * 4 + i)); c.setHSL(0.42 + 0.36 * (i / 9), 1, 0.66); }, true);
    },
    // violet bear cub, back crowded with prism crystals
    crystalcub: function (b) {
      var F = '#7e57d6', L = '#eadcff', K = '#5a37ad', s = BODY[b.k], k = b.k, o2 = { flatShading: true, roughness: 0.12, metalness: 0.1, vertexColors: true };
      var gems = [0.92, 0.52, 0.13, 0.4].map(function (h) { return own(b, h, 1, 0.6, 0.09, 0.9, 0.55, o2); });
      legs4(b, F, K, 0.2, 0.2, 0.17 * s, 0.18 * s, -0.2 * s);
      var o = body(b, 0, 0.36, -0.02); box(o, F, 0.56, 0.44, 0.66, 0, 0, 0, 0.21); box(o, L, 0.36, 0.14, 0.5, 0, -0.17, 0.04, 0.06);
      var h = head(b, 0, 0.36 + 0.2 * s, 0.31 * s);
      box(h, F, 0.66, 0.54, 0.48, 0, 0, 0, 0.23); box(h, L, 0.32, 0.23, 0.2, 0, -0.1, 0.22, 0.1); ball(h, '#33205f', 0.14, 0.1, 0.08, 0, -0.04, 0.325);
      eyes(b, h, 0.19, 0.06, 0.225, 0.155, '#ff8af0', 0.15);
      each(function (q) { ball(h, F, 0.25, 0.25, 0.16, q * 0.25, 0.25, -0.03, true); ball(h, '#ff9fe0', 0.15, 0.15, 0.08, q * 0.25, 0.255, 0.035); ball(h, '#ff9fe0', 0.11, 0.07, 0.05, q * 0.26, -0.07, 0.2); });
      b.tail = grp(b.rig, 0, 0.42, -0.36 * s); ball(b.tail, L, 0.17, 0.17, 0.17, 0, 0, 0, true);
      // [x, z, lean x, lean z, width, length, colour, stage it appears]
      var C1 = [[0, -0.02, 0, -0.1, 0.23, 0.56, 0, 0], [-0.15, 0.06, -0.55, 0.15, 0.18, 0.4, 1, 0], [0.15, 0.04, 0.55, 0.1, 0.18, 0.42, 2, 0], [0.02, -0.22, 0.05, -0.75, 0.2, 0.46, 3, 0],
        [-0.17, -0.14, -0.75, -0.5, 0.18, 0.44, 2, 1], [0.17, -0.14, 0.75, -0.5, 0.18, 0.42, 1, 1], [-0.25, 0.02, -1.25, 0.1, 0.15, 0.36, 3, 2], [0.25, 0.0, 1.25, 0.05, 0.15, 0.36, 0, 2], [-0.1, -0.28, -0.4, -1.3, 0.15, 0.4, 0, 2], [0.13, -0.28, 0.45, -1.25, 0.14, 0.36, 2, 2],
        [-0.08, 0.14, -0.25, 0.3, 0.13, 0.44, 2, 3], [0.09, 0.13, 0.28, 0.25, 0.13, 0.4, 1, 3], [-0.25, -0.2, -1.3, -0.8, 0.13, 0.38, 1, 3], [0.25, -0.2, 1.3, -0.8, 0.13, 0.38, 3, 3]];
      gems.forEach(function (m, c) {
        put(o, geo('gems' + k + c, function () {
          return merge(C1.filter(function (a) { return a[6] === c && a[7] <= k; }).map(function (a) { var g = [1.45, 1.2, 1.08, 1.14][k]; return [gemG(), aim([a[0], 0.13, a[1]], [a[2], 1, a[3]], [0, 0, 1], a[4] * g, a[5] * g, a[4] * g), '#8a7ad0', '#ffffff']; }));
        }), m, 0, 0, 0, true);
      });
      if (k > 1) { var e = put(h, gemG(), gems[1], 0, 0.17, 0.2); e.scale.set(0.11, 0.2, 0.09); e.rotation.x = -0.3; each(function (q) { var e = put(h, gemG(), gems[q < 0 ? 0 : 2], q * 0.1, 0.2, 0.17); e.scale.set(0.08, 0.14, 0.08); e.rotation.set(-0.2, 0, -q * 0.5); }); }
      halo(b, o, '#ff7bf2', 1.0 + k * 0.15, 0.32, 0, 0.42, -0.12); floor(b, soft(), '#d75cff', 1.2 + k * 0.25, 0.42, 0, true);
      // loose shards drift round the cub
      swarm(b, b.rig, gemG(), mats.shard || (mats.shard = new T.MeshStandardMaterial({ roughness: 0.15, flatShading: true, emissive: '#8877cc', emissiveIntensity: 0.6 })), [3, 4, 6, 9][k], function (i, t, d, c) {
        var n = [3, 4, 6, 9][k], a = -t * 0.7 + i * TAU / n; d.position.set(Math.cos(a) * 0.62, 0.48 + 0.16 * Math.sin(t * 1.3 + i * 2), Math.sin(a) * 0.62); d.rotation.set(0.4, t * 2 + i, 0.4); d.scale.set(0.07, 0.15, 0.07); c.setHSL((i / n + t * 0.08) % 1, 1, 0.66);
      }, true);
    },
    // small sky-whale with a spiral galaxy on its back
    starwhale: function (b) {
      var k = b.k, I = '#2f2394', L = '#d4e4ff', G = own(b, 0.53, 1, 0.66, 0.1, 0.7, 0.8), w = grp(b.rig, 0, 0.5, 0);
      b.float = 0.035; b.head = grp(w); b.head.scale.setScalar(1); b.calm = true;
      function hull(key, rx, ry, rz, yo) {
        return geo(key, function () {
          var g = new T.SphereGeometry(1, 22, 14), p = g.attributes.position, u = g.attributes.uv;
          for (var i = 0; i < p.count; i++) {
            var x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = z < 0 ? Math.pow(1 + z, 0.55) * 0.5 + 0.5 - z * z * 0.18 : 1; // slim towards the tail
            p.setXYZ(i, x * rx * q, y * ry * q + yo + (z < 0 ? z * z * 0.1 : 0), z * (z < 0 ? rz * 1.25 : rz)); u.setXY(i, 0.5 + x * 0.48 * q, 0.5 + z * 0.48);
          }
          g.computeVertexNormals(); return g;
        });
      }
      var h = b.head, skin = new T.MeshStandardMaterial({ map: galaxy(), emissiveMap: galaxy(), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.45 });
      b.ticks.push(function (t) { skin.emissiveIntensity = 0.55 + 0.2 * Math.sin(t * 1.7); });
      put(h, hull('back', 0.4, 0.33, 0.5, 0.03), skin, 0, 0, 0, true); put(h, hull('belly', 0.385, 0.25, 0.485, -0.07), L, 0, 0, 0.01, true);
      eyes(b, h, 0.29, 0.02, 0.33, 0.155, '#7ef0ff', 0.72);
      each(function (q) { ball(h, '#ff9fd0', 0.1, 0.06, 0.05, q * 0.24, -0.075, 0.395).rotation.y = q * 0.6; });
      ball(h, '#3a2b88', 0.13, 0.035, 0.05, 0, -0.06, 0.475);
      // flippers and a fluke, both broad from above
      var fl = geo('flip', function () { return merge([[petalG(), aim([0, 0, 0], [1, -0.12, -0.5], [0, 1, 0], 0.26, 0.5, 0.09), '#2f2394', '#4fd8ff']]); });
      each(function (q) { var f = grp(h, q * 0.33, -0.06, 0.1); put(f, fl, vc(0.35), 0, 0, 0, true).scale.x = q; b.arms.push([f, q]); });
      if (k > 2) each(function (q) { var f = grp(h, q * 0.22, 0, -0.28); var m = put(f, fl, vc(0.35), 0, 0, 0, true); m.scale.set(q * 0.6, 0.6, 0.6); b.arms.push([f, q]); });
      b.tail = grp(h, 0, 0.11, -0.56); b.softTail = true; box(b.tail, I, 0.17, 0.15, 0.26, 0, 0, -0.04, 0.07);
      put(b.tail, geo('fluke', function () { return merge([-1, 1].map(function (q) { return [petalG(), aim([-q * 0.03, 0, -0.12], [q, 0.12, -0.62], [0, 1, 0], 0.22, 0.44, 0.09), '#2f2394', '#4fd8ff']; })); }), vc(0.35), 0, 0, 0, true);
      var defs = [[0, 0.11], [-0.2, 0.07], [0.2, 0.07], [-0.1, 0.06], [0.1, 0.06]].slice(0, 3 + (k > 1 ? 2 : 0)).map(function (a, i) { return { o: [a[0], 0.02, -0.2], d: [a[0] * 0.9, 0.16, -1], w: [1, 0.1, 0], len: 0.4 + k * 0.1 - (i ? 0.08 : 0), wid: a[1] + k * 0.01, amp: 0.06, ph: i * 1.6, drop: 0 }; });
      flow(b, b.tail, 'comet', defs, ['#ffe98a', '#18bfff', '#8236ff'], 1.5, 1);
      if (k > 0) { var st = put(h, starG(), own(b, 0.13, 1, 0.62, 0.03, 1, 0.9), 0, 0.27, 0.36); st.scale.setScalar(0.2); st.rotation.x = -0.75; }
      if (k > 1) { var r = put(grp(h, 0, 0.05, -0.02), geo('orbit', function () { var g = new T.TorusGeometry(0.62, 0.02, 6, 40); g.rotateX(PI / 2); return g; }), G); r.parent.rotation.set(0.16, 0, 0.2); }
      // stardust wake, ring travellers, and at last a fountain of stars
      swarm(b, w, starG(), spark(), [7, 9, 12, 14][k], function (i, t, d, c) {
        var u = (t * 0.22 + i * 0.618) % 1, a = i * 2.4; d.position.set(Math.cos(a) * (0.3 + u * 0.2), 0.12 + Math.sin(a * 1.3) * 0.24, 0.25 - u * 1.25); d.rotation.set(-0.8, 0, t + i); d.scale.setScalar(0.11 * Math.sin(u * PI)); c.setHSL(i % 3 ? 0.14 : 0.53, 1, 0.72);
      }, true);
      if (k > 1) swarm(b, r.parent, starG(), spark(), 6, function (i, t, d, c) { var a = t * 0.9 + i * TAU / 6; d.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62); d.rotation.set(-0.9, 0, t * 2); d.scale.setScalar(i % 2 ? 0.1 : 0.15); c.setHSL(i % 2 ? 0.9 : 0.13, 1, 0.68); }, true);
      if (k > 2) swarm(b, h, starG(), spark(), 9, function (i, t, d, c) { var u = (t * 0.5 + i / 9) % 1, a = i * 2.4; d.position.set(Math.cos(a) * u * 0.28, 0.34 + Math.sin(u * 2.6) * 0.42, -0.02 + Math.sin(a) * u * 0.28); d.rotation.set(-0.8, 0, t * 2 + i); d.scale.setScalar(0.13 * Math.sin(Math.min(1, u + 0.15) * PI)); c.setHSL(0.5 + 0.1 * (i % 3), 1, 0.75); }, true);
      halo(b, h, '#6a7bff', 1.4 + k * 0.1, 0.35, 0, 0.1, -0.1); floor(b, soft(), '#4a3df0', 1.0 + k * 0.28, 0.45, 0, false); floor(b, soft(), '#39c8ff', 0.8 + k * 0.2, 0.35, 0, true);
    },
    // the sun as a bird: petal-flame wings, sunburst crest, streaming plumes
    sunwing: function (b) {
      var k = b.k, s = BODY[k], Y = '#ffc21f', W = '#fff3bd', O = '#ff7a1a';
      var hot = own(b, 0.045, 1, 0.55, 0.03, 2.2, 0.75, { vertexColors: true, roughness: 0.5 }), gold = own(b, 0.115, 1, 0.54, 0.015, 1.4, 0.25);
      each(function (q) { var g = grp(b.rig, q * 0.11 * s, 0.16, 0.02); box(g, O, 0.08, 0.2, 0.08, 0, -0.05, 0, 0.035); box(g, O, 0.17, 0.07, 0.22, 0, -0.125, 0.04, 0.03); b.legs.push([g, q < 0 ? 0 : PI]); });
      var o = body(b, 0, 0.4, 0); ball(o, gold, 0.5, 0.5, 0.62, 0, 0, 0, true); ball(o, W, 0.36, 0.38, 0.3, 0, 0, 0.2, true);
      var h = head(b, 0, 0.42 + 0.3 * s, 0.2 * s);
      ball(h, gold, 0.54, 0.5, 0.5, 0, 0, 0, true); ball(h, W, 0.4, 0.28, 0.26, 0, -0.06, 0.15, true);
      var bk = put(h, petalG(), O, 0, -0.04, 0.22, true); bk.scale.set(0.15, 0.2, 0.12); bk.rotation.x = 1.75;
      eyes(b, h, 0.165, 0.045, 0.215, 0.15, '#ff9a2e', 0.35);
      // crest: a fan of rays standing behind the head, tipped back towards the sky
      var cr = grp(h, 0, 0.1, -0.13); cr.rotation.x = -0.42;
      put(cr, geo('crest' + k, function () {
        var n = [7, 9, 11, 13][k], p = []; for (var i = 0; i < n; i++) { var a = PI * (0.5 + (i / (n - 1) - 0.5) * 1.25), l = (i % 2 ? 0.34 : 0.5) * (0.75 + k * 0.1); p.push([petalG(), aim([Math.cos(a) * 0.12, Math.sin(a) * 0.12, i % 2 ? 0.03 : 0], [Math.cos(a), Math.sin(a), 0], [0, 0, 1], 0.15, l, 0.07), '#fff2a0', i % 2 ? '#ffb21a' : '#ff4a12']); } return merge(p);
      }), vc(0.75), 0, 0, 0, true);
      if (k > 0) { var ray = grp(cr, 0, 0.1, -0.07); plane(b, ray, rays(), '#ffb52e', 1.0 + k * 0.12, 0.75, 0.35, true); }
      if (k > 1) { var jewel = put(h, gemG(), mat('#ff3d5a', 0.6), 0, 0.15, 0.2); jewel.scale.set(0.1, 0.15, 0.07); jewel.rotation.x = -0.4; }
      // wings: three overlapping layers of flame petals, broad from above
      var span = [0.66, 0.7, 0.73, 0.75][k], rows = [[7, 1, 0.23, 0, '#ffa51f', '#ff2e12'], [6, 0.72, 0.21, 0.045, '#ffd23a', '#ff8412'], [5, 0.46, 0.2, 0.09, '#fff6c4', '#ffd02e']];
      var wg = geo('wing' + k, function () {
        var p = []; rows.forEach(function (r) { for (var i = 0; i < r[0]; i++) { var u = i / (r[0] - 1), a = -0.42 + u * 1.75, l = span * r[1] * (1 - 0.38 * u * u); p.push([petalG(), aim([0.04 + 0.1 * (1 - u), r[3], 0.1 - u * 0.2], [Math.cos(a), 0.12 * (1 - u), -Math.sin(a)], [0, 1, 0], r[2] * (0.75 + span * 0.3), l, 0.06), r[4], r[5]]); } }); return merge(p);
      });
      each(function (q) { var w = grp(o, q * 0.17, 0.1, 0.02); put(w, wg, vc(0.6), 0, 0, 0, true).scale.x = q; b.wings.push([w, q]); });
      // tail: solid flame feathers, then long ribbons of fire
      b.tail = grp(o, 0, 0.02, -0.24);
      put(b.tail, geo('btail' + k, function () { return merge([-2, -1, 0, 1, 2].map(function (i) { return [petalG(), aim([i * 0.02, 0.02, 0], [i * 0.3, 0.22, -1], [0, 1, 0.2], 0.15, (0.6 - Math.abs(i) * 0.08) * (0.7 + k * 0.13), 0.06), '#ffd83a', '#ff3a14']; })); }), hot, 0, 0, 0, true);
      var defs = []; [-2, -1, 0, 1, 2].slice(k ? 0 : 1, k ? 5 : 4).forEach(function (i, j) { defs.push({ o: [i * 0.07, 0.07, -0.22], d: [i * 0.24, 0.1, -1], w: [1, 0.25 * i, 0.1], len: 0.6 + k * 0.17 - Math.abs(i) * 0.06, wid: 0.085 + k * 0.014, amp: 0.09, ph: j * 1.3, drop: 0.16 }); });
      flow(b, b.tail, 'plume', defs, ['#ffe14a', '#ff7a08', '#ff1f4a'], 1.5, 1);
      swarm(b, b.rig, petalG(), spark(), [6, 9, 13, 18][k], function (i, t, d, c) {
        var n = [6, 9, 13, 18][k], a = t * 0.9 * (i % 2 ? 1 : 0.8) + i * TAU / n, u = (t * 0.3 + i * 0.37) % 1, r = 0.5 + 0.17 * (i % 3);
        d.position.set(Math.cos(a) * r, 0.2 + u * 0.95, Math.sin(a) * r); d.rotation.set(0.3, 0, Math.sin(t * 3 + i) * 0.4); d.scale.set(0.07, 0.13, 0.07).multiplyScalar(Math.sin(u * PI)); c.setHSL(0.03 + 0.1 * (i % 3) / 2, 1, 0.58);
      }, true);
      halo(b, o, '#ffae2b', 1.5 + k * 0.2, 0.42, 0, 0.1, 0); floor(b, rays(), '#ffa414', 1.2 + k * 0.3, 0.75, -0.25, false); floor(b, soft(), '#ffcf4a', 1.3 + k * 0.28, 0.6, 0, true);
    },
    // pearl serpent dragon, afloat in its own coils under a ring of moons
    moonwyrm: function (b) {
      var k = b.k, n = [26, 32, 38, 44][k], turns = [1.06, 1.12, 1.17, 1.2][k], R = [0.4, 0.48, 0.56, 0.6][k], top = [0.6, 0.72, 0.84, 0.92][k], thick = [0.125, 0.13, 0.135, 0.14][k], W = '#f6f2ff';
      b.float = 0.03; b.calm = true;
      var M = own(b, 0.14, 1, 0.74, 0.03, 1, 0.7), a = V(), z = V();
      function at(u, t, v) { // neck (0) to tail tip (1)
        var e = T.MathUtils.smoothstep(u, 0, 0.36), g = -PI / 2 + TAU * turns * u, r = (R + 0.75 * Math.max(0, u - 0.68)) * e + 0.02;
        return v.set(Math.cos(g) * r, 0.17 + (top - 0.17) * Math.pow(1 - T.MathUtils.smoothstep(u, 0, 0.5), 1.3) + 0.035 * Math.sin(u * 13 - t * 2.2) * e + Math.pow(Math.max(0, u - 0.72) / 0.28, 2) * 0.34, Math.sin(g) * r + 0.1 * (1 - e));
      }
      function fat(u) { return 0.035 + 0.8 * thick * (0.82 + 0.5 * Math.sin(PI * Math.min(1, u * 1.15 + 0.05))) * Math.pow(1 - Math.max(0, u - 0.5) * 1.55, 0.9); }
      swarm(b, b.rig, geo('seg', function () { return new T.SphereGeometry(1, 9, 6); }), mats.pearl || (mats.pearl = new T.MeshStandardMaterial({ roughness: 0.25, emissive: '#8a7fd0', emissiveIntensity: 0.1 })), n, function (i, t, d, c, st) {
        var u = 1 - Math.pow(1 - i / (n - 1), 1.35), f = fat(u); at(u, t * (st === 'walk' ? 2 : 1), d.position); d.scale.set(f, f, f); c.setHSL((0.7 + 0.22 * Math.sin(u * 15 - t * 1.2) + 1) % 1, 0.9, 0.87);
      }, true, true);
      // rainbow fins ride along the spine
      var nf = [9, 12, 14, 16][k];
      swarm(b, b.rig, lathe('fin', [[0.001, 0], [0.42, 0.3], [0.46, 0.55], [0.001, 1]], 5), mats.fin || (mats.fin = new T.MeshStandardMaterial({ roughness: 0.3, emissive: '#7a6cff', emissiveIntensity: 0.45 })), nf, function (i, t, d, c, st) {
        var u = 0.07 + 0.85 * i / (nf - 1), q = t * (st === 'walk' ? 2 : 1), f = fat(u); at(u, q, a); at(u + 0.02, q, z); d.position.copy(a); d.position.y += f * 0.72; d.rotation.order = 'YXZ'; d.rotation.set(-0.6, Math.atan2(a.x - z.x, a.z - z.z), 0);
        d.scale.set(0.07, 0.15 + f * 1.35, 0.24); c.setHSL((0.5 + i / nf * 0.5 + t * 0.12) % 1, 0.95, 0.64);
      }, true, true);
      b.head = grp(b.rig, 0, top + 0.1, 0.14); b.head.scale.setScalar([0.98, 0.98, 0.95, 0.92][k]); var h = b.head;
      box(h, W, 0.54, 0.44, 0.46, 0, 0, 0, 0.2); box(h, '#ffffff', 0.34, 0.22, 0.28, 0, -0.09, 0.24, 0.1); each(function (q) { ball(h, '#8f7fd6', 0.04, 0.035, 0.03, q * 0.06, -0.03, 0.385); ball(h, '#ffb0dc', 0.1, 0.06, 0.05, q * 0.215, -0.09, 0.2); });
      eyes(b, h, 0.175, 0.05, 0.21, 0.16, '#a98bff', 0.25);
      // each horn is a crescent moon
      var cg = geo('cres', function () { var p = []; for (var i = 0; i <= 8; i++) { var g = -2.1 + i / 8 * 4.0; p.push(V(Math.cos(g) * 0.2, Math.sin(g) * 0.2, 0)); } return horn(p, function (u) { return 0.062 * Math.pow(Math.sin(PI * (0.03 + u * 0.94)), 0.8); }, 18, 7); });
      each(function (q) { var c = put(h, cg, M, q * (0.2 + k * 0.012), 0.31 + k * 0.02, -0.06, true); c.scale.setScalar(0.85 + k * 0.13); c.scale.x *= q; c.rotation.set(-0.35, 0, q * 0.35); });
      // silk whiskers and cheek fins
      var df = []; each(function (q) { df.push({ o: [q * 0.24, 0.02, -0.06], d: [q, 0.25, -0.55], w: [0.3, 0.7, 0.6], len: 0.34 + k * 0.05, wid: 0.12, amp: 0.04, ph: q, drop: 0.05 }); if (k > 0) df.push({ o: [q * 0.13, -0.08, 0.33], d: [q, 0.1, 0.15], w: [0, 0.6, 1], len: 0.4 + k * 0.06, wid: 0.035, amp: 0.07, ph: q * 2, drop: 0.16 }); if (k > 1) df.push({ o: [q * 0.1, 0.16, -0.16], d: [q * 0.5, 0.35, -1], w: [1, 0.4 * q, 0], len: 0.55, wid: 0.09, amp: 0.08, ph: q * 3, drop: 0.3 }); });
      flow(b, h, 'silk', df, ['#ff6fdc', '#7a62ff', '#14cfff'], 1.1, 1);
      b.tail = grp(b.rig); at(1, 0, a); b.tail.position.copy(a);
      var tg = -PI / 2 + TAU * turns, tx = -Math.sin(tg), tz = Math.cos(tg), tl = [-1, -0.35, 0.35, 1].map(function (i, j) { return { o: [0, 0, 0], d: [tx + tz * i * 0.7, 0.35, tz - tx * i * 0.7], w: [tz, 0.4, -tx], len: 0.34 + k * 0.05, wid: 0.085, amp: 0.05, ph: j, drop: 0 }; });
      flow(b, b.tail, 'wtail', tl, ['#ff9be8', '#6f74ff', '#14d8ff'], 1.3, 1); b.softTail = true;
      b.ticks.push(function (t, st) { at(1, t * (st === 'walk' ? 2 : 1), b.tail.position); });
      // halo of moons on a silver orbit
      var ho = grp(b.rig, 0, top + 0.1, 0), hr = [0.52, 0.6, 0.7, 0.78][k], nm = [3, 4, 6, 8][k]; ho.rotation.set(0.14, 0, -0.1); b.ticks.push(function (t) { ho.rotation.x = 0.14 + 0.06 * Math.sin(t * 0.8); });
      if (k > 0) put(ho, geo('mring' + k, function () { var g = new T.TorusGeometry(hr, 0.013, 5, 44); g.rotateX(PI / 2); return g; }), M);
      swarm(b, ho, geo('moon', function () { var g = new T.SphereGeometry(0.5, 10, 7), p = g.attributes.position, c = []; for (var i = 0; i < p.count; i++) { var f = p.getX(i) + p.getY(i) * 0.3 > -0.12; c.push(f ? 1 : 0.2, f ? 0.93 : 0.18, f ? 0.62 : 0.6); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; }),
        mats.moon || (mats.moon = new T.MeshBasicMaterial({ vertexColors: true })), nm, function (i, t, d) { var g = t * 0.7 + i * TAU / nm; d.position.set(Math.cos(g) * hr, 0.03 * Math.sin(t * 2 + i), Math.sin(g) * hr); d.rotation.set(0, t * 0.8 + i * TAU / nm, 0); d.scale.setScalar((i % 2 ? 0.15 : 0.21) * (0.85 + k * 0.08)); });
      if (k > 2) { var cm = put(h, cg, M, 0, 0.21, 0.215); cm.scale.setScalar(0.42); cm.rotation.set(-0.3, 0, PI / 2 + 0.1); }
      swarm(b, b.rig, starG(), spark(), 5 + k * 3, function (i, t, d, c) { var u = (t * 0.2 + i * 0.618) % 1, g = i * 2.4 + t * 0.2; d.position.set(Math.cos(g) * 0.68, 0.1 + u * 1.1, Math.sin(g) * 0.68); d.rotation.set(-0.8, 0, t + i); d.scale.setScalar(0.085 * Math.sin(u * PI)); c.setHSL(0.5 + (i % 4) * 0.12, 1, 0.75); }, true);
      halo(b, h, '#b9a6ff', 1.3 + k * 0.2, 0.34, 0, 0.1, -0.15); floor(b, soft(), '#6a4dff', 1.5 + k * 0.22, 0.5, 0, false); floor(b, dial(), '#fff3b0', 1.25 + k * 0.28, 0.9, 0.2, false);
    }
  };
  // shared vertex-coloured material, optionally lit from within
  function vc(glow) {
    var k = 'vc' + (glow || 0);
    if (!mats[k]) {
      mats[k] = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
      if (glow) { // glow follows the vertex colour instead of a flat tint
        mats[k].onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * ' + glow.toFixed(2) + ';'); };
        mats[k].customProgramCacheKey = function () { return k; };
      }
    }
    return mats[k];
  }

  function solidBox(root) {
    var bb = new T.Box3(), q = new T.Box3(); root.updateWorldMatrix(true, true);
    root.traverse(function (o) {
      if (!o.isMesh || o.userData.fx) return;
      if (o.isInstancedMesh) { o.computeBoundingBox(); q.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); q.copy(o.geometry.boundingBox); }
      bb.union(q.applyMatrix4(o.matrixWorld));
    });
    return bb;
  }

  function makePet(id, stage) {
    var g = new T.Group(), inner = grp(g), rig = grp(inner), k = Math.max(0, Math.min(3, Math.round(+stage || 0)));
    var b = { g: g, inner: inner, rig: rig, legs: [], eyes: [], arms: [], wings: [], ticks: [], floors: 0, k: k, float: 0 };
    make[id](b);
    var f = fits[id + k], H = HIGH[k], off = Object.keys(make).indexOf(id) * 0.57;
    if (!f) { var bb = solidBox(rig), hov = b.float ? Math.max(0, bb.min.y) : bb.min.y, sc = H * SIZE[id][k] / (bb.max.y - hov); f = fits[id + k] = [sc, b.float ? 0 : -hov * sc]; }
    rig.scale.setScalar(f[0]); rig.position.y = f[1];
    g.name = id;
    g.userData = { id: id, stage: k, anim: function (t, st) {
      var walk = st === 'walk', happy = st === 'happy', w = t * 11, hop, sq, e, wag;
      if (walk) { hop = b.calm ? (0.5 + 0.5 * Math.sin(t * 5)) * 0.07 * H : Math.abs(Math.sin(w)) * 0.06 * H; sq = b.calm ? 0 : Math.sin(w * 2) * 0.03; }
      else if (happy) { hop = Math.abs(Math.sin(t * 6.5)) * 0.26 * H; sq = 0.1 * Math.abs(Math.sin(t * 6.5)) - 0.05; }
      else { hop = b.float ? (0.5 + 0.5 * Math.sin(t * 1.8 + off)) * b.float * 2 * H : 0; sq = Math.sin(t * 2.6 + off) * 0.018; }
      inner.position.y = hop; inner.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.6);
      inner.rotation.z = walk ? Math.sin(b.calm ? t * 5 : w) * 0.05 : happy ? Math.sin(t * 6.5) * 0.1 : 0;
      b.legs.forEach(function (l) { l[0].rotation.x = walk ? Math.sin(w + l[1]) * 0.7 : happy ? Math.sin(t * 13 + l[1]) * 0.35 : 0; });
      b.arms.forEach(function (a) { a[0].rotation.z = a[1] * (happy ? Math.sin(t * 13) * 0.6 : Math.sin(t * (walk ? 6 : 2.2)) * (walk ? 0.4 : 0.2)); });
      b.wings.forEach(function (a) { a[0].rotation.z = a[1] * (happy ? 0.35 + Math.sin(t * 15) * 0.6 : walk ? 0.3 + Math.sin(t * 9) * 0.4 : 0.26 + Math.sin(t * 2.4) * 0.14); });
      b.head.rotation.set(walk ? Math.sin(w * 2) * 0.04 : happy ? -0.12 : Math.sin(t * 1.3 + off) * 0.04, walk || happy ? 0 : Math.sin(t * 0.7 + off) * (b.wide || 0.13), happy ? Math.sin(t * 13) * 0.08 : 0);
      wag = happy ? Math.sin(t * 12) * 0.35 : walk ? Math.sin(w) * 0.2 : Math.sin(t * 2.2 + off) * 0.12;
      if (b.softTail) b.tail.rotation.x = wag * 0.6; else b.tail.rotation.y = wag;
      e = happy ? 0.45 : (t + off) % 3.4 < 0.13 ? 0.12 : 1; b.eyes.forEach(function (y) { y.scale.y = e; });
      b.ticks.forEach(function (f) { f(t, st); });
    } };
    g.userData.anim(0.6, 'idle');
    return g;
  }

  P.list.push(
    { id: 'aurorastag', name: 'Aurorastag', blurb: 'Wears the northern lights like a scarf.', color: '#37e0c0' },
    { id: 'crystalcub', name: 'Crystalcub', blurb: 'Hugs are pointy, but worth every sparkle.', color: '#c46bff' },
    { id: 'starwhale', name: 'Starwhale', blurb: 'Swims the night with a galaxy on its back.', color: '#5a6bff' },
    { id: 'sunwing', name: 'Sunwing', blurb: 'Morning follows wherever it flies.', color: '#ffb020' },
    { id: 'moonwyrm', name: 'Moonwyrm', blurb: 'Counts its moons before it goes to sleep.', color: '#c9b8ff' }
  );
  var old = P.make;
  P.make = function (id, stage) { return Object.prototype.hasOwnProperty.call(make, id) ? makePet(id, stage) : old.call(P, id, stage); };
})();
