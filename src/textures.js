// Every texture in MARROW is painted in code on a canvas: wood, wallpaper, paper, the portrait,
// the night sky, the clock dial and the calendar. No image files, so it is all original.
import * as THREE from 'three';

// Phones paint the room textures at a lower resolution (much faster to load); drawing code keeps
// its own coordinates because the context is scaled to match.
let SCALE = 1;
export function setTextureScale(s) {
  SCALE = s;
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * SCALE);
  c.height = Math.round(h * SCALE);
  const x = c.getContext('2d', { willReadFrequently: true });
  if (SCALE !== 1) x.scale(SCALE, SCALE);
  return [c, x];
}
function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}
// small deterministic random, so the room looks the same every visit
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
// one shared table of noise, read from a different offset per texture (much faster than a random per pixel)
const NOISE = (() => { const r = rng(99), a = new Float32Array(1 << 18); for (let i = 0; i < a.length; i++) a[i] = r() - 0.5; return a; })();
function grain(ctx, _w, _h, amount, seed = 1) {
  const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const d = img.data, mask = NOISE.length - 1;
  for (let i = 0, k = (seed * 7919) & mask; i < d.length; i += 4, k = (k + 1) & mask) {
    const n = NOISE[k] * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

export function woodTexture({ base = '#5a3a24', dark = '#3a2415', planks = 6, w = 512, h = 512, seed = 3, repeat } = {}) {
  const [c, x] = canvas(w, h);
  const r = rng(seed);
  const pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const shade = 0.85 + r() * 0.3;
    x.fillStyle = base;
    x.globalAlpha = 1;
    x.fillRect(p * pw, 0, pw, h);
    x.fillStyle = `rgba(0,0,0,${(1 - shade) * 0.8})`;
    x.fillRect(p * pw, 0, pw, h);
    // grain lines
    x.strokeStyle = dark;
    for (let g = 0; g < 26; g++) {
      x.globalAlpha = 0.12 + r() * 0.25;
      x.lineWidth = 0.6 + r() * 1.6;
      const gx = p * pw + r() * pw;
      const amp = 2 + r() * 6;
      const f = 0.004 + r() * 0.01;
      x.beginPath();
      for (let y = 0; y <= h; y += 8) x.lineTo(gx + Math.sin(y * f + p) * amp, y);
      x.stroke();
    }
    // a knot now and then
    if (r() > 0.55) {
      const kx = p * pw + pw * (0.3 + r() * 0.4), ky = r() * h;
      for (let k = 6; k > 0; k--) {
        x.globalAlpha = 0.18;
        x.beginPath();
        x.ellipse(kx, ky, k * 2.2, k * 4.5, 0, 0, Math.PI * 2);
        x.stroke();
      }
    }
    x.globalAlpha = 0.55;
    x.fillStyle = '#1a0f08';
    x.fillRect(p * pw, 0, 2, h);
  }
  x.globalAlpha = 1;
  grain(x, w, h, 18, seed);
  return tex(c, repeat);
}

export function wallpaperTexture() {
  const S = 256;
  const [c, x] = canvas(S * 2, S * 2);
  x.scale(2, 2);
  x.fillStyle = '#d9dcc6';
  x.fillRect(0, 0, S, S);
  // damask-like motif, drawn twice (offset) for a half-drop repeat
  const motif = (cx, cy) => {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = 'rgba(150,118,62,0.42)';
    x.fillStyle = 'rgba(176,146,90,0.16)';
    x.lineWidth = 2;
    for (let side of [-1, 1]) {
      x.beginPath();
      x.moveTo(0, -52);
      x.bezierCurveTo(side * 30, -40, side * 40, -10, side * 14, 6);
      x.bezierCurveTo(side * 40, 18, side * 30, 46, 0, 54);
      x.stroke();
      x.beginPath();
      x.ellipse(side * 18, -14, 6, 12, side * 0.5, 0, Math.PI * 2);
      x.fill();
      x.stroke();
    }
    x.beginPath();
    x.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2);
    x.fill();
    x.stroke();
    x.restore();
  };
  motif(S / 2, S / 2);
  motif(0, 0);
  motif(S, 0);
  motif(0, S);
  motif(S, S);
  x.setTransform(1, 0, 0, 1, 0, 0);
  grain(x, S * 2, S * 2, 10, 7);
  return tex(c, [6, 3]);
}

