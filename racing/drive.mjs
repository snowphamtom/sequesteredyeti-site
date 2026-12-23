// The drive: the car, his hands, his eye. Horizon draws the world; this decides where his eye is in it and draws the car around him.
import { TICK, halfTick, workFor } from './engine/tick.js';
import { CAR as BASE, carRate, wheelTorque } from './engine/car.js';
import { grain } from './engine/road.js';
import { paint, wingView } from './cockpit.mjs';

const CAR = { ...BASE, ...(window.ROAD_CAR || {}) };
const T = window.ROADWAY, n = T.xzh.length / 3, E = T.every, LAP = n * E, HALF = 5.0, EYE = 0.86, G = 9.81;
const wrap = s => ((s % LAP) + LAP) % LAP, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// The middle of the road at s metres, as one smooth curve through its places. No corner anywhere.
function road(s) {
  const q = wrap(s) / E, i = Math.floor(q), f = q - i, r = [0, 0, 0, 0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const a = T.xzh[3 * ((i - 1 + n) % n) + k], b = T.xzh[3 * (i % n) + k], c = T.xzh[3 * ((i + 1) % n) + k], d = T.xzh[3 * ((i + 2) % n) + k], m = (c - a) / 2, o = (d - b) / 2;
    r[k] = b + f * (m + f * (3 * (c - b) - 2 * m - o + f * (2 * (b - c) + m + o)));
    r[k + 3] = (m + f * (2 * (3 * (c - b) - 2 * m - o) + 3 * f * (2 * (b - c) + m + o))) / E;
  }
  return r;                                                   // x, z, height, and how each changes per metre
}
const heading = s => { const r = road(s); return Math.atan2(r[4], r[3]); }, turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const bend = Float64Array.from({ length: n }, (_, i) => turnTo(heading(i * E + 8), heading(i * E - 8)) / 16);
const curve = s => { const q = wrap(s) / E, i = Math.floor(q), f = q - i; return bend[i % n] * (1 - f) + bend[(i + 1) % n] * f; };

// How fast the road allows, worked out once from the car's own grip, wings, brakes and power.
const top = new Float64Array(n), CARE = 0.74, loadAt = v => CAR.mass * G + 0.6 * CAR.downforce * v * v, grip = v => CARE * (CAR.grip - CAR.gripLoss * loadAt(v) / 4) * loadAt(v);
for (let i = 0; i < n; i++) { let v = 60; for (let k = 0; k < 60; k++) v = 0.6 * v + 0.4 * Math.min(95, Math.sqrt(grip(v) / CAR.mass / Math.max(Math.abs(bend[i]), 1e-5))); top[i] = v; }
for (let lap = 0; lap < 2; lap++) {
  for (let i = n - 1; i >= 0; i--) { const v = top[(i + 1) % n], left = Math.sqrt(Math.max(0, grip(v) ** 2 - (CAR.mass * v * v * bend[i]) ** 2)); top[i] = Math.min(top[i], Math.sqrt(v * v + 1.3 * left / CAR.mass * E)); }
  for (let i = 0; i < n; i++) { const v = top[(i - 1 + n) % n], pull = Math.min(CAR.power / v, 0.55 * grip(v)) - 0.6 * CAR.drag * v * v; top[i] = Math.min(top[i], Math.sqrt(Math.max(1, v * v + 2 * pull / CAR.mass * E))); }
}
const allowed = s => { const q = wrap(s) / E, i = Math.floor(q), f = q - i; return top[i % n] * (1 - f) + top[(i + 1) % n] * f; };

const input = { steer: 0, push: 0 }, rate = carRate(input, CAR), work = workFor(6), car = new Float64Array(6);
const S = { s: 0, side: 0, high: 0, slope: 0, spin: 0, lean: 0, dive: 0, bump: 0, hand: 0, laps: 0, last: 0, hit: 0, time: 0 };
function place(s, v = 45) { const r = road(s); car.set([r[0], r[1], heading(s), v, 0, 0]); S.s = wrap(s); S.side = 0; S.high = r[2]; }
place(Number(new URLSearchParams(location.search).get('at')) || 60);

