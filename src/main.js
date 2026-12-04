import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import './style.css';
import * as THREE from 'three';
import { buildRoom } from './scene.js';
import { buildArchive, ORIGIN2 } from './scene2.js';
import * as T from './textures.js';
import { createGame, ITEMS, ACHIEVEMENTS, SYMBOLS, PAGES, HINTS, HINT_KEY, BOOK_TITLES, hasSave, loadAchievements, hintsUnlocked, unlockHints } from './game.js';
import { ICONS } from './icons.js';
import { unlockAudio, sfx, note, melody, clockTicking, setVolumes } from './audio.js';

const $ = (id) => document.getElementById(id);
const SETTINGS = 'marrow.settings.v1';
const DEFAULTS = { music: 0.6, sfx: 0.8, reduced: false, brightness: 1, quality: 'auto' };
const settings = (() => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS)) }; } catch { return { ...DEFAULTS }; } })();
const saveSettings = () => { try { localStorage.setItem(SETTINGS, JSON.stringify(settings)); } catch { /* ignore */ } };
setVolumes(settings.music, settings.sfx);
const reduced = () => settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowEnd = () => Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
// "auto" starts sharp on computers and lighter on phones, then lowers the resolution by itself if frames get slow
let dynScale = 1, weakGPU = false;
const EASE = { out: 'cubic-bezier(.22,1,.36,1)', inout: 'cubic-bezier(.65,0,.35,1)', spring: 'cubic-bezier(.34,1.56,.64,1)', in: 'cubic-bezier(.55,0,1,.45)' };
const anim = (el, kf, o) => (reduced() ? null : el.animate(kf, o));
const EXPOSURE = 1.05;

// ---------- views (zoom targets are in each room's local coordinates)
const WALLS = ['N', 'E', 'S', 'W'];
const YAW = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };
const WALL_NAME = { N: 'North wall', E: 'East wall', S: 'South wall', W: 'West wall' };
const ZOOMS = {
  1: {
    clock: { wall: 'N', t: [-1.0, 1.1, -2.5], o: [0, 0.1, 4.0], name: 'The old clock' },
    portrait: { wall: 'N', t: [1.0, 1.78, -2.95], o: [0, 0, 1.25], name: 'The portrait' },
    desk: { wall: 'E', t: [2.45, 0.8, -0.12], o: [-1.35, 0.55, 0], name: 'The desk' },
    calendar: { wall: 'E', t: [2.98, 1.8, -0.95], o: [-0.9, 0, 0], name: 'The calendar' },
    door: { wall: 'S', t: [0.75, 1.3, 2.95], o: [0, 0.1, -2.2], name: 'The door' },
    coat: { wall: 'S', t: [-1.45, 1.42, 2.62], o: [0.1, 0.1, -1.75], name: 'The coat' },
    window: { wall: 'W', t: [-2.98, 1.5, -0.6], o: [1.5, 0.05, 0], name: 'The window' },
    books: { wall: 'W', t: [-2.8, 1.36, 1.35], o: [1.15, 0.05, 0], name: 'The bookshelf' },
    musicbox: { wall: 'W', t: [-2.82, 1.08, -0.62], o: [0.7, 0.32, 0], name: 'The music box' },
  },
  2: {
    display: { wall: 'N', t: [-1.0, 1.45, -2.8], o: [0, 0.05, 1.35], name: 'The specimen case' },
    cabinet: { wall: 'N', t: [-1.0, 0.55, -2.75], o: [0, 0.4, 1.3], name: 'The curio cabinet' },
    map: { wall: 'N', t: [1.4, 1.55, -2.95], o: [0, 0, 1.5], name: 'The map' },
    chandelier: { wall: 'N', t: [0.2, 2.15, -1.3], o: [0, -0.45, 1.25], name: 'The chandelier' },
    switches: { wall: 'E', t: [2.96, 1.35, -1.7], o: [-0.8, 0, 0], name: 'The switch panel' },
    fireplace: { wall: 'E', t: [2.6, 0.8, 0.4], o: [-1.7, 0.35, 0], name: 'The fireplace' },
    sdoor: { wall: 'S', t: [0.6, 1.3, 2.95], o: [0, 0.1, -2.1], name: 'The door' },
    gramophone: { wall: 'S', t: [-1.5, 0.95, 2.6], o: [0, 0.4, -1.35], name: 'The gramophone' },
    typewriter: { wall: 'S', t: [2.0, 0.9, 2.6], o: [0, 0.45, -1.2], name: 'The typewriter' },
    telescope: { wall: 'W', t: [-2.4, 1.3, -0.9], o: [1.55, 0.1, 0], name: 'The telescope' },
    bookcase: { wall: 'W', t: [-2.85, 1.3, 1.35], o: [1.7, 0.1, 0], name: 'The bookcase' },
  },
};
const ORIGINS = { 1: new THREE.Vector3(0, 0, 0), 2: ORIGIN2 };

let renderer, camera, scene, room1, room2, P1, P2, game;
let shadowDirty = true; // shadows are only redrawn when something in the room changes
let room = 1, view = 'N', wall = 'N', mode = 'title', busy = false, panelOpen = false, tw = null, pickedBook = null, recordPlaying = 0;
let lastTap = { x: innerWidth / 2, y: innerHeight / 2 };
const anims = new Set();

function camPose(v) {
  const aspect = innerWidth / innerHeight;
  const O = ORIGINS[room];
  if (WALLS.includes(v)) {
    const yaw = YAW[v];
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const back = aspect < 0.8 ? 1.0 : aspect < 1.25 ? 0.8 : 0.35;
    const pos = new THREE.Vector3(0, 1.5, 0).add(O).addScaledVector(dir, -back);
    const halfH = aspect < 0.8 ? 24 : 28;
    const fov = aspect >= 1.25 ? 58 : Math.min(88, (2 * Math.atan(Math.tan((halfH * Math.PI) / 180) / aspect) * 180) / Math.PI);
    return { pos, look: pos.clone().add(dir), fov };
  }
  const z = ZOOMS[room][v];
  const f = Math.min(2.1, Math.max(1, 0.95 / aspect));
  const t = new THREE.Vector3(...z.t).add(O);
  return { pos: t.clone().add(new THREE.Vector3(...z.o).multiplyScalar(f)), look: t, fov: 50 };
}
const dummy = new THREE.PerspectiveCamera(); // camera lookAt points -z at the target, like the real camera
function quatFor(pos, look) { dummy.position.copy(pos); dummy.lookAt(look); return dummy.quaternion.clone(); }
function goTo(v, instant = false, dur = 750) {
  const p = camPose(v);
  const q = quatFor(p.pos, p.look);
  if (instant || reduced()) {
    camera.position.copy(p.pos);
    camera.quaternion.copy(q);
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
    tw = null;
    return;
  }
  tw = { t0: performance.now(), d: dur, fp: camera.position.clone(), fq: camera.quaternion.clone(), ff: camera.fov, tp: p.pos, tq: q, tf: p.fov };
}
function zoomName(v) { return ZOOMS[room][v]?.name; }
function setView(v) {
  if (v === view) return;
  view = v;
  if (WALLS.includes(v)) wall = v;
  pickedBook = null;
  syncBooks();
  goTo(v);
  sfx.step();
  const isZoom = !WALLS.includes(v);
  $('btnBack').hidden = !isZoom;
  $('turnL').hidden = $('turnR').hidden = isZoom;
  $('hudWall').textContent = isZoom ? zoomName(v) : WALL_NAME[v];
}
function turn(d) { if (busy || panelOpen) return; setView(WALLS[(WALLS.indexOf(wall) + d + 4) % 4]); }
function back() { if (panelOpen) return closePanel(); if (!WALLS.includes(view)) setView(wall); }
function setRoom(r) {
  room = r;
  room1.visible = r === 1;
  room2.visible = r === 2;
  scene.background.set(r === 1 ? '#e9e1d2' : '#eadfd2');
  shadowDirty = true;
}

