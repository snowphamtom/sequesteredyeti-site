// Thimble Hollow: one endless loop. Hearth room -> cottage -> exit door -> next hearth room.
{
const $ = id => document.getElementById(id), R = Math.random, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[R() * a.length | 0];
const shuffle = a => { for (let i = a.length; i > 1;) { const j = R() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const touchy = matchMedia('(pointer:coarse)').matches;

/* ---------- tuning ---------- */
const S = 8, WALL = .5, TALL = 1.7, LOW = .75, ROUND = 75;
const SPEED = 6.4, SNEAK = 3, STAGES = [0, 150, 600, 1800], STAGE = ['Tiny', 'Sprout', 'Big', 'Full grown'];
const GADGET = Object.fromEntries(Object.entries(Economy.PETS).map(([id, p]) => [id, p.slice(2)])), tierOf = id => Economy.PETS[id][0], tierInfo = id => Economy.TIERS[tierOf(id)];
const NEED = { hungry: 'is hungry', thirsty: 'is thirsty', sleepy: 'is sleepy', dirty: 'needs a wash', bored: 'wants to play' };
const THEMES = [['#f2a65a', '#2a9d8f', '#e76f51'], ['#7fb7be', '#d1495b', '#8c2f39'], ['#e8b4bc', '#5f4bb6', '#3d348b'], ['#d9c27e', '#3a7d44', '#1f5c4a'], ['#b8a1d9', '#f4845f', '#b4436c']];

/* ---------- save ---------- */
const KEY = 'thimble-hollow-1';
let save = { coins: 0, owned: { mossfox: 0 }, pet: 'mossfox', decor: 0, best: 0, round: 1, score: 0, up: {}, bag: {}, wear: 'classic', closet: ['classic'], life: {}, goal: {}, dry: 0, gifts: 0, v: 2 };
const E = Economy, up = k => save.up[k] || 0;
const load = d => { if (d && d.owned && d.owned[d.pet] !== undefined) save = Object.assign(save, d); };
try { load(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

/* ---------- play record: stays on this device, no names, nothing is sent ---------- */
const LOGKEY = 'thimble-hollow-log-1'; let log = [], ev;
try { log = JSON.parse(localStorage.getItem(LOGKEY)) || []; } catch (e) {}
const fresh = () => ev = { round: 0, home: 0, run: 0, still: 0, sneak: 0, saved: 0, tagged: 0, caught: 0, cared: 0, needs: 0, gadget: 0, dash: 0, firstFind: 0, bought: 0, smashed: 0, coins: 0, lost: 0, banked: 0, spent: 0, streak: 1, pet: '', end: 'left' }; fresh();
const keepLog = end => { if (ev.run < 3) return; ev.end = end; ev.round = save.round; ev.pet = save.pet; ev.at = Date.now(); log.push(Object.fromEntries(Object.entries(ev).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v]))); log = log.slice(-200); try { localStorage.setItem(LOGKEY, JSON.stringify(log)); } catch (e) {} };
// the last five rounds set the pace of the next one
const tune5 = () => { const a = log.slice(-5); if (a.length < 2) return 0; const m = k => a.reduce((s, r) => s + (r[k] || 0), 0) / a.length, bad = a.filter(r => r.end === 'out' || r.end === 'late').length; return clamp((m('caught') < .7 ? 1 : 0) + (bad ? 0 : 1) - (m('caught') > 2 ? 1 : 0) - (bad > 1 ? 1 : 0) - (a.length > 1 && a.slice(-2).every(r => r.end === 'out') ? 1 : 0), -3, 2); };
const report = () => {
  if (!log.length) return 'No rounds recorded yet.'; const n = log.length, sum = k => log.reduce((s, r) => s + (r[k] || 0), 0), av = k => (sum(k) / n).toFixed(1), pc = (a, b) => b ? Math.round(a / b * 100) + '%' : 'n/a', pets = {}; log.forEach(r => pets[r.pet] = (pets[r.pet] || 0) + 1);
  const out = ['Thimble Hollow play report', `Rounds recorded: ${n} (highest ${Math.max(...log.map(r => r.round))})`, 'How rounds ended: ' + [['won', 'left by the door'], ['bell', 'stayed until the bell'], ['late', 'bell rang before the goal'], ['out', 'knocked out'], ['left', 'quit mid-round']].map(([k, w]) => w + ' ' + pc(log.filter(r => r.end === k).length, n)).join(', '), `Coins per round: ${av('coins')} picked up, ${av('lost')} lost, ${av('banked')} banked, ${av('spent')} spent`, `Average round: ${av('run')}s, first find at ${av('firstFind')}s`, `Standing still: ${pc(sum('still'), sum('run'))}, sneaking: ${pc(sum('sneak'), sum('run'))}`, `Per round: ${av('saved')} rescued, ${av('tagged')} thieves tagged, caught ${av('caught')} times`, `Pet needs met: ${pc(sum('cared'), sum('needs'))}, gadget ${av('gadget')} and dash ${av('dash')} uses per round`, `Home room: ${av('home')}s per round, ${sum('bought')} things bought or swapped, ${av('smashed')} furniture smashed per round`, `Pets opened: ${log.reduce((s, r) => s + (r.opened || 0), 0)}, owned ${Object.keys(save.owned).length} of ${Object.keys(E.PETS).length}`, `Best streak: x${Math.max(...log.map(r => r.streak))}`, 'Rounds by pet: ' + Object.entries(pets).map(([k, v]) => petInfo(k).name + ' ' + v).join(', ')];
  const tips = []; if (sum('needs') > 4 && sum('cared') / sum('needs') < .5) tips.push('Pet care is being skipped: move it closer to the route or raise its reward'); if (sum('caught') / n > 2) tips.push('Thieves catch the player a lot: give a clearer warning'); if (sum('tagged') / n < .7) tips.push('Thieves are rarely tagged: teach sneaking earlier'); if (sum('gadget') / n < 1.5) tips.push('Gadgets go unused: make the button or payoff clearer'); if (sum('still') / sum('run') > .2) tips.push('Lots of standing still: look for confusing spots'); const outs = log.filter(r => r.end === 'out').length / n; if (n > 4 && outs > .4) tips.push('Knocked out too often: ease the thieves or add hearts'); if (n > 7 && outs < .08) tips.push('Almost never knocked out: it may be too easy'); if (n > 5 && sum('spent') < sum('banked') * .3) tips.push('Coins are piling up unspent: the shop needs something more tempting'); if (log.filter(r => r.end === 'left').length / n > .25) tips.push('Many rounds are abandoned: ask why, and look at which round numbers');
  return out.concat('', 'Worth looking at:', tips.length ? tips.map(x => '- ' + x) : ['- Nothing stands out yet']).join('\n');
};

/* ---------- sound ---------- */
let ac, mute = false;
const tone = (f, d = .12, type = 'triangle', v = .12, slide = 0, at = 0) => {
  if (!ac || mute) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
};
const tune = (...n) => n.forEach((f, i) => tone(f, .16, 'triangle', .12, 0, i * .07));

/* ---------- scene ---------- */
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#6a57ad'); scene.fog = new THREE.Fog('#6a57ad', 26, 52);
const cam = new THREE.PerspectiveCamera(42, 1, .5, 90);
scene.add(new THREE.HemisphereLight('#fff3e0', '#8a76c9', 1.35));
const sun = new THREE.DirectionalLight('#ffe0b0', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);
let zoom = 1;
const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; zoom = cam.aspect < .8 ? 1.3 : cam.aspect < 1.2 ? 1.12 : 1; cam.updateProjectionMatrix(); };
addEventListener('resize', size); size();

const mats = {}, mat = (c, o) => mats[c + (o || '')] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .9, ...(o === 'glow' ? { emissive: c, emissiveIntensity: .9 } : {}) });
const cube = new THREE.BoxGeometry(1, 1, 1), disc = new THREE.CylinderGeometry(1, 1, .06, 28);
const box = (p, c, x, y, z, w, h, d, o) => { const m = new THREE.Mesh(cube, mat(c, o)); m.position.set(x, y, z); m.scale.set(w, h, d); m.receiveShadow = true; m.castShadow = h > .3; p.add(m); return m; };
const snow = box(scene, '#e9e4fb', 0, -.3, -20, 140, .3, 140);
const flakes = (() => { const n = 260, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([R() * 40 - 20, R() * 14, R() * 40 - 20], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: .13, transparent: true, opacity: .8 })); p.frustumCulled = false; scene.add(p); return p; })();

const label = (text, bg = '#2b2350', fg = '#fff') => {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 384; c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(3.4, .85, 1); s.renderOrder = 9;
  s.userData.set = t => { x.clearRect(0, 0, 384, 96); x.font = '800 42px "Baloo 2",sans-serif'; const w = Math.min(376, x.measureText(t).width + 44); x.fillStyle = bg; x.beginPath(); x.roundRect(192 - w / 2, 14, w, 68, 24); x.fill(); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 192, 51, 350); tex.needsUpdate = true; };
  s.userData.set(text); return s;
};

