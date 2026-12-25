// The settings menu, the controller picture and moving through menus with a controller.
(function () {
  const G = globalThis.G, T = G.t, save = T.save, g = G.state, $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const put = () => { T.keep(); apply(); };
  function apply() { document.body.dataset.marks = save.marks; if (G.sound.vol) G.sound.vol(save.vol); }

  // ---------- what can be set
  const pct = v => Math.round(v * 100) + '%';
  const SETS = {
    Controller: [
      ['psens', 'Look speed', .3, 2.5, .1, v => v.toFixed(1)], ['pads', 'Look speed when aiming', .3, 2.5, .1, v => v.toFixed(1)],
      ['assist', 'Aim help', ['Off', 'Light', 'Full']], ['adsTog', 'Aim', ['Hold the trigger', 'Press once']], ['invert', 'Flip up and down', ['Off', 'On']],
      ['rumble', 'Vibration', ['Off', 'On']], ['trig', 'Fire and aim with', ['Triggers', 'Bumpers']], ['sticks', 'Sticks', ['Left moves', 'Right moves']], ['dead', 'Stick dead zone', .04, .3, .02, pct]],
    Screen: [
      ['marks', 'On the screen', ['Nothing', 'Marks', 'Marks and numbers']], ['fov', 'View width', .85, 1.3, .05, pct], ['bright', 'Brightness', .6, 1.6, .1, pct], ['shake', 'Camera shake', 0, 1, .25, pct], ['vol', 'Sound', 0, 1, .1, pct]],
    Keyboard: [['sens', 'Mouse speed', .3, 2.5, .1, v => v.toFixed(1)], ['invert', 'Flip up and down', ['Off', 'On']]],
    Weapon: [], Rounds: []
  };
  const KEYS = [['Move', 'W A S D'], ['Look', 'Mouse'], ['Fire', 'Left button'], ['Aim', 'Right button'], ['Lean', 'Q and E'], ['Run', 'Shift'], ['Duck', 'C'], ['Jump', 'Space'], ['Reload', 'R'], ['Swap weapon', 'X or wheel'], ['Throw charge, then set it off', 'G, then G'], ['Elbow', 'V'], ['Settings', 'Esc']];
  let tab = 'Controller', open = false, row = 0;

  // ---------- the controller, drawn; each part lights up as it is pressed
  const B = (i, d) => `<g data-b="${i}">${d}</g>`, face = (i, x, y, t, c) => B(i, `<circle cx="${x}" cy="${y}" r="13" style="--c:${c}"/><text x="${x}" y="${y + 5.5}">${t}</text>`);
  const PIC = `<svg viewBox="0 0 400 262" aria-hidden="true">${B(6, '<path d="M92 40q2-32 26-34 20 0 22 26z"/><text x="117" y="29">LT</text>')}${B(7, '<path d="M308 40q-2-32-26-34-20 0-22 26z"/><text x="283" y="29">RT</text>')}${B(4, '<path d="M78 62q10-22 40-24l44 0-4 14q-44-4-80 10z"/>')}${B(5, '<path d="M322 62q-10-22-40-24l-44 0 4 14q44-4 80 10z"/>')}
<path class="body" d="M120 55q80-10 160 0 44 2 58 44 30 84 24 126-6 32-34 26-14-4-40-44-12-16-34-16H146q-22 0-34 16-26 40-40 44-28 6-34-26-6-42 24-126 14-42 58-44z"/>
<circle class="well" cx="118" cy="104" r="27"/>${B(10, '<circle id="ls" cx="118" cy="104" r="18"/>')}<circle class="well" cx="244" cy="158" r="27"/>${B(11, '<circle id="rs" cx="244" cy="158" r="18"/>')}
<path class="well" d="M148 134h16v16h16v16h-16v16h-16v-16h-16v-16h16z"/>${B(12, '<path d="M149 135h14v15h-14z"/>')}${B(13, '<path d="M149 166h14v15h-14z"/>')}${B(14, '<path d="M133 151h15v14h-15z"/>')}${B(15, '<path d="M164 151h15v14h-15z"/>')}
${face(3, 284, 78, 'Y', '#ffc53a')}${face(2, 259, 103, 'X', '#4aa3ff')}${face(1, 309, 103, 'B', '#ff4d43')}${face(0, 284, 128, 'A', '#5fce4a')}${B(8, '<circle cx="178" cy="104" r="7"/>')}${B(9, '<circle cx="222" cy="104" r="7"/>')}<circle class="well" cx="200" cy="76" r="11"/></svg>`;
  const jobs = () => { const s = save.trig, k = save.sticks; return [[[s ? 5 : 7], s ? 'RB' : 'RT', 'Fire'], [[s ? 4 : 6], s ? 'LB' : 'LT', 'Aim'], [s ? [6, 7] : [4, 5], s ? 'LT or RT' : 'LB or RB', 'Throw charge, then set it off'], [['ls'], 'Left stick', k ? 'Look' : 'Move'], [['rs'], 'Right stick', k ? 'Move' : 'Look'], [[10], 'Click left stick', 'Run, or lean left while aiming'], [[11], 'Click right stick', 'Elbow, or lean right while aiming'], [[14, 15], 'D-pad sides', 'Lean'], [[0], 'A', 'Jump'], [[1], 'B', 'Duck'], [[2], 'X', 'Reload'], [[3], 'Y', 'Swap weapon'], [[9], 'Menu', 'Settings']]; };

  // ---------- drawing the menu
  const list = (rows, cls) => { const d = el('dl', cls); for (const r of rows) { const w = el('div'); if (r[2]) w.dataset.on = r[2].join(); w.append(el('dt', '', r[0]), el('dd', '', r[1])); d.append(w); } return d; };
  function change(r, d, wrap) {
    const [k, , a, max, st] = r; if (Array.isArray(a)) { const n = a.length; let v = (+save[k]) + d; v = wrap ? (v + n) % n : Math.min(n - 1, Math.max(0, v)); save[k] = v; } else save[k] = Math.min(max, Math.max(a, +(save[k] + d * st).toFixed(3)));
    put(); const at = row; paint(); row = at; focus(); if (k === 'rumble' && save.rumble) T.buzz(.6, .6, 160);
  }
  function setRow(r) {
    const [k, name, a, max, , f] = r, li = el('div', 'row'); li.tabIndex = 0; li.dataset.k = k; li.setAttribute('role', 'group'); const many = Array.isArray(a), v = +save[k], b = (t, d, lab) => { const q = el('button', 'st', t); q.type = 'button'; q.tabIndex = -1; q.setAttribute('aria-label', lab + ' ' + name); q.disabled = d < 0 ? v <= (many ? 0 : a) + 1e-6 : v >= (many ? a.length - 1 : max) - 1e-6; q.onclick = () => { row = rows().indexOf(li); change(r, d); }; return q; };
    const val = el('span', 'val', many ? a[v] : f(v)); li.setAttribute('aria-label', name + ': ' + val.textContent); li.append(el('b', '', name), b('‹', -1, 'Lower'), val, b('›', 1, 'Raise')); li.go = d => change(r, d || 1, !d); return li;
  }
  const rows = () => [...$('#body').querySelectorAll('.row')];
  const focus = () => { const r = rows(); if (!r.length) return $('#tabs .sel').focus(); row = Math.min(r.length - 1, Math.max(0, row)); r[row].focus({ preventScroll: true }); r[row].scrollIntoView({ block: 'nearest' }); };
  function paint() {
    $('#tabs').replaceChildren(...Object.keys(SETS).map(n => { const b = el('button', n === tab ? 'sel' : '', n); b.type = 'button'; b.setAttribute('aria-pressed', n === tab); b.onclick = () => { tab = n; row = 0; paint(); }; return b; }));
    $('#set').dataset.tab = tab; $('#leave').hidden = g.mode === 'menu'; $('#keep').textContent = g.mode === 'menu' ? 'Back' : 'Keep playing';
    const top = $('#body').scrollTop, old = $('#body').dataset.t, L = el('div', 'sets'), R = el('div', 'info'); L.append(...SETS[tab].map(setRow));
    if (tab === 'Controller') { const p = el('p'); p.id = 'link'; const pic = el('div', 'pic'); pic.innerHTML = PIC; R.append(p, pic, list(jobs().map(j => [j[1], j[2], j[0]]), 'keys')); }
    if (tab === 'Keyboard') R.append(list(KEYS.map(k => [k[1], k[0]]), 'keys'));
    if (tab === 'Weapon') for (const [n, k, ok, how] of T.skins()) { const r = el('div', 'row skin s' + k + (save.skin === k ? ' on' : '')); r.tabIndex = 0; r.setAttribute('role', 'button'); r.append(el('b', '', n), el('span', 'val', save.skin === k ? 'In your hands' : ok ? '' : 'Opens with ' + how)); r.go = d => { if (d || !ok) return; row = rows().indexOf(r); save.skin = k; put(); paint(); focus(); }; r.onclick = () => r.go(0); L.append(r); }
    if (tab === 'Rounds') { const u = el('ul', 'plays'); for (const [id, a, b] of G.PLAYS) { const l = el('li', save.plays[id] ? 'got' : ''); l.append(el('b', '', a), el('span', '', b)); u.append(l); } L.append(u); L.classList.add('wide'); }
    $('#body').replaceChildren(L, R); $('#body').dataset.t = tab; $('#body').scrollTop = old === tab ? top : 0; light();
  }
  // shows the link to the controller and what is being pressed
  function light() {
    if (!open || tab !== 'Controller') return; const p = T.pad, l = $('#link'), t = p.on ? 'Connected' : p.blocked ? 'This window can’t reach controllers. Open the game in Chrome or Edge on a computer.' : 'Press any button on your Xbox controller'; if (l.textContent !== t) l.textContent = t; l.className = p.on ? 'yes' : '';
    const b = p.on ? p.raw : [], a = p.on ? p.axes : [0, 0, 0, 0], live = new Set(b.map((v, i) => v ? String(i) : '')); if (Math.hypot(a[0], a[1]) > .2) live.add('ls'); if (Math.hypot(a[2], a[3]) > .2) live.add('rs');
    for (const q of document.querySelectorAll('.pic [data-b]')) q.classList.toggle('hot', live.has(q.dataset.b)); for (const q of document.querySelectorAll('.info [data-on]')) q.classList.toggle('hot', q.dataset.on.split(',').some(i => live.has(i)));
    $('#ls').style.transform = `translate(${a[0] * 9}px,${a[1] * 9}px)`; $('#rs').style.transform = `translate(${a[2] * 9}px,${a[3] * 9}px)`;
  }
  function show() { open = true; row = 0; $('#set').hidden = false; document.body.classList.add('setting'); paint(); focus(); }
  function hide() { open = false; $('#set').hidden = true; document.body.classList.remove('setting'); if (g.mode === 'menu') $('#go').focus({ preventScroll: true }); }
  const back = () => g.mode === 'menu' ? hide() : T.resume();
  const turn = d => { const n = Object.keys(SETS); tab = n[(n.indexOf(tab) + d + n.length) % n.length]; row = 0; paint(); focus(); };
  const move = d => { const r = rows(); if (!r.length) { $('#body').scrollTop += d * 90; return; } const i = r.indexOf(document.activeElement); row = i < 0 ? 0 : i + d; focus(); };
  const act = d => { const r = rows()[row]; if (r && r.go) r.go(d); };
  G.ui = { show, hide, light, get open() { return open; }, get see() { return open && (tab === 'Screen' || tab === 'Weapon'); }, get test() { return open && tab === 'Controller'; }, scroll: d => { $('#body').scrollTop += d; }, tab: n => { tab = n; row = 0; paint(); },
    // one press from the controller: up, down, left, right, ok, back, lb, rb, menu
    press(k) {
      if (!open) { if (g.mode !== 'menu') return; const o = [$('#go'), $('#opt')], i = Math.max(0, o.indexOf(document.activeElement)); if (k === 'up' || k === 'left') o[0].focus(); else if (k === 'down' || k === 'right') o[1].focus(); else if (k === 'ok') o[i].click(); else if (k === 'menu') show(); return; }
      if (k === 'up') move(-1); if (k === 'down') move(1); if (k === 'left') act(-1); if (k === 'right') act(1); if (k === 'ok') act(0); if (k === 'lb') turn(-1); if (k === 'rb') turn(1); if (k === 'back' || k === 'menu') back(); if (k === 'leave' && g.mode !== 'menu') T.leave();
    } };
  $('#opt').onclick = show; $('#keep').onclick = back; $('#leave').onclick = () => T.leave();
  addEventListener('keydown', e => { if (!open) return; const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'back' }[e.code]; if (k) { e.preventDefault(); e.stopPropagation(); G.ui.press(k); } else if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement.classList.contains('row')) { e.preventDefault(); act(0); } }, true);
  document.addEventListener('focusin', e => { const i = open ? rows().indexOf(e.target) : -1; if (i >= 0) row = i; });
  apply();
})();
