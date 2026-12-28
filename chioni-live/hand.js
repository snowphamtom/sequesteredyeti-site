const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];
const TIPS = [4, 8, 12, 16, 20];
const MARBLE = 0.000127;
const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

const btn = document.createElement("button");
btn.type = "button";
btn.textContent = "Allow";
btn.style.cssText = "position:fixed;z-index:6;left:16px;bottom:16px;background:#0c3d2e;color:#b8ffe0;border:1px solid #e8c87e;border-radius:999px;padding:8px 14px;font:13px Georgia,serif;letter-spacing:.08em;cursor:pointer";
document.body.appendChild(btn);

const paint = document.createElement("canvas");
paint.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:4;pointer-events:none";
document.body.appendChild(paint);
const ctx = paint.getContext("2d");

const video = document.createElement("video");
video.playsInline = true;
video.muted = true;
video.autoplay = true;
video.setAttribute("aria-hidden", "true");
video.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-10px;top:-10px";

let landmarker = null;
let prev = null;
let smooth = null;
let openState = false;
let lastStamp = -1;

function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  paint.width = Math.floor(innerWidth * dpr);
  paint.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", fit);
fit();

function follow(lm) {
  if (!smooth || smooth.length !== lm.length) {
    smooth = lm.map((p) => ({ x: p.x, y: p.y }));
    return smooth;
  }
  for (let i = 0; i < lm.length; i++) {
    smooth[i].x += (lm[i].x - smooth[i].x) * 0.45;
    smooth[i].y += (lm[i].y - smooth[i].y) * 0.45;
  }
  return smooth;
}

function openness(lm) {
  const w = lm[0];
  let s = 0;
  for (const i of TIPS) s += Math.hypot(lm[i].x - w.x, lm[i].y - w.y);
  return Math.min(1, Math.max(0, (s / TIPS.length - 0.12) / 0.22));
}

function span(lm, a, b) {
  return Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
}

function stone(lm) {
  const r = span(lm, 0, 9) || 1e-6;
  const kern = (a, b) => {
    const dx = (lm[a].x - lm[b].x) / r;
    const dy = (lm[a].y - lm[b].y) / r;
    return Math.exp(-0.5 * (dx * dx + dy * dy));
  };
  const DK = (a, b) => Math.sqrt(Math.max(0, 2 - 2 * kern(a, b)));
  const dOf = (a, b) => span(lm, a, b) / r;
  let num = 0;
  let den = 0;
  const rows = BONES.map(([a, b]) => {
    const d = dOf(a, b);
    const g = DK(a, b);
    num += d * g;
    den += g * g;
    return { a, b, d, g };
  });
  const lambda = den > 0 ? Math.max(0, num / den) : 0;
  const H = rows.map((row) => row.d - lambda * row.g);
  const hold = (a, b) => dOf(a, b) - lambda * DK(a, b);
  let omega = 0;
  for (const f of FINGERS) {
    omega += hold(f[0], f[1]) + hold(f[1], f[2]) + hold(f[2], f[3]) - hold(f[0], f[3]);
  }
  return { H, omega: omega / FINGERS.length };
}