// ---- his hands: wheel or pad, keys, or a thumb. With none of them the car drives itself.
const keys = new Set(), touch = { on: false, x0: 0, x: 0 }; let handsOn = -1e9;
const WHEEL = { arrowleft: 1, a: 1, arrowright: 1, d: 1, arrowup: 1, w: 1, arrowdown: 1, s: 1 };
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.target.closest?.('input,textarea')) return; if (WHEEL[k]) { keys.add(k); handsOn = performance.now(); e.preventDefault(); e.stopPropagation(); } else if (k === 'c') chase = !chase; else if (k === 'r') place(S.s, 20); }, true);
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()), true); addEventListener('blur', () => keys.clear());
const pane = document.getElementById('gl');
pane.addEventListener('pointerdown', e => { touch.on = true; touch.x0 = touch.x = e.clientX; }); addEventListener('pointermove', e => { if (touch.on) { touch.x = e.clientX; if (Math.abs(touch.x - touch.x0) > 12) handsOn = performance.now(); } }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { touch.on = false; });
let rest = null;
function hands(dt) {
  const has = (...k) => k.some(x => keys.has(x)), pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected);
  let want = 0, go = 0, stop = 0;
  if (pad) {                                                 // the pedals of a wheel rest at 1 or -1, so remember where they started
    rest ??= [...pad.axes]; const stick = Math.abs(pad.axes[0]) > 0.02 ? pad.axes[0] : 0, pedal = i => i < pad.axes.length && Math.abs(rest[i]) > 0.9 ? Math.abs(pad.axes[i] - rest[i]) / 2 : 0;
    want = stick; go = Math.max(pad.buttons[7]?.value || 0, pedal(2)); stop = Math.max(pad.buttons[6]?.value || 0, pedal(3), pedal(5)); if (Math.abs(stick) > 0.04 || go > 0.05 || stop > 0.05) handsOn = performance.now();
  }
  if (keys.size) { want = (has('arrowright', 'd') ? 1 : 0) - (has('arrowleft', 'a') ? 1 : 0); go = has('arrowup', 'w') ? 1 : 0; stop = has('arrowdown', 's') ? 1 : 0; }
  else if (touch.on && Math.abs(touch.x - touch.x0) > 12) { want = clamp((touch.x - touch.x0) / Math.min(innerWidth, 500) * 2.2, -1, 1); go = 0.75; }
  if (performance.now() - handsOn > 4000) return null;
  const soft = pad && !keys.size && !touch.on ? 1 : 1 - Math.exp(-dt / 0.11); S.hand += (want - S.hand) * soft; return { turn: S.hand, go, stop };
}
const forceLimit = v => (CAR.grip * loadAt(v)) * 0.85;
function decide(dt) {
  const v = Math.max(car[3], 3), h = hands(dt), k0 = curve(S.s + 0.06 * v), limit = 0.34 / (1 + (v / 32) ** 2) + Math.min(0.09, 0.05 + 0.0002 * v);
  if (h) { input.steer = clamp(h.turn, -1, 1) * limit; input.push = h.stop > 0.02 ? -h.stop * forceLimit(v) * 0.9 : h.go * Math.min(CAR.power / v, 0.5 * forceLimit(v)); if (car[3] < 2 && input.push < 0) input.push = 0; return; }
  // no hands: look down the road, aim for it, ease on and off
  const off = turnTo(heading(S.s + 0.05 * v), car[2] + Math.atan2(car[4], v)), want = v * k0 + 2.6 * off - 1.2 * S.side / v;
  const steer = CAR.wheelbase * want / v + 0.15 * (want - car[5]); input.steer += (clamp(steer, -0.4, 0.4) - input.steer) * Math.min(1, dt / 0.03);
  const aim = Math.min(allowed(S.s + 0.10 * v), allowed(S.s + 0.02 * v)), ask = CAR.mass * (aim - v) * 3.2 + 0.6 * CAR.drag * v * v; input.push = clamp(ask, -forceLimit(v) * 0.9, Math.min(CAR.power / v, 0.5 * forceLimit(v)));
}
function follow() {                                            // where along the road he is, found from where he was
  for (let k = 0; k < 3; k++) { const r = road(S.s); S.s = wrap(S.s + ((car[0] - r[0]) * r[3] + (car[1] - r[1]) * r[4]) / (r[3] ** 2 + r[4] ** 2)); }
  const r = road(S.s), l = Math.hypot(r[3], r[4]), a = [-r[4] / l, r[3] / l]; S.side = (car[0] - r[0]) * a[0] + (car[1] - r[1]) * a[1]; S.slope = r[5]; S.high = r[2];
  if (Math.abs(S.side) > HALF) {                              // the parapet: it takes the sideways speed and a little of the rest
    const over = S.side - Math.sign(S.side) * HALF, along = Math.atan2(r[4], r[3]); car[0] -= a[0] * over; car[1] -= a[1] * over; S.side = Math.sign(S.side) * HALF;
    const t = turnTo(car[2], along), vs = car[3] * Math.sin(t) + car[4] * Math.cos(t), vf = car[3] * Math.cos(t) - car[4] * Math.sin(t);
    if (vs * S.side > 0) { S.hit = Math.min(1, Math.abs(vs) / 6); car[2] = along + 0.6 * t; car[3] = Math.max(0, vf * (1 - Math.min(0.3, Math.abs(vs) * 0.015))); car[4] = -0.15 * vs; car[5] *= 0.3; }
  }
}
let carry = 0; const bumps = [0, 0, 0];
export function step(dt) {
  dt = Math.min(dt, 0.1); decide(dt); carry += dt; const was = S.s, v0 = car[3], pushed = input.push; let ticks = 0;
  while (carry >= TICK) { input.push = pushed - CAR.mass * G * S.slope; halfTick(car, rate, work); if (car[3] < 0) car[3] = 0; carry -= TICK; if (++ticks % 8 === 0) follow(); }
  input.push = pushed; follow(); if (!car.every(Number.isFinite)) place(S.s, 20);
  if (was > LAP - 200 && S.s < 200) { S.laps++; S.last = S.time; S.time = 0; } S.time += dt; S.spin += car[3] / 0.36 * dt; S.hit *= Math.exp(-dt * 5);
  const ax = dt ? (car[3] - v0) / dt : 0, ay = car[3] * car[5]; S.lean += (clamp(-ay * 0.0007, -0.03, 0.03) - S.lean) * Math.min(1, dt * 9); S.dive += (clamp(ax * 0.0006, -0.022, 0.012) - S.dive) * Math.min(1, dt * 9);
  grain(car[0], car[1], bumps); S.bump += (bumps[0] * 1.6 - S.bump) * Math.min(1, dt * 40);
}

