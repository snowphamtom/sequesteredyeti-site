// What he hears: the engine, the wind and the tires, made from the car's own numbers. No recordings.
/** Engine speed, turns per second, through eight gears. */
export function turns(v) { const gears = [22, 31, 41, 51, 61, 71, 81, 96]; const g = gears.findIndex(x => v < x), k = g < 0 ? 7 : g; return { gear: k + 1, hz: Math.max(68, 195 * v / gears[k]) }; }
export function engine(D) {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const a = new A(), out = a.createGain(), soft = a.createDynamicsCompressor(); out.gain.value = 0.22; out.connect(soft); soft.connect(a.destination);
  // one full turn of a V6 four-stroke pair, repeated: three strong pulses of slightly different weight, summed from harmonics
  const N = 40, re = new Float32Array(N), im = new Float32Array(N); for (let k = 1; k < N; k++) { const w = k % 3 === 0 ? 1 : 0.16; re[k] = w * Math.exp(-k / 13) * Math.cos(k * k); im[k] = w * Math.exp(-k / 13) * Math.sin(k * k); }
  const o = a.createOscillator(); o.setPeriodicWave(a.createPeriodicWave(re, im)); const oF = a.createBiquadFilter(), oG = a.createGain(); oF.type = 'lowpass'; o.connect(oF); oF.connect(oG); oG.connect(out); o.start();
  const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const noise = (type, q) => { const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); n.buffer = buf; n.loop = true; f.type = type; f.Q.value = q; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(out); n.start(); return { f, g }; };
  const wind = noise('bandpass', 0.6), tire = noise('bandpass', 5);
  const beat = () => { const t = a.currentTime, v = D.car[3], { hz } = turns(v), push = Math.max(0, Math.min(1, D.input.push / 9000)), to = (p, x, s = 0.04) => p.setTargetAtTime(x, t, s), slide = Math.abs(D.car[4]) / Math.max(v, 8);
    to(o.frequency, hz); to(oF.frequency, 500 + 2600 * push + 9 * hz); to(oG.gain, 0.16 + 0.34 * push); to(wind.f.frequency, 260 + 11 * v); to(wind.g.gain, 0.5 * (v / 90) ** 2); to(tire.f.frequency, 620 + 3 * v); to(tire.g.gain, Math.min(0.35, Math.max(0, slide - 0.045) * 6)); };
  setInterval(beat, 33); document.addEventListener('visibilitychange', () => document.hidden ? a.suspend() : a.resume());
}
