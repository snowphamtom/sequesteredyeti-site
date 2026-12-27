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

function face(x0, y0, x1, y1, pulse) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 3) return;
  const ang = Math.atan2(dy, dx);
  ctx.strokeStyle = `rgba(125,202,168,${0.55 + 0.3 * pulse})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x0, y0, L, ang - Math.PI / 3, ang + Math.PI / 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x1, y1, L, ang + Math.PI - Math.PI / 3, ang + Math.PI + Math.PI / 3);
  ctx.stroke();
  ctx.strokeStyle = `rgba(232,200,126,${0.35 + 0.35 * pulse})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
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

function drawHand(lm, cut) {
  const pulse = 0.72 + 0.28 * Math.sin(performance.now() * 0.001 * 13.2 * Math.PI * 2);
  const pts = place(lm);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.save();
  ctx.shadowColor = "rgba(80,255,190,0.35)";
  ctx.shadowBlur = 12 * pulse;
  BONES.forEach(([a, b], i) => {
    const [x0, y0] = pts[a];
    const [x1, y1] = pts[b];
    face(x0, y0, x1, y1, pulse);
    leftover(x0, y0, x1, y1, cut.H[i]);
  });
  ctx.restore();
  const [wx, wy] = pts[0];
  const [mx, my] = pts[9];
  const ax = mx - wx;
  const ay = my - wy;
  const al = Math.hypot(ax, ay) || 1;
  marbleMark(wx + (-ay / al) * 28, wy + (ax / al) * 28);
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    ctx.fillStyle = i === 8 ? "#e8c87e" : "#d7ffe9";
    ctx.beginPath();
    ctx.arc(x, y, i === 0 ? 5 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drive(lm, cut) {
  const env = window.__handEnv;
  if (!env) return;
  const tip = { x: 1 - lm[8].x, y: lm[8].y };
  if (prev) {
    const dx = (tip.x - prev.x) * innerWidth;
    const dy = (tip.y - prev.y) * innerHeight;
    if (dx * dx + dy * dy > 16) env.turn(dx, dy);
  }
  prev = tip;
  env.reach(openness(lm));
  const opened = cut.omega < (openState ? -0.35 : -0.55);
  if (opened && !openState) {
    const palm = lm[9];
    env.ripple((0.5 - (1 - palm.x)) * 6, (palm.y - 0.55) * 6);
  }
  openState = opened;
}

function loseHand() {
  prev = null;
  smooth = null;
  openState = false;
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
