// Light and stone answer the pointer. Nothing here loads anything or remembers anyone.
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, hero = document.querySelector('.hero');
if (!still && hero) {
  hero.addEventListener('pointermove', e => { const b = hero.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height, s = hero.style; hero.classList.add('near');
    s.setProperty('--px', (0.5 - x) * 20 + 'px'); s.setProperty('--py', (0.5 - y) * 13 + 'px'); s.setProperty('--sx', (x - 0.5) * 22 + 'px'); s.setProperty('--mx', x * 100 + '%'); s.setProperty('--my', y * 100 + '%'); });
  hero.addEventListener('pointerleave', () => { hero.classList.remove('near'); for (const k of ['--px', '--py', '--sx']) hero.style.setProperty(k, '0px'); });
}
document.addEventListener('pointermove', e => { const c = e.target.closest?.('.living'); if (!c) return; const b = c.getBoundingClientRect(); if (!still) { c.style.setProperty('--lx', (0.5 - (e.clientX - b.left) / b.width) * 20 + 'px'); c.style.setProperty('--ly', (0.5 - (e.clientY - b.top) / b.height) * 13 + 'px'); } c.style.setProperty('--mx', (e.clientX - b.left) / b.width * 100 + '%'); c.style.setProperty('--my', (e.clientY - b.top) / b.height * 100 + '%'); }, { passive: true });
