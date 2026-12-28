const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];
const TIPS = [4, 8, 12, 16, 20];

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

function jadeBone(x0, y0, x1, y1, width, pulse) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 4) return;
  const w = width;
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
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = Math.max(4, w * 0.45);
  ctx.shadowOffsetY = w * 0.28;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.save();
  ctx.clip();
  const sheen = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  sheen.addColorStop(0, "rgba(0,0,0,0.28)");
  sheen.addColorStop(0.22, "rgba(0,0,0,0)");
  sheen.addColorStop(0.38, "rgba(255,252,244,0.62)");
  sheen.addColorStop(0.46, "rgba(255,252,244,0.05)");
  sheen.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-w, -w, L + w * 2, w * 2);
  ctx.restore();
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

function blackbody(T) {
  const band = (nm) => {
    const l = nm * 1e-9;
    const x = 0.014388 / (l * T);
    return 1 / (l ** 5 * (Math.exp(Math.min(x, 80)) - 1));
  };
  const r = band(610);
  const g = band(550);
  const b = band(450);
  const m = Math.max(r, g, b);
  return [r / m, g / m, b / m];
}

function softSprite(stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  for (const [t, color] of stops) rg.addColorStop(t, color);
  g.fillStyle = rg;
  g.fillRect(0, 0, 48, 48);
  return c;
}

const FLAME = [1400, 1700, 2000, 2400, 2900].map((T) => {
  const [r, g, b] = blackbody(T).map((v) => Math.round(v * 255));
  return {
    T,
    img: softSprite([
      [0, "rgba(255,255,255,1)"],
      [0.16, `rgba(${r},${g},${b},0.9)`],
      [0.42, `rgba(${r},${g},${b},0.22)`],
      [1, `rgba(${r},${g},${b},0)`],
    ]),
  };
});
const SMOKE = softSprite([
  [0, "rgba(28,28,30,0.45)"],
  [0.45, "rgba(18,18,20,0.16)"],
  [1, "rgba(10,10,12,0)"],
]);

function flameSprite(T) {
  let best = FLAME[0];
  for (const s of FLAME) if (Math.abs(s.T - T) < Math.abs(best.T - T)) best = s;
  return best.img;
}

function channel(x0, y0, x1, y1, sway) {
  const out = [[x0, y0]];
  const n = 16;
  const dx = (x1 - x0) / n;
  const dy = (y1 - y0) / n;
  let px = x0;
  let py = y0;
  for (let i = 1; i < n; i++) {
    const nx = -dy;
    const ny = dx;
    const L = Math.hypot(nx, ny) || 1;
    px += dx + (nx / L) * (Math.random() - 0.5) * sway;
    py += dy + (ny / L) * (Math.random() - 0.5) * sway;
    out.push([px, py]);
  }
  out.push([x1, y1]);
  return out;
}

function feedFire(pts, open) {
  const ids = [0, 5, 9, 13, 17];
  let px = 0;
  let py = 0;
  for (const i of ids) {
    px += pts[i][0];
    py += pts[i][1];
  }
  px /= ids.length;
  py /= ids.length;
  const n = 4 + Math.floor(open * 5);
  for (let k = 0; k < n; k++) {
    if (embers.length > 160) embers.shift();
    embers.push({
      x: px + (Math.random() - 0.5) * 14,
      y: py + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -1.35 - Math.random() * 0.7,
      T: 2600 + Math.random() * 500,
      r: 7 + Math.random() * 6 * open,
    });
  }
}

function drawFire() {
  ctx.save();
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.x += e.vx;
    e.y += e.vy;
    e.vy -= 0.02;
    e.vx += (Math.random() - 0.5) * 0.12;
    e.vx *= 0.98;
    e.T -= 28;
    e.r += 0.12;
    if (e.T < 700) {
      embers.splice(i, 1);
      continue;
    }
    const rad = e.r * (e.T > 1200 ? 1 : 1.6);
    if (e.T < 1100) {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = Math.min(0.35, (1100 - e.T) / 900);
      ctx.drawImage(SMOKE, e.x - rad, e.y - rad, rad * 2, rad * 2);
    } else {
      const hot = Math.min(1, (e.T - 1100) / 1600);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.25 + hot * 0.75;
      const img = flameSprite(e.T);
      ctx.drawImage(img, e.x - rad, e.y - rad, rad * 2, rad * 2);
    }
  }
  ctx.restore();
}

