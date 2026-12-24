// The visual hive, one cell of it: opens its share of the pages on a phone and on a computer, and six judges look at each.
//   node hive/look.cjs --cell 0/8 --out DIR [--base https://sequesteredyeti.art] [--only /games/,/film/]
// Eye: is anything drawn. Frame: does it fit. Ink: can the words be read. Hand: can a thumb hit the buttons.
// Picture: do the images load and carry words. Door: is there a way out, and do links inside the page land somewhere.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const root = path.join(__dirname, '..'), base = arg('--base', 'https://sequesteredyeti.art'), out = arg('--out', '/tmp/hive'), [cell, of] = arg('--cell', '0/1').split('/').map(Number), only = arg('--only', '');
const CLOSED = new Set(['inferno', '.git', '.github', 'node_modules', 'room', 'hive']), pages = [];      // inferno is closed to everyone
(function walk(dir, at) {
  const here = fs.readdirSync(dir, { withFileTypes: true });
  if (here.some(e => e.name === 'index.html' && e.isFile())) pages.push(at);
  for (const e of here) if (e.isDirectory() && !(at === '/' && CLOSED.has(e.name))) walk(path.join(dir, e.name), at + e.name + '/');
})(root, '/');
const mine = only ? only.split(',') : pages.sort().filter((_, i) => i % of === cell);

const judge = () => {      // runs inside the page
  const said = {}, say = (who, what) => { (said[who] ||= []).length < 4 && !said[who].includes(what) && said[who].push(what); };
  const name = e => (e.textContent || e.getAttribute('aria-label') || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 40), W = document.documentElement.clientWidth, touch = matchMedia('(pointer:coarse)').matches;
  const seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 1 && e.getBoundingClientRect().height > 1;
  const over = document.documentElement.scrollWidth - W; if (over > 8 && getComputedStyle(document.documentElement).overflowX !== 'hidden' && !/hidden|clip/.test(getComputedStyle(document.body).overflowX)) say('Frame', `${Math.round(over)}px too wide`);
  const lum = c => { const f = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, rgb = s => /^rgba?\(/.test(s) ? s.match(/[\d.]+/g).map(Number) : null;
  const tree = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), done = new Set();
  for (let n, k = 0; (n = tree.nextNode()) && k < 4000; k++) {
    const e = n.parentElement; if (!n.data.trim() || done.has(e) || !seen(e)) continue; done.add(e);
    if (e.closest('svg,canvas,script,style,[aria-hidden=true],:disabled')) continue;
    const s = getComputedStyle(e), fg = rgb(s.color), size = parseFloat(s.fontSize);
    if (size < 10) say('Ink', `${size}px words: ${name(e)}`);
    if (!fg || (fg[3] ?? 1) < 1 || s.webkitTextFillColor !== s.color) continue;
    let bg = null; for (let p = e; p; p = p.parentElement) { const q = getComputedStyle(p); if (q.backgroundImage !== 'none' || q.position === 'fixed' || q.position === 'absolute' || q.opacity !== '1') { bg = null; break; } const c = rgb(q.backgroundColor); if (c && (c[3] ?? 1) === 1) { bg = c; break; } if (c && c[3] > 0) break; }
    if (!bg) continue;      // over a picture or a blend there is no single color to measure against, so nothing is claimed
    const a = lum(fg), b = lum(bg), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), need = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
    if (r < need) say('Ink', `contrast ${r.toFixed(1)} needs ${need}: ${name(e)}`);
  }
  if (touch) for (const e of document.querySelectorAll('button,[role=button],input:not([type=hidden]),select')) { if (!seen(e)) continue; const l = e.closest('label'), b = (l || e).getBoundingClientRect(); if (Math.min(b.width, b.height) < 24) say('Hand', `${Math.round(b.width)}×${Math.round(b.height)}px: ${name(e)}`); }
  for (const i of document.images) { if (i.complete && !i.naturalWidth && i.currentSrc) say('Picture', `did not load: ${new URL(i.currentSrc).pathname.slice(-60)}`); if (!i.hasAttribute('alt') && seen(i)) say('Picture', `no words for: ${(i.currentSrc || i.src).split('/').pop().slice(0, 50)}`); }
  for (const a of document.querySelectorAll('a[href^="#"]')) { const h = decodeURIComponent(a.getAttribute('href').slice(1)); if (h && h !== 'top' && !document.getElementById(h) && !document.getElementsByName(h).length) say('Door', `#${h} goes nowhere`); }
  if (location.pathname !== '/' && ![...document.querySelectorAll('a[href]')].some(a => a.origin === location.origin && a.pathname !== location.pathname)) say('Door', 'no way out');
  // which corners are empty enough for a small way home: nothing there to press or read
  const free = ['top left', 'top right', 'bottom left', 'bottom right'].filter(k => { const y0 = k.startsWith('top') ? 6 : innerHeight - 62, x0 = k.endsWith('left') ? 6 : W - 62;
    for (let y = 4; y < 56; y += 12) for (let x = 4; x < 56; x += 12) { const e = document.elementFromPoint(x0 + x, y0 + y); if (!e) continue; if (e.closest('a,button,input,select,label,summary,[role=button],[onclick],h1,h2,p,li,td,span')) return false; if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) return false; } return true; });
  return { said, free };
};

