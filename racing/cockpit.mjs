// The car around him: nose, front wheels that turn with his hands, the halo, his wheel and gloves' rest. Drawn by our own small program, last, in front of the world.
// Metres, seen from his seat: x to his right, y up, z ahead, 0 at the middle of the car on the ground. Light is Horizon's one sun.
const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;
uniform mat3 uB,uCam,uPart;uniform vec3 uAt,uEye,uMove;uniform vec2 uF;out vec3 vN,vW,vL;out vec4 vC;
void main(){vec3 l=uPart*aP+uMove;vec3 w=uB*l+uAt,q=(w-uEye)*uCam;vN=uB*(uPart*aN);vW=w-uEye;vL=l;vC=aC;gl_Position=vec4(q.x*uF.x,q.y*uF.y,(q.z*1.0005-.06),q.z);}`;
const FS = `#version 300 es
precision highp float;in vec3 vN,vW,vL;in vec4 vC;uniform vec3 uS,uSun,uSky;uniform float uBlur;out vec4 o;
void main(){vec3 N=normalize(vN),V=-normalize(vW);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float nl=max(dot(N,uS),0.),up=.5+.5*N.y,g=vC.a,F=.04+.96*pow(1.-max(dot(N,V),0.),5.);
 vec3 c=vC.rgb*vC.rgb,sky=mix(uSky*.35,uSky*1.25,smoothstep(-.15,.5,R.y));vec3 L=c*(uSun*nl+uSky*(.35+.65*up));L+=mix(F,1.,g*.45)*g*(sky+uSun*pow(max(dot(R,uS),0.),mix(12.,260.,g))*3.)*mix(vec3(1.),vC.rgb,step(.95,g));
 o=vec4(pow(1.-exp(-L*1.05),vec3(1./1.6)),1.);}`;
let P = null, parts = null;
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
/** A smooth skin over a grid of points: every edge is a curve. */
function skin(nu, nv, at, colour, out) {
  const p = [], base = out.v.length / 10; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(at(i / nu, j / nv));
  const g = (i, j) => p[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const wrapU = Math.hypot(...g(0, j).map((x, k) => x - g(nu, j)[k])) < 1e-6, a = wrapU && i === nu ? g(1, j) : g(i + 1, j), b = wrapU && i === 0 ? g(nu - 1, j) : g(i - 1, j), c = g(i, j + 1), d = g(i, j - 1), u = a.map((x, k) => x - b[k]), w = c.map((x, k) => x - d[k]);
    const m = unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); out.v.push(...g(i, j), ...m, ...(typeof colour === 'function' ? colour(i / nu, j / nv) : colour)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; out.i.push(a, b, a + 1, a + 1, b, b + 1); }
}
const TAU = Math.PI * 2, round = (x, e) => Math.sign(x) * Math.abs(x) ** e, mix = (a, b, t) => a + (b - a) * t;
const tube = (path, r, colour, out, nu = 12, nv = 30) => skin(nu, nv, (u, v) => { const a = path(Math.max(0, v - 0.01)), b = path(Math.min(1, v + 0.01)), c = path(v), t = unit(b.map((x, k) => x - a[k])), n1 = unit([t[1], -t[0], 0].every(x => Math.abs(x) < 1e-3) ? [1, 0, 0] : [t[1], -t[0], 0]), n2 = [t[1] * n1[2] - t[2] * n1[1], t[2] * n1[0] - t[0] * n1[2], t[0] * n1[1] - t[1] * n1[0]], q = u * TAU, rr = typeof r === 'function' ? r(v) : r; return c.map((x, k) => x + rr * (Math.cos(q) * n1[k] + Math.sin(q) * n2[k])); }, colour, out);
const along = (pts, t) => { const q = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), f = q - i, s = f * f * (3 - 2 * f); return pts[i].map((x, k) => mix(x, pts[i + 1][k], s)); };
const INK = [0.17, 0.11, 0.30, 0.7], GOLD = [0.86, 0.68, 0.38, 1], CARBON = [0.10, 0.10, 0.12, 0.35], RUBBER = [0.15, 0.15, 0.16, 0.06], PEARL = [0.86, 0.83, 0.78, 0.6];
function build(gl) {
  const make = fill => { const out = { v: [], i: [] }; fill(out); const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([k, n, o]) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 40, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(out.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: out.i.length }; };
  // sections of the body: ahead, half width, bottom, top
  const S = [[3.05, 0.05, 0.20, 0.27], [2.8, 0.12, 0.17, 0.33], [2.2, 0.17, 0.15, 0.43], [1.5, 0.23, 0.13, 0.52], [0.9, 0.30, 0.11, 0.58], [0.45, 0.36, 0.10, 0.61]], B = [[-0.75, 0.40, 0.08, 0.72], [-0.95, 0.34, 0.08, 1.00], [-1.5, 0.30, 0.08, 0.90], [-2.3, 0.17, 0.12, 0.62], [-2.75, 0.08, 0.18, 0.42]];
  const hull = (rows, out, paint) => skin(36, 40, (u, v) => { const [z, w, lo, hi] = along(rows, v), q = u * TAU, x = round(Math.cos(q), 0.62), y = round(Math.sin(q), 0.62); return [w * x, (lo + hi) / 2 + (hi - lo) / 2 * y, z]; }, paint, out);
  const band = (u, v) => { const top = Math.abs(u - 0.25); return top < 0.03 ? GOLD : top < 0.045 ? PEARL : INK; };
  const shell = make(out => {
    hull(S, out, band); hull(B, out, band);
    for (const s of [-1, 1]) {
      skin(28, 24, (u, v) => { const z = mix(0.75, -1.9, v), w = 0.34 * Math.sin(Math.PI * Math.min(1, 0.18 + v * 0.95)) ** 0.6, q = u * TAU; return [s * (0.40 + w * (0.5 + 0.5 * round(Math.cos(q), 0.7))), 0.32 + mix(0.24, 0.12, v) * round(Math.sin(q), 0.7), z]; }, INK, out);
      tube(t => [s * 0.37, 0.60 + 0.03 * Math.sin(Math.PI * t), mix(0.5, -0.8, t)], 0.035, CARBON, out);                                          // the cockpit's edge
      tube(t => [s * mix(0.42, 0.66, t), 0.66 + 0.10 * Math.sin(t * 1.4), 0.62], 0.009, CARBON, out, 8, 10);                                       // mirror stalk
      skin(20, 10, (u, v) => { const q = u * TAU, d = Math.sin(Math.PI * Math.max(0.02, v)) ** 0.35; return [s * 0.74 + 0.108 * d * round(Math.cos(q), 0.6), 0.765 + 0.041 * d * round(Math.sin(q), 0.6), mix(0.64, 0.58, v)]; }, INK, out);
      skin(16, 2, (u, v) => { const q = u * TAU; return [s * 0.74 + 0.100 * v * round(Math.cos(q), 0.6), 0.765 + 0.034 * v * round(Math.sin(q), 0.6), 0.577]; }, [0.42, 0.46, 0.52, 0.9], out);
      for (const [y0, z0] of [[0.42, 1.9], [0.42, 1.35], [0.22, 1.95], [0.22, 1.3]]) tube(t => [s * mix(0.2, 0.68, t), mix(y0, y0 - 0.02, t), mix(z0, 1.62, t)], 0.012, CARBON, out, 8, 6);   // the arms that hold the wheels
      for (const [y0, z0] of [[0.40, -1.5], [0.40, -2.1], [0.2, -1.45], [0.2, -2.1]]) tube(t => [s * mix(0.16, 0.66, t), y0, mix(z0, -1.78, t)], 0.014, CARBON, out, 8, 6);
      skin(8, 10, (u, v) => [s * (0.93 + 0.012 * Math.sin(v * 3)), mix(0.06, 0.30, u), mix(2.42, 2.98, v)], INK, out);                                 // ends of the front wing
    }
    for (let k = 0; k < 3; k++) skin(48, 8, (u, v) => { const x = mix(-0.93, 0.93, u), a = Math.abs(x); return [x, 0.085 + 0.05 * k + 0.05 * v * (k + 1) * 0.6 + 0.06 * Math.exp(-((a - 0.1) ** 2) / 0.02), 2.95 - 0.15 * k - 0.15 * v - 0.10 * a * a]; }, k ? INK : GOLD, out);
    // the rear wing: two curved blades with real thickness, between two end plates
    for (let k = 0; k < 2; k++) skin(28, 24, (u, v) => { const q = u * TAU, c = 0.5 - 0.5 * Math.cos(q), t = 0.022 * Math.sin(q) * (1.2 - c), x = mix(-0.5, 0.5, v); return [x, 0.72 + 0.13 * k + (0.10 + 0.06 * k) * c * c + 0.02 * c + t, -2.22 - 0.24 * k - 0.27 * c]; }, k ? GOLD : INK, out);
    for (const s of [-1, 1]) skin(28, 10, (u, v) => { const q = u * TAU; return [s * (0.50 + 0.012 * Math.sin(q)), mix(0.44, 1.02, v), -2.44 + mix(0.20, 0.29, v) * round(Math.cos(q), 0.5)]; }, INK, out);
    tube(t => [0, mix(0.46, 0.76, t), mix(-2.15, -2.33, t)], 0.02, CARBON, out, 10, 8);
    // the halo: one hoop over his head, one blade ahead of him
    tube(t => { const q = mix(0, Math.PI, t), s = Math.sin(q); return [0.36 * Math.cos(q), 0.80 + 0.27 * s, -0.75 + 1.20 * s ** 0.8]; }, 0.021, CARBON, out, 14, 60);
    tube(t => [0, mix(0.60, 1.065, t), mix(0.70, 0.45, t)], t => 0.011 + 0.006 * t, CARBON, out, 12, 12);
  });
  const wheel = make(out => {                                    // turned about x, 0.36 m in radius
    const W = 0.155, prof = [[-W, 0.20], [-W, 0.29], [-W * 0.96, 0.335], [-W * 0.75, 0.357], [0, 0.36], [W * 0.75, 0.357], [W * 0.96, 0.335], [W, 0.29], [W, 0.20]];
    skin(56, 32, (u, v) => { const [x, r] = along(prof, v), q = u * TAU; return [x, r * Math.cos(q), r * Math.sin(q)]; }, (u, v) => Math.abs(v - 0.17) < 0.022 || Math.abs(v - 0.83) < 0.022 ? GOLD : RUBBER, out);
    for (const s of [-1, 1]) skin(56, 6, (u, v) => { const r = 0.225 * v, q = u * TAU; return [s * (W - 0.03 + 0.03 * (1 - v)), r * Math.cos(q), r * Math.sin(q)]; }, (u, v) => (Math.floor(u * 10) % 2 && v > 0.2 ? CARBON : INK), out);
  });
  const rim = make(out => {                                      // what he holds: no screen, nothing to read
    tube(t => { const q = t * TAU; return [0.145 * round(Math.cos(q), 0.72), 0.085 * round(Math.sin(q), 0.62), 0]; }, t => 0.0155 + 0.004 * Math.abs(Math.cos(t * TAU)), CARBON, out, 12, 64);
    skin(20, 6, (u, v) => { const q = u * TAU, d = v; return [0.075 * d * round(Math.cos(q), 0.6), 0.05 * d * round(Math.sin(q), 0.6), 0.004 + 0.012 * (1 - d * d)]; }, INK, out);
    for (const s of [-1, 1]) tube(t => [s * mix(0.06, 0.137, t), 0.012 * Math.sin(Math.PI * t), 0], 0.011, GOLD, out, 10, 8);
    for (const s of [-1, 1]) { skin(18, 14, (u, v) => { const q = u * TAU, p = v * Math.PI; return [s * 0.145 + 0.030 * Math.sin(p) * Math.cos(q), 0.002 + 0.047 * Math.cos(p), -0.006 + 0.030 * Math.sin(p) * Math.sin(q)]; }, [0.62, 0.52, 0.40, 0.12], out);
      tube(t => [s * mix(0.150, 0.27, t), mix(-0.02, -0.20, t), mix(-0.02, -0.34, t)], t => 0.030 + 0.016 * t, INK.map((x, k) => k < 3 ? x * 1.1 : 0.15), out, 14, 16); }
  });
  parts = { shell, wheel, rim };
}
function program(gl) {
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); P.u = {}; for (const k of ['uB', 'uCam', 'uPart', 'uAt', 'uEye', 'uMove', 'uF', 'uS', 'uSun', 'uSky']) P.u[k] = gl.getUniformLocation(P, k);
}
// His two mirrors. Each is a curved glass; the eye that draws it stands at the glass and looks where the glass sends his gaze. The world is worked out once and seen again from there.
const GV = `#version 300 es
layout(location=0) in vec3 aP;uniform mat3 uB,uCam;uniform vec3 uAt,uEye;uniform vec2 uF;out vec3 vL;
void main(){vL=aP;vec3 q=(uB*aP+uAt-uEye)*uCam;gl_Position=vec4(q.x*uF.x,q.y*uF.y,(q.z*1.0005-.06),q.z);}`;
const GF = `#version 300 es
precision highp float;in vec3 vL;uniform vec3 uMe,uMid,uN,uR,uU,uFw;uniform vec2 uT;uniform sampler2D uW;out vec4 o;
void main(){vec3 d=vL-uMid;d.z=0.;vec3 N=normalize(uN+d/float(${0.6})),V=normalize(vL-uMe),R=reflect(V,N);float z=dot(R,uFw);
 vec2 q=vec2(dot(R,uR),dot(R,uU))/max(z,.05)/uT;o=vec4(texture(uW,q*.5+.5).rgb*vec3(.86,.88,.9),1.);}`;
const GLASS = s => [s * 0.74, 0.765, 0.5755], HIS = [0, 0.86, -0.25], WW = 384, WH = 120, TANV = 0.155;
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
let wings = null;
function makeWings(gl) {
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, GV)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, GF)); gl.linkProgram(p); const u = {}; for (const k of ['uB', 'uCam', 'uAt', 'uEye', 'uF', 'uMe', 'uMid', 'uN', 'uR', 'uU', 'uFw', 'uT', 'uW']) u[k] = gl.getUniformLocation(p, k);
  const active = gl.getParameter(gl.ACTIVE_TEXTURE); gl.activeTexture(gl.TEXTURE7);
  const one = s => {
    const mid = GLASS(s), away = unit([s * 0.10, -0.035, -1]), him = unit(HIS.map((x, k) => x - mid[k])), n = unit(away.map((x, k) => x + him[k])), r = unit(cross3(away, [0, 1, 0]).map(x => -x)), up = [away[1] * r[2] - away[2] * r[1], away[2] * r[0] - away[0] * r[2], away[0] * r[1] - away[1] * r[0]];
    const tex = gl.createTexture(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, WW, WH); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const was = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, WW, WH); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, was);
    const v = [], N = 40; v.push(...mid); for (let i = 0; i <= N; i++) { const q = i / N * TAU; v.push(mid[0] + 0.100 * round(Math.cos(q), 0.6), mid[1] + 0.034 * round(Math.sin(q), 0.6), mid[2]); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    return { mid, n, r, u: up, f: away, tex, fb, vao, count: N + 2, seen: false };
  };
  wings = { p, u, all: [one(1), one(-1)] }; gl.activeTexture(active);
}
/** The view for one mirror: where its eye stands, which way it looks, and how to add the car to it. */
export function wingView(gl, k, { body, steer, spin }) {
  if (!wings) makeWings(gl); const w = wings.all[k], out = v => body.r.map((_, i) => body.r[i] * v[0] + body.u[i] * v[1] + body.f[i] * v[2]), eye = out(w.mid).map((x, i) => x + body.at[i]), cam = { eye, r: out(w.r), u: out(w.u), f: out(w.f) };
  return { ...cam, w: WW, h: WH, vf: 2 * Math.atan(TANV), fb: w.fb, car: light => { paint(gl, light, { cam, body, steer, spin, inMirror: true }); const a = gl.getParameter(gl.ACTIVE_TEXTURE); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(a); w.seen = true; } };
}
function glass(gl, F, cam, body) {
  const { p, u, all } = wings, d = cam.eye.map((x, i) => x - body.at[i]); gl.useProgram(p); gl.uniform2f(u.uF, ...F); gl.uniformMatrix3fv(u.uB, false, [...body.r, ...body.u, ...body.f]); gl.uniformMatrix3fv(u.uCam, false, [...cam.r, ...cam.u, ...cam.f]); gl.uniform3fv(u.uAt, body.at); gl.uniform3fv(u.uEye, cam.eye);
  gl.uniform3f(u.uMe, dot3(d, body.r), dot3(d, body.u), dot3(d, body.f)); gl.uniform2f(u.uT, TANV * WW / WH, TANV); gl.uniform1i(u.uW, 7); const active = gl.getParameter(gl.ACTIVE_TEXTURE); gl.activeTexture(gl.TEXTURE7);
  for (const w of all) if (w.seen) { gl.bindTexture(gl.TEXTURE_2D, w.tex); gl.uniform3fv(u.uMid, w.mid); gl.uniform3fv(u.uN, w.n); gl.uniform3fv(u.uR, w.r); gl.uniform3fv(u.uU, w.u); gl.uniform3fv(u.uFw, w.f); gl.bindVertexArray(w.vao); gl.drawArrays(gl.TRIANGLE_FAN, 0, w.count); }
  gl.activeTexture(active);
}
const EYE3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function paint(gl, { W, H, vf, sun, sunlight, sky, exposure }, { cam, body, chase, steer, spin, inMirror }) {
  if (!P) { program(gl); build(gl); }
  gl.useProgram(P); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); const cull = gl.isEnabled(gl.CULL_FACE); gl.disable(gl.CULL_FACE);
  const f = 1 / Math.tan(vf / 2), k = exposure; gl.uniform2f(P.u.uF, f * H / W, f); gl.uniformMatrix3fv(P.u.uB, false, [...body.r, ...body.u, ...body.f]); gl.uniformMatrix3fv(P.u.uCam, false, [...cam.r, ...cam.u, ...cam.f]);
  gl.uniform3fv(P.u.uAt, body.at); gl.uniform3fv(P.u.uEye, cam.eye); gl.uniform3fv(P.u.uS, sun); gl.uniform3fv(P.u.uSun, sunlight.map(x => Math.min(6, 20 * x * k / Math.PI * (sun[1] > -0.02 ? 1 : 0)))); gl.uniform3fv(P.u.uSky, sky.map(x => Math.min(3, x * k * 1.3)));
  const draw = (p, m, at) => { gl.uniformMatrix3fv(P.u.uPart, false, m); gl.uniform3fv(P.u.uMove, at); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, 0); };
  draw(parts.shell, EYE3, [0, 0, 0]);
  const c = Math.cos(spin), s = Math.sin(spin), t = [1, 0, 0, 0, c, -s, 0, s, c], a = steer, ca = Math.cos(a), sa = Math.sin(a), turned = [ca, 0, -sa, sa * -s, c, -s * ca, sa * c, s, c * ca];
  for (const x of [-1, 1]) { draw(parts.wheel, turned, [x * 0.80, 0.36, 1.62]); draw(parts.wheel, t, [x * 0.78, 0.36, -1.78]); }
  const q = -steer * 7, cq = Math.cos(q), sq = Math.sin(q), tip = 0.35, ct = Math.cos(tip), st = Math.sin(tip); draw(parts.rim, [cq, sq * ct, sq * st, -sq, cq * ct, cq * st, 0, -st, ct], [0, 0.625, 0.24]);
  if (wings && !chase && !inMirror) glass(gl, [f * H / W, f], cam, body);
  gl.disable(gl.DEPTH_TEST); if (cull) gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
}