function castBolt(pts) {
  const [wx, wy] = pts[0];
  const [mx, my] = pts[9];
  const dx = mx - wx;
  const dy = my - wy;
  const L = Math.hypot(dx, dy) || 1;
  const reach = Math.min(260, Math.max(110, L * 2.4));
  const x1 = mx + (dx / L) * reach;
  const y1 = my + (dy / L) * reach;
  const main = channel(mx, my, x1, y1, 11);
  const forks = [];
  for (let f = 0; f < 3; f++) {
    const i = 3 + ((Math.random() * (main.length - 6)) | 0);
    const [x, y] = main[i];
    const ang = Math.atan2(y1 - my, x1 - mx) + (Math.random() - 0.5) * 1.4;
    const len = reach * (0.18 + Math.random() * 0.28);
    forks.push(channel(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, 8));
  }
  bolt = { main, forks, born: performance.now() };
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

function boltLevel() {
  if (!bolt) return 0;
  const age = performance.now() - bolt.born;
  if (age < 18) return 1;
  if (age < 140) return Math.exp(-(age - 18) / 42);
  return 0;
}

function drawBolt() {
  const a = boltLevel();
  if (!bolt || a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = a * 0.45;
  strokeBolt(bolt.main, 7, "rgba(186,208,255,0.55)");
  ctx.globalAlpha = a;
  strokeBolt(bolt.main, 1.15, "rgba(255,255,255,1)");
  for (const fork of bolt.forks) {
    ctx.globalAlpha = a * 0.28;
    strokeBolt(fork, 3.2, "rgba(186,208,255,0.4)");
    ctx.globalAlpha = a * 0.7;
    strokeBolt(fork, 0.6, "rgba(255,255,255,0.9)");
  }
  ctx.restore();
}

function fireLevel() {
  const t = performance.now() / 1000;
  return 0.78 + 0.14 * Math.sin(t * 7.6) + 0.08 * Math.sin(t * 18.4);
}

function magic(pts, open) {
  const now = performance.now();
  if (open > 0.42) feedFire(pts, open);
  else if (!bolt || now - bolt.born > 420) {
    if (now - boltAt > 80) {
      boltAt = now;
      castBolt(pts);
    }
  }
  if (open > 0.42) bolt = null;
  else if (embers.length) embers.splice(0, Math.ceil(embers.length * 0.3));
  drawFire();
  if (open <= 0.42) drawBolt();
  return open > 0.42 ? fireLevel() : boltLevel();
}

function drawHand(lm) {
  const pts = place(lm);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  BONES.forEach(([a, b]) => {
    const [x0, y0] = pts[a];
    const [x1, y1] = pts[b];
    jadeBone(x0, y0, x1, y1, boneWidth(a, b, Math.hypot(x1 - x0, y1 - y0)), 0.82);
  });
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const r = i === 0 ? 7 : 3.4;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, "rgba(236,242,236,0.95)");
    g.addColorStop(0.45, "rgba(62,108,86,0.92)");
    g.addColorStop(1, "rgba(8,18,14,0.05)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const spanN = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
  const open = openness(lm);
  window.__handShadow = { x: pts[9][0], y: pts[9][1], span: Math.hypot(pts[9][0] - pts[0][0], pts[9][1] - pts[0][1]), near: Math.max(0, Math.min(1, (spanN - 0.12) / 0.22)), on: true, kind: open > 0.42 ? "fire" : "bolt", flash: magic(pts, open) };
}

function drive(lm) {
  const env = window.__handEnv;
  if (!env) return;
  const tip = { x: 1 - lm[8].x, y: lm[8].y };
  const open = openness(lm);
  const opened = open > (openState ? 0.38 : 0.52);
  if (opened && prev) {
    const dx = (tip.x - prev.x) * innerWidth;
    const dy = (tip.y - prev.y) * innerHeight;
    if (dx * dx + dy * dy > 16) env.turn(dx, dy);
  }
  prev = tip;
  if (opened) env.reach(open);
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
      drawHand(lm);
      drive(lm);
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
