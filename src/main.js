import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import './style.css';
import * as THREE from 'three';
import { buildRoom } from './scene.js';
import * as T from './textures.js';
import { createGame, ITEMS, ACHIEVEMENTS, SYMBOLS, hasSave, loadAchievements } from './game.js';
import { ICONS } from './icons.js';
import { unlockAudio, sfx, note, melody, clockTicking, setVolumes } from './audio.js';

const $ = (id) => document.getElementById(id);
const SETTINGS = 'marrow.settings.v1';
const settings = (() => { try { return { music: 0.6, sfx: 0.8, reduced: false, ...JSON.parse(localStorage.getItem(SETTINGS)) }; } catch { return { music: 0.6, sfx: 0.8, reduced: false }; } })();
const saveSettings = () => { try { localStorage.setItem(SETTINGS, JSON.stringify(settings)); } catch { /* ignore */ } };
setVolumes(settings.music, settings.sfx);
const reduced = () => settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = { out: 'cubic-bezier(.22,1,.36,1)', inout: 'cubic-bezier(.65,0,.35,1)', spring: 'cubic-bezier(.34,1.56,.64,1)', in: 'cubic-bezier(.55,0,1,.45)' };
const anim = (el, kf, o) => (reduced() ? null : el.animate(kf, o));

// ---------- views
const WALLS = ['N', 'E', 'S', 'W'];
const YAW = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };
const WALL_NAME = { N: 'North wall', E: 'East wall', S: 'South wall', W: 'West wall' };
const ZOOMS = {
  clock: { wall: 'N', t: [-1.0, 1.1, -2.5], o: [0, 0.1, 4.0], name: 'The old clock' },
  portrait: { wall: 'N', t: [1.0, 1.78, -2.95], o: [0, 0, 1.25], name: 'The portrait' },
  desk: { wall: 'E', t: [2.45, 0.8, -0.12], o: [-1.35, 0.55, 0], name: 'The desk' },
  calendar: { wall: 'E', t: [2.98, 1.8, -0.95], o: [-0.9, 0, 0], name: 'The calendar' },
  door: { wall: 'S', t: [0.6, 1.3, 2.95], o: [0, 0.1, -2.1], name: 'The door' },
  coat: { wall: 'S', t: [-1.45, 1.42, 2.62], o: [0.1, 0.1, -1.75], name: 'The coat' },
  window: { wall: 'W', t: [-2.98, 1.55, -0.6], o: [1.4, 0.05, 0], name: 'The window' },
  books: { wall: 'W', t: [-2.8, 1.36, 1.35], o: [1.15, 0.05, 0], name: 'The bookshelf' },
  musicbox: { wall: 'W', t: [-2.82, 1.08, -0.62], o: [0.7, 0.32, 0], name: 'The music box' },
};

let renderer, camera, scene, parts, game;
let view = 'N', wall = 'N', mode = 'title', busy = false, panelOpen = false, tw = null, pickedBook = null;
let lastTap = { x: innerWidth / 2, y: innerHeight / 2 };
const anims = new Set(); // objects easing toward userData.to

function camPose(v) {
  const aspect = innerWidth / innerHeight;
  if (WALLS.includes(v)) {
    const yaw = YAW[v];
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // phones see a narrower slice of the wall, framed so the key objects still fit
    const back = aspect < 0.8 ? 1.0 : aspect < 1.25 ? 0.8 : 0.35;
    const pos = new THREE.Vector3(0, 1.5, 0).addScaledVector(dir, -back);
    const halfH = aspect < 0.8 ? 24 : 28;
    const fov = aspect >= 1.25 ? 58 : Math.min(88, (2 * Math.atan(Math.tan((halfH * Math.PI) / 180) / aspect) * 180) / Math.PI);
    return { pos, look: pos.clone().add(dir), fov };
  }
  const z = ZOOMS[v];
  const f = Math.min(2.1, Math.max(1, 0.95 / aspect));
  const t = new THREE.Vector3(...z.t);
  return { pos: t.clone().add(new THREE.Vector3(...z.o).multiplyScalar(f)), look: t, fov: 50 };
}
const dummy = new THREE.PerspectiveCamera(); // camera lookAt points -z at the target, like the real camera
function quatFor(pos, look) {
  dummy.position.copy(pos);
  dummy.lookAt(look);
  return dummy.quaternion.clone();
}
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
  $('hudWall').textContent = isZoom ? ZOOMS[v].name : WALL_NAME[v];
}
function turn(d) {
  if (busy || panelOpen) return;
  const i = (WALLS.indexOf(wall) + d + 4) % 4;
  setView(WALLS[i]);
}
function back() {
  if (panelOpen) return closePanel();
  if (!WALLS.includes(view)) setView(wall);
}

