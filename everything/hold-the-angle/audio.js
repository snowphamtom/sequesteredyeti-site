// All sound is made here from noise and sine partials.
(function () {
  const G = globalThis.G; let A = null, out, wet, nb, vol = .8; const S = G.sound = { on: true, vol(v) { vol = v; if (out) out.gain.value = v; } };
  S.start = () => {
    if (A) { A.resume(); return; } const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; A = S.ctx = new C(); out = A.createGain(); out.gain.value = vol; const c = A.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; out.connect(c).connect(A.destination);
    nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = A.createBuffer(2, A.sampleRate * 1.5, A.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); let l = 0; for (let i = 0; i < q.length; i++) { const t = i / A.sampleRate; l += (Math.random() * 2 - 1 - l) * (.75 * Math.exp(-t * 2.2) + .08); q[i] = l * Math.exp(-t * 4.6) * (t < .012 ? t / .012 : 1); } for (const [t, g] of [[.013, .5], [.021, .4], [.034, .32], [.05, .24]]) q[(t + k * .003) * A.sampleRate | 0] += g; }
    const v = A.createConvolver(); v.buffer = ir; wet = A.createGain(); wet.gain.value = .5; wet.connect(v).connect(out);
    const w = src(.0), f = flt('bandpass', 320, .5), g = A.createGain(); w.loop = true; g.gain.value = .012; w.connect(f).connect(g).connect(out); w.start();
  };
  const src = r => { const s = A.createBufferSource(); s.buffer = nb; s.playbackRate.value = r || 1; return s; }, flt = (t, f, q) => { const b = A.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q || .7; return b; };
  function at(p, muf) { const g = A.createGain(); let n = g; if (muf) { const f = flt('lowpass', muf); g.connect(f); n = f; } if (p) { const q = A.createPanner(); q.panningModel = 'HRTF'; q.distanceModel = 'inverse'; q.refDistance = 1.6; q.rolloffFactor = 1.1; q.positionX ? (q.positionX.value = p[0], q.positionY.value = p[1], q.positionZ.value = p[2]) : q.setPosition(...p); n.connect(q); n = q; } n.connect(out); n.connect(wet); return g; }
  function noise(d, t0, dur, vol, type, f0, f1, q) { const t = A.currentTime + t0, s = src(.8 + Math.random() * .4), f = flt(type, f0, q), g = A.createGain(); f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(f).connect(g).connect(d); s.start(t, Math.random()); s.stop(t + dur + .02); }
  function tone(d, t0, dur, vol, f0, f1, type) { const t = A.currentTime + t0, o = A.createOscillator(), g = A.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(g).connect(d); o.start(t); o.stop(t + dur + .02); }
  const P = {
    rifle(d) { noise(d, 0, .035, .9, 'highpass', 1800); noise(d, 0, .16, .8, 'lowpass', 3200, 260); tone(d, 0, .11, .9, 170, 44); noise(d, .03, .3, .16, 'bandpass', 900, 300, .8); },
    pistol(d) { noise(d, 0, .03, .8, 'highpass', 2400); noise(d, 0, .2, .7, 'lowpass', 4200, 240); tone(d, 0, .15, .8, 230, 50); noise(d, .04, .34, .15, 'bandpass', 1200, 340, .8); },
    bolt(d) { tone(d, 0, .16, .35, 1500, 320, 'triangle'); noise(d, 0, .12, .4, 'bandpass', 2600, 700, 1.5); tone(d, 0, .1, .5, 150, 60); },
    clink(d) { const b = 1900 + Math.random() * 500; [1, 1.51, 2.27, 3.4].forEach((k, i) => tone(d, 0, .2 / (1 + i * .5), .2 / (1 + i), b * k)); noise(d, 0, .015, .3, 'highpass', 5000); },
    step(d) { const b = 900 + Math.random() * 260; tone(d, 0, .07, .28, b); tone(d, 0, .05, .16, b * 2.7); noise(d, 0, .03, .3, 'bandpass', 1500, 600, 1); tone(d, 0, .06, .3, 110, 60); },
    walk(d) { noise(d, 0, .07, .22, 'lowpass', 500, 160); tone(d, 0, .05, .14, 95, 55); },
    shatter(d) { noise(d, 0, .05, .9, 'highpass', 3000); noise(d, .0, .45, .5, 'bandpass', 6500, 3200, .6); for (let i = 0; i < 26; i++) { const t = Math.pow(Math.random(), 2.2) * .75, f = 1400 + Math.pow(Math.random(), 1.3) * 6800; tone(d, t, .06 + Math.random() * .28, .16 * (1 - t), f); } tone(d, 0, .16, .7, 210, 60); },
    chip(d) { for (let i = 0; i < 4; i++) tone(d, i * .012, .08, .16, 2600 + Math.random() * 4200); noise(d, 0, .04, .4, 'highpass', 4000); },
    wood(d) { noise(d, 0, .06, .8, 'bandpass', 1100, 500, 1.2); noise(d, .01, .14, .35, 'bandpass', 2600, 900, 2); tone(d, 0, .07, .5, 260, 120, 'triangle'); },
    stone(d) { noise(d, 0, .05, .6, 'bandpass', 3000, 1200, 1); noise(d, .02, .18, .16, 'highpass', 2500); },
    boom(d) { noise(d, 0, .9, 1.2, 'lowpass', 2400, 60); tone(d, 0, .6, 1.4, 110, 28); noise(d, .05, .7, .4, 'bandpass', 1500, 300, .6); for (let i = 0; i < 9; i++) noise(d, .1 + Math.random() * .6, .06, .3, 'bandpass', 900 + Math.random() * 1500, 500, 2); },
    dry(d) { tone(d, 0, .025, .25, 1900, 1200, 'square'); }, swap(d) { noise(d, 0, .04, .25, 'bandpass', 2400, 0, 3); noise(d, .12, .04, .35, 'bandpass', 1700, 0, 3); },
    mag(d) { noise(d, 0, .05, .4, 'bandpass', 1500, 0, 3); noise(d, .42, .05, .5, 'bandpass', 1100, 0, 3); tone(d, .43, .05, .3, 240, 160); noise(d, .8, .04, .5, 'bandpass', 2600, 0, 3); noise(d, .86, .05, .4, 'bandpass', 1800, 0, 3); },
    beep(d) { tone(d, 0, .07, .35, 1760); tone(d, 0, .07, .12, 3520); }, swing(d) { noise(d, 0, .16, .35, 'bandpass', 500, 1700, 1); },
    hurt(d) { tone(d, 0, .2, .8, 120, 50); noise(d, 0, .12, .5, 'lowpass', 900, 200); },
    hit(d) { tone(d, 0, .05, .3, 1250); tone(d, .0, .035, .2, 2500); }, kill(d) { [784, 1175, 1568].forEach((f, i) => tone(d, i * .055, .35, .2, f)); },
    win(d) { [392, 494, 587, 784, 988].forEach((f, i) => { tone(d, i * .09, 1.3, .17, f); tone(d, i * .09, .9, .07, f * 2.01); }); tone(d, 0, 1.1, .35, 98); },
    lose(d) { [330, 262, 196].forEach((f, i) => tone(d, i * .2, 1.1, .2, f, f * .97, 'triangle')); }, heart(d) { tone(d, 0, .13, .7, 62, 42); tone(d, .19, .15, .5, 56, 38); }, play(d) { [988, 1319, 1976].forEach((f, i) => tone(d, i * .07, .8, .14, f)); }
  };
  S.play = (n, p, vol, muf) => { if (!A || !S.on || A.state !== 'running') return; const g = at(p, muf); g.gain.value = vol === undefined ? 1 : vol; P[n](g); };
  S.listen = (e, f, u) => { if (!A) return; const l = A.listener; if (l.positionX) { l.positionX.value = e[0]; l.positionY.value = e[1]; l.positionZ.value = e[2]; l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2]; l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2]; } else { l.setPosition(...e); l.setOrientation(...f, ...u); } };
})();