/* ---------- state ---------- */
let L, t = 0, running = false, pausedNow = false, combo = 1, comboT = 0, clock = ROUND, phase = 'home', coolT = 0, dashT = 0, dashing = 0, boost = 0, scout = 0, hurt = 0, shake = 0, need = null, needT = 9, spawnT = 20, swapping = 0, tipT = 0, msgT = 0, skill = 0, pouch = 0, hp = 3, shield = false, lucky = false, shopOpen = false, rainT = 0, outT = 0, coinN = 0, coinT = 0, freeze = 0, rv = null, giftT = 0;
const P = { x: 0, z: 4, dir: Math.PI, v: 0, m: null, trail: [] };
const dress = () => { if (P.m) scene.remove(P.m); P.m = Pets.avatar(E.WEAR.find(w => w.id === save.wear)?.look); P.m.position.set(P.x, 0, P.z); P.m.rotation.y = running ? P.dir : 0; scene.add(P.m); };
let pet = { x: 0, z: 5, m: null, id: null, dir: 0 };
const stageOf = xp => STAGES.filter(s => xp >= s).length - 1;
const petInfo = id => Pets.list.find(p => p.id === id);
const setPet = () => { if (pet.m) scene.remove(pet.m); pet.id = save.pet; pet.stage = stageOf(save.owned[save.pet]); pet.m = Pets.make(pet.id, pet.stage); pet.m.position.set(pet.x, 0, pet.z); scene.add(pet.m); hud(); };

/* ---------- coins ---------- */
const COINS = 260, coinMat = new THREE.MeshStandardMaterial({ color: '#ffc21f', emissive: '#c97a00', emissiveIntensity: .55, roughness: .35, metalness: .25 }), gemMat = new THREE.MeshStandardMaterial({ color: '#3fe0d0', emissive: '#0a8f96', emissiveIntensity: .7, roughness: .25 });
const coinG = new THREE.CylinderGeometry(.27, .27, .1, 14).rotateX(Math.PI / 2), coinM = new THREE.InstancedMesh(coinG, coinMat, COINS), gemM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.34), gemMat, 60);
for (const m of [coinM, gemM]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; scene.add(m); }
const dummy = new THREE.Object3D();
const coin = (x, z, v = 1, fling = 0) => { if (L.coins.length >= COINS) return; const a = R() * TAU, f = fling * (.5 + R() * .7); L.coins.push({ x, z, v, y: fling ? .8 : .5, vx: Math.cos(a) * f, vz: Math.sin(a) * f, vy: fling ? 5 + R() * 3 : 0, air: !!fling, hold: fling ? .45 : 0, i: cellOf(x, z) }); };
const spill = (x, z, n, gems = 0) => { for (let i = 0; i < n; i++) coin(x, z, 1, 3); for (let i = 0; i < gems; i++) coin(x, z, 5, 3); };
const treasure = (i, n) => { const m = mid(i), k = R() * 3 | 0, a = R() * TAU; for (let j = 0; j < n; j++) k === 0 ? coin(m.x + Math.cos(j / n * TAU) * 1.5, m.z + Math.sin(j / n * TAU) * 1.5) : k === 1 ? coin(m.x + Math.cos(a) * (j - (n - 1) / 2) * .7, m.z + Math.sin(a) * (j - (n - 1) / 2) * .7) : coin(m.x + (j % 3 - 1) * .75, m.z + ((j / 3 | 0) - .5) * .75); if (R() < Math.min(.06 + save.round * .01, .2)) coin(m.x, m.z, 5); };
function coinsStep(dt, here) {
  const pull = 1.5 + up('magnet') * .95; coinT -= dt; if (coinT < 0) coinN = 0; let a = 0, b = 0;
  for (let i = L.coins.length - 1; i >= 0; i--) { const c = L.coins[i]; c.hold -= dt;
    if (c.air) { c.vy -= 20 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; collide(c, .25); if (c.y < .5) { c.y = .5; if (c.vy < -3) { c.vy *= -.4; c.vx *= .5; c.vz *= .5; } else c.air = false; } }
    const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz);
    if (c.hold <= 0 && d < pull && phase !== 'home' && hurt < 1.5) { const s = Math.min(1, dt * (14 - d * 2)); c.x += dx * s; c.z += dz * s; c.air = false;
      if (d < .75) { const v = c.v * (lucky ? 2 : 1); pouch += v; ev.coins += v; L.coins.splice(i, 1); tone(760 * Math.pow(1.0595, Math.min(coinN++, 19)), .09, 'triangle', .07); coinT = .7; if (c.v > 1) { pop(c.x, c.z, '+' + v, '#4fe0d2'); burst(c.x, c.z, '#3fe0d0', 6); } buzz(c.v > 1 ? 18 : 6); bump($('coins')); hud(); continue; } }
    if (c.i >= 0 && !L.roofs[c.i].open && !c.air) continue; dummy.position.set(c.x, c.y + Math.sin(t * 4 + c.x) * .07, c.z); dummy.rotation.y = t * 3 + c.x; dummy.updateMatrix(); if (c.v > 1) { if (b < 60) gemM.setMatrixAt(b++, dummy.matrix); } else coinM.setMatrixAt(a++, dummy.matrix); }
  coinM.count = a; gemM.count = b; coinM.instanceMatrix.needsUpdate = gemM.instanceMatrix.needsUpdate = true;
}