// ---------- picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function visibleChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function pick(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const h of ray.intersectObjects(scene.children, true)) {
    if (!visibleChain(h.object) || h.object.isPoints || h.object.userData.beam) continue;
    const u = h.object.userData;
    return u.hit ? { hit: u.hit, zoom: u.zoom, obj: h.object } : null;
  }
  return null;
}
function onTap(x, y) {
  if (mode !== 'play' || busy || panelOpen) return;
  unlockAudio();
  lastTap = { x, y };
  const r = pick(x, y);
  if (!r) return;
  if (view !== r.zoom) {
    const z = ZOOMS[room][r.zoom];
    if (z && z.wall === wall) setView(r.zoom);
    return;
  }
  if (r.hit === 'book') return onBook(r.obj.userData.season);
  game.interact(r.hit);
}

// ---------- subtitles and toasts
let subTimer = 0;
function say(text, ms) {
  const el = $('subtitle');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(subTimer);
  subTimer = setTimeout(() => el.classList.remove('show'), ms || Math.max(3500, text.length * 55));
}
const toastQ = [];
function toast(html) { toastQ.push(html); if (toastQ.length === 1) showToast(); }
function showToast() {
  const el = $('toast');
  if (!toastQ.length) { el.hidden = true; return; }
  el.innerHTML = toastQ[0];
  el.hidden = false;
  anim(el, [{ opacity: 0, transform: 'translateY(-14px) scale(.9)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 480, easing: EASE.out });
  setTimeout(() => { toastQ.shift(); showToast(); }, 3200);
}

// ---------- inventory
function renderInv(st) {
  const ul = $('inventory');
  ul.replaceChildren();
  st.inv.forEach((id) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'slot';
    b.innerHTML = ICONS[ITEMS[id].icon];
    b.setAttribute('aria-label', ITEMS[id].name);
    b.setAttribute('aria-pressed', String(st.sel === id));
    b.dataset.id = id;
    b.addEventListener('click', () => onSlot(id));
    b.addEventListener('dblclick', () => inspect(id));
    li.append(b);
    ul.append(li);
  });
  $('btnInspect').hidden = !st.sel;
}
function onSlot(id) {
  unlockAudio();
  const st = game.state;
  if (st.sel && st.sel !== id && game.combine(st.sel, id)) return;
  game.select(id);
  sfx.click();
  if (game.state.sel) say(`${ITEMS[id].name}: tap where you want to use it, or tap another item to combine.`);
}
function flyToSlot(id) {
  requestAnimationFrame(() => {
    const slot = document.querySelector(`.slot[data-id="${id}"]`);
    if (!slot || reduced()) return;
    const r = slot.getBoundingClientRect();
    slot.style.opacity = '0';
    const f = document.createElement('div');
    f.className = 'flyer';
    f.innerHTML = ICONS[ITEMS[id].icon];
    document.body.append(f);
    const p0 = { x: lastTap.x - 28, y: lastTap.y - 28 }, p2 = { x: r.left, y: r.top };
    const p1 = { x: (p0.x + p2.x) / 2, y: Math.min(p0.y, p2.y) - 120 };
    const kf = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      kf.push({ transform: `translate(${u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x}px,${u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y}px) scale(${1.4 - 0.4 * t})`, opacity: t > 0.94 ? 0 : 1 });
    }
    f.animate(kf, { duration: 720, easing: EASE.inout }).finished.then(() => {
      f.remove();
      slot.style.opacity = '';
      slot.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 420, easing: EASE.spring });
    });
  });
}

