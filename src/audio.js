// All sound in MARROW is synthesised live with the Web Audio API: a low room drone with wind,
// clock ticks, chimes, music-box notes and lock sounds. Nothing is downloaded.
let ctx = null, master = null, musicGain = null, sfxGain = null, ambience = null, tickTimer = 0;
const vol = { music: 0.6, sfx: 0.8 };

export function setVolumes(music, sfx) {
  vol.music = music;
  vol.sfx = sfx;
  if (musicGain) musicGain.gain.value = music * 0.5;
  if (sfxGain) sfxGain.gain.value = sfx;
}

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  sfxGain = ctx.createGain();
  musicGain.connect(master);
  sfxGain.connect(master);
  setVolumes(vol.music, vol.sfx);
  startAmbience();
}

function noiseBuffer(seconds = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; // brown-ish noise
    d[i] = last * 6;
  }
  return b;
}

function startAmbience() {
  ambience = ctx.createGain();
  ambience.gain.value = 0;
  ambience.connect(musicGain);
  // two detuned low tones for an uneasy drone
  [55, 55.7, 82.4].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = i === 2 ? 0.05 : 0.12;
    o.connect(g).connect(ambience);
    o.start();
  });
  // wind: looping noise through a slowly moving band-pass filter
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(4);
  n.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 400;
  bp.Q.value = 0.7;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 250;
  lfo.connect(lfoGain).connect(bp.frequency);
  const wg = ctx.createGain();
  wg.gain.value = 0.18;
  n.connect(bp).connect(wg).connect(ambience);
  n.start();
  lfo.start();
  ambience.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
}

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(freq, { type = 'sine', a = 0.005, d = 0.4, peak = 0.3, at = 0, dest } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ctx.createGain();
  env(g, t, a, d, peak);
  o.connect(g).connect(dest || sfxGain);
  o.start(t);
  o.stop(t + a + d + 0.05);
}
function noise({ d = 0.2, freq = 1200, q = 1, peak = 0.4, at = 0, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(Math.max(0.3, d + 0.1));
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, 0.005, d, peak);
  s.connect(f).connect(g).connect(sfxGain);
  s.start(t);
  s.stop(t + d + 0.1);
}

export const sfx = {
  click: () => noise({ d: 0.04, freq: 2500, q: 3, peak: 0.25 }),
  step: () => noise({ d: 0.12, freq: 300, q: 0.8, peak: 0.2 }),
  pickup: () => { tone(660, { d: 0.12, peak: 0.12 }); tone(990, { d: 0.25, peak: 0.1, at: 0.06 }); },
  denied: () => tone(140, { type: 'square', d: 0.15, peak: 0.06 }),
  match: () => { noise({ d: 0.25, freq: 3500, q: 0.6, peak: 0.35 }); noise({ d: 0.6, freq: 800, q: 0.5, peak: 0.15, at: 0.15 }); },
  paper: () => noise({ d: 0.3, freq: 5000, q: 0.4, peak: 0.12, type: 'highpass' }),
  slide: () => noise({ d: 0.45, freq: 600, q: 0.6, peak: 0.25 }),
  unlock: () => { noise({ d: 0.05, freq: 3000, q: 4, peak: 0.35 }); noise({ d: 0.06, freq: 2200, q: 4, peak: 0.35, at: 0.12 }); tone(220, { d: 0.2, peak: 0.05, at: 0.12 }); },
  creak: () => { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(140, t + 1.2); o.frequency.linearRampToValueAtTime(70, t + 2.2); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 8; const g = ctx.createGain(); env(g, t, 0.2, 2.0, 0.08); o.connect(f).connect(g).connect(sfxGain); o.start(t); o.stop(t + 2.4); },
  tick: () => noise({ d: 0.025, freq: 4200, q: 6, peak: 0.12 }),
  chime: (n = 3) => { for (let i = 0; i < n; i++) [1, 2.76, 5.4].forEach((m, k) => tone(196 * m, { d: 2.2 - k * 0.6, peak: 0.22 / (k + 1), at: i * 1.1 })); },
  solve: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', d: 0.6, peak: 0.12, at: i * 0.09 })),
  whisper: () => noise({ d: 1.4, freq: 1800, q: 2, peak: 0.08 }),
  crackle: () => { for (let i = 0; i < 3; i++) noise({ d: 0.02 + Math.random() * 0.03, freq: 1500 + Math.random() * 2500, q: 2, peak: 0.08 + Math.random() * 0.1, at: Math.random() * 0.4 }); },
  switchOn: () => { noise({ d: 0.04, freq: 1800, q: 5, peak: 0.4 }); tone(120, { type: 'sawtooth', d: 0.25, peak: 0.02, at: 0.03 }); },
  scratch: () => noise({ d: 2.5, freq: 3000, q: 0.5, peak: 0.05, type: 'highpass' }),
};

// music box: a pentatonic set of bell-like notes for the five keys
const NOTES = [784, 659, 880, 587, 1046];
export function note(i) {
  tone(NOTES[i], { type: 'sine', d: 1.4, peak: 0.25 });
  tone(NOTES[i] * 2, { type: 'sine', d: 0.5, peak: 0.06 });
}
export function melody(seq, gap = 0.42) {
  seq.forEach((i, k) => setTimeout(() => note(i), k * gap * 1000));
}

export function clockTicking(on) {
  clearInterval(tickTimer);
  if (on) tickTimer = setInterval(() => sfx.tick(), 1000);
}