/* ---------- level ---------- */
const cellOf = (x, z) => { if (z > 0) return -1; const c = clamp(Math.floor(x / S + L.C / 2), 0, L.C - 1), r = clamp(Math.floor(-z / S), 0, L.R - 1); return r * L.C + c; };
const mid = i => ({ x: (i % L.C - (L.C - 1) / 2) * S, z: -((i / L.C | 0) * S + S / 2) });
const addWall = (x, z, w, d, h, inner) => { const g = new THREE.Group(); box(g, L.col[1], x, h / 2, z, w, h, d); box(g, '#fff6ea', x, h + .06, z, w + .1, .14, d + .1); L.g.add(g); const o = { x, z, w, d, h, g, inner }; L.walls.push(o); return o; };
const edge = (x, z, horiz, kind, link) => { // one side of a room: 'door', 'gap' (see over, not through) or 'wall'
  const at = (o, len, h, inner) => horiz ? addWall(x + o, z, len, WALL, h, inner) : addWall(x, z + o, WALL, len, h, inner), full = S + WALL;
  if (kind === 'door') { const o = R() * 2.4 - 1.2, g = 2.7, a = o - g / 2 + full / 2, b = full / 2 - o - g / 2; at(-full / 2 + a / 2, a, TALL); at(full / 2 - b / 2, b, TALL); return horiz ? { x: x + o, z } : { x, z: z + o }; }
  if (kind === 'gap') { const g = 2.6, s = (full - g) / 2; at(-(g + s) / 2, s, TALL); at((g + s) / 2, s, TALL); at(0, g, LOW, link); return; }
  at(0, full, TALL, link);
};
function build() {
  if (L) scene.remove(L.g);
  const n = save.round, C = n < 3 ? 3 : 4, Rr = n < 2 ? 2 : n < 6 ? 3 : 4;
  L = { C, R: Rr, g: new THREE.Group(), walls: [], solids: [], adj: [], caps: [], grabs: [], roofs: [], col: THEMES[(n - 1) % THEMES.length], pads: [], coins: [], lures: [], jam: [] };
  scene.add(L.g);
  const N = C * Rr, cs = R() * C | 0, ce = (Rr - 1) * C + (R() * C | 0); L.start = cs; L.end = ce;
  for (let i = 0; i < N; i++) L.adj.push([]);
  // maze: spanning tree plus extra doors
  const seen = new Set([cs]), stack = [cs], open = new Set(), nb = i => { const c = i % C, r = i / C | 0, o = []; if (c) o.push(i - 1); if (c < C - 1) o.push(i + 1); if (r) o.push(i - C); if (r < Rr - 1) o.push(i + C); return o; };
  while (stack.length) { const i = stack[stack.length - 1], o = nb(i).filter(j => !seen.has(j)); if (!o.length) { stack.pop(); continue; } const j = pick(o); seen.add(j); open.add(Math.min(i, j) + '_' + Math.max(i, j)); stack.push(j); }
  for (let i = 0; i < N; i++) {
    const m = mid(i), c = i % C, r = i / C | 0;
    box(L.g, (c + r) % 2 ? L.col[0] : new THREE.Color(L.col[0]).offsetHSL(0, 0, .05).getStyle(), m.x, -.1, m.z, S, .2, S);
    for (const [j, h] of [[c < C - 1 ? i + 1 : -1, 0], [r < Rr - 1 ? i + C : -1, 1]]) {
      const x = m.x + (h ? 0 : S / 2), z = m.z - (h ? S / 2 : 0);
      if (j < 0) { if (h && i === ce) L.exit = edge(x, z, true, 'door'); else edge(x, z, !!h, 'wall'); continue; }
      const k = open.has(i + '_' + j) || R() < .3 ? 'door' : R() < .4 ? 'gap' : 'wall', d = edge(x, z, !!h, k, { i, j });
      if (d) { L.adj[i].push({ to: j, ...d }); L.adj[j].push({ to: i, ...d }); }
    }
    if (!c) edge(m.x - S / 2, m.z, false, 'wall');
    if (!r) { if (i === cs) L.entry = edge(m.x, 0, true, 'door'); else edge(m.x, 0, true, 'wall'); }
    // roof lifts off when you look inside
    const roof = new THREE.Group(); box(roof, L.col[2], 0, 0, 0, S - .1, .3, S - .1); box(roof, '#d8cdf5', 0, .22, 0, S - 1, .16, S - 1); box(roof, '#e6def9', -.6, .36, .5, S - 3.4, .16, S - 4); box(roof, L.col[1], 2.2, .75, -2.2, 1, 1.1, 1); box(roof, '#fffaf2', 2.2, 1.35, -2.2, 1.2, .2, 1.2); roof.position.set(m.x, TALL + .3, m.z); L.g.add(roof); L.roofs.push({ m: roof, open: false, k: 0 });
    // corners hold furniture or a hidden snowcap
    L.corners ||= []; for (const [a, b] of shuffle([[-1, -1], [1, -1], [-1, 1], [1, 1]]).slice(0, 3)) L.corners.push({ x: m.x + a * 2.75, z: m.z + b * 2.75, i });
  }
  // hearth room south of the cottage
  const hx = mid(cs).x; L.hx = hx; box(L.g, '#c98b5a', hx, -.1, 4, 14, .2, 8);
  addWall(hx - 7, 4, WALL, 8.5, TALL); addWall(hx + 7, 4, WALL, 8.5, TALL); addWall(hx, 8, 14.5, WALL, .6);
  const half = C * S / 2; if (hx - 7 < -half) addWall((hx - 7 - half) / 2, 0, -half - hx + 7, WALL, TALL); if (hx + 7 > half) addWall((hx + 7 + half) / 2, 0, hx + 7 - half, WALL, TALL);
  const h = Props.hearth(); h.position.set(hx, 0, 0); L.g.add(h);
  [[-6, 3.2], [6, 3.4], [-3.4, 1], [3.4, 1], [-6, 7], [6, 7]].slice(0, save.decor).forEach(([x, z], i) => { const d = Props.decor(i); d.position.set(hx + x, 0, z); L.g.add(d); });
  pads();
  // exit door glow
  L.gate = box(L.g, '#d95763', L.exit.x, .7, L.exit.z, 2.7, 1.4, .3); L.solids.push(L.gateBox = { x: L.exit.x, z: L.exit.z, w: 2.7, d: .4 });
  box(L.g, '#fff0c0', L.exit.x, -.08, L.exit.z - 2, 3, .2, 4, 'glow');
  // snowcaps, furniture, thieves
  const far = L.corners.filter(c => c.i !== cs), spots = shuffle(far), total = Math.min(4 + (n / 2 | 0), 8); L.goal = total - 1; L.got = 0;
  spots.forEach((s, k) => {
    if (k < total) { const m = Props.snowcap(); m.position.set(s.x, 0, s.z); m.rotation.y = R() * TAU; L.g.add(m); L.caps.push({ x: s.x, z: s.z, i: s.i, m, state: 'hide' }); }
    else { const m = Props.furniture(R() * 10 | 0); m.position.set(s.x, 0, s.z); m.rotation.y = pick([0, 1, 2, 3]) * Math.PI / 2; L.g.add(m); L.solids.push({ x: s.x, z: s.z, w: 1.5, d: 1.5, g: m }); }
  });
  skill = tune5(); L.maxG = clamp(1 + Math.floor((n + skill) / 2), 1, 6); fresh(); for (let i = 0; i < L.maxG; i++) addGrab();
  // coins in most rooms, one treasure chest far from the start
  for (let i = 0; i < N; i++) if (i !== cs && R() < .7) treasure(i, 3 + Math.min(n / 3 | 0, 2));
  { const i = [...Array(N).keys()].filter(i => i !== cs).sort((a, b) => route(cs, b).length - route(cs, a).length)[0], m = mid(i), c = Loot.chest(); c.position.set(m.x, 0, m.z - 1.5); L.g.add(c); L.solids.push({ x: m.x, z: m.z - 1.5, w: 1.3, d: .9 }); L.chest = { x: m.x, z: m.z - 1.5, i, m: c, k: 0, lid: 0, done: false }; L.coins = L.coins.filter(c => Math.hypot(c.x - m.x, c.z - m.z + 1.5) > 1); }
  pouch = 0; hp = 3 + up('heart'); shield = lucky = false; rainT = 5; outT = 0;
  Object.assign(P, { x: hx, z: 4.5, dir: Math.PI, trail: [] }); pet.x = hx + 1.2; pet.z = 5; phase = 'home'; clock = Math.max(60, ROUND - (n - 1)); need = null; needT = 7; spawnT = 22; scout = 0; boost = 0;
  if (!running) pet.x = hx + 1.3; dress(); camSnap = true; setPet(); store();
}
let camSnap = true;
function pads() {
  L.pads.forEach(p => L.g.remove(p.g)); L.pads = [];
  const add = (x, z, text, color, obj, fn, cost, shop) => { const g = new THREE.Group(), d = new THREE.Mesh(disc, mat(color)); d.receiveShadow = true; g.add(d); const f = new THREE.Mesh(disc, mat('#fffaf2', 'glow')); f.position.y = .03; f.scale.set(.01, 1, .01); g.add(f); if (obj) { obj.position.z = -.2; g.add(obj); } const l = label(text); l.position.y = 2.1; l.visible = cost > 0 || shop; g.add(l); g.position.set(L.hx + x, 0, z); L.g.add(g); L.pads.push({ x: L.hx + x, z, fn, f, k: 0, cost, obj, l, shop }); };
  { const g = Packs.gift('standard'); g.scale.setScalar(.85); add(-3.2, 5.6, 'Pet packs', '#ffc83d', g, () => openShop('pack'), 0, true); }
  { const s = Loot.stall(); s.scale.setScalar(.8); add(3.2, 5.6, 'Shop', '#4fd1c5', s, () => openShop('up'), 0, true); }
  const rest = Object.keys(save.owned).filter(id => id !== save.pet).sort((a, b) => tierOf(b) - tierOf(a)).slice(0, 4);
  rest.forEach((id, i) => { const m = Pets.make(id, stageOf(save.owned[id])); m.rotation.y = Math.PI; add((i - (rest.length - 1) / 2) * 1.9, 7.1, GADGET[id][0], petInfo(id).color, m, () => { save.pet = id; tune(659, 880); tip(GADGET[id][0] + ': ' + GADGET[id][1]); }, 0); });
}
function addGrab() {
  const here = cellOf(P.x, P.z), c = []; for (let i = 0; i < L.C * L.R; i++) if (i !== L.start && i !== here && !L.adj[here < 0 ? L.start : here].some(a => a.to === i)) c.push(i);
  const i = c.length ? pick(c) : L.end, p = mid(i), m = Props.grabble(); m.position.set(p.x, 0, p.z); L.g.add(m);
  const mark = label('!', '#ff6f61', '#2b2350'); mark.position.y = 2.1; mark.visible = false; m.add(mark); L.grabs.push({ x: p.x, z: p.z, dir: R() * TAU, m, mark, state: 'walk', path: [], alert: 0, lost: 0, stun: 0, wait: R() });
}

/* ---------- geometry ---------- */
function collide(e, rad) {
  let hit = false;
  for (const list of [L.walls, L.solids]) for (const b of list) {
    const dx = e.x - b.x, dz = e.z - b.z, ox = b.w / 2, oz = b.d / 2; if (Math.abs(dx) > ox + rad || Math.abs(dz) > oz + rad) continue;
    const cx = clamp(dx, -ox, ox), cz = clamp(dz, -oz, oz); let nx = dx - cx, nz = dz - cz, q = Math.hypot(nx, nz);
    if (q === 0) { hit = true; if (ox - Math.abs(dx) < oz - Math.abs(dz)) e.x = b.x + (dx < 0 ? -1 : 1) * (ox + rad); else e.z = b.z + (dz < 0 ? -1 : 1) * (oz + rad); }
    else if (q < rad) { hit = true; e.x += nx / q * (rad - q); e.z += nz / q * (rad - q); }
  }
  return hit;
}
function sees(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  for (const b of L.walls) { if (b.h < 1.2) continue; let lo = 0, hi = 1, ok = true;
    for (const [p, d, c, s] of [[ax, dx, b.x, b.w / 2], [az, dz, b.z, b.d / 2]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p - c) > s) { ok = false; break; } } else { let u = (c - s - p) / d, v = (c + s - p) / d; if (u > v) [u, v] = [v, u]; lo = Math.max(lo, u); hi = Math.min(hi, v); if (lo > hi) { ok = false; break; } } }
    if (ok) return false; }
  return true;
}
function route(a, b) { // room-to-room path through door centres
  if (a < 0) a = L.start; if (b < 0) b = L.start; const prev = { [a]: null }, q = [a];
  while (q.length) { const i = q.shift(); if (i === b) break; for (const e of L.adj[i]) if (!(e.to in prev)) { prev[e.to] = { i, e }; q.push(e.to); } }
  const out = [mid(b)]; for (let i = b; prev[i]; i = prev[i].i) out.unshift(mid(prev[i].i), { x: prev[i].e.x, z: prev[i].e.z }); return out.slice(out.length > 1 ? 1 : 0);
}

