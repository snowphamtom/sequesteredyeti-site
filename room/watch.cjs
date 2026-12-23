// The keeper of the room: walks through every page of the live site as a phone would, and writes down what it found.
//   node room/watch.cjs [--base https://sequesteredyeti.art] [--only /racing/,/film/] [--shots DIR]
// Writes room/state.json: the doors the room can offer (title, description, path) and what is broken.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const root = path.join(__dirname, '..'), base = arg('--base', 'https://sequesteredyeti.art'), only = arg('--only', ''), shots = arg('--shots', '');
const CLOSED = new Set(['inferno', '.git', '.github', 'node_modules', 'room']);          // inferno is closed to everyone, and the room does not lead to itself
const pages = [];
(function walk(dir, at) {
  const here = fs.readdirSync(dir, { withFileTypes: true });
  if (here.some(e => e.name === 'index.html' && e.isFile())) pages.push(at);
  for (const e of here) if (e.isDirectory() && !(at === '/' && CLOSED.has(e.name))) walk(path.join(dir, e.name), at + e.name + '/');
})(root, '/');
pages.push('/room/rig/');
const plain = t => t.replace(/&(amp|quot|lt|gt|mdash|ndash|middot|#39|rsquo|times);/g, (_, k) => ({ amp: '&', quot: '"', lt: '<', gt: '>', mdash: '—', ndash: '–', middot: '·', '#39': "'", rsquo: '’', times: '×' })[k]).trim();
const list = only ? only.split(',') : pages.sort();

(async () => {
  const browser = await chromium.launch(), out = [], todo = [...list];
  const visit = async at => {
    const cx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), p = await cx.newPage(), r = { at, wrong: [] };
    const say = t => { t = String(t).replace(/\s+/g, ' ').slice(0, 140); if (r.wrong.length < 5 && !r.wrong.includes(t)) r.wrong.push(t); };
    p.on('pageerror', e => say('script: ' + e.message));
    p.on('dialog', d => d.dismiss().catch(() => {}));
    p.on('response', a => { if (a.status() >= 400 && a.url().startsWith(base)) say(`${a.status()} ${new URL(a.url()).pathname}`); });
    try {
      const got = await cx.request.get(base + at, { timeout: 30000 }), head = await got.text(), of = re => (head.match(re) || [])[1] || '';      // a heavy world may never settle here without a graphics card, so its name is read first
      if (!got.ok()) { r.down = true; say('answers ' + got.status()); }
      r.title = plain(of(/<title>([^<]*)<\/title>/i)); r.about = plain(of(/<meta name=["']description["'] content="([^"]*)"/i)); r.hidden = /<meta name=["']robots["'] content="[^"]*noindex/i.test(head);
      const a = await p.goto(base + at, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (!a.ok()) r.down = true;
      await p.waitForLoadState('load', { timeout: 20000 }).catch(() => { r.slow = true; });
      await p.waitForTimeout(1200);
      const read = p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth }));
      Object.assign(r, await Promise.race([read, new Promise((_, no) => setTimeout(() => no(Error('too busy to answer in 20 s')), 20000))]));
      if (shots) await p.screenshot({ path: path.join(shots, (at.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home') + '.jpg'), type: 'jpeg', quality: 70, timeout: 30000 }).catch(() => {});
    } catch (e) { const t = e.message.split('\n')[0]; if (/too busy|Timeout/.test(t) && r.title) r.slow = true; else { say(t); r.down = true; } }
    await cx.close().catch(() => {}); out.push(r);
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) await visit(todo.shift()); }));
  await browser.close(); out.sort((a, b) => a.at < b.at ? -1 : 1);
  const mend = out.filter(r => r.down || r.wrong.length || r.over > 8).map(r => ({ at: r.at, ...(r.down && { down: true }), ...(r.over > 8 && { wide: Math.round(r.over) }), ...(r.wrong.length && { wrong: r.wrong }) }));
  const doors = out.filter(r => !r.down && !r.hidden && r.title && r.at !== '/').map(r => ({ at: r.at, title: r.title.slice(0, 90), about: (r.about || '').slice(0, 200) }));
  const state = { at: new Date().toISOString().slice(0, 16) + 'Z', opened: out.length, heavy: out.filter(r => r.slow && !r.down).map(r => r.at), mend, doors };
  if (!only) fs.writeFileSync(path.join(__dirname, 'state.json'), JSON.stringify(state, null, 1) + '\n');
  console.log(`opened ${out.length}, ${doors.length} doors, ${mend.length} to mend, ${state.heavy.length} heavy`);
  for (const m of mend) console.log(`- ${m.at} ${m.down ? 'DOWN ' : ''}${m.wide ? `${m.wide}px too wide ` : ''}${(m.wrong || []).join(' | ')}`);
})();