(async () => {
  fs.mkdirSync(path.join(out, 'cards'), { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), found = [], todo = [...mine];
  const shades = async (p, shot) => p.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const k = document.createElement('canvas'); k.width = 64; k.height = 36; const x = k.getContext('2d'); x.drawImage(i, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data, s = new Set(); for (let n = 0; n < d.length; n += 4) s.add(d[n] >> 3 << 10 | d[n + 1] >> 3 << 5 | d[n + 2] >> 3); return s.size; }, 'data:image/jpeg;base64,' + shot.toString('base64'));
  const blank = await (await b.newContext()).newPage();      // pictures are counted here, away from each page's own rules
  const visit = async at => {
    const html = fs.readFileSync(path.join(root, at, 'index.html'), 'utf8'), r = { at, card: /property=["']og:image["']/.test(html), hidden: /name=["']robots["'][^>]*noindex/i.test(html) || /http-equiv=["']refresh/i.test(html), wrong: {} };
    for (const [on, o] of [['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['computer', { viewport: { width: 1200, height: 630 } }]]) {
      const c = await b.newContext({ ...o, serviceWorkers: 'block' }), p = await c.newPage(); p.on('dialog', d => d.dismiss().catch(() => {}));
      try {
        await p.goto(base + at, { waitUntil: 'domcontentloaded', timeout: 30000 }); await p.waitForLoadState('load', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2000);
        const late = t => new Promise((_, no) => setTimeout(() => no(Error('too heavy to judge here')), t));
        const { said, free } = await Promise.race([p.evaluate(judge), late(25000)]);
        r.free = r.free ? r.free.filter(k => free.includes(k)) : free;
        for (const [who, l] of Object.entries(said)) for (const t of l) ((r.wrong[who] ||= {})[t] ||= []).push(on);
        const shot = await p.screenshot({ type: 'jpeg', quality: 82, timeout: 30000 }), n = await shades(blank, shot);
        fs.writeFileSync(path.join(out, 'cards', (at.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home') + `.${on}.jpg`), shot);
        if (n < 6) ((r.wrong.Eye ||= {})[`almost nothing drawn (${n} shades)`] ||= []).push(on); if (on === 'computer') r.shades = n;
      } catch (e) { r.heavy = true; r.note = e.message.split('\n')[0].slice(0, 100); }
      await c.close().catch(() => {});
    }
    found.push(r); fs.writeFileSync(path.join(out, `cell-${cell}.json`), JSON.stringify(found, null, 1));      // kept page by page, so a cell cut short still counts
  };
  await Promise.all(Array.from({ length: 3 }, async () => { while (todo.length) await visit(todo.shift()); }));
  await b.close(); console.log(`cell ${cell}: ${found.length} pages`);
})();