/* ---------- feedback ---------- */
const v3 = new THREE.Vector3(), toScreen = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
const pop = (x, z, text, color) => { const d = document.createElement('div'), b = document.createElement('b'), [a, c] = toScreen(x, 1.8, z); d.className = 'pop'; b.textContent = text; if (color) b.style.color = color; d.append(b); d.style.transform = `translate(${a}px,${c}px) translate(-50%,-50%)`; $('game').append(d); setTimeout(() => d.remove(), 950); };
const say = s => { $('msg').firstElementChild.textContent = s; msgT = 1.6; };
const tip = s => { $('tip').firstElementChild.textContent = s; $('tip').hidden = false; tipT = 4.5; };
const bits = []; const burst = (x, z, c, n = 10) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(cube, mat(c, 'glow')); const a = R() * TAU; m.scale.setScalar(.12 + R() * .12); m.position.set(x, .8, z); scene.add(m); bits.push({ m, vx: Math.cos(a) * 4, vz: Math.sin(a) * 4, vy: 3 + R() * 4, l: .7 }); } };
const award = (x, z, n, color) => { const p = n * combo; save.score += p; pop(x, z, '+' + p, color); combo = Math.min(combo + 1, 9); comboT = 9; hud(); };
const grow = n => { const a = stageOf(save.owned[save.pet]); save.owned[save.pet] += n; if (stageOf(save.owned[save.pet]) > a) { setPet(); say(petInfo(save.pet).name + ' grew!'); burst(pet.x, pet.z, petInfo(save.pet).color, 22); tune(523, 659, 784, 1047, 1319); } hud(); };
function hud() {
  const xp = save.owned[save.pet], s = stageOf(xp), n = STAGES[s + 1];
  $('card').children[0].textContent = petInfo(save.pet).name; $('card').style.borderTop = '7px solid ' + tierInfo(save.pet).color; $('card').children[1].textContent = need ? NEED[need.kind].replace(/^./, c => c.toUpperCase()) : STAGE[s];
  document.querySelector('.bar i').style.width = (n ? (xp - STAGES[s]) / (n - STAGES[s]) * 100 : 100) + '%';
  $('gad').firstElementChild.textContent = GADGET[save.pet][0]; $('pts').textContent = save.score.toLocaleString(); $('combo').textContent = combo > 1 ? 'x' + combo + ' streak' : ''; $('pouch').textContent = phase === 'home' ? save.coins : pouch; $('where').textContent = phase === 'home' ? 'in the bank' : 'in your pouch'; $('hearts').innerHTML = [...Array(3 + up('heart')).keys()].map(i => `<svg viewBox="0 0 24 22" class="${i < hp ? '' : 'off'}"><path d="M12 21C3 14 1 10 1 6.500A5.500 5.500 0 0 1 12 4.500 5.500 5.500 0 0 1 23 6.500C23 10 21 14 12 21z"/></svg>`).join('') + (shield ? '<svg viewBox="0 0 24 22" class="sh"><path d="M12 0l10 3v8c0 5-4 9-10 11C6 20 2 16 2 11V3z"/></svg>' : ''); $('bshop').hidden = phase !== 'home';
  $('round').textContent = 'Round ' + save.round; if (L && L.caps.length) $('found').innerHTML = L.caps.map((_, i) => `<i class="${i < L.got ? 'on' : ''} ${i >= L.goal ? 'extra' : ''}"></i>`).join('');
}

/* ---------- input ---------- */
const keys = {}; let stick = { x: 0, y: 0 }, padPrev = [];
const keyMap = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 's', ShiftRight: 's' };
addEventListener('keydown', e => { if (keyMap[e.code]) { keys[keyMap[e.code]] = 1; e.preventDefault(); } if (e.repeat) return; if (!running) return; if (rv) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); } return; } if (shopOpen) { if (e.code === 'Escape') closeShop(); return; } if (e.code === 'Space') { e.preventDefault(); if (pausedNow) pause(false); else doDash(); } if (e.code === 'KeyE') gadget(); if (e.code === 'KeyP' || e.code === 'Escape') pause(!pausedNow); });
addEventListener('keyup', e => { if (keyMap[e.code]) keys[keyMap[e.code]] = 0; });
// touch: the thumb lands anywhere and becomes an unseen stick; two quick taps dash
const buzz = p => { try { navigator.vibrate?.(p); } catch (e) {} };
{ const REACH = 52; let id = null, ox = 0, oy = 0, tap = { at: -1e9, x: 0, y: 0 }; const downs = new Map();
  canvas.addEventListener('pointerdown', e => { if (!running || pausedNow || shopOpen || rv) return; e.preventDefault(); const n = e.timeStamp;
    if (n - tap.at < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 80) { doDash(); tap.at = -1e9; downs.set(e.pointerId, null); } else downs.set(e.pointerId, { at: n, x: e.clientX, y: e.clientY });
    if (id === null) { id = e.pointerId; ox = e.clientX; oy = e.clientY; stick = { x: 0, y: 0 }; } try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const q = Math.hypot(x, y);
    if (q > REACH) { ox += x * (1 - REACH / q); oy += y * (1 - REACH / q); x *= REACH / q; y *= REACH / q; } stick = q < 7 ? { x: 0, y: 0 } : { x: x / REACH, y: y / REACH }; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { const d = downs.get(e.pointerId); downs.delete(e.pointerId);
    if (n === 'pointerup' && d && e.timeStamp - d.at < 230 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 24) tap = { at: e.timeStamp, x: e.clientX, y: e.clientY };
    if (e.pointerId === id) { id = null; stick = { x: 0, y: 0 }; } });
  canvas.addEventListener('contextmenu', e => e.preventDefault()); }
$('gad').addEventListener('pointerdown', () => gadget());
function pads2() { let p = null; try { p = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch (e) {} if (!p) return null; const b = p.buttons.map(b => b.pressed), hit = i => b[i] && !padPrev[i]; if (rv) { if (hit(0)) advance(); if (hit(2) && !$('requip').hidden) $('requip').click(); } else if (shopOpen) padShop(hit); else if (!running) { if (hit(0) || hit(9)) start(); } else if (hit(9)) pause(!pausedNow); else if (!pausedNow) { if (hit(0) || hit(1)) doDash(); if (hit(2) || hit(3) || hit(7)) gadget(); } else if (hit(0)) pause(false); padPrev = b; const d = v => Math.abs(v) > .18 ? v : 0; return { x: d(p.axes[0]) + (b[15] ? 1 : 0) - (b[14] ? 1 : 0), y: d(p.axes[1]) + (b[13] ? 1 : 0) - (b[12] ? 1 : 0) }; }
const pause = v => { if (!running) return; pausedNow = v; $('paused').hidden = !v; store(); if (v) $('resume').focus(); };
$('breport').onclick = () => { const r = $('report'); r.hidden = false; r.value = report(); $('copy').hidden = $('wipe').hidden = false; };
$('copy').onclick = e => { const r = $('report'); r.select(); navigator.clipboard.writeText(r.value).then(() => e.target.textContent = 'Copied', () => e.target.textContent = 'Press and hold to copy'); };
$('wipe').onclick = () => { log = []; try { localStorage.removeItem(LOGKEY); } catch (e) {} $('report').value = report(); };
addEventListener('pagehide', () => { if (running && phase !== 'home') keepLog('left'); });
$('bpause').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('bsound').onclick = e => { mute = !mute; e.target.textContent = mute ? 'Sound off' : 'Sound on'; };
document.addEventListener('visibilitychange', () => document.hidden && pause(true)); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });

