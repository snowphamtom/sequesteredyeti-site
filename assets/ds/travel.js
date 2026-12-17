/* Monsters Ink design system: travel.js
   Moving between neighbouring pages in a series, the way a gallery visitor would.
   - Arrow keys (left/right) follow the pager's rel="prev"/rel="next" links.
   - A clear horizontal swipe on a touch screen does the same (left = next), never from the screen edge,
     never while zoomed in, and never while a dialog or popover is open.
   - Cross-document view transitions are given a direction (types "ds-fwd"/"ds-back"), so the page slides
     the way you moved, including on Back and Forward. Unsupported browsers just navigate.
   Pages opt in with <nav data-travel> holding a[rel=prev] and a[rel=next]. */
(function(){
  var nav = document.querySelector('[data-travel]');
  if (!nav) return;
  var prev = nav.querySelector('a[rel~="prev"]'), next = nav.querySelector('a[rel~="next"]');
  function busy(){ return !!document.querySelector('dialog[open]') || !!document.querySelector(':popover-open'); }
  function go(a){ if (a && !busy()) a.click(); }
  addEventListener('keydown', function(e){
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|IFRAME|VIDEO|AUDIO)$/.test(t.tagName))) return;
    var a = e.key === 'ArrowLeft' ? prev : next;
    if (a && !busy()) { e.preventDefault(); a.click(); }
  });
  var x0 = null, y0 = 0, t0 = 0;
  addEventListener('touchstart', function(e){
    x0 = null;
    if (e.touches.length !== 1 || busy()) return;
    if (window.visualViewport && visualViewport.scale > 1.01) return;
    var p = e.touches[0];
    if (p.clientX < 24 || p.clientX > innerWidth - 24) return;
    x0 = p.clientX; y0 = p.clientY; t0 = Date.now();
  }, {passive:true});
  addEventListener('touchend', function(e){
    if (x0 === null) return;
    var p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0; x0 = null;
    if (Date.now() - t0 > 700 || Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    go(dx < 0 ? next : prev);
  }, {passive:true});
  addEventListener('touchcancel', function(){ x0 = null; }, {passive:true});
  /* direction for the view transition, on both sides of the navigation */
  function same(u, a){ try { return !!a && new URL(u, location.href).pathname === new URL(a.href).pathname; } catch(_){ return false; } }
  addEventListener('pageswap', function(e){
    if (!e.viewTransition || !e.activation || !e.activation.entry) return;
    var u = e.activation.entry.url;
    if (same(u, next)) e.viewTransition.types.add('ds-fwd'); else if (same(u, prev)) e.viewTransition.types.add('ds-back');
  });
  addEventListener('pagereveal', function(e){
    if (!e.viewTransition || !window.navigation || !navigation.activation || !navigation.activation.from) return;
    var u = navigation.activation.from.url;
    if (same(u, prev)) e.viewTransition.types.add('ds-fwd'); else if (same(u, next)) e.viewTransition.types.add('ds-back');
  });
})();