// ---------- picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function visibleChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function pick(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const h of ray.intersectObjects(scene.children, true)) {
    if (!visibleChain(h.object)) continue;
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
    const z = ZOOMS[r.zoom];
    if (z && (z.wall === wall)) setView(r.zoom);
    return;
  }
  if (r.hit === 'book') return onBook(r.obj.userData.season);
  game.interact(r.hit);
}

// ---------- subtitles and toasts
let subTimer = 0;
function say(text) {
  const el = $('subtitle');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(subTimer);
  subTimer = setTimeout(() => el.classList.remove('show'), Math.max(3500, text.length * 55));
}
const toastQ = [];
function toast(html) {
  toastQ.push(html);
  if (toastQ.length === 1) showToast();
}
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
    if (!slot) return;
    if (reduced()) return;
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
function openPanel(title, body, { solo = false, onClose } = {}) {
  panelReturn = document.activeElement;
  panelOnClose = onClose || null;
  $('panelTitle').textContent = title;
  $('panelBody').replaceChildren(body);
  const layer = $('panelLayer');
  layer.classList.toggle('solo', solo);
  layer.hidden = false;
  layer.style.pointerEvents = '';
  panelOpen = true;
  const p = $('panel');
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

function letterPanel(revealed) {
  const wrap = h('div');
  const paper = h('div', 'paper', revealed
    ? '<p class="ink">Elias,</p><p class="ink">the books keep the order of our year.</p><p class="ink">Begin where the frost ends.</p><p class="ink" style="text-align:right">V.</p>'
    : '<p class="faint">The paper looks blank...</p>');
  wrap.append(paper);
  wrap.append(h('p', null, revealed ? 'The heat of the flame brought out words written in lemon juice.' : 'Blank, but it smells faintly of lemon. Some inks only appear with heat.'));
  openPanel('A letter', wrap);
}
function calendarPanel() {
  const img = h('img', 'full');
  img.src = T.calendarTexture().image.toDataURL('image/jpeg', 0.85);
  img.alt = 'October 1931. The 12th is circled in red ink, with the note: the hour it all stopped.';
  openPanel('Calendar', img);
}
function codePanel() {
  const vals = [0, 0, 0, 0];
  const wrap = h('div');
  wrap.append(h('p', null, 'A brass lock with four number wheels.'));
  const dials = h('div', 'dials');
  vals.forEach((_, i) => {
    const d = h('div', 'dial');
    const up = h('button', null, '▲');
    const out = h('output', null, '0');
    const dn = h('button', null, '▼');
    up.setAttribute('aria-label', `Wheel ${i + 1} up`);
    dn.setAttribute('aria-label', `Wheel ${i + 1} down`);
    out.setAttribute('aria-label', `Wheel ${i + 1}`);
    const set = (dv) => { vals[i] = (vals[i] + dv + 10) % 10; out.textContent = vals[i]; sfx.click(); anim(out, [{ transform: `translateY(${dv * -6}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: EASE.out }); };
    up.onclick = () => set(1);
    dn.onclick = () => set(-1);
    if (i === 0) up.dataset.autofocus = '';
    d.append(up, out, dn);
    dials.append(d);
  });
  const go = h('button', 'btn btn-gold', 'Try the lock');
  go.onclick = () => {
    if (game.tryCode(vals.join(''))) { closePanel(); }
    else { dials.classList.remove('shake'); void dials.offsetWidth; dials.classList.add('shake'); say('The lock does not move.'); }
  };
  wrap.append(dials, go);
  openPanel('Desk drawer', wrap);
}
function clockPanel() {
  const st = game.state;
  const wrap = h('div');
  const read = h('p', 'clockread');
  const upd = () => { read.textContent = `${game.state.clock.h}:${String(game.state.clock.m).padStart(2, '0')}`; };
  upd();
  const row = h('div', 'ctl-row');
  const ctl = (label, dh, dm) => {
    const c = h('div', 'ctl');
    const btns = h('div');
    const minus = h('button', null, '−');
    const plus = h('button', null, '+');
    minus.setAttribute('aria-label', `${label} back`);
    plus.setAttribute('aria-label', `${label} forward`);
    minus.onclick = () => { game.setClock(-dh, -dm); upd(); if (game.state.flags.clockSolved) setTimeout(closePanel, 1400); };
    plus.onclick = () => { game.setClock(dh, dm); upd(); if (game.state.flags.clockSolved) setTimeout(closePanel, 1400); };
    btns.append(minus, plus);
    c.append(btns, h('span', null, label));
    return c;
  };
  row.append(ctl('Hour hand', 1, 0), ctl('Minute hand', 0, 1));
  wrap.append(read, row);
  if (!st.flags.watchSeen) wrap.append(h('p', null, '<i>Which time would Elias want?</i>'));
  openPanel('Set the clock', wrap, { solo: true });
}
function musicPanel() {
  const wrap = h('div');
  const keys = h('div', 'keys');
  SYMBOLS.forEach((sym, i) => {
    const k = h('button', 'key', ICONS[sym]);
    k.setAttribute('aria-label', `${sym} key`);
    if (!i) k.dataset.autofocus = '';
    k.onclick = () => {
      note(i);
      k.classList.add('hit');
      setTimeout(() => k.classList.remove('hit'), 160);
      if (game.playNote(i)) {
        setTimeout(() => melody([2, 0, 4, 1, 2, 0, 4, 1, 2]), 500);
        setTimeout(closePanel, 1200);
      }
    };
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
  // the old drawing on the glass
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
  let wiping = false, cleared = false, strokes = 0;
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
  ['coat', 'portrait', 'window'].forEach((k) => m.append(h('span', st.moths[k] ? 'on' : '', ICONS.moth)));
  m.setAttribute('aria-label', `${Object.values(st.moths).filter(Boolean).length} of 3 hidden moths found`);
  wrap.append(m);
  const list = h('div', 'journal');
  if (!st.journal.length) list.append(h('p', null, '<i>Nothing written yet. Look around.</i>'));
  st.journal.forEach((j) => { const a = h('article'); a.append(h('h3', null, j.title), h('p', null, j.text)); list.append(a); });
  wrap.append(list);
  openPanel('Journal', wrap);
}
function achPanel() {
  const got = loadAchievements();
  const ul = h('ul', 'ach-list');
  Object.entries(ACHIEVEMENTS).forEach(([k, a]) => {
    const li = h('li', got[k] ? 'got' : '');
    li.innerHTML = `${ICONS.moth}<div><b>${a.name}</b><span>${a.desc}</span></div>`;
    ul.append(li);
  });
  openPanel(`Achievements ${Object.keys(got).length}/${Object.keys(ACHIEVEMENTS).length}`, ul);
}
function settingsPanel() {
  const wrap = h('div');
  const slider = (label, key) => {
    const l = h('label', 'setting');
    l.append(document.createTextNode(label));
    const r = h('input');
    r.type = 'range'; r.min = 0; r.max = 1; r.step = 0.05; r.value = settings[key];
    r.oninput = () => { settings[key] = +r.value; setVolumes(settings.music, settings.sfx); saveSettings(); };
    l.append(r);
    return l;
  };
  wrap.append(slider('Music and ambience', 'music'), slider('Sound effects', 'sfx'));
  const rm = h('label', 'setting');
  rm.style.gridTemplateColumns = 'auto 1fr';
  rm.style.alignItems = 'center';
  const cb = h('input');
  cb.type = 'checkbox';
  cb.checked = settings.reduced;
  cb.style.width = '24px'; cb.style.height = '24px';
  cb.onchange = () => { settings.reduced = cb.checked; saveSettings(); };
  rm.append(cb, document.createTextNode(' Reduce motion'));
  wrap.append(rm);
  openPanel('Settings', wrap);
}
function menuPanel() {
  const wrap = h('div', 'title-menu');
  wrap.style.margin = '0 auto';
  const b = (t, fn, gold) => { const x = h('button', gold ? 'btn btn-gold' : 'btn', t); x.onclick = fn; return x; };
  const resume = b('Resume', closePanel, true);
  resume.dataset.autofocus = '';
  wrap.append(resume, b('Journal', () => { closePanel(); setTimeout(journalPanel, 260); }), b('Achievements', () => { closePanel(); setTimeout(achPanel, 260); }), b('Settings', () => { closePanel(); setTimeout(settingsPanel, 260); }), b('Save and quit to title', () => { game.save(); closePanel(); setTimeout(toTitle, 260); }));
  openPanel('Paused', wrap);
}

// ---------- books (swap two by tapping)
const BOOK_X = [-0.48, -0.37, -0.26, -0.15];
function syncBooks() {
  if (!game) return;
  const st = game.state;
  st.books.forEach((season, i) => {
    const b = parts.seasonBooks[season];
    ease(b, { pos: new THREE.Vector3(BOOK_X[i], 1.37, pickedBook === i ? 0.1 : 0.02) });
  });
}
function onBook(season) {
  const st = game.state;
  if (st.flags.booksSolved) return say('The books stand in the order of the year.');
  const i = st.books.indexOf(season);
  if (pickedBook === null) { pickedBook = i; sfx.click(); say('Choose another book to swap places with.'); }
  else if (pickedBook === i) { pickedBook = null; }
  else { const a = pickedBook; pickedBook = null; sfx.slide(); game.swapBooks(a, i); }
  syncBooks();
}

// ---------- easing helper for 3D parts
function ease(obj, to) {
  obj.userData.to = { ...obj.userData.to, ...to };
  if (reduced()) { applyTo(obj, 1); return; }
  anims.add(obj);
}
function applyTo(obj, k) {
  const to = obj.userData.to;
  if (to.pos) obj.position.lerp(to.pos, k);
  if (to.rx != null) obj.rotation.x += (to.rx - obj.rotation.x) * k;
  if (to.ry != null) obj.rotation.y += (to.ry - obj.rotation.y) * k;
  if (to.rz != null) obj.rotation.z += (to.rz - obj.rotation.z) * k;
}

// ---------- sync world with game state
let candleBase = 0, clockRunning = false;
function sync(st) {
  const f = st.flags;
  parts.candleFlame.visible = !!f.candleLit;
  candleBase = f.candleLit ? 5.5 : 0;
  ease(parts.drawer, { pos: new THREE.Vector3(f.drawerOpen ? -0.68 : -0.36, 0.69, 0) });
  parts.magnifier.visible = !f.magnifierTaken;
  parts.crank.visible = !f.crankTaken;
  syncBooks();
  ease(parts.compDoor, { pos: new THREE.Vector3(f.booksSolved ? 0.32 : 0, 0, 0.06) });
  parts.gear.visible = !!f.booksSolved && !f.gearTaken;
  const { h: hr, m } = st.clock;
  ease(parts.handM, { rz: -(m / 60) * Math.PI * 2 });
  ease(parts.handH, { rz: -(((hr % 12) + m / 60) / 12) * Math.PI * 2 });
  if (!!f.gearPlaced !== clockRunning) { clockRunning = !!f.gearPlaced; clockTicking(clockRunning && mode === 'play'); }
  ease(parts.pDoor, { ry: f.clockSolved ? -1.75 : 0 });
  parts.clockKey.visible = !f.keyTaken;
  parts.clockPhoto.visible = !f.photoBTaken;
  parts.musicCrank.visible = !!f.crankPlaced;
  ease(parts.musicLid, { rx: f.musicSolved ? -1.9 : 0 });
  parts.musicSeal.visible = !f.sealTaken;
  parts.doorSeal.visible = !!f.sealed;
  parts.windowFog.material.opacity = f.fogCleared ? 0.05 : 0.32;
  parts.mothWindow.visible = !!f.fogCleared && !st.moths.window;
  parts.mothPortrait.visible = !st.moths.portrait;
  renderInv(st);
}

// ---------- ending
function ending(kind, st) {
  busy = true;
  clockTicking(false);
  setView('door');
  setTimeout(() => {
    sfx.creak();
    ease(parts.doorPivot, { ry: 1.35 });
  }, 900);
  setTimeout(() => {
    const p = camPose('door');
    tw = { t0: performance.now(), d: 2600, fp: camera.position.clone(), fq: camera.quaternion.clone(), ff: camera.fov, tp: new THREE.Vector3(0.6, 1.4, 2.7), tq: quatFor(new THREE.Vector3(0.6, 1.4, 2.7), new THREE.Vector3(0.6, 1.4, 4)), tf: p.fov };
    $('fade').classList.add('on');
    sfx.whisper();
  }, 3200);
  setTimeout(() => showEnding(kind, st), 5200);
}
const ENDINGS = {
  normal: {
    title: 'The Corridor',
    text: ['Beyond the door, the corridor smells of candle smoke and lemons.', 'At its end stands a woman in a pale moth mask. "You took your time, Elias," she says softly.', 'You look down at your hands. In one of them, a pocket watch reads a quarter to ten.', 'Somewhere behind you, every clock in the house begins to tick again.'],
  },
  secret: {
    title: 'Behind the Mask',
    text: ['Beyond the door, the corridor smells of candle smoke and lemons.', 'The three golden moths in your pocket stir and fly ahead of you, toward a woman in a pale moth mask.', 'She lifts the mask. Behind it is a face you know: your own, older, and smiling as if she has waited a very long time.', '"Now you remember," she says. "Now we can begin again."'],
  },
};
function showEnding(kind, st) {
  mode = 'end';
  $('hud').hidden = true;
  closePanel();
  const e = ENDINGS[kind];
  $('endTitle').textContent = e.title;
  $('endText').replaceChildren(...e.text.map((t, i) => { const p = h('p', null, t); p.style.animationDelay = `${0.4 + i * 1.1}s`; return p; }));
  const mins = Math.floor(st.played / 60), secs = Math.floor(st.played % 60);
  $('endStats').innerHTML = `<div><dt>Time</dt><dd>${mins}:${String(secs).padStart(2, '0')}</dd></div><div><dt>Hints</dt><dd>${st.hints}</dd></div><div><dt>Moths</dt><dd>${Object.values(st.moths).filter(Boolean).length}/3</dd></div>`;
  $('endKicker').textContent = kind === 'secret' ? 'Secret ending · Chapter One' : 'The end of Chapter One';
  $('ending').hidden = false;
  setTimeout(() => $('fade').classList.remove('on'), 300);
  $('btnAgain').focus();
}

// ---------- screens
function toTitle() {
  mode = 'title';
  busy = false;
  clockTicking(false);
  $('hud').hidden = true;
  $('ending').hidden = true;
  $('intro').hidden = true;
  $('title').hidden = false;
  $('btnContinue').hidden = !hasSave();
  ease(parts.doorPivot, { ry: 0 });
  view = 'N';
  wall = 'N';
  goTo('N', true);
}
function startPlay() {
  mode = 'play';
  busy = false;
  $('title').hidden = true;
  $('intro').hidden = true;
  $('ending').hidden = true;
  $('hud').hidden = false;
  view = '';
  setView('N');
  sync(game.state);
  clockTicking(!!game.state.flags.gearPlaced);
  $('btnMenu').focus();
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

// ---------- boot
async function boot() {
  try {
    await Promise.race([Promise.all(['600 40px "Cormorant Garamond"', 'italic 30px "Cormorant Garamond"', '28px "Cormorant Garamond"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1800))]);
  } catch { /* fall back to Georgia */ }
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  $('stage').append(renderer.domElement);
  camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 30);
  ({ scene, parts } = buildRoom(renderer));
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
    panel: (name, arg) => ({ letter: () => letterPanel(arg.revealed), calendar: calendarPanel, code: codePanel, clock: clockPanel, music: musicPanel, window: windowPanel })[name]?.(),
    journalUpdated: () => { $('journalDot').hidden = false; },
    achievement: (id) => toast(`${ICONS.moth}<div><b>Achievement</b><br>${ACHIEVEMENTS[id].name}</div>`),
    moth: () => { sync(game.state); sfx.solve(); game.mothFound(); },
    end: ending,
  });
  sync(game.state);
  // test hook, development builds only
  if (import.meta.env.DEV) {
    window.__m = {
      game, setView, parts, startPlay,
      pickAt(x, y) { const r = pick(x, y); return r && { hit: r.hit, zoom: r.zoom }; },
      screenOfHit(hit) { let found = null; scene.traverse((o) => { if (!found && o.isMesh && o.userData.hit === hit && visibleChain(o)) found = o; }); return found ? this.screenOf(found) : null; },
      screenOf(obj) { const v = new THREE.Vector3(); obj.getWorldPosition(v); v.project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; },
      get view() { return view; }, get panelOpen() { return panelOpen; },
    };
  }

  // input
  const stage = $('stage');
  let down = null;
  stage.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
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
  $('btnHint').onclick = () => { unlockAudio(); game.hint(); };
  $('btnJournal').onclick = journalPanel;
  $('btnMenu').onclick = menuPanel;
  $('btnInspect').onclick = () => game.state.sel && inspect(game.state.sel);
  $('panelClose').onclick = closePanel;
  $('panelLayer').addEventListener('click', (e) => { if (e.target === $('panelLayer')) closePanel(); });
  $('btnNew').onclick = () => { unlockAudio(); game.newGame(); intro(); };
  $('btnContinue').onclick = () => { unlockAudio(); game.load(); startPlay(); say('You are back in the Clock Room.'); };
  $('btnBegin').onclick = () => { startPlay(); say('Every clock has stopped. Look around. Tap things to examine them.'); };
  $('btnAch').onclick = achPanel;
  $('btnSettings').onclick = settingsPanel;
  $('btnAgain').onclick = () => { game.newGame(); toTitle(); };
  $('btnEndAch').onclick = achPanel;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (mode === 'play') panelOpen ? closePanel() : WALLS.includes(view) ? menuPanel() : back(); else closePanel(); }
    if (mode !== 'play' || panelOpen) return;
    if (e.key === 'ArrowLeft') turn(-1);
    if (e.key === 'ArrowRight') turn(1);
    if (e.key === 'ArrowDown') back();
    if (e.key.toLowerCase() === 'h') game.hint();
    if (e.key.toLowerCase() === 'j') journalPanel();
    const n = +e.key;
    if (n >= 1 && n <= 9 && game.state.inv[n - 1]) onSlot(game.state.inv[n - 1]);
  });
  const persist = () => { if (mode === 'play') game.save(); };
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

  toTitle();

  // render loop
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const raw = Math.max(0, (now - last) / 1000); // never negative on the first frame
    const dt = Math.min(0.05, raw);
    last = now;
    const t = now / 1000;
    if (mode === "play") game.tick(Math.min(1, raw)); // real elapsed time, also while reading panels
    if (tw) {
      const k = Math.min(1, (now - tw.t0) / tw.d);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tw.fp, tw.tp, e);
      camera.quaternion.slerpQuaternions(tw.fq, tw.tq, e);
      camera.fov = tw.ff + (tw.tf - tw.ff) * e;
      camera.updateProjectionMatrix();
      if (k >= 1) tw = null;
    } else if (mode === 'title' && !reduced()) {
      const yaw = Math.sin(t * 0.08) * 0.5;
      camera.position.set(0, 1.6, 0.9);
      camera.rotation.set(0.04, yaw, 0);
    }
    const k = 1 - Math.exp(-Math.min(0.3, raw) * 7); // time-based easing, so slow devices still settle quickly
    for (const o of anims) {
      applyTo(o, k);
      const to = o.userData.to;
      const settled = (!to.pos || o.position.distanceToSquared(to.pos) < 1e-7) && [['rx', 'x'], ['ry', 'y'], ['rz', 'z']].every(([a, b]) => to[a] == null || Math.abs(o.rotation[b] - to[a]) < 1e-4);
      if (settled) anims.delete(o);
    }
    // candle flicker
    if (candleBase) {
      const fl = 0.86 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05 + Math.random() * 0.04;
      parts.candleLight.intensity = candleBase * fl;
      parts.candleFlame.scale.set(1 + (fl - 0.9) * 0.6, 2.1 * fl, 1);
    } else parts.candleLight.intensity = 0;
    parts.lamp.intensity = 6.5 + Math.sin(t * 2.1) * 0.25;
    // pendulum
    if (clockRunning) parts.pendulum.rotation.z = reduced() ? 0 : Math.sin(t * Math.PI) * 0.11;
    // moth seal wings breathe once placed
    if (parts.doorSeal.visible && !reduced()) parts.doorSeal.userData.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(t * 2) * 0.25));
    renderer.render(scene, camera);
  });
}
boot();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