/* ---------- actions ---------- */
function doDash() { if (pausedNow || dashT > 0 || hurt > 1.3) return; dashT = 1.6 - up('spring') * .25; dashing = .2; ev.dash++; buzz(18); tone(300, .18, 'sawtooth', .05, 2.5); burst(P.x, P.z, '#fffaf2', 5); }
function gadget() {
  if (pausedNow || !running) return; if (phase === 'home') return tip('Step through the door first'); if (coolT > 0) return;
  const kind = E.PETS[pet.id][1], rare = tierOf(pet.id), st = pet.stage + rare * .6, near = r => L.grabs.filter(g => Math.hypot(g.x - P.x, g.z - P.z) < r); coolT = 14 * (1 - .13 * pet.stage) * (1 - up('charger') * .1); ev.gadget++; buzz(25);
  burst(pet.x, pet.z, petInfo(pet.id).color, 12); tune(440, 660);
  if (kind === 'scout' || kind === 'all') { scout = 5 + st; if (rare > 3) boost = 3; }
  if (kind === 'lure') { const m = Props.kettle(); m.position.set(P.x, 0, P.z); L.g.add(m); const l = { x: P.x, z: P.z, t: 6 + st, m }; L.lures.push(l); for (const g of near(22)) { g.state = 'lure'; g.lure = l; g.path = route(cellOf(g.x, g.z), cellOf(l.x, l.z)); } for (let i = 0; i < 5; i++) tone(1200, .2, 'sine', .06, 1.3, i * .22); }
  if (kind === 'bash') { const w = L.walls.filter(w => w.inner).map(w => [w, Math.hypot(clamp(P.x, w.x - w.w / 2, w.x + w.w / 2) - P.x, clamp(P.z, w.z - w.d / 2, w.z + w.d / 2) - P.z)]).sort((a, b) => a[1] - b[1])[0]; if (w && w[1] < 4) bash(w[0]); else { coolT = 0; tip('No wall close enough to bash'); } }
  if (kind === 'jam') { const m = Props.berrypatch(); m.position.set(P.x, .02, P.z); L.g.add(m); L.jam.push({ x: P.x, z: P.z, t: 10 + st * 2, m }); }
  if (kind === 'stun' || kind === 'all' || (kind === 'bash' && rare > 2) || (kind === 'boost' && rare > 3)) { for (const g of near(6.5 + st)) { g.stun = 4 + st * .7; g.state = 'stun'; } shake = .3; }
  if (kind === 'boost' || kind === 'all') boost = 3.5 + st * .7;
  if (kind !== 'bash') say(GADGET[pet.id][0] + '!');
}
function bash(w) { // both halves of a windowed wall go together
  const { i, j } = w.inner, a = mid(i), b = mid(j), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, horiz = Math.abs(a.x - b.x) < 1;
  const gone = L.walls.filter(o => o.inner === w.inner); L.walls = L.walls.filter(o => o.inner !== w.inner); gone.forEach(o => L.g.remove(o.g));
  if (w.h > 1.2) for (const s of [-1, 1]) { const len = (S + WALL - 3) / 2, o = s * (1.5 + len / 2); horiz ? addWall(x + o, z, len, WALL, TALL) : addWall(x, z + o, WALL, len, TALL); }
  L.adj[i].push({ to: j, x, z }); L.adj[j].push({ to: i, x, z }); burst(x, z, L.col[1], 24); shake = .4; tone(90, .35, 'square', .12, .5); say('Crash!');
}
function tag(g) { ev.tagged++; buzz([20, 30, 35]); burst(g.x, g.z, '#8e5cc4', 18); L.g.remove(g.m); L.grabs.splice(L.grabs.indexOf(g), 1); award(g.x, g.z, 110, '#ffc83d'); spill(g.x, g.z, 3 + Math.min(save.round / 3 | 0, 3), R() < .25 ? 1 : 0); life('tagged'); grow(12); coolT = Math.max(0, coolT - 4); shake = .22; freeze = calm ? 0 : .07; tune(392, 587, 880); spawnT = Math.max(spawnT, 9); }
function caught(g) {
  ev.caught++; buzz(90);  hurt = 2; shake = .5; combo = 1; g.state = 'walk'; g.path = []; g.alert = -2; g.stun = 1.1; tone(200, .4, 'sawtooth', .1, .4);
  const a = Math.atan2(P.x - g.x, P.z - g.z); P.x += Math.sin(a) * .8; P.z += Math.cos(a) * .8;
  if (shield) { shield = false; burst(P.x, P.z, '#4fd1c5', 20); say('Shield saved you!'); hud(); return; }
  hp--; const drop = Math.min(Math.ceil(pouch * .12), 12); pouch -= drop; spill(P.x, P.z, drop); flash();
  if (hp <= 0) { const lost = Math.ceil(pouch * (.4 - up('pocket') * .1)); ev.lost = lost; outT = 1.5; phase = 'out'; L.outLost = lost; hurt = 3; say('Knocked out!'); tone(160, .7, 'sawtooth', .1, .3); } else say(hp === 1 ? 'Last heart!' : 'Oof!');
  hud();
}
const flash = () => { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };
const bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
const life = (k, n = 1) => { save.life[k] = (save.life[k] || 0) + n; const l = save.goal[k] || 0, g = E.GOALS.find(g => g[0] === k); if (g && save.life[k] >= E.target(l)) { save.goal[k] = l + 1; const p = E.prize(l); save.coins += p; tip(`Goal done: ${g[1].toLowerCase()} (${E.target(l)}). ${p} coins sent to your bank`); tune(659, 784, 988, 1319); } };
// door = leave early for a bonus, bell = clock ran out (coins are kept), out = no hearts left
function finish(end) {
  const met = L.got >= L.goal, all = L.got === L.caps.length, lines = []; let haul = pouch; lines.push(['Pouch', pouch]);
  if (end === 'out') { haul -= L.outLost; lines.push(['Lost', -L.outLost]); }
  else { if (met) { const b = 8 + save.round * 2; haul += b; lines.push(['Rescue bonus', b]); } if (all) { haul += 10; lines.push(['Found everyone', 10]); } if (end === 'won') { const b = Math.floor(clock / 2); haul += b; lines.push(['Early exit', b]); life('doors'); } }
  { const b = end === 'out' ? 0 : Math.round(haul * tierOf(save.pet) * E.PERK / 100); if (b) { haul += b; lines.push([petInfo(save.pet).name + ' luck', b]); } } if (end !== 'out') { save.gifts++; giftT = 1.5; }
  ev.banked = haul; keepLog(end === 'bell' && !met ? 'late' : end); save.coins += haul; if (end !== 'out' && met) { save.round++; save.score += 250; } save.best = Math.max(save.best, save.round); if (end !== 'out') grow(30); comboT = 9; build();
  say(end === 'out' ? 'Try again!' : met ? 'Round ' + save.round : 'Same round again!'); $('tally').innerHTML = `<b>${haul} coins banked</b>` + lines.map(([a, b]) => `<div><span>${a}</span><span>${b > 0 ? '+' : ''}${b}</span></div>`).join(''); $('tally').hidden = false; tallyT = 5; if (end !== 'out') { tune(523, 659, 784, 1047); burst(P.x, P.z, '#ffc83d', 30); } hud();
}
let tallyT = 0;
const openGate = s => { if (phase === 'open') return; phase = 'open'; L.solids = L.solids.filter(b => b !== L.gateBox); L.gate.visible = false; say(s); tune(659, 784, 988); };

/* ---------- shop ---------- */
let tab = 'up', thumbs = null; const TABS = [['up', 'Upgrades'], ['boost', 'Boosts'], ['pack', 'Packs'], ['pet', 'Pets'], ['wear', 'Outfits'], ['home', 'Home'], ['goal', 'Goals']];
function thumb() { // photograph the real models once for the shop shelves
  if (thumbs) return; thumbs = {}; const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, .1, 20), l = new THREE.DirectionalLight('#fff0d8', 2.4); l.position.set(-3, 5, 5); s.add(new THREE.HemisphereLight('#fff', '#b9a6ea', 1.8), l);
  const was = renderer.shadowMap.enabled; renderer.setPixelRatio(1); renderer.setSize(176, 132, false); c.aspect = 176 / 132;
  const shot = (id, m, y, d, bg) => { s.background = new THREE.Color(bg); s.add(m); c.position.set(0, y + d * .34, d); c.lookAt(0, y, 0); c.updateProjectionMatrix(); renderer.render(s, c); thumbs[id] = canvas.toDataURL('image/jpeg', .85); s.remove(m); };
  for (const i of E.UPS) shot(i.id, Loot.item(i.id), .6, 3, '#ffd9b8'); for (const i of E.BOOSTS) shot(i.id, Loot.item(i.id), .6, 3, '#bfeee6');
  for (const w of E.WEAR) { const a = Pets.avatar(w.look); a.userData.anim(1.3, 'idle'); a.rotation.y = .35; shot(w.id, a, .95, 4.6, '#d9ccf7'); } const dark = new THREE.MeshBasicMaterial({ color: '#2b2350' }); for (const k in E.PACKS) shot('pack_' + k, Packs.gift(k), .7, 3.9, '#bfeee6'); for (const id in E.PETS) { const a = Pets.make(id, 2); a.userData.anim(1.3, 'idle'); a.rotation.y = .4; shot('pet_' + id, a, .8, 3.7, tierInfo(id).color); s.overrideMaterial = dark; shot('unk_' + id, a, .8, 3.7, tierInfo(id).color); s.overrideMaterial = null; } E.DECOR.forEach((_, i) => shot('decor' + i, Props.decor(i), .75, 4.4, '#ffe39c'));
  renderer.shadowMap.enabled = was; size();
}
function shelf() {
  const card = (img, name, text, btn, on, act, pips = '') => `<div class="item"><img alt="" src="${thumbs[img]}"><b>${name}</b><small>${text}</small>${pips}<button data-a="${act}" ${on ? '' : 'disabled'}>${btn}</button></div>`, price = c => save.coins >= c ? c + ' coins' : `${c - save.coins} more`;
  $('bank').textContent = save.coins + ' coins'; $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === tab}">${n}</button>`).join('');
  $('shelf').innerHTML = tab === 'up' ? E.UPS.map(u => { const l = up(u.id), c = u.cost[l]; return card(u.id, u.name, l < u.max ? u.text(l) : 'Fully upgraded', l < u.max ? price(c) : 'Maxed', l < u.max && save.coins >= c, 'up:' + u.id, `<i class="pips">${[...Array(u.max).keys()].map(i => `<u class="${i < l ? 'on' : ''}"></u>`).join('')}</i>`); }).join('')
    : tab === 'boost' ? E.BOOSTS.map(b => card(b.id, b.name, b.text, save.bag[b.id] ? 'Ready' : price(b.cost), !save.bag[b.id] && save.coins >= b.cost, 'boost:' + b.id)).join('')
    : tab === 'pack' ? ['standard', 'deluxe'].map(k => { const p = E.PACKS[k]; return card('pack_' + k, p.name, p.text, price(p.cost), save.coins >= p.cost, 'pack:' + k); }).join('') + oddsTable()
    : tab === 'pet' ? Object.keys(E.PETS).sort((a, b) => tierOf(a) - tierOf(b)).map(id => { const own = save.owned[id] !== undefined, t = tierInfo(id); return `<div class="item ${own ? '' : 'unk'}" style="box-shadow:inset 0 0 0 4px ${t.color}"><img alt="" src="${thumbs[(own ? 'pet_' : 'unk_') + id]}"><b>${own ? petInfo(id).name : '???'}</b><small>${own ? GADGET[id][0] + ': ' + GADGET[id][1].toLowerCase() : 'Not found yet'}</small><i class="tier" style="background:${t.color}${t.name === 'Legendary' ? ';color:#fff' : ''}">${t.name}</i>${own ? `<button data-a="pet:${id}" ${save.pet === id ? 'disabled' : ''}>${save.pet === id ? 'Equipped' : 'Equip'}</button>` : ''}</div>`; }).join('')
    : tab === 'wear' ? E.WEAR.map(w => { const own = save.closet.includes(w.id); return card(w.id, w.name, own ? 'Yours' : 'Just for looks', save.wear === w.id ? 'Wearing' : own ? 'Wear' : price(w.cost), save.wear !== w.id && (own || save.coins >= w.cost), 'wear:' + w.id); }).join('')
    : tab === 'home' ? E.DECOR.map((n, i) => card('decor' + i, n, i < save.decor ? 'In your house' : i > save.decor ? 'Unlocks after ' + E.DECOR[i - 1].toLowerCase() : 'Brightens up the house', i < save.decor ? 'Bought' : price(E.decorCost(i)), i === save.decor && save.coins >= E.decorCost(i), 'home:' + i)).join('')
    : E.GOALS.map(([k, n]) => { const l = save.goal[k] || 0, a = save.life[k] || 0, b = E.target(l); return `<div class="item goal"><b>${n}</b><small>${a} of ${b}, pays ${E.prize(l)} coins</small><div class="bar"><i style="width:${Math.min(100, a / b * 100)}%"></i></div></div>`; }).join('');
}
const chance = (min, i) => i < min ? 0 : E.TIERS[i].n / E.TIERS.slice(min).reduce((s, t) => s + t.n, 0);
const odds = p => !p ? 'none' : p >= .01 ? (p * 100).toFixed(p > .1 ? 0 : 1) + '%' : '1 in ' + Math.round(1 / p).toLocaleString();
const oddsTable = () => `<div class="odds"><b>Your chances, per pet</b><p>A pack's last pet is its best one. No Epic or better in ${E.PITY} pets? The next one is guaranteed (${Math.max(0, E.PITY - save.dry)} to go). Repeats pay coins and grow your pet. Packs only ever cost coins you earn by playing.</p><div class="head"><span>Tier</span><span>Any</span><span>Pack's best</span><span>Deluxe best</span></div>${E.TIERS.map((t, i) => `<div style="background:${t.color}${t.name === 'Legendary' ? ';color:#fff' : ''}"><span>${t.name}</span><span>${odds(chance(0, i))}</span><span>${odds(chance(1, i))}</span><span>${odds(chance(2, i))}</span></div>`).join('')}</div>`;
function buy(kind, id) {
  if (kind === 'pet') { if (save.owned[id] === undefined) return; save.pet = id; coolT = 0; setPet(); tune(659, 880); store(); return shelf(); }
  if (kind === 'pack') { const p = E.PACKS[id]; if (!p?.cost || save.coins < p.cost) return; save.coins -= p.cost; ev.spent += p.cost; ev.bought++; closeShop(); return openPack(id, true); }
  const pay = c => { if (save.coins < c) return false; save.coins -= c; ev.spent += c; ev.bought++; return true; };
  if (kind === 'up') { const u = E.UPS.find(u => u.id === id), l = up(id); if (l >= u.max || !pay(u.cost[l])) return; save.up[id] = l + 1; hp = 3 + up('heart'); }
  if (kind === 'boost') { const b = E.BOOSTS.find(b => b.id === id); if (save.bag[id] || !pay(b.cost)) return; save.bag[id] = 1; }
  if (kind === 'wear') { const w = E.WEAR.find(w => w.id === id); if (!save.closet.includes(id)) { if (!pay(w.cost)) return; save.closet.push(id); } save.wear = id; dress(); }
  if (kind === 'home') { if (+id !== save.decor || !pay(E.decorCost(save.decor))) return; const i = save.decor++, q = [[-6, 3.2], [6, 3.4], [-3.4, 1], [3.4, 1], [-6, 7], [6, 7]][i], d = Props.decor(i); d.position.set(L.hx + q[0], 0, q[1]); L.g.add(d); }
  tune(659, 880, 1175); buzz([15, 30, 25]); bump($('bank')); store(); shelf(); hud();
}
const openShop = k => { if (TABS.some(a => a[0] === k)) tab = k; if (phase !== 'home' || shopOpen) return; thumb(); shopOpen = true; stick = { x: 0, y: 0 }; tallyT = 0; $('tally').hidden = true; shelf(); $('shop').hidden = false; $('shopx').focus(); };
const closeShop = () => { shopOpen = false; $('shop').hidden = true; pads(); L.pads.forEach(p => { if (p.shop) { p.used = 1; p.k = 1; } }); };
$('bshop').onclick = () => openShop(); $('shopx').onclick = closeShop; $('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; shelf(); $('shelf').scrollTop = 0; } };
$('shelf').onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) buy(...b.dataset.a.split(':')); };
const padShop = hit => { const a = [...$('shop').querySelectorAll('button:not([disabled])')], i = a.indexOf(document.activeElement), go = d => a[(i + d + a.length) % a.length]?.focus(); if (hit(1) || hit(9)) closeShop(); else if (hit(0)) document.activeElement?.click?.(); else if (hit(15) || hit(13)) go(1); else if (hit(14) || hit(12)) go(-1); };