export function paperTexture(lines = [], { w = 512, h = 680, ink = '#2b1d12', font = 'italic 30px "Cormorant Garamond", Georgia, serif', title } = {}) {
  const [c, x] = canvas(w, h);
  const g = x.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.8);
  g.addColorStop(0, '#efe3c8');
  g.addColorStop(1, '#c9b48c');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  const r = rng(11);
  for (let i = 0; i < 9; i++) {
    x.fillStyle = `rgba(120,80,30,${0.04 + r() * 0.06})`;
    x.beginPath();
    x.arc(r() * w, r() * h, 20 + r() * 70, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = ink;
  if (title) {
    x.font = '600 40px "Cormorant Garamond", Georgia, serif';
    x.fillText(title, 46, 80);
  }
  x.font = font;
  lines.forEach((l, i) => x.fillText(l, 46, (title ? 150 : 90) + i * 46));
  grain(x, w, h, 16, 5);
  return tex(c);
}

export function portraitTexture() {
  const w = 512, h = 660;
  const [c, x] = canvas(w, h);
  // dark painted background
  const bg = x.createRadialGradient(w * 0.5, h * 0.35, 40, w * 0.5, h * 0.5, h * 0.75);
  bg.addColorStop(0, '#4a3b2a');
  bg.addColorStop(1, '#110c08');
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  // shoulders and suit
  x.fillStyle = '#16120f';
  x.beginPath();
  x.moveTo(60, h);
  x.bezierCurveTo(70, 470, 150, 420, 256, 410);
  x.bezierCurveTo(362, 420, 442, 470, 452, h);
  x.fill();
  // collar and tie
  x.fillStyle = '#d8cfbd';
  x.beginPath();
  x.moveTo(216, 410); x.lineTo(256, 470); x.lineTo(296, 410); x.lineTo(276, 400); x.lineTo(256, 430); x.lineTo(236, 400);
  x.fill();
  x.fillStyle = '#4b1a17';
  x.beginPath();
  x.moveTo(248, 440); x.lineTo(264, 440); x.lineTo(270, 560); x.lineTo(256, 580); x.lineTo(242, 560);
  x.fill();
  // neck
  x.fillStyle = '#5b4434';
  x.fillRect(230, 360, 52, 50);
  // stag skull mask: long pale bone face with dark sockets
  const bone = x.createLinearGradient(190, 150, 330, 380);
  bone.addColorStop(0, '#e9dfcb');
  bone.addColorStop(1, '#9d8d72');
  x.fillStyle = bone;
  x.beginPath();
  x.moveTo(256, 140);
  x.bezierCurveTo(330, 150, 330, 260, 300, 300);
  x.bezierCurveTo(286, 340, 276, 376, 256, 384);
  x.bezierCurveTo(236, 376, 226, 340, 212, 300);
  x.bezierCurveTo(182, 260, 182, 150, 256, 140);
  x.fill();
  x.fillStyle = '#120c08';
  x.beginPath(); x.ellipse(228, 228, 17, 23, 0.25, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(284, 228, 17, 23, -0.25, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(248, 352, 5, 9, 0.2, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(264, 352, 5, 9, -0.2, 0, Math.PI * 2); x.fill();
  // faint glint in the eyes
  x.fillStyle = 'rgba(255,220,150,0.7)';
  x.beginPath(); x.arc(232, 222, 2.2, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(288, 222, 2.2, 0, Math.PI * 2); x.fill();
  // antlers
  x.strokeStyle = '#cbbd9f';
  x.lineCap = 'round';
  const antler = (s) => {
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(256 + s * 40, 160);
    x.bezierCurveTo(256 + s * 80, 110, 256 + s * 120, 70, 256 + s * 150, 30);
    x.stroke();
    x.lineWidth = 6;
    [[0.35, 40, -30], [0.6, 30, -40], [0.8, 34, -20]].forEach(([t, len, ang]) => {
      const px = 256 + s * (40 + 110 * t), py = 160 - 130 * t;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + s * len * Math.cos((ang * Math.PI) / 180), py - len);
      x.stroke();
    });
  };
  antler(-1);
  antler(1);
  // hands with a pocket watch
  x.fillStyle = '#6a4f3c';
  x.beginPath(); x.ellipse(200, 600, 46, 30, 0.3, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(312, 600, 46, 30, -0.3, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#b8903e';
  x.beginPath(); x.arc(256, 596, 30, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#efe6d0';
  x.beginPath(); x.arc(256, 596, 23, 0, Math.PI * 2); x.fill();
  // watch hands (9:45) painted tiny: hour near 10, minute at 9
  x.strokeStyle = '#1a120a';
  x.lineWidth = 2.4;
  x.beginPath(); x.moveTo(256, 596); x.lineTo(256 - 12 * Math.cos(0.4), 596 - 12 * Math.sin(0.4)); x.stroke();
  x.lineWidth = 1.6;
  x.beginPath(); x.moveTo(256, 596); x.lineTo(256 - 19, 596); x.stroke();
  // chain
  x.strokeStyle = '#b8903e';
  x.lineWidth = 2;
  x.beginPath(); x.moveTo(256, 566); x.bezierCurveTo(240, 520, 300, 500, 330, 520); x.stroke();
  // brush strokes and varnish
  const r = rng(21);
  for (let i = 0; i < 900; i++) {
    x.strokeStyle = `rgba(${r() > 0.5 ? '255,230,180' : '0,0,0'},${0.03 + r() * 0.04})`;
    x.lineWidth = 1 + r() * 3;
    const px = r() * w, py = r() * h;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 30, py + (r() - 0.5) * 12); x.stroke();
  }
  const v = x.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  x.fillStyle = v;
  x.fillRect(0, 0, w, h);
  grain(x, w, h, 12, 9);
  return tex(c);
}

export function skyTexture() {
  const w = 512, h = 512;
  const [c, x] = canvas(w, h);
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7fb2e0');
  g.addColorStop(0.55, '#bcd8ee');
  g.addColorStop(1, '#f6e2c0');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  const r = rng(4);
  // a pale moon is up in the afternoon sky too
  x.fillStyle = 'rgba(255,255,255,0.75)';
  x.beginPath(); x.arc(360, 120, 30, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(170,190,215,0.35)';
  [[350, 112, 7], [370, 128, 5], [356, 134, 4]].forEach(([a, b, rr]) => { x.beginPath(); x.arc(a, b, rr, 0, Math.PI * 2); x.fill(); });
  // soft white clouds
  for (let i = 0; i < 7; i++) {
    const cx = r() * w, cy = 170 + r() * 120, s = 0.7 + r() * 0.8;
    x.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + (k - 2) * 26 * s, cy - Math.sin(k) * 10 * s, 34 * s, 18 * s, 0, 0, Math.PI * 2); x.fill(); }
  }
  // distant hills and a row of trees in summer leaf
  x.fillStyle = '#9db88c';
  x.beginPath(); x.moveTo(0, 410);
  for (let px = 0; px <= w; px += 32) x.lineTo(px, 392 + Math.sin(px * 0.013) * 16);
  x.lineTo(w, h); x.lineTo(0, h); x.fill();
  for (let t = 0; t < 9; t++) {
    const bx = 20 + t * 60 + r() * 24, top = 330 + r() * 40;
    x.fillStyle = '#5e4630';
    x.fillRect(bx - 3, top + 30, 6, 440 - top);
    x.fillStyle = t % 2 ? '#5f8a4e' : '#4f7a42';
    x.beginPath(); x.ellipse(bx, top + 22, 26, 34, 0, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = '#6f9a5a';
  x.fillRect(0, 446, w, 66);
  return tex(c);
}

export function clockFaceTexture() {
  const S = 512;
  const [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#f2e9d4');
  g.addColorStop(1, '#bfae88');
  x.fillStyle = g;
  x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#2a1d10';
  x.lineWidth = 6;
  x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 14, 0, Math.PI * 2); x.stroke();
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  x.fillStyle = '#2a1d10';
  x.font = '600 44px "Cormorant Garamond", Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  roman.forEach((n, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    x.fillText(n, S / 2 + Math.cos(a) * 190, S / 2 + Math.sin(a) * 190);
  });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    x.lineWidth = i % 5 ? 2 : 5;
    x.beginPath();
    x.moveTo(S / 2 + Math.cos(a) * 230, S / 2 + Math.sin(a) * 230);
    x.lineTo(S / 2 + Math.cos(a) * (i % 5 ? 220 : 212), S / 2 + Math.sin(a) * (i % 5 ? 220 : 212));
    x.stroke();
  }
  x.font = 'italic 26px "Cormorant Garamond", Georgia, serif';
  x.fillText('E. Marrow', S / 2, S / 2 + 90);
  grain(x, S, S, 10, 2);
  return tex(c);
}

export function calendarTexture() {
  const w = 512, h = 640;
  const [c, x] = canvas(w, h);
  x.fillStyle = '#e6dcc4';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#5b1d17';
  x.fillRect(0, 0, w, 110);
  x.fillStyle = '#efe5cf';
  x.font = '600 52px "Cormorant Garamond", Georgia, serif';
  x.textAlign = 'center';
  x.fillText('OCTOBER 1931', w / 2, 72);
  x.fillStyle = '#2b1d12';
  x.font = '600 22px "Cormorant Garamond", Georgia, serif';
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => x.fillText(d, 50 + i * 68, 150));
  x.font = '28px "Cormorant Garamond", Georgia, serif';
  // October 1931 began on a Thursday
  for (let d = 1; d <= 31; d++) {
    const idx = d + 2;
    const col = idx % 7, row = Math.floor(idx / 7);
    x.fillText(String(d), 50 + col * 68, 200 + row * 64);
  }
  // the 12th circled in red ink, with a note
  const col = 14 % 7, row = Math.floor(14 / 7);
  x.strokeStyle = '#9b1c14';
  x.lineWidth = 4;
  x.beginPath(); x.ellipse(50 + col * 68, 191 + row * 64, 30, 24, -0.2, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#9b1c14';
  x.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
  x.textAlign = 'left';
  x.fillText('the hour it all stopped...', 40, 600);
  grain(x, w, h, 14, 8);
  return tex(c);
}

export function spineTexture(color, title) {
  const w = 64, h = 256;
  const [c, x] = canvas(w, h);
  x.fillStyle = color;
  x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.45)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.45)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(214,180,100,0.9)';
  [24, 34, 222, 232].forEach((y) => x.fillRect(4, y, w - 8, 3));
  if (title) {
    x.save();
    x.translate(w / 2, h / 2);
    x.rotate(-Math.PI / 2);
    x.font = '600 20px "Cormorant Garamond", Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(title, 0, 0);
    x.restore();
  }
  grain(x, w, h, 16, color.length);
  return tex(c);
}

export function fabricTexture(color = '#2a2622') {
  const S = 128;
  const [c, x] = canvas(S, S);
  x.fillStyle = color;
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 2) {
    x.fillStyle = i % 4 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
    x.fillRect(0, i, S, 1);
    x.fillRect(i, 0, 1, S);
  }
  grain(x, S, S, 20, 13);
  return tex(c, [3, 3]);
}

export function rugTexture() {
  const w = 512, h = 512;
  const [c, x] = canvas(w, h);
  x.fillStyle = '#4a1612';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = '#b08a4a';
  x.lineWidth = 10;
  x.strokeRect(24, 24, w - 48, h - 48);
  x.lineWidth = 3;
  x.strokeRect(48, 48, w - 96, h - 96);
  x.strokeStyle = 'rgba(176,138,74,0.7)';
  for (let r = 40; r < 200; r += 26) {
    x.beginPath();
    x.moveTo(w / 2, h / 2 - r); x.lineTo(w / 2 + r, h / 2); x.lineTo(w / 2, h / 2 + r); x.lineTo(w / 2 - r, h / 2); x.closePath();
    x.stroke();
  }
  grain(x, w, h, 30, 17);
  return tex(c);
}

// ---------- premium extras: normal maps and the Moth Archive textures

// Builds a tangent-space normal map from a colour texture's brightness (sobel), for surface depth.
export function normalFrom(colorTex, strength = 2.5) {
  const src = colorTex.image;
  const w = src.width, h = src.height;
  const d = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const [c, x] = canvas(w, h);
  const out = x.createImageData(w, h);
  const o = out.data;
  const lum = new Float32Array(w * h);
  for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
  for (let py = 0; py < h; py++) {
    const up = ((py + h - 1) % h) * w, row = py * w, down = ((py + 1) % h) * w;
    for (let px = 0; px < w; px++) {
      const l = px ? px - 1 : w - 1, r = px < w - 1 ? px + 1 : 0;
      const dx = (lum[row + r] - lum[row + l]) * strength;
      const dy = (lum[down + px] - lum[up + px]) * strength;
      const inv = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (row + px) * 4;
      o[i] = 127.5 - dx * inv;
      o[i + 1] = 127.5 + dy * inv;
      o[i + 2] = 127.5 + inv;
      o[i + 3] = 255;
    }
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = colorTex.wrapS;
  t.wrapT = colorTex.wrapT;
  t.repeat.copy(colorTex.repeat);
  t.anisotropy = 8;
  return t;
}

export function archiveWallpaperTexture() {
  const S = 256;
  const [c, x] = canvas(S * 2, S * 2);
  x.scale(2, 2);
  x.fillStyle = '#d4a99c';
  x.fillRect(0, 0, S, S);
  x.strokeStyle = 'rgba(132,84,44,0.38)';
  x.lineWidth = 2;
  // pinstripes and small moths
  for (let i = 0; i < S; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke(); }
  const moth = (cx, cy, s) => {
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.beginPath(); x.moveTo(0, -10); x.lineTo(0, 10); x.stroke();
    [-1, 1].forEach((k) => { x.beginPath(); x.moveTo(0, -4); x.bezierCurveTo(k * 10, -16, k * 22, -8, k * 18, 2); x.bezierCurveTo(k * 14, 8, k * 4, 4, 0, 2); x.stroke(); });
    x.restore();
  };
  moth(16, 64, 0.8); moth(48, 192, 0.8); moth(112, 32, 0.8); moth(144, 160, 0.8); moth(208, 96, 0.8); moth(240, 224, 0.8);
  x.setTransform(1, 0, 0, 1, 0, 0);
  grain(x, S * 2, S * 2, 10, 31);
  return tex(c, [6, 3]);
}

export function brickTexture() {
  const w = 512, h = 512;
  const [c, x] = canvas(w, h);
  x.fillStyle = '#b3a493';
  x.fillRect(0, 0, w, h);
  const r = rng(41);
  const bh = 42, bw = 110;
  for (let row = 0; row * bh < h; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let col = -1; col * bw < w + bw; col++) {
      const shade = 120 + r() * 40;
      x.fillStyle = `rgb(${shade + 22},${shade * 0.74},${shade * 0.62})`;
      x.fillRect(col * bw + off + 4, row * bh + 4, bw - 8, bh - 8);
    }
  }
  grain(x, w, h, 30, 42);
  return tex(c, [1.5, 1.5]);
}

export const TOWNS = [
  { name: 'Ashgrove', x: 0.22, y: 0.3 },
  { name: 'Wren Hollow', x: 0.5, y: 0.2 },
  { name: 'Lantern Bay', x: 0.74, y: 0.62 },
  { name: 'Marrow End', x: 0.36, y: 0.7 },
  { name: 'Duskmere', x: 0.62, y: 0.4 },
];
export function mapTexture(revealed = false) {
  const w = 640, h = 440;
  const [c, x] = canvas(w, h);
  const g = x.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, '#e2d2ad');
  g.addColorStop(1, '#a88c5c');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  // coastline and sea
  x.fillStyle = 'rgba(70,90,110,0.35)';
  x.beginPath();
  x.moveTo(w, 0); x.lineTo(w * 0.86, 0); x.bezierCurveTo(w * 0.78, h * 0.3, w * 0.92, h * 0.5, w * 0.8, h * 0.75); x.bezierCurveTo(w * 0.74, h * 0.9, w * 0.85, h, w * 0.9, h); x.lineTo(w, h);
  x.fill();
  x.strokeStyle = 'rgba(60,40,20,0.6)';
  x.lineWidth = 2;
  x.setLineDash([6, 6]);
  x.beginPath(); x.moveTo(w * 0.22, h * 0.3); x.lineTo(w * 0.5, h * 0.2); x.lineTo(w * 0.62, h * 0.4); x.lineTo(w * 0.74, h * 0.62); x.moveTo(w * 0.62, h * 0.4); x.lineTo(w * 0.36, h * 0.7); x.stroke();
  x.setLineDash([]);
  x.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
  x.fillStyle = '#3a2614';
  TOWNS.forEach((t) => {
    x.beginPath(); x.arc(t.x * w, t.y * h, 5, 0, Math.PI * 2); x.fill();
    x.fillText(t.name, t.x * w + 10, t.y * h - 8);
  });
  x.font = '600 34px "Cormorant Garamond", Georgia, serif';
  x.fillText('The Northern Coast', 24, 44);
  // compass
  x.save(); x.translate(80, h - 80); x.strokeStyle = '#3a2614'; x.lineWidth = 2;
  x.beginPath(); x.arc(0, 0, 34, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(0, -42); x.lineTo(7, 0); x.lineTo(0, 42); x.lineTo(-7, 0); x.closePath(); x.stroke();
  x.restore();
  if (revealed) {
    const t = TOWNS[2];
    const glow = x.createRadialGradient(t.x * w, t.y * h, 2, t.x * w, t.y * h, 60);
    glow.addColorStop(0, 'rgba(255,240,170,0.95)');
    glow.addColorStop(1, 'rgba(255,200,90,0)');
    x.fillStyle = glow;
    x.fillRect(0, 0, w, h);
  }
  grain(x, w, h, 18, 44);
  return tex(c);
}

export function starChartTexture() {
  const w = 512, h = 512;
  const [c, x] = canvas(w, h);
  x.fillStyle = '#0d1424';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(214,180,100,0.55)';
  x.lineWidth = 2;
  x.beginPath(); x.arc(w / 2, h / 2, 220, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(w / 2, h / 2, 150, 0, Math.PI * 2); x.stroke();
  const r = rng(51);
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,240,210,${0.3 + r() * 0.7})`; x.beginPath(); x.arc(w / 2 + (r() - 0.5) * 420, h / 2 + (r() - 0.5) * 420, r() * 2.2, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = 'rgba(214,180,100,0.9)';
  x.font = '600 26px "Cormorant Garamond", Georgia, serif';
  x.textAlign = 'center';
  x.fillText('COELUM NOCTIS', w / 2, 40);
  return tex(c);
}

export function recordLabelTexture() {
  const S = 256;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#0b0b0d';
  x.fillRect(0, 0, S, S);
  for (let r0 = 40; r0 < 128; r0 += 3) { x.strokeStyle = `rgba(255,255,255,${0.03 + (r0 % 9) * 0.004})`; x.beginPath(); x.arc(S / 2, S / 2, r0, 0, Math.PI * 2); x.stroke(); }
  x.fillStyle = '#7a1f1c';
  x.beginPath(); x.arc(S / 2, S / 2, 40, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#e6c77a';
  x.font = '600 14px "Cormorant Garamond", Georgia, serif';
  x.textAlign = 'center';
  x.fillText('for E.', S / 2, S / 2 + 5);
  return tex(c);
}