function jadeBone(x0, y0, x1, y1, width, pulse) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 4) return;
  const w = width;
  const s = w * 0.62;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.beginPath();
  ctx.moveTo(0, -w / 2);
  ctx.lineTo(L, -w / 2);
  ctx.arc(L, 0, w / 2, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, w / 2);
  ctx.arc(0, 0, w / 2, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  const body = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  body.addColorStop(0, "rgba(10,36,28,0.72)");
  body.addColorStop(0.42, "rgba(120,210,168,0.78)");
  body.addColorStop(0.5, "rgba(226,255,238,0.92)");
  body.addColorStop(0.58, "rgba(90,180,140,0.8)");
  body.addColorStop(1, "rgba(6,22,18,0.78)");
  ctx.fillStyle = body;
  ctx.shadowColor = "rgba(90,255,190,0.5)";
  ctx.shadowBlur = 8 + 16 * pulse;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(186,240,214,0.42)";
  ctx.lineWidth = 0.7;
  const rows = Math.ceil(L / s) + 2;
  for (let row = -1; row <= rows; row++) {
    for (let col = -2; col <= 2; col++) {
      const ox = (row + (col & 1) * 0.5) * s;
      const oy = col * s * 0.8660254;
      ctx.beginPath();
      ctx.arc(ox, oy, s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(36,78,190,0.9)";
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(1.1, w * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(210,230,255,0.85)";
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(0.4, w * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalCompositeOperation = "lighter";
  const fringe = [
    [1.4, "rgba(255,48,32,0.45)"],
    [0, "rgba(80,255,170,0.18)"],
    [-1.4, "rgba(48,72,255,0.45)"],
  ];
  ctx.lineWidth = 1.1;
  for (const [off, color] of fringe) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -w / 2 + off);
    ctx.lineTo(L, -w / 2 + off);
    ctx.moveTo(0, w / 2 + off);
    ctx.lineTo(L, w / 2 + off);
    ctx.stroke();
  }
  ctx.restore();
}

function boneAspect(a, b) {
  if (a <= 17 && b <= 17 && (a === 0 || b - a > 1)) return 0.22;
  if (TIPS.indexOf(b) >= 0) return 0.16;
  return 0.2;
}

function boneWidth(a, b, L) {
  return Math.max(6, Math.min(28, L * boneAspect(a, b)));
}

function boneHz(a, b, lm) {
  const d = Math.max(span(lm, a, b) / (span(lm, 0, 9) || 1e-6), 0.05);
  return Math.min(24, 13.2 * (boneAspect(a, b) / 0.22) / d);
}

function leftover(x0, y0, x1, y1, h) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 3 || Math.abs(h) <= MARBLE) return;
  const nx = -dy / L;
  const ny = dx / L;
  const midX = (x0 + x1) / 2;
  const midY = (y0 + y1) / 2;
  const len = Math.max(-36, Math.min(36, h * 28));
  ctx.strokeStyle = "rgba(232,236,228,0.9)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(midX + nx * len, midY + ny * len);
  ctx.stroke();
}

function marbleMark(x, y) {
  ctx.fillStyle = "rgba(231,225,214,0.95)";
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function place(lm) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const scale = Math.max(innerWidth / vw, innerHeight / vh);
  const ox = (innerWidth - vw * scale) / 2;
  const oy = (innerHeight - vh * scale) / 2;
  return lm.map((p) => [ox + (1 - p.x) * vw * scale, oy + p.y * vh * scale]);
}

const embers = [];
let bolt = null;
let boltAt = 0;

function jag(x0, y0, x1, y1, sway) {
  const out = [[x0, y0]];
  const n = 7;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const nx = -(y1 - y0);
    const ny = x1 - x0;
    const L = Math.hypot(nx, ny) || 1;
    const j = (Math.random() - 0.5) * sway * Math.sin(Math.PI * t);
    out.push([x + (nx / L) * j, y + (ny / L) * j]);
  }
  out.push([x1, y1]);
  return out;
}

function strokeBolt(points, width, color) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function feedFire(pts, open) {
  const sources = [0, 5, 9, 13, 17, 4, 8, 12];
  const n = 3 + Math.floor(open * 4);
  for (let k = 0; k < n; k++) {
    if (embers.length > 240) embers.shift();
    const [x, y] = pts[sources[(Math.random() * sources.length) | 0]];
    embers.push({
      x: x + (Math.random() - 0.5) * 12,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -1.1 - Math.random() * 2.1,
      life: 1,
      decay: 0.016 + Math.random() * 0.02,
      r: 2.2 + Math.random() * 5 * open,
      hot: Math.random(),
    });
  }
}