/* ---------- gifts: decide, save, then show ---------- */
function pull(min) { // one pet. Odds come straight from the tier supply numbers
  if (save.dry >= E.PITY) min = Math.max(min, E.PITY_TIER); const ts = E.TIERS.slice(min); let x = R() * ts.reduce((s, t) => s + t.n, 0), tier = min; for (const t of ts) { if ((x -= t.n) < 0) break; tier++; } tier = Math.min(tier, E.TIERS.length - 1);
  save.dry = tier >= E.PITY_TIER ? 0 : save.dry + 1; const id = pick(Object.keys(E.PETS).filter(i => tierOf(i) === tier)), dup = save.owned[id] !== undefined;
  if (dup) { save.owned[id] += 40 * (tier + 1); save.coins += E.DUP[tier]; } else save.owned[id] = 0; life('opened'); return { id, tier, dup };
}
const rs = new THREE.Scene(), rc = new THREE.PerspectiveCamera(34, 1, .1, 60); rs.background = new THREE.Color('#2b1d5c');
{ const l = new THREE.DirectionalLight('#fff0d8', 2.3); l.position.set(-3, 6, 5); rs.add(new THREE.HemisphereLight('#fff', '#8a6fe0', 1.7), l); }
function openPack(kind, back) {
  const items = E.PACKS[kind].slots.map(pull); ev.opened = (ev.opened || 0) + items.length; store(); setPet(); pads();
  rv = { kind, back, items, i: -1, at: 'wait', k: 0, g: Packs.gift(kind), st: Packs.stage('#ffffff'), t: 0 }; rs.add(rv.g, rv.st);
  $('game').style.visibility = 'hidden'; $('reveal').hidden = false; $('rtier').textContent = ''; $('rname').textContent = E.PACKS[kind].name; $('rinfo').textContent = 'Tap to open'; $('requip').hidden = $('rnext').hidden = true; stick = { x: 0, y: 0 };
}
function advance() {
  if (!rv || rv.at === 'shake' || (rv.at === 'show' && rv.k < .7)) return;
  if (rv.i + 1 >= rv.items.length) return closeReveal();
  rv.i++; rv.k = 0; rv.at = 'shake'; const it = rv.items[rv.i]; rv.long = calm ? .3 : .7 + it.tier * .22; rv.tick = 0;
  if (rv.pet) { rs.remove(rv.pet); rv.pet = null; } if (rv.conf) { rs.remove(rv.conf); rv.conf = null; } $('rtier').textContent = $('rname').textContent = $('rinfo').textContent = ''; $('requip').hidden = $('rnext').hidden = true;
}
function show() {
  const it = rv.items[rv.i], T = E.TIERS[it.tier]; rv.at = 'show'; rv.k = 0; rv.pet = Pets.make(it.id, it.dup ? stageOf(save.owned[it.id]) : 1); rs.add(rv.pet); rv.st.userData.tint(T.color); if (it.tier && !calm) { rv.conf = Packs.confetti(T.color); rv.conf.position.y = 1.2; rs.add(rv.conf); }
  $('rtier').textContent = T.name; $('rtier').style.background = T.color; $('rtier').style.color = T.name === 'Legendary' ? '#fff' : ''; $('rname').textContent = petInfo(it.id).name; $('rinfo').textContent = it.dup ? `You have this one: +${E.DUP[it.tier]} coins, and it grew` : `New! ${GADGET[it.id][0]}: ${GADGET[it.id][1].toLowerCase()}`;
  $('requip').hidden = save.pet === it.id; $('requip').textContent = 'Equip'; $('requip').disabled = false; $('rnext').hidden = false; $('rnext').textContent = rv.i + 1 < rv.items.length ? `Next (${rv.items.length - rv.i - 1} left)` : 'Done';
  tune(...[523, 659, 784, 1047, 1319, 1568, 1760, 2093].slice(0, 2 + it.tier)); buzz(it.tier > 2 ? [40, 40, 40, 40, 120] : 30);
}
function closeReveal() { if (!rv) return; for (const o of [rv.g, rv.st, rv.pet, rv.conf]) o && rs.remove(o); const back = rv.back; rv = null; $('reveal').hidden = true; $('game').style.visibility = ''; hud(); if (back) openShop('pack'); }
function reveal(dt) {
  rv.t += dt; rv.k += dt; const it = rv.items[rv.i]; let power = .12;
  if (rv.at === 'wait') rv.g.userData.shake(calm ? 0 : Math.max(0, Math.sin(rv.t * 2.4)) * .35);
  if (rv.at === 'shake') { const f = rv.k / rv.long; power = .12 + f * .4; if (rv.i === 0) rv.g.userData.shake(calm ? 0 : f); if (f > .35) rv.st.userData.tint(E.TIERS[it.tier].color); if ((rv.tick -= dt) < 0) { rv.tick = .12; tone(300 + f * 500, .07, 'triangle', .05); } if (f >= 1) show(); }
  if (rv.at === 'show') { const f = Math.min(1, rv.k / .5); power = .35 + it.tier * .09; if (rv.i === 0) rv.g.userData.open(f); const s = 1.15 * (f < 1 ? 1 - Math.pow(1 - f, 3) * Math.cos(f * 7) : 1); rv.pet.scale.setScalar(Math.max(.01, s)); rv.pet.rotation.y = .3 + Math.sin(rv.t * .8) * .5; rv.pet.userData.anim(rv.t, rv.k < 2 ? 'happy' : 'idle'); rv.conf?.userData.anim(Math.min(rv.k, 2.5)); }
  rv.st.userData.anim(rv.t, Math.min(1, power)); const tall = cam.aspect < .8; rc.aspect = cam.aspect; rc.position.set(0, 2.3, tall ? 8.6 : 6.4); rc.lookAt(0, tall ? .75 : .85, 0); rc.updateProjectionMatrix(); renderer.render(rs, rc);
}
$('reveal').onclick = e => { if (!e.target.closest('button')) advance(); }; $('rnext').onclick = advance;
$('requip').onclick = () => { save.pet = rv.items[rv.i].id; coolT = 0; setPet(); pads(); store(); $('requip').textContent = 'Equipped'; $('requip').disabled = true; tune(659, 988); };

