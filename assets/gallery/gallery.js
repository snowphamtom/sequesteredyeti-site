/* Sequestered Yeti gallery: poster-first loops. A video only loads when it is near the viewport,
   never under reduced motion or Save-Data, pauses offscreen, and every loop has a pause control. */
(function(){
  /* interactive pieces open in place (bound first, so Play works under Reduce Motion and Save-Data too) */
  document.querySelectorAll('[data-enter]').forEach(function(btn){ btn.addEventListener('click', function(){
    var m = btn.parentElement, f = document.createElement('iframe');
    f.src = btn.dataset.enter; f.title = btn.dataset.title || 'Interactive piece'; f.allow = 'autoplay; fullscreen'; f.setAttribute('allowfullscreen', '');
    m.appendChild(f); btn.remove(); f.focus();
  }); });
  var rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sd = navigator.connection && navigator.connection.saveData;
  if (rm || sd) { document.querySelectorAll('.mtoggle').forEach(function(b){ b.hidden = true; }); return; }
  /* On a slow link (Network Information effectiveType 2g or 3g, where the browser reports it) loops start paused:
     the poster is the piece, and the control reads Play motion and plays on request. A choice made this visit wins. */
  var et = (navigator.connection && navigator.connection.effectiveType) || '';
  var paused = /2g|3g/.test(et);
  try { var pref = sessionStorage.getItem('sy-motion'); if (pref) paused = pref === 'off'; } catch(e){}
  var vids = [].slice.call(document.querySelectorAll('video[data-src]'));
  var small = innerWidth < 760;
  /* AV1 phone cut only where the device decodes it smoothly in hardware (Media Capabilities); otherwise H.264. */
  var av1 = (small && navigator.mediaCapabilities && navigator.mediaCapabilities.decodingInfo)
    ? navigator.mediaCapabilities.decodingInfo({type:'file', video:{contentType:'video/mp4; codecs="av01.0.04M.08"', width:720, height:406, bitrate:400000, framerate:30}})
        .then(function(r){ return !!(r.supported && r.smooth && r.powerEfficient); }, function(){ return false; })
    : Promise.resolve(false);
  /* Portrait phone cut (hero only): a tall screen shows only the centre of the 16:9 film, so it gets that centre
     at native resolution. 450x720 covers any box up to 0.625 wide-to-tall by height, framed like the poster. */
  function tall(v){ return !!v.dataset.srcTall && v.clientHeight > 0 && v.clientWidth / v.clientHeight <= 0.625; }
  function pick(v, ok){ return small ? ((tall(v) && v.dataset.srcTall) || (ok && v.dataset.srcSmAv1) || v.dataset.srcSm || v.dataset.src) : v.dataset.src; }
  /* If the screen turns wide after the tall cut loaded, fade back to the poster until it turns tall again. */
  function away(v){ return !!v.dataset.srcTall && v.src.indexOf(v.dataset.srcTall) > -1 && v.clientWidth / v.clientHeight > 0.7; }
  function load(v){ if (v.src || v.dataset.loading) return Promise.resolve(); v.dataset.loading = '1';
    return av1.then(function(ok){ v.src = pick(v, ok); v.addEventListener('playing', function(){ v.classList.add('on'); }, {once:true}); }); }
  function play(v){ if (paused) return; load(v).then(function(){ if (paused || !v.src) return; if (away(v)) { v.pause(); v.classList.remove('on'); return; } if (v.readyState > 2) v.classList.add('on'); var r = v.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return; var p = v.play(); if (p && p.catch) p.catch(function(){}); }); }
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){ var v = e.target; if (e.isIntersecting) play(v); else if (v.src) v.pause(); });
  }, {rootMargin:'200px 0px'});
  function start(){ vids.forEach(function(v){ io.observe(v); }); }
  var rz = 0; addEventListener('resize', function(){ if (rz) return; rz = requestAnimationFrame(function(){ rz = 0;
    vids.forEach(function(v){ if (!v.src || !v.dataset.srcTall) return; if (away(v)) { v.pause(); v.classList.remove('on'); } else if (!paused && v.paused) play(v); }); }); }, {passive:true});
  if (document.readyState === 'complete') setTimeout(start, 300); else addEventListener('load', function(){ setTimeout(start, 300); });
  var ICON_P = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor"/></svg>';
  var ICON_G = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';
  function sync(){ document.querySelectorAll('.mtoggle').forEach(function(b){ b.innerHTML = paused ? ICON_G : ICON_P; b.setAttribute('aria-label', paused ? 'Play motion' : 'Pause motion'); b.setAttribute('aria-pressed', paused ? 'true' : 'false'); }); }
  document.querySelectorAll('.mtoggle').forEach(function(b){ b.addEventListener('click', function(ev){ ev.preventDefault(); ev.stopPropagation();
    paused = !paused; try { sessionStorage.setItem('sy-motion', paused ? 'off' : 'on'); } catch(e){}
    vids.forEach(function(v){ if (paused) { if (v.src) v.pause(); } else { var r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) play(v); } });
    sync(); }); });
  sync();
})();
/* tactile light: the sheen follows a fine pointer (mouse, trackpad, pen); one style write per frame at most. */
(function(){
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.piece').forEach(function(p){ var raf = 0, x = 50, y = 35;
    p.addEventListener('pointermove', function(e){ var r = p.getBoundingClientRect();
      x = (e.clientX - r.left) / r.width * 100; y = (e.clientY - r.top) / r.height * 100;
      if (!raf) raf = requestAnimationFrame(function(){ raf = 0; p.style.setProperty('--mx', x.toFixed(1) + '%'); p.style.setProperty('--my', y.toFixed(1) + '%'); });
    }, {passive:true});
  });
})();

/* all work: browsers without the popover API get a plain link home instead of a button that does nothing. */
(function(){
  if (HTMLElement.prototype.hasOwnProperty('popover')) return;
  document.querySelectorAll('[popovertarget]').forEach(function(b){ if (b.classList.contains('index-x')) return;
    var a = document.createElement('a'); a.className = 'pill'; a.href = '/'; a.textContent = 'All work'; b.replaceWith(a); });
  document.querySelectorAll('[popover]').forEach(function(p){ p.remove(); });
})();