function drawFire() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.x += e.vx;
    e.y += e.vy;
    e.vy -= 0.03;
    e.life -= e.decay;
    if (e.life <= 0) {
      embers.splice(i, 1);
      continue;
    }
    const a = e.life * e.life;
    const r = e.r * (0.35 + e.life);
    ctx.fillStyle = e.hot > 0.72 ? `rgba(255,246,220,${a})` : e.hot > 0.38 ? `rgba(255,148,36,${a})` : `rgba(255,54,12,${a * 0.85})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function castBolt(pts) {
  const [wx, wy] = pts[0];
  const [mx, my] = pts[9];
  const dx = mx - wx;
  const dy = my - wy;
  const L = Math.hypot(dx, dy) || 1;
  const reach = Math.min(220, Math.max(90, L * 2.2));
  const main = jag(mx, my, mx + (dx / L) * reach, my + (dy / L) * reach, 28);
  const arcs = [[4, 8], [8, 12], [12, 16], [16, 20], [5, 17]].map(([a, b]) => jag(pts[a][0], pts[a][1], pts[b][0], pts[b][1], 16));
  bolt = { main, arcs };
}

function drawBolt() {
  if (!bolt) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  strokeBolt(bolt.main, 8, "rgba(70,130,255,0.38)");
  strokeBolt(bolt.main, 2.4, "rgba(214,232,255,0.95)");
  strokeBolt(bolt.main, 1, "rgba(255,255,255,0.95)");
  for (const arc of bolt.arcs) {
    strokeBolt(arc, 4.5, "rgba(130,80,255,0.32)");
    strokeBolt(arc, 1.4, "rgba(236,226,255,0.85)");
  }
  ctx.restore();
}

function magic(pts, open) {
  const now = performance.now();
  if (open > 0.42) feedFire(pts, open);
  else if (now - boltAt > 64) {
    boltAt = now;
    castBolt(pts);
  }
  if (open > 0.42) bolt = null;
  else if (embers.length) embers.splice(0, Math.ceil(embers.length * 0.25));
  drawFire();
  if (open <= 0.42) drawBolt();
}

function drawHand(lm, cut) {
  const t = performance.now() * 0.001;
  const pts = place(lm);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  BONES.forEach(([a, b], i) => {
    const [x0, y0] = pts[a];
    const [x1, y1] = pts[b];
    const pulse = 0.72 + 0.28 * Math.sin(t * boneHz(a, b, lm) * Math.PI * 2);
    jadeBone(x0, y0, x1, y1, boneWidth(a, b, Math.hypot(x1 - x0, y1 - y0)), pulse);
    leftover(x0, y0, x1, y1, cut.H[i]);
  });
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const r = i === 0 ? 7 : 3.4;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, "rgba(236,255,244,0.95)");
    g.addColorStop(0.55, "rgba(70,170,130,0.9)");
    g.addColorStop(1, "rgba(8,30,24,0.2)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const [wx, wy] = pts[0];
  const [mx, my] = pts[9];
  const ax = mx - wx;
  const ay = my - wy;
  const al = Math.hypot(ax, ay) || 1;
  marbleMark(wx + (-ay / al) * 28, wy + (ax / al) * 28);
  const spanN = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
  window.__handShadow = { x: pts[9][0], y: pts[9][1], span: Math.hypot(pts[9][0] - pts[0][0], pts[9][1] - pts[0][1]), near: Math.max(0, Math.min(1, (spanN - 0.12) / 0.22)), on: true };
  magic(pts, openness(lm));
}

function drive(lm, cut) {
  const env = window.__handEnv;
  if (!env) return;
  const tip = { x: 1 - lm[8].x, y: lm[8].y };
  const opened = cut.omega < (openState ? -0.35 : -0.55);
  if (opened && prev) {
    const dx = (tip.x - prev.x) * innerWidth;
    const dy = (tip.y - prev.y) * innerHeight;
    if (dx * dx + dy * dy > 16) env.turn(dx, dy);
  }
  prev = tip;
  if (opened) env.reach(openness(lm));
  else env.aim();
  if (opened && !openState) {
    env.release();
    const palm = lm[9];
    env.ripple((0.5 - (1 - palm.x)) * 6, (palm.y - 0.55) * 6);
  }
  openState = opened;
}

function loseHand() {
  prev = null;
  smooth = null;
  openState = false;
  embers.length = 0;
  bolt = null;
  if (window.__handShadow) window.__handShadow.on = false;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
}

async function start() {
  btn.disabled = true;
  btn.textContent = "Opening the camera";
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
  video.srcObject = stream;
  await video.play();
  const { HandLandmarker, FilesetResolver } = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17");
  const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm");
  const options = {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    },
    runningMode: "VIDEO",
    numHands: 1,
  };
  try {
    landmarker = await HandLandmarker.createFromOptions(vision, { ...options, baseOptions: { ...options.baseOptions, delegate: "GPU" } });
  } catch {
    landmarker = await HandLandmarker.createFromOptions(vision, { ...options, baseOptions: { ...options.baseOptions, delegate: "CPU" } });
  }
  btn.remove();
  requestAnimationFrame(tick);
}

function tick(t) {
  if (landmarker && video.readyState >= 2 && t !== lastStamp) {
    lastStamp = t;
    const result = landmarker.detectForVideo(video, t);
    const raw = result.landmarks && result.landmarks[0];
    if (raw) {
      const lm = follow(raw);
      const cut = stone(lm);
      drawHand(lm, cut);
      drive(lm, cut);
    } else {
      loseHand();
    }
  }
  requestAnimationFrame(tick);
}

btn.addEventListener("click", () => {
  start().catch((error) => {
    btn.disabled = false;
    btn.textContent = "Camera blocked";
    console.error(error);
  });
});