/* ---------- update ---------- */
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
function step(dt) {
  if (freeze > 0) { freeze -= dt; return; }
  tallyT -= dt; if (tallyT < 0) $('tally').hidden = true;
  if (phase === 'out') { pads2(); outT -= dt; msgT = 1; P.m.userData.anim(t, 'stun'); coinsStep(dt); if (outT < 0) finish('out'); return; }
  const gp = pads2() || { x: 0, y: 0 }; let x = (keys.r || 0) - (keys.l || 0) + stick.x + gp.x, y = (keys.d || 0) - (keys.u || 0) + stick.y + gp.y, q = Math.hypot(x, y); if (q > 1) { x /= q; y /= q; q = 1; }
  dashT -= dt; dashing -= dt; hurt -= dt; boost -= dt; scout -= dt; coolT -= dt; shake -= dt; msgT -= dt; tipT -= dt; if (msgT < 0) $('msg').firstElementChild.textContent = ''; if (tipT < 0) $('tip').hidden = true;
  const sneak = keys.s || q < .55, stunned = hurt > 1.4; let sp = stunned ? 0 : (sneak ? SNEAK * (q > .05 ? 1 : 0) : SPEED * (1 + up('boots') * .04) * q) * (boost > 0 ? 1.55 : 1);
  if (q > .05) P.dir = Math.atan2(x, y);
  if (dashing > 0) { sp = 17; for (const o of L.solids) if (o.g && Math.hypot(o.x - P.x, o.z - P.z) < 1.75) { L.solids.splice(L.solids.indexOf(o), 1); L.g.remove(o.g); burst(o.x, o.z, '#c98b5a', 16); spill(o.x, o.z, 1 + (R() * 3 | 0), R() < .05 ? 1 : 0); ev.smashed++; life('smashed'); shake = .2; tone(130, .16, 'square', .1, .5); buzz(22); break; } }
  P.x += Math.sin(P.dir) * sp * dt; P.z += Math.cos(P.dir) * sp * dt; collide(P, .42); P.v = sp;
  P.m.position.set(P.x, 0, P.z); P.m.rotation.y = turn(P.m.rotation.y, P.dir, dt * 16); P.m.userData.anim(t, stunned ? 'stun' : dashing > 0 ? 'dash' : sp > .2 ? 'walk' : 'idle'); P.m.visible = !(hurt > 0 && hurt < 1.4 && Math.sin(t * 40) > 0);
  const last = P.trail[0]; if (!last || Math.hypot(last.x - P.x, last.z - P.z) > .25) { P.trail.unshift({ x: P.x, z: P.z }); P.trail.length = Math.min(P.trail.length, 60); }
  const chase = (o, k, r) => { const p = P.trail[Math.min(k, P.trail.length - 1)]; const d = Math.hypot(p.x - o.x, p.z - o.z), mv = d > .15; if (mv) { o.dir = Math.atan2(p.x - o.x, p.z - o.z); o.x += (p.x - o.x) * Math.min(1, dt * r); o.z += (p.z - o.z) * Math.min(1, dt * r); } o.m.position.x = o.x; o.m.position.z = o.z; o.m.rotation.y = turn(o.m.rotation.y, o.dir || 0, dt * 10); return mv && sp > .2; };
  const pw = chase(pet, 5, 9); pet.m.userData.anim(t, pw ? 'walk' : 'idle');
  const here = P.z > 0 ? -1 : cellOf(P.x, P.z);

  // home room pads fill while you stand on them
  if (phase === 'home') {
    if (save.gifts > 0 && (giftT -= dt) < 0) { save.gifts--; return openPack('post'); }
    ev.home += dt;
    for (const p of L.pads) { const pd = Math.hypot(p.x - P.x, p.z - P.z), on = pd < .95; if (!p.cost && !p.shop) p.l.visible = pd < 1.3; if (on && p.cost > save.coins) { if (!p.told) { p.told = 1; tip('You need ' + (p.cost - save.coins) + ' more coins'); } continue; } if (!on) p.told = 0; p.k = clamp(p.k + (on ? dt * 2 : -dt * 3), 0, 1); p.f.scale.set(.01 + p.k, 1, .01 + p.k); if (p.k >= 1 && p.shop) { if (!p.used) { p.used = 1; p.fn(); } continue; } if (p.k < .2) p.used = 0; if (p.k >= 1) { save.coins -= p.cost; ev.spent += p.cost; ev.bought++; p.fn(); if (pet.id !== save.pet) { burst(pet.x, pet.z, '#fffaf2'); coolT = 0; } pads(); setPet(); store(); break; } }
    if (P.z < -.6) { phase = 'run'; say('Go!'); tallyT = 0; { const b = save.bag; shield = !!b.shield; lucky = !!b.clover; if (b.hourglass) clock += 15; if (b.spyglass) scout = 10; save.bag = {}; } hud(); tune(523, 784); if (save.round === 1) tip('Grab coins and find the giggling ornaments: they are snowcaps'); L.solids.push({ x: L.entry.x, z: 0, w: 2.8, d: .5 }); box(L.g, L.col[2], L.entry.x, .5, 0, 2.7, 1, .4); P.z = Math.min(P.z, -.75); }
  } else {
    ev.run += dt; if (sp < .2) ev.still += dt; else if (sneak) ev.sneak += dt; ev.streak = Math.max(ev.streak, combo); const was = clock; clock -= dt; if (clock < 10 && clock > 0 && Math.ceil(clock) !== Math.ceil(was)) tone(880, .06, 'square', .04); if (clock <= 0) return finish('bell');
    comboT -= dt; if (comboT < 0 && combo > 1) { combo = 1; hud(); }
    if (P.z < -L.R * S - .9) return finish('won');
    if (phase === 'open') { rainT -= dt; if (rainT < 0) { rainT = 6; const i = pick([...L.roofs.keys()].filter(i => i !== here)); treasure(i, 5); if (R() < .5) coin(mid(i).x, mid(i).z, 5); L.rain = mid(i); L.roofs[i].open = true; tone(1100, .2, 'sine', .07, 1.4); } }
    needT -= dt; if (!need && needT < 0) newNeed(here);
    spawnT -= dt; if (spawnT < 0) { spawnT = 14; if (L.grabs.length < L.maxG + (phase === 'open' ? 1 : 0)) addGrab(); }
  }
  // roofs
  L.roofs.forEach((r, i) => { if (!r.open) { if (i === here) r.open = true; else if (here >= 0) for (const e of L.adj[here]) if (e.to === i && Math.hypot(e.x - P.x, e.z - P.z) < 2.1) r.open = true; if (here < 0 && i === L.start && P.z < 2.2 && Math.abs(P.x - L.entry.x) < 2.5) r.open = true; if (r.open) tone(240, .1, 'triangle', .06, 1.6); } if (r.open && r.k < 1) { r.k = Math.min(1, r.k + dt * 3.2); r.m.position.y = TALL + .3 + r.k * 7; r.m.scale.setScalar(1 - r.k * .999); if (r.k === 1) r.m.visible = false; } });
  // snowcaps
  let line = 0; for (const c of L.caps) {
    if (c.state === 'hide') { c.m.position.set(c.x, 0, c.z); c.m.visible = L.roofs[c.i].open || scout > 0; c.m.userData.anim(t + c.x * 3, 'hide'); if (Math.hypot(c.x - P.x, c.z - P.z) < 1.35 && hurt < 1.4) { c.state = 'follow'; c.dir = 0; L.got++; ev.saved++; buzz(30); ev.firstFind ||= ev.run; award(c.x, c.z, 100); life('saved'); spill(c.x, c.z, 2); grow(8); burst(c.x, c.z, '#ff6f61'); tune(659, 988); if (L.got === L.goal) { openGate('Door\'s open!'); tip('Leave now for a bonus, or risk it for more coins'); } else if (L.got === L.caps.length) say('Found them all!'); hud(); } }
    else { c.m.visible = true; chase(c, 9 + line++ * 3, 8); c.m.userData.anim(t + line, 'follow'); } }
  coinsStep(dt, here);
  { const c = L.chest, d = Math.hypot(c.x - P.x, c.z - P.z); c.m.visible = L.roofs[c.i].open; if (!c.done) { c.k = clamp(c.k + (d < 1.7 ? dt * 1.8 : -dt), 0, 1); c.m.userData.open(c.k * .25); if (c.k >= 1) { c.done = true; spill(c.x, c.z + .8, 9 + Math.min(save.round, 11), 1 + (save.round > 4)); burst(c.x, c.z, '#ffc83d', 26); say('Treasure!'); tune(523, 659, 784, 1047, 1319); life('chests'); shake = .25; buzz([30, 40, 60]); } } else if (c.lid < 1) { c.lid = Math.min(1, c.lid + dt * 4); c.m.userData.open(c.lid); } }
  // pet need
  if (need) { need.m.userData.anim(t); if (Math.hypot(need.x - P.x, need.z - P.z) < 1.3) { L.g.remove(need.m); burst(need.x, need.z, '#4fd1c5', 14); need = null; ev.cared++; life('cared'); if (hp < 3 + up('heart')) { hp++; pop(P.x, P.z + 1, '+1 heart', '#ff8f86'); } spill(P.x, P.z, 3); needT = 11 + R() * 5; coolT = 0; award(pet.x, pet.z, 60, '#4fd1c5'); grow(30); pop(P.x, P.z - 1.4, 'Gadget ready!', '#4fd1c5'); tune(784, 988, 1175); } }
  for (const list of [L.lures, L.jam]) for (const o of [...list]) { o.t -= dt; o.m.userData.anim?.(t); if (o.t < 0) { L.g.remove(o.m); list.splice(list.indexOf(o), 1); } }
  for (const g of [...L.grabs]) grab(g, dt, sneak, here);
  for (const b of [...bits]) { b.l -= dt; b.vy -= 16 * dt; b.m.position.x += b.vx * dt; b.m.position.y = Math.max(.08, b.m.position.y + b.vy * dt); b.m.position.z += b.vz * dt; b.m.rotation.x += dt * 8; if (b.l < 0) { scene.remove(b.m); bits.splice(bits.indexOf(b), 1); } }
}
function newNeed(here) { // care items land a room or two away, so looking after your pet is part of the run
  if (here < 0) here = L.start; let rooms = L.adj[here].map(a => a.to); rooms = rooms.concat(rooms.flatMap(i => L.adj[i].map(a => a.to))).filter(i => i !== here); const i = rooms.length ? pick(rooms) : here, m = mid(i), kind = pick(Object.keys(NEED)), g = Props.pickup(kind), x = m.x + R() * 2 - 1, z = m.z + R() * 2 - 1;
  g.position.set(x, 0, z); L.g.add(g); need = { kind, x, z, i, m: g }; ev.needs++; pop(pet.x, pet.z, petInfo(pet.id).name + ' ' + NEED[kind], '#4fd1c5'); tone(700, .1); if (save.round < 3) tip('Follow the teal arrow: caring for your pet heals a heart'); hud();
}
function grab(g, dt, sneak, here) {
  const dx = P.x - g.x, dz = P.z - g.z, d = Math.hypot(dx, dz), los = here >= 0 && phase !== 'home' && phase !== 'out' && d < 14 && sees(g.x, g.z, P.x, P.z), jam = L.jam.some(j => Math.hypot(j.x - g.x, j.z - g.z) < 2.2), ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - g.dir), Math.cos(Math.atan2(dx, dz) - g.dir)));
  g.stun -= dt; let sp = 0, tx, tz;
  if (g.stun > 0) g.state = 'stun'; else if (g.state === 'stun') { g.state = 'walk'; g.path = []; }
  if (g.state === 'walk') { const view = los && d < 9 && ang < 1, hear = los && !sneak && P.v > 1 && d < 3.2; g.alert = clamp(g.alert + dt * (view ? 2.6 + skill * .25 : hear ? 1.1 : -.7), -2, 1); if (g.alert >= 1) { g.state = 'chase'; g.lost = 0; tone(520, .15, 'square', .06, 1.5); } }
  if (g.state === 'chase') { sp = Math.min(4.9 + save.round * .07 + skill * .22, 6.1); if (los) { g.lost = 0; tx = P.x; tz = P.z; g.seen = here; g.path = []; } else { g.lost += dt; if (!g.path.length) { if (g.lost > .1 && g.lost < .4) g.path = route(cellOf(g.x, g.z), g.seen ?? cellOf(g.x, g.z)); else if (g.lost > 1) { g.state = 'walk'; g.alert = 0; } } if (g.lost > 5) { g.state = 'walk'; g.alert = 0; g.path = []; } } }
  if (g.state === 'lure') { sp = 3.6; if (!L.lures.includes(g.lure)) { g.state = 'walk'; g.path = []; } else if (!g.path.length) { if (Math.hypot(g.lure.x - g.x, g.lure.z - g.z) > 1.2) { tx = g.lure.x; tz = g.lure.z; } } }
  if (g.state === 'walk') { sp = 2.2; if (!g.path.length) { g.wait -= dt; sp = 0; g.dir += Math.sin(t * 1.5 + g.x) * dt * 1.4; if (g.wait < 0) { g.wait = .5 + R() * 1.2; const i = cellOf(g.x, g.z), e = pick(L.adj[i].filter(a => a.to !== L.start).concat(L.adj[i].slice(0, 1))); g.path = [{ x: e.x, z: e.z }, mid(e.to)]; } } }
  if (tx === undefined && g.path.length && sp) { const p = g.path[0]; if (Math.hypot(p.x - g.x, p.z - g.z) < .4) g.path.shift(); else { tx = p.x; tz = p.z; } }
  if (jam) sp *= .2;
  if (tx !== undefined) { g.dir = turn(g.dir, Math.atan2(tx - g.x, tz - g.z), dt * 9); const a = Math.atan2(tx - g.x, tz - g.z); g.x += Math.sin(a) * sp * dt; g.z += Math.cos(a) * sp * dt; collide(g, .4); }
  g.m.position.set(g.x, 0, g.z); g.m.rotation.y = g.dir; g.m.userData.anim(t + g.wait, g.state); g.m.visible = scout > 0 || los || (d < 14 && here >= 0 && sees(g.x, g.z, P.x, P.z)); g.mark.visible = g.state === 'chase' || (g.state === 'walk' && g.alert > .2); g.mark.scale.setScalar(1); g.mark.scale.set(2.6 * (g.state === 'chase' ? 1 : .7), .65 * (g.state === 'chase' ? 1 : .7), 1);
  if (d < 1.2 && phase !== 'home') { if (jam || boost > 0 || g.state === 'stun' || g.state === 'lure' || (g.state !== 'chase' && (ang > 1 || dashing > 0))) tag(g); else if (hurt <= 0 && dashing <= 0) caught(g); }
}

