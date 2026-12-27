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
let wasOpen = false;
let lastStamp = -1;

function fit() {
  paint.width = innerWidth;
  paint.height = innerHeight;
}
addEventListener("resize", fit);
fit();

function openness(lm) {
  const w = lm[0];
  let s = 0;
  for (const i of TIPS) s += Math.hypot(lm[i].x - w.x, lm[i].y - w.y);
  return Math.min(1, Math.max(0, (s / TIPS.length - 0.12) / 0.22));
}

function vesica(x0, y0, x1, y1, pulse) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 2) return;
  const r = Math.max(5, L * 0.22);
  const n = Math.max(2, Math.round(L / r));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + dx * t;
    const y = y0 + dy * t;
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.05, x, y, r);
    g.addColorStop(0, `rgba(184,255,224,${0.72 * pulse})`);
    g.addColorStop(0.42, "rgba(31,138,98,0.92)");
    g.addColorStop(1, "rgba(8,36,28,0.05)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(232,200,126,${0.35 + 0.45 * pulse})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function drawHand(lm) {
  const pulse = 0.72 + 0.28 * Math.sin(performance.now() * 0.001 * 13.2 * Math.PI * 2);
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const pts = lm.map((p) => [(1 - p.x) * vw, p.y * vh]);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const bw = Math.max(8, maxX - minX);
  const bh = Math.max(8, maxY - minY);
  const size = Math.min(paint.width, paint.height) * 0.62;
  const scale = size / Math.max(bw, bh);
  const ox = paint.width * 0.5 - ((minX + maxX) / 2) * scale;
  const oy = paint.height * 0.58 - ((minY + maxY) / 2) * scale;
  const pt = (i) => [ox + pts[i][0] * scale, oy + pts[i][1] * scale];
  ctx.clearRect(0, 0, paint.width, paint.height);
  ctx.save();
  ctx.shadowColor = "rgba(80,255,190,0.45)";
  ctx.shadowBlur = 16 * pulse;
  for (const [a, b] of BONES) {
    const [x0, y0] = pt(a);
    const [x1, y1] = pt(b);
    vesica(x0, y0, x1, y1, pulse);
  }
  ctx.restore();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pt(i);
    ctx.fillStyle = i === 8 ? "#e8c87e" : "#b8ffe0";
    ctx.beginPath();
    ctx.arc(x, y, i === 0 ? 7 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drive(lm) {
  const env = window.__handEnv;
  if (!env) return;
  const tip = { x: 1 - lm[8].x, y: lm[8].y };
  if (prev) {
    env.turn((tip.x - prev.x) * paint.width, (tip.y - prev.y) * paint.height);
  }
  prev = tip;
  const open = openness(lm);
  env.reach(open);
  if (open > 0.72 && !wasOpen) {
    const palm = lm[9];
    env.ripple((0.5 - (1 - palm.x)) * 6, (palm.y - 0.55) * 6);
  }
  wasOpen = open > 0.72;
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
    const lm = result.landmarks && result.landmarks[0];
    if (lm) {
      drawHand(lm);
      drive(lm);
    } else {
      prev = null;
      wasOpen = false;
      ctx.clearRect(0, 0, paint.width, paint.height);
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