// ---- his eye. It looks where he is going, a little into the bend, the way drivers do.
let chase = new URLSearchParams(location.search).get('view') === 'chase', look = 0; const cam = { eye: [0, 0, 0], yaw: 0, pitch: 0, r: [], u: [], f: [] };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
export const body = { at: [0, 0, 0], f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0] };
function frame(dt) {
  step(dt); const h = car[2], v = car[3], ahead = turnTo(heading(S.s + 0.55 * v + 6), h); look += (clamp(0.38 * ahead, -0.3, 0.3) - look) * Math.min(1, dt * 4);
  const tip = Math.atan(S.slope) + S.dive, f = [Math.cos(h) * Math.cos(tip), Math.sin(tip), Math.sin(h) * Math.cos(tip)], flat = unit(cross(f, [0, 1, 0])), up = cross(flat, f), c = Math.cos(S.lean), s = Math.sin(S.lean);
  body.f = f; body.r = flat.map((x, i) => x * c + up[i] * s); body.u = up.map((x, i) => x * c - flat[i] * s); body.at = [car[0], S.high + 0.02 + S.bump, car[1]];
  const at = (x, y, z) => body.at.map((o, i) => o + body.r[i] * x + body.u[i] * y + body.f[i] * z), sway = S.hit * 0.03 * Math.sin(S.time * 60);
  // body.r is the car's right as he sees it. The engine counts turns the other way round, which the mirror proof allows.
  if (chase) { cam.eye = at(0, 2.1, -6.6); const F = unit(f.map((x, i) => x - 0.12 * (i === 1))); cam.f = F; cam.r = unit(cross(F, [0, 1, 0])); cam.u = cross(cam.r, F); }
  else { cam.eye = at(0, EYE + sway, -0.25); const c1 = Math.cos(look), s1 = Math.sin(look), F = unit(body.f.map((x, i) => x * c1 + body.r[i] * s1 - body.u[i] * 0.035)); cam.f = F; cam.r = unit(cross(F, body.u)); cam.u = cross(cam.r, F); }
  cam.yaw = Math.atan2(-cam.f[0], cam.f[2]); cam.pitch = Math.asin(clamp(cam.f[1], -1, 1)); return cam;
}
window.__race = frame;
window.__raceWing = (gl, k) => chase ? null : wingView(gl, k, { body, steer: input.steer, spin: S.spin });
window.__raceDraw = (gl, view) => paint(gl, view, { cam, body, chase, steer: input.steer, spin: S.spin, speed: car[3] });
window.__drive = { car, S, input, step, place, road, curve, allowed, torque: () => wheelTorque(car, input.steer, CAR), LAP, get chase() { return chase; }, set chase(v) { chase = v; }, self: () => performance.now() - handsOn > 4000 };