/* ---------- draw ---------- */
const look = new THREE.Vector3(); let lastClock = '';
function arrow(el, x, z) { if (x === undefined) { el.hidden = true; return; } const [a, b] = toScreen(x, .5, z), w = innerWidth, h = innerHeight, cx = w / 2, cy = h / 2, dx = a - cx, dy = b - cy; if (a > 40 && a < w - 40 && b > 110 && b < h - 60) { el.hidden = false; el.style.transform = `translate(${a - 23}px,${b - 92 + Math.sin(t * 6) * 5}px) rotate(180deg)`; return; } const q = Math.min((cx - 40) / Math.abs(dx || 1), (cy - 150) / Math.abs(dy || 1)); el.hidden = false; el.style.transform = `translate(${cx + dx * q - 23}px,${cy + dy * q - 23}px) rotate(${Math.atan2(dx, -dy)}rad)`; }
function draw(dt) {
  const lx = P.x + Math.sin(P.dir) * P.v * .12, lz = P.z + Math.cos(P.dir) * P.v * .12, k = camSnap ? 1 : 1 - Math.exp(-dt * 5); camSnap = false; look.x += (lx - look.x) * k; look.z += (lz - look.z) * k;
  const s = !calm && shake > 0 ? shake * .6 : 0; cam.position.set(look.x + (R() - .5) * s, 14.5 * zoom, look.z + 9.5 * zoom + (R() - .5) * s); cam.lookAt(look.x, 0, look.z - .6); if (!running) { cam.position.set(look.x, 7.5, look.z + 9); cam.lookAt(look.x, -1.2, look.z + 1.2); }
  sun.position.set(look.x - 8, 18, look.z + 7); sun.target.position.set(look.x, 0, look.z);
  if (!calm) { const a = flakes.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (1.4 + i % 5 * .25); a.setY(i, y < 0 ? 14 : y); } a.needsUpdate = true; } flakes.position.set(look.x, 0, look.z);
  if (running) {
    const c = Math.max(0, Math.ceil(clock)), str = (c / 60 | 0) + ':' + String(c % 60).padStart(2, '0'); if (str !== lastClock) { $('clock').textContent = lastClock = str; $('clock').className = c < 15 ? 'low' : ''; }
    $('gad').style.setProperty('--p', clamp(100 - coolT / (14 * (1 - .13 * pet.stage) * (1 - up('charger') * .1)) * 100, 0, 100));
    let g = {}; if (phase === 'home') g = L.entry; else if (phase === 'open') g = L.exit; else if (scout > 0) { const h = L.caps.filter(c => c.state === 'hide').sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (h) g = h; }
    arrow($('ar0'), g.x, g.z); arrow($('ar1'), need?.x, need?.z);
  }
  renderer.render(scene, cam);
}
function start() { if (running) return; running = true; $('start').hidden = true; $('game').hidden = false; try { ac = new (window.AudioContext || webkitAudioContext)(); } catch (e) {} hud(); say('Round ' + save.round); tip(save.round > 1 ? 'Spend coins in the shop, or run straight through the door' : touchy ? 'Drag anywhere to run. Double-tap to dash' : 'Run through the door. The clock starts when you do'); }
$('go').onclick = start;
let prev = 0, demo = false;
const loop = now => { const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now; if (!demo) { if (rv && !pausedNow) { pads2(); if (rv) reveal(dt); requestAnimationFrame(loop); return; } if (running && !pausedNow && !shopOpen) { t += dt; step(dt); } else { pads2(); if (!running) { t += dt; P.m.userData.anim(t, 'idle'); pet.m.userData.anim(t, 'idle'); } } draw(dt); } requestAnimationFrame(loop); };
const boot = d => { if (d && d.owned) load(d); build(); $('go').disabled = false; $('go').textContent = 'Play'; requestAnimationFrame(loop); };
window.claude?.hot?.snapshot?.(() => save);
if (location.hash === '#test' && location.hostname === 'localhost') { demo = true; window.T = { step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { t += dt; if (rv && !T.hold) closeReveal(); step(dt); } }, draw, reveal, advance, openPack, pull, closeReveal, get rv() { return rv; }, start, gadget, doDash, finish, buy, openShop, E, build, report, keys, P, get L() { return L; }, get s() { return save; }, get st() { return { phase, clock, need, hurt, combo, coolT, pouch, hp }; }, route, cellOf, sees, setPet, get log() { return log; }, clear() { log = []; fresh(); } }; }
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