// ---------- panels
let panelReturn = null, panelOnClose = null;
function openPanel(title, body, { solo = false, onClose, wide = false } = {}) {
  panelReturn = document.activeElement;
  panelOnClose = onClose || null;
  $('panelTitle').textContent = title;
  $('panelBody').replaceChildren(body);
  const layer = $('panelLayer');
  layer.classList.toggle('solo', solo);
  $('panel').classList.toggle('wide', wide);
  layer.hidden = false;
  layer.style.pointerEvents = '';
  panelOpen = true;
  const p = $('panel');
  p.scrollTop = 0;
  anim(p, [{ opacity: 0, transform: 'translateY(26px) scale(.97)' }, { opacity: 1, transform: 'translateY(-3px)', offset: 0.75 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: EASE.out });
  setTimeout(() => (p.querySelector('[data-autofocus]') || p).focus(), 30);
}
function closePanel() {
  if (!panelOpen) return;
  const layer = $('panelLayer');
  const p = $('panel');
  panelOpen = false; // input is free right away; the panel just fades out
  layer.style.pointerEvents = 'none';
  const onClose = panelOnClose;
  panelOnClose = null;
  const finish = () => { if (!panelOpen) { layer.hidden = true; layer.style.pointerEvents = ''; } onClose?.(); panelReturn?.focus?.(); };
  const a = anim(p, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(16px)' }], { duration: 220, easing: EASE.in });
  a ? a.finished.then(finish) : finish();
}
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const btn = (text, cls, fn) => { const b = h('button', cls || 'btn', text); b.type = 'button'; b.onclick = fn; return b; };

// ----- room 1 panels
function letterPanel(revealed) {
  const wrap = h('div');
  wrap.append(h('div', 'paper', revealed
    ? '<p class="ink">Elias,</p><p class="ink">the books keep the order of our year.</p><p class="ink">Begin where the frost ends.</p><p class="ink" style="text-align:right">V.</p>'
    : '<p class="faint">The paper looks blank...</p>'));
  wrap.append(h('p', null, revealed ? 'The heat of the flame brought out words written in lemon juice.' : 'Blank, but it smells faintly of lemon. Some inks only appear with heat.'));
  openPanel('A letter', wrap);
}
function calendarPanel() {
  const img = h('img', 'full');
  img.src = T.calendarTexture().image.toDataURL('image/jpeg', 0.85);
  img.alt = 'October 1931. The 12th is circled in red ink, with the note: the hour it all stopped.';
  openPanel('Calendar', img);
}
function wheelsPanel(title, intro, values, render, onTry, label) {
  const wrap = h('div');
  wrap.append(h('p', null, intro));
  const dials = h('div', 'dials');
  values.forEach((_, i) => {
    const d = h('div', 'dial');
    const out = h('output', null, render(values[i]));
    out.setAttribute('aria-label', `Wheel ${i + 1}`);
    const set = (dv) => { values[i] = (values[i] + dv + label.mod) % label.mod; out.innerHTML = render(values[i]); sfx.click(); anim(out, [{ transform: `translateY(${dv * -6}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: EASE.out }); };
    const up = btn('▲', null, () => set(1));
    const dn = btn('▼', null, () => set(-1));
    up.setAttribute('aria-label', `Wheel ${i + 1} up`);
    dn.setAttribute('aria-label', `Wheel ${i + 1} down`);
    if (!i) up.dataset.autofocus = '';
    d.append(up, out, dn);
    dials.append(d);
  });
  const go = btn(label.go, 'btn btn-gold', () => {
    if (onTry(values)) closePanel();
    else { dials.classList.remove('shake'); void dials.offsetWidth; dials.classList.add('shake'); say(label.fail); }
  });
  wrap.append(dials, go);
  openPanel(title, wrap);
}
function codePanel() {
  wheelsPanel('Desk drawer', 'A brass lock with four number wheels.', [0, 0, 0, 0], (v) => String(v), (v) => game.tryCode(v.join('')), { mod: 10, go: 'Try the lock', fail: 'The lock does not move.' });
}
function clockPanel() {
  const wrap = h('div');
  const read = h('p', 'clockread');
  const upd = () => { read.textContent = `${game.state.clock.h}:${String(game.state.clock.m).padStart(2, '0')}`; };
  upd();
  const row = h('div', 'ctl-row');
  const ctl = (label, dh, dm) => {
    const c = h('div', 'ctl');
    const btns = h('div');
    const go = (s) => { game.setClock(s * dh, s * dm); upd(); if (game.state.flags.clockSolved) setTimeout(closePanel, 1400); };
    const minus = btn('−', null, () => go(-1));
    const plus = btn('+', null, () => go(1));
    minus.setAttribute('aria-label', `${label} back`);
    plus.setAttribute('aria-label', `${label} forward`);
    btns.append(minus, plus);
    c.append(btns, h('span', null, label));
    return c;
  };
  row.append(ctl('Hour hand', 1, 0), ctl('Minute hand', 0, 1));
  wrap.append(read, row);
  if (!game.state.flags.watchSeen) wrap.append(h('p', null, '<i>Which time would Elias want?</i>'));
  openPanel('Set the clock', wrap, { solo: true });
}
function musicPanel() {
  const wrap = h('div');
  const keys = h('div', 'keys');
  SYMBOLS.forEach((sym, i) => {
    const k = btn(ICONS[sym], 'key', () => {
      note(i);
      k.classList.add('hit');
      setTimeout(() => k.classList.remove('hit'), 160);
      if (game.playNote(i)) { setTimeout(() => melody([2, 0, 4, 1, 2, 0, 4, 1, 2]), 500); setTimeout(closePanel, 1200); }
    });
    k.setAttribute('aria-label', `${sym} key`);
    if (!i) k.dataset.autofocus = '';
    keys.append(k);
  });
  wrap.append(keys, h('p', null, 'Five keys, five symbols. Play a melody.'));
  openPanel('The music box', wrap, { solo: true });
}
function windowPanel() {
  const wrap = h('div');
  const box = h('div', 'fogwrap');
  const base = document.createElement('canvas');
  const fog = document.createElement('canvas');
  base.width = fog.width = 440;
  base.height = fog.height = 480;
  const bx = base.getContext('2d');
  bx.drawImage(T.skyTexture().image, 0, 0, 440, 480);
  bx.strokeStyle = 'rgba(235,240,250,0.85)';
  bx.lineWidth = 3;
  bx.lineCap = 'round';
  bx.save();
  bx.translate(220, 230);
  bx.beginPath(); bx.moveTo(0, -40); bx.lineTo(0, 40); bx.stroke();
  [-1, 1].forEach((s) => {
    bx.beginPath(); bx.moveTo(0, -20); bx.bezierCurveTo(s * 40, -70, s * 95, -40, s * 80, 0); bx.bezierCurveTo(s * 70, 20, s * 20, 10, 0, 0); bx.stroke();
    bx.beginPath(); bx.moveTo(0, 5); bx.bezierCurveTo(s * 30, 30, s * 60, 50, s * 40, 60); bx.bezierCurveTo(s * 20, 60, s * 6, 30, 0, 20); bx.stroke();
  });
  bx.restore();
  bx.fillStyle = 'rgba(235,240,250,0.9)';
  bx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
  bx.textAlign = 'center';
  bx.fillText('she waits beyond the door', 220, 360);
  const fx = fog.getContext('2d');
  fx.fillStyle = 'rgba(196,206,216,0.975)';
  fx.fillRect(0, 0, 440, 480);
  for (let i = 0; i < 400; i++) { fx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; fx.beginPath(); fx.arc(Math.random() * 440, Math.random() * 480, Math.random() * 12, 0, Math.PI * 2); fx.fill(); }
  box.append(base, fog);
  let wiping = false, cleared = !!game.state.flags.fogCleared, strokes = 0;
  const wipe = (e) => {
    const r = fog.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 440, y = ((e.clientY - r.top) / r.height) * 480;
    fx.globalCompositeOperation = 'destination-out';
    fx.fillStyle = '#000'; // opaque brush: erase the fog completely
    fx.beginPath(); fx.arc(x, y, 34, 0, Math.PI * 2); fx.fill();
    fx.globalCompositeOperation = 'source-over';
    if (!cleared && ++strokes % 12 === 0) {
      const d = fx.getImageData(0, 0, 440, 480).data;
      let clear = 0;
      for (let i = 3; i < d.length; i += 16) if (d[i] < 40) clear++;
      if (clear / (d.length / 16) > 0.42) { cleared = true; game.clearFog(); sfx.solve(); }
    }
  };
  fog.addEventListener('pointerdown', (e) => { wiping = true; fog.setPointerCapture(e.pointerId); wipe(e); });
  fog.addEventListener('pointermove', (e) => { if (wiping) wipe(e); });
  fog.addEventListener('pointerup', () => { wiping = false; });
  wrap.append(box, h('p', null, 'The glass is fogged. Wipe it with your hand.'));
  openPanel('The window', wrap);
}

// ----- room 2 panels
function switchesPanel() {
  const wrap = h('div');
  const lamps = h('div', 'lamps');
  const sw = h('div', 'switches');
  const names = ['Chandelier', 'West sconce', 'East sconce', 'Desk lamp'];
  const render = () => {
    lamps.replaceChildren(...game.state.lights.map((on, i) => { const l = h('div', `lamp${on ? ' on' : ''}`, `${ICONS.bulb}<span>${names[i]}</span>`); l.setAttribute('aria-label', `${names[i]} ${on ? 'on' : 'off'}`); return l; }));
  };
  render();
  for (let i = 0; i < 4; i++) {
    const b = btn(`<span class="lever"></span><b>${i + 1}</b>`, 'switch', () => {
      sfx.switchOn();
      b.classList.toggle('flip');
      const solved = game.toggleSwitch(i);
      render();
      if (solved) setTimeout(closePanel, 1400);
    });
    b.setAttribute('aria-label', `Switch ${i + 1}`);
    if (!i) b.dataset.autofocus = '';
    sw.append(b);
  }
  wrap.append(lamps, sw, h('p', null, 'Four brass switches. Each one seems to argue with its neighbours.'));
  openPanel('The switch panel', wrap);
}
function mapPanel({ beam }) {
  const wrap = h('div');
  const box = h('div', 'mapbox');
  const img = h('img');
  img.src = T.mapTexture(beam).image.toDataURL('image/jpeg', 0.85);
  img.alt = 'An old map of the northern coast with five towns.';
  box.append(img);
  T.TOWNS.forEach((t, i) => {
    const b = btn(`<span>${t.name}</span>`, 'town', () => { if (game.tapTown(i)) setTimeout(closePanel, 600); });
    b.style.left = `${t.x * 100}%`;
    b.style.top = `${t.y * 100}%`;
    b.setAttribute('aria-label', t.name);
    box.append(b);
  });
  wrap.append(box, h('p', null, beam ? 'A thread of gold light rests on one town.' : 'An old map of the northern coast. Every town is marked with a tiny brass pin.'));
  openPanel('The map', wrap, { wide: true });
}
function starsPanel() {
  game.seeStars();
  const wrap = h('div');
  const box = h('div', 'starbox');
  const c = document.createElement('canvas');
  c.width = 520; c.height = 520;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(260, 260, 20, 260, 260, 260);
  g.addColorStop(0, '#16223c'); g.addColorStop(1, '#03050c');
  x.fillStyle = g; x.beginPath(); x.arc(260, 260, 258, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,250,235,${Math.random() * 0.8})`; x.beginPath(); x.arc(Math.random() * 520, Math.random() * 520, Math.random() * 1.6, 0, Math.PI * 2); x.fill(); }
  // the moth constellation and its four numbered stars
  const pts = { head: [260, 150], l1: [150, 210], l2: [130, 320], r1: [370, 210], r2: [390, 320], tail: [260, 400] };
  x.strokeStyle = 'rgba(214,190,130,0.45)'; x.lineWidth = 1.5;
  [['head', 'tail'], ['head', 'l1'], ['l1', 'l2'], ['l2', 'tail'], ['head', 'r1'], ['r1', 'r2'], ['r2', 'tail']].forEach(([a, b]) => { x.beginPath(); x.moveTo(...pts[a]); x.lineTo(...pts[b]); x.stroke(); });
  Object.values(pts).forEach(([px, py]) => { x.fillStyle = '#fff6dc'; x.beginPath(); x.arc(px, py, 3.5, 0, Math.PI * 2); x.fill(); });
  box.append(c);
  const marks = [['l1', 'eye', 'I'], ['r1', 'moon', 'II'], ['l2', 'star', 'III'], ['r2', 'key', 'IV']];
  marks.forEach(([k, sym, num]) => {
    const m = h('div', 'starmark', `${ICONS[sym]}<b>${num}</b>`);
    m.style.left = `${(pts[k][0] / 520) * 100}%`;
    m.style.top = `${(pts[k][1] / 520) * 100}%`;
    box.append(m);
  });
  if (!game.state.moths.star) {
    const sm = btn(ICONS.moth, 'starmoth', () => { if (game.starMoth()) sm.remove(); });
    sm.setAttribute('aria-label', 'A strange, moth-shaped star');
    box.append(sm);
  }
  wrap.append(box, h('p', null, 'A moth made of stars. Four bright ones carry symbols and numbers.'));
  openPanel('Through the telescope', wrap);
}
function cabinetPanel() {
  wheelsPanel('The curio cabinet', 'A brass lock with four symbol wheels.', [0, 0, 0, 0], (v) => ICONS[SYMBOLS[v]], (v) => game.tryCabinet(v), { mod: SYMBOLS.length, go: 'Try the lock', fail: 'The symbols refuse to align.' });
}
function displayPanel() {
  const cards = [
    ['Hesperia vesper', 'The evening moth. Named for V., who arrives with the dusk.'],
    ['Lunaria clavis', 'The key moth. Found every year at the clockmaker\'s window.'],
    ['Noctua memoriae', 'Pale and patient. Said to return to the place it first saw light.'],
    ['Phalaena hora', 'The hour moth. Its wings carry twelve faint marks, like a dial.'],
    ['Sphinx silentium', 'Silent in flight. Pinned on the night the clocks stopped.'],
  ];
  const wrap = h('div', 'cards');
  cards.forEach(([n, d], i) => wrap.append(h('article', `card${i === 0 ? ' gold' : ''}`, `${ICONS.moth}<div><b><i>${n}</i></b><p>${d}</p></div>`)));
  openPanel('The specimen case', wrap);
}
function typewriterPanel() {
  const st = game.state;
  const wrap = h('div');
  const paper = h('div', 'paper type', 'THE MOTH THAT CAME BACK IS<br>');
  const slots = h('div', 'typed');
  let word = st.flags.typed ? 'VESPER' : '';
  const render = () => { slots.textContent = word.padEnd(6, '_').split('').join(' '); };
  render();
  paper.append(slots);
  if (st.flags.typed) paper.append(h('p', 'ink', 'The way out is the book I never finished.'));
  const keys = h('div', 'tkeys');
  'QWERTYUIOPASDFGHJKLZXCVBNM'.split('').forEach((ch) => {
    const k = btn(ch, 'tkey', () => { if (word.length < 6 && !game.state.flags.typed) { word += ch; sfx.click(); render(); } });
    keys.append(k);
  });
  const del = btn('⌫', 'tkey wide', () => { word = word.slice(0, -1); render(); });
  del.setAttribute('aria-label', 'Delete');
  const enter = btn('Type', 'btn btn-gold', () => {
    if (game.typeWord(word)) { paper.append(h('p', 'ink', 'The way out is the book I never finished.')); setTimeout(closePanel, 2200); }
    else { word = ''; render(); slots.classList.remove('shake'); void slots.offsetWidth; slots.classList.add('shake'); }
  });
  keys.append(del);
  wrap.append(paper, keys, enter);
  openPanel('The typewriter', wrap);
}
function bookcasePanel() {
  const wrap = h('div');
  const row = h('div', 'spines');
  const cols = ['#5b1d17', '#2f4d7a', '#b8902e', '#3f6b3a', '#6b3a10', '#4a2a5a', '#2a2a2a', '#7a5a2a'];
  BOOK_TITLES.forEach((t, i) => {
    const b = btn(`<span>${t}</span>`, 'spine', () => { if (game.chooseBook(i)) closePanel(); else { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } });
    b.style.background = `linear-gradient(90deg, rgba(0,0,0,.4), rgba(255,255,255,.08) 50%, rgba(0,0,0,.4)), ${cols[i]}`;
    row.append(b);
  });
  wrap.append(row, h('p', null, 'Eight books at eye level. One of them was never finished.'));
  openPanel('The bookcase', wrap, { wide: true });
}
function pagePanel(id, date, text) {
  const wrap = h('div');
  wrap.append(h('div', 'paper diary', `<p class="date">${date}</p><p class="ink">${text}</p><p style="text-align:right">V.</p>`));
  openPanel('A page from Vesper\'s diary', wrap);
}
function playRecord(side, lines) {
  recordPlaying = performance.now();
  sfx.scratch();
  melody(side === 'A' ? [2, 0, 4, 1, 2] : [4, 1, 2], 0.9);
  lines.forEach((l, i) => setTimeout(() => say(`"${l}"`, 6200), 800 + i * 6000));
  setTimeout(() => { recordPlaying = 0; game.interact && sync(game.state); }, 800 + lines.length * 6000);
}

function inspect(id) {
  const it = ITEMS[id];
  const wrap = h('div');
  wrap.append(h('div', 'big-icon', ICONS[it.icon]));
  wrap.append(h('p', null, it.desc));
  if (id === 'photo') {
    const card = h('div', 'photo-card');
    card.append(h('p', null, '<i>On the back:</i>'));
    const row = h('div', 'symbols', ['moth', 'moon', 'eye', 'star', 'moth'].map((s) => ICONS[s]).join(''));
    row.setAttribute('aria-label', 'moth, moon, eye, star, moth');
    card.append(row);
    wrap.append(card);
  }
  openPanel(it.name, wrap);
}
function journalPanel() {
  const st = game.state;
  $('journalDot').hidden = true;
  const wrap = h('div');
  const m = h('div', 'moths');
  Object.keys(st.moths).forEach((k) => m.append(h('span', st.moths[k] ? 'on' : '', ICONS.moth)));
  m.setAttribute('aria-label', `${Object.values(st.moths).filter(Boolean).length} of 6 hidden moths found`);
  wrap.append(h('h3', 'jh', 'Golden moths'), m);
  wrap.append(h('h3', 'jh', `Vesper's diary (${Object.values(st.pages).filter(Boolean).length} of 8)`));
  const pages = h('div', 'pagelist');
  Object.keys(PAGES).forEach((id) => {
    if (st.pages[id]) pages.append(btn(`${ICONS.page}<span>${PAGES[id][0]}</span>`, 'pagebtn', () => { closePanel(); setTimeout(() => pagePanel(id, ...PAGES[id]), 260); }));
    else pages.append(h('div', 'pagebtn missing', `${ICONS.page}<span>Missing page</span>`));
  });
  wrap.append(pages, h('h3', 'jh', 'Clues'));
  const list = h('div', 'journal');
  if (!st.journal.length) list.append(h('p', null, '<i>Nothing written yet. Look around.</i>'));
  st.journal.forEach((j) => { const a = h('article'); a.append(h('h3', null, j.title), h('p', null, j.text)); list.append(a); });
  wrap.append(list);
  openPanel('Journal', wrap);
}

// ----- hint book (locked by the owner's key, checked against a PBKDF2 hash)
async function checkHintKey(pw) {
  try {
    const enc = new TextEncoder();
    const salt = new Uint8Array(HINT_KEY.salt.match(/../g).map((x) => parseInt(x, 16)));
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: HINT_KEY.iter, hash: 'SHA-256' }, key, 256);
    const hex = [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return hex === HINT_KEY.hash;
  } catch { return false; }
}
function hintPanel() {
  unlockAudio();
  if (!hintsUnlocked()) {
    const wrap = h('form', 'hintlock');
    wrap.append(h('div', 'big-icon', ICONS.bulb), h('p', null, 'The hint book is locked. Enter the hint key to open it.'));
    const input = h('input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.placeholder = 'Hint key';
    input.setAttribute('aria-label', 'Hint key');
    input.dataset.autofocus = '';
    const msg = h('p', 'hintmsg');
    msg.setAttribute('role', 'status');
    const go = h('button', 'btn btn-gold', 'Open the hint book');
    go.type = 'submit';
    wrap.append(input, go, msg);
    wrap.onsubmit = async (e) => {
      e.preventDefault();
      go.disabled = true;
      msg.textContent = 'Checking...';
      const ok = await checkHintKey(input.value.trim());
      go.disabled = false;
      if (ok) { unlockHints(); sfx.solve(); closePanel(); setTimeout(hintPanel, 280); }
      else { msg.textContent = 'That key does not fit.'; input.value = ''; sfx.denied(); input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); }
    };
    return openPanel('Hint book', wrap);
  }
  const st = game.state;
  const wrap = h('div', 'hintbook');
  wrap.append(h('p', 'hintnote', `${room === 1 ? 'The Clock Room' : 'The Moth Archive'}. Open only as much as you need.`));
  HINTS[room].forEach((sec) => {
    const art = h('article', `hsec${sec.done(st) ? ' done' : ''}`);
    const head = h('div', 'hhead', `<b>${sec.title}</b>${sec.done(st) ? '<span>solved</span>' : ''}`);
    const steps = h('ol', 'hsteps');
    const level = () => st.hintLevels[sec.id] || 0;
    const render = () => {
      steps.replaceChildren(...sec.steps.slice(0, level()).map((t, i) => h('li', i === 2 ? 'answer' : '', t)));
      more.hidden = level() >= 3;
      more.textContent = level() === 0 ? 'Show hint 1' : level() === 1 ? 'Show hint 2' : 'Show the answer';
    };
    const more = btn('Show hint 1', 'btn btn-small', () => { game.revealHint(room, sec.id, level() + 1); render(); });
    render();
    art.append(head, steps, more);
    wrap.append(art);
  });
  openPanel('Hint book', wrap, { wide: true });
}
function achPanel() {
  const got = loadAchievements();
  const ul = h('ul', 'ach-list');
  Object.entries(ACHIEVEMENTS).forEach(([k, a]) => { const li = h('li', got[k] ? 'got' : ''); li.innerHTML = `${ICONS.moth}<div><b>${a.name}</b><span>${a.desc}</span></div>`; ul.append(li); });
  openPanel(`Achievements ${Object.keys(got).filter((k) => ACHIEVEMENTS[k]).length}/${Object.keys(ACHIEVEMENTS).length}`, ul);
}
function settingsPanel() {
  const wrap = h('div');
  const slider = (label, key, min, max, step, onInput) => {
    const l = h('label', 'setting');
    l.append(document.createTextNode(label));
    const r = h('input');
    r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = settings[key];
    r.oninput = () => { settings[key] = +r.value; onInput(); saveSettings(); };
    l.append(r);
    return l;
  };
  wrap.append(
    slider('Brightness', 'brightness', 0.7, 1.7, 0.05, applyBrightness),
    slider('Music and ambience', 'music', 0, 1, 0.05, () => setVolumes(settings.music, settings.sfx)),
    slider('Sound effects', 'sfx', 0, 1, 0.05, () => setVolumes(settings.music, settings.sfx)),
  );
  const ql = h('label', 'setting');
  ql.append(document.createTextNode('Graphics'));
  const sel = h('select', 'select');
  [['auto', 'Automatic'], ['high', 'High (sharpest picture)'], ['balanced', 'Balanced (faster on phones)']].forEach(([v, t]) => { const o = h('option', null, t); o.value = v; o.selected = settings.quality === v; sel.append(o); });
  sel.onchange = () => { settings.quality = sel.value; saveSettings(); applyQuality(); };
  ql.append(sel);
  wrap.append(ql);
  const rm = h('label', 'setting check');
  const cb = h('input');
  cb.type = 'checkbox';
  cb.checked = settings.reduced;
  cb.onchange = () => { settings.reduced = cb.checked; saveSettings(); };
  rm.append(cb, document.createTextNode(' Reduce motion'));
  wrap.append(rm);
  openPanel('Settings', wrap);
}
function menuPanel() {
  const wrap = h('div', 'title-menu');
  wrap.style.margin = '0 auto';
  const resume = btn('Resume', 'btn btn-gold', closePanel);
  resume.dataset.autofocus = '';
  const later = (fn) => () => { closePanel(); setTimeout(fn, 260); };
  wrap.append(resume, btn('Journal', null, later(journalPanel)), btn('Hint book', null, later(hintPanel)), btn('Achievements', null, later(achPanel)), btn('Settings', null, later(settingsPanel)), btn('Save and quit to title', null, () => { game.save(); closePanel(); setTimeout(toTitle, 260); }));
  openPanel('Paused', wrap);
}

// ---------- books in room 1 (swap two by tapping)
const BOOK_X = [-0.48, -0.37, -0.26, -0.15];
function syncBooks() {
  if (!game) return;
  game.state.books.forEach((season, i) => ease(P1.seasonBooks[season], { pos: new THREE.Vector3(BOOK_X[i], 1.37, pickedBook === i ? 0.1 : 0.02) }));
}
function onBook(season) {
  const st = game.state;
  if (st.flags.booksSolved) return say('The books stand in the order of the year.');
  const i = st.books.indexOf(season);
  if (pickedBook === null) { pickedBook = i; sfx.click(); say('Choose another book to swap places with.'); }
  else if (pickedBook === i) pickedBook = null;
  else { const a = pickedBook; pickedBook = null; sfx.slide(); game.swapBooks(a, i); }
  syncBooks();
}

// ---------- easing helper for 3D parts
function ease(obj, to) { obj.userData.to = { ...obj.userData.to, ...to }; if (reduced()) { applyTo(obj, 1); return; } anims.add(obj); }
function applyTo(obj, k) {
  const to = obj.userData.to;
  if (to.pos) obj.position.lerp(to.pos, k);
  if (to.rx != null) obj.rotation.x += (to.rx - obj.rotation.x) * k;
  if (to.ry != null) obj.rotation.y += (to.ry - obj.rotation.y) * k;
  if (to.rz != null) obj.rotation.z += (to.rz - obj.rotation.z) * k;
}
// lights fade toward a target intensity (the light-up feature)
const fades = [];
function fadeLight(light, target) { light.userData.target = target; if (!fades.includes(light)) fades.push(light); if (reduced()) light.intensity = target; }
function fadeGlow(mat, target) { mat.userData.target = target; if (!fades.includes(mat)) fades.push(mat); if (reduced()) mat.emissiveIntensity = target; }

// ---------- sync world with game state
let candleBase = 0, clockRunning = false, mapRevealed = false;
function sync(st) {
  const f = st.flags;
  shadowDirty = true;
  // room 1
  P1.candleFlame.visible = !!f.candleLit;
  candleBase = f.candleLit ? 5.5 : 0;
  P1.sconces.forEach((s) => { fadeLight(s.light, f.sconces ? 5.5 : 0); fadeGlow(s.shade.material, f.sconces ? 1.6 : 0); s.bulb.visible = !!f.sconces; });
  ease(P1.switchToggle, { rx: f.sconces ? -0.5 : 0.5 });
  ease(P1.drawer, { pos: new THREE.Vector3(f.drawerOpen ? -0.68 : -0.36, 0.69, 0) });
  P1.magnifier.visible = !f.magnifierTaken;
  P1.crank.visible = !f.crankTaken;
  syncBooks();
  ease(P1.compDoor, { pos: new THREE.Vector3(f.booksSolved ? 0.32 : 0, 0, 0.06) });
  P1.gear.visible = !!f.booksSolved && !f.gearTaken;
  const { h: hr, m } = st.clock;
  ease(P1.handM, { rz: -(m / 60) * Math.PI * 2 });
  ease(P1.handH, { rz: -(((hr % 12) + m / 60) / 12) * Math.PI * 2 });
  if (!!f.gearPlaced !== clockRunning) { clockRunning = !!f.gearPlaced; clockTicking(clockRunning && mode === 'play' && room === 1); }
  ease(P1.pDoor, { ry: f.clockSolved ? -1.75 : 0 });
  P1.clockKey.visible = !f.keyTaken;
  P1.clockPhoto.visible = !f.photoBTaken;
  P1.musicCrank.visible = !!f.crankPlaced;
  ease(P1.musicLid, { rx: f.musicSolved ? -1.9 : 0 });
  P1.musicSeal.visible = !f.sealTaken;
  P1.doorSeal.visible = !!f.sealed;
  P1.windowFog.material.opacity = f.fogCleared ? 0.05 : 0.32;
  P1.mothWindow.visible = !!f.fogCleared && !st.moths.window;
  P1.mothPortrait.visible = !st.moths.portrait;
  Object.entries(P1.pages).forEach(([id, pg]) => (pg.visible = !st.pages[id]));
  // room 2
  P2.lamps.forEach((l, i) => { const on = st.lights[i]; fadeLight(l.light, on ? l.light.userData.base : 0); l.glows.forEach((g) => fadeGlow(g.material, on ? 2.2 : 0)); });
  P2.toggles.forEach((t, i) => ease(t, { rx: st.lights[i] ? -0.5 : 0.5 }));
  fadeLight(P2.hemi, f.lightsSolved ? 1.85 : 1.5);
  P2.indicator.material.color.set(f.lightsSolved ? '#5aff8a' : '#ff5a3a');
  P2.flames.visible = !!f.fireLit;
  fadeLight(P2.fireLight, f.fireLit ? 6 : 0);
  P2.crystal.visible = !!f.fireLit && !f.crystalTaken;
  P2.hearthMoth.visible = !!f.fireLit && !st.moths.hearth;
  P2.prism.visible = !!f.prismPlaced;
  P2.prismBeam.visible = !!(f.prismPlaced && f.lightsSolved);
  if (P2.prismBeam.visible && !mapRevealed) { mapRevealed = true; P2.mapMat.map = T.mapTexture(true); P2.mapMat.needsUpdate = true; }
  ease(P2.mapDrawer, { pos: new THREE.Vector3(0, -0.6, f.mapOpen ? 0.2 : 0.06) });
  P2.scopeLens.visible = !!f.lensPlaced;
  P2.cabinetDoors.visible = !f.cabinetOpen;
  P2.hornMoth.visible = !!f.sideA && !st.moths.horn;
  Object.entries(P2.pages).forEach(([id, pg]) => (pg.visible = !st.pages[id]));
  renderInv(st);
}

// ---------- room transition and ending
function toArchive() {
  busy = true;
  clockTicking(false);
  setView('door');
  setTimeout(() => { sfx.creak(); ease(P1.doorPivot, { ry: 1.35 }); }, 800);
  setTimeout(() => $('fade').classList.add('on'), 2600);
  setTimeout(() => {
    setRoom(2);
    ease(P1.doorPivot, { ry: 0 });
    view = '';
    wall = 'N';
    setView('N');
    goTo('N', true);
    const card = $('chapter');
    card.hidden = false;
    $('fade').classList.remove('on'); // the card has its own dark backdrop, so lift the fade
    anim(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: EASE.out });
    $('btnChapter').focus();
  }, 3900);
}
function leaveChapterCard() {
  const card = $('chapter');
  card.hidden = true;
  $('fade').classList.remove('on');
  busy = false;
  sfx.whisper();
  say('The door locks behind you. The lamps here are all dark, but a small red light glows on the east wall.', 6000);
}
function ending(kind, st) {
  busy = true;
  clockTicking(false);
  setView('bookcase');
  setTimeout(() => { sfx.creak(); ease(P2.bookcasePivot, { ry: Math.PI / 2 + 1.25 }); fadeGlow(P2.passageMat, 0.9); }, 900);
  setTimeout(() => { $('fade').classList.add('on'); sfx.whisper(); }, 3600);
  setTimeout(() => showEnding(kind, st), 5400);
}
const ENDINGS = {
  normal: {
    title: 'The Next Minute',
    text: ['Behind the bookcase, a narrow stair climbs toward a grey light.', 'At the top, a woman in a pale moth mask waits by an open window. Morning air moves through the house for the first time in years.', '"You kept your promise," she says. "You opened the door."', 'Behind you, very far away, every clock in the house begins to tick.'],
  },
  secret: {
    title: 'Behind the Mask',
    text: ['Behind the bookcase, a narrow stair climbs toward a grey light.', 'Six golden moths rise from your pockets and fly ahead of you, up the stairs and into the light.', 'The woman lifts her mask. Vesper smiles the way she did in the summer of 1931. "There you are, Elias. All of you, at last."', 'She takes your hand. For the first time since 3:17, you are not afraid of the next minute.'],
  },
};
function showEnding(kind, st) {
  mode = 'end';
  $('hud').hidden = true;
  closePanel();
  const e = ENDINGS[kind];
  $('endTitle').textContent = e.title;
  $('endText').replaceChildren(...e.text.map((t, i) => { const p = h('p', null, t); p.style.animationDelay = `${0.4 + i * 1.3}s`; return p; }));
  const mins = Math.floor(st.played / 60), secs = Math.floor(st.played % 60);
  $('endStats').innerHTML = `<div><dt>Time</dt><dd>${mins}:${String(secs).padStart(2, '0')}</dd></div><div><dt>Hints</dt><dd>${st.hints}</dd></div><div><dt>Moths</dt><dd>${Object.values(st.moths).filter(Boolean).length}/6</dd></div><div><dt>Pages</dt><dd>${Object.values(st.pages).filter(Boolean).length}/8</dd></div>`;
  $('endKicker').textContent = kind === 'secret' ? 'Secret ending' : 'The end';
  $('ending').hidden = false;
  setTimeout(() => $('fade').classList.remove('on'), 300);
  $('btnAgain').focus();
}

// ---------- screens
function toTitle() {
  mode = 'title';
  busy = false;
  clockTicking(false);
  ['hud', 'ending', 'intro', 'chapter'].forEach((id) => ($(id).hidden = true));
  $('title').hidden = false;
  $('btnContinue').hidden = !hasSave();
  ease(P1.doorPivot, { ry: 0 });
  ease(P2.bookcasePivot, { ry: Math.PI / 2 });
  setRoom(1);
  view = 'N';
  wall = 'N';
  goTo('N', true);
}
function startPlay() {
  mode = 'play';
  busy = false;
  ['title', 'intro', 'ending', 'chapter'].forEach((id) => ($(id).hidden = true));
  $('fade').classList.remove('on');
  $('hud').hidden = false;
  setRoom(game.state.room || 1);
  view = '';
  setView('N');
  goTo('N', true);
  sync(game.state);
  clockTicking(!!game.state.flags.gearPlaced && room === 1);
  $('btnMenu').focus({ focusVisible: false }); // keyboard users start on the menu; no ring for mouse and touch
}
function intro() {
  $('title').hidden = true;
  const box = $('intro');
  box.hidden = false;
  const lines = ['12 October 1931.', 'The clockmaker Elias Marrow was last seen in his study.', 'That night, every clock in the house stopped at 3:17.', 'Now you are here. The door is locked. And you cannot remember how you came in.'];
  const wrap = $('introLines');
  wrap.replaceChildren();
  $('btnBegin').hidden = true;
  lines.forEach((l, i) => setTimeout(() => {
    const p = h('p', null, l);
    wrap.append(p);
    anim(p, [{ opacity: 0, transform: 'translateY(10px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 1100, easing: EASE.out });
    if (i === lines.length - 1) setTimeout(() => { $('btnBegin').hidden = false; $('btnBegin').focus(); }, 900);
  }, reduced() ? 0 : i * 1500));
}

// ---------- graphics quality and brightness
function applyBrightness() { renderer.toneMappingExposure = EXPOSURE * settings.brightness; }
function applyQuality() {
  const auto = settings.quality === 'auto';
  const phone = settings.quality === 'balanced' || (auto && lowEnd());
  // laptop graphics chips (Intel and similar) get a 1:1 picture; phones are small, so 1.5x still looks sharp
  const maxPR = settings.quality === 'high' ? 2 : phone ? 1.25 : auto && weakGPU ? 1 : 1.5;
  renderer.setPixelRatio(Math.max(0.75, Math.min(devicePixelRatio, maxPR) * dynScale));
  renderer.setSize(innerWidth, innerHeight);
  const map = phone || (auto && weakGPU) ? 1024 : 2048;
  [P1.sun, P2.sun].forEach((sun) => {
    if (sun.shadow.mapSize.x === map) return;
    sun.shadow.mapSize.set(map, map);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  });
  shadowDirty = true;
  [P1.dust, P2.dust].forEach((d) => (d.visible = !reduced()));
}
// Watches the real frame time and lowers the quality step by step if the device is struggling.
const perf = { n: 0, sum: 0, slow: 0, fast: 0 };
function watchFrames(dt) {
  if (settings.quality !== 'auto' || document.hidden || dt > 0.25) return; // ignore pauses and hitches
  perf.n++; perf.sum += dt;
  if (perf.n < 45) return;
  const avg = (perf.sum / perf.n) * 1000;
  perf.n = perf.sum = 0;
  if (avg > 26) { perf.slow++; perf.fast = 0; } else if (avg < 18) { perf.fast++; perf.slow = 0; } else { perf.slow = perf.fast = 0; }
  if (perf.slow >= 1) {
    perf.slow = 0;
    if (dynScale <= 0.55) return;
    dynScale = Math.max(0.55, dynScale - 0.15);
    applyQuality();
  } else if (perf.fast >= 3 && dynScale < 1) {
    perf.fast = 0;
    dynScale = Math.min(1, dynScale + 0.1);
    applyQuality();
  }
}

// ---------- boot
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
function setLoad(p, text) {
  const bar = $('loadBar');
  if (bar) bar.style.transform = `scaleX(${p})`;
  if (text && $('loadText')) $('loadText').textContent = text;
}
function hideLoader() {
  const el = $('loader');
  if (!el) return;
  const a = anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: EASE.out });
  if (a) a.onfinish = () => el.remove(); else el.remove();
}
async function boot() {
  try {
    await Promise.race([Promise.all(['600 40px "Cormorant Garamond"', 'italic 30px "Cormorant Garamond"', '28px "Cormorant Garamond"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1800))]);
  } catch { /* fall back to Georgia */ }
  setLoad(0.1, 'Painting the walls');
  await nextFrame();
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    weakGPU = /intel|uhd|hd graphics|iris|mali|adreno|powervr|swiftshader|llvmpipe|basic render/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
  } catch { /* unknown graphics chip: treat as normal */ }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  applyBrightness();
  $('stage').append(renderer.domElement);
  camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 30);
  T.setTextureScale(lowEnd() ? 0.5 : 1);
  const r1 = buildRoom(renderer);
  scene = r1.scene;
  room1 = r1.root;
  P1 = r1.parts;
  setLoad(0.35, 'Opening the archive');
  await nextFrame();
  const r2 = buildArchive(scene);
  room2 = r2.root;
  P2 = r2.parts;
  room2.visible = false;
  T.setTextureScale(1); // pages shown up close in panels stay sharp
  setLoad(0.55, 'Lighting the lamps');
  await nextFrame();
  applyQuality();
  goTo('N', true);
  // Compile every material of both rooms now, behind the loading screen, instead of freezing the
  // first frames (and again on entering the second room). Both rooms share one light setup.
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  setLoad(0.85, 'Winding the clocks');
  await nextFrame();
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera); // first frame: the shadow map shader and texture uploads
  setLoad(1, 'Ready');
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    goTo(view || 'N', true);
  };
  addEventListener('resize', resize);
  resize();

  game = createGame({
    say,
    sfx: (n) => sfx[n]?.(),
    gave: (id) => { renderInv(game.state); flyToSlot(id); },
    sync,
    zoom: (v) => setView(v),
    panel: (name, arg) => ({ letter: () => letterPanel(arg.revealed), calendar: calendarPanel, code: codePanel, clock: clockPanel, music: musicPanel, window: windowPanel, switches: switchesPanel, map: () => mapPanel(arg), stars: starsPanel, cabinet: cabinetPanel, display: displayPanel, typewriter: typewriterPanel, bookcase: bookcasePanel })[name]?.(),
    journalUpdated: () => { $('journalDot').hidden = false; },
    achievement: (id) => toast(`${ICONS.moth}<div><b>Achievement</b><br>${ACHIEVEMENTS[id].name}</div>`),
    moth: () => { sync(game.state); sfx.solve(); },
    page: (id, date, text) => { $("journalDot").hidden = false; setTimeout(() => pagePanel(id, date, text), 950); }, // after any panel that is closing
    record: (side, lines) => playRecord(side, lines),
    toRoom: () => toArchive(),
    end: ending,
  });
  sync(game.state);
  if (import.meta.env.DEV) {
    window.__m = {
      game, setView, startPlay, setRoom, P1, P2, renderer, scene, camera, get anims() { return anims.size; },
      get parts() { return room === 1 ? P1 : P2; },
      pickAt(x, y) { const r = pick(x, y); return r && { hit: r.hit, zoom: r.zoom }; },
      screenOfHit(hit) { let found = null; scene.traverse((o) => { if (!found && o.isMesh && o.userData.hit === hit && visibleChain(o)) found = o; }); return found ? this.screenOf(found) : null; },
      screenOf(obj) { const v = new THREE.Vector3(); obj.getWorldPosition(v); v.project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; },
      get view() { return view; }, get room() { return room; }, get panelOpen() { return panelOpen; }, get busy() { return busy; },
    };
  }

  // input
  const stage = $('stage');
  let down = null;
  stage.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) < 12) onTap(e.clientX, e.clientY);
    else if (mode === 'play' && WALLS.includes(view) && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    down = null;
  });
  let hoverRaf = 0;
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || hoverRaf || mode !== 'play') return;
    hoverRaf = requestAnimationFrame(() => { hoverRaf = 0; stage.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : 'default'; });
  });
  $('turnL').onclick = () => turn(-1);
  $('turnR').onclick = () => turn(1);
  $('btnBack').onclick = back;
  $('btnHint').onclick = hintPanel;
  $('btnJournal').onclick = journalPanel;
  $('btnMenu').onclick = menuPanel;
  $('btnInspect').onclick = () => game.state.sel && inspect(game.state.sel);
  $('panelClose').onclick = closePanel;
  $('panelLayer').addEventListener('click', (e) => { if (e.target === $('panelLayer')) closePanel(); });
  $('btnNew').onclick = () => { unlockAudio(); game.newGame(); intro(); };
  $('btnContinue').onclick = () => { unlockAudio(); game.load(); startPlay(); say(room === 1 ? 'You are back in the Clock Room.' : 'You are back in the Moth Archive.'); };
  $('btnBegin').onclick = () => { startPlay(); say('Every clock has stopped. Look around. Tap things to examine them.'); };
  $('btnChapter').onclick = leaveChapterCard;
  $('btnAch').onclick = achPanel;
  $('btnSettings').onclick = settingsPanel;
  $('btnAgain').onclick = () => { game.newGame(); toTitle(); };
  $('btnEndAch').onclick = achPanel;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (mode === 'play') panelOpen ? closePanel() : WALLS.includes(view) ? menuPanel() : back(); else closePanel(); }
    if (mode !== 'play' || panelOpen || busy) return;
    if (e.key === 'ArrowLeft') turn(-1);
    if (e.key === 'ArrowRight') turn(1);
    if (e.key === 'ArrowDown') back();
    if (e.key.toLowerCase() === 'h') hintPanel();
    if (e.key.toLowerCase() === 'j') journalPanel();
    const n = +e.key;
    if (n >= 1 && n <= 9 && game.state.inv[n - 1]) onSlot(game.state.inv[n - 1]);
  });
  const persist = () => { if (mode === 'play') game.save(); };
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

  toTitle();
  hideLoader();

  // render loop
  let last = performance.now(), crackleAt = 0;
  renderer.setAnimationLoop((now) => {
    const raw = Math.max(0, (now - last) / 1000); // never negative on the first frame
    last = now;
    watchFrames(raw);
    const t = now / 1000;
    if (mode === 'play') game.tick(Math.min(1, raw));
    if (tw) {
      const k = Math.min(1, (now - tw.t0) / tw.d);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tw.fp, tw.tp, e);
      camera.quaternion.slerpQuaternions(tw.fq, tw.tq, e);
      camera.fov = tw.ff + (tw.tf - tw.ff) * e;
      camera.updateProjectionMatrix();
      if (k >= 1) tw = null;
    } else if (mode === 'title' && !reduced()) {
      camera.position.set(0, 1.6, 0.9);
      camera.rotation.set(0.04, Math.sin(t * 0.08) * 0.5, 0);
    }
    const k = 1 - Math.exp(-Math.min(0.3, raw) * 7); // time-based easing, so slow devices still settle quickly
    for (const o of anims) {
      applyTo(o, k);
      const to = o.userData.to;
      const settled = (!to.pos || o.position.distanceToSquared(to.pos) < 1e-7) && [['rx', 'x'], ['ry', 'y'], ['rz', 'z']].every(([a, b]) => to[a] == null || Math.abs(o.rotation[b] - to[a]) < 1e-4);
      if (settled) anims.delete(o);
    }
    const kl = 1 - Math.exp(-Math.min(0.3, raw) * 3.2); // lamps warm up a little slower
    for (let i = fades.length - 1; i >= 0; i--) {
      const f = fades[i];
      const key = f.isLight ? 'intensity' : 'emissiveIntensity';
      f[key] += (f.userData.target - f[key]) * kl;
      if (Math.abs(f[key] - f.userData.target) < 0.01) { f[key] = f.userData.target; fades.splice(i, 1); }
    }
    // candle, lamp breathing, fire
    if (room === 1) {
      if (candleBase) {
        const fl = 0.86 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05 + Math.random() * 0.04;
        P1.candleLight.intensity = candleBase * fl;
        P1.candleFlame.scale.set(1 + (fl - 0.9) * 0.6, 2.1 * fl, 1);
      } else P1.candleLight.intensity = 0;
      P1.lamp.intensity = 5 + Math.sin(t * 2.1) * 0.2;
      if (clockRunning) P1.pendulum.rotation.z = reduced() ? 0 : Math.sin(t * Math.PI) * 0.11;
      if (P1.doorSeal.visible && !reduced()) P1.doorSeal.userData.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(t * 2) * 0.25));
    } else {
      if (P2.flames.visible) {
        P2.flames.children.forEach((fl) => { const s = 0.8 + Math.sin(t * 9 + fl.userData.seed) * 0.15 + Math.random() * 0.1; fl.scale.set(1, s, 1); });
        if (!fades.includes(P2.fireLight)) P2.fireLight.intensity = 6 * (0.85 + Math.sin(t * 11) * 0.08 + Math.random() * 0.08);
        if (mode === 'play' && t > crackleAt) { sfx.crackle(); crackleAt = t + 0.6 + Math.random() * 1.6; }
      }
      if (recordPlaying) P2.record.rotation.y += raw * 3.5;
      if (P2.prismBeam.visible) P2.prismBeam.material.opacity = 0.6 + Math.sin(t * 3) * 0.12;
    }
    // drifting dust
    const dust = room === 1 ? P1.dust : P2.dust;
    if (dust.visible && !reduced()) {
      const a = dust.geometry.attributes.position;
      const b = dust.userData.box;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) + raw * 0.03;
        if (y > b.y[1]) y = b.y[0];
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(t * 0.3 + i) * raw * 0.01);
      }
      a.needsUpdate = true;
    }
    renderer.shadowMap.needsUpdate = shadowDirty || anims.size > 0;
    shadowDirty = false;
    renderer.render(scene, camera);
  });
}
boot();

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'itch') {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
