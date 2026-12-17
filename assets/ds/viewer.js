/* Monsters Ink design system: viewer.js
   Opens any set of a[data-viewer] links in one full-screen <dialog>. Arrow keys, swipe and the on-screen buttons step through;
   Esc, the close button or a click outside the picture closes it and focus goes back to the link that opened it.
   With a view-transition-capable browser the still grows out of its thumbnail; under reduced motion it simply appears. */
(() => {
  const links = [...document.querySelectorAll('a[data-viewer]')];
  if (!links.length || typeof HTMLDialogElement !== 'function') return;
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const VT = 'ds-viewer-img';
  const svg = d => '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  const dlg = document.createElement('dialog');
  dlg.className = 'ds-viewer'; dlg.setAttribute('aria-label', 'Larger view');
  dlg.innerHTML = '<div class="ds-viewer__stage"></div><p class="ds-viewer__count" aria-live="polite"></p>' +
    '<button class="ds-viewer__btn ds-viewer__prev" type="button" aria-label="Previous image">' + svg('M10 3 5 8l5 5') + '</button>' +
    '<button class="ds-viewer__btn ds-viewer__next" type="button" aria-label="Next image">' + svg('M6 3l5 5-5 5') + '</button>' +
    '<button class="ds-viewer__btn ds-viewer__close" type="button" aria-label="Close">' + svg('M3.5 3.5l9 9M12.5 3.5l-9 9') + '</button>';
  document.body.append(dlg);
  const stage = dlg.querySelector('.ds-viewer__stage'), count = dlg.querySelector('.ds-viewer__count');
  if (links.length < 2) dlg.setAttribute('data-single', '');
  let i = 0, opener = null;
  const thumb = a => a.querySelector('img');
  const vt = fn => (document.startViewTransition && !rm.matches) ? document.startViewTransition(fn) : (fn(), null);

  function render(){
    const pic = links[i].querySelector('picture').cloneNode(true);
    pic.querySelectorAll('source').forEach(s => s.setAttribute('sizes', '100vw'));
    const img = pic.querySelector('img');
    img.removeAttribute('style'); img.removeAttribute('fetchpriority'); img.loading = 'eager'; img.style.viewTransitionName = VT;
    stage.replaceChildren(pic);
    count.textContent = (i + 1) + ' / ' + links.length;
  }
  function swapName(a, on){ const t = thumb(a); if (!t) return; if (on){ t.dataset.vtKeep = t.style.viewTransitionName || ''; t.style.viewTransitionName = VT; } else { t.style.viewTransitionName = t.dataset.vtKeep || ''; } }
  function open(n){
    i = n; opener = links[n];
    swapName(opener, true);
    const t = vt(() => { swapName(opener, false); render(); dlg.showModal(); });
    if (!t){ dlg.querySelector('.ds-viewer__close').focus(); }
    else t.finished.finally(() => dlg.querySelector('.ds-viewer__close').focus());
  }
  function close(){
    if (!dlg.open) return;
    const back = links[i];
    const done = () => { swapName(back, false); back.focus({ preventScroll: true }); };
    const shut = () => { stage.replaceChildren(); dlg.close(); };
    if (document.startViewTransition && !rm.matches){ document.startViewTransition(() => { shut(); swapName(back, true); }).finished.finally(done); }
    else { shut(); done(); }
  }
  function step(d){ if (links.length < 2) return; i = (i + d + links.length) % links.length; vt(render); }

  links.forEach((a, n) => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); open(n); }));
  dlg.querySelector('.ds-viewer__prev').addEventListener('click', () => step(-1));
  dlg.querySelector('.ds-viewer__next').addEventListener('click', () => step(1));
  dlg.querySelector('.ds-viewer__close').addEventListener('click', close);
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });           // Esc
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } });
  let x0 = null, swiped = false;
  stage.addEventListener('click', e => { if (swiped) { swiped = false; return; } if (e.target === stage) close(); });      // click outside the picture
  stage.addEventListener('pointerdown', e => { x0 = e.clientX; });
  stage.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 48) { swiped = true; step(dx < 0 ? 1 : -1); } });
})();
